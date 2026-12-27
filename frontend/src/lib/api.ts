/**
 * The backend's address, baked into the build.
 * - On Railway: EXPO_PUBLIC_API_URL is set per environment (production / dev) to that environment's backend.
 * - Locally: the backend running on this computer (`npm run dev` in ../backend).
 * The backend tells the app where Neon Auth lives (GET /api/config), so no Neon settings are needed here.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

type TokenGetter = () => Promise<string | null>;
let getToken: TokenGetter = async () => null;

/** The auth store registers how to get the signed-in user's token. */
export function setTokenGetter(fn: TokenGetter) {
  getToken = fn;
}

/** Calls the backend with the user's sign-in token. Throws ApiError on a failed response. */
export async function api<T>(path: string, init: { method?: string; body?: unknown; anonymous?: boolean } = {}): Promise<T> {
  const token = init.anonymous ? null : await getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('network', 0);
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? `HTTP ${res.status}`, res.status);
  return data as T;
}

/**
 * Public settings from the backend: where Neon Auth lives for this environment.
 * Sent without a token: getting a token needs these settings first.
 */
export async function fetchConfig(): Promise<{ authUrl: string }> {
  return api<{ authUrl: string }>('/api/config', { anonymous: true });
}
