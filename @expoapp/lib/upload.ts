import ReactNativeBlobUtil from 'react-native-blob-util';
import { apiUrl } from '@/lib/api';

type UploadSession = {
  upload_session_id: string;
  upload_endpoint: string;
  signed_upload_token: { payload: string; signature: string };
};

export type PickedDriveFile = { uri: string; name: string; size: number; mimeType: string };

// Opens the native document picker and resolves the selected file metadata.
export async function pickDriveFile(): Promise<PickedDriveFile | null> {
  const uri = await ReactNativeBlobUtil.open.pick({ multiple: false });
  if (!uri) return null;
  const metadata = await ReactNativeBlobUtil.fs.stat(uri);
  return {
    uri,
    name: metadata.filename || uri.split('/').pop() || 'upload',
    size: Number(metadata.size),
    mimeType: 'application/octet-stream',
  };
}

// Initializes and transfers a selected file to Drive through the signed CDN upload flow.
export async function uploadDriveFile(file: PickedDriveFile, onProgress: (progress: number) => void): Promise<void> {
  const fileHash = await ReactNativeBlobUtil.fs.hash(file.uri, 'sha256');
  const initEndpoint = apiUrl('/bridge/api.v1/upload/init?folder_type=drive');
  const initResponse = await fetch(initEndpoint, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: createFileId(), filename: file.name, size: file.size, mime: file.mimeType, file_hash: fileHash }),
  });
  const initText = await initResponse.text();
  const session = parseUploadSession(initText);
  if (!initResponse.ok || !session) throw new Error(getUploadErrorMessage(initText, initResponse.status));

  const encodedToken = toBase64Url(JSON.stringify(session.signed_upload_token));
  const chunkSize = 4 * 1024 * 1024;
  let offset = 0;
  let chunkIndex = 0;
  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const chunkPath = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/drive-upload-${createFileId()}.chunk`;
    await copyFileRange(file.uri, chunkPath, offset, end - offset);
    const response = await ReactNativeBlobUtil.fetch('PUT', session.upload_endpoint, {
      'x-upload-session-id': session.upload_session_id,
      'x-file-hash': fileHash,
      'x-upload-token': encodedToken,
      'x-chunk-index': String(chunkIndex),
      'Content-Range': `bytes ${offset}-${end - 1}/${file.size}`,
      'Content-Type': 'application/octet-stream',
    }, ReactNativeBlobUtil.wrap(chunkPath));
    await ReactNativeBlobUtil.fs.unlink(chunkPath).catch(() => undefined);
    if (response.info().status < 200 || response.info().status >= 300) {
      throw new Error(getUploadErrorMessage(response.data, response.info().status));
    }
    offset = end;
    chunkIndex += 1;
    onProgress(Math.round((offset / file.size) * 100));
  }
}

// Copies a file segment to a temporary local file for a bounded-memory HTTP upload.
async function copyFileRange(source: string, destination: string, offset: number, length: number): Promise<void> {
  const data = await ReactNativeBlobUtil.fs.read(source, { encoding: 'bytes', position: offset, length });
  await ReactNativeBlobUtil.fs.writeFile(destination, data);
}

// Parses the upload initialization response when it has the required signed session fields.
function parseUploadSession(value: string): UploadSession | null {
  try {
    const result = JSON.parse(value) as Partial<UploadSession>;
    if (typeof result.upload_session_id !== 'string' || typeof result.upload_endpoint !== 'string' || !result.signed_upload_token) return null;
    return result as UploadSession;
  } catch {
    return null;
  }
}

// Creates a UUID for the upload record and temporary chunk filenames.
function createFileId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

// Encodes JSON as unpadded URL-safe Base64 for the signed upload header.
function toBase64Url(value: string): string {
  return ReactNativeBlobUtil.base64.encode(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

// Reads a server error payload into a short upload failure message.
function getUploadErrorMessage(value: string, status: number): string {
  try {
    const payload = JSON.parse(value) as { error?: unknown; code?: unknown };
    if (typeof payload.error === 'string') return payload.error;
    if (typeof payload.code === 'string') return payload.code;
  } catch {
    // Infrastructure responses may be plain text.
  }
  return `Upload failed (${status}).`;
}
