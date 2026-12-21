// #106 액션 기록 다시 펼치기 시험: 같은 꼴, 막힌 문장의 품사, 질서를 고칠 때의 형식 값, 걸린 질서 계산
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FISHER, JEWISH, replay, workaroundLog, FORMS, ordersOf, angleBetween, voidsOf } from './log.mjs';
import { rasterDiff, components } from './geom.mjs';
import { REF } from './ref.mjs';

const f = replay(FISHER), j = replay(JEWISH);

test('피셔 하우스: 기록을 다시 펼치면 기준 꼴과 같다', () => {
  assert.ok(rasterDiff(f.spaces.S1.polys, [REF.fisher.S1]).diff <= 0.1);
  assert.ok(rasterDiff(f.spaces.S2.polys, [REF.fisher.S2]).diff <= 0.1);
  assert.equal(angleBetween(f, 'G1', 'G2'), 45);
  assert.equal(f.spaces['S2∩S1'].polys.length, 1);
});

test('유대인 박물관: 띠와 빈칸 다섯이 기준 꼴과 같다', () => {
  const b = rasterDiff(j.spaces.B.polys, [REF.jewish.band], 0.2);
  assert.ok(b.diff <= b.areaB / 1000, `띠 대칭차 ${b.diff}`);
  assert.ok(rasterDiff(voidsOf(j), REF.jewish.voids, 0.1).diff <= 0.5);
  assert.equal(components(voidsOf(j)), 5);
});

test('경로 없이 직사각형을 합치면 꺾인 자리에서 꼴이 어긋난다', () => {
  const w = replay(workaroundLog());
  assert.ok(rasterDiff(w.spaces.B.polys, [REF.jewish.band], 0.2).diff > 50);
});

test('같은 기록은 늘 같은 결과', () => {
  assert.equal(JSON.stringify(replay(FISHER)), JSON.stringify(f));
  assert.equal(JSON.stringify(replay(JEWISH)), JSON.stringify(j));
});

test('막힌·우회 문장마다 모자란 품사가 한 줄, 막힌 문장은 건너뛴다', () => {
  for (const s of [...FISHER, ...JEWISH]) {
    if (s.판정 === '적힘') assert.equal(s.모자람, '', s.id);
    else assert.match(s.모자람, /^(동사|기술자|관계): [^\n]+$/, s.id);
    if (s.판정 === '막힘') assert.equal(s.do, undefined, s.id);
  }
  assert.deepEqual(f.blocked, ['FB1', 'FB2']);
});

test('질서를 고치면 형식 값이 바뀐다', () => {
  assert.equal(angleBetween(replay(FISHER, { G2: { angle: 30 } }), 'G1', 'G2'), 30);
  assert.notEqual(components(voidsOf(replay(JEWISH, { G4: { origin: [-8, 14] } }))), 5);
});

test('형식 기록의 걸린 질서는 문장에서 계산된다', () => {
  const want = { K1: ['G1', 'G2'], K2: ['L0', 'L1', 'R'], K3: ['P'], K4: ['B1', 'G4', 'P', 'R'], K5: ['G3'] };
  for (const k of FORMS) assert.deepEqual(Object.keys(ordersOf(k, k.건물 === '피셔 하우스' ? f : j)).sort(), want[k.id], k.id);
});
