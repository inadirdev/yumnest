import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, LessThan, Repository } from 'typeorm';
import { createHash } from 'node:crypto';
import {
  CreatePaymentDto,
  AdminPaymentsQueryDto,
  RetryPaymentDto,
} from './dto/create-payment.dto';
import { Order, OrderPaymentMethod } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { OrdersService } from '../orders/orders.service';
import { Payment } from './entities/payment.entity';
import {
  PaymentWebhookEvent,
  PaymentWebhookProcessingStatus,
} from './entities/payment-webhook-event.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import {
  SafepayGatewayException,
  SafepayService,
} from './safepay.service';

export interface PaymentResult {
  id: string;
  orderId: string;
  orderNumber: string;
  amount: string;
  currency: string;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  gatewayReference: string | null;
  paidAt: Date | null;
  createdAt: Date;
  checkoutUrl?: string;
}

interface GatewaySnapshot {
  tracker: string | null;
  state: string | null;
  amount: number | null;
  currency: string | null;
  orderId: string | null;
  paidAt: Date | null;
}

interface VerificationOutcome {
  outcome: 'verified' | 'pending' | 'unverified' | 'retryable_error' | 'duplicate';
  reason: string;
  trackerState: string | null;
  receivedAmount: number | null;
  receivedCurrency: string | null;
  httpStatusCode?: number;
}

