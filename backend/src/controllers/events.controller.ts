import { expectedVersion } from '../validators/contentLifecycle.validators.js';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import {
  createEventSchema,
  eventParamSchema,
  updateEventSchema,
} from '../validators/event.validators.js';
import type { EventService } from '../services/events/event.service.js';

function toFieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    out[key] = out[key] ? [...out[key], issue.message] : [issue.message];
  }
  return out;
}

function getUuidParam(request: AuthenticatedRequest): string {
  const params = eventParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid event ID.');
  }
  return params.data.id;
}

export function createEventsController(eventService: EventService) {
  return {
    async listPublic(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const events = await eventService.listPublic();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ events });
      } catch (error) {
        next(error);
      }
    },

    async getPublic(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const params = eventParamSchema.safeParse(request.params);
        if (!params.success || !params.data.slug) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
        }
        const event = await eventService.getPublicBySlug(params.data.slug);
        if (!event) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
        }
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    },

    async listAdmin(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const events = await eventService.listAdmin();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ events });
      } catch (error) {
        next(error);
      }
    },

    async getAdmin(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const event = await eventService.getAdminById(getUuidParam(request));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    },

    async create(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createEventSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const event = await eventService.create(body.data, request.auth.user.id);
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ event });
      } catch (error) {
        next(error);
      }
    },

    async update(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateEventSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const event = await eventService.update(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    },

    async publish(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const event = await eventService.publish(getUuidParam(request), request.auth.user.id, expectedVersion(request.body));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ event, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hide(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const event = await eventService.hide(getUuidParam(request), request.auth.user.id, expectedVersion(request.body));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ event, hidden: true });
      } catch (error) {
        next(error);
      }
    },

    async delete(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        await eventService.delete(getUuidParam(request), request.auth.user.id, expectedVersion(request.body));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ deleted: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
