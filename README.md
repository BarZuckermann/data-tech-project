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

## Running the app

The app lives in [`app/`](app/) and is built with [Expo](https://expo.dev) (React Native + TypeScript + Expo Router). Requires Node.js 20+.

```bash
cd app
npm install
neon login               # once per computer (Neon CLI: npm i -g neon@latest)
neon env pull            # writes .env.local with the Neon endpoints (never commit it)
npx expo start --web     # run in the browser
npx expo start           # or scan the QR code with Expo Go on your phone
npx tsc --noEmit         # typecheck
```

Prototype notes:

- **Sign-in required.** After the terms screen, every user signs in or creates an account (email and password) with Neon Auth (Managed Better Auth). The sign-out button is at the top of the home screen.
- **Data in Neon Postgres.** Items are stored in the `warranty_items` table of the Neon project `covered` (`rapid-butterfly-43653498`). The app talks to it through the Neon Data API with the user's sign-in token, and Row Level Security keeps every user to their own items. A new account starts with the sample items. The schema is in `app/db/migrations/`.
- **Hebrew and English.** The language button (top of the terms, sign-in and home screens) switches the whole app, right-to-left in Hebrew. The assistant understands Hebrew and answers, and drafts the claim letter, in Hebrew. Texts live in `app/src/i18n/strings.ts`.
- **No secrets in the app.** The app only reads the public Neon Auth and Data API URLs (`app/app.config.ts`). The database password stays in `.env.local`, which is git-ignored.
- **Mock AI.** The assistant is a keyword-based stand-in (`app/src/lib/mockAI.ts`). Swap `evaluateClaim` for a real service later.
- **No OCR yet.** After a scan or upload, the details are typed in by hand ("Fill with sample data" is available for demos).
- **Demo clock.** "Today" is pinned to Nov 14, 2026 so the sample data matches the Stitch screens (Dyson = 18 days left). Set `USE_DEMO_CLOCK = false` in `app/src/lib/warranty.ts` to use the real date.
- Reminders (30 and 7 days before expiry) are local notifications on iOS/Android; they are skipped on web.

### App structure (`app/`)

| Path | Contents |
|---|---|
| `app/app/` | Screens (Expo Router): `index` legal gate, `sign-in`, `home`, `add` (ingestion sheet), `verify`, `item/[id]`, `reminders`, `assistant/[id]` |
| `app/src/theme.ts` | Design tokens (colors, fonts, radius) from the Stitch design system |
| `app/src/lib/` | `warranty.ts` (dates and status), `mockAI.ts` (verdict and claim letter), `notifications.ts` (reminders) |
| `app/src/store/auth.tsx` | Sign-in state (Neon Auth): sign up, sign in, sign out, session |
| `app/src/store/items.tsx` | Item state, read and written through the Neon Data API |
| `app/src/i18n/` | Translations (English and Hebrew) and the language switch |
| `app/src/lib/neon.ts` | The Neon client (auth + Data API) |
| `app/db/migrations/` | SQL schema: `warranty_items` table and its Row Level Security policy |
| `app/neon.ts` | Neon project services: auth, Data API, storage bucket, realtime |
| `app/src/data/seed.ts` | Sample items, consistent with the Stitch screens |
| `app/src/components/ui.tsx` | Shared UI: badge, item card, buttons, disclaimer |

## Repository contents

| File | Contents |
|---|---|
| [`app/`](app/) | The Expo mobile app (see above) |
| [`Covered-AI-PRD.md`](Covered-AI-PRD.md) | The full PRD |
| [`Covered-AI-Stitch-Screens.md`](Covered-AI-Stitch-Screens.md) | Detailed screen spec and status in Stitch |
| [`stitch-screens/`](stitch-screens/) | Screenshots of all screens |
| [`CLAUDE.md`](CLAUDE.md) | Guidance for Claude Code working in the repo |

## Branches

- `main`: the stable, approved version
- `dev`: day-to-day work, merged into `main` after approval
