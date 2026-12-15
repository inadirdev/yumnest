import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { AnalyticsService } from './analytics.service';
import { SalesRangeQueryDto } from './dto/sales-range-query.dto';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RESTAURANT, UserRole.ADMIN)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('analytics/restaurant/:id')
  sales(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SalesRangeQueryDto,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.analyticsService.sales(
      request.user.id,
      request.user.role,
      id,
      query.from,
      query.to,
    );
  }

  @Get('reports/restaurant/:id/pdf')
  async pdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SalesRangeQueryDto,
    @Req() request: { user: AuthenticatedUser },
    @Res() response: Response,
  ) {
    const file = await this.analyticsService.pdf(
      request.user.id,
      request.user.role,
      id,
      query.from,
      query.to,
    );
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      'attachment; filename="yumnest-sales.pdf"',
    );
    response.send(file);
  }
}
