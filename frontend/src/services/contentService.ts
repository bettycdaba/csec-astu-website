import {
  achievements,
  divisionMedia,
  divisions,
  events,
  mediaAssets,
  projectMedia,
  projects,
  siteContent,
  timelineEntries,
} from '../data/placeholders';
import type {
  AboutView,
  AchievementView,
  ContactView,
  Division,
  DivisionSummary,
  DivisionView,
  EventGroups,
  EventRecord,
  EventView,
  HomeView,
  JsonValue,
  MediaAsset,
  PartnerView,
  PartnershipInterest,
  PartnershipOffer,
  Project,
  ProjectView,
  SiteContent,
  StatisticView,
  TimelineView,
} from '../types/content';

/** The only data access layer. Replace these reads with the public API later. */

const RECENT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

const partnerOffers: { interest: PartnershipInterest; key: string }[] = [
  { interest: 'sponsorship', key: 'partner.sponsorship' },
  { interest: 'workshop', key: 'partner.workshop' },
  { interest: 'mentorship', key: 'partner.mentorship' },
  { interest: 'collaboration', key: 'partner.collaboration' },
  { interest: 'internship', key: 'partner.internship' },
  { interest: 'recruitment', key: 'partner.recruitment' },
];

function readString(value: JsonValue | undefined): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function publishedByKey(key: string): SiteContent | undefined {
  return siteContent.find((item) => item.key === key && item.status === 'published');
}

function mediaById(id: string | null): MediaAsset | null {
  if (!id) {
    return null;
  }
  return mediaAssets.find((item) => item.id === id) ?? null;
}

function publishedDivisions(): Division[] {
  return divisions
    .filter((item) => item.status === 'published')
    .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name));
}

function divisionSummary(division: Division): DivisionSummary {
  return {
    id: division.id,
    name: division.name,
    slug: division.slug,
    description: division.description,
    capabilities: division.capabilities,
  };
}

function toProjectView(project: Project): ProjectView {
  const division = publishedDivisions().find((item) => item.id === project.division_id) ?? null;
  const screenshots = projectMedia
    .filter((item) => item.project_id === project.id)
    .sort((a, b) => a.display_order - b.display_order)
    .flatMap((item) => {
      const media = mediaById(item.media_id);
      return media ? [media] : [];
    });
  return {
    id: project.id,
    division_id: project.division_id,
    division: division
      ? { id: division.id, name: division.name, slug: division.slug }
      : null,
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    problem: project.problem,
    solution: project.solution,
    process: project.process,
    outcomes: project.outcomes,
    technologies: project.technologies,
    demo_url: project.demo_url,
    repo_url: project.repo_url,
    is_featured: project.is_featured,
    display_order: project.display_order,
    cover: mediaById(project.cover_id),
    screenshots,
  };
}

function publishedProjects(): ProjectView[] {
  return projects
    .filter((item) => item.status === 'published')
    .sort((a, b) => {
      if (a.is_featured !== b.is_featured) {
        return a.is_featured ? -1 : 1;
      }
      return a.display_order - b.display_order || a.title.localeCompare(b.title);
    })
    .map(toProjectView);
}

function toEventView(event: EventRecord): EventView {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    location: event.location,
    event_status: event.event_status,
    external_url: event.external_url,
    image: mediaById(event.image_id),
  };
}

/** Upcoming has not ended. Recent ended within 90 days. Archive is older. */
function groupEvents(records: EventRecord[], now: number): EventGroups {
  const published = records
    .filter((item) => item.status === 'published')
    .map(toEventView);
  const upcoming = published
    .filter((item) => new Date(item.ends_at).getTime() > now)
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  const past = published
    .filter((item) => new Date(item.ends_at).getTime() <= now)
    .sort((a, b) => new Date(b.ends_at).getTime() - new Date(a.ends_at).getTime());
  return {
    upcoming,
    recent: past.filter((item) => now - new Date(item.ends_at).getTime() <= RECENT_WINDOW_MS),
    archive: past.filter((item) => now - new Date(item.ends_at).getTime() > RECENT_WINDOW_MS),
  };
}

