import type { DriveFile } from '@/types/file';
import { logger } from '@neup/logica/logger';

// Sends client failures through Expo's Logica logger with app context.
export async function logClientError(error: unknown, context: Record<string, unknown>): Promise<void> {
  try {
    const errorDetails = error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          stack: error.stack,
          cause: serializeUnknown(error.cause),
          ...getErrorResponseDetails(error),
        }
      : { value: serializeUnknown(error) };
    const response = await logger().type('expoapp.client_error').data({
      application: 'expoapp',
      ...context,
      error: errorDetails,
    }).error({
      ...errorDetails,
      context: { application: 'expoapp', ...context },
    });
  } catch {
    // Logging failures stay out of the app UI and device console.
  }
}

// Safely captures structured error and API response properties for logging.
function getErrorResponseDetails(error: Error): Record<string, unknown> {
  const source = error as Error & {
    status?: unknown;
    statusCode?: unknown;
    response?: unknown;
    body?: unknown;
    headers?: unknown;
    request?: unknown;
    config?: unknown;
  };
  const response = source.response && typeof source.response === 'object'
    ? source.response as Record<string, unknown>
    : undefined;
  const headers = response?.headers ?? source.headers;
  const body = response?.body ?? response?.data ?? source.body;

  return {
    ...(source.status !== undefined ? { status: source.status } : {}),
    ...(source.statusCode !== undefined ? { statusCode: source.statusCode } : {}),
    ...(response ? {
      response: {
        ...response,
        ...(headers !== undefined ? { headers: serializeHeaders(headers) } : {}),
        ...(body !== undefined ? { body: serializeUnknown(body) } : {}),
      },
    } : {}),
    ...(source.response === undefined && body !== undefined ? { body: serializeUnknown(body) } : {}),
    ...(source.response === undefined && headers !== undefined ? { headers: serializeHeaders(headers) } : {}),
    ...(source.request !== undefined ? { request: serializeUnknown(source.request) } : {}),
    ...(source.config !== undefined ? { config: serializeUnknown(source.config) } : {}),
  };
}

// Converts Headers and plain header records into JSON-safe values.
function serializeHeaders(headers: unknown): unknown {
  if (typeof Headers !== 'undefined' && headers instanceof Headers) {
    return getHeaderEntries(headers);
  }
  return serializeUnknown(headers);
}

// Returns every response header as a serializable record.
function getHeaderEntries(headers: Headers): Record<string, string> {
  return Object.fromEntries(headers.entries());
}

// Converts nested errors, headers, and circular values into JSON-safe data.
function serializeUnknown(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
      cause: serializeUnknown(value.cause, seen),
      ...getErrorResponseDetails(value),
    };
  }
  if (typeof Headers !== 'undefined' && value instanceof Headers) return getHeaderEntries(value);
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => serializeUnknown(item, seen));
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, serializeUnknown(entry, seen)]));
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

// Builds an error that retains the HTTP response for Logica error reports.
export function createApiResponseError(response: Response, endpoint: string, body: unknown, message: string, cause?: unknown) {
  const error = new Error(message) as Error & { status: number; response: Record<string, unknown>; cause?: unknown };
  error.status = response.status;
  error.cause = cause;
  error.response = {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    url: response.url || endpoint,
    headers: Object.fromEntries(response.headers.entries()),
    body,
  };
  return error;
}

// Parses a JSON API response and keeps the full HTTP response when parsing fails.
export async function parseApiResponse<T>(response: Response, endpoint: string): Promise<T> {
  const responseText = await response.text();
  let result: unknown;
  try {
    result = responseText ? JSON.parse(responseText) : null;
  } catch (parseError) {
    throw createApiResponseError(
      response,
      endpoint,
      responseText,
      `Expected JSON from ${endpoint}, received a non-JSON response.`,
      parseError,
    );
  }
  return result as T;
}

