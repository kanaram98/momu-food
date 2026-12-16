import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

/** Momu credit and dues. Orders use it for the bill and when an order ends. */
@Module({
  imports: [AuthModule], // AuthGuard
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
