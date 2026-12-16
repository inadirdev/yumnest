import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ValidateOfferDto } from './offer.dto';
describe('ValidateOfferDto', () => {
  const restaurantId = 'a7d13927-e4ea-4d64-a38c-63a03b457b4f';
  const input = { restaurantId, code: ' save10 ', subtotal: 650.5 };
  it('accepts and normalizes valid input', () => {
    const dto = plainToInstance(ValidateOfferDto, input);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.code).toBe('SAVE10');
    expect(dto.subtotal).toBe('650.5');
  });
  it.each<[string, unknown]>([
    ['code', 'ab'],
    ['code', 'SAVE-10'],
    ['code', 'a'.repeat(21)],
    ['subtotal', '-10'],
    ['subtotal', '123.456'],
  ])('rejects invalid %s (case %#)', (field, value) => {
    const dto = plainToInstance(ValidateOfferDto, { ...input, [field]: value });
    expect(validateSync(dto).map((error) => error.property)).toContain(field);
  });
});
