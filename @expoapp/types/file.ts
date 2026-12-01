// Mirrors the file metadata needed by Neup.Drive mobile views.
export type DriveFile = {
  id: string; name: string; size: number | null; mimeType: string; path: string; stored_as?: string;
  type: 'folder' | 'doc' | 'pdf' | 'jpg' | 'png' | 'mp4' | 'audio' | 'unknown';
  status?: string; createdAt?: string; updatedAt?: string; url?: string; details?: Record<string, unknown>;
  description?: string; locationType?: 'drive' | 'assets' | 'signed';
};

export type DriveArea = 'home' | 'storage' | 'shared' | 'webdisk' | 'trash' | 'quota' | 'analytics' | 'upload' | 'search';
