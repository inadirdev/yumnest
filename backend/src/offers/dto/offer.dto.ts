import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { DiscountType } from '../entities/offer.entity';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateOfferDto {
  @IsUUID()
  restaurantId!: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9]{3,20}$/, {
    message: 'Offer code must be 3 to 20 letters or numbers.',
  })
  code!: string;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @Transform(({ value }) =>
    typeof value === 'number' ? String(value) : trimString(value),
  )
  @IsString()
  @Matches(/^\d{1,8}(?:\.\d{1,2})?$/)
  discountValue!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}

export class ValidateOfferDto {
  @IsUUID()
  restaurantId!: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9]{3,20}$/, {
    message: 'Offer code must be 3 to 20 letters or numbers.',
  })
  code!: string;

  @Transform(({ value }) =>
    typeof value === 'number' ? String(value) : trimString(value),
  )
  @IsString()
  @Matches(/^\d{1,10}(?:\.\d{1,2})?$/)
  subtotal!: string;
}

export class OfferListQueryDto {
  @IsUUID()
  restaurantId!: string;
}
