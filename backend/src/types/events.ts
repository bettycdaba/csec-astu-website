import type { ContentStatus, EventStatus } from '@prisma/client';

export type EventMediaView = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

export type PublicEventView = {
  id: string;
  title: string;
  slug: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location: string;
  eventStatus: EventStatus;
  externalUrl: string | null;
  image: EventMediaView | null;
  isFeatured: boolean;
  displayOrder: number;
};

export type AdminEventView = PublicEventView & {
  status: ContentStatus;
  publishedAt: string | null;
  publishedBy: string | null;
  createdBy: string;
  updatedBy: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};
