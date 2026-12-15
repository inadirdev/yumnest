import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class UpdatePreferencesDto {
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
      : value,
  )
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  preferredCuisines?: string[];

  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
      : value,
  )
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  dietaryRestrictions?: string[];

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,8}(?:\.\d{1,2})?$/)
  minPrice?: string | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,8}(?:\.\d{1,2})?$/)
  maxPrice?: string | null;
}
