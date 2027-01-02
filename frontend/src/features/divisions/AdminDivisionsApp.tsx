import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import {
  createAdminDivision,
  deleteAdminDivision,
  getAdminDivision,
  hideAdminDivision,
  listAdminDivisions,
  publishAdminDivision,
  updateAdminDivision,
  uploadDivisionImage,
  type AdminDivisionInput,
} from '../../services/divisionService';
import type { UploadedEventImage } from '../../services/eventService';
import type {
  AdminDivisionView,
  ContentStatus,
  DivisionView,
} from '../../types/content';

type DivisionMode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: DivisionMode;
  divisionId?: string;
  onAuthExpired: () => void;
};

type DivisionForm = AdminDivisionInput;

const emptyForm: DivisionForm = {
  name: '',
  slug: '',
  description: '',
  capabilities: [],
  technologies: [],
  activities: null,
  displayOrder: 0,
  mediaIds: [],
};

const fieldClass =
  'mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-action';

function messageForError(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function contentStatusLabel(status: ContentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function linesToList(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function listToLines(value: string[]): string {
  return value.join('\n');
}

function formFromDivision(division: AdminDivisionView): DivisionForm {
  return {
    name: division.name,
    slug: division.slug,
    description: division.description,
    capabilities: division.capabilities,
    technologies: division.technologies,
    activities: division.activities,
    displayOrder: division.display_order,
    mediaIds: division.media.map((media) => media.id),
  };
}

function StatusBadge({ status }: { status: ContentStatus }) {
  const styles: Record<ContentStatus, string> = {
    draft: 'bg-amber-100 text-amber-900',
    published: 'bg-emerald-100 text-emerald-900',
    hidden: 'bg-slate-200 text-slate-700',
  };
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {contentStatusLabel(status)}
    </span>
  );
}

function DivisionList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [divisions, setDivisions] = useState<AdminDivisionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePageTitle('Divisions | Admin | CSEC ASTU');

  useEffect(() => {
    let active = true;
    listAdminDivisions()
      .then((items) => {
        if (active) {
          setDivisions(items);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(
          messageForError(
            caught,
            'Could not load divisions. Please try again.',
          ),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  async function runAction(
    division: AdminDivisionView,
    action: 'publish' | 'hide' | 'delete',
  ): Promise<void> {
    setBusyId(division.id);
    setError(null);
    try {
      if (action === 'delete') {
        if (
          !window.confirm(`Delete "${division.name}"? Linked gallery and event associations will be removed. This cannot be undone.`)
        )
          return;
        await deleteAdminDivision(division.id, division.version);
        setDivisions((items) =>
          items.filter((item) => item.id !== division.id),
        );
      } else {
        const updated =
          action === 'publish'
            ? await publishAdminDivision(division.id, division.version)
            : await hideAdminDivision(division.id, division.version);
        setDivisions((items) =>
          items.map((item) => (item.id === updated.id ? updated : item)),
        );
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(
        messageForError(caught, 'The division action could not be completed.'),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">
            Content
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            Divisions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Create and publish division profiles, including approved gallery
            images.
          </p>
        </div>
        <Link
          href="/admin/divisions/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action/90"
        >
          Create division
        </Link>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading divisions...</p>
      ) : divisions.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No divisions have been created yet.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {divisions.map((division) => (
            <li
              key={division.id}
              className="rounded-2xl border border-line bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">
                      {division.name}
                    </h2>
                    <StatusBadge status={division.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    /divisions/{division.slug} · Order {division.display_order}{' '}
                    · {division.project_count} linked project
                    {division.project_count === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/divisions/${division.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/divisions/${division.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
                  >
                    Edit
                  </Link>
                  {division.status !== 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === division.id}
                      onClick={() => void runAction(division, 'publish')}
                      className="min-h-10 rounded-lg bg-action px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Publish
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === division.id}
                      onClick={() => void runAction(division, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      busyId === division.id || division.status === 'published' || division.project_count > 0
                    }
                    title={
                      division.status === 'published'
                        ? 'Hide the division before deleting it.'
                        : division.project_count > 0
                        ? 'Reassign all linked projects before deleting this division.'
                        : undefined
                    }
                    onClick={() => void runAction(division, 'delete')}
                    className="min-h-10 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                {division.description}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DivisionPreview({
  divisionId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { divisionId?: string }) {
  const [division, setDivision] = useState<AdminDivisionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageTitle(
    division ? `Preview ${division.name} | Admin` : 'Division preview | Admin',
  );

  useEffect(() => {
    let active = true;
    if (!divisionId) {
      setError('A division ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminDivision(divisionId)
      .then((item) => {
        if (active) setDivision(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(
          messageForError(caught, 'Could not load this division preview.'),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [divisionId, onAuthExpired]);

  if (loading)
    return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error)
    return (
      <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
        {error}
      </p>
    );
  if (!division) return null;

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">
            Private preview
          </p>
          <p className="mt-1 text-sm text-slate-600">
            This content is not visible on the public site until published.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/divisions/${division.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/divisions"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to divisions
          </Link>
        </div>
      </div>
      <DivisionContent division={division} />
    </section>
  );
}

function DivisionContent({ division }: { division: DivisionView }) {
  return (
    <article className="mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-action">
        Division
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-navy">
        {division.name}
      </h1>
      <p className="mt-4 whitespace-pre-line leading-7 text-slate-700">
        {division.description}
      </p>
      {division.capabilities.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-semibold text-navy">
            Capabilities
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {division.capabilities.map((item) => (
              <li
                key={item}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}
      {division.technologies.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-semibold text-navy">
            Technologies
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {division.technologies.map((item) => (
              <li
                key={item}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-slate-700"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}
      {division.activities && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-semibold text-navy">
            Activities and workshops
          </h2>
          <p className="mt-3 whitespace-pre-line leading-7 text-slate-600">
            {division.activities}
          </p>
        </section>
      )}
      {division.media.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 font-display text-xl font-semibold text-navy">
            Gallery
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {division.media.map((image) => (
              <img
                key={image.id}
                src={image.url}
                alt={image.alt_text}
                width={image.width}
                height={image.height}
                loading="lazy"
                className="aspect-[3/2] w-full rounded-2xl object-cover"
              />
            ))}
          </div>
        </section>
      )}
      {division.projects.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-semibold text-navy">
            Related projects
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {division.projects.map((project) => (
              <li
                key={project.id}
                className="rounded-xl border border-line p-4"
              >
                <Link
                  href={`/projects/${project.slug}`}
                  className="font-semibold text-action hover:underline"
                >
                  {project.title}
                </Link>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {project.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function DivisionEditor({
  mode,
  divisionId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & {
  mode: 'new' | 'edit';
  divisionId?: string;
}) {
  const [form, setForm] = useState<DivisionForm>(emptyForm);
  const [record, setRecord] = useState<AdminDivisionView | null>(null);
  const [images, setImages] = useState<UploadedEventImage[]>([]);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [altText, setAltText] = useState('');

  usePageTitle(
    mode === 'new' ? 'New Division | Admin' : 'Edit Division | Admin',
  );

  useEffect(() => {
    let active = true;
    if (mode === 'new') return;
    if (!divisionId) {
      setError('A division ID is required to edit.');
      setLoading(false);
      return;
    }
    getAdminDivision(divisionId)
      .then((item) => {
        if (!active) return;
        setRecord(item);
        setForm(formFromDivision(item));
        setImages(
          item.media.map((media) => ({
            id: media.id,
            url: media.url,
            altText: media.alt_text,
            width: media.width,
            height: media.height,
          })),
        );
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this division.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [divisionId, mode, onAuthExpired]);

  function updateField<K extends keyof DivisionForm>(
    key: K,
    value: DivisionForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function uploadImage(): Promise<void> {
    if (!selectedFile || !altText.trim()) {
      setError(
        'Choose an image and provide descriptive alt text before uploading.',
      );
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const image = await uploadDivisionImage(selectedFile, altText.trim());
      setImages((current) => [...current, image]);
      setForm((current) => ({
        ...current,
        mediaIds: [...current.mediaIds, image.id],
      }));
      setSelectedFile(null);
      setAltText('');
      const input = document.getElementById('division-image-file');
      if (input instanceof HTMLInputElement) input.value = '';
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'Image upload failed.'));
    } finally {
      setUploading(false);
    }
  }

  function moveImage(index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (target < 0 || target >= form.mediaIds.length) return;
    const mediaIds = [...form.mediaIds];
    [mediaIds[index], mediaIds[target]] = [mediaIds[target]!, mediaIds[index]!];
    updateField('mediaIds', mediaIds);
  }

  function removeImage(id: string): void {
    updateField(
      'mediaIds',
      form.mediaIds.filter((mediaId) => mediaId !== id),
    );
  }

  async function saveDivision(
    previewAfterSave: boolean,
    publishAfterSave = false,
  ): Promise<void> {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = record
        ? await updateAdminDivision(record.id, form, record.version)
        : await createAdminDivision(form);
      setRecord(saved);
      setForm(formFromDivision(saved));
      setImages(
        saved.media.map((media) => ({
          id: media.id,
          url: media.url,
          altText: media.alt_text,
          width: media.width,
          height: media.height,
        })),
      );
      if (publishAfterSave) {
        const published = await publishAdminDivision(saved.id, saved.version);
        setRecord(published);
        setNotice(
          'Division published. It is now available on the public site.',
        );
      } else {
        setNotice('Division saved.');
      }
      if (previewAfterSave) {
        navigate(`/admin/divisions/${saved.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/divisions/${saved.id}`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'Could not save this division.'));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void saveDivision(false);
  }

  if (loading)
    return <p className="text-sm text-slate-600">Loading division...</p>;

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">
            Content
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new'
              ? 'Create division'
              : `Edit ${record?.name ?? 'division'}`}
          </h1>
          {record && (
            <p className="mt-2 text-sm text-slate-600">
              <StatusBadge status={record.status} />{' '}
              <span className="ml-2">Version {record.version}</span>
            </p>
          )}
        </div>
        <Link
          href="/admin/divisions"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
        >
          Back to divisions
        </Link>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {notice}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-line bg-white p-5 sm:p-7"
      >
        <div>
          <label
            htmlFor="division-name"
            className="text-sm font-semibold text-slate-800"
          >
            Division name
          </label>
          <input
            id="division-name"
            className={fieldClass}
            value={form.name}
            required
            maxLength={160}
            onChange={(event) => updateField('name', event.target.value)}
          />
        </div>
        <div>
          <label
            htmlFor="division-slug"
            className="text-sm font-semibold text-slate-800"
          >
            URL slug
          </label>
          <input
            id="division-slug"
            className={fieldClass}
            value={form.slug}
            required
            maxLength={160}
            pattern="[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*"
            onChange={(event) => updateField('slug', event.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">
            Public URL: /divisions/{form.slug || 'your-slug'}
          </p>
        </div>
        <div>
          <label
            htmlFor="division-description"
            className="text-sm font-semibold text-slate-800"
          >
            Description
          </label>
          <textarea
            id="division-description"
            className={`${fieldClass} min-h-32`}
            value={form.description}
            required
            minLength={10}
            maxLength={5000}
            onChange={(event) => updateField('description', event.target.value)}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="division-capabilities"
              className="text-sm font-semibold text-slate-800"
            >
              Capabilities (one per line)
            </label>
            <textarea
              id="division-capabilities"
              className={`${fieldClass} min-h-32`}
              value={listToLines(form.capabilities)}
              onChange={(event) =>
                updateField('capabilities', linesToList(event.target.value))
              }
            />
          </div>
          <div>
            <label
              htmlFor="division-technologies"
              className="text-sm font-semibold text-slate-800"
            >
              Technologies (one per line)
            </label>
            <textarea
              id="division-technologies"
              className={`${fieldClass} min-h-32`}
              value={listToLines(form.technologies)}
              onChange={(event) =>
                updateField('technologies', linesToList(event.target.value))
              }
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="division-activities"
            className="text-sm font-semibold text-slate-800"
          >
            Activities and workshops
          </label>
          <textarea
            id="division-activities"
            className={`${fieldClass} min-h-32`}
            value={form.activities ?? ''}
            maxLength={5000}
            onChange={(event) =>
              updateField('activities', event.target.value || null)
            }
          />
        </div>
        <div>
          <label
            htmlFor="division-order"
            className="text-sm font-semibold text-slate-800"
          >
            Display order
          </label>
          <input
            id="division-order"
            type="number"
            min={0}
            max={10000}
            step={1}
            className={fieldClass}
            value={form.displayOrder}
            onChange={(event) =>
              updateField('displayOrder', Number(event.target.value))
            }
          />
        </div>

        <fieldset className="space-y-4 border-t border-line pt-5">
          <legend className="font-display text-xl font-semibold text-navy">
            Approved gallery images
          </legend>
          <p className="text-sm text-slate-600">
            Upload only images approved for public use. Each image needs
            descriptive alt text.
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label
                htmlFor="division-image-file"
                className="text-sm font-semibold text-slate-800"
              >
                Image
              </label>
              <input
                id="division-image-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1`}
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] ?? null)
                }
              />
            </div>
            <div>
              <label
                htmlFor="division-image-alt"
                className="text-sm font-semibold text-slate-800"
              >
                Alt text
              </label>
              <input
                id="division-image-alt"
                className={fieldClass}
                value={altText}
                maxLength={300}
                onChange={(event) => setAltText(event.target.value)}
              />
            </div>
            <button
              type="button"
              disabled={uploading || !selectedFile}
              onClick={() => void uploadImage()}
              className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Upload image'}
            </button>
          </div>
          {form.mediaIds.length > 0 && (
            <ol className="grid gap-3 sm:grid-cols-2">
              {form.mediaIds.map((id, index) => {
                const image = images.find((item) => item.id === id);
                if (!image) return null;
                return (
                  <li
                    key={id}
                    className="flex gap-3 rounded-xl border border-line p-3"
                  >
                    <img
                      src={image.url}
                      alt=""
                      className="h-20 w-28 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm text-slate-700">
                        {image.altText}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveImage(index, -1)}
                          className="min-h-9 rounded border border-line px-2 text-xs font-semibold disabled:opacity-50"
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          disabled={index === form.mediaIds.length - 1}
                          onClick={() => moveImage(index, 1)}
                          className="min-h-9 rounded border border-line px-2 text-xs font-semibold disabled:opacity-50"
                        >
                          Move down
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImage(id)}
                          className="min-h-9 rounded border border-red-200 px-2 text-xs font-semibold text-red-800"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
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
            onClick={() => void saveDivision(true)}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60"
          >
            Save and preview
          </button>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void saveDivision(false, true)}
            className="min-h-11 rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-60"
          >
            Save and publish
          </button>
        </div>
      </form>
    </section>
  );
}

export default function AdminDivisionsApp(props: Props) {
  if (props.mode === 'list')
    return <DivisionList onAuthExpired={props.onAuthExpired} />;
  if (props.mode === 'preview') {
    return (
      <DivisionPreview
        divisionId={props.divisionId}
        onAuthExpired={props.onAuthExpired}
      />
    );
  }
  return (
    <DivisionEditor
      mode={props.mode}
      divisionId={props.divisionId}
      onAuthExpired={props.onAuthExpired}
    />
  );
}
