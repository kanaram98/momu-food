import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { PartnerAccessService } from './partner-access.service';
import { PartnerController } from './partner.controller';
import { PartnerOrdersService } from './partner-orders.service';
import { PartnerSalesService } from './partner-sales.service';
import { PartnerShopService } from './partner-shop.service';
import { PartnerStaffService } from './partner-staff.service';

@Module({
  imports: [AuthModule, OrdersModule], // AuthGuard + OrderStatusService
  controllers: [PartnerController],
  providers: [PartnerAccessService, PartnerShopService, PartnerOrdersService, PartnerStaffService, PartnerSalesService],
})
export class PartnerModule {}
