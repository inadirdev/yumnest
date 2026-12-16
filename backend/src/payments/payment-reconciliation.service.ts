import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { PaymentsService } from './payments.service';

const RECONCILIATION_INTERVAL_NAME = 'safepay-payment-reconciliation';
const DEFAULT_INTERVAL_MS = 30_000;
const MIN_INTERVAL_MS = 5_000;
const MAX_INTERVAL_MS = 5 * 60_000;
const DEFAULT_BATCH_SIZE = 20;

@Injectable()
export class PaymentReconciliationService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PaymentReconciliationService.name);
  private running = false;
  private readonly intervalMs: number;
  private readonly batchSize: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly paymentsService: PaymentsService,
  ) {
    this.intervalMs = configuredInteger(
      this.configService.get<string>('SAFEPAY_RECONCILIATION_INTERVAL_MS'),
      DEFAULT_INTERVAL_MS,
      MIN_INTERVAL_MS,
      MAX_INTERVAL_MS,
    );
    this.batchSize = configuredInteger(
      this.configService.get<string>('SAFEPAY_RECONCILIATION_BATCH_SIZE'),
      DEFAULT_BATCH_SIZE,
      1,
      50,
    );
  }

  onModuleInit(): void {
    const interval = setInterval(() => void this.run(), this.intervalMs);
    this.schedulerRegistry.addInterval(RECONCILIATION_INTERVAL_NAME, interval);
    void this.run();
  }

  onModuleDestroy(): void {
    if (this.schedulerRegistry.doesExist('interval', RECONCILIATION_INTERVAL_NAME)) {
      this.schedulerRegistry.deleteInterval(RECONCILIATION_INTERVAL_NAME);
    }
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.paymentsService.reconcilePendingPayments(this.batchSize);
    } catch {
      this.logger.error(
        JSON.stringify({
          operation: 'automatic_payment_reconciliation',
          stage: 'scheduled_batch',
          verificationOutcome: 'pending',
          reason: 'reconciliation_batch_failed',
        }),
      );
    } finally {
      this.running = false;
    }
  }
}

function configuredInteger(
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    return fallback;
  }
  return parsed;
}