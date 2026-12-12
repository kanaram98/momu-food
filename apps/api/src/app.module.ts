import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

// One folder per backend module (auth, users, shops, menu, orders, dispatch, ledger …) goes here,
// as planned in "06 Backend and API".
@Module({ controllers: [HealthController] })
export class AppModule {}
