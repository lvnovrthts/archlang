// #139 입면과 평면 맞추기 v0 의 계산과 보고서 수치를 지킨다. node --test 로 돈다(의존성 없음).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runAll, rooms, PLANS, e1, e3, e4, mFor } from './model.mjs';
import { fitPanel } from './draw.mjs';

const R = runAll();
const T = R.types;

test('방 조건만: 창 가운데 구간 폭', () => {
  assert.deepEqual(R.base.map((w) => w.move), [1.633, 2.45, 1.702, 0.825]);
});

test('E1 고름: 거실 채광 1.4 와 침실2 폭 합 1.35 사이가 0.05 빈다(2차자료라 미정)', () => {
  const c = T.E1.common;
  assert.deepEqual([c.lo, c.hi, c.width, c.verdict], [1.4, 1.35, -0.05, '미정(끝값 확인)']);
  assert.deepEqual([R.e1h.common.lo, R.e1h.common.hi], [1.167, 1.35]);
  assert.deepEqual([R.e1two.common.lo, R.e1two.common.hi], [0.792, 1.05]);
  assert.equal(R.e1wide.common.verdict, '빠듯함');
  assert.equal(R.e1fix.filter((f) => f.ids.length === 1).length, 3);
});

test('E3 칸 3.0: 칸막이 셋 모두 기둥 줄 밖, 창 있는 방은 침실1 하나', () => {
  assert.deepEqual(T.E3.hits.map((h) => h.off), [0.3, 1.5, 1.2]);
  assert.deepEqual(T.E3.rooms.filter((r) => r.set.length).map((r) => r.room), ['R1']);
});

test('E4: 3.3 은 m ∈ [1.2, 1.6] 에서 멀리언에 닿지 않고, 넷이 함께 닿는 m 은 없다', () => {
  assert.equal(mFor(3.3).length, 0);
  assert.equal(R.e4m.all.length, 0);
  assert.deepEqual(T.E4.hits.map((h) => h.ok), [false, true, false]);
});

test('E5: 자리 수 2·4·2·1, 망가짐 없음', () => {
  assert.deepEqual(T.E5.rooms.map((r) => r.count), [2, 4, 2, 1]);
  assert.equal(T.E5.rooms.flatMap((r) => r.breaks).length, 0);
});

test('거꾸로: 첫 막힘은 칸막이 자리 → 욕실 시선 → 장 뒤 유리', () => {
  assert.deepEqual(R.rev.map((r) => r.first), ['칸막이 자리', '욕실 시선', '장 뒤 유리']);
});

test('확인 방법: 입면의 창과 평면의 창(바깥벽 구멍)이 같은 x 에 있다', () => {
  for (const [face, res] of [['punch', T.E1.rooms], ['panel', T.E5.rooms]]) {
    const p = fitPanel(PLANS.A, res, face, face === 'panel' ? { pick: { R1: [1.8], R2: [5.1], R3: [8.4], R4: [11.1] } } : {});
    const xs = (pred) => new Set(p.shapes.filter(pred).map((s) => `${s.points[0][0]}-${s.points[1][0]}`));
    const elev = xs((s) => s.kind === 'polygon' && (s.role === 'opening' || s.role === 'accent') && s.points[0][1] < 6.3);
    const plan = xs((s) => s.kind === 'polygon' && s.role === 'opening' && s.points[0][1] > 7);
    assert.deepEqual([...plan].sort(), [...elev].sort());
  }
});

test('data.json 의 등급 수와 도판 수', () => {
  const d = JSON.parse(readFileSync(new URL('./data.json', import.meta.url)));
  assert.ok(d.figures.length >= 4);
  assert.ok(d.claims.every((c) => c.source && c.grade));
  assert.equal(d.sections.find((s) => s.title.startsWith('5')).body[1].table.rows.length >= 6, true);
});
