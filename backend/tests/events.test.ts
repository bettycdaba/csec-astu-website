import { checkVersion, conditionalWriteFailure } from '../src/validators/contentLifecycle.validators.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createEventSchema,
  eventParamSchema,
  updateEventSchema,
} from '../src/validators/event.validators.js';
import { EventService } from '../src/services/events/event.service.js';
import type {
  EventCreateResult,
  EventLifecycleResult,
  EventRecord,
  EventStore,
  EventUpdateResult,
} from '../src/services/events/event.store.js';
import { groupPublicEvents } from '../../frontend/src/services/eventService.js';
import type { EventView } from '../../frontend/src/types/content.js';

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

class InMemoryEventStore implements EventStore {
  public events = new Map<string, EventRecord>();

  seed(event: EventRecord): void {
    this.events.set(event.id, { ...event });
  }

  async listPublic(): Promise<EventRecord[]> {
    return Array.from(this.events.values()).filter((event) => event.status === 'published');
  }

  async getPublicBySlug(slug: string): Promise<EventRecord | null> {
    const event = Array.from(this.events.values()).find(
      (item) => item.publishedData?.slug === slug && item.status === 'published',
    );
    return event ? { ...event } : null;
  }

  async listAdmin(): Promise<EventRecord[]> {
    return Array.from(this.events.values()).map((event) => ({ ...event }));
  }

  async getAdminById(id: string): Promise<EventRecord | null> {
    const event = this.events.get(id);
    return event ? { ...event } : null;
  }

