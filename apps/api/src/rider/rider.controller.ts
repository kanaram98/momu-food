import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { RiderService } from './rider.service';

/**
 * Everything the rider app ("Momu Rider") calls. All routes start with /v1/rider and need
 * a rider login. The rider is found from the login, never from the URL.
 * Phase R0 has only "me"; going Available, offers and delivery steps come in R1-R3.
 */
@Controller('rider')
@UseGuards(AuthGuard)
@Roles('rider')
export class RiderController {
  constructor(private readonly rider: RiderService) {}

  @Get('me') // GET /v1/rider/me
  me(@CurrentUser() user: AuthUser) {
    return this.rider.me(user.id);
  }
}
