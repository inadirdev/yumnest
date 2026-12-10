import { User } from './entities/user.entity';

export interface SafeUserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: User['role'];
  isActive: boolean;
}

export function toSafeUserProfile(user: User): SafeUserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
  };
}
