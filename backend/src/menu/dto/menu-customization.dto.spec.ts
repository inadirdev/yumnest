import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { MenuCustomizationGroupDto } from './menu-customization.dto';
describe('MenuCustomizationGroupDto', () => {
  const input = {
    name: ' Toppings ',
    minSelections: 1,
    maxSelections: 2,
    options: [
      { name: 'Olives', price: 0 },
      { name: 'Cheese', price: '50.00' },
    ],
  };
  it('accepts and normalizes valid input', () => {
    const dto = plainToInstance(MenuCustomizationGroupDto, input);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.name).toBe('Toppings');
    expect(dto.options[0].price).toBe('0');
  });
  it.each<[string, unknown]>([
    ['minSelections', -1],
    ['maxSelections', 3],
    ['maxSelections', 0],
    ['options', []],
  ])('rejects invalid %s (case %#)', (field, value) => {
    const dto = plainToInstance(MenuCustomizationGroupDto, {
      ...input,
      [field]: value,
    });
    expect(validateSync(dto).map((error) => error.property)).toContain(field);
  });
  it('rejects a minimum above the maximum', () => {
    const dto = plainToInstance(MenuCustomizationGroupDto, {
      ...input,
      minSelections: 2,
      maxSelections: 1,
    });
    expect(
      validateSync(dto).find((e) => e.property === 'maxSelections')
        ?.constraints,
    ).toHaveProperty('selectionBounds');
  });
});
