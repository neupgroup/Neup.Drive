/* List the signed-in account's storage buckets. */
'use client';

import * as React from 'react';
import Link from 'next/link';
import { Boxes, FolderKanban, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardGroup, CardHeader, CardTitle } from '@/components/neup-drive/card-group';

type Bucket = { slug: string; name: string; project: string; project_name: string; created_on: string; storage: string };
type Project = { slug: string; name: string };
type ApiResponse = { status: boolean; result?: { buckets?: Bucket[] }; error?: { description?: string } };
type ProjectsResponse = { status: boolean; result?: { projects?: Project[] }; error?: { description?: string } };
const BUCKETS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/buckets`;
const PROJECTS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/projects`;

// Format bucket capacity, stored by the API in KB.
function formatStorage(storageKb: string) {
  const gigabytes = Number(storageKb) / (1024 * 1024);
  return Number.isFinite(gigabytes) ? `${gigabytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB` : `${storageKb} KB`;
}

// Format the bucket creation date for the current locale.
function formatCreatedDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

// Render all buckets as linked cards.
export default function BucketsPage() {
  const [buckets, setBuckets] = React.useState<Bucket[]>([]);
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadBuckets = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bucketResponse, projectResponse] = await Promise.all([
        fetch(BUCKETS_API_PATH, { cache: 'no-store' }),
        fetch(PROJECTS_API_PATH, { cache: 'no-store' }),
      ]);
      const [bucketData, projectData] = await Promise.all([
        bucketResponse.json() as Promise<ApiResponse>,
        projectResponse.json() as Promise<ProjectsResponse>,
      ]);
      if (!bucketResponse.ok || !bucketData.status) throw new Error(bucketData.error?.description || 'Buckets could not be loaded.');
      if (!projectResponse.ok || !projectData.status) throw new Error(projectData.error?.description || 'Projects could not be loaded.');
      setBuckets(bucketData.result?.buckets || []);
      setProjects(projectData.result?.projects || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Buckets could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void loadBuckets(); }, [loadBuckets]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline tracking-tight">Buckets</h1>
          <p className="mt-1 text-muted-foreground">Storage buckets across your projects.</p>
        </div>
        <Button type="outlined" onClick={() => void loadBuckets()} disabled={loading} aria-label="Refresh buckets">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </header>
      <section className="space-y-4" aria-labelledby="bucket-list-title">
        <div>
          <h2 id="bucket-list-title" className="text-xl font-semibold">Your buckets</h2>
          <p className="text-sm text-muted-foreground">{loading ? 'Loading buckets…' : `${buckets.length} ${buckets.length === 1 ? 'bucket' : 'buckets'}`}</p>
        </div>
        {error ? <Card className="p-6 text-center text-sm text-destructive">{error}</Card> : null}
        {loading ? (
          <CardGroup className="space-y-0">
            {Array.from({ length: 3 }, (_, index) => <Card key={index} className="h-28 animate-pulse" />)}
          </CardGroup>
        ) : (
          <CardGroup className="space-y-0">
            {projects.length === 0 ? (
              <Link href="/projects/new" className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="min-h-24">
                  <CardContent className="flex min-h-24 items-center gap-4 p-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm"><Plus className="h-6 w-6 drop-shadow-sm" /></span>
                    <span className="min-w-0">
                      <span className="block font-semibold">Create a project first</span>
                      <span className="mt-1 block text-sm text-muted-foreground">Buckets belong to a project.</span>
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ) : null}
            {projects.map((project) => (
              <Link key={`new-${project.slug}`} href={`/projects/${encodeURIComponent(project.slug)}/new`} className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="min-h-24">
                  <CardContent className="flex min-h-24 items-center gap-4 p-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm"><Plus className="h-6 w-6 drop-shadow-sm" /></span>
                    <span className="min-w-0">
                      <span className="block font-semibold">New bucket</span>
                      <span className="mt-1 block text-sm text-muted-foreground">In {project.name}</span>
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
            {buckets.map((bucket) => (
              <Link key={bucket.slug} href={`/buckets/${encodeURIComponent(bucket.slug)}`} className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="min-h-24">
                  <CardHeader className="flex min-h-24 flex-row items-center gap-4 space-y-0">
                    <div className="w-fit rounded-xl bg-muted/40 p-2 text-primary"><Boxes className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <CardTitle className="break-words">{bucket.name}</CardTitle>
                      <CardDescription className="mt-1 flex items-center gap-1"><FolderKanban className="h-3.5 w-3.5" />{bucket.project_name}</CardDescription>
                      <CardDescription>{formatStorage(bucket.storage)} · Created {formatCreatedDate(bucket.created_on)}</CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </CardGroup>
        )}
      </section>
    </div>
  );
}
