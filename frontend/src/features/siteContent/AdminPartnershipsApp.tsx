import { useEffect, useState } from 'react';
import { PartnershipContent } from '../../components/PartnershipContent';
import { Link } from '../../components/Link';
import { usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import { adminPartners } from '../../services/siteContentService';
import type {
  AdminPartner,
  PartnerDraft,
  PartnerKey,
} from '../../types/content';

const intro = 'partner.introduction';
const categories: Record<PartnerKey, string> = {
  'partner.introduction': 'Introduction',
  'partner.sponsorship': 'Sponsorship',
  'partner.workshop': 'Workshop',
  'partner.mentorship': 'Mentorship',
  'partner.collaboration': 'Collaboration',
  'partner.internship': 'Internship',
  'partner.recruitment': 'Recruitment',
};
const keys = Object.keys(categories) as PartnerKey[];
function values(key: PartnerKey, row?: AdminPartner): PartnerDraft {
  return {
    key,
    ...(key === intro
      ? { text: row?.text ?? '' }
      : { title: row?.title ?? '', description: row?.description ?? '' }),
    isVerified: row?.isVerified ?? false,
    evidenceNote: row?.evidenceNote ?? null,
  };
}
function status(row?: AdminPartner) {
  if (!row) return 'Not configured';
  if (row.status === 'published')
    return row.hasDraftChanges ? 'Published with draft changes' : 'Published';
  return row.status === 'draft' ? 'Draft' : 'Hidden';
}
function sorted(rows: AdminPartner[]) {
  return rows
    .filter((r) => r.key !== intro)
    .sort((a, b) => a.displayOrder! - b.displayOrder!);
}
const discard = 'Discard unsaved partnership changes?';
const button =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-card px-3 py-2 text-sm font-semibold text-ink disabled:opacity-60 enabled:hover:bg-canvas';
const panel = 'min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-6';
const input =
  'min-h-11 min-w-0 w-full rounded-lg border border-ink/50 bg-card px-3 py-2 text-base font-normal text-ink';
const heading = 'font-display text-xl font-semibold';
function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function unload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function click(event: MouseEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest('a') : null;
      if (
        link &&
        link.target !== '_blank' &&
        !link.getAttribute('href')?.startsWith('#') &&
        !window.confirm(discard)
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
    };
  }, [dirty]);
}

