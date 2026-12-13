/* Create a project owned by the signed-in account. */
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FolderKanban, Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@neup/components/ui/alert';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/neup-drive/card-group';
import { Input } from '@neup/components/ui/input';

type CreateProjectResponse = { status: boolean; result?: { project?: { slug: string } }; error?: { description?: string } };
const PROJECTS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/projects`;

// Submit a new project and open its slug route after creation.
export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    setCreating(true);
    setError(null);
    try {
      const response = await fetch(PROJECTS_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName }),
      });
      const data = await response.json() as CreateProjectResponse;
      if (!response.ok || !data.status || !data.result?.project?.slug) {
        throw new Error(data.error?.description || 'Project could not be created.');
      }
      router.push(`/projects/${encodeURIComponent(data.result.project.slug)}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Project could not be created.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <Button asChild type="ghost" variant="tertiary" className="-ml-3">
        <Link href="/projects"><ArrowLeft className="mr-2 h-4 w-4" />Projects</Link>
      </Button>
      <header>
        <h1 className="text-3xl font-bold font-headline tracking-tight">New project</h1>
        <p className="mt-1 text-muted-foreground">Create a project to organize related storage buckets.</p>
      </header>
      <Card>
        <CardHeader>
          <div className="mb-1 w-fit rounded-xl bg-muted/40 p-2 text-primary"><FolderKanban className="h-5 w-5" /></div>
          <CardTitle>Project details</CardTitle>
          <CardDescription>Choose a clear name for this project.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={createProject}>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Project name" aria-label="Project name" maxLength={120} required className="sm:max-w-md" />
            <Button htmlType="submit" disabled={creating || !name.trim()}>
              <Plus className="mr-2 h-4 w-4" />{creating ? 'Creating…' : 'Create project'}
            </Button>
          </form>
          {error ? <Alert variant="destructive" className="mt-4"><AlertDescription>{error}</AlertDescription></Alert> : null}
        </CardContent>
      </Card>
    </div>
  );
}
