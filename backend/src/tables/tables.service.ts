import { randomBytes } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RestaurantTable } from '../restaurants/entities/restaurant-table.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';

@Injectable()
export class TablesService {
  constructor(
    @InjectRepository(RestaurantTable)
    private readonly tablesRepository: Repository<RestaurantTable>,
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
  ) {}

  async create(
    ownerId: string,
    input: { restaurantId: string; label: string; seats: number },
  ) {
    const restaurant = await this.ownedRestaurant(ownerId, input.restaurantId);
    const table = await this.tablesRepository.save(
      this.tablesRepository.create({
        restaurant,
        label: input.label.trim(),
        seats: input.seats,
        qrToken: randomBytes(18).toString('hex'),
        isActive: true,
      }),
    );
    return this.toPublic(table, restaurant.name);
  }

  async listForOwner(ownerId: string, restaurantId: string) {
    const restaurant = await this.ownedRestaurant(ownerId, restaurantId);
    const tables = await this.tablesRepository.find({
      where: { restaurant: { id: restaurant.id } },
      order: { label: 'ASC' },
    });
    return tables.map((table) => this.toPublic(table, restaurant.name));
  }

  async findByToken(token: string) {
    const table = await this.tablesRepository.findOne({
      where: { qrToken: token, isActive: true },
      relations: { restaurant: true },
    });
    if (!table || !table.restaurant.isActive) {
      throw new NotFoundException('This table code is not active.');
    }
    return this.toPublic(table, table.restaurant.name);
  }

  private async ownedRestaurant(ownerId: string, restaurantId: string) {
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

  private toPublic(table: RestaurantTable, restaurantName: string) {
    return {
      id: table.id,
      restaurantId: table.restaurant?.id,
      restaurantName,
      label: table.label,
      seats: table.seats,
      qrToken: table.qrToken,
      isActive: table.isActive,
    };
  }
}
