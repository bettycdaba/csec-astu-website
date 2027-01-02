import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import {
  ApiError,
} from '../../services/authService';
import type {
  AdminStatisticView,
  ContentStatus,
  StatisticView,
} from '../../types/content';
import {
  createAdminStatistic,
  getAdminStatistic,
  hideAdminStatistic,
  listAdminStatistics,
  publishAdminStatistic,
  updateAdminStatistic,
  type AdminStatisticInput,
} from '../../services/siteContentService';

type Mode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: Mode;
  statisticId?: string;
  onAuthExpired: () => void;
};

type StatisticForm = {
  key: string;
  label: string;
  figure: string;
  asOf: string;
  isVerified: boolean;
  displayOrder: string;
};

const emptyForm: StatisticForm = {
  key: '',
  label: '',
  figure: '',
  asOf: '',
  isVerified: false,
  displayOrder: '0',
};

function formFromStatistic(statistic: AdminStatisticView): StatisticForm {
  return {
    key: statistic.key,
    label: statistic.label,
    figure: statistic.figure,
    asOf: statistic.as_of ?? '',
    isVerified: statistic.is_verified,
    displayOrder: String(statistic.display_order),
  };
}

function statusLabel(status: ContentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function FieldError({
  field,
  errors,
}: {
  field: string;
  errors: Record<string, string[]>;
}) {
  const messages = errors[field];
  if (!messages?.length) return null;
  return (
    <ul className="mt-1 text-sm text-red-700">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

function StatisticContent({ statistic }: { statistic: StatisticView }) {
  return (
    <article className="rounded-2xl border border-line bg-white p-6">
      <h2 className="font-display text-2xl font-bold text-navy">{statistic.label}</h2>
      <p className="mt-2 font-display text-3xl font-semibold text-navy">
        {statistic.figure}
      </p>
      {statistic.as_of && (
        <p className="mt-2 text-sm text-slate-500">As of {statistic.as_of}</p>
      )}
    </article>
  );
}

function StatisticList({
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'>) {
  const [statistics, setStatistics] = useState<AdminStatisticView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  usePageTitle('Statistics | Admin');

  useEffect(() => {
    let active = true;
    listAdminStatistics()
      .then((items) => {
        if (active) setStatistics(items);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load statistics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  async function runAction(
    statistic: AdminStatisticView,
    action: 'publish' | 'hide',
  ) {
    setError(null);
    setFieldErrors({});
    setBusyId(statistic.id);
    try {
      if (action === 'publish') {
        await publishAdminStatistic(statistic.id, statistic.version);
      } else {
        await hideAdminStatistic(statistic.id, statistic.version);
      }
      setStatistics(await listAdminStatistics());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(errorMessage(caught, 'The statistic action could not be completed.'));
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
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">Statistics</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Only verified, published statistics appear on the homepage. Use the order field to
            arrange them.
          </p>
        </div>
        <Link
          href="/admin/statistics/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white"
        >
          Add statistic
        </Link>
      </div>
      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <FieldError field="asOf" errors={fieldErrors} />
          <FieldError field="isVerified" errors={fieldErrors} />
          <FieldError field="key" errors={fieldErrors} />
        </div>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading statistics...</p>
      ) : statistics.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No statistics have been created yet.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {statistics.map((statistic) => (
            <li key={statistic.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">
                      {statistic.label}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                      {statusLabel(statistic.status)}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statistic.is_verified ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
                      {statistic.is_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {statistic.figure} · Order {statistic.display_order}
                    {statistic.as_of ? ` · As of ${statistic.as_of}` : ''}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{statistic.key}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/statistics/${statistic.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/statistics/${statistic.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy"
                  >
                    Edit
                  </Link>
                  {statistic.status === 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === statistic.id}
                      onClick={() => void runAction(statistic, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === statistic.id}
                      onClick={() => void runAction(statistic, 'publish')}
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

function StatisticPreview({
  statisticId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { statisticId?: string }) {
  const [statistic, setStatistic] = useState<AdminStatisticView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  usePageTitle(statistic ? `Preview ${statistic.label} | Admin` : 'Statistic preview | Admin');

  useEffect(() => {
    let active = true;
    if (!statisticId) {
      setError('A statistic ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminStatistic(statisticId)
      .then((item) => {
        if (active) setStatistic(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load this statistic preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statisticId, onAuthExpired]);

  if (loading) return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!statistic) return null;
  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Private preview</p>
          <p className="mt-1 text-sm text-slate-600">
            This statistic is not public until it is verified and published.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/statistics/${statistic.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/statistics"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to statistics
          </Link>
        </div>
      </div>
      <div className="mb-4 flex gap-2">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
          {statusLabel(statistic.status)}
        </span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statistic.is_verified ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
          {statistic.is_verified ? 'Verified' : 'Unverified'}
        </span>
      </div>
      <StatisticContent statistic={statistic} />
    </section>
  );
}

function StatisticEditor({
  mode,
  statisticId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { mode: 'new' | 'edit'; statisticId?: string }) {
  const [form, setForm] = useState<StatisticForm>(emptyForm);
  const [record, setRecord] = useState<AdminStatisticView | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  usePageTitle(mode === 'new' ? 'New Statistic | Admin' : 'Edit Statistic | Admin');

  useEffect(() => {
    let active = true;
    if (mode === 'new') {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    if (!statisticId) {
      setError('A statistic ID is required to edit.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getAdminStatistic(statisticId)
      .then((item) => {
        if (!active) return;
        setRecord(item);
        setForm(formFromStatistic(item));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(errorMessage(caught, 'Could not load this statistic.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, statisticId, onAuthExpired]);

  function updateField<K extends keyof StatisticForm>(
    key: K,
    value: StatisticForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function buildInput(publishing: boolean): AdminStatisticInput | null {
    const errors: Record<string, string[]> = {};
    if (!form.key.trim() && mode === 'new') errors.key = ['Key is required.'];
    if (!form.label.trim()) errors.label = ['Label is required.'];
    if (!form.figure.trim()) errors.figure = ['Figure is required.'];
    if (
      form.asOf &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(form.asOf) ||
        Number.isNaN(Date.parse(`${form.asOf}T00:00:00.000Z`)) ||
        new Date(`${form.asOf}T00:00:00.000Z`).toISOString().slice(0, 10) !== form.asOf)
    ) {
      errors.asOf = ['Enter a valid date or leave this field blank.'];
    }
    if (publishing && !form.asOf) errors.asOf = ['Enter an as-of date before publishing.'];
    if (publishing && !form.isVerified) errors.isVerified = ['Verify the statistic before publishing.'];
    const order = Number(form.displayOrder);
    if (!Number.isInteger(order) || order < 0 || order > 10000) {
      errors.displayOrder = ['Enter a whole number from 0 through 10000.'];
    }
    if (record?.status === 'published' && record.is_verified && !form.isVerified) {
      errors.isVerified = ['Hide this statistic before removing its verified status.'];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Please correct the highlighted fields.');
      return null;
    }
    return {
      key: form.key.trim(),
      label: form.label.trim(),
      figure: form.figure.trim(),
      asOf: form.asOf || null,
      isVerified: form.isVerified,
      displayOrder: order,
    };
  }

  async function save(publishAfterSave: boolean, previewAfterSave = false) {
    setError(null);
    setFieldErrors({});
    const input = buildInput(publishAfterSave);
    if (!input) return;
    setSaving(true);
    try {
      const saved = record
        ? await updateAdminStatistic(record.id, input, record.version)
        : await createAdminStatistic(input);
      setRecord(saved);
      setForm(formFromStatistic(saved));
      if (publishAfterSave) {
        setRecord(await publishAdminStatistic(saved.id, saved.version));
      }
      if (previewAfterSave) {
        navigate(`/admin/statistics/${saved.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/statistics/${saved.id}`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(errorMessage(caught, 'Could not save this statistic.'));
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

  if (loading) return <p className="text-sm text-slate-600">Loading statistic...</p>;

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new' ? 'Add statistic' : `Edit ${record?.label ?? 'statistic'}`}
          </h1>
          {record && (
            <p className="mt-2 text-sm text-slate-600">
              {statusLabel(record.status)} · Version {record.version}
            </p>
          )}
        </div>
        <Link
          href="/admin/statistics"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
        >
          Back to statistics
        </Link>
      </div>
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          {Object.keys(fieldErrors).map((field) => (
            <FieldError key={field} field={field} errors={fieldErrors} />
          ))}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-line bg-white p-5 sm:p-7">
        {mode === 'new' && (
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Statistic key
            <input
              required
              value={form.key}
              aria-invalid={Boolean(fieldErrors.key)}
              onChange={(event) => updateField('key', event.target.value)}
              placeholder="statistic.active-members"
              className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
            <FieldError field="key" errors={fieldErrors} />
            <span className="text-xs font-normal text-slate-500">
              Use a stable, unique key beginning with statistic.
            </span>
          </label>
        )}
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Label
          <input
            required
            maxLength={120}
            value={form.label}
            aria-invalid={Boolean(fieldErrors.label)}
            onChange={(event) => updateField('label', event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
          />
          <FieldError field="label" errors={fieldErrors} />
        </label>
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Figure
          <input
            required
            maxLength={80}
            value={form.figure}
            aria-invalid={Boolean(fieldErrors.figure)}
            onChange={(event) => updateField('figure', event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
          />
          <FieldError field="figure" errors={fieldErrors} />
        </label>
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          As-of date (required to publish)
          <input
            type="date"
            value={form.asOf}
            aria-invalid={Boolean(fieldErrors.asOf)}
            onChange={(event) => updateField('asOf', event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
          />
          <FieldError field="asOf" errors={fieldErrors} />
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
          <FieldError field="displayOrder" errors={fieldErrors} />
        </label>
        <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
          <input
            type="checkbox"
            checked={form.isVerified}
            aria-invalid={Boolean(fieldErrors.isVerified)}
            onChange={(event) => updateField('isVerified', event.target.checked)}
            className="mt-1 h-4 w-4 accent-blue-700"
          />
          <span>
            I checked this figure against the club's source and verified that it is accurate.
            <FieldError field="isVerified" errors={fieldErrors} />
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save(false, true)}
            className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60"
          >
            Save and preview
          </button>
          <button
            type="button"
            disabled={saving}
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
          <StatisticContent statistic={record} />
        </div>
      )}
    </section>
  );
}

export default function AdminStatisticsApp({
  mode,
  statisticId,
  onAuthExpired,
}: Props) {
  if (mode === 'list') return <StatisticList onAuthExpired={onAuthExpired} />;
  if (mode === 'preview') {
    return (
      <StatisticPreview
        statisticId={statisticId}
        onAuthExpired={onAuthExpired}
      />
    );
  }
  return (
    <StatisticEditor
      mode={mode}
      statisticId={statisticId}
      onAuthExpired={onAuthExpired}
    />
  );
}
