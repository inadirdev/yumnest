import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MenuItem } from '../menu/entities/menu-item.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { UserPreference } from '../preferences/entities/user-preference.entity';
import { RestaurantApproval } from '../restaurants/entities/restaurant.entity';
import { RecommendationEventDto } from './dto/recommendation-event.dto';
import {
  RecommendationEvent,
  RecommendationEventType,
} from './entities/recommendation-event.entity';
import { evaluateRecommender } from './evaluation/evaluate-recommendations';
import { RecommendationCache } from './recommendation-cache';
import {
  HISTORY_WINDOW_MS,
  isRestaurantOpen,
  isWithinHistoryWindow,
  rankMenu,
  type OrderedDish,
  type ScoringItem,
  type ScoringPreference,
} from './recommendation-scoring';

export interface PublicRecommendation {
  item_id: string;
  name: string;
  restaurant: string;
  restaurant_id: string;
  price: number;
  score: number;
  reasons: string[];
  image_url: string | null;
  category: string | null;
  rating: number | null;
  cuisine: string;
  has_customizations: boolean;
}

export interface RecommendationResponse {
  recommendations: PublicRecommendation[];
}

@Injectable()
export class RecommendationsService {
  private readonly cache = new RecommendationCache<RecommendationResponse>();

  constructor(
    @InjectRepository(MenuItem)
    private readonly menuItemsRepository: Repository<MenuItem>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemsRepository: Repository<OrderItem>,
    @InjectRepository(UserPreference)
    private readonly preferencesRepository: Repository<UserPreference>,
    @InjectRepository(RecommendationEvent)
    private readonly eventsRepository: Repository<RecommendationEvent>,
  ) {}

  async recommend(
    customerId: string,
    limit = 10,
    refresh = false,
  ): Promise<RecommendationResponse> {
    const size = normalizeLimit(limit);
    const key = `${customerId}:${size}`;
    if (!refresh) {
      const cached = this.cache.get(key);
      if (cached) return cached;
    }
    const response = await this.compute(customerId, size);
    this.cache.set(key, response);
    await this.logImpressions(customerId, response.recommendations);
    return response;
  }

  invalidate(customerId: string): void {
    this.cache.invalidateUser(customerId);
  }

  pruneCache(): number {
    return this.cache.prune();
  }

  evaluate() {
    return evaluateRecommender();
  }

  async recordEvent(customerId: string, input: RecommendationEventDto) {
    const menuItem = await this.menuItemsRepository.findOne({
      where: { id: input.itemId },
      select: { id: true },
    });
    if (!menuItem) throw new NotFoundException('Menu item not found');
    await this.eventsRepository.save(
      this.eventsRepository.create({
        user: { id: customerId },
        menuItem: { id: menuItem.id },
        eventType:
          input.eventType === 'ADD_TO_CART'
            ? RecommendationEventType.ADD_TO_CART
            : RecommendationEventType.CLICK,
        score: input.score == null ? null : input.score.toFixed(4),
      }),
    );
    return { recorded: true };
  }

  private async compute(
    customerId: string,
    limit: number,
  ): Promise<RecommendationResponse> {
    const now = new Date();
    const [menuItems, preference, history, popularity] = await Promise.all([
      this.menuItemsRepository
        .createQueryBuilder('menuItem')
        .innerJoinAndSelect('menuItem.restaurant', 'restaurant')
        .innerJoinAndSelect('menuItem.category', 'category')
        .where('menuItem.isAvailable = true')
        .andWhere('category.isActive = true')
        .andWhere('restaurant.isActive = true')
        .andWhere('restaurant.approvalStatus = :approved', {
          approved: RestaurantApproval.APPROVED,
        })
        .getMany(),
      this.preferencesRepository.findOne({
        where: { user: { id: customerId } },
      }),
      this.recentHistory(customerId, now),
      this.popularity(),
    ]);
    const scored = menuItems.map((item) =>
      toScoringItem(item, popularity.get(item.id) ?? 0, now),
    );
    const ranked = rankMenu(scored, toPreference(preference), history, limit);
    const categoryNames = new Map(
      menuItems.map((menuItem) => [menuItem.id, menuItem.category?.name ?? null]),
    );
    return {
      recommendations: ranked.map((item) => ({
        item_id: item.itemId,
        name: item.name,
        restaurant: item.restaurantName,
        restaurant_id: item.restaurantId,
        price: item.price,
        score: item.score,
        reasons: item.reasons,
        image_url: item.imageUrl,
        category: categoryNames.get(item.itemId) ?? null,
        rating: item.rating,
        cuisine: item.cuisine,
        has_customizations: item.hasCustomizations,
      })),
    };
  }

