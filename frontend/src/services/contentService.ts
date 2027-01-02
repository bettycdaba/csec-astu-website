import {
  siteContent,
} from '../data/placeholders';
import type {
  AboutView,
  ContactView,
  DivisionSummary,
  DivisionView,
  EventGroups,
  EventView,
  HomeView,
  JsonValue,
  PartnerView,
  PartnershipInterest,
  PartnershipOffer,
  ProjectView,
  SiteContent,
} from '../types/content';
import {
  getPublicAboutSections,
  getPublicHomeContent,
  getPublicStatistics,
} from './siteContentService';
import { getPublicEvent, getPublicEvents } from './eventService';
import { getPublicDivision, getPublicDivisions } from './divisionService';
import { getPublicProject, getPublicProjects } from './projectService';
import { getPublicTimeline } from './timelineService';
import { getPublicAchievements } from './achievementService';

/** The data access layer; remaining placeholder-backed types are migrated in separate batches. */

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
  const [
    grouped,
    divisionsFromApi,
    projectsFromApi,
    achievementsFromApi,
    statisticsFromApi,
    homeContent,
  ] = await Promise.all([
    getPublicEvents(),
    getPublicDivisions(),
    getPublicProjects(),
    getPublicAchievements(),
    getPublicStatistics(),
    getPublicHomeContent(),
  ]);
  const hero = homeContent.find((content) => content.key === 'home.hero');
  const history = homeContent.find((content) => content.key === 'home.history');
  const partnership = homeContent.find((content) => content.key === 'home.partnership');
  const featuredEvents = grouped.upcoming
    .filter((event) => event.is_featured)
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
    );
  return {
    heading: hero?.heading ?? null,
    introduction: hero?.introduction ?? null,
    statistics: statisticsFromApi.slice(0, 3),
    history: history?.summary ?? null,
    achievements: achievementsFromApi.slice(0, 3),
    projects: projectsFromApi.filter((project) => project.is_featured).slice(0, 3),
    divisions: divisionsFromApi,
    events: (featuredEvents.length > 0 ? featuredEvents : grouped.upcoming).slice(0, 3),
    partnership: partnership?.summary ?? null,
  };
}

export async function getAbout(): Promise<AboutView> {
  const [sections, timeline] = await Promise.all([
    getPublicAboutSections(),
    getPublicTimeline(),
  ]);
  return {
    sections,
    timeline,
  };
}

export async function getDivisions(): Promise<DivisionSummary[]> {
  return getPublicDivisions();
}

export async function getDivision(slug: string): Promise<DivisionView | null> {
  return getPublicDivision(slug);
}

export async function getProjects(): Promise<ProjectView[]> {
  return getPublicProjects();
}

export async function getProject(slug: string): Promise<ProjectView | null> {
  return getPublicProject(slug);
}

export async function getEvents(): Promise<EventGroups> {
  return getPublicEvents();
}

export async function getEvent(slug: string): Promise<EventView | null> {
  return getPublicEvent(slug);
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
