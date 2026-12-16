import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Safepay from '@sfpy/node-core';
import { createHmac, timingSafeEqual } from 'node:crypto';

type SafepayClient = {
  payments: { session: { setup: (input: Record<string, unknown>) => Promise<unknown> } };
  reporter: { payments: { fetch: (tracker: string) => Promise<unknown> } };
  client: { passport: { create: () => Promise<unknown> } };
  checkout: { createCheckoutUrl: (input: Record<string, unknown>) => string };
};

export interface SafepayCheckoutInput {
  amountPaisa: number;
  orderId: string;
  paymentId: string;
}

export interface SafepayCheckout {
  tracker: string;
  url: string;
}

export type SafepayOperationStage =
  | 'configuration_validation'
  | 'sdk_initialization'
  | 'tracker_creation'
  | 'gateway_response_parsing'
  | 'time_based_token_generation'
  | 'checkout_url_generation'
  | 'payment_verification';

export class SafepayGatewayException extends BadGatewayException {
  constructor(
    readonly stage: SafepayOperationStage,
    readonly outcomeUncertain: boolean,
    message: string,
    readonly httpStatusCode?: number,
  ) {
    super(message);
    this.name = SafepayGatewayException.name;
  }
}

@Injectable()
export class SafepayService {
  private readonly logger = new Logger(SafepayService.name);

  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    return (
      this.configService.get<string>('SAFEPAY_ENABLED')?.trim() === 'true' &&
      Boolean(this.configService.get<string>('SAFEPAY_API_KEY')?.trim()) &&
      Boolean(this.configService.get<string>('SAFEPAY_SECRET_KEY')?.trim()) &&
      Boolean(this.configService.get<string>('SAFEPAY_WEBHOOK_SECRET')?.trim()) &&
      ['sandbox', 'production'].includes(
        this.configService.get<string>('SAFEPAY_ENVIRONMENT')?.trim() ?? 'sandbox',
      )
    );
  }

  async createPaymentTracker(input: SafepayCheckoutInput): Promise<string> {
    this.ensureEnabled('checkout_initialization', input.paymentId, input.amountPaisa);

    const apiKey = this.configService.getOrThrow<string>('SAFEPAY_API_KEY');
    const secretKey = this.configService.getOrThrow<string>('SAFEPAY_SECRET_KEY');
    const environment = this.environment();
    const host = this.apiHost(environment);
    let merchant: SafepayClient;
    try {
      merchant = this.client(secretKey, host, 'secret');
    } catch (error) {
      this.logFailure(
        input.paymentId,
        'checkout_initialization',
        'sdk_initialization',
        error,
        input.amountPaisa,
      );
      throw new SafepayGatewayException(
        'sdk_initialization',
        false,
        'Safepay checkout could not be initialized.',
      );
    }

    let stage: SafepayOperationStage = 'tracker_creation';
    try {
      const sessionResponse = (await merchant.payments.session.setup({
        merchant_api_key: apiKey,
        intent: 'CYBERSOURCE',
        mode: 'payment',
        entry_mode: 'raw',
        currency: 'PKR',
        amount: input.amountPaisa,
        include_fees: false,
        metadata: {
          source: 'hosted',
          order_id: input.orderId,
        },
      })) as unknown;
      stage = 'gateway_response_parsing';
      const response = objectValue(sessionResponse);
      const data = objectValue(response?.data);
      const trackerData = objectValue(data?.tracker);
      const tracker = trackerData?.token;
      if (
        typeof tracker !== 'string' ||
        tracker.length > 128 ||
        !/^[A-Za-z0-9_-]+$/.test(tracker)
      ) {
        throw new Error('Safepay returned a malformed tracker response.');
      }
      return tracker;
    } catch (error) {
      const outcomeUncertain =
        stage !== 'tracker_creation' || !isDefinitiveGatewayRejection(error);
      this.logFailure(
        input.paymentId,
        'checkout_initialization',
        stage,
        error,
        input.amountPaisa,
      );
      throw new SafepayGatewayException(
        stage,
        outcomeUncertain,
        'Safepay could not create the payment tracker.',
      );
    }
  }

  async createCheckout(input: SafepayCheckoutInput): Promise<SafepayCheckout> {
    const tracker = await this.createPaymentTracker(input);
    const url = await this.createHostedCheckoutUrl(
      tracker,
      input.orderId,
      input.paymentId,
    );
    return { tracker, url };
  }

  async createHostedCheckoutUrl(
    tracker: string,
    orderId: string,
    paymentId: string,
  ): Promise<string> {
    this.ensureEnabled('hosted_checkout_url', paymentId);

    const secretKey = this.configService.getOrThrow<string>('SAFEPAY_SECRET_KEY');
    const environment = this.environment();
    const host = this.apiHost(environment);
    let stage: SafepayOperationStage = 'sdk_initialization';
    try {
      const merchant = this.client(secretKey, host, 'secret');
      stage = 'time_based_token_generation';
      const timeBasedToken = await this.createHostedCheckoutToken(merchant);
      stage = 'checkout_url_generation';
      const url = this.buildCheckoutUrl(
        merchant,
        environment,
        tracker,
        timeBasedToken,
        orderId,
        paymentId,
      );
      this.validateCheckoutUrl(url, environment);
      return url;
    } catch (error) {
      this.logFailure(paymentId, 'hosted_checkout_url', stage, error);
      throw new SafepayGatewayException(
        stage,
        true,
        'Safepay could not generate the hosted checkout URL.',
      );
    }
  }

  async fetchPayment(tracker: string, paymentId?: string): Promise<unknown> {
    this.ensureEnabled('payment_verification', paymentId);

    try {
      const client = this.client(
        this.configService.getOrThrow<string>('SAFEPAY_SECRET_KEY'),
        this.apiHost(this.environment()),
        'secret',
      );
      return await client.reporter.payments.fetch(tracker);
    } catch (error) {
      this.logFailure(paymentId, 'payment_verification', 'payment_verification', error);
      throw new SafepayGatewayException(
        'payment_verification',
        true,
        'Safepay payment status could not be verified.',
        gatewayHttpStatus(error),
      );
    }
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined): boolean {
    const secret = this.configService.get<string>('SAFEPAY_WEBHOOK_SECRET');
    if (!secret || !signature || !/^[a-f0-9]{128}$/i.test(signature)) {
      return false;
    }
    const expected = createHmac('sha512', secret).update(rawBody).digest();
    const received = Buffer.from(signature, 'hex');
    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    );
  }

  private client(
    apiKey: string,
    host: string,
    authType: 'secret',
  ): SafepayClient {
    return new Safepay(apiKey, { authType, host, timeout: 7000 }) as unknown as SafepayClient;
  }

  private async createHostedCheckoutToken(
    merchant: SafepayClient,
  ): Promise<string> {
    const payload = (await merchant.client.passport.create()) as {
      data?: string | { token?: string };
    };
    const data = payload.data;
    const token =
      typeof data === 'string'
        ? data
        : data && typeof data.token === 'string'
          ? data.token
          : null;
    if (!token || token.trim().length === 0 || token.length > 4096) {
      throw new Error('Safepay returned a malformed hosted checkout token.');
    }
    return token;
  }

  private ensureEnabled(
    operation: string,
    paymentId?: string,
    amountPaisa?: number,
  ): void {
    if (this.isEnabled()) return;
    this.logger.error(
      JSON.stringify({
        ...(paymentId ? { paymentId } : {}),
        operation,
        stage: 'configuration_validation',
        ...(amountPaisa === undefined ? {} : { amountPaisa }),
        ...(amountPaisa === undefined ? {} : { currency: 'PKR' }),
        gatewayErrorCode: 'safepay_configuration_missing_or_disabled',
      }),
    );
    throw new ServiceUnavailableException(
      'Online card payments are not currently available.',
    );
  }

  private logFailure(
    paymentId: string | undefined,
    operation: string,
    stage: SafepayOperationStage,
    error: unknown,
    amountPaisa?: number,
  ): void {
    const sensitiveValues = [
      this.configService.get<string>('SAFEPAY_API_KEY'),
      this.configService.get<string>('SAFEPAY_SECRET_KEY'),
      this.configService.get<string>('SAFEPAY_WEBHOOK_SECRET'),
    ].filter((value): value is string => Boolean(value));
    const details = gatewayErrorDetails(error, sensitiveValues);
    this.logger.error(
      JSON.stringify({
        ...(paymentId ? { paymentId } : {}),
        operation,
        stage,
        ...(amountPaisa === undefined ? {} : { amountPaisa }),
        ...(amountPaisa === undefined ? {} : { currency: 'PKR' }),
        ...(details.httpStatusCode === undefined
          ? {}
          : { httpStatusCode: details.httpStatusCode }),
        ...(details.gatewayErrorCode
          ? { gatewayErrorCode: details.gatewayErrorCode }
          : {}),
        ...(details.gatewayErrorMessage
          ? { gatewayErrorMessage: details.gatewayErrorMessage }
          : {}),
      }),
    );
  }

  private validateCheckoutUrl(
    checkoutUrl: string,
    environment: 'sandbox' | 'production',
  ): void {
    const url = new URL(checkoutUrl);
    const expectedHost =
      environment === 'sandbox'
        ? 'sandbox.api.getsafepay.com'
        : 'getsafepay.com';
    if (
      url.protocol !== 'https:' ||
      url.hostname !== expectedHost ||
      !url.pathname.startsWith('/embedded')
    ) {
      throw new Error('Safepay returned an invalid hosted checkout URL.');
    }
  }

  private buildCheckoutUrl(
    merchant: SafepayClient,
    environment: 'sandbox' | 'production',
    tracker: string,
    timeBasedToken: string,
    orderId: string,
    paymentId: string,
  ): string {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ??
      this.configService.get<string>('FRONTEND_ORIGIN') ??
      'http://localhost:5173';
    const resultUrl = new URL('/payment-result', frontendUrl);
    resultUrl.searchParams.set('paymentId', paymentId);
    const cancelUrl = new URL(resultUrl);
    cancelUrl.searchParams.set('cancelled', '1');
    return merchant.checkout.createCheckoutUrl({
      env: environment,
      tbt: timeBasedToken,
      tracker,
      source: 'hosted',
      order_id: orderId,
      redirect_url: resultUrl.toString(),
      cancel_url: cancelUrl.toString(),
    });
  }

  private environment(): 'sandbox' | 'production' {
    return this.configService.get<string>('SAFEPAY_ENVIRONMENT')?.trim() === 'production'
      ? 'production'
      : 'sandbox';
  }

  private apiHost(environment: 'sandbox' | 'production'): string {
    return environment === 'production'
      ? 'https://api.getsafepay.com'
      : 'https://sandbox.api.getsafepay.com';
  }
}

