import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

/** Student profile and accepted terms (doc 01 S-AUTH-03, 04; doc 05 "consents"). */
@Module({
  imports: [AuthModule], // AuthGuard
  controllers: [ProfileController],
  providers: [ProfileService],
  exports: [ProfileService], // orders check that the first-time profile is done
})
export class ProfileModule {}
