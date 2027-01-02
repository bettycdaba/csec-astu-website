import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import {
  createAdminHomeContent,
  getAdminHomeContent,
  hideAdminHomeContent,
  listAdminHomeContent,
  publishAdminHomeContent,
  updateAdminHomeContent,
  type AdminHomeContentInput,
} from '../../services/siteContentService';
import type {
  AdminHomeContentView,
  ContentStatus,
  HomeContentKey,
} from '../../types/content';

type Mode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: Mode;
  contentId?: string;
  onAuthExpired: () => void;
};

type HomeForm = {
  key: HomeContentKey;
  heading: string;
  introduction: string;
  summary: string;
};

const keys: HomeContentKey[] = [
  'home.hero',
  'home.history',
  'home.partnership',
];

const titles: Record<HomeContentKey, string> = {
  'home.hero': 'Homepage introduction',
  'home.history': 'Homepage history',
  'home.partnership': 'Partnership invitation',
};

const emptyForm: HomeForm = {
  key: 'home.hero',
  heading: '',
  introduction: '',
  summary: '',
};

function formFromContent(content: AdminHomeContentView): HomeForm {
  return {
    key: content.key,
    heading: content.heading ?? '',
    introduction: content.introduction ?? '',
    summary: content.summary ?? '',
  };
}

