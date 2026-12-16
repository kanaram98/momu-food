import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { OrdersModule } from './orders/orders.module';
import { PartnerModule } from './partner/partner.module';
import { PlacesModule } from './places/places.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfileModule } from './profile/profile.module';
import { PushModule } from './push/push.module';
import { RedisModule } from './redis/redis.module';
import { RiderModule } from './rider/rider.module';
import { ShopsModule } from './shops/shops.module';
import { WalletModule } from './wallet/wallet.module';
import { LedgerModule } from './ledger/ledger.service';

@Module({
  // Feature modules go here; each brings its own controller + service.
  imports: [PrismaModule, LedgerModule, RedisModule, AuthModule, PushModule, ShopsModule, OrdersModule, PartnerModule, RiderModule, PlacesModule, ProfileModule, WalletModule],
  controllers: [HealthController],
})
export class AppModule {}
