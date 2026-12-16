import type { Repository } from 'typeorm';
import { MenuItem } from '../menu/entities/menu-item.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { UserPreference } from '../preferences/entities/user-preference.entity';
import { RestaurantApproval } from '../restaurants/entities/restaurant.entity';
import { RecommendationEvent } from './entities/recommendation-event.entity';
import { RecommendationsService } from './recommendations.service';

describe('RecommendationsService', () => {
  it('returns the menu item category without changing recommendation data', async () => {
    const menuItem = {
      id: 'menu-item-id',
      name: 'Mini Tiramisu',
      price: '850.00',
      imageUrl: 'https://example.test/mini-tiramisu.jpg',
      isAvailable: true,
      dietaryTags: [],
      customizationGroups: [],
      category: { name: 'Desserts', isActive: true },
      restaurant: {
        id: 'restaurant-id',
        name: 'Sugar & Steam',
        cuisine: 'Italian',
        rating: '4.8',
        isActive: true,
        approvalStatus: RestaurantApproval.APPROVED,
        opensAt: null,
        closesAt: null,
      },
    } as unknown as MenuItem;
    const menuItemsQuery = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([menuItem]),
    };
    const historyQuery = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const popularityQuery = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    const eventsRepository = {
      query: jest.fn().mockResolvedValue(undefined),
    };
    const service = new RecommendationsService(
      {
        createQueryBuilder: jest.fn().mockReturnValue(menuItemsQuery),
      } as unknown as Repository<MenuItem>,
      {
        createQueryBuilder: jest.fn().mockReturnValue(historyQuery),
      } as unknown as Repository<Order>,
      {
        createQueryBuilder: jest.fn().mockReturnValue(popularityQuery),
      } as unknown as Repository<OrderItem>,
      {
        findOne: jest.fn().mockResolvedValue(null),
      } as unknown as Repository<UserPreference>,
      eventsRepository as unknown as Repository<RecommendationEvent>,
    );

    const response = await service.recommend('customer-id', 1, true);

    expect(response.recommendations).toHaveLength(1);
    expect(response.recommendations[0]).toMatchObject({
      item_id: 'menu-item-id',
      name: 'Mini Tiramisu',
      restaurant: 'Sugar & Steam',
      image_url: 'https://example.test/mini-tiramisu.jpg',
      category: 'Desserts',
    });
    expect(eventsRepository.query).toHaveBeenCalledTimes(1);
  });
});