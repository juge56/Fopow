/**
 * One scrapbook entry (/scrapbook/<id>) shown as a taped-in polaroid: photo,
 * handwritten title, date, stats and who you rode with.
 */
import { close } from '@/lib/nav';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Overlay } from '@/components/Overlay';
import { Avatar, Button, T } from '@/components/ui';
import { firstName } from '@/lib/format';
import { img } from '@/lib/images';
import { useData } from '@/store/useApp';
import { shadow } from '@/theme';

export default function ScrapbookPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { scrapbook, users } = useData((s) => ({ scrapbook: s.scrapbook, users: s.users }));
  const i = Math.max(0, scrapbook.findIndex((s) => s.id === id));
  const s = scrapbook[i];
  const go = (d: number) => router.setParams({ id: scrapbook[(i + d + scrapbook.length) % scrapbook.length].id });

  return (
    <Overlay>
      <View style={styles.pola}>
        <View style={styles.tape} />
        <Image source={img(s.photo)} style={{ width: '100%', aspectRatio: 1 }} contentFit="cover" />
        <T style={styles.hand}>{s.title}</T>
        <T w={700} size={11} color="#7a7466" style={{ letterSpacing: 1, marginTop: 2 }}>{s.date.toUpperCase()} · {s.place.toUpperCase()}</T>
        <T size={12.5} color="#444" style={{ marginTop: 8 }}>{s.note}</T>
        <View style={styles.stats}>{s.stats.map((x) => <View key={x} style={styles.stat}><T w={700} size={10.5} color="#2a2a2a">{x}</T></View>)}</View>
        <View style={styles.with}>
          {s.with.map((u) => <Avatar key={u} src={users[u].avatar} size={22} />)}
          <T size={11.5} color="#666">with {s.with.map((u) => firstName(users[u].name)).join(' and ')}</T>
        </View>
      </View>
      <View style={styles.nav}>
        <Button small variant="secondary" icon="back" label="Previous" onPress={() => go(-1)} />
        <Button small variant="secondary" label="Close" onPress={() => close()} />
        <Button small variant="secondary" label="Next" onPress={() => go(1)} />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  pola: { width: '100%', backgroundColor: '#fbf8f1', padding: 12, paddingBottom: 16, borderRadius: 4, transform: [{ rotate: '-1.6deg' }], ...shadow.float },
  tape: { position: 'absolute', top: -12, alignSelf: 'center', width: 92, height: 26, backgroundColor: 'rgba(248,200,62,0.75)', transform: [{ rotate: '2deg' }], zIndex: 2 },
  hand: { fontFamily: 'Caveat_600SemiBold', fontSize: 27, color: '#2a2a2a', marginTop: 10, letterSpacing: 0 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  stat: { backgroundColor: '#ece6d6', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  with: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginTop: 20 },
});
