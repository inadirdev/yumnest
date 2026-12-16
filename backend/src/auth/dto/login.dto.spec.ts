import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LoginDto } from './login.dto';

describe('LoginDto', () => {
  it('normalizes email while preserving password spaces', () => {
    const dto = plainToInstance(LoginDto, {
      email: '  Rider@Example.com ',
      password: ' password with spaces ',
    });
    expect(dto.email).toBe('rider@example.com');
    expect(dto.password).toBe(' password with spaces ');
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('enforces the 72-byte boundary with multi-byte characters', () => {
    const dto = plainToInstance(LoginDto, {
      email: 'owner@example.com',
      password: 'é'.repeat(36),
    });
    expect(validateSync(dto)).toHaveLength(0);
    dto.password += 'x';
    expect(validateSync(dto).map((error) => error.property)).toEqual([
      'password',
    ]);
  });
});
