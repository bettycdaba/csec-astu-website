import { useEffect, useState } from 'react';
import { ContactContent, ContactFooter } from '../../components/ContactContent';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import {
  changeContactStatus,
  getAdminContact,
  saveAdminContact,
} from '../../services/siteContentService';
import type {
  AdminContact,
  ContactDraft,
  ContactLink,
} from '../../types/content';

type Props = { preview: boolean; onAuthExpired: () => void };
const blank: ContactDraft = {
  email: null,
  location: null,
  socialLinks: [],
  isVerified: false,
  evidenceNote: null,
};
const button =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-card px-3 py-2 text-sm font-semibold text-ink disabled:opacity-60 enabled:hover:bg-canvas';
const panel = 'min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-6';
const input =
  'min-h-11 min-w-0 w-full rounded-lg border border-ink/50 bg-card px-3 py-2 text-base font-normal text-ink';
const heading = 'font-display text-xl font-semibold';
const discard = 'Leave this page and discard your unsaved contact changes?';

function values(record: AdminContact | null): ContactDraft {
  if (!record) return blank;
  const { email, location, socialLinks, isVerified, evidenceNote } = record;
  return { email, location, socialLinks, isVerified, evidenceNote };
}
function facts(draft: ContactDraft) {
  return JSON.stringify([
    draft.email,
    draft.location,
    draft.socialLinks
      .filter((l) => l.isVisible)
      .map((l) => JSON.stringify([l.label, l.url]))
      .sort(),
  ]);
}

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

