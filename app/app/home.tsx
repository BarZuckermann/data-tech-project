import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../src/store/items';
import { ItemCard, IconButton } from '../src/components/ui';
import { expiringSoon } from '../src/lib/warranty';
import { colors, fonts, radius, shadow } from '../src/theme';

// Screen 1: Home Dashboard
export default function Home() {
  const { items, accepted } = useItems();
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
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="notifications-outline" label="Reminders" dot={expiring.length > 0} onPress={() => router.push('/reminders')} />
          <IconButton
            name="chatbubble-ellipses-outline"
            label="Ask the AI assistant"
            onPress={() => {
              const target = expiring[0] ?? active[0];
              if (target) router.push({ pathname: '/assistant/[id]', params: { id: target.id } });
            }}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {expiring.length > 0 ? (
          <Pressable onPress={() => router.push('/reminders')} accessibilityRole="button" style={s.banner}>
            <Ionicons name="time-outline" size={20} color={colors.badge.soon.fg} />
            <Text style={s.bannerText}>
              {expiring.length} {expiring.length === 1 ? 'item expires' : 'items expire'} within 30 days
            </Text>
            <Text style={s.bannerLink}>Review →</Text>
          </Pressable>
        ) : null}

        <Text style={s.heading}>
          My Vault <Text style={s.count}>· {active.length} {active.length === 1 ? 'item' : 'items'}</Text>
        </Text>

        {active.length === 0 ? (
          <Text style={s.empty}>Your vault is empty. Tap + to add your first receipt.</Text>
        ) : (
          active.map((item) => (
            <ItemCard key={item.id} item={item} onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} />
          ))
        )}

        {archived.length > 0 ? (
          <>
            <Text style={[s.heading, { marginTop: 20 }]}>
              Archived <Text style={s.count}>· {archived.length}</Text>
            </Text>
            {archived.map((item) => (
              <ItemCard key={item.id} item={item} onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} />
            ))}
          </>
        ) : null}
      </ScrollView>

      <Pressable onPress={() => router.push('/add')} accessibilityRole="button" accessibilityLabel="Add an item" style={s.fab}>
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
    marginRight: 10,
  },
  brandText: { fontFamily: fonts.headline, fontSize: 18, color: colors.text },
  scroll: { padding: 20, paddingBottom: 120, maxWidth: 560, width: '100%', alignSelf: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badge.soon.bg,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 20,
  },
  bannerText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.badge.soon.fg, marginLeft: 10 },
  bannerLink: { fontFamily: fonts.semi, fontSize: 14, color: colors.badge.soon.fg },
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
