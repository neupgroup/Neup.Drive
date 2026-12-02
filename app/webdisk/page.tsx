'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, Trash2 } from 'lucide-react';

import { FileManager } from '@/components/neup-drive/file-manager';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent } from '@neup/components/ui/card';
import { Skeleton } from '@neup/components/ui/skeleton';
import { ToastAction } from '@neup/components/ui/toast';
import { makeAppPath } from '@neup/core/appconfig';
import { toast } from '@neup/core/hooks/useToast';
import { storageTierFromWebdiskType, type StorageTier } from '@/lib/storage-tiers';
import type { FileOrFolder } from '@/lib/types';
interface WebDiskRecord {
  id: string;
  filefolder_id?: string | null;
  name: string;
  path: string;
  cdn_path?: string;
  type: string;
  uploaded_by: string;
  uploaded_by_name?: string;
  uploaded_on: string;
  size?: number;
  storageTier?: StorageTier;
}

interface WebDiskFolder {
  id: string;
  name: string;
  type: string;
  path: string;
  count: number;
  storagePath: string;
}

interface WebDiskFolderRecord {
  id: string;
  name: string;
  path: string;
  folder_type: string;
  type: string;
}

const WEBDISK_TYPES = [
  { id: 'assets', label: 'Assets' },
  { id: 'signed', label: 'Signed' },
];
const WEBDISK_SKELETON_ROWS = 8;
const WEBDISK_FILES_ENDPOINT = makeAppPath('/bridge/api.v1/webdisk/files');
const ASSETS_FOLDER_LIST_ENDPOINT = makeAppPath('/bridge/api.v1/list?type=assets&limit=500');
const SIGNED_FOLDER_LIST_ENDPOINT = makeAppPath('/bridge/api.v1/list?type=signed&limit=500');
const WEBDISK_OPERATION_ENDPOINT = makeAppPath('/bridge/api.v1/webdisk/files/operation');
const ACTIVITY_ENDPOINT = makeAppPath('/bridge/api.v1/activity');
const CREATE_FOLDER_ENDPOINT = makeAppPath('/bridge/api.v1/folders/create');

function getAccountRelativePathFromStoragePath(storagePath: string) {
  const cleanPath = storagePath.replace(/^\/+/, '');
  const [, ...rest] = cleanPath.split('/');
  return rest.join('/');
}

function getAccountRelativePath(file: WebDiskRecord) {
  return getAccountRelativePathFromStoragePath(file.cdn_path || file.id || '');
}

function getTypedRelativePath(file: WebDiskRecord, bucketId?: string) {
  const relativePath = getAccountRelativePath(file);
  return getTypedRelativePathFromStoragePath(relativePath, bucketId);
}

function getTypedRelativePathFromStoragePath(relativePath: string, bucketId?: string) {
  const bucketPrefix = bucketId ? `buckets/${bucketId}/` : '';
  const scopedPath = bucketPrefix && relativePath.startsWith(bucketPrefix)
    ? relativePath.slice(bucketPrefix.length)
    : relativePath;
  const [rawType, ...rest] = scopedPath.split('/');
  const maybeType = rawType?.toLowerCase() || '';
  if (WEBDISK_TYPES.some((type) => type.id === maybeType)) {
    return {
      type: maybeType,
      path: rest.join('/'),
    };
  }

  return {
    type: 'assets',
    path: relativePath,
  };
}

function dirname(value: string) {
  const index = value.lastIndexOf('/');
  return index === -1 ? '' : value.slice(0, index);
}

function childPath(parentPath: string, childName: string) {
  return parentPath ? `${parentPath}/${childName}` : childName;
}

function buildStoragePath(owner: string, folderType: string, relativePath: string) {
  return [owner, folderType, relativePath].filter(Boolean).join('/');
}

function isSystemSignedFolder(folder: WebDiskFolder) {
  return folder.type === 'signed' && !folder.path;
}

function webdiskUploadHref(type: string | null, folderPath: string, bucketSlug?: string) {
  const params = new URLSearchParams();
  params.set('type', type || 'assets');
  params.set('saveto', 'webdisk');
  if (folderPath) params.set('path', folderPath);
  if (bucketSlug) params.set('bucket', bucketSlug);
  return `/upload?${params.toString()}`;
}

