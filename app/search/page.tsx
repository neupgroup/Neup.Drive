/*
::neup.documentation::search-page
::function SearchPage()
::title Search Page
::owner Neup Drive

::public

Renders file search results for the header search flow.

::returns
::datatype Promise<JSX.Element>

The `/search` page UI.

::public end

::private

The page reads the `q` query parameter, filters drive files by name, and reuses
the main file manager layout with search-specific heading and empty-state copy.

::private end

::end
*/
import { FileManager } from '@/components/neup-drive/file-manager';
import { getCookie } from '@neup/core/helpers/cookie';
import { resolveAuthenticatedAccountId } from '@/lib/bridge-api';
import { getDriveFiles } from '@/lib/drive-files';
import { Button } from '@neup/components/ui/button';
import { Input } from '@neup/components/ui/input';
import { makeAppPath } from '@neup/core/appconfig';
import { Search } from 'lucide-react';

function normalizeQuery(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0]?.trim() || '';
  }

  return value?.trim() || '';
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string | string[] }>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const query = normalizeQuery(resolvedSearchParams?.q);
  const accountId = await resolveAuthenticatedAccountId(await getCookie('auth'));
  const files = accountId && query
    ? await getDriveFiles({ owner: accountId, query, includeFolders: false })
    : [];
  const searchPath = makeAppPath('/search', process.env.NEXT_PUBLIC_APP_BASEPATH ?? '');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold font-headline tracking-tight">Search</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {query ? `Drive file results for "${query}"` : 'Search for files in your drive.'}
        </p>
      </div>
      <form action={searchPath} method="get" className="w-full max-w-2xl">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search files..."
            aria-label="Search files"
            className="h-11 bg-white pl-10 pr-28"
          />
          <Button type="submit" size="icon" aria-label="Submit search" className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2">
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </form>
      <FileManager initialFiles={files} showHeader={false} emptyMessage={query ? `No drive files found for "${query}".` : 'Enter a search term to find files.'} />
    </div>
  );
}
