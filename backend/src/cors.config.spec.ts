import { CorsOptions } from '@nestjs/common';
import { createCorsOptions } from './cors.config';

describe('createCorsOptions', () => {
  const productionOrigin = 'https://yumnest.example';

  function resolveOrigin(
    options: CorsOptions,
    origin: string | undefined,
  ): unknown {
    if (typeof options.origin !== 'function') {
      throw new Error('Expected a dynamic CORS origin allowlist');
    }

    const callback = jest.fn();
    options.origin(origin, callback);
    return callback.mock.calls[0];
  }

  it.each(['http://localhost:5173', 'http://127.0.0.1:5173'])(
    'allows the local development origin %s',
    (origin) => {
      expect(resolveOrigin(createCorsOptions(), origin)).toEqual([null, true]);
    },
  );

  it('allows the configured production frontend origin', () => {
    expect(
      resolveOrigin(createCorsOptions(` ${productionOrigin} `), productionOrigin),
    ).toEqual([null, true]);
  });

  it('does not allow unspecified origins or wildcard origins', () => {
    const options = createCorsOptions(productionOrigin);

    expect(resolveOrigin(options, 'https://untrusted.example')).toEqual([
      null,
      false,
    ]);
    expect(resolveOrigin(options, undefined)).toEqual([null, false]);
    expect(options.origin).not.toBe('*');
    expect(options.credentials).toBe(false);
  });

  it('allows the request methods and headers used by the API', () => {
    const options = createCorsOptions();

    expect(options.methods).toEqual([
      'GET',
      'HEAD',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ]);
    expect(options.allowedHeaders).toEqual([
      'Accept',
      'Authorization',
      'Content-Type',
    ]);
    expect(options.optionsSuccessStatus).toBe(204);
  });
});
