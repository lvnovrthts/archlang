// #104 검사: 묶음 그래프, 요구 칸, 병동 펼침, 두 층위 규칙
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, OUT, FIELDS, WARD, untyped, wardTotals, runTest, testHospital, path, KINDS } from './graph.mjs';

test('묶음 선의 두 끝은 그 건물의 묶음이거나 외부다', () => {
  for (const b of BUILDINGS) {
    const ids = new Set([OUT, ...b.clusters.map((c) => c.id)]);
    for (const e of b.edges) {
      assert.ok(ids.has(e.a) && ids.has(e.b), `${b.name} ${e.a}→${e.b}`);
      assert.ok(KINDS.includes(e.kind));
      if (e.kind === '통과금지') assert.ok(ids.has(e.via));
    }
  }
});

test('이름 없는 묶음에는 까닭이 있다', () => {
  for (const b of BUILDINGS) for (const u of untyped(b)) assert.ok(u.why.length > 0, `${b.name} ${u.id}`);
  assert.deepEqual(BUILDINGS.map((b) => untyped(b).length), [5, 5, 2]);
});

test('요구 칸은 판정 셋 가운데 하나이고 기준 주장이 있다', () => {
  for (const f of FIELDS) {
    assert.ok(['됨', '기술자', '못함'].includes(f[4]), f[0]);
    assert.ok(['숫자', '말'].includes(f[2]), f[0]);
    assert.match(f[3], /C\d+/);
  }
});

test('병동 펼침: 24병상, 1인실 83%, 숫자마다 근거', () => {
  const t = wardTotals();
  assert.equal(WARD[0][1] + 4 * WARD[2][1], 24);
  assert.equal(t.singleShare, 83.3);
  for (const r of WARD) assert.match(r[6], /C\d+/);
  // 침대 둘레 여유 3.6 × 3.7 이 1인실(19.0) 과 4인실(64.0 의 넷) 면적 안에 든다
  assert.ok(3.6 * 3.7 <= 19.0 && 4 * 3.6 * 3.7 <= 64.0);
});

test('시험 병원: 나쁜 안은 금지 선 셋이 실패, 고친 안은 모두 통과, E1 을 끄면 둘이 실패', () => {
  const A = runTest('A'), B = runTest('B'), B0 = runTest('B', { e1: false });
  assert.deepEqual(A.filter((x) => !x.ok).map((x) => x.rule).sort(), ['R3', 'R5', 'R6']);
  assert.equal(B.filter((x) => !x.ok).length, 0);
  assert.equal(B0.filter((x) => !x.ok).length, 2);
  // 필수 선은 두 안 모두 통과
  for (const x of [...A, ...B]) if (/필수|선호/.test(x.edge)) assert.ok(x.ok, x.edge);
});

test('경로는 그 흐름이 쓸 수 있는 방만 지난다', () => {
  const G = testHospital('B');
  const p = path(G, ['로비'], ['청결창고'], '손님');
  assert.equal(p, null);
  const q = path(G, ['청결창고'], ['청결실'], '물건');
  assert.ok(q && q.every((id) => G.rooms.find((r) => r.id === id).who.includes('물건')));
});
