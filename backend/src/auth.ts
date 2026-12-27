import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { MiddlewareHandler } from 'hono';
import { NEON_AUTH_JWKS_URL } from './env.js';

// Neon Auth signs a short-lived JWT for every signed-in user. The app sends it as
// `Authorization: Bearer <jwt>`, and the API checks the signature against Neon Auth's public keys.
const jwks = createRemoteJWKSet(new URL(NEON_AUTH_JWKS_URL));

export type AuthUser = { id: string; email?: string; name?: string };
export type AuthEnv = { Variables: { user: AuthUser } };

export const requireUser: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return c.json({ error: 'Sign in required' }, 401);
  try {
    const { payload } = await jwtVerify(token, jwks);
    if (!payload.sub) return c.json({ error: 'Invalid token' }, 401);
    c.set('user', {
      id: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
    });
  } catch {
    return c.json({ error: 'Session expired. Sign in again.' }, 401);
  }
  await next();
};