function statusLabel(status: ContentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function contentText(content: AdminHomeContentView): string {
  if (content.key === 'home.hero') {
    return [content.heading, content.introduction].filter(Boolean).join('\n\n');
  }
  return content.summary ?? '';
}

function HomePreview({ content }: { content: AdminHomeContentView }) {
  if (content.key === 'home.hero') {
    return (
      <article className="rounded-3xl bg-white p-6 shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-action">
          Adama Science and Technology University
        </p>
        <h2 className="mt-3 font-display text-3xl font-semibold text-navy">
          {content.heading}
        </h2>
        {content.introduction && (
          <p className="mt-4 max-w-2xl whitespace-pre-line text-lg leading-8 text-slate-600">
            {content.introduction}
          </p>
        )}
      </article>
    );
  }
  const isHistory = content.key === 'home.history';
  return (
    <article
      className={
        isHistory
          ? 'rounded-2xl bg-navy p-6 text-white sm:p-8'
          : 'rounded-2xl border border-line bg-white p-6 sm:p-8'
      }
    >
      <h2 className="font-display text-2xl font-semibold">
        {isHistory ? 'Our story' : 'Partner with CSEC ASTU'}
      </h2>
      <p className={`mt-3 whitespace-pre-line leading-7 ${isHistory ? 'text-slate-100' : 'text-slate-600'}`}>
        {content.summary}
      </p>
    </article>
  );
}

function HomeContentList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [contents, setContents] = useState<AdminHomeContentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePageTitle('Homepage Content | Admin');

  useEffect(() => {
    let active = true;
    listAdminHomeContent()
      .then((items) => {
        if (active) setContents(items);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load homepage content.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  const missingKeys = keys.filter(
    (key) => !contents.some((content) => content.key === key),
  );

  async function runAction(content: AdminHomeContentView, action: 'publish' | 'hide') {
    setBusyId(content.id);
    setError(null);
    try {
      if (action === 'publish') {
        await publishAdminHomeContent(content.id, content.version);
      } else {
        await hideAdminHomeContent(content.id, content.version);
      }
      setContents(await listAdminHomeContent());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(errorMessage(caught, 'The homepage content action could not be completed.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            Homepage copy
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Manage the introduction, history overview, and partnership invitation. Draft edits
            stay private until published; homepage section order remains fixed.
          </p>
        </div>
        {missingKeys.length > 0 && (
          <Link
            href="/admin/homepage-content/new"
            className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white"
          >
            Add homepage copy
          </Link>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading homepage content...</p>
      ) : contents.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No homepage copy has been created yet.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {contents.map((content) => (
            <li key={content.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">
                      {content.title}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                      {statusLabel(content.status)}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-600">
                    {contentText(content)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/homepage-content/${content.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/homepage-content/${content.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Edit
                  </Link>
                  {content.status === 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === content.id}
                      onClick={() => void runAction(content, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === content.id}
                      onClick={() => void runAction(content, 'publish')}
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

function HomeContentPreview({
  contentId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { contentId?: string }) {
  const [content, setContent] = useState<AdminHomeContentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageTitle(content ? `Preview ${content.title} | Admin` : 'Homepage preview | Admin');

  useEffect(() => {
    let active = true;
    if (!contentId) {
      setError('A homepage content ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminHomeContent(contentId)
      .then((item) => {
        if (active) setContent(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load this homepage preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contentId, onAuthExpired]);

  if (loading) return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!content) return null;
  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Private preview</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">{content.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            This draft remains private until published.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/homepage-content/${content.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/homepage-content"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to homepage copy
          </Link>
        </div>
      </div>
      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
        {statusLabel(content.status)}
      </span>
      <HomePreview content={content} />
    </section>
  );
}

function HomeContentEditor({
  mode,
  contentId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { mode: 'new' | 'edit'; contentId?: string }) {
  const [form, setForm] = useState<HomeForm>(emptyForm);
  const [record, setRecord] = useState<AdminHomeContentView | null>(null);
  const [existingKeys, setExistingKeys] = useState<HomeContentKey[]>([]);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  usePageTitle(mode === 'new' ? 'New Homepage Copy | Admin' : 'Edit Homepage Copy | Admin');

  useEffect(() => {
    let active = true;
    if (mode === 'new') {
      listAdminHomeContent()
        .then((items) => {
          if (!active) return;
          const existing = items.map((item) => item.key);
          setExistingKeys(existing);
          const missing = keys.find((key) => !existing.includes(key));
          if (missing) setForm((current) => ({ ...current, key: missing }));
        })
        .catch((caught: unknown) => {
          if (!active) return;
          if (caught instanceof ApiError && caught.status === 401) {
            onAuthExpired();
            return;
          }
          setError(errorMessage(caught, 'Could not load available homepage copy.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
    if (!contentId) {
      setError('A homepage content ID is required to edit.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getAdminHomeContent(contentId)
      .then((item) => {
        if (!active) return;
        setRecord(item);
        setForm(formFromContent(item));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load this homepage content.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, contentId, onAuthExpired]);

  function updateField<K extends keyof HomeForm>(key: K, value: HomeForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function buildInput(): AdminHomeContentInput | null {
    const errors: Record<string, string[]> = {};
    if (form.key === 'home.hero') {
      if (!form.heading.trim()) errors.heading = ['Heading is required.'];
      if (!form.introduction.trim()) errors.introduction = ['Introduction is required.'];
      if (form.heading.trim().startsWith('[Placeholder]')) {
        errors.heading = ['Replace placeholder wording with CSEC-approved text.'];
      }
      if (form.introduction.trim().startsWith('[Placeholder]')) {
        errors.introduction = ['Replace placeholder wording with CSEC-approved text.'];
      }
    } else {
      if (!form.summary.trim()) errors.summary = ['Text is required.'];
      if (form.summary.trim().startsWith('[Placeholder]')) {
        errors.summary = ['Replace placeholder wording with CSEC-approved text.'];
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Please correct the highlighted fields.');
      return null;
    }
    if (form.key === 'home.hero') {
      return {
        key: form.key,
        heading: form.heading.trim(),
        introduction: form.introduction.trim(),
      };
    }
    return { key: form.key, summary: form.summary.trim() };
  }

  async function save(publishAfterSave: boolean, previewAfterSave = false) {
    setError(null);
    setFieldErrors({});
    const input = buildInput();
    if (!input) return;
    setSaving(true);
    try {
      const saved = record
        ? await updateAdminHomeContent(record.id, input, record.version)
        : await createAdminHomeContent(input);
      setRecord(saved);
      const result = publishAfterSave
        ? await publishAdminHomeContent(saved.id, saved.version)
        : saved;
      setRecord(result);
      setForm(formFromContent(result));
      if (previewAfterSave) {
        navigate(`/admin/homepage-content/${result.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/homepage-content/${result.id}`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(errorMessage(caught, 'Could not save this homepage content.'));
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

  if (loading) return <p className="text-sm text-slate-600">Loading homepage content...</p>;
  const availableKeys = keys.filter((key) => !existingKeys.includes(key));
  const activeKey = record?.key ?? form.key;

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new' ? 'Add homepage copy' : `Edit ${record?.title ?? 'homepage copy'}`}
          </h1>
          {record && <p className="mt-2 text-sm text-slate-600">{statusLabel(record.status)} · Version {record.version}</p>}
        </div>
        <Link
          href="/admin/homepage-content"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
        >
          Back to homepage copy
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
        {mode === 'new' ? (
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Homepage section
            <select
              value={form.key}
              disabled={availableKeys.length === 0}
              onChange={(event) => {
                const selected = keys.find((key) => key === event.target.value);
                if (selected) updateField('key', selected);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal"
            >
              {availableKeys.map((key) => (
                <option key={key} value={key}>{titles[key]}</option>
              ))}
            </select>
            {availableKeys.length === 0 && (
              <span className="text-sm font-normal text-slate-600">
                All supported homepage copy has already been created.
              </span>
            )}
          </label>
        ) : (
          <p className="text-sm font-semibold text-slate-700">{titles[activeKey]}</p>
        )}
        {activeKey === 'home.hero' ? (
          <>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Heading
              <input
                required
                maxLength={160}
                value={form.heading}
                aria-invalid={Boolean(fieldErrors.heading)}
                onChange={(event) => updateField('heading', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
              />
              {(fieldErrors.heading ?? []).map((message) => <span key={message} className="text-sm text-red-700">{message}</span>)}
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Introduction
              <textarea
                required
                maxLength={5000}
                rows={6}
                value={form.introduction}
                aria-invalid={Boolean(fieldErrors.introduction)}
                onChange={(event) => updateField('introduction', event.target.value)}
                className="resize-y rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
              />
              {(fieldErrors.introduction ?? []).map((message) => <span key={message} className="text-sm text-red-700">{message}</span>)}
            </label>
          </>
        ) : (
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            {activeKey === 'home.history' ? 'History overview' : 'Partnership invitation'}
            <textarea
              required
              maxLength={5000}
              rows={8}
              value={form.summary}
              aria-invalid={Boolean(fieldErrors.summary)}
              onChange={(event) => updateField('summary', event.target.value)}
              className="resize-y rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
            {(fieldErrors.summary ?? []).map((message) => <span key={message} className="text-sm text-red-700">{message}</span>)}
          </label>
        )}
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
          <h2 className="mb-3 font-display text-lg font-semibold text-navy">Draft preview</h2>
          <HomePreview content={{ ...record, ...form }} />
        </div>
      )}
    </section>
  );
}

export default function AdminHomeContentApp({ mode, contentId, onAuthExpired }: Props) {
  if (mode === 'list') return <HomeContentList onAuthExpired={onAuthExpired} />;
  if (mode === 'preview') {
    return <HomeContentPreview contentId={contentId} onAuthExpired={onAuthExpired} />;
  }
  return (
    <HomeContentEditor
      mode={mode}
      contentId={contentId}
      onAuthExpired={onAuthExpired}
    />
  );
}
