import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {Restaurant,
  RestaurantApproval,
} from './entities/restaurant.entity';

import { RestaurantsService } from './restaurants.service';
import { User, UserRole } from '../users/entities/user.entity';

describe('RestaurantsService', () => {
  let restaurantsService: RestaurantsService;
  const queryBuilder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getRawMany: jest.fn(),
    getManyAndCount: jest.fn(),
    getOne: jest.fn(),
  };
  const repository = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    findOneBy: jest.fn(),
    create: jest.fn((input: Partial<Restaurant>) =>
      createRestaurant({ ...input }),
    ),
    save: jest.fn(async (restaurant: Restaurant) => restaurant),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const app: TestingModule = await Test.createTestingModule({
      providers: [
        RestaurantsService,
        {
          provide: getRepositoryToken(Restaurant),
          useValue: repository,
        },
      ],
    }).compile();
    restaurantsService = app.get<RestaurantsService>(RestaurantsService);
  });

  it('lists active restaurants with search and pagination', async () => {
    const restaurant = createRestaurant();
    queryBuilder.getManyAndCount.mockResolvedValue([[restaurant], 7]);

    const result = await restaurantsService.findAll({
      search: 'Italian',
      cuisine: 'Pasta',
      page: 2,
      limit: 3,
    });
expect(queryBuilder.andWhere).toHaveBeenCalledWith(
  'restaurant.approvalStatus = :approvalStatus',
  { approvalStatus: RestaurantApproval.APPROVED },
);

expect(queryBuilder.andWhere).toHaveBeenCalledWith(
  '(restaurant.name ILIKE :search OR restaurant.cuisine ILIKE :search)',
  { search: '%Italian%' },
);

expect(queryBuilder.andWhere).toHaveBeenCalledWith(
  'restaurant.cuisine ILIKE :cuisine',
  { cuisine: '%Pasta%' },
);
    expect(queryBuilder.skip).toHaveBeenCalledWith(3);
    expect(queryBuilder.take).toHaveBeenCalledWith(3);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 3,
      total: 7,
      totalPages: 3,
    });
    expect(result.data[0]).not.toHaveProperty('owner');
  });

  it('lists all restaurants for the requested owner and includes menu counts', async () => {
    queryBuilder.getMany.mockResolvedValue([
      createRestaurant({ isActive: false }),
    ]);
    queryBuilder.getRawMany.mockResolvedValue([
      { restaurantId: 'restaurant-id', menuItemCount: '3' },
    ]);

    const result = await restaurantsService.findMine('owner-id');

    expect(queryBuilder.where).toHaveBeenCalledWith('owner.id = :ownerId', {
      ownerId: 'owner-id',
    });
    expect(queryBuilder.leftJoin).toHaveBeenCalledWith(
      'restaurant.menuItems',
      'menuItem',
    );
    expect(queryBuilder.addSelect).toHaveBeenCalledWith(
      'COUNT(menuItem.id)',
      'menuItemCount',
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: 'restaurant-id',
      isActive: false,
      menuItemCount: 3,
    });
    expect(result[0]).not.toHaveProperty('owner');
  });

  it('returns 404 for restaurants that are missing or inactive', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await expect(restaurantsService.findOne('restaurant-id')).rejects
      .toBeInstanceOf(NotFoundException);
    expect(repository.findOneBy).toHaveBeenCalledWith({
  id: 'restaurant-id',
  isActive: true,
  approvalStatus: RestaurantApproval.APPROVED,
});
});

  it('creates a restaurant with the supplied authenticated owner', async () => {
    const result = await restaurantsService.create('owner-id', {
      name: 'Yum Nest',
      cuisine: 'Fusion',
      address: '1 Main Street',
      city: 'Springfield',
    });

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: { id: 'owner-id' },
        name: 'Yum Nest',
        cuisine: 'Fusion',
        isActive: true,
      }),
    );
    expect(result).not.toHaveProperty('owner');
  });

  it('rejects updates from users who do not own the restaurant', async () => {
    queryBuilder.getOne.mockResolvedValue(
      createRestaurant({ owner: createOwner('different-owner') }),
    );

    await expect(
      restaurantsService.update('restaurant-id', 'request-owner', {
        name: 'Changed',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('updates allowed fields without changing the owner', async () => {
    const restaurant = createRestaurant();
    queryBuilder.getOne.mockResolvedValue(restaurant);

    const result = await restaurantsService.update(
      restaurant.id,
      restaurant.owner.id,
      { name: 'Updated Name' },
    );

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Updated Name',
        owner: restaurant.owner,
      }),
    );
    expect(result.name).toBe('Updated Name');
  });

  it('allows an owner to edit an inactive restaurant profile', async () => {
    const restaurant = createRestaurant({ isActive: false });
    queryBuilder.getOne.mockResolvedValue(restaurant);

    const result = await restaurantsService.update(
      restaurant.id,
      restaurant.owner.id,
      { name: 'Updated Name' },
    );

    expect(queryBuilder.andWhere).not.toHaveBeenCalledWith(
      'restaurant.isActive = :isActive',
      { isActive: true },
    );
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Updated Name', isActive: false }),
    );
    expect(result.isActive).toBe(false);
  });

  it('rejects an empty patch', async () => {
    await expect(
      restaurantsService.update('restaurant-id', 'owner-id', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(queryBuilder.getOne).not.toHaveBeenCalled();
  });

  it('deactivates an owned restaurant rather than deleting it', async () => {
    const restaurant = createRestaurant();
    queryBuilder.getOne.mockResolvedValue(restaurant);

    const result = await restaurantsService.deactivate(
      restaurant.id,
      restaurant.owner.id,
    );

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ isActive: false }),
    );
    expect(result.isActive).toBe(false);
  });
});

function createRestaurant(
  overrides: Partial<Restaurant> = {},
): Restaurant {
  return Object.assign(new Restaurant(), {
    id: 'restaurant-id',
    owner: createOwner('owner-id'),
    name: 'Yum Nest',
    description: null,
    cuisine: 'Fusion',
    address: '1 Main Street',
    city: 'Springfield',
    phone: null,
    imageUrl: null,
    rating: '0.0',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  });
}

function createOwner(id: string): User {
  return Object.assign(new User(), {
    id,
    fullName: 'Restaurant Owner',
    email: 'owner@example.com',
    password: 'stored-hash',
    phone: null,
    role: UserRole.RESTAURANT,
    isActive: true,
  });
}
