import { Platform } from 'react-native';

// Design tokens from the "Covered AI" Stitch design system.
// On the web each color is a CSS variable with the color as its default, so the accessibility menu
// can switch the whole app to high contrast (lib/accessibility.ts).
const color = (name: string, value: string) => (Platform.OS === 'web' ? `var(--c-${name}, ${value})` : value);

export const colors = {
  primary: color('primary', '#2F5D50'),
  primaryDark: color('primary-dark', '#244A40'),
  canvas: color('canvas', '#F7F7F5'),
  card: '#FFFFFF',
  text: color('text', '#1F2A27'),
  muted: color('muted', '#6B7571'),
  border: color('border', '#E4E6E2'),
  scrim: 'rgba(20, 28, 25, 0.45)',
  badge: {
    active: { bg: color('active-bg', '#E3EFE9'), fg: color('active-fg', '#2F5D50') },
    soon: { bg: color('soon-bg', '#FBEFD5'), fg: color('soon-fg', '#8A5A00') },
    urgent: { bg: color('urgent-bg', '#F6E1DF'), fg: color('urgent-fg', '#9B3B34') },
    expired: { bg: color('urgent-bg', '#F6E1DF'), fg: color('urgent-fg', '#9B3B34') },
    archived: { bg: color('archived-bg', '#ECECEA'), fg: color('archived-fg', '#6B7571') },
  },
} as const;

// Manrope and Inter have no Hebrew letters. On the web, each family is followed by the
// matching weight of Heebo (a Hebrew typeface designed to sit next to Inter), so the
// browser draws Latin text in Inter/Manrope and Hebrew text in Heebo, letter by letter.
// On iOS and Android, Hebrew falls back to the system Hebrew font.
// The CSS variable lets the accessibility menu switch to a plain font.
const withHebrew = (name: string, latin: string, hebrew: string) =>
  Platform.OS === 'web' ? `var(--f-${name}, ${latin}, ${hebrew}, system-ui, sans-serif)` : latin;

export const fonts = {
  headline: withHebrew('headline', 'Manrope_700Bold', 'Heebo_700Bold'),
  body: withHebrew('body', 'Inter_400Regular', 'Heebo_400Regular'),
  medium: withHebrew('medium', 'Inter_500Medium', 'Heebo_500Medium'),
  semi: withHebrew('semi', 'Inter_600SemiBold', 'Heebo_600SemiBold'),
} as const;

export const radius = { card: 12, pill: 999 } as const;

export const shadow = {
  shadowColor: '#1F2A27',
  shadowOpacity: 0.07,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;
