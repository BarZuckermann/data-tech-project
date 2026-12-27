import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Logo } from '../src/components/Logo';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/store/auth';
import { useItems } from '../src/store/items';
import { ItemCard, IconButton, LanguageToggle } from '../src/components/ui';
import { getLang, t, useLang } from '../src/i18n';
import { daysLeft, expiringSoon, statusLabel, today, toISO } from '../src/lib/warranty';
import type { WarrantyItem } from '../src/lib/warranty';
import { playSound } from '../src/lib/sounds';
import { useAdjustments } from '../src/lib/accessibility';
import { useBanner } from '../src/components/Banner';
import { colors, fonts, radius, shadow } from '../src/theme';

// Screen 1: Home Dashboard
export default function Home() {
  useLang(); // re-render in the new language when it changes
  const { items, accepted, error, reload } = useItems();
  const { user } = useAuth();
  const router = useRouter();
  // The top bar takes two lines when it does not fit in one: a narrow phone, or large text.
  const narrow = (useWindowDimensions().width * 100) / useAdjustments().textSize < 380;

  const expiring = expiringSoon(items);
  const showBanner = useBanner();

  // Once a day, when the vault opens: tell the user that warranties end soon.
  const userId = user?.id;
  useEffect(() => {
    if (!userId || expiring.length === 0) return;
    const key = `coveredai.expiryBanner.${userId}`;
    const day = toISO(today());
    AsyncStorage.getItem(key)
      .then((last) => {
        if (last === day) return;
        void AsyncStorage.setItem(key, day);
        showBanner({
          text: expiring.length === 1 ? 'home.expiringOne' : 'home.expiringMany',
          params: { count: expiring.length },
          icon: 'time-outline',
          tone: 'warning',
          onPress: () => router.push('/reminders'),
        });
        playSound('alert');
      })
      .catch(() => {});
    // Only when the screen opens, not when an item is added or edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('expiring');

  if (!accepted) return <Redirect href="/" />;

  const visible = sortItems(searchItems(items, query), sort);
  const active = visible.filter((i) => !i.archived);
  const archived = visible.filter((i) => i.archived);
  const totalActive = items.filter((i) => !i.archived).length;
  const searching = query.trim().length > 0;

  return (
    <SafeAreaView style={s.root}>
      <View style={[s.topBar, narrow && { flexWrap: 'wrap', rowGap: 6 }]}>
        <Logo size={30} />
        <View style={[{ flexDirection: 'row', alignItems: 'center' }, narrow && { flexWrap: 'wrap', maxWidth: '100%' }]}>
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
          <IconButton name="person-circle-outline" label={t('account.title')} onPress={() => router.push('/account')} />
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
          <Text style={s.count}>· {totalActive === 1 ? t('home.itemOne') : t('home.itemMany', { count: totalActive })}</Text>
        </Text>

        {items.length > 0 ? (
          <View style={s.tools}>
            <View style={s.search}>
              <Ionicons name="search-outline" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('home.searchPh')}
                placeholderTextColor="#A5ACA8"
                accessibilityLabel={t('home.searchPh')}
                style={s.searchInput}
                returnKeyType="search"
              />
              {searching ? (
                <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel={t('home.clearSearch')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
            <View style={s.sortRow} accessibilityRole="radiogroup" accessibilityLabel={t('home.sortBy')}>
              <Text style={s.sortLabel}>{t('home.sortBy')}</Text>
              {SORTS.map((key) => (
                <Pressable
                  key={key}
                  onPress={() => setSort(key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: sort === key }}
                  style={[s.sortChip, sort === key && s.sortChipOn]}
                >
                  <Text style={[s.sortText, sort === key && s.sortTextOn]}>{t(`home.sort.${key}`)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {active.length === 0 ? (
          <Text style={s.empty}>{searching ? t('home.noResults', { query: query.trim() }) : t('home.empty')}</Text>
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

const SORTS = ['expiring', 'name', 'purchase'] as const;
type SortKey = (typeof SORTS)[number];

/** Items whose name, brand, model or store contains the query (case-insensitive). */
function searchItems(items: WarrantyItem[], query: string): WarrantyItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) => [i.name, i.brand, i.model, i.store].some((f) => f?.toLowerCase().includes(q)));
}

function sortItems(items: WarrantyItem[], sort: SortKey): WarrantyItem[] {
  const list = [...items];
  if (sort === 'name') return list.sort((a, b) => a.name.localeCompare(b.name, getLang()));
  if (sort === 'purchase') return list.sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate)); // newest first
  // Expiring first: the soonest end date first; warranties that already ended go last.
  return list.sort((a, b) => {
    const da = daysLeft(a);
    const db = daysLeft(b);
    if ((da < 0) !== (db < 0)) return da < 0 ? 1 : -1;
    return da < 0 ? db - da : da - db;
  });
}

const s = StyleSheet.create({
  tools: { marginBottom: 14 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.text, paddingVertical: 10, marginHorizontal: 8 },
  sortRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  sortLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted, marginInlineEnd: 2 },
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  sortChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  sortTextOn: { color: '#FFFFFF' },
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
