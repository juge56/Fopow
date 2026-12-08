/**
 * Live day recording. Uses the phone's GPS through expo-location; when
 * location is unavailable (denied, no fix, desktop browser) it falls back to
 * a clearly labelled demo simulation so the feature can still be shown.
 */
import * as Location from 'expo-location';
import { create } from 'zustand';
import { addFix, createSimulator, elapsedSeconds, finishDay, MS_TO_MPH, newDay, type DayAccumulator } from './tracking';
import type { TrackedDay } from '@/data/types';

type Mode = 'gps' | 'demo';

interface RecorderState {
  active: boolean;
  mode: Mode | null;
  day: DayAccumulator | null;
  startedAt: number;
  /** bumps on every fix so subscribers re-render */
  tick: number;
  /** wall clock, refreshed every second while recording (drives the elapsed timer) */
  now: number;
}

export const useRecorder = create<RecorderState>(() => ({ active: false, mode: null, day: null, startedAt: 0, tick: 0, now: 0 }));

let sub: Location.LocationSubscription | null = null;
let simTimer: ReturnType<typeof setInterval> | null = null;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
let clock: ReturnType<typeof setInterval> | null = null;

function stopClock() {
  if (clock) clearInterval(clock);
  clock = null;
}

function stopSources() {
  sub?.remove(); sub = null;
  if (simTimer) clearInterval(simTimer); simTimer = null;
  if (fallbackTimer) clearTimeout(fallbackTimer); fallbackTimer = null;
}

function startDemo() {
  stopSources();
  const next = createSimulator();
  useRecorder.setState({ mode: 'demo', day: newDay(), tick: 0 });
  simTimer = setInterval(() => {
    const { day } = useRecorder.getState();
    if (!day) return;
    addFix(day, next());
    useRecorder.setState((s) => ({ tick: s.tick + 1 }));
  }, 1000);
}

export async function startRecording() {
  useRecorder.setState({ active: true, mode: null, day: newDay(), startedAt: Date.now(), tick: 0, now: Date.now() });
  stopClock();
  clock = setInterval(() => useRecorder.setState({ now: Date.now() }), 1000);
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return startDemo();
    useRecorder.setState({ mode: 'gps' });
    fallbackTimer = setTimeout(() => {
      const d = useRecorder.getState().day;
      if (useRecorder.getState().active && d && !d.prev) startDemo();
    }, 9000);
    sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 2 },
      (p) => {
        const { day, mode } = useRecorder.getState();
        if (!day || mode !== 'gps') return;
        const c = p.coords;
        addFix(day, { lat: c.latitude, lon: c.longitude, ele: c.altitude ?? null, t: p.timestamp, mph: c.speed != null && c.speed >= 0 ? c.speed * MS_TO_MPH : null });
        useRecorder.setState((s) => ({ tick: s.tick + 1 }));
      },
    );
  } catch {
    startDemo();
  }
}

/** Stops recording and returns the finished day, ready to save. */
export function stopRecording(): TrackedDay | null {
  const { day, mode, startedAt } = useRecorder.getState();
  stopSources();
  stopClock();
  useRecorder.setState({ active: false, mode: null, day: null, tick: 0 });
  if (!day) return null;
  finishDay(day);
  return {
    title: 'Today',
    source: mode === 'gps' ? 'Recorded with phone GPS' : 'Recorded in demo mode',
    runs: day.runs, up: day.up, down: day.down, distMi: day.distMi, maxMph: day.maxMph, path: day.path,
    seconds: mode === 'gps' ? (Date.now() - startedAt) / 1000 : elapsedSeconds(day),
  };
}
