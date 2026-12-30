import type { AdminRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config/env.js';
import type {
  AuthService,
  AuthSessionContext,
} from '../services/auth/auth.service.js';
import { safeEqualStrings } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export type AuthenticatedRequest = Request & {
  auth?: AuthSessionContext;
};

export function readSessionCookie(request: Request, config: AppConfig): string | undefined {
  const cookies = request.cookies as Record<string, unknown> | undefined;
  const raw = cookies?.[config.sessionCookieName];
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

export function createRequireAuth(authService: AuthService, config: AppConfig) {
  return async (request: AuthenticatedRequest, _response: Response, next: NextFunction) => {
    try {
      const rawToken = readSessionCookie(request, config);
      const context = await authService.resolveSession(rawToken);
      if (!context) {
        next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
        return;
      }
      request.auth = context;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireCsrf(
  request: AuthenticatedRequest,
  _response: Response,
  next: NextFunction,
) {
  const context = request.auth;
  if (!context) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
    return;
  }
  const provided = request.get('X-CSRF-Token');
  if (!provided || !safeEqualStrings(provided, context.csrfToken)) {
    next(new AppError(403, 'INVALID_CSRF_TOKEN', 'Security token is missing or invalid.'));
    return;
  }
  next();
}

export function requireRole(...allowedRoles: AdminRole[]) {
  return (request: AuthenticatedRequest, _response: Response, next: NextFunction) => {
    const context = request.auth;
    if (!context) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }
    if (!allowedRoles.includes(context.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}
