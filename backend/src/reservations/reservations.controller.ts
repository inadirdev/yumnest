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
import {
  CreateReservationDto,
  UpdateReservationStatusDto,
} from './dto/reservation.dto';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post()
  @Roles(UserRole.CUSTOMER)
  create(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateReservationDto,
  ) {
    return this.reservationsService.create(request.user.id, input);
  }

  @Get('mine')
  @Roles(UserRole.CUSTOMER)
  listMine(@Req() request: { user: AuthenticatedUser }) {
    return this.reservationsService.listMine(request.user.id);
  }

  @Get()
  @Roles(UserRole.RESTAURANT)
  listForRestaurant(
    @Req() request: { user: AuthenticatedUser },
    @Query('restaurantId', ParseUUIDPipe) restaurantId: string,
  ) {
    return this.reservationsService.listForRestaurant(
      request.user.id,
      restaurantId,
    );
  }

  @Patch(':id')
  @Roles(UserRole.CUSTOMER, UserRole.RESTAURANT)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdateReservationStatusDto,
  ) {
    return this.reservationsService.updateStatus(
      request.user.id,
      request.user.role,
      id,
      input,
    );
  }
}
