import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateTableDto } from './create-table.dto';
describe('CreateTableDto', () => {
  const restaurantId = 'a7d13927-e4ea-4d64-a38c-63a03b457b4f';
  const input = { restaurantId, label: '  Patio 2  ', seats: '30' };
  it('accepts and normalizes valid input', () => {
    const dto = plainToInstance(CreateTableDto, input);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.label).toBe('Patio 2');
    expect(dto.seats).toBe(30);
  });
  it.each<[string, unknown]>([
    ['label', '   '],
    ['label', 'a'.repeat(41)],
    ['seats', 0],
    ['seats', 31],
    ['seats', 1.5],
  ])('rejects invalid %s (case %#)', (field, value) => {
    const dto = plainToInstance(CreateTableDto, { ...input, [field]: value });
    expect(validateSync(dto).map((error) => error.property)).toContain(field);
  });
});
