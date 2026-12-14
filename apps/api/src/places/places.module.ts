import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AddressesController } from './addresses.controller';
import { AddressesService } from './addresses.service';
import { ZonesController } from './zones.controller';
import { ZonesService } from './zones.service';

/** Places (doc 05 section 4.2): service zones and students' saved addresses. */
@Module({
  imports: [AuthModule], // AuthGuard
  controllers: [ZonesController, AddressesController],
  providers: [ZonesService, AddressesService],
  exports: [ZonesService], // orders will check the drop pin with it (Phase S2)
})
export class PlacesModule {}
