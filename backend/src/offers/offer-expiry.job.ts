import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OffersService } from './offers.service';

@Injectable()
export class OfferExpiryJob {
  constructor(private readonly offersService: OffersService) {}

  @Cron(CronExpression.EVERY_HOUR)
  expireFinishedOffers() {
    return this.offersService.expireFinishedOffers();
  }
}