function statistics(): StatisticView[] {
  return siteContent.flatMap((item) => {
    if (!item.is_statistic || item.status !== 'published') {
      return [];
    }
    const label = readString(item.value.label);
    const figure = readString(item.value.figure);
    if (!label || !figure) {
      return [];
    }
    const isPlaceholder = label.startsWith('[Placeholder]');
    if (!item.is_verified && !(import.meta.env.DEV && isPlaceholder)) {
      return [];
    }
    return [{ id: item.id, key: item.key, label, figure, as_of: item.as_of, is_placeholder: !item.is_verified }];
  });
}

function achievementViews(): AchievementView[] {
  return achievements
    .filter(
      (item) =>
        item.status === 'published' &&
        (item.is_verified || (import.meta.env.DEV && item.title.startsWith('[Placeholder]'))),
    )
    .sort((a, b) => a.display_order - b.display_order)
    .slice(0, 3)
    .map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      year: item.year,
      evidence: item.evidence,
      is_placeholder: !item.is_verified,
    }));
}

function timeline(): TimelineView[] {
  return timelineEntries
    .filter((item) => item.status === 'published')
    .sort((a, b) => a.display_order - b.display_order)
    .map((item) => ({
      id: item.id,
      year: item.year,
      exact_date: item.exact_date,
      title: item.title,
      description: item.description,
      image: mediaById(item.image_id),
      display_order: item.display_order,
    }));
}

function textContent(key: string, field: string): string | null {
  const content = publishedByKey(key);
  return content ? readString(content.value[field]) : null;
}

function partnershipOffers(): PartnershipOffer[] {
  return partnerOffers.flatMap(({ interest, key }) => {
    const content = publishedByKey(key);
    if (!content || content.value.interest !== interest) {
      return [];
    }
    const title = readString(content.value.title);
    const description = readString(content.value.description);
    if (!title || !description) {
      return [];
    }
    return [{ interest, title, description }];
  });
}

function socialLinks(value: JsonValue | undefined): { label: string; url: string }[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return [];
    }
    const label = readString(item.label);
    const url = readString(item.url);
    if (!label || !url) {
      return [];
    }
    return [{ label, url }];
  });
}

export async function getHome(): Promise<HomeView> {
  const grouped = groupEvents(events, Date.now());
  return {
    heading: textContent('home.hero', 'heading'),
    introduction: textContent('home.hero', 'introduction'),
    statistics: statistics(),
    history: textContent('home.history', 'summary'),
    achievements: achievementViews(),
    projects: publishedProjects().slice(0, 3),
    divisions: publishedDivisions().map(divisionSummary),
    events: grouped.upcoming.slice(0, 3),
    partnership: textContent('home.partnership', 'summary'),
  };
}

export async function getAbout(): Promise<AboutView> {
  return {
    introduction: textContent('about.introduction', 'text'),
    mission: textContent('about.mission', 'text'),
    vision: textContent('about.vision', 'text'),
    timeline: timeline(),
  };
}

export async function getDivisions(): Promise<DivisionSummary[]> {
  return publishedDivisions().map(divisionSummary);
}

export async function getDivision(slug: string): Promise<DivisionView | null> {
  const division = publishedDivisions().find((item) => item.slug === slug);
  if (!division) {
    return null;
  }
  const media = divisionMedia
    .filter((item) => item.division_id === division.id)
    .sort((a, b) => a.display_order - b.display_order)
    .flatMap((item) => {
      const asset = mediaById(item.media_id);
      return asset ? [asset] : [];
    });
  return {
    ...divisionSummary(division),
    technologies: division.technologies,
    activities: division.activities,
    media,
    projects: publishedProjects().filter((item) => item.division_id === division.id),
  };
}

export async function getProjects(): Promise<ProjectView[]> {
  return publishedProjects();
}

export async function getProject(slug: string): Promise<ProjectView | null> {
  return publishedProjects().find((item) => item.slug === slug) ?? null;
}

export async function getEvents(): Promise<EventGroups> {
  return groupEvents(events, Date.now());
}

export async function getEvent(slug: string): Promise<EventView | null> {
  const event = events.find((item) => item.slug === slug && item.status === 'published');
  return event ? toEventView(event) : null;
}

export async function getPartner(): Promise<PartnerView> {
  return {
    introduction: textContent('partner.introduction', 'text'),
    offers: partnershipOffers(),
  };
}

export async function getContact(): Promise<ContactView> {
  const content = publishedByKey('contact.details');
  if (!content) {
    return { email: null, location: null, social_links: [] };
  }
  return {
    email: readString(content.value.email),
    location: readString(content.value.location),
    social_links: socialLinks(content.value.social_links),
  };
}
