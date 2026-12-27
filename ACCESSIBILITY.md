# Covered AI — Accessibility Requirements (Israeli Law)

**Authors:** Shira Rahamim, Bar Zuckermann, Noa Roash

> Part of the PRD: see [Covered-AI-PRD.md §4](Covered-AI-PRD.md#accessibility-israeli-law-compliance) and the Screen 7 spec in [Covered-AI-Stitch-Screens.md](Covered-AI-Stitch-Screens.md#screen-7--accessibility-statement).
>
> Sections 2 and 3 are the requirements we work toward. What was checked, and what is still missing, is in [section 4](#4-status).
>
> ⚠️ This is a product spec written for a student project, not legal advice. Before a real public launch, check the current official text of the regulations and of IS 5568, or consult an accessibility expert.

---

## 1. Legal basis

| Source | What it requires of Covered AI |
|---|---|
| **Equal Rights for Persons with Disabilities Law, 5758-1998** | A service offered to the public must be accessible to people with disabilities. |
| **Equal Rights for Persons with Disabilities (Accessibility Adjustments for Service) Regulations, 5773-2013, regulation 35** | Internet services must meet the Israeli web accessibility standard at **level AA** (35א). Apps have their own sub-regulation (35ג), a published **accessibility statement** is required (35ה), and exemptions and reduced requirements are listed in 35ו. |
| **Israeli Standard IS 5568** (ת"י 5568) | The Israeli web accessibility standard, based on **WCAG 2.0**. The legal target is **level AA**. Part 2 (2023) covers digital documents. |

**Our target:** WCAG 2.0 level AA, as IS 5568 requires. We do not claim to meet it in full yet. We also follow the WCAG 2.1 AA mobile criteria (orientation, reflow, non-text contrast, target size), which aren't required by the law but matter on a phone.

**Why it applies:** Covered AI is a consumer service offered to the public. Its core users, household managers, include older adults and people with low vision, motor or cognitive disabilities, which are exactly the users who struggle most with faded receipts and fine print.

**The accessibility menu:** a button on every screen of the web app opens a menu with text size up to 200%, high contrast, grayscale, highlighted links and buttons, a readable font, text spacing, no animations and a strong focus outline. We built it ourselves (`frontend/src/lib/accessibility.ts`) and use no third-party overlay. A menu alone does not make an app compliant: the screens themselves must also meet the requirements below. On iOS and Android the phone's own settings do this job.

---

## 2. Feature requirements

### A. Screen readers (VoiceOver / TalkBack)
- Every control, icon and image has an accessible name. Examples: the bell is "Notifications, 3 unread"; the floating **+** button is "Add an item"; the receipt thumbnail is "Receipt from Electronics Hub, Dec 2, 2024, opens full size".
- **Status badges are announced as text,** for example "Expires in 18 days", never as a color alone.
- A logical reading and focus order on every screen. Bottom sheets and drawers (Screens 2 and 5) trap focus while open and return focus to the button that opened them.
- Dynamic content is announced as a live region: the AI verdict when it arrives, "Copied to clipboard", "Saved to vault" and form errors.
- Headings are marked as headings, so screen-reader users can jump between sections.

### B. Vision: text size, contrast and color
- **Text size:** supports text up to 200%, from the accessibility menu on the web and from the OS font size on phones, with no clipped text or lost function. Layouts reflow instead of truncating.
- **Contrast:** at least **4.5:1** for body text and **3:1** for large text, icons, input borders and focus rings.
  - Checked: primary `#2F5D50` on canvas `#F7F7F5` is **6.99:1**, and white on `#2F5D50` is **7.49:1**. Both pass AA.
  - Badge text: amber is **5.2:1** and red is **5.46:1**. Both pass AA.
  - Example text inside empty fields does not pass yet (see section 4).
- **Not color alone:** every warranty status pairs color with text and an icon (✓ Active · ⏳ ≤30 days · ⚠ ≤7 days · ✕ Expired · 🗄 Archived).
- Works in both portrait and landscape.

### C. Motor: touch and input
- Touch targets are at least **44×44 pt** (iOS) / **48×48 dp** (Android), with space between adjacent targets.
- No action depends on a complex gesture alone. Receipt pinch-to-zoom (Screen 3) also has **+ / −** buttons, and swipe-to-archive has a button alternative.
- Supports a hardware keyboard and switch control, with a clearly visible focus indicator.
- No time limits on forms or on the verification card.

### D. Cognition and plain language
- Plain, short wording in the UI and in AI answers. The AI assistant must explain its verdict in everyday language, with no legal jargon.
- Consistent navigation and labels across screens.
- Forms (Screens 3 and manual entry) have visible labels, not only placeholders. Errors say what went wrong and how to fix it, and are announced. Date fields accept typed input, not just a scroll picker.
- Respects the OS **Reduce Motion** setting: the bottom sheet and drawer appear without animation.

### E. Language and direction
- The UI language is declared to the screen reader, so it reads with the right voice.
- For a Hebrew release: full right-to-left layout and mirrored directional icons.

### F. Notifications (expiration reminders)
- Push notifications put the full message in text ("Dyson V15 warranty ends in 7 days"), so they can be read aloud without opening the app.

### G. Documents the app produces
- The claim letter is real, selectable text that screen readers can read, and **Copy to clipboard** copies plain text. Phase 1 has no PDF export, so IS 5568 Part 2 (digital documents) does not apply yet. It will apply if PDF export is added later.
- Receipt images come with the extracted text (product, store, date), so the information isn't locked inside an image.

### H. Accessibility statement (Screen 7)
Required by regulation 35ה. It's reachable from the accessibility menu, which is on every screen, including the onboarding screen (Screen 0). The statement should include:
1. The standard and level the app works toward (IS 5568, WCAG 2.0 AA), and whether it was checked.
2. The accessibility features the app offers (sections A–G, briefly).
3. Known limitations and parts that are not yet accessible, with a target date.
4. **Accessibility coordinator contact details:** name, phone and email, plus a feedback form. *Placeholder until a coordinator is assigned; don't commit private details to this public repo.*
5. The date the statement was last updated.

The statement is described in [section 5](#5-accessibility-statement).

---

## 3. Acceptance checklist (per screen)

| Screen | Key checks |
|---|---|
| 0 — Legal gate | The checkbox has a label and announces checked/unchecked; the disabled **Get Started** button is announced as "dimmed"; the accessibility menu, with its link to the statement, is available |
| 1 — Dashboard | Badges are read as text; the alert banner is announced; the **+** button has a name; the bottom nav tabs are labeled |
| 2 — Ingestion sheet | Focus moves into the sheet and is trapped there; **Cancel** returns focus to **+**; each option has a full label |
| 3 — Scan verification | Zoom buttons as well as pinch; every field has a visible label; errors are announced; dates can be typed |
| 4 — Item details | The progress bar is announced as "18 days left of 24 months"; **Delete** asks for confirmation |
| 5 — Reminders drawer | Group headings ("Within 7 days") are headings; buttons name the item ("View details, MacBook Air M3") |
| 6 — AI assistant | New messages and the verdict are announced; "Copied" is announced; the input has a label |
| 7 — Accessibility statement | Readable at 200% text size; coordinator contact options can be tapped |

**Full test plan:** axe on every screen, VoiceOver (iOS) and TalkBack (Android) walkthroughs of the user flow, 200% font size, Reduce Motion, a contrast checker on all color pairs, Xcode Accessibility Inspector / Android Accessibility Scanner, and, before launch, a review with at least one user who has a disability.

---

## 4. Status

Checked on December 27, 2026, on the web app, in Chrome at phone width (390×844), in Hebrew.

**How:** the automated tool [axe](https://github.com/dequelabs/axe-core) with its WCAG A and AA rules, on eight screens (dashboard, item details, assistant, reminders, item form, account, statement and the accessibility menu), at 100% and 200% text and in high contrast. The menu was also checked with a keyboard.

| Found | Fix |
|---|---|
| Gray text was slightly too light: 4.44:1 on the canvas and 4.03:1 on gray labels, below 4.5:1 | Darker gray, `#5F6965`: 5.3:1 and 4.8:1 |
| Screen readers were not told which option is chosen (sorting, product type, terms checkbox, sign-in tabs) | The state is now announced |
| At 200% text, the search box ran out of its frame | The box now shrinks to fit |
| The background behind the accessibility menu had a label it should not have | Hidden from screen readers; the menu has its own Close button |

The fixes are in the pull request `fix/accessibility-audit`. After them, axe found no problems on these screens.

**This does not mean the app meets the standard.** Automated tools find only some of the problems. Still open:
- A walkthrough with VoiceOver, TalkBack or another screen reader.
- A check on real phones, and of the app in English.
- Example text inside empty fields is light: 2.32:1 on white.
- Warranty badges show text and color, but no icon yet.
- Receipt photos have no text description.
- A review by an accessibility expert, and by a user who has a disability.
- An accessibility coordinator with contact details, as the regulations ask. Until then, problems are reported on GitHub.

---

## 5. Accessibility statement

The statement is a screen in the app (`frontend/app/accessibility.tsx`), in Hebrew and English. Its text is in `frontend/src/i18n/strings.ts` (the keys that start with `a11y.`). It is not copied here, so there is one version to keep up to date.

It must stay true: it says what the app offers and what is missing, and does not claim full compliance. Update it, and section 4 above, whenever something is fixed or found.
