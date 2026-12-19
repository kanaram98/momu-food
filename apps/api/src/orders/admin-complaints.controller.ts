import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { complaintDecisionSchema, type ComplaintDecisionInput } from '@momu/shared';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ComplaintsService } from './complaints.service';

const listQuery = z.object({
  status: z.enum(['open', 'auto_approved', 'auto_rejected', 'approved', 'rejected', 'withdrawn']).optional(),
});

/**
 * Admin panel: the complaints queue (doc 04 A-CMP-01). Only Momu staff (admin, support).
 * The admin panel's screens for it are still to be built; these routes are ready for them.
 */
@Controller('admin/complaints')
@UseGuards(AuthGuard)
@Roles('admin', 'support')
export class AdminComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  @Get() // GET /v1/admin/complaints?status=open
  list(@Query(new ZodValidationPipe(listQuery)) q: z.infer<typeof listQuery>) {
    return this.complaints.list(q.status);
  }

  @Get(':id/photo')
  @Header('Cache-Control', 'private, max-age=3600')
  async photo(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.complaints.photo(id, { id: user.id, staff: true });
    return new StreamableFile(p.data, { type: p.mime });
  }

  @Get('orders/:orderId/packing-photo') // the shop's packing photo, to compare with the complaint
  @Header('Cache-Control', 'private, max-age=3600')
  async packingPhoto(@Param('orderId', ParseUUIDPipe) orderId: string) {
    const p = await this.complaints.packingPhoto(orderId);
    return new StreamableFile(p.data, { type: p.mime });
  }

  @Post(':id/decide') // { approve, refundPaise, fault, note }
  @HttpCode(200)
  decide(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(complaintDecisionSchema)) body: ComplaintDecisionInput,
  ) {
    return this.complaints.decide(user.id, id, body);
  }
}
