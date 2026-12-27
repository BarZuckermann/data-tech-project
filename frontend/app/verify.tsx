import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../src/store/items';
import { Button, LanguageToggle } from '../src/components/ui';
import { scanReceipt } from '../src/lib/scan';
import { addMonths, formatDate, parseISO, toISO, today } from '../src/lib/warranty';
import type { WarrantyItem } from '../src/lib/warranty';
import { colors, fonts, radius } from '../src/theme';
import { backIcon, t, useLang } from '../src/i18n';
import { goBack } from '../src/lib/nav';
import { playSound } from '../src/lib/sounds';
import { useBanner } from '../src/components/Banner';

// Screen 3: Scan Preview & Data Verification. Also used to edit an existing item (?id=...).
export default function Verify() {
  useLang(); // re-render in the new language when it changes
  const { uri, mime, id } = useLocalSearchParams<{ uri?: string; mime?: string; id?: string }>();
  const { items, getItem, addItem, updateItem } = useItems();
  const [duplicate, setDuplicate] = useState<WarrantyItem | null>(null);
  const showBanner = useBanner();
  const router = useRouter();
  const existing = getItem(id);

  const receiptUri = existing?.receiptUri ?? uri;
  const receiptMime = existing?.receiptMime ?? mime;
  const isImage = !!receiptUri && !!receiptMime?.startsWith('image/');
  const hasReceipt = !!receiptUri;

  const [name, setName] = useState(existing?.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [serial, setSerial] = useState(existing?.serial ?? '');
  const [store, setStore] = useState(existing?.store ?? '');
  const [price, setPrice] = useState(existing?.price != null ? String(existing.price) : '');
  const [date, setDate] = useState(existing?.purchaseDate ?? toISO(today()));
  const [months, setMonths] = useState(String(existing?.warrantyMonths ?? 24));

  // A new receipt is read by the server (Gemini) and pre-fills the form. Fields the user has
  // already typed in are kept; the user checks everything before saving.
  const [askWarranty, setAskWarranty] = useState(false);
  const monthsInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [scan, setScan] = useState<'scanning' | 'done' | 'failed' | null>(!existing && hasReceipt ? 'scanning' : null);
  useEffect(() => {
    if (existing || !receiptUri) return;
    let cancelled = false;
    const initialDate = toISO(today());
    scanReceipt(receiptUri, receiptMime)
      .then((r) => {
        if (cancelled) return;
        if (!r.productName && !r.brand && !r.purchaseDate) return setScan('failed');
        if (r.productName) setName((v) => v || r.productName!);
        if (r.brand) setBrand((v) => v || r.brand!);
        if (r.store) setStore((v) => v || r.store!);
        if (r.price !== null && r.price !== undefined) setPrice((v) => v || String(r.price));
        if (r.purchaseDate) setDate((v) => (v === initialDate || !v ? r.purchaseDate! : v));
        if (r.warrantyMonths) setMonths((v) => (v === '24' || !v ? String(r.warrantyMonths) : v));
        else setAskWarranty(true); // not on the receipt: let the user choose
        setScan('done');
      })
      .catch(() => !cancelled && setScan('failed'));
    return () => {
      cancelled = true;
    };
    // Scan once per receipt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiptUri]);

  const [type, setType] = useState<ProductType | null>(null);
  // Errors show once a field has been typed in, or for every field after a save attempt.
  const [tried, setTried] = useState(false);
  // Locks saving while a request is on its way, so a double tap never saves twice. The ref locks at
  // once (state only changes on the next render); the state shows the spinner.
  const savingNow = useRef(false);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((v) => (v[field] ? v : { ...v, [field]: true }));
  const show = (field: string) => tried || !!touched[field];

  const parsedDate = parseISO(date);
  const parsedMonths = Number(months);
  const monthsOk = Number.isInteger(parsedMonths) && parsedMonths > 0 && parsedMonths <= 240;
  const isFuture = !!parsedDate && parsedDate.getTime() > today().getTime();

  const nameError = !name.trim() ? t('verify.nameErr') : undefined;
  const brandError = !brand.trim() ? t('verify.brandErr') : undefined;
  const dateError = !parsedDate ? t('verify.dateErr') : isFuture ? t('verify.dateFuture') : undefined;
  const monthsError = !months.trim() ? t('verify.monthsRequired') : !monthsOk ? t('verify.monthsErr') : undefined;
  const parsedPrice = Number(price.trim().replace(/[₪,\s]/g, ''));
  const priceError = price.trim() && (!Number.isFinite(parsedPrice) || parsedPrice < 0) ? t('verify.priceErr') : undefined;
  const valid = !nameError && !brandError && !dateError && !monthsError && !priceError;

  const pickType = (next: ProductType) => {
    setType(next);
    setMonths(String(SUGGESTED_MONTHS[next]));
  };

  const fillSample = () => {
    setName('Dyson V15 Detect Vacuum');
    setBrand('Dyson');
    setModel('SV47');
    setSerial('D15-8X2K-4471');
    setStore('Electronics Hub');
    setPrice('2499');
    setDate('2024-12-02');
    setMonths('24');
  };

  const save = async (confirmedDuplicate = false) => {
    setTried(true);
    if (!valid || savingNow.current) return;
    // Same product name and purchase date as an item already in the vault: ask before saving twice.
    if (!confirmedDuplicate) {
      const same = items.find(
        (i) => i.id !== existing?.id && i.purchaseDate === date.trim() && i.name.trim().toLowerCase() === name.trim().toLowerCase(),
      );
      if (same) return setDuplicate(same);
    }
    const data = {
      name: name.trim(),
      brand: brand.trim(),
      model: model.trim() || undefined,
      serial: serial.trim() || undefined,
      store: store.trim() || undefined,
      price: price.trim() ? parsedPrice : null, // null clears a price when editing
      purchaseDate: date.trim(),
      warrantyMonths: parsedMonths,
      endDate: addMonths(date.trim(), parsedMonths),
      receiptUri,
      receiptMime,
    };
    savingNow.current = true;
    setSaving(true);
    if (existing) {
      await updateItem(existing.id, data);
      goBack(router);
    } else {
      try {
        await addItem(data);
        showBanner({ text: 'banner.added', params: { name: data.name }, icon: 'checkmark-circle-outline' });
        playSound('click');
        router.dismissTo('/home');
      } catch {
        // The store keeps the error and the home screen shows it; stay here so nothing is lost.
        savingNow.current = false;
        setSaving(false);
      }
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <Text style={s.headerTitle}>{existing ? t('verify.edit') : hasReceipt ? t('verify.check') : t('verify.manual')}</Text>
        <LanguageToggle />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          {hasReceipt ? (
            <View style={s.preview}>
              {isImage ? (
                <ScrollView
                  maximumZoomScale={4}
                  minimumZoomScale={1}
                  contentContainerStyle={{ flexGrow: 1 }}
                  showsHorizontalScrollIndicator={false}
                  showsVerticalScrollIndicator={false}
                >
                  <Image source={{ uri: receiptUri }} style={s.image} resizeMode="contain" accessibilityLabel={t('verify.preview')} />
                </ScrollView>
              ) : (
                <View style={s.pdf}>
                  <Ionicons name="document-text-outline" size={48} color={colors.primary} />
                  <Text style={s.pdfText}>{t('verify.pdf')}</Text>
                </View>
              )}
            </View>
          ) : null}

          {scan ? (
            <View style={[s.chip, scan === 'done' && { backgroundColor: colors.badge.active.bg }]} accessibilityLiveRegion="polite">
              {scan === 'scanning' ? (
                <ActivityIndicator size="small" color={colors.badge.soon.fg} />
              ) : (
                <Ionicons
                  name={scan === 'done' ? 'sparkles-outline' : 'information-circle-outline'}
                  size={16}
                  color={scan === 'done' ? colors.badge.active.fg : colors.badge.soon.fg}
                />
              )}
              <Text style={[s.chipText, scan === 'done' && { color: colors.badge.active.fg }]}>
                {t(scan === 'scanning' ? 'verify.scanning' : scan === 'done' ? 'verify.scanned' : 'verify.scanFailed')}
              </Text>
            </View>
          ) : null}

          <Field
            label={t('verify.name')}
            value={name}
            onChangeText={setName}
            onBlur={() => touch('name')}
            placeholder={t('verify.namePh')}
            error={show('name') ? nameError : undefined}
          />
          <Field
            label={t('verify.brand')}
            value={brand}
            onChangeText={setBrand}
            onBlur={() => touch('brand')}
            placeholder={t('verify.brandPh')}
            error={show('brand') ? brandError : undefined}
          />
          <Field
            label={t('verify.date')}
            value={date}
            onChangeText={(v) => {
              setDate(v);
              touch('date');
            }}
            placeholder="2024-12-02"
            error={show('date') || isFuture ? dateError : undefined}
            keyboardType="numbers-and-punctuation"
          />

          <Text style={s.label}>{t('verify.type')}</Text>
          <View style={s.types}>
            {PRODUCT_TYPES.map((p) => (
              <Pressable
                key={p}
                onPress={() => pickType(p)}
                accessibilityRole="radio"
                accessibilityState={{ selected: type === p }}
                style={[s.type, type === p && s.typeOn]}
              >
                <Text style={[s.typeText, type === p && s.typeTextOn]}>{t(`verify.type.${p}`)}</Text>
              </Pressable>
            ))}
          </View>
          {type ? <Text style={s.hint}>{t('verify.typeHint', { n: SUGGESTED_MONTHS[type] })}</Text> : null}

          <Field
            label={t('verify.months')}
            value={months}
            onChangeText={(v) => {
              setMonths(v);
              touch('months');
            }}
            placeholder="24"
            keyboardType="number-pad"
            inputRef={monthsInput}
            error={show('months') ? monthsError : undefined}
          />
          <Field label={t('verify.model')} value={model} onChangeText={setModel} placeholder={t('common.optional')} />
          <Field label={t('verify.serial')} value={serial} onChangeText={setSerial} placeholder={t('common.optional')} />
          <Field label={t('verify.store')} value={store} onChangeText={setStore} placeholder={t('common.optional')} />
          <Field
            label={t('verify.price')}
            value={price}
            onChangeText={(v) => {
              setPrice(v);
              touch('price');
            }}
            placeholder={t('common.optional')}
            keyboardType="decimal-pad"
            error={show('price') ? priceError : undefined}
          />

          {tried && !valid ? (
            <Text style={s.formError} accessibilityRole="alert">
              {t('verify.fixErrors')}
            </Text>
          ) : null}
          {saving ? (
            <ActivityIndicator color={colors.primary} style={{ minHeight: 48, marginTop: 8 }} />
          ) : (
            <Button label={existing ? t('verify.saveChanges') : t('verify.save')} onPress={() => void save()} style={{ marginTop: 8 }} />
          )}
          {!existing ? (
            <Pressable onPress={fillSample} accessibilityRole="button" style={s.link}>
              <Text style={s.linkText}>{t('verify.sample')}</Text>
            </Pressable>
          ) : null}
          {!existing && hasReceipt ? (
            <Pressable onPress={() => router.replace('/add')} accessibilityRole="button" style={s.link}>
              <Text style={s.linkText}>{t('verify.retake')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={!!duplicate} transparent animationType="fade" onRequestClose={() => setDuplicate(null)}>
        <View style={s.scrim}>
          <View style={s.dialog} accessibilityRole="alert">
            <Text style={s.dialogTitle}>{t('verify.duplicate.title')}</Text>
            {duplicate ? <Text style={s.dialogItem}>{duplicate.name}</Text> : null}
            <Text style={s.dialogBody}>{duplicate ? t('verify.duplicate.body', { date: formatDate(duplicate.purchaseDate) }) : ''}</Text>
            <Button
              label={t('verify.duplicate.save')}
              onPress={() => {
                setDuplicate(null);
                void save(true);
              }}
            />
            <Pressable accessibilityRole="button" style={s.dialogOption} onPress={() => setDuplicate(null)}>
              <Text style={s.dialogOptionText}>{t('verify.duplicate.back')}</Text>
            </Pressable>
            {duplicate ? (
              <Pressable
                accessibilityRole="button"
                style={s.dialogOption}
                onPress={() => {
                  const id = duplicate.id;
                  setDuplicate(null);
                  router.replace({ pathname: '/item/[id]', params: { id } });
                }}
              >
                <Text style={s.dialogOptionText}>{t('verify.duplicate.view')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={askWarranty} transparent animationType="fade" onRequestClose={() => setAskWarranty(false)}>
        <View style={s.scrim}>
          <View style={s.dialog} accessibilityRole="alert">
            <Text style={s.dialogTitle}>{t('verify.noWarranty.title')}</Text>
            <Text style={s.dialogBody}>{t('verify.noWarranty.body')}</Text>
            <Button
              label={t('verify.noWarranty.default')}
              onPress={() => {
                setMonths('12');
                setAskWarranty(false);
              }}
            />
            <Pressable
              accessibilityRole="button"
              style={s.dialogOption}
              onPress={() => {
                setMonths('');
                setAskWarranty(false);
                setTimeout(() => monthsInput.current?.focus(), 50);
              }}
            >
              <Text style={s.dialogOptionText}>{t('verify.noWarranty.manual')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={s.dialogOption}
              onPress={() => {
                setMonths('');
                setAskWarranty(false);
              }}
            >
              <Text style={s.dialogOptionText}>{t('verify.noWarranty.empty')}</Text>
            </Pressable>
            <Text style={s.dialogNote}>{t('verify.noWarranty.note')}</Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Common warranty lengths in Israel, offered as a starting point. The user can always change them.
const PRODUCT_TYPES = ['phone', 'computer', 'tv', 'large', 'small', 'other'] as const;
type ProductType = (typeof PRODUCT_TYPES)[number];
const SUGGESTED_MONTHS: Record<ProductType, number> = { phone: 12, computer: 12, tv: 36, large: 36, small: 12, other: 12 };

function Field({
  label,
  error,
  inputRef,
  ...props
}: { label: string; error?: string; inputRef?: React.Ref<React.ComponentRef<typeof TextInput>> } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        ref={inputRef}
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#A5ACA8"
        style={[s.input, error ? { borderColor: colors.badge.urgent.fg } : null]}
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: {
    flexDirection: 'row', flexWrap: 'wrap', rowGap: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  headerTitle: { flexGrow: 1, flexShrink: 1, marginHorizontal: 8, textAlign: 'center', fontFamily: fonts.headline, fontSize: 18, color: colors.text },
  scroll: { padding: 20, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
  preview: { height: 220, backgroundColor: '#EDEDEA', borderRadius: radius.card, overflow: 'hidden', marginBottom: 14 },
  image: { width: '100%', height: 220 },
  pdf: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pdfText: { fontFamily: fonts.medium, color: colors.muted, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badge.soon.bg,
    borderRadius: radius.card,
    padding: 10,
    marginBottom: 18,
  },
  chipText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.badge.soon.fg, marginInlineStart: 8 },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
  },
  error: { fontFamily: fonts.body, fontSize: 12, color: colors.badge.urgent.fg, marginTop: 4 },
  link: { alignItems: 'center', paddingVertical: 12 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  type: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  typeOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  typeTextOn: { color: '#FFFFFF' },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, marginBottom: 10 },
  formError: { fontFamily: fonts.semi, fontSize: 13, color: colors.badge.urgent.fg, textAlign: 'center', marginTop: 4 },
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: colors.canvas, borderRadius: 20, padding: 22, width: '100%', maxWidth: 400 },
  dialogTitle: { fontFamily: fonts.headline, fontSize: 18, color: colors.text, marginBottom: 6 },
  dialogItem: { fontFamily: fonts.semi, fontSize: 15, color: colors.text, marginBottom: 4 },
  dialogBody: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, marginBottom: 16 },
  dialogOption: {
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 10,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  dialogOptionText: { fontFamily: fonts.semi, fontSize: 15, color: colors.primary },
  dialogNote: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 12 },
  linkText: { fontFamily: fonts.semi, fontSize: 14, color: colors.primary },
});
