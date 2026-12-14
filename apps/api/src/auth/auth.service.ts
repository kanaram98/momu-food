import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { LoginApp, OtpRequestInput, OtpVerifyInput } from '@momu/shared';
import { digits, newToken, sameHash, sha256 } from '../common/hash';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

// Doc 05 section 9 [Proposal]: 6 digits, 5 minutes, 5 tries, 15-minute lock, 3 requests per 10 minutes.
const OTP_TTL_SEC = 5 * 60;
const OTP_MAX_TRIES = 5;
const LOCK_SEC = 15 * 60;
const MAX_REQUESTS = 3;
const REQUEST_WINDOW_SEC = 10 * 60;
// Riders stay logged in for 90 days (doc 03 R-AUTH-01 [Proposal]); others 30 days.
const SESSION_DAYS: Record<LoginApp, number> = { student: 30, partner: 30, rider: 90 };

@Injectable()
export class AuthService {
  private readonly log = new Logger('OTP');

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** Step 1 of login: make a 6-digit code and "send" it (printed in the console for now). */
  async requestOtp({ phone, app }: OtpRequestInput) {
    // Shop and rider apps: only numbers Momu registered.
    if (app === 'partner') await this.findShopUser(phone);
    if (app === 'rider') await this.findRiderUser(phone);

    await this.refuseIfLocked(phone);

    // At most 3 OTPs per 10 minutes per number (stops SMS cost abuse later).
    const rateKey = `otp-rate:${phone}`;
    const count = await this.redis.incr(rateKey);
    if (count === 1) await this.redis.expire(rateKey, REQUEST_WINDOW_SEC);
    if (count > MAX_REQUESTS) {
      throw new HttpException('Too many OTP requests. Try again in a few minutes', HttpStatus.TOO_MANY_REQUESTS);
    }

    const code = digits(6);
    // Store only the hash and the tries left, never the code itself.
    await this.redis
      .multi()
      .hset(`otp:${phone}`, { hash: sha256(`${phone}:${code}`), tries: OTP_MAX_TRIES })
      .expire(`otp:${phone}`, OTP_TTL_SEC)
      .exec();

    const mode = process.env.OTP_MODE;
    if (mode === 'console' || mode === 'screen') {
      this.log.warn(`OTP for ${phone} (${app} app): ${code}   [${mode} mode, no SMS sent]`);
    } else {
      // SMS needs a paid provider and the owner's OK (CLAUDE.md "No spending").
      throw new ServiceUnavailableException('SMS sending is not set up yet');
    }
    // "screen" = test deployments with fake numbers only: the app shows the code, so testers
    // need no SMS. Never use it with real users: anyone could log in as any number.
    return { sent: true, expiresInSec: OTP_TTL_SEC, ...(mode === 'screen' ? { demoCode: code } : {}) };
  }

  /** Step 2 of login: check the code, then give the app a login token. */
  async verifyOtp({ phone, app, code }: OtpVerifyInput) {
    await this.refuseIfLocked(phone);

    const key = `otp:${phone}`;
    const saved = await this.redis.hgetall(key);
    if (!saved.hash) throw new UnauthorizedException('OTP expired. Ask for a new one');

    if (!sameHash(saved.hash, sha256(`${phone}:${code}`))) {
      const left = await this.redis.hincrby(key, 'tries', -1);
      if (left <= 0) {
        await this.redis.multi().del(key).set(`otp-lock:${phone}`, '1', 'EX', LOCK_SEC).exec();
        throw new HttpException('Too many wrong tries. Login is locked for 15 minutes', HttpStatus.TOO_MANY_REQUESTS);
      }
      throw new UnauthorizedException(`Wrong OTP. ${left} tries left`);
    }
    await this.redis.del(key); // a code works only once

    const user =
      app === 'partner'
        ? await this.findShopUser(phone)
        : app === 'rider'
          ? await this.findRiderUser(phone)
          : await this.findOrCreateStudent(phone);

    const token = newToken();
    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        app,
        expiresAt: new Date(Date.now() + SESSION_DAYS[app] * 24 * 60 * 60 * 1000),
      },
    });
    return { token, user: { id: user.id, name: user.name, role: user.role } };
  }

  async logout(sessionId: string) {
    await this.prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    return { loggedOut: true };
  }

  me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, phone: true, name: true, role: true },
    });
  }

  private async refuseIfLocked(phone: string) {
    if (await this.redis.exists(`otp-lock:${phone}`)) {
      throw new HttpException('Too many wrong tries. Try again later', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  /** Shop owners and staff are added by Momu (admin), never by signing up themselves. */
  private async findShopUser(phone: string) {
    const user = await this.prisma.user.findUnique({
      where: { phone },
      include: { shopStaff: { where: { active: true }, select: { id: true } } },
    });
    const isShopRole = user?.role === 'shop_owner' || user?.role === 'shop_staff';
    if (!user || !isShopRole || user.shopStaff.length === 0) {
      throw new ForbiddenException('This number is not registered for a shop. Call Momu to join');
    }
    if (user.status !== 'active') throw new ForbiddenException('This account is not active');
    return user;
  }

  /** Riders are added by Momu (admin) after checking their documents, never by signing up. */
  private async findRiderUser(phone: string) {
    const user = await this.prisma.user.findUnique({
      where: { phone },
      include: { rider: { select: { userId: true } } },
    });
    if (!user || user.role !== 'rider' || !user.rider) {
      throw new ForbiddenException('Not registered with Momu. Call Momu to join as a rider');
    }
    if (user.status !== 'active') throw new ForbiddenException('This account is not active');
    return user;
  }

  /** Students sign up just by logging in the first time. */
  private async findOrCreateStudent(phone: string) {
    const user = await this.prisma.user.upsert({
      where: { phone },
      update: {},
      create: { phone, role: 'student' },
    });
    if (user.role !== 'student') throw new ForbiddenException('Use the app for your account type');
    if (user.status !== 'active') throw new ForbiddenException('This account is not active');
    return user;
  }
}
