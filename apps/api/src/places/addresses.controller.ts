import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { addressInputSchema, addressUpdateSchema, type AddressData, type AddressUpdate } from '@momu/shared';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AddressesService } from './addresses.service';

/** Student app: saved delivery addresses (doc 01 S-ADDR-01 to 04). Needs a student login. */
@Controller('addresses')
@UseGuards(AuthGuard)
@Roles('student')
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get() // GET /v1/addresses  (default first)
  list(@CurrentUser() user: AuthUser) {
    return this.addresses.list(user.id);
  }

  @Post() // POST /v1/addresses  { label?, addressLine, landmark?, note?, pin, pinAccuracyM?, isDefault? }
  create(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(addressInputSchema)) body: AddressData) {
    return this.addresses.create(user.id, body);
  }

  @Put(':id') // PUT /v1/addresses/<id>  (the whole address again)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(addressUpdateSchema)) body: AddressUpdate,
  ) {
    return this.addresses.update(user.id, id, body);
  }

  @Post(':id/default') // POST /v1/addresses/<id>/default  -> the updated list
  @HttpCode(200)
  setDefault(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.addresses.setDefault(user.id, id);
  }

  @Delete(':id') // DELETE /v1/addresses/<id>  -> the updated list
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.addresses.remove(user.id, id);
  }
}
