import { expectedVersion } from '../validators/contentLifecycle.validators.js';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { DivisionService } from '../services/divisions/division.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import {
  createDivisionSchema,
  divisionParamSchema,
  updateDivisionSchema,
} from '../validators/division.validators.js';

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
  const params = divisionParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid division ID.');
  }
  return params.data.id;
}

export function createDivisionsController(divisionService: DivisionService) {
  return {
    async listPublic(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const divisions = await divisionService.listPublic();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ divisions });
      } catch (error) {
        next(error);
      }
    },

    async getPublic(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const params = divisionParamSchema.safeParse(request.params);
        if (!params.success || !params.data.slug) {
          throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
        }
        const division = await divisionService.getPublicBySlug(
          params.data.slug,
        );
        if (!division) {
          throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
        }
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ division });
      } catch (error) {
        next(error);
      }
    },

    async listAdmin(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const divisions = await divisionService.listAdmin();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ divisions });
      } catch (error) {
        next(error);
      }
    },

    async getAdmin(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const division = await divisionService.getAdminById(
          getUuidParam(request),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ division });
      } catch (error) {
        next(error);
      }
    },

    async create(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        }
        const body = createDivisionSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Please check the entered values.',
            {
              fieldErrors: toFieldErrors(body.error.issues),
            },
          );
        }
        const division = await divisionService.create(
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ division });
      } catch (error) {
        next(error);
      }
    },

    async update(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        }
        const body = updateDivisionSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Please check the entered values.',
            {
              fieldErrors: toFieldErrors(body.error.issues),
            },
          );
        }
        const division = await divisionService.update(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ division });
      } catch (error) {
        next(error);
      }
    },

    async publish(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        }
        const division = await divisionService.publish(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ division, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hide(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        }
        const division = await divisionService.hide(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ division, hidden: true });
      } catch (error) {
        next(error);
      }
    },

    async delete(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        }
        await divisionService.delete(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ deleted: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
