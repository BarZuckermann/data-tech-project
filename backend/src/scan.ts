import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requireUser, type AuthEnv } from './auth.js';
import { GEMINI_API_KEY, GEMINI_MODEL } from './env.js';

// Receipt scanning. The app sends a photo of a receipt; Gemini reads it and returns the
// product details, which the app uses to pre-fill the verify screen. The user still checks
// every field before saving, so a wrong guess is never stored on its own.
//
// The Gemini key lives only on the server (GEMINI_API_KEY). The app never sees it.

export type ScanResult = {
  productName: string | null;
  brand: string | null;
  /** YYYY-MM-DD */
  purchaseDate: string | null;
  warrantyMonths: number | null;
  store: string | null;
  /** Total paid for the product, in the receipt's currency (usually shekels). */
  price: number | null;
};

// Gemini reads PDFs too, so an uploaded PDF receipt is scanned like a photo.
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
const MAX_BODY_BYTES = 10 * 1024 * 1024; // a base64 phone photo is well under this

const PROMPT = `You read shop receipts and invoices, in Hebrew or English.
Find the main product that was bought and return:
- productName: the product's name as a person would say it (e.g. "Dyson V15 vacuum"), not a SKU code.
- brand: the manufacturer (e.g. "Samsung"), not the shop.
- purchaseDate: the purchase date as YYYY-MM-DD. Receipts from Israel write dates day first (DD/MM/YY).
- warrantyMonths: the warranty length in months only if the receipt states it, otherwise null.
- store: the shop's name as printed at the top of the receipt (e.g. "KSP", "Ivory").
- price: the amount paid for that product as a number, without the currency sign (the line price, or the total if it is the only item).
Use null for anything you cannot find. Do not guess a product or a date.`;

// Gemini's structured output: it must answer with exactly these fields.
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    productName: { type: 'STRING', nullable: true },
    brand: { type: 'STRING', nullable: true },
    purchaseDate: { type: 'STRING', nullable: true },
    warrantyMonths: { type: 'INTEGER', nullable: true },
    store: { type: 'STRING', nullable: true },
    price: { type: 'NUMBER', nullable: true },
  },
  required: ['productName', 'brand', 'purchaseDate', 'warrantyMonths', 'store', 'price'],
};

/** Accepts plain base64 or a data URL (`data:image/jpeg;base64,...`). */
function parseImage(body: Record<string, unknown>): { data: string; mimeType: string } | string {
  const raw = typeof body.image === 'string' ? body.image.trim() : '';
  if (!raw) return 'image is required (base64 or a data URL)';
  const match = /^data:([^;]+);base64,(.*)$/s.exec(raw);
  const mimeType = (match?.[1] ?? (typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg')).toLowerCase();
  const data = (match?.[2] ?? raw).replace(/\s/g, '');
  if (!IMAGE_TYPES.includes(mimeType)) return `Unsupported image type ${mimeType}`;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return 'image is not valid base64';
  return { data, mimeType };
}

function clean(value: unknown): ScanResult {
  const v = (value ?? {}) as Record<string, unknown>;
  const text = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, 200) : null);
  const date = text(v.purchaseDate);
  const validDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : null;
  const months = typeof v.warrantyMonths === 'number' ? Math.round(v.warrantyMonths) : null;
  const price = typeof v.price === 'number' && Number.isFinite(v.price) && v.price >= 0 && v.price <= 10_000_000 ? Math.round(v.price * 100) / 100 : null;
  return {
    productName: text(v.productName),
    brand: text(v.brand),
    purchaseDate: validDate,
    warrantyMonths: months && months > 0 && months <= 240 ? months : null,
    store: text(v.store),
    price,
  };
}

async function readReceipt(image: { data: string; mimeType: string }): Promise<ScanResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY! },
    body: JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: image.mimeType, data: image.data } }, { text: PROMPT }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, temperature: 0 },
    }),
    signal: AbortSignal.timeout(60_000), // a large photo can take a while
  });
  if (!res.ok) {
    // Log the status and Google's short reason only: never the request.
    const reason = ((await res.json().catch(() => null)) as { error?: { status?: string } } | null)?.error?.status;
    throw new Error(`Gemini answered ${res.status}${reason ? ` (${reason})` : ''}`);
  }
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const textOut = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return clean(JSON.parse(textOut));
}

export const scan = new Hono<AuthEnv>();

scan.use('*', requireUser);

// POST /api/scan  { image: "<base64 or data URL>", mimeType?: "image/jpeg" }
//   → { productName, brand, purchaseDate, warrantyMonths }  (null where not found)
scan.post(
  '/',
  bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: 'Image is too large (max 10 MB).' }, 413) }),
  async (c) => {
    if (!GEMINI_API_KEY) return c.json({ error: 'Receipt scanning is not set up on this server.' }, 503);

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return c.json({ error: 'Send JSON: { image, mimeType }' }, 400);
    const image = parseImage(body);
    if (typeof image === 'string') return c.json({ error: image }, 400);

    try {
      return c.json(await readReceipt(image));
    } catch (err) {
      console.error('scan failed:', err instanceof Error ? err.message : err);
      return c.json({ error: 'Could not read the receipt. Fill in the details by hand.' }, 502);
    }
  },
);
