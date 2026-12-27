import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LanguageToggle } from '../src/components/ui';
import { backIcon, t, useLang } from '../src/i18n';
import { goBack } from '../src/lib/nav';
import { colors, fonts, radius, shadow } from '../src/theme';

const SECTIONS = ['data', 'use', 'services', 'google', 'delete', 'project'] as const;

// Privacy policy. Open to everyone, before the terms and after sign-in.
export default function Privacy() {
  useLang(); // re-render in the new language when it changes
  const router = useRouter();
  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <LanguageToggle />
      </View>
      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.title}>{t('privacy.title')}</Text>
        <View style={s.card}>
          {SECTIONS.map((key, i) => (
            <View key={key} style={i > 0 && { marginTop: 20 }}>
              <Text style={s.heading}>{t(`privacy.${key}.title`)}</Text>
              <Text style={s.body}>{t(`privacy.${key}.body`)}</Text>
            </View>
          ))}
        </View>
        <Text style={s.updated}>{t('privacy.updated')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  scroll: { padding: 20, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.headline, fontSize: 26, color: colors.text, marginBottom: 16 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 20, ...shadow },
  heading: { fontFamily: fonts.semi, fontSize: 16, color: colors.text, marginBottom: 4 },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 23 },
  updated: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 16 },
});
