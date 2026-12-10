import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Category } from '../categories/entities/category.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { MenuItemListQueryDto } from './dto/menu-item-list-query.dto';
import { MenuItem } from './entities/menu-item.entity';
import { MenuItemsService } from './menu-items.service';

describe('MenuItemsService', () => {
  let menuItemsService: MenuItemsService;

  const menuQueryBuilder = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
    getMany: jest.fn(),
    getOne: jest.fn(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
  };
  const restaurantQueryBuilder = {
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };
  const menuItemsRepository = {
    createQueryBuilder: jest.fn(() => menuQueryBuilder),
    create: jest.fn((input: Partial<MenuItem>) => createMenuItem(input)),
    save: jest.fn(async (menuItem: MenuItem) => menuItem),
  };
  const restaurantsRepository = {
    createQueryBuilder: jest.fn(() => restaurantQueryBuilder),
  };
  const categoriesRepository = {
    findOneBy: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const app: TestingModule = await Test.createTestingModule({
      providers: [
        MenuItemsService,
        {
          provide: getRepositoryToken(MenuItem),
          useValue: menuItemsRepository,
        },
        {
          provide: getRepositoryToken(Restaurant),
          useValue: restaurantsRepository,
        },
        {
          provide: getRepositoryToken(Category),
          useValue: categoriesRepository,
        },
      ],
    }).compile();
    menuItemsService = app.get<MenuItemsService>(MenuItemsService);
  });

  it('filters available items and includes category details with pagination', async () => {
    menuQueryBuilder.getManyAndCount.mockResolvedValue([
      [createMenuItem()],
      4,
    ]);

    const result = await menuItemsService.findAll({
      restaurantId: 'restaurant-id',
      categoryId: 'category-id',
      search: 'noodles',
      page: 2,
      limit: 2,
    } as MenuItemListQueryDto);

    expect(menuQueryBuilder.where).toHaveBeenCalledWith(
      'restaurant.isActive = :restaurantActive',
      { restaurantActive: true },
    );
    expect(menuQueryBuilder.andWhere).toHaveBeenCalledWith(
      'restaurant.id = :restaurantId',
      { restaurantId: 'restaurant-id' },
    );
    expect(menuQueryBuilder.andWhere).toHaveBeenCalledWith(
      'category.id = :categoryId',
      { categoryId: 'category-id' },
    );
    expect(menuQueryBuilder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('menuItem.name ILIKE :search'),
      { search: '%noodles%' },
    );
    expect(menuQueryBuilder.andWhere).toHaveBeenCalledWith(
      'menuItem.isAvailable = :isAvailable',
      { isAvailable: true },
    );
    expect(menuQueryBuilder.skip).toHaveBeenCalledWith(2);
    expect(menuQueryBuilder.take).toHaveBeenCalledWith(2);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 4,
      totalPages: 2,
    });
    expect(result.data[0].category).toEqual({
      id: 'category-id',
      name: 'Noodles',
      description: 'Noodle dishes',
      imageUrl: null,
    });
    expect(result.data[0]).not.toHaveProperty('restaurant.owner');
  });

  it('includes unavailable items only when explicitly requested', async () => {
    menuQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

    await menuItemsService.findAll({
      includeUnavailable: true,
      page: 1,
      limit: 20,
    } as MenuItemListQueryDto);

    expect(menuQueryBuilder.andWhere).not.toHaveBeenCalledWith(
      'menuItem.isAvailable = :isAvailable',
      { isAvailable: true },
    );
  });

  it('returns 404 for unavailable or missing public menu items', async () => {
    menuQueryBuilder.getOne.mockResolvedValue(null);

    await expect(menuItemsService.findOne('menu-item-id')).rejects
      .toBeInstanceOf(NotFoundException);
    expect(menuQueryBuilder.where).toHaveBeenCalledWith(
      'menuItem.id = :id',
      { id: 'menu-item-id' },
    );
    expect(menuQueryBuilder.andWhere).toHaveBeenCalledWith(
      'menuItem.isAvailable = :isAvailable',
      { isAvailable: true },
    );
  });

  it('lists available and unavailable items after verifying restaurant ownership', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(createRestaurant());
    const unavailableItem = createMenuItem({ isAvailable: false });
    menuQueryBuilder.getMany.mockResolvedValue([
      createMenuItem(),
      unavailableItem,
    ]);

    const result = await menuItemsService.findAllForRestaurant(
      'owner-id',
      'restaurant-id',
    );

    expect(restaurantQueryBuilder.where).toHaveBeenCalledWith(
      'restaurant.id = :restaurantId',
      { restaurantId: 'restaurant-id' },
    );
    expect(menuQueryBuilder.where).toHaveBeenCalledWith(
      'restaurant.id = :restaurantId',
      { restaurantId: 'restaurant-id' },
    );
    expect(menuQueryBuilder.andWhere).not.toHaveBeenCalledWith(
      'menuItem.isAvailable = :isAvailable',
      expect.anything(),
    );
    expect(result).toHaveLength(2);
    expect(result[1].isAvailable).toBe(false);
    expect(result[0]).toMatchObject({
      category: { id: 'category-id', name: 'Noodles' },
      customizationGroups: [],
    });
    expect(result[0]).not.toHaveProperty('restaurant.owner');
  });

  it('rejects menu reads for a restaurant owned by another user', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(
      createRestaurant({ owner: createOwner('another-owner') }),
    );

    await expect(
      menuItemsService.findAllForRestaurant('owner-id', 'restaurant-id'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(menuItemsRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('creates an item only for an active restaurant owned by the caller', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(createRestaurant());
    categoriesRepository.findOneBy.mockResolvedValue(createCategory());

    const result = await menuItemsService.create('owner-id', {
      restaurantId: 'restaurant-id',
      categoryId: 'category-id',
      name: 'Noodle Bowl',
      price: '12.50',
      preparationTime: 15,
    } as CreateMenuItemDto);

    expect(restaurantQueryBuilder.andWhere).toHaveBeenCalledWith(
      'restaurant.isActive = :isActive',
      { isActive: true },
    );
    expect(categoriesRepository.findOneBy).toHaveBeenCalledWith({
      id: 'category-id',
      isActive: true,
    });
    expect(menuItemsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurant: expect.objectContaining({ id: 'restaurant-id' }),
        category: expect.objectContaining({ id: 'category-id' }),
        name: 'Noodle Bowl',
        price: '12.50',
        isAvailable: true,
      }),
    );
    expect(result).not.toHaveProperty('restaurant.owner');
  });

  it('normalizes owner-provided customization options and prices', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(createRestaurant());
    categoriesRepository.findOneBy.mockResolvedValue(createCategory());

    const result = await menuItemsService.create('owner-id', {
      restaurantId: 'restaurant-id',
      categoryId: 'category-id',
      name: 'Noodle Bowl',
      price: '12.50',
      preparationTime: 15,
      customizationGroups: [
        {
          name: 'Size',
          minSelections: 1,
          maxSelections: 1,
          options: [{ name: 'Large', price: '2.25' }],
        },
      ],
    } as CreateMenuItemDto);

    expect(result.customizationGroups).toEqual([
      {
        id: expect.any(String),
        name: 'Size',
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: expect.any(String),
            name: 'Large',
            price: '2.25',
            isAvailable: true,
          },
        ],
      },
    ]);
  });

  it('rejects invalid customization selection limits', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(createRestaurant());
    categoriesRepository.findOneBy.mockResolvedValue(createCategory());

    await expect(
      menuItemsService.create('owner-id', {
        restaurantId: 'restaurant-id',
        categoryId: 'category-id',
        name: 'Noodle Bowl',
        price: '12.50',
        preparationTime: 15,
        customizationGroups: [
          {
            name: 'Size',
            minSelections: 2,
            maxSelections: 1,
            options: [{ name: 'Large', price: '2.25' }],
          },
        ],
      } as CreateMenuItemDto),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(menuItemsRepository.save).not.toHaveBeenCalled();
  });

  it('rejects creation if the caller does not own the restaurant', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(
      createRestaurant({ owner: createOwner('another-owner') }),
    );

    await expect(
      menuItemsService.create('owner-id', {
        restaurantId: 'restaurant-id',
        categoryId: 'category-id',
        name: 'Noodle Bowl',
        price: '12.50',
        preparationTime: 15,
      } as CreateMenuItemDto),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(categoriesRepository.findOneBy).not.toHaveBeenCalled();
    expect(menuItemsRepository.save).not.toHaveBeenCalled();
  });

  it('returns 404 when the requested restaurant or category is unavailable', async () => {
    restaurantQueryBuilder.getOne.mockResolvedValue(null);
    await expect(
      menuItemsService.create('owner-id', {
        restaurantId: 'missing-restaurant',
        categoryId: 'category-id',
        name: 'Noodle Bowl',
        price: '12.50',
        preparationTime: 15,
      } as CreateMenuItemDto),
    ).rejects.toBeInstanceOf(NotFoundException);

    restaurantQueryBuilder.getOne.mockResolvedValue(createRestaurant());
    categoriesRepository.findOneBy.mockResolvedValue(null);
    await expect(
      menuItemsService.create('owner-id', {
        restaurantId: 'restaurant-id',
        categoryId: 'missing-category',
        name: 'Noodle Bowl',
        price: '12.50',
        preparationTime: 15,
      } as CreateMenuItemDto),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects updates from users who do not own the menu item restaurant', async () => {
    menuQueryBuilder.getOne.mockResolvedValue(
      createMenuItem({
        restaurant: createRestaurant({
          owner: createOwner('another-owner'),
        }),
      }),
    );

    await expect(
      menuItemsService.update('menu-item-id', 'owner-id', { name: 'Changed' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(menuItemsRepository.save).not.toHaveBeenCalled();
  });

  it('updates item fields without changing its restaurant', async () => {
    const menuItem = createMenuItem();
    menuQueryBuilder.getOne.mockResolvedValue(menuItem);

    const result = await menuItemsService.update(
      menuItem.id,
      menuItem.restaurant.owner.id,
      { name: 'Updated bowl', price: '14.00' },
    );

    expect(menuItemsRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Updated bowl',
        price: '14.00',
        restaurant: menuItem.restaurant,
      }),
    );
    expect(result.restaurantId).toBe('restaurant-id');
  });

  it('rejects an empty patch', async () => {
    await expect(
      menuItemsService.update('menu-item-id', 'owner-id', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(menuQueryBuilder.getOne).not.toHaveBeenCalled();
  });

  it('marks an owned menu item unavailable instead of deleting it', async () => {
    const menuItem = createMenuItem();
    menuQueryBuilder.getOne.mockResolvedValue(menuItem);

    const result = await menuItemsService.deactivate(
      menuItem.id,
      menuItem.restaurant.owner.id,
    );

    expect(menuItemsRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ isAvailable: false }),
    );
    expect(result.isAvailable).toBe(false);
  });
});

function createMenuItem(overrides: Partial<MenuItem> = {}): MenuItem {
  return Object.assign(new MenuItem(), {
    id: 'menu-item-id',
    restaurant: createRestaurant(),
    category: createCategory(),
    name: 'Noodle Bowl',
    description: 'Fresh noodles',
    price: '12.50',
    imageUrl: null,
    preparationTime: 15,
    isAvailable: true,
    dietaryTags: ['vegetarian'],
    customizationGroups: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  });
}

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

function createCategory(overrides: Partial<Category> = {}): Category {
  return Object.assign(new Category(), {
    id: 'category-id',
    name: 'Noodles',
    description: 'Noodle dishes',
    imageUrl: null,
    isActive: true,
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
