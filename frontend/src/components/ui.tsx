import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, shadow } from '../theme';
import { formatDate, statusLabel, statusOf, WarrantyItem } from '../lib/warranty';
import { t, useLang } from '../i18n';

export function StatusBadge({ item }: { item: WarrantyItem }) {
  const c = colors.badge[statusOf(item)];
  return (
    <View style={[s.badge, { backgroundColor: c.bg }]}>
      <Text style={[s.badgeText, { color: c.fg }]}>{statusLabel(item)}</Text>
    </View>
  );
}

export function ItemCard({ item, onPress }: { item: WarrantyItem; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${statusLabel(item)}`}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
    >
      <View style={{ flex: 1, paddingInlineEnd: 12 }}>
        <Text style={s.cardTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={s.cardSub}>{t('card.purchased', { date: formatDate(item.purchaseDate) })}</Text>
      </View>
      <StatusBadge item={item} />
    </Pressable>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', disabled, icon, style }: ButtonProps) {
  const bg = variant === 'primary' ? colors.primary : 'transparent';
  const fg = variant === 'primary' ? '#FFFFFF' : variant === 'danger' ? colors.badge.expired.fg : colors.primary;
  const border = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.badge.expired.fg : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, borderColor: border },
        disabled && { opacity: 0.4 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginInlineEnd: 8 }} /> : null}
      <Text style={[s.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** Pill button that switches between English and Hebrew. */
export function LanguageToggle({ style }: { style?: StyleProp<ViewStyle> }) {
  const { toggle } = useLang();
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={t('lang.switchLabel')}
      hitSlop={6}
      style={({ pressed }) => [s.langPill, pressed && { opacity: 0.7 }, style]}
    >
      <Ionicons name="globe-outline" size={16} color={colors.primary} />
      <Text style={s.langText}>{t('lang.switchTo')}</Text>
    </Pressable>
  );
}

export function Disclaimer({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.disclaimer, style]}>{text}</Text>;
}

export function IconButton({
  name,
  onPress,
  label,
  dot,
}: {
  name: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  label: string;
  dot?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={s.iconButton}>
      <Ionicons name={name} size={22} color={colors.text} />
      {dot ? <View style={s.dot} /> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  badge: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { fontFamily: fonts.semi, fontSize: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    ...shadow,
  },
  cardTitle: { fontFamily: fonts.semi, fontSize: 16, color: colors.text },
  cardSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 3 },
  button: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonText: { fontFamily: fonts.semi, fontSize: 15 },
  disclaimer: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, textAlign: 'center' },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  langText: { fontFamily: fonts.semi, fontSize: 13, color: colors.primary },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.badge.urgent.fg,
  },
});
