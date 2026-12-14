import { BadRequestException, Injectable } from '@nestjs/common';
import { TERMS_VERSION, type ProfileData, type ProfileSetupData } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Student profile (doc 01 S-AUTH-03, 04). The first-time setup saves the name and records the
 * accepted Terms and Privacy Policy (doc 05 "consents") in one step.
 */
@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        name: true,
        secondPhone: true,
        language: true,
        consents: {
          where: { docVersion: TERMS_VERSION, withdrawnAt: null, kind: { in: ['terms', 'privacy'] } },
          select: { kind: true },
        },
      },
    });
    const { consents, ...profile } = user;
    const accepted = new Set(consents.map((c) => c.kind));
    return {
      ...profile,
      termsVersion: TERMS_VERSION,
      /** True until the student has a name and accepted the current Terms and Privacy Policy. */
      needsSetup: !profile.name || !accepted.has('terms') || !accepted.has('privacy'),
    };
  }

  /** First-time profile. Also used again when a new terms version has to be accepted. */
  async setup(userId: string, input: ProfileSetupData, ip: string | undefined) {
    const phone = await this.loginPhone(userId);
    this.checkSecondPhone(phone, input.secondPhone);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { name: input.name, secondPhone: input.secondPhone ?? null, language: input.language },
      }),
      this.prisma.consent.createMany({
        data: (['terms', 'privacy'] as const).map((kind) => ({ userId, kind, docVersion: TERMS_VERSION, ip })),
      }),
    ]);
    return this.get(userId);
  }

  /** Edit name, second phone and language. The login phone can't be changed here (S-AUTH-04). */
  async update(userId: string, input: ProfileData) {
    const phone = await this.loginPhone(userId);
    this.checkSecondPhone(phone, input.secondPhone);
    await this.prisma.user.update({
      where: { id: userId },
      data: { name: input.name, secondPhone: input.secondPhone ?? null, language: input.language },
    });
    return this.get(userId);
  }

  private async loginPhone(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
    return u.phone;
  }

  private checkSecondPhone(loginPhone: string, second: string | undefined) {
    if (second && second === loginPhone) {
      throw new BadRequestException('The second phone must be different from your login number');
    }
  }
}
