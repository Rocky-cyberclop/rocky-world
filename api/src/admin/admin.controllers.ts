import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard';
import { ApplicationsService } from './applications.service';
import { CompaniesService } from './companies.service';
import {
  CreateApplicationDto,
  CreateCompanyDto,
  CreateLookupDto,
  ListApplicationsQuery,
  ListCompaniesQuery,
  UpdateApplicationDto,
  UpdateCompanyDto,
  UpdateLookupDto,
} from './dto';
import { LookupsService } from './lookups.service';

/** /api/admin/applications — only when logged in. */
@UseGuards(AdminGuard)
@Controller('admin/applications')
export class ApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Get()
  list(@Query() query: ListApplicationsQuery) {
    return this.service.list(query);
  }

  @Get('stats')
  stats() {
    return this.service.stats();
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.service.get(id);
  }

  @Post()
  create(@Body() dto: CreateApplicationDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateApplicationDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}

/** /api/admin/companies */
@UseGuards(AdminGuard)
@Controller('admin/companies')
export class CompaniesController {
  constructor(private readonly service: CompaniesService) {}

  @Get()
  list(@Query() query: ListCompaniesQuery) {
    return this.service.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.service.get(id);
  }

  @Post()
  create(@Body() dto: CreateCompanyDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCompanyDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}

/** /api/admin/lookups — dropdown lists */
@UseGuards(AdminGuard)
@Controller('admin/lookups')
export class LookupsController {
  constructor(private readonly service: LookupsService) {}

  @Get()
  list() {
    return this.service.grouped();
  }

  @Post()
  create(@Body() dto: CreateLookupDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateLookupDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
