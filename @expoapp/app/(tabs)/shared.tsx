import { DriveShell } from '@/components/DriveShell';

// Shows files shared with the signed-in account.
export default function SharedScreen() {
  return <DriveShell area="shared" subtitle="Files and folders other people have shared with your account." />;
}
