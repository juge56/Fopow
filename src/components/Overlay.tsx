import { close } from '@/lib/nav';

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@/theme';

/** Dimmed backdrop for transparent-modal routes; tapping outside closes it. */
export function Overlay({ children }: { children: ReactNode }) {
  return (
    <View style={styles.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close" />
      <View style={styles.inner} pointerEvents="box-none">{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  inner: { width: '100%', maxWidth: 360, alignItems: 'center' },
});
