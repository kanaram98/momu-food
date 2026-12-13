import { BadRequestException, PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

/**
 * Checks a request body against a rule set from @momu/shared before the controller sees it.
 * Bad input gets a 400 with a list of what is wrong; good input comes out cleaned
 * (spaces trimmed, phone numbers in +91 format, defaults filled in).
 *
 * Use:  @Body(new ZodValidationPipe(someSchema)) body: SomeInput
 */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Some fields are not valid',
        errors: result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      });
    }
    return result.data;
  }
}
