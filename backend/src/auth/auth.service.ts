import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { QueryFailedError } from 'typeorm';
import { CreateCustomerInput, UsersService } from '../users/users.service';
import {
  SafeUserProfile,
  toSafeUserProfile,
} from '../users/safe-user-profile';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(
    input: RegisterDto,
  ): Promise<{ user: SafeUserProfile }> {
    const email = input.email.trim().toLowerCase();
    if (await this.usersService.findByEmail(email)) {
      throw new ConflictException('Email is already registered');
    }

    const customer: CreateCustomerInput = {
      fullName: input.fullName.trim(),
      email,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      phone: input.phone?.trim() || null,
    };

    let user;
    try {
      user = await this.usersService.createCustomer(customer);
    } catch (error) {
      if (isEmailUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }

    return { user: toSafeUserProfile(user) };
  }

  async login(
    input: LoginDto,
  ): Promise<{
    accessToken: string;
    tokenType: 'Bearer';
    user: SafeUserProfile;
  }> {
    const user = await this.usersService.findByEmail(
      input.email.trim().toLowerCase(),
    );
    if (
      !user ||
      !(await bcrypt.compare(input.password, user.password)) ||
      !user.isActive
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      tokenType: 'Bearer',
      user: toSafeUserProfile(user),
    };
  }
}

function isEmailUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }

  const driverError: unknown = error.driverError;
  return (
    typeof driverError === 'object' &&
    driverError !== null &&
    Reflect.get(driverError, 'code') === '23505' &&
    Reflect.get(driverError, 'constraint') === 'UQ_users_email'
  );
}
