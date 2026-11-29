# Covered AI — Accessibility Feature Spec

**Authors:** Shira Rahamim, Bar Zuckermann, Noa Roash
**Status:** Proposed · to be designed in Stitch
**Prototype:** [`prototype/accessibility-widget.html`](prototype/accessibility-widget.html) (open in a browser)

---

## 1. Why

Israeli law requires apps and websites that serve the public in Israel to be accessible to people with disabilities (Equal Rights for Persons with Disabilities Law and its Accessibility of Services regulations). Key points from the Kol Zchut summary ([source](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות)):

- **Smartphone and tablet apps are covered.** The only app exemption is when an identical, accessible, mobile-adapted website exists. That doesn't apply to Covered AI.
- **Standard:** Israeli Standard **IS 5568**, which adopts the international web accessibility guidelines (WCAG). We target **WCAG 2.0 level AA**, which is the level the Israeli regulations require.
- **All content types** must be accessible: text, documents, images and video.
- The adjustments should serve as many disabilities as possible: blindness and low vision, hearing loss, cognitive disabilities and motor disabilities. Examples: image descriptions for blind users, keyboard support for users with motor disabilities, and captions for users with hearing loss.
- An **accessibility statement** must be published (see §5).
- **Enforcement:** a body that gets notice has 60 days to fix. After that, the risks are a criminal fine of about ₪150,000, civil damages of up to ₪50,000 without proof of harm, an accessibility order from the Commission for Equal Rights of Persons with Disabilities (₪7,500 per day if breached, double for a company), and class actions.

> **Important:** the accessibility menu is an *addition*, not a replacement. An overlay menu alone doesn't make an app compliant. The screens themselves must meet IS 5568 (see §4).

## 2. The accessibility button (global component)

| Property | Spec |
|---|---|
| Where | **Every screen** (0–6), fixed in the **bottom-left corner**, 16px from the edge, just above the bottom nav bar. Mirrors to bottom-right in RTL. It stays clear of the centered **+** button. |
| Look | 48×48px circle (meets the 44px minimum touch target), primary `#2F5D50` fill, white universal-access line icon, soft shadow, 2px white ring so it stays visible on any background. |
| Over sheets and drawers | Stays visible above the scrim on Screen 2 (ingestion sheet) and Screen 5 (reminders drawer). |
| Label | Screen reader label: "Accessibility options". Announces "expanded / collapsed". |
| Active state | A small dot on the button when any adjustment is on, so users know the view is customized. |
| Also reachable from | Settings → Accessibility (same options), for users who prefer not to use a floating button. |

## 3. The accessibility menu

Tapping the button opens a **bottom sheet** titled "Accessibility". It traps focus while open, closes with ✕, a tap on the scrim, the Escape key or the system back gesture, and returns focus to the button.

| # | Adjustment | Control | Who it helps | What it does |
|---|---|---|---|---|
| 1 | **Text size** | − / + stepper (100% → 200%, steps of 25%) | Low vision | Scales all text, without loss of content or function, up to 200% (WCAG 1.4.4). |
| 2 | **High contrast** | Toggle | Low vision, color blindness | Black text on white, dark sage borders, and status badges with text labels plus an icon so meaning never depends on color alone (WCAG 1.4.1, 1.4.3). |
| 3 | **Grayscale** | Toggle | Color sensitivity, cognitive | Removes color from the interface. |
| 4 | **Highlight links and buttons** | Toggle | Low vision, cognitive | Underlines links and outlines every tappable element. |
| 5 | **Readable font** | Toggle | Dyslexia, cognitive | Switches Manrope/Inter to a plain, highly legible sans-serif with wider letter forms. |
| 6 | **Text spacing** | Toggle | Dyslexia, low vision | Line height 1.5×, paragraph spacing 2×, letter spacing 0.12em (WCAG 1.4.12 values). |
| 7 | **Stop animations** | Toggle | Vestibular, ADHD, epilepsy | Turns off sheet slide-ins, progress-bar animation and the scan shimmer. On by default when the OS "Reduce motion" setting is on. |
| 8 | **Strong focus indicator** | Toggle | Keyboard, switch control and motor disabilities | A thick, high-contrast outline around the focused element. |
| 9 | **Reset all** | Button | Everyone | Restores the defaults. |
| — | **Accessibility statement** | Link | Everyone | Opens the statement (§5). |
| — | **Report an accessibility problem** | Link | Everyone | Opens a short form or email to the accessibility coordinator. |

**Behavior**

- Changes apply instantly across the whole app, with no reload.
- Settings are saved on the device and kept between sessions.
- The menu also respects the OS settings: Dynamic Type / font size, Bold text, Increase contrast and Reduce motion.

## 4. Built-in accessibility requirements (every screen)

These don't depend on the menu. Each screen must meet them to comply with IS 5568 / WCAG 2.0 AA.

| Area | Requirement | Covered AI examples |
|---|---|---|
| Screen readers (VoiceOver / TalkBack) | Every control has a meaningful label, role and state. Logical reading order. | "Notification bell, 2 unread"; status badges read "Dyson V15, expires in 18 days". |
| Images | Text alternatives for meaningful images; decorative images are hidden. | Product photos are described; the receipt image on Screen 3 is announced with its extracted fields. |
| Color contrast | ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI parts. | Check the amber "≤30 days" badge and the gray "Archived" badge, which are at risk. |
| Color isn't the only signal | Status uses text and an icon, not only color. | "18 days left" text is already on the badges; keep it. |
| Touch targets | ≥ 44×44px. | Small links such as "Retake photo" and "Edit draft". |
| Keyboard / switch access | Everything works with an external keyboard or switch control, with a visible focus. | Sheets and drawers trap and restore focus. |
| Forms | Visible labels, clear error messages, no time limits. | Screen 3 verification fields; the Screen 0 checkbox. |
| Video | Pre-recorded video needs captions. | No video in the MVP. If an onboarding video is added, it needs captions. |
| Documents | Uploaded receipts are the user's own content. Documents *we* publish (terms, statement) must be accessible. | Terms of Use and the accessibility statement as accessible text, not image PDFs. |

## 5. Accessibility statement

Linked from the menu, Settings and the onboarding screen (Screen 0). It must include:

1. How the app was made accessible (standard and level: IS 5568, WCAG 2.0 AA) and what the accessibility menu offers.
2. How to use the accessibility features.
3. Any parts that aren't accessible yet, and alternative ways to get the same service or information.
4. Contact details for the accessibility coordinator, for reporting problems.
5. The date of the last accessibility review.

## 6. Out of scope for this change

- Changes to the Stitch screens themselves. The button and menu still need to be added to screens 0–6 in Stitch, and then the status table in `Covered-AI-Stitch-Screens.md` updated.
- A real accessibility audit by a certified accessibility consultant, which is recommended before launch.

*This spec summarizes public information and is not legal advice.*
