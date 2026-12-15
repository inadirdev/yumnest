import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  registerDecorator,
} from 'class-validator';
import type { ValidationArguments, ValidationOptions } from 'class-validator';

export class MenuCustomizationOptionDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @Transform(({ value }) =>
    typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : typeof value === 'string'
        ? value.trim()
        : value,
  )
  @IsString()
  @Matches(/^\d{1,8}(?:\.\d{1,2})?$/)
  price!: string;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class MenuCustomizationGroupDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsInt()
  @Min(0)
  @Max(20)
  minSelections!: number;

  @IsInt()
  @Min(1)
  @Max(20)
  @SelectionBounds()
  maxSelections!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => MenuCustomizationOptionDto)
  options!: MenuCustomizationOptionDto[];
}

function SelectionBounds(validationOptions?: ValidationOptions): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'selectionBounds',
      target: target.constructor,
      propertyName: propertyKey.toString(),
      options: validationOptions,
      validator: {
        validate(_value: unknown, args: ValidationArguments): boolean {
          const group = args.object as MenuCustomizationGroupDto;
          return (
            Number.isInteger(group.minSelections) &&
            Number.isInteger(group.maxSelections) &&
            Array.isArray(group.options) &&
            group.minSelections <= group.maxSelections &&
            group.maxSelections <= group.options.length
          );
        },
        defaultMessage(): string {
          return 'maxSelections must be between minSelections and the number of options';
        },
      },
    });
  };
}
