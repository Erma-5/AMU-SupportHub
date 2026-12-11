import { Module } from '@nestjs/common';
import { SlaService } from './sla.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  providers: [SlaService],
  exports: [SlaService],
})
export class SlaModule {}
