import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DispatchService } from './dispatch.service';
import { RiderController } from './rider.controller';
import { RiderPresenceService } from './rider-presence.service';
import { RiderWorkService } from './rider-work.service';
import { RiderService } from './rider.service';

@Module({
  imports: [AuthModule], // AuthGuard
  controllers: [RiderController],
  providers: [RiderService, RiderWorkService, RiderPresenceService, DispatchService],
})
export class RiderModule {}
