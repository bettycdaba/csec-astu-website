import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  contactDraftSchema,
  publicContactSchema,
  validateContactPublication,
} from '../src/validators/siteContent.validators.js';
import { AppError } from '../src/utils/errors.js';

const link = {
  id: '9c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18',
  label: 'Fixture',
  url: 'https://social.example.edu/a',
  displayOrder: 0,
  isVisible: true,
};
const draft = {
  email: null,
  location: null,
  isVerified: false,
  evidenceNote: null,
  socialLinks: [],
};

it('CT-01/03/04/05: incomplete drafts save, invalid emails and incomplete publications fail', () => {
  assert.ok(contactDraftSchema.safeParse(draft).success);
  for (const email of [
    'invalid',
    'placeholder@example.com',
    'user@example.org',
  ]) {
    assert.equal(
      contactDraftSchema.safeParse({ ...draft, email }).success,
      false,
    );
  }
  assert.throws(
    () => validateContactPublication(draft),
    (err: unknown) =>
      err instanceof AppError &&
      !!err.fieldErrors?.email &&
      !!err.fieldErrors.location &&
      !!err.fieldErrors.isVerified,
  );
});

it('CT-06/07: validate public profile URLs including credentials, local hosts and protocol tricks', () => {
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,test',
    'ftp://example.edu',
    'https://u:p@social.example.edu',
    'https://localhost',
    'http://127.1',
    'http://[::1]',
    'http://192.168.0.1',
    '//social.example.edu',
    'https://a.local',
    'https://example.com/test',
  ]) {
    assert.equal(
      contactDraftSchema.safeParse({
        ...draft,
        socialLinks: [{ ...link, url }],
      }).success,
      false,
      url,
    );
  }
  for (const url of [link.url, 'http://social.example.edu/profile']) {
    assert.ok(
      contactDraftSchema.safeParse({
        ...draft,
        socialLinks: [{ ...link, url }],
      }).success,
    );
  }
});

it('CT-08/09: reject duplicate social IDs, invalid positions and unexpected fields', () => {
  for (const socialLinks of [
    [link, { ...link, displayOrder: 1 }],
    [{ ...link, displayOrder: 2 }],
    [{ ...link, admin: true }],
  ]) {
    assert.equal(
      contactDraftSchema.safeParse({ ...draft, socialLinks }).success,
      false,
    );
  }
  assert.equal(
    contactDraftSchema.safeParse({ ...draft, key: 'home.hero' }).success,
    false,
  );
});

it('CT-10/12: only visible links must be complete at publication', () => {
  const ready = {
    ...draft,
    email: 'fixture@example.test',
    location: 'Test location',
    isVerified: true,
  };
  const incomplete = { ...link, label: '', url: '' };
  assert.doesNotThrow(() => validateContactPublication(ready));
  assert.doesNotThrow(() =>
    validateContactPublication({
      ...ready,
      socialLinks: [{ ...incomplete, isVisible: false }],
    }),
  );
  assert.throws(
    () => validateContactPublication({ ...ready, socialLinks: [incomplete] }),
    (err: unknown) =>
      err instanceof AppError &&
      !!err.fieldErrors?.['socialLinks.0.label'] &&
      !!err.fieldErrors['socialLinks.0.url'],
  );
});

it('CT-17/18: reject unexpected private fields and malformed published links', () => {
  const snapshot = {
    email: 'fixture@example.test',
    location: 'Test location',
    socialLinks: [],
  };
  assert.equal(
    publicContactSchema.safeParse({ ...snapshot, evidenceNote: 'private' })
      .success,
    false,
  );
  assert.equal(
    publicContactSchema.safeParse({ ...snapshot, socialLinks: [link] }).success,
    false,
  );
  assert.equal(
    publicContactSchema.safeParse({
      ...snapshot,
      socialLinks: [{ label: 'Test', url: 'javascript:alert(1)' }],
    }).success,
    false,
  );
});
