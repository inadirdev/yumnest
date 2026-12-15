import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { CreateDeliveryRatingDto } from './dto/create-delivery-rating.dto';
import {
  DeliveryAssignment,
  DeliveryStatus,
} from './entities/delivery-assignment.entity';
import { DeliveryRating } from './entities/delivery-rating.entity';

export interface RiderScore {
  averageRating: number | null;
  ratingCount: number;
}

export interface OrderRiderRating {
  canRate: boolean;
  rider: ({
    id: string;
    fullName: string;
  } & RiderScore) | null;
  myRating: {
    rating: number;
    comment: string | null;
    createdAt: Date;
  } | null;
}

@Injectable()
export class DeliveryRatingsService {
  constructor(
    @InjectRepository(DeliveryRating)
    private readonly ratingsRepository: Repository<DeliveryRating>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectRepository(DeliveryAssignment)
    private readonly assignmentsRepository: Repository<DeliveryAssignment>,
  ) {}

  async getForOrder(
    orderId: string,
    user: AuthenticatedUser,
  ): Promise<OrderRiderRating> {
    const context = await this.loadOrderContext(orderId, user.id);
    return this.toOrderRating(context);
  }

  async createForOrder(
    orderId: string,
    user: AuthenticatedUser,
    input: CreateDeliveryRatingDto,
  ): Promise<OrderRiderRating> {
    const context = await this.loadOrderContext(orderId, user.id);
    if (!context.rider || context.assignmentStatus !== DeliveryStatus.DELIVERED) {
      throw new BadRequestException(
        'You can rate the rider after this order is delivered',
      );
    }
    if (context.orderStatus !== OrderStatus.DELIVERED) {
      throw new BadRequestException(
        'You can rate the rider after this order is delivered',
      );
    }
    if (context.myRating) {
      throw new ConflictException('You have already rated this delivery');
    }

    try {
      await this.ratingsRepository.save(
        this.ratingsRepository.create({
          order: { id: orderId },
          customer: { id: user.id },
          deliveryPerson: { id: context.rider.id },
          rating: input.rating,
          comment: input.comment ?? null,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('You have already rated this delivery');
      }
      throw error;
    }

    return this.getForOrder(orderId, user);
  }

  async getMySummary(deliveryPersonId: string): Promise<RiderScore> {
    return this.summarize(deliveryPersonId);
  }

  private async loadOrderContext(
    orderId: string,
    customerId: string,
  ): Promise<{
    orderStatus: OrderStatus;
    assignmentStatus: DeliveryStatus | null;
    rider: { id: string; fullName: string } | null;
    myRating: OrderRiderRating['myRating'];
  }> {
    const order = await this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.customer', 'customer')
      .addSelect('customer.id')
      .where('order.id = :orderId', { orderId })
      .getOne();
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.customer.id !== customerId) {
      throw new ForbiddenException('You cannot access this order');
    }

    const assignment = await this.assignmentsRepository
      .createQueryBuilder('assignment')
      .innerJoin('assignment.order', 'assignmentOrder')
      .innerJoin('assignment.deliveryPerson', 'rider')
      .addSelect(['rider.id', 'rider.fullName'])
      .where('assignmentOrder.id = :orderId', { orderId })
      .getOne();
    const rating = await this.ratingsRepository
      .createQueryBuilder('rating')
      .innerJoin('rating.order', 'ratedOrder')
      .where('ratedOrder.id = :orderId', { orderId })
      .getOne();

    return {
      orderStatus: order.status,
      assignmentStatus: assignment?.status ?? null,
      rider: assignment
        ? {
            id: assignment.deliveryPerson.id,
            fullName: assignment.deliveryPerson.fullName,
          }
        : null,
      myRating: rating
        ? {
            rating: rating.rating,
            comment: rating.comment,
            createdAt: rating.createdAt,
          }
        : null,
    };
  }

  private async toOrderRating(context: {
    orderStatus: OrderStatus;
    assignmentStatus: DeliveryStatus | null;
    rider: { id: string; fullName: string } | null;
    myRating: OrderRiderRating['myRating'];
  }): Promise<OrderRiderRating> {
    const score = context.rider
      ? await this.summarize(context.rider.id)
      : null;
    const canRate =
      context.orderStatus === OrderStatus.DELIVERED &&
      context.assignmentStatus === DeliveryStatus.DELIVERED &&
      context.rider !== null &&
      context.myRating === null;

    return {
      canRate,
      rider: context.rider && score ? { ...context.rider, ...score } : null,
      myRating: context.myRating,
    };
  }

  private async summarize(deliveryPersonId: string): Promise<RiderScore> {
    const row = await this.ratingsRepository
      .createQueryBuilder('rating')
      .innerJoin('rating.deliveryPerson', 'rider')
      .select('COUNT(rating.id)', 'ratingCount')
      .addSelect('ROUND(AVG(rating.rating)::numeric, 1)', 'averageRating')
      .where('rider.id = :deliveryPersonId', { deliveryPersonId })
      .getRawOne<{ ratingCount: string; averageRating: string | null }>();
    const ratingCount = Number(row?.ratingCount ?? 0);
    const average = row?.averageRating == null ? null : Number(row.averageRating);

    return {
      ratingCount: Number.isFinite(ratingCount) ? ratingCount : 0,
      averageRating:
        ratingCount > 0 && average !== null && Number.isFinite(average)
          ? average
          : null,
    };
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'driverError' in error &&
    typeof error.driverError === 'object' &&
    error.driverError !== null &&
    'code' in error.driverError &&
    error.driverError.code === '23505'
  );
}
