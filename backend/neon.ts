import { defineConfig } from "@neon/config/v1";

// Seeded by `neon config init --from-branch` from production.
// The AI Gateway is not readable from a branch (always available, credential-gated), so add
// `aiGateway: true` if the policy should declare it.
export default defineConfig({
  preview: {
    realtime: true,
  },
  auth: true,
  // Data API: lets the app query Postgres over HTTPS with the signed-in user's
  // Neon Auth token. Row Level Security limits each user to their own rows.
  dataApi: true,
  buckets: {
    uploads: { access: "private" },
  },
});