function objectValue(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function isDefinitiveGatewayRejection(error: unknown): boolean {
  const record = objectValue(error);
  const response = objectValue(record?.response);
  const status =
    safeStatus(record?.status) ??
    safeStatus(record?.statusCode) ??
    safeStatus(response?.status);
  return status !== null && status >= 400 && status < 500 && status !== 408;
}

function gatewayErrorDetails(
  error: unknown,
  sensitiveValues: string[],
): {
  httpStatusCode?: number;
  gatewayErrorCode?: string;
  gatewayErrorMessage?: string;
} {
  const record = objectValue(error);
  const response = objectValue(record?.response);
  const httpStatusCode =
    safeStatus(record?.status) ??
    safeStatus(record?.statusCode) ??
    safeStatus(response?.status) ??
    undefined;
  const gatewayErrorCode = safeLogCode(record?.code, sensitiveValues);
  const gatewayErrorMessage = safeLogMessage(
    record?.message,
    sensitiveValues,
  );
  return {
    ...(httpStatusCode === undefined ? {} : { httpStatusCode }),
    ...(gatewayErrorCode ? { gatewayErrorCode } : {}),
    ...(gatewayErrorMessage ? { gatewayErrorMessage } : {}),
  };
}

function safeStatus(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599
    ? value
    : null;
}

function gatewayHttpStatus(error: unknown): number | undefined {
  const record = objectValue(error);
  const response = objectValue(record?.response);
  return (
    safeStatus(record?.status) ??
    safeStatus(record?.statusCode) ??
    safeStatus(response?.status) ??
    undefined
  );
}

function safeLogCode(
  value: unknown,
  sensitiveValues: string[],
): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (
    sensitiveValues.some((sensitive) =>
      trimmed.toLowerCase().includes(sensitive.toLowerCase()),
    ) ||
    /^(?:track|tbt|token|secret|sk|pk|jwt|bearer)[_-]/i.test(trimmed) ||
    /^\d[\d -]{11,17}\d$/.test(trimmed)
  ) {
    return undefined;
  }
  const valueForLog = trimmed
    .replace(/[^A-Za-z0-9_.:-]/g, '_')
    .slice(0, 64);
  return valueForLog || undefined;
}

function safeLogMessage(
  value: unknown,
  sensitiveValues: string[],
): string | undefined {
  if (typeof value !== 'string') return undefined;
  let sanitized = value;
  for (const sensitive of sensitiveValues) {
    if (sensitive) {
      sanitized = sanitized.replace(
        new RegExp(escapeRegExp(sensitive), 'gi'),
        '[redacted-secret]',
      );
    }
  }
  const valueForLog = sanitized
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[redacted-url]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[redacted-card]')
    .replace(/\+?\d[\d ().-]{7,}\d/g, '[redacted-phone]')
    .replace(/\b(?:bearer\s+)?[A-Za-z0-9_~+/-]{20,}\b/gi, '[redacted-token]')
    .replace(
      /(secret(?:[_ -]?key)?|api[_ -]?key|access[_ -]?token|authorization|tbt)\s*[:=]\s*[^,\s]+/gi,
      '$1=[redacted]',
    )
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 160);
  return valueForLog || undefined;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}