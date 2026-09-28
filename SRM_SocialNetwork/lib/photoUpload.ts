import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import type { ImageAspect, PhotoUploadTicket } from '../types';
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
  width?: number | null;
  height?: number | null;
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

interface PickOptions {
  maxBytes: number;
  allowedTypes: Record<string, string>;
  /** Crop in the system picker with this ratio; null = no system crop. */
  crop: [number, number] | null;
  quality: number;
  permissionMessage: string;
  typeMessage: string;
}

async function pickPhoto(options: PickOptions): Promise<PickedPhoto | null> {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new PhotoError(options.permissionMessage);
    }
  }

  let result: ImagePicker.ImagePickerResult;
  try {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: options.crop !== null,
      ...(options.crop ? { aspect: options.crop } : {}),
      quality: options.quality,
      exif: false,
    });
  } catch {
    throw new PhotoError('Could not open your photo library. Try again.');
  }

  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;

  const mimeType = (asset.mimeType ?? typeFromUri(asset.uri) ?? '').toLowerCase();
  if (!options.allowedTypes[mimeType]) {
    throw new PhotoError(options.typeMessage);
  }

  const photo: PickedPhoto = {
    uri: asset.uri,
    mimeType,
    fileSize: asset.fileSize ?? null,
    width: asset.width ?? null,
    height: asset.height ?? null,
  };
  const size = await sizeOf(photo);
  if (size !== null && size > options.maxBytes) {
    throw new PhotoError(`That photo is ${megabytes(size)}. Choose one under ${megabytes(options.maxBytes)}.`);
  }
  return { ...photo, fileSize: size };
}

/** Returns null when the user cancels. Throws PhotoError for anything to tell them about. */
export async function pickProfilePhoto(maxBytes: number): Promise<PickedPhoto | null> {
  return pickPhoto({
    maxBytes,
    allowedTypes: ALLOWED_TYPES,
    crop: [1, 1],
    quality: 0.7,
    permissionMessage:
      'UniConnect needs access to your photos to set a profile picture. Allow it in your device settings.',
    typeMessage: 'Choose a JPG, PNG, WebP or HEIC image.',
  });
}

/** UniLife photo posts: JPG, PNG or WebP only (the server allows nothing else). */
const POST_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Before compression; the same limit the server applies. */
export const POST_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Picks a photo for a UniLife post. Android's cropper frames the exact ratio (the user drags
 * and zooms). iOS's cropper is square-only and web has none, so there a 4:5 photo is picked
 * whole and the preview shows the centred crop - exactly what Cloudinary stores, because the
 * upload ticket tells it to crop to the ratio (centred) and cap the width at 1080 px.
 * Re-encoded as JPEG at quality 0.8 by the picker.
 */
export async function pickPostPhoto(aspect: ImageAspect): Promise<PickedPhoto | null> {
  const crop: [number, number] = aspect === '1:1' ? [1, 1] : [4, 5];
  const systemCrop = Platform.OS === 'android' || (Platform.OS === 'ios' && aspect === '1:1');
  return pickPhoto({
    maxBytes: POST_PHOTO_MAX_BYTES,
    allowedTypes: POST_TYPES,
    crop: systemCrop ? crop : null,
    quality: 0.8,
    permissionMessage: 'UniConnect needs access to your photos to post one. Allow it in your device settings.',
    typeMessage: 'Choose a JPG, PNG or WebP image.',
  });
}

/** Uploads the photo and returns its Cloudinary public_id. Throws PhotoError on failure. */
export async function uploadProfilePhoto(photo: PickedPhoto): Promise<string> {
  let ticket;
  try {
    ticket = await api.createPhotoUploadTicket();
  } catch (error) {
    throw ticketError(error, 'Profile photo upload is not available yet. The server has not been set up for it.');
  }
  return uploadWithTicket(photo, ticket, 'profile', ALLOWED_TYPES);
}

/**
 * Uploads a UniLife photo and returns its public_id for POST /posts. `onProgress` gets 0..1.
 * Nothing is saved until the post is created; the server confirms the upload with Cloudinary.
 */
export async function uploadPostPhoto(
  photo: PickedPhoto,
  aspect: ImageAspect,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  let ticket;
  try {
    ticket = await api.createPostImageTicket(aspect);
  } catch (error) {
    throw ticketError(error, 'Photo posts are not available yet. The server has not been set up for image upload.');
  }
  return uploadWithTicket(photo, ticket, 'post', POST_TYPES, onProgress);
}

function ticketError(error: unknown, unavailable: string): PhotoError {
  if (error instanceof ApiError && error.status === 503) return new PhotoError(unavailable);
  if (error instanceof ApiError && error.isNetworkError) {
    return new PhotoError('Cannot reach the server to upload your photo. Check your connection.');
  }
  return new PhotoError(error instanceof Error ? error.message : 'Could not start the photo upload.');
}

async function uploadWithTicket(
  photo: PickedPhoto,
  ticket: PhotoUploadTicket,
  baseName: string,
  types: Record<string, string>,
  onProgress?: (fraction: number) => void,
): Promise<string> {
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

  const fileName = `${baseName}.${types[photo.mimeType] ?? 'jpg'}`;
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
    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
      };
    }
    xhr.send(form);
  });

  if (payload.public_id !== ticket.publicId) {
    throw new PhotoError('The photo service returned an unexpected response. Try again.');
  }
  return ticket.publicId;
}
