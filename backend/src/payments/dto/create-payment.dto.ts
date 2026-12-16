import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CreateOrderDto } from '../../orders/dto/create-order.dto';
import { OrderPaymentMethod } from '../../orders/entities/order.entity';
import { PaymentStatus } from '../enums/payment-status.enum';

export class CreatePaymentDto extends CreateOrderDto {
  @IsUUID()
  idempotencyKey!: string;
}

export class RetryPaymentDto {
  @IsUUID()
  idempotencyKey!: string;
}

export class AdminPaymentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: string;

  @IsOptional()
  @IsEnum(OrderPaymentMethod)
  paymentMethod?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}