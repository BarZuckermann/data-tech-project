import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The adjustments of the accessibility menu. They work through CSS, so they apply to every screen
// at once without a reload: the theme's colors and fonts are CSS variables on the web (theme.ts),
// and the rest are classes on <html>. On iOS and Android the phone's own settings do this job, so
// the button is not shown there. The choices stay on the device.

export const TEXT_SIZES = [100, 125, 150, 175, 200] as const;

export type Adjustments = {
  textSize: number;
  contrast: boolean;
  gray: boolean;
  links: boolean;
  font: boolean;
  spacing: boolean;
  still: boolean;
  focus: boolean;
};
export type Toggle = Exclude<keyof Adjustments, 'textSize'>;
export const TOGGLES: Toggle[] = ['contrast', 'gray', 'links', 'font', 'spacing', 'still', 'focus'];

const KEY = 'coveredai.accessibility.v1';
const web = Platform.OS === 'web' && typeof document !== 'undefined';

/** The defaults follow the device's "reduce motion" setting. */
const defaults = (): Adjustments => ({
  textSize: 100,
  contrast: false,
  gray: false,
  links: false,
  font: false,
  spacing: false,
  still: web && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  focus: false,
});

const CSS = `
html.a11y-contrast {
  --c-primary: #0B3B2E; --c-primary-dark: #062A20; --c-canvas: #FFFFFF; --c-text: #000000; --c-muted: #2B2B2B; --c-border: #000000;
  --c-active-bg: #FFFFFF; --c-active-fg: #0B3B2E; --c-soon-bg: #FFFFFF; --c-soon-fg: #5C3A00;
  --c-urgent-bg: #FFFFFF; --c-urgent-fg: #7A0F0A; --c-archived-bg: #FFFFFF; --c-archived-fg: #2B2B2B;
}
html.a11y-contrast ::placeholder { color: #444444 !important; opacity: 1 !important; }
html.a11y-contrast :is([role="button"], [role="checkbox"], [role="tab"], button) { outline: 1px solid #000000; }
html.a11y-gray { filter: grayscale(1); }
html.a11y-links :is([role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="switch"], a, button) { outline: 2px solid var(--c-primary, #2F5D50); outline-offset: 2px; }
html.a11y-links :is([role="button"], [role="link"], [role="tab"], a, button) [dir="auto"]:not([style*="ionicons" i]) { text-decoration: underline !important; }
html.a11y-font { --f-headline: Arial, sans-serif; --f-body: Arial, sans-serif; --f-medium: Arial, sans-serif; --f-semi: Arial, sans-serif; }
html.a11y-spacing :is([dir="auto"], input, textarea) { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.6 !important; }
html.a11y-still *, html.a11y-still *::before, html.a11y-still *::after { animation-duration: 0.001ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition: none !important; }
html.a11y-focus :focus-visible { outline: 4px solid #0B57D0 !important; outline-offset: 2px !important; box-shadow: 0 0 0 2px #FFFFFF !important; }
`;

let current = defaults();
const listeners = new Set<() => void>();

function apply() {
  if (!web) return;
  if (!document.getElementById('a11y-styles')) {
    const style = document.createElement('style');
    style.id = 'a11y-styles';
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  for (const name of TOGGLES) document.documentElement.classList.toggle(`a11y-${name}`, current[name]);
  // Like the browser's own zoom: the layout reflows to the width that is left.
  document.body.style.setProperty('zoom', current.textSize === 100 ? '' : String(current.textSize / 100));
}

function update(next: Adjustments) {
  current = next;
  apply();
  listeners.forEach((l) => l());
}

if (web) {
  apply();
  AsyncStorage.getItem(KEY)
    .then((saved) => {
      if (!saved) return;
      const v = JSON.parse(saved) as Partial<Adjustments>;
      const next = defaults();
      if (TEXT_SIZES.some((size) => size === v.textSize)) next.textSize = v.textSize!;
      for (const name of TOGGLES) if (typeof v[name] === 'boolean') next[name] = v[name];
      update(next);
    })
    .catch(() => {});
}

export function setAdjustments(change: Partial<Adjustments>) {
  update({ ...current, ...change });
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
}

export function resetAdjustments() {
  update(defaults());
  AsyncStorage.removeItem(KEY).catch(() => {});
}

export function useAdjustments(): Adjustments {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
}

export const isAdjusted = (a: Adjustments) => a.textSize !== 100 || TOGGLES.some((name) => a[name]);

/** For motion that CSS cannot stop, such as smooth scrolling. */
export const motionAllowed = () => !current.still;
