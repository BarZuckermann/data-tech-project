import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './ui';
import { isAdjusted, resetAdjustments, setAdjustments, TEXT_SIZES, TOGGLES, useAdjustments } from '../lib/accessibility';
import { t, useLang } from '../i18n';
import { colors, fonts, radius, shadow } from '../theme';

/** The accessibility button on the edge of every screen, and its menu. Web only (see lib/accessibility.ts). */
export function AccessibilityButton() {
  useLang(); // re-render in the new language when it changes
  const router = useRouter();
  const a = useAdjustments();
  const [open, setOpen] = useState(false);
  if (Platform.OS !== 'web') return null;

  const step = TEXT_SIZES.findIndex((size) => size === a.textSize);
  const close = () => setOpen(false);

  return (
    <>
      <View style={s.edge}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.open')}
          accessibilityState={{ expanded: open }}
          style={({ pressed }) => [s.button, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="accessibility" size={24} color="#FFFFFF" />
          {isAdjusted(a) ? <View style={s.dot} /> : null}
        </Pressable>
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={s.scrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('common.close')} tabIndex={-1} />
          <View style={s.sheet} accessibilityLabel={t('a11y.title')}>
            <View style={s.titleRow}>
              <Text style={s.title} accessibilityRole="header">{t('a11y.title')}</Text>
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10} style={s.close}>
                <Ionicons name="close" size={26} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView style={{ marginHorizontal: -8 }} contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 8 }}>
              <View style={s.row}>
                <Text style={s.label}>{t('a11y.textSize')}</Text>
                <View style={s.stepper}>
                  <Step icon="remove" label={t('a11y.smaller')} disabled={step <= 0} onPress={() => setAdjustments({ textSize: TEXT_SIZES[step - 1] })} />
                  <Text style={s.size} accessibilityLiveRegion="polite">{`${a.textSize}%`}</Text>
                  <Step icon="add" label={t('a11y.larger')} disabled={step >= TEXT_SIZES.length - 1} onPress={() => setAdjustments({ textSize: TEXT_SIZES[step + 1] })} />
                </View>
              </View>
              {TOGGLES.map((name) => (
                <View key={name} style={s.row}>
                  <Text style={s.label}>{t(`a11y.${name}`)}</Text>
                  <Switch
                    value={a[name]}
                    onValueChange={(on) => setAdjustments({ [name]: on })}
                    trackColor={{ true: colors.primary, false: colors.muted }}
                    accessibilityLabel={t(`a11y.${name}`)}
                  />
                </View>
              ))}
              <Button label={t('a11y.reset')} variant="secondary" icon="refresh-outline" disabled={!isAdjusted(a)} onPress={resetAdjustments} style={{ marginTop: 16 }} />
              <Pressable
                onPress={() => {
                  close();
                  router.push('/accessibility');
                }}
                accessibilityRole="link"
                style={s.link}
              >
                <Text style={s.linkText}>{t('a11y.statement')}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Step({ icon, label, disabled, onPress }: { icon: 'add' | 'remove'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={[s.step, disabled && { opacity: 0.35 }]}>
      <Ionicons name={icon} size={22} color={colors.primary} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  // Half way up the left edge, clear of the chat's send button and the + button.
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center', pointerEvents: 'box-none' },
  button: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderTopRightRadius: 14, borderBottomRightRadius: 14, borderWidth: 2, borderLeftWidth: 0, borderColor: '#FFFFFF', ...shadow },
  dot: { position: 'absolute', top: 5, right: 5, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFC94D', borderWidth: 1, borderColor: '#FFFFFF' },
  scrim: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 480, maxHeight: '88%', backgroundColor: colors.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontFamily: fonts.headline, fontSize: 20, color: colors.text },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 50, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 6 },
  label: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { width: 44, height: 44, borderRadius: radius.card, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  size: { minWidth: 56, textAlign: 'center', fontFamily: fonts.semi, fontSize: 16, color: colors.text },
  link: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  linkText: { fontFamily: fonts.semi, fontSize: 15, color: colors.primary, textDecorationLine: 'underline' },
});
