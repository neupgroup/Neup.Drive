'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { HeaderAddSidebarFullScreenV1 } from '@neup/components/layout/header.addSidebar.fullScreen.v1';
import type { FullScreenHeaderProfileV1 } from '@neup/components/layout/header.fullScreen.v1';
import { Logo } from '@/components/icons';
import { UploadStatusToast } from '@/components/neup-drive/upload-status-toast';

type WorkspaceShellProps = {
  children: ReactNode;
  navigation: ReactNode;
  profile: FullScreenHeaderProfileV1;
};

// Render the shared full-screen layout with Drive navigation and account controls.
export function WorkspaceShell({ children, navigation, profile }: WorkspaceShellProps) {
  const brand = (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <Link href="/home" className="flex shrink-0 items-center gap-2 text-foreground" aria-label="Neup.Drive home">
        <Logo className="h-6 w-6" />
        <span className="font-bold">Neup.Drive</span>
      </Link>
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
          {children}
        </div>
      </HeaderAddSidebarFullScreenV1>
      <UploadStatusToast />
    </>
  );
}
