import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FINAL_STATUSES, MAX_ADDRESSES, type AddressData, type AddressUpdate } from '@momu/shared';
import { Prisma, type Address } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ZonesService } from './zones.service';

/** Doc 01 S-ADDR-04, word for word. */
const OUTSIDE_ZONE = "Sorry, we don't deliver here yet";

/**
 * A student's saved delivery addresses (doc 01 S-ADDR-01 to 04).
 * Every method takes the student's id from the login, so nobody can touch another
 * student's addresses. Deleting only hides the address: old orders still point to it.
 */
@Injectable()
export class AddressesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zones: ZonesService,
  ) {}

  /** The default address first, then the newest. */
  async list(userId: string) {
    const rows = await this.prisma.address.findMany({
      where: { userId, active: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    const busy = await this.idsInUse(rows.map((r) => r.id));
    return rows.map((r) => this.view(r, busy.has(r.id)));
  }

  async create(userId: string, input: AddressData) {
    await this.mustBeInZone(input.pin);

    const saved = await this.write(async (tx) => {
      const count = await tx.address.count({ where: { userId, active: true } });
      if (count >= MAX_ADDRESSES) {
        throw new BadRequestException(`You can save up to ${MAX_ADDRESSES} addresses. Delete one to add another`);
      }
      // The first saved address always becomes the default.
      const makeDefault = count === 0 || input.isDefault === true;
      if (makeDefault) await this.clearDefault(tx, userId);
      return tx.address.create({
        data: {
          userId,
          label: input.label,
          addressLine: input.addressLine,
          landmark: input.landmark ?? null,
          note: input.note ?? null,
          lat: input.pin.lat,
          lng: input.pin.lng,
          pinAccuracyM: input.pinAccuracyM ?? null,
          isDefault: makeDefault,
        },
      });
    });
    return this.view(saved, false);
  }

  /** Replaces the address. The pin cannot move while an active order uses the address. */
  async update(userId: string, id: string, input: AddressUpdate) {
    const current = await this.findMine(userId, id);
    const inUse = (await this.idsInUse([id])).has(id);
    const pinMoved = current.lat !== input.pin.lat || current.lng !== input.pin.lng;
    if (pinMoved && inUse) {
      throw new ConflictException('An order on the way uses this address. You can move the pin after it is delivered');
    }
    if (pinMoved) await this.mustBeInZone(input.pin);

    const saved = await this.prisma.address.update({
      where: { id },
      data: {
        label: input.label,
        addressLine: input.addressLine,
        landmark: input.landmark ?? null,
        note: input.note ?? null,
        lat: input.pin.lat,
        lng: input.pin.lng,
        // A moved pin needs a new accuracy; an unchanged pin keeps the old one unless sent.
        pinAccuracyM: pinMoved ? (input.pinAccuracyM ?? null) : (input.pinAccuracyM ?? current.pinAccuracyM),
      },
    });
    return this.view(saved, inUse);
  }

  async setDefault(userId: string, id: string) {
    await this.findMine(userId, id);
    await this.write(async (tx) => {
      await this.clearDefault(tx, userId);
      await tx.address.update({ where: { id }, data: { isDefault: true } });
    });
    return this.list(userId);
  }

  /** Hides the address. If it was the default, the newest other address becomes the default. */
  async remove(userId: string, id: string) {
    const current = await this.findMine(userId, id);
    if ((await this.idsInUse([id])).has(id)) {
      throw new ConflictException('An order on the way uses this address. You can delete it after it is delivered');
    }
    await this.write(async (tx) => {
      await tx.address.update({ where: { id }, data: { active: false, isDefault: false } });
      if (current.isDefault) {
        const next = await tx.address.findFirst({
          where: { userId, active: true },
          orderBy: { createdAt: 'desc' },
        });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
    return this.list(userId);
  }

  // ---------- helpers ----------

  private async findMine(userId: string, id: string) {
    const row = await this.prisma.address.findFirst({ where: { id, userId, active: true } });
    if (!row) throw new NotFoundException('Address not found');
    return row;
  }

  private async mustBeInZone(pin: { lat: number; lng: number }) {
    if (!(await this.zones.covers(pin))) throw new BadRequestException(OUTSIDE_ZONE);
  }

  /** Addresses used by an order that has not finished yet (placed to delivered). */
  private async idsInUse(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const orders = await this.prisma.order.findMany({
      where: { addressId: { in: ids }, status: { notIn: [...FINAL_STATUSES] } },
      select: { addressId: true },
      distinct: ['addressId'],
    });
    return new Set(orders.map((o) => o.addressId!));
  }

  private clearDefault(tx: Prisma.TransactionClient, userId: string) {
    return tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
  }

  /**
   * Runs the steps together (all or nothing). Two saves at the same moment could both try
   * to become the default; the database refuses the second one, and we ask to try again.
   */
  private async write<T>(steps: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(steps);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Your addresses changed at the same time. Please try again');
      }
      throw e;
    }
  }

  /** What the app sees. inUse = an active order uses it (cannot delete or move the pin). */
  private view(a: Address, inUse: boolean) {
    return {
      id: a.id,
      label: a.label,
      addressLine: a.addressLine,
      landmark: a.landmark,
      note: a.note,
      pin: { lat: a.lat, lng: a.lng },
      pinAccuracyM: a.pinAccuracyM,
      isDefault: a.isDefault,
      inUse,
    };
  }
}
