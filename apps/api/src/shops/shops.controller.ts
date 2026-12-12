import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ShopsService } from './shops.service';

@Controller('shops') // every route here starts with /v1/shops
export class ShopsController {
  constructor(private readonly shopsService: ShopsService) {}

  @Get() // GET /v1/shops
  findAll() {
    return this.shopsService.findAll();
  }

  @Get(':id') // GET /v1/shops/<some-id>
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    // ParseUUIDPipe rejects junk like "abc" before it reaches the database
    return this.shopsService.findOne(id);
  }
}