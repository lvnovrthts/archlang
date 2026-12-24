// #116 다음 후보 세 방식 시험의 보고서 수치를 지킨다(표 1~7, 그림 2~6). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll, SLOTS, ACTS, slotCands, empty, PRECEDENTS } from './methods.mjs';

const R = runAll();
const O = R.orders;
const hits = (w, m) => w.rows.filter((r) => r.hit[m]).length;
const K = Object.keys(O);

test('표 2: 칸 목록 v0 = 입력 2 + 칸 13(필수 8, 선택 5)', () => {
  assert.equal(SLOTS.filter((s) => s.kind === '입력').length, 2);
  const c = SLOTS.filter((s) => s.kind === '칸');
  assert.equal(c.length, 13);
  assert.equal(c.filter((s) => s.need === '필수').length, 8);
});

test('표 1: 액션 24, 고치기 2 를 빼면 모두 정하는 칸이 있고, 칸 13 은 모두 정하는 액션이 있다', () => {
  assert.equal(ACTS.length, 24);
  assert.deepEqual(ACTS.filter((a) => a.edit).map((a) => a.id), ['R6', 'R12']);
  assert.ok(ACTS.filter((a) => !a.edit).every((a) => a.fills.length > 0));
  for (const s of SLOTS.filter((s) => s.kind === '칸')) assert.ok(R.fillers[s.id].length > 0, s.id);
});

test('빈 상태의 빈칸 후보: 격자·레벨·덩어리·질서 없는 실', () => {
  assert.deepEqual(slotCands(empty()), ['A1', 'A5', 'A9', 'A11']);
});

test('표 3: 기록 순서 11 줄에서 ① 11, ② 11, ③ 8, ②+③ 8', () => {
  const w = O[K[0]];
  assert.equal(w.rows.length, 11);
  assert.deepEqual(['tag', 'slot', 'prec', 'combo'].map((m) => hits(w, m)), [11, 11, 8, 8]);
  assert.deepEqual(w.rows.filter((r) => !r.hit.prec).map((r) => r.act), ['A2', 'A5', 'A7']);
});

test('확인 방법 2: 순서를 바꾸면 꼬리표는 어긋나고(6, 4) 빈칸은 버틴다(11, 11)', () => {
  assert.deepEqual(['tag', 'slot', 'prec', 'combo'].map((m) => hits(O[K[1]], m)), [6, 11, 8, 9]);
  assert.deepEqual(['tag', 'slot', 'prec', 'combo'].map((m) => hits(O[K[2]], m)), [4, 11, 8, 9]);
  assert.deepEqual(O[K[1]].rows.filter((r) => !r.hit.tag).map((r) => r.n), [2, 3, 6, 7, 9]);
});

test('그림 4: 끝 상태에서 빈 칸은 선택 칸 셋뿐', () => {
  for (const k of K) assert.deepEqual(O[k].end.open, ['P2', 'P4', 'E2']);
});

test('표 5: 선례 하나 빼기 40 줄', () => {
  assert.equal(PRECEDENTS.length, 5);
  const n = R.loo.reduce((s, l) => s + l.n, 0);
  assert.equal(n, 40);
  const sum = (m) => R.loo.reduce((s, l) => s + l.hit[m], 0);
  assert.equal(n - sum('slot'), 4);
});

test('표 6·그림 6: 추천 밖 줄 4(더하기 3, A7|S1 1), 문턱을 넘은 서명 없음', () => {
  assert.equal(R.offRecords.length, 4);
  assert.equal(R.offRecords.filter((o) => o.missing.length === 0).length, 3);
  const a7 = R.offRecords.find((o) => o.act === 'A7');
  assert.equal(a7.signature, 'A7|S1');
  assert.ok(R.promote.every((p) => !p.ask));
});
