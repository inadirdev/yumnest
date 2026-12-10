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
} from 'class-validator';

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
  maxSelections!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => MenuCustomizationOptionDto)
  options!: MenuCustomizationOptionDto[];
}
