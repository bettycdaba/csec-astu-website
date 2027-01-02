import { expectedVersion } from '../validators/contentLifecycle.validators.js';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { AchievementService } from '../services/achievements/achievement.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import {
  achievementParamSchema,
  createAchievementSchema,
  updateAchievementSchema,
} from '../validators/achievement.validators.js';

function toFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    out[key] = out[key] ? [...out[key], issue.message] : [issue.message];
  }
  return out;
}

function getUuidParam(request: AuthenticatedRequest): string {
  const params = achievementParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid achievement ID.');
  }
  return params.data.id;
}

export function createAchievementsController(achievementService: AchievementService) {
  return {
    async listPublic(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const achievements = await achievementService.listPublic();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ achievements });
      } catch (error) {
        next(error);
      }
    },

    async listAdmin(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const achievements = await achievementService.listAdmin();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ achievements });
      } catch (error) {
        next(error);
      }
    },

    async getAdmin(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const achievement = await achievementService.getAdminById(getUuidParam(request));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ achievement });
      } catch (error) {
        next(error);
      }
    },

    async create(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createAchievementSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const achievement = await achievementService.create(
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ achievement });
      } catch (error) {
        next(error);
      }
    },

    async update(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateAchievementSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const achievement = await achievementService.update(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ achievement });
      } catch (error) {
        next(error);
      }
    },

    async publish(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const achievement = await achievementService.publish(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ achievement, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hide(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const achievement = await achievementService.hide(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ achievement, hidden: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
