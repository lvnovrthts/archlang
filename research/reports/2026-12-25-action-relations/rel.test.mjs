// #120 순서 없는 액션 관계 v0 의 보고서 수치를 지킨다(표 1~5, 그림 1~5). node --test 로 돈다.
// 교환 시험: 칸에서 "상관없다" 로 계산한 짝을 실제로 두 순서로 펼쳐 끝 상태가 같은지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll, ACTS, ACT, PAIRS, commute, contexts, houseOf, unfold, ORDERS3, staticRel } from './rel.mjs';

const R = runAll();
const nonEdit = (r) => !ACT[r.a].edit && !ACT[r.b].edit;

test('표 1: 액션 24, 짝 276. 관계 수 열어 준다 55 · 겨룬다 23 · 흔든다 64 · 상관없다 157', () => {
  assert.equal(ACTS.length, 24);
  assert.equal(PAIRS.length, 276);
  assert.deepEqual(R.table.count, { '열어 준다': 55, '겨룬다': 23, '흔든다': 64, '상관없다': 157 });
  assert.equal(R.table.opensDirected.length, 55);
});

test('열어 준다: 격자(A1)는 질서를 읽는 일곱을 열고, 레벨(A5)은 걸치기·계단을 연다', () => {
  const from = (id) => R.table.opensDirected.filter(([a]) => a === id).map(([, b]) => b).sort();
  assert.deepEqual(from('A1'), ['A2', 'A3', 'R3', 'R4', 'R5', 'R6', 'R7']);
  assert.deepEqual(from('A5'), ['A6', 'A7']);
  // 입면 액션은 모두 실(P1)을 정하는 액션에게서 열린다
  for (const e of ['A8', 'R1', 'R3', 'R5']) assert.ok(staticRel(ACT.A3, ACT[e]).opens.includes('P1'), e);
});

test('교환 시험: 칸에서 상관없다고 본 짝은 실제로 펼쳐도 같은 끝에 닿는다(예외는 #116 표의 R4 칸 누락 하나)', () => {
  assert.equal(R.check.indepTested, 134);
  assert.equal(R.check.indepSame, 133);
  assert.deepEqual(R.check.indepNotSame, [['A9', 'R4', '같은 끝, 후보가 빠짐']]);
  // 손으로 하나: 격자와 레벨은 어느 순서로도 같은 집
  const c = commute(ACT.A1, ACT.A5, contexts());
  assert.ok(c.tested > 0);
  assert.equal(c.verdict, '같은 끝');
});

test('교환 시험: 끝이 다른 짝 12 는 모두 칸에서 흔든다로 계산된 짝이다', () => {
  assert.equal(R.commute.contexts, 57);
  assert.equal(R.commute.count['끝이 다름'], 12);
  assert.ok(R.check.differAllShake);
  assert.deepEqual(R.check.shakeSeenNotStatic, []);
  // 실제로 순서를 바꿔 본다: 실을 놓고 뒤랑 창 vs 뒤랑 창을 걸고 실
  const ctx = contexts().find((c) => c.name === '피셔' && c.at === 3).st;
  const ab = structuredClone(ctx), ba = structuredClone(ctx);
  for (const id of ['A3', 'R5']) ACT[id].apply(ab, ACT[id].targets(ab)[0]);
  for (const id of ['R5', 'A3']) ACT[id].apply(ba, ACT[id].targets(ba)[0]);
  assert.notEqual(houseOf(ab), houseOf(ba));
});

test('고치기를 뺀 흔든다 짝 35 가운데 33 에서 완료된 칸이 실제로 다시 빈다', () => {
  const rows = R.table.rows.filter((r) => r.kinds.includes('흔든다') && nonEdit(r));
  const run = rows.map((r) => R.commute.rows.find((c) => c.a === r.a && c.b === r.b)).filter((c) => c.tested);
  assert.equal(run.length, 35);
  assert.equal(run.filter((c) => c.reopen > 0).length, 33);
});

test('표 3: 손 판정 14 짝 가운데 7 짝이 계산과 어긋난다', () => {
  assert.equal(R.hand.length, 14);
  assert.deepEqual(R.hand.filter((h) => !h.agree).map((h) => `${h.a}-${h.b}`), ['A3-A8', 'A5-A7', 'A3-A9', 'A4-R8', 'R10-R11', 'A6-A7', 'A6-A8']);
});

test('표 4: 필요한 칸 25 가운데 순서 버릇 5, 입면 액션 넷은 모두 판정이 있다', () => {
  assert.equal(R.needs.length, 25);
  assert.deepEqual(R.needs.filter((n) => n.judge === '버릇').map((n) => `${n.act}:${n.slot}`), ['A7:S1', 'A7:P1', 'A8:P1', 'A10:P1', 'R5:P1']);
  for (const e of ['A8', 'R1', 'R3', 'R5']) assert.ok(R.needs.some((n) => n.act === e));
});

test('확인 방법 1: 세 순서 모두 같은 집에 닿고, 끝에 빈 칸은 선택 칸 셋', () => {
  for (const k of Object.keys(ORDERS3)) {
    assert.ok(R.orders[k].sameHouse, k);
    assert.deepEqual(R.orders[k].v1.open, ['P2', 'P4', 'E2']);
  }
});

test('확인 방법 2: 입면부터 — 창 둘이 요구를 걸고, 덩어리가 실을 받는 줄(8, 10)에서 풀린다', () => {
  const w = R.orders['입면부터'];
  assert.deepEqual(w.v0.rows.filter((r) => !r.cand).map((r) => r.n), [2, 3, 4]); // v0: 창 둘은 P1 이 비어 추천 밖, 3 은 더하기
  assert.deepEqual(w.v1.rows.filter((r) => !r.cand).map((r) => r.n), [3]); // v1: 더하기 하나만
  assert.deepEqual(w.v1.reqs.map((q) => [q.id, q.at, q.resolvedAt]), [['요구1', 2, 8], ['요구2', 4, 10]]);
  assert.deepEqual(w.v1.alerts.map((a) => [a.at, a.win]), [[13, 'W1']]);
  // 평면부터·매스부터는 요구가 없다
  assert.equal(R.orders['평면부터'].v1.reqs.length, 0);
  assert.deepEqual(R.orders['매스부터'].v0.rows.filter((r) => !r.cand).map((r) => r.n), [2]);
});

test('요구를 걸지 않으면(창을 실 뒤로 미루면) 입면부터도 평면부터와 같은 집이다', () => {
  const seq = ORDERS3['입면부터'].filter(([id]) => id !== 'A8').concat([['A8', '거실동 S2 창', ''], ['A8', '침실동 S1 창', '']]);
  assert.equal(unfold(seq).house, R.orders['평면부터'].v0.house);
});
