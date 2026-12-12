import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * The one shared connection to the database.
 * Any service can ask for it in its constructor, e.g.
 *   constructor(private readonly prisma: PrismaService) {}
 */
@Injectable() // "NestJS, you may hand this to anyone who asks for it"
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Same PostgreSQL "plug" as in prisma/seed.ts. DATABASE_URL comes from the root .env.
    super({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  }

  async onModuleInit() {
    await this.$connect(); // connect when the API starts
  }

  async onModuleDestroy() {
    await this.$disconnect(); // hang up when the API stops
  }
}
