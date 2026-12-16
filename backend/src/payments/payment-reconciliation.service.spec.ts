import { PaymentReconciliationService } from './payment-reconciliation.service';

describe('PaymentReconciliationService', () => {
  let service: PaymentReconciliationService;
  let configService: { get: jest.Mock };
  let schedulerRegistry: {
    addInterval: jest.Mock;
    doesExist: jest.Mock;
    deleteInterval: jest.Mock;
  };
  let paymentsService: { reconcilePendingPayments: jest.Mock };

  beforeEach(() => {
    jest.useFakeTimers();
    configService = { get: jest.fn().mockReturnValue(undefined) };
    schedulerRegistry = {
      addInterval: jest.fn(),
      doesExist: jest.fn().mockReturnValue(true),
      deleteInterval: jest.fn(),
    };
    paymentsService = {
      reconcilePendingPayments: jest.fn().mockResolvedValue({ eligible: 0 }),
    };
    service = new PaymentReconciliationService(
      configService as never,
      schedulerRegistry as never,
      paymentsService as never,
    );
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('starts on boot and schedules bounded batches at the default 30-second interval', async () => {
    service.onModuleInit();
    await Promise.resolve();

    expect(schedulerRegistry.addInterval).toHaveBeenCalledWith(
      'safepay-payment-reconciliation',
      expect.anything(),
    );
    expect(paymentsService.reconcilePendingPayments).toHaveBeenCalledWith(20);

    jest.advanceTimersByTime(30_000);
    await Promise.resolve();
    expect(paymentsService.reconcilePendingPayments).toHaveBeenCalledTimes(2);
  });

  it('uses configured interval and batch size', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'SAFEPAY_RECONCILIATION_INTERVAL_MS' ? '45000' : '5',
    );
    service = new PaymentReconciliationService(
      configService as never,
      schedulerRegistry as never,
      paymentsService as never,
    );
    service.onModuleInit();
    await Promise.resolve();
    expect(paymentsService.reconcilePendingPayments).toHaveBeenCalledWith(5);

    jest.advanceTimersByTime(44_999);
    await Promise.resolve();
    expect(paymentsService.reconcilePendingPayments).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    await Promise.resolve();
    expect(paymentsService.reconcilePendingPayments).toHaveBeenCalledTimes(2);
  });

  it('prevents overlapping scheduled runs', async () => {
    let finishBatch!: () => void;
    paymentsService.reconcilePendingPayments.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishBatch = resolve;
      }),
    );

    const firstRun = service.run();
    const secondRun = service.run();
    expect(paymentsService.reconcilePendingPayments).toHaveBeenCalledTimes(1);

    finishBatch();
    await Promise.all([firstRun, secondRun]);
  });
});