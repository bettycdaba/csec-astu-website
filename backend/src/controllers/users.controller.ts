import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { UsersService } from '../services/auth/users.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import { updateUserSchema, uuidParamSchema } from '../validators/user.validators.js';

function toFieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    out[key] = out[key] ? [...out[key], issue.message] : [issue.message];
  }
  return out;
}

export function createUsersController(usersService: UsersService) {
  return {
    async list(_request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        const users = await usersService.listUsers();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ users });
      } catch (error) {
        next(error);
      }
    },

    async update(request: AuthenticatedRequest, response: Response, next: NextFunction) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }

        const params = uuidParamSchema.safeParse(request.params);
        if (!params.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Invalid user ID.', {
            fieldErrors: toFieldErrors(params.error.issues),
          });
        }

        const body = updateUserSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }

        const result = await usersService.updateUser({
          actorId: request.auth.user.id,
          targetId: params.data.id,
          role: body.data.role,
          isActive: body.data.isActive,
        });

        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json(result);
      } catch (error) {
        next(error);
      }
    },
  };
}
