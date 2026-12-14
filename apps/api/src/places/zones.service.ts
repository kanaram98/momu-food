import { Injectable } from '@nestjs/common';
import { insideAnyZone, type LatLng, type ZoneArea } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';

/** Service areas (doc 05 "zones"). The pilot has one: Achrol, Amity and NIMS, 10 km. */
@Injectable()
export class ZonesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active zones as centre + radius. The student app uses them to warn before saving. */
  async active(): Promise<(ZoneArea & { id: string; name: string })[]> {
    const zones = await this.prisma.zone.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
    return zones.map((z) => ({
      id: z.id,
      name: z.name,
      center: { lat: z.centerLat, lng: z.centerLng },
      radiusM: z.radiusM,
    }));
  }

  /** True if Momu delivers to this point (inside at least one active zone). */
  async covers(point: LatLng): Promise<boolean> {
    return insideAnyZone(point, await this.active());
  }
}
