import {
  Body,
  Controller,
  Get,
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
  CreateOfferDto,
  OfferListQueryDto,
  ValidateOfferDto,
} from './dto/offer.dto';
import { OffersService } from './offers.service';
import { ParseUUIDPipe } from '@nestjs/common';

@Controller('offers')
export class OffersController {
  constructor(private readonly offersService: OffersService) {}

  @Get('active')
  listActive(@Query('restaurantId', ParseUUIDPipe) restaurantId: string) {
    return this.offersService.listActive(restaurantId);
  }

  @Post('validate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  validate(@Body() input: ValidateOfferDto) {
    return this.offersService.validate(input);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  listMine(
    @Req() request: { user: AuthenticatedUser },
    @Query() query: OfferListQueryDto,
  ) {
    return this.offersService.listForOwner(request.user.id, query.restaurantId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  create(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateOfferDto,
  ) {
    return this.offersService.create(request.user.id, input);
  }
}
