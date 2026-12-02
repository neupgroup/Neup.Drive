/*
::neup.documentation::projects-page
::route /projects
::title Projects Page
::owner Neup Drive

Shows the signed-in account's projects and provides a form to create projects.

::end
*/
'use client';

import * as React from 'react';
import Link from 'next/link';
import { FolderKanban, Plus, RefreshCw } from 'lucide-react';

import { Alert, AlertDescription } from '@neup/components/ui/alert';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@neup/components/ui/card';
import { Input } from '@neup/components/ui/input';

type Project = {
  slug: string;
  name: string;
  created_on: string;
};

type ProjectsResponse = {
  status: boolean;
  result?: { projects?: Project[] };
  error?: { description?: string };
};

const APP_BASEPATH = process.env.NEXT_PUBLIC_APP_BASEPATH ?? '';
const PROJECTS_API_PATH = `${APP_BASEPATH}/bridge/api.v1/projects`;

// Loads the authenticated user's projects from the projects API.
async function fetchProjects() {
  const response = await fetch(PROJECTS_API_PATH, { cache: 'no-store' });
  const data = await response.json() as ProjectsResponse;
  if (!response.ok || !data.status) {
    throw new Error(data.error?.description || 'Projects could not be loaded.');
  }
  return data.result?.projects || [];
}

// Formats a project creation date for the current locale.
function formatProjectDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

// Renders the project list and the project creation form.
export default function ProjectsPage() {
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [name, setName] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hasTyped, setHasTyped] = React.useState(false);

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

  React.useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const createProject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const projectName = name.trim();
    if (!projectName) return;

    setCreating(true);
    setError(null);
    try {
      const response = await fetch(PROJECTS_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: projectName }),
      });
      const data = await response.json() as ProjectsResponse;
      if (!response.ok || !data.status) {
        throw new Error(data.error?.description || 'Project could not be created.');
      }
      setName('');
      await loadProjects();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Project could not be created.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 py-8">
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border bg-background p-3 text-primary">
            <FolderKanban className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-bold font-headline tracking-tight">Projects</h1>
            <p className="text-muted-foreground">Organize your storage buckets by project.</p>
          </div>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Create a project</CardTitle>
          <CardDescription>Projects help keep related buckets together.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={createProject}>
            <Input
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setHasTyped(true);
              }}
              placeholder="Project name"
              aria-label="Project name"
              maxLength={120}
              required
              className="sm:max-w-md"
            />
            <Button htmlType="submit" disabled={creating || !name.trim()}>
              <Plus className="mr-2 h-4 w-4" />
              {creating ? 'Creating…' : 'Create project'}
            </Button>
          </form>
          {error && (hasTyped || creating || name.length > 0) ? (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <section className="space-y-4" aria-labelledby="projects-list-heading">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="projects-list-heading" className="text-xl font-semibold">Your projects</h2>
            <p className="text-sm text-muted-foreground">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
          </div>
          <Button type="outlined" onClick={() => void loadProjects()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="rounded-2xl border bg-background p-8 text-center text-sm text-muted-foreground" aria-live="polite">
            Loading projects…
          </div>
        ) : projects.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Link key={project.slug} href={`/projects/${encodeURIComponent(project.slug)}`} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                <Card className="h-full transition-colors hover:bg-muted/30">
                  <CardHeader>
                    <div className="mb-1 w-fit rounded-xl border bg-muted/40 p-2 text-primary">
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    <CardTitle className="break-words">{project.name}</CardTitle>
                    <CardDescription>Created {formatProjectDate(project.created_on)}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed bg-background px-6 py-12 text-center">
            <FolderKanban className="mx-auto h-9 w-9 text-muted-foreground" />
            <h3 className="mt-4 font-semibold">No projects yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Create a project above to get started.</p>
          </div>
        )}
      </section>
    </div>
  );
}
