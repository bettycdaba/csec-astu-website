import { expectedVersion } from '../validators/contentLifecycle.validators.js';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { ProjectService } from '../services/projects/project.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import {
  createProjectSchema,
  projectParamSchema,
  publishProjectSchema,
  updateProjectSchema,
} from '../validators/project.validators.js';

function toFieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    out[key] = out[key] ? [...out[key], issue.message] : [issue.message];
  }
  return out;
}

function getUuidParam(request: AuthenticatedRequest): string {
  const params = projectParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid project ID.');
  }
  return params.data.id;
}

export function createProjectsController(projectService: ProjectService) {
  return {
    async listPublic(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const projects = await projectService.listPublic();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ projects });
      } catch (error) {
        next(error);
      }
    },

    async getPublic(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const params = projectParamSchema.safeParse(request.params);
        if (!params.success || !params.data.slug) {
          throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
        }
        const project = await projectService.getPublicBySlug(params.data.slug);
        if (!project) {
          throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
        }
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ project });
      } catch (error) {
        next(error);
      }
    },

    async listAdmin(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const projects = await projectService.listAdmin();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ projects });
      } catch (error) {
        next(error);
      }
    },

    async getAdmin(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const project = await projectService.getAdminById(getUuidParam(request));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ project });
      } catch (error) {
        next(error);
      }
    },

    async create(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createProjectSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const project = await projectService.create(body.data, request.auth.user.id);
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ project });
      } catch (error) {
        next(error);
      }
    },

    async update(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateProjectSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const project = await projectService.update(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ project });
      } catch (error) {
        next(error);
      }
    },

    async publish(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = publishProjectSchema.safeParse(request.body ?? {});
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const project = await projectService.publish(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ project, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hide(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const project = await projectService.hide(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ project, hidden: true });
      } catch (error) {
        next(error);
      }
    },

    async delete(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        await projectService.delete(getUuidParam(request), request.auth.user.id, expectedVersion(request.body));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ deleted: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
