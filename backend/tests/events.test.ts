import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createEventSchema,
  eventParamSchema,
  updateEventSchema,
} from '../src/validators/event.validators.js';

const validEvent = {
  title: 'CSEC Workshop',
  slug: 'CSEC-Workshop',
  description: 'A clearly labelled placeholder workshop description.',
  startsAt: '2027-01-10T10:00:00+03:00',
  endsAt: '2027-01-10T12:00:00+03:00',
  location: 'ASTU campus',
  eventStatus: 'scheduled',
  externalUrl: 'https://example.org/register',
  imageId: null,
  isFeatured: false,
  displayOrder: 0,
};

describe('Phase 3 event request validation', () => {
  it('accepts a valid event and normalizes its slug', () => {
    const result = createEventSchema.safeParse(validEvent);
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.slug, 'csec-workshop');
    }
  });

  it('rejects an end time before the start time', () => {
    const result = createEventSchema.safeParse({
      ...validEvent,
      startsAt: '2027-01-10T12:00:00+03:00',
      endsAt: '2027-01-10T10:00:00+03:00',
    });
    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(
        result.error.issues.some((issue) => issue.path[0] === 'endsAt'),
        true,
      );
    }
  });

  it('rejects malformed slugs and non-HTTPS external URLs', () => {
    const slugResult = createEventSchema.safeParse({
      ...validEvent,
      slug: 'Invalid slug!',
    });
    const urlResult = createEventSchema.safeParse({
      ...validEvent,
      externalUrl: 'http://example.org/register',
    });
    assert.equal(slugResult.success, false);
    assert.equal(urlResult.success, false);
  });

  it('requires a positive version and at least one update field', () => {
    const missingField = updateEventSchema.safeParse({ version: 1 });
    const invalidVersion = updateEventSchema.safeParse({ version: 0, title: 'Updated title' });
    const validUpdate = updateEventSchema.safeParse({ version: 2, title: 'Updated title' });

    assert.equal(missingField.success, false);
    assert.equal(invalidVersion.success, false);
    assert.equal(validUpdate.success, true);
  });

  it('rejects a partial update where end time precedes start time', () => {
    const result = updateEventSchema.safeParse({
      version: 1,
      startsAt: '2027-01-10T12:00:00+03:00',
      endsAt: '2027-01-10T10:00:00+03:00',
    });
    assert.equal(result.success, false);
  });

  it('validates event route IDs and slugs', () => {
    assert.equal(
      eventParamSchema.safeParse({ id: '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf' }).success,
      true,
    );
    assert.equal(eventParamSchema.safeParse({ id: 'not-a-uuid' }).success, false);
    assert.equal(eventParamSchema.safeParse({ slug: 'valid-event-slug' }).success, true);
    assert.equal(eventParamSchema.safeParse({ slug: 'invalid slug' }).success, false);
  });
});
