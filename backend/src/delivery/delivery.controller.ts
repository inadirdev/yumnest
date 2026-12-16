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
import { CreateDeliveryRatingDto } from './dto/create-delivery-rating.dto';
import { UpdateDeliveryAssignmentStatusDto } from './dto/update-delivery-assignment-status.dto';
import { DeliveryRatingsService } from './delivery-ratings.service';
import { DeliveryService } from './delivery.service';

@Controller('delivery')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeliveryController {
  constructor(
    private readonly deliveryService: DeliveryService,
    private readonly deliveryRatingsService: DeliveryRatingsService,
  ) {}

  @Get('people')
  @Roles(UserRole.RESTAURANT, UserRole.ADMIN)
  listActiveDeliveryPeople() {
    return this.deliveryService.listActiveDeliveryPeople();
  }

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

  @Get('available')
  @Roles(UserRole.DELIVERY)
  findAvailableOrders() {
    return this.deliveryService.findAvailableOrders();
  }

  @Post('assignments/:orderId/accept')
  @Roles(UserRole.DELIVERY)
  acceptAvailableOrder(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.deliveryService.acceptAvailableOrder(orderId, request.user);
  }

  @Get('my-rating')
  @Roles(UserRole.DELIVERY)
  getMyRating(@Req() request: { user: AuthenticatedUser }) {
    return this.deliveryRatingsService.getMySummary(request.user.id);
  }

  @Get('orders/:orderId/rating')
  @Roles(UserRole.CUSTOMER)
  getOrderRating(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.deliveryRatingsService.getForOrder(orderId, request.user);
  }

  @Post('orders/:orderId/rating')
  @Roles(UserRole.CUSTOMER)
  createOrderRating(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateDeliveryRatingDto,
  ) {
    return this.deliveryRatingsService.createForOrder(
      orderId,
      request.user,
      input,
    );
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
