import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ApplicationsController, CompaniesController, LookupsController } from './admin.controllers';
import { ApplicationsService } from './applications.service';
import { CompaniesService } from './companies.service';
import { LookupsService } from './lookups.service';

@Module({
  imports: [AuthModule],
  controllers: [ApplicationsController, CompaniesController, LookupsController],
  providers: [ApplicationsService, CompaniesService, LookupsService],
})
export class AdminModule {}
