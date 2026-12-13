'use client';

import * as React from 'react';
import { Upload, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import { Progress } from '@neup/components/ui/progress';
import { initializeUpload } from '@/lib/upload-client';
import { cn } from '@neup/core/utils';
import { hashFile } from '@/lib/blake3';
import type { UploadInitResponse } from '@/lib/upload-types';
import { uploadFileChunks } from '@/lib/chunked-upload';
import { saveUpload, getUploads, deleteUpload, type UploadQueueItem } from '@/lib/upload-persistence';

interface FileUploadProps {
    accountId: string;
    keyId: string;
    secretKey: string;
    uploadPath?: string; // Base path for uploads
    maxSize?: number; // Max file size in bytes
    acceptedTypes?: string[]; // Accepted MIME types
    uploadMode?: 'drive' | 'webdisk';
    uploadInitEndpoint?: string;
    onUploadComplete?: (url: string, file: File) => void;
    onUploadError?: (error: string, file: File) => void;
    className?: string;
}

export function FileUpload({
    accountId,
    keyId,
    secretKey,
    uploadPath = 'uploads',
    maxSize = 6000 * 1024 * 1024, // 100MB default
    acceptedTypes,
    uploadMode = 'drive',
    uploadInitEndpoint,
    onUploadComplete,
    onUploadError,
    className,
}: FileUploadProps) {
    const [queue, setQueue] = React.useState<UploadQueueItem[]>([]);
    const [isDragging, setIsDragging] = React.useState(false);
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const processingRef = React.useRef(false);
    const hashingIdsRef = React.useRef(new Set<string>());
    const authorizingIdsRef = React.useRef(new Set<string>());
    const uploadingIdsRef = React.useRef(new Set<string>());
    const completionTimerIdsRef = React.useRef(new Set<string>());

    // Step 7: Load persisted uploads on mount
    React.useEffect(() => {
        getUploads().then(persistedUploads => {
            // Filter out old completed/failed items or handle resume logic
            // For now, we load everything that isn't DONE
            const activeItems = persistedUploads.filter(item => item.status !== 'DONE');
            if (activeItems.length > 0) {
                setQueue(activeItems);
            }

        });
    }, []);

    // Helper to update queue and persist
    const updateQueueItem = (id: string, updates: Partial<UploadQueueItem>) => {
        setQueue(prev => {
            const newQueue = prev.map(item => {
                if (item.id === id) {
                    const updatedItem = { ...item, ...updates };
                    // Persist change
                    void saveUpload(updatedItem).catch((error) => Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: {
                        component: 'neup-drive-file-upload',
                        operation: 'persist-queue-item',
                    }}) })).catch(() => {}));
                    return updatedItem;
                }
                return item;
            });
            return newQueue;
        });
    };


    // ========Step 2 Starts, Hashing ==============
    // Processing loop to handle queue transitions
    React.useEffect(() => {
        const processQueue = async () => {
            if (processingRef.current) return;

            // Find files that need processing (limit concurrency if needed, here we process one by one or all pending)
            // User requested: "Hashing worker pool starts (2–4 concurrent workers)"
            // We'll implement a simple concurrency limit of 2 for hashing
            const activeHashing = queue.filter(item => item.status === 'HASHING').length;
            if (activeHashing >= 2) return;

            const pendingItem = queue.find(item => item.status === 'PENDING' && !hashingIdsRef.current.has(item.id));
            if (!pendingItem) return;

            processingRef.current = true;
            hashingIdsRef.current.add(pendingItem.id);

            try {
                // Update state to HASHING
                updateQueueItem(pendingItem.id, { status: 'HASHING' });


                // Process hashing
                const hash = await hashFile(pendingItem.file, (progress) => {
                    updateQueueItem(pendingItem.id, { progress });
                });

                // Update state to HASHED
                updateQueueItem(pendingItem.id, { status: 'HASHED', hash, progress: 100 });

            } catch (error) {
                await Promise.resolve()
                    .then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                        error: error instanceof Error
                            ? { name: error.name, message: error.message, stack: error.stack }
                            : { message: String(error) },
                        context: { component: 'neup-drive-file-upload', operation: 'hash' },
                    }) }))
                    .then((response) => {
                        if (!response.ok) {
                            console.error('[upload-logger] Logica rejected the hashing error log.', response.status, response.statusText);
                        }
                    })
                    .catch((loggingError) => console.error('[upload-logger] Could not send the hashing error log.', loggingError));
                const userMessage = 'Something went wrong. The team has been notified.';


                updateQueueItem(pendingItem.id, {
                    status: 'ERROR',
                    error: userMessage
                });
            } finally {
                hashingIdsRef.current.delete(pendingItem.id);
                processingRef.current = false;
            }
        };

        // Run the processor whenever queue changes
        processQueue();

        // Also set an interval to check for free slots if multiple files are pending
        const interval = setInterval(processQueue, 500);
        return () => clearInterval(interval);
    }, [queue, uploadInitEndpoint, uploadMode]);
    // =========Step2 Ends, Hashing =============

    // ======= Step 3 Starts, Authorization ===============
    // Process files that are HASHED and need authorization
    React.useEffect(() => {
        const authorizeFile = async () => {
            const hashedItem = queue.find(item => item.status === 'HASHED' && !authorizingIdsRef.current.has(item.id));
            if (!hashedItem || !hashedItem.hash) return;

            authorizingIdsRef.current.add(hashedItem.id);

            try {
                const initResponse = await initializeUpload({
                    file_id: hashedItem.id,
                    filename: hashedItem.metadata.name,
                    size: hashedItem.metadata.size,
                    mime: hashedItem.metadata.type,
                    file_hash: hashedItem.hash,
                }, uploadInitEndpoint || `${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/upload/init?folder_type=${encodeURIComponent(uploadMode)}`, {
                    accountId,
                });

                // Update state to TOKEN_ISSUED
                updateQueueItem(hashedItem.id, {
                    status: 'TOKEN_ISSUED',
                    uploadInit: initResponse
                });

            } catch (error) {
                const uploadInitError = error as {
                    status?: number;
                    response?: unknown;
                    code?: string;
                    suggestedFilename?: string;
                };

                if (
                    uploadMode === 'webdisk' &&
                    uploadInitError.status === 409 &&
                    uploadInitError.code === 'duplicate_webdisk_filename' &&
                    uploadInitError.suggestedFilename
                ) {
                    updateQueueItem(hashedItem.id, {
                        status: 'DUPLICATE_NAME',
                        suggestedName: uploadInitError.suggestedFilename,
                        error: `A file named "${hashedItem.metadata.name}" already exists in this folder.`,
                    });
                    return;
                }

                await Promise.resolve()
                    .then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                        error: error instanceof Error
                            ? { name: error.name, message: error.message, stack: error.stack }
                            : { message: String(error) },
                        context: {
                            component: 'neup-drive-file-upload',
                            operation: 'initialize-upload',
                            accountId,
                            fileId: hashedItem.id,
                            fileName: hashedItem.metadata.name,
                            status: uploadInitError.status,
                            code: uploadInitError.code,
                            response: uploadInitError.response,
                        },
                    }) }))
                    .then((response) => {
                        if (!response.ok) {
                            console.error('[upload-logger] Logica rejected the initialization error log.', response.status, response.statusText);
                        }
                    })
                    .catch((loggingError) => console.error('[upload-logger] Could not send the initialization error log.', loggingError));
                const userMessage = 'Something went wrong. The team has been notified.';


                updateQueueItem(hashedItem.id, {
                    status: 'ERROR',
                    error: userMessage
                });
            } finally {
                authorizingIdsRef.current.delete(hashedItem.id);
            }
        };

        // Check for hashed files periodically or when queue changes
        // Since we modify queue in the effect, we need to be careful not to create infinite loops
        // The condition `queue.find(item => item.status === 'HASHED')` ensures we only act when there is work
        authorizeFile();
    }, [accountId, queue, uploadInitEndpoint, uploadMode]);
    // ======== Step 3 Ends, Authorization ==============

    // ======= Step 4 Starts, Uploading ===============
    // Process files that have TOKEN_ISSUED and are ready to upload
    React.useEffect(() => {
        const processUploads = async () => {
            // Limit concurrent uploads (3-5 max)
            const activeUploads = queue.filter(item => item.status === 'UPLOADING').length + uploadingIdsRef.current.size;
            if (activeUploads >= 3) return;

            const readyItem = queue.find(item => item.status === 'TOKEN_ISSUED' && !uploadingIdsRef.current.has(item.id));
            if (!readyItem || !readyItem.uploadInit || !readyItem.hash) return;

            uploadingIdsRef.current.add(readyItem.id);

            // Update state to UPLOADING
            updateQueueItem(readyItem.id, { status: 'UPLOADING', progress: 0 });

            try {
                await uploadFileChunks(
                    readyItem.file,
                    readyItem.uploadInit,
                    readyItem.hash,
                    (progress) => {
                        updateQueueItem(readyItem.id, { progress });
                    }
                );

                // Update state to VERIFIED (Step 5)
                updateQueueItem(readyItem.id, { status: 'VERIFIED', progress: 100 });

                // Step 6: Finalization - wait for callback or immediate completion
                // In a real scenario, we might poll for status or wait for socket event
                // Here we assume if chunk upload succeeded, we are verified
                if (completionTimerIdsRef.current.has(readyItem.id)) return;
                completionTimerIdsRef.current.add(readyItem.id);

                setTimeout(() => {
                    updateQueueItem(readyItem.id, { status: 'DONE' });
                    void deleteUpload(readyItem.id).catch((error) => Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: {
                        component: 'neup-drive-file-upload',
                        operation: 'delete-completed-upload',
                    }}) })).catch(() => {}));
                    onUploadComplete?.(readyItem.uploadInit!.destination_path, readyItem.file);
                    uploadingIdsRef.current.delete(readyItem.id);
                    completionTimerIdsRef.current.delete(readyItem.id);
                }, 1000);

            } catch (error) {
                const uploadError = error as {
                    status?: number;
                    response?: unknown;
                };
                await Promise.resolve()
                    .then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                        error: error instanceof Error
                            ? { name: error.name, message: error.message, stack: error.stack }
                            : { message: String(error) },
                        context: {
                            component: 'neup-drive-file-upload',
                            operation: 'upload-chunks',
                            accountId,
                            fileId: readyItem.id,
                            fileName: readyItem.metadata.name,
                            status: uploadError.status,
                            response: uploadError.response,
                        },
                    }) }))
                    .then((response) => {
                        if (!response.ok) {
                            console.error('[upload-logger] Logica rejected the chunk upload error log.', response.status, response.statusText);
                        }
                    })
                    .catch((loggingError) => console.error('[upload-logger] Could not send the chunk upload error log.', loggingError));
                const userMessage = 'Something went wrong. The team has been notified.';


                updateQueueItem(readyItem.id, {
                    status: 'ERROR',
                    error: userMessage
                });

                onUploadError?.(userMessage, readyItem.file);
                uploadingIdsRef.current.delete(readyItem.id);
            }
        };

        // Check for ready files periodically or when queue changes
        processUploads();

        // Also set an interval to check for free slots
        const interval = setInterval(processUploads, 1000);
        return () => clearInterval(interval);
    }, [queue, onUploadComplete, onUploadError]);
    // ======== Step 4 Ends, Uploading ==============

    const handleFiles = async (files: FileList | null) => {
        if (!files || files.length === 0) return;

        // ======= Step 1 Starts, Pending ===============
        const newItems: UploadQueueItem[] = [];

        for (const file of Array.from(files)) {
            // Validate file type
            if (acceptedTypes && acceptedTypes.length > 0) {
                if (!acceptedTypes.includes(file.type)) {
                    void Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (new Error('File type not accepted') instanceof Error ? { name: (new Error('File type not accepted')).name, message: (new Error('File type not accepted')).message, stack: (new Error('File type not accepted')).stack } : { message: String(new Error('File type not accepted')) }), context: {
                        component: 'neup-drive-file-upload',
                        mimeType: file.type,
                    }}) })).catch(() => {});
                    continue;
                }
            }

            // Validate file size
            if (file.size > maxSize) {
                void Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (new Error('File exceeds maximum upload size') instanceof Error ? { name: (new Error('File exceeds maximum upload size')).name, message: (new Error('File exceeds maximum upload size')).message, stack: (new Error('File exceeds maximum upload size')).stack } : { message: String(new Error('File exceeds maximum upload size')) }), context: {
                    component: 'neup-drive-file-upload',
                    fileSize: file.size,
                    maximumSize: maxSize,
                }}) })).catch(() => {});
                continue;
            }

            // Generate Client-side UUID
            const id = crypto.randomUUID();

            // Create queue item in PENDING state
            newItems.push({
                id,
                file,
                metadata: {
                    name: file.name,
                    size: file.size,
                    type: file.type || 'application/octet-stream', // Default to octet-stream if undefined
                },
                status: 'PENDING',
                progress: 0,
                createdAt: Date.now(),
            });

        }

        // Add to queue and persist
        setQueue(prev => [...prev, ...newItems]);
        newItems.forEach((item) => {
            void saveUpload(item).catch((error) => Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: {
                component: 'neup-drive-file-upload',
                operation: 'persist-new-upload',
            }}) })).catch(() => {}));
        });
        // ======== Step 1 Ends, Pending ==============
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        handleFiles(e.target.files);
    };

    const removeFile = (id: string) => {
        hashingIdsRef.current.delete(id);
        authorizingIdsRef.current.delete(id);
        uploadingIdsRef.current.delete(id);
        completionTimerIdsRef.current.delete(id);
        setQueue(prev => prev.filter(item => item.id !== id));
        void deleteUpload(id).catch((error) => Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: {
            component: 'neup-drive-file-upload',
            operation: 'persist-upload-removal',
        }}) })).catch(() => {}));
    };

    const continueWithSuggestedName = (item: UploadQueueItem) => {
        if (!item.suggestedName) return;

        updateQueueItem(item.id, {
            status: 'HASHED',
            metadata: {
                ...item.metadata,
                name: item.suggestedName,
            },
            suggestedName: undefined,
            error: undefined,
        });
    };

    const getStatusText = (item: UploadQueueItem) => {
        switch (item.status) {
            case 'PENDING': return 'Pending...';
            case 'HASHING': return `Hashing... ${item.progress.toFixed(0)}%`;
            case 'HASHED': return 'Ready (Hashed)';
            case 'DUPLICATE_NAME': return 'Duplicate filename';
            case 'TOKEN_ISSUED': return 'Authorized';
            case 'UPLOADING': return `Uploading... ${item.progress.toFixed(0)}%`;
            case 'VERIFIED': return 'Verified (Processing)';
            case 'DONE': return 'Complete';
            case 'ERROR': return 'Error';
            default: return '';
        }
    };

    return (
        <div className={cn('space-y-4', className)}>
            {/* Drop zone */}
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={cn(
                    'border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer',
                    isDragging
                        ? 'border-primary bg-white'
                        : 'border-muted-foreground/25 bg-white hover:border-primary/50'
                )}
                onClick={() => fileInputRef.current?.click()}
            >
                <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-lg font-medium mb-2">Drop files here or click to browse</p>
                <p className="text-sm text-muted-foreground">
                    Maximum file size: {(maxSize / (1024 * 1024)).toFixed(0)}MB
                </p>
                {acceptedTypes && acceptedTypes.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                        Accepted types: {acceptedTypes.join(', ')}
                    </p>
                )}
            </div>

            <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={acceptedTypes?.join(',')}
                onChange={handleFileInputChange}
                className="hidden"
            />

            {/* Upload progress list */}
            {queue.length > 0 && (
                <div className="space-y-2">
                    {queue.map((item) => (
                        <div
                            key={item.id}
                            className="flex items-center gap-3 p-3 border rounded-lg bg-card"
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-1">
                                    <div className="flex flex-col">
                                        <p className="text-sm font-medium truncate">{item.metadata.name}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {getStatusText(item)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {item.status === 'HASHING' && (
                                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                        )}
                                        {item.status === 'HASHED' && (
                                            <CheckCircle2 className="h-4 w-4 text-blue-500" />
                                        )}
                                        {(item.status === 'VERIFIED' || item.status === 'DONE') && (
                                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                                        )}
                                        {item.status === 'ERROR' && (
                                            <AlertCircle className="h-4 w-4 text-destructive" />
                                        )}
                                        <Button
                                            variant="tertiary"
                                            type="ghost"
                                            size="icon"
                                            className="h-6 w-6"
                                            onClick={() => removeFile(item.id)}
                                        >
                                            <X className="h-3 w-3" />
                                        </Button>
                                    </div>
                                </div>
                                {(item.status === 'HASHING' || item.status === 'UPLOADING') && (
                                    <Progress value={item.progress} className="h-1" />
                                )}
                                {item.status === 'ERROR' && (
                                    <p className="text-xs text-destructive">{item.error}</p>
                                )}
                                {item.status === 'DUPLICATE_NAME' && item.suggestedName && (
                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                        <p className="text-xs text-muted-foreground">
                                            Upload as <span className="font-medium text-foreground">{item.suggestedName}</span>?
                                        </p>
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            className="h-7 px-2 text-xs"
                                            onClick={() => continueWithSuggestedName(item)}
                                        >
                                            Use unique name
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
