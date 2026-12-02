import { useRouter } from 'expo-router';
import { DriveUploadScreen } from '@neup/drive/expo';
import { theme } from '@/constants/theme';
import { getApiBaseUrl } from '@/lib/api';

// Connects the reusable Drive uploader to Expo Router, app theme, and API origin.
export default function UploadScreenRoute() {
  const router = useRouter();
  return <DriveUploadScreen apiBaseUrl={getApiBaseUrl()} onBack={() => router.back()} theme={theme} />;
}
