# Covered AI — Accessibility Requirements (Israeli Law)

**Authors:** Shira Rahamim, Bar Zuckermann, Noa Roash

> Part of the PRD: see [Covered-AI-PRD.md §4](Covered-AI-PRD.md#accessibility-israeli-law-compliance) and the Screen 7 spec in [Covered-AI-Stitch-Screens.md](Covered-AI-Stitch-Screens.md#screen-7--accessibility-statement).
>
> ⚠️ This is a product spec written for a student project, not legal advice. Before a real public launch, check the current official text of the regulations and of IS 5568, or consult an accessibility expert.

---

## 1. Legal basis

| Source | What it requires of Covered AI |
|---|---|
| **Equal Rights for Persons with Disabilities Law, 5758-1998** | A service offered to the public must be accessible to people with disabilities. |
| **Equal Rights for Persons with Disabilities (Accessibility Adjustments for Service) Regulations, 5773-2013, regulation 35** | Internet services must meet the Israeli web accessibility standard at **level AA** (35א). Apps have their own sub-regulation (35ג), a published **accessibility statement** is required (35ה), and exemptions and reduced requirements are listed in 35ו. |
| **Israeli Standard IS 5568** (ת"י 5568) | The Israeli web accessibility standard, based on **WCAG 2.0**. The legal target is **level AA**. Part 2 (2023) covers digital documents. |

**Our target:** WCAG 2.0 level AA in full, as IS 5568 requires. We also follow the WCAG 2.1 AA mobile criteria (orientation, reflow, non-text contrast, target size), which aren't required by the law but matter on a phone.

**Why it applies:** Covered AI is a consumer service offered to the public. Its core users, household managers, include older adults and people with low vision, motor or cognitive disabilities, which are exactly the users who struggle most with faded receipts and fine print.

**Not in scope:** a third-party accessibility overlay or toolbar widget. These do not make an app compliant. Accessibility is built into the native UI and follows the phone's own settings.

---

## 2. Feature requirements

### A. Screen readers (VoiceOver / TalkBack)
- Every control, icon and image has an accessible name. Examples: the bell is "Notifications, 3 unread"; the floating **+** button is "Add an item"; the receipt thumbnail is "Receipt from Electronics Hub, Dec 2, 2024, opens full size".
- **Status badges are announced as text,** for example "Expires in 18 days", never as a color alone.
- A logical reading and focus order on every screen. Bottom sheets and drawers (Screens 2 and 5) trap focus while open and return focus to the button that opened them.
- Dynamic content is announced as a live region: the AI verdict when it arrives, "Copied to clipboard", "Saved to vault" and form errors.
- Headings are marked as headings, so screen-reader users can jump between sections.

### B. Vision: text size, contrast and color
- **Text size:** supports the OS font scaling (Dynamic Type / Font size) up to 200% with no clipped text or lost function. Layouts reflow instead of truncating.
- **Contrast:** at least **4.5:1** for body text and **3:1** for large text, icons, input borders and focus rings.
  - Checked: primary `#2F5D50` on canvas `#F7F7F5` is **6.99:1**, and white on `#2F5D50` is **7.49:1**. Both pass AA.
  - To check: the amber and muted red badge text, placeholder text and disabled-button text.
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
Required by regulation 35ה. It's reachable from **Settings → Accessibility** and from a link on the onboarding screen (Screen 0). The statement includes:
1. The standard and level the app meets (IS 5568, WCAG 2.0 AA).
2. The accessibility features the app offers (sections A–G, briefly).
3. Known limitations and parts that are not yet accessible, with a target date.
4. **Accessibility coordinator contact details:** name, phone and email, plus a feedback form. *Placeholder until a coordinator is assigned; don't commit private details to this public repo.*
5. The date the statement was last updated.

A draft of the statement is in [§4](#4-accessibility-statement-draft).

---

## 3. Acceptance checklist (per screen)

| Screen | Key checks |
|---|---|
| 0 — Legal gate | The checkbox has a label and announces checked/unchecked; the disabled **Get Started** button is announced as "dimmed"; link to the accessibility statement |
| 1 — Dashboard | Badges are read as text; the alert banner is announced; the **+** button has a name; the bottom nav tabs are labeled |
| 2 — Ingestion sheet | Focus moves into the sheet and is trapped there; **Cancel** returns focus to **+**; each option has a full label |
| 3 — Scan verification | Zoom buttons as well as pinch; every field has a visible label; errors are announced; dates can be typed |
| 4 — Item details | The progress bar is announced as "18 days left of 24 months"; **Delete** asks for confirmation |
| 5 — Reminders drawer | Group headings ("Within 7 days") are headings; buttons name the item ("View details, MacBook Air M3") |
| 6 — AI assistant | New messages and the verdict are announced; "Copied" is announced; the input has a label |
| 7 — Accessibility statement | Readable at 200% text size; coordinator contact options can be tapped |

**How we test:** VoiceOver (iOS) and TalkBack (Android) walkthroughs of the user flow, 200% font size, Reduce Motion, a contrast checker on all color pairs, Xcode Accessibility Inspector / Android Accessibility Scanner, and, before launch, a review with at least one user who has a disability.

---

## 4. Accessibility statement (draft)

> **Accessibility Statement — Covered AI**
>
> Covered AI believes everyone should be able to manage their warranties independently. We have made the app accessible in accordance with the Equal Rights for Persons with Disabilities Law, 1998, and the Accessibility Adjustments for Service Regulations, 2013, following Israeli Standard IS 5568 (based on WCAG 2.0) at level AA.
>
> **What we've done**
> - Full support for VoiceOver and TalkBack screen readers
> - Text that scales with your phone's font size, up to 200%
> - High color contrast; warranty status is always shown in text, not by color alone
> - Large touch targets, and alternatives to gestures
> - Respect for the phone's Reduce Motion setting
> - Plain-language AI answers and claim letters as copyable text
>
> **Known limitations**
> - [List any parts that are not yet fully accessible, with a target fix date.]
>
> **Contact our accessibility coordinator**
> If you run into an accessibility problem, or need information in another format, contact us:
> Name: [Accessibility coordinator] · Phone: [ ] · Email: [ ] · or use the feedback form in Settings → Accessibility.
> We aim to respond within [X] business days.
>
> *Last updated: [date]*
