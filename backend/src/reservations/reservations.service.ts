import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RestaurantTable } from '../restaurants/entities/restaurant-table.entity';
import {
  Restaurant,
  RestaurantApproval,
} from '../restaurants/entities/restaurant.entity';
import {
  CreateReservationDto,
  UpdateReservationStatusDto,
} from './dto/reservation.dto';
import {
  Reservation,
  ReservationStatus,
} from './entities/reservation.entity';

const RESTAURANT_STATUSES = new Set<ReservationStatus>([
  ReservationStatus.CONFIRMED,
  ReservationStatus.CANCELLED,
  ReservationStatus.COMPLETED,
  ReservationStatus.NO_SHOW,
]);

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationsRepository: Repository<Reservation>,
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
    @InjectRepository(RestaurantTable)
    private readonly tablesRepository: Repository<RestaurantTable>,
    @Optional() private readonly audit?: AuditService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async create(customerId: string, input: CreateReservationDto) {
    const restaurant = await this.restaurantsRepository.findOneBy({
      id: input.restaurantId,
      isActive: true,
      approvalStatus: RestaurantApproval.APPROVED,
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
    const date = input.reservationDate.slice(0, 10);
    if (date < new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException('Choose a reservation date that is today or later.');
    }
    let table: RestaurantTable | null = null;
    if (input.tableId) {
      table = await this.tablesRepository.findOne({
        where: {
          id: input.tableId,
          isActive: true,
          restaurant: { id: restaurant.id },
        },
      });
      if (!table) {
        throw new BadRequestException('That table is not available.');
      }
      if (input.partySize > table.seats) {
        throw new BadRequestException(
          `This table seats ${table.seats}. Choose a larger table or a smaller party.`,
        );
      }
    }
    await this.assertSlotFree(restaurant.id, date, input.reservationTime, table?.id);
    const saved = await this.reservationsRepository.save(
      this.reservationsRepository.create({
        customer: { id: customerId },
        restaurant,
        table,
        reservationDate: date,
        reservationTime: `${input.reservationTime}:00`,
        partySize: input.partySize,
        specialRequest: input.specialRequest?.trim() || null,
        status: ReservationStatus.PENDING,
      }),
    );
    await this.audit?.record({
      userId: customerId,
      action: 'reservation.create',
      entityType: 'reservation',
      entityId: saved.id,
    });
    await this.notifications?.notify(
      customerId,
      'Reservation requested',
      `Your table request at ${restaurant.name} on ${date} at ${input.reservationTime} is waiting for the restaurant.`,
    );
    return this.toPublic(saved, restaurant.name, table?.label ?? null);
  }

  async listMine(customerId: string) {
    const rows = await this.reservationsRepository.find({
      where: { customer: { id: customerId } },
      relations: { restaurant: true, table: true },
      order: { reservationDate: 'DESC', reservationTime: 'DESC' },
    });
    return rows.map((row) =>
      this.toPublic(row, row.restaurant.name, row.table?.label ?? null),
    );
  }

  async listForRestaurant(ownerId: string, restaurantId: string) {
    await this.assertOwner(ownerId, restaurantId);
    const rows = await this.reservationsRepository.find({
      where: { restaurant: { id: restaurantId } },
      relations: { customer: true, table: true },
      order: { reservationDate: 'ASC', reservationTime: 'ASC' },
    });
    return rows.map((row) => ({
      ...this.toPublic(row, row.restaurant?.name ?? '', row.table?.label ?? null),
      customerName: row.customer.fullName,
      contact: row.customer.phone,
    }));
  }

  async updateStatus(
    actorId: string,
    role: string,
    reservationId: string,
    input: UpdateReservationStatusDto,
  ) {
    const reservation = await this.reservationsRepository.findOne({
      where: { id: reservationId },
      relations: { customer: true, restaurant: true, table: true },
    });
    if (!reservation) {
      throw new NotFoundException('Reservation not found');
    }
    const owner = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .innerJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('restaurant.id = :id', { id: reservation.restaurant.id })
      .getOne();
    const isOwner = owner?.owner.id === actorId;
    const isCustomer = reservation.customer.id === actorId;
    if (role === 'CUSTOMER') {
      if (!isCustomer || input.status !== ReservationStatus.CANCELLED) {
        throw new ForbiddenException('You can only cancel your own reservation.');
      }
    } else if (!isOwner || !RESTAURANT_STATUSES.has(input.status)) {
      throw new ForbiddenException('You cannot update this reservation.');
    }
    if (
      reservation.status === ReservationStatus.CANCELLED ||
      reservation.status === ReservationStatus.COMPLETED
    ) {
      throw new BadRequestException('This reservation is already finished.');
    }
    reservation.status = input.status;
    const saved = await this.reservationsRepository.save(reservation);
    await this.audit?.record({
      userId: actorId,
      action: 'reservation.status',
      entityType: 'reservation',
      entityId: saved.id,
      details: { status: input.status },
    });
    await this.notifications?.notify(
      reservation.customer.id,
      'Reservation update',
      `Your reservation at ${reservation.restaurant.name} is now ${input.status.toLowerCase().replace('_', ' ')}.`,
    );
    return this.toPublic(
      saved,
      reservation.restaurant.name,
      reservation.table?.label ?? null,
    );
  }

  private async assertSlotFree(
    restaurantId: string,
    date: string,
    time: string,
    tableId?: string,
  ) {
    if (!tableId) return;
    const existing = await this.reservationsRepository
      .createQueryBuilder('reservation')
      .innerJoin('reservation.restaurant', 'restaurant')
      .innerJoin('reservation.table', 'table')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('table.id = :tableId', { tableId })
      .andWhere('reservation.reservationDate = :date', { date })
      .andWhere('reservation.reservationTime = :time', { time: `${time}:00` })
      .andWhere('reservation.status IN (:...statuses)', {
        statuses: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED],
      })
      .getCount();
    if (existing > 0) {
      throw new ConflictException('That table is already reserved at this time.');
    }
  }

  private async assertOwner(ownerId: string, restaurantId: string) {
    const restaurant = await this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .innerJoin('restaurant.owner', 'owner')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('owner.id = :ownerId', { ownerId })
      .getOne();
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
  }

  private toPublic(
    reservation: Reservation,
    restaurantName: string,
    tableLabel: string | null,
  ) {
    return {
      id: reservation.id,
      restaurantId: reservation.restaurant?.id,
      restaurantName,
      tableLabel,
      reservationDate: reservation.reservationDate,
      reservationTime: String(reservation.reservationTime).slice(0, 5),
      partySize: reservation.partySize,
      status: reservation.status,
      specialRequest: reservation.specialRequest,
    };
  }
}
