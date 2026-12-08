/** The crew-deck card for a rider, shared by the swipe deck and the "View card" screen. */
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { Level, Rider } from '@/data/types';
import { img } from '@/lib/images';
import { colors, difficulty } from '@/theme';
import { Icon } from './Icon';
import { Pill, Scrim, T } from './ui';

export function LevelMark({ level, color = colors.white }: { level: Level; color?: string }) {
  const c = level === 'Black' || level === 'Double Black' ? color : difficulty[level];
  const shape = level === 'Green' ? { borderRadius: 6 } : level === 'Blue' ? { borderRadius: 2 } : { borderRadius: 1, transform: [{ rotate: '45deg' }], width: 9, height: 9 };
  const mark = <View style={[{ width: 11, height: 11, backgroundColor: c }, shape]} />;
  return <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>{mark}{level === 'Double Black' && mark}</View>;
}

export function RiderCard({ rider }: { rider: Rider }) {
  return (
    <>
      {/* pointerEvents none: keeps the browser from starting a native image drag mid-swipe */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image source={img(rider.photo)} style={StyleSheet.absoluteFill} contentFit="cover" draggable={false} />
      </View>
      <Scrim />
      <View style={styles.info}>
        <T w={800} size={27} color={colors.white}>{rider.name} {rider.age ? <T w={500} size={20} color={colors.white}>{rider.age}</T> : null}</T>
        <View style={styles.where}><Icon name="pin" size={15} color={colors.white} /><T w={500} size={13.5} color={colors.white}>{rider.resort}</T></View>
        <View style={styles.row}>
          <Pill dark><LevelMark level={rider.level} /><T w={600} size={12} color={colors.white}>{rider.level}</T></Pill>
          {rider.terrain.map((t) => <Pill dark key={t}><T w={600} size={12} color={colors.white}>{t}</T></Pill>)}
        </View>
        <View style={[styles.row, { marginTop: 7 }]}>
          <Pill dark><Icon name="updown" size={13} color={colors.white} /><T w={600} size={12} color={colors.white}>{rider.vert} this season</T></Pill>
          <Pill dark><T w={600} size={12} color={colors.white}>{rider.days} days</T></Pill>
        </View>
        {!!rider.bio && <T size={13} color="#e3e9f2" style={{ marginTop: 10 }}>{rider.bio}</T>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  info: { position: 'absolute', left: 18, right: 18, bottom: 18 },
  where: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
});
