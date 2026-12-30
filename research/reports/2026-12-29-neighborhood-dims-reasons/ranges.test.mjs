// #158 보고서 수치를 지킨다. 건물 값을 바꾸면 보고서 글(gen.mjs)과 ranges.json 도 다시 만든다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILDINGS } from './buildings.mjs';
import { STATS, check153, parkingFit, sunSetback, rangesJson } from './ranges.mjs';

test('여섯 채 이상, 값마다 등급', () => {
  assert.ok(BUILDINGS.length >= 6);
  for (const st of Object.values(STATS)) for (const v of st.values) assert.ok(['원문확인', '2차자료', '추정'].includes(v.g), `${st.key} ${v.b}`);
});

test('구간: 대지·연면적·층수', () => {
  assert.deepEqual(STATS.site_m2.observed, [73.7, 442.2]);
  assert.deepEqual(STATS.gfa_m2.observed, [104.68, 1385.15]);
  assert.deepEqual(STATS.floors_above.common, [4, 5]);
  assert.equal(STATS.site_m2.n, 13);
  assert.equal(STATS.far_pct.n, 10);
});

test('#153 의 이상한 값은 드문 쪽, 층 높이 3.6 은 흔한 쪽', () => {
  const by = Object.fromEntries(check153().map((c) => [c.what, c.band]));
  assert.equal(by['몸통 폭 3 m(한 칸)'], '드묾');
  assert.equal(by['대지 36 × 30 m'], '드묾');
  assert.equal(by['12층까지'], '드묾');
  assert.equal(by['연면적 5,751 m²'], '드묾');
  assert.equal(by['층 높이 3.6 m'], '흔함');
  assert.equal(by['연면적 207 m²'], '관측 안');
});

test('주차: ÷134 7/7, ÷200 2/7', () => {
  assert.equal(parkingFit(134).match, 7);
  assert.equal(parkingFit(200).match, 2);
});

test('일조 사선: 10 m 에서 1.5 → 5', () => {
  assert.equal(sunSetback(10), 1.5);
  assert.equal(sunSetback(12), 6);
  assert.equal(sunSetback(20), 10);
});

test('ranges.json 이 셈과 같다', () => {
  const onDisk = JSON.parse(readFileSync(new URL('./ranges.json', import.meta.url), 'utf8'));
  assert.deepEqual(onDisk, JSON.parse(JSON.stringify(rangesJson())));
});
