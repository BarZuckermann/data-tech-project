import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../../src/store/items';
import { Button, LanguageToggle, StatusBadge } from '../../src/components/ui';
import { daysLeft, elapsedFraction, formatDate, statusOf } from '../../src/lib/warranty';
import { colors, fonts, radius, shadow } from '../../src/theme';
import { backIcon, getLang, t, useLang } from '../../src/i18n';
import { goBack } from '../../src/lib/nav';

// Screen 4: Product Master Detail View
export default function ItemDetail() {
  useLang(); // re-render in the new language when it changes
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getItem, updateItem, removeItem } = useItems();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [viewer, setViewer] = useState(false);
  const item = getItem(id);

  if (!item) {
    return (
      <SafeAreaView style={s.root}>
        <Text style={s.missing}>{t('common.itemMissing')}</Text>
        <Button label={t('common.backToVault')} onPress={() => router.replace('/home')} style={{ margin: 24 }} />
      </SafeAreaView>
    );
  }

  const left = daysLeft(item);
  const status = statusOf(item);
  const barColor = colors.badge[status === 'archived' ? 'archived' : status].fg;
  const rows: [string, string | undefined][] = [
    [t('item.brand'), item.brand],
    [t('item.model'), item.model],
    [t('item.serial'), item.serial],
    [t('item.purchaseDate'), formatDate(item.purchaseDate)],
    [t('item.store'), item.store],
    [t('item.price'), item.price != null ? formatPrice(item.price) : undefined],
    [t('item.term'), t('item.months', { count: item.warrantyMonths })],
  ];
  const isImage = !!item.receiptUri && !!item.receiptMime?.startsWith('image/');

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <LanguageToggle />
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.name}>{item.name}</Text>
        <View style={s.chips}>
          <View style={s.brandChip}>
            <Text style={s.brandChipText}>{item.brand}</Text>
          </View>
          <StatusBadge item={item} />
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>{t('item.coverage')}</Text>
          <View style={s.track}>
            <View style={[s.fill, { width: `${Math.round(elapsedFraction(item) * 100)}%`, backgroundColor: barColor }]} />
          </View>
          <Text style={s.coverageText}>
            {left < 0
              ? t('item.ended', { date: formatDate(item.endDate) })
              : left === 0
                ? t('status.endsToday')
                : left === 1
                  ? t('item.endsOne', { date: formatDate(item.endDate) })
                  : t('item.endsMany', { date: formatDate(item.endDate), count: left })}
          </Text>
        </View>

        <View style={s.card}>
          {rows
            .filter(([, v]) => !!v)
            .map(([k, v], i) => (
              <View key={k} style={[s.row, i > 0 && s.rowBorder]}>
                <Text style={s.rowKey}>{k}</Text>
                <Text style={s.rowVal}>{v}</Text>
              </View>
            ))}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>{t('item.receipt')}</Text>
          {item.receiptUri ? (
            <Pressable onPress={() => setViewer(true)} accessibilityRole="button" accessibilityLabel={t('item.openReceipt')}>
              {isImage ? (
                <Image source={{ uri: item.receiptUri }} style={s.thumb} resizeMode="cover" />
              ) : (
                <View style={[s.thumb, s.pdfThumb]}>
                  <Ionicons name="document-text-outline" size={32} color={colors.primary} />
                  <Text style={s.coverageText}>{t('item.pdfSaved')}</Text>
                </View>
              )}
            </Pressable>
          ) : (
            <Text style={s.coverageText}>{t('item.noReceipt')}</Text>
          )}
        </View>

        <View style={[s.card, s.focal]}>
          <Text style={s.focalTitle}>{t('item.focalTitle')}</Text>
          <Text style={s.focalText}>{t('item.focalText')}</Text>
          <Button
            label={t('item.askAI')}
            icon="chatbubble-ellipses-outline"
            onPress={() => router.push({ pathname: '/assistant/[id]', params: { id: item.id } })}
            style={{ backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }}
            variant="secondary"
          />
        </View>

        <View style={s.actions}>
          <Button label={t('item.edit')} variant="secondary" icon="create-outline" style={s.action} onPress={() => router.push({ pathname: '/verify', params: { id: item.id } })} />
          <Button
            label={item.archived ? t('item.restore') : t('item.archive')}
            variant="secondary"
            icon="archive-outline"
            style={s.action}
            onPress={async () => {
              await updateItem(item.id, { archived: !item.archived });
              goBack(router);
            }}
          />
        </View>

        {confirmDelete ? (
          <View style={s.confirm}>
            <Text style={s.confirmText}>{t('item.confirmDelete')}</Text>
            <View style={s.actions}>
              <Button label={t('common.cancel')} variant="secondary" style={s.action} onPress={() => setConfirmDelete(false)} />
              <Button
                label={t('item.delete')}
                variant="danger"
                style={s.action}
                onPress={async () => {
                  await removeItem(item.id);
                  router.replace('/home');
                }}
              />
            </View>
          </View>
        ) : (
          <Button label={t('item.delete')} variant="danger" icon="trash-outline" onPress={() => setConfirmDelete(true)} />
        )}
      </ScrollView>

      <Modal visible={viewer} transparent animationType="fade" onRequestClose={() => setViewer(false)}>
        <View style={s.viewer}>
          <Pressable onPress={() => setViewer(false)} style={s.viewerClose} accessibilityRole="button" accessibilityLabel={t('item.closeReceipt')}>
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </Pressable>
          {isImage && item.receiptUri ? (
            <ScrollView maximumZoomScale={5} minimumZoomScale={1} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
              <Image source={{ uri: item.receiptUri }} style={{ width: '100%', height: 600 }} resizeMode="contain" />
            </ScrollView>
          ) : (
            <Text style={s.viewerText}>{t('item.pdfNoPreview')}</Text>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  scroll: { padding: 20, paddingTop: 4, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
  missing: { fontFamily: fonts.body, fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 60 },
  name: { fontFamily: fonts.headline, fontSize: 26, color: colors.text },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 18 },
  brandChip: { backgroundColor: '#ECECEA', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  brandChipText: { fontFamily: fonts.semi, fontSize: 12, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, marginBottom: 14, ...shadow },
  cardTitle: { fontFamily: fonts.headline, fontSize: 16, color: colors.text, marginBottom: 12 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#ECECEA', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  coverageText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowKey: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  rowVal: { fontFamily: fonts.medium, fontSize: 14, color: colors.text, flexShrink: 1, textAlign: 'right', marginInlineStart: 16 },
  thumb: { width: '100%', height: 120, borderRadius: 8, backgroundColor: '#EDEDEA' },
  pdfThumb: { alignItems: 'center', justifyContent: 'center' },
  focal: { backgroundColor: colors.primary },
  focalTitle: { fontFamily: fonts.headline, fontSize: 18, color: '#FFFFFF' },
  focalText: { fontFamily: fonts.body, fontSize: 14, color: '#DCE8E3', marginVertical: 10, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  action: { flex: 1 },
  confirm: { backgroundColor: colors.badge.urgent.bg, borderRadius: radius.card, padding: 14 },
  confirmText: { fontFamily: fonts.medium, fontSize: 14, color: colors.badge.urgent.fg, marginBottom: 12 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  viewerClose: { position: 'absolute', top: 40, right: 20, zIndex: 2, padding: 8 },
  viewerText: { fontFamily: fonts.body, color: '#FFFFFF', textAlign: 'center', padding: 32 },
});

/** ₪1,299 or ₪1,299.90, in the app's language. */
function formatPrice(value: number): string {
  return `₪${value.toLocaleString(getLang() === 'he' ? 'he-IL' : 'en-US', { maximumFractionDigits: 2 })}`;
}
