import { z } from 'zod';

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain lowercase letters, numbers, and hyphens.',
  )
  .min(2, 'Slug must be at least 2 characters.')
  .max(160, 'Slug must be at most 160 characters.');

const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(160, 'Name must be at most 160 characters.');

const descriptionSchema = z
  .string()
  .trim()
  .min(10, 'Description must be at least 10 characters.')
  .max(5000, 'Description must be at most 5000 characters.');

const stringListSchema = z.array(z.string().trim().min(1).max(100)).max(30);

const mediaIdsSchema = z
  .array(z.string().uuid('Media ID must be a valid UUID.'))
  .max(30)
  .superRefine((ids, context) => {
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: 'custom',
        message: 'A media image can only be added once.',
      });
    }
  });

const divisionFields = {
  name: nameSchema,
  slug: slugSchema,
  description: descriptionSchema,
  capabilities: stringListSchema.default([]),
  technologies: stringListSchema.default([]),
  activities: z.string().trim().max(5000).nullable().optional(),
  displayOrder: z.number().int().min(0).max(10000).default(0),
  mediaIds: mediaIdsSchema.default([]),
};

export const createDivisionSchema = z.object(divisionFields);

export const updateDivisionSchema = z
  .object({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    description: descriptionSchema.optional(),
    capabilities: stringListSchema.optional(),
    technologies: stringListSchema.optional(),
    activities: z.string().trim().max(5000).nullable().optional(),
    displayOrder: z.number().int().min(0).max(10000).optional(),
    mediaIds: mediaIdsSchema.optional(),
    version: z.number().int().positive('Version must be positive.'),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.description !== undefined ||
      data.capabilities !== undefined ||
      data.technologies !== undefined ||
      data.activities !== undefined ||
      data.displayOrder !== undefined ||
      data.mediaIds !== undefined,
    { message: 'Provide at least one division field to update.' },
  );

export const divisionParamSchema = z.object({
  id: z.string().uuid('Division ID must be a valid UUID.').optional(),
  slug: slugSchema.optional(),
});

export type CreateDivisionInput = z.infer<typeof createDivisionSchema>;
export type UpdateDivisionInput = z.infer<typeof updateDivisionSchema>;
