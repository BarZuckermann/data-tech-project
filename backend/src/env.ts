// Configuration from environment variables.
//
// Railway sets these per environment (production / dev). Locally, `neon env pull`
// writes them to .env.local, which is loaded here when it exists.
try {
  process.loadEnvFile('.env.local');
} catch {
  // No .env.local (e.g. on Railway): use the real environment.
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Locally, run \`neon env pull\` in the backend folder.`);
  }
  return value;
}

export const DATABASE_URL = required('DATABASE_URL');

/**
 * Neon Auth lives next to the database endpoint, so its URL can be derived from DATABASE_URL:
 *   postgresql://…@ep-x-pooler.<region>.neon.tech/<db>  →  https://ep-x.neonauth.<region>.neon.tech/<db>/auth
 * NEON_AUTH_BASE_URL overrides it when set.
 */
function authUrlFrom(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  const [endpoint, ...rest] = url.hostname.split('.');
  const host = [endpoint.replace(/-pooler$/, ''), 'neonauth', ...rest].join('.');
  return `https://${host}${url.pathname}/auth`;
}

export const NEON_AUTH_BASE_URL = (process.env.NEON_AUTH_BASE_URL ?? authUrlFrom(DATABASE_URL)).replace(/\/$/, '');
export const NEON_AUTH_JWKS_URL = process.env.NEON_AUTH_JWKS_URL ?? `${NEON_AUTH_BASE_URL}/.well-known/jwks.json`;

/** Comma-separated origins allowed to call the API (the frontend's URL). Unset = any origin. */
export const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

/** Google Gemini key for receipt scanning. Optional: without it, POST /api/scan answers 503. */
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || undefined;
/** Which Gemini model reads receipts. Flash-Lite answers in seconds; the "latest" alias follows Google's current one. */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

/** Brevo key and verified sender address for reminder emails. Optional: without both, none are sent. */
export const BREVO_API_KEY = process.env.BREVO_API_KEY || undefined;
export const REMINDER_FROM_EMAIL = process.env.REMINDER_FROM_EMAIL || undefined;
/** The app's address, for links in emails: the first allowed origin unless APP_URL is set. */
export const APP_URL = process.env.APP_URL || ALLOWED_ORIGINS[0];

export const PORT = Number(process.env.PORT ?? 3000);
