import {
  ConflictException,
  HttpException,
  HttpStatus,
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
  private readonly loginAttempts = new Map<
    string,
    { count: number; resetAt: number }
  >();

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
    const email = input.email.trim().toLowerCase();
    this.assertLoginAllowed(email);
    const user = await this.usersService.findByEmail(email);
    if (
      !user ||
      !(await bcrypt.compare(input.password, user.password)) ||
      !user.isActive
    ) {
      this.recordLoginFailure(email);
      throw new UnauthorizedException('Invalid email or password');
    }
    this.loginAttempts.delete(email);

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

  private assertLoginAllowed(email: string) {
    const entry = this.loginAttempts.get(email);
    if (entry && entry.resetAt > Date.now() && entry.count >= 8) {
      throw new HttpException(
        'Too many sign-in attempts. Please wait a few minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private recordLoginFailure(email: string) {
    const now = Date.now();
    const entry = this.loginAttempts.get(email);
    if (!entry || entry.resetAt <= now) {
      this.loginAttempts.set(email, { count: 1, resetAt: now + 15 * 60 * 1000 });
      return;
    }
    entry.count += 1;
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
