import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User, UserRole } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let usersService: UsersService;
  const repository = {
    create: jest.fn((values: Partial<User>) =>
      Object.assign(new User(), values),
    ),
    save: jest.fn(async (user: User) => user),
    findOneBy: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const app: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repository },
      ],
    }).compile();
    usersService = app.get<UsersService>(UsersService);
  });

  it('always persists new public customers with the CUSTOMER role', async () => {
    await usersService.createCustomer({
      fullName: 'Alex Customer',
      email: 'alex@example.com',
      passwordHash: 'bcrypt-hash',
    });

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'alex@example.com',
        password: 'bcrypt-hash',
        role: UserRole.CUSTOMER,
        isActive: true,
      }),
    );
    expect(repository.save).toHaveBeenCalled();
  });
});
