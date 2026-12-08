/**
 * Map tab. Opens on the mountain you are closest to (by GPS), or your home
 * mountain if location is off. Pick any resort to view its terrain and pistes.
 * Runs, lifts and spots come from OpenStreetMap (see data/resortMap.ts), with
 * layer switches for Trails, Lifts, Friends and Spots. FoPOW badge spots
 * (data/badgeSpots.ts) show as gold stars.
 */
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Medal } from '@/components/Medal';
import { TileMap, type MapLine, type MapMarker } from '@/components/TileMap';
import { Avatar, Chip, T } from '@/components/ui';
import { LIFT_COLOR, RUN_COLORS, RUN_LABELS, SPOT_STYLE, useResortMap, type Spot } from '@/data/resortMap';
import { badgeSpots, type BadgeSpot } from '@/data/badgeSpots';
import type { Badge, Hub } from '@/data/types';
import { img } from '@/lib/images';
import { haversineMi } from '@/lib/tracking';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius, REGIONS, shadow } from '@/theme';

type Fix = { lat: number; lon: number };
type Layer = 'runs' | 'lifts' | 'friends' | 'spots';
type Picked = { kind: 'osm'; spot: Spot } | { kind: 'badge'; poi: BadgeSpot };
const LAYERS: [Layer, string][] = [['runs', 'Trails'], ['lifts', 'Lifts'], ['friends', 'Friends'], ['spots', 'Spots']];
/** Midpoint of a flat [lat, lon, …] line, for its label. */
const mid = (p: number[]) => { const i = Math.floor(p.length / 4) * 2; return { lat: p[i], lon: p[i + 1] }; };

/** Ask for location once and find the nearest resort. */
async function locate(): Promise<Fix | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    const pos = last ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: pos.coords.latitude, lon: pos.coords.longitude };
  } catch {
    return null;
  }
}
const nearest = (hubs: Hub[], at: Fix) => hubs.reduce((best, h) => (haversineMi(at, h) < haversineMi(at, best) ? h : best), hubs[0]);

/** Small deterministic offsets so riders who share a home mountain don't stack on one point. */
const jitter = (id: string, i: number) => {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const a = ((h % 360) * Math.PI) / 180 + i;
  const r = 0.004 + ((h >>> 3) % 10) * 0.0012;
  return { dLat: Math.sin(a) * r, dLon: Math.cos(a) * r * 1.3 };
};