export default function AdminContactApp({ preview, onAuthExpired }: Props) {
  usePageTitle(
    preview
      ? 'Contact preview | CSEC ASTU'
      : 'Manage contact information | CSEC ASTU',
  );
  const [record, setRecord] = useState<AdminContact | null>(null);
  const [form, setForm] = useState<ContactDraft>(blank);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState('');
  const dirty = JSON.stringify(values(record)) !== JSON.stringify(form);
  const reverify = Boolean(record?.isVerified && facts(form) !== facts(record));
  useUnsavedWarning(dirty);
  useEffect(() => {
    let active = true;
    getAdminContact()
      .then((row) => {
        if (active) {
          setRecord(row);
          setForm(values(row));
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) onAuthExpired();
        else setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  if (loading) return <p role="status">Loading contact information...</p>;
  if (loadFailed)
    return (
      <p role="alert">
        Could not load contact information. Refresh to try again.
      </p>
    );
  if (preview) {
    const contact = {
      email: form.email,
      location: form.location,
      social_links: form.socialLinks
        .filter((link) => link.isVisible && link.label && link.url)
        .map(({ label, url }) => ({ label, url })),
    };
    return (
      <div className="min-w-0">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy p-4 text-white">
          <p>Private draft preview. Only complete, visible links are shown.</p>
          <Link className={button} href="/admin/contact">
            Return to editor
          </Link>
        </div>
        <ContactContent contact={contact} />
        <h2 className="mb-3 mt-8 font-semibold">Footer preview</h2>
        <div className="rounded-xl bg-navy p-5 text-white">
          <ContactFooter contact={contact} />
        </div>
      </div>
    );
  }

  function edit(patch: Partial<ContactDraft>) {
    const next = { ...form, ...patch };
    if (facts(form) !== facts(next)) next.isVerified = false;
    setForm(next);
    setError('');
    setErrors({});
    setNotice('');
  }
  function links(rows: ContactLink[]) {
    edit({
      socialLinks: rows.map((row, displayOrder) => ({ ...row, displayOrder })),
    });
  }
  function update(index: number, patch: Partial<ContactLink>) {
    links(
      form.socialLinks.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    );
  }
  function move(index: number, delta: number) {
    const rows = [...form.socialLinks];
    const [row] = rows.splice(index, 1);
    rows.splice(index + delta, 0, row);
    links(rows);
    setNotice(
      'Link moved to position ' +
        (index + delta + 1) +
        '. Save the draft to keep this order.',
    );
    requestAnimationFrame(() =>
      document.getElementById('label-' + row.id)?.focus(),
    );
  }
  function accept(row: AdminContact) {
    setRecord(row);
    setForm(values(row));
  }
  async function perform(action: 'save' | 'preview' | 'publish' | 'hide') {
    if (busy) return;
    if (
      action === 'hide' &&
      (!record ||
        dirty ||
        !window.confirm(
          'Hide all contact details from the public Contact page and footer? The draft will be kept.',
        ))
    )
      return;
    if (
      action === 'publish' &&
      !window.confirm(
        'Publish these verified details on the Contact page and in the footer?',
      )
    )
      return;
    setBusy(true);
    setNotice('');
    setError('');
    setErrors({});
    let savedDraft = false;
    try {
      if (action === 'hide' && record) {
        accept(await changeContactStatus(record, 'hide'));
        setNotice('Contact information hidden. Your draft is still available.');
        return;
      }
      let saved = record;
      if (!saved || dirty) {
        saved = await saveAdminContact(form, record);
        accept(saved);
        savedDraft = true;
      }
      if (action === 'preview') {
        navigate('/admin/contact/preview');
        return;
      }
      if (action === 'publish') {
        accept(await changeContactStatus(saved, 'publish'));
        setNotice(
          'Contact information published on the Contact page and in the footer.',
        );
      } else
        setNotice(
          reverify
            ? 'Draft saved. Review and verify the changed information before publishing.'
            : 'Contact draft saved.',
        );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired();
        return;
      }
      const prefix = savedDraft ? 'Draft saved. Publication failed. ' : '';
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors ?? {});
        setError(prefix + err.message);
      } else
        setError(
          prefix +
            'Could not complete this action. Your values are still here.',
        );
    } finally {
      setBusy(false);
    }
  }

  const status = !record
    ? 'Not configured'
    : record.status === 'published'
      ? record.hasDraftChanges
        ? 'Published with draft changes'
        : 'Published'
      : record.status === 'hidden'
        ? 'Hidden'
        : 'Draft';
  function validation(key: string) {
    return {
      'aria-invalid': !!errors[key],
      'aria-describedby': errors[key] ? 'error-' + key : undefined,
    };
  }
  function feedback(key: string) {
    return (
      errors[key] && (
        <span
          className="block text-sm font-medium text-red-800"
          id={'error-' + key}
        >
          {errors[key].join(' ')}
        </span>
      )
    );
  }
  return (
    <section className="min-w-0 space-y-5 text-ink [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            Contact information
          </h1>
          <p className="mt-2 text-sm">
            Manage the Contact page and the website footer together.
          </p>
        </div>
        <Link href="/contact" className={button}>
          View public Contact page
        </Link>
      </header>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-full bg-navy px-3 py-1 font-medium text-white">
          {status}
        </span>
        {dirty && <span>Unsaved changes</span>}
        {!record && <span>Start by saving your first draft.</span>}
      </div>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void perform('save');
        }}
      >
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <legend className="sr-only">Contact editor</legend>
          <div className={panel + ' grid gap-4'}>
            <h2 className={heading}>Official details</h2>
            <p className="text-sm">
              Email and location are required to publish. Drafts can be
              incomplete.
            </p>
            <label className="grid min-w-0 gap-2 font-semibold">
              Official email
              <input
                type="email"
                autoComplete="off"
                className={input}
                value={form.email ?? ''}
                {...validation('email')}
                onChange={(e) => edit({ email: e.target.value || null })}
              />
              {feedback('email')}
            </label>
            <label className="grid min-w-0 gap-2 font-semibold">
              Official location
              <textarea
                className={input}
                rows={2}
                value={form.location ?? ''}
                {...validation('location')}
                onChange={(e) => edit({ location: e.target.value || null })}
              />
              {feedback('location')}
            </label>
          </div>
          <section className={panel + ' space-y-4'}>
            <h2 className={heading}>Social media links</h2>
            <p className="text-sm">
              Use official public profiles. Prefer HTTPS. Hidden links stay in
              your draft.
            </p>
            {form.socialLinks.length === 0 && (
              <p>No links added. Social links are optional.</p>
            )}
            {feedback('socialLinks')}
            {form.socialLinks.map((link, i) => {
              const name = link.label || 'link ' + (i + 1);
              const key = 'socialLinks.' + i + '.';
              return (
                <fieldset
                  key={link.id}
                  className="grid min-w-0 gap-3 rounded-xl border border-line p-3"
                >
                  <legend className="px-1 font-semibold">
                    Link {i + 1} {link.isVisible ? '' : '(hidden)'}
                  </legend>
                  <label className="grid min-w-0 gap-1 font-medium">
                    Platform name
                    <input
                      id={'label-' + link.id}
                      className={input}
                      value={link.label}
                      {...validation(key + 'label')}
                      onChange={(e) => update(i, { label: e.target.value })}
                    />
                    {feedback(key + 'label')}
                  </label>
                  <label className="grid min-w-0 gap-1 font-medium">
                    Public URL
                    <input
                      type="url"
                      className={input}
                      value={link.url}
                      {...validation(key + 'url')}
                      onChange={(e) => update(i, { url: e.target.value })}
                    />
                    {feedback(key + 'url')}
                  </label>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0"
                      checked={link.isVisible}
                      onChange={(e) =>
                        update(i, { isVisible: e.target.checked })
                      }
                    />
                    Show when published
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={button}
                      aria-label={'Move ' + name + ' up'}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      className={button}
                      aria-label={'Move ' + name + ' down'}
                      disabled={i === form.socialLinks.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      Move down
                    </button>
                    <button
                      type="button"
                      className={button}
                      aria-label={'Remove ' + name}
                      onClick={() => {
                        if (
                          window.confirm(
                            'Remove ' +
                              name +
                              ' from this draft? The public page will stay unchanged until publication.',
                          )
                        ) {
                          links(
                            form.socialLinks.filter(
                              (row) => row.id !== link.id,
                            ),
                          );
                          setNotice('Link removed from the working draft.');
                        }
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </fieldset>
              );
            })}
            <button
              type="button"
              className={button}
              disabled={form.socialLinks.length >= 20}
              onClick={() => {
                const id = crypto.randomUUID();
                links([
                  ...form.socialLinks,
                  {
                    id,
                    label: '',
                    url: '',
                    displayOrder: form.socialLinks.length,
                    isVisible: true,
                  },
                ]);
                requestAnimationFrame(() =>
                  document.getElementById('label-' + id)?.focus(),
                );
              }}
            >
              Add social link
            </button>
          </section>

          <section className={panel + ' grid gap-3'}>
            <h2 className={heading}>Verification</h2>
            <label className="grid min-w-0 gap-2 font-semibold">
              Private evidence note (optional)
              <span className="text-sm font-normal">
                Record how the details were approved. This note is only visible
                to administrators.
              </span>
              <textarea
                className={input}
                rows={3}
                value={form.evidenceNote ?? ''}
                {...validation('evidenceNote')}
                onChange={(e) => edit({ evidenceNote: e.target.value || null })}
              />
              {feedback('evidenceNote')}
            </label>
            {reverify && (
              <p role="status">
                Public details have changed. Save the draft first, then verify
                the new details.
              </p>
            )}
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0"
                checked={form.isVerified}
                disabled={reverify}
                {...validation('isVerified')}
                onChange={(e) => edit({ isVerified: e.target.checked })}
              />
              I have verified these details and confirm they are approved for
              public use.
            </label>
            {feedback('isVerified')}
          </section>
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-800 bg-card p-4 text-red-800"
            >
              <p>{error}</p>
              {Object.entries(errors).map(([key, messages]) => (
                <p key={key}>{messages.join(' ')}</p>
              ))}
            </div>
          )}
          <div role="status" aria-live="polite">
            {busy ? 'Working...' : notice}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={button} type="submit">
              Save draft
            </button>
            <button
              className={button}
              type="button"
              onClick={() => void perform('preview')}
            >
              {dirty || !record ? 'Save and preview' : 'Preview'}
            </button>
            {record?.status === 'published' && (
              <button
                className={button}
                type="button"
                disabled={dirty}
                onClick={() => void perform('hide')}
              >
                Hide contact information
              </button>
            )}
            <button
              className="min-h-11 rounded-lg bg-action px-5 py-2 font-semibold text-white disabled:opacity-60"
              type="button"
              disabled={reverify}
              onClick={() => void perform('publish')}
            >
              Publish
            </button>
          </div>
          {dirty && record?.status === 'published' && (
            <p className="text-sm">
              Save your draft before hiding published information.
            </p>
          )}
        </fieldset>
      </form>
    </section>
  );
}
