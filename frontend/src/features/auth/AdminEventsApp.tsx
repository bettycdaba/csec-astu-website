import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { EventDetailContent } from '../../components/EventDetailContent';
import { eventStatusLabel, formatEventSchedule } from '../../lib/format';
import { navigate, usePageTitle } from '../../lib/route';
import {
  createAdminEvent,
  deleteAdminEvent,
  getAdminEvent,
  hideAdminEvent,
  listAdminEvents,
  publishAdminEvent,
  updateAdminEvent,
  uploadEventImage,
  type AdminEventInput,
  type UploadedEventImage,
} from '../../services/eventService';
import { ApiError } from '../../services/authService';
import type {
  AdminEventView,
  ContentStatus,
  EventStatus,
} from '../../types/content';

type EventMode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: EventMode;
  eventId?: string;
  onAuthExpired: () => void;
};

type EventForm = Omit<AdminEventInput, 'startsAt' | 'endsAt'> & {
  startsAt: string;
  endsAt: string;
};

type ImagePreview = Pick<
  UploadedEventImage,
  'url' | 'altText' | 'width' | 'height'
>;

const emptyForm: EventForm = {
  title: '',
  slug: '',
  description: '',
  startsAt: '',
  endsAt: '',
  location: '',
  eventStatus: 'scheduled',
  externalUrl: null,
  imageId: null,
  isFeatured: false,
  displayOrder: 0,
};

const eventStatuses: EventStatus[] = [
  'scheduled',
  'postponed',
  'cancelled',
  'completed',
];

const contentStatuses: ContentStatus[] = ['draft', 'published', 'hidden'];

function eventDateInEAT(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso));
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function setEventForm(event: AdminEventView): EventForm {
  return {
    title: event.title,
    slug: event.slug,
    description: event.description,
    startsAt: formatEATInput(event.starts_at),
    endsAt: formatEATInput(event.ends_at),
    location: event.location,
    eventStatus: event.event_status,
    externalUrl: event.external_url,
    imageId: event.image?.id ?? null,
    isFeatured: event.is_featured,
    displayOrder: event.display_order,
  };
}

function formatEATInput(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function parseEATInput(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const [, year, month, day, hour, minute] = match;
  const date = new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour) - 3,
      Number(minute),
    ),
  );
  return formatEATInput(date.toISOString()) === value
    ? date.toISOString()
    : null;
}

