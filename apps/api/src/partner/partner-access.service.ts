import { ForbiddenException, Injectable } from '@nestjs/common';
import type { StaffRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ShopAccess {
  shopId: string;
  staffRole: StaffRole;
}

/**
 * Finds which shop the logged-in person works for.
 * The shop id never comes from the app, so a shop can only ever see and change its own data.
 */
@Injectable()
export class PartnerAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async forUser(userId: string): Promise<ShopAccess> {
    const link = await this.prisma.shopStaff.findFirst({
      where: { userId, active: true, shop: { status: { not: 'removed' } } },
      select: { shopId: true, staffRole: true },
    });
    if (!link) throw new ForbiddenException('You are not linked to a shop');
    return link;
  }

  /** Adding and editing items and categories is for the owner only (Shop-Menu screen). */
  async ownerOnly(userId: string): Promise<ShopAccess> {
    const access = await this.forUser(userId);
    if (access.staffRole !== 'owner') throw new ForbiddenException('Only the shop owner can do this');
    return access;
  }
}
