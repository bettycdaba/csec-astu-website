import { z } from 'zod';

const titleSchema = z
  .string()
  .trim()
  .min(3, 'Title must be at least 3 characters.')
  .max(160, 'Title must be at most 160 characters.');

const descriptionSchema = z
  .string()
  .trim()
  .min(10, 'Description must be at least 10 characters.')
  .max(5000, 'Description must be at most 5000 characters.');

const yearSchema = z
  .number()
  .int('Year must be a whole number.')
  .min(2000, 'Year must be 2000 or later.')
  .max(2100, 'Year must be 2100 or earlier.')
  .nullable();

const evidenceSchema = z
  .url('Enter a valid HTTPS evidence link.')
  .refine((value) => new URL(value).protocol === 'https:', {
    message: 'Evidence links must use HTTPS.',
  })
  .max(2048, 'Evidence link must be at most 2048 characters.')
  .nullable();

const displayOrderSchema = z
  .number()
  .int('Display order must be a whole number.')
  .min(0, 'Display order cannot be negative.')
  .max(10000, 'Display order must be at most 10000.');

export const createAchievementSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  year: yearSchema.default(null),
  evidence: evidenceSchema.default(null),
  isVerified: z.boolean().default(false),
  displayOrder: displayOrderSchema.default(0),
});

export const updateAchievementSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    year: yearSchema.optional(),
    evidence: evidenceSchema.optional(),
    isVerified: z.boolean().optional(),
    displayOrder: displayOrderSchema.optional(),
    version: z.number().int('Version must be a whole number.').positive('Version must be positive.'),
  })
  .refine(
    (data) =>
      Object.entries(data).some(
        ([key, value]) => key !== 'version' && value !== undefined,
      ),
    { message: 'Provide at least one achievement field to update.' },
  );

export const achievementParamSchema = z.object({
  id: z.string().uuid('Achievement ID must be a valid UUID.').optional(),
});

export type CreateAchievementInput = z.infer<typeof createAchievementSchema>;
export type UpdateAchievementInput = z.infer<typeof updateAchievementSchema>;
