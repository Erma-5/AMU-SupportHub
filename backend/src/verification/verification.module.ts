import { Module } from '@nestjs/common';
import { VerificationService } from './verification.service';
import { VerificationController } from './verification.controller';
import { MockVerificationAdapter } from './mock-verification.adapter';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  providers: [VerificationService, MockVerificationAdapter],
  controllers: [VerificationController],
  exports: [VerificationService],
})
export class VerificationModule {}