export default function MapTab() {
  const insets = useSafeAreaInsets();
  const { hubs, users, me, matches, badges } = useData((s) => ({ hubs: s.hubs, users: s.users, me: s.me, matches: s.matches, badges: s.badges }));
  const mapResortId = useApp((s) => s.mapResortId);
  const { setMapResort, showToast } = useApp.getState();
  const [here, setHere] = useState<Fix | null>(null);
  const [picking, setPicking] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [selectedRider, setSelectedRider] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [layers, setLayers] = useState<Record<Layer, boolean>>({ runs: true, lifts: true, friends: true, spots: true });
  const select = (rider: string | null, spot: Picked | null) => { setSelectedRider(rider); setPicked(spot); };

  const applyFix = (fix: Fix | null, announce: boolean) => {
    if (!fix) {
      if (announce) showToast('Turn on location to find your nearest mountain');
      return;
    }
    setHere(fix);
    const n = nearest(hubs, fix);
    setMapResort(n.id);
    setRecenter((k) => k + 1);
    if (announce) showToast(`Nearest mountain: ${n.name} (${Math.round(haversineMi(fix, n))} mi)`);
  };
  const findNearest = async (announce: boolean) => applyFix(await locate(), announce);

  // First visit: try GPS (until it answers, show your home mountain, then Jackson Hole).
  useEffect(() => {
    if (mapResortId) return;
    let live = true;
    locate().then((fix) => { if (live) applyFix(fix, false); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const resort = hubs.find((h) => h.id === (mapResortId ?? users[me].homeResortId)) ?? hubs.find((h) => h.id === 'jackson') ?? hubs[0];
  const crewIds = useMemo(() => new Set(matches.map((m) => m.otherId)), [matches]);
  const mapData = useResortMap(resort.id);
  const resortBadges = badgeSpots[resort.id];
  const mapped = !!mapData && mapData.runs.length + mapData.lifts.length > 0;

  const lines: MapLine[] = useMemo(() => {
    if (!mapData) return [];
    const out: MapLine[] = [];
    if (layers.runs) {
      // easier runs first so harder ones draw on top where they overlap
      const order: Record<string, number> = { unknown: 0, easy: 1, intermediate: 2, advanced: 3, expert: 4 };
      [...mapData.runs].sort((a, b) => order[a.d] - order[b.d]).forEach((r, i) => out.push({
        key: `run${i}`, p: r.p, color: RUN_COLORS[r.d], width: r.d === 'expert' ? 3.4 : 2.8, casing: 'rgba(255,255,255,0.75)', dash: r.d === 'expert' ? '7 4' : undefined,
      }));
    }
    if (layers.lifts) mapData.lifts.forEach((l, i) => out.push({ key: `lift${i}`, p: l.p, color: LIFT_COLOR, width: 2.2, ends: true }));
    return out;
  }, [mapData, layers.runs, layers.lifts]);

  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = [];
    // other resorts nearby, tappable to switch
    for (const h of hubs) {
      if (h.id === resort.id || haversineMi(h, resort) > 60) continue;
      list.push({
        key: `r-${h.id}`, lat: h.lat, lon: h.lon, anchor: 'bottom', hit: 30,
        onPress: () => { setMapResort(h.id); setRecenter((k) => k + 1); },
        render: () => <View style={styles.otherPin}><T w={700} size={11} color="#22304a">{h.name}</T></View>,
      });
    }
    // riders whose home mountain this is (your crew first, highlighted)
    const locals = !layers.friends ? [] : Object.values(users).filter((u) => u.id !== me && u.homeResortId === resort.id)
      .sort((a, b) => Number(crewIds.has(b.id)) - Number(crewIds.has(a.id))).slice(0, 8);
    locals.forEach((u, i) => {
      const { dLat, dLon } = jitter(u.id, i);
      list.push({
        key: `u-${u.id}`, lat: resort.lat + dLat, lon: resort.lon + dLon, hit: 24,
        onPress: () => select(u.id, null),
        render: () => <Avatar src={u.avatar} name={u.name} size={36} ring={crewIds.has(u.id) ? colors.green : colors.white} style={{ borderWidth: 3 }} />,
      });
    });
    // run and lift names when zoomed in (one label per named run: its longest piece)
    if (mapData && layers.runs) {
      const longest = new Map<string, { p: number[]; d: keyof typeof RUN_COLORS }>();
      for (const r of mapData.runs) if (r.n && (longest.get(r.n)?.p.length ?? 0) < r.p.length) longest.set(r.n, r);
      for (const [n, r] of longest) list.push({
        key: `rl-${n}`, ...mid(r.p), minZoom: 15,
        render: () => <T w={700} size={10.5} color={RUN_COLORS[r.d]} style={styles.runLabel}>{n}</T>,
      });
    }
    if (mapData && layers.lifts) {
      const named = new Set<string>();
      mapData.lifts.forEach((l, i) => {
        if (!l.n || named.has(l.n)) return;
        named.add(l.n);
        list.push({ key: `ll-${i}`, ...mid(l.p), minZoom: 14, render: () => <View style={styles.liftLabel}><T w={700} size={10} color={colors.white}>{l.n}</T></View> });
      });
    }
    if (mapData && layers.spots) {
      mapData.spots.forEach((sp, i) => {
        const st = SPOT_STYLE[sp.k];
        const small = sp.k === 'food' || sp.k === 'bar';
        list.push({
          key: `s-${i}`, lat: sp.la, lon: sp.lo, minZoom: small ? 14 : 12.5, hit: small ? 20 : 48,
          onPress: () => select(null, { kind: 'osm', spot: sp }),
          render: () => small ? <View style={[styles.spotDot, { backgroundColor: st.color }]} /> : (
            <View style={styles.spotPill}>
              <View style={[styles.spotIcon, { backgroundColor: st.color }]}><T w={800} size={9} color={colors.white}>{st.glyph}</T></View>
              <T w={700} size={10.5} color="#1d2940" numberOfLines={1} style={{ maxWidth: 130 }}>{sp.n}</T>
            </View>
          ),
        });
      });
    }
    // FoPOW badge spots
    if (layers.spots && resortBadges) {
      for (const poi of resortBadges) list.push({
        key: `b-${poi.id}`, lat: poi.lat, lon: poi.lon, anchor: 'bottom', hit: 30,
        onPress: () => select(null, { kind: 'badge', poi }),
        render: () => (
          <View style={{ alignItems: 'center' }}>
            <View style={styles.badgeLabel}><T w={800} size={10.5} color="#201600">{poi.n}</T></View>
            <Icon name="star" size={22} color="#201600" fill={colors.gold} strokeWidth={1.4} />
          </View>
        ),
      });
    }
    list.push({
      key: 'resort', lat: resort.lat, lon: resort.lon, anchor: 'bottom',
      render: () => (
        <View style={{ alignItems: 'center' }}>
          <View style={styles.pinLabel}><T w={800} size={12} color={colors.white}>{resort.name}</T></View>
          <Icon name="pin" size={34} color={colors.primary} fill={colors.cta} strokeWidth={1.4} />
        </View>
      ),
    });
    if (here) list.push({ key: 'me', lat: here.lat, lon: here.lon, render: () => <View style={styles.meDot} /> });
    return list;
  }, [hubs, resort, users, me, crewIds, here, mapData, layers, resortBadges]); // eslint-disable-line react-hooks/exhaustive-deps

  const rider = selectedRider ? users[selectedRider] : null;
  const distance = here ? Math.round(haversineMi(here, resort)) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.bar}>
        <Pressable style={styles.picker} onPress={() => setPicking(true)} accessibilityRole="button" accessibilityLabel={`Change mountain, now ${resort.name}`}>
          <Icon name="pin" size={18} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <T w={800} size={15} numberOfLines={1}>{resort.name}, {resort.state}</T>
            <T size={11} color={colors.muted} numberOfLines={1}>
              {distance != null ? `${distance} mi away · ` : ''}{resort.newSnow} new · {resort.temp}
            </T>
          </View>
          <Icon name="chev" size={18} color={colors.muted} />
        </Pressable>
        <Pressable style={styles.gps} onPress={() => findNearest(true)} accessibilityRole="button" accessibilityLabel="Find my nearest mountain">
          <Icon name="target" size={20} color={colors.onCta} />
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        <TileMap center={resort} zoom={13} markers={markers} lines={lines} pisteTiles={!mapped} recenterKey={`${resort.id}-${recenter}`} onTapEmpty={() => select(null, null)} controlsTop={56} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.layerChips} contentContainerStyle={{ gap: 6, paddingHorizontal: 10 }}>
          {LAYERS.map(([k, l]) => <Chip key={k} label={l} active={layers[k]} onPress={() => setLayers((s) => ({ ...s, [k]: !s[k] }))} />)}
        </ScrollView>
        {mapped && layers.runs && (
          <View style={styles.legend} pointerEvents="none">
            {RUN_LABELS.map(([d, l]) => (
              <View key={d} style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: RUN_COLORS[d] }, d === 'expert' && { width: 6, marginRight: 2 }]} />
                {d === 'expert' && <View style={[styles.legendSwatch, { backgroundColor: RUN_COLORS[d], width: 6 }]} />}
                <T w={600} size={10} color="#1d2940">{l}</T>
              </View>
            ))}
            {layers.lifts && <View style={styles.legendItem}><View style={[styles.legendSwatch, { backgroundColor: LIFT_COLOR, height: 2.5 }]} /><T w={600} size={10} color="#1d2940">Lift</T></View>}
          </View>
        )}
        {mapData === null && (
          <View style={styles.legend} pointerEvents="none"><T w={600} size={10.5} color="#1d2940">Runs and lifts for {resort.name} aren’t mapped yet</T></View>
        )}
        {picked && <SpotCard picked={picked} badges={badges} resort={resort} bottom={Math.max(insets.bottom, 12) + 92} onClose={() => setPicked(null)} />}
        {rider && (
          <View style={[styles.riderCard, { bottom: Math.max(insets.bottom, 12) + 92 }]}>
            <Avatar src={rider.avatar} name={rider.name} size={44} />
            <View style={{ flex: 1 }}>
              <T w={700} size={15}>{rider.name}{crewIds.has(rider.id) ? '  · your crew' : ''}</T>
              <T size={12} color={colors.muted} numberOfLines={2}>{rider.status ?? `Home mountain: ${resort.name}`}</T>
            </View>
            <Pressable onPress={() => setSelectedRider(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={18} color={colors.muted} /></Pressable>
          </View>
        )}
      </View>

      <ResortPicker visible={picking} hubs={hubs} here={here} current={resort.id}
        onClose={() => setPicking(false)}
        onPick={(id) => { setMapResort(id); setRecenter((k) => k + 1); setPicking(false); select(null, null); }} />
    </View>
  );
}

