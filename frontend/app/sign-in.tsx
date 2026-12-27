import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Logo } from '../src/components/Logo';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/store/auth';
import { useItems } from '../src/store/items';
import { Button, LanguageToggle } from '../src/components/ui';
import { t, useLang } from '../src/i18n';
import { colors, fonts, radius, shadow } from '../src/theme';

type Mode = 'signIn' | 'signUp';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// Sign in / create account. Every user must authenticate before reaching the vault.
export default function SignIn() {
  const { lang } = useLang(); // re-render in the new language when it changes
  const { user, signIn, signUp } = useAuth();
  const { accepted } = useItems();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [lang]); // its text is in the previous language

  if (!accepted) return <Redirect href="/" />;
  if (user) return <Redirect href="/home" />;

  const isSignUp = mode === 'signUp';

  const validate = (): string | null => {
    if (isSignUp && !name.trim()) return t('auth.err.name');
    if (!EMAIL_RE.test(email.trim())) return t('auth.err.email');
    if (password.length < MIN_PASSWORD) return t('auth.err.passwordShort', { min: MIN_PASSWORD });
    return null;
  };

  const submit = async () => {
    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    const err = isSignUp ? await signUp(name, email, password) : await signIn(email, password);
    setBusy(false);
    if (err) setError(err);
    // On success the auth state changes and the <Redirect> above sends the user home.
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  return (
    <SafeAreaView style={s.root}>
      <LanguageToggle style={s.lang} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Logo size={64} stacked />
          <Text style={s.title}>{isSignUp ? t('auth.titleSignUp') : t('auth.titleSignIn')}</Text>
          <Text style={s.subtitle}>
            {isSignUp ? t('auth.subSignUp') : t('auth.subSignIn')}
          </Text>

          <View style={s.tabs} accessibilityRole="tablist">
            {(['signIn', 'signUp'] as Mode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => switchMode(m)}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
                style={[s.tab, mode === m && s.tabOn]}
              >
                <Text style={[s.tabText, mode === m && s.tabTextOn]}>{m === 'signIn' ? t('auth.tabSignIn') : t('auth.tabSignUp')}</Text>
              </Pressable>
            ))}
          </View>

          <View style={s.card}>
            {isSignUp ? (
              <Field label={t('auth.name')}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={t('auth.namePlaceholder')}
                  placeholderTextColor={colors.muted}
                  autoComplete="name"
                  textContentType="name"
                  style={s.input}
                  accessibilityLabel={t('auth.name')}
                />
              </Field>
            ) : null}

            <Field label={t('auth.email')}>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                style={s.input}
                accessibilityLabel={t('auth.email')}
              />
            </Field>

            <Field label={t('auth.password')}>
              <View style={s.passwordRow}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder={isSignUp ? t('auth.passwordNew', { min: MIN_PASSWORD }) : t('auth.passwordCurrent')}
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  textContentType={isSignUp ? 'newPassword' : 'password'}
                  onSubmitEditing={submit}
                  returnKeyType="go"
                  style={[s.input, { flex: 1, borderWidth: 0 }]}
                  accessibilityLabel={t('auth.password')}
                />
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  hitSlop={8}
                  style={s.eye}
                >
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
                </Pressable>
              </View>
            </Field>

            {!isSignUp ? (
              <Pressable onPress={() => router.push({ pathname: '/reset-password', params: { email: email.trim() } })} accessibilityRole="button" hitSlop={6} style={s.forgot}>
                <Text style={s.switchLink}>{t('auth.forgot')}</Text>
              </Pressable>
            ) : null}

            {error ? (
              <View style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={18} color={colors.badge.expired.fg} />
                <Text style={s.errorText}>{error}</Text>
              </View>
            ) : null}

            {busy ? (
              <View style={s.busy}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <Button label={isSignUp ? t('auth.submitSignUp') : t('auth.submitSignIn')} onPress={submit} style={{ marginTop: 8 }} />
            )}
          </View>

          <Pressable onPress={() => switchMode(isSignUp ? 'signIn' : 'signUp')} accessibilityRole="button" style={s.switch}>
            <Text style={s.switchText}>
              {isSignUp ? t('auth.haveAccount') : t('auth.newHere')}
              <Text style={s.switchLink}>{isSignUp ? t('auth.goSignIn') : t('auth.goSignUp')}</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.label}>{label}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  lang: { alignSelf: 'flex-end', marginTop: 8, marginHorizontal: 16 },
  scroll: { padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center', flexGrow: 1, justifyContent: 'center' },
  title: { fontFamily: fonts.headline, fontSize: 28, color: colors.text, textAlign: 'center', marginTop: 20 },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.border,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: 16,
  },
  tab: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.card, ...shadow },
  tabText: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  tabTextOn: { fontFamily: fonts.semi, color: colors.primary },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 20, ...shadow },
  label: { fontFamily: fonts.semi, fontSize: 13, color: colors.text, marginBottom: 6 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.badge.expired.bg,
    borderRadius: radius.card,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.badge.expired.fg, marginInlineStart: 8 },
  busy: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  forgot: { alignSelf: 'flex-start', marginTop: -4, marginBottom: 14 },
  switch: { alignItems: 'center', paddingVertical: 16, marginTop: 8 },
  switchText: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  switchLink: { fontFamily: fonts.semi, color: colors.primary },
});
