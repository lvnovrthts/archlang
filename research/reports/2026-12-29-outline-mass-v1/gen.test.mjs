// #159 생성기 v1 의 작은 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { skeleton, variant, why, IDEA_IDS } from './gen.mjs';
import { rasterOf, measure } from './measure.mjs';
import { simple, area, band } from './geom.mjs';

const sample = (ver, n = 30) => Array.from({ length: n }, (_, s) => variant(skeleton(ver, s), s % 5));

test('고친 판(b)의 윤곽은 모두 닫힌 단순 다각형이고 대지 안이며 떠 있지 않다', () => {
  for (const m of sample('b')) {
    assert.equal(why(m), null);
    for (const f of m.floors) for (const p of f.parts) { assert.ok(simple(p.bot) && simple(p.top)); assert.equal(p.bot.length, p.top.length); }
    assert.equal(measure(rasterOf(m)).floating, false);
  }
});
test('연면적은 목표 근처다(가운데 절반이 ±25% 안)', () => {
  const err = sample('b', 50).map((m) => Math.abs(m.gfa - m.target) / m.target).sort((a, b) => a - b);
  assert.ok(err[Math.floor(err.length * 0.75)] < 0.25, `75 백분위 오차 ${err[Math.floor(err.length * 0.75)]}`);
});
test('기록의 줄마다 까닭이 있고, 주된 생각 줄이 하나 있다', () => {
  for (const m of sample('b')) { assert.ok(m.rec.every((r) => r.reason && r.reason.length > 1)); assert.equal(m.rec.filter((r) => r.main).length, 1); assert.ok(IDEA_IDS.includes(m.idea)); }
});
test('같은 씨앗이면 같은 안', () => assert.deepEqual(variant(skeleton('b', 7), 2).floors, variant(skeleton('b', 7), 2).floors));
test('사선 자르기는 높이 10 m 위 층의 북쪽 면을 기울인다(위 윤곽이 아래 윤곽보다 북쪽에서 짧다)', () => {
  let seen = 0;
  for (let s = 0; s < 50 && !seen; s++) {
    const m = variant(skeleton('b', s), 0); if (!m.sups.includes('slope')) continue;
    for (const f of m.floors) for (const p of f.parts) { const yb = Math.max(...p.bot.map((q) => q[1])), yt = Math.max(...p.top.map((q) => q[1])); if (f.z1 > 10 && yt < yb - 0.1) seen++; }
  }
  assert.ok(seen > 0);
});
test('꺾인 띠는 단순 다각형이고 넓이가 길이 × 깊이 근처다', () => {
  const P = band([[0, 0], [10, 0], [10 + 8 * Math.cos(0.4), 8 * Math.sin(0.4)]], 6);
  assert.ok(simple(P)); assert.ok(Math.abs(Math.abs(area(P)) - (18 * 6 - 36 * Math.tan(0.2))) < 0.5); // 안쪽 마이터만큼 준다
});
