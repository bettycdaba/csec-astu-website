import type {
  CreateDivisionInput,
  UpdateDivisionInput,
} from '../../validators/division.validators.js';
import type {
  AdminDivisionView,
  DivisionMediaView,
  DivisionProjectView,
  PublicDivisionView,
} from '../../types/divisions.js';
import { AppError } from '../../utils/errors.js';
import type { DivisionRecord, DivisionStore } from './division.store.js';

function mediaViews(division: DivisionRecord): DivisionMediaView[] {
  return division.media.map((media) => ({ ...media }));
}

function projectViews(division: DivisionRecord): DivisionProjectView[] {
  return division.projects.map((project) => ({ ...project }));
}

function publicView(division: DivisionRecord): PublicDivisionView {
  const snapshot =
    division.status === 'published' ? division.publishedData : null;
  return {
    id: division.id,
    name: typeof snapshot?.name === 'string' ? snapshot.name : division.name,
    slug: typeof snapshot?.slug === 'string' ? snapshot.slug : division.slug,
    description:
      typeof snapshot?.description === 'string'
        ? snapshot.description
        : division.description,
    capabilities:
      Array.isArray(snapshot?.capabilities) &&
      snapshot.capabilities.every((item) => typeof item === 'string')
        ? snapshot.capabilities
        : division.capabilities,
    technologies:
      Array.isArray(snapshot?.technologies) &&
      snapshot.technologies.every((item) => typeof item === 'string')
        ? snapshot.technologies
        : division.technologies,
    activities:
      typeof snapshot?.activities === 'string'
        ? snapshot.activities
        : snapshot?.activities === null
          ? null
          : division.activities,
    displayOrder:
      typeof snapshot?.displayOrder === 'number'
        ? snapshot.displayOrder
        : division.displayOrder,
    media: mediaViews(division),
    projects: projectViews(division),
  };
}

function adminView(division: DivisionRecord): AdminDivisionView {
  return {
    ...publicView(division),
    name: division.name,
    slug: division.slug,
    description: division.description,
    capabilities: division.capabilities,
    technologies: division.technologies,
    activities: division.activities,
    displayOrder: division.displayOrder,
    media: mediaViews(division),
    status: division.status,
    publishedAt: division.publishedAt?.toISOString() ?? null,
    projectCount: division.projectCount,
    version: division.version,
    createdAt: division.createdAt.toISOString(),
    updatedAt: division.updatedAt.toISOString(),
  };
}

export class DivisionService {
  constructor(
    private readonly store: DivisionStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listPublic(): Promise<PublicDivisionView[]> {
    return (await this.store.listPublic())
      .map(publicView)
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
      );
  }

  async getPublicBySlug(slug: string): Promise<PublicDivisionView | null> {
    const division = await this.store.getPublicBySlug(slug);
    return division ? publicView(division) : null;
  }

  async listAdmin(): Promise<AdminDivisionView[]> {
    return (await this.store.listAdmin()).map(adminView);
  }

  async getAdminById(id: string): Promise<AdminDivisionView> {
    const division = await this.store.getAdminById(id);
    if (!division) {
      throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
    }
    return adminView(division);
  }

  async create(
    input: CreateDivisionInput,
    actorId: string,
  ): Promise<AdminDivisionView> {
    const result = await this.store.create(input, actorId, this.clock());
    if (result.kind === 'duplicate_identity') {
      throw this.duplicateIdentityError();
    }
    if (result.kind === 'invalid_media') {
      throw this.invalidMediaError();
    }
    return adminView(result.division);
  }

  async update(
    id: string,
    input: UpdateDivisionInput,
    actorId: string,
  ): Promise<AdminDivisionView> {
    const result = await this.store.update(id, input, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_DIVISION',
        'This division changed after you opened it. Reload it before saving again.',
      );
    }
    if (result.kind === 'duplicate_identity') {
      throw this.duplicateIdentityError();
    }
    if (result.kind === 'invalid_media') {
      throw this.invalidMediaError();
    }
    return adminView(result.division);
  }

  async publish(id: string, actorId: string, version: number): Promise<AdminDivisionView> {
    const result = await this.store.publish(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(
        409,
        'INVALID_DIVISION_STATE',
        'The division cannot be published.',
      );
    }
    if (result.kind === 'duplicate_identity') {
      throw this.duplicateIdentityError();
    }
    return adminView(result.division);
  }

  async hide(id: string, actorId: string, version: number): Promise<AdminDivisionView> {
    const result = await this.store.hide(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(
        409,
        'INVALID_DIVISION_STATE',
        'The division cannot be hidden.',
      );
    }
    return adminView(result.division);
  }

  async delete(id: string, actorId: string, version: number): Promise<void> {
    const result = await this.store.delete(id, actorId, version);
    if (result.kind === 'published') {
      throw new AppError(409, 'PUBLISHED_DIVISION_DELETE', 'Hide this division before deleting it.');
    }
    if (result.kind === 'not_found') {
      throw new AppError(404, 'DIVISION_NOT_FOUND', 'Division not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(
        409,
        'DIVISION_HAS_PROJECTS',
        "Reassign or remove this division's projects before deleting it.",
      );
    }
  }

  private duplicateIdentityError(): AppError {
    return new AppError(
      409,
      'DIVISION_NAME_OR_SLUG_EXISTS',
      'A division with this name or slug already exists.',
      {
        fieldErrors: {
          name: ['Choose a unique division name.'],
          slug: ['Choose a unique division slug.'],
        },
      },
    );
  }

  private invalidMediaError(): AppError {
    return new AppError(
      400,
      'INVALID_DIVISION_MEDIA',
      'One or more selected gallery images are no longer available.',
      {
        fieldErrors: { mediaIds: ['Remove unavailable images and try again.'] },
      },
    );
  }
}
