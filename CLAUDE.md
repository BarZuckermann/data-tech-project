# CLAUDE.md — Covered AI (SmartWarranty AI)

A student project for the Data & Technology course. Covered AI is a mobile app for family households: it digitizes warranty receipts, tracks expiration dates, and uses an AI assistant to judge whether a defect is covered and to draft a claim letter.
Authors: Shira Rahamim, Bar Zuckermann, Noa Roash.

The repository is public on GitHub: `BarZuckermann/data-tech-project`.

## Branches

- `main`: the stable, approved version. Don't work on it directly.
- `dev`: day-to-day work, merged into `main` only after approval.
- Team workflow: branch from `dev` (`feature/<name>`), open a Pull Request into `dev`, and ask BarZuckermann to review (Noa reviews Bar's PRs). A merge into `dev` deploys Railway `dev`; a merge into `main` deploys production.

## Files

| File | Contents |
|---|---|
| `Covered-AI-PRD.md` | The full PRD and the product's source of truth: problem, KPIs, MVP scope, business, and the screen spec (section 6) |
| `Covered-AI-Stitch-Screens.md` | Detailed spec of the 7 screens in Stitch, sample data, user flow, and each screen's ID and status |
| `ACCESSIBILITY.md` | Accessibility requirements under Israeli law (IS 5568 / WCAG 2.0 AA), per-screen checklist, and what was checked and is still missing |
| `stitch-screens/` | PNG of each screen (0–6), named `<number>-<name>.png` |
| `frontend/` | The Expo (React Native + TypeScript + Expo Router) app, built for the web. Screens in `frontend/app/`, logic and theme in `frontend/src/` |
| `backend/` | Node API (Hono + TypeScript): items per user, the assistant, migrations in `backend/db/migrations/` |

## The app (`frontend/` + `backend/`)

- Railway: environments `production` (branch `main`) and `dev` (branch `dev`), each with services `frontend` and `backend`. Neon branches `production` and `dev` match them. See README → Environments.
- Database changes go in a new `backend/db/migrations/NNN_name.sql`; never edit one that has shipped.

- Run locally: see README → Running locally (backend on port 3000, then `npx expo start --web` in `frontend/`). Typecheck with `npm run typecheck` in the folder you changed.
- Items and chats are stored per user in Neon through the backend. Receipt scanning calls Gemini from the backend (`backend/src/scan.ts`); the assistant asks Gemini too (`backend/src/gemini.ts`) and falls back to keywords (`backend/src/assistant.ts`).
- Secrets live only in Railway variables and in git-ignored `backend/.env.local` (`DATABASE_URL`, `GEMINI_API_KEY`). Never put a key in the code or in a commit.
- "Today" is the real date on the user's device (`today()` in `frontend/src/lib/warranty.ts`), refreshed whenever the app is opened or returned to. The sample data in `backend/src/seed.ts` has fixed dates; the Stitch screens show it as of Nov 14, 2026. Keep the seed data consistent with the Stitch sample data below.
- Design tokens live in `frontend/src/theme.ts`; keep them in sync with the Stitch design system.
- The Expo SDK is new: check https://docs.expo.dev before using an Expo API from memory (see `frontend/AGENTS.md`).

## Working rules

- **All project files are saved in this folder**, even when the session opens in another directory (for example `שיטות מחקר`, which is unrelated).
- If the PRD changes, update `Covered-AI-PRD.md`, then check whether `Covered-AI-Stitch-Screens.md` and the Stitch screens need updating too.
- Every screen change in Stitch gets recorded in the status table of `Covered-AI-Stitch-Screens.md`.
- The user writes in Hebrew, so reply in Hebrew. Project documents stay in English.
- Commit and push only on request. The repository is public, so don't commit secrets or private details beyond the authors' names.

## MVP scope (don't add beyond it without approval)

- Fast ingestion: camera, upload (PDF/JPG/PNG) or manual entry, then an editable verification card.
- Expiration reminders 30 days and 7 days before expiry.
- AI assistant: a coverage verdict plus a claim letter with **copy to clipboard only**. Phase 1 has no email sending, mailbox integration or PDF export.
- A mandatory legal disclaimer: the app is informational only, not legal advice, and claim letters and verdicts are drafts.
- Accessibility: a menu on every screen and an accessibility statement (Screen 7), working toward IS 5568 (WCAG AA). Do not claim full compliance. Check new or changed screens against `ACCESSIBILITY.md`.

## Stitch

- Project: `3613266149126041490` — https://stitch.withgoogle.com/projects/3613266149126041490
- Design system "Covered AI": `assets/3490380447981590931`. Primary `#2F5D50` (sage), canvas `#F7F7F5`, Manrope for headlines, Inter for body text, 12px radius, pill-shaped buttons and badges, light mode, mobile.
- Status badges: Active is green, ≤30 days is amber, ≤7 days or expired is muted red, archived is gray.
- **Keep sample data consistent across all screens.** The demo item is the Dyson V15 Detect: Model SV47, Serial D15-8X2K-4471, bought at Electronics Hub on Dec 2, 2024, 24-month warranty ending Dec 2, 2026, 18 days left. Other items: MacBook Air M3 (5 days left), Nespresso Vertuo (26 days), Samsung Refrigerator, Bosch Cordless Drill (Active), LG OLED TV (Expired).

### Technical notes for the Stitch MCP

- Screenshot and HTML `downloadUrl` values need authentication (they return 401). Use `download_file` with the file's `name` instead.
- `download_file` returns an image as base64 inside JSON and is usually too large to show inline, so decode it with PowerShell (`[Convert]::FromBase64String`). Python isn't installed on this machine.
- `generate_screen_from_text` can time out but still finish. Don't retry; run `list_screens` first.
- `edit_screens` applies DOM edits, but the saved HTML and screenshot may not update right away. Ask the user to confirm the change in the Stitch editor.
