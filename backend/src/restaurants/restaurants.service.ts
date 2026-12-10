import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { RestaurantListQueryDto } from './dto/restaurant-list-query.dto';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import { Restaurant } from './entities/restaurant.entity';

export interface PublicRestaurant {
  id: string;
  name: string;
  description: string | null;
  cuisine: string;
  address: string;
  city: string;
  phone: string | null;
  imageUrl: string | null;
  rating: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedRestaurants {
  data: PublicRestaurant[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface OwnerRestaurant extends PublicRestaurant {
  menuItemCount: number;
}

@Injectable()
export class RestaurantsService {
  constructor(
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
  ) {}

  async findAll(query: RestaurantListQueryDto): Promise<PaginatedRestaurants> {
    const { page, limit } = query;
    const queryBuilder =
      this.restaurantsRepository.createQueryBuilder('restaurant');

    queryBuilder.where('restaurant.isActive = :isActive', { isActive: true });

    if (query.search) {
      queryBuilder.andWhere(
        '(restaurant.name ILIKE :search OR restaurant.cuisine ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    if (query.cuisine) {
      queryBuilder.andWhere('restaurant.cuisine ILIKE :cuisine', {
        cuisine: `%${query.cuisine}%`,
      });
    }

    const [restaurants, total] = await queryBuilder
      .orderBy('restaurant.createdAt', 'DESC')
      .addOrderBy('restaurant.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: restaurants.map(toPublicRestaurant),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findMine(ownerId: string): Promise<OwnerRestaurant[]> {
    const restaurants = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('owner.id = :ownerId', { ownerId })
      .orderBy('restaurant.createdAt', 'DESC')
      .addOrderBy('restaurant.id', 'ASC')
      .getMany();
    const menuItemCounts = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .leftJoin('restaurant.menuItems', 'menuItem')
      .select('restaurant.id', 'restaurantId')
      .addSelect('COUNT(menuItem.id)', 'menuItemCount')
      .where('owner.id = :ownerId', { ownerId })
      .groupBy('restaurant.id')
      .getRawMany<{ restaurantId: string; menuItemCount: string }>();
    const menuItemCountsByRestaurantId = new Map(
      menuItemCounts.map(({ restaurantId, menuItemCount }) => [
        restaurantId,
        Number(menuItemCount),
      ]),
    );

    return restaurants.map((restaurant) => ({
      ...toPublicRestaurant(restaurant),
      menuItemCount: menuItemCountsByRestaurantId.get(restaurant.id) ?? 0,
    }));
  }

  async findOne(id: string): Promise<PublicRestaurant> {
    const restaurant = await this.restaurantsRepository.findOneBy({
      id,
      isActive: true,
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }

    return toPublicRestaurant(restaurant);
  }

  async create(
    ownerId: string,
    input: CreateRestaurantDto,
  ): Promise<PublicRestaurant> {
    const restaurant = this.restaurantsRepository.create({
      owner: { id: ownerId },
      name: input.name,
      description: input.description ?? null,
      cuisine: input.cuisine,
      address: input.address,
      city: input.city,
      phone: input.phone ?? null,
      imageUrl: input.imageUrl ?? null,
      rating: '0.0',
      isActive: true,
    });

    return toPublicRestaurant(
      await this.restaurantsRepository.save(restaurant),
    );
  }

  async update(
    id: string,
    ownerId: string,
    input: UpdateRestaurantDto,
  ): Promise<PublicRestaurant> {
    if (!Object.values(input).some((value) => value !== undefined)) {
      throw new BadRequestException('At least one field must be provided');
    }

    const restaurant = await this.findForOwnerCheck(id);
    this.assertOwner(restaurant, ownerId);

    if (input.name !== undefined) restaurant.name = input.name;
    if (input.description !== undefined)
      restaurant.description = input.description;
    if (input.cuisine !== undefined) restaurant.cuisine = input.cuisine;
    if (input.address !== undefined) restaurant.address = input.address;
    if (input.city !== undefined) restaurant.city = input.city;
    if (input.phone !== undefined) restaurant.phone = input.phone;
    if (input.imageUrl !== undefined) restaurant.imageUrl = input.imageUrl;

    return toPublicRestaurant(
      await this.restaurantsRepository.save(restaurant),
    );
  }

  async deactivate(id: string, ownerId: string): Promise<PublicRestaurant> {
    const restaurant = await this.findActiveForOwnerCheck(id);
    this.assertOwner(restaurant, ownerId);
    restaurant.isActive = false;

    return toPublicRestaurant(
      await this.restaurantsRepository.save(restaurant),
    );
  }

  private async findActiveForOwnerCheck(id: string): Promise<Restaurant> {
    const restaurant = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('restaurant.id = :id', { id })
      .andWhere('restaurant.isActive = :isActive', { isActive: true })
      .getOne();

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }

    return restaurant;
  }

  private async findForOwnerCheck(id: string): Promise<Restaurant> {
    const restaurant = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('restaurant.id = :id', { id })
      .getOne();

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }

    return restaurant;
  }

  private assertOwner(restaurant: Restaurant, ownerId: string): void {
    if (restaurant.owner.id !== ownerId) {
      throw new ForbiddenException(
        'You do not have permission to manage this restaurant',
      );
    }
  }
}

function toPublicRestaurant(restaurant: Restaurant): PublicRestaurant {
  return {
    id: restaurant.id,
    name: restaurant.name,
    description: restaurant.description,
    cuisine: restaurant.cuisine,
    address: restaurant.address,
    city: restaurant.city,
    phone: restaurant.phone,
    imageUrl: restaurant.imageUrl,
    rating: restaurant.rating,
    isActive: restaurant.isActive,
    createdAt: restaurant.createdAt,
    updatedAt: restaurant.updatedAt,
  };
}
