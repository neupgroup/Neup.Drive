import Link from 'next/link';

import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@neup/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@neup/components/ui/tooltip';
import { NavLinks } from '@/components/neup-drive/nav-links';
import type { Prisma } from '@neup/core/database/prisma';
import { prisma } from '@neup/core/database/prisma';
import { isActiveFileDetails } from '@/lib/bridge-api';
import {
  formatStorageBytes,
  STORAGE_LIMIT_BYTES,
  storageTierFromStoredAs,
  type StorageTier,
} from '@/lib/storage-tiers';
import { getSignedInAccountInfo } from '@/lib/signed-in-account';
import { SidebarProfileMenu } from './sidebar-profile-menu';
import { NEUP_DRIVE_QUOTA_PATH } from './routes';

const STORAGE_OWNER = process.env.NEXT_PUBLIC_ACCOUNT_ID || 'demo-user-123';
const DEFAULT_ACCOUNT_LABEL = 'Signed out';
const DEFAULT_ACCOUNT_SECONDARY_LABEL = 'No connected account';

function isFileFolderSchemaDriftError(error: unknown) {
  return (
    error instanceof Error &&
    (
      ('code' in error && error.code === 'P2022') ||
      error.message.includes('The column') ||
      error.message.includes('stored_as')
    )
  );
}

function isFileFolderUnavailableError(error: unknown) {
  return (
    error instanceof Error &&
    (
      ('code' in error && typeof error.code === 'string' && (
        error.code === 'P2022' ||
        error.code === 'ECONNREFUSED' ||
        error.code === 'P1001'
      )) ||
      error.message.includes('The column') ||
      error.message.includes('stored_as') ||
      error.message.includes('Can\'t reach database server') ||
      error.message.includes('ECONNREFUSED')
    )
  );
}

async function getStorageUsage(owner: string) {
  let rows: Array<{
    size: bigint;
    details: Prisma.JsonValue;
    stored_as: string;
  }>;

  try {
    rows = await prisma.fileFolder.findMany({
      where: { owner },
      select: {
        size: true,
        stored_as: true,
        details: true,
      },
    });
  } catch (error) {
    if (!isFileFolderUnavailableError(error)) throw error;

    let fallbackRows: Array<{
      size: bigint;
      details: Prisma.JsonValue;
    }>;
    try {
      fallbackRows = await prisma.fileFolder.findMany({
        where: { owner },
        select: {
          size: true,
          details: true,
        },
      });
    } catch (fallbackError) {
      if (!isFileFolderUnavailableError(fallbackError)) throw fallbackError;
      return {
        totals: { cold: 0, warm: 0, hot: 0 },
        used: 0,
        empty: STORAGE_LIMIT_BYTES,
      };
    }

    rows = fallbackRows.map((row) => ({
      ...row,
      stored_as: 'drive',
    }));
  }

  const totals: Record<StorageTier, number> = {
    cold: 0,
    warm: 0,
    hot: 0,
  };

  for (const row of rows) {
    if (!isActiveFileDetails(row.details)) continue;
    totals[storageTierFromStoredAs(row.stored_as)] += Number(row.size || 0);
  }

  const used = totals.cold + totals.warm + totals.hot;
  const empty = Math.max(STORAGE_LIMIT_BYTES - used, 0);

  return { totals, used, empty };
}

function segmentWidth(bytes: number) {
  return `${Math.max(0, Math.min(100, (bytes / STORAGE_LIMIT_BYTES) * 100))}%`;
}

function tierTitle(tier: StorageTier) {
  if (tier === 'cold') return 'Cold Storage';
  if (tier === 'warm') return 'Warm Storage';
  return 'Hot Storage';
}

// Render Drive navigation and account/storage controls inside a shell-provided sidebar.
export async function SidebarContents() {
  const signedInAccount = await getSignedInAccountInfo();
  const storage = await getStorageUsage(signedInAccount?.accountId || STORAGE_OWNER);
  const usedPercent = Math.min(100, (storage.used / STORAGE_LIMIT_BYTES) * 100);
  const storageTiers: Array<{ tier: StorageTier; color: string }> = [
    { tier: 'cold', color: 'bg-blue-500' },
    { tier: 'warm', color: 'bg-orange-500' },
    { tier: 'hot', color: 'bg-red-500' },
  ];
  const visibleTiers = storageTiers.filter(({ tier }) => storage.totals[tier] > 0);
  const displayName = signedInAccount?.displayName || signedInAccount?.neupid || signedInAccount?.accountId || DEFAULT_ACCOUNT_LABEL;
  const secondaryLabel = signedInAccount?.neupid || signedInAccount?.accountId || DEFAULT_ACCOUNT_SECONDARY_LABEL;
  return (
    <div className="flex min-h-full flex-col">
      <nav className="flex flex-col gap-4 px-0 py-4">
        <NavLinks />
      </nav>
      <div className="mt-auto flex flex-col gap-4 px-0 py-4">
        <Card className="rounded-lg bg-background">
          <CardHeader className="p-2 pt-0 md:p-4">
            <CardTitle className="text-base font-medium">Storage</CardTitle>
          </CardHeader>
          <CardContent className="p-2 pt-0 md:p-4 md:pt-0">
            <Link
              href={NEUP_DRIVE_QUOTA_PATH}
              className="block rounded-md transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              aria-label="Open quota page"
            >
              <div className="text-center text-sm text-muted-foreground">
                <span className="font-bold">{formatStorageBytes(storage.used)}</span> of {formatStorageBytes(STORAGE_LIMIT_BYTES)} used
              </div>
              <div
                className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
                aria-label={`${usedPercent.toFixed(1)}% storage used`}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Number(usedPercent.toFixed(1))}
              >
                <div className="h-full bg-blue-500" style={{ width: segmentWidth(storage.totals.cold) }} />
                <div className="h-full bg-orange-500" style={{ width: segmentWidth(storage.totals.warm) }} />
                <div className="h-full bg-red-500" style={{ width: segmentWidth(storage.totals.hot) }} />
                <div className="h-full bg-slate-200" style={{ width: segmentWidth(storage.empty) }} />
              </div>
            </Link>
            {visibleTiers.length > 0 ? (
              <TooltipProvider>
                <div className="mt-3 flex items-center justify-center gap-3">
                  {visibleTiers.map(({ tier, color }) => (
                    <Tooltip key={tier}>
                      <TooltipTrigger
                        type="button"
                        className="inline-flex h-3 w-3 cursor-help items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        aria-label={`${tierTitle(tier)}: ${formatStorageBytes(storage.totals[tier])}`}
                      >
                        <span className={`inline-block h-2.5 w-2.5 rounded-full ${color}`} />
                      </TooltipTrigger>
                      <TooltipContent>
                        {tierTitle(tier)}: {formatStorageBytes(storage.totals[tier])}
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </TooltipProvider>
            ) : null}
          </CardContent>
          <CardFooter className="p-2 pt-0 md:p-4">
            <Button size="sm" className="w-full">
              Upgrade Storage
            </Button>
          </CardFooter>
        </Card>
        <SidebarProfileMenu
          displayName={displayName}
          displayImage={signedInAccount?.displayImage || undefined}
          secondaryLabel={secondaryLabel}
        />
      </div>
    </div>
  );
}

// Preserve the standalone sidebar for routes that still use the legacy shell.
export async function Sidebar() {
  return <aside className="sticky top-16 z-0 hidden h-[calc(100vh-4rem)] w-64 flex-col border-r bg-background sm:flex"><SidebarContents /></aside>;
}
