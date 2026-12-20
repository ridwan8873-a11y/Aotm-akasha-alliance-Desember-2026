import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_STORED_DATA_URL_LENGTH,
  MAX_UPLOAD_BYTES,
  type AllowedImageMime,
} from '../types/aotm';

export interface ProcessedImageResult {
  fileName: string;
  mimeType: AllowedImageMime;
  originalSizeBytes: number;
  storedSizeBytes: number;
  imageDataUrl: string;
}

export function validateImageFile(file: File): string | null {
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'Unsupported format. Please upload a JPG, JPEG, PNG, or WEBP image.';
  }
  if (file.size <= 0) {
    return 'The selected image file is empty.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File exceeds the 10 MB maximum size limit.';
  }
  return null;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the uploaded image.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses large uploaded screenshots cleanly while preserving financial text readability,
 * ensuring the resulting data URL fits securely inside private Firestore storage documents.
 */
export async function processImageForPrivateStorage(
  file: File,
  maxBytes: number = MAX_STORED_DATA_URL_LENGTH,
  initialMaxWidth: number = 1600,
): Promise<ProcessedImageResult> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const img = await loadImageElement(file);
  let maxWidth = initialMaxWidth;
  let quality = 0.86;
  let bestDataUrl = '';
  let targetMime: AllowedImageMime = 'image/webp';

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser does not support image processing.');
  }

  for (let attempt = 0; attempt < 9; attempt++) {
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Try webp first, fallback to jpeg if browser produces oversized or unsupported webp
    let candidate = canvas.toDataURL('image/webp', quality);
    if (!candidate.startsWith('data:image/webp')) {
      candidate = canvas.toDataURL('image/jpeg', quality);
      targetMime = 'image/jpeg';
    } else {
      targetMime = 'image/webp';
    }

    bestDataUrl = candidate;
    if (candidate.length <= maxBytes) {
      break;
    }

    if (quality > 0.56) {
      quality -= 0.1;
    } else {
      maxWidth = Math.round(maxWidth * 0.78);
      quality = 0.74;
    }
  }

  if (bestDataUrl.length > maxBytes) {
    throw new Error('Image is too dense to store securely. Please crop or upload a smaller screenshot.');
  }

  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._\- ]/g, '_').slice(0, 180) || 'screenshot';

  return {
    fileName: sanitizedName,
    mimeType: targetMime,
    originalSizeBytes: file.size,
    storedSizeBytes: bestDataUrl.length,
    imageDataUrl: bestDataUrl,
  };
}

/**
 * Converts a base64 data URL into a temporary in-memory Blob URL so administrators
 * view private screenshots via a revocable short-lived handle.
 */
export function dataUrlToTempBlobUrl(dataUrl: string): string {
  if (!dataUrl.startsWith('data:image/')) {
    throw new Error('Invalid image payload.');
  }
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(image\/[a-zA-Z0-9+.\-]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

export function normalizeAirlineName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateSafeId(prefix: string = 'id'): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}_${Date.now()}_${hex}`.slice(0, 64);
}

export function generateSubmissionCode(periodKey: string): string {
  const compactPeriod = periodKey.replace('-', '');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes)
    .map((b) => chars[b % chars.length])
    .join('');
  return `AOTM-${compactPeriod}-${suffix}`;
}
