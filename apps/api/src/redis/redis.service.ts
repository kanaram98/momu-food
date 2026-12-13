import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';

/**
 * One shared Redis connection. Redis keeps short-lived data in memory:
 * OTP codes (5 minutes), wrong-try counters and login locks (doc 05 section 10).
 */
@Injectable()
export class RedisService extends Redis implements OnModuleDestroy {
  constructor() {
    super(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: 2 });
  }

  async onModuleDestroy() {
    await this.quit();
  }
}
