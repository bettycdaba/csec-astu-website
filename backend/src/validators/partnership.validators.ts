import { z } from 'zod';
import { AppError } from '../utils/errors.js';
export const keys = [
  'partner.introduction',
  'partner.sponsorship',
  'partner.workshop',
  'partner.mentorship',
  'partner.collaboration',
  'partner.internship',
  'partner.recruitment',
] as const;
export const intro = keys[0];
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of result.error.issues)
    (fieldErrors[issue.path.join('.') || 'form'] ??= []).push(issue.message);
  throw new AppError(
    400,
    'VALIDATION_ERROR',
    'Review the partnership fields.',
    { fieldErrors },
  );
}
const version = z.int().positive().max(2147483647);
export const lifecycle = z.strictObject({ version });
export const identifier = z.uuid();
const position = z.int().min(1).max(6);
export const order = z
  .strictObject({
    items: z
      .array(
        z.strictObject({ id: identifier, version, displayOrder: position }),
      )
      .min(1)
      .max(6),
  })
  .refine(
    ({ items }) =>
      new Set(items.map((i) => i.id)).size === items.length &&
      items.every((i, n) => i.displayOrder === n + 1),
    'Use each opportunity once in consecutive order.',
  );
const title = z.string().trim().max(150),
  description = z.string().trim().max(2000),
  text = z.string().trim().max(4000);
const verification = {
  isVerified: z.boolean(),
  evidenceNote: z.string().trim().max(1000).nullable(),
};
export const draft = z.discriminatedUnion('key', [
  z.strictObject({ key: z.literal(intro), text, ...verification }),
  z.strictObject({
    key: z.enum(
      keys.slice(1) as Exclude<(typeof keys)[number], typeof intro>[],
    ),
    title,
    description,
    ...verification,
  }),
]);
export const update = z.strictObject({ version, draft });
export const introSnapshot = z.strictObject({
  text: text.min(1, 'Enter the introduction.'),
});
export const offerSnapshot = z.strictObject({
  title: title.min(1, 'Enter a title.'),
  description: description.min(1, 'Enter a description.'),
  displayOrder: position,
});
export const verified = z.object({
  isVerified: z.literal(true, {
    error: 'Verify this content before publishing.',
  }),
});
