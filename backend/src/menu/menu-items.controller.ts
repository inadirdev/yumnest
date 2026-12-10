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
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { MenuItemListQueryDto } from './dto/menu-item-list-query.dto';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto';
import { MenuItemsService } from './menu-items.service';

@Controller('menu-items')
export class MenuItemsController {
  constructor(private readonly menuItemsService: MenuItemsService) {}

  @Get()
  findAll(@Query() query: MenuItemListQueryDto) {
    return this.menuItemsService.findAll(query);
  }

  @Get('manage')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  findAllForRestaurant(
    @Req() request: { user: AuthenticatedUser },
    @Query('restaurantId', ParseUUIDPipe) restaurantId: string,
  ) {
    return this.menuItemsService.findAllForRestaurant(
      request.user.id,
      restaurantId,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.menuItemsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  create(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateMenuItemDto,
  ) {
    return this.menuItemsService.create(request.user.id, input);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdateMenuItemDto,
  ) {
    return this.menuItemsService.update(id, request.user.id, input);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.menuItemsService.deactivate(id, request.user.id);
  }
}
