import { expectedVersion } from '../validators/contentLifecycle.validators.js';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { TimelineService } from '../services/timeline/timeline.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import {
  createTimelineSchema,
  timelineParamSchema,
  updateTimelineSchema,
} from '../validators/timeline.validators.js';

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
  const params = timelineParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid timeline entry ID.');
  }
  return params.data.id;
}

export function createTimelineController(timelineService: TimelineService) {
  return {
    async listPublic(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const entries = await timelineService.listPublic();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ entries });
      } catch (error) {
        next(error);
      }
    },

    async listAdmin(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const entries = await timelineService.listAdmin();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ entries });
      } catch (error) {
        next(error);
      }
    },

    async getAdmin(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const entry = await timelineService.getAdminById(getUuidParam(request));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ entry });
      } catch (error) {
        next(error);
      }
    },

    async create(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createTimelineSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const entry = await timelineService.create(body.data, request.auth.user.id);
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ entry });
      } catch (error) {
        next(error);
      }
    },

    async update(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateTimelineSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const entry = await timelineService.update(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ entry });
      } catch (error) {
        next(error);
      }
    },

    async publish(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const entry = await timelineService.publish(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ entry, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hide(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const entry = await timelineService.hide(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ entry, hidden: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
