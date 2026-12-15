import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { TrackOrderQueryDto } from './dto/track-order-query.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles(UserRole.CUSTOMER)
  create(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateOrderDto,
  ) {
    return this.ordersService.create(request.user.id, input);
  }

  @Get('my')
  @Roles(UserRole.CUSTOMER)
  findMyOrders(@Req() request: { user: AuthenticatedUser }) {
    return this.ordersService.findMyOrders(request.user.id);
  }

  @Get('restaurant')
  @Roles(UserRole.RESTAURANT)
  findRestaurantOrders(@Req() request: { user: AuthenticatedUser }) {
    return this.ordersService.findRestaurantOrders(request.user.id);
  }

  @Get('track')
  @Roles(UserRole.CUSTOMER)
  trackByOrderNumber(
    @Query() query: TrackOrderQueryDto,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.ordersService.findByOrderNumber(
      query.orderNumber,
      request.user,
    );
  }

  @Get(':id')
  @Roles(UserRole.CUSTOMER, UserRole.RESTAURANT, UserRole.ADMIN)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.ordersService.findOne(id, request.user);
  }

  @Patch(':id/status')
  @Roles(UserRole.RESTAURANT, UserRole.ADMIN, UserRole.DELIVERY)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, request.user, input);
  }
}
