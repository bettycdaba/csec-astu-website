import type {
  AdminProjectView,
  ProjectView,
} from '../types/content';
import { requestAuthenticatedJson } from './authService';
import { uploadEventImage } from './eventService';

export type AdminProjectInput = {
  divisionId: string | null;
  title: string;
  slug: string;
  summary: string;
  problem: string | null;
  solution: string | null;
  process: string | null;
  outcomes: string | null;
  technologies: string[];
  demoUrl: string | null;
  repoUrl: string | null;
  coverId: string | null;
  mediaIds: string[];
  isFeatured: boolean;
  displayOrder: number;
};

type MediaResponse = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

type DivisionResponse = {
  id: string;
  name: string;
  slug: string;
};

type ProjectResponse = {
  id: string;
  divisionId: string | null;
  division: DivisionResponse | null;
  title: string;
  slug: string;
  summary: string;
  problem: string | null;
  solution: string | null;
  process: string | null;
  outcomes: string | null;
  technologies: string[];
  demoUrl: string | null;
  repoUrl: string | null;
  isFeatured: boolean;
  displayOrder: number;
  cover: MediaResponse | null;
  screenshots: MediaResponse[];
};

type AdminProjectResponse = ProjectResponse & {
  status: AdminProjectView['status'];
  publishedAt: string | null;
  outcomesVerified: boolean;
  version: number;
};

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';

function toMediaView(media: MediaResponse | null) {
  return media
    ? {
        id: media.id,
        url: media.url,
        alt_text: media.altText,
        width: media.width,
        height: media.height,
      }
    : null;
}

function toProjectView(project: ProjectResponse): ProjectView {
  return {
    id: project.id,
    division_id: project.divisionId,
    division: project.division ? { ...project.division } : null,
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    problem: project.problem,
    solution: project.solution,
    process: project.process,
    outcomes: project.outcomes,
    technologies: project.technologies,
    demo_url: project.demoUrl,
    repo_url: project.repoUrl,
    is_featured: project.isFeatured,
    display_order: project.displayOrder,
    cover: toMediaView(project.cover),
    screenshots: project.screenshots.flatMap((media) => {
      const view = toMediaView(media);
      return view ? [view] : [];
    }),
  };
}

function toAdminProjectView(project: AdminProjectResponse): AdminProjectView {
  return {
    ...toProjectView(project),
    status: project.status,
    published_at: project.publishedAt,
    outcomes_verified: project.outcomesVerified,
    version: project.version,
  };
}

async function fetchPublicJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Could not reach the projects service.');
  }
  if (!response.ok) {
    throw new Error(`The projects service returned HTTP ${response.status}.`);
  }
  return (await response.json()) as T;
}

export async function getPublicProjects(): Promise<ProjectView[]> {
  const data = await fetchPublicJson<{ projects: ProjectResponse[] }>('/projects');
  return data.projects.map(toProjectView);
}

export async function getPublicProject(slug: string): Promise<ProjectView | null> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}/projects/${encodeURIComponent(slug)}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Could not reach the projects service.');
  }
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`The projects service returned HTTP ${response.status}.`);
  }
  const data = (await response.json()) as { project: ProjectResponse };
  return toProjectView(data.project);
}

export async function listAdminProjects(): Promise<AdminProjectView[]> {
  const data = await requestAuthenticatedJson<{ projects: AdminProjectResponse[] }>(
    '/projects/admin/list',
  );
  return data.projects.map(toAdminProjectView);
}

export async function getAdminProject(id: string): Promise<AdminProjectView> {
  const data = await requestAuthenticatedJson<{ project: AdminProjectResponse }>(
    `/projects/admin/${encodeURIComponent(id)}`,
  );
  return toAdminProjectView(data.project);
}

export async function createAdminProject(input: AdminProjectInput): Promise<AdminProjectView> {
  const data = await requestAuthenticatedJson<{ project: AdminProjectResponse }>(
    '/projects/admin',
    { method: 'POST', body: input, includeCsrf: true },
  );
  return toAdminProjectView(data.project);
}

export async function updateAdminProject(
  id: string,
  input: AdminProjectInput,
  version: number,
): Promise<AdminProjectView> {
  const data = await requestAuthenticatedJson<{ project: AdminProjectResponse }>(
    `/projects/admin/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: { ...input, version }, includeCsrf: true },
  );
  return toAdminProjectView(data.project);
}

export async function publishAdminProject(
  id: string,
  outcomesVerified: boolean,
  version: number,
): Promise<AdminProjectView> {
  const data = await requestAuthenticatedJson<{ project: AdminProjectResponse }>(
    `/projects/admin/${encodeURIComponent(id)}/publish`,
    {
      method: 'POST',
      body: { outcomesVerified, version },
      includeCsrf: true,
    },
  );
  return toAdminProjectView(data.project);
}

export async function hideAdminProject(id: string, version: number): Promise<AdminProjectView> {
  const data = await requestAuthenticatedJson<{ project: AdminProjectResponse }>(
    `/projects/admin/${encodeURIComponent(id)}/hide`,
    { method: 'POST', body: { version }, includeCsrf: true },
  );
  return toAdminProjectView(data.project);
}

export async function deleteAdminProject(id: string, version: number): Promise<void> {
  await requestAuthenticatedJson<{ deleted: boolean }>(
    `/projects/admin/${encodeURIComponent(id)}`,
    { method: 'DELETE', body: { version }, includeCsrf: true },
  );
}

export async function uploadProjectImage(file: File, altText: string) {
  return uploadEventImage(file, altText);
}
