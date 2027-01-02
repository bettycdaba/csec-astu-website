import { z } from 'zod';

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const booleanString = z.preprocess(
  (value) => {
    const cleaned = emptyToUndefined(value);
    if (cleaned === undefined) {
      return undefined;
    }
    if (typeof cleaned === 'boolean') {
      return cleaned;
    }
    if (typeof cleaned === 'string') {
      const normalized = cleaned.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') {
        return true;
      }
      if (normalized === 'false' || normalized === '0') {
        return false;
      }
    }
    return value;
  },
  z.boolean(),
);

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).default('development'),
  ),
  PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).default(3000),
  ),
  CORS_ALLOWED_ORIGINS: z.preprocess(emptyToUndefined, z.string().optional()),
  CLOUDINARY_CLOUD_NAME: z.preprocess(
    emptyToUndefined,
    z.string().regex(/^[A-Za-z0-9_-]+$/).optional(),
  ),
  CLOUDINARY_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  CLOUDINARY_API_SECRET: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  SESSION_COOKIE_NAME: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/)
      .default('csec_session'),
  ),
  SESSION_COOKIE_SECURE: booleanString.optional(),
  SESSION_IDLE_MINUTES: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1440).default(30),
  ),
  SESSION_ABSOLUTE_HOURS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(168).default(8),
  ),
  TRUST_PROXY: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).max(10).default(0),
  ),
  LOGIN_MAX_ATTEMPTS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(20).default(5),
  ),
  LOGIN_WINDOW_MINUTES: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1440).default(15),
  ),
  LOGIN_LOCK_MINUTES: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1440).default(15),
  ),
}).superRefine((data, context) => {
  const cloudinaryValues = [
    data.CLOUDINARY_CLOUD_NAME,
    data.CLOUDINARY_API_KEY,
    data.CLOUDINARY_API_SECRET,
  ];
  const configuredCount = cloudinaryValues.filter(Boolean).length;
  if (configuredCount !== 0 && configuredCount !== cloudinaryValues.length) {
    context.addIssue({
      code: 'custom',
      message: 'Configure all Cloudinary settings together.',
      path: ['CLOUDINARY_CLOUD_NAME'],
    });
  }
});

export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

export type AppConfig = {
  nodeEnv: 'development' | 'test' | 'production';
  isProduction: boolean;
  port: number;
  corsAllowedOrigins: string[];
  sessionCookieName: string;
  sessionCookieSecure: boolean;
  sessionIdleMs: number;
  sessionAbsoluteMs: number;
  trustProxy: number;
  loginMaxAttempts: number;
  loginWindowMs: number;
  loginLockMs: number;
  cloudinary?: CloudinaryConfig;
};

function parseOrigins(raw: string | undefined, isProduction: boolean): string[] {
  if (!raw) {
    return isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration for: ${keys}`);
  }
  const data = parsed.data;
  const isProduction = data.NODE_ENV === 'production';
  return {
    nodeEnv: data.NODE_ENV,
    isProduction,
    port: data.PORT,
    corsAllowedOrigins: parseOrigins(data.CORS_ALLOWED_ORIGINS, isProduction),
    sessionCookieName: data.SESSION_COOKIE_NAME,
    sessionCookieSecure: data.SESSION_COOKIE_SECURE ?? isProduction,
    sessionIdleMs: data.SESSION_IDLE_MINUTES * 60 * 1000,
    sessionAbsoluteMs: data.SESSION_ABSOLUTE_HOURS * 60 * 60 * 1000,
    trustProxy: data.TRUST_PROXY,
    loginMaxAttempts: data.LOGIN_MAX_ATTEMPTS,
    loginWindowMs: data.LOGIN_WINDOW_MINUTES * 60 * 1000,
    loginLockMs: data.LOGIN_LOCK_MINUTES * 60 * 1000,
    cloudinary:
      data.CLOUDINARY_CLOUD_NAME && data.CLOUDINARY_API_KEY && data.CLOUDINARY_API_SECRET
        ? {
            cloudName: data.CLOUDINARY_CLOUD_NAME,
            apiKey: data.CLOUDINARY_API_KEY,
            apiSecret: data.CLOUDINARY_API_SECRET,
          }
        : undefined,
  };
}
