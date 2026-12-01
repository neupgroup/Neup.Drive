import { DriveShell } from '@/components/DriveShell';

// Shows the storage usage summary and current account totals.
export default function QuotaScreen() {
  return <DriveShell area="quota" subtitle="Storage usage and your account's current capacity." />;
}
