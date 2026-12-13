// Design tokens from the "Covered AI" Stitch design system.
export const colors = {
  primary: '#2F5D50',
  primaryDark: '#244A40',
  canvas: '#F7F7F5',
  card: '#FFFFFF',
  text: '#1F2A27',
  muted: '#6B7571',
  border: '#E4E6E2',
  scrim: 'rgba(20, 28, 25, 0.45)',
  badge: {
    active: { bg: '#E3EFE9', fg: '#2F5D50' },
    soon: { bg: '#FBEFD5', fg: '#8A5A00' },
    urgent: { bg: '#F6E1DF', fg: '#9B3B34' },
    expired: { bg: '#F6E1DF', fg: '#9B3B34' },
    archived: { bg: '#ECECEA', fg: '#6B7571' },
  },
} as const;

export const fonts = {
  headline: 'Manrope_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
} as const;

export const radius = { card: 12, pill: 999 } as const;

export const shadow = {
  shadowColor: '#1F2A27',
  shadowOpacity: 0.07,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;
