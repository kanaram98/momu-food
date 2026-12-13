import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  acceptOrderSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  itemCreateSchema,
  itemUpdateSchema,
  rejectOrderSchema,
  shopStatusSchema,
  stockSchema,
  type ItemCreateInput,
  type ItemUpdateInput,
  type RejectOrderInput,
  type ShopStatusInput,
} from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PartnerAccessService } from './partner-access.service';
import { PartnerOrdersService } from './partner-orders.service';
import { PartnerShopService } from './partner-shop.service';

/**
 * Everything the shop app ("Momu Partner") calls. All routes start with /v1/partner
 * and need a shop owner or shop staff login. The shop is found from the login,
 * never from the URL.
 */
@Controller('partner')
@UseGuards(AuthGuard)
@Roles('shop_owner', 'shop_staff')
export class PartnerController {
  constructor(
    private readonly access: PartnerAccessService,
    private readonly shop: PartnerShopService,
    private readonly orders: PartnerOrdersService,
  ) {}

  // ---------- My shop ----------

  @Get('me') // GET /v1/partner/me
  async me(@CurrentUser() user: AuthUser) {
    const a = await this.access.forUser(user.id);
    return this.shop.me(a.shopId, a.staffRole);
  }

  @Patch('shop/status') // PATCH /v1/partner/shop/status  { isOpen?, busyExtraMin?, busyForMin?, maxOpenOrders? }
  async updateStatus(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(shopStatusSchema)) body: ShopStatusInput) {
    const a = await this.access.forUser(user.id);
    return this.shop.updateStatus(a.shopId, body);
  }

  // ---------- Menu ----------

  @Get('menu')
  async menu(@CurrentUser() user: AuthUser) {
    const a = await this.access.forUser(user.id);
    return this.shop.menu(a.shopId);
  }

  @Post('categories')
  async createCategory(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(categoryCreateSchema)) body: { name: string }) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.createCategory(a.shopId, body.name);
  }

  @Patch('categories/:id')
  async updateCategory(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(categoryUpdateSchema)) body: { name?: string; active?: boolean; sort?: number },
  ) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.updateCategory(a.shopId, id, body);
  }

  @Post('items')
  async createItem(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(itemCreateSchema)) body: ItemCreateInput) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.createItem(a.shopId, body);
  }

  // Before 'items/:id' so "all-in-stock" is not read as an id.
  @Post('items/all-in-stock')
  @HttpCode(200)
  async allInStock(@CurrentUser() user: AuthUser) {
    const a = await this.access.forUser(user.id);
    return this.shop.allInStock(a.shopId);
  }

  @Patch('items/:id')
  async updateItem(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(itemUpdateSchema)) body: ItemUpdateInput,
  ) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.updateItem(a.shopId, id, body);
  }

  @Patch('items/:id/stock') // staff can do this too
  async setStock(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(stockSchema)) body: { inStock: boolean },
  ) {
    const a = await this.access.forUser(user.id);
    return this.shop.setStock(a.shopId, id, body.inStock);
  }

  @Delete('items/:id')
  async removeItem(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.removeItem(a.shopId, id);
  }

  // ---------- Orders ----------

  @Get('orders') // GET /v1/partner/orders?view=active|history
  async listOrders(@CurrentUser() user: AuthUser, @Query('view') view = 'active') {
    if (view !== 'active' && view !== 'history') throw new BadRequestException('view must be active or history');
    const a = await this.access.forUser(user.id);
    return this.orders.list(a.shopId, view);
  }

  @Get('orders/:id')
  async findOrder(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.forUser(user.id);
    return this.orders.findOne(a.shopId, id);
  }

  @Post('orders/:id/accept') // { prepMin }
  @HttpCode(200)
  async accept(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(acceptOrderSchema)) body: { prepMin: number },
  ) {
    const a = await this.access.forUser(user.id);
    return this.orders.accept(a.shopId, user.id, id, body.prepMin);
  }

  @Post('orders/:id/reject') // { reason, note? }
  @HttpCode(200)
  async reject(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(rejectOrderSchema)) body: RejectOrderInput,
  ) {
    const a = await this.access.forUser(user.id);
    return this.orders.reject(a.shopId, user.id, id, body);
  }

  @Post('orders/:id/ready')
  @HttpCode(200)
  async ready(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.forUser(user.id);
    return this.orders.ready(a.shopId, user.id, id);
  }
}
