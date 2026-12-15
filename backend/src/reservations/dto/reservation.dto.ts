import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ReservationStatus } from '../entities/reservation.entity';

export class CreateReservationDto {
  @IsUUID()
  restaurantId!: string;

  @IsOptional()
  @IsUUID()
  tableId?: string;

  @IsDateString()
  reservationDate!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  reservationTime!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  partySize!: number;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(500)
  specialRequest?: string;
}

export class UpdateReservationStatusDto {
  @IsEnum(ReservationStatus)
  status!: ReservationStatus;
}
