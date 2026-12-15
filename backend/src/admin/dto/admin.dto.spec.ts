import { validate } from 'class-validator';
import { UserRole } from '../../users/entities/user.entity';
import { CreateStaffUserAdminDto } from './admin.dto';

describe('CreateStaffUserAdminDto', () => {
  it('does not allow public customer roles through staff account creation', async () => {
    const input = Object.assign(new CreateStaffUserAdminDto(), {
      fullName: 'Alex Customer',
      email: 'alex@example.com',
      password: 'a-strong-password',
      role: UserRole.CUSTOMER,
    });

    const errors = await validate(input);

    expect(errors.some((error) => error.property === 'role')).toBe(true);
  });
});