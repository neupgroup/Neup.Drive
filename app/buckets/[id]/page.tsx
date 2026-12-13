/* Show details for the bucket identified by its slug--UUID route segment. */
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Boxes, ExternalLink, FolderKanban, RefreshCw } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/neup-drive/card-group';

type Bucket = { slug: string; name: string; project: string; project_name: string; created_on: string; storage: string };
type ApiResponse = { status: boolean; result?: { buckets?: Bucket[] }; error?: { description?: string } };
const BUCKETS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/buckets`;

// Format the bucket's creation date for the current locale.
function formatCreatedDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(value));
}

// Convert the API capacity in KB into a readable value.
function formatStorage(storageKb: string) {
  const gigabytes = Number(storageKb) / (1024 * 1024);
  return Number.isFinite(gigabytes) ? `${gigabytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB` : `${storageKb} KB`;
}

// Load the account's buckets and resolve the route slug exactly.
export default function BucketDetailPage() {
  const params = useParams<{ id: string }>();
  const bucketSlug = decodeURIComponent(params.id);
  const [bucket, setBucket] = React.useState<Bucket | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadBucket = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(BUCKETS_API_PATH, { cache: 'no-store' });
      const data = await response.json() as ApiResponse;
      if (!response.ok || !data.status) throw new Error(data.error?.description || 'Bucket could not be loaded.');
      const found = data.result?.buckets?.find((item) => item.slug === bucketSlug);
      if (!found) throw new Error('Bucket not found.');
      setBucket(found);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Bucket could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [bucketSlug]);

  React.useEffect(() => { void loadBucket(); }, [loadBucket]);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 py-8">
      <Button asChild type="ghost" variant="tertiary" className="-ml-3">
        <Link href="/buckets"><ArrowLeft className="mr-2 h-4 w-4" />Buckets</Link>
      </Button>
      {loading ? (
        <Card className="h-56 animate-pulse" aria-label="Loading bucket details" />
      ) : error ? (
        <Card className="p-8 text-center text-destructive">{error}</Card>
      ) : bucket ? (
        <>
          <header>
            <h1 className="text-3xl font-bold font-headline tracking-tight">{bucket.name}</h1>
            <p className="mt-1 text-muted-foreground">Bucket details and project storage.</p>
          </header>
          <Card>
            <CardHeader>
              <div className="mb-1 w-fit rounded-xl bg-muted/40 p-2 text-primary"><Boxes className="h-5 w-5" /></div>
              <CardTitle>{bucket.name}</CardTitle>
              <CardDescription>Created {formatCreatedDate(bucket.created_on)}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-muted/40 p-4">
                <p className="text-sm text-muted-foreground">Project</p>
                <Link href={`/projects/${encodeURIComponent(bucket.project)}`} className="mt-1 inline-flex items-center gap-2 font-medium text-foreground hover:underline">
                  <FolderKanban className="h-4 w-4" />{bucket.project_name}
                </Link>
              </div>
              <div className="rounded-xl bg-muted/40 p-4">
                <p className="text-sm text-muted-foreground">Capacity</p>
                <p className="mt-1 font-medium">{formatStorage(bucket.storage)}</p>
              </div>
            </CardContent>
          </Card>
          <Button asChild>
            <Link href={`/webdisk?bucket=${encodeURIComponent(bucket.slug)}`}><ExternalLink className="mr-2 h-4 w-4" />Open bucket</Link>
          </Button>
        </>
      ) : null}
    </div>
  );
}
