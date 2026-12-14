import { Controller, Get, Query } from '@nestjs/common';
import { searchQuerySchema, type SearchQuery } from '@momu/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ShopsService } from './shops.service';

/** Student app search (doc 01 S-BRW-02). No login needed, like the shop list. */
@Controller('search')
export class SearchController {
  constructor(private readonly shops: ShopsService) {}

  @Get() // GET /v1/search?q=paneer&lat=27.18&lng=75.95  -> { shops: [...], dishes: [...] }
  search(@Query(new ZodValidationPipe(searchQuerySchema)) { q, lat, lng }: SearchQuery) {
    return this.shops.search(q, lat !== undefined && lng !== undefined ? { lat, lng } : undefined);
  }
}
