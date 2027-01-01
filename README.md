# Covered AI 🛡️

**A smart warranty vault for the household.** Covered AI turns paper receipts and dense warranty booklets into a digital vault. It tracks when each warranty expires, and when something breaks, its AI assistant tells you in plain language whether the problem is covered and drafts the claim letter for you.

> Student project, Data & Technology course.
> **Team:** Shira Rahamim · Bar Zuckermann · Noa Roash

---

## The problem

- Thermal receipts fade within months, and paper invoices get lost in drawers.
- Warranty terms are long and hard to read, so nobody reads them when an appliance breaks.
- In a survey of **30 people, 70%** had trouble finding a receipt or lost warranty coverage because they missed the expiration date. **87%** want to stop keeping paper altogether.

**Target user:** the *Household Manager*, the family member in charge of buying and maintaining dozens of appliances, electronics and tools.

## What the MVP does

| Feature | Description |
|---|---|
| 📷 **Fast ingestion** | Take a photo of a receipt or upload a PDF/JPG. Extraction fills in the product, brand, purchase date and warranty length, and you confirm them on an editable card. |
| 🔔 **Expiration reminders** | Push notifications **30 days** and **7 days** before a warranty expires. |
| 🤖 **AI assistant and claim letters** | Describe the problem in your own words. The assistant gives a coverage verdict and drafts a formal claim letter you can copy with one tap. |
| ♿ **Accessibility** | A menu on every screen: text up to 200%, high contrast, readable font and more, plus an accessibility statement. We work toward IS 5568 (WCAG AA) and do not claim full compliance. See [ACCESSIBILITY.md](ACCESSIBILITY.md). |

> ⚖️ Covered AI is informational only and does not provide legal advice. Verdicts and claim letters are drafts, and dealing with stores and repair centers stays the user's responsibility.

## Screens

