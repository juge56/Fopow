/**
 * Season stats: the full breakdown behind the numbers on Profile (days, vertical,
 * distance, speed and so on).
 */
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SectionHeader, Stat } from '@/components/ui';
import { useData } from '@/store/useApp';

function Rows({ items }: { items: [string, string | number, string?][] }) {
  const rows: (typeof items)[] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return (
    <View style={{ gap: 10, paddingHorizontal: 16 }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>{r.map(([l, v, u]) => <Stat key={l} label={l} value={v} unit={u} />)}</View>
      ))}
    </View>
  );
}

export default function SeasonStats() {
  const insets = useSafeAreaInsets();
  const { season, badges } = useData((s) => ({ season: s.season, badges: s.badges }));
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
      <SectionHeader title="2025/26 season" style={{ marginTop: 16 }} />
      <Rows items={[
        ['Days on snow', season.days], ['Vertical', `${Math.round(season.vertFt / 1000)}K`, 'ft'],
        ['Distance', season.distMi.toFixed(1), 'mi'], ['Top speed', season.topMph, 'mph'],
        ['Total runs', season.runs], ['Runs per day', (season.runs / season.days).toFixed(1)],
        ['Resorts visited', 7], ['Longest run', '3.1', 'mi'],
      ]} />
      <SectionHeader title="Lifetime" />
      <Rows items={[['Days', 84], ['Vertical', '1.42M', 'ft'], ['Seasons', 4], ['Badges', badges.filter((b) => b.earnedAt).length]]} />
    </ScrollView>
  );
}
