import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Badge } from '@/data/types';
import { colors } from '@/theme';
import { Medal } from './Medal';
import { ProgressBar, T } from './ui';

/** Three-column grid of medals; locked badges show progress toward unlocking. */
export function BadgeGrid({ list }: { list: Badge[] }) {
  return (
    <View style={styles.grid}>
      {list.map((b) => (
        <Pressable key={b.id} style={styles.cell} onPress={() => router.push({ pathname: '/badge/[id]', params: { id: b.id } })}
          accessibilityRole="button" accessibilityLabel={`${b.name}${b.earnedAt ? '' : ', locked'}`}>
          <Medal badge={b} />
          <T w={600} size={12} style={{ textAlign: 'center' }} numberOfLines={1}>{b.name}</T>
          {b.earnedAt ? (
            <T size={10.5} color={colors.muted}>{b.earnedAt}</T>
          ) : (
            <View style={{ width: '70%', gap: 3, alignItems: 'center' }}>
              <ProgressBar value={b.progress![0] / b.progress![1]} gold style={{ alignSelf: 'stretch', height: 4 }} />
              <T size={10.5} color={colors.muted}>{b.progress![0]} / {b.progress![1]}</T>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, rowGap: 20 },
  cell: { width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
});
