import type { PartnerView } from '../types/content';
export function PartnershipContent({ data }: { data: PartnerView }) {
  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
          Partner With Us
        </h1>
        {data.introduction && (
          <p className="mt-4 max-w-3xl whitespace-pre-line leading-7">
            {data.introduction}
          </p>
        )}
      </header>
      {data.offers.length ? (
        <section
          aria-label="Partnership opportunities"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {data.offers.map((offer) => (
            <article
              key={offer.interest}
              className="min-w-0 rounded-2xl border border-line bg-card p-5"
            >
              <h2 className="font-display text-lg font-semibold text-ink">
                {offer.title}
              </h2>
              <p className="mt-3 whitespace-pre-line leading-7">
                {offer.description}
              </p>
            </article>
          ))}
        </section>
      ) : (
        <p>No partnership opportunities are currently listed.</p>
      )}
      <section
        id="inquiry-form"
        className="mt-12 rounded-2xl border border-line bg-card p-6 sm:p-8"
      >
        <p className="text-sm font-semibold uppercase tracking-wider text-action">
          Partnership inquiry
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
          Start a conversation
        </h2>
        <p className="mt-2 text-slate-600">
          Form preview only. Inquiry submission is not connected yet.
        </p>
        <form
          className="mt-6 grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="min-w-0 grid gap-2 text-sm font-semibold text-slate-700">
            Company name
            <input
              name="company"
              autoComplete="organization"
              className="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
          <label className="min-w-0 grid gap-2 text-sm font-semibold text-slate-700">
            Contact person
            <input
              name="contact"
              autoComplete="name"
              className="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
          <label className="min-w-0 grid gap-2 text-sm font-semibold text-slate-700">
            Work email
            <input
              name="email"
              type="email"
              autoComplete="email"
              className="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
          <label className="min-w-0 grid gap-2 text-sm font-semibold text-slate-700">
            Collaboration interest
            <select
              name="interest"
              defaultValue=""
              className="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 font-normal"
            >
              <option value="" disabled>
                Select an interest
              </option>
              {data.offers.map((offer) => (
                <option key={offer.interest} value={offer.interest}>
                  {offer.title}
                </option>
              ))}
              <option value="other">Other</option>
            </select>
          </label>
          <label className="min-w-0 grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
            Message
            <textarea
              name="message"
              rows={5}
              className="resize-y min-h-11 min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled
              className="cursor-not-allowed rounded-lg bg-slate-300 px-5 py-3 font-semibold text-slate-600"
            >
              Send inquiry
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
