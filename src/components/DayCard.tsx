/** "Latest day tracked" card: live recording, GPX import and a photo of the day. */
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { parseGpx } from '@/lib/gpx';
import { img, mediaSource } from '@/lib/images';
import { startRecording, stopRecording, useRecorder } from '@/lib/recorder';
import { elapsedSeconds, formatDuration, M_TO_FT } from '@/lib/tracking';
import { thousands } from '@/lib/format';
import { useApp, useData } from '@/store/useApp';
import { colors, radius } from '@/theme';
import { Button, Card, T } from './ui';

function TrackPath({ path }: { path: [number, number][] }) {
  if (path.length < 2) return <Svg width="100%" height="100%"><Rect width="100%" height="100%" fill="#1d2a42" /></Svg>;
  const k = Math.cos((path[0][0] * Math.PI) / 180);
  const xs = path.map((p) => p[1] * k), ys = path.map((p) => p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min(280 / Math.max(x1 - x0, 1e-6), 130 / Math.max(y1 - y0, 1e-6));
  const step = Math.max(1, Math.floor(path.length / 600));
  let d = '';
  for (let i = 0; i < path.length; i += step) {
    const x = 160 + (xs[i] - (x0 + x1) / 2) * s, y = 85 - (ys[i] - (y0 + y1) / 2) * s;
    d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 170" preserveAspectRatio="xMidYMid slice">
      <Rect width="320" height="170" fill="#1d2a42" />
      {[30, 60, 90, 120, 150].map((y) => <Path key={y} d={`M0 ${y} Q80 ${y - 14} 160 ${y} T320 ${y}`} stroke="rgba(255,255,255,0.06)" fill="none" />)}
      <Path d={d} fill="none" stroke="#ff6a2b" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

async function readText(uri: string) {
  if (Platform.OS === 'web') return (await fetch(uri)).text();
  const { File } = await import('expo-file-system');
  return new File(uri).text();
}

export function DayCard() {
  const lastDay = useData((s) => s.lastDay);
  // Guests see the join prompt instead (and keep recording) rather than a "saved" message for something that wasn't saved.
  const { saveDay, showToast, setDayPhoto, requireAccount } = useApp.getState();
  const rec = useRecorder();

  const live = rec.active && rec.day;
  const a = live ? rec.day! : null;
  const secs = a ? (rec.mode === 'gps' ? (rec.now - rec.startedAt) / 1000 : elapsedSeconds(a)) : lastDay.seconds;
  const runs = a ? a.runs : lastDay.runs;
  const dist = a ? a.distMi : lastDay.distMi;
  const down = a ? a.down : lastDay.down;
  const up = a ? a.up : lastDay.up;
  const max = a ? a.maxMph : lastDay.maxMph;
  const avg = secs > 0 ? dist / (secs / 3600) : 0;
  const path = a ? a.path : lastDay.path;

  const stop = () => {
    if (!requireAccount('save your ski days')) return;
    const day = stopRecording();
    if (!day) return;
    saveDay(day);
    showToast(`Day saved: ${day.runs} runs, ${thousands(day.down * M_TO_FT)} ft`);
  };

  const importGpx = async () => {
    if (!requireAccount('import your ski days')) return;
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/gpx+xml', 'application/xml', 'text/xml', '*/*'], copyToCacheDirectory: true });
    if (res.canceled) return;
    const file = res.assets[0];
    try {
      const g = parseGpx(await readText(file.uri));
      saveDay({ title: g.name ?? file.name.replace(/\.gpx$/i, ''), source: 'Imported from GPX file', runs: g.day.runs, up: g.day.up, down: g.day.down,
        distMi: g.day.distMi, maxMph: g.day.maxMph, seconds: g.seconds, path: g.day.path });
      showToast(`Imported ${thousands(g.points)} GPS points`);
    } catch {
      showToast('That file doesn’t look like a GPX activity');
    }
  };

  const pickPhoto = async () => {
    if (!requireAccount('add photos to your days')) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled) { setDayPhoto({ kind: 'uri', uri: res.assets[0].uri }); showToast('Photo added to this day'); }
  };

  const cells: [string, string][] = [
    ['Runs', String(runs)], ['Elapsed', formatDuration(secs)], ['Distance', `${dist.toFixed(2)} mi`],
    ['Vert down', `${thousands(down * M_TO_FT)} ft`], ['Vert up', `${thousands(up * M_TO_FT)} ft`], ['Avg speed', `${avg.toFixed(1)} mph`],
    ['Max speed', `${max.toFixed(1)} mph`],
  ];
  const source = live ? (rec.mode === 'gps' ? 'Recording · phone GPS' : rec.mode === 'demo' ? 'Recording · demo mode' : 'Waiting for GPS…') : lastDay.source;

  return (
    <Card style={styles.card}>
      <View style={styles.map}>
        {path.length > 1 || live ? <TrackPath path={path} /> : <Image source={img('track')} style={StyleSheet.absoluteFill} contentFit="cover" />}
        <View style={styles.src}>
          <View style={[styles.srcDot, live && { backgroundColor: colors.red }]} />
          <T w={600} size={11} color={colors.white}>{source}</T>
        </View>
      </View>
      <View style={styles.grid}>
        {cells.map(([k, v]) => (
          <View key={k} style={styles.cell}>
            <T w={600} size={10.5} color={colors.muted} style={{ textTransform: 'uppercase' }}>{k}</T>
            <T w={700} size={16}>{v}</T>
          </View>
        ))}
        <View style={[styles.cell, { width: '66.66%' }]}>
          <T w={600} size={10.5} color={colors.muted} style={{ textTransform: 'uppercase' }}>{live ? 'Status' : 'Where'}</T>
          <T w={700} size={13} numberOfLines={1}>{live ? 'Tracking in progress' : lastDay.title}</T>
        </View>
      </View>

      {!live && (
        <View style={styles.photo}>
          {lastDay.photo ? <Image source={mediaSource(lastDay.photo)} style={StyleSheet.absoluteFill} contentFit="cover" />
            : <T size={13} color={colors.muted}>No photo from this day yet</T>}
          <Button small variant="secondary" icon="camera" label={lastDay.photo ? 'Change photo' : 'Add photo'} onPress={pickPhoto} style={styles.photoBtn} />
        </View>
      )}

      <View style={styles.acts}>
        {live ? (
          <Button label="Stop and save" variant="danger" onPress={stop} style={{ flex: 1 }} />
        ) : (
          <>
            <Button label="Record a day" icon="rec" onPress={startRecording} style={{ flex: 1 }} />
            <Button label="Import GPX" icon="upload" variant="secondary" onPress={importGpx} style={{ flex: 1 }} />
          </>
        )}
      </View>
      <T size={11.5} color={colors.muted} style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
        Record uses your phone’s GPS. Import GPX reads an activity exported from Strava, Slopes, Garmin or Apple Health and works out runs, vertical, distance and speed.
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, overflow: 'hidden' },
  map: { height: 170, backgroundColor: '#1d2a42' },
  src: { position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(15,22,38,0.72)', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  srcDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '33.33%', paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', borderBottomWidth: 1, borderRightWidth: 1, borderColor: colors.line, gap: 2 },
  photo: { margin: 12, aspectRatio: 16 / 10, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  photoBtn: { position: 'absolute', right: 10, bottom: 10 },
  acts: { flexDirection: 'row', gap: 8, padding: 12, paddingTop: 12 },
});
