import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserRole } from '../generated/prisma/client';
import type { AuthUser } from './auth.types';

export const ROLES_KEY = 'roles';

/** Only these roles may call the route, e.g. @Roles('shop_owner', 'shop_staff'). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** Gives the controller the logged-in user: someRoute(@CurrentUser() user: AuthUser). */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
