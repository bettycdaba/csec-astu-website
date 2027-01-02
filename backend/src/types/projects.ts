import type { ContentStatus } from '@prisma/client';

export type ProjectMediaView = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

export type ProjectDivisionView = {
  id: string;
  name: string;
  slug: string;
};

export type PublicProjectView = {
  id: string;
  divisionId: string | null;
  division: ProjectDivisionView | null;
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
  cover: ProjectMediaView | null;
  screenshots: ProjectMediaView[];
};

export type AdminProjectView = PublicProjectView & {
  status: ContentStatus;
  publishedAt: string | null;
  outcomesVerified: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};
