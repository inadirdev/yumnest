import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/entities/user.entity';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { RestaurantListQueryDto } from './dto/restaurant-list-query.dto';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import { RestaurantsService } from './restaurants.service';

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get()
  findAll(@Query() query: RestaurantListQueryDto) {
    return this.restaurantsService.findAll(query);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  findMine(@Req() request: { user: AuthenticatedUser }) {
    return this.restaurantsService.findMine(request.user.id);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.restaurantsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  create(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateRestaurantDto,
  ) {
    return this.restaurantsService.create(request.user.id, input);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdateRestaurantDto,
  ) {
    return this.restaurantsService.update(id, request.user.id, input);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.restaurantsService.deactivate(id, request.user.id);
  }
}
