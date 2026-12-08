/**
 * Real ski runs, lifts and on-mountain spots for each resort, from OpenStreetMap
 * (© OpenStreetMap contributors, ODbL). Baked into the `resort_maps` table so the
 * app loads one small JSON per mountain instead of querying OpenStreetMap live.
 */
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type RunLevel = 'easy' | 'intermediate' | 'advanced' | 'expert' | 'unknown';
export type SpotKind = 'peak' | 'view' | 'shrine' | 'memorial' | 'art' | 'hut' | 'food' | 'bar';

/** Points are flat [lat, lon, lat, lon, …]. */
export interface RunLine { n: string | null; d: RunLevel; p: number[] }
export interface LiftLine { n: string | null; t: string; p: number[] }
export interface Spot { n: string; k: SpotKind; la: number; lo: number; /** elevation, ft */ e?: number; /** description */ x?: string }
export interface ResortMap { runs: RunLine[]; lifts: LiftLine[]; spots: Spot[] }

export const RUN_COLORS: Record<RunLevel, string> = {
  easy: '#1f9d55', intermediate: '#2563eb', advanced: '#111827', expert: '#111827', unknown: '#7c8796',
};
export const RUN_LABELS: [RunLevel, string][] = [['easy', 'Easy'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['expert', 'Expert']];
export const LIFT_COLOR = '#dc2626';

export const SPOT_STYLE: Record<SpotKind, { label: string; color: string; glyph: string }> = {
  peak: { label: 'Peak', color: '#475569', glyph: '▲' },
  view: { label: 'Viewpoint', color: '#0e7490', glyph: '◉' },
  shrine: { label: 'Shrine', color: '#a855f7', glyph: '✦' },
  memorial: { label: 'Memorial', color: '#7c3aed', glyph: '✦' },
  art: { label: 'Public art', color: '#db2777', glyph: '✿' },
  hut: { label: 'Hut / shelter', color: '#92400e', glyph: '⌂' },
  food: { label: 'Food', color: '#ea580c', glyph: '●' },
  bar: { label: 'Bar / après', color: '#ca8a04', glyph: '●' },
};

const cache = new Map<string, ResortMap | null>();
const inflight = new Map<string, Promise<ResortMap | null>>();

export function loadResortMap(id: string): Promise<ResortMap | null> {
  if (cache.has(id)) return Promise.resolve(cache.get(id)!);
  let p = inflight.get(id);
  if (!p) {
    p = (async () => {
      const { data, error } = await supabase.from('resort_maps').select('data').eq('resort_id', id).maybeSingle();
      if (error) throw error;
      const map = (data?.data as ResortMap | undefined) ?? null;
      cache.set(id, map);
      return map;
    })().finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}

/** Map data for a resort: undefined while loading, null if none is mapped. */
export function useResortMap(id: string): ResortMap | null | undefined {
  const [loaded, setLoaded] = useState<{ id: string; map: ResortMap | null } | null>(null);
  useEffect(() => {
    if (cache.has(id)) return;
    let live = true;
    loadResortMap(id).then((map) => { if (live) setLoaded({ id, map }); }, () => { if (live) setLoaded({ id, map: null }); });
    return () => { live = false; };
  }, [id]);
  if (cache.has(id)) return cache.get(id);
  return loaded?.id === id ? loaded.map : undefined;
}
