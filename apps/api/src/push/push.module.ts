import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PushController } from './push.controller';
import { PushService } from './push.service';

/** Global so the order, shop and rider modules can send alerts without importing it. */
@Global()
@Module({
  imports: [AuthModule], // AuthGuard
  controllers: [PushController],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
