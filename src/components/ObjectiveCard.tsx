/**
 * A weekly challenge card (Challenges tab): what to do, the reward, a progress bar,
 * time left, and a Join button when withAction is set.
 */
import { StyleSheet, View } from 'react-native';
import type { Objective } from '@/data/types';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Button, Card, ProgressBar, T } from './ui';

export function ObjectiveCard({ o, withAction }: { o: Objective; withAction?: boolean }) {
  const toggle = useApp((s) => s.toggleObjective);
  const [done, total] = o.progress;
  return (
    <Card style={styles.card}>
      <View style={styles.ic}><Icon name={o.icon as IconName} color={colors.goldDeep} /></View>
      <View style={{ flex: 1 }}>
        <T w={700} size={14}>{o.name}</T>
        <T size={12.5} color={colors.muted} style={{ marginTop: 2, marginBottom: 8 }}>{o.description}</T>
        <ProgressBar value={done / total} gold={o.joined} />
        <View style={styles.rw}>
          <T w={600} size={11.5} color="#b07d00" style={{ flex: 1 }}>{o.reward}</T>
          <T size={11.5} color={colors.muted}>{done.toLocaleString('en-US')}/{total.toLocaleString('en-US')} · {o.endsIn}</T>
        </View>
        {withAction && (
          <Button small label={o.joined ? 'Joined' : 'Join challenge'} icon={o.joined ? 'check' : undefined} variant={o.joined ? 'secondary' : 'primary'}
            onPress={() => toggle(o.id)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 14, alignItems: 'flex-start' },
  ic: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff6dc', alignItems: 'center', justifyContent: 'center' },
  rw: { flexDirection: 'row', gap: 8, marginTop: 7 },
});