const TRACKERLESS_PAYMENT_RECOVERY_DELAY_MS = 60_000;
const DEFAULT_RECONCILIATION_BATCH_SIZE = 20;
const MAX_RECONCILIATION_RETRY_DELAY_MS = 30 * 60_000;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly verificationInFlight = new Set<string>();
  private readonly lastVerificationAt = new Map<string, Date>();
  private readonly reconciliationRetries = new Map<
    string,
    { attempts: number; nextAttemptAt: number }
  >();
  private reconciliationCursor: { createdAt: Date; id: string } | null = null;

  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,
    @InjectRepository(PaymentWebhookEvent)
    private readonly webhookEventsRepository: Repository<PaymentWebhookEvent>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly ordersService: OrdersService,
    private readonly safepayService: SafepayService,
  ) {}

  availability() {
    return { enabled: this.safepayService.isEnabled() };
  }

  async checkout(customerId: string, input: CreatePaymentDto): Promise<PaymentResult> {
    if (!this.safepayService.isEnabled()) {
      throw new ServiceUnavailableException(
        'Online card payments are not currently available.',
      );
    }
    const requestFingerprint = checkoutRequestFingerprint(input);
    const existing = await this.findIdempotentPayment(
      customerId,
      input.idempotencyKey,
    );
    if (existing) return this.idempotentResult(existing, requestFingerprint);

    let createdPayment: Payment | undefined;
    let order: Awaited<ReturnType<OrdersService['create']>>;
    try {
      order = await this.ordersService.create(customerId, input, {
        paymentMethod: OrderPaymentMethod.ONLINE_CARD,
        publishCreated: false,
        afterCreate: async (manager, savedOrder) => {
          const payment = manager.create(Payment, {
            order: savedOrder,
            customer: { id: customerId },
            amount: savedOrder.total,
            currency: 'PKR',
            paymentMethod: OrderPaymentMethod.ONLINE_CARD,
            paymentStatus: PaymentStatus.PENDING,
            gateway: 'SAFEPAY',
            gatewayReference: null,
            idempotencyKey: input.idempotencyKey,
            requestFingerprint,
          });
          createdPayment = await manager.save(Payment, payment);
        },
      });
    } catch (error) {
      const racedPayment = await this.findIdempotentPayment(
        customerId,
        input.idempotencyKey,
      );
      if (racedPayment) {
        return this.idempotentResult(racedPayment, requestFingerprint);
      }
      throw error;
    }

    if (!createdPayment) {
      throw new BadGatewayException('The payment attempt could not be saved.');
    }
    createdPayment.order = { id: order.id } as Order;
    createdPayment.createdAt = createdPayment.createdAt ?? new Date();
    return this.initializeCheckout(createdPayment, order.orderNumber);
  }

  async status(customerId: string, paymentId: string): Promise<PaymentResult> {
    let payment = await this.findOwnedPayment(customerId, paymentId);
    if (
      payment.gatewayReference &&
      [PaymentStatus.PENDING, PaymentStatus.FAILED].includes(payment.paymentStatus)
    ) {
      await this.verifyAndApply(payment, 'customer_status_refresh');
      payment = await this.findOwnedPayment(customerId, paymentId);
    }
    return toPaymentResult(payment);
  }

  async retry(
    customerId: string,
    paymentId: string,
    input: RetryPaymentDto,
  ): Promise<PaymentResult> {
    if (!this.safepayService.isEnabled()) {
      throw new ServiceUnavailableException(
        'Online card payments are not currently available.',
      );
    }
    let original = await this.findOwnedPayment(customerId, paymentId);
    const duplicate = await this.findIdempotentPayment(
      customerId,
      input.idempotencyKey,
    );
    const retryFingerprint = retryRequestFingerprint(original.id);
    if (duplicate) return this.idempotentResult(duplicate, retryFingerprint);

    if (
      original.paymentStatus === PaymentStatus.PENDING &&
      original.gatewayReference
    ) {
      await this.verifyAndApply(original, 'customer_retry_check');
      original = await this.findOwnedPayment(customerId, paymentId);
      if (original.paymentStatus === PaymentStatus.PAID) {
        return toPaymentResult(original);
      }
      if (
        original.paymentStatus === PaymentStatus.PENDING &&
        original.gatewayReference
      ) {
        const checkoutUrl = await this.safepayService.createHostedCheckoutUrl(
          original.gatewayReference,
          original.order.id,
          original.id,
        );
        return toPaymentResult(original, checkoutUrl);
      }
    }
    if (original.paymentStatus === PaymentStatus.PENDING) {
      const claimed = await this.claimTrackerlessPaymentRecovery(original);
      if (claimed) {
        return this.initializeCheckout(original, original.order.orderNumber);
      }

      original = await this.findOwnedPayment(customerId, paymentId);
      if (original.paymentStatus === PaymentStatus.PENDING && original.gatewayReference) {
        await this.verifyAndApply(original, 'customer_retry_check');
        original = await this.findOwnedPayment(customerId, paymentId);
        if (original.paymentStatus === PaymentStatus.PAID) {
          return toPaymentResult(original);
        }
        if (original.paymentStatus === PaymentStatus.PENDING && original.gatewayReference) {
          const checkoutUrl = await this.safepayService.createHostedCheckoutUrl(
            original.gatewayReference,
            original.order.id,
            original.id,
          );
          return toPaymentResult(original, checkoutUrl);
        }
      }
      if (original.paymentStatus === PaymentStatus.PENDING) {
        throw new ConflictException('This payment attempt is still initializing.');
      }
    }
    if (
      ![
        PaymentStatus.FAILED,
        PaymentStatus.CANCELLED,
        PaymentStatus.EXPIRED,
      ].includes(original.paymentStatus)
    ) {
      throw new ConflictException('This payment attempt cannot be retried.');
    }

    let retryPayment: Payment | undefined;
    let orderNumber = '';
    try {
      await this.dataSource.transaction(async (manager) => {
        const order = await manager.findOne(Order, {
          where: { id: original.order.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!order || order.status !== 'PENDING') {
          throw new ConflictException('This order is no longer available for payment.');
        }
        orderNumber = order.orderNumber;
        const paidAttempt = await manager.findOne(Payment, {
          where: {
            order: { id: order.id },
            paymentStatus: PaymentStatus.PAID,
          },
        });
        if (paidAttempt) {
          throw new ConflictException('This order has already been paid.');
        }
        const activeAttempt = await manager.findOne(Payment, {
          where: {
            order: { id: order.id },
            paymentStatus: PaymentStatus.PENDING,
          },
          lock: { mode: 'pessimistic_write' },
        });
        if (activeAttempt) {
          throw new ConflictException('A payment attempt is already in progress.');
        }
        const payment = manager.create(Payment, {
          order,
          customer: { id: customerId },
          amount: order.total,
          currency: 'PKR',
          paymentMethod: OrderPaymentMethod.ONLINE_CARD,
          paymentStatus: PaymentStatus.PENDING,
          gateway: 'SAFEPAY',
          gatewayReference: null,
          idempotencyKey: input.idempotencyKey,
          requestFingerprint: retryRequestFingerprint(original.id),
        });
        retryPayment = await manager.save(Payment, payment);
      });
    } catch (error) {
      const racedPayment = await this.findIdempotentPayment(
        customerId,
        input.idempotencyKey,
      );
      if (racedPayment) {
        return this.idempotentResult(racedPayment, retryFingerprint);
      }
      throw error;
    }

    if (!retryPayment) {
      throw new BadGatewayException('The retry attempt could not be saved.');
    }
    return this.initializeCheckout(retryPayment, orderNumber);
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.safepayService.verifyWebhook(rawBody, signature)) {
      this.logger.warn(
        JSON.stringify({
          operation: 'webhook_processing',
          stage: 'signature_validation',
          gatewayErrorCode: 'invalid_webhook_signature',
        }),
      );
      throw new ForbiddenException('Invalid Safepay webhook signature.');
    }
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      this.logger.warn(
        JSON.stringify({
          operation: 'webhook_processing',
          stage: 'payload_parsing',
          gatewayErrorCode: 'invalid_webhook_payload',
        }),
      );
      throw new BadRequestException('Invalid Safepay webhook payload.');
    }
    const eventId = stringValue(event.token);
    const eventType = stringValue(event.type)?.toLowerCase().replace(/_/g, '.') ?? null;
    const data = recordValue(event.data);
    const trackerValue = data?.tracker;
    const tracker =
      stringValue(trackerValue) ??
      stringValue(recordValue(trackerValue)?.token);
    if (
      !eventId ||
      eventId.length > 128 ||
      !eventType ||
      eventType.length > 64 ||
      !tracker ||
      tracker.length > 128
    ) {
      throw new BadRequestException('Safepay webhook is missing event details.');
    }
    const payment = await this.findPaymentByTracker(tracker);
    if (!payment) return { received: true };
    const eventAmount = integerValue(data?.amount);
    const eventCurrency = stringValue(data?.currency);
    await this.dataSource.query(
      `INSERT INTO "payment_webhook_events"
        ("event_id", "payment_id", "event_type", "amount_paisa", "currency")
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ("event_id") DO NOTHING
       RETURNING "event_id"`,
      [
        eventId,
        payment.id,
        eventType,
        eventAmount === null ? null : String(eventAmount),
        eventCurrency?.length === 3 ? eventCurrency : null,
      ],
    );
    // Safepay expects a prompt acknowledgement; the durable worker processes the event afterward.
    return { received: true };
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  async processQueuedWebhookEvents(): Promise<void> {
    const staleProcessingBefore = new Date(Date.now() - 60_000);
    const events = await this.webhookEventsRepository.find({
      where: [
        { processingStatus: PaymentWebhookProcessingStatus.RECEIVED },
        {
          processingStatus: PaymentWebhookProcessingStatus.PROCESSING,
          processingStartedAt: LessThan(staleProcessingBefore),
        },
      ],
      order: { receivedAt: 'ASC' },
      take: 50,
    });
    for (const event of events) {
      await this.processWebhookEvent(event.eventId);
    }
  }

  private async processWebhookEvent(eventId: string): Promise<void> {
    const claimed = await this.dataSource.transaction(async (manager) => {
      const event = await manager.findOne(PaymentWebhookEvent, {
        where: { eventId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!event || event.processingStatus === PaymentWebhookProcessingStatus.PROCESSED) {
        return false;
      }
      const staleBefore = Date.now() - 60_000;
      if (
        event.processingStatus === PaymentWebhookProcessingStatus.PROCESSING &&
        event.processingStartedAt &&
        event.processingStartedAt.getTime() >= staleBefore
      ) {
        return false;
      }
      event.processingStatus = PaymentWebhookProcessingStatus.PROCESSING;
      event.processingStartedAt = new Date();
      await manager.save(PaymentWebhookEvent, event);
      return true;
    });
    if (!claimed) return;

    let paymentId: string | undefined;
    try {
      const event = await this.webhookEventsRepository.findOne({
        where: { eventId },
        relations: { payment: { order: true } },
      });
      paymentId = event?.payment?.id;
      if (event) await this.applyWebhookEvent(event);
      await this.webhookEventsRepository.update(eventId, {
        processingStatus: PaymentWebhookProcessingStatus.PROCESSED,
        processingStartedAt: null,
        processedAt: new Date(),
      });
    } catch {
      this.logger.error(
        JSON.stringify({
          ...(paymentId ? { paymentId } : {}),
          operation: 'webhook_processing',
          stage: 'event_verification_or_persistence',
          gatewayErrorCode: 'webhook_event_processing_failed',
        }),
      );
      await this.webhookEventsRepository.update(eventId, {
        processingStatus: PaymentWebhookProcessingStatus.RECEIVED,
        processingStartedAt: null,
      });
    }
  }

  private async applyWebhookEvent(event: PaymentWebhookEvent): Promise<void> {
    const payment = event.payment as Payment;
    const eventType = event.eventType.toLowerCase().replace(/_/g, '.');
    if (!['payment.succeeded', 'payment.failed', 'payment.refunded'].includes(eventType)) {
      return;
    }
    if (
      eventType === 'payment.succeeded' &&
      ((event.amountPaisa !== null &&
        event.amountPaisa !== String(amountToPaisa(payment.amount))) ||
        (event.currency !== null && event.currency !== payment.currency))
    ) {
      this.logger.warn(
        JSON.stringify({
          paymentId: payment.id,
          operation: 'webhook_processing',
          stage: 'event_verification',
          expectedAmount: amountToPaisa(payment.amount),
          receivedAmount: event.amountPaisa,
          currency: payment.currency,
          receivedCurrency: event.currency,
          verificationOutcome: 'pending',
          reason: 'webhook_amount_or_currency_mismatch',
        }),
      );
      return;
    }
    const verification = await this.verifyAndApply(payment, 'signed_webhook');
    if (verification.outcome === 'retryable_error') {
      throw new SafepayGatewayException(
        'payment_verification',
        true,
        'Safepay webhook verification will be retried.',
        verification.httpStatusCode,
      );
    }
  }

  async adminStats() {
    const query = this.paymentsRepository
      .createQueryBuilder('payment')
      .where('payment.paymentMethod = :onlineCard', {
        onlineCard: OrderPaymentMethod.ONLINE_CARD,
      });
    const rows = await query
      .select('payment.paymentStatus', 'status')
      .addSelect('COUNT(payment.id)', 'count')
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.paymentStatus = '${PaymentStatus.PAID}' THEN payment.amount ELSE 0 END), 0)`,
        'paidAmount',
      )
      .groupBy('payment.paymentStatus')
      .getRawMany<{ status: PaymentStatus; count: string; paidAmount: string }>();
    const byStatus = new Map(rows.map((row) => [row.status, Number(row.count)]));
    const paidAmount = rows.find((row) => row.status === PaymentStatus.PAID)?.paidAmount ?? '0.00';
    const pendingVerification = (await this.dataSource.query(
      `SELECT COUNT(*) FILTER (WHERE gateway_reference IS NOT NULL)::int AS with_tracker,
              COUNT(*) FILTER (WHERE gateway_reference IS NULL)::int AS missing_tracker
       FROM payments
       WHERE payment_status = $1 AND payment_method = $2 AND gateway = $3`,
      [PaymentStatus.PENDING, OrderPaymentMethod.ONLINE_CARD, 'SAFEPAY'],
    )) as Array<{ with_tracker: number | string; missing_tracker: number | string }>;
    return {
      verifiedOnlinePayments: byStatus.get(PaymentStatus.PAID) ?? 0,
      amountPaidOnline: decimalString(paidAmount),
      pendingPayments: byStatus.get(PaymentStatus.PENDING) ?? 0,
      pendingVerificationCount: Number(pendingVerification[0]?.with_tracker ?? 0),
      pendingHistoricalReviewCount: Number(pendingVerification[0]?.missing_tracker ?? 0),
      failedPayments: byStatus.get(PaymentStatus.FAILED) ?? 0,
      refundedPayments: byStatus.get(PaymentStatus.REFUNDED) ?? 0,
    };
  }

  async reconcilePendingPayments(batchSize = DEFAULT_RECONCILIATION_BATCH_SIZE) {
    if (!this.safepayService.isEnabled()) {
      return { eligible: 0, attempted: 0, verified: 0, pending: 0, failed: 0 };
    }
    const candidates = await this.nextReconciliationBatch(batchSize);
    if (candidates.length === 0) {
      return { eligible: 0, attempted: 0, verified: 0, pending: 0, failed: 0 };
    }

    const now = Date.now();
    const duePayments = candidates.filter(
      (payment) => (this.reconciliationRetries.get(payment.id)?.nextAttemptAt ?? 0) <= now,
    );
    if (duePayments.length === 0) {
      return { eligible: candidates.length, attempted: 0, verified: 0, pending: 0, failed: 0 };
    }
    this.logger.log(
      JSON.stringify({
        operation: 'automatic_payment_reconciliation',
        stage: 'started',
        eligiblePayments: duePayments.length,
      }),
    );

    let verified = 0;
    let pending = 0;
    let failed = 0;
    for (const payment of duePayments) {
      const result = await this.verifyAndApply(payment, 'scheduled_reconciliation');
      if (result.outcome === 'verified') {
        verified += 1;
        this.reconciliationRetries.delete(payment.id);
      } else if (result.outcome === 'retryable_error') {
        failed += 1;
        this.scheduleVerificationRetry(payment.id, result.httpStatusCode);
      } else {
        pending += 1;
        this.reconciliationRetries.delete(payment.id);
      }
    }
    return { eligible: candidates.length, attempted: duePayments.length, verified, pending, failed };
  }

  async adminReconcile(paymentId: string) {
    const payment = await this.paymentsRepository.findOne({
      where: { id: paymentId },
      relations: { order: true },
    });
    if (!payment) throw new NotFoundException('Payment not found.');
    if (
      payment.paymentMethod !== OrderPaymentMethod.ONLINE_CARD ||
      payment.gateway !== 'SAFEPAY'
    ) {
      throw new ConflictException('Only Safepay card payments can be reconciled.');
    }
    if (!payment.gatewayReference) {
      throw new ConflictException(
        'This historical payment has no Safepay tracker reference and requires manual review; no tracker or charge was created.',
      );
    }
    const verification = await this.verifyAndApply(payment, 'administrator_reconciliation');
    const refreshed = await this.paymentsRepository.findOne({
      where: { id: paymentId },
      relations: { order: true },
    });
    if (!refreshed) throw new NotFoundException('Payment not found.');
    return {
      ...toPaymentResult(refreshed),
      verificationOutcome: verification.outcome,
      verificationReason: verification.reason,
      lastVerificationAt: this.lastVerificationAt.get(paymentId) ?? null,
    };
  }

  async adminList(input: AdminPaymentsQueryDto) {
    const page = boundedInteger(input.page, 1, 1, 1_000_000);
    const limit = boundedInteger(input.limit, 20, 1, 100);
    const parameters: unknown[] = [];
    const clauses: string[] = [];
    const parameter = (value: unknown) => {
      parameters.push(value);
      return `$${parameters.length}`;
    };
    if (input.search?.trim()) {
      const search = parameter(`%${input.search.trim()}%`);
      clauses.push(
        `(records.order_number ILIKE ${search} OR records.gateway_reference ILIKE ${search})`,
      );
    }
    if (input.status) {
      clauses.push(`records.payment_status = ${parameter(input.status)}`);
    }
    if (input.paymentMethod) {
      clauses.push(`records.payment_method = ${parameter(input.paymentMethod)}`);
    }
    const from = parseDate(input.from);
    const to = parseDate(input.to);
    if (input.from && !from) throw new BadRequestException('Invalid start date.');
    if (input.to && !to) throw new BadRequestException('Invalid end date.');
    if (from) clauses.push(`records.created_at >= ${parameter(from)}`);
    if (to) clauses.push(`records.created_at < ${parameter(nextDay(to))}`);
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const recordsCte = `WITH records AS (
      SELECT payment.id, payment.order_id, order_record.order_number,
        payment.amount, payment.currency, payment.payment_method,
        payment.payment_status, payment.gateway, payment.gateway_reference, payment.paid_at,
        payment.created_at
      FROM payments payment
      INNER JOIN orders order_record ON order_record.id = payment.order_id
      UNION ALL
      SELECT order_record.id, order_record.id, order_record.order_number,
        order_record.total, 'PKR',
        COALESCE(order_record.payment_method, 'CASH_ON_DELIVERY'),
        NULL::varchar, NULL::varchar,
        NULL::varchar, NULL::timestamptz, order_record.created_at
      FROM orders order_record
      WHERE order_record.payment_method IS DISTINCT FROM 'ONLINE_CARD'
        AND NOT EXISTS (
          SELECT 1 FROM payments payment_record
          WHERE payment_record.order_id = order_record.id
        )
    )`;
    const countResult = (await this.dataSource.query(
      `${recordsCte} SELECT COUNT(*)::int AS count FROM records ${where}`,
      parameters,
    )) as Array<{ count: number | string }>;
    const total = Number(countResult[0]?.count ?? 0);
    const rows = (await this.dataSource.query(
      `${recordsCte}
       SELECT id, order_id, order_number, amount, currency, payment_method,
         payment_status, gateway, gateway_reference, paid_at, created_at
       FROM records ${where}
       ORDER BY created_at DESC, id ASC
       LIMIT $${parameters.length + 1} OFFSET $${parameters.length + 2}`,
      [...parameters, limit, (page - 1) * limit],
    )) as Array<{
      id: string;
      order_id: string;
      order_number: string;
      amount: string;
      currency: string;
      payment_method: string;
      payment_status: PaymentStatus | null;
      gateway: string | null;
      gateway_reference: string | null;
      paid_at: Date | null;
      created_at: Date;
    }>;
    return {
      data: rows.map((row) => ({
        id: row.id,
        orderId: row.order_id,
        orderNumber: row.order_number,
        amount: row.amount,
        currency: row.currency,
        paymentMethod: row.payment_method,
        paymentStatus: row.payment_status,
        gateway: row.gateway,
        gatewayReference: row.gateway_reference,
        paidAt: row.paid_at,
        createdAt: row.created_at,
        verificationStatus:
          row.payment_status === PaymentStatus.PENDING && row.gateway === 'SAFEPAY'
            ? row.gateway_reference
              ? 'PENDING_VERIFICATION'
              : 'MISSING_TRACKER_REVIEW'
            : row.payment_status,
        lastVerificationAt: this.lastVerificationAt.get(row.id) ?? null,
        canReconcile:
          row.payment_status === PaymentStatus.PENDING &&
          row.gateway === 'SAFEPAY' &&
          row.gateway_reference !== null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  private async initializeCheckout(
    payment: Payment,
    orderNumber: string,
  ): Promise<PaymentResult> {
    const amountPaisa = amountToPaisa(payment.amount);
    let tracker: string;
    try {
      tracker = await this.safepayService.createPaymentTracker({
        amountPaisa,
        orderId: payment.order.id,
        paymentId: payment.id,
      });
    } catch (error) {
      const definitiveRejection =
        error instanceof SafepayGatewayException && !error.outcomeUncertain;
      this.logger.error(
        JSON.stringify({
          paymentId: payment.id,
          operation: 'checkout_initialization',
          stage:
            error instanceof SafepayGatewayException
              ? error.stage
              : 'tracker_creation',
          currency: payment.currency,
          amount: payment.amount,
          outcome: definitiveRejection ? 'rejected' : 'pending_verification',
          gatewayErrorCode: definitiveRejection
            ? 'safepay_tracker_creation_rejected'
            : 'safepay_tracker_creation_uncertain',
        }),
      );
      if (definitiveRejection) {
        const failedAt = new Date();
        try {
          await this.paymentsRepository.update(payment.id, {
            paymentStatus: PaymentStatus.FAILED,
            failedAt,
          });
        } catch {
          this.logger.error(
            JSON.stringify({
              paymentId: payment.id,
              operation: 'checkout_initialization',
              stage: 'database_persistence',
              currency: payment.currency,
              amount: payment.amount,
              gatewayErrorCode: 'payment_failure_status_save_failed',
            }),
          );
          throw new BadGatewayException(
            'The payment status could not be saved. Check it before retrying.',
          );
        }
        payment.paymentStatus = PaymentStatus.FAILED;
        payment.failedAt = failedAt;
      } else {
        const updatedAt = new Date();
        try {
          await this.paymentsRepository.update(payment.id, { updatedAt });
          payment.updatedAt = updatedAt;
        } catch {
          this.logger.error(
            JSON.stringify({
              paymentId: payment.id,
              operation: 'checkout_initialization',
              stage: 'database_persistence',
              currency: payment.currency,
              amount: payment.amount,
              gatewayErrorCode: 'payment_initialization_timestamp_save_failed',
            }),
          );
        }
      }
      payment.order.orderNumber = orderNumber;
      return toPaymentResult(payment);
    }

    try {
      await this.paymentsRepository.update(payment.id, {
        gatewayReference: tracker,
      });
    } catch {
      this.logger.error(
        JSON.stringify({
          paymentId: payment.id,
          operation: 'checkout_initialization',
          stage: 'database_persistence',
          currency: payment.currency,
          amount: payment.amount,
          gatewayErrorCode: 'payment_tracker_reference_save_failed',
        }),
      );
      throw new BadGatewayException(
        'Safepay created a payment session, but its reference could not be saved. Check payment status before retrying.',
      );
    }
    payment.gatewayReference = tracker;
    payment.order.orderNumber = orderNumber;

    try {
      const checkoutUrl = await this.safepayService.createHostedCheckoutUrl(
        tracker,
        payment.order.id,
        payment.id,
      );
      return toPaymentResult(payment, checkoutUrl);
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          paymentId: payment.id,
          operation: 'checkout_initialization',
          stage:
            error instanceof SafepayGatewayException
              ? error.stage
              : 'checkout_url_generation',
          currency: payment.currency,
          amount: payment.amount,
          gatewayErrorCode: 'hosted_checkout_url_unavailable',
          gatewayReferencePersisted: true,
        }),
      );
      return toPaymentResult(payment);
    }
  }

  private async idempotentResult(
    payment: Payment,
    requestFingerprint: string,
  ): Promise<PaymentResult> {
    if (payment.requestFingerprint !== requestFingerprint) {
      throw new ConflictException(
        'This idempotency key has already been used for a different payment request.',
      );
    }
    if (
      payment.paymentStatus === PaymentStatus.PENDING &&
      payment.gatewayReference
    ) {
      const checkoutUrl = await this.safepayService.createHostedCheckoutUrl(
        payment.gatewayReference,
        payment.order.id,
        payment.id,
      );
      return toPaymentResult(payment, checkoutUrl);
    }
    return toPaymentResult(payment);
  }

  private async findIdempotentPayment(
    customerId: string,
    idempotencyKey: string,
  ): Promise<Payment | null> {
    return this.paymentsRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.order', 'order')
      .innerJoin('payment.customer', 'customer')
      .where('customer.id = :customerId', { customerId })
      .andWhere('payment.idempotencyKey = :idempotencyKey', { idempotencyKey })
      .getOne();
  }

  private async findOwnedPayment(
    customerId: string,
    paymentId: string,
  ): Promise<Payment> {
    const payment = await this.paymentsRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.order', 'order')
      .innerJoin('payment.customer', 'customer')
      .where('payment.id = :paymentId', { paymentId })
      .andWhere('customer.id = :customerId', { customerId })
      .getOne();
    if (!payment) throw new NotFoundException('Payment not found.');
    return payment;
  }

  private async findPaymentByTracker(tracker: string): Promise<Payment | null> {
    return this.paymentsRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.order', 'order')
      .where('payment.gateway = :gateway', { gateway: 'SAFEPAY' })
      .andWhere('payment.gatewayReference = :tracker', { tracker })
      .getOne();
  }

  private async fetchSnapshot(
    tracker: string,
    paymentId?: string,
  ): Promise<GatewaySnapshot> {
    return parseSnapshot(await this.safepayService.fetchPayment(tracker, paymentId));
  }

  private async verifyAndApply(
    payment: Payment,
    operation: string,
  ): Promise<VerificationOutcome> {
    const expectedAmount = amountToPaisa(payment.amount);
    const pending = (
      outcome: VerificationOutcome['outcome'],
      reason: string,
      snapshot?: GatewaySnapshot,
      httpStatusCode?: number,
    ): VerificationOutcome => ({
      outcome,
      reason,
      trackerState: snapshot?.state ?? null,
      receivedAmount: snapshot?.amount ?? null,
      receivedCurrency: snapshot?.currency ?? null,
      ...(httpStatusCode === undefined ? {} : { httpStatusCode }),
    });

    if (
      payment.paymentMethod !== OrderPaymentMethod.ONLINE_CARD ||
      payment.gateway !== 'SAFEPAY'
    ) {
      return pending('unverified', 'payment_is_not_a_safepay_card_payment');
    }
    if (!payment.gatewayReference) {
      return pending('unverified', 'saved_tracker_reference_missing');
    }
    if (this.verificationInFlight.has(payment.id)) {
      this.logger.warn(
        JSON.stringify({
          paymentId: payment.id,
          operation,
          stage: 'concurrency_control',
          verificationOutcome: 'duplicate',
          reason: 'payment_verification_already_in_progress',
        }),
      );
      return pending('duplicate', 'payment_verification_already_in_progress');
    }

    this.verificationInFlight.add(payment.id);
    this.recordVerificationAttempt(payment.id);
    try {
      const snapshot = await this.fetchSnapshot(payment.gatewayReference, payment.id);
      const result = await this.applySnapshot(payment, snapshot);
      this.logger.log(
        JSON.stringify({
          paymentId: payment.id,
          operation,
          stage: 'payment_verification',
          providerTrackerState: snapshot.state,
          expectedAmount,
          receivedAmount: snapshot.amount,
          currency: payment.currency,
          receivedCurrency: snapshot.currency,
          verificationOutcome: result.outcome,
          reason: result.reason,
        }),
      );
      return result;
    } catch (error) {
      const httpStatusCode =
        error instanceof SafepayGatewayException
          ? error.httpStatusCode
          : undefined;
      this.logger.warn(
        JSON.stringify({
          paymentId: payment.id,
          operation,
          stage: 'payment_verification',
          expectedAmount,
          currency: payment.currency,
          ...(httpStatusCode === undefined ? {} : { httpStatusCode }),
          verificationOutcome: 'pending',
          reason:
            httpStatusCode === 429
              ? 'provider_rate_limited'
              : 'provider_verification_temporarily_unavailable',
        }),
      );
      return pending(
        'retryable_error',
        httpStatusCode === 429
          ? 'provider_rate_limited'
          : 'provider_verification_temporarily_unavailable',
        undefined,
        httpStatusCode,
      );
    } finally {
      this.verificationInFlight.delete(payment.id);
    }
  }

  private async applySnapshot(
    payment: Payment,
    snapshot: GatewaySnapshot,
  ): Promise<VerificationOutcome> {
    const expectedAmount = amountToPaisa(payment.amount);
    const result = (
      outcome: VerificationOutcome['outcome'],
      reason: string,
    ): VerificationOutcome => ({
      outcome,
      reason,
      trackerState: snapshot.state,
      receivedAmount: snapshot.amount,
      receivedCurrency: snapshot.currency,
    });

    if (snapshot.tracker !== payment.gatewayReference) {
      return result('unverified', 'tracker_identity_mismatch');
    }
    if (
      payment.paymentMethod !== OrderPaymentMethod.ONLINE_CARD ||
      payment.gateway !== 'SAFEPAY' ||
      payment.currency !== 'PKR' ||
      payment.order?.paymentMethod !== OrderPaymentMethod.ONLINE_CARD ||
      amountToPaisa(payment.order.total) !== expectedAmount ||
      (snapshot.orderId !== null && snapshot.orderId !== payment.order.id)
    ) {
      return result('unverified', 'local_order_association_mismatch');
    }
    if (!snapshot.state) {
      return result('pending', 'provider_tracker_state_missing');
    }

    if (snapshot.state === 'TRACKER_ENDED') {
      if (snapshot.amount !== expectedAmount) {
        return result('unverified', 'provider_amount_mismatch');
      }
      if (snapshot.currency !== payment.currency) {
        return result('unverified', 'provider_currency_mismatch');
      }
      const finalization = await this.applyVerifiedState(
        payment,
        PaymentStatus.PAID,
        snapshot.paidAt,
      );
      return result(
        'verified',
        finalization.changed
          ? finalization.releasedOrder
            ? 'payment_verified_and_order_released'
            : 'payment_verified_order_not_released_as_unsafe'
          : 'payment_already_finalized',
      );
    }
    const terminalStatus: Record<string, PaymentStatus> = {
      TRACKER_CANCELLED: PaymentStatus.CANCELLED,
      TRACKER_EXPIRED: PaymentStatus.EXPIRED,
      TRACKER_REFUNDED: PaymentStatus.REFUNDED,
      TRACKER_REVERSED: PaymentStatus.FAILED,
      TRACKER_VOIDED: PaymentStatus.FAILED,
    };
    const mappedStatus = terminalStatus[snapshot.state];
    if (mappedStatus) {
      await this.applyVerifiedState(payment, mappedStatus);
      return result('verified', `provider_state_mapped_to_${mappedStatus.toLowerCase()}`);
    }
    return result('pending', 'provider_tracker_has_not_reached_a_terminal_state');
  }

  private async claimTrackerlessPaymentRecovery(
    payment: Payment,
  ): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const current = await manager.findOne(Payment, {
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !current ||
        current.paymentStatus !== PaymentStatus.PENDING ||
        current.gatewayReference
      ) {
        return false;
      }
      const lastAttemptAt = current.updatedAt ?? current.createdAt;
      if (
        !lastAttemptAt ||
        Date.now() - lastAttemptAt.getTime() <
          TRACKERLESS_PAYMENT_RECOVERY_DELAY_MS
      ) {
        return false;
      }

      const order = await manager.findOne(Order, {
        where: { id: payment.order.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order || order.status !== 'PENDING') {
        throw new ConflictException('This order is no longer available for payment.');
      }
      const paidAttempt = await manager.findOne(Payment, {
        where: {
          order: { id: order.id },
          paymentStatus: PaymentStatus.PAID,
        },
      });
      if (paidAttempt) {
        throw new ConflictException('This order has already been paid.');
      }
      const activeAttempt = await manager.findOne(Payment, {
        where: {
          order: { id: order.id },
          paymentStatus: PaymentStatus.PENDING,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (activeAttempt && activeAttempt.id !== current.id) {
        throw new ConflictException('A payment attempt is already in progress.');
      }

      current.updatedAt = new Date();
      await manager.save(Payment, current);
      return true;
    });
  }

  private async nextReconciliationBatch(batchSize: number): Promise<Payment[]> {
    const fetchIds = (cursor: typeof this.reconciliationCursor) =>
      this.dataSource.query(
        `SELECT id, created_at
         FROM payments
         WHERE payment_status = $1
           AND payment_method = $2
           AND gateway = $3
           AND gateway_reference IS NOT NULL
           AND ($4::timestamptz IS NULL OR (created_at, id) > ($4::timestamptz, $5::uuid))
         ORDER BY created_at ASC, id ASC
         LIMIT $6`,
        [
          PaymentStatus.PENDING,
          OrderPaymentMethod.ONLINE_CARD,
          'SAFEPAY',
          cursor?.createdAt ?? null,
          cursor?.id ?? null,
          batchSize,
        ],
      ) as Promise<Array<{ id: string; created_at: Date | string }>>;

    let rows = await fetchIds(this.reconciliationCursor);
    if (rows.length === 0 && this.reconciliationCursor) {
      this.reconciliationCursor = null;
      rows = await fetchIds(null);
    }
    if (rows.length === 0) return [];

    const last = rows[rows.length - 1];
    this.reconciliationCursor = {
      createdAt: new Date(last.created_at),
      id: last.id,
    };
    const ids = rows.map((row) => row.id);
    const loaded = await this.paymentsRepository.find({
      where: { id: In(ids) },
      relations: { order: true },
    });
    const byId = new Map(loaded.map((payment) => [payment.id, payment]));
    return ids
      .map((id) => byId.get(id))
      .filter((payment): payment is Payment => payment !== undefined);
  }

  private scheduleVerificationRetry(paymentId: string, httpStatusCode?: number): void {
    const previous = this.reconciliationRetries.get(paymentId);
    const attempts = Math.min((previous?.attempts ?? 0) + 1, 8);
    const exponentialDelay = Math.min(
      MAX_RECONCILIATION_RETRY_DELAY_MS,
      15_000 * 2 ** (attempts - 1),
    );
    const delay =
      httpStatusCode === 429
        ? Math.max(60_000, exponentialDelay)
        : exponentialDelay;
    this.reconciliationRetries.set(paymentId, {
      attempts,
      nextAttemptAt: Date.now() + delay,
    });
  }

  private recordVerificationAttempt(paymentId: string): void {
    this.lastVerificationAt.set(paymentId, new Date());
    if (this.lastVerificationAt.size > 5_000) {
      const oldest = this.lastVerificationAt.keys().next().value;
      if (oldest) this.lastVerificationAt.delete(oldest);
    }
  }

  private async applyVerifiedState(
    payment: Payment,
    status: PaymentStatus,
    trustedPaidAt: Date | null = null,
  ): Promise<{ changed: boolean; releasedOrder: boolean }> {
    let releasedOrderId: string | null = null;
    let changed = false;
    await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id: payment.order.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Payment order not found.');
      const current = await manager.findOne(Payment, {
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current) throw new NotFoundException('Payment not found.');
      if (
        status === PaymentStatus.PAID &&
        (current.gateway !== 'SAFEPAY' ||
          current.paymentMethod !== OrderPaymentMethod.ONLINE_CARD ||
          payment.order.id !== order.id ||
          order.paymentMethod !== OrderPaymentMethod.ONLINE_CARD ||
          current.currency !== 'PKR' ||
          amountToPaisa(current.amount) !== amountToPaisa(order.total))
      ) {
        return;
      }
      if (current.paymentStatus === PaymentStatus.PAID && status !== PaymentStatus.REFUNDED) {
        return;
      }
      if (
        current.paymentStatus === PaymentStatus.REFUNDED &&
        status !== PaymentStatus.REFUNDED
      ) {
        return;
      }
      if (status === PaymentStatus.FAILED && current.paymentStatus !== PaymentStatus.PENDING) {
        return;
      }
      const anotherVerifiedPayment =
        status === PaymentStatus.PAID && current.paymentStatus !== PaymentStatus.PAID
          ? await manager.findOne(Payment, {
              where: {
                order: { id: order.id },
                paymentStatus: PaymentStatus.PAID,
              },
            })
          : null;
      const newlyPaid =
        status === PaymentStatus.PAID &&
        current.paymentStatus !== PaymentStatus.PAID &&
        !anotherVerifiedPayment;
      current.paymentStatus = status;
      current.paidAt =
        status === PaymentStatus.PAID
          ? trustedPaidAt ?? current.paidAt ?? new Date()
          : current.paidAt;
      current.failedAt =
        status === PaymentStatus.FAILED
          ? new Date()
          : status === PaymentStatus.PAID
            ? null
            : current.failedAt;
      await manager.save(Payment, current);
      changed = true;
      if (newlyPaid && order.status === OrderStatus.PENDING) {
        releasedOrderId = order.id;
      }
    });
    if (releasedOrderId) {
      await this.ordersService.publishOnlineOrderReleased(releasedOrderId);
    }
    return { changed, releasedOrder: releasedOrderId !== null };
  }

}

function amountToPaisa(amount: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) {
    throw new BadRequestException('Payment amount is invalid.');
  }
  const [whole, fraction = ''] = amount.split('.');
  const paisa = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (paisa > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new BadRequestException('Payment amount exceeds the supported limit.');
  }
  return Number(paisa);
}

function checkoutRequestFingerprint(input: CreatePaymentDto): string {
  const normalized = {
    restaurantId: input.restaurantId,
    items: input.items
      .map((item) => ({
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        customizations: (item.customizations ?? [])
          .map((selection) => ({
            groupId: selection.groupId,
            optionIds: [...selection.optionIds].sort(),
          }))
          .sort((left, right) => left.groupId.localeCompare(right.groupId)),
      }))
      .sort((left, right) => left.menuItemId.localeCompare(right.menuItemId)),
    deliveryAddress: input.deliveryAddress.trim(),
    contactPhone: input.contactPhone.trim(),
    specialInstructions: input.specialInstructions?.trim() ?? null,
    offerCode: input.offerCode?.trim().toUpperCase() ?? null,
    tableToken: input.tableToken ?? null,
  };
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function retryRequestFingerprint(paymentId: string): string {
  return createHash('sha256')
    .update(`retry:${paymentId}`)
    .digest('hex');
}

function parseSnapshot(value: unknown): GatewaySnapshot {
  const root = recordValue(value);
  const data = recordValue(root?.data) ?? root;
  const tracker = recordValue(data?.tracker) ?? data;
  const totals = recordValue(tracker?.purchase_totals);
  const metadata = recordValue(tracker?.metadata);
  const orderMetadata = recordValue(metadata?.order_id);
  const quote = recordValue(totals?.quote_amount);
  const base = recordValue(totals?.base_amount);
  const total = [quote, base].find(
    (amount) => stringValue(amount?.currency) === 'PKR',
  );
  return {
    tracker:
      stringValue(tracker?.token) ?? stringValue(tracker?.tracker) ?? null,
    state: stringValue(tracker?.state) ?? null,
    amount:
      integerValue(total?.amount) ??
      (stringValue(tracker?.currency) === 'PKR'
        ? integerValue(tracker?.amount)
        : null),
    currency:
      stringValue(total?.currency) ??
      stringValue(tracker?.currency) ??
      null,
    orderId:
      stringValue(orderMetadata?.value) ??
      stringValue(metadata?.order_id) ??
      null,
    paidAt:
      providerTimestamp(tracker?.paid_at) ??
      providerTimestamp(tracker?.completed_at) ??
      providerTimestamp(data?.paid_at) ??
      null,
  };
}

function toPaymentResult(payment: Payment, checkoutUrl?: string): PaymentResult {
  const order = payment.order as Order;
  return {
    id: payment.id,
    orderId: order.id,
    orderNumber: order.orderNumber,
    amount: payment.amount,
    currency: payment.currency,
    paymentMethod: payment.paymentMethod,
    paymentStatus: payment.paymentStatus,
    gatewayReference: payment.gatewayReference,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
    ...(checkoutUrl ? { checkoutUrl } : {}),
  };
}

function recordValue(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function integerValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  return null;
}

function providerTimestamp(value: unknown): Date | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function decimalString(value: string): string {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return '0.00';
  const [whole, fraction = ''] = value.split('.');
  return `${BigInt(whole)}.${fraction.padEnd(2, '0')}`;
}

function boundedInteger(
  value: number | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new BadRequestException('Invalid pagination value.');
  }
  return value;
}

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function nextDay(value: Date): Date {
  const end = new Date(value);
  end.setDate(end.getDate() + 1);
  return end;
}