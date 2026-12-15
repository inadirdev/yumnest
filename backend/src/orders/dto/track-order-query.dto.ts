import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength } from 'class-validator';

const ORDER_NUMBER_PATTERN =
  /^ORD-([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export class TrackOrderQueryDto {
  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }
    const trimmed = value.trim().replace(/^#/, '');
    const match = ORDER_NUMBER_PATTERN.exec(trimmed);
    if (!match) {
      return trimmed;
    }
    return `ORD-${match[1].toLowerCase()}`;
  })
  @IsString()
  @MaxLength(40)
  @Matches(ORDER_NUMBER_PATTERN, {
    message: 'orderNumber must be an order ID',
  })
  orderNumber!: string;
}