// Maps Drive and WebDisk API records into the file shape required by mobile views.
export function normalizeDriveFiles(payload: unknown): DriveFile[] {
  const records = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { files?: unknown }).files)
      ? (payload as { files: unknown[] }).files
      : null;
  if (!records) {
    const error = new Error('The files API returned an unsupported response shape.') as Error & { response: Record<string, unknown> };
    error.response = { body: serializeUnknown(payload) };
    throw error;
  }

  return records.map((record, index) => {
    const item = record && typeof record === 'object' ? record as Record<string, unknown> : {};
    const sourcePath = firstString(item.path, item.cdn_path, item.url);
    const pathName = sourcePath?.split(/[/?#]/).filter(Boolean).pop();
    const name = firstString(item.name, pathName) || `Unnamed item ${index + 1}`;
    const rawType = firstString(item.type)?.toLowerCase() || 'application/octet-stream';
    const type = rawType === 'folder' || item.is_directory === true || rawType === 'inode/directory'
      ? 'folder'
      : rawType.includes('/') ? rawType : 'application/octet-stream';
    const filePath = firstString(item.cdn_path, item.path) || '';
    const url = firstString(item.url) || (/^https?:\/\//i.test(firstString(item.path) || '') ? firstString(item.path) : undefined);
    const id = firstString(item.id, item.filefolder_id, filePath) || `unnamed-${index}`;
    const sizeValue = typeof item.size === 'number' ? item.size : Number(item.size);

    return {
      ...item,
      id,
      name,
      size: Number.isFinite(sizeValue) ? sizeValue : null,
      path: filePath,
      type,
      ...(url ? { url } : {}),
      ...(typeof item.updatedAt === 'string' ? {} : firstString(item.modified_time, item.uploaded_on) ? { updatedAt: firstString(item.modified_time, item.uploaded_on) } : {}),
    } as DriveFile;
  });
}

// Returns the first nonempty string from API field aliases.
function firstString(...values: unknown[]): string | undefined {
  return values.find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim();
}

// Loads the user's Drive files for the requested folder path.
export async function getDriveFiles(path = ''): Promise<DriveFile[]> {
  const query = new URLSearchParams();
  if (path) query.set('path', path);
  const suffix = query.size ? `?${query.toString()}` : '';
  const endpoint = `/bridge/api.v1/drive/files${suffix}`;
  const response = await fetch(apiUrl(endpoint), { credentials: 'include' });
  const result: unknown = await parseApiResponse(response, endpoint);
  if (!response.ok) {
    throw createApiResponseError(response, endpoint, result, response.status === 401 ? 'Sign in to view your Drive.' : 'Could not load Drive files.');
  }
  return normalizeDriveFiles(result);
}

// Loads the current account's Drive storage totals.
export async function getDriveStatus() {
  const endpoint = '/bridge/api.v1/drive/status';
  const response = await fetch(apiUrl(endpoint), { credentials: 'include' });
  const result = await parseApiResponse<{ success?: boolean; error?: string; storage?: unknown } | null>(response, endpoint);
  if (!response.ok) {
    throw createApiResponseError(response, endpoint, result, response.status === 401 ? 'Sign in to view storage usage.' : 'Could not load storage usage.');
  }
  if (!result?.success) throw createApiResponseError(response, endpoint, result, result?.error || 'Could not load storage usage.');
  return result.storage as { bytes_used: number; file_count: number; folder_count: number; item_count: number };
}

export type SignedInProfile = {
  accountId: string;
  displayName: string | null;
  displayImage: string | null;
  neupid: string | null;
};

export type ProjectRecord = { slug: string; name: string; created_on: string };
export type BucketRecord = { slug: string; name: string; project: string; project_name?: string; created_on: string; storage: string };

type ProjectApiEnvelope<T> = { status?: boolean; result?: T; error?: { description?: string } };

// Fetches a successful result from the project and bucket API envelope.
async function fetchProjectApiResult<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(endpoint), { credentials: 'include', cache: 'no-store', ...init });
  const payload = await parseApiResponse<ProjectApiEnvelope<T> | null>(response, endpoint);
  if (!response.ok || !payload?.status || payload.result === undefined) {
    throw createApiResponseError(response, endpoint, payload, payload?.error?.description || 'The request could not be completed.');
  }
  return payload.result;
}

