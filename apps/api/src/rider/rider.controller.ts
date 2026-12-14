import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import {
  riderHeadingSchema,
  riderLocationSchema,
  riderSosSchema,
  riderStateSchema,
  type RiderHeadingInput,
  type RiderLocationInput,
  type RiderSosInput,
  type RiderStateInput,
} from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RiderWorkService } from './rider-work.service';
import { RiderService } from './rider.service';

/**
 * Everything the rider app ("Momu Rider") calls. All routes start with /v1/rider and need
 * a rider login. The rider is found from the login, never from the URL.
 * Delivery steps come in Phase R3.
 */
@Controller('rider')
@UseGuards(AuthGuard)
@Roles('rider')
export class RiderController {
  constructor(
    private readonly rider: RiderService,
    private readonly work: RiderWorkService,
  ) {}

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

  @Get('work') // GET /v1/rider/work  -> { offer, orders }: the app asks every few seconds
  current(@CurrentUser() user: AuthUser) {
    return this.work.work(user.id);
  }

  @Post('offers/:id/accept') // POST /v1/rider/offers/:id/accept
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.work.accept(user.id, id);
  }

  @Post('offers/:id/skip') // POST /v1/rider/offers/:id/skip  (no penalty)
  @HttpCode(200)
  skip(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.work.skip(user.id, id);
  }

  @Get('areas') // GET /v1/rider/areas  ("Heading to" choices)
  areas() {
    return this.work.areas();
  }

  @Patch('heading') // PATCH /v1/rider/heading  { areaId | null }
  heading(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(riderHeadingSchema)) body: RiderHeadingInput) {
    return this.rider.setHeading(user.id, body);
  }
}
