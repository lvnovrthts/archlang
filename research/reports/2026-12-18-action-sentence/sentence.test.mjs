// #81 액션 문장 꼴 v0 시험: 결정성, 대상 순서·평가 방식의 차이, 평가 시점, 거짓일 때 동작
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAll } from './sentence.mjs';

const R = runAll();

test('패턴 159: 조건구에 맞는 실은 바깥 면이 하나 이하인 다섯', () => {
  assert.deepEqual(R.p159_asc.matched, ['S2', 'S4', 'S5', 'S6', 'S8']);
  assert.ok(Object.values(R.p159_asc.lit).every((d) => d.length >= 2));
});

test('결정성: 같은 기록을 두 번 다시 펼치면 같다', () => {
  assert.equal(R.determinism.sameRecordTwice, true);
});

test('대상 순서와 평가 방식은 결과를 바꾼다(그래서 규약으로 정해야 한다)', () => {
  assert.equal(R.determinism.ascVsDesc, false);
  assert.equal(R.determinism.snapshotVsFixpoint, false);
  assert.equal(R.m30_snapshot.after.rooms.length, 4);
  assert.equal(R.m30_fixpoint.after.rooms.length, 2);
});

test('평가 시점: 한 번 = 알림, 계속-제약 = 편집 거부, 계속-반응 = 기록 없는 자동 합치기', () => {
  assert.equal(R.timing.once.status, '편집 적용');
  assert.equal(R.timing.once.bad.length, 1);
  assert.equal(R.timing.constraint.status, '편집 거부(오류)');
  assert.deepEqual(R.timing.reactive.auto, ['S12']);
});

test('팔라디오: 대칭 짝을 함께 합치면 결과구(반사 대칭)가 참, 한쪽만이면 거짓', () => {
  assert.equal(R.pal_PAL.invariant, true);
  assert.equal(R.pal_PAL1.invariant, false);
});

test('이름 지목: 처음 거짓 = 거부, 다시 펼침에서 거짓 = 보류', () => {
  assert.equal(R.named_first.status, '적용');
  assert.equal(R.named_first_false.status, '거부');
  assert.equal(R.named_replay.status, '보류');
});
