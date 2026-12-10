import { CorsOptions } from '@nestjs/common';

const DEVELOPMENT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

export function createCorsOptions(frontendOrigin?: string): CorsOptions {
  const allowedOrigins = new Set(DEVELOPMENT_ORIGINS);
  const configuredOrigin = frontendOrigin?.trim();
  if (configuredOrigin) {
    allowedOrigins.add(configuredOrigin);
  }

  return {
    origin: (origin, callback) => {
      callback(null, Boolean(origin && allowedOrigins.has(origin)));
    },
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Accept', 'Authorization', 'Content-Type'],
    credentials: false,
    maxAge: 600,
    optionsSuccessStatus: 204,
  };
}
