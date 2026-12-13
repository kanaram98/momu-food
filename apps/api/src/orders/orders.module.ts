import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrderExpiryService } from './order-expiry.service';
import { OrderStatusService } from './order-status.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuthModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderStatusService, OrderExpiryService],
  exports: [OrderStatusService], // the partner (and later rider) module changes status through it
})
export class OrdersModule {}
