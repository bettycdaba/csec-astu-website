import cors from 'cors';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import type { AppConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function createHelmetMiddleware() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
}

export function createCorsMiddleware(config: AppConfig) {
  const allowed = new Set(config.corsAllowedOrigins);
  return cors({
    origin(origin, callback) {
      // Allow non-browser requests with no Origin header (e.g. health checks).
      if (!origin) {
        callback(null, false);
        return;
      }
      if (allowed.has(origin.replace(/\/+$/, ''))) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Origin is not permitted.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Image-Alt-Text'],
    maxAge: 600,
  });
}

function extractOrigin(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  try {
    return new URL(headerValue).origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function createOriginCheckMiddleware(config: AppConfig) {
  const allowed = new Set(config.corsAllowedOrigins);
  return (request: Request, _response: Response, next: NextFunction) => {
    const originHeader = request.get('Origin');
    const refererHeader = request.get('Referer');
    const candidateOrigin = originHeader
      ? extractOrigin(originHeader)
      : extractOrigin(refererHeader);

    if (candidateOrigin) {
      if (!allowed.has(candidateOrigin)) {
        next(new AppError(403, 'INVALID_ORIGIN', 'Request origin is not permitted.'));
        return;
      }
      next();
      return;
    }

    if (config.isProduction) {
      next(new AppError(403, 'MISSING_ORIGIN', 'Request origin is required.'));
      return;
    }

    next();
  };
}
