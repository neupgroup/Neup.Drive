/*
::neup.documentation::projects-page
::route /projects
::title Projects Page
::owner Neup Drive

Lists the signed-in account's projects and links to project creation.

::end
*/
'use client';

import * as React from 'react';
import Link from 'next/link';
import { FolderKanban, Plus, RefreshCw } from 'lucide-react';

import { Alert, AlertDescription } from '@neup/components/ui/alert';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardGroup, CardHeader, CardTitle } from '@/components/neup-drive/card-group';

type Project = { slug: string; name: string; created_on: string };
type ProjectsResponse = { status: boolean; result?: { projects?: Project[] }; error?: { description?: string } };
const PROJECTS_API_PATH = `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/projects`;

// Load and validate the current account's projects.
async function fetchProjects() {
  const response = await fetch(PROJECTS_API_PATH, { cache: 'no-store' });
  const data = await response.json() as ProjectsResponse;
  if (!response.ok || !data.status) throw new Error(data.error?.description || 'Projects could not be loaded.');
  return data.result?.projects || [];
}

// Format a project creation date for the current locale.
function formatProjectDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

// Render project cards and their loading or error states.
export default function ProjectsPage() {
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadProjects = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProjects(await fetchProjects());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Projects could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void loadProjects(); }, [loadProjects]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-3">
          <div className="w-fit rounded-2xl bg-card p-3 text-primary"><FolderKanban className="h-6 w-6" /></div>
          <div>
            <h1 className="text-3xl font-bold font-headline tracking-tight">Projects</h1>
            <p className="mt-1 text-muted-foreground">Organize your storage buckets by project.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="outlined" onClick={() => void loadProjects()} disabled={loading} aria-label="Refresh projects">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </header>

      {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
      <section className="space-y-4" aria-label="Project list">
        {loading ? (
          <CardGroup className="space-y-0">
            {Array.from({ length: 3 }, (_, index) => <Card key={index} className="h-28 animate-pulse" />)}
          </CardGroup>
        ) : (
          <CardGroup className="space-y-0">
            <Link href="/projects/new" className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="min-h-24">
                <CardContent className="flex min-h-24 items-center gap-4 p-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm"><Plus className="h-6 w-6 drop-shadow-sm" /></span>
                  <span className="min-w-0">
                    <span className="block font-semibold">New project</span>
                    <span className="mt-1 block text-sm text-muted-foreground">Create a project for related buckets.</span>
                  </span>
                </CardContent>
              </Card>
            </Link>
            {projects.map((project) => (
              <Link key={project.slug} href={`/projects/${encodeURIComponent(project.slug)}`} className="block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="min-h-24">
                  <CardHeader className="flex min-h-24 flex-row items-center gap-4 space-y-0">
                    <div className="w-fit shrink-0 rounded-xl bg-muted/40 p-2 text-primary"><FolderKanban className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <CardTitle className="break-words text-base font-semibold leading-normal tracking-normal">{project.name}</CardTitle>
                      <CardDescription className="mt-1">Created {formatProjectDate(project.created_on)}</CardDescription>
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
