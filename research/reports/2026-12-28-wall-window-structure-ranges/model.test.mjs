// #154 벽·창·구조의 상호참조 v0 의 계산과 보고서 수치를 지킨다. node --test 로 돈다(의존성 없음).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from './model.mjs';

const K2 = M.config('K2');

test('한 줄 관계는 양쪽으로 읽힌다: 창–기둥', () => {
  const r = K2.rels.find((q) => q.kind === '창–기둥' && q.a === 'W2' && q.b === 'C1');
  const x = { W2: 5.4, C1: 6 };
  assert.deepEqual(M.relRange(K2, r, 'C1', x), [[0, 3.85], [6.95, 12]]);
  assert.deepEqual(M.relRange(K2, r, 'W2', x), [[0, 4.45], [7.55, 12]]);
});

test('K2 관계 41 줄, 세 차례 모두 같은 줄', () => {
  assert.equal(K2.rels.length, 41);
});

test('K2 차례: 벽·창 먼저면 기둥1 이 7.5, 구조 먼저면 벽1 −0.225·창2 −0.95', () => {
  const w = M.sequential(K2, 'wallFirst');
  assert.equal(w.x.C1, 7.5);
  assert.deepEqual(w.steps[2].D.C1, [[3.3, 3.3], [7.5, 7.5]]);
  assert.equal(M.sequential(K2, 'winFirst').x.C1, 7.5);
  const c = M.sequential(K2, 'colFirst');
  assert.deepEqual(c.moved.map((m) => [m.id, m.d]), [['P1', -0.225], ['W2', -0.95]]);
});

test('질문 2: K2 창2 는 짝마다 남고 셋이면 빈다(기둥 범위만 두 토막)', () => {
  const row = M.rangesGivenOthers(K2).find((r) => r.id === 'W2');
  assert.equal(row.empty, true);
  assert.equal(row.minimal.length, 3);
  assert.deepEqual(row.minimal.map((m) => m.union), [false, false, true]);
  const empties = Object.keys(M.CONFIGS).flatMap((k) => M.rangesGivenOthers(M.config(k)).filter((r) => r.empty).map((r) => `${k}${r.id}`));
  assert.deepEqual(empties, ['K2W2', 'K3W1', 'K4W2']);
});

test('구조 고정(나): K3 모서리 창은 범위가 비어 갈래', () => {
  const f = M.structureFixed(M.config('K3'));
  assert.equal(f.x, null);
  assert.ok(f.branches.some((b) => b.kind === 'intent'));
});

test('무게(다) λ3 μ5: K2 기둥 +0.95, K3 모서리 뜻을 내려놓음', () => {
  const w2 = M.weightedSoft(K2);
  assert.equal(w2.moved.find((m) => m.id === 'C1').d, 0.95);
  const w3 = M.weightedSoft(M.config('K3'));
  assert.equal(w3.intent, 'dropped');
});

test('뒤집힘: K2 λ* ≈ μ, K3 λ* ≈ 0.26μ', () => {
  const k2 = M.flipLambda(K2, 5).lambda, k3 = M.flipLambda(M.config('K3'), 5).lambda;
  assert.ok(Math.abs(k2 - 5) < 0.05, `K2 ${k2}`);
  assert.ok(Math.abs(k3 - 1.286) < 0.05, `K3 ${k3}`);
});

test('갈래: 기둥·벽 잠금이면 거실 큰 창 갈래 넷', () => {
  const br = M.branches(K2, { C0: 0, C1: 6, C2: 12, P1: 3.3, P2: 7.5, P3: 10.2 }, 'window', ['column', 'wall', 'window']);
  assert.deepEqual(br.map((b) => b.kind).sort(), ['shrink', 'split', 'unlock', 'unlock']);
});

test('베이: 벽 먼저 안에서 벽이 실린 기둥 선 3, 칸 7.5·4.5', () => {
  const b = M.bays(K2, M.sequential(K2, 'wallFirst').x);
  assert.equal(b.sharedCount, 3);
  assert.deepEqual(b.segs.map((s) => s.span), [7.5, 4.5]);
});

test('data.json: 도판 4 이상, 주장마다 출처와 등급', () => {
  const d = JSON.parse(readFileSync(new URL('./data.json', import.meta.url)));
  assert.ok(d.figures.length >= 4);
  assert.ok(d.claims.every((c) => c.source && c.grade));
});
