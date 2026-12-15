import { Injectable, Logger } from '@nestjs/common';
import webpush from 'web-push';
import type { PushSubscriptionInput } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Web push alerts (doc 01 S-NOTIF-01, doc 02 P-NOTIF-01). Uses the free browser push
 * services, no paid account. It needs VAPID keys in env vars (see .env.example):
 * VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT. Without them push is off and
 * the apps simply don't offer it.
 */
@Injectable()
export class PushService {
  private readonly log = new Logger(PushService.name);
  private readonly publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;
  private readonly on: boolean;

  constructor(private readonly prisma: PrismaService) {
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
    const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:support@example.com';
    this.on = !!(this.publicKey && privateKey);
    if (this.on) webpush.setVapidDetails(subject, this.publicKey!, privateKey!);
  }

  /** The public key the browser needs to subscribe, or null when push is off. */
  key() {
    return { publicKey: this.on ? this.publicKey : null };
  }

  async subscribe(userId: string, app: 'student' | 'partner', sub: PushSubscriptionInput) {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      create: { userId, app, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
      update: { userId, app, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    });
    return { ok: true };
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { ok: true };
  }

  /** Tell the student who placed this order. Never throws: an alert is a nice-to-have. */
  async toStudent(orderId: string, title: string, body: string) {
    if (!this.on) return;
    try {
      const o = await this.prisma.order.findUnique({ where: { id: orderId }, select: { studentId: true } });
      if (o) await this.toUser(o.studentId, 'student', { title, body, url: `/orders/${orderId}` });
    } catch (e) {
      this.log.warn(`Push to student failed: ${(e as Error).message}`);
    }
  }

  private async toUser(userId: string, app: string, payload: { title: string; body: string; url: string }) {
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId, app } });
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify(payload),
            { TTL: 15 * 60 },
          );
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          // 404/410: the browser dropped this subscription, so forget it.
          if (code === 404 || code === 410) await this.prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
          else this.log.warn(`Push failed (${code ?? 'no code'})`);
        }
      }),
    );
  }
}