export default function AdminPartnershipsApp({
  preview,
  onAuthExpired,
}: {
  preview: boolean;
  onAuthExpired: () => void;
}) {
  usePageTitle(
    preview
      ? 'Partnership preview | CSEC ASTU'
      : 'Manage partnerships | CSEC ASTU',
  );
  const [rows, setRows] = useState<AdminPartner[]>([]);
  const [form, setForm] = useState(values(intro));
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState('Loading partnerships?');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  const row = rows.find((r) => r.key === form.key);
  const saved = values(form.key, row);
  const edited = JSON.stringify(form) !== JSON.stringify(saved);
  const moved =
    ids.join() !==
    sorted(rows)
      .map((r) => r.id)
      .join();
  const list = ids.map((id) => rows.find((r) => r.id === id)!);
  const renew =
    row?.isVerified &&
    (saved.title !== form.title ||
      saved.description !== form.description ||
      saved.text !== form.text);
  useUnsavedWarning(edited || moved);
  useEffect(() => {
    let active = true;
    adminPartners()
      .then((records) => {
        if (!active) return;
        setRows(records);
        setIds(sorted(records).map((r) => r.id));
        setForm(
          values(
            intro,
            records.find((r) => r.key === intro),
          ),
        );
        setLoaded(true);
      })
      .catch((err) => {
        if (active) {
          if (err instanceof ApiError && err.status === 401) onAuthExpired();
          else setError('Unable to load partnerships. Please reload.');
        }
      })
      .finally(() => {
        if (active) setBusy('');
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);
  function choose(key: PartnerKey) {
    if (edited && !window.confirm(discard)) return;
    setForm(
      values(
        key,
        rows.find((r) => r.key === key),
      ),
    );
    setNotice('');
    setError('');
  }
  function move(index: number, offset: number) {
    const next = [...ids];
    const id = next.splice(index, 1)[0];
    next.splice(index + offset, 0, id);
    setIds(next);
    setError('');
    setNotice(
      categories[list[index].key] +
        ' moved to position ' +
        (index + offset + 1) +
        '. Save Order to keep this change.',
    );
    requestAnimationFrame(() =>
      document.getElementById('position-' + id)?.focus(),
    );
  }
  async function perform(
    action: 'save' | 'publish' | 'hide' | 'order' | 'publishOrder',
  ) {
    if (
      action === 'hide' &&
      !window.confirm('Hide this published content from the public page?')
    )
      return;
    const ordering = action === 'order' || action === 'publishOrder';
    setBusy(
      action.startsWith('publish')
        ? 'Publishing?'
        : action === 'hide'
          ? 'Hiding?'
          : 'Saving?',
    );
    setError('');
    setNotice('');
    try {
      const path = row ? '/' + row.id : '';
      const results = ordering
        ? await adminPartners(
            action === 'order' ? '/order' : '/order/publish',
            action === 'order' ? 'PATCH' : 'POST',
            {
              items: list.map((r, i) => ({
                id: r.id,
                version: r.version,
                displayOrder: i + 1,
              })),
            },
          )
        : action === 'save'
          ? await adminPartners(
              path,
              row ? 'PATCH' : 'POST',
              row ? { version: row.version, draft: form } : form,
            )
          : await adminPartners(path + '/' + action, 'POST', {
              version: row!.version,
            });
      const next = [
        ...rows.filter((r) => !results.some((item) => item.id === r.id)),
        ...results,
      ];
      setRows(next);
      setIds(sorted(next).map((r) => r.id));
      setForm(
        values(
          form.key,
          next.find((r) => r.key === form.key),
        ),
      );
      setNotice(
        {
          save: renew
            ? 'Draft saved. Verify the changed content again.'
            : 'Draft saved.',
          publish: 'Content published.',
          hide: 'Content hidden.',
          order: 'Draft order saved.',
          publishOrder: 'Public order updated.',
        }[action],
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) return onAuthExpired();
        setError(
          (err.status === 409
            ? 'Version conflict. Copy your edits before reloading. '
            : err.status === 400
              ? 'Validation failed. '
              : '') +
            err.message +
            ' ' +
            Object.entries(err.fieldErrors ?? {})
              .map(([k, v]) => k + ': ' + v.join(' '))
              .join(' '),
        );
      } else setError('Unable to save. Please try again.');
    } finally {
      setBusy('');
    }
  }
  if (!loaded) return <p role={error ? 'alert' : 'status'}>{error || busy}</p>;
  if (preview)
    return (
      <div className="min-w-0">
        <p className={panel}>
          Private preview of saved drafts, including hidden items.{' '}
          <Link
            className="inline-flex min-h-11 items-center underline"
            href="/admin/partnerships"
          >
            Back to editor
          </Link>
        </p>
        <PartnershipContent
          data={{
            introduction: rows.find((r) => r.key === intro)?.text ?? null,
            offers: list.flatMap((r) =>
              r.interest
                ? [
                    {
                      interest: r.interest,
                      title: r.title || '',
                      description: r.description || '',
                    },
                  ]
                : [],
            ),
          }}
        />
      </div>
    );
  const locked = edited || moved;
  return (
    <section className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
      <h1 className="font-display text-3xl font-semibold">Partnerships</h1>
      <div className="flex flex-wrap gap-3">
        <Link className={button} href="/admin/partnerships/preview">
          Preview saved drafts
        </Link>
        <Link className={button} href="/partner">
          View public page
        </Link>
      </div>
      <div className="sticky top-0 z-10 bg-card p-2" role="status">
        {busy || notice} {locked && 'Unsaved changes'}
        {error && (
          <p role="alert" className="font-semibold">
            {error}
          </p>
        )}
      </div>
      <fieldset disabled={!!busy || moved} className={panel + ' grid gap-4'}>
        <label className="grid min-w-0 gap-1">
          Content to edit
          <select
            className={input}
            value={form.key}
            onChange={(e) => choose(e.target.value as PartnerKey)}
          >
            {keys.map((key) => (
              <option key={key} value={key}>
                {categories[key]} ? {status(rows.find((r) => r.key === key))}
              </option>
            ))}
          </select>
        </label>
        <h2 className={heading}>
          {categories[form.key]} ? {status(row)}
        </h2>
        {form.key === intro ? (
          <label>
            Introduction
            <textarea
              className={input}
              rows={6}
              value={form.text}
              onChange={(e) => setForm({ ...form, text: e.target.value })}
            />
          </label>
        ) : (
          <>
            <label>
              Title
              <input
                className={input}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              Description
              <textarea
                className={input}
                rows={5}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>
          </>
        )}
        <label>
          Verification evidence (private)
          <textarea
            className={input}
            value={form.evidenceNote ?? ''}
            onChange={(e) =>
              setForm({ ...form, evidenceNote: e.target.value || null })
            }
          />
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            disabled={!!renew}
            checked={!renew && form.isVerified}
            onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
          />
          I have verified this content
        </label>
        {renew && (
          <p>Save this change first, then verify it again before publishing.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            className={button}
            disabled={moved}
            onClick={() => perform('save')}
          >
            Save Draft
          </button>
          <button
            className={button}
            disabled={locked || !row?.isVerified}
            onClick={() => perform('publish')}
          >
            Publish
          </button>
          {row?.status === 'published' && (
            <button
              className={button}
              disabled={locked}
              onClick={() => perform('hide')}
            >
              Hide
            </button>
          )}
        </div>
      </fieldset>
      <fieldset disabled={!!busy || edited} className={panel + ' space-y-3'}>
        <h2 className={heading}>Opportunity order</h2>
        <p>
          Save drafts before moving opportunities. Save Order keeps your changes
          private. Publish Order only rearranges live opportunities.
        </p>
        {!list.length && <p>Save an opportunity to configure ordering.</p>}
        {list.map((item, i) => (
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2"
            key={item.id}
          >
            <span tabIndex={-1} id={'position-' + item.id}>
              {i + 1}. {categories[item.key]} ? {status(item)}
            </span>
            <div className="flex flex-wrap gap-2">
              {[-1, 1].map((delta) => {
                const label = delta < 0 ? 'Move Up' : 'Move Down';
                return (
                  <button
                    key={delta}
                    className={button}
                    aria-label={label + ' ' + categories[item.key]}
                    disabled={!list[i + delta]}
                    onClick={() => move(i, delta)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button
            className={button}
            disabled={!moved}
            onClick={() => perform('order')}
          >
            Save Order
          </button>
          <button
            className={button}
            disabled={moved || !list.some((r) => r.status === 'published')}
            onClick={() => perform('publishOrder')}
          >
            Publish Order
          </button>
        </div>
      </fieldset>
    </section>
  );
}
