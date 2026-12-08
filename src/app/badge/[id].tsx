/**
 * Badge detail overlay (/badge/<badge id>): the medal, its tier, how to earn it, and
 * when and where you earned it (or your progress toward it).
 */
import { close } from '@/lib/nav';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Medal } from '@/components/Medal';
import { Overlay } from '@/components/Overlay';
import { Button, ProgressBar, T } from '@/components/ui';
import { useApp, useData } from '@/store/useApp';
import { colors, radius, shadow } from '@/theme';

export default function BadgeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { badges } = useData((s) => ({ badges: s.badges }));
  const toast = useApp((s) => s.showToast);
  const i = badges.findIndex((b) => b.id === id);
  const b = badges[i];
  if (!b) return null;
  const earned = !!b.earnedAt;
  const row = (k: string, v: string) => (
    <View style={styles.row}><T size={12.5} color={colors.muted}>{k}</T><T w={700} size={12.5}>{v}</T></View>
  );
  return (
    <Overlay>
      <View style={styles.card}>
        <Pressable style={styles.x} onPress={() => close()} accessibilityLabel="Close"><Icon name="x" color={colors.muted} /></Pressable>
        <Medal badge={b} size={120} />
        <T w={800} size={21} style={{ marginTop: 16 }}>{b.name}</T>
        <T w={800} size={11} color={earned ? '#b07d00' : colors.muted} style={{ letterSpacing: 1.5, marginVertical: 6 }}>{b.tier.toUpperCase()} BADGE · {b.points} PTS</T>
        <T size={13.5} color={colors.text} style={{ textAlign: 'center' }}>{b.description}</T>
        <View style={styles.info}>
          {earned ? (
            <>{row('Earned', b.earnedAt!)}{row('Where', b.earnedWhere!)}{row('Riders who have it', `${8 + i * 7}%`)}</>
          ) : (
            <>{row('Progress', `${b.progress![0]} of ${b.progress![1]}`)}<ProgressBar value={b.progress![0] / b.progress![1]} gold /></>
          )}
        </View>
        <Button style={{ alignSelf: 'stretch' }} label={earned ? 'Share badge' : 'Track this badge'}
          onPress={() => { close(); toast(earned ? 'Badge shared to your feed' : 'We’ll remind you about this badge'); }} />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', backgroundColor: colors.surface, borderRadius: 26, padding: 24, alignItems: 'center', ...shadow.float },
  x: { position: 'absolute', right: 10, top: 10, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  info: { alignSelf: 'stretch', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 12, marginVertical: 16, gap: 7 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
