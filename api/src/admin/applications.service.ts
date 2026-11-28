import { Injectable, NotFoundException } from '@nestjs/common';
import { Company, LookupKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CompaniesService } from './companies.service';
import { CreateApplicationDto, ListApplicationsQuery, UpdateApplicationDto } from './dto';
import { LookupsService } from './lookups.service';
import { makeRefCode, normalizeLink, optional } from './text';

const withCompany = { company: true } satisfies Prisma.ApplicationInclude;

/** An open application with no update for this many days needs a follow-up. */
export const STALE_DAYS = 14;
const CLOSED_RESULTS = ['Failed', 'Passed'];
const CLOSED_STAGES = ['Accept Offer', 'Reject Offer'];

function staleWhere(): Prisma.ApplicationWhereInput {
  return {
    updatedAt: { lt: new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000) },
    result: { notIn: CLOSED_RESULTS },
    stage: { notIn: CLOSED_STAGES },
  };
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly lookups: LookupsService,
  ) {}

  /** Table view: filters, search, sort, paging. */
  async list(q: ListApplicationsQuery) {
    const filters: Prisma.ApplicationWhereInput = {
      ...(q.stage && { stage: q.stage }),
      ...(q.result && { result: q.result }),
      ...(q.level && { level: q.level }),
      ...(q.source && { source: q.source }),
      ...(q.companyId && { companyId: q.companyId }),
      ...(q.search && {
        OR: [
          { jobTitle: { contains: q.search, mode: 'insensitive' } },
          { company: { name: { contains: q.search, mode: 'insensitive' } } },
          { source: { contains: q.search, mode: 'insensitive' } },
          { note: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const where: Prisma.ApplicationWhereInput = q.stale === 'true' ? { AND: [filters, staleWhere()] } : filters;

    const orderBy: Prisma.ApplicationOrderByWithRelationInput =
      q.sort === 'company'
        ? { company: { name: q.order } }
        : q.sort === 'appliedAt'
          ? { appliedAt: { sort: q.order, nulls: 'last' } }
          : ({ [q.sort]: q.order } as Prisma.ApplicationOrderByWithRelationInput);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: [orderBy, { id: 'desc' }],
        include: withCompany,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.application.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Detail view: application + timeline + interviews + latest visits. */
  async get(id: number) {
    const app = await this.prisma.application.findUnique({
      where: { id },
      include: {
        company: true,
        events: { orderBy: { at: 'desc' } },
        interviews: { orderBy: [{ round: 'asc' }, { at: 'asc' }] },
        visits: { orderBy: { at: 'desc' }, take: 20, include: { events: { orderBy: { at: 'asc' } } } },
        _count: { select: { visits: true } },
      },
    });
    if (!app) throw new NotFoundException('Application not found');
    return app;
  }

  async create(dto: CreateApplicationDto) {
    await this.checkLists(dto);
    const company = dto.companyName ? await this.companies.findOrCreate(dto.companyName) : null;
    const appliedAt = dto.appliedAt ? new Date(dto.appliedAt) : null;

    const app = await this.prisma.application.create({
      data: {
        companyId: company?.id ?? null,
        jobTitle: dto.jobTitle,
        link: normalizeLink(dto.link),
        source: dto.source || null,
        level: dto.level || null,
        stage: dto.stage,
        result: dto.result,
        appliedAt,
        note: dto.note || null,
        refCode: await this.newRefCode(company?.name ?? dto.jobTitle),
        events: { create: { stage: dto.stage, result: dto.result, at: appliedAt ?? new Date(), note: 'Created' } },
      },
      include: withCompany,
    });
    return { ...app, warnings: this.warnings(company) };
  }

  /** Partial update. A stage/result change adds a timeline entry. */
  async update(id: number, dto: UpdateApplicationDto) {
    const current = await this.prisma.application.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Application not found');
    await this.checkLists(dto);

    let company: Company | null = null;
    let companyId: number | null | undefined;
    if (dto.companyName !== undefined) {
      company = dto.companyName ? await this.companies.findOrCreate(dto.companyName) : null;
      companyId = company?.id ?? null;
    }

    const stage = dto.stage ?? current.stage;
    const result = dto.result ?? current.result;
    const statusChanged = stage !== current.stage || result !== current.result;
    const appliedAt = optional(dto.appliedAt);
    const link = optional(dto.link);

    const app = await this.prisma.application.update({
      where: { id },
      data: {
        companyId,
        jobTitle: dto.jobTitle,
        link: link === undefined ? undefined : normalizeLink(link),
        source: optional(dto.source),
        level: optional(dto.level),
        stage: dto.stage,
        result: dto.result,
        appliedAt: appliedAt === undefined ? undefined : appliedAt === null ? null : new Date(appliedAt),
        note: optional(dto.note),
        ...(statusChanged && { events: { create: { stage, result, note: dto.eventNote || null } } }),
      },
      include: withCompany,
    });
    return { ...app, warnings: companyId !== undefined ? this.warnings(company) : [] };
  }

  async remove(id: number) {
    const found = await this.prisma.application.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Application not found');
    await this.prisma.application.delete({ where: { id } });
    return { ok: true };
  }

  /** Numbers for the dashboard: totals per stage / result / source. */
  async stats() {
    const [total, staleCount, byStage, byResult, bySource] = await Promise.all([
      this.prisma.application.count(),
      this.prisma.application.count({ where: staleWhere() }),
      this.prisma.application.groupBy({ by: ['stage'], _count: { _all: true } }),
      this.prisma.application.groupBy({ by: ['result'], _count: { _all: true } }),
      this.prisma.application.groupBy({ by: ['source'], _count: { _all: true } }),
    ]);
    const counts = (rows: Array<{ value: string | null; count: number }>) =>
      rows.map((r) => ({ value: r.value ?? '(none)', count: r.count })).sort((a, b) => b.count - a.count);
    return {
      total,
      stale: { days: STALE_DAYS, count: staleCount },
      byStage: counts(byStage.map((r) => ({ value: r.stage, count: r._count._all }))),
      byResult: counts(byResult.map((r) => ({ value: r.result, count: r._count._all }))),
      bySource: counts(bySource.map((r) => ({ value: r.source, count: r._count._all }))),
    };
  }

  private async checkLists(dto: { stage?: string; result?: string; level?: string | null; source?: string | null }) {
    await this.lookups.ensure(LookupKind.STAGE, dto.stage);
    await this.lookups.ensure(LookupKind.RESULT, dto.result);
    await this.lookups.ensure(LookupKind.LEVEL, dto.level);
    await this.lookups.ensure(LookupKind.SOURCE, dto.source);
  }

  private warnings(company: Company | null): string[] {
    return company?.isBlacklisted ? [`${company.name} is on your black list`] : [];
  }

  private async newRefCode(base: string): Promise<string> {
    for (;;) {
      const code = makeRefCode(base);
      const taken = await this.prisma.application.findUnique({ where: { refCode: code }, select: { id: true } });
      if (!taken) return code;
    }
  }
}
