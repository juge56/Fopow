/**
 * A real, pannable and pinch-zoomable map built from free web map tiles, with
 * no native map SDK (so it runs in Expo Go, on Android, iOS and the web).
 *
 * Base layer: OpenTopoMap (terrain and contour lines, built on OpenStreetMap).
 * Overlay: OpenSnowMap pistes (ski runs and lifts mapped in OpenStreetMap).
 * Both require the attribution shown in the corner.
 */
import { Image } from 'expo-image';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { type GestureResponderEvent, type LayoutChangeEvent, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Icon } from './Icon';
import { T } from './ui';

const TILE = 256;
const MIN_Z = 3;
const MAX_Z = 17;
const BASE = (z: number, x: number, y: number) => `https://tile.opentopomap.org/${z}/${x}/${y}.png`;
const PISTES = (z: number, x: number, y: number) => `https://tiles.opensnowmap.org/pistes/${z}/${x}/${y}.png`;

/** lat/lon to world pixels at zoom z (Web Mercator). */
export function project(lat: number, lon: number, z: number) {
  const n = TILE * 2 ** z;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
}
function unproject(x: number, y: number, z: number) {
  const n = TILE * 2 ** z;
  const lon = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat, lon };
}

export interface MapMarker {
  key: string;
  lat: number;
  lon: number;
  /** content drawn centered on the point (or bottom-centered when `anchor` is 'bottom') */
  render: () => ReactNode;
  anchor?: 'center' | 'bottom';
  onPress?: () => void;
  /** hit radius in px */
  hit?: number;
  /** only shown at this zoom level or closer */
  minZoom?: number;
}

/** A polyline drawn on the map (ski runs, lifts). Points are flat [lat, lon, lat, lon, …]. */
export interface MapLine {
  key: string;
  p: number[];
  color: string;
  width: number;
  dash?: string;
  /** a lighter outline under the line so it stands out on the terrain */
  casing?: string;
  /** dots at both ends (lift stations) */
  ends?: boolean;
}

