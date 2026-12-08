/// <reference types="node" />
/**
 * Tests for the ski-day tracker (lib/tracking.ts): distance, run counting, GPS noise
 * and jump filtering, the demo simulator, and GPX import. Run with `npm test`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseGpx } from '../gpx';
import { addFix, createSimulator, finishDay, formatDuration, haversineMi, newDay } from '../tracking';

test('haversine: one degree of latitude is about 69 miles', () => {
  const d = haversineMi({ lat: 40, lon: -105 }, { lat: 41, lon: -105 });
  assert.ok(Math.abs(d - 69.1) < 0.2, `got ${d}`);
});

test('counts a run only after a real descent followed by a lift ride', () => {
  const a = newDay();
  let t = 0, ele = 3000;
  const step = (dz: number) => addFix(a, { lat: 39.6 + t * 1e-5, lon: -106, ele: (ele += dz), t: (t += 10) * 1000 });
  for (let i = 0; i < 20; i++) step(-10); // 200 m down: one run
  for (let i = 0; i < 10; i++) step(+10); // 100 m up on a lift
  for (let i = 0; i < 3; i++) step(-10); // 30 m wobble: not a run
  finishDay(a);
  assert.equal(a.runs, 1);
  // The first fix is the baseline, so 19 of the 20 down-steps count: 190 + 30 m.
  assert.ok(Math.abs(a.down - 220) < 1, `down ${a.down}`);
  assert.ok(Math.abs(a.up - 100) < 1);
});

test('ignores altitude noise below 3 m', () => {
  const a = newDay();
  [0, 2, -2, 1, -1, 2].forEach((dz, i) => addFix(a, { lat: 40, lon: -105, ele: 1000 + dz, t: i * 1000 }));
  assert.equal(a.up, 0);
  assert.equal(a.down, 0);
});

test('drops GPS jumps of a mile or more from distance and speed', () => {
  const a = newDay();
  addFix(a, { lat: 40, lon: -105, ele: null, t: 0 });
  addFix(a, { lat: 41, lon: -105, ele: null, t: 1000 });
  assert.equal(a.distMi, 0);
  assert.equal(a.maxMph, 0);
});

test('simulator produces runs and plausible speeds', () => {
  const a = newDay(), next = createSimulator();
  for (let i = 0; i < 400; i++) addFix(a, next());
  finishDay(a);
  assert.ok(a.runs >= 2, `runs ${a.runs}`);
  assert.ok(a.maxMph > 15 && a.maxMph < 45, `max ${a.maxMph}`);
});

test('formatDuration', () => {
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatDuration(0), '–');
});

const gpx = (pts: string) => `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Morning Ski</name><trkseg>${pts}</trkseg></trk></gpx>`;

test('parseGpx reads name, points, elevation and time', () => {
  const pts = Array.from({ length: 30 }, (_, i) => {
    const ele = i < 20 ? 3000 - i * 10 : 2810 + (i - 20) * 10;
    return `<trkpt lat="${39.6 + i * 0.0003}" lon="-106"><ele>${ele}</ele><time>2026-01-10T15:${String(i).padStart(2, '0')}:00Z</time></trkpt>`;
  }).join('');
  const r = parseGpx(gpx(pts));
  assert.equal(r.name, 'Morning Ski');
  assert.equal(r.points, 30);
  assert.equal(r.hasTime, true);
  assert.equal(r.seconds, 29 * 60);
  assert.equal(r.day.runs, 1);
  assert.ok(r.day.distMi > 0.5);
});

test('parseGpx handles self-closing points and namespaced tags', () => {
  const r = parseGpx(`<gpx><gpx:trk><gpx:trkseg><gpx:trkpt lat="1" lon="2"/><gpx:trkpt lat="1.001" lon="2"/></gpx:trkseg></gpx:trk></gpx>`);
  assert.equal(r.points, 2);
  assert.equal(r.hasTime, false);
});

test('parseGpx rejects files without a track', () => {
  assert.throws(() => parseGpx('<html><body>nope</body></html>'));
});
