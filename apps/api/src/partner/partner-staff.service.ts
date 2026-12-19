import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SHOP_STAFF_LIMIT, type StaffAddInput } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shop-Staff screen (doc 02 P-AUTH-03): the owner adds and removes the phones of up to
 * 5 staff. Staff log in to the shop app with their own number and can take orders,
 * but cannot change the menu, prices, hours or see money.
 */
@Injectable()
export class PartnerStaffService {
  constructor(private readonly prisma: PrismaService) {}

  /** The owner first, then staff in the order they were added. */
  async list(shopId: string, myUserId: string) {
    const links = await this.prisma.shopStaff.findMany({
      where: { shopId, active: true },
      orderBy: [{ staffRole: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        staffRole: true,
        createdAt: true,
        user: { select: { id: true, name: true, phone: true } },
      },
    });
    const staffCount = links.filter((l) => l.staffRole === 'staff').length;
    return {
      people: links.map((l) => ({
        id: l.id,
        name: l.user.name,
        phone: l.user.phone,
        role: l.staffRole,
        addedAt: l.createdAt,
        isMe: l.user.id === myUserId,
      })),
      staffCount,
      staffLimit: SHOP_STAFF_LIMIT,
    };
  }

  /**
   * Adds a staff phone. A new number gets a shop-staff account; a number that already
   * belongs to a student, rider, Momu team member or another shop is refused, so one
   * phone is only ever one kind of account.
   */
  async add(shopId: string, myUserId: string, input: StaffAddInput) {
    await this.prisma.$transaction(async (tx) => {
      const staffCount = await tx.shopStaff.count({
        where: { shopId, active: true, staffRole: 'staff' },
      });
      if (staffCount >= SHOP_STAFF_LIMIT) {
        throw new ConflictException(
          `A shop can have at most ${SHOP_STAFF_LIMIT} staff phones. Remove one first`,
        );
      }

      const user = await tx.user.findUnique({
        where: { phone: input.phone },
        include: { shopStaff: { select: { id: true, shopId: true, active: true } } },
      });

      if (!user) {
        await tx.user.create({
          data: {
            phone: input.phone,
            name: input.name,
            role: 'shop_staff',
            shopStaff: { create: { shopId, staffRole: 'staff' } },
          },
        });
        return;
      }

      if (user.role !== 'shop_staff' && user.role !== 'shop_owner') {
        throw new ConflictException(
          'This number already has another Momu account. Use a different number',
        );
      }
      if (user.status !== 'active')
        throw new ConflictException('This number is not active. Call Momu');
      const activeLink = user.shopStaff.find((l) => l.active);
      if (activeLink?.shopId === shopId)
        throw new ConflictException('This number is already in your shop');
      if (activeLink) throw new ConflictException('This number already works for another shop');

      // Someone removed earlier from this shop comes back: turn the old link on again.
      const oldLink = user.shopStaff.find((l) => l.shopId === shopId);
      if (oldLink) {
        await tx.shopStaff.update({
          where: { id: oldLink.id },
          data: { active: true, staffRole: 'staff' },
        });
      } else {
        await tx.shopStaff.create({ data: { shopId, userId: user.id, staffRole: 'staff' } });
      }
      // The owner adds them under the name typed now, even if an old one was saved.
      await tx.user.update({ where: { id: user.id }, data: { name: input.name } });
    });
    return this.list(shopId, myUserId);
  }

  /**
   * Removes a staff phone and logs that phone out of the shop app at once.
   * The owner can't be removed here; changing the owner is done by Momu.
   */
  async remove(shopId: string, myUserId: string, linkId: string) {
    const link = await this.prisma.shopStaff.findFirst({
      where: { id: linkId, shopId, active: true },
      select: { id: true, userId: true, staffRole: true },
    });
    if (!link) throw new NotFoundException('This person is not in your shop');
    if (link.staffRole === 'owner')
      throw new ConflictException('The owner cannot be removed. Call Momu to change the owner');

    await this.prisma.$transaction([
      this.prisma.shopStaff.update({ where: { id: link.id }, data: { active: false } }),
      this.prisma.session.updateMany({
        where: { userId: link.userId, app: 'partner', revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return this.list(shopId, myUserId);
  }
}
