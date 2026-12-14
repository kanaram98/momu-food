import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RiderService {
  constructor(private readonly prisma: PrismaService) {}

  /** The rider's own profile and state (Home, Profile and Setup screens). */
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        phone: true,
        rider: {
          select: {
            code: true,
            state: true,
            paused: true,
            pauseReason: true,
            kycStatus: true,
            bikeNo: true,
            upiId: true,
            emergencyPhone: true,
            cashLimitPaise: true,
          },
        },
      },
    });
    if (!user?.rider) throw new ForbiddenException('Not registered with Momu. Call Momu to join as a rider');
    const { rider, ...person } = user;
    return {
      ...person,
      ...rider,
      // Doc 03 R-AUTH-02 / R-STATE-01: verified documents and not paused.
      canGoAvailable: rider.kycStatus === 'verified' && !rider.paused,
    };
  }
}
