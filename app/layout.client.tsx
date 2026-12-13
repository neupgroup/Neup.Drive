'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Search, Upload } from 'lucide-react';
import { HeaderAddSidebarFullScreenV1 } from '@neup/components/layout/header.addSidebar.fullScreen.v1';
import type { FullScreenHeaderProfileV1 } from '@neup/components/layout/header.fullScreen.v1';
import { Input } from '@neup/components/ui/input';
import { LinkButton } from '@neup/components/ui/link-button';
import { Logo } from '@/components/icons';
import { UploadStatusToast } from '@/components/neup-drive/upload-status-toast';

type WorkspaceShellProps = {
  children: ReactNode;
  navigation: ReactNode;
  profile: FullScreenHeaderProfileV1;
};

// Render the shared full-screen layout with Drive navigation and account controls.
export function WorkspaceShell({ children, navigation, profile }: WorkspaceShellProps) {
  const basePath = process.env.NEXT_PUBLIC_APP_BASEPATH ?? '';
  const brand = (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <Link href="/home" className="flex shrink-0 items-center gap-2 text-foreground" aria-label="Neup.Drive home">
        <Logo className="h-6 w-6" />
        <span className="font-bold">Neup.Drive</span>
      </Link>
      <form action={`${basePath}/search`} className="relative hidden min-w-0 max-w-md flex-1 md:block">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input name="q" type="search" placeholder="Search files..." className="w-full bg-background pl-8" />
      </form>
      <LinkButton size="sm" type="outlined" variant="tertiary" href="/upload" preIcon={<Upload />} className="hidden md:inline-flex">
        Upload
      </LinkButton>
    </div>
  );

  return (
    <>
      <HeaderAddSidebarFullScreenV1
        brand={brand}
        navigation={navigation}
        profileHref="/profile"
        profile={profile}
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-8">
          <form action={`${basePath}/search`} className="relative mb-5 flex gap-3 md:hidden">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input name="q" type="search" placeholder="Search files..." className="min-w-0 flex-1 bg-background pl-8" />
            <LinkButton size="sm" type="outlined" variant="tertiary" href="/upload" preIcon={<Upload />}>
              Upload
            </LinkButton>
          </form>
          {children}
        </div>
      </HeaderAddSidebarFullScreenV1>
      <UploadStatusToast />
    </>
  );
}
