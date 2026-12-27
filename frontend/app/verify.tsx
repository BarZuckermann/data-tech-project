import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../src/store/items';
import { Button } from '../src/components/ui';
import { scanReceipt } from '../src/lib/scan';
import { addMonths, parseISO, toISO, today } from '../src/lib/warranty';
import { colors, fonts, radius } from '../src/theme';
import { backIcon, t } from '../src/i18n';

// Screen 3: Scan Preview & Data Verification. Also used to edit an existing item (?id=...).
export default function Verify() {
  const { uri, mime, id } = useLocalSearchParams<{ uri?: string; mime?: string; id?: string }>();
  const { getItem, addItem, updateItem } = useItems();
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

  const parsedDate = parseISO(date);
  const parsedMonths = Number(months);
  const monthsOk = Number.isInteger(parsedMonths) && parsedMonths > 0 && parsedMonths <= 240;
  const valid = name.trim().length > 0 && brand.trim().length > 0 && !!parsedDate && monthsOk;

  const fillSample = () => {
    setName('Dyson V15 Detect Vacuum');
    setBrand('Dyson');
    setModel('SV47');
    setSerial('D15-8X2K-4471');
    setStore('Electronics Hub');
    setDate('2024-12-02');
    setMonths('24');
  };

  const save = async () => {
    if (!valid) return;
    const data = {
      name: name.trim(),
      brand: brand.trim(),
      model: model.trim() || undefined,
      serial: serial.trim() || undefined,
      store: store.trim() || undefined,
      purchaseDate: date.trim(),
      warrantyMonths: parsedMonths,
      endDate: addMonths(date.trim(), parsedMonths),
      receiptUri,
      receiptMime,
    };
    if (existing) {
      await updateItem(existing.id, data);
      router.back();
    } else {
      try {
        await addItem(data);
        router.dismissTo('/home');
      } catch {
        // The store keeps the error and the home screen shows it; stay here so nothing is lost.
      }
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <Text style={s.headerTitle}>{existing ? t('verify.edit') : hasReceipt ? t('verify.check') : t('verify.manual')}</Text>
        <View style={{ width: 24 }} />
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

          <Field label={t('verify.name')} value={name} onChangeText={setName} placeholder={t('verify.namePh')} />
          <Field label={t('verify.brand')} value={brand} onChangeText={setBrand} placeholder={t('verify.brandPh')} />
          <Field
            label={t('verify.date')}
            value={date}
            onChangeText={setDate}
            placeholder="2024-12-02"
            error={date.length > 0 && !parsedDate ? t('verify.dateErr') : undefined}
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label={t('verify.months')}
            value={months}
            onChangeText={setMonths}
            placeholder="24"
            keyboardType="number-pad"
            inputRef={monthsInput}
            error={months.length > 0 && !monthsOk ? t('verify.monthsErr') : undefined}
          />
          <Field label={t('verify.model')} value={model} onChangeText={setModel} placeholder={t('common.optional')} />
          <Field label={t('verify.serial')} value={serial} onChangeText={setSerial} placeholder={t('common.optional')} />
          <Field label={t('verify.store')} value={store} onChangeText={setStore} placeholder={t('common.optional')} />

          <Button label={existing ? t('verify.saveChanges') : t('verify.save')} onPress={save} disabled={!valid} style={{ marginTop: 8 }} />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  headerTitle: { fontFamily: fonts.headline, fontSize: 18, color: colors.text },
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
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: colors.canvas, borderRadius: 20, padding: 22, width: '100%', maxWidth: 400 },
  dialogTitle: { fontFamily: fonts.headline, fontSize: 18, color: colors.text, marginBottom: 6 },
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
