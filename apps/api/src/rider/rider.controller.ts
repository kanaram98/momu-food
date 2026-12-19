import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  riderAtPlaceSchema,
  riderCallSchema,
  riderCancelSchema,
  riderDeliverSchema,
  riderHeadingSchema,
  riderHistoryQuerySchema,
  riderLocationSchema,
  riderPickupSchema,
  riderProblemSchema,
  riderSosSchema,
  riderStateSchema,
  type RiderAtPlaceInput,
  type RiderCallInput,
  type RiderCancelInput,
  type RiderDeliverInput,
  type RiderHeadingInput,
  type RiderHistoryQuery,
  type RiderProblemInput,
  type RiderLocationInput,
  type RiderSosInput,
  type RiderStateInput,
} from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { APP_VERSION_HEADER } from './rider-app';
import { RiderDeliveryService } from './rider-delivery.service';
import { RiderMoneyService } from './rider-money.service';
import { RiderWorkService } from './rider-work.service';
import { RiderService } from './rider.service';

/**
 * Everything the rider app ("Momu Rider") calls. All routes start with /v1/rider and need
 * a rider login. The rider is found from the login, never from the URL.
 */
@Controller('rider')
@UseGuards(AuthGuard)
@Roles('rider')
export class RiderController {
  constructor(
    private readonly rider: RiderService,
    private readonly work: RiderWorkService,
    private readonly delivery: RiderDeliveryService,
    private readonly money: RiderMoneyService,
  ) {}

  @Get('me') // GET /v1/rider/me
  me(@CurrentUser() user: AuthUser, @Headers(APP_VERSION_HEADER) appVersion?: string) {
    return this.rider.me(user.id, appVersion);
  }

  @Patch('state') // PATCH /v1/rider/state  { state: available|busy|offline, location? }
  setState(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(riderStateSchema)) body: RiderStateInput,
    @Headers(APP_VERSION_HEADER) appVersion?: string,
  ) {
    return this.rider.setState(user.id, body, appVersion);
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
  heading(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(riderHeadingSchema)) body: RiderHeadingInput,
    @Headers(APP_VERSION_HEADER) appVersion?: string,
  ) {
    return this.rider.setHeading(user.id, body, appVersion);
  }

  // ---------- Money and History (doc 03 section 5.5) ----------

  @Get('earnings') // GET /v1/rider/earnings  -> today (with each order), this week day by day, cash held
  earnings(@CurrentUser() user: AuthUser) {
    return this.money.earnings(user.id);
  }

  @Get('history') // GET /v1/rider/history?before=&limit=  -> { orders, nextBefore }
  history(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(riderHistoryQuerySchema)) q: RiderHistoryQuery) {
    return this.money.history(user.id, q);
  }

  // ---------- Delivery steps (doc 03 section 5.4). Each returns the rider's work. ----------

  @Post('orders/:id/arrived-shop') // { location }  GPS within 200 m of the shop
  @HttpCode(200)
  arrivedShop(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderAtPlaceSchema)) body: RiderAtPlaceInput) {
    return this.delivery.arrivedShop(user.id, id, body);
  }

  @Post('orders/:id/picked-up') // { itemsChecked: true }  only after the shop marked Ready
  @HttpCode(200)
  pickedUp(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderPickupSchema)) _body: unknown) {
    return this.delivery.pickedUp(user.id, id);
  }

  @Post('orders/:id/arrived') // { location }  GPS within 200 m of the student's pin
  @HttpCode(200)
  arrived(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderAtPlaceSchema)) body: RiderAtPlaceInput) {
    return this.delivery.arrived(user.id, id, body);
  }

  @Post('orders/:id/call') // { to: shop|student }  -> { phone }; every call is logged
  @HttpCode(200)
  call(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderCallSchema)) body: RiderCallInput) {
    return this.delivery.call(user.id, id, body);
  }

  @Post('orders/:id/deliver') // { code, location, cashCollected? }
  @HttpCode(200)
  deliver(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderDeliverSchema)) body: RiderDeliverInput) {
    return this.delivery.deliver(user.id, id, body);
  }

  @Post('orders/:id/unreachable') // starts the 10-minute wait
  @HttpCode(200)
  unreachable(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.delivery.unreachable(user.id, id);
  }

  @Post('orders/:id/undelivered') // { location }  after 10 minutes and 2 calls
  @HttpCode(200)
  undelivered(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderAtPlaceSchema)) body: RiderAtPlaceInput) {
    return this.delivery.undelivered(user.id, id, body);
  }

  @Post('orders/:id/cancel') // { reason, note? }  only before pick up
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderCancelSchema)) body: RiderCancelInput) {
    return this.delivery.cancel(user.id, id, body);
  }

  @Post('orders/:id/problem') // { kind, note? }  Momu is told
  @HttpCode(200)
  problem(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(riderProblemSchema)) body: RiderProblemInput) {
    return this.delivery.problem(user.id, id, body);
  }
}
