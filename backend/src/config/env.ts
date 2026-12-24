import dotenv from 'dotenv';
dotenv.config();

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT ?? 4000),
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET ?? 'propertysphere-dev-access-secret-32chars-min',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET ?? 'propertysphere-dev-refresh-secret-32chars-min',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN ?? '2h',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  ANALYTICS_SERVICE_URL: process.env.ANALYTICS_SERVICE_URL ?? 'http://localhost:8000',
  ANALYTICS_TIMEOUT_MS: Number(process.env.ANALYTICS_TIMEOUT_MS ?? 3500),
  PAYMENT_WEBHOOK_SECRET: process.env.PAYMENT_WEBHOOK_SECRET ?? 'whsec_sandbox_propertysphere_local',
  ESIGN_WEBHOOK_SECRET: process.env.ESIGN_WEBHOOK_SECRET ?? 'esign_sandbox_propertysphere_local',
};