/** Card for a tapped spot: what it is, plus directions, or the badge you can earn there. */
function SpotCard({ picked, badges, resort, bottom, onClose }: {
  picked: Picked; badges: Badge[]; resort: Hub; bottom: number; onClose: () => void;
}) {
  if (picked.kind === 'badge') {
    const { poi } = picked;
    const badge = badges.find((b) => b.id === poi.badge);
    return (
      <View style={[styles.card, { bottom, backgroundColor: colors.accent, borderColor: colors.accent }]}>
        <View style={{ flex: 1 }}>
          <T w={700} size={10} color="rgba(6,16,31,0.7)">{poi.type.toUpperCase()}</T>
          <T w={800} size={17} color={colors.onCta} style={{ marginVertical: 3 }}>{poi.n}</T>
          <T size={12} color={colors.onCta} numberOfLines={3}>{poi.bio}</T>
          {badge && (
            <Pressable onPress={() => router.push({ pathname: '/badge/[id]', params: { id: badge.id } })} style={styles.badgeRow} accessibilityRole="button">
              <Medal badge={badge} size={34} />
              <View><T w={700} size={10} color="rgba(6,16,31,0.7)">BADGE AVAILABLE</T><T w={800} size={12.5} color={colors.onCta}>{badge.name}</T></View>
            </Pressable>
          )}
        </View>
        <Image source={img(poi.photo)} style={styles.badgePhoto} contentFit="cover" />
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={18} color={colors.onCta} /></Pressable>
      </View>
    );
  }
  const { spot } = picked;
  const st = SPOT_STYLE[spot.k];
  const mi = haversineMi({ lat: spot.la, lon: spot.lo }, resort);
  return (
    <View style={[styles.card, { bottom }]}>
      <View style={[styles.cardIcon, { backgroundColor: st.color }]}><T w={800} size={16} color={colors.white}>{st.glyph}</T></View>
      <View style={{ flex: 1 }}>
        <T w={700} size={10} color={colors.muted}>{st.label.toUpperCase()}{spot.e ? ` · ${spot.e.toLocaleString()} FT` : ''}</T>
        <T w={800} size={16} style={{ marginVertical: 2 }}>{spot.n}</T>
        {!!spot.x && <T size={12} color={colors.text} numberOfLines={3}>{spot.x}</T>}
        <T size={11.5} color={colors.muted}>{mi < 0.2 ? `At ${resort.name}` : `${mi.toFixed(1)} mi from ${resort.name} base`}</T>
        <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${spot.la},${spot.lo}`)} style={{ marginTop: 6 }} accessibilityRole="link">
          <T w={700} size={12.5} color={colors.accent}>Open in Maps</T>
        </Pressable>
      </View>
      <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={18} color={colors.muted} /></Pressable>
    </View>
  );
}

function ResortPicker({ visible, hubs, here, current, onClose, onPick }: {
  visible: boolean; hubs: Hub[]; here: Fix | null; current: string; onClose: () => void; onPick: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const match = (h: Hub) => !query || `${h.name} ${h.state}`.toLowerCase().includes(query);
  const close = here ? [...hubs].sort((a, b) => haversineMi(here, a) - haversineMi(here, b)).slice(0, 3) : [];
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.sheetBack}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.sheetHead}>
            <T w={800} size={18} style={{ flex: 1 }}>Choose a mountain</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} color={colors.ink} /></Pressable>
          </View>
          <View style={styles.search}>
            <Icon name="search" size={16} color={colors.muted} />
            <TextInput value={q} onChangeText={setQ} placeholder="Search 50 mountains" placeholderTextColor={colors.muted} style={styles.searchInput} accessibilityLabel="Search mountains" autoCorrect={false} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }}>
            {!query && close.length > 0 && (
              <>
                <T w={700} size={11} color={colors.muted} style={styles.group}>NEAREST TO YOU</T>
                {close.map((h) => <Row key={`n-${h.id}`} h={h} here={here} on={h.id === current} onPick={onPick} />)}
              </>
            )}
            {REGIONS.map(([key, label]) => {
              const list = hubs.filter((h) => h.region === key && match(h));
              if (!list.length) return null;
              return (
                <View key={key}>
                  <T w={700} size={11} color={colors.muted} style={styles.group}>{label.toUpperCase()}</T>
                  {list.map((h) => <Row key={h.id} h={h} here={here} on={h.id === current} onPick={onPick} />)}
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Row({ h, here, on, onPick }: { h: Hub; here: Fix | null; on: boolean; onPick: (id: string) => void }) {
  return (
    <Pressable style={[styles.row, on && { backgroundColor: colors.blueSoft }]} onPress={() => onPick(h.id)} accessibilityRole="button">
      <View style={{ flex: 1 }}>
        <T w={700} size={14}>{h.name}, {h.state}</T>
        <T size={11.5} color={colors.muted}>{h.newSnow} new · {h.base} base{here ? ` · ${Math.round(haversineMi(here, h))} mi` : ''}</T>
      </View>
      {on && <Icon name="check" size={18} color={colors.accent} strokeWidth={2.4} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
  picker: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 },
  gps: { width: 48, borderRadius: radius.md, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center' },
  otherPin: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, borderWidth: 1, borderColor: '#cfd7e2' },
  pinLabel: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 2 },
  meDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#2f7bff', borderWidth: 3, borderColor: '#fff', ...shadow.card },
  layerChips: { position: 'absolute', top: 10, left: 0, right: 0, flexGrow: 0 },
  legend: { position: 'absolute', top: 50, left: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 10, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, maxWidth: '78%' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendSwatch: { width: 14, height: 4, borderRadius: 2 },
  runLabel: { textShadowColor: '#fff', textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
  liftLabel: { backgroundColor: LIFT_COLOR, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1.5 },
  spotDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#fff' },
  spotPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 11, paddingLeft: 2, paddingRight: 7, paddingVertical: 2, borderWidth: 1, borderColor: '#cfd7e2' },
  spotIcon: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { backgroundColor: colors.gold, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, marginBottom: 1 },
  card: { position: 'absolute', left: 10, right: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.line, ...shadow.float },
  cardIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  badgePhoto: { width: 84, aspectRatio: 3 / 4, borderRadius: 8, borderWidth: 2, borderColor: colors.white, marginTop: 18 },
  riderCard: { position: 'absolute', left: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.line, ...shadow.float },
  sheetBack: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { maxHeight: '85%', backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 6, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
  group: { letterSpacing: 1, paddingHorizontal: 16, marginTop: 14, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
});