// Loads the signed-in account's projects.
export async function getProjects(): Promise<ProjectRecord[]> {
  const result = await fetchProjectApiResult<{ projects?: ProjectRecord[] }>('/bridge/api.v1/projects');
  return result.projects || [];
}

// Creates a project for the signed-in account.
export async function createProject(name: string): Promise<ProjectRecord> {
  const result = await fetchProjectApiResult<{ project: ProjectRecord }>('/bridge/api.v1/projects', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
  });
  return result.project;
}

// Loads buckets, optionally limited to a project slug.
export async function getBuckets(projectSlug?: string): Promise<BucketRecord[]> {
  const suffix = projectSlug ? `?project=${encodeURIComponent(projectSlug)}` : '';
  const result = await fetchProjectApiResult<{ buckets?: BucketRecord[] }>(`/bridge/api.v1/buckets${suffix}`);
  return result.buckets || [];
}

// Creates a bucket inside the project identified by its slug.
export async function createBucket(name: string, projectSlug: string): Promise<BucketRecord> {
  const result = await fetchProjectApiResult<{ bucket: BucketRecord }>('/bridge/api.v1/buckets', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, project_slug: projectSlug }),
  });
  return result.bucket;
}

// Loads the verified signed-in user's profile from the Drive session.
export async function getSignedInProfile(): Promise<SignedInProfile> {
  const endpoint = '/bridge/api.v1/account/profile';
  const response = await fetch(apiUrl(endpoint), { credentials: 'include' });
  const result = await parseApiResponse<{ status?: boolean; result?: { profile?: SignedInProfile }; error?: { description?: string } } | null>(response, endpoint);
  if (!response.ok || !result?.status || !result.result?.profile) {
    throw createApiResponseError(response, endpoint, result, result?.error?.description || (response.status === 401 ? 'Sign in to view your profile.' : 'Could not load your profile.'));
  }
  return result.result.profile;
}

// Performs an existing Drive operation and surfaces the API error if it fails.
export async function operateOnFile(filefolderId: string, action: 'delete' | 'restore' | 'rename', newName?: string) {
  const endpoint = '/bridge/api.v1/drive/files/operation';
  const response = await fetch(apiUrl(endpoint), {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filefolder_id: filefolderId, action, ...(newName ? { new_name: newName } : {}) }),
  });
  const result = await parseApiResponse<{ success?: boolean; error?: string } | null>(response, endpoint);
  if (!response.ok || !result?.success) throw createApiResponseError(response, endpoint, result, result?.error || 'File operation failed.');
  return result;
}

// Performs a trash restore using the trash-specific Next.js operation route.
export async function restoreTrashItem(filefolderId: string) {
  const endpoint = '/bridge/api.v1/trash/operation';
  const response = await fetch(apiUrl(endpoint), {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filefolder_id: filefolderId, action: 'restore' }),
  });
  const result = await parseApiResponse<{ success?: boolean; error?: string } | null>(response, endpoint);
  if (!response.ok || result?.success === false) throw createApiResponseError(response, endpoint, result, result?.error || 'Could not restore this item.');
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

// Maps canonical MIME types and file names into the file browser icon family.
export function getFileKind(file: DriveFile) {
  if (file.type === 'folder') return 'folder';
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (file.type === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension || '')) return 'image';
  if (['mp4', 'mov', 'webm'].includes(extension || '')) return 'video';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg'].includes(extension || '')) return 'audio';
  if (['doc', 'docx', 'txt', 'rtf'].includes(extension || '')) return 'document';
  return 'file';
}
