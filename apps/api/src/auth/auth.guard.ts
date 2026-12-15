import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '../generated/prisma/client';
import { sha256 } from '../common/hash';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY } from './decorators';

/**
 * The "security guard at the door" for protected routes.
 * 1. Reads "Authorization: Bearer <token>".
 * 2. Finds the session by the token's hash; it must not be expired or logged out.
 * 3. The user must be active (or a paused student) and have one of the roles named in @Roles(...).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Please log in');

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: { select: { id: true, role: true, status: true } } },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Your login has ended. Please log in again');
    }
    // A paused student can still use the app; ordering checks the status (doc 01 S-AUTH-05).
    const pausedStudent = session.user.status === 'paused' && session.user.role === 'student';
    if (session.user.status !== 'active' && !pausedStudent) throw new ForbiddenException('This account is not active');

    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (roles && !roles.includes(session.user.role)) {
      throw new ForbiddenException('You are not allowed to do this');
    }

    req.user = { id: session.user.id, role: session.user.role, sessionId: session.id };
    return true;
  }
}
