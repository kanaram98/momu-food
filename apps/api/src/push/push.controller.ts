import { Body, Controller, Delete, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { pushSubscriptionSchema, type PushSubscriptionInput } from '@momu/shared';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PushService } from './push.service';

const endpointSchema = z.object({ endpoint: z.url().max(1000) });

/** Push alerts for the student and shop apps. */
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('key') // GET /v1/push/key -> { publicKey } (null when push is off)
  key() {
    return this.push.key();
  }

  @Post('subscribe') // POST /v1/push/subscribe  { endpoint, keys: { p256dh, auth } }
  @HttpCode(200)
  @UseGuards(AuthGuard)
  @Roles('student', 'shop_owner', 'shop_staff')
  subscribe(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(pushSubscriptionSchema)) body: PushSubscriptionInput) {
    return this.push.subscribe(user.id, user.role === 'student' ? 'student' : 'partner', body);
  }

  @Delete('subscribe') // DELETE /v1/push/subscribe  { endpoint }
  @UseGuards(AuthGuard)
  @Roles('student', 'shop_owner', 'shop_staff')
  unsubscribe(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(endpointSchema)) body: { endpoint: string }) {
    return this.push.unsubscribe(user.id, body.endpoint);
  }
}
