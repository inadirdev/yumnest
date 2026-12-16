import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { HTTP_URL_OPTIONS } from '../../common/http-url';
import { MenuCustomizationGroupDto } from './menu-customization.dto';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function trimStringArray(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map((tag) => trimString(tag))
    : value;
}

export class CreateMenuItemDto {
  @IsUUID()
  restaurantId!: string;

  @IsUUID()
  categoryId!: string;

  @Transform(({ value }) => trimString(value))
 @IsString({ message: 'Menu item name must be a string' })
 @MinLength(1, { message: 'Menu item name is required' })
 @MaxLength(160, {
  message: 'Menu item name cannot exceed 160 characters',
})
name!: string;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @Transform(({ value }) =>
    typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : trimString(value),
  )
  @IsString()
  @Matches(/^\d{1,8}(?:\.\d{1,2})?$/)
  price!: string;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsUrl(HTTP_URL_OPTIONS)
  @MaxLength(2048)
  imageUrl?: string | null;

  @IsInt()
  @Min(0)
  @Max(1440)
  preparationTime!: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @Transform(({ value }) => trimStringArray(value))
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  dietaryTags?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => MenuCustomizationGroupDto)
  customizationGroups?: MenuCustomizationGroupDto[];
}
