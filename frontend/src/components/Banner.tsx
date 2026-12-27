import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StringKey, t, useLang } from '../i18n';
import { colors, fonts, radius, shadow } from '../theme';

type Banner = {
  text: StringKey;
  params?: Record<string, string | number>;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'success' | 'warning';
  onPress?: () => void;
};

const VISIBLE_MS = 5000;
const Ctx = createContext<(banner: Banner) => void>(() => {});

/** Shows a short message at the top of the screen, over whatever screen is open. */
export const useBanner = () => useContext(Ctx);

export function BannerProvider({ children }: { children: React.ReactNode }) {
  useLang(); // re-render in the new language when it changes
  const [banner, setBanner] = useState<(Banner & { id: number }) | null>(null);
  const show = useCallback((next: Banner) => setBanner((b) => ({ ...next, id: (b?.id ?? 0) + 1 })), []);
  const id = banner?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => setBanner(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [id]);
  const value = useMemo(() => show, [show]);
  const tone = banner?.tone === 'warning' ? colors.badge.soon : colors.badge.active;

  return (
    <Ctx.Provider value={value}>
      {children}
      {banner ? (
        <SafeAreaView edges={['top']} style={s.layer}>
          <View style={[s.banner, { backgroundColor: tone.bg, borderColor: tone.fg }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Pressable
              onPress={() => {
                setBanner(null);
                banner.onPress?.();
              }}
              accessibilityRole={banner.onPress ? 'button' : undefined}
              style={s.main}
            >
              <Ionicons name={banner.icon} size={20} color={tone.fg} />
              <Text style={[s.text, { color: tone.fg }]}>{t(banner.text, banner.params)}</Text>
            </Pressable>
            <Pressable onPress={() => setBanner(null)} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10}>
              <Ionicons name="close" size={18} color={tone.fg} />
            </Pressable>
          </View>
        </SafeAreaView>
      ) : null}
    </Ctx.Provider>
  );
}

const s = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, pointerEvents: 'box-none' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', maxWidth: 528, alignSelf: 'center', marginTop: 10, paddingHorizontal: 14, borderRadius: radius.card, borderWidth: 1, ...shadow },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  text: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
});
