import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCompanyDto, ListCompaniesQuery, UpdateCompanyDto } from './dto';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  list(q: ListCompaniesQuery) {
    return this.prisma.company.findMany({
      where: {
        ...(q.search && { name: { contains: q.search, mode: 'insensitive' } }),
        ...(q.blacklisted && { isBlacklisted: q.blacklisted === 'true' }),
      },
      orderBy: { name: 'asc' },
      include: { _count: { select: { applications: true } } },
    });
  }

  async get(id: number) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: { applications: { orderBy: { updatedAt: 'desc' } } },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async create(dto: CreateCompanyDto) {
    const existing = await this.findByName(dto.name);
    if (existing) throw new ConflictException(`Company "${existing.name}" already exists`);
    return this.prisma.company.create({ data: dto });
  }

  async update(id: number, dto: UpdateCompanyDto) {
    await this.get(id);
    if (dto.name) {
      const existing = await this.findByName(dto.name);
      if (existing && existing.id !== id) throw new ConflictException(`Company "${existing.name}" already exists`);
    }
    return this.prisma.company.update({ where: { id }, data: dto });
  }

  /** Applications of a deleted company are kept (their company becomes empty). */
  async remove(id: number) {
    await this.get(id);
    await this.prisma.company.delete({ where: { id } });
    return { ok: true };
  }

  /** Case-insensitive match: "momo" finds "Momo". */
  findByName(name: string) {
    return this.prisma.company.findFirst({ where: { name: { equals: name.trim(), mode: 'insensitive' } } });
  }

  async findOrCreate(name: string) {
    return (await this.findByName(name)) ?? (await this.prisma.company.create({ data: { name: name.trim() } }));
  }
}
