import { File, UploadType } from 'expo-file-system';
import { api } from './api';

/**
 * Picking a PDF and getting it into Google Drive.
 *
 * The bytes never go through the UniConnect API: it hands back a **resumable upload session**
 * at Google (one file, short lived), the phone sends the PDF straight there, and only then does
 * the app tell the API which file id to write down - the same shape as profile photos going
 * straight to Cloudinary.
 *
 * `expo-file-system` does both halves of this on SDK 57: `File.pickFileAsync` opens the system
 * picker, and `file.upload` streams it with progress, so no extra native module is needed and
 * the existing build already has everything.
 */

export const PDF_MIME_TYPE = 'application/pdf';

export interface PickedPdf {
  uri: string;
  name: string;
  sizeBytes: number;
}

/** The system file picker, limited to PDFs. Returns null when the member backs out. */
export async function pickPdf(): Promise<PickedPdf | null> {
  const picked = await File.pickFileAsync({ mimeTypes: PDF_MIME_TYPE });
  if (picked.canceled || !picked.result) return null;

  const file = picked.result;
  return { uri: file.uri, name: file.name, sizeBytes: file.size ?? 0 };
}

export class UploadError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'UploadError';
    if (status !== undefined) this.status = status;
  }
}

/**
 * Sends the PDF to Drive and returns the file id to describe. `onProgress` is 0-1, for the bar
 * on the upload screen; a resumable session answers with the file's metadata when it is done.
 */
export async function uploadPdfToDrive(
  picked: PickedPdf,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const { uploadUrl } = await api.createLibraryUploadTicket({
    fileName: picked.name,
    // A picked file does not always know its size; the server measures what actually lands.
    ...(picked.sizeBytes > 0 ? { sizeBytes: picked.sizeBytes } : {}),
  });

  const file = new File(picked.uri);
  const result = await file.upload(uploadUrl, {
    httpMethod: 'PUT',
    uploadType: UploadType.BINARY_CONTENT,
    mimeType: PDF_MIME_TYPE,
    headers: { 'Content-Type': PDF_MIME_TYPE },
    onProgress: ({ bytesSent, totalBytes }) => {
      if (totalBytes > 0) onProgress?.(Math.min(1, bytesSent / totalBytes));
    },
  });

  if (result.status < 200 || result.status >= 300) {
    throw new UploadError('Google Drive refused the upload. Try again.', result.status);
  }

  let fileId: string | null = null;
  try {
    fileId = (JSON.parse(result.body) as { id?: string }).id ?? null;
  } catch {
    fileId = null;
  }

  if (!fileId) throw new UploadError('The upload finished but Drive did not say where it went.');
  return fileId;
}
