import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { Order, OrderPaymentMethod } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { OrdersService } from '../orders/orders.service';
import { Payment } from './entities/payment.entity';
import {
  PaymentWebhookEvent,
  PaymentWebhookProcessingStatus,
} from './entities/payment-webhook-event.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { PaymentsService } from './payments.service';
import {
  SafepayGatewayException,
  SafepayService,
} from './safepay.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let lookupResults: Array<Payment | null>;
  let payment: Payment;
  let order: Order;
  let paymentsRepository: {
    createQueryBuilder: jest.Mock;
    update: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
  };
  let webhookEventsRepository: {
    find: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
  };
  let manager: Record<string, jest.Mock>;
  let ordersService: { create: jest.Mock; publishOnlineOrderReleased: jest.Mock };
  let safepayService: {
    isEnabled: jest.Mock;
    createPaymentTracker: jest.Mock;
    createHostedCheckoutUrl: jest.Mock;
    fetchPayment: jest.Mock;
    verifyWebhook: jest.Mock;
  };

  beforeEach(async () => {
    order = Object.assign(new Order(), {
      id: 'order-id',
      orderNumber: 'ORD-payment-test',
      status: OrderStatus.PENDING,
      total: '10.99',
      paymentMethod: OrderPaymentMethod.ONLINE_CARD,
    });
    payment = Object.assign(new Payment(), {
      id: 'payment-id',
      order,
      customer: { id: 'customer-id' },
      amount: '10.99',
      currency: 'PKR',
      paymentMethod: OrderPaymentMethod.ONLINE_CARD,
      paymentStatus: PaymentStatus.PENDING,
      gateway: 'SAFEPAY',
      gatewayReference: 'track-test-1',
      idempotencyKey: 'checkout-idempotency-key',
      paidAt: null,
      failedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    lookupResults = [];
    const webhookEvents = new Map<string, PaymentWebhookEvent>();
    const repositoryQuery = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockImplementation(async () => lookupResults.shift() ?? null),
    };
    paymentsRepository = {
      createQueryBuilder: jest.fn(() => repositoryQuery),
      update: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(async () => payment),
    };
    manager = {
      create: jest.fn((entity: new () => object, values: object) =>
        Object.assign(new entity(), values),
      ),
      save: jest.fn(async (_entity: unknown, value: Record<string, unknown>) => {
        if (!value.id) value.id = 'created-payment-id';
        value.createdAt ??= new Date('2026-01-02T00:00:00.000Z');
        return value;
      }),
      findOne: jest.fn(async (entity: unknown, options?: { where?: Record<string, unknown> }) => {
        if (entity === Order) return order;
        if (entity === Payment && options?.where?.id) return payment;
        if (entity === PaymentWebhookEvent && options?.where?.eventId) {
          const eventId = options.where.eventId;
          return typeof eventId === 'string'
            ? webhookEvents.get(eventId) ?? null
            : null;
        }
        return null;
      }),
    };
    webhookEventsRepository = {
      find: jest.fn(async () =>
        [...webhookEvents.values()].filter(
          (event) =>
            event.processingStatus === PaymentWebhookProcessingStatus.RECEIVED ||
            (event.processingStatus === PaymentWebhookProcessingStatus.PROCESSING &&
              (event.processingStartedAt?.getTime() ?? 0) < Date.now() - 60_000),
        ),
      ),
      findOne: jest.fn(async (options: { where: { eventId: string } }) =>
        webhookEvents.get(options.where.eventId) ?? null,
      ),
      update: jest.fn(async (eventId: string, values: object) => {
        const event = webhookEvents.get(eventId);
        if (event) Object.assign(event, values);
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (callback: (tx: typeof manager) => unknown) =>
        callback(manager),
      ),
      query: jest.fn(async (query: string, values: unknown[]) => {
        if (query.includes('SELECT id, created_at')) {
          return [{ id: payment.id, created_at: payment.createdAt }];
        }
        const [eventId, _paymentId, eventType, amountPaisa, currency] = values as [
          string,
          string,
          string,
          string | null,
          string | null,
        ];
        if (webhookEvents.has(eventId)) return [];
        webhookEvents.set(
          eventId,
          Object.assign(new PaymentWebhookEvent(), {
            eventId,
            payment,
            eventType,
            amountPaisa,
            currency,
            processingStatus: PaymentWebhookProcessingStatus.RECEIVED,
            processingStartedAt: null,
            processedAt: null,
            receivedAt: new Date(),
          }),
        );
        return [{ event_id: eventId }];
      }),
    };
    ordersService = {
      create: jest.fn(async (_customerId: string, _input: unknown, options: {
        afterCreate: (tx: typeof manager, record: Order) => Promise<void>;
      }) => {
        await options.afterCreate(manager, order);
        return {
          id: order.id,
          orderNumber: order.orderNumber,
          total: order.total,
        };
      }),
      publishOnlineOrderReleased: jest.fn().mockResolvedValue(undefined),
    };
    safepayService = {
      isEnabled: jest.fn().mockReturnValue(true),
      createPaymentTracker: jest.fn().mockResolvedValue('track-new'),
      createHostedCheckoutUrl: jest
        .fn()
        .mockResolvedValue('https://sandbox.api.getsafepay.com/embedded/checkout'),
      fetchPayment: jest.fn().mockResolvedValue({
        data: {
          tracker: {
            token: 'track-test-1',
            state: 'TRACKER_ENDED',
            purchase_totals: {
              quote_amount: { amount: 1099, currency: 'PKR' },
            },
          },
        },
      }),
      verifyWebhook: jest.fn().mockReturnValue(true),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: getRepositoryToken(Payment),
          useValue: paymentsRepository,
        },
        {
          provide: getRepositoryToken(PaymentWebhookEvent),
          useValue: webhookEventsRepository,
        },
        { provide: getDataSourceToken(), useValue: dataSource },
        { provide: OrdersService, useValue: ordersService },
        { provide: SafepayService, useValue: safepayService },
      ],
    }).compile();
    service = moduleRef.get(PaymentsService);
  });

  it('creates the order and pending payment together and converts discounted PKR to paisa', async () => {
    const result = await service.checkout('customer-id', checkoutInput());

    expect(ordersService.create).toHaveBeenCalledWith(
      'customer-id',
      expect.objectContaining({ idempotencyKey: 'checkout-idempotency-key' }),
      expect.objectContaining({
        paymentMethod: OrderPaymentMethod.ONLINE_CARD,
        publishCreated: false,
      }),
    );
    const createOptions = ordersService.create.mock.calls[0][2];
    expect(createOptions.afterCreate).toBeInstanceOf(Function);
    expect(safepayService.createPaymentTracker).toHaveBeenCalledWith({
      amountPaisa: 1099,
      orderId: 'order-id',
      paymentId: 'created-payment-id',
    });
    expect(paymentsRepository.update).toHaveBeenCalledWith(
      'created-payment-id',
      { gatewayReference: 'track-new' },
    );
    expect(paymentsRepository.update.mock.invocationCallOrder[0]).toBeLessThan(
      safepayService.createHostedCheckoutUrl.mock.invocationCallOrder[0],
    );
    expect(result).toEqual(
      expect.objectContaining({
        paymentStatus: PaymentStatus.PENDING,
        amount: '10.99',
        checkoutUrl: 'https://sandbox.api.getsafepay.com/embedded/checkout',
      }),
    );
  });

  it('keeps an uncertain tracker-creation failure pending instead of treating it as a decline', async () => {
    safepayService.createPaymentTracker.mockRejectedValueOnce(
      new SafepayGatewayException(
        'tracker_creation',
        true,
        'Safepay could not create the payment tracker.',
      ),
    );

    const result = await service.checkout('customer-id', checkoutInput());

    expect(result.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(paymentsRepository.update).not.toHaveBeenCalledWith(
      'created-payment-id',
      expect.objectContaining({ paymentStatus: PaymentStatus.FAILED }),
    );
  });

  it('marks a confirmed credential rejection failed without inventing a tracker', async () => {
    safepayService.createPaymentTracker.mockRejectedValueOnce(
      new SafepayGatewayException(
        'tracker_creation',
        false,
        'Safepay could not create the payment tracker.',
      ),
    );

    const result = await service.checkout('customer-id', checkoutInput());

    expect(result.paymentStatus).toBe(PaymentStatus.FAILED);
    expect(result.gatewayReference).toBeNull();
    expect(paymentsRepository.update).toHaveBeenCalledWith(
      'created-payment-id',
      expect.objectContaining({ paymentStatus: PaymentStatus.FAILED }),
    );
    expect(safepayService.createHostedCheckoutUrl).not.toHaveBeenCalled();
  });

  it('preserves a created tracker when hosted checkout URL generation fails', async () => {
    safepayService.createHostedCheckoutUrl.mockRejectedValueOnce(
      new SafepayGatewayException(
        'time_based_token_generation',
        true,
        'Safepay could not generate the hosted checkout URL.',
      ),
    );

    const result = await service.checkout('customer-id', checkoutInput());

    expect(result.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(result.gatewayReference).toBe('track-new');
    expect(result.checkoutUrl).toBeUndefined();
    expect(paymentsRepository.update).toHaveBeenCalledWith(
      'created-payment-id',
      { gatewayReference: 'track-new' },
    );
    expect(paymentsRepository.update).not.toHaveBeenCalledWith(
      'created-payment-id',
      expect.objectContaining({ paymentStatus: PaymentStatus.FAILED }),
    );
  });

  it('returns an existing payment and refreshes the hosted token for duplicate checkout submissions', async () => {
    await service.checkout('customer-id', checkoutInput());
    payment = manager.save.mock.calls[0][1] as Payment;
    payment.gatewayReference = 'track-new';
    lookupResults = [payment];
    safepayService.createHostedCheckoutUrl.mockResolvedValueOnce(
      'https://sandbox.api.getsafepay.com/embedded/retry',
    );

    const result = await service.checkout('customer-id', checkoutInput());

    expect(ordersService.create).toHaveBeenCalledTimes(1);
    expect(safepayService.createHostedCheckoutUrl).toHaveBeenCalledWith(
      'track-new',
      'order-id',
      'created-payment-id',
    );
    expect(result.checkoutUrl).toContain('/embedded/retry');
  });

  it('rejects reusing a checkout idempotency key with a different cart request', async () => {
    await service.checkout('customer-id', checkoutInput());
    payment = manager.save.mock.calls[0][1] as Payment;
    payment.gatewayReference = 'track-new';
    lookupResults = [payment];

    await expect(
      service.checkout('customer-id', {
        ...checkoutInput(),
        deliveryAddress: 'A different address',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(ordersService.create).toHaveBeenCalledTimes(1);
  });

  it('does not create an order when secure gateway credentials are missing', async () => {
    safepayService.isEnabled.mockReturnValue(false);

    await expect(service.checkout('customer-id', checkoutInput())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('does not disclose a payment to another customer', async () => {
    lookupResults = [null];

    await expect(service.status('other-customer', 'payment-id')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('keeps a started payment pending when Safepay has not completed it', async () => {
    lookupResults = [payment, payment];
    safepayService.fetchPayment.mockResolvedValue({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_STARTED' } },
    });

    const result = await service.status('customer-id', 'payment-id');

    expect(result.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('marks stale attempts expired only when the server-side tracker is terminal', async () => {
    paymentsRepository.find.mockResolvedValue([payment]);
    safepayService.fetchPayment.mockResolvedValue({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_EXPIRED' } },
    });

    await service.reconcilePendingPayments();

    expect(paymentsRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: expect.anything() }),
        relations: { order: true },
      }),
    );
    expect(payment.paymentStatus).toBe(PaymentStatus.EXPIRED);
  });

  it('marks a cancelled tracker cancelled only after server-side verification', async () => {
    lookupResults = [payment, payment];
    safepayService.fetchPayment.mockResolvedValue({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_CANCELLED' } },
    });

    const result = await service.status('customer-id', 'payment-id');

    expect(result.paymentStatus).toBe(PaymentStatus.CANCELLED);
    expect(manager.save).toHaveBeenCalledWith(Payment, payment);
  });

  it('marks failed payments from authenticated provider webhooks', async () => {
    lookupResults = [payment];
    safepayService.fetchPayment.mockResolvedValue({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_REVERSED' } },
    });
    const rawBody = webhookBody('payment.failed', { tracker: 'track-test-1' });

    await service.handleWebhook(rawBody, 'signature');
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.FAILED);
    expect(payment.failedAt).toBeInstanceOf(Date);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('keeps the existing tracker pending when a failed attempt can still be retried on Safepay', async () => {
    lookupResults = [payment];
    safepayService.fetchPayment.mockResolvedValue({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_STARTED' } },
    });

    await service.handleWebhook(
      webhookBody('payment.failed', { tracker: 'track-test-1' }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(manager.save).not.toHaveBeenCalledWith(Payment, payment);
  });

  it('rejects invalid webhook signatures', async () => {
    safepayService.verifyWebhook.mockReturnValue(false);

    await expect(
      service.handleWebhook(webhookBody('payment.succeeded', { tracker: 'track-test-1' }), 'bad'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(safepayService.fetchPayment).not.toHaveBeenCalled();
  });

  it('persists and acknowledges a valid event before provider verification', async () => {
    lookupResults = [payment];

    await expect(
      service.handleWebhook(
        webhookBody('payment.succeeded', {
          tracker: 'track-test-1',
          amount: 1099,
          currency: 'PKR',
        }),
        'signature',
      ),
    ).resolves.toEqual({ received: true });

    expect(safepayService.fetchPayment).not.toHaveBeenCalled();
    expect(webhookEventsRepository.find).not.toHaveBeenCalled();
  });

  it('requeues events after a transient Safepay verification error', async () => {
    lookupResults = [payment];
    safepayService.fetchPayment.mockRejectedValueOnce(
      new Error('Temporary Safepay outage'),
    );
    const body = webhookBody('payment.succeeded', {
      tracker: 'track-test-1',
      amount: 1099,
      currency: 'PKR',
    });

    await service.handleWebhook(body, 'signature');
    await service.processQueuedWebhookEvents();
    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(webhookEventsRepository.update).toHaveBeenCalledWith(
      'event-1',
      expect.objectContaining({
        processingStatus: PaymentWebhookProcessingStatus.RECEIVED,
      }),
    );

    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['incorrect amount', 1098, 'PKR'],
    ['incorrect currency', 1099, 'USD'],
  ])('does not pay an order with an %s webhook payload', async (_label, amount, currency) => {
    lookupResults = [payment];
    await service.handleWebhook(
      webhookBody('payment.succeeded', {
        tracker: 'track-test-1',
        amount,
        currency,
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(safepayService.fetchPayment).not.toHaveBeenCalled();
    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it.each([
    ['incorrect server-side amount', 1100, 'PKR'],
    ['incorrect server-side currency', 1099, 'USD'],
  ])('does not pay when Safepay verification reports an %s', async (_label, amount, currency) => {
    lookupResults = [payment];
    safepayService.fetchPayment.mockResolvedValue({
      data: {
        tracker: {
          token: 'track-test-1',
          state: 'TRACKER_ENDED',
          purchase_totals: {
            quote_amount: { amount, currency },
          },
        },
      },
    });

    await service.handleWebhook(
      webhookBody('payment.succeeded', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('marks an order paid only after matching the server-side Safepay amount and currency', async () => {
    lookupResults = [payment];
    await service.handleWebhook(
      webhookBody('payment.succeeded', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(payment.paidAt).toBeInstanceOf(Date);
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledWith('order-id');
  });

  it('processes the uppercase PAYMENT.SUCCEEDED event used by Safepay Webhooks v2', async () => {
    lookupResults = [payment];

    await service.handleWebhook(
      webhookBody('PAYMENT.SUCCEEDED', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(safepayService.fetchPayment).toHaveBeenCalledWith(
      'track-test-1',
      'payment-id',
    );
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
  });

  it('automatically reconciles a completed tracker without a webhook or browser request', async () => {
    paymentsRepository.find.mockResolvedValue([payment]);

    const result = await service.reconcilePendingPayments();

    expect(result).toEqual({
      eligible: 1,
      attempted: 1,
      verified: 1,
      pending: 0,
      failed: 0,
    });
    expect(safepayService.fetchPayment).toHaveBeenCalledWith(
      'track-test-1',
      'payment-id',
    );
    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
  });

  it('prevents a concurrent webhook and scheduled reconciliation from charging or releasing twice', async () => {
    paymentsRepository.find.mockResolvedValue([payment]);
    let finishProviderRequest!: (value: unknown) => void;
    safepayService.fetchPayment.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishProviderRequest = resolve;
        }),
    );

    const scheduledReconciliation = service.reconcilePendingPayments();
    for (let attempt = 0; attempt < 10 && !safepayService.fetchPayment.mock.calls.length; attempt += 1) {
      await Promise.resolve();
    }
    expect(safepayService.fetchPayment).toHaveBeenCalledTimes(1);

    lookupResults = [payment];
    await service.handleWebhook(
      webhookBody('PAYMENT.SUCCEEDED', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();
    finishProviderRequest({
      data: {
        tracker: {
          token: 'track-test-1',
          state: 'TRACKER_ENDED',
          purchase_totals: {
            quote_amount: { amount: 1099, currency: 'PKR' },
          },
        },
      },
    });
    await scheduledReconciliation;

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(safepayService.fetchPayment).toHaveBeenCalledTimes(1);
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
  });

  it('does not downgrade a paid payment after a stale failure webhook', async () => {
    payment.paymentStatus = PaymentStatus.PAID;
    lookupResults = [payment];
    safepayService.fetchPayment.mockResolvedValue({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_REVERSED' } },
    });

    await service.handleWebhook(
      webhookBody('PAYMENT.FAILED', { tracker: 'track-test-1' }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('keeps an ended tracker pending when its authenticated tracker identity differs', async () => {
    paymentsRepository.find.mockResolvedValue([payment]);
    safepayService.fetchPayment.mockResolvedValue({
      data: {
        tracker: {
          token: 'different-tracker',
          state: 'TRACKER_ENDED',
          purchase_totals: {
            quote_amount: { amount: 1099, currency: 'PKR' },
          },
        },
      },
    });

    await service.reconcilePendingPayments();

    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('recovers a historical pending amount using its saved tracker reference', async () => {
    payment.amount = '780.00';
    order.total = '780.00';
    safepayService.fetchPayment.mockResolvedValue({
      data: {
        tracker: {
          token: 'track-test-1',
          state: 'TRACKER_ENDED',
          purchase_totals: {
            quote_amount: { amount: 78000, currency: 'PKR' },
          },
        },
      },
    });
    paymentsRepository.find.mockResolvedValue([payment]);

    await service.reconcilePendingPayments();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(payment.gatewayReference).toBe('track-test-1');
    expect(safepayService.createPaymentTracker).not.toHaveBeenCalled();
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
  });

  it('does not reconcile trackerless historical attempts or create a replacement tracker', async () => {
    payment.gatewayReference = null;

    await expect(service.adminReconcile(payment.id)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(safepayService.fetchPayment).not.toHaveBeenCalled();
    expect(safepayService.createPaymentTracker).not.toHaveBeenCalled();
    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
  });

  it('keeps an incorrect server-side tracker amount pending during scheduled reconciliation', async () => {
    safepayService.fetchPayment.mockResolvedValue({
      data: {
        tracker: {
          token: 'track-test-1',
          state: 'TRACKER_ENDED',
          purchase_totals: {
            quote_amount: { amount: 1100, currency: 'PKR' },
          },
        },
      },
    });
    paymentsRepository.find.mockResolvedValue([payment]);

    await service.reconcilePendingPayments();

    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('backs off after provider rate limiting while keeping the payment pending', async () => {
    safepayService.fetchPayment.mockRejectedValue(
      new SafepayGatewayException(
        'payment_verification',
        true,
        'Safepay payment status could not be verified.',
        429,
      ),
    );
    paymentsRepository.find.mockResolvedValue([payment]);

    const first = await service.reconcilePendingPayments();
    const second = await service.reconcilePendingPayments();

    expect(first.failed).toBe(1);
    expect(second.attempted).toBe(0);
    expect(safepayService.fetchPayment).toHaveBeenCalledTimes(1);
    expect(payment.paymentStatus).toBe(PaymentStatus.PENDING);
  });

  it('does not release a cancelled order when a delayed tracker confirms payment', async () => {
    order.status = OrderStatus.CANCELLED;
    paymentsRepository.find.mockResolvedValue([payment]);

    await service.reconcilePendingPayments();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('does not release an order twice when a late tracker succeeds after another attempt', async () => {
    lookupResults = [payment];
    const alreadyPaid = Object.assign(new Payment(), {
      id: 'previous-paid-attempt',
      order,
      paymentStatus: PaymentStatus.PAID,
    });
    manager.findOne.mockImplementation(
      async (entity: unknown, options?: { where?: Record<string, unknown> }) => {
        if (entity === Order) return order;
        if (entity === Payment && options?.where?.id) return payment;
        if (entity === PaymentWebhookEvent && options?.where?.eventId) {
          const eventId = options.where.eventId;
          return typeof eventId === 'string'
            ? webhookEventsRepository.findOne({ where: { eventId } })
            : null;
        }
        if (
          entity === Payment &&
          options?.where?.paymentStatus === PaymentStatus.PAID
        ) {
          return alreadyPaid;
        }
        return null;
      },
    );

    await service.handleWebhook(
      webhookBody('payment.succeeded', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(ordersService.publishOnlineOrderReleased).not.toHaveBeenCalled();
  });

  it('ignores a duplicate webhook event without saving or publishing twice', async () => {
    lookupResults = [payment];

    await service.handleWebhook(
      webhookBody('payment.succeeded', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();
    lookupResults = [payment];
    await service.handleWebhook(
      webhookBody('payment.succeeded', {
        tracker: 'track-test-1',
        amount: 1099,
        currency: 'PKR',
      }),
      'signature',
    );
    await service.processQueuedWebhookEvents();

    expect(payment.paymentStatus).toBe(PaymentStatus.PAID);
    expect(manager.save).toHaveBeenCalledTimes(2);
    expect(ordersService.publishOnlineOrderReleased).toHaveBeenCalledTimes(1);
  });

  it('retries failed attempts with a new persistent idempotency key', async () => {
    payment.paymentStatus = PaymentStatus.FAILED;
    lookupResults = [payment, null];

    const result = await service.retry('customer-id', 'payment-id', {
      idempotencyKey: 'retry-idempotency-key',
    });

    expect(result.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(result.checkoutUrl).toContain('/embedded/checkout');
    expect(safepayService.createPaymentTracker).toHaveBeenCalledWith({
      amountPaisa: 1099,
      orderId: 'order-id',
      paymentId: 'created-payment-id',
    });
  });

  it('reopens the same Safepay tracker when continuing a pending payment', async () => {
    lookupResults = [payment, null, payment];
    safepayService.fetchPayment.mockResolvedValueOnce({
      data: { tracker: { token: 'track-test-1', state: 'TRACKER_STARTED' } },
    });

    const result = await service.retry('customer-id', 'payment-id', {
      idempotencyKey: 'continue-idempotency-key',
    });

    expect(result.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(result.gatewayReference).toBe('track-test-1');
    expect(result.checkoutUrl).toContain('/embedded/checkout');
    expect(safepayService.createPaymentTracker).not.toHaveBeenCalled();
    expect(safepayService.createHostedCheckoutUrl).toHaveBeenCalledWith(
      'track-test-1',
      'order-id',
      'payment-id',
    );
  });

  it('reinitializes a stale pending payment without a tracker on the same order', async () => {
    payment.gatewayReference = null;
    payment.updatedAt = new Date(Date.now() - 61_000);
    lookupResults = [payment, null];

    const result = await service.retry('customer-id', 'payment-id', {
      idempotencyKey: 'recover-idempotency-key',
    });

    expect(result.id).toBe('payment-id');
    expect(result.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(result.gatewayReference).toBe('track-new');
    expect(result.checkoutUrl).toContain('/embedded/checkout');
    expect(ordersService.create).not.toHaveBeenCalled();
    expect(safepayService.createPaymentTracker).toHaveBeenCalledWith({
      amountPaisa: 1099,
      orderId: 'order-id',
      paymentId: 'payment-id',
    });
  });
});

function checkoutInput() {
  return {
    restaurantId: 'restaurant-id',
    items: [{ menuItemId: 'menu-item', quantity: 1 }],
    deliveryAddress: '5 Main Street',
    contactPhone: '+923001234567',
    offerCode: 'DISCOUNT10',
    idempotencyKey: 'checkout-idempotency-key',
  };
}

function webhookBody(type: string, data: Record<string, unknown>): Buffer {
  return Buffer.from(
    JSON.stringify({ token: 'event-1', type, data }),
    'utf8',
  );
}