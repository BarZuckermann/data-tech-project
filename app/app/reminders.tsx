import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../src/store/items';
import { Button, StatusBadge } from '../src/components/ui';
import { daysLeft, expiringSoon, formatDate, WarrantyItem } from '../src/lib/warranty';
import { colors, fonts, radius, shadow } from '../src/theme';

// Screen 5: Expiration Reminders Drawer
export default function Reminders() {
  const { items } = useItems();
  const router = useRouter();
  const expiring = expiringSoon(items);
  const within7 = expiring.filter((i) => daysLeft(i) <= 7);
  const within30 = expiring.filter((i) => daysLeft(i) > 7);

  const openItem = (id: string) => {
    router.back();
    setTimeout(() => router.push({ pathname: '/item/[id]', params: { id } }), 50);
  };
  const openAI = (id: string) => {
    router.back();
    setTimeout(() => router.push({ pathname: '/assistant/[id]', params: { id } }), 50);
  };

  const Group = ({ title, list }: { title: string; list: WarrantyItem[] }) =>
    list.length === 0 ? null : (
      <View style={{ marginBottom: 8 }}>
        <Text style={s.group}>{title}</Text>
        {list.map((item) => (
          <View key={item.id} style={s.card}>
            <View style={s.cardTop}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={s.itemSub}>Ends {formatDate(item.endDate)}</Text>
              </View>
              <StatusBadge item={item} />
            </View>
            <View style={s.btnRow}>
              <Button label="View details" variant="secondary" style={s.btn} onPress={() => openItem(item.id)} />
              <Button label="Check coverage" icon="sparkles-outline" style={s.btn} onPress={() => openAI(item.id)} />
            </View>
          </View>
        ))}
      </View>
    );

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <View>
          <Text style={s.title}>Expiring soon</Text>
          <Text style={s.sub}>Warranties ending in the next 30 days</Text>
        </View>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {expiring.length === 0 ? (
          <Text style={s.empty}>Nothing is expiring in the next 30 days.</Text>
        ) : (
          <>
            <Group title="Within 7 days" list={within7} />
            <Group title="Within 30 days" list={within30} />
          </>
        )}
        <Text style={s.footer}>We'll remind you 30 and 7 days before each warranty ends.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 20, paddingBottom: 8 },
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
