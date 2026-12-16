import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import Safepay from '@sfpy/node-core';
import { SafepayService } from './safepay.service';

jest.mock('@sfpy/node-core', () => ({
  __esModule: true,
  default: jest.fn(),
}));

describe('SafepayService', () => {
  const config = {
    SAFEPAY_ENABLED: 'true',
    SAFEPAY_ENVIRONMENT: 'sandbox',
    SAFEPAY_API_KEY: 'public-test-key',
    SAFEPAY_SECRET_KEY: 'secret-test-key',
    SAFEPAY_WEBHOOK_SECRET: 'webhook-secret',
    FRONTEND_URL: 'http://localhost:5173',
  };
  const sdkClient = {
    payments: { session: { setup: jest.fn() } },
    reporter: { payments: { fetch: jest.fn() } },
    client: { passport: { create: jest.fn() } },
    checkout: { createCheckoutUrl: jest.fn() },
  };
  let service: SafepayService;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(config, {
      SAFEPAY_ENABLED: 'true',
      SAFEPAY_ENVIRONMENT: 'sandbox',
      SAFEPAY_API_KEY: 'public-test-key',
      SAFEPAY_SECRET_KEY: 'secret-test-key',
      SAFEPAY_WEBHOOK_SECRET: 'webhook-secret',
      FRONTEND_URL: 'http://localhost:5173',
    });
    const configService = {
      get: (name: keyof typeof config) => config[name],
      getOrThrow: (name: keyof typeof config) => {
        const value = config[name];
        if (!value) throw new Error(`Missing ${name}`);
        return value;
      },
    };
    service = new SafepayService(configService as unknown as ConfigService);
    (Safepay as unknown as jest.Mock).mockImplementation(() => sdkClient);
    sdkClient.payments.session.setup.mockResolvedValue({
      data: { tracker: { token: 'track_sandbox_123' } },
    });
    sdkClient.checkout.createCheckoutUrl.mockReturnValue(
      'https://sandbox.api.getsafepay.com/embedded/checkout',
    );
    sdkClient.client.passport.create.mockResolvedValue({
      data: 'short-lived-tbt',
    });
  });

  it('creates a hosted sandbox session using the API lowest denomination', async () => {
    const result = await service.createCheckout({
      amountPaisa: 50000,
      orderId: 'order-id',
      paymentId: 'payment-id',
    });

    expect(sdkClient.payments.session.setup).toHaveBeenCalledWith({
      merchant_api_key: 'public-test-key',
      intent: 'CYBERSOURCE',
      mode: 'payment',
      entry_mode: 'raw',
      currency: 'PKR',
      amount: 50000,
      include_fees: false,
      metadata: {
        source: 'hosted',
        order_id: 'order-id',
      },
    });
    expect(sdkClient.client.passport.create).toHaveBeenCalledTimes(1);
    expect(sdkClient.checkout.createCheckoutUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        env: 'sandbox',
        tracker: 'track_sandbox_123',
        tbt: 'short-lived-tbt',
        source: 'hosted',
        redirect_url: expect.stringContaining('/payment-result?paymentId=payment-id'),
      }),
    );
    expect(result).toEqual({
      tracker: 'track_sandbox_123',
      url: 'https://sandbox.api.getsafepay.com/embedded/checkout',
    });
  });

  it('identifies rejected sandbox credentials as a definitive tracker rejection', async () => {
    const logSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    sdkClient.payments.session.setup.mockRejectedValueOnce(
      Object.assign(
        new Error(
          `Unauthorized ${config.SAFEPAY_SECRET_KEY}; Bearer short-lived-access-token; card 4111 1111 1111 1111; https://sandbox.api.getsafepay.com/embedded/?tbt=short-lived-access-token`,
        ),
        {
          status: 401,
          code: 'invalid_credentials',
        },
      ),
    );

    await expect(
      service.createCheckout({
        amountPaisa: 50000,
        orderId: 'order-id',
        paymentId: 'payment-id',
      }),
    ).rejects.toMatchObject({
      stage: 'tracker_creation',
      outcomeUncertain: false,
    });
    const loggedMessage = logSpy.mock.calls
      .map(([message]) => String(message))
      .join('\n');
    expect(loggedMessage).toContain('"httpStatusCode":401');
    expect(loggedMessage).toContain('invalid_credentials');
    expect(loggedMessage).not.toContain(config.SAFEPAY_SECRET_KEY);
    expect(loggedMessage).not.toContain('short-lived-access-token');
    expect(loggedMessage).not.toContain('4111 1111 1111 1111');
    expect(loggedMessage).not.toContain('https://sandbox.api.getsafepay.com');
    logSpy.mockRestore();
  });

  it('treats a malformed tracker response as an uncertain gateway result', async () => {
    sdkClient.payments.session.setup.mockResolvedValueOnce({
      data: { tracker: {} },
    });

    await expect(
      service.createCheckout({
        amountPaisa: 50000,
        orderId: 'order-id',
        paymentId: 'payment-id',
      }),
    ).rejects.toMatchObject({
      stage: 'gateway_response_parsing',
      outcomeUncertain: true,
    });
    expect(sdkClient.client.passport.create).not.toHaveBeenCalled();
  });

  it('treats a network failure during tracker creation as an uncertain outcome', async () => {
    sdkClient.payments.session.setup.mockRejectedValueOnce(
      new Error('connection reset while contacting Safepay'),
    );

    await expect(
      service.createCheckout({
        amountPaisa: 50000,
        orderId: 'order-id',
        paymentId: 'payment-id',
      }),
    ).rejects.toMatchObject({
      stage: 'tracker_creation',
      outcomeUncertain: true,
    });
  });

  it('refreshes the hosted URL with a new short-lived token without creating another session', async () => {
    await expect(
      service.createHostedCheckoutUrl('track_existing', 'order-id', 'payment-id'),
    ).resolves.toContain('getsafepay.com');

    expect(sdkClient.payments.session.setup).not.toHaveBeenCalled();
    expect(sdkClient.checkout.createCheckoutUrl).toHaveBeenCalledWith(
      expect.objectContaining({ tracker: 'track_existing', tbt: 'short-lived-tbt' }),
    );
  });

  it('rejects invalid HMAC signatures and validates valid signatures in constant-time code path', () => {
    const body = Buffer.from('{"token":"event-1"}');
    const signature = createHmac('sha512', config.SAFEPAY_WEBHOOK_SECRET)
      .update(body)
      .digest('hex');

    expect(service.verifyWebhook(body, signature)).toBe(true);
    const invalidSignature = `${signature[0] === 'a' ? 'b' : 'a'}${signature.slice(1)}`;
    expect(service.verifyWebhook(body, invalidSignature)).toBe(false);
    expect(service.verifyWebhook(body, undefined)).toBe(false);
  });

  it('keeps card checkout disabled when credentials are missing', async () => {
    config.SAFEPAY_SECRET_KEY = '';

    expect(service.isEnabled()).toBe(false);
    await expect(
      service.createCheckout({ amountPaisa: 100, orderId: 'order', paymentId: 'payment' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(sdkClient.payments.session.setup).not.toHaveBeenCalled();
  });
});