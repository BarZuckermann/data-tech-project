import React from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors, fonts } from '../theme';

/**
 * The Covered AI logo: a scan frame with an AI spark, and the name.
 * `stacked` puts the name under the mark (sign-in screens); otherwise it sits beside it (top bars).
 */
export function Logo({ size = 30, stacked = false, style }: { size?: number; stacked?: boolean; style?: ViewStyle }) {
  const fontSize = stacked ? Math.round(size * 0.42) : Math.round(size * 0.62);
  return (
    <View
      style={[stacked ? s.stacked : s.row, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Covered AI"
    >
      <Image source={require('../../assets/logo-mark.png')} style={{ width: size, height: size }} resizeMode="contain" />
      <Text style={[s.name, { fontSize }, stacked ? { marginTop: size * 0.22 } : { marginInlineStart: size * 0.34 }]}>
        Covered<Text style={s.ai}> AI</Text>
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  stacked: { alignItems: 'center', alignSelf: 'center' },
  // The name is always written left to right, also in the Hebrew layout.
  name: { fontFamily: fonts.headline, color: colors.text, writingDirection: 'ltr' },
  ai: { fontFamily: fonts.body, color: colors.primary },
});
