import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class RecommendationEventDto {
  @IsUUID()
  itemId!: string;

  @IsIn(['CLICK', 'ADD_TO_CART'])
  eventType!: 'CLICK' | 'ADD_TO_CART';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  score?: number;
}
