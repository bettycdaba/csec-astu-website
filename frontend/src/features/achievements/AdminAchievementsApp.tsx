import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import {
  createAdminAchievement,
  getAdminAchievement,
  hideAdminAchievement,
  listAdminAchievements,
  publishAdminAchievement,
  updateAdminAchievement,
  type AdminAchievementInput,
} from '../../services/achievementService';
import type {
  AdminAchievementView,
  AchievementView,
  ContentStatus,
} from '../../types/content';

type AchievementMode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: AchievementMode;
  achievementId?: string;
  onAuthExpired: () => void;
};

type AchievementForm = Omit<AdminAchievementInput, 'year'> & {
  year: number | '';
};

type FieldErrors = Record<string, string[]>;

const emptyForm: AchievementForm = {
  title: '',
  description: '',
  year: '',
  evidence: null,
  isVerified: false,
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

function formFromAchievement(achievement: AdminAchievementView): AchievementForm {
  return {
    title: achievement.title,
    description: achievement.description,
    year: achievement.year ?? '',
    evidence: achievement.evidence,
    isVerified: achievement.is_verified,
    displayOrder: achievement.display_order,
  };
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

function FieldErrorSummary({ errors }: { errors: FieldErrors }) {
  return (
    <ul className="mt-2 list-inside list-disc text-sm">
      {Object.entries(errors).map(([field, messages]) => (
        <li key={field}>
          <span className="font-semibold">{field}:</span> {messages.join(' ')}
        </li>
      ))}
    </ul>
  );
}

function AchievementList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [achievements, setAchievements] = useState<AdminAchievementView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  usePageTitle('Achievements | Admin | CSEC ASTU');

  useEffect(() => {
    let active = true;
    listAdminAchievements()
      .then((items) => {
        if (active) {
          setAchievements(items);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load achievements.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  async function runAction(
    achievement: AdminAchievementView,
    action: 'publish' | 'hide',
  ): Promise<void> {
    setBusyId(achievement.id);
    setError(null);
    setFieldErrors({});
    try {
      const updated =
        action === 'publish'
          ? await publishAdminAchievement(achievement.id, achievement.version)
          : await hideAdminAchievement(achievement.id, achievement.version);
      setAchievements((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'The achievement action could not be completed.'));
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
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">Achievements</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Publish verified achievements only. The homepage displays up to three in the selected
            order.
          </p>
        </div>
        <Link
          href="/admin/achievements/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white"
        >
          Add achievement
        </Link>
      </div>

      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <FieldErrorSummary errors={fieldErrors} />
        </div>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading achievements...</p>
      ) : achievements.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No achievements have been created yet.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {achievements.map((achievement) => (
            <li key={achievement.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">{achievement.title}</h2>
                    <StatusBadge status={achievement.status} />
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${achievement.is_verified ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
                      {achievement.is_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {achievement.year ?? 'Year not supplied'} · Order {achievement.display_order}
                  </p>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                    {achievement.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/achievements/${achievement.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/achievements/${achievement.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Edit
                  </Link>
                  {achievement.status === 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === achievement.id}
                      onClick={() => void runAction(achievement, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === achievement.id}
                      onClick={() => void runAction(achievement, 'publish')}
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

function AchievementContent({ achievement }: { achievement: AchievementView }) {
  return (
    <article className="rounded-2xl border border-line bg-white p-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-action">Achievement</p>
      <h2 className="mt-2 font-display text-2xl font-bold text-navy">{achievement.title}</h2>
      {achievement.year !== null && (
        <p className="mt-1 text-sm font-medium text-slate-500">{achievement.year}</p>
      )}
      <p className="mt-4 whitespace-pre-line leading-7 text-slate-600">{achievement.description}</p>
      {achievement.evidence && (
        <a
          className="mt-4 inline-flex font-semibold text-action underline"
          href={achievement.evidence}
          target="_blank"
          rel="noreferrer"
        >
          Evidence<span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </article>
  );
}

function AchievementPreview({
  achievementId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { achievementId?: string }) {
  const [achievement, setAchievement] = useState<AdminAchievementView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageTitle(achievement ? `Preview ${achievement.title} | Admin` : 'Achievement preview | Admin');

  useEffect(() => {
    let active = true;
    if (!achievementId) {
      setError('An achievement ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminAchievement(achievementId)
      .then((item) => {
        if (active) setAchievement(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this achievement preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [achievementId, onAuthExpired]);

  if (loading) return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!achievement) return null;

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Private preview</p>
          <p className="mt-1 text-sm text-slate-600">
            This achievement is not visible publicly until it is verified and published.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/achievements/${achievement.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/achievements"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to achievements
          </Link>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <StatusBadge status={achievement.status} />
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${achievement.is_verified ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
          {achievement.is_verified ? 'Verified' : 'Unverified'}
        </span>
      </div>
      <AchievementContent achievement={achievement} />
    </section>
  );
}

function AchievementEditor({
  mode,
  achievementId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { mode: 'new' | 'edit'; achievementId?: string }) {
  const [form, setForm] = useState<AchievementForm>(emptyForm);
  const [record, setRecord] = useState<AdminAchievementView | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  usePageTitle(mode === 'new' ? 'New Achievement | Admin' : 'Edit Achievement | Admin');

  useEffect(() => {
    let active = true;
    if (mode === 'new') {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    if (!achievementId) {
      setError('An achievement ID is required to edit.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getAdminAchievement(achievementId)
      .then((item) => {
        if (!active) return;
        setRecord(item);
        setForm(formFromAchievement(item));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this achievement.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [achievementId, mode, onAuthExpired]);

  function updateField<K extends keyof AchievementForm>(
    key: K,
    value: AchievementForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function validateAndBuildInput(): AdminAchievementInput | null {
    const errors: FieldErrors = {};
    if (!form.title.trim()) errors.title = ['Title is required.'];
    if (!form.description.trim()) errors.description = ['Description is required.'];
    if (
      form.year !== '' &&
      (!Number.isInteger(form.year) || form.year < 2000 || form.year > 2100)
    ) {
      errors.year = ['Enter a whole year from 2000 through 2100, or leave it blank.'];
    }
    if (record?.status === 'published' && record.is_verified && !form.isVerified) {
      errors.isVerified = ['Hide this item before changing its verified status.'];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Please correct the highlighted fields.');
      return null;
    }
    return {
      title: form.title.trim(),
      description: form.description.trim(),
      year: form.year === '' ? null : form.year,
      evidence: form.evidence?.trim() || null,
      isVerified: form.isVerified,
      displayOrder: Number(form.displayOrder),
    };
  }

  async function saveAchievement(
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
        ? await updateAdminAchievement(record.id, input, record.version)
        : await createAdminAchievement(input);
      setRecord(saved);
      setForm(formFromAchievement(saved));
      let finalAchievement = saved;
      if (publishAfterSave) {
        finalAchievement = await publishAdminAchievement(saved.id, saved.version);
        setRecord(finalAchievement);
        setForm(formFromAchievement(finalAchievement));
        setNotice('Achievement published.');
      } else {
        setNotice('Achievement saved.');
      }
      if (previewAfterSave) {
        navigate(`/admin/achievements/${saved.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/achievements/${saved.id}`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'Could not save this achievement.'));
      if (caught instanceof ApiError && caught.fieldErrors) {
        setFieldErrors(caught.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void saveAchievement(false);
  }

  if (loading) return <p className="text-sm text-slate-600">Loading achievement...</p>;

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new' ? 'Add achievement' : `Edit ${record?.title ?? 'achievement'}`}
          </h1>
          {record && (
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
              <StatusBadge status={record.status} /> Version {record.version}
            </p>
          )}
        </div>
        <Link
          href="/admin/achievements"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
        >
          Back to achievements
        </Link>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <FieldErrorSummary errors={fieldErrors} />
        </div>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {notice}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-line bg-white p-5 sm:p-7">
        <div>
          <label htmlFor="achievement-title" className="text-sm font-semibold text-slate-800">
            Achievement title
          </label>
          <input
            id="achievement-title"
            required
            minLength={3}
            maxLength={160}
            className={fieldClass}
            value={form.title}
            aria-invalid={Boolean(fieldErrors.title)}
            onChange={(event) => updateField('title', event.target.value)}
          />
          <FieldError errors={fieldErrors} field="title" />
        </div>
        <div>
          <label htmlFor="achievement-description" className="text-sm font-semibold text-slate-800">
            Description
          </label>
          <textarea
            id="achievement-description"
            required
            minLength={10}
            maxLength={5000}
            className={`${fieldClass} min-h-32`}
            value={form.description}
            aria-invalid={Boolean(fieldErrors.description)}
            onChange={(event) => updateField('description', event.target.value)}
          />
          <FieldError errors={fieldErrors} field="description" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="achievement-year" className="text-sm font-semibold text-slate-800">
              Year (optional; leave blank if unknown)
            </label>
            <input
              id="achievement-year"
              type="number"
              min={2000}
              max={2100}
              step={1}
              className={fieldClass}
              value={form.year}
              aria-invalid={Boolean(fieldErrors.year)}
              onChange={(event) =>
                updateField('year', event.target.value === '' ? '' : Number(event.target.value))
              }
            />
            <FieldError errors={fieldErrors} field="year" />
          </div>
          <div>
            <label htmlFor="achievement-order" className="text-sm font-semibold text-slate-800">
              Display order
            </label>
            <input
              id="achievement-order"
              type="number"
              required
              min={0}
              max={10000}
              step={1}
              className={fieldClass}
              value={form.displayOrder}
              aria-invalid={Boolean(fieldErrors.displayOrder)}
              onChange={(event) => updateField('displayOrder', Number(event.target.value))}
            />
            <FieldError errors={fieldErrors} field="displayOrder" />
          </div>
        </div>
        <div>
          <label htmlFor="achievement-evidence" className="text-sm font-semibold text-slate-800">
            Evidence link (optional, HTTPS)
          </label>
          <input
            id="achievement-evidence"
            type="url"
            maxLength={2048}
            className={fieldClass}
            value={form.evidence ?? ''}
            aria-invalid={Boolean(fieldErrors.evidence)}
            onChange={(event) => updateField('evidence', event.target.value || null)}
          />
          <FieldError errors={fieldErrors} field="evidence" />
        </div>
        <div>
          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <input
              type="checkbox"
              checked={form.isVerified}
              disabled={record?.status === 'published' && record.is_verified}
              onChange={(event) => updateField('isVerified', event.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              I checked the supporting evidence and verified this achievement.
              {record?.status === 'published' && record.is_verified && (
                <span className="mt-1 block">
                  Hide this achievement before changing its verification status.
                </span>
              )}
              <FieldError errors={fieldErrors} field="isVerified" />
            </span>
          </label>
        </div>
        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : record ? 'Save changes' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAchievement(true)}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60"
          >
            Save and preview
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAchievement(false, true)}
            className="min-h-11 rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-60"
          >
            Save and publish
          </button>
        </div>
      </form>
    </section>
  );
}

export default function AdminAchievementsApp(props: Props) {
  if (props.mode === 'list') return <AchievementList onAuthExpired={props.onAuthExpired} />;
  if (props.mode === 'preview') {
    return (
      <AchievementPreview
        achievementId={props.achievementId}
        onAuthExpired={props.onAuthExpired}
      />
    );
  }
  return (
    <AchievementEditor
      mode={props.mode}
      achievementId={props.achievementId}
      onAuthExpired={props.onAuthExpired}
    />
  );
}
