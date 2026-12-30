import { useState } from 'react';
import { Link } from './components/Link';
import { sections, isCurrentSection } from './data/navigation';
import { getEvent, getEvents } from './services/contentService';
import type { EventGroups, EventView } from './types/content';
import { useContent } from './lib/useContent';
import { parseRoute, usePageTitle, usePathname } from './lib/route';
import { eventStatusLabel, formatEventSchedule } from './lib/format';

const batchOneSections = sections.filter((item) => item.href === '/' || item.href === '/events');

function Header({ pathname }: { pathname: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-current={pathname === '/' ? 'page' : undefined}>
          <img src="/brand/csec-astu-logo.png" alt="CSEC ASTU" className="h-12 w-12 object-contain" />
          <span className="font-display text-lg font-semibold text-navy">CSEC ASTU</span>
        </Link>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-2 text-sm font-semibold md:hidden"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? 'Close menu' : 'Menu'}
        </button>
        <nav id="primary-navigation" aria-label="Main navigation" className={`${menuOpen ? 'block' : 'hidden'} absolute left-0 right-0 top-20 z-10 border-b border-line bg-white px-4 py-3 md:static md:block md:border-0 md:p-0`}>
          <ul className="flex flex-col gap-1 md:flex-row md:items-center md:gap-1">
            {batchOneSections.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isCurrentSection(pathname, item.href) ? 'page' : undefined}
                  className={`block rounded-lg px-3 py-2 text-sm font-medium ${isCurrentSection(pathname, item.href) ? 'bg-slate-100 text-navy' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 bg-navy text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-2 lg:px-8">
        <div>
          <p className="font-display text-xl font-semibold">CSEC ASTU</p>
          <p className="mt-2 max-w-md text-sm text-slate-200">Computing and Software Engineering Club at Adama Science and Technology University.</p>
        </div>
        <div>
          <h2 className="font-semibold">Explore</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-200">
            {batchOneSections.filter((item) => item.href !== '/').map((item) => <li key={item.href}><Link href={item.href} className="hover:text-white">{item.label}</Link></li>)}
          </ul>
          <p className="mt-5 text-sm">Computing and Software Engineering Club, ASTU.</p>
        </div>
      </div>
    </footer>
  );
}

function PageShell({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  return <><a href="#main-content" className="skip-link">Skip to content</a><Header pathname={pathname} /><main id="main-content" className="mx-auto min-h-[55vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8">{children}</main><Footer /></>;
}

function PageHeading({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string | null }) {
  return <div className="mb-8 max-w-3xl">{eyebrow && <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-action">{eyebrow}</p>}<h1 className="font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">{title}</h1>{description && <p className="mt-4 text-base leading-7 text-slate-600">{description}</p>}</div>;
}

function LoadingState() {
  return <div role="status" className="rounded-2xl border border-line bg-white p-6 text-slate-700"><span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-action border-r-transparent align-[-2px]" />Loading content…</div>;
}

function ErrorState() {
  return <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-slate-800"><h2 className="font-semibold">Content is temporarily unavailable</h2><p className="mt-2">Please try again shortly.</p><button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-action px-4 py-2 font-semibold text-white">Try again</button></div>;
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">{children}</div>;
}

function EventCard({ event }: { event: EventView }) {
  return <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
    {event.image && <img src={event.image.url} alt={event.image.alt_text} width={event.image.width} height={event.image.height} loading="lazy" className="aspect-[3/2] w-full object-cover" />}
    <div className="p-5"><p className="text-sm font-semibold text-action">{eventStatusLabel(event.event_status)}</p><h3 className="mt-2 font-display text-xl font-semibold text-navy"><Link href={`/events/${event.slug}`} className="hover:underline">{event.title}</Link></h3><p className="mt-2 text-sm text-slate-600">{formatEventSchedule(event.starts_at, event.ends_at)}</p><p className="mt-1 text-sm text-slate-600">{event.location}</p><p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-700">{event.description}</p><Link href={`/events/${event.slug}`} className="mt-4 inline-flex font-semibold text-action hover:underline">Event details <span aria-hidden="true" className="ml-1">→</span></Link></div>
  </article>;
}

function EventSection({ title, items, emptyText }: { title: string; items: EventView[]; emptyText?: string }) {
  return <section className="mt-10" aria-labelledby={`heading-${title.toLowerCase()}`}><h2 id={`heading-${title.toLowerCase()}`} className="mb-4 font-display text-2xl font-semibold text-navy">{title}</h2>{items.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((event) => <EventCard key={event.id} event={event} />)}</div> : emptyText ? <EmptyState>{emptyText}</EmptyState> : null}</section>;
}

function EventsPage() {
  const state = useContent<EventGroups>(getEvents, 'events');
  usePageTitle('Events | CSEC ASTU');
  if (state.status === 'loading') return <><PageHeading title="Events" description="Browse upcoming activities and past events." /><LoadingState /></>;
  if (state.status === 'error') return <><PageHeading title="Events" /><ErrorState /></>;
  const groups = state.data;
  return <><PageHeading eyebrow="Activities" title="Events" description="Browse upcoming activities and past events." />
    <EventSection title="Upcoming" items={groups.upcoming} emptyText="No upcoming events have been announced." />
    <EventSection title="Recent events" items={groups.recent} emptyText={groups.upcoming.length ? undefined : 'There are no recent events to show.'} />
    <EventSection title="Archive" items={groups.archive} emptyText={groups.upcoming.length || groups.recent.length ? undefined : 'No past events are available yet.'} />
  </>;
}

function EventDetailPage({ slug }: { slug: string }) {
  const state = useContent<EventView | null>(() => getEvent(slug), slug);
  usePageTitle(state.status === 'ready' && state.data ? `${state.data.title} | Events | CSEC ASTU` : 'Event | CSEC ASTU');
  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 'error') return <ErrorState />;
  const event = state.data;
  if (!event) return <NotFoundPage />;
  return <article className="mx-auto max-w-3xl"><Link href="/events" className="mb-6 inline-flex font-semibold text-action hover:underline">← All events</Link>{event.image && <img src={event.image.url} alt={event.image.alt_text} width={event.image.width} height={event.image.height} className="mb-8 aspect-[3/2] w-full rounded-2xl object-cover" />}<p className="text-sm font-semibold text-action">{eventStatusLabel(event.event_status)}</p><h1 className="mt-2 font-display text-3xl font-semibold text-navy sm:text-4xl">{event.title}</h1><p className="mt-4 text-slate-600">{formatEventSchedule(event.starts_at, event.ends_at)}</p><p className="mt-1 text-slate-600">{event.location}</p><p className="mt-6 whitespace-pre-line leading-7 text-slate-700">{event.description}</p>{event.external_url && <a href={event.external_url} target="_blank" rel="noreferrer" className="mt-7 inline-flex rounded-lg bg-action px-5 py-3 font-semibold text-white hover:bg-blue-700">Event information <span className="sr-only"> (opens in a new tab)</span></a>}</article>;
}

function NotFoundPage() {
  usePageTitle('Page not found | CSEC ASTU');
  return <div className="mx-auto max-w-2xl py-10 text-center"><p className="font-semibold text-action">404</p><h1 className="mt-2 font-display text-3xl font-semibold text-navy">Page not found</h1><p className="mt-3 text-slate-600">The page may have moved or the address may be incorrect.</p><Link href="/" className="mt-6 inline-flex rounded-lg bg-action px-5 py-3 font-semibold text-white hover:bg-blue-700">Return home</Link></div>;
}

function PlaceholderPage() {
  usePageTitle('CSEC ASTU');
  return <div className="rounded-2xl border border-line bg-white p-6"><p className="font-semibold text-navy">This page is being prepared.</p><p className="mt-2 text-slate-600">Please check back later.</p></div>;
}

function App() {
  const pathname = usePathname();
  const route = parseRoute(pathname);
  let content: React.ReactNode;
  if (route.page === 'events') content = <EventsPage />;
  else if (route.page === 'event') content = <EventDetailPage slug={route.slug} />;
  else if (route.page === 'not-found') content = <NotFoundPage />;
  else content = <PlaceholderPage />;
  return <PageShell pathname={pathname}>{content}</PageShell>;
}

export default App;