Designed in [Google Stitch](https://stitch.withgoogle.com/projects/3613266149126041490) (mobile).

| 0 · Onboarding | 1 · Home | 2 · Add item | 3 · Scan verification |
|---|---|---|---|
| <img src="stitch-screens/0-legal-gate.png" width="180"/> | <img src="stitch-screens/1-home-dashboard.png" width="180"/> | <img src="stitch-screens/2-ingestion-sheet.png" width="180"/> | <img src="stitch-screens/3-scan-verify.png" width="180"/> |

| 4 · Item details | 5 · Reminders | 6 · AI assistant |
|---|---|---|
| <img src="stitch-screens/4-product-detail.png" width="180"/> | <img src="stitch-screens/5-reminders-drawer.png" width="180"/> | <img src="stitch-screens/6-ai-assistant.png" width="180"/> |

### User flow

```
Onboarding ──accept──▶ Home
Home ── + ──▶ Add item ── scan/upload ──▶ Verify ── save ──▶ Home
Home ── tap item ──▶ Item details ── Ask AI ──▶ AI assistant
Home ── 🔔 ──▶ Reminders ── View details ──▶ Item details
                         └─ Check coverage ──▶ AI assistant
```

## Design language

- Minimalist and calm, with progressive disclosure: show only what's needed and reveal details on tap.
- **Primary color:** `#2F5D50` (deep sage) · **canvas:** `#F7F7F5`
- **Fonts:** Manrope for headlines, Inter for body text · 12px radius, pill-shaped buttons
- **Status badges:** 🟢 Active · 🟠 ≤30 days · 🔴 ≤7 days or expired · ⚪ Archived

## Success metrics

| Area | Target |
|---|---|
| Activation | 85% add an item in the first week; 5+ items per household within 30 days |
| Resolution | 80%+ clear AI verdicts, with a claim letter generated for each failure |
| Expiration rescue | 100% of reminders delivered; 0% warranties lost by accident |

## Architecture

```
frontend/  Expo app (web build)  ──HTTPS + sign-in token──▶  backend/  Node API  ──▶  Neon Postgres
     └──────────── sign in / sign up ──────────▶  Neon Auth (Managed Better Auth)
```

| Folder | What it is | Runs on |
|---|---|---|
| [`frontend/`](frontend/) | The Expo app (React Native + TypeScript + Expo Router), built for the web | Railway service `frontend` |
| [`backend/`](backend/) | Node API (Hono + TypeScript): items per user, the warranty assistant, database migrations | Railway service `backend` |

- **Sign-in:** the app signs users in with Neon Auth and sends the user's short-lived JWT to the backend. The backend checks it against Neon Auth's public keys and serves only that user's items.
- **Database:** Neon project `covered` (`rapid-butterfly-43653498`). Each environment has its own Neon branch: `production` and `dev`.
- **Migrations:** `backend/db/migrations/*.sql`, applied in order by `npm run migrate`, and automatically before the server starts on every deploy.
- **No secrets in the app or the repo.** The backend reads `DATABASE_URL` (and `GEMINI_API_KEY` for receipt scanning) from Railway (or `.env.local` locally, git-ignored) and derives the Neon Auth address from it. The app only knows the backend's URL (`EXPO_PUBLIC_API_URL`).

## Environments (Railway)

| Railway environment | Git branch | Neon branch | Services |
|---|---|---|---|
| `production` | `main` | `production` | `frontend`, `backend` |
| `dev` | `dev` | `dev` | `frontend`, `backend` |

A merge into `dev` deploys the dev environment; a merge into `main` deploys production. Each service builds from its own folder (Railway root directory `/frontend` or `/backend`).

| Service | Build | Start | Variables |
|---|---|---|---|
| `backend` | `npm run build` | `npm start` (migrate, then serve) | `DATABASE_URL` (Neon branch, pooled), `ALLOWED_ORIGINS=https://${{frontend.RAILWAY_PUBLIC_DOMAIN}}`, `GEMINI_API_KEY` (secret), optional `GEMINI_MODEL` (default `gemini-flash-lite-latest`) |
| `frontend` | `npm run build` (`expo export --platform web`) | `npm start` (static server) | `EXPO_PUBLIC_API_URL=https://${{backend.RAILWAY_PUBLIC_DOMAIN}}` |

Each frontend URL must also be a trusted domain in Neon Auth for its branch: `neon neon-auth domain add https://<frontend-domain> --branch <production|dev>`.

## Running locally

Requires Node.js 22+, the Neon CLI (`npm i -g neon@latest`) and access to the Neon project.

```bash
# 1. Backend (port 3000), on the Neon dev branch
cd backend
npm install
neon login
neon init -y --agent claude-code --org-id org-small-mud-51348834 --project-id rapid-butterfly-43653498
neon checkout dev          # writes .env.local for the dev branch (never commit it)
npm run build && npm run migrate
npm run dev

# 2. Frontend (another terminal), talks to http://localhost:3000
cd frontend
npm install
npx expo start --web
```

**Tests:** `npm test` in `backend/` checks the assistant's keyword answers and the claim letter, in Hebrew and English. It needs no database or keys.

### API

| Method | Path | |
|---|---|---|
| `GET` | `/health` | Railway health check. Does not query the database, so Neon can sleep |
| `GET` | `/api/config` | Public: the Neon Auth URL for this environment |
| `GET` | `/api/items` | The user's items (a new account gets the sample items once) |
| `GET` / `PATCH` | `/api/settings` | Reminder emails on or off, and their language |
| `POST` | `/api/items` | Add an item |
| `PATCH` | `/api/items/:id` | Update an item (any subset of fields) |
| `DELETE` | `/api/items/:id` | Delete an item, with its chat |
| `GET` | `/api/items/:id/messages` | The item's saved assistant chat (latest 100 messages), with each message's conversation and fault |
| `POST` | `/api/items/:id/messages` | `{ text, result, conversation }` → save a question and its answer |
| `PATCH` | `/api/items/:id/messages/:messageId` | `{ mentionRepeat }` → whether the letter mentions the earlier fault |
| `DELETE` | `/api/account` | Delete the signed-in user and all of their data |
| `POST` | `/api/assistant` | `{ itemId, description, lang, today }` → coverage verdict and claim letter |
| `POST` | `/api/scan` | `{ image, mimeType? }` (base64 or data URL) → `{ productName, brand, purchaseDate, warrantyMonths, store, price }` read by Gemini; `null` where not found |

Every `/api/items`, `/api/assistant` and `/api/scan` call needs `Authorization: Bearer <Neon Auth JWT>`.

### Prototype notes

- **Accessibility.** The button on the left edge of every screen opens a menu: text size, high contrast, grayscale, highlighted links, readable font, text spacing, no animations and a strong focus outline (`frontend/src/lib/accessibility.ts`). Use the theme's `colors` and `fonts` in new screens so the menu works there too. The statement is in `frontend/app/accessibility.tsx`. Web only: phones have their own settings.
- **Hebrew and English.** The language button at the top of every screen switches the whole app, right-to-left in Hebrew, and keeps what the user has typed. The assistant understands both languages and answers in the one chosen in the app. Texts live in `frontend/src/i18n/strings.ts`.
- **Assistant.** Gemini judges each problem and explains why (`backend/src/gemini.ts`, same `GEMINI_API_KEY` as receipt scanning). It gets the product name, the brand and the current conversation, not the user's details. Without a key, or if Gemini fails, keyword matching answers instead (`evaluateClaim` in `backend/src/assistant.ts`). The app's own code writes the letter. Quick-reply buttons send common faults in one tap, and each item's chat is saved in Neon and loaded again. The chat is split into one conversation per fault: a new one starts after 30 quiet days or with the "New issue" button. From the second fault on, the assistant asks whether the claim letter should mention the earlier one.
- **Receipt scanning.** After a photo or upload (JPG, PNG or PDF), the verify screen sends it to `POST /api/scan`, which reads it with Gemini and pre-fills the form. The user checks every field before saving; if the scan fails, the details are typed in by hand ("Fill with sample data" is available for demos). When the receipt states no warranty period, a dialog offers the 12-month default, typing it in, or leaving it empty for now.
- **Add-item form.** Clear errors for an empty name or brand, a bad or future purchase date, and a missing warranty. Product-type chips (phone, computer, TV, large or small appliance, other) suggest a warranty length.
- **Real date.** "Today" is the date on the user's device (`today()` in `frontend/src/lib/warranty.ts`), refreshed whenever the app is opened or returned to. The sample items have fixed dates, so their days left differ from the Stitch screens, which show Nov 14, 2026.
- **Sounds and banners.** Short sounds when an item is added, when warranties end soon (once a day, with a banner) and in the chat. A switch in "My account" turns them all off, and the speaker in the chat mutes only the chat (`frontend/src/lib/sounds.ts`). Browsers block sounds until the first tap on the page.
- Reminders (30 and 7 days before expiry) are local notifications on iOS/Android; they are skipped on web. Users can also turn on **reminder emails** on the Reminders screen (`backend/src/reminders.ts`, sent with Brevo at 9:00 and 17:00 Israel time). They need `BREVO_API_KEY` and `REMINDER_FROM_EMAIL` (a sender verified in Brevo) on the backend in Railway; without them the switch is hidden and nothing is sent.

### Code map

| Path | Contents |
|---|---|
| `frontend/app/` | Screens (Expo Router): `index` legal gate, `sign-in`, `home`, `add`, `verify`, `item/[id]`, `reminders`, `assistant/[id]` |
| `frontend/src/lib/api.ts` | Calls the backend with the user's token |
| `frontend/src/lib/scan.ts` | Sends a receipt to `/api/scan` |
| `frontend/src/lib/neon.ts` | The Neon Auth client (its URL comes from the backend) |
| `frontend/src/store/` | `auth.tsx` (sign-in state), `items.tsx` (items, via the backend) |
| `frontend/src/i18n/` | Translations and the language switch |
| `frontend/src/theme.ts`, `src/components/ui.tsx` | Design tokens and shared UI |
| `backend/src/server.ts` | The API: routes, CORS, health check |
| `backend/src/items.ts` · `messages.ts` · `assistant.ts` · `scan.ts` · `auth.ts` | Items per user · saved chats · the assistant · receipt scanning with Gemini · JWT check |
| `backend/src/migrate.ts`, `backend/db/migrations/` | Migration runner and the SQL schema |
| `backend/neon.ts` | Neon project services (auth, Data API, storage, realtime) |

## Repository contents

| File | Contents |
|---|---|
| [`frontend/`](frontend/) | The Expo app (see Architecture) |
| [`backend/`](backend/) | The Node API and database migrations |
| [`Covered-AI-PRD.md`](Covered-AI-PRD.md) | The full PRD |
| [`Covered-AI-Stitch-Screens.md`](Covered-AI-Stitch-Screens.md) | Detailed screen spec and status in Stitch |
| [`ACCESSIBILITY.md`](ACCESSIBILITY.md) | Accessibility requirements under Israeli law, per-screen checklist, and what was checked and is still missing |
| [`stitch-screens/`](stitch-screens/) | Screenshots of all screens |
| [`CLAUDE.md`](CLAUDE.md) | Guidance for Claude Code working in the repo |

## Branches

- `main`: the stable, approved version. Deploys to Railway `production`.
- `dev`: day-to-day work, merged into `main` after approval. Deploys to Railway `dev`.
- `feature/<name>`: one branch per feature, from `dev`. Open a Pull Request into `dev` and ask a teammate to review it.