function buildWebdiskBreadcrumbs(type: string, folderPath: string, bucketSlug?: string) {
  const segments = folderPath.split('/').filter(Boolean);
  const bucketQuery = bucketSlug ? `&bucket=${encodeURIComponent(bucketSlug)}` : '';
  if (segments.length === 0) return [];

  const breadcrumbs: Array<{ label: string; href?: string }> = [
    { label: 'WebDisk', href: `/webdisk?type=assets&path=${bucketQuery}` },
  ];

  if (type === 'signed') {
    breadcrumbs.push({ label: 'Signed', href: `/webdisk?type=signed&path=${bucketQuery}` });
  }

  let accumulatedPath = '';

  for (const segment of segments) {
    accumulatedPath = accumulatedPath ? `${accumulatedPath}/${segment}` : segment;
    breadcrumbs.push({
      label: segment,
      href: `/webdisk?type=${encodeURIComponent(type)}&path=${encodeURIComponent(accumulatedPath)}${bucketQuery}`,
    });
  }

  if (breadcrumbs.length > 0) {
    breadcrumbs[breadcrumbs.length - 1] = {
      ...breadcrumbs[breadcrumbs.length - 1],
      href: undefined,
    };
  }

  return breadcrumbs;
}

function formatBytes(size: number | null | undefined) {
  const bytes = Number(size ?? 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return null;

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

function formatLastModified(dateValue: string) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Unknown';

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;

  return date.toLocaleDateString();
}

function fileTypeFromMime(mimeType: string, name: string): FileOrFolder['type'] {
  if (mimeType.startsWith('image/')) {
    return name.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
  }
  if (mimeType.startsWith('video/')) return 'mp4';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.includes('word') || mimeType.includes('document')) return 'doc';
  return 'unknown';
}

