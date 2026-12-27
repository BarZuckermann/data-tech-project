import { api } from './api';

/** What the server read from a receipt; null where it found nothing. */
export type ScanResult = {
  productName: string | null;
  brand: string | null;
  purchaseDate: string | null;
  warrantyMonths: number | null;
  store: string | null;
  price: number | null;
};

const SCANNABLE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];

/** Reads a local file (web blob:/data: URL or a native file:// URI) as a data URL. */
async function toDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Sends a receipt to the backend (POST /api/scan), which reads it with Gemini.
 * Throws when the file type can't be scanned or the server could not read it.
 */
export async function scanReceipt(uri: string, mime?: string): Promise<ScanResult> {
  const mimeType = (mime || 'image/jpeg').toLowerCase();
  if (!SCANNABLE.includes(mimeType)) throw new Error(`Cannot scan ${mimeType}`);
  const dataUrl = await toDataUrl(uri);
  // Some browsers label the blob generically; send the type we know.
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return api<ScanResult>('/api/scan', { method: 'POST', body: { image: base64, mimeType } });
}
