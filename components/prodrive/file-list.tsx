'use client';

import * as React from 'react';
import { FileIcon, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@neup/components/ui/table';
import { formatDistanceToNow } from 'date-fns';
interface FileRecord {
    id: string;
    name: string;
    size: number;
    mimeType: string;
    path: string;
    url: string;
    createdAt: string;
}

interface FileListProps {
    refreshTrigger?: number;
}

export function FileList({ refreshTrigger = 0 }: FileListProps) {
    const [files, setFiles] = React.useState<FileRecord[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const fetchFiles = React.useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/bridge/api.v1/drive/files');
            if (res.ok) {
                const data = await res.json();
                setFiles(data);
            } else {
                await Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (new Error('File listing request failed') instanceof Error ? { name: (new Error('File listing request failed')).name, message: (new Error('File listing request failed')).message, stack: (new Error('File listing request failed')).stack } : { message: String(new Error('File listing request failed')) }), context: {
                    component: 'prodrive-file-list',
                    status: res.status,
                }}) })).catch(() => {});
                const message = 'Something went wrong. The team has been notified.';
                setError(message);
            }
        } catch (error) {
            await Promise.resolve().then(() => fetch(`${process.env.NEXT_PUBLIC_APP_BASEPATH ?? ''}/bridge/api.v1/logger/error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { component: 'prodrive-file-list' }}) })).catch(() => {});
            const userMessage = 'Something went wrong. The team has been notified.';
            setError(userMessage);
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        fetchFiles();
    }, [fetchFiles, refreshTrigger]);

    function formatSize(bytes: number) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Your Files</h3>
                <Button type="outlined" variant="tertiary" size="sm" onClick={fetchFiles} disabled={loading}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                </Button>
            </div>

            {error && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3 flex items-center gap-3 text-destructive text-sm">
                    <AlertCircle className="h-4 w-4" />
                    <p>{error}</p>
                </div>
            )}

            <div className="border rounded-md">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-[50px]"></TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Size</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Uploaded</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {files.length === 0 && !loading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                    No files uploaded yet.
                                </TableCell>
                            </TableRow>
                        ) : (
                            files.map((file) => (
                                <TableRow key={file.id}>
                                    <TableCell>
                                        <FileIcon className="h-4 w-4 text-muted-foreground" />
                                    </TableCell>
                                    <TableCell className="font-medium">{file.name}</TableCell>
                                    <TableCell>{formatSize(file.size)}</TableCell>
                                    <TableCell className="text-muted-foreground text-xs">{file.mimeType}</TableCell>
                                    <TableCell className="text-muted-foreground text-xs">
                                        {formatDistanceToNow(new Date(file.createdAt), { addSuffix: true })}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Button
                                            variant="tertiary"
                                            type="ghost"
                                            size="sm"
                                            onClick={() => window.open(file.url, '_blank')}
                                        >
                                            <ExternalLink className="h-4 w-4 mr-2" />
                                            View
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
