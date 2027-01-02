import { checkVersion } from '../../validators/contentLifecycle.validators.js';
import type {
  CreateTimelineInput,
  UpdateTimelineInput,
} from '../../validators/timeline.validators.js';
import type {
  AdminTimelineView,
  PublicTimelineView,
  TimelineMediaView,
} from '../../types/timeline.js';
import { AppError } from '../../utils/errors.js';
import type { TimelineRecord, TimelineStore } from './timeline.store.js';

function mediaView(media: TimelineMediaView | null): TimelineMediaView | null {
  return media ? { ...media } : null;
}

function dateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function publicView(entry: TimelineRecord): PublicTimelineView {
  const snapshot = entry.status === 'published' ? entry.publishedData : null;
  const date = snapshot?.exactDate;
  return {
    id: entry.id,
    year:
      typeof snapshot?.year === 'number' ? snapshot.year : entry.year,
    exactDate:
      typeof date === 'string'
        ? date
        : date === null
          ? null
          : dateOnly(entry.exactDate),
    title: typeof snapshot?.title === 'string' ? snapshot.title : entry.title,
    description:
      typeof snapshot?.description === 'string'
        ? snapshot.description
        : entry.description,
    image: mediaView(entry.image),
    displayOrder:
      typeof snapshot?.displayOrder === 'number'
        ? snapshot.displayOrder
        : entry.displayOrder,
  };
}

function adminView(entry: TimelineRecord): AdminTimelineView {
  return {
    id: entry.id,
    year: entry.year,
    exactDate: dateOnly(entry.exactDate),
    title: entry.title,
    description: entry.description,
    image: mediaView(entry.image),
    displayOrder: entry.displayOrder,
    status: entry.status,
    publishedAt: entry.publishedAt?.toISOString() ?? null,
    version: entry.version,
  };
}

function validateEntryForPublish(entry: TimelineRecord): void {
  const fieldErrors: Record<string, string[]> = {};
  if (!Number.isInteger(entry.year) || entry.year < 2000 || entry.year > 2100) {
    fieldErrors.year = ['Year must be between 2000 and 2100.'];
  }
  if (!entry.title.trim()) {
    fieldErrors.title = ['Title is required before publishing.'];
  }
  if (!entry.description.trim()) {
    fieldErrors.description = ['Description is required before publishing.'];
  }
  if (
    entry.exactDate &&
    entry.exactDate.getUTCFullYear() !== entry.year
  ) {
    fieldErrors.exactDate = ['The exact date must fall within the selected year.'];
  }
  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Complete the required timeline fields before publishing.',
      { fieldErrors },
    );
  }
}

export class TimelineService {
  constructor(
    private readonly store: TimelineStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listPublic(): Promise<PublicTimelineView[]> {
    return (await this.store.listPublic())
      .map(publicView)
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder ||
          a.year - b.year ||
          a.title.localeCompare(b.title),
      );
  }

  async listAdmin(): Promise<AdminTimelineView[]> {
    return (await this.store.listAdmin()).map(adminView);
  }

  async getAdminById(id: string): Promise<AdminTimelineView> {
    const entry = await this.store.getAdminById(id);
    if (!entry) {
      throw new AppError(404, 'TIMELINE_ENTRY_NOT_FOUND', 'Timeline entry not found.');
    }
    return adminView(entry);
  }

  async create(input: CreateTimelineInput, actorId: string): Promise<AdminTimelineView> {
    const result = await this.store.create(input, actorId, this.clock());
    if (result.kind === 'invalid_image') {
      throw this.invalidImageError();
    }
    return adminView(result.entry);
  }

  async update(
    id: string,
    input: UpdateTimelineInput,
    actorId: string,
  ): Promise<AdminTimelineView> {
    const current = await this.store.getAdminById(id);
    if (!current) {
      throw new AppError(404, 'TIMELINE_ENTRY_NOT_FOUND', 'Timeline entry not found.');
    }
    if (current.version !== input.version) {
      throw this.staleEntryError();
    }
    const year = input.year ?? current.year;
    const exactDate =
      input.exactDate === undefined
        ? current.exactDate
        : input.exactDate === null
          ? null
          : new Date(`${input.exactDate}T00:00:00.000Z`);
    if (exactDate && exactDate.getUTCFullYear() !== year) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'The exact date must fall within the selected year.',
        { fieldErrors: { exactDate: ['The exact date must fall within the selected year.'] } },
      );
    }
    const result = await this.store.update(id, input, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'TIMELINE_ENTRY_NOT_FOUND', 'Timeline entry not found.');
    }
    if (result.kind === 'stale') {
      throw this.staleEntryError();
    }
    if (result.kind === 'invalid_image') {
      throw this.invalidImageError();
    }
    return adminView(result.entry);
  }

  async publish(id: string, actorId: string, version: number): Promise<AdminTimelineView> {
    const current = await this.store.getAdminById(id);
    if (!current) {
      throw new AppError(404, 'TIMELINE_ENTRY_NOT_FOUND', 'Timeline entry not found.');
    }
    checkVersion(current.version, version);
    validateEntryForPublish(current);
    const result = await this.store.publish(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'TIMELINE_ENTRY_NOT_FOUND', 'Timeline entry not found.');
    }
    return adminView(result.entry);
  }

  async hide(id: string, actorId: string, version: number): Promise<AdminTimelineView> {
    const result = await this.store.hide(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'TIMELINE_ENTRY_NOT_FOUND', 'Timeline entry not found.');
    }
    return adminView(result.entry);
  }

  private invalidImageError(): AppError {
    return new AppError(
      400,
      'INVALID_TIMELINE_IMAGE',
      'The selected timeline image is no longer available.',
      { fieldErrors: { imageId: ['Choose an available image or none.'] } },
    );
  }

  private staleEntryError(): AppError {
    return new AppError(
      409,
      'STALE_TIMELINE_ENTRY',
      'This timeline entry changed after you opened it. Reload it before saving again.',
    );
  }
}
