import type { CookieOptions, NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { LoginRateLimiter } from '../middleware/rateLimit.js';
import type { AuthService } from '../services/auth/auth.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import { loginSchema } from '../validators/auth.validators.js';

function sessionCookieOptions(config: AppConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.sessionCookieSecure,
    sameSite: 'lax',
    path: '/',
  };
}

function toFieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    out[key] = out[key] ? [...out[key], issue.message] : [issue.message];
  }
  return out;
}

export function createAuthController(
  authService: AuthService,
  rateLimiter: LoginRateLimiter,
  config: AppConfig,
) {
  return {
    async login(request: Request, response: Response, next: NextFunction) {
      try {
        const parsed = loginSchema.safeParse(request.body);
        if (!parsed.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(parsed.error.issues),
          });
        }

        const { email, password } = parsed.data;
        const clientIp = request.ip ?? request.socket.remoteAddress ?? 'unknown';

        rateLimiter.check(email, clientIp);

        let result;
        try {
          result = await authService.login(email, password);
        } catch (error) {
          if (error instanceof AppError && error.statusCode === 401) {
            rateLimiter.recordFailure(email, clientIp);
          }
          throw error;
        }

        rateLimiter.recordSuccess(email, clientIp);

        response.cookie(config.sessionCookieName, result.rawToken, {
          ...sessionCookieOptions(config),
          maxAge: config.sessionAbsoluteMs,
        });
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({
          user: result.user,
          csrfToken: result.csrfToken,
        });
      } catch (error) {
        next(error);
      }
    },

    async me(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({
          user: request.auth.user,
          csrfToken: request.auth.csrfToken,
        });
      } catch (error) {
        next(error);
      }
    },

    async logout(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        await authService.logout(request.auth);
        response.clearCookie(config.sessionCookieName, sessionCookieOptions(config));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ status: 'signed_out' });
      } catch (error) {
        next(error);
      }
    },
  };
}
