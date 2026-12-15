import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { Review } from './entities/review.entity';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
  ) {}

  async listForRestaurant(restaurantId: string) {
    const reviews = await this.reviewsRepository.find({
      where: { restaurant: { id: restaurantId } },
      relations: { customer: true },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      customerName: review.customer.fullName,
    }));
  }

  async create(customerId: string, input: CreateReviewDto) {
    const restaurant = await this.restaurantsRepository.findOneBy({
      id: input.restaurantId,
      isActive: true,
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
    const deliveredQuery = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.customer', 'customer')
      .innerJoin('order.restaurant', 'restaurant')
      .where('customer.id = :customerId', { customerId })
      .andWhere('restaurant.id = :restaurantId', {
        restaurantId: restaurant.id,
      })
      .andWhere('order.status = :status', { status: OrderStatus.DELIVERED });
    if (input.orderId) {
      deliveredQuery.andWhere('order.id = :orderId', { orderId: input.orderId });
    }
    const delivered = await deliveredQuery.getOne();
    if (!delivered) {
      throw new ForbiddenException(
        'You can review a restaurant after one of your orders there is delivered.',
      );
    }
    const review = this.reviewsRepository.create({
      customer: { id: customerId },
      restaurant,
      order: { id: input.orderId ?? delivered.id },
      rating: input.rating,
      comment: input.comment?.trim() || null,
    });
    try {
      const saved = await this.reviewsRepository.save(review);
      await this.refreshRestaurantRating(restaurant.id);
      return {
        id: saved.id,
        rating: saved.rating,
        comment: saved.comment,
        createdAt: saved.createdAt,
      };
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        Reflect.get(error.driverError, 'code') === '23505'
      ) {
        throw new ConflictException(
          'You have already reviewed this restaurant.',
        );
      }
      throw error;
    }
  }

  private async refreshRestaurantRating(restaurantId: string) {
    const summary = await this.reviewsRepository
      .createQueryBuilder('review')
      .innerJoin('review.restaurant', 'restaurant')
      .select('ROUND(AVG(review.rating)::numeric, 1)', 'average')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .getRawOne<{ average: string | null }>();
    await this.restaurantsRepository.update(restaurantId, {
      rating: summary?.average ?? '0.0',
    });
  }
}
