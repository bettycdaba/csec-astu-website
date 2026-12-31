import type { CreateEventInput, UpdateEventInput } from '../../validators/event.validators.js';
import { AppError } from '../../utils/errors.js';
import type {
  AdminEventView,
  EventMediaView,
  PublicEventView,
} from '../../types/events.js';
import type { EventRecord, EventStore } from './event.store.js';

function mediaView(event: EventRecord): EventMediaView | null {
  if (!event.image) {
    return null;
  }
  return {
    id: event.image.id,
    url: event.image.url,
    altText: event.image.altText,
    width: event.image.width,
    height: event.image.height,
  };
}

function publicView(event: EventRecord): PublicEventView {
  const snapshot = event.status === 'published' ? event.publishedData : null;

  return {
    id: event.id,
    title: typeof snapshot?.title === 'string' ? snapshot.title : event.title,
    slug: typeof snapshot?.slug === 'string' ? snapshot.slug : event.slug,
    description:
      typeof snapshot?.description === 'string' ? snapshot.description : event.description,
    startsAt: typeof snapshot?.startsAt === 'string'
      ? snapshot.startsAt
      : event.startsAt.toISOString(),
    endsAt: typeof snapshot?.endsAt === 'string'
      ? snapshot.endsAt
      : event.endsAt.toISOString(),
    location: typeof snapshot?.location === 'string' ? snapshot.location : event.location,
    eventStatus:
      snapshot?.eventStatus === 'scheduled' ||
      snapshot?.eventStatus === 'postponed' ||
      snapshot?.eventStatus === 'cancelled' ||
      snapshot?.eventStatus === 'completed'
        ? snapshot.eventStatus
        : event.eventStatus,
    externalUrl: typeof snapshot?.externalUrl === 'string'
      ? snapshot.externalUrl
      : snapshot?.externalUrl === null
        ? null
        : event.externalUrl,
    image: mediaView(event),
    isFeatured:
      typeof snapshot?.isFeatured === 'boolean' ? snapshot.isFeatured : event.isFeatured,
    displayOrder:
      typeof snapshot?.displayOrder === 'number' ? snapshot.displayOrder : event.displayOrder,
  };
}

function adminView(event: EventRecord): AdminEventView {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt.toISOString(),
    location: event.location,
    eventStatus: event.eventStatus,
    externalUrl: event.externalUrl,
    image: mediaView(event),
    isFeatured: event.isFeatured,
    displayOrder: event.displayOrder,
    status: event.status,
    publishedAt: event.publishedAt?.toISOString() ?? null,
    publishedBy: event.publishedBy,
    createdBy: event.createdBy,
    updatedBy: event.updatedBy,
    version: event.version,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export class EventService {
  constructor(
    private readonly store: EventStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listPublic(): Promise<PublicEventView[]> {
    const events = await this.store.listPublic();
    return events.map(publicView);
  }

  async getPublicBySlug(slug: string): Promise<PublicEventView | null> {
    const event = await this.store.getPublicBySlug(slug);
    return event ? publicView(event) : null;
  }

  async listAdmin(): Promise<AdminEventView[]> {
    const events = await this.store.listAdmin();
    return events.map(adminView);
  }

  async getAdminById(id: string): Promise<AdminEventView> {
    const event = await this.store.getAdminById(id);
    if (!event) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    return adminView(event);
  }

  async create(input: CreateEventInput, actorId: string): Promise<AdminEventView> {
    const result = await this.store.create(input, actorId, this.clock());
    if (result.kind === 'duplicate_slug') {
      throw new AppError(
        409,
        'EVENT_SLUG_EXISTS',
        'An event with this slug already exists.',
        { fieldErrors: { slug: ['Choose a unique event slug.'] } },
      );
    }
    return adminView(result.event);
  }

  async update(
    id: string,
    input: UpdateEventInput,
    actorId: string,
  ): Promise<AdminEventView> {
    const current = await this.store.getAdminById(id);
    if (!current) {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    const startsAt = input.startsAt ? new Date(input.startsAt) : current.startsAt;
    const endsAt = input.endsAt ? new Date(input.endsAt) : current.endsAt;
    if (endsAt.getTime() < startsAt.getTime()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'End time must not be earlier than start time.',
        { fieldErrors: { endsAt: ['End time must not be earlier than start time.'] } },
      );
    }

    const result = await this.store.update(id, input, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_EVENT',
        'This event changed after you opened it. Reload it before saving again.',
      );
    }
    if (result.kind === 'duplicate_slug') {
      throw new AppError(
        409,
        'EVENT_SLUG_EXISTS',
        'An event with this slug already exists.',
        { fieldErrors: { slug: ['Choose a unique event slug.'] } },
      );
    }
    return adminView(result.event);
  }

  async publish(id: string, actorId: string): Promise<AdminEventView> {
    const result = await this.store.publish(id, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(409, 'INVALID_EVENT_STATE', 'The event cannot be published.');
    }
    return adminView(result.event);
  }

  async hide(id: string, actorId: string): Promise<AdminEventView> {
    const result = await this.store.hide(id, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(409, 'INVALID_EVENT_STATE', 'The event cannot be hidden.');
    }
    return adminView(result.event);
  }

  async delete(id: string, actorId: string): Promise<void> {
    const result = await this.store.delete(id, actorId);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(
        409,
        'PUBLISHED_EVENT_DELETE',
        'Published events must be hidden before deletion.',
      );
    }
  }
}
