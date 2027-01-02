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

const requiredText = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

const optionalText = z.string().trim().max(5000).nullable();

const externalUrlSchema = z
  .url('Enter a valid HTTPS URL.')
  .refine((value) => new URL(value).protocol === 'https:', {
    message: 'External links must use HTTPS.',
  })
  .max(2048)
  .nullable();

const stringListSchema = z.array(z.string().trim().min(1).max(100)).max(30);

const mediaIdsSchema = z
  .array(z.string().uuid('Media ID must be a valid UUID.'))
  .max(30)
  .superRefine((ids, context) => {
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: 'custom',
        message: 'A screenshot can only be added once.',
      });
    }
  });

const displayOrderSchema = z.number().int().min(0).max(10000);
const divisionIdSchema = z.string().uuid('Division ID must be a valid UUID.').nullable();
const coverIdSchema = z.string().uuid('Cover ID must be a valid UUID.').nullable();

const projectFields = {
  title: requiredText('Title', 3, 160),
  slug: slugSchema,
  summary: requiredText('Summary', 10, 1000),
  problem: optionalText,
  solution: optionalText,
  process: optionalText,
  outcomes: optionalText,
  technologies: stringListSchema.default([]),
  divisionId: divisionIdSchema.default(null),
  demoUrl: externalUrlSchema.default(null),
  repoUrl: externalUrlSchema.default(null),
  coverId: coverIdSchema.default(null),
  mediaIds: mediaIdsSchema.default([]),
  isFeatured: z.boolean().default(false),
  displayOrder: displayOrderSchema.default(0),
};

export const createProjectSchema = z.object(projectFields);

export const updateProjectSchema = z
  .object({
    title: projectFields.title.optional(),
    slug: slugSchema.optional(),
    summary: projectFields.summary.optional(),
    problem: optionalText.optional(),
    solution: optionalText.optional(),
    process: optionalText.optional(),
    outcomes: optionalText.optional(),
    technologies: stringListSchema.optional(),
    divisionId: divisionIdSchema.optional(),
    demoUrl: externalUrlSchema.optional(),
    repoUrl: externalUrlSchema.optional(),
    coverId: coverIdSchema.optional(),
    mediaIds: mediaIdsSchema.optional(),
    isFeatured: z.boolean().optional(),
    displayOrder: displayOrderSchema.optional(),
    version: z.number().int().positive('Version must be positive.'),
  })
  .refine(
    (data) =>
      Object.entries(data).some(
        ([key, value]) => key !== 'version' && value !== undefined,
      ),
    { message: 'Provide at least one project field to update.' },
  );

export const publishProjectSchema = z.object({
  outcomesVerified: z.boolean().default(false),
});

export const projectParamSchema = z.object({
  id: z.string().uuid('Project ID must be a valid UUID.').optional(),
  slug: slugSchema.optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type PublishProjectInput = z.infer<typeof publishProjectSchema>;
