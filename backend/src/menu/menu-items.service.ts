import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Category } from '../categories/entities/category.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { MenuItemListQueryDto } from './dto/menu-item-list-query.dto';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto';
import { MenuItem } from './entities/menu-item.entity';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import {
  MenuCustomizationGroup,
  MenuCustomizationOption,
} from './entities/menu-item.entity';

export interface PublicMenuItem {
  id: string;
  restaurantId: string;
  restaurant: {
    id: string;
    name: string;
  };
  categoryId: string;
  category: {
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
  };
  name: string;
  description: string | null;
  price: string;
  imageUrl: string | null;
  preparationTime: number;
  isAvailable: boolean;
  dietaryTags: string[];
  customizationGroups: MenuCustomizationGroup[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedMenuItems {
  data: PublicMenuItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class MenuItemsService {
  constructor(
    @InjectRepository(MenuItem)
    private readonly menuItemsRepository: Repository<MenuItem>,
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
  ) {}

  async findAll(query: MenuItemListQueryDto): Promise<PaginatedMenuItems> {
    const queryBuilder = this.menuItemsRepository
      .createQueryBuilder('menuItem')
      .innerJoinAndSelect('menuItem.category', 'category')
      .innerJoinAndSelect('menuItem.restaurant', 'restaurant')
      .where('restaurant.isActive = :restaurantActive', {
        restaurantActive: true,
      })
      .andWhere('category.isActive = :categoryActive', {
        categoryActive: true,
      });

    if (!query.includeUnavailable) {
      queryBuilder.andWhere('menuItem.isAvailable = :isAvailable', {
        isAvailable: true,
      });
    }

    if (query.restaurantId) {
      queryBuilder.andWhere('restaurant.id = :restaurantId', {
        restaurantId: query.restaurantId,
      });
    }

    if (query.categoryId) {
      queryBuilder.andWhere('category.id = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.search) {
      queryBuilder.andWhere(
        '(menuItem.name ILIKE :search OR menuItem.description ILIKE :search OR category.name ILIKE :search OR restaurant.name ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    if (query.minPrice) {
      queryBuilder.andWhere('menuItem.price >= :minPrice', {
        minPrice: query.minPrice,
      });
    }
    if (query.maxPrice) {
      queryBuilder.andWhere('menuItem.price <= :maxPrice', {
        maxPrice: query.maxPrice,
      });
    }
    if (query.dietary) {
      queryBuilder.andWhere(':dietary = ANY(menuItem.dietary_tags)', {
        dietary: query.dietary,
      });
    }

    if (query.sort === 'price_asc') {
      queryBuilder.orderBy('menuItem.price', 'ASC');
    } else if (query.sort === 'price_desc') {
      queryBuilder.orderBy('menuItem.price', 'DESC');
    } else if (query.sort === 'name') {
      queryBuilder.orderBy('menuItem.name', 'ASC');
    } else {
      queryBuilder.orderBy('menuItem.createdAt', 'DESC');
    }

    const [menuItems, total] = await queryBuilder
      .addOrderBy('menuItem.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return {
      data: menuItems.map(toPublicMenuItem),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(id: string): Promise<PublicMenuItem> {
    const menuItem = await this.menuItemsRepository
      .createQueryBuilder('menuItem')
      .innerJoinAndSelect('menuItem.category', 'category')
      .innerJoinAndSelect('menuItem.restaurant', 'restaurant')
      .where('menuItem.id = :id', { id })
      .andWhere('menuItem.isAvailable = :isAvailable', { isAvailable: true })
      .andWhere('restaurant.isActive = :restaurantActive', {
        restaurantActive: true,
      })
      .andWhere('category.isActive = :categoryActive', {
        categoryActive: true,
      })
      .getOne();

    if (!menuItem) {
      throw new NotFoundException('Menu item not found');
    }

    return toPublicMenuItem(menuItem);
  }

  async findAllForRestaurant(
    ownerId: string,
    restaurantId: string,
  ): Promise<PublicMenuItem[]> {
    const restaurant = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .getOne();

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
    if (restaurant.owner.id !== ownerId) {
      throw new ForbiddenException(
        'You do not have permission to manage this restaurant',
      );
    }

    const menuItems = await this.menuItemsRepository
      .createQueryBuilder('menuItem')
      .innerJoinAndSelect('menuItem.category', 'category')
      .innerJoinAndSelect('menuItem.restaurant', 'restaurant')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .orderBy('menuItem.createdAt', 'DESC')
      .addOrderBy('menuItem.id', 'ASC')
      .getMany();

    return menuItems.map(toPublicMenuItem);
  }

  async create(
    ownerId: string,
    input: CreateMenuItemDto,
  ): Promise<PublicMenuItem> {
    const restaurant = await this.findActiveRestaurantOwnedBy(
      input.restaurantId,
      ownerId,
    );
    const category = await this.findActiveCategory(input.categoryId);
    const menuItem = this.menuItemsRepository.create({
      restaurant,
      category,
      name: input.name,
      description: input.description ?? null,
      price: input.price,
      imageUrl: input.imageUrl ?? null,
      preparationTime: input.preparationTime,
      isAvailable: input.isAvailable ?? true,
      dietaryTags: input.dietaryTags ?? [],
      customizationGroups: normalizeCustomizationGroups(
        input.customizationGroups,
      ),
    });

    return toPublicMenuItem(await this.menuItemsRepository.save(menuItem));
  }

  async update(
    id: string,
    ownerId: string,
    input: UpdateMenuItemDto,
  ): Promise<PublicMenuItem> {
    if (!Object.values(input).some((value) => value !== undefined)) {
      throw new BadRequestException('At least one field must be provided');
    }

    const menuItem = await this.findForOwnerCheck(id);
    this.assertOwner(menuItem, ownerId);

    if (input.categoryId !== undefined) {
      menuItem.category = await this.findActiveCategory(input.categoryId);
    }
    if (input.name !== undefined) menuItem.name = input.name;
    if (input.description !== undefined)
      menuItem.description = input.description;
    if (input.price !== undefined) menuItem.price = input.price;
    if (input.imageUrl !== undefined) menuItem.imageUrl = input.imageUrl;
    if (input.preparationTime !== undefined)
      menuItem.preparationTime = input.preparationTime;
    if (input.isAvailable !== undefined)
      menuItem.isAvailable = input.isAvailable;
    if (input.dietaryTags !== undefined)
      menuItem.dietaryTags = input.dietaryTags;
    if (input.customizationGroups !== undefined) {
      menuItem.customizationGroups = normalizeCustomizationGroups(
        input.customizationGroups,
      );
    }

    return toPublicMenuItem(await this.menuItemsRepository.save(menuItem));
  }

  async deactivate(id: string, ownerId: string): Promise<PublicMenuItem> {
    const menuItem = await this.findForOwnerCheck(id);
    this.assertOwner(menuItem, ownerId);
    menuItem.isAvailable = false;

    return toPublicMenuItem(await this.menuItemsRepository.save(menuItem));
  }

  private async findActiveRestaurantOwnedBy(
    restaurantId: string,
    ownerId: string,
  ): Promise<Restaurant> {
    const restaurant = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('restaurant.isActive = :isActive', { isActive: true })
      .getOne();

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
    if (restaurant.owner.id !== ownerId) {
      throw new ForbiddenException(
        'You do not have permission to manage this restaurant',
      );
    }

    return restaurant;
  }

  private async findActiveCategory(categoryId: string): Promise<Category> {
    const category = await this.categoriesRepository.findOneBy({
      id: categoryId,
      isActive: true,
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  private async findForOwnerCheck(id: string): Promise<MenuItem> {
    const menuItem = await this.menuItemsRepository
      .createQueryBuilder('menuItem')
      .leftJoinAndSelect('menuItem.restaurant', 'restaurant')
      .leftJoinAndSelect('menuItem.category', 'category')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('menuItem.id = :id', { id })
      .getOne();

    if (!menuItem) {
      throw new NotFoundException('Menu item not found');
    }

    return menuItem;
  }

  private assertOwner(menuItem: MenuItem, ownerId: string): void {
    if (menuItem.restaurant.owner.id !== ownerId) {
      throw new ForbiddenException(
        'You do not have permission to manage this menu item',
      );
    }
  }
}

function toPublicMenuItem(menuItem: MenuItem): PublicMenuItem {
  return {
    id: menuItem.id,
    restaurantId: menuItem.restaurant.id,
    restaurant: {
      id: menuItem.restaurant.id,
      name: menuItem.restaurant.name,
    },
    categoryId: menuItem.category.id,
    category: {
      id: menuItem.category.id,
      name: menuItem.category.name,
      description: menuItem.category.description,
      imageUrl: menuItem.category.imageUrl,
    },
    name: menuItem.name,
    description: menuItem.description,
    price: menuItem.price,
    imageUrl: menuItem.imageUrl,
    preparationTime: menuItem.preparationTime,
    isAvailable: menuItem.isAvailable,
    dietaryTags: menuItem.dietaryTags,
    customizationGroups: menuItem.customizationGroups,
    createdAt: menuItem.createdAt,
    updatedAt: menuItem.updatedAt,
  };
}

function normalizeCustomizationGroups(
  groups: CreateMenuItemDto['customizationGroups'],
): MenuCustomizationGroup[] {
  if (groups === undefined) {
    return [];
  }
  if (!Array.isArray(groups) || groups.length > 10) {
    throw new BadRequestException('A menu item may have at most 10 option groups');
  }

  const groupIds = new Set<string>();
  const optionIds = new Set<string>();
  return groups.map((group) => {
    const groupId = group.id ?? randomUUID();
    if (
      groupIds.has(groupId) ||
      typeof group.name !== 'string' ||
      group.name.trim().length === 0 ||
      !Number.isInteger(group.minSelections) ||
      !Number.isInteger(group.maxSelections) ||
      group.minSelections < 0 ||
      group.maxSelections < 1 ||
      group.maxSelections > 20 ||
      group.minSelections > group.maxSelections ||
      !Array.isArray(group.options) ||
      group.options.length === 0 ||
      group.options.length > 20 ||
      group.maxSelections > group.options.length
    ) {
      throw new BadRequestException('Menu customization group is invalid');
    }
    groupIds.add(groupId);

    const options: MenuCustomizationOption[] = group.options.map((option) => {
      const optionId = option.id ?? randomUUID();
      if (
        optionIds.has(optionId) ||
        typeof option.name !== 'string' ||
        option.name.trim().length === 0 ||
        typeof option.price !== 'string' ||
        !/^\d{1,8}(?:\.\d{1,2})?$/.test(option.price)
      ) {
        throw new BadRequestException('Menu customization option is invalid');
      }
      optionIds.add(optionId);
      return {
        id: optionId,
        name: option.name.trim(),
        price: option.price,
        isAvailable: option.isAvailable ?? true,
      };
    });

    return {
      id: groupId,
      name: group.name.trim(),
      minSelections: group.minSelections,
      maxSelections: group.maxSelections,
      options,
    };
  });
}
