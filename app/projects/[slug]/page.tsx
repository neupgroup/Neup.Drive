/*
::neup.documentation::project-detail-page
::route /projects/[slug]
::title Project Detail Page
::owner Neup Drive

Shows an owned project and its storage buckets, with a form to create buckets.

::end
*/
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Boxes, FolderKanban, Plus } from 'lucide-react';

import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardGroup, CardHeader, CardTitle } from '@/components/neup-drive/card-group';

type Project = {
  slug: string;
  name: string;
  created_on: string;
};

type Bucket = {
  slug: string;
  name: string;
  project: string;
  created_on: string;
  storage: string;
};

type ApiResponse<T> = {
  status: boolean;
  result?: T;
  error?: { description?: string };
};

const APP_BASEPATH = process.env.NEXT_PUBLIC_APP_BASEPATH ?? '';
const PROJECTS_API_PATH = `${APP_BASEPATH}/bridge/api.v1/projects`;
const BUCKETS_API_PATH = `${APP_BASEPATH}/bridge/api.v1/buckets`;

// Fetches and validates a typed API response.
async function fetchApiResult<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json() as ApiResponse<T>;
  if (!response.ok || !data.status || data.result === undefined) {
    throw new Error(data.error?.description || 'The request could not be completed.');
  }
  return data.result;
}

// Formats a project or bucket creation date.
function formatCreatedDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

// Formats a bucket capacity saved in KB.
function formatStorage(storageKb: string) {
  const kilobytes = Number(storageKb);
  if (!Number.isFinite(kilobytes)) return `${storageKb} KB`;
  const gigabytes = kilobytes / (1024 * 1024);
  return `${gigabytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB`;
}

// Render a project detail view with its bucket cards.
export default function ProjectDetailPage() {
  const params = useParams<{ slug: string }>();
  const projectSlug = decodeURIComponent(params.slug);
  const [project, setProject] = React.useState<Project | null>(null);
  const [buckets, setBuckets] = React.useState<Bucket[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadProject = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const projectResult = await fetchApiResult<{ projects: Project[] }>(PROJECTS_API_PATH);
      const currentProject = projectResult.projects.find((item) => item.slug === projectSlug);
      if (!currentProject) throw new Error('Project not found.');

      const bucketsUrl = `${BUCKETS_API_PATH}?project=${encodeURIComponent(currentProject.slug)}`;
      const bucketResult = await fetchApiResult<{ buckets: Bucket[] }>(bucketsUrl);
      setProject(currentProject);
      setBuckets(bucketResult.buckets);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Project could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [projectSlug]);

  React.useEffect(() => {
    void loadProject();
  }, [loadProject]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 py-8">
      <div>
        <Button asChild type="ghost" variant="tertiary" className="-ml-3 mb-4">
          <Link href="/projects"><ArrowLeft className="mr-2 h-4 w-4" />Projects</Link>
        </Button>
        <header className="space-y-3">
          <div className="w-fit rounded-2xl bg-card p-3 text-primary"><FolderKanban className="h-6 w-6" /></div>
          <div>
            <h1 className="text-3xl font-bold font-headline tracking-tight">{project?.name || 'Project'}</h1>
            <p className="mt-1 max-w-2xl text-muted-foreground">
              {project
                ? `Manage the storage buckets and files organized in this project. Created ${formatCreatedDate(project.created_on)}.`
                : 'Manage the storage buckets and files organized in this project.'}
            </p>
          </div>
        </header>
      </div>

      <section aria-label="Project buckets">
        <CardGroup className="space-y-0">
          <Link href={`/projects/${encodeURIComponent(projectSlug)}/new`} className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="min-h-24">
              <CardContent className="flex min-h-24 items-center gap-4 p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm"><Plus className="h-6 w-6 drop-shadow-sm" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold">New bucket</span>
                  <span className="mt-1 block text-sm text-muted-foreground">Create a storage bucket in this project.</span>
                </span>
              </CardContent>
            </Card>
          </Link>
        {loading ? (
          <Card className="p-8 text-center text-sm text-muted-foreground" aria-live="polite">Loading project…</Card>
        ) : error ? (
          <Card className="p-6 text-center text-sm text-destructive">{error}</Card>
        ) : buckets.length ? (
            buckets.map((bucket) => (
              <Link key={bucket.slug} href={`/buckets/${encodeURIComponent(bucket.slug)}`} className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="min-h-24">
                  <CardHeader className="flex min-h-24 flex-row items-center gap-4 space-y-0">
                    <div className="w-fit shrink-0 rounded-xl bg-muted/40 p-2 text-primary"><Boxes className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <CardTitle className="break-words text-base font-semibold leading-normal tracking-normal">{bucket.name}</CardTitle>
                      <CardDescription className="mt-1">{formatStorage(bucket.storage)} · Created {formatCreatedDate(bucket.created_on)}</CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))
        ) : (
          null
        )}
        </CardGroup>
      </section>
    </div>
  );
}
