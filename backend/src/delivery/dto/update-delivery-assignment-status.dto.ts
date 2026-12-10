import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { DeliveryStatus } from '../entities/delivery-assignment.entity';

export class UpdateDeliveryAssignmentStatusDto {
  @IsEnum(DeliveryStatus)
  status!: DeliveryStatus;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