function WebdiskSkeleton() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold font-headline tracking-tight">WebDisk</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Browse CDN-backed web files and manage public and signed storage.
        </p>
      </div>

      <div className="space-y-0">
        {Array.from({ length: WEBDISK_SKELETON_ROWS }).map((_, index) => (
          <div
            key={`webdisk-loading-row-${index}`}
            className={`border border-border/70 bg-background px-4 py-3 ${
              index === 0 ? 'rounded-t-3xl' : 'border-t-0'
            } ${index === WEBDISK_SKELETON_ROWS - 1 ? 'rounded-b-3xl' : ''}`}
          >
            <div className="flex min-h-20 items-center gap-4">
              <Skeleton className="h-12 w-12 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-48 max-w-full" />
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-2 w-2 rounded-full" />
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-1" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WebdiskContent() {
  const [files, setFiles] = React.useState<WebDiskRecord[]>([]);
  const [folderRecords, setFolderRecords] = React.useState<WebDiskFolderRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [operatingPath, setOperatingPath] = React.useState<string | null>(null);
  const [sortMode, setSortMode] = React.useState('name-asc');
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedTypeParam = searchParams.get('type');
  const selectedType = WEBDISK_TYPES.some((type) => type.id === selectedTypeParam) ? selectedTypeParam || 'assets' : 'assets';
  const selectedPath = (searchParams.get('path') || '').replace(/^\/+/, '');
  const selectedBucket = searchParams.get('bucket') || '';
  const selectedBucketId = selectedBucket.includes('--') ? selectedBucket.slice(selectedBucket.lastIndexOf('--') + 2) : undefined;

  const fetchFiles = React.useCallback(async () => {
    try {
      setLoading(true);
      const requests = [
        fetch(`${WEBDISK_FILES_ENDPOINT}${selectedBucket ? `?bucket=${encodeURIComponent(selectedBucket)}` : ''}`),
        fetch(`${ASSETS_FOLDER_LIST_ENDPOINT}${selectedBucket ? `&bucket=${encodeURIComponent(selectedBucket)}` : ''}`),
        fetch(`${SIGNED_FOLDER_LIST_ENDPOINT}${selectedBucket ? `&bucket=${encodeURIComponent(selectedBucket)}` : ''}`),
      ] as const;
      const responses = await Promise.allSettled(requests);
      const rejectedRequest = responses.find((response) => response.status === 'rejected');
      if (rejectedRequest?.status === 'rejected') {
        throw rejectedRequest.reason;
      }

      const [fileResponse, assetsFolderResponse, signedFolderResponse] = responses.map((response) =>
        response.status === 'fulfilled' ? response.value : null,
      ) as [Response, Response, Response];

      const failedResponse = [fileResponse, assetsFolderResponse, signedFolderResponse].find((response) => !response.ok);
      if (failedResponse) {
        let responseData: unknown = null;
        try {
          responseData = await failedResponse.json();
        } catch {
          responseData = await failedResponse.text().catch(() => '');
        }
        const failedEndpoint = failedResponse === fileResponse
          ? WEBDISK_FILES_ENDPOINT
          : failedResponse === assetsFolderResponse
            ? ASSETS_FOLDER_LIST_ENDPOINT
            : SIGNED_FOLDER_LIST_ENDPOINT;
        const error = new Error(`Failed to fetch webdisk data from ${failedEndpoint}`) as Error & {
          status?: number;
          response?: unknown;
          endpoint?: string;
        };
        error.status = failedResponse.status;
        error.response = responseData;
        error.endpoint = failedEndpoint;
        throw error;
      }

      const [fileData, assetsFolderData, signedFolderData] = await Promise.all([
        fileResponse.json(),
        assetsFolderResponse.json(),
        signedFolderResponse.json(),
      ]);

      setFiles(fileData);
      setFolderRecords([
        ...((assetsFolderData?.files || []).filter((item: WebDiskFolderRecord) => item.type === 'folder')),
        ...((signedFolderData?.files || []).filter((item: WebDiskFolderRecord) => item.type === 'folder')),
      ]);
      setError(null);
    } catch (err) {
      const errorDetails = err instanceof Error
        ? {
            name: err.name,
            message: err.message,
            stack: err.stack,
            ...(typeof err === 'object' && err !== null && 'cause' in err ? { cause: err.cause } : {}),
            ...(typeof err === 'object' && err !== null && 'status' in err ? { status: err.status } : {}),
            ...(typeof err === 'object' && err !== null && 'response' in err ? { response: err.response } : {}),
            ...(typeof err === 'object' && err !== null && 'endpoint' in err ? { endpoint: err.endpoint } : {}),
          }
        : { message: String(err) };
      await Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: errorDetails, context: { component: 'webdisk', operation: 'load-files' }}) })).catch(() => {});
      const message = 'Something went wrong. The team has been notified.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [selectedBucket]);

  React.useEffect(() => {
    void fetchFiles();
  }, [fetchFiles]);

  const navigateTo = React.useCallback((type: string, nextPath = '') => {
    const params = new URLSearchParams();
    params.set('type', type);
    params.set('path', nextPath);
    if (selectedBucket) params.set('bucket', selectedBucket);
    router.push(`/webdisk?${params.toString()}`);
  }, [router, selectedBucket]);

  const filesByType = React.useMemo(() => files.map((file) => ({
    file,
    location: getTypedRelativePath(file, selectedBucketId),
  })).map((item) => ({
    ...item,
    file: {
      ...item.file,
      storageTier: storageTierFromWebdiskType(item.location.type),
    },
  })), [files, selectedBucketId]);
  const webdiskOwner = React.useMemo(() => (
    files[0]?.uploaded_by ||
    folderRecords[0]?.path.replace(/^\/+/, '').split('/')[0] ||
    'demo-user-123'
  ), [files, folderRecords]);
  const webdiskOwnerName = React.useMemo(() => (
    files[0]?.uploaded_by_name ||
    files.find((file) => file.uploaded_by === webdiskOwner)?.uploaded_by_name ||
    webdiskOwner
  ), [files, webdiskOwner]);

  const currentItems = React.useMemo(() => {
    const folders = new Map<string, WebDiskFolder>();
    const currentFiles: WebDiskRecord[] = [];
    const pathPrefix = selectedPath ? `${selectedPath}/` : '';

    for (const folderRecord of folderRecords) {
      const location = getTypedRelativePathFromStoragePath(getAccountRelativePathFromStoragePath(folderRecord.path), selectedBucketId);
      if (location.type !== selectedType) continue;
      const relativeFolderPath = location.path;

      if (selectedPath && relativeFolderPath !== selectedPath && !relativeFolderPath.startsWith(pathPrefix)) continue;
      const remaining = selectedPath ? relativeFolderPath.slice(pathPrefix.length) : relativeFolderPath;
      const [nextSegment, ...rest] = remaining.split('/');

      if (!nextSegment) continue;
      if (rest.length === 0) {
        const folderPath = childPath(selectedPath, nextSegment);
        folders.set(folderPath, {
          id: folderRecord.id,
          name: folderRecord.name,
          type: location.type,
          path: folderPath,
          count: folders.get(folderPath)?.count || 0,
          storagePath: folderRecord.path,
        });
      } else {
        const nextPath = childPath(selectedPath, nextSegment);
        const folder = folders.get(nextPath);
        folders.set(nextPath, {
          id: folder?.id || `folder:${location.type}:${nextPath || nextSegment}`,
          name: nextSegment,
          type: location.type,
          path: nextPath,
          count: folder?.count || 0,
          storagePath: folder?.storagePath || buildStoragePath(webdiskOwner, location.type, nextPath),
        });
      }
    }

    for (const item of filesByType) {
      if (item.location.type !== selectedType) continue;
      const relativeFilePath = item.location.path;

      if (selectedPath && relativeFilePath !== selectedPath && !relativeFilePath.startsWith(pathPrefix)) continue;
      const remaining = selectedPath ? relativeFilePath.slice(pathPrefix.length) : relativeFilePath;
      const [nextSegment, ...rest] = remaining.split('/');

      if (!nextSegment) continue;
      if (rest.length === 0) {
        currentFiles.push(item.file);
      } else {
        const nextPath = childPath(selectedPath, nextSegment);
        const folder = folders.get(nextPath);
        folders.set(nextPath, {
          id: folder?.id || `folder:${selectedType}:${nextPath || nextSegment}`,
          name: nextSegment,
          type: selectedType,
          path: nextPath,
          count: (folder?.count || 0) + 1,
          storagePath: folder?.storagePath || buildStoragePath(webdiskOwner, selectedType, nextPath),
        });
      }
    }

    if (selectedType === 'assets' && !selectedPath) {
      const signedCount = filesByType.filter((item) => item.location.type === 'signed').length;
      folders.set('__signed_root__', {
        id: 'folder:signed:',
        name: 'Signed',
        type: 'signed',
        path: '',
        count: signedCount,
        storagePath: buildStoragePath(webdiskOwner, 'signed', ''),
      });
    }

    const sortedFolders = Array.from(folders.values()).sort((a, b) => {
      if (isSystemSignedFolder(a)) return -1;
      if (isSystemSignedFolder(b)) return 1;
      return a.name.localeCompare(b.name);
    });

    return {
      folders: sortedFolders,
      files: currentFiles.sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [filesByType, folderRecords, selectedBucketId, selectedPath, selectedType, webdiskOwner]);

  const managerItems = React.useMemo<FileOrFolder[]>(() => {
    const folderItems = currentItems.folders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      type: 'folder' as const,
      size: `${folder.count} item${folder.count === 1 ? '' : 's'}`,
      storageTier: storageTierFromWebdiskType(folder.type),
      lastModified: `${folder.count} item${folder.count === 1 ? '' : 's'}`,
      members: [],
      description: folder.type === 'signed' && !folder.path ? 'Private webdisk files.' : undefined,
      locationType: folder.type as 'assets' | 'signed',
      navigationPath: folder.path,
    }));

    const fileItems = currentItems.files.map((file) => ({
      id: file.filefolder_id || file.id,
      name: file.name,
      type: file.type === 'folder' ? 'folder' : fileTypeFromMime(file.type, file.name),
      size: formatBytes(file.size),
      storageTier: file.storageTier || storageTierFromWebdiskType(selectedType),
      lastModified: formatLastModified(file.uploaded_on),
      members: [{ id: file.uploaded_by, name: file.uploaded_by_name || file.uploaded_by }],
    }));

    const systemSignedItem = folderItems.find((item) => item.locationType === 'signed' && !item.navigationPath);
    const regularFolderItems = folderItems.filter((item) => !(item.locationType === 'signed' && !item.navigationPath));
    const combinedItems = [...regularFolderItems, ...fileItems];
    const sortedItems = combinedItems.sort((left, right) => {
      const direction = sortMode === 'name-desc' ? -1 : 1;
      return left.name.localeCompare(right.name) * direction;
    });
    return systemSignedItem ? [systemSignedItem, ...sortedItems] : sortedItems;
  }, [currentItems.files, currentItems.folders, selectedType, sortMode]);

  const recordsById = React.useMemo(() => new Map(
    currentItems.files.map((file) => [file.filefolder_id || file.id, file])
  ), [currentItems.files]);

  const foldersById = React.useMemo(() => new Map(
    currentItems.folders.map((folder) => [folder.id, folder])
  ), [currentItems.folders]);

  const performOperation = React.useCallback(async (
    file: WebDiskRecord,
    action: 'rename' | 'move' | 'delete' | 'restore',
    body: Record<string, string>,
  ) => {
    try {
      setOperatingPath(file.cdn_path || file.id);
      const response = await fetch(WEBDISK_OPERATION_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, ...(selectedBucket ? { bucket_slug: selectedBucket } : {}) }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const operationError = new Error('WebDisk operation failed') as Error & { status?: number; response?: unknown };
        operationError.status = response.status;
        operationError.response = data;
        throw operationError;
      }

      await fetchFiles();
      setError(null);
      if (action === 'delete') {
        const trashPath = typeof data?.cdn?.destination_path === 'string'
          ? data.cdn.destination_path as string
          : '';
        const isFolder = file.type === 'folder';
        const trashToast = toast({
          name: 'webdisk',
          title: isFolder ? 'Folder moved to Trash.' : 'File moved to Trash.',
          hideClose: true,
          action: trashPath ? (
            <ToastAction
              aria-label={`Undo deleting ${file.name}`}
              onClick={() => {
                trashToast.dismiss();
                void performOperation({
                  ...file,
                  cdn_path: trashPath,
                }, 'restore', {
                  action: 'restore',
                  cdn_path: trashPath,
                  type: selectedType,
                  previous_path: file.cdn_path || file.id,
                  previous_type: body.type || selectedType,
                });
              }}
            >
              Undo
            </ToastAction>
          ) : undefined,
        });
        window.setTimeout(() => {
          trashToast.dismiss();
        }, 10000);
      } else if (action === 'restore') {
        toast({ name: 'webdisk', title: file.type === 'folder' ? 'Folder restored.' : 'File restored.' });
      } else if (action === 'rename') {
        toast({ name: 'webdisk', title: 'File renamed.' });
      } else if (action === 'move') {
        toast({ name: 'webdisk', title: 'File moved.' });
      }
    } catch (err) {
      await Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (err instanceof Error ? { name: (err).name, message: (err).message, stack: (err).stack } : { message: String(err) }), context: { component: 'webdisk', operation: 'file-operation' }}) })).catch(() => {});
      const message = 'Something went wrong. The team has been notified.';
      setError(message);
    } finally {
      setOperatingPath(null);
    }
  }, [fetchFiles, selectedType]);

  const handleOpenItem = React.useCallback((item: FileOrFolder) => {
    const folder = foldersById.get(item.id);
    if (folder) {
      if (folder.path) {
        void fetch(ACTIVITY_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'folder_opened',
            mode: 'webdisk',
            folder_type: folder.type,
            folder_path: folder.path,
          }),
        }).catch(() => undefined);
      }
      navigateTo(folder.type, folder.path);
      return;
    }

    const file = recordsById.get(item.id);
    if (file) {
      router.push(`/viewer/${encodeURIComponent(file.filefolder_id || file.id)}`);
    }
  }, [foldersById, navigateTo, recordsById, router]);

  const handleRenameItem = React.useCallback(async (item: FileOrFolder, newName: string) => {
    const file = recordsById.get(item.id);
    if (!file) return;

    await performOperation(file, 'rename', {
      action: 'rename',
      cdn_path: file.cdn_path || file.id,
      type: selectedType,
      new_name: newName,
    });
  }, [performOperation, recordsById, selectedType]);

  const handleMoveItem = React.useCallback(async (item: FileOrFolder, target: 'drive' | 'assets' | 'signed') => {
    const file = recordsById.get(item.id);
    if (!file || target === 'drive') return;

    await performOperation(file, 'move', {
      action: 'move',
      cdn_path: file.cdn_path || file.id,
      type: selectedType,
      to_type: target,
      to_path: '',
    });
  }, [performOperation, recordsById, selectedType]);

  const handleDeleteItem = React.useCallback(async (item: FileOrFolder) => {
    const folder = foldersById.get(item.id);
    if (folder) {
      await performOperation({
        id: folder.storagePath,
        name: folder.name,
        path: '',
        cdn_path: folder.storagePath,
        type: 'folder',
        uploaded_by: webdiskOwner,
        uploaded_by_name: webdiskOwnerName,
        uploaded_on: new Date(0).toISOString(),
      }, 'delete', {
        action: 'delete',
        cdn_path: folder.storagePath,
        type: folder.type,
      });
      return;
    }

    const file = recordsById.get(item.id);
    if (!file) return;

    await performOperation(file, 'delete', {
      action: 'delete',
      cdn_path: file.cdn_path || file.id,
      type: selectedType,
    });
  }, [foldersById, performOperation, recordsById, selectedType, webdiskOwner, webdiskOwnerName]);

  const busyIds = operatingPath ? [operatingPath] : [];
  const breadcrumbs = React.useMemo(
    () => buildWebdiskBreadcrumbs(selectedType, selectedPath, selectedBucket),
    [selectedBucket, selectedPath, selectedType],
  );

  return (
    <div className="space-y-6">
      {loading ? (
        <WebdiskSkeleton />
      ) : error ? (
        <Card className="border-destructive/20 bg-destructive/5">
          <CardContent className="py-10 text-center">
            <p className="mb-2 font-semibold text-destructive">{error}</p>
            <Button
              type="outlined"
              variant="tertiary"
              size="sm"
              onClick={() => void fetchFiles()}
              className="hover:bg-blue-500/8 hover:text-blue-700 active:bg-blue-500/8"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className={busyIds.length > 0 ? 'pointer-events-none opacity-70' : ''}>
          <FileManager
            initialFiles={managerItems}
            title="WebDisk"
            subtitle={selectedBucket ? `Browse files in bucket ${selectedBucket.split('--')[0]}.` : 'Browse CDN-backed web files and manage public and signed storage.'}
            breadcrumbs={breadcrumbs}
            emptyMessage="This WebDisk location is empty."
            uploadActionHref={webdiskUploadHref(selectedType, selectedPath, selectedBucket)}
            uploadActionDescription="Upload a file to this WebDisk location."
            sortOptions={[
              { value: 'name-asc', label: 'Name (A to Z)' },
              { value: 'name-desc', label: 'Name (Z to A)' },
            ]}
            selectedSort={sortMode}
            onOpenItem={handleOpenItem}
            onRenameItem={handleRenameItem}
            onMoveItem={handleMoveItem}
            onDeleteItem={handleDeleteItem}
            getItemContextMenuSections={(item) => {
              if (item.type !== 'folder') return [];
              const folder = foldersById.get(item.id);
              const isSystemSignedRoot = folder?.type === 'signed' && !folder.path;
              return [
                {
                  actions: [
                    {
                      icon: Eye,
                      label: 'Open',
                      onClick: () => {
                        const folder = foldersById.get(item.id);
                        if (!folder) return;
                        navigateTo(folder.type, folder.path);
                      },
                    },
                    ...(
                      isSystemSignedRoot
                        ? []
                        : [{
                            icon: Trash2,
                            label: 'Delete',
                            onClick: () => {
                              void handleDeleteItem(item);
                            },
                            className: 'text-destructive focus:bg-destructive focus:text-destructive-foreground',
                          }]
                    ),
                  ],
                },
              ];
            }}
            onCreateFolder={async (name) => {
              const response = await fetch(CREATE_FOLDER_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  mode: 'webdisk',
                  folder_type: selectedType,
                  internal_path: selectedPath,
                  name,
                  ...(selectedBucket ? { bucket_slug: selectedBucket } : {}),
                }),
              });
              const data = await response.json().catch(() => null);
              if (!response.ok || !data?.success) {
                throw new Error(data?.error || 'Failed to create folder');
              }
              await fetchFiles();
            }}
            onSortChange={setSortMode}
            getMoveTargets={(item) => item.type === 'folder' ? [] : ['assets', 'signed']}
            canManageItem={(item) => {
              if (item.type === 'action') return false;
              if (item.type === 'folder' && item.locationType === 'signed' && !item.navigationPath) return false;
              return true;
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function WebdiskPage() {
  return (
    <React.Suspense fallback={null}>
      <WebdiskContent />
    </React.Suspense>
  );
}
