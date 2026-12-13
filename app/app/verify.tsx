import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../src/store/items';
import { Button } from '../src/components/ui';
import { addMonths, parseISO, toISO, today } from '../src/lib/warranty';
import { colors, fonts, radius } from '../src/theme';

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
      await addItem(data);
      router.dismissTo('/home');
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={s.headerTitle}>{existing ? 'Edit item' : hasReceipt ? 'Check the details' : 'Add manually'}</Text>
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
                  <Image source={{ uri: receiptUri }} style={s.image} resizeMode="contain" accessibilityLabel="Receipt preview" />
                </ScrollView>
              ) : (
                <View style={s.pdf}>
                  <Ionicons name="document-text-outline" size={48} color={colors.primary} />
                  <Text style={s.pdfText}>PDF attached</Text>
                </View>
              )}
            </View>
          ) : null}

          {!existing && hasReceipt ? (
            <View style={s.chip}>
              <Ionicons name="information-circle-outline" size={16} color={colors.badge.soon.fg} />
              <Text style={s.chipText}>Automatic scanning is not connected yet. Please enter the details from your receipt.</Text>
            </View>
          ) : null}

          <Field label="Product name *" value={name} onChangeText={setName} placeholder="e.g. Dyson V15 Detect Vacuum" />
          <Field label="Brand / Manufacturer *" value={brand} onChangeText={setBrand} placeholder="e.g. Dyson" />
          <Field
            label="Purchase date * (YYYY-MM-DD)"
            value={date}
            onChangeText={setDate}
            placeholder="2024-12-02"
            error={date.length > 0 && !parsedDate ? 'Use the format YYYY-MM-DD, e.g. 2024-12-02' : undefined}
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label="Warranty duration (months) *"
            value={months}
            onChangeText={setMonths}
            placeholder="24"
            keyboardType="number-pad"
            error={months.length > 0 && !monthsOk ? 'Enter a whole number of months (1-240)' : undefined}
          />
          <Field label="Model" value={model} onChangeText={setModel} placeholder="Optional" />
          <Field label="Serial number" value={serial} onChangeText={setSerial} placeholder="Optional" />
          <Field label="Store" value={store} onChangeText={setStore} placeholder="Optional" />

          <Button label={existing ? 'Save changes' : 'Save to Vault'} onPress={save} disabled={!valid} style={{ marginTop: 8 }} />
          {!existing ? (
            <Pressable onPress={fillSample} accessibilityRole="button" style={s.link}>
              <Text style={s.linkText}>Fill with sample data (demo)</Text>
            </Pressable>
          ) : null}
          {!existing && hasReceipt ? (
            <Pressable onPress={() => router.replace('/add')} accessibilityRole="button" style={s.link}>
              <Text style={s.linkText}>Retake photo</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  error,
  ...props
}: { label: string; error?: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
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
  chipText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.badge.soon.fg, marginLeft: 8 },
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
  linkText: { fontFamily: fonts.semi, fontSize: 14, color: colors.primary },
});
