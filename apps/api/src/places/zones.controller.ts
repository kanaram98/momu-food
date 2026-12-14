import { Controller, Get } from '@nestjs/common';
import { ZonesService } from './zones.service';

/** Public: where Momu delivers. No login needed (the app checks a pin before signup too). */
@Controller('zones')
export class ZonesController {
  constructor(private readonly zones: ZonesService) {}

  @Get() // GET /v1/zones  -> [{ id, name, center: { lat, lng }, radiusM }]
  list() {
    return this.zones.active();
  }
}
