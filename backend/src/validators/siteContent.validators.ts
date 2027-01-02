import { AppError } from '../utils/errors.js';
import { z } from 'zod';

const statisticKeySchema = z
  .string()
  .trim()
  .regex(
    /^statistic\.[a-z0-9]+(?:[.-][a-z0-9]+)*$/,
    'Use a stable key beginning with statistic.',
  )
  .max(120, 'Key must be at most 120 characters.');

const labelSchema = z
  .string()
  .trim()
  .min(1, 'Label is required.')
  .max(120, 'Label must be at most 120 characters.');

const figureSchema = z
  .string()
  .trim()
  .min(1, 'Figure is required.')
  .max(80, 'Figure must be at most 80 characters.');

const asOfSchema = z.iso.date({ error: 'Enter a valid as-of date.' }).nullable();

const displayOrderSchema = z
  .number()
  .int('Display order must be a whole number.')
  .min(0, 'Display order cannot be negative.')
  .max(10000, 'Display order must be at most 10000.');

export const createStatisticSchema = z.object({
  key: statisticKeySchema,
  label: labelSchema,
  figure: figureSchema,
  asOf: asOfSchema.default(null),
  isVerified: z.boolean().default(false),
  displayOrder: displayOrderSchema.default(0),
});

export const updateStatisticSchema = z
  .object({
    label: labelSchema.optional(),
    figure: figureSchema.optional(),
    asOf: asOfSchema.optional(),
    isVerified: z.boolean().optional(),
    displayOrder: displayOrderSchema.optional(),
    version: z
      .number()
      .int('Version must be a whole number.')
      .positive('Version must be positive.'),
  })
  .refine(
    (data) =>
      Object.entries(data).some(
        ([key, value]) => key !== 'version' && value !== undefined,
      ),
    { message: 'Provide at least one statistic field to update.' },
  );

export const statisticParamSchema = z.object({
  id: z.string().uuid('Statistic ID must be a valid UUID.').optional(),
});

export const aboutSectionKeys = [
  'about.introduction',
  'about.mission',
  'about.vision',
] as const;

const aboutKeySchema = z.enum(aboutSectionKeys);

const aboutTextSchema = z
  .string()
  .trim()
  .min(1, 'Text is required.')
  .max(5000, 'Text must be at most 5000 characters.')
  .refine((text) => !text.startsWith('[Placeholder]'), {
    message: 'Replace placeholder text before saving.',
  });

export const createAboutSectionSchema = z.object({
  key: aboutKeySchema,
  text: aboutTextSchema,
  displayOrder: displayOrderSchema.default(0),
});

export const updateAboutSectionSchema = z
  .object({
    text: aboutTextSchema.optional(),
    displayOrder: displayOrderSchema.optional(),
    version: z
      .number()
      .int('Version must be a whole number.')
      .positive('Version must be positive.'),
  })
  .refine(
    (data) =>
      Object.entries(data).some(
        ([key, value]) => key !== 'version' && value !== undefined,
      ),
    { message: 'Provide About section text or order to update.' },
  );

export const aboutSectionParamSchema = z.object({
  id: z.string().uuid('About section ID must be a valid UUID.').optional(),
});

export const homeContentKeys = [
  'home.hero',
  'home.history',
  'home.partnership',
] as const;

const homeHeadingSchema = z
  .string()
  .trim()
  .min(1, 'Heading is required.')
  .max(160, 'Heading must be at most 160 characters.')
  .refine((text) => !text.startsWith('[Placeholder]'), {
    message: 'Replace placeholder wording before saving.',
  });

const homeTextSchema = z
  .string()
  .trim()
  .min(1, 'Text is required.')
  .max(5000, 'Text must be at most 5000 characters.')
  .refine((text) => !text.startsWith('[Placeholder]'), {
    message: 'Replace placeholder wording before saving.',
  });

const homeVersionSchema = z
  .number()
  .int('Version must be a whole number.')
  .positive('Version must be positive.');

export const createHomeContentSchema = z.discriminatedUnion('key', [
  z.object({
    key: z.literal('home.hero'),
    heading: homeHeadingSchema,
    introduction: homeTextSchema,
  }),
  z.object({
    key: z.literal('home.history'),
    summary: homeTextSchema,
  }),
  z.object({
    key: z.literal('home.partnership'),
    summary: homeTextSchema,
  }),
]);

export const updateHomeContentSchema = z.discriminatedUnion('key', [
  z
    .object({
      key: z.literal('home.hero'),
      heading: homeHeadingSchema.optional(),
      introduction: homeTextSchema.optional(),
      version: homeVersionSchema,
    })
    .refine(
      (data) => data.heading !== undefined || data.introduction !== undefined,
      { message: 'Provide heading or introduction to update.' },
    ),
  z
    .object({
      key: z.literal('home.history'),
      summary: homeTextSchema.optional(),
      version: homeVersionSchema,
    })
    .refine((data) => data.summary !== undefined, {
      message: 'Provide homepage history text to update.',
    }),
  z
    .object({
      key: z.literal('home.partnership'),
      summary: homeTextSchema.optional(),
      version: homeVersionSchema,
    })
    .refine((data) => data.summary !== undefined, {
      message: 'Provide partnership invitation text to update.',
    }),
]);

export const homeContentParamSchema = z.object({
  id: z.string().uuid('Homepage content ID must be a valid UUID.').optional(),
});

export type CreateStatisticInput = z.infer<typeof createStatisticSchema>;
export type UpdateStatisticInput = z.infer<typeof updateStatisticSchema>;
export type CreateAboutSectionInput = z.infer<typeof createAboutSectionSchema>;
export type UpdateAboutSectionInput = z.infer<typeof updateAboutSectionSchema>;
export type CreateHomeContentInput = z.infer<typeof createHomeContentSchema>;
export type UpdateHomeContentInput = z.infer<typeof updateHomeContentSchema>;

export const publicationDate = asOfSchema.unwrap();

export function validateStatisticPublication(record: { isVerified: boolean; asOf: Date | null }) {
  const fieldErrors: Record<string, string[]> = {};
  if (!record.isVerified) {
    fieldErrors.isVerified = ['Confirm this statistic is accurate before publishing.'];
  }
  if (!record.asOf || !Number.isFinite(record.asOf.getTime()) ||
      !publicationDate.safeParse(record.asOf.toISOString().slice(0, 10)).success) {
    fieldErrors.asOf = ['Enter a valid as-of date before publishing.'];
  }
  if (Object.keys(fieldErrors).length) {
    throw new AppError(400, record.isVerified ? 'VALIDATION_ERROR' : 'UNVERIFIED_STATISTIC',
      'Check verification and the as-of date before publishing.', { fieldErrors });
  }
}
