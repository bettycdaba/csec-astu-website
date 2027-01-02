import { z } from 'zod';

const eventStatusSchema = z.enum([
  'scheduled',
  'postponed',
  'cancelled',
  'completed',
]);

const eventSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain lowercase letters, numbers, and hyphens.',
  )
  .min(2, 'Slug must be at least 2 characters.')
  .max(160, 'Slug must be at most 160 characters.');

const eventDateSchema = z.iso.datetime({
  offset: true,
  error: 'Enter a valid ISO date and time.',
});

const externalUrlSchema = z
  .url('Enter a valid HTTPS URL.')
  .refine((value) => new URL(value).protocol === 'https:', {
    message: 'External links must use HTTPS.',
  })
  .max(2048, 'External URL must be at most 2048 characters.')
  .nullable()
  .optional();

const eventFields = {
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(160, 'Title must be at most 160 characters.'),
  slug: eventSlugSchema,
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(5000, 'Description must be at most 5000 characters.'),
  startsAt: eventDateSchema,
  endsAt: eventDateSchema,
  location: z
    .string()
    .trim()
    .min(2, 'Location must be at least 2 characters.')
    .max(200, 'Location must be at most 200 characters.'),
  eventStatus: eventStatusSchema,
  externalUrl: externalUrlSchema,
  imageId: z.string().uuid('Image ID must be a valid UUID.').nullable().optional(),
  isFeatured: z.boolean().optional().default(false),
  displayOrder: z
    .number()
    .int('Display order must be a whole number.')
    .min(0, 'Display order cannot be negative.')
    .max(10000, 'Display order must be at most 10000.')
    .optional()
    .default(0),
};

export const createEventSchema = z
  .object(eventFields)
  .refine(
    (data) => new Date(data.endsAt).getTime() >= new Date(data.startsAt).getTime(),
    {
      path: ['endsAt'],
      message: 'End time must not be earlier than start time.',
    },
  );

export const updateEventSchema = z
  .object({
    title: eventFields.title.optional(),
    slug: eventSlugSchema.optional(),
    description: eventFields.description.optional(),
    startsAt: eventDateSchema.optional(),
    endsAt: eventDateSchema.optional(),
    location: eventFields.location.optional(),
    eventStatus: eventStatusSchema.optional(),
    externalUrl: externalUrlSchema,
    imageId: z.string().uuid('Image ID must be a valid UUID.').nullable().optional(),
    isFeatured: z.boolean().optional(),
    displayOrder: z
      .number()
      .int('Display order must be a whole number.')
      .min(0, 'Display order cannot be negative.')
      .max(10000, 'Display order must be at most 10000.')
      .optional(),
    version: z.number().int('Version must be a whole number.').positive('Version must be positive.'),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.slug !== undefined ||
      data.description !== undefined ||
      data.startsAt !== undefined ||
      data.endsAt !== undefined ||
      data.location !== undefined ||
      data.eventStatus !== undefined ||
      data.externalUrl !== undefined ||
      data.imageId !== undefined ||
      data.isFeatured !== undefined ||
      data.displayOrder !== undefined,
    {
      message: 'Provide at least one event field to update.',
    },
  )
  .refine(
    (data) =>
      data.startsAt === undefined ||
      data.endsAt === undefined ||
      new Date(data.endsAt).getTime() >= new Date(data.startsAt).getTime(),
    {
      path: ['endsAt'],
      message: 'End time must not be earlier than start time.',
    },
  );

export const eventParamSchema = z.object({
  id: z.string().uuid('Event ID must be a valid UUID.').optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid event slug.')
    .optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

// Published JSON must be complete. Do not apply draft defaults or read missing fields from the row.
export const publishedEventSchema = createEventSchema.safeExtend({
  imageId: eventFields.imageId.unwrap(),
  externalUrl: eventFields.externalUrl.unwrap(),
  isFeatured: z.boolean(),
  displayOrder: z.number().int().min(0).max(10000),
});