  async create(input, actorId, now): Promise<EventCreateResult> {
    if (Array.from(this.events.values()).some((event) => (event.slug === input.slug || (event.status === 'published' && event.publishedData?.slug === input.slug)))) {
      return { kind: 'duplicate_slug' };
    }
    const event: EventRecord = {
      id: '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      title: input.title,
      slug: input.slug,
      description: input.description,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      location: input.location,
      eventStatus: input.eventStatus,
      externalUrl: input.externalUrl ?? null,
      imageId: input.imageId ?? null,
      image: null,
      isFeatured: input.isFeatured,
      displayOrder: input.displayOrder,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      publishedBy: null,
      createdBy: actorId,
      updatedBy: actorId,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.events.set(event.id, event);
    return { kind: 'created', event: { ...event } };
  }

  async update(id, input, actorId, now): Promise<EventUpdateResult> {
    const current = this.events.get(id);
    if (!current) {
      return { kind: 'not_found' };
    }
    if (current.version !== input.version) {
      return { kind: 'stale' };
    }
    if (
      input.slug &&
      Array.from(this.events.values()).some(
        (event) => event.id !== id && (event.slug === input.slug || (event.status === 'published' && event.publishedData?.slug === input.slug)),
      )
    ) {
      return { kind: 'duplicate_slug' };
    }
    const updated: EventRecord = {
      ...current,
      title: input.title ?? current.title,
      slug: input.slug ?? current.slug,
      description: input.description ?? current.description,
      startsAt: input.startsAt ? new Date(input.startsAt) : current.startsAt,
      endsAt: input.endsAt ? new Date(input.endsAt) : current.endsAt,
      location: input.location ?? current.location,
      eventStatus: input.eventStatus ?? current.eventStatus,
      externalUrl: input.externalUrl !== undefined ? input.externalUrl : current.externalUrl,
      imageId: input.imageId !== undefined ? input.imageId : current.imageId,
      isFeatured: input.isFeatured ?? current.isFeatured,
      displayOrder: input.displayOrder ?? current.displayOrder,
      updatedBy: actorId,
      updatedAt: now,
      version: current.version + 1,
    };
    this.events.set(id, updated);
    return { kind: 'updated', event: { ...updated } };
  }

  async publish(id, actorId, now, version: number): Promise<EventLifecycleResult> {
    const current = this.events.get(id);
    if (!current) {
      return { kind: 'not_found' };
    }
    checkVersion(current.version, version);
    const updated: EventRecord = {
      ...current,
      status: 'published',
      publishedData: {
        title: current.title,
        slug: current.slug,
        description: current.description,
        startsAt: current.startsAt.toISOString(),
        endsAt: current.endsAt.toISOString(),
        location: current.location,
        eventStatus: current.eventStatus,
        externalUrl: current.externalUrl,
        imageId: current.imageId,
        isFeatured: current.isFeatured,
        displayOrder: current.displayOrder,
      },
      publishedAt: now,
      publishedBy: actorId,
      updatedBy: actorId,
      updatedAt: now,
      version: current.version + 1,
    };
    this.events.set(id, updated);
    return { kind: 'updated', event: { ...updated } };
  }

  async hide(id, actorId, now, version: number): Promise<EventLifecycleResult> {
    const current = this.events.get(id);
    if (!current) {
      return { kind: 'not_found' };
    }
    checkVersion(current.version, version);
    const updated: EventRecord = {
      ...current,
      status: 'hidden',
      updatedBy: actorId,
      updatedAt: now,
      version: current.version + 1,
    };
    this.events.set(id, updated);
    return { kind: 'updated', event: { ...updated } };
  }

  async delete(id, _actorId, version: number): Promise<EventLifecycleResult> {
    const current = this.events.get(id);
    if (!current) {
      return { kind: 'not_found' };
    }
    checkVersion(current.version, version);
    if (current.status === 'published') {
      return { kind: 'cannot_delete' };
    }
    this.events.delete(id);
    return { kind: 'updated', event: { ...current } };
  }
}

function eventRecord(overrides: Partial<EventRecord> = {}): EventRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
    title: 'Placeholder event',
    slug: 'placeholder-event',
    description: 'A clearly labelled placeholder event description.',
    startsAt: new Date('2027-01-10T10:00:00.000Z'),
    endsAt: new Date('2027-01-10T12:00:00.000Z'),
    location: 'Placeholder location',
    eventStatus: 'scheduled',
    externalUrl: null,
    imageId: null,
    image: null,
    isFeatured: false,
    displayOrder: 0,
    status: 'draft',
    publishedData: null,
    publishedAt: null,
    publishedBy: null,
    createdBy: '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18',
    updatedBy: '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18',
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function eventView(slug: string, startsAt: string, endsAt: string): EventView {
  return {
    id: slug,
    title: `Placeholder ${slug}`,
    slug,
    description: 'A clearly labelled placeholder event description.',
    starts_at: startsAt,
    ends_at: endsAt,
    location: 'Placeholder location',
    event_status: 'scheduled',
    external_url: null,
    image: null,
  };
}

describe('Phase 3 event persistence service', () => {
  it('returns only published events and excludes admin fields from public views', async () => {
    const store = new InMemoryEventStore();
    const live = eventRecord({ slug: 'published-event' });
    store.seed(live);
    await store.publish(live.id, live.createdBy, new Date(), 1);
    store.seed(eventRecord({ id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf', slug: 'draft-event' }));
    store.seed(
      eventRecord({
        id: '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        slug: 'hidden-event',
        status: 'hidden',
      }),
    );
    const service = new EventService(store);

    const events = await service.listPublic();
    assert.deepEqual(events.map((event) => event.slug), ['published-event']);
    assert.equal('status' in (events[0] ?? {}), false);
    assert.equal('version' in (events[0] ?? {}), false);
    assert.equal('createdBy' in (events[0] ?? {}), false);
    assert.equal(await service.getPublicBySlug('draft-event'), null);
    assert.equal(await service.getPublicBySlug('hidden-event'), null);
  });

  it('groups and sorts upcoming, recent, and archived events at the date boundaries', () => {
    const now = Date.parse('2027-01-10T12:00:00.000Z');
    const groups = groupPublicEvents(
      [
        eventView('later', '2027-01-12T12:00:00.000Z', '2027-01-12T13:00:00.000Z'),
        eventView('sooner', '2027-01-11T12:00:00.000Z', '2027-01-11T13:00:00.000Z'),
        eventView('at-cutoff', '2026-10-12T12:00:00.000Z', '2026-10-12T12:00:00.000Z'),
        eventView('recent', '2027-01-09T10:00:00.000Z', '2027-01-09T11:00:00.000Z'),
        eventView('archive', '2026-10-12T11:59:59.999Z', '2026-10-12T11:59:59.999Z'),
      ],
      now,
    );

    assert.deepEqual(groups.upcoming.map((event) => event.slug), ['sooner', 'later']);
    assert.deepEqual(groups.recent.map((event) => event.slug), ['recent', 'at-cutoff']);
    assert.deepEqual(groups.archive.map((event) => event.slug), ['archive']);
  });

  it('keeps a published event public while saving an unpublished draft edit', async () => {
    const store = new InMemoryEventStore();
    const published = eventRecord({ status: 'published' });
    store.seed(published);
    const service = new EventService(store, () => new Date('2027-01-02T00:00:00.000Z'));

    await service.publish(published.id, published.createdBy, 1);
    const editedEvent = await service.update(
      published.id,
      {
        version: 2,
        title: 'Unpublished edit',
      },
      published.updatedBy,
    );

    const publicEvent = await service.getPublicBySlug(published.slug);
    assert.equal(editedEvent.title, 'Unpublished edit');
    assert.equal(publicEvent?.title, 'Placeholder event');
  });

  it('rejects stale saves', async () => {
    const store = new InMemoryEventStore();
    store.seed(eventRecord());
    const service = new EventService(store);

    await assert.rejects(
      service.update(
        '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        { version: 99, title: 'Stale edit' },
        '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18',
      ),
      (error: unknown) => error instanceof Error && error.name === 'AppError',
    );
  });

  it('prevents duplicate slugs and deletion of published events', async () => {
    const store = new InMemoryEventStore();
    store.seed(eventRecord({ slug: 'existing-event' }));
    store.seed(eventRecord({ id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf', slug: 'published-event', status: 'published' }));
    const service = new EventService(store);

    await assert.rejects(
      service.create(
        {
          ...validEvent,
          slug: 'existing-event',
        },
        '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18',
      ),
      (error: unknown) => error instanceof Error && error.name === 'AppError',
    );
    await assert.rejects(
      service.delete(
        '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18', 1),
      (error: unknown) => error instanceof Error && error.name === 'AppError',
    );
  });
});

it('keeps the old URL until republication, reserves both slugs and hides both URLs', async () => {
  const store = new InMemoryEventStore();
  const service = new EventService(store);
  const item = eventRecord({});
  store.seed(item);
  const live = await service.publish(item.id, item.createdBy, 1);
  const draft = await service.update(item.id, {
    version: live.version, slug: 'updated-event', title: 'Unpublished title',
  }, item.createdBy);
  assert.equal((await service.getPublicBySlug(item.slug))?.title, item.title);
  assert.equal(await service.getPublicBySlug(draft.slug), null);
  for (const slug of [item.slug, draft.slug]) {
    await assert.rejects(service.create(createEventSchema.parse({ ...validEvent, slug }), item.createdBy),
      { statusCode: 409 });
  }
  await service.publish(item.id, item.createdBy, 3);
  assert.equal(await service.getPublicBySlug(item.slug), null);
  assert.equal((await service.getPublicBySlug(draft.slug))?.title, draft.title);
  await service.hide(item.id, item.createdBy, 4);
  assert.equal(await service.getPublicBySlug(draft.slug), null);
  assert.equal(await service.getPublicBySlug(item.slug), null);
});

it('never falls back to editable fields for missing or malformed event snapshots', async () => {
  const store = new InMemoryEventStore();
  const service = new EventService(store);
  for (const publishedData of [null, {slug: 'broken', title: 'Incomplete'}]) {
    store.seed(eventRecord({ status: 'published', slug: 'broken', publishedData }));
    assert.deepEqual(await service.listPublic(), []);
    assert.equal(await service.getPublicBySlug('broken'), null);
  }
});

it('rejects stale lifecycle actions without changing the winning edit', async () => {
  const store = new InMemoryEventStore();
  const item = eventRecord({});
  store.seed(item);
  const service = new EventService(store);
  const results = await Promise.allSettled(['First edit', 'Second edit'].map(title =>
    service.update(item.id, { version: 1, title }, item.createdBy)));
  const winners = results.filter(result => result.status === 'fulfilled');
  assert.equal(winners.length, 1);
  const loser = results.find(result => result.status === 'rejected');
  assert.equal(loser?.reason.statusCode, 409);
  const winner = winners[0].value;
  assert.equal(winner.version, 2);
  for (const action of ['publish', 'hide', 'delete'] as const) {
    await assert.rejects(service[action](item.id, item.createdBy, 1), { statusCode: 409 });
    await assert.rejects(service[action]('missing', item.createdBy, 1), { statusCode: 404 });
  }
  assert.deepEqual(await service.getAdminById(item.id), winner);
});

it('maps conditional write misses to 409 and propagates unrelated failures', () => {
  assert.throws(() => conditionalWriteFailure({code: 'P2025'}), { statusCode: 409 });
  const failure = new Error('Other database failure');
  assert.throws(() => conditionalWriteFailure(failure), (error) => error === failure);
});

it('allows the same owner and rejects another draft claiming a published URL', async () => {
  const store = new InMemoryEventStore();
  const service = new EventService(store);
  const item = eventRecord({});
  const other = eventRecord({ id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf', slug: 'other-event' });
  store.seed(item);
  store.seed(other);
  await service.publish(item.id, item.createdBy, 1);
  await service.update(item.id, {version: 2, slug: item.slug}, item.createdBy);
  await service.update(item.id, {version: 3, slug: 'new-slug'}, item.createdBy);
  await assert.rejects(service.update(other.id, {version: 1, slug: item.slug}, other.createdBy), {statusCode: 409});
  await service.publish(item.id, item.createdBy, 4);
  const released = await service.update(other.id, {version: 1, slug: item.slug}, other.createdBy);
  assert.equal(released.slug, item.slug);
});
