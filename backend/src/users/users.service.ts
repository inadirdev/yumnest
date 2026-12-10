import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity';

export interface CreateCustomerInput {
  fullName: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOneBy({
      email: email.trim().toLowerCase(),
    });
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOneBy({ id });
  }

  createCustomer(input: CreateCustomerInput): Promise<User> {
    const user = this.usersRepository.create({
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.passwordHash,
      phone: input.phone?.trim() || null,
      role: UserRole.CUSTOMER,
      isActive: true,
    });

    return this.usersRepository.save(user);
  }
}
