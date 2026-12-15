import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { AdminService } from './admin.service';
import {
  AdminPageQueryDto,
  ApproveRestaurantDto,
  CreateStaffUserAdminDto,
  UpdateUserAdminDto,
} from './dto/admin.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly auditService: AuditService,
  ) {}

  @Get('stats')
  stats() {
    return this.adminService.stats();
  }

  @Get('users')
  users(@Query() query: AdminPageQueryDto) {
    return this.adminService.listUsers(query.page, query.limit);
  }

  @Post('users')
  createStaffUser(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateStaffUserAdminDto,
  ) {
    return this.adminService.createStaffUser(request.user.id, input);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdateUserAdminDto,
  ) {
    return this.adminService.updateUser(request.user.id, id, input);
  }

  @Get('restaurants')
  restaurants(@Query() query: AdminPageQueryDto) {
    return this.adminService.listRestaurants(query.page, query.limit);
  }

  @Patch('restaurants/:id/approval')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: ApproveRestaurantDto,
  ) {
    return this.adminService.setApproval(
      request.user.id,
      id,
      input.approvalStatus,
    );
  }

  @Get('audit-logs')
  auditLogs(@Query() query: AdminPageQueryDto) {
    return this.auditService.list(query.page, query.limit);
  }
}
