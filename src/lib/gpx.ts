/**
 * Minimal GPX reader for activity exports (Strava, Slopes, Garmin, Apple
 * Health). React Native has no DOMParser, so this scans the XML directly.
 */
import { addFix, elapsedSeconds, finishDay, newDay, type DayAccumulator } from './tracking';

export interface GpxResult {
  name: string | null;
  points: number;
  hasTime: boolean;
  day: DayAccumulator;
  seconds: number;
}

const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`));
  return m ? Number(m[1]) : NaN;
};
const child = (body: string, name: string) => {
  const m = body.match(new RegExp(`<(?:\\w+:)?${name}>([^<]*)</(?:\\w+:)?${name}>`));
  return m ? m[1].trim() : null;
};

export function parseGpx(xml: string): GpxResult {
  const re = /<(?:\w+:)?(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?\1>)/g;
  const day = newDay();
  let points = 0, hasTime = false, m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const lat = attr(m[2], 'lat'), lon = attr(m[2], 'lon');
    if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
    const body = m[3] ?? '';
    const ele = child(body, 'ele'), time = child(body, 'time');
    const t = time ? Date.parse(time) : points * 1000;
    if (time) hasTime = true;
    addFix(day, { lat, lon, ele: ele != null ? Number(ele) : null, t, mph: time ? null : 0 });
    points++;
  }
  if (points < 2) throw new Error('No track points found');
  finishDay(day);
  const nameMatch = xml.match(/<trk>[\s\S]*?<name>([^<]+)<\/name>/) ?? xml.match(/<metadata>[\s\S]*?<name>([^<]+)<\/name>/);
  return { name: nameMatch ? nameMatch[1].trim() : null, points, hasTime, day, seconds: hasTime ? elapsedSeconds(day) : 0 };
}
