// #94 액션 객체 거르기 시험의 보고서 수치를 지킨다(표 1~4, 그림 2~6). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll, ACTIONS, FIELDS, outline } from './actions.mjs';

const R = runAll();
const S = Object.fromEntries(R.scenes.map((s) => [s.id, s]));
const counts = (s) => s.steps.map((x) => x.ids.length);

test('표 2: 액션 13행, 액션이 아닌 3행은 작용구·건 주체가 없어 빠진다', () => {
  assert.equal(ACTIONS.length, 13);
  assert.ok(R.actionsCheck.every((c) => c.verdict === '액션'));
  assert.deepEqual(R.nonActions.map((c) => c.verdict), ['파생 규칙', '검사', '검사']);
});

test('표 1: 필수 칸은 13행 모두 채워졌다', () => {
  for (const f of FIELDS.filter((f) => f.need === '필수')) assert.equal(R.coverage[f.key].length, 13, f.key);
  assert.equal(R.coverage.scope.length, 0);
  assert.equal(R.coverage.seed.length, 0);
});

test('표 3·그림 3: 장면 셋의 거르기 수', () => {
  assert.deepEqual(counts(S.A), [13, 11, 8, 8, 8, 5]);
  assert.deepEqual(counts(S.B), [13, 5, 4, 3, 3, 2]);
  assert.deepEqual(counts(S.C), [13, 4, 4, 4, 3, 2]);
  assert.deepEqual(S.A.steps.at(-1).ids, ['R2', 'R4', 'R6', 'R11', 'R12']);
  assert.deepEqual(S.B.steps.at(-1).ids, ['R6', 'R7']);
  assert.deepEqual(S.C.steps.at(-1).ids, ['R5', 'R12']);
});

test('표 3: 메타데이터 넷은 순서를 바꿔도 결과가 같고, 조건구만으로는 더 많이 남는다', () => {
  for (const s of R.scenes) {
    assert.equal(s.orderFree, true, s.id);
    assert.ok(s.clauseOnly.ids.length > s.steps.at(-1).ids.length, s.id);
    assert.ok(s.clauseEvals < s.clauseOnly.clauseEvals, s.id);
  }
});

test('표 4·그림 5: 상태 조건은 자리에 따라 후보가 갈리고, 입력 조건은 같다', () => {
  const a = R.same.after;
  assert.deepEqual([a.R10.asMeta, a.R10.asClause, a.R10.targets], [false, true, 2]);
  assert.deepEqual([a.R11.asMeta, a.R11.asClause, a.R11.targets], [true, false, 0]);
  assert.equal(a.R9site.asMeta, a.R9site.asClause);
  assert.deepEqual(a.rooms.map((r) => r.area), [51.84, 51.84]);
});

test('그림 6: 윤곽 값이 액션 하나로 바뀐다', () => {
  assert.deepEqual([R.wobble.mass.before.value, R.wobble.mass.after.value], ['점', '고리']);
  assert.deepEqual([R.wobble.plan.before.value, R.wobble.plan.after.value], ['점', '판']);
  assert.equal(outline([[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]]).value, '가지');
});
