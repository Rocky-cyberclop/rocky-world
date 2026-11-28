import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { LookupKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLookupDto, UpdateLookupDto } from './dto';

/** Dropdown values: levels, stages, results, sources. */
@Injectable()
export class LookupsService {
  constructor(private readonly prisma: PrismaService) {}

  /** { LEVEL: [...], STAGE: [...], RESULT: [...], SOURCE: [...] } */
  async grouped() {
    const rows = await this.prisma.lookup.findMany({ orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { value: 'asc' }] });
    const result: Record<LookupKind, typeof rows> = { LEVEL: [], STAGE: [], RESULT: [], SOURCE: [] };
    for (const row of rows) result[row.kind].push(row);
    return result;
  }

  async create(dto: CreateLookupDto) {
    try {
      return await this.prisma.lookup.create({ data: { kind: dto.kind, value: dto.value, sortOrder: dto.sortOrder ?? 0 } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException(`"${dto.value}" already exists`);
      throw e;
    }
  }

  async update(id: number, dto: UpdateLookupDto) {
    await this.getOrThrow(id);
    return this.prisma.lookup.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    await this.getOrThrow(id);
    await this.prisma.lookup.delete({ where: { id } });
    return { ok: true };
  }

  /**
   * Checks a value is in the list. Unknown stage/result/level → 400.
   * Unknown source → added automatically (sources are free text).
   */
  async ensure(kind: LookupKind, value: string | null | undefined): Promise<void> {
    if (!value) return;
    const found = await this.prisma.lookup.findUnique({ where: { kind_value: { kind, value } } });
    if (found) return;
    if (kind === LookupKind.SOURCE) {
      await this.prisma.lookup.create({ data: { kind, value, sortOrder: 100 } });
      return;
    }
    throw new BadRequestException(`Unknown ${kind.toLowerCase()} "${value}". Add it to the lists first.`);
  }

  private async getOrThrow(id: number) {
    const row = await this.prisma.lookup.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('List value not found');
    return row;
  }
}
