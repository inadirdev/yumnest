import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { CreateDeliveryAssignmentDto } from './dto/create-delivery-assignment.dto';
import { UpdateDeliveryAssignmentStatusDto } from './dto/update-delivery-assignment-status.dto';
import { DeliveryService } from './delivery.service';

@Controller('delivery')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Post('assignments')
  @Roles(UserRole.RESTAURANT, UserRole.ADMIN)
  createAssignment(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateDeliveryAssignmentDto,
  ) {
    return this.deliveryService.createAssignment(request.user, input);
  }

  @Get('my-assignments')
  @Roles(UserRole.DELIVERY)
  findMyAssignments(@Req() request: { user: AuthenticatedUser }) {
    return this.deliveryService.findMyAssignments(request.user.id);
  }

  @Get('assignments/:id')
  @Roles(UserRole.DELIVERY, UserRole.RESTAURANT, UserRole.ADMIN)
  findAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.deliveryService.findAssignment(id, request.user);
  }

  @Patch('assignments/:id/status')
  @Roles(UserRole.DELIVERY, UserRole.ADMIN)
  updateAssignmentStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdateDeliveryAssignmentStatusDto,
  ) {
    return this.deliveryService.updateAssignmentStatus(
      id,
      request.user,
      input,
    );
  }
}
