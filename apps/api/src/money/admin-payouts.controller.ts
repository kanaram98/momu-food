import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { payoutCreateSchema, payoutPaidSchema, type PayoutCreateInput, type PayoutPaidInput } from '@momu/shared';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PayoutsService } from './payouts.service';

const listQuery = z.object({ status: z.enum(['pending', 'paid', 'failed', 'cancelled']).optional() });

/**
 * Admin panel: the daily payout list (doc 04 A-MONEY-01). Money moves, so admin only (not support).
 * The admin panel's screens are still to be built; until then `pnpm --filter @momu/api payouts`.
 */
@Controller('admin/payouts')
@UseGuards(AuthGuard)
@Roles('admin')
export class AdminPayoutsController {
  constructor(private readonly payouts: PayoutsService) {}

  @Get('due') // GET /v1/admin/payouts/due: shops Momu owes money to now
  due() {
    return this.payouts.due();
  }

  @Get() // GET /v1/admin/payouts?status=pending
  list(@Query(new ZodValidationPipe(listQuery)) q: z.infer<typeof listQuery>) {
    return this.payouts.list(q.status);
  }

  @Post() // { shopId }: a payout of everything owed to that shop so far
  create(@Body(new ZodValidationPipe(payoutCreateSchema)) body: PayoutCreateInput) {
    return this.payouts.create(body.shopId);
  }

  @Post(':id/paid') // { utrRef }
  @HttpCode(200)
  paid(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(payoutPaidSchema)) body: PayoutPaidInput,
  ) {
    return this.payouts.markPaid(user.id, id, body.utrRef);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.payouts.cancel(id);
  }
}
