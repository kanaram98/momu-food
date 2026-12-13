import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RiderController } from './rider.controller';
import { RiderService } from './rider.service';

@Module({
  imports: [AuthModule], // AuthGuard
  controllers: [RiderController],
  providers: [RiderService],
})
export class RiderModule {}
