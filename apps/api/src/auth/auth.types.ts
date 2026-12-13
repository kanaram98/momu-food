import type { UserRole } from '../generated/prisma/client';

/** Who is calling. The AuthGuard puts this on the request after checking the token. */
export interface AuthUser {
  id: string;
  role: UserRole;
  sessionId: string;
}
