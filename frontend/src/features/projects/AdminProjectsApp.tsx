import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link';
import { navigate, usePageTitle } from '../../lib/route';
import { ApiError } from '../../services/authService';
import {
  createAdminProject,
  deleteAdminProject,
  getAdminProject,
  hideAdminProject,
  listAdminProjects,
  publishAdminProject,
  updateAdminProject,
  uploadProjectImage,
  type AdminProjectInput,
} from '../../services/projectService';
import { listAdminDivisions } from '../../services/divisionService';
import type { UploadedEventImage } from '../../services/eventService';
import type {
  AdminProjectView,
  ContentStatus,
  DivisionSummary,
  ProjectView,
} from '../../types/content';

type ProjectMode = 'list' | 'new' | 'edit' | 'preview';

type Props = {
  mode: ProjectMode;
  projectId?: string;
  onAuthExpired: () => void;
};

type ProjectForm = AdminProjectInput & {
  outcomesVerified: boolean;
};

const emptyForm: ProjectForm = {
  divisionId: null,
  title: '',
  slug: '',
  summary: '',
  problem: null,
  solution: null,
  process: null,
  outcomes: null,
  technologies: [],
  demoUrl: null,
  repoUrl: null,
  coverId: null,
  mediaIds: [],
  isFeatured: false,
  displayOrder: 0,
  outcomesVerified: false,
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

function formFromProject(project: AdminProjectView): ProjectForm {
  return {
    divisionId: project.division_id,
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    problem: project.problem,
    solution: project.solution,
    process: project.process,
    outcomes: project.outcomes,
    technologies: project.technologies,
    demoUrl: project.demo_url,
    repoUrl: project.repo_url,
    coverId: project.cover?.id ?? null,
    mediaIds: project.screenshots.map((image) => image.id),
    isFeatured: project.is_featured,
    displayOrder: project.display_order,
    outcomesVerified: project.outcomes_verified,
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

function ProjectList({ onAuthExpired }: Pick<Props, 'onAuthExpired'>) {
  const [projects, setProjects] = useState<AdminProjectView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePageTitle('Projects | Admin | CSEC ASTU');

  useEffect(() => {
    let active = true;
    listAdminProjects()
      .then((items) => {
        if (active) {
          setProjects(items);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load projects. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  async function runAction(
    project: AdminProjectView,
    action: 'publish' | 'hide' | 'delete',
  ): Promise<void> {
    setBusyId(project.id);
    setError(null);
    try {
      if (action === 'delete') {
        if (project.status === 'published') {
          setError('Hide this project before deleting it.');
          return;
        }
        if (!window.confirm(`Delete "${project.title}"? Screenshot and contributor links will be removed. This cannot be undone.`)) return;
        await deleteAdminProject(project.id, project.version);
        setProjects((items) => items.filter((item) => item.id !== project.id));
      } else {
        const updated =
          action === 'publish'
            ? await publishAdminProject(project.id, project.outcomes_verified, project.version)
            : await hideAdminProject(project.id, project.version);
        setProjects((items) =>
          items.map((item) => (item.id === updated.id ? updated : item)),
        );
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'The project action could not be completed.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">Projects</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Manage project portfolios and case studies. Public outcomes appear only after
            verification.
          </p>
        </div>
        <Link
          href="/admin/projects/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action/90"
        >
          Create project
        </Link>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      {loading ? (
        <p className="mt-6 text-sm text-slate-600">Loading projects...</p>
      ) : projects.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-slate-600">
          No projects have been created yet.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {projects.map((project) => (
            <li key={project.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-xl font-semibold text-navy">{project.title}</h2>
                    <StatusBadge status={project.status} />
                    {project.is_featured && (
                      <span className="text-xs font-semibold uppercase tracking-wide text-action">
                        Featured
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    /projects/{project.slug} · Order {project.display_order}
                    {project.division ? ` · ${project.division.name}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/projects/${project.id}/preview`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/admin/projects/${project.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
                  >
                    Edit
                  </Link>
                  {project.status !== 'published' ? (
                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void runAction(project, 'publish')}
                      className="min-h-10 rounded-lg bg-action px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Publish
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void runAction(project, 'hide')}
                      className="min-h-10 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy disabled:opacity-60"
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === project.id || project.status === 'published'}
                    title={project.status === 'published' ? 'Hide this project before deleting it.' : undefined}
                    onClick={() => void runAction(project, 'delete')}
                    className="min-h-10 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{project.summary}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProjectPreview({
  projectId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { projectId?: string }) {
  const [project, setProject] = useState<AdminProjectView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageTitle(project ? `Preview ${project.title} | Admin` : 'Project preview | Admin');

  useEffect(() => {
    let active = true;
    if (!projectId) {
      setError('A project ID is required for preview.');
      setLoading(false);
      return;
    }
    getAdminProject(projectId)
      .then((item) => {
        if (active) setProject(item);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this project preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, onAuthExpired]);

  if (loading) return <p className="text-sm text-slate-600">Loading preview...</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!project) return null;

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Private preview</p>
          <p className="mt-1 text-sm text-slate-600">
            This content is not visible publicly until published. Unverified outcomes are hidden.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/projects/${project.id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Edit
          </Link>
          <Link
            href="/admin/projects"
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy"
          >
            Back to projects
          </Link>
        </div>
      </div>
      <ProjectContent project={project} showOutcomes={project.outcomes_verified} />
    </section>
  );
}

function ProjectContent({
  project,
  showOutcomes,
}: {
  project: ProjectView;
  showOutcomes: boolean;
}) {
  const outcome = showOutcomes ? project.outcomes : null;
  return (
    <article className="mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 sm:p-8">
      {project.cover && (
        <img
          src={project.cover.url}
          alt={project.cover.alt_text}
          width={project.cover.width}
          height={project.cover.height}
          className="mb-8 aspect-[16/8] w-full rounded-2xl object-cover"
        />
      )}
      <p className="text-sm font-semibold uppercase tracking-wide text-action">
        {project.is_featured ? 'Featured project' : 'Project'}
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-navy">{project.title}</h1>
      <p className="mt-4 whitespace-pre-line text-lg leading-8 text-slate-600">{project.summary}</p>
      {project.division && (
        <p className="mt-4 text-sm text-slate-600">
          Division: <Link href={`/divisions/${project.division.slug}`} className="font-semibold text-action hover:underline">{project.division.name}</Link>
        </p>
      )}
      {project.technologies.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-lg font-semibold text-navy">Technologies</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {project.technologies.map((technology) => (
              <li key={technology} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">{technology}</li>
            ))}
          </ul>
        </section>
      )}
      {project.demo_url && (
        <p className="mt-6">Demo: <a href={project.demo_url} target="_blank" rel="noreferrer" className="font-semibold text-action underline">Open project demo<span className="sr-only"> (opens in a new tab)</span></a></p>
      )}
      {project.repo_url && (
        <p className="mt-2">Repository: <a href={project.repo_url} target="_blank" rel="noreferrer" className="font-semibold text-action underline">View source repository<span className="sr-only"> (opens in a new tab)</span></a></p>
      )}
      {(project.problem || project.solution || project.process || outcome) && (
        <section className="mt-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Case study</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-navy">Project narrative</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {project.problem && <NarrativeCard title="Problem" text={project.problem} />}
            {project.solution && <NarrativeCard title="Solution" text={project.solution} />}
            {project.process && <NarrativeCard title="Engineering approach" text={project.process} />}
            {outcome && <NarrativeCard title="Results" text={outcome} />}
          </div>
        </section>
      )}
      {project.screenshots.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-2xl font-semibold text-navy">Screenshots</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {project.screenshots.map((image) => (
              <img key={image.id} src={image.url} alt={image.alt_text} width={image.width} height={image.height} loading="lazy" className="aspect-[3/2] w-full rounded-2xl object-cover" />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

function NarrativeCard({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h3 className="font-display text-lg font-semibold text-navy">{title}</h3>
      <p className="mt-2 whitespace-pre-line leading-7 text-slate-600">{text}</p>
    </section>
  );
}

function ProjectEditor({
  mode,
  projectId,
  onAuthExpired,
}: Pick<Props, 'onAuthExpired'> & { mode: 'new' | 'edit'; projectId?: string }) {
  const [form, setForm] = useState<ProjectForm>(emptyForm);
  const [record, setRecord] = useState<AdminProjectView | null>(null);
  const [divisions, setDivisions] = useState<DivisionSummary[]>([]);
  const [coverImage, setCoverImage] = useState<UploadedEventImage | null>(null);
  const [screenshots, setScreenshots] = useState<UploadedEventImage[]>([]);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverAltText, setCoverAltText] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotAltText, setScreenshotAltText] = useState('');

  usePageTitle(mode === 'new' ? 'New Project | Admin' : 'Edit Project | Admin');

  useEffect(() => {
    let active = true;
    listAdminDivisions()
      .then((items) => {
        if (active) setDivisions(items);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load divisions for this project.'));
      });
    if (mode === 'new') {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    if (!projectId) {
      setError('A project ID is required to edit.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getAdminProject(projectId)
      .then((item) => {
        if (!active) return;
        setRecord(item);
        setForm(formFromProject(item));
        setCoverImage(
          item.cover
            ? {
                id: item.cover.id,
                url: item.cover.url,
                altText: item.cover.alt_text,
                width: item.cover.width,
                height: item.cover.height,
              }
            : null,
        );
        setScreenshots(
          item.screenshots.map((image) => ({
            id: image.id,
            url: image.url,
            altText: image.alt_text,
            width: image.width,
            height: image.height,
          })),
        );
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          onAuthExpired();
          return;
        }
        setError(messageForError(caught, 'Could not load this project.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, onAuthExpired, projectId]);

  function updateField<K extends keyof ProjectForm>(key: K, value: ProjectForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateNarrativeField(
    key: 'problem' | 'solution' | 'process' | 'outcomes',
    value: string,
  ) {
    updateField(key, value || null);
    if (key === 'outcomes') updateField('outcomesVerified', false);
  }

  async function uploadImage(kind: 'cover' | 'screenshot'): Promise<void> {
    const file = kind === 'cover' ? coverFile : screenshotFile;
    const altText = kind === 'cover' ? coverAltText.trim() : screenshotAltText.trim();
    if (!file || !altText) {
      setError('Choose an image and provide descriptive alt text before uploading.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const image = await uploadProjectImage(file, altText);
      if (kind === 'cover') {
        setCoverImage(image);
        updateField('coverId', image.id);
        setCoverFile(null);
        setCoverAltText('');
        const input = document.getElementById('project-cover-file');
        if (input instanceof HTMLInputElement) input.value = '';
      } else {
        setScreenshots((items) => [...items, image]);
        updateField('mediaIds', [...form.mediaIds, image.id]);
        setScreenshotFile(null);
        setScreenshotAltText('');
        const input = document.getElementById('project-screenshot-file');
        if (input instanceof HTMLInputElement) input.value = '';
      }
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

  function moveScreenshot(index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (target < 0 || target >= form.mediaIds.length) return;
    const mediaIds = [...form.mediaIds];
    [mediaIds[index], mediaIds[target]] = [mediaIds[target]!, mediaIds[index]!];
    updateField('mediaIds', mediaIds);
  }

  function removeScreenshot(id: string): void {
    updateField('mediaIds', form.mediaIds.filter((mediaId) => mediaId !== id));
  }

  async function saveProject(
    previewAfterSave: boolean,
    publishAfterSave = false,
  ): Promise<void> {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { outcomesVerified, ...input } = form;
      const saved = record
        ? await updateAdminProject(record.id, input, record.version)
        : await createAdminProject(input);
      setRecord(saved);
      setForm(formFromProject(saved));
      setCoverImage(
        saved.cover
          ? {
              id: saved.cover.id,
              url: saved.cover.url,
              altText: saved.cover.alt_text,
              width: saved.cover.width,
              height: saved.cover.height,
            }
          : null,
      );
      setScreenshots(
        saved.screenshots.map((image) => ({
          id: image.id,
          url: image.url,
          altText: image.alt_text,
          width: image.width,
          height: image.height,
        })),
      );
      let finalRecord = saved;
      if (publishAfterSave) {
        finalRecord = await publishAdminProject(saved.id, outcomesVerified, saved.version);
        setRecord(finalRecord);
        setForm(formFromProject(finalRecord));
        setNotice(
          outcomesVerified && finalRecord.outcomes_verified
            ? 'Project published, including verified outcomes.'
            : 'Project published. Outcomes remain hidden until verified.',
        );
      } else {
        setNotice('Project saved.');
      }
      if (previewAfterSave) {
        navigate(`/admin/projects/${saved.id}/preview`);
      } else if (mode === 'new') {
        navigate(`/admin/projects/${saved.id}`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onAuthExpired();
        return;
      }
      setError(messageForError(caught, 'Could not save this project.'));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void saveProject(false);
  }

  if (loading) return <p className="text-sm text-slate-600">Loading project...</p>;

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-action">Content</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">
            {mode === 'new' ? 'Create project' : `Edit ${record?.title ?? 'project'}`}
          </h1>
          {record && (
            <p className="mt-2 text-sm text-slate-600">
              <StatusBadge status={record.status} /> <span className="ml-2">Version {record.version}</span>
            </p>
          )}
        </div>
        <Link href="/admin/projects" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy">
          Back to projects
        </Link>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p>}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-line bg-white p-5 sm:p-7">
        <div>
          <label htmlFor="project-title" className="text-sm font-semibold text-slate-800">Project title</label>
          <input id="project-title" className={fieldClass} value={form.title} required maxLength={160} onChange={(event) => updateField('title', event.target.value)} />
        </div>
        <div>
          <label htmlFor="project-slug" className="text-sm font-semibold text-slate-800">URL slug</label>
          <input id="project-slug" className={fieldClass} value={form.slug} required maxLength={160} pattern="[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*" onChange={(event) => updateField('slug', event.target.value)} />
          <p className="mt-1 text-xs text-slate-500">Public URL: /projects/{form.slug || 'your-slug'}</p>
        </div>
        <div>
          <label htmlFor="project-summary" className="text-sm font-semibold text-slate-800">Summary</label>
          <textarea id="project-summary" className={`${fieldClass} min-h-28`} value={form.summary} required minLength={10} maxLength={1000} onChange={(event) => updateField('summary', event.target.value)} />
        </div>
        <div>
          <label htmlFor="project-division" className="text-sm font-semibold text-slate-800">Division</label>
          <select id="project-division" className={fieldClass} value={form.divisionId ?? ''} onChange={(event) => updateField('divisionId', event.target.value || null)}>
            <option value="">No division selected</option>
            {divisions.map((division) => (
              <option key={division.id} value={division.id}>{division.name}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {([
            ['problem', 'Problem'],
            ['solution', 'Solution'],
            ['process', 'Engineering approach'],
            ['outcomes', 'Results / outcomes'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`project-${key}`} className="text-sm font-semibold text-slate-800">{label}</label>
              <textarea id={`project-${key}`} className={`${fieldClass} min-h-32`} value={form[key] ?? ''} maxLength={5000} onChange={(event) => updateNarrativeField(key, event.target.value)} />
            </div>
          ))}
        </div>
        {form.outcomes && (
          <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <input
              type="checkbox"
              checked={form.outcomesVerified}
              onChange={(event) => updateField('outcomesVerified', event.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>I verified these outcomes against supporting evidence. If unchecked, outcomes are omitted from public pages.</span>
          </label>
        )}
        <div>
          <label htmlFor="project-technologies" className="text-sm font-semibold text-slate-800">Technologies actually used (one per line)</label>
          <textarea id="project-technologies" className={`${fieldClass} min-h-28`} value={listToLines(form.technologies)} onChange={(event) => updateField('technologies', linesToList(event.target.value))} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="project-demo-url" className="text-sm font-semibold text-slate-800">Demo URL (HTTPS)</label>
            <input id="project-demo-url" type="url" className={fieldClass} value={form.demoUrl ?? ''} onChange={(event) => updateField('demoUrl', event.target.value || null)} />
          </div>
          <div>
            <label htmlFor="project-repo-url" className="text-sm font-semibold text-slate-800">Repository URL (HTTPS)</label>
            <input id="project-repo-url" type="url" className={fieldClass} value={form.repoUrl ?? ''} onChange={(event) => updateField('repoUrl', event.target.value || null)} />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="project-featured" className="flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-800">
              <input id="project-featured" type="checkbox" checked={form.isFeatured} onChange={(event) => updateField('isFeatured', event.target.checked)} className="h-4 w-4" />
              Featured project
            </label>
          </div>
          <div>
            <label htmlFor="project-order" className="text-sm font-semibold text-slate-800">Display order</label>
            <input id="project-order" type="number" min={0} max={10000} step={1} className={fieldClass} value={form.displayOrder} onChange={(event) => updateField('displayOrder', Number(event.target.value))} />
          </div>
        </div>

        <fieldset className="space-y-4 border-t border-line pt-5">
          <legend className="font-display text-xl font-semibold text-navy">Approved cover image</legend>
          <p className="text-sm text-slate-600">Upload only an image approved for public use and provide descriptive alt text.</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="project-cover-file" className="text-sm font-semibold text-slate-800">Image</label>
              <input id="project-cover-file" type="file" accept="image/jpeg,image/png,image/webp" className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1`} onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)} />
            </div>
            <div>
              <label htmlFor="project-cover-alt" className="text-sm font-semibold text-slate-800">Alt text</label>
              <input id="project-cover-alt" className={fieldClass} value={coverAltText} maxLength={300} onChange={(event) => setCoverAltText(event.target.value)} />
            </div>
            <button type="button" disabled={uploading || !coverFile} onClick={() => void uploadImage('cover')} className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-50">
              {uploading ? 'Uploading...' : 'Upload cover'}
            </button>
          </div>
          {coverImage && (
            <div className="flex items-center gap-3 rounded-xl border border-line p-3">
              <img src={coverImage.url} alt="" className="h-20 w-32 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700">{coverImage.altText}</p>
                <button type="button" onClick={() => { updateField('coverId', null); setCoverImage(null); }} className="mt-2 min-h-9 rounded border border-red-200 px-2 text-xs font-semibold text-red-800">Remove cover</button>
              </div>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-4 border-t border-line pt-5">
          <legend className="font-display text-xl font-semibold text-navy">Approved screenshots</legend>
          <p className="text-sm text-slate-600">Each screenshot needs descriptive alt text. Reorder screenshots with the controls.</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="project-screenshot-file" className="text-sm font-semibold text-slate-800">Image</label>
              <input id="project-screenshot-file" type="file" accept="image/jpeg,image/png,image/webp" className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1`} onChange={(event) => setScreenshotFile(event.target.files?.[0] ?? null)} />
            </div>
            <div>
              <label htmlFor="project-screenshot-alt" className="text-sm font-semibold text-slate-800">Alt text</label>
              <input id="project-screenshot-alt" className={fieldClass} value={screenshotAltText} maxLength={300} onChange={(event) => setScreenshotAltText(event.target.value)} />
            </div>
            <button type="button" disabled={uploading || !screenshotFile} onClick={() => void uploadImage('screenshot')} className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-50">
              {uploading ? 'Uploading...' : 'Add screenshot'}
            </button>
          </div>
          {form.mediaIds.length > 0 && (
            <ol className="grid gap-3 sm:grid-cols-2">
              {form.mediaIds.map((id, index) => {
                const image = screenshots.find((item) => item.id === id);
                if (!image) return null;
                return (
                  <li key={id} className="flex gap-3 rounded-xl border border-line p-3">
                    <img src={image.url} alt="" className="h-20 w-28 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm text-slate-700">{image.altText}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" disabled={index === 0} onClick={() => moveScreenshot(index, -1)} className="min-h-9 rounded border border-line px-2 text-xs font-semibold disabled:opacity-50">Move up</button>
                        <button type="button" disabled={index === form.mediaIds.length - 1} onClick={() => moveScreenshot(index, 1)} className="min-h-9 rounded border border-line px-2 text-xs font-semibold disabled:opacity-50">Move down</button>
                        <button type="button" onClick={() => removeScreenshot(id)} className="min-h-9 rounded border border-red-200 px-2 text-xs font-semibold text-red-800">Remove</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </fieldset>

        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <button type="submit" disabled={saving || uploading} className="min-h-11 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? 'Saving...' : record ? 'Save changes' : 'Save draft'}
          </button>
          <button type="button" disabled={saving || uploading} onClick={() => void saveProject(true)} className="min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60">
            Save and preview
          </button>
          <button type="button" disabled={saving || uploading} onClick={() => void saveProject(false, true)} className="min-h-11 rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-60">
            Save and publish
          </button>
        </div>
      </form>
    </section>
  );
}

export default function AdminProjectsApp(props: Props) {
  if (props.mode === 'list') return <ProjectList onAuthExpired={props.onAuthExpired} />;
  if (props.mode === 'preview') {
    return <ProjectPreview projectId={props.projectId} onAuthExpired={props.onAuthExpired} />;
  }
  return (
    <ProjectEditor
      mode={props.mode}
      projectId={props.projectId}
      onAuthExpired={props.onAuthExpired}
    />
  );
}
