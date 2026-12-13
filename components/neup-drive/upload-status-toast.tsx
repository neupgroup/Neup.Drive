'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { useToast } from '@neup/core/hooks/useToast';
import { getUploads } from '@/lib/upload-persistence';
import { ToastAction } from '@neup/components/ui/toast';

const ACTIVE_UPLOAD_STATUSES = new Set([
  'PENDING',
  'HASHING',
  'HASHED',
  'TOKEN_ISSUED',
  'UPLOADING',
  'VERIFIED',
]);

export function UploadStatusToast() {
  const { toast, dismiss } = useToast();
  const router = useRouter();
  const uploadToastRef = React.useRef<ReturnType<typeof toast> | null>(null);
  const completedToastRef = React.useRef<ReturnType<typeof toast> | null>(null);
  const hadActiveUploadsRef = React.useRef(false);

  React.useEffect(() => {
    let cancelled = false;

    const syncUploadToast = async () => {
      try {
        const uploads = await getUploads();
        if (cancelled) return;

        const activeUploads = uploads.filter((item) => ACTIVE_UPLOAD_STATUSES.has(item.status));
        const remainingCount = activeUploads.length;

        if (remainingCount <= 0) {
          if (uploadToastRef.current) {
            uploadToastRef.current.dismiss();
            uploadToastRef.current = null;
          }

          if (hadActiveUploadsRef.current && !completedToastRef.current) {
            const completedToast = toast({
              name: 'upload-status',
              title: 'Upload Completed',
              action: (
                <ToastAction
                  aria-label="View uploaded files"
                  onClick={() => {
                    router.push('/');
                    if (completedToastRef.current) {
                      completedToastRef.current.dismiss();
                      completedToastRef.current = null;
                    }
                  }}
                >
                  View uploaded files
                </ToastAction>
              ),
            });

            completedToastRef.current = completedToast;
          }

          hadActiveUploadsRef.current = false;
          return;
        }

        hadActiveUploadsRef.current = true;

        if (completedToastRef.current) {
          completedToastRef.current.dismiss();
          completedToastRef.current = null;
        }

        const description = `${remainingCount} files remaining.`;
        const title = (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>Uploading</span>
          </span>
        );

        if (uploadToastRef.current) {
          uploadToastRef.current.update({
            title,
            description,
            hideClose: true,
          });
          return;
        }

        const uploadToast = toast({
          name: 'upload-status',
          title,
          description,
          hideClose: true,
        });

        uploadToastRef.current = uploadToast;
      } catch {
        if (uploadToastRef.current) {
          uploadToastRef.current.dismiss();
          uploadToastRef.current = null;
        }
      }
    };

    void syncUploadToast();
    const interval = window.setInterval(() => {
      void syncUploadToast();
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [dismiss, router, toast]);

  return null;
}
