import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { OrdersModule } from './orders/orders.module';
import { PartnerModule } from './partner/partner.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { ShopsModule } from './shops/shops.module';

@Module({
  // Feature modules go here; each brings its own controller + service.
  imports: [PrismaModule, RedisModule, AuthModule, ShopsModule, OrdersModule, PartnerModule],
  controllers: [HealthController],
})
export class AppModule {}
