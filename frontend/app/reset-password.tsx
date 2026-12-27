import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/store/auth';
import { useItems } from '../src/store/items';
import { Button, LanguageToggle } from '../src/components/ui';
import { backIcon, StringKey, t, useLang } from '../src/i18n';
import { colors, fonts, radius, shadow } from '../src/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const RESEND_SECONDS = 30;

// Forgot password: Neon Auth emails a 6-digit code, and the code sets a new password.
export default function ResetPassword() {
  const { lang } = useLang(); // re-render in the new language when it changes
  const params = useLocalSearchParams<{ email?: string }>();
  const { user, sendResetCode, resetPassword } = useAuth();
  const { accepted } = useItems();
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [lang]); // its text is in the previous language
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!accepted) return <Redirect href="/" />;
  if (user) return <Redirect href="/home" />;

  const run = async (action: () => Promise<string | null>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const err = await action();
    setBusy(false);
    setError(err);
    return !err;
  };

  const send = async () => {
    if (busy) return;
    if (!EMAIL_RE.test(email.trim())) return setError(t('auth.err.email'));
    if (await run(() => sendResetCode(email))) {
      setStep('code');
      setWait(RESEND_SECONDS);
    }
  };

  const submit = async () => {
    if (busy) return;
    if (!/^\d{6}$/.test(code.trim())) return setError(t('reset.err.codeFormat'));
    if (password.length < MIN_PASSWORD) return setError(t('auth.err.passwordShort', { min: MIN_PASSWORD }));
    // On success the user is signed in and the <Redirect> above goes home.
    await run(() => resetPassword(email, code, password));
  };

  const field = (label: StringKey, props: TextInputProps) => (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.label}>{t(label)}</Text>
      <TextInput placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} style={s.input} accessibilityLabel={t(label)} {...props} />
    </View>
  );

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => router.replace('/sign-in')} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <LanguageToggle />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>{t('reset.title')}</Text>
          <Text style={s.subtitle}>{step === 'email' ? t('reset.subEmail') : t('reset.subCode', { email: email.trim() })}</Text>
          <View style={s.card}>
            {step === 'email'
              ? field('auth.email', { value: email, onChangeText: setEmail, placeholder: 'you@example.com', keyboardType: 'email-address', autoComplete: 'email', onSubmitEditing: send })
              : (
                <>
                  {field('reset.code', { value: code, onChangeText: setCode, placeholder: '123456', keyboardType: 'number-pad', autoComplete: 'one-time-code', maxLength: 6 })}
                  {field('reset.newPassword', { value: password, onChangeText: setPassword, placeholder: t('auth.passwordNew', { min: MIN_PASSWORD }), secureTextEntry: true, autoComplete: 'new-password', onSubmitEditing: submit })}
                </>
              )}
            {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
            {busy ? (
              <ActivityIndicator color={colors.primary} style={{ minHeight: 52 }} />
            ) : (
              <Button label={step === 'email' ? t('reset.send') : t('reset.save')} onPress={step === 'email' ? send : submit} />
            )}
          </View>
          {step === 'code' ? (
            <Pressable onPress={send} disabled={busy || wait > 0} accessibilityRole="button" style={[s.link, wait > 0 && { opacity: 0.5 }]}>
              <Text style={s.linkText}>{wait > 0 ? t('reset.resendIn', { n: wait }) : t('reset.resend')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  scroll: { padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.headline, fontSize: 26, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22, marginTop: 8, marginBottom: 24 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 20, ...shadow },
  label: { fontFamily: fonts.semi, fontSize: 13, color: colors.text, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, color: colors.text, backgroundColor: colors.card },
  error: { fontFamily: fonts.medium, fontSize: 14, color: colors.badge.expired.fg, backgroundColor: colors.badge.expired.bg, borderRadius: radius.card, padding: 12, marginBottom: 12, overflow: 'hidden' },
  link: { alignItems: 'center', paddingVertical: 18 },
  linkText: { fontFamily: fonts.semi, fontSize: 14, color: colors.primary },
});
