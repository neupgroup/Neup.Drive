import type { ReactNode } from 'react';
import type { FullScreenHeaderProfileV1 } from '@neup/components/layout/header.fullScreen.v1';
import { WorkspaceShell } from './layout.client';
import { SidebarContents } from '@/components/neup-drive/sidebar';
import { getSignedInAccountInfo } from '@/lib/signed-in-account';

type AppLayoutServerProps = {
  children: ReactNode;
};

// Load verified account details on the server and pass only display fields to the shell.
export default async function AppLayoutServer({ children }: AppLayoutServerProps) {
  const account = await getSignedInAccountInfo();
  const profile: FullScreenHeaderProfileV1 = {
    displayName: account?.displayName || account?.neupid || 'Drive user',
    displayImage: account?.displayImage || null,
    neupId: account?.neupid || null,
  };

  return (
    <WorkspaceShell profile={profile} navigation={<SidebarContents />}>
      {children}
    </WorkspaceShell>
  );
}
