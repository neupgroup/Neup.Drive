// Mirrors the file metadata needed by Neup.Drive mobile views.
export type DriveFile = {
  id: string; name: string; size: number | null; type: string; path: string; stored_as?: string;
  status?: string; createdAt?: string; updatedAt?: string; url?: string; details?: Record<string, unknown>;
  description?: string; locationType?: 'drive' | 'assets' | 'signed';
};

export type DriveArea = 'home' | 'storage' | 'shared' | 'webdisk' | 'trash' | 'quota' | 'analytics' | 'upload' | 'search';
