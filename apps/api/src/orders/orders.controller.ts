import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { placeOrderSchema, quoteSchema, type PlaceOrderInput, type QuoteInput } from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { OrdersService } from './orders.service';

/** Student app: place and follow orders. Every route needs a student login. */
@Controller('orders')
@UseGuards(AuthGuard)
@Roles('student')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('quote') // POST /v1/orders/quote  (the cart's bill and problems; saves nothing)
  quote(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(quoteSchema)) body: QuoteInput) {
    return this.orders.quote(user.id, body);
  }

  @Post() // POST /v1/orders
  place(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(placeOrderSchema)) body: PlaceOrderInput) {
    return this.orders.place(user.id, body);
  }

  @Get() // GET /v1/orders  (my orders, newest first)
  listMine(@CurrentUser() user: AuthUser) {
    return this.orders.listMine(user.id);
  }

  @Get(':id')
  findMine(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.findMine(user.id, id);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.cancelMine(user.id, id);
  }
}
