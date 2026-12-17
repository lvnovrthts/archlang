// #70 시험: 판 = base ∪ adds − cuts − joins 의 구멍·홈 분류. 실행: node --test (저장소 npm test 가 함께 집는다)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, compute, SCENES } from './notch.mjs';

const A = all();
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('#58 회귀: #53 한 칸 0점 판은 홈 4 · 39.33, 둘레 d 1.00 이면 구멍 4 · 68.53', () => {
  assert.deepEqual([A.R53.counts.홈, A.R53.counts.구멍], [4, 0]);
  assert.ok(near(A.R53.area, 39.33));
  assert.deepEqual([A.R53d.counts.홈, A.R53d.counts.구멍], [0, 4]);
  assert.ok(near(A.R53d.area, 68.53));
});

test('모서리·가장자리 기둥은 홈, 가운데 기둥만 구멍(S1)', () => {
  const s = A.S1;
  for (const id of ['JA1', 'JA3', 'JC1', 'JC3', 'JA2', 'JB1', 'JB3', 'JC2']) assert.equal(s.cls[id].cls, '홈', id);
  assert.equal(s.cls.JB2.cls, '구멍');
  assert.equal(s.holes.length, 1);
  assert.ok(near(s.area, 120.96 - 9 * 0.36));
  // 바깥 윤곽은 하나, 홈마다 꼭짓점이 는다: 모서리 하나가 꼭짓점 3, 변 홈 하나가 꼭짓점 4: 4 × 3 + 4 × 4 = 28
  assert.equal(s.outer.length, 1);
  assert.equal(s.outer[0].points.length, 28);
});

test('남쪽 덧붙이기: 남쪽 가운데 기둥은 구멍이 되고 모서리 기둥은 옆 변에 닿아 홈으로 남는다(S2)', () => {
  assert.equal(A.S2.cls.JA2.cls, '구멍');
  assert.equal(A.S2.cls.JA1.cls, '홈');
  assert.equal(A.S2.cls.JA3.cls, '홈');
  assert.ok(near(A.S2.area, 120.96 + 12.6 * 1.5 - 9 * 0.36));
});

test('뚫기 다섯: 판 끝 넘김 = 홈, 안 = 구멍, 겹친 둘 = 한 구멍, 판 밖 = 경고(S3)', () => {
  const s = A.S3;
  assert.equal(s.cls.O1.cls, '홈');
  assert.equal(s.cls.O2.cls, '구멍');
  assert.equal(s.cls.O3.cls, '구멍');
  assert.equal(s.cls.O5.cls, '밖');
  assert.equal(s.holes.length, 2);
  assert.deepEqual(s.holes.find((h) => h.from.length === 2).from, ['O3', 'O4']);
  assert.ok(near(s.area, 120.96 - 3 * 1.5 - 12 - 3.5));
});

test('가장자리 뚫기를 적는 법: 맞닿게는 덧붙이면 구멍으로 뒤집히고, 판 끝 ref 는 홈으로 남는다(S4)', () => {
  assert.equal(A.S4a.cls.O1.cls, '홈');
  assert.equal(A.S4b.cls.O1.cls, '구멍');
  assert.equal(A.S4c.cls.O1.cls, '홈');
  assert.equal(A.S4d.cls.O1.cls, '구멍');
  assert.equal(A.S4e.cls.O1.cls, '홈');
  assert.equal(A.S4e.notes[0].g, 1);
});

test('점 닿음: ㄱ자 판 안쪽 모서리에 꼭짓점만 닿으면 홈(점) + 경고, 구멍 둘이 점에서 닿으면 한 구멍(S5)', () => {
  assert.equal(A.S5.cls.O1.cls, '홈(점)');
  assert.equal(A.S5.holes.length, 1);
  assert.ok(A.S5.holes[0].merged);
  assert.ok(A.S5.warn.some((w) => w.includes('점으로 닿음')));
});

test('가로지르는 뚫기는 판을 두 조각으로 쪼갠다(S6)', () => {
  assert.equal(A.S6.pieces, 2);
  assert.equal(A.S6.cls.O1.cls, '쪼갬');
  assert.ok(near(A.S6.area, 120.96 - 1.2 * 9.6));
});

test('D-041: 섞인 열의 0.05 띠는 joins 를 늘려 홈으로 합친다(S7), 뚫기의 띠는 경고만(S8)', () => {
  assert.ok(near(A.S7raw.area, 40.14));
  assert.ok(near(A.S7.area, 40.11));
  assert.equal(A.S7.notes.filter((n) => n.kind.startsWith('띠 정리')).length, 2);
  assert.equal(A.S8.cls.O1.cls, '구멍');
  assert.ok(A.S8.warn.some((w) => w.includes('띠 경고')));
});

test('ε 안의 틈은 닿음으로 맞춘다(S9)', () => {
  assert.equal(A.S9.cls.JA1.cls, '홈');
  assert.equal(A.S9.holes.length, 0);
});

test('분류는 원본 순서와 무관하다(뚫기 순서를 뒤집어도 같음)', () => {
  const S = SCENES.S3, R = compute({ ...S, cuts: [...S.cuts].reverse() });
  assert.ok(near(R.area, A.S3.area));
  for (const id of Object.keys(A.S3.cls)) assert.equal(R.cls[id].cls, A.S3.cls[id].cls);
});
