import type { ContactView } from '../types/content';
import { Link } from './Link';

function SocialLinks({ contact }: { contact: ContactView }) {
  return (
    <ul className="flex flex-wrap gap-x-5">
      {contact.social_links.map(({ label, url }, index) => (
        <li className="min-w-0 max-w-full" key={url + index}>
          <a
            className="inline-flex min-h-11 min-w-11 max-w-full items-center underline underline-offset-4 [overflow-wrap:anywhere]"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>
              {label}
              <span className="sr-only"> (opens in a new tab)</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Email({ email }: { email: string }) {
  return (
    <a
      className="inline-flex min-h-11 max-w-full items-center font-semibold underline underline-offset-4 [overflow-wrap:anywhere]"
      href={'mailto:' + encodeURIComponent(email).replace('%40', '@')}
    >
      <span>{email}</span>
    </a>
  );
}

export function ContactFooter({ contact }: { contact: ContactView }) {
  return (
    <section className="min-w-0 text-sm [overflow-wrap:anywhere]">
      <h2 className="text-base font-semibold">Contact</h2>
      {contact.email && <Email email={contact.email} />}
      {contact.location && (
        <p className="whitespace-pre-line leading-6">{contact.location}</p>
      )}
      {contact.social_links.length > 0 && <SocialLinks contact={contact} />}
    </section>
  );
}

export function ContactContent({ contact }: { contact: ContactView | null }) {
  const panel =
    'min-w-0 rounded-2xl border border-line bg-card p-5 shadow-sm [overflow-wrap:anywhere]';
  const heading = 'font-display text-lg font-semibold text-ink';
  return (
    <>
      <header className="mb-8">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-action">
          Get in touch
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Contact CSEC ASTU
        </h1>
        <p className="mt-3 text-ink">
          For general questions, use the official contact details below.
        </p>
      </header>
      {contact &&
      (contact.email || contact.location || contact.social_links.length) ? (
        <div className="grid gap-4 md:grid-cols-2 text-ink">
          {contact.email && (
            <section className={panel}>
              <h2 className={heading}>Email</h2>
              <div className="text-action">
                <Email email={contact.email} />
              </div>
            </section>
          )}
          {contact.location && (
            <section className={panel}>
              <h2 className={heading}>Location</h2>
              <p className="mt-2 whitespace-pre-line leading-7">
                {contact.location}
              </p>
            </section>
          )}
          {contact.social_links.length > 0 && (
            <section className={panel + ' md:col-span-2'}>
              <h2 className={heading}>Official social links</h2>
              <div className="text-action">
                <SocialLinks contact={contact} />
              </div>
            </section>
          )}
        </div>
      ) : (
        <p className={panel}>
          {contact
            ? 'No contact details to preview yet.'
            : 'Official contact information has not been published yet.'}
        </p>
      )}
      <section className="mt-8 rounded-2xl bg-navy p-6 text-white">
        <h2 className="font-display text-xl font-semibold">
          Company collaboration?
        </h2>
        <p className="mt-2">
          Explore partnership opportunities separately from general questions.
        </p>
        <Link
          href="/partner"
          className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-card px-5 py-3 font-semibold text-ink"
        >
          Partner With Us
        </Link>
      </section>
    </>
  );
}
