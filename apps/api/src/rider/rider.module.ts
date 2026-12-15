import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { DispatchService } from './dispatch.service';
import { RiderController } from './rider.controller';
import { RiderPresenceService } from './rider-presence.service';
import { RiderDeliveryService } from './rider-delivery.service';
import { RiderMoneyService } from './rider-money.service';
import { RiderWorkService } from './rider-work.service';
import { RiderService } from './rider.service';

@Module({
  imports: [AuthModule, OrdersModule], // AuthGuard; order status changes
  controllers: [RiderController],
  providers: [RiderService, RiderWorkService, RiderDeliveryService, RiderMoneyService, RiderPresenceService, DispatchService],
})
export class RiderModule {}
