import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { Offer } from './entities/offer.entity';
import { OfferExpiryJob } from './offer-expiry.job';
import { OffersController } from './offers.controller';
import { OffersService } from './offers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Offer, Restaurant]), AuthModule],
  controllers: [OffersController],
  providers: [OffersService, OfferExpiryJob],
  exports: [OffersService],
})
export class OffersModule {}
