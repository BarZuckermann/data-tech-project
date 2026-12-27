import { createAuthClient, type VanillaBetterAuthClient } from '@neon/auth';
import { fetchConfig } from './api';

export type AuthClient = VanillaBetterAuthClient;

// The Better Auth client is a Proxy that answers every property, `then` included, so it must
// never be the value a Promise resolves to (JavaScript would treat it as a promise and call it).
// It is kept inside a plain box instead: callers write `const { auth } = await getAuth()`.
let pending: Promise<{ auth: AuthClient }> | null = null;

/**
 * Neon Auth (Managed Better Auth): sign up, sign in, sign out and the session.
 * Its address comes from the backend, so each Railway environment signs in against its own
 * Neon branch (production or dev) without any setting in the app.
 */
export function getAuth(): Promise<{ auth: AuthClient }> {
  // One shared request: screens that ask at the same time wait for the same answer.
  pending ??= fetchConfig()
    .then(({ authUrl }) => ({ auth: createAuthClient(authUrl) as AuthClient }))
    .catch((e) => {
      pending = null; // let the next call try again (e.g. the backend was still starting)
      throw e;
    });
  return pending;
}
