import type {
  CreateProjectInput,
  PublishProjectInput,
  UpdateProjectInput,
} from '../../validators/project.validators.js';
import type {
  AdminProjectView,
  ProjectDivisionView,
  ProjectMediaView,
  PublicProjectView,
} from '../../types/projects.js';
import { AppError } from '../../utils/errors.js';
import type { ProjectRecord, ProjectStore } from './project.store.js';

function mediaView(media: ProjectMediaView | null): ProjectMediaView | null {
  return media ? { ...media } : null;
}

function publicView(project: ProjectRecord): PublicProjectView {
  const snapshot = project.status === 'published' ? project.publishedData : null;
  const divisionId =
    typeof snapshot?.divisionId === 'string'
      ? snapshot.divisionId
      : snapshot?.divisionId === null
        ? null
        : project.divisionId;
  const outcomesVerified = snapshot?.outcomesVerified === true;

  return {
    id: project.id,
    divisionId: divisionId && project.division?.id === divisionId ? divisionId : null,
    division:
      divisionId && project.division?.id === divisionId
        ? ({ ...project.division } satisfies ProjectDivisionView)
        : null,
    title: typeof snapshot?.title === 'string' ? snapshot.title : project.title,
    slug: typeof snapshot?.slug === 'string' ? snapshot.slug : project.slug,
    summary: typeof snapshot?.summary === 'string' ? snapshot.summary : project.summary,
    problem:
      typeof snapshot?.problem === 'string'
        ? snapshot.problem
        : snapshot?.problem === null
          ? null
          : project.problem,
    solution:
      typeof snapshot?.solution === 'string'
        ? snapshot.solution
        : snapshot?.solution === null
          ? null
          : project.solution,
    process:
      typeof snapshot?.process === 'string'
        ? snapshot.process
        : snapshot?.process === null
          ? null
          : project.process,
    outcomes:
      outcomesVerified && typeof snapshot?.outcomes === 'string'
        ? snapshot.outcomes
        : null,
    technologies:
      Array.isArray(snapshot?.technologies) &&
      snapshot.technologies.every((item) => typeof item === 'string')
        ? snapshot.technologies
        : project.technologies,
    demoUrl:
      typeof snapshot?.demoUrl === 'string'
        ? snapshot.demoUrl
        : snapshot?.demoUrl === null
          ? null
          : project.demoUrl,
    repoUrl:
      typeof snapshot?.repoUrl === 'string'
        ? snapshot.repoUrl
        : snapshot?.repoUrl === null
          ? null
          : project.repoUrl,
    isFeatured:
      typeof snapshot?.isFeatured === 'boolean'
        ? snapshot.isFeatured
        : project.isFeatured,
    displayOrder:
      typeof snapshot?.displayOrder === 'number'
        ? snapshot.displayOrder
        : project.displayOrder,
    cover: mediaView(project.cover),
    screenshots: project.screenshots.map((item) => ({ ...item })),
  };
}

function adminView(project: ProjectRecord): AdminProjectView {
  const view = publicView(project);
  const snapshot = project.publishedData;
  return {
    ...view,
    divisionId: project.divisionId,
    division: project.division ? { ...project.division } : null,
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    problem: project.problem,
    solution: project.solution,
    process: project.process,
    outcomes: project.outcomes,
    technologies: project.technologies,
    demoUrl: project.demoUrl,
    repoUrl: project.repoUrl,
    isFeatured: project.isFeatured,
    displayOrder: project.displayOrder,
    cover: mediaView(project.cover),
    screenshots: project.screenshots.map((item) => ({ ...item })),
    status: project.status,
    publishedAt: project.publishedAt?.toISOString() ?? null,
    outcomesVerified:
      snapshot?.outcomesVerified === true &&
      snapshot.outcomes === project.outcomes,
    version: project.version,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export class ProjectService {
  constructor(
    private readonly store: ProjectStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listPublic(): Promise<PublicProjectView[]> {
    return (await this.store.listPublic())
      .map(publicView)
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) {
          return a.isFeatured ? -1 : 1;
        }
        return a.displayOrder - b.displayOrder || a.title.localeCompare(b.title);
      });
  }

  async getPublicBySlug(slug: string): Promise<PublicProjectView | null> {
    const project = await this.store.getPublicBySlug(slug);
    return project ? publicView(project) : null;
  }

  async listAdmin(): Promise<AdminProjectView[]> {
    return (await this.store.listAdmin()).map(adminView);
  }

  async getAdminById(id: string): Promise<AdminProjectView> {
    const project = await this.store.getAdminById(id);
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    return adminView(project);
  }

  async create(input: CreateProjectInput, actorId: string): Promise<AdminProjectView> {
    const result = await this.store.create(input, actorId, this.clock());
    if (result.kind === 'duplicate_slug') {
      throw this.duplicateSlugError();
    }
    if (result.kind === 'invalid_division') {
      throw this.invalidDivisionError();
    }
    if (result.kind === 'invalid_media') {
      throw this.invalidMediaError();
    }
    return adminView(result.project);
  }

  async update(
    id: string,
    input: UpdateProjectInput,
    actorId: string,
  ): Promise<AdminProjectView> {
    const result = await this.store.update(id, input, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_PROJECT',
        'This project changed after you opened it. Reload it before saving again.',
      );
    }
    if (result.kind === 'duplicate_slug') {
      throw this.duplicateSlugError();
    }
    if (result.kind === 'invalid_division') {
      throw this.invalidDivisionError();
    }
    if (result.kind === 'invalid_media') {
      throw this.invalidMediaError();
    }
    return adminView(result.project);
  }

  async publish(
    id: string,
    input: PublishProjectInput,
    actorId: string,
    version: number,
  ): Promise<AdminProjectView> {
    const result = await this.store.publish(id, input, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    if (result.kind === 'duplicate_slug') {
      throw this.duplicateSlugError();
    }
    return adminView(result.project);
  }

  async hide(id: string, actorId: string, version: number): Promise<AdminProjectView> {
    const result = await this.store.hide(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(409, 'INVALID_PROJECT_STATE', 'The project cannot be hidden.');
    }
    return adminView(result.project);
  }

  async delete(id: string, actorId: string, version: number): Promise<void> {
    const result = await this.store.delete(id, actorId, version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }
    if (result.kind === 'cannot_delete') {
      throw new AppError(
        409,
        'PUBLISHED_PROJECT_DELETE',
        'Hide a published project before deleting it.',
      );
    }
  }

  private duplicateSlugError(): AppError {
    return new AppError(
      409,
      'PROJECT_SLUG_EXISTS',
      'A project with this slug already exists.',
      { fieldErrors: { slug: ['Choose a unique project slug.'] } },
    );
  }

  private invalidDivisionError(): AppError {
    return new AppError(
      400,
      'INVALID_PROJECT_DIVISION',
      'The selected division is no longer available.',
      { fieldErrors: { divisionId: ['Choose an existing division or none.'] } },
    );
  }

  private invalidMediaError(): AppError {
    return new AppError(
      400,
      'INVALID_PROJECT_MEDIA',
      'One or more selected project images are no longer available.',
      { fieldErrors: { mediaIds: ['Remove unavailable images and try again.'] } },
    );
  }
}
