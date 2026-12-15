import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { CreateOfferDto, ValidateOfferDto } from './dto/offer.dto';
import { DiscountType, Offer } from './entities/offer.entity';

@Injectable()
export class OffersService {
  constructor(
    @InjectRepository(Offer)
    private readonly offersRepository: Repository<Offer>,
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
  ) {}

  async create(ownerId: string, input: CreateOfferDto) {
    const restaurant = await this.findOwnedRestaurant(
      ownerId,
      input.restaurantId,
    );
    const start = new Date(input.startDate);
    const end = new Date(input.endDate);
    if (!(start < end)) {
      throw new BadRequestException('The offer end must be after the start.');
    }
    this.assertDiscount(input.discountType, input.discountValue);
    const offer = this.offersRepository.create({
      restaurant,
      code: input.code,
      title: input.title,
      description: input.description?.trim() || null,
      discountType: input.discountType,
      discountValue: input.discountValue,
      startDate: start,
      endDate: end,
      isActive: true,
    });
    try {
      return toPublicOffer(await this.offersRepository.save(offer));
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('That offer code is already in use.');
      }
      throw error;
    }
  }

  async listForOwner(ownerId: string, restaurantId: string) {
    await this.findOwnedRestaurant(ownerId, restaurantId);
    const offers = await this.offersRepository.find({
      where: { restaurant: { id: restaurantId } },
      order: { createdAt: 'DESC' },
    });
    return offers.map(toPublicOffer);
  }

  async listActive(restaurantId: string) {
    const now = new Date();
    const offers = await this.offersRepository
      .createQueryBuilder('offer')
      .innerJoin('offer.restaurant', 'restaurant')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('offer.isActive = true')
      .andWhere('offer.startDate <= :now', { now })
      .andWhere('offer.endDate > :now', { now })
      .orderBy('offer.createdAt', 'DESC')
      .getMany();
    return offers.map(toPublicOffer);
  }

  async validate(input: ValidateOfferDto) {
    const subtotalCents = amountToCents(input.subtotal);
    const offer = await this.findActiveOffer(input.restaurantId, input.code);
    if (!offer) {
      throw new BadRequestException(
        'That offer code is not valid for this restaurant.',
      );
    }
    const discountCents = discountFor(offer, subtotalCents);
    return {
      code: offer.code,
      title: offer.title,
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      discount: centsToAmount(discountCents),
      total: centsToAmount(subtotalCents - discountCents),
    };
  }

  async findActiveOffer(restaurantId: string, code: string) {
    const now = new Date();
    return this.offersRepository
      .createQueryBuilder('offer')
      .innerJoin('offer.restaurant', 'restaurant')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('UPPER(offer.code) = :code', { code: code.toUpperCase() })
      .andWhere('offer.isActive = true')
      .andWhere('offer.startDate <= :now', { now })
      .andWhere('offer.endDate > :now', { now })
      .getOne();
  }

  async expireFinishedOffers() {
    await this.offersRepository
      .createQueryBuilder()
      .update(Offer)
      .set({ isActive: false })
      .where('"is_active" = true')
      .andWhere('"end_date" < :now', { now: new Date() })
      .execute();
  }

  private async findOwnedRestaurant(ownerId: string, restaurantId: string) {
    const restaurant = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .innerJoin('restaurant.owner', 'owner')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('owner.id = :ownerId', { ownerId })
      .getOne();
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
    return restaurant;
  }

  private assertDiscount(type: DiscountType, value: string) {
    const amount = Number(value);
    if (type === DiscountType.PERCENTAGE && (amount <= 0 || amount > 100)) {
      throw new BadRequestException('A percentage offer must be between 1 and 100.');
    }
    if (type === DiscountType.FIXED_AMOUNT && amount <= 0) {
      throw new BadRequestException('A fixed offer must be greater than zero.');
    }
  }
}

export function discountFor(offer: Offer, subtotalCents: bigint): bigint {
  const valueCents =
    offer.discountType === DiscountType.PERCENTAGE
      ? (subtotalCents * amountToCents(offer.discountValue)) / 10000n
      : amountToCents(offer.discountValue);
  return valueCents > subtotalCents ? subtotalCents : valueCents;
}

function amountToCents(amount: string): bigint {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole || '0') * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
}

function centsToAmount(cents: bigint): string {
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}

function toPublicOffer(offer: Offer) {
  return {
    id: offer.id,
    code: offer.code,
    title: offer.title,
    description: offer.description,
    discountType: offer.discountType,
    discountValue: offer.discountValue,
    startDate: offer.startDate,
    endDate: offer.endDate,
    isActive: offer.isActive,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    typeof error.driverError === 'object' &&
    error.driverError !== null &&
    Reflect.get(error.driverError, 'code') === '23505'
  );
}
