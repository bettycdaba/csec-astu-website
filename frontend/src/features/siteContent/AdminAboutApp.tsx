import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import type {
  AboutSectionKey,
  AdminAboutSectionView,
  ContentStatus,
} from '../../types/content';
import {
  createAdminAboutSection,
  getAdminAboutSection,
  hideAdminAboutSection,
  listAdminAboutSections,
  publishAdminAboutSection,
  updateAdminAboutSection,
  type AdminAboutSectionInput,
} from '../../services/siteContentService';

type Mode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: Mode;
  sectionId?: string;
  onAuthExpired: () => void;
};

type AboutForm = {
  key: AboutSectionKey;
  text: string;
  displayOrder: string;
};

const sectionLabels: Record<AboutSectionKey, string> = {
  'about.introduction': 'Who we are',
  'about.mission': 'Mission',
  'about.vision': 'Vision',
};
const sectionKeys = Object.keys(sectionLabels) as AboutSectionKey[];

const emptyForm: AboutForm = {
  key: 'about.introduction',
  text: '',
  displayOrder: '0',
};

function formFromSection(section: AdminAboutSectionView): AboutForm {
  return {
    key: section.key,
    text: section.text,
    displayOrder: String(section.display_order),
  };
}

function statusLabel(status: ContentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function AboutContent({ section }: { section: Pick<AdminAboutSectionView, 'title' | 'text'> }) {
  return (
    <article className="rounded-2xl border border-line bg-white p-6">
      <h2 className="font-display text-2xl font-bold text-navy">{section.title}</h2>
      <p className="mt-4 whitespace-pre-line leading-7 text-slate-600">{section.text}</p>
    </article>
  );
}

function AboutList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [sections, setSections] = useState<AdminAboutSectionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePageTitle('About Content | Admin');

  useEffect(() => {
    let active = true;
    listAdminAboutSections()
      .then((items) => {
        if (active) setSections(items);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load About content.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  async function runAction(section: AdminAboutSectionView, action: 'publish' | 'hide') {
    setBusyId(section.id);
    setError(null);
    try {
      if (action === 'publish') {
        await publishAdminAboutSection(section.id);
      } else {
        await hideAdminAboutSection(section.id);
      }
      setSections(await listAdminAboutSections());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(errorMessage(caught, 'The About content action could not be completed.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">About page content</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Edit the club introduction, mission, and vision. Only published sections appear
            publicly.
          </p>
        </div>
        <Link
          href="/admin/about-content/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white"
        >
          Add section
        </Link>
      </div>
      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading About content...</p>
      ) : sections.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No About sections have been created yet.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {sections.map((section) => (
            <li key={section.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">{section.title}</h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                      {statusLabel(section.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">Order {section.display_order}</p>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{section.text}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/about-content/${section.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/about-content/${section.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Edit
                  </Link>
                  {section.status === 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === section.id}
                      onClick={() => void runAction(section, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === section.id}
                      onClick={() => void runAction(section, 'publish')}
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

function AboutPreview({
  sectionId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { sectionId?: string }) {
  const [section, setSection] = useState<AdminAboutSectionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageTitle(section ? `Preview ${section.title} | Admin` : 'About preview | Admin');

  useEffect(() => {
    let active = true;
    if (!sectionId) {
      setError('An About section ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminAboutSection(sectionId)
      .then((item) => {
        if (active) setSection(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load this About preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sectionId, onAuthExpired]);

  if (loading) return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!section) return null;
  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Private preview</p>
          <p className="mt-1 text-sm text-slate-600">
            This section remains private until published.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/about-content/${section.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/about-content"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to About content
          </Link>
        </div>
      </div>
      <span className="mb-4 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
        {statusLabel(section.status)}
      </span>
      <AboutContent section={section} />
    </section>
  );
}

function AboutEditor({
  mode,
  sectionId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { mode: 'new' | 'edit'; sectionId?: string }) {
  const [form, setForm] = useState<AboutForm>(emptyForm);
  const [record, setRecord] = useState<AdminAboutSectionView | null>(null);
  const [existingKeys, setExistingKeys] = useState<AboutSectionKey[]>([]);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  usePageTitle(mode === 'new' ? 'New About Section | Admin' : 'Edit About Section | Admin');

  useEffect(() => {
    let active = true;
    if (mode === 'new') {
      listAdminAboutSections()
        .then((items) => {
          if (!active) return;
          const existing = items.map((item) => item.key);
          setExistingKeys(existing);
          const missing = sectionKeys.find((key) => !existing.includes(key));
          if (missing) {
            setForm((current) => ({ ...current, key: missing }));
          }
        })
        .catch((caught: unknown) => {
          if (!active) return;
          if (caught instanceof ApiError && caught.status === 401) {
            onAuthExpired();
            return;
          }
          setError(errorMessage(caught, 'Could not load available About sections.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
    if (!sectionId) {
      setError('An About section ID is required to edit.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getAdminAboutSection(sectionId)
      .then((item) => {
        if (!active) return;
        setRecord(item);
        setForm(formFromSection(item));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load this About section.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, sectionId, onAuthExpired]);

  function updateField<K extends keyof AboutForm>(key: K, value: AboutForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function buildInput(): AdminAboutSectionInput | null {
    const errors: Record<string, string[]> = {};
    if (!form.text.trim()) errors.text = ['Text is required.'];
    if (form.text.trim().startsWith('[Placeholder]')) {
      errors.text = ['Replace placeholder wording with CSEC-approved text.'];
    }
    const order = Number(form.displayOrder);
    if (!Number.isInteger(order) || order < 0 || order > 10000) {
      errors.displayOrder = ['Enter a whole number from 0 through 10000.'];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Please correct the highlighted fields.');
      return null;
    }
    return {
      key: form.key,
      text: form.text.trim(),
      displayOrder: order,
    };
  }

  async function save(publishAfterSave: boolean, previewAfterSave = false) {
    setError(null);
    setFieldErrors({});
    const input = buildInput();
    if (!input) return;
    setSaving(true);
    try {
      const saved = record
        ? await updateAdminAboutSection(record.id, input, record.version)
        : await createAdminAboutSection(input);
      setRecord(saved);
      setForm(formFromSection(saved));
      if (publishAfterSave) {
        await publishAdminAboutSection(saved.id);
      }
      if (previewAfterSave) {
        navigate(`/admin/about-content/${saved.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/about-content/${saved.id}`);
      } else {
        setRecord(await getAdminAboutSection(saved.id));
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(errorMessage(caught, 'Could not save this About section.'));
      if (caught instanceof ApiError && caught.fieldErrors) {
        setFieldErrors(caught.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(false);
  }

  if (loading) return <p className="text-sm text-slate-600">Loading About content...</p>;
  const availableKeys = sectionKeys.filter((key) => !existingKeys.includes(key));

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new' ? 'Add About section' : `Edit ${record?.title ?? 'About section'}`}
          </h1>
          {record && <p className="mt-2 text-sm text-slate-600">{statusLabel(record.status)} · Version {record.version}</p>}
        </div>
        <Link
          href="/admin/about-content"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
        >
          Back to About content
        </Link>
      </div>
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          {Object.keys(fieldErrors).map((field) => (
            <div key={field}>
              {(fieldErrors[field] ?? []).map((message) => <p key={message}>{message}</p>)}
            </div>
          ))}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-line bg-white p-5 sm:p-7">
        {mode === 'new' && (
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Section
            <select
              value={form.key}
              disabled={availableKeys.length === 0}
              onChange={(event) => {
                const selected = sectionKeys.find((key) => key === event.target.value);
                if (selected) updateField('key', selected);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal"
            >
              {availableKeys.map((key) => (
                <option key={key} value={key}>{sectionLabels[key]}</option>
              ))}
            </select>
            {availableKeys.length === 0 && (
              <span className="text-sm font-normal text-slate-600">
                All supported About sections have already been created.
              </span>
            )}
          </label>
        )}
        {record && <p className="text-sm text-slate-600">{record.title}</p>}
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          About text
          <textarea
            required
            maxLength={5000}
            rows={8}
            value={form.text}
            aria-invalid={Boolean(fieldErrors.text)}
            onChange={(event) => updateField('text', event.target.value)}
            className="resize-y rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
          />
          {(fieldErrors.text ?? []).map((message) => <span key={message} className="text-sm text-red-700">{message}</span>)}
        </label>
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Display order
          <input
            type="number"
            min="0"
            max="10000"
            step="1"
            value={form.displayOrder}
            aria-invalid={Boolean(fieldErrors.displayOrder)}
            onChange={(event) => updateField('displayOrder', event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
          />
          {(fieldErrors.displayOrder ?? []).map((message) => <span key={message} className="text-sm text-red-700">{message}</span>)}
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving || (mode === 'new' && availableKeys.length === 0)}
            className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={saving || (mode === 'new' && availableKeys.length === 0)}
            onClick={() => void save(false, true)}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60"
          >
            Save and preview
          </button>
          <button
            type="button"
            disabled={saving || (mode === 'new' && availableKeys.length === 0)}
            onClick={() => void save(true)}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60"
          >
            Save and publish
          </button>
        </div>
      </form>
      {record && (
        <div className="mt-6">
          <h2 className="mb-3 font-display text-lg font-semibold text-navy">Preview</h2>
          <AboutContent section={record} />
        </div>
      )}
    </section>
  );
}

export default function AdminAboutApp({ mode, sectionId, onAuthExpired }: Props) {
  if (mode === 'list') return <AboutList onAuthExpired={onAuthExpired} />;
  if (mode === 'preview') {
    return <AboutPreview sectionId={sectionId} onAuthExpired={onAuthExpired} />;
  }
  return (
    <AboutEditor
      mode={mode}
      sectionId={sectionId}
      onAuthExpired={onAuthExpired}
    />
  );
}