function messageForError(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function ContentStatusBadge({ status }: { status: ContentStatus }) {
  const styles: Record<ContentStatus, string> = {
    draft: 'bg-amber-100 text-amber-900',
    published: 'bg-emerald-100 text-emerald-900',
    hidden: 'bg-slate-200 text-slate-700',
  };
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function AdminEventList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [events, setEvents] = useState<AdminEventView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ContentStatus | 'all'>(
    'all',
  );
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  usePageTitle('Events | Admin | CSEC ASTU');

  useEffect(() => {
    let active = true;
    listAdminEvents()
      .then((items) => {
        if (active) {
          setEvents(items);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          onAuthExpired();
          return;
        }
        setError(
          messageForError(err, 'Could not load events. Please try again.'),
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);
  const filteredEvents = invalidDateRange
    ? []
    : events.filter((event) => {
        const eventDate = eventDateInEAT(event.starts_at);
        return (
          (statusFilter === 'all' || event.status === statusFilter) &&
          (!startDate || eventDate >= startDate) &&
          (!endDate || eventDate <= endDate)
        );
      });
  const filtersActive =
    statusFilter !== 'all' || Boolean(startDate) || Boolean(endDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-action">
            Content
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-navy">
            Events
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Create and maintain event information. Public event lists remain
            ordered by date; featured events use their display order.
          </p>
        </div>
        <Link
          href="/admin/events/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Create event
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {error}
        </div>
      )}
      {!loading && !error && events.length > 0 && (
        <section
          aria-label="Filter events"
          className="grid gap-4 rounded-2xl border border-line bg-white p-4 sm:grid-cols-3 sm:p-5"
        >
          <div>
            <label
              htmlFor="event-status-filter"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Content status
            </label>
            <select
              id="event-status-filter"
              value={statusFilter}
              onChange={(event) => {
                const value = event.target.value;
                setStatusFilter(
                  value === 'draft' ||
                    value === 'published' ||
                    value === 'hidden'
                    ? value
                    : 'all',
                );
              }}
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            >
              <option value="all">All statuses</option>
              {contentStatuses.map((status) => (
                <option key={status} value={status}>
                  {status[0]?.toUpperCase()}
                  {status.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="event-date-from"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Starts on or after (EAT)
            </label>
            <input
              id="event-date-from"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
          </div>
          <div>
            <label
              htmlFor="event-date-to"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Starts on or before (EAT)
            </label>
            <input
              id="event-date-to"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
          </div>
          {invalidDateRange && (
            <p role="alert" className="text-sm text-red-800 sm:col-span-3">
              The end date must be the same as or later than the start date.
            </p>
          )}
          {filtersActive && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setStartDate('');
                setEndDate('');
              }}
              className="min-h-11 justify-self-start rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50 sm:col-span-3"
            >
              Clear filters
            </button>
          )}
        </section>
      )}
      {loading ? (
        <div
          role="status"
          className="rounded-2xl border border-line bg-white p-6 text-slate-700"
        >
          Loading events...
        </div>
      ) : events.length === 0 && !error ? (
        <div className="rounded-2xl border border-line bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-navy">
            No events yet
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Create an event draft to start preparing a public event page.
          </p>
        </div>
      ) : invalidDateRange ? null : filteredEvents.length === 0 && !error ? (
        <div className="rounded-2xl border border-line bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-navy">
            No matching events
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Adjust or clear the filters to see more events.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredEvents.map((event) => (
            <article
              key={event.id}
              className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 gap-4">
                {event.image && (
                  <img
                    src={event.image.url}
                    alt=""
                    width={event.image.width}
                    height={event.image.height}
                    className="h-20 w-28 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-navy">
                      {event.title}
                    </h2>
                    <ContentStatusBadge status={event.status} />
                    {event.is_featured && (
                      <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-900">
                        Featured · {event.display_order}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {formatEventSchedule(event.starts_at, event.ends_at)}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {event.location}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">/{event.slug}</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Link
                  href={`/admin/events/${event.id}/preview`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
                >
                  Preview
                </Link>
                <Link
                  href={`/admin/events/${event.id}`}
                  className="inline-flex min-h-11 items-center rounded-lg bg-action px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Edit
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      <Link
        href="/events"
        className="inline-flex font-semibold text-action hover:underline"
      >
        View public Events page
      </Link>
    </div>
  );
}

function EventPreview({
  eventId,
  onAuthExpired,
}: Pick<Props, 'eventId' | 'onAuthExpired'>) {
  const [eventData, setEventData] = useState<AdminEventView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  usePageTitle(
    eventData
      ? `Preview: ${eventData.title} | Admin | CSEC ASTU`
      : 'Event preview | Admin',
  );

  useEffect(() => {
    if (!eventId) {
      setError('An event ID is required for preview.');
      setLoading(false);
      return;
    }
    let active = true;
    getAdminEvent(eventId)
      .then((item) => {
        if (active) {
          setEventData(item);
        }
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(err, 'Could not load this event preview.'));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [eventId, onAuthExpired]);

  if (loading) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-line bg-white p-6"
      >
        Loading preview...
      </div>
    );
  }
  if (error || !eventData) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/events"
          className="font-semibold text-action hover:underline"
        >
          Back to events
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
        >
          {error ?? 'Event not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-action">
            Preview
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-navy">
            Event page preview
          </h1>
        </div>
        <Link
          href={`/admin/events/${eventData.id}`}
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Back to editor
        </Link>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ContentStatusBadge status={eventData.status} />
        <span className="text-sm font-medium text-slate-600">
          Private preview
        </span>
      </div>
      <EventDetailContent
        event={eventData}
        backHref={`/admin/events/${eventData.id}`}
        backLabel="Back to editor"
      />
    </div>
  );
}

function EventEditor({
  mode,
  eventId,
  onAuthExpired,
}: Pick<Props, 'mode' | 'eventId' | 'onAuthExpired'>) {
  const [record, setRecord] = useState<AdminEventView | null>(null);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [imagePreview, setImagePreview] = useState<ImagePreview | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const [altText, setAltText] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [busy, setBusy] = useState<
    'save' | 'upload' | 'publish' | 'hide' | 'delete' | null
  >(null);

  usePageTitle(
    mode === 'new'
      ? 'Create event | Admin | CSEC ASTU'
      : 'Edit event | Admin | CSEC ASTU',
  );

  useEffect(() => {
    if (mode === 'new') {
      setRecord(null);
      setForm(emptyForm);
      setImagePreview(null);
      setFieldErrors({});
      setFormError(null);
      setLoading(false);
      return;
    }
    if (!eventId) {
      setFormError('An event ID is required to edit this event.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    getAdminEvent(eventId)
      .then((item) => {
        if (!active) {
          return;
        }
        setRecord(item);
        setForm(setEventForm(item));
        setImagePreview(
          item.image
            ? {
                url: item.image.url,
                altText: item.image.alt_text,
                width: item.image.width,
                height: item.image.height,
              }
            : null,
        );
        setFormError(null);
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          onAuthExpired();
          return;
        }
        setFormError(messageForError(err, 'Could not load this event.'));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [mode, eventId, onAuthExpired]);

  const updateField = <K extends keyof EventForm>(
    key: K,
    value: EventForm[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setFormError(null);
    setNotice(null);
  };

  const applyError = (error: unknown, fallback: string) => {
    if (error instanceof ApiError && error.status === 401) {
      onAuthExpired();
      return;
    }
    if (error instanceof ApiError && error.fieldErrors) {
      setFieldErrors(error.fieldErrors);
    }
    setFormError(messageForError(error, fallback));
  };

  const buildPayload = (): AdminEventInput | null => {
    const startsAt = parseEATInput(form.startsAt);
    const endsAt = parseEATInput(form.endsAt);
    if (!startsAt || !endsAt) {
      setFormError('Enter valid start and end dates in East Africa Time.');
      return null;
    }
    return {
      ...form,
      startsAt,
      endsAt,
      externalUrl: form.externalUrl?.trim() || null,
      title: form.title.trim(),
      slug: form.slug.trim().toLowerCase(),
      description: form.description.trim(),
      location: form.location.trim(),
    };
  };

  const saveDraft = async (navigateAfterCreate = true): Promise<AdminEventView | null> => {
    const payload = buildPayload();
    if (!payload) {
      return null;
    }
    setBusy('save');
    setFieldErrors({});
    setFormError(null);
    setNotice(null);
    try {
      const saved = record
        ? await updateAdminEvent(record.id, payload, record.version)
        : await createAdminEvent(payload);
      setRecord(saved);
      setForm(setEventForm(saved));
      setImagePreview(
        saved.image
          ? {
              url: saved.image.url,
              altText: saved.image.alt_text,
              width: saved.image.width,
              height: saved.image.height,
            }
          : null,
      );
      setNotice(
        saved.status === 'published'
          ? 'Changes saved as a draft. The public event remains unchanged until you publish these changes.'
          : 'Draft saved.',
      );
      if (!record && navigateAfterCreate) {
        navigate(`/admin/events/${saved.id}`);
      }
      return saved;
    } catch (err) {
      applyError(
        err,
        'Could not save the event. Your entered values are still here.',
      );
      return null;
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await saveDraft();
  };

  const onUpload = async () => {
    if (!selectedFile) {
      setFieldErrors({ altText: ['Choose an image file first.'] });
      return;
    }
    if (!altText.trim() || altText.trim().length > 250) {
      setFieldErrors({
        altText: ['Enter alternative text between 1 and 250 characters.'],
      });
      return;
    }
    setBusy('upload');
    setFormError(null);
    setFieldErrors({});
    try {
      const uploaded = await uploadEventImage(selectedFile, altText.trim());
      setForm((current) => ({ ...current, imageId: uploaded.id }));
      setImagePreview(uploaded);
      setNotice('Image uploaded and attached to this event draft.');
      setSelectedFile(null);
      if (imageFileRef.current) {
        imageFileRef.current.value = '';
      }
    } catch (err) {
      applyError(err, 'Image upload failed. Your event fields are still here.');
    } finally {
      setBusy(null);
    }
  };

  const onPublish = async () => {
    const saved = await saveDraft(false);
    if (!saved) {
      return;
    }
    setBusy('publish');
    setFormError(null);
    try {
      const published = await publishAdminEvent(saved.id, saved.version);
      setRecord(published);
      if (!record) navigate(`/admin/events/${published.id}`);
      setForm(setEventForm(published));
      setNotice(
        'Event published. It is now available on the public Events page.',
      );
    } catch (err) {
      applyError(err, 'Could not publish the event.');
    } finally {
      setBusy(null);
    }
  };

  const onHide = async () => {
    if (
      !record ||
      !window.confirm('Hide this event from the public website?')
    ) {
      return;
    }
    setBusy('hide');
    setFormError(null);
    try {
      const hidden = await hideAdminEvent(record.id, record.version);
      setRecord(hidden);
      setForm(setEventForm(hidden));
      setNotice('Event hidden from the public website.');
    } catch (err) {
      applyError(err, 'Could not hide the event.');
    } finally {
      setBusy(null);
    }
  };

  const onDelete = async () => {
    if (
      !record ||
      !window.confirm(
        `Permanently delete the ${record.status} event "${record.title}"? Division links will be removed. Its uploaded image will remain in media storage.`,
      )
    ) {
      return;
    }
    setBusy('delete');
    setFormError(null);
    try {
      await deleteAdminEvent(record.id, record.version);
      navigate('/admin/events');
    } catch (err) {
      applyError(err, 'Could not delete the event.');
      setBusy(null);
    }
  };

  const onPreview = async () => {
    const saved = await saveDraft(false);
    if (saved) {
      navigate(`/admin/events/${saved.id}/preview`);
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-line bg-white p-6"
      >
        Loading event...
      </div>
    );
  }

  if (mode === 'edit' && !record) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/events"
          className="font-semibold text-action hover:underline"
        >
          Back to events
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
        >
          {formError ?? 'Event not found.'}
        </div>
      </div>
    );
  }

  const fieldError = (name: keyof EventForm | 'altText') =>
    fieldErrors[name]?.join(' ');
  const busyAny = busy !== null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin/events"
            className="text-sm font-semibold text-action hover:underline"
          >
            Back to events
          </Link>
          <h1 className="mt-2 font-display text-3xl font-semibold text-navy">
            {record ? 'Edit event' : 'Create event'}
          </h1>
          {record && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ContentStatusBadge status={record.status} />
              {record.published_at && (
                <span className="text-xs text-slate-500">
                  Published{' '}
                  {new Date(record.published_at).toLocaleDateString('en-GB')}
                </span>
              )}
            </div>
          )}
        </div>
        {record && (
          <Link
            href={`/admin/events/${record.id}/preview`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
          >
            Preview
          </Link>
        )}
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {formError}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {notice}
        </div>
      )}

      <form onSubmit={(event) => void onSubmit(event)} className="space-y-6">
        <section className="grid gap-5 rounded-2xl border border-line bg-white p-5 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2">
            <label
              htmlFor="event-title"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Title
            </label>
            <input
              id="event-title"
              required
              minLength={3}
              maxLength={160}
              value={form.title}
              onChange={(event) => updateField('title', event.target.value)}
              aria-invalid={Boolean(fieldError('title'))}
              aria-describedby={
                fieldError('title') ? 'event-title-error' : undefined
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            {fieldError('title') && (
              <p id="event-title-error" className="mt-1 text-sm text-red-800">
                {fieldError('title')}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-slug"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              URL slug
            </label>
            <input
              id="event-slug"
              required
              minLength={2}
              maxLength={160}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={form.slug}
              onChange={(event) =>
                updateField(
                  'slug',
                  event.target.value.toLowerCase().replace(/\s+/g, '-'),
                )
              }
              aria-invalid={Boolean(fieldError('slug'))}
              aria-describedby={
                fieldError('slug') ? 'event-slug-error' : 'event-slug-help'
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            <p id="event-slug-help" className="mt-1 text-xs text-slate-500">
              Public address: /events/{form.slug || 'your-event'}
            </p>
            {fieldError('slug') && (
              <p id="event-slug-error" className="mt-1 text-sm text-red-800">
                {fieldError('slug')}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-location"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Location or online information
            </label>
            <input
              id="event-location"
              required
              minLength={2}
              maxLength={200}
              value={form.location}
              onChange={(event) => updateField('location', event.target.value)}
              aria-invalid={Boolean(fieldError('location'))}
              aria-describedby={
                fieldError('location') ? 'event-location-error' : undefined
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            {fieldError('location') && (
              <p
                id="event-location-error"
                className="mt-1 text-sm text-red-800"
              >
                {fieldError('location')}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="event-description"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Description
            </label>
            <textarea
              id="event-description"
              required
              minLength={10}
              maxLength={5000}
              rows={6}
              value={form.description}
              onChange={(event) =>
                updateField('description', event.target.value)
              }
              aria-invalid={Boolean(fieldError('description'))}
              aria-describedby={
                fieldError('description')
                  ? 'event-description-error'
                  : undefined
              }
              className="w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            {fieldError('description') && (
              <p
                id="event-description-error"
                className="mt-1 text-sm text-red-800"
              >
                {fieldError('description')}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-starts-at"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Starts at (East Africa Time, UTC+3)
            </label>
            <input
              id="event-starts-at"
              type="datetime-local"
              required
              value={form.startsAt}
              onChange={(event) => updateField('startsAt', event.target.value)}
              aria-invalid={Boolean(fieldError('startsAt'))}
              aria-describedby={
                fieldError('startsAt')
                  ? 'event-starts-at-error'
                  : 'event-time-help'
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            {fieldError('startsAt') && (
              <p
                id="event-starts-at-error"
                className="mt-1 text-sm text-red-800"
              >
                {fieldError('startsAt')}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-ends-at"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Ends at (East Africa Time, UTC+3)
            </label>
            <input
              id="event-ends-at"
              type="datetime-local"
              required
              value={form.endsAt}
              onChange={(event) => updateField('endsAt', event.target.value)}
              aria-invalid={Boolean(fieldError('endsAt'))}
              aria-describedby={
                fieldError('endsAt') ? 'event-ends-at-error' : 'event-time-help'
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            {fieldError('endsAt') && (
              <p id="event-ends-at-error" className="mt-1 text-sm text-red-800">
                {fieldError('endsAt')}
              </p>
            )}
          </div>
          <p
            id="event-time-help"
            className="text-xs text-slate-500 sm:col-span-2"
          >
            Times are saved as East Africa Time regardless of the
            administrator’s browser timezone.
          </p>

          <div>
            <label
              htmlFor="event-status"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Event status
            </label>
            <select
              id="event-status"
              value={form.eventStatus}
              onChange={(event) =>
                updateField('eventStatus', event.target.value as EventStatus)
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            >
              {eventStatuses.map((status) => (
                <option key={status} value={status}>
                  {eventStatusLabel(status)}
                </option>
              ))}
            </select>
            {fieldError('eventStatus') && (
              <p className="mt-1 text-sm text-red-800">
                {fieldError('eventStatus')}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-external-url"
              className="mb-1 block text-sm font-semibold text-navy"
            >
              Registration or information URL (optional)
            </label>
            <input
              id="event-external-url"
              type="url"
              maxLength={2048}
              value={form.externalUrl ?? ''}
              onChange={(event) =>
                updateField('externalUrl', event.target.value || null)
              }
              aria-invalid={Boolean(fieldError('externalUrl'))}
              aria-describedby={
                fieldError('externalUrl')
                  ? 'event-external-url-error'
                  : undefined
              }
              className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
            />
            {fieldError('externalUrl') && (
              <p
                id="event-external-url-error"
                className="mt-1 text-sm text-red-800"
              >
                {fieldError('externalUrl')}
              </p>
            )}
          </div>

          <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-4 sm:col-span-2">
            <input
              id="event-featured"
              type="checkbox"
              checked={form.isFeatured}
              onChange={(event) =>
                updateField('isFeatured', event.target.checked)
              }
              className="mt-1 h-4 w-4 accent-blue-700"
            />
            <div className="flex-1">
              <label
                htmlFor="event-featured"
                className="text-sm font-semibold text-navy"
              >
                Feature this event
              </label>
              <p className="mt-1 text-xs text-slate-600">
                Display order is used only when an event is featured. Other
                events are date-sorted.
              </p>
            </div>
            <div className="w-28">
              <label
                htmlFor="event-display-order"
                className="mb-1 block text-xs font-semibold text-navy"
              >
                Display order
              </label>
              <input
                id="event-display-order"
                type="number"
                min={0}
                max={10000}
                step={1}
                disabled={!form.isFeatured}
                value={form.displayOrder}
                onChange={(event) =>
                  updateField('displayOrder', Number(event.target.value))
                }
                aria-invalid={Boolean(fieldError('displayOrder'))}
                className="min-h-10 w-full rounded-lg border border-line px-2 text-ink disabled:bg-slate-100"
              />
              {fieldError('displayOrder') && (
                <p className="mt-1 text-xs text-red-800">
                  {fieldError('displayOrder')}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-navy">
              Event image
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload a JPEG, PNG, or WebP image up to 5 MB. Alternative text is
              required.
            </p>
          </div>
          {imagePreview && (
            <div className="flex flex-wrap items-start gap-4">
              <img
                src={imagePreview.url}
                alt={imagePreview.altText}
                width={imagePreview.width}
                height={imagePreview.height}
                className="max-h-56 max-w-full rounded-lg object-cover"
              />
              <button
                type="button"
                disabled={busyAny}
                onClick={() => {
                  updateField('imageId', null);
                  setImagePreview(null);
                }}
                className="min-h-11 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-900 hover:bg-red-50 disabled:opacity-60"
              >
                Remove image
              </button>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-image-file"
                className="mb-1 block text-sm font-semibold text-navy"
              >
                Choose image
              </label>
              <input
                id="event-image-file"
                ref={imageFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busyAny}
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] ?? null)
                }
                className="min-h-11 w-full rounded-lg border border-line p-2 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="event-image-alt"
                className="mb-1 block text-sm font-semibold text-navy"
              >
                Alternative text
              </label>
              <input
                id="event-image-alt"
                maxLength={250}
                value={altText}
                disabled={busyAny}
                onChange={(event) => setAltText(event.target.value)}
                aria-invalid={Boolean(fieldError('altText'))}
                aria-describedby={
                  fieldError('altText') ? 'event-image-alt-error' : undefined
                }
                className="min-h-11 w-full rounded-lg border border-line px-3 py-2 text-ink"
              />
              {fieldError('altText') && (
                <p
                  id="event-image-alt-error"
                  className="mt-1 text-sm text-red-800"
                >
                  {fieldError('altText')}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={busyAny || !selectedFile || !altText.trim()}
            onClick={() => void onUpload()}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === 'upload'
              ? 'Uploading image...'
              : 'Upload and attach image'}
          </button>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busyAny || loading}
            className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === 'save' ? 'Saving...' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={busyAny || loading}
            onClick={() => void onPreview()}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-60"
          >
            Preview
          </button>
          <button
            type="button"
            disabled={busyAny || loading}
            onClick={() => void onPublish()}
            className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy === 'publish' ? 'Publishing...' : 'Publish'}
          </button>
          {record && record.status !== 'hidden' && (
            <button
              type="button"
              disabled={busyAny}
              onClick={() => void onHide()}
              className="min-h-11 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
            >
              {busy === 'hide' ? 'Hiding...' : 'Hide from public'}
            </button>
          )}
          {record && record.status !== 'published' && (
            <button
              type="button"
              disabled={busyAny}
              onClick={() => void onDelete()}
              className="min-h-11 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-900 hover:bg-red-100 disabled:opacity-60"
            >
              {busy === 'delete' ? 'Deleting...' : 'Delete'}
            </button>
          )}
        </div>
        {record?.status === 'published' && (
          <p className="text-sm text-slate-600">
            Editing a published event saves changes separately; the public
            version changes only when you publish.
          </p>
        )}
        <Link
          href="/events"
          className="inline-flex font-semibold text-action hover:underline"
        >
          View public Events page
        </Link>
      </form>
    </div>
  );
}

export default function AdminEventsApp(props: Props) {
  if (props.mode === 'list') {
    return <AdminEventList onAuthExpired={props.onAuthExpired} />;
  }
  if (props.mode === 'preview') {
    return (
      <EventPreview
        eventId={props.eventId}
        onAuthExpired={props.onAuthExpired}
      />
    );
  }
  return (
    <EventEditor
      mode={props.mode}
      eventId={props.eventId}
      onAuthExpired={props.onAuthExpired}
    />
  );
}
