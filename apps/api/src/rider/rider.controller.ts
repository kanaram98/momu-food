import { Body, Controller, Get, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import {
  riderLocationSchema,
  riderSosSchema,
  riderStateSchema,
  type RiderLocationInput,
  type RiderSosInput,
  type RiderStateInput,
} from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RiderService } from './rider.service';

/**
 * Everything the rider app ("Momu Rider") calls. All routes start with /v1/rider and need
 * a rider login. The rider is found from the login, never from the URL.
 * Offers and delivery steps come in Phases R2 and R3.
 */
@Controller('rider')
@UseGuards(AuthGuard)
@Roles('rider')
export class RiderController {
  constructor(private readonly rider: RiderService) {}

  @Get('me') // GET /v1/rider/me
  me(@CurrentUser() user: AuthUser) {
    return this.rider.me(user.id);
  }

  @Patch('state') // PATCH /v1/rider/state  { state: available|busy|offline, location? }
  setState(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(riderStateSchema)) body: RiderStateInput) {
    return this.rider.setState(user.id, body);
  }

  @Post('location') // POST /v1/rider/location  { lat, lng, accuracyM? }
  @HttpCode(200)
  location(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(riderLocationSchema)) body: RiderLocationInput) {
    return this.rider.saveLocation(user.id, body);
  }

  @Post('sos') // POST /v1/rider/sos  { kind: accident|problem, note?, location? }
  @HttpCode(200)
  sos(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(riderSosSchema)) body: RiderSosInput) {
    return this.rider.sos(user.id, body);
  }
}
