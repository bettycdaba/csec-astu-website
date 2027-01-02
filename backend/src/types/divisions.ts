import type { ContentStatus } from '@prisma/client';

export type DivisionMediaView = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

export type DivisionProjectView = {
  id: string;
  title: string;
  slug: string;
  summary: string;
};

export type PublicDivisionView = {
  id: string;
  name: string;
  slug: string;
  description: string;
  capabilities: string[];
  technologies: string[];
  activities: string | null;
  displayOrder: number;
  media: DivisionMediaView[];
  projects: DivisionProjectView[];
};

export type AdminDivisionView = PublicDivisionView & {
  status: ContentStatus;
  publishedAt: string | null;
  projectCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
};
