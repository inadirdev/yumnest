import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { CreateTableDto } from './dto/create-table.dto';
import { TablesService } from './tables.service';

@Controller('tables')
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @Get('token/:token')
  findByToken(@Param('token') token: string) {
    return this.tablesService.findByToken(token);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  list(
    @Req() request: { user: AuthenticatedUser },
    @Query('restaurantId', ParseUUIDPipe) restaurantId: string,
  ) {
    return this.tablesService.listForOwner(request.user.id, restaurantId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RESTAURANT)
  create(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreateTableDto,
  ) {
    return this.tablesService.create(request.user.id, input);
  }
}
