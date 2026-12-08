/** "View skier card": a rider's crew card, opened from a chat or the map. */
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Overlay } from '@/components/Overlay';
import { RiderCard } from '@/components/RiderCard';
import { Button, T } from '@/components/ui';
import type { Level } from '@/data/types';
import { close } from '@/lib/nav';
import { useData } from '@/store/useApp';
import { colors, shadow } from '@/theme';

const kFt = (ft: number) => (ft >= 1e6 ? `${(ft / 1e6).toFixed(2)}M` : `${Math.round(ft / 1000)}K`);

export default function RiderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { u, hub } = useData((s) => {
    const user = s.users[id];
    return { u: user, hub: s.hubs.find((h) => h.id === user?.homeResortId) };
  });
  if (!u) return <Overlay><T>This rider isn’t available.</T></Overlay>;
  const rider = {
    id: u.id, name: u.name, age: u.age ?? 0, photo: u.photo ?? u.avatar ?? hub?.photo ?? 'cover',
    resort: hub ? `${hub.name}, ${hub.state}` : u.home ?? '', level: (u.level ?? 'Blue') as Level, terrain: u.terrain,
    vert: `${kFt(u.season.vertFt)} ft`, days: u.season.days, bio: u.bio ?? '',
  };
  return (
    <Overlay>
      <View style={styles.card}><RiderCard rider={rider} /></View>
      <Button label="Close" variant="secondary" onPress={() => close()} style={{ marginTop: 14, alignSelf: 'stretch' }} />
    </Overlay>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', aspectRatio: 3 / 4.3, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surfaceAlt, ...shadow.float },
});
