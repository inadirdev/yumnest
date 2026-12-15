import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { RestaurantTable } from '../restaurants/entities/restaurant-table.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { TablesController } from './tables.controller';
import { TablesService } from './tables.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([RestaurantTable, Restaurant]),
    AuthModule,
  ],
  controllers: [TablesController],
  providers: [TablesService],
  exports: [TablesService],
})
export class TablesModule {}
