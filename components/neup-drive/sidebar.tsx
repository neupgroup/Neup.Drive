import Link from 'next/link';

import { Button } from '@neup/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/neup-drive/card-group';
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
import { NEUP_DRIVE_QUOTA_PATH } from './routes';

const STORAGE_OWNER = process.env.NEXT_PUBLIC_ACCOUNT_ID || 'demo-user-123';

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

// Render Drive navigation and account/storage controls inside a shell-provided sidebar.
export async function SidebarContents() {
  const signedInAccount = await getSignedInAccountInfo();
  const storage = await getStorageUsage(signedInAccount?.accountId || STORAGE_OWNER);
  const usedPercent = Math.min(100, (storage.used / STORAGE_LIMIT_BYTES) * 100);
  return (
    <div className="flex min-h-full flex-col">
      <nav className="flex flex-col gap-4 px-0 py-4">
        <NavLinks />
      </nav>
      <div className="mt-auto flex flex-col gap-4 px-0 py-4">
        <Card className="rounded-lg">
          <CardContent className="space-y-3 p-2 md:p-4">
            <Link
              href={NEUP_DRIVE_QUOTA_PATH}
              className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              aria-label={`Storage used: ${formatStorageBytes(storage.used)} of ${formatStorageBytes(STORAGE_LIMIT_BYTES)}`}
            >
              <div
                className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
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
              <p className="mt-2 text-center text-sm text-muted-foreground">
                <span className="font-bold text-foreground">{formatStorageBytes(storage.used)}</span> used of {formatStorageBytes(STORAGE_LIMIT_BYTES)}
              </p>
            </Link>
          </CardContent>
          <CardFooter className="p-2 pt-0 md:p-4">
            <Button size="sm" className="w-full">
              Upgrade Storage
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

// Preserve the standalone sidebar for routes that still use the legacy shell.
export async function Sidebar() {
  return <aside className="sticky top-16 z-0 hidden h-[calc(100vh-4rem)] w-64 flex-col border-r bg-background sm:flex"><SidebarContents /></aside>;
}
