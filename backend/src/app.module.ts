import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { IntegrationGateService } from './integration-gate.service';
import { ClinicController } from './clinic.controller';

@Module({
  imports: [],
  controllers: [ClinicController],
  providers: [PrismaService, IntegrationGateService],
})
export class AppModule {}
