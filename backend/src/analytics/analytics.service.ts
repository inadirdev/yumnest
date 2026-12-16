import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order, OrderPaymentMethod } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { UserRole } from '../users/entities/user.entity';

export interface SalesReport {
  restaurant: { id: string; name: string };
  from: string;
  to: string;
  orderCount: number;
  revenue: string;
  days: Array<{ day: string; orders: number; revenue: string }>;
  topItems: Array<{ name: string; quantity: number; revenue: string }>;
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemsRepository: Repository<OrderItem>,
  ) {}

  async sales(
    userId: string,
    role: UserRole,
    restaurantId: string,
    from?: string,
    to?: string,
  ): Promise<SalesReport> {
    const restaurant = await this.authorize(userId, role, restaurantId);
    const range = dateRange(from, to);
    const days = await this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.restaurant', 'restaurant')
      .select(`TO_CHAR("order"."created_at", 'YYYY-MM-DD')`, 'day')
      .addSelect('COUNT(order.id)', 'orders')
      .addSelect('COALESCE(SUM(order.total), 0)', 'revenue')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('order.status <> :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .andWhere(
        `(order.paymentMethod IS DISTINCT FROM :onlineCard OR EXISTS (
          SELECT 1 FROM payments paid_payment
          WHERE paid_payment.order_id = order.id
          AND paid_payment.payment_status = 'PAID'
        ))`,
        { onlineCard: OrderPaymentMethod.ONLINE_CARD },
      )
      .andWhere('order.createdAt >= :from', { from: range.from })
      .andWhere('order.createdAt < :to', { to: range.to })
      .groupBy('day')
      .orderBy('day', 'ASC')
      .getRawMany<{ day: string; orders: string; revenue: string }>();
    const topItems = await this.orderItemsRepository
      .createQueryBuilder('orderItem')
      .innerJoin('orderItem.order', 'order')
      .innerJoin('order.restaurant', 'restaurant')
      .innerJoin('orderItem.menuItem', 'menuItem')
      .select('menuItem.name', 'name')
      .addSelect('SUM(orderItem.quantity)', 'quantity')
      .addSelect('COALESCE(SUM(orderItem.subtotal), 0)', 'revenue')
      .where('restaurant.id = :restaurantId', { restaurantId })
      .andWhere('order.status <> :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .andWhere(
        `(order.paymentMethod IS DISTINCT FROM :onlineCard OR EXISTS (
          SELECT 1 FROM payments paid_payment
          WHERE paid_payment.order_id = order.id
          AND paid_payment.payment_status = 'PAID'
        ))`,
        { onlineCard: OrderPaymentMethod.ONLINE_CARD },
      )
      .andWhere('order.createdAt >= :from', { from: range.from })
      .andWhere('order.createdAt < :to', { to: range.to })
      .groupBy('menuItem.name')
      .orderBy('quantity', 'DESC')
      .limit(8)
      .getRawMany<{ name: string; quantity: string; revenue: string }>();
    const orderCount = days.reduce((sum, day) => sum + Number(day.orders), 0);
    const revenueCents = days.reduce(
      (sum, day) => sum + amountToCents(day.revenue),
      0n,
    );
    return {
      restaurant: { id: restaurant.id, name: restaurant.name },
      from: range.from.toISOString().slice(0, 10),
      to: new Date(range.to.getTime() - 1).toISOString().slice(0, 10),
      orderCount,
      revenue: centsToAmount(revenueCents),
      days: days.map((day) => ({
        day: day.day,
        orders: Number(day.orders),
        revenue: centsToAmount(amountToCents(day.revenue)),
      })),
      topItems: topItems.map((item) => ({
        name: item.name,
        quantity: Number(item.quantity),
        revenue: centsToAmount(amountToCents(item.revenue)),
      })),
    };
  }

  pdf(
    userId: string,
    role: UserRole,
    restaurantId: string,
    from?: string,
    to?: string,
  ) {
    return this.sales(userId, role, restaurantId, from, to).then((report) =>
      buildPdf(report),
    );
  }

  private async authorize(
    userId: string,
    role: UserRole,
    restaurantId: string,
  ) {
    const restaurant = await this.restaurantsRepository.findOne({
      where: { id: restaurantId },
      relations: { owner: true },
    });
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    if (role !== UserRole.ADMIN && restaurant.owner.id !== userId) {
      throw new NotFoundException('Restaurant not found');
    }
    return restaurant;
  }
}

function dateRange(from?: string, to?: string) {
  const end = to ? new Date(to) : new Date();
  const start = from
    ? new Date(from)
    : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    throw new BadRequestException('Choose a valid date range.');
  }
  const exclusiveEnd = new Date(end);
  exclusiveEnd.setDate(exclusiveEnd.getDate() + 1);
  return { from: start, to: exclusiveEnd };
}

function amountToCents(amount: string): bigint {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return 0n;
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function centsToAmount(cents: bigint): string {
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}

function buildPdf(report: SalesReport): Buffer {
  const lines = [
    'Yumnest sales report',
    report.restaurant.name,
    `${report.from} to ${report.to}`,
    `Orders: ${report.orderCount}`,
    `Revenue: PKR ${report.revenue}`,
    '',
    'Daily sales',
    ...report.days.map(
      (day) => `${day.day}  orders ${day.orders}  PKR ${day.revenue}`,
    ),
    '',
    'Top items',
    ...report.topItems.map(
      (item) => `${item.name}  qty ${item.quantity}  PKR ${item.revenue}`,
    ),
  ];
  const text = lines
    .map((line, index) => `BT /F1 12 Tf 48 ${760 - index * 16} Td (${escapePdf(line)}) Tj ET`)
    .join('\n');
  const stream = `${text}\n`;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}endstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (const object of objects) {
    offsets.push(body.length);
    body += `${object}\n`;
  }
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (const offset of offsets.slice(1)) {
    body += `${offset.toString().padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, 'utf8');
}

function escapePdf(value: string): string {
  return value.replace(/[()\\]/g, '').slice(0, 90);
}
