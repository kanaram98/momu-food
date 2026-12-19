import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  acceptOrderSchema,
  categoryCreateSchema,
  categoryOrderSchema,
  categoryUpdateSchema,
  itemCreateSchema,
  itemOptionsSchema,
  itemUpdateSchema,
  orderHistoryQuerySchema,
  problemReportSchema,
  readyOrderSchema,
  rejectOrderSchema,
  removeItemsSchema,
  shopProfileSchema,
  shopStatusSchema,
  staffAddSchema,
  stockSchema,
  type ItemCreateInput,
  type ItemOptionsInput,
  type ItemUpdateInput,
  type OrderHistoryQuery,
  type ReadyOrderInput,
  type RejectOrderInput,
  type ShopProfileInput,
  type ShopStatusInput,
  type StaffAddInput,
} from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PartnerAccessService } from './partner-access.service';
import { PartnerOrdersService } from './partner-orders.service';
import { PartnerShopService } from './partner-shop.service';
import { PartnerStaffService } from './partner-staff.service';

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
    private readonly staff: PartnerStaffService,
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

  @Patch('shop/profile') // PATCH /v1/partner/shop/profile  { openTime?, closeTime?, avgPrepMin? } (owner)
  async updateProfile(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(shopProfileSchema)) body: ShopProfileInput) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.updateProfile(a.shopId, body);
  }

  @Post('problems') // POST /v1/partner/problems  { text }: Help > Report a problem
  async reportProblem(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(problemReportSchema)) body: { text: string }) {
    const a = await this.access.forUser(user.id);
    return this.shop.reportProblem(a.shopId, user.id, body.text);
  }

  // ---------- Staff (owner only) ----------

  @Get('staff') // GET /v1/partner/staff: the owner and up to 5 staff phones
  async listStaff(@CurrentUser() user: AuthUser) {
    const a = await this.access.ownerOnly(user.id);
    return this.staff.list(a.shopId, user.id);
  }

  @Post('staff') // POST /v1/partner/staff  { phone, name }
  async addStaff(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(staffAddSchema)) body: StaffAddInput) {
    const a = await this.access.ownerOnly(user.id);
    return this.staff.add(a.shopId, user.id, body);
  }

  @Delete('staff/:id') // also logs that phone out of the shop app
  async removeStaff(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.ownerOnly(user.id);
    return this.staff.remove(a.shopId, user.id, id);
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

  // Before 'categories/:id' so "order" is not read as an id.
  @Post('categories/order') // { ids }: the new order, top first
  @HttpCode(200)
  async orderCategories(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(categoryOrderSchema)) body: { ids: string[] }) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.orderCategories(a.shopId, body.ids);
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

  @Put('items/:id/options') // { groups: [{ name, minSelect, maxSelect, choices: [{ name, pricePaise }] }] }
  async setItemOptions(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(itemOptionsSchema)) body: ItemOptionsInput,
  ) {
    const a = await this.access.ownerOnly(user.id);
    return this.shop.setItemOptions(a.shopId, id, body);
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

  @Get('orders') // GET /v1/partner/orders?view=active|history&q=&from=YYYY-MM-DD&to=YYYY-MM-DD
  async listOrders(
    @CurrentUser() user: AuthUser,
    @Query('view') view = 'active',
    @Query(new ZodValidationPipe(orderHistoryQuerySchema)) filter: OrderHistoryQuery,
  ) {
    if (view !== 'active' && view !== 'history') throw new BadRequestException('view must be active or history');
    const a = await this.access.forUser(user.id);
    return this.orders.list(a.shopId, view, filter);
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

  @Post('orders/:id/ready') // { packingPhoto: { mime, base64 } }: camera photo of the sealed packet
  @HttpCode(200)
  async ready(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(readyOrderSchema)) body: ReadyOrderInput,
  ) {
    const a = await this.access.forUser(user.id);
    return this.orders.ready(a.shopId, user.id, id, body.packingPhoto);
  }

  @Get('orders/:id/packing-photo')
  @Header('Cache-Control', 'private, max-age=3600')
  async packingPhoto(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.forUser(user.id);
    const p = await this.orders.packingPhoto(a.shopId, id);
    return new StreamableFile(p.data, { type: p.mime });
  }

  @Post('orders/:id/more-time') // "Need 10 more min" (once per order)
  @HttpCode(200)
  async moreTime(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.forUser(user.id);
    return this.orders.moreTime(a.shopId, user.id, id);
  }

  @Post('orders/:id/remove-items') // { itemIds }: out of stock, the student must approve
  @HttpCode(200)
  async removeItems(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(removeItemsSchema)) body: { itemIds: string[] },
  ) {
    const a = await this.access.forUser(user.id);
    return this.orders.removeItems(a.shopId, user.id, id, body.itemIds);
  }

  @Post('orders/:id/picked-up') // "Rider took the order"
  @HttpCode(200)
  async riderTookOrder(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const a = await this.access.forUser(user.id);
    return this.orders.riderTookOrder(a.shopId, user.id, id);
  }
}
