import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { MenuItem } from '../menu/entities/menu-item.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { UserPreference } from '../preferences/entities/user-preference.entity';
import { RecommendationEvent } from './entities/recommendation-event.entity';
import { RecommendationRefreshJob } from './recommendation-refresh.job';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MenuItem,
      Order,
      OrderItem,
      UserPreference,
      RecommendationEvent,
    ]),
    AuthModule,
  ],
  controllers: [RecommendationsController],
  providers: [RecommendationsService, RecommendationRefreshJob],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}
