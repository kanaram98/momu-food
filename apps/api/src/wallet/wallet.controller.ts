import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { WalletService } from './wallet.service';

/** Student app: Momu credit and dues (doc 01 S-WAL-01, S-WAL-02). */
@Controller('wallet')
@UseGuards(AuthGuard)
@Roles('student')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get() // GET /v1/wallet -> { balancePaise, entries, dues, duesPaise }
  mine(@CurrentUser() user: AuthUser) {
    return this.wallet.mine(user.id);
  }
}
