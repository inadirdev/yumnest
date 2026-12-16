import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RegisterDto } from './register.dto';

describe('RegisterDto', () => {
  const input = {
    fullName: '  Sample Owner  ',
    email: ' Person@Example.com ',
    password: 'Example123!',
    phone: '   ',
  };

  it('trims the name and treats a blank optional phone as absent', () => {
    const dto = plainToInstance(RegisterDto, input);
    expect(dto.fullName).toBe('Sample Owner');
    expect(dto.email).toBe('person@example.com');
    expect(dto.phone).toBeUndefined();
    expect(validateSync(dto)).toHaveLength(0);
  });

  it.each([
    ['fullName', '   '],
    ['email', 'bad-email'],
    ['password', 'short'],
    ['phone', '123'],
  ])('rejects invalid %s', (field, value) => {
    const dto = plainToInstance(RegisterDto, { ...input, [field]: value });
    expect(validateSync(dto).map((error) => error.property)).toEqual([field]);
  });
});
