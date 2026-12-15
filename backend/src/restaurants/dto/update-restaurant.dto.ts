import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  CONTACT_PHONE_MESSAGE,
  CONTACT_PHONE_PATTERN,
  emptyPhoneToNull,
} from '../../common/contact-phone';
import { HTTP_URL_OPTIONS } from '../../common/http-url';
import { CreateRestaurantDto } from './create-restaurant.dto';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class UpdateRestaurantDto implements Partial<CreateRestaurantDto> {
  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name?: string;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  cuisine?: string;

  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  address?: string;

  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  city?: string;

  @Transform(({ value }) => emptyPhoneToNull(value))
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(CONTACT_PHONE_PATTERN, { message: CONTACT_PHONE_MESSAGE })
  phone?: string | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsUrl(HTTP_URL_OPTIONS)
  @MaxLength(2048)
  imageUrl?: string | null;
}
