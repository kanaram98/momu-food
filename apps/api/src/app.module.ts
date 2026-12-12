import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { ShopsModule } from './shops/shops.module';

@Module({
  imports: [PrismaModule, ShopsModule], // feature modules go here; each brings its own controller + service
  controllers: [HealthController],
})
export class AppModule {}