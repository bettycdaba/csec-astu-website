import { z } from 'zod';

const yearSchema = z
  .number()
  .int('Year must be a whole number.')
  .min(2000, 'Year must be 2000 or later.')
  .max(2100, 'Year must be 2100 or earlier.');

const exactDateSchema = z.iso
  .date({ error: 'Enter a valid date.' })
  .nullable();

const titleSchema = z
  .string()
  .trim()
  .min(1, 'Title is required.')
  .max(160, 'Title must be at most 160 characters.');

const descriptionSchema = z
  .string()
  .trim()
  .min(1, 'Description is required.')
  .max(5000, 'Description must be at most 5000 characters.');

const imageIdSchema = z
  .string()
  .uuid('Image ID must be a valid UUID.')
  .nullable();

const displayOrderSchema = z
  .number()
  .int('Display order must be a whole number.')
  .min(0, 'Display order cannot be negative.')
  .max(10000, 'Display order must be at most 10000.');

function validateDateYear(
  year: number,
  exactDate: string | null,
  context: z.RefinementCtx,
): void {
  if (exactDate && Number(exactDate.slice(0, 4)) !== year) {
    context.addIssue({
      code: 'custom',
      path: ['exactDate'],
      message: 'The exact date must fall within the selected year.',
    });
  }
}

export const createTimelineSchema = z
  .object({
    year: yearSchema,
    exactDate: exactDateSchema.default(null),
    title: titleSchema,
    description: descriptionSchema,
    imageId: imageIdSchema.default(null),
    displayOrder: displayOrderSchema.default(0),
  })
  .superRefine((data, context) =>
    validateDateYear(data.year, data.exactDate, context),
  );

export const updateTimelineSchema = z
  .object({
    year: yearSchema.optional(),
    exactDate: exactDateSchema.optional(),
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    imageId: imageIdSchema.optional(),
    displayOrder: displayOrderSchema.optional(),
    version: z.number().int('Version must be a whole number.').positive('Version must be positive.'),
  })
  .superRefine((data, context) => {
    if (
      data.year !== undefined &&
      data.exactDate !== undefined &&
      data.exactDate !== null
    ) {
      validateDateYear(data.year, data.exactDate, context);
    }
    if (Object.keys(data).length === 1 && data.version !== undefined) {
      context.addIssue({
        code: 'custom',
        message: 'Provide at least one timeline field to update.',
      });
    }
  });

export const timelineParamSchema = z.object({
  id: z.string().uuid('Timeline entry ID must be a valid UUID.').optional(),
});

export type CreateTimelineInput = z.infer<typeof createTimelineSchema>;
export type UpdateTimelineInput = z.infer<typeof updateTimelineSchema>;
