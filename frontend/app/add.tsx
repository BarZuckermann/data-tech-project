import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../src/theme';
import { forwardIcon, t, useLang } from '../src/i18n';
import { goBack } from '../src/lib/nav';
import { LanguageToggle } from '../src/components/ui';

// Screen 2: Ingestion Trigger Sheet
export default function AddItemSheet() {
  const { lang } = useLang(); // re-render in the new language when it changes
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [lang]); // its text is in the previous language

  const toVerify = (params: Record<string, string>) => router.replace({ pathname: '/verify', params });

  const capture = async () => {
    setError(null);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError(t('add.err.cameraPerm'));
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (res.canceled || !res.assets[0]) return;
      toVerify({ uri: res.assets[0].uri, mime: res.assets[0].mimeType ?? 'image/jpeg' });
    } catch {
      setError(t('add.err.camera'));
    }
  };

  const upload = async () => {
    setError(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets[0]) return;
      toVerify({ uri: res.assets[0].uri, mime: res.assets[0].mimeType ?? 'application/octet-stream' });
    } catch {
      setError(t('add.err.file'));
    }
  };

  const options: { icon: keyof typeof Ionicons.glyphMap; title: string; sub: string; onPress: () => void }[] = [
    { icon: 'camera-outline', title: t('add.capture'), sub: t('add.captureSub'), onPress: capture },
    { icon: 'cloud-upload-outline', title: t('add.upload'), sub: t('add.uploadSub'), onPress: upload },
    { icon: 'create-outline', title: t('add.manual'), sub: t('add.manualSub'), onPress: () => toVerify({}) },
  ];

  return (
    <View style={s.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => goBack(router)} accessibilityLabel={t('common.close')} />
      <SafeAreaView edges={['bottom']} style={s.sheet}>
        <View style={s.handle} />
        <View style={s.titleRow}>
          <Text style={s.title}>{t('add.title')}</Text>
          <LanguageToggle />
        </View>
        <ScrollView style={{ flexShrink: 1 }}>
          {options.map((o) => (
            <Pressable key={o.title} onPress={o.onPress} accessibilityRole="button" style={({ pressed }) => [s.option, pressed && { opacity: 0.8 }]}>
              <View style={s.iconWrap}>
                <Ionicons name={o.icon} size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.optTitle}>{o.title}</Text>
                <Text style={s.optSub}>{o.sub}</Text>
              </View>
              <Ionicons name={forwardIcon()} size={18} color={colors.muted} />
            </Pressable>
          ))}
        </ScrollView>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" style={s.cancel}>
          <Text style={s.cancelText}>{t('common.cancel')}</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '94%',
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontFamily: fonts.headline, fontSize: 20, color: colors.text },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 10,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.badge.active.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginInlineEnd: 14,
  },
  optTitle: { fontFamily: fonts.semi, fontSize: 15, color: colors.text },
  optSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.badge.urgent.fg, marginVertical: 6 },
  cancel: { alignItems: 'center', paddingVertical: 14 },
  cancelText: { fontFamily: fonts.semi, fontSize: 15, color: colors.muted },
});
