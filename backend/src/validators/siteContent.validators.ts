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

const contactText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (value) => !/^\[placeholder\]/i.test(value),
      'Replace placeholder text with approved information.',
    );

const officialEmail = z.string().trim()
  .max(254)
  .pipe(z.email('Enter a valid email address.'))
  .refine(
    (email) => !/@(?:.+\.)?example\.(com|org|net)$/i.test(email),
    'Use the official email address.',
  );

function publicProfile(value: string) {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, '');
    // Social profiles must use a public DNS name, never a literal IP or local host.
    return (
      !url.username &&
      !url.password &&
      !value.split('/')[2].includes('@') &&
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]+$/i.test(
        host,
      ) &&
      !/(^|\.)(localhost|local|internal|lan|home|arpa|invalid|test|example|example\.com|example\.org|example\.net)$/i.test(
        host,
      )
    );
  } catch {
    return false;
  }
}

const profileUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(
    publicProfile,
    'Enter a public HTTP or HTTPS profile URL without credentials.',
  );
const locationText = contactText(300).refine(
  (value) => value.length >= 2,
  'Enter the official location.',
);
const linkLabel = contactText(60).refine(Boolean, 'Enter the platform name.');
const contactLink = z.strictObject({
  id: z.uuid(),
  label: z.union([z.literal(''), linkLabel]),
  url: z.union([z.literal(''), profileUrl]),
  displayOrder: z.number().int().min(0).max(19),
  isVisible: z.boolean(),
});

export const contactIdSchema = z.uuid();
export const contactDraftSchema = z
  .strictObject({
    email: officialEmail.nullable(),
    location: locationText.nullable(),
    socialLinks: z.array(contactLink).max(20),
    evidenceNote: z.string().trim().max(1000).nullable(),
    isVerified: z.boolean(),
  })
  .superRefine(({ socialLinks }, ctx) => {
    const ids = new Set<string>();
    const positions = new Set<number>();
    for (const link of socialLinks) {
      if (
        ids.has(link.id) ||
        positions.has(link.displayOrder) ||
        link.displayOrder >= socialLinks.length
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['socialLinks'],
          message:
            'Use unique links and consecutive positions starting at zero.',
        });
        break;
      }
      ids.add(link.id);
      positions.add(link.displayOrder);
    }
  });

export const contactUpdateSchema = contactDraftSchema.safeExtend({
  version: z.number().int().positive().max(2147483647),
});
export type ContactDraft = z.infer<typeof contactDraftSchema>;

export const publicContactSchema = z.strictObject({
  email: officialEmail,
  location: locationText,
  socialLinks: z
    .array(z.strictObject({ label: linkLabel, url: profileUrl }))
    .max(20),
});

export function validateContactPublication(draft: ContactDraft) {
  const fields: Record<string, string[]> = {};
  if (!draft.email)
    fields.email = ['Enter the official email before publishing.'];
  if (!draft.location)
    fields.location = ['Enter the official location before publishing.'];
  if (!draft.isVerified)
    fields.isVerified = ['Verify the contact details before publishing.'];
  draft.socialLinks.forEach((link, i) => {
    if (!link.isVisible) return;
    if (!link.label)
      fields['socialLinks.' + i + '.label'] = [
        'Enter a platform name or hide this link.',
      ];
    if (!link.url)
      fields['socialLinks.' + i + '.url'] = [
        'Enter a public URL or hide this link.',
      ];
  });
  if (Object.keys(fields).length) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Check the highlighted contact fields.',
      { fieldErrors: fields },
    );
  }
}
