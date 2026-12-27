import React, { useEffect, useState } from 'react';
import { Switch, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../src/store/items';
import { Button, LanguageToggle, StatusBadge } from '../src/components/ui';
import { daysLeft, expiringSoon, formatDate, WarrantyItem } from '../src/lib/warranty';
import { colors, fonts, radius, shadow } from '../src/theme';
import { t, useLang } from '../src/i18n';
import { goBack } from '../src/lib/nav';
import { api } from '../src/lib/api';
import { useAuth } from '../src/store/auth';

// Screen 5: Expiration Reminders Drawer
export default function Reminders() {
  const { lang } = useLang(); // re-render in the new language when it changes
  const { items } = useItems();
  const router = useRouter();
  const expiring = expiringSoon(items);
  const within7 = expiring.filter((i) => daysLeft(i) <= 7);
  const within30 = expiring.filter((i) => daysLeft(i) > 7);

  // Replaces this drawer, so "back" from the next screen returns to home.
  const openItem = (id: string) => router.replace({ pathname: '/item/[id]', params: { id } });
  const openAI = (id: string) => router.replace({ pathname: '/assistant/[id]', params: { id } });

  const Group = ({ title, list }: { title: string; list: WarrantyItem[] }) =>
    list.length === 0 ? null : (
      <View style={{ marginBottom: 8 }}>
        <Text style={s.group}>{title}</Text>
        {list.map((item) => (
          <View key={item.id} style={s.card}>
            <View style={s.cardTop}>
              <View style={{ flex: 1, paddingInlineEnd: 10 }}>
                <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={s.itemSub}>{t('rem.ends', { date: formatDate(item.endDate) })}</Text>
              </View>
              <StatusBadge item={item} />
            </View>
            <View style={s.btnRow}>
              <Button label={t('rem.view')} variant="secondary" style={s.btn} onPress={() => openItem(item.id)} />
              <Button label={t('rem.check')} icon="sparkles-outline" style={s.btn} onPress={() => openAI(item.id)} />
            </View>
          </View>
        ))}
      </View>
    );

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}>
          <Text style={s.title}>{t('rem.title')}</Text>
          <Text style={s.sub}>{t('rem.sub')}</Text>
        </View>
        <LanguageToggle style={{ marginHorizontal: 12 }} />
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={8} style={{ marginTop: 5 }}>
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {expiring.length === 0 ? (
          <Text style={s.empty}>{t('rem.empty')}</Text>
        ) : (
          <>
            <Group title={t('rem.within7')} list={within7} />
            <Group title={t('rem.within30')} list={within30} />
          </>
        )}
        <EmailReminders lang={lang} />
        <Text style={s.footer}>{t('rem.footer')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/** The switch for reminder emails. Hidden when the server has no email service. */
function EmailReminders({ lang }: { lang: 'he' | 'en' }) {
  const { user } = useAuth();
  const [on, setOn] = useState<boolean>(); // undefined: not loaded, or not available
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ reminderEmails: boolean; available: boolean }>('/api/settings')
      .then((r) => active && r.available && setOn(r.reminderEmails))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const save = (next: boolean) => api('/api/settings', { method: 'PATCH', body: { reminderEmails: next, lang } });

  // The emails follow the language of the app.
  useEffect(() => {
    if (on) void save(true).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  if (on === undefined) return null;

  const change = async (next: boolean) => {
    setOn(next);
    setFailed(false);
    try {
      await save(next);
    } catch {
      setOn(!next);
      setFailed(true);
    }
  };

  return (
    <View style={s.emailCard}>
      <View style={{ flex: 1 }}>
        <Text style={s.emailTitle}>{t('rem.email')}</Text>
        <Text style={s.emailText}>{t('rem.emailSub', { email: user?.email ?? '' })}</Text>
        {failed ? <Text style={[s.emailText, { color: colors.badge.expired.fg }]} accessibilityRole="alert">{t('rem.emailFailed')}</Text> : null}
      </View>
      <Switch value={on} onValueChange={change} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel={t('rem.email')} />
    </View>
  );
}

const s = StyleSheet.create({
  emailCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.card, padding: 16, marginTop: 8, marginBottom: 8, ...shadow },
  emailTitle: { fontFamily: fonts.semi, fontSize: 15, color: colors.text },
  emailText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 },
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, justifyContent: 'space-between', alignItems: 'flex-start', padding: 20, paddingBottom: 8 },
  title: { fontFamily: fonts.headline, fontSize: 24, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, marginTop: 4 },
  scroll: { padding: 20, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
  group: { fontFamily: fonts.semi, fontSize: 13, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10, marginTop: 6 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 14, marginBottom: 12, ...shadow },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  itemName: { fontFamily: fonts.semi, fontSize: 16, color: colors.text },
  itemSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 3 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, minHeight: 42, paddingHorizontal: 8 },
  empty: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 40 },
  footer: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 20 },
});
