import type { ConfigContext, ExpoConfig } from 'expo/config';

// Expo loads .env / .env.local into process.env before evaluating this file.
// `neon init` / `neon env pull` write NEON_AUTH_BASE_URL (and NEON_DATA_API_URL once the
// Data API is enabled). Both are public endpoints, not secrets: they are safe to ship
// in the app. Database passwords (DATABASE_URL) are never read here.
function dataApiUrlFrom(authUrl: string | undefined): string | undefined {
  // https://ep-x.neonauth.<region>.neon.tech/<db>/auth -> https://ep-x.apirest.<region>.neon.tech/<db>/rest/v1
  if (!authUrl) return undefined;
  return authUrl.replace('.neonauth.', '.apirest.').replace(/\/auth\/?$/, '/rest/v1');
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const neonAuthUrl = process.env.NEON_AUTH_BASE_URL;
  const neonDataApiUrl = process.env.NEON_DATA_API_URL ?? dataApiUrlFrom(neonAuthUrl);
  return {
    ...(config as ExpoConfig),
    extra: {
      ...config.extra,
      neonAuthUrl,
      neonDataApiUrl,
    },
  };
};
