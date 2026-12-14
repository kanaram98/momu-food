import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { shopListQuerySchema, type ShopListQuery } from '@momu/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ShopsService } from './shops.service';

/** pin of the address in use, if the app sent one. */
const pinOf = (q: ShopListQuery) => (q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined);

@Controller('shops') // every route here starts with /v1/shops. No login needed.
export class ShopsController {
  constructor(private readonly shopsService: ShopsService) {}

  @Get() // GET /v1/shops?lat=27.18&lng=75.95  (lat/lng = the address in use; optional)
  findAll(@Query(new ZodValidationPipe(shopListQuerySchema)) q: ShopListQuery) {
    return this.shopsService.findAll(pinOf(q));
  }

  @Get(':id') // GET /v1/shops/<some-id>?lat=..&lng=..
  findOne(
    @Param('id', ParseUUIDPipe) id: string, // rejects junk like "abc" before it reaches the database
    @Query(new ZodValidationPipe(shopListQuerySchema)) q: ShopListQuery,
  ) {
    return this.shopsService.findOne(id, pinOf(q));
  }
}
