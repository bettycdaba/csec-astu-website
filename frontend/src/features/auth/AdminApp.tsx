import AdminPartnershipsApp from '../siteContent/AdminPartnershipsApp';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import AdminEventsApp from './AdminEventsApp';
import AdminDivisionsApp from '../divisions/AdminDivisionsApp';
import AdminProjectsApp from '../projects/AdminProjectsApp';
import AdminTimelineApp from '../timeline/AdminTimelineApp';
import AdminAchievementsApp from '../achievements/AdminAchievementsApp';
import AdminStatisticsApp from '../siteContent/AdminStatisticsApp';
import AdminAboutApp from '../siteContent/AdminAboutApp';
import AdminContactApp from '../siteContent/AdminContactApp';
import AdminHomeContentApp from '../siteContent/AdminHomeContentApp';
import {
  ApiError,
  getCurrentSession,
  listAdminUsers,
  signIn,
  signOut,
  updateAdminUser,
} from '../../services/authService';
import type { AdminRole, AdminUserView } from '../../types/auth';

type AdminSection =
  | 'contact'
  | 'partnerships'
  | 'dashboard'
  | 'login'
  | 'accounts'
  | 'events'
  | 'divisions'
  | 'projects'
  | 'timeline'
  | 'achievements'
  | 'statistics'
  | 'about-content'
  | 'homepage-content';

type AdminAppProps = {
  section: AdminSection;
  partnershipsPreview?: boolean;
  contactPreview?: boolean;
  eventMode?: 'list' | 'new' | 'edit' | 'preview';
  eventId?: string;
  divisionMode?: 'list' | 'new' | 'edit' | 'preview';
  divisionId?: string;
  projectMode?: 'list' | 'new' | 'edit' | 'preview';
  projectId?: string;
  timelineMode?: 'list' | 'new' | 'edit' | 'preview';
  timelineId?: string;
  achievementMode?: 'list' | 'new' | 'edit' | 'preview';
  achievementId?: string;
  statisticMode?: 'list' | 'new' | 'edit' | 'preview';
  statisticId?: string;
  aboutMode?: 'list' | 'new' | 'edit' | 'preview';
  aboutSectionId?: string;
  homeMode?: 'list' | 'new' | 'edit' | 'preview';
  homeContentId?: string;
};

function useSlowNotice(active: boolean, delayMs = 4000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);
  return slow;
}

function formatRole(role: AdminRole): string {
  return role === 'super_admin' ? 'Super Administrator' : 'Content Administrator';
}

function AdminLoginScreen({ onSignedIn }: { onSignedIn: (user: AdminUserView) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSlow = useSlowNotice(submitting);

  usePageTitle('Admin sign-in | CSEC ASTU');

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await signIn(email.trim(), password);
      setPassword('');
      onSignedIn(user);
      navigate('/admin');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429 && err.retryAfterSeconds) {
          const minutes = Math.max(1, Math.ceil(err.retryAfterSeconds / 60));
          setError(`Too many failed attempts. Please wait about ${minutes} minute(s) and try again.`);
        } else {
          setError(err.message);
        }
      } else {
        setError('Sign-in failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1 ring-1 ring-line">
            <img
              src="/brand/csec-astu-logo.png"
              alt="CSEC ASTU"
              className="h-10 w-10 object-contain"
            />
          </div>
          <div>
            <p className="font-display text-lg font-semibold text-navy">CSEC ASTU</p>
            <p className="text-xs font-medium text-slate-600">Administration</p>
          </div>
        </div>

        <h1 className="mt-6 font-display text-2xl font-semibold text-navy">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          For approved club administrators only. There is no public registration.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            {error}
          </div>
        )}

        {isSlow && !error && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-navy"
          >
            Connecting to the server. Free hosting may take up to a minute to wake up.
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
          <label className="grid gap-1.5 text-sm font-semibold text-slate-800">
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-h-11 rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-normal text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/20"
            />
          </label>

          <label className="grid gap-1.5 text-sm font-semibold text-slate-800">
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-11 rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-normal text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/20"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 min-h-11 rounded-lg bg-action px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 border-t border-line pt-4 text-sm">
          <Link href="/" className="font-semibold text-action hover:underline">
            Back to public website
          </Link>
        </div>
      </div>
    </div>
  );
}

