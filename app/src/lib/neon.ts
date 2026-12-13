import Constants from 'expo-constants';
import { createClient } from '@neon/neon-js';

type NeonExtra = { neonAuthUrl?: string; neonDataApiUrl?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as NeonExtra;

export const neonAuthUrl = extra.neonAuthUrl;
export const neonDataApiUrl = extra.neonDataApiUrl;

/** False when the app was started without the Neon env vars (see app/README.md). */
export const neonConfigured = Boolean(neonAuthUrl && neonDataApiUrl);

/**
 * One client for both services:
 * - `neon.auth` is Neon Auth (Managed Better Auth): sign up, sign in, session.
 * - `neon.from(...)` queries Postgres through the Neon Data API. The signed-in
 *   user's token is attached to every request, and Row Level Security on the
 *   tables limits each user to their own rows.
 */
export const neon = createClient({
  auth: { url: neonAuthUrl ?? 'https://neon-auth-not-configured.invalid/auth' },
  dataApi: { url: neonDataApiUrl ?? 'https://neon-data-api-not-configured.invalid/rest/v1' },
});
