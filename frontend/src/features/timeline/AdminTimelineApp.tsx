import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import {
  createAdminTimelineEntry,
  getAdminTimelineEntry,
  hideAdminTimelineEntry,
  listAdminTimeline,
  publishAdminTimelineEntry,
  updateAdminTimelineEntry,
  uploadTimelineImage,
  type AdminTimelineInput,
} from '../../services/timelineService';
import type { UploadedEventImage } from '../../services/eventService';
import type {
  AdminTimelineView,
  ContentStatus,
  TimelineView,
} from '../../types/content';

type TimelineMode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: TimelineMode;
  entryId?: string;
  onAuthExpired: () => void;
};

type TimelineForm = Omit<AdminTimelineInput, 'year' | 'displayOrder'> & {
  year: number | '';
  displayOrder: number | '';
};

type FieldErrors = Record<string, string[]>;

const emptyForm: TimelineForm = {
  year: '',
  exactDate: null,
  title: '',
  description: '',
  imageId: null,
  displayOrder: 0,
};

const fieldClass =
  'mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-action';

function messageForError(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function contentStatusLabel(status: ContentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function dateLabel(year: number, exactDate: string | null): string {
  return exactDate ? `${year} · ${exactDate}` : String(year);
}

function formFromEntry(entry: AdminTimelineView): TimelineForm {
  return {
    year: entry.year,
    exactDate: entry.exact_date,
    title: entry.title,
    description: entry.description,
    imageId: entry.image?.id ?? null,
    displayOrder: entry.display_order,
  };
}

function toUploadedImage(entry: AdminTimelineView): UploadedEventImage | null {
  return entry.image
    ? {
        id: entry.image.id,
        url: entry.image.url,
        altText: entry.image.alt_text,
        width: entry.image.width,
        height: entry.image.height,
      }
    : null;
}

function StatusBadge({ status }: { status: ContentStatus }) {
  const styles: Record<ContentStatus, string> = {
    draft: 'bg-amber-100 text-amber-900',
    published: 'bg-emerald-100 text-emerald-900',
    hidden: 'bg-slate-200 text-slate-700',
  };
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {contentStatusLabel(status)}
    </span>
  );
}

function FieldError({ errors, field }: { errors: FieldErrors; field: string }) {
  const messages = errors[field];
  return messages?.length ? (
    <p className="mt-1 text-sm text-red-800">{messages.join(' ')}</p>
  ) : null;
}

function TimelineFieldErrors({ errors }: { errors: FieldErrors }) {
  const fields = Object.entries(errors);
  if (fields.length === 0) return null;
  return (
    <ul className="mt-2 list-inside list-disc text-sm">
      {fields.map(([field, messages]) => (
        <li key={field}>
          <span className="font-semibold">{field}:</span> {messages.join(' ')}
        </li>
      ))}
    </ul>
  );
}

function TimelineList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [entries, setEntries] = useState<AdminTimelineView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  usePageTitle('Timeline | Admin | CSEC ASTU');

  useEffect(() => {
    let active = true;
    listAdminTimeline()
      .then((items) => {
        if (active) {
          setEntries(items);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load timeline entries.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  async function runAction(
    entry: AdminTimelineView,
    action: 'publish' | 'hide',
  ): Promise<void> {
    setBusyId(entry.id);
    setError(null);
    setFieldErrors({});
    try {
      const updated =
        action === 'publish'
          ? await publishAdminTimelineEntry(entry.id, entry.version)
          : await hideAdminTimelineEntry(entry.id, entry.version);
      setEntries((items) => items.map((item) => (item.id === updated.id ? updated : item)));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'The timeline action could not be completed.'));
      if (caught instanceof ApiError && caught.fieldErrors) {
        setFieldErrors(caught.fieldErrors);
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">Timeline</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Manage and publish verified club history entries in the order shown on About.
          </p>
        </div>
        <Link
          href="/admin/timeline/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white"
        >
          Add timeline entry
        </Link>
      </div>

      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <TimelineFieldErrors errors={fieldErrors} />
        </div>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading timeline entries...</p>
      ) : entries.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No timeline entries have been created yet.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">{entry.title}</h2>
                    <StatusBadge status={entry.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {dateLabel(entry.year, entry.exact_date)} · Order {entry.display_order}
                  </p>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                    {entry.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/timeline/${entry.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/timeline/${entry.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Edit
                  </Link>
                  {entry.status === 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void runAction(entry, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void runAction(entry, 'publish')}
                      className="min-h-10 rounded-lg bg-action px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Publish
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function TimelineContent({ entry }: { entry: TimelineView }) {
  return (
    <article className="relative rounded-2xl border border-line bg-white p-5 before:absolute before:-left-[1.72rem] before:top-6 before:h-3 before:w-3 before:rounded-full before:bg-action">
      <p className="text-sm font-semibold text-action">
        {dateLabel(entry.year, entry.exact_date)}
      </p>
      <h2 className="mt-1 font-display text-xl font-semibold text-navy">{entry.title}</h2>
      <p className="mt-2 whitespace-pre-line leading-7 text-slate-600">{entry.description}</p>
      {entry.image && (
        <img
          src={entry.image.url}
          alt={entry.image.alt_text}
          width={entry.image.width}
          height={entry.image.height}
          className="mt-4 max-h-80 w-full rounded-xl object-cover"
        />
      )}
    </article>
  );
}

function TimelinePreview({
  entryId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { entryId?: string }) {
  const [entry, setEntry] = useState<AdminTimelineView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageTitle(entry ? `Preview ${entry.title} | Admin` : 'Timeline preview | Admin');

  useEffect(() => {
    let active = true;
    if (!entryId) {
      setError('A timeline entry ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminTimelineEntry(entryId)
      .then((item) => {
        if (active) setEntry(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this timeline preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [entryId, onAuthExpired]);

  if (loading) return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!entry) return null;

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Private preview</p>
          <p className="mt-1 text-sm text-slate-600">
            This entry is not publicly visible until it is published.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/timeline/${entry.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/timeline"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to timeline
          </Link>
        </div>
      </div>
      <StatusBadge status={entry.status} />
      <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-5">
        <li>
          <TimelineContent entry={entry} />
        </li>
      </ol>
    </section>
  );
}

function TimelineEditor({
  mode,
  entryId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { mode: 'new' | 'edit'; entryId?: string }) {
  const [form, setForm] = useState<TimelineForm>(emptyForm);
  const [record, setRecord] = useState<AdminTimelineView | null>(null);
  const [image, setImage] = useState<UploadedEventImage | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageAltText, setImageAltText] = useState('');

  usePageTitle(mode === 'new' ? 'New Timeline Entry | Admin' : 'Edit Timeline Entry | Admin');

  useEffect(() => {
    let active = true;
    if (mode === 'new') {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    if (!entryId) {
      setError('A timeline entry ID is required to edit.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getAdminTimelineEntry(entryId)
      .then((entry) => {
        if (!active) return;
        setRecord(entry);
        setForm(formFromEntry(entry));
        setImage(toUploadedImage(entry));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this timeline entry.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [entryId, mode, onAuthExpired]);

  function updateField<K extends keyof TimelineForm>(key: K, value: TimelineForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function validateAndBuildInput(): AdminTimelineInput | null {
    const errors: FieldErrors = {};
    if (form.year === '' || !Number.isInteger(form.year) || form.year < 2000 || form.year > 2100) {
      errors.year = ['Enter a whole year from 2000 through 2100.'];
    }
    if (!form.title.trim()) errors.title = ['Title is required.'];
    if (!form.description.trim()) errors.description = ['Description is required.'];
    if (
      form.exactDate &&
      form.year !== '' &&
      Number(form.exactDate.slice(0, 4)) !== form.year
    ) {
      errors.exactDate = ['The exact date must fall within the selected year.'];
    }
    if (
      form.displayOrder === '' ||
      !Number.isInteger(form.displayOrder) ||
      form.displayOrder < 0 ||
      form.displayOrder > 10000
    ) {
      errors.displayOrder = ['Enter a whole order from 0 through 10000.'];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || form.year === '' || form.displayOrder === '') {
      setError('Please correct the highlighted fields.');
      return null;
    }
    return {
      year: form.year,
      exactDate: form.exactDate,
      title: form.title.trim(),
      description: form.description.trim(),
      imageId: form.imageId,
      displayOrder: form.displayOrder,
    };
  }

  async function uploadImage(): Promise<void> {
    if (!imageFile || !imageAltText.trim()) {
      setError('Choose an image and provide descriptive alt text before uploading.');
      return;
    }
    setUploading(true);
    setError(null);
    setFieldErrors({});
    try {
      const uploaded = await uploadTimelineImage(imageFile, imageAltText.trim());
      setImage(uploaded);
      updateField('imageId', uploaded.id);
      setImageFile(null);
      setImageAltText('');
      const input = document.getElementById('timeline-image-file');
      if (input instanceof HTMLInputElement) input.value = '';
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'Image upload failed.'));
      if (caught instanceof ApiError && caught.fieldErrors) {
        setFieldErrors(caught.fieldErrors);
      }
    } finally {
      setUploading(false);
    }
  }

  async function saveEntry(
    previewAfterSave: boolean,
    publishAfterSave = false,
  ): Promise<void> {
    setError(null);
    setNotice(null);
    const input = validateAndBuildInput();
    if (!input) return;
    setSaving(true);
    try {
      const saved = record
        ? await updateAdminTimelineEntry(record.id, input, record.version)
        : await createAdminTimelineEntry(input);
      setRecord(saved);
      setForm(formFromEntry(saved));
      setImage(toUploadedImage(saved));
      let finalEntry = saved;
      if (publishAfterSave) {
        finalEntry = await publishAdminTimelineEntry(saved.id, saved.version);
        setRecord(finalEntry);
        setForm(formFromEntry(finalEntry));
        setImage(toUploadedImage(finalEntry));
        setNotice('Timeline entry published.');
      } else {
        setNotice('Timeline entry saved.');
      }
      if (previewAfterSave) {
        navigate(`/admin/timeline/${saved.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/timeline/${saved.id}`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'Could not save this timeline entry.'));
      if (caught instanceof ApiError && caught.fieldErrors) {
        setFieldErrors(caught.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void saveEntry(false);
  }

  if (loading) return <p className="text-sm text-slate-600">Loading timeline entry...</p>;

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new' ? 'Add timeline entry' : `Edit ${record?.title ?? 'entry'}`}
          </h1>
          {record && (
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
              <StatusBadge status={record.status} /> Version {record.version}
            </p>
          )}
        </div>
        <Link
          href="/admin/timeline"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
        >
          Back to timeline
        </Link>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <TimelineFieldErrors errors={fieldErrors} />
        </div>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {notice}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-line bg-white p-5 sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="timeline-year" className="text-sm font-semibold text-slate-800">
              Year
            </label>
            <input
              id="timeline-year"
              type="number"
              required
              min={2000}
              max={2100}
              step={1}
              className={fieldClass}
              value={form.year}
              aria-invalid={Boolean(fieldErrors.year)}
              aria-describedby={fieldErrors.year ? 'timeline-year-error' : undefined}
              onChange={(event) =>
                updateField('year', event.target.value === '' ? '' : Number(event.target.value))
              }
            />
            <div id="timeline-year-error"><FieldError errors={fieldErrors} field="year" /></div>
          </div>
          <div>
            <label htmlFor="timeline-date" className="text-sm font-semibold text-slate-800">
              Exact date (optional)
            </label>
            <input
              id="timeline-date"
              type="date"
              className={fieldClass}
              value={form.exactDate ?? ''}
              aria-invalid={Boolean(fieldErrors.exactDate)}
              aria-describedby={fieldErrors.exactDate ? 'timeline-date-error' : undefined}
              onChange={(event) => updateField('exactDate', event.target.value || null)}
            />
            <div id="timeline-date-error"><FieldError errors={fieldErrors} field="exactDate" /></div>
          </div>
        </div>
        <div>
          <label htmlFor="timeline-title" className="text-sm font-semibold text-slate-800">
            Title
          </label>
          <input
            id="timeline-title"
            required
            maxLength={160}
            className={fieldClass}
            value={form.title}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? 'timeline-title-error' : undefined}
            onChange={(event) => updateField('title', event.target.value)}
          />
          <div id="timeline-title-error"><FieldError errors={fieldErrors} field="title" /></div>
        </div>
        <div>
          <label htmlFor="timeline-description" className="text-sm font-semibold text-slate-800">
            Description
          </label>
          <textarea
            id="timeline-description"
            required
            maxLength={5000}
            className={`${fieldClass} min-h-32`}
            value={form.description}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? 'timeline-description-error' : undefined}
            onChange={(event) => updateField('description', event.target.value)}
          />
          <div id="timeline-description-error"><FieldError errors={fieldErrors} field="description" /></div>
        </div>
        <div>
          <label htmlFor="timeline-order" className="text-sm font-semibold text-slate-800">
            Display order
          </label>
          <input
            id="timeline-order"
            type="number"
            required
            min={0}
            max={10000}
            step={1}
            className={fieldClass}
            value={form.displayOrder}
            aria-invalid={Boolean(fieldErrors.displayOrder)}
            aria-describedby={fieldErrors.displayOrder ? 'timeline-order-error' : undefined}
            onChange={(event) =>
              updateField(
                'displayOrder',
                event.target.value === '' ? '' : Number(event.target.value),
              )
            }
          />
          <div id="timeline-order-error"><FieldError errors={fieldErrors} field="displayOrder" /></div>
        </div>
        <fieldset className="space-y-4 border-t border-line pt-5">
          <legend className="font-display text-xl font-semibold text-navy">Optional image</legend>
          <p className="text-sm text-slate-600">
            Use an image approved for public use and provide descriptive alt text.
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="timeline-image-file" className="text-sm font-semibold text-slate-800">
                Image
              </label>
              <input
                id="timeline-image-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1`}
                onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
              />
            </div>
            <div>
              <label htmlFor="timeline-image-alt" className="text-sm font-semibold text-slate-800">
                Alt text
              </label>
              <input
                id="timeline-image-alt"
                className={fieldClass}
                maxLength={300}
                value={imageAltText}
                onChange={(event) => setImageAltText(event.target.value)}
              />
            </div>
            <button
              type="button"
              disabled={uploading || !imageFile}
              onClick={() => void uploadImage()}
              className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Upload image'}
            </button>
          </div>
          {image && (
            <div className="flex items-center gap-3 rounded-xl border border-line p-3">
              <img src={image.url} alt="" className="h-20 w-32 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700">{image.altText}</p>
                <button
                  type="button"
                  onClick={() => {
                    updateField('imageId', null);
                    setImage(null);
                  }}
                  className="mt-2 min-h-9 rounded border border-red-200 px-2 text-xs font-semibold text-red-800"
                >
                  Remove image
                </button>
              </div>
            </div>
          )}
        </fieldset>
        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <button
            type="submit"
            disabled={saving || uploading}
            className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : record ? 'Save changes' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void saveEntry(true)}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60"
          >
            Save and preview
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void saveEntry(false, true)}
            className="min-h-11 rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-60"
          >
            Save and publish
          </button>
        </div>
      </form>
    </section>
  );
}

export default function AdminTimelineApp(props: Props) {
  if (props.mode === 'list') return <TimelineList onAuthExpired={props.onAuthExpired} />;
  if (props.mode === 'preview') {
    return <TimelinePreview entryId={props.entryId} onAuthExpired={props.onAuthExpired} />;
  }
  return (
    <TimelineEditor
      mode={props.mode}
      entryId={props.entryId}
      onAuthExpired={props.onAuthExpired}
    />
  );
}
