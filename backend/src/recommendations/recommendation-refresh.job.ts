import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RecommendationsService } from './recommendations.service';

@Injectable()
export class RecommendationRefreshJob {
  constructor(
    private readonly recommendationsService: RecommendationsService,
  ) {}

  @Cron(CronExpression.EVERY_30_MINUTES)
  pruneCachedRecommendations(): void {
    this.recommendationsService.pruneCache();
  }
}
