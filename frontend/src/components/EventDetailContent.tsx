import { Link } from './Link';
import { eventStatusLabel, formatEventSchedule } from '../lib/format';
import type { EventView } from '../types/content';

type Props = {
  event: EventView;
  backHref?: string;
  backLabel?: string;
};

export function EventDetailContent({
  event,
  backHref = '/events',
  backLabel = 'Back to all events',
}: Props) {
  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href={backHref}
        className="mb-6 inline-flex font-semibold text-action hover:underline"
      >
        {backLabel}
      </Link>
      {event.image && (
        <img
          src={event.image.url}
          alt={event.image.alt_text}
          width={event.image.width}
          height={event.image.height}
          className="mb-8 aspect-[3/2] w-full rounded-2xl object-cover"
        />
      )}
      <p className="text-sm font-semibold text-action">
        {eventStatusLabel(event.event_status)}
      </p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-navy sm:text-4xl">
        {event.title}
      </h1>
      <p className="mt-4 text-slate-600">
        {formatEventSchedule(event.starts_at, event.ends_at)}
      </p>
      <p className="mt-1 text-slate-600">{event.location}</p>
      <p className="mt-6 whitespace-pre-line leading-7 text-slate-700">
        {event.description}
      </p>
      {event.external_url && (
        <a
          href={event.external_url}
          target="_blank"
          rel="noreferrer"
          className="mt-7 inline-flex rounded-lg bg-action px-5 py-3 font-semibold text-white hover:bg-blue-700"
        >
          Event information{' '}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </article>
  );
}
