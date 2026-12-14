import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlacesModule } from '../places/places.module';
import { ProfileModule } from '../profile/profile.module';
import { OrderExpiryService } from './order-expiry.service';
import { OrderStatusService } from './order-status.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuthModule, PlacesModule, ProfileModule], // zone check, profile check
  controllers: [OrdersController],
  providers: [OrdersService, OrderStatusService, OrderExpiryService],
  exports: [OrderStatusService], // the partner (and later rider) module changes status through it
})
export class OrdersModule {}
