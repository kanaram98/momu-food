import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { ShopsController } from './shops.controller';
import { ShopsService } from './shops.service';

@Module({
  controllers: [ShopsController, SearchController],
  providers: [ShopsService],
})
export class ShopsModule {}