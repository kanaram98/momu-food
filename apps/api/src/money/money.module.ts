import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminPayoutsController } from './admin-payouts.controller';
import { PayoutsService } from './payouts.service';
import { ShopEarningsService } from './shop-earnings.service';

/** Shop earnings and payouts (doc 02 P-MONEY, doc 04 A-MONEY-01), on top of the ledger. */
@Module({
  imports: [AuthModule],
  controllers: [AdminPayoutsController],
  providers: [PayoutsService, ShopEarningsService],
  exports: [ShopEarningsService, PayoutsService],
})
export class MoneyModule {}
