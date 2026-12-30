import { z } from 'zod';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid user ID.'),
});

export const updateUserSchema = z
  .object({
    role: z.enum(['content_admin', 'super_admin']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: 'Provide at least one field to update.',
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