export function TileMap({ center, zoom = 13, markers = [], lines = [], pisteTiles = true, onTapEmpty, recenterKey, controlsTop = 60 }: {
  controlsTop?: number;
  lines?: MapLine[];
  /** draw the OpenSnowMap piste tiles (turn off when drawing your own runs and lifts) */
  pisteTiles?: boolean;
  center: { lat: number; lon: number };
  zoom?: number;
  markers?: MapMarker[];
  onTapEmpty?: () => void;
  /** change this to snap the map back to `center` / `zoom` */
  recenterKey?: string | number;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  // view: center in world px at fractional zoom zf
  const [view, setView] = useState(() => ({ ...center, zf: zoom }));
  // Snap back when the caller changes the center, zoom or recenter key (state reset during render, not in an effect).
  const anchorKey = `${center.lat},${center.lon},${zoom},${recenterKey ?? ''}`;
  const [anchor, setAnchor] = useState(anchorKey);
  if (anchor !== anchorKey) { setAnchor(anchorKey); setView({ ...center, zf: zoom }); }

  const z = Math.max(MIN_Z, Math.min(MAX_Z, Math.round(view.zf)));
  const scale = 2 ** (view.zf - z);
  const c = project(view.lat, view.lon, z);
  // top-left of the screen in tile-zoom world px
  const left = c.x - size.w / 2 / scale;
  const top = c.y - size.h / 2 / scale;

  const toScreen = (lat: number, lon: number) => {
    const p = project(lat, lon, z);
    return { x: (p.x - left) * scale, y: (p.y - top) * scale };
  };

  // ---- gestures: pan, pinch, tap, wheel ----
  const g = useRef({ x0: 0, y0: 0, start: view, pinch0: 0, moved: false, origin: { x: 0, y: 0 } });
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const dist = (t: readonly { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
  const panTo = (start: typeof view, dx: number, dy: number) => {
    const zs = Math.round(start.zf), sc = 2 ** (start.zf - zs);
    const p = project(start.lat, start.lon, zs);
    const ll = unproject(p.x - dx / sc, p.y - dy / sc, zs);
    setView({ ...start, ...ll });
  };
  const zoomBy = (f: number) => setView((v) => ({ ...v, zf: Math.max(MIN_Z, Math.min(MAX_Z, v.zf + Math.log2(f))) }));

  const tap = (px: number, py: number) => {
    let best: MapMarker | null = null, bestD = Infinity;
    for (const m of markers) {
      if (!m.onPress || (m.minZoom && view.zf < m.minZoom)) continue;
      const s = toScreen(m.lat, m.lon);
      const cy = m.anchor === 'bottom' ? s.y - 22 : s.y;
      const d = Math.hypot(s.x - px, cy - py);
      if (d < (m.hit ?? 28) && d < bestD) { best = m; bestD = d; }
    }
    if (best) best.onPress!();
    else onTapEmpty?.();
  };

  const handlers = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      const t = e.nativeEvent.touches;
      Object.assign(g.current, { x0: e.nativeEvent.pageX, y0: e.nativeEvent.pageY, start: view, moved: false, pinch0: t.length > 1 ? dist(t) : 0 });
      wrap.current?.measureInWindow((x, y) => { g.current.origin = { x, y }; });
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const s = g.current, t = e.nativeEvent.touches;
      const dx = e.nativeEvent.pageX - s.x0, dy = e.nativeEvent.pageY - s.y0;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5 || t.length > 1) s.moved = true;
      if (!s.moved) return;
      if (t.length > 1) {
        if (!s.pinch0) { s.pinch0 = dist(t); s.start = view; return; }
        setView({ ...s.start, zf: Math.max(MIN_Z, Math.min(MAX_Z, s.start.zf + Math.log2(dist(t) / s.pinch0))) });
      } else {
        if (s.pinch0) { Object.assign(s, { pinch0: 0, start: view, x0: e.nativeEvent.pageX, y0: e.nativeEvent.pageY }); return; }
        panTo(s.start, dx, dy);
      }
    },
    onResponderRelease: () => {
      const s = g.current;
      s.pinch0 = 0;
      if (!s.moved) tap(s.x0 - s.origin.x, s.y0 - s.origin.y);
    },
  };
  const web = Platform.OS === 'web' ? { onWheel: (e: { deltaY: number; preventDefault?: () => void }) => zoomBy(e.deltaY < 0 ? 1.25 : 0.8) } : {};

  // ---- lines: built once per tile zoom, relative to a local origin (keeps SVG numbers small) ----
  const origin = project(center.lat, center.lon, z);
  const paths = useMemo(() => lines.map((l) => {
    let d = '';
    for (let i = 0; i + 1 < l.p.length; i += 2) {
      const q = project(l.p[i], l.p[i + 1], z);
      d += `${i ? 'L' : 'M'}${(q.x - origin.x).toFixed(1)} ${(q.y - origin.y).toFixed(1)}`;
    }
    const n = l.p.length;
    const a = n >= 2 ? project(l.p[0], l.p[1], z) : null, b = n >= 4 ? project(l.p[n - 2], l.p[n - 1], z) : null;
    return { l, d, ends: l.ends && a && b ? [{ x: a.x - origin.x, y: a.y - origin.y }, { x: b.x - origin.x, y: b.y - origin.y }] : [] };
  }), [lines, z, origin.x, origin.y]);

  // ---- visible tiles ----
  const tiles: { k: string; x: number; y: number; tx: number; ty: number }[] = [];
  if (size.w) {
    const n = 2 ** z;
    const x0 = Math.floor(left / TILE), x1 = Math.floor((left + size.w / scale) / TILE);
    const y0 = Math.max(0, Math.floor(top / TILE)), y1 = Math.min(n - 1, Math.floor((top + size.h / scale) / TILE));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const wx = ((tx % n) + n) % n;
      tiles.push({ k: `${z}/${tx}/${ty}`, x: (tx * TILE - left) * scale, y: (ty * TILE - top) * scale, tx: wx, ty });
    }
  }
  const ts = TILE * scale + 0.5; // tiny overlap hides seams

  return (
    <View ref={wrap} style={styles.wrap} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...handlers} {...(web as object)}>
      {tiles.map((t) => (
        <View key={t.k} pointerEvents="none" style={{ position: 'absolute', left: t.x, top: t.y, width: ts, height: ts }}>
          <Image source={{ uri: BASE(z, t.tx, t.ty) }} style={StyleSheet.absoluteFill} cachePolicy="memory-disk" transition={120} />
          {pisteTiles && z >= 10 && <Image source={{ uri: PISTES(z, t.tx, t.ty) }} style={StyleSheet.absoluteFill} cachePolicy="memory-disk" transition={120} />}
        </View>
      ))}
      {size.w > 0 && paths.length > 0 && (
        <Svg pointerEvents="none" width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <G transform={`translate(${(origin.x - left) * scale} ${(origin.y - top) * scale}) scale(${scale})`}>
            {paths.map(({ l, d }) => l.casing ? <Path key={`c-${l.key}`} d={d} fill="none" stroke={l.casing} strokeWidth={(l.width + 3) / scale} strokeLinecap="round" strokeLinejoin="round" /> : null)}
            {paths.map(({ l, d, ends }) => (
              <G key={l.key}>
                <Path d={d} fill="none" stroke={l.color} strokeWidth={l.width / scale} strokeDasharray={l.dash} strokeLinecap="round" strokeLinejoin="round" />
                {ends.map((e, i) => <Circle key={i} cx={e.x} cy={e.y} r={3.2 / scale} fill="#fff" stroke={l.color} strokeWidth={1.8 / scale} />)}
              </G>
            ))}
          </G>
        </Svg>
      )}
      {size.w > 0 && markers.map((m) => {
        if (m.minZoom && view.zf < m.minZoom) return null;
        const s = toScreen(m.lat, m.lon);
        if (s.x < -60 || s.y < -60 || s.x > size.w + 60 || s.y > size.h + 60) return null;
        return (
          <View key={m.key} pointerEvents="none" style={[styles.marker, { left: s.x, top: s.y },
            m.anchor === 'bottom' ? { transform: [{ translateX: '-50%' }, { translateY: '-100%' }] } : { transform: [{ translateX: '-50%' }, { translateY: '-50%' }] }]}>
            {m.render()}
          </View>
        );
      })}
      <View pointerEvents="none" style={styles.attr}>
        <T size={9} color="#33415c">© OpenStreetMap contributors · OpenTopoMap (CC-BY-SA) · OpenSnowMap</T>
      </View>
      <View style={[styles.zoom, { top: controlsTop }]}>
        <Pressable style={styles.zBtn} onPress={() => zoomBy(2)} accessibilityRole="button" accessibilityLabel="Zoom in"><Icon name="plus" size={20} color="#22304a" strokeWidth={2.2} /></Pressable>
        <Pressable style={styles.zBtn} onPress={() => zoomBy(0.5)} accessibilityRole="button" accessibilityLabel="Zoom out"><View style={{ width: 14, height: 2.2, backgroundColor: "#22304a", borderRadius: 1 }} /></Pressable>
        <Pressable style={[styles.zBtn, { borderBottomWidth: 0 }]} onPress={() => setView({ ...center, zf: zoom })} accessibilityRole="button" accessibilityLabel="Recenter"><Icon name="target" size={18} color="#22304a" /></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden', backgroundColor: '#dfe6ee' },
  marker: { position: 'absolute' },
  attr: { position: 'absolute', right: 4, bottom: 4, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  zoom: { position: 'absolute', right: 10, backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  zBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#e6e9ef' },
});
