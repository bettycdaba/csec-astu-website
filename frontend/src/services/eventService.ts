import type { EventGroups, EventView } from '../types/content';

type PublicEventResponse = {
  id: string;
  title: string;
  slug: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location: string;
  eventStatus: EventView['event_status'];
  externalUrl: string | null;
  image: {
    id: string;
    url: string;
    altText: string;
    width: number;
    height: number;
  } | null;
  isFeatured: boolean;
  displayOrder: number;
};

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';
const RECENT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

function toEventView(event: PublicEventResponse): EventView {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description,
    starts_at: event.startsAt,
    ends_at: event.endsAt,
    location: event.location,
    event_status: event.eventStatus,
    external_url: event.externalUrl,
    image: event.image
      ? {
          id: event.image.id,
          url: event.image.url,
          alt_text: event.image.altText,
          width: event.image.width,
          height: event.image.height,
        }
      : null,
  };
}

export function groupPublicEvents(events: EventView[], now = Date.now()): EventGroups {
  const upcoming = events
    .filter((event) => new Date(event.ends_at).getTime() > now)
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  const past = events
    .filter((event) => new Date(event.ends_at).getTime() <= now)
    .sort((a, b) => new Date(b.ends_at).getTime() - new Date(a.ends_at).getTime());

  return {
    upcoming,
    recent: past.filter((event) => now - new Date(event.ends_at).getTime() <= RECENT_WINDOW_MS),
    archive: past.filter((event) => now - new Date(event.ends_at).getTime() > RECENT_WINDOW_MS),
  };
}

async function fetchJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Could not reach the events service.');
  }

  if (!response.ok) {
    throw new Error(`The events service returned HTTP ${response.status}.`);
  }

  return (await response.json()) as T;
}

export async function getPublicEvents(): Promise<EventGroups> {
  const data = await fetchJson<{ events: PublicEventResponse[] }>('/events');
  return groupPublicEvents(data.events.map(toEventView));
}

export async function getPublicEvent(slug: string): Promise<EventView | null> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}/events/${encodeURIComponent(slug)}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Could not reach the events service.');
  }

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`The events service returned HTTP ${response.status}.`);
  }

  const data = (await response.json()) as { event: PublicEventResponse };
  return toEventView(data.event);
}
