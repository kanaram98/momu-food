import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { MoneyModule } from '../money/money.module';
import { PartnerAccessService } from './partner-access.service';
import { PartnerController } from './partner.controller';
import { PartnerOrdersService } from './partner-orders.service';
import { PartnerShopService } from './partner-shop.service';

@Module({
  imports: [AuthModule, OrdersModule, MoneyModule], // AuthGuard + OrderStatusService + earnings
  controllers: [PartnerController],
  providers: [PartnerAccessService, PartnerShopService, PartnerOrdersService],
})
export class PartnerModule {}
