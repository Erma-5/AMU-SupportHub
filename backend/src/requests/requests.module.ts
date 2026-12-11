import { Module } from '@nestjs/common';
import { RequestsService } from './requests.service';
import { RequestsController } from './requests.controller';
import { DuplicateDetectionService } from './duplicate-detection.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuditModule } from '../audit/audit.module';
import { ClassifierModule } from '../classifier/classifier.module';

@Module({
  imports: [NotificationsModule, AuditModule, ClassifierModule],
  providers: [RequestsService, DuplicateDetectionService],
  controllers: [RequestsController],
  exports: [RequestsService],
})
export class RequestsModule {}
