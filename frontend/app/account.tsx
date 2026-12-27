import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/store/auth';
import { Button, LanguageToggle } from '../src/components/ui';
import { backIcon, forwardIcon, t, useLang } from '../src/i18n';
import { goBack } from '../src/lib/nav';
import { playSound, setSounds, useSounds } from '../src/lib/sounds';
import { colors, fonts, radius, shadow } from '../src/theme';

// The user's account: details, privacy policy, sign out and deleting the account.
export default function Account() {
  const { lang } = useLang(); // re-render in the new language when it changes
  const { user, signOut, deleteAccount } = useAuth();
  const router = useRouter();
  const sounds = useSounds();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [lang]); // its text is in the previous language

  const remove = async () => {
    if (busy) return;
    if (!password) return setError(t('account.err.password'));
    setBusy(true);
    setError(null);
    const err = await deleteAccount(password); // on success the user is signed out and leaves this screen
    if (err) {
      setError(err);
      setBusy(false);
    }
  };

  const cancel = () => {
    setConfirming(false);
    setPassword('');
    setError(null);
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <Text style={s.headerTitle}>{t('account.title')}</Text>
        <LanguageToggle />
      </View>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          <Text style={s.name}>{user?.name}</Text>
          <Text style={s.email}>{user?.email}</Text>
        </View>

        <View style={[s.card, s.row]}>
          <Ionicons name={sounds.all ? 'volume-high-outline' : 'volume-mute-outline'} size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={s.rowText}>{t('sounds.title')}</Text>
            <Text style={s.rowSub}>{t('sounds.sub')}</Text>
          </View>
          <Switch
            value={sounds.all}
            onValueChange={(on) => {
              setSounds({ all: on });
              playSound('click'); // only heard when turned on
            }}
            trackColor={{ true: colors.primary, false: colors.border }}
            accessibilityLabel={t('sounds.title')}
          />
        </View>

        <Pressable onPress={() => router.push('/privacy')} accessibilityRole="button" style={({ pressed }) => [s.card, s.row, pressed && { opacity: 0.8 }]}>
          <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
          <Text style={s.rowText}>{t('privacy.title')}</Text>
          <Ionicons name={forwardIcon()} size={18} color={colors.muted} />
        </Pressable>

        <Button label={t('home.signOut')} variant="secondary" icon="log-out-outline" onPress={() => void signOut()} />

        {confirming ? (
          <View style={[s.card, { marginTop: 32 }]}>
            <Text style={s.warnTitle}>{t('account.deleteTitle')}</Text>
            <Text style={s.warnText}>{t('account.deleteWarning')}</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={t('auth.passwordCurrent')}
              placeholderTextColor={colors.muted}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              style={s.input}
              accessibilityLabel={t('auth.password')}
            />
            {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
            {busy ? (
              <ActivityIndicator color={colors.primary} style={{ minHeight: 52 }} />
            ) : (
              <>
                <Button label={t('account.deleteConfirm')} variant="danger" onPress={remove} />
                <Pressable onPress={cancel} accessibilityRole="button" style={s.link}>
                  <Text style={s.linkText}>{t('common.cancel')}</Text>
                </Pressable>
              </>
            )}
          </View>
        ) : (
          <Pressable onPress={() => setConfirming(true)} accessibilityRole="button" style={[s.link, { marginTop: 24 }]}>
            <Text style={[s.linkText, { color: colors.badge.expired.fg }]}>{t('account.delete')}</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  headerTitle: { flexGrow: 1, flexShrink: 1, marginHorizontal: 8, textAlign: 'center', fontFamily: fonts.headline, fontSize: 18, color: colors.text },
  scroll: { padding: 20, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 18, marginBottom: 14, ...shadow },
  name: { fontFamily: fonts.headline, fontSize: 20, color: colors.text },
  email: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 },
  rowText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  warnTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.badge.expired.fg },
  warnText: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 22, marginTop: 6, marginBottom: 14 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, color: colors.text, marginBottom: 12 },
  error: { fontFamily: fonts.medium, fontSize: 14, color: colors.badge.expired.fg, marginBottom: 12 },
  link: { alignItems: 'center', paddingVertical: 14 },
  linkText: { fontFamily: fonts.semi, fontSize: 14, color: colors.primary },
});
