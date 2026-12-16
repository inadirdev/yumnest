import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';
import { UserSessionRegistry } from './user-session-registry.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [UsersService, UserSessionRegistry],
  exports: [UsersService, UserSessionRegistry],
})
export class UsersModule {}
