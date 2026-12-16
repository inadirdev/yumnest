import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  CONTACT_PHONE_MESSAGE,
  CONTACT_PHONE_PATTERN,
} from '../../common/contact-phone';
import { MaxUtf8Bytes } from '../../auth/dto/max-utf8-bytes.decorator';
import { RestaurantApproval } from '../../restaurants/entities/restaurant.entity';
import { UserRole } from '../../users/entities/user.entity';

export class AdminPageQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  staffOnly?: boolean;

  @IsOptional()
  @IsEnum(RestaurantApproval)
  approvalStatus?: RestaurantApproval;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  entityType?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsIn(['fullName', 'createdAt'])
  sortBy?: 'fullName' | 'createdAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';
}

export class UpdateUserAdminDto {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserStatusAdminDto {
  @IsBoolean()
  isActive!: boolean;
}

export class CreateStaffUserAdminDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  fullName!: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @MaxUtf8Bytes(72)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(CONTACT_PHONE_PATTERN, {
    message: CONTACT_PHONE_MESSAGE,
  })
  phone?: string;

  @IsIn([UserRole.RESTAURANT, UserRole.DELIVERY, UserRole.ADMIN])
  role!: UserRole;
}

export class ApproveRestaurantDto {
  @IsEnum(RestaurantApproval)
  approvalStatus!: RestaurantApproval;
}
