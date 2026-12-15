import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import {
  FINAL_STATUSES,
  TERMS_VERSION,
  type ProfileData,
  type ProfileSetupData,
} from '@momu/shared';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Student profile (doc 01 S-AUTH-03, 04). The first-time setup saves the name and records the
 * accepted Terms and Privacy Policy (doc 05 "consents") in one step.
 */
@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async get(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        name: true,
        secondPhone: true,
        language: true,
        status: true,
        statusReason: true,
        dues: {
          where: { settledAt: null },
          orderBy: { createdAt: 'desc' },
          select: { id: true, amountPaise: true, reason: true, createdAt: true, orderId: true },
        },
        consents: {
          where: {
            docVersion: TERMS_VERSION,
            withdrawnAt: null,
            kind: { in: ['terms', 'privacy'] },
          },
          select: { kind: true },
        },
      },
    });
    const { consents, ...profile } = user;
    const accepted = new Set(consents.map((c) => c.kind));
    return {
      ...profile,
      /** Money owed to Momu, e.g. a late cancel fee (doc 01 S-ORD-04); paid with the next order later. */
      duesPaise: profile.dues.reduce((sum, d) => sum + d.amountPaise, 0),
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
        data: {
          name: input.name,
          secondPhone: input.secondPhone ?? null,
          language: input.language,
        },
      }),
      this.prisma.consent.createMany({
        data: (['terms', 'privacy'] as const).map((kind) => ({
          userId,
          kind,
          docVersion: TERMS_VERSION,
          ip,
        })),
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

  /**
   * Delete my account (doc 01 S-AUTH-06), after a fresh OTP. Not while an order is on its way.
   * Personal details are wiped; orders stay for the shop's and Momu's accounts, without the
   * address or pin. The same number can sign up again later as a new account.
   */
  async deleteAccount(userId: string, code: string) {
    const phone = await this.loginPhone(userId);
    await this.auth.checkCode(phone, code);
    const live = await this.prisma.order.count({
      where: { studentId: userId, status: { notIn: [...FINAL_STATUSES] } },
    });
    if (live > 0)
      throw new ConflictException(
        'You have an order on the way. Delete your account after it arrives',
      );

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          phone: `deleted:${userId}`,
          name: null,
          secondPhone: null,
          status: 'removed',
          statusReason: 'Deleted by the student',
        },
      }),
      this.prisma.address.updateMany({
        where: { userId },
        data: {
          addressLine: '(deleted)',
          landmark: null,
          note: null,
          lat: 0,
          lng: 0,
          pinAccuracyM: null,
          active: false,
          isDefault: false,
        },
      }),
      this.prisma.order.updateMany({
        where: { studentId: userId },
        data: {
          dropSnapshot: { line: '(deleted)' },
          dropLat: null,
          dropLng: null,
          studentNote: null,
        },
      }),
      this.prisma.pushSubscription.deleteMany({ where: { userId } }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    return { deleted: true };
  }

  /** Help > Report a problem (doc 01 S-HELP-01). Read by Momu in the admin app (later). */
  async reportProblem(userId: string, text: string) {
    await this.prisma.problemReport.create({ data: { userId, app: 'student', text } });
    return { ok: true };
  }

  private async loginPhone(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phone: true },
    });
    return u.phone;
  }

  private checkSecondPhone(loginPhone: string, second: string | undefined) {
    if (second && second === loginPhone) {
      throw new BadRequestException('The second phone must be different from your login number');
    }
  }
}
