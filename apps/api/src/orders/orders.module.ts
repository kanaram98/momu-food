import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlacesModule } from '../places/places.module';
import { ProfileModule } from '../profile/profile.module';
import { WalletModule } from '../wallet/wallet.module';
import { AdminComplaintsController } from './admin-complaints.controller';
import { ComplaintsService } from './complaints.service';
import { OrderExpiryService } from './order-expiry.service';
import { OrderStatusService } from './order-status.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuthModule, PlacesModule, ProfileModule, WalletModule], // zone check, profile check, credit and dues
  controllers: [OrdersController, AdminComplaintsController],
  providers: [OrdersService, OrderStatusService, OrderExpiryService, ComplaintsService],
  exports: [OrderStatusService], // the partner (and later rider) module changes status through it
})
export class OrdersModule {}
