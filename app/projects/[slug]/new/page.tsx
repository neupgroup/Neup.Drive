/* Create a bucket inside the selected project. */
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Boxes, Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@neup/components/ui/alert';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/neup-drive/card-group';
import { Input } from '@neup/components/ui/input';

type Project = { slug: string; name: string };
type ApiResponse<T> = { status: boolean; result?: T; error?: { description?: string } };
const PROJECTS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/projects`;
const BUCKETS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/buckets`;

// Fetch a successful API payload or throw its user-facing error.
async function fetchApiResult<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json() as ApiResponse<T>;
  if (!response.ok || !data.status || data.result === undefined) throw new Error(data.error?.description || 'The request could not be completed.');
  return data.result;
}

// Create a bucket and navigate back to its project.
export default function NewBucketPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const projectSlug = decodeURIComponent(params.slug);
  const [project, setProject] = React.useState<Project | null>(null);
  const [name, setName] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetchApiResult<{ projects: Project[] }>(PROJECTS_API_PATH)
      .then(({ projects }) => {
        const current = projects.find((item) => item.slug === projectSlug);
        if (!current) throw new Error('Project not found.');
        if (!cancelled) setProject(current);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Project could not be loaded.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [projectSlug]);

  async function createBucket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bucketName = name.trim();
    if (!bucketName) return;
    setCreating(true);
    setError(null);
    try {
      await fetchApiResult<{ bucket: { slug: string } }>(BUCKETS_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: bucketName, project_slug: projectSlug }),
      });
      router.push(`/projects/${encodeURIComponent(projectSlug)}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Bucket could not be created.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <Button asChild type="ghost" variant="tertiary" className="-ml-3">
        <Link href={`/projects/${encodeURIComponent(projectSlug)}`}><ArrowLeft className="mr-2 h-4 w-4" />{project?.name || 'Project'}</Link>
      </Button>
      <header>
        <h1 className="text-3xl font-bold font-headline tracking-tight">New bucket</h1>
        <p className="mt-1 text-muted-foreground">{project ? `Create a storage bucket in ${project.name}.` : 'Create a bucket in this project.'}</p>
      </header>
      <Card>
        <CardHeader>
          <div className="mb-1 w-fit rounded-xl bg-muted/40 p-2 text-primary"><Boxes className="h-5 w-5" /></div>
          <CardTitle>Bucket details</CardTitle>
          <CardDescription>New buckets start with 5 GB of storage.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={createBucket}>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Bucket name" aria-label="Bucket name" maxLength={120} required className="sm:max-w-md" />
            <Button htmlType="submit" disabled={loading || creating || !project || !name.trim()}>
              <Plus className="mr-2 h-4 w-4" />{creating ? 'Creating…' : 'Create bucket'}
            </Button>
          </form>
          {loading ? <p className="mt-3 text-sm text-muted-foreground">Loading project…</p> : null}
          {error ? <Alert variant="destructive" className="mt-4"><AlertDescription>{error}</AlertDescription></Alert> : null}
        </CardContent>
      </Card>
    </div>
  );
}
