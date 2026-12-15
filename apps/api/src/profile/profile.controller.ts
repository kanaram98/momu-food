import { Body, Controller, Get, HttpCode, Ip, Patch, Post, UseGuards } from '@nestjs/common';
import {
  deleteAccountSchema,
  problemReportSchema,
  profileSchema,
  profileSetupSchema,
  type ProfileData,
  type ProfileSetupData,
} from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileService } from './profile.service';

/** Student app: my profile (doc 01 S-AUTH-03, 04). Needs a student login. */
@Controller('profile')
@UseGuards(AuthGuard)
@Roles('student')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get() // GET /v1/profile  -> { phone, name, secondPhone, language, status, statusReason, dues, duesPaise, needsSetup, termsVersion }
  get(@CurrentUser() user: AuthUser) {
    return this.profile.get(user.id);
  }

  @Post('setup') // POST /v1/profile/setup  { name, secondPhone?, language, acceptTerms: true }
  @HttpCode(200)
  setup(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(profileSetupSchema)) body: ProfileSetupData,
    @Ip() ip: string, // the visitor's address, saved with the consent as proof
  ) {
    return this.profile.setup(user.id, body, ip);
  }

  @Patch() // PATCH /v1/profile  { name, secondPhone?, language }
  update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(profileSchema)) body: ProfileData,
  ) {
    return this.profile.update(user.id, body);
  }

  @Post('delete') // POST /v1/profile/delete  { code }: ask for an OTP first (POST /v1/auth/otp/request)
  @HttpCode(200)
  remove(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(deleteAccountSchema)) body: { code: string },
  ) {
    return this.profile.deleteAccount(user.id, body.code);
  }

  @Post('problems') // POST /v1/profile/problems  { text }: Help > Report a problem
  @HttpCode(200)
  report(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(problemReportSchema)) body: { text: string },
  ) {
    return this.profile.reportProblem(user.id, body.text);
  }
}
