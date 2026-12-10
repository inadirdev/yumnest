import {
  registerDecorator,
  ValidationArguments,
} from 'class-validator';
import type { ValidationOptions } from 'class-validator';

export function MaxUtf8Bytes(
  maximum: number,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'maxUtf8Bytes',
      target: target.constructor,
      propertyName: propertyKey.toString(),
      constraints: [maximum],
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          return (
            typeof value === 'string' &&
            Buffer.byteLength(value, 'utf8') <= args.constraints[0]
          );
        },
        defaultMessage(args: ValidationArguments): string {
          return `${args.property} must be at most ${args.constraints[0]} UTF-8 bytes`;
        },
      },
    });
  };
}
