import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { RecommendationEventDto } from './dto/recommendation-event.dto';
import { RecommendationQueryDto } from './dto/recommendation-query.dto';
import { RecommendationsService } from './recommendations.service';

@Controller('recommendations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RecommendationsController {
  constructor(
    private readonly recommendationsService: RecommendationsService,
  ) {}

  @Get('evaluation')
  @Roles(UserRole.ADMIN)
  evaluate() {
    return this.recommendationsService.evaluate();
  }

  @Get()
  @Roles(UserRole.CUSTOMER)
  recommend(
    @Req() request: { user: AuthenticatedUser },
    @Query() query: RecommendationQueryDto,
  ) {
    return this.recommendationsService.recommend(
      request.user.id,
      query.limit ?? 10,
      query.refresh === true,
    );
  }

  @Post('events')
  @Roles(UserRole.CUSTOMER)
  recordEvent(
    @Req() request: { user: AuthenticatedUser },
    @Body() body: RecommendationEventDto,
  ) {
    return this.recommendationsService.recordEvent(request.user.id, body);
  }
}
