/**
 * Ski-day statistics from a stream of GPS fixes. Pure functions, shared by
 * live recording and GPX import, so they can be unit tested without a device.
 */
export const M_TO_FT = 3.28084;
export const MS_TO_MPH = 2.23694;

export interface Fix {
  lat: number;
  lon: number;
  /** meters, may be null when the device has no altitude */
  ele: number | null;
  /** epoch milliseconds */
  t: number;
  /** mph if the device reports it */
  mph?: number | null;
}

export interface DayAccumulator {
  runs: number;
  up: number;
  down: number;
  distMi: number;
  maxMph: number;
  ref: number | null;
  prev: Fix | null;
  drop: number;
  climb: number;
  path: [number, number][];
  t0: number | null;
  t1: number | null;
}

/** Ignore altitude changes smaller than this (meters) to filter GPS noise. */
const NOISE_M = 3;
/** A descent of at least this many meters counts as a run. */
const RUN_MIN_DROP_M = 45;
/** Climbing this many meters means you are on a lift, which ends the run. */
const LIFT_MIN_CLIMB_M = 30;

export const newDay = (): DayAccumulator => ({
  runs: 0, up: 0, down: 0, distMi: 0, maxMph: 0, ref: null, prev: null, drop: 0, climb: 0, path: [], t0: null, t1: null,
});

export function haversineMi(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 3958.8, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Adds one fix to the accumulator (mutates and returns it). */
export function addFix(a: DayAccumulator, f: Fix): DayAccumulator {
  if (a.prev) {
    const d = haversineMi(a.prev, f);
    const hours = (f.t - a.prev.t) / 3.6e6;
    if (d < 1) {
      a.distMi += d;
      const mph = f.mph != null ? f.mph : hours > 0 ? d / hours : 0;
      if (mph < 95 && mph > a.maxMph) a.maxMph = mph;
    }
  }
  if (f.ele != null && !Number.isNaN(f.ele)) {
    if (a.ref == null) a.ref = f.ele;
    const dz = f.ele - a.ref;
    if (dz > NOISE_M) {
      a.up += dz; a.ref = f.ele; a.climb += dz;
      if (a.climb > LIFT_MIN_CLIMB_M) {
        if (a.drop > RUN_MIN_DROP_M) a.runs++;
        a.drop = 0;
      }
    } else if (dz < -NOISE_M) {
      a.down -= dz; a.ref = f.ele; a.drop -= dz; a.climb = 0;
    }
  }
  if (a.t0 == null) a.t0 = f.t;
  a.t1 = f.t;
  a.prev = f;
  a.path.push([f.lat, f.lon]);
  return a;
}

/** Closes out a final run that ended without another lift ride. */
export function finishDay(a: DayAccumulator): DayAccumulator {
  if (a.drop > RUN_MIN_DROP_M) { a.runs++; a.drop = 0; }
  return a;
}

export const elapsedSeconds = (a: DayAccumulator) => (a.t0 != null && a.t1 != null ? (a.t1 - a.t0) / 1000 : 0);

export function formatDuration(s: number) {
  if (!(s > 0)) return '–';
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = Math.floor(s) % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * Demo-mode generator: a lift ride up, then a run down, on repeat. Each call
 * returns the next fix 20 seconds of mountain time later.
 */
export function createSimulator(start = { lat: 43.6245, lon: -72.8201, ele: 1290 }) {
  let { lat, lon, ele } = start;
  let phase: 'lift' | 'ski' = 'ski', left = 520, t = 0, liftLon = lon;
  return (): Fix => {
    t += 20;
    if (phase === 'lift') {
      ele += 24; lat += 0.0006; lon += (liftLon - lon) * 0.2; left -= 24;
      if (left <= 0) { phase = 'ski'; left = 500 + Math.random() * 120; }
      return { lat, lon, ele, mph: 11, t: t * 1000 };
    }
    const mph = 16 + Math.random() * 24, mi = (mph * 20) / 3600, drop = mi * 1609 * 0.2;
    ele -= drop; lat -= (mi / 69) * 0.8; lon += (Math.sin(t / 90) * mi) / 69 * 1.1; left -= drop;
    if (left <= 0) { phase = 'lift'; left = 550; liftLon = lon + (Math.random() - 0.5) * 0.004; }
    return { lat, lon, ele, mph, t: t * 1000 };
  };
}