  private async recentHistory(
    customerId: string,
    now: Date,
  ): Promise<OrderedDish[]> {
    const since = new Date(now.getTime() - HISTORY_WINDOW_MS);
    const orders = await this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.customer', 'customer')
      .leftJoinAndSelect('order.items', 'orderItem')
      .leftJoinAndSelect('orderItem.menuItem', 'menuItem')
      .leftJoinAndSelect('menuItem.restaurant', 'itemRestaurant')
      .where('customer.id = :customerId', { customerId })
      .andWhere('order.status != :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .andWhere('order.createdAt >= :since', { since })
      .getMany();
    const history: OrderedDish[] = [];
    for (const order of orders) {
      if (!isWithinHistoryWindow(order.createdAt.getTime(), now.getTime())) {
        continue;
      }
      for (const line of order.items ?? []) {
        if (!line.menuItem) continue;
        history.push({
          itemId: line.menuItem.id,
          name: line.menuItem.name,
          cuisine: line.menuItem.restaurant?.cuisine ?? '',
          dietaryTags: line.menuItem.dietaryTags ?? [],
          quantity: line.quantity,
        });
      }
    }
    return history;
  }

  private async popularity(): Promise<Map<string, number>> {
    const rows = await this.orderItemsRepository
      .createQueryBuilder('orderItem')
      .innerJoin('orderItem.menuItem', 'menuItem')
      .innerJoin('orderItem.order', 'order')
      .select('menuItem.id', 'id')
      .addSelect('SUM(orderItem.quantity)', 'quantity')
      .where('order.status != :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .groupBy('menuItem.id')
      .getRawMany<{ id: string; quantity: string }>();
    return new Map(rows.map((row) => [row.id, Number(row.quantity)]));
  }

  private async logImpressions(
    customerId: string,
    recommendations: PublicRecommendation[],
  ): Promise<void> {
    if (recommendations.length === 0) return;
    try {
      const values: string[] = [];
      const params: Array<string | number> = [];
      recommendations.forEach((item, index) => {
        const base = index * 3;
        values.push(
          `($${base + 1}, $${base + 2}, '${RecommendationEventType.IMPRESSION}', $${base + 3})`,
        );
        params.push(customerId, item.item_id, item.score);
      });
      await this.eventsRepository.query(
        `INSERT INTO recommendation_events (user_id, menu_item_id, event_type, score) VALUES ${values.join(', ')}`,
        params,
      );
    } catch {
      // Feedback logging must not hide recommendations from the customer.
    }
  }
}

function toScoringItem(
  item: MenuItem,
  orderCount: number,
  now: Date,
): ScoringItem {
  const rating = Number(item.restaurant.rating);
  return {
    id: item.id,
    name: item.name,
    restaurantId: item.restaurant.id,
    restaurantName: item.restaurant.name,
    price: Number(item.price),
    cuisine: item.restaurant.cuisine,
    dietaryTags: item.dietaryTags ?? [],
    isAvailable: item.isAvailable,
    restaurantOpen:
      item.restaurant.isActive &&
      item.restaurant.approvalStatus === RestaurantApproval.APPROVED &&
      isRestaurantOpen(item.restaurant.opensAt, item.restaurant.closesAt, now),
    rating: Number.isFinite(rating) && rating > 0 ? Math.min(rating, 5) : null,
    orderCount: Number.isFinite(orderCount) ? orderCount : 0,
    imageUrl: item.imageUrl,
    hasCustomizations: (item.customizationGroups ?? []).length > 0,
  };
}

function toPreference(preference: UserPreference | null): ScoringPreference {
  return {
    preferredCuisines: preference?.preferredCuisines ?? [],
    dietaryRestrictions: preference?.dietaryRestrictions ?? [],
    minPrice:
      preference?.minPrice == null ? null : Number(preference.minPrice),
    maxPrice:
      preference?.maxPrice == null ? null : Number(preference.maxPrice),
  };
}

function normalizeLimit(limit: number): number {
  if (!Number.isInteger(limit) || limit < 1) return 10;
  return Math.min(limit, 50);
}
