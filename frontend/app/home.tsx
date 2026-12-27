import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/store/auth';
import { useItems } from '../src/store/items';
import { ItemCard, IconButton, LanguageToggle } from '../src/components/ui';
import { t, useLang } from '../src/i18n';
import { expiringSoon, statusLabel } from '../src/lib/warranty';
import { colors, fonts, radius, shadow } from '../src/theme';

// Screen 1: Home Dashboard
export default function Home() {
  useLang(); // re-render in the new language when it changes
  const { items, accepted, error, reload } = useItems();
  const { user, signOut } = useAuth();
  const router = useRouter();

  if (!accepted) return <Redirect href="/" />;

  const active = items.filter((i) => !i.archived);
  const archived = items.filter((i) => i.archived);
  const expiring = expiringSoon(items);

  return (
    <SafeAreaView style={s.root}>
      <View style={s.topBar}>
        <View style={s.brand}>
          <View style={s.logo}>
            <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
          </View>
          <Text style={s.brandText}>Covered AI</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <LanguageToggle style={{ marginHorizontal: 4 }} />
          <IconButton name="notifications-outline" label={t('home.reminders')} dot={expiring.length > 0} onPress={() => router.push('/reminders')} />
          <IconButton
            name="chatbubble-ellipses-outline"
            label={t('home.askAI')}
            onPress={() => {
              const target = expiring[0] ?? active[0];
              if (target) router.push({ pathname: '/assistant/[id]', params: { id: target.id } });
              else router.push('/add'); // The assistant needs an item to talk about.
            }}
          />
          <IconButton name="log-out-outline" label={t('home.signOut')} onPress={() => void signOut()} />
        </View>
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {user ? <Text style={s.hello}>{t('home.hello', { name: user.name || user.email })}</Text> : null}

        {error ? (
          <Pressable onPress={() => void reload()} accessibilityRole="button" style={s.errorBanner}>
            <Ionicons name="cloud-offline-outline" size={20} color={colors.badge.expired.fg} />
            <Text style={s.errorText}>{error}</Text>
            <Text style={s.errorLink}>{t('home.retry')}</Text>
          </Pressable>
        ) : null}

        {expiring.length > 0 ? (
          <Pressable onPress={() => router.push('/reminders')} accessibilityRole="button" style={s.banner}>
            <View style={s.bannerTop}>
              <Ionicons name="time-outline" size={20} color={colors.badge.soon.fg} />
              <Text style={s.bannerText}>
                {expiring.length === 1 ? t('home.expiringOne') : t('home.expiringMany', { count: expiring.length })}
              </Text>
              <Text style={s.bannerLink}>{t('home.review')}</Text>
            </View>
            {expiring.map((item) => (
              <View key={item.id} style={s.bannerItem}>
                <Text style={s.bannerName} numberOfLines={1}>{item.name}</Text>
                <Text style={s.bannerDays}>{statusLabel(item)}</Text>
              </View>
            ))}
          </Pressable>
        ) : null}

        <Text style={s.heading}>
          {t('home.vault')}{' '}
          <Text style={s.count}>· {active.length === 1 ? t('home.itemOne') : t('home.itemMany', { count: active.length })}</Text>
        </Text>

        {active.length === 0 ? (
          <Text style={s.empty}>{t('home.empty')}</Text>
        ) : (
          active.map((item) => (
            <ItemCard key={item.id} item={item} onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} />
          ))
        )}

        {archived.length > 0 ? (
          <>
            <Text style={[s.heading, { marginTop: 20 }]}>
              {t('home.archived')} <Text style={s.count}>· {archived.length}</Text>
            </Text>
            {archived.map((item) => (
              <ItemCard key={item.id} item={item} onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} />
            ))}
          </>
        ) : null}
      </ScrollView>

      <Pressable onPress={() => router.push('/add')} accessibilityRole="button" accessibilityLabel={t('home.add')} style={s.fab}>
        <Ionicons name="add" size={32} color="#FFFFFF" />
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  brand: { flexDirection: 'row', alignItems: 'center' },
  logo: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginInlineEnd: 10,
  },
  brandText: { fontFamily: fonts.headline, fontSize: 18, color: colors.text },
  scroll: { padding: 20, paddingBottom: 120, maxWidth: 560, width: '100%', alignSelf: 'center' },
  banner: {
    backgroundColor: colors.badge.soon.bg,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 20,
  },
  bannerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  bannerItem: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginInlineStart: 30 },
  bannerName: { flexShrink: 1, fontFamily: fonts.body, fontSize: 14, color: colors.badge.soon.fg, marginInlineEnd: 12 },
  bannerDays: { fontFamily: fonts.medium, fontSize: 13, color: colors.badge.soon.fg },
  bannerText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.badge.soon.fg, marginInlineStart: 10 },
  bannerLink: { fontFamily: fonts.semi, fontSize: 14, color: colors.badge.soon.fg },
  hello: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted, marginBottom: 12 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badge.expired.bg,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 20,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.badge.expired.fg, marginHorizontal: 10 },
  errorLink: { fontFamily: fonts.semi, fontSize: 14, color: colors.badge.expired.fg },
  heading: { fontFamily: fonts.headline, fontSize: 20, color: colors.text, marginBottom: 14 },
  count: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  empty: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 40 },
  fab: {
    position: 'absolute',
    bottom: 28,
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
    shadowOpacity: 0.25,
  },
});
