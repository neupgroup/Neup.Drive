/*
::neup.documentation::project-detail-page
::route /projects/[id]
::title Project Detail Page
::owner Neup Drive

Shows an owned project and its storage buckets, with a form to create buckets.

::end
*/
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Boxes, Plus, RefreshCw } from 'lucide-react';

import { Alert, AlertDescription } from '@neup/components/ui/alert';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@neup/components/ui/card';
import { Input } from '@neup/components/ui/input';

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

// Renders a project detail view with its buckets and a bucket creation form.
export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const projectSlug = decodeURIComponent(params.id);
  const [project, setProject] = React.useState<Project | null>(null);
  const [buckets, setBuckets] = React.useState<Bucket[]>([]);
  const [bucketName, setBucketName] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hasTyped, setHasTyped] = React.useState(false);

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

  // Creates a bucket in the current project and reloads its bucket list.
  async function createBucket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = bucketName.trim();
    if (!name) return;

    setCreating(true);
    setError(null);
    try {
      await fetchApiResult<{ bucket: Bucket }>(BUCKETS_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, project_slug: projectSlug }),
      });
      setBucketName('');
      await loadProject();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Bucket could not be created.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 py-8">
      <div>
        <Button asChild type="ghost" variant="tertiary" className="-ml-3 mb-4">
          <Link href="/projects"><ArrowLeft className="mr-2 h-4 w-4" />Projects</Link>
        </Button>
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-primary">Project</p>
            <h1 className="text-3xl font-bold font-headline tracking-tight">{project?.name || 'Project'}</h1>
            {project ? <p className="text-sm text-muted-foreground">Created {formatCreatedDate(project.created_on)}</p> : null}
          </div>
          <Button type="outlined" onClick={() => void loadProject()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create a bucket</CardTitle>
          <CardDescription>New buckets start with 5 GB of storage.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={createBucket}>
            <Input
              value={bucketName}
              onChange={(event) => {
                setBucketName(event.target.value);
                setHasTyped(true);
              }}
              placeholder="Bucket name"
              aria-label="Bucket name"
              maxLength={120}
              required
              className="sm:max-w-md"
            />
            <Button htmlType="submit" disabled={creating || loading || !bucketName.trim()}>
              <Plus className="mr-2 h-4 w-4" />{creating ? 'Creating…' : 'Create bucket'}
            </Button>
          </form>
          {error && (hasTyped || creating || bucketName.length > 0) ? (
            <Alert variant="destructive" className="mt-4"><AlertDescription>{error}</AlertDescription></Alert>
          ) : null}
        </CardContent>
      </Card>

      <section className="space-y-4" aria-labelledby="buckets-heading">
        <div>
          <h2 id="buckets-heading" className="text-xl font-semibold">Buckets</h2>
          <p className="text-sm text-muted-foreground">{buckets.length} {buckets.length === 1 ? 'bucket' : 'buckets'}</p>
        </div>
        {loading ? (
          <div className="rounded-2xl border bg-background p-8 text-center text-sm text-muted-foreground" aria-live="polite">Loading project…</div>
        ) : buckets.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {buckets.map((bucket) => (
              <Card
                key={bucket.slug}
                className="cursor-pointer transition-colors hover:bg-muted/30"
                role="link"
                tabIndex={0}
                onClick={() => router.push(`/webdisk?bucket=${encodeURIComponent(bucket.slug)}`)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    router.push(`/webdisk?bucket=${encodeURIComponent(bucket.slug)}`);
                  }
                }}
              >
                <CardHeader>
                  <div className="mb-1 w-fit rounded-xl border bg-muted/40 p-2 text-primary"><Boxes className="h-5 w-5" /></div>
                  <CardTitle className="break-words">{bucket.name}</CardTitle>
                  <CardDescription>{formatStorage(bucket.storage)} · Created {formatCreatedDate(bucket.created_on)}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed bg-background px-6 py-12 text-center">
            <Boxes className="mx-auto h-9 w-9 text-muted-foreground" />
            <h3 className="mt-4 font-semibold">No buckets yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Create a bucket above to get started.</p>
          </div>
        )}
      </section>
    </div>
  );
}
