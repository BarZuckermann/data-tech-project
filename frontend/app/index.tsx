import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../src/components/Logo';
import { Redirect, useRootNavigationState, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/store/auth';
import { useItems } from '../src/store/items';
import { Button, LanguageToggle } from '../src/components/ui';
import { t, useLang } from '../src/i18n';
import { colors, fonts, radius, shadow } from '../src/theme';

const POINTS = [
  { title: 'legal.p1.title', body: 'legal.p1.body' },
  { title: 'legal.p2.title', body: 'legal.p2.body' },
  { title: 'legal.p3.title', body: 'legal.p3.body' },
] as const;

// Screen 0: Legal Terms & Onboarding Gate
export default function LegalGate() {
  useLang(); // re-render in the new language when it changes
  const { accepted, acceptTerms } = useItems();
  const { user } = useAuth();
  const router = useRouter();
  // Re-render when the navigation state settles, so the redirect below runs again. Right after
  // sign-out its first try comes before the sign-in screen is available, and the page stayed blank.
  useRootNavigationState();
  const [checked, setChecked] = useState(false);

  // After the terms, every user must sign in before reaching the vault.
  if (accepted) return <Redirect href={user ? '/home' : '/sign-in'} />;

  return (
    <SafeAreaView style={s.root}>
      <LanguageToggle style={s.lang} />
      <ScrollView contentContainerStyle={s.scroll}>
        <Logo size={64} stacked />
        <Text style={s.title}>{t('legal.title')}</Text>

        <View style={s.card}>
          {POINTS.map((p, i) => (
            <View key={p.title} style={[s.point, i > 0 && { marginTop: 18 }]}>
              <Text style={s.num}>{i + 1}</Text>
              <Text style={s.pointText}>
                <Text style={s.pointTitle}>{t(p.title)} </Text>
                {t(p.body)}
              </Text>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => setChecked((c) => !c)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          style={s.checkRow}
        >
          <View style={[s.box, checked && s.boxOn]}>
            {checked ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
          </View>
          <Text style={s.checkText}>{t('legal.agree')}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/privacy')} accessibilityRole="link" style={s.privacy}>
          <Text style={s.privacyText}>{t('privacy.title')}</Text>
        </Pressable>

        <Button
          label={t('legal.start')}
          disabled={!checked}
          onPress={async () => {
            await acceptTerms();
            router.replace(user ? '/home' : '/sign-in');
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  privacy: { alignSelf: 'center', paddingBottom: 18 },
  privacyText: { fontFamily: fonts.semi, fontSize: 14, color: colors.primary },
  root: { flex: 1, backgroundColor: colors.canvas },
  lang: { alignSelf: 'flex-end', marginTop: 8, marginHorizontal: 16 },
  scroll: { padding: 24, maxWidth: 520, width: '100%', alignSelf: 'center', flexGrow: 1, justifyContent: 'center' },
  title: { fontFamily: fonts.headline, fontSize: 28, color: colors.text, textAlign: 'center', marginVertical: 20 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 20, ...shadow },
  point: { flexDirection: 'row' },
  num: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.badge.active.bg,
    color: colors.primary,
    fontFamily: fonts.semi,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 24,
    marginInlineEnd: 12,
    overflow: 'hidden',
  },
  pointText: { flex: 1, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.text },
  pointTitle: { fontFamily: fonts.semi },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 24 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginInlineEnd: 12,
  },
  boxOn: { backgroundColor: colors.primary },
  checkText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
});
