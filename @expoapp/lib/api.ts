import type { DriveFile } from '@/types/file';

// Sends the complete client error to the existing Logica error route.
export async function logClientError(error: unknown, context: Record<string, unknown>) {
  const details = error instanceof Error
    ? { name: error.name, message: error.message, stack: error.stack }
    : { message: String(error) };
  await fetch(apiUrl('/bridge/api.v1/logger/error'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ error: details, context: { application: 'expoapp', ...context } }),
  });
}

// Converts request failures into a short message suitable for the app UI.
export function getPublicErrorMessage(error: unknown) {
  if (error instanceof TypeError && /network|fetch/i.test(error.message)) {
    return "Connection not available. You may be offline. Please try again.";
  }
  return "Something went wrong. It's on us. Please try again.";
}

// Reads the API origin from Expo public configuration.
export function getApiBaseUrl() {
  return (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
}

// Builds a same-origin API path when a base URL is configured.
export function apiUrl(path: string) {
  return `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

// Loads the user's Drive files for the requested folder path.
export async function getDriveFiles(path = ''): Promise<DriveFile[]> {
  const query = new URLSearchParams();
  if (path) query.set('path', path);
  const suffix = query.size ? `?${query.toString()}` : '';
  const response = await fetch(apiUrl(`/bridge/api.v1/drive/files${suffix}`), { credentials: 'include' });
  if (!response.ok) throw new Error(response.status === 401 ? 'Sign in to view your Drive.' : 'Could not load Drive files.');
  const result: unknown = await response.json();
  if (!Array.isArray(result)) throw new Error('The Drive API returned an unexpected response.');
  return result as DriveFile[];
}

// Loads the current account's Drive storage totals.
export async function getDriveStatus() {
  const response = await fetch(apiUrl('/bridge/api.v1/drive/status'), { credentials: 'include' });
  if (!response.ok) throw new Error(response.status === 401 ? 'Sign in to view storage usage.' : 'Could not load storage usage.');
  const result = await response.json();
  if (!result?.success) throw new Error(result?.error || 'Could not load storage usage.');
  return result.storage as { bytes_used: number; file_count: number; folder_count: number; item_count: number };
}

// Performs an existing Drive operation and surfaces the API error if it fails.
export async function operateOnFile(filefolderId: string, action: 'delete' | 'restore' | 'rename', newName?: string) {
  const response = await fetch(apiUrl('/bridge/api.v1/drive/files/operation'), {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filefolder_id: filefolderId, action, ...(newName ? { new_name: newName } : {}) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || 'File operation failed.');
  return result;
}

// Performs a trash restore using the trash-specific Next.js operation route.
export async function restoreTrashItem(filefolderId: string) {
  const response = await fetch(apiUrl('/bridge/api.v1/trash/operation'), {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filefolder_id: filefolderId, action: 'restore' }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success === false) throw new Error(result?.error || 'Could not restore this item.');
  return result;
}

// Formats file sizes using the units shown by the Drive web interface.
export function formatBytes(bytes: number | null | undefined) {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

// Maps MIME type and filename into the icon family used by the file browser.
export function getFileKind(file: DriveFile) {
  if (file.type === 'folder') return 'folder';
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (file.type === 'pdf' || extension === 'pdf') return 'pdf';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension || '')) return 'image';
  if (['mp4', 'mov', 'webm'].includes(extension || '')) return 'video';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg'].includes(extension || '')) return 'audio';
  if (['doc', 'docx', 'txt', 'rtf'].includes(extension || '')) return 'document';
  return 'file';
}