function DashboardView({ user }: { user: AdminUserView }) {
  usePageTitle('Admin dashboard | CSEC ASTU');
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-action">Overview</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-navy">Dashboard</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Signed in as <span className="font-semibold text-ink">{user.name}</span> (
          {formatRole(user.role)}).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-display text-lg font-semibold text-navy">Content modules</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Manage and publish events, divisions, projects, timeline entries, and verified
            achievements, statistics, About content, and homepage copy. Inquiries will be added
            in a later phase.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/admin/events"
              className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Manage events
            </Link>
            <Link
              href="/admin/divisions"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage divisions
            </Link>
            <Link
              href="/admin/projects"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage projects
            </Link>
            <Link
              href="/admin/timeline"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage timeline
            </Link>
            <Link
              href="/admin/achievements"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage achievements
            </Link>
            <Link
              href="/admin/statistics"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage statistics
            </Link>
            <Link
              href="/admin/about-content"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage About content
            </Link>
            <Link
              href="/admin/homepage-content"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
            >
              Manage homepage copy
            </Link>
            <Link href="/admin/partnerships" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink">Manage partnerships</Link>
            <Link href="/admin/contact" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink">
              Manage contact information
            </Link>
          </div>
        </section>

        {user.role === 'super_admin' && (
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="font-display text-lg font-semibold text-navy">Accounts</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Review approved administrators, change roles, and deactivate accounts.
            </p>
            <Link
              href="/admin/accounts"
              className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Manage accounts
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}

function AccountsView({
  currentUser,
  onCurrentUserRevoked,
}: {
  currentUser: AdminUserView;
  onCurrentUserRevoked: () => void;
}) {
  const [users, setUsers] = useState<AdminUserView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  usePageTitle('Accounts | Admin | CSEC ASTU');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listAdminUsers()
      .then((rows) => {
        if (active) {
          setUsers(rows);
        }
      })
      .catch((err) => {
        if (!active) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          onCurrentUserRevoked();
          return;
        }
        setError(err instanceof Error ? err.message : 'Could not load accounts.');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [onCurrentUserRevoked]);

  const handleUpdate = async (
    target: AdminUserView,
    patch: { role?: AdminRole; isActive?: boolean },
    label: string,
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(target.id);
    try {
      const result = await updateAdminUser(target.id, patch);
      setUsers((prev) => prev.map((row) => (row.id === target.id ? result.user : row)));
      if (target.id === currentUser.id && result.sessionsRevoked) {
        onCurrentUserRevoked();
        return;
      }
      setNotice(
        result.sessionsRevoked
          ? `${label} for ${result.user.email}. Active sessions were revoked.`
          : `${label} for ${result.user.email}.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCurrentUserRevoked();
        return;
      }
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusyId(null);
    }
  };

  if (currentUser.role !== 'super_admin') {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-slate-900"
      >
        <h1 className="font-display text-xl font-semibold">Access restricted</h1>
        <p className="mt-2 text-sm">Only a Super Administrator can manage accounts.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-action">Administration</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-navy">Accounts</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Changing a role or deactivating an account ends its active sessions immediately. At least
          one active Super Administrator must always remain.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {notice}
        </div>
      )}

      {loading ? (
        <div role="status" className="rounded-2xl border border-line bg-white p-6 text-slate-700">
          Loading accounts...
        </div>
      ) : (
        <div className="grid gap-4">
          {users.map((account) => {
            const isBusy = busyId === account.id;
            const nextRole: AdminRole =
              account.role === 'super_admin' ? 'content_admin' : 'super_admin';
            return (
              <article
                key={account.id}
                className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-navy">
                      {account.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        account.isActive
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {account.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </div>
                  <p className="mt-1 break-all text-sm text-slate-600">{account.email}</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {formatRole(account.role)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleUpdate(
                        account,
                        { role: nextRole },
                        `Changed role to ${formatRole(nextRole)}`,
                      )
                    }
                    className="min-h-11 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {account.role === 'super_admin' ? 'Make Content Admin' : 'Make Super Admin'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleUpdate(
                        account,
                        { isActive: !account.isActive },
                        account.isActive ? 'Deactivated account' : 'Reactivated account',
                      )
                    }
                    className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
                      account.isActive
                        ? 'border border-red-200 bg-red-50 text-red-900 hover:bg-red-100'
                        : 'bg-action text-white hover:bg-blue-700'
                    }`}
                  >
                    {account.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminApp({
  section,
  eventMode,
  eventId,
  divisionMode,
  divisionId,
  projectMode,
  projectId,
  timelineMode,
  timelineId,
  achievementMode,
  achievementId,
  statisticMode,
  statisticId,
  aboutMode,
  aboutSectionId,
  partnershipsPreview,
  contactPreview,
  homeMode,
  homeContentId,
}: AdminAppProps) {
  const [user, setUser] = useState<AdminUserView | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const isSlowCheck = useSlowNotice(checking);

  useEffect(() => {
    let active = true;
    setChecking(true);
    setCheckError(null);
    getCurrentSession()
      .then((session) => {
        if (!active) {
          return;
        }
        setUser(session?.user ?? null);
        if (session && section === 'login') {
          navigate('/admin');
        }
      })
      .catch((err) => {
        if (active) {
          setCheckError(
            err instanceof Error
              ? err.message
              : 'Could not verify your session. Please try again.',
          );
        }
      })
      .finally(() => {
        if (active) {
          setChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, [section]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setUser(null);
      setSigningOut(false);
      navigate('/admin/login');
    }
  };

  const handleSessionRevoked = useCallback(() => {
    setUser(null);
    navigate('/admin/login');
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div
          role="status"
          className="max-w-md rounded-2xl border border-line bg-white p-6 text-center text-sm text-slate-700"
        >
          <p className="font-semibold text-navy">Checking your session...</p>
          {isSlowCheck && (
            <p className="mt-2 text-slate-600">
              Free hosting may take up to a minute to wake up. Please wait a moment.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (checkError && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div
          role="alert"
          className="max-w-md rounded-2xl border border-amber-300 bg-amber-50 p-6 text-slate-900"
        >
          <h1 className="font-display text-lg font-semibold">Cannot reach the API</h1>
          <p className="mt-2 text-sm">{checkError}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-navy"
            >
              Public website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user || section === 'login') {
    return <AdminLoginScreen onSignedIn={setUser} />;
  }

  const navItems: Array<{ href: string; label: string; active: boolean }> = [
    { href: '/admin', label: 'Dashboard', active: section === 'dashboard' },
    { href: '/admin/events', label: 'Events', active: section === 'events' },
    { href: '/admin/divisions', label: 'Divisions', active: section === 'divisions' },
    { href: '/admin/projects', label: 'Projects', active: section === 'projects' },
    { href: '/admin/timeline', label: 'Timeline', active: section === 'timeline' },
    { href: '/admin/achievements', label: 'Achievements', active: section === 'achievements' },
    { href: '/admin/statistics', label: 'Statistics', active: section === 'statistics' },
    { href: '/admin/about-content', label: 'About', active: section === 'about-content' },
    { href: '/admin/partnerships', label: 'Partnerships', active: section === 'partnerships' },
    { href: '/admin/contact', label: 'Contact', active: section === 'contact' },
    { href: '/admin/homepage-content', label: 'Homepage', active: section === 'homepage-content' },
    ...(user.role === 'super_admin'
      ? [{ href: '/admin/accounts', label: 'Accounts', active: section === 'accounts' }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#admin-main" className="skip-link">
        Skip to content
      </a>

      <header className="bg-navy text-white">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/admin" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white p-1">
              <img
                src="/brand/csec-astu-logo.png"
                alt="CSEC ASTU"
                className="h-8 w-8 object-contain"
              />
            </span>
            <span className="font-display text-base font-semibold">CSEC ASTU Admin</span>
          </Link>

          <button
            type="button"
            className="min-h-11 rounded-lg border border-white/25 px-3 py-2 text-sm font-semibold md:hidden"
            aria-expanded={menuOpen}
            aria-controls="admin-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close menu' : 'Menu'}
          </button>

          <div className="hidden items-center gap-4 md:flex">
            <span className="text-xs text-slate-200">{user.email}</span>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="min-h-11 rounded-lg border border-white/25 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-60"
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 md:grid-cols-[220px_1fr] lg:px-8">
        <nav
          id="admin-navigation"
          aria-label="Admin navigation"
          className={`${menuOpen ? 'block' : 'hidden'} rounded-2xl border border-line bg-white p-3 md:block md:self-start`}
        >
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? 'page' : undefined}
                  className={`flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold ${
                    item.active ? 'bg-slate-100 text-navy' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2 border-t border-line pt-4">
            <Link
              href="/"
              className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-action hover:bg-slate-50"
            >
              View public website
            </Link>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-800 hover:bg-red-50 md:hidden"
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </nav>

        <main id="admin-main" className="min-w-0">
          {section === 'accounts' ? (
            <AccountsView
              currentUser={user}
              onCurrentUserRevoked={handleSessionRevoked}
            />
          ) : section === 'events' ? (
            <AdminEventsApp
              mode={eventMode ?? 'list'}
              eventId={eventId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'divisions' ? (
            <AdminDivisionsApp
              mode={divisionMode ?? 'list'}
              divisionId={divisionId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'projects' ? (
            <AdminProjectsApp
              mode={projectMode ?? 'list'}
              projectId={projectId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'timeline' ? (
            <AdminTimelineApp
              mode={timelineMode ?? 'list'}
              entryId={timelineId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'achievements' ? (
            <AdminAchievementsApp
              mode={achievementMode ?? 'list'}
              achievementId={achievementId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'statistics' ? (
            <AdminStatisticsApp
              mode={statisticMode ?? 'list'}
              statisticId={statisticId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'about-content' ? (
            <AdminAboutApp
              mode={aboutMode ?? 'list'}
              sectionId={aboutSectionId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'partnerships' ? (
            <AdminPartnershipsApp key={partnershipsPreview ? 'preview' : 'edit'} preview={Boolean(partnershipsPreview)} onAuthExpired={handleSessionRevoked} />
          ) : section === 'contact' ? (
            <AdminContactApp
              key={contactPreview ? 'preview' : 'edit'}
              preview={Boolean(contactPreview)}
              onAuthExpired={handleSessionRevoked}
            />
          ) : section === 'homepage-content' ? (
            <AdminHomeContentApp
              mode={homeMode ?? 'list'}
              contentId={homeContentId}
              onAuthExpired={handleSessionRevoked}
            />
          ) : (
            <DashboardView user={user} />
          )}
        </main>
      </div>
    </div>
  );
}
