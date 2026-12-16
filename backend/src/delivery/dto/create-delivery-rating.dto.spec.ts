import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateDeliveryRatingDto } from './create-delivery-rating.dto';
describe('CreateDeliveryRatingDto', () => {
  const input = { rating: '5', comment: '  On time  ' };
  it('accepts and normalizes valid input', () => {
    const dto = plainToInstance(CreateDeliveryRatingDto, input);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.rating).toBe(5);
    expect(dto.comment).toBe('On time');
  });
  it.each<[string, unknown]>([
    ['rating', 0],
    ['rating', 6],
    ['rating', 3.5],
    ['comment', 'x'.repeat(501)],
  ])('rejects invalid %s (case %#)', (field, value) => {
    const dto = plainToInstance(CreateDeliveryRatingDto, {
      ...input,
      [field]: value,
    });
    expect(validateSync(dto).map((error) => error.property)).toContain(field);
  });
  it('omits blank feedback', () => {
    const dto = plainToInstance(CreateDeliveryRatingDto, {
      rating: 1,
      comment: '   ',
    });
    expect(dto.comment).toBeUndefined();
    expect(validateSync(dto)).toHaveLength(0);
  });
});
