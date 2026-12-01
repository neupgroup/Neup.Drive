import { DriveShell } from '@/components/DriveShell';

// Shows Drive's recent-file home view.
export default function HomeScreen() {
  return <DriveShell area="home" title="Home" subtitle="Recent activity across Drive, WebDisk, and Signed files." />;
}
