import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { ApiError, api } from './api';

/**
 * Profile photo pipeline:
 *
 *   pickProfilePhoto()   image library -> square crop -> JPEG re-encode (quality 0.7)
 *                        -> format and size checks
 *   uploadProfilePhoto() signed ticket from our API -> multipart POST straight to
 *                        Cloudinary -> the Cloudinary public_id
 *
 * The public_id then goes to PUT /users/me/profile, where the server confirms the upload
 * with Cloudinary before storing the URL. No Cloudinary credential exists in the app: the
 * cloud name, key and signature all arrive inside the short-lived ticket.
 */

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

const EXTENSION_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

/** A user-facing failure: the message is written to be shown as-is. */
export class PhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhotoError';
  }
}

interface CloudinaryUploadResponse {
  public_id?: string;
  error?: { message?: string };
}

export interface PickedPhoto {
  uri: string;
  mimeType: string;
  fileSize: number | null;
}

function megabytes(bytes: number): string {
  return `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`;
}

function typeFromUri(uri: string): string | null {
  const data = /^data:([^;,]+)/.exec(uri);
  if (data) return data[1]!.toLowerCase();
  const extension = /\.([a-z0-9]+)(?:\?|#|$)/i.exec(uri)?.[1]?.toLowerCase();
  return extension ? (EXTENSION_TYPES[extension] ?? null) : null;
}

async function sizeOf(photo: PickedPhoto): Promise<number | null> {
  if (photo.fileSize) return photo.fileSize;
  try {
    const blob = await (await fetch(photo.uri)).blob();
    return blob.size;
  } catch {
    return null;
  }
}

/** Returns null when the user cancels. Throws PhotoError for anything to tell them about. */
export async function pickProfilePhoto(maxBytes: number): Promise<PickedPhoto | null> {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new PhotoError(
        'UniConnect needs access to your photos to set a profile picture. Allow it in your device settings.',
      );
    }
  }

  let result: ImagePicker.ImagePickerResult;
  try {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      exif: false,
    });
  } catch {
    throw new PhotoError('Could not open your photo library. Try again.');
  }

  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;

  const mimeType = (asset.mimeType ?? typeFromUri(asset.uri) ?? '').toLowerCase();
  if (!ALLOWED_TYPES[mimeType]) {
    throw new PhotoError('Choose a JPG, PNG, WebP or HEIC image.');
  }

  const photo: PickedPhoto = { uri: asset.uri, mimeType, fileSize: asset.fileSize ?? null };
  const size = await sizeOf(photo);
  if (size !== null && size > maxBytes) {
    throw new PhotoError(`That photo is ${megabytes(size)}. Choose one under ${megabytes(maxBytes)}.`);
  }
  return { ...photo, fileSize: size };
}

/** Uploads the photo and returns its Cloudinary public_id. Throws PhotoError on failure. */
export async function uploadProfilePhoto(photo: PickedPhoto): Promise<string> {
  let ticket;
  try {
    ticket = await api.createPhotoUploadTicket();
  } catch (error) {
    if (error instanceof ApiError && error.status === 503) {
      throw new PhotoError('Profile photo upload is not available yet. The server has not been set up for it.');
    }
    if (error instanceof ApiError && error.isNetworkError) {
      throw new PhotoError('Cannot reach the server to upload your photo. Check your connection.');
    }
    throw new PhotoError(error instanceof Error ? error.message : 'Could not start the photo upload.');
  }

  if (photo.fileSize !== null && photo.fileSize > ticket.maxBytes) {
    throw new PhotoError(`Choose a photo under ${megabytes(ticket.maxBytes)}.`);
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(ticket.fields)) form.append(key, value);

  const mimeType = photo.mimeType === 'image/jpg' ? 'image/jpeg' : photo.mimeType;
  let uri = photo.uri;
  if (Platform.OS === 'android') {
    if (uri.startsWith('file:/') && !uri.startsWith('file:///')) {
      uri = uri.replace('file:/', 'file:///');
    } else if (!uri.startsWith('file://') && !uri.startsWith('content://')) {
      uri = `file://${uri}`;
    }
  }

  const fileName = `profile.${ALLOWED_TYPES[photo.mimeType] ?? 'jpg'}`;
  if (Platform.OS === 'web') {
    const blob = await (await fetch(photo.uri)).blob();
    form.append('file', blob, fileName);
  } else {
    // React Native's FormData streams a local file from { uri, name, type } via XMLHttpRequest / NetworkingModule.
    form.append('file', { uri, name: fileName, type: mimeType } as unknown as Blob);
  }

  const payload = await new Promise<CloudinaryUploadResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', ticket.uploadUrl);
    xhr.onload = () => {
      let data: CloudinaryUploadResponse | null = null;
      try {
        data = JSON.parse(xhr.responseText) as CloudinaryUploadResponse;
      } catch {
        data = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && data) {
        resolve(data);
      } else {
        const reason = data?.error?.message;
        reject(
          new PhotoError(
            reason
              ? `The photo could not be uploaded: ${reason}`
              : `The photo could not be uploaded (HTTP ${xhr.status}). Try again.`,
          ),
        );
      }
    };
    xhr.onerror = (e) => {
      console.error('[photoUpload] Cloudinary upload network error:', e);
      reject(new PhotoError('The photo upload was interrupted. Check your connection and try again.'));
    };
    xhr.ontimeout = () => {
      reject(new PhotoError('The photo upload timed out. Check your connection and try again.'));
    };
    xhr.timeout = 60000;
    xhr.send(form);
  });

  if (payload.public_id !== ticket.publicId) {
    throw new PhotoError('The photo service returned an unexpected response. Try again.');
  }
  return ticket.publicId;
}
