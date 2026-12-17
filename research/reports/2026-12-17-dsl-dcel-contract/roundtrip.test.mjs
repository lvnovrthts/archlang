// #78 왕복 시험의 보고서 수치를 지킨다(보고서 표 5·그림 2~5). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RESULTS as R } from './roundtrip.mjs';

const row = (k, f) => R[k].rows.find((r) => r.field === f);

test('장면 1·2: DCEL 저장본으로 다시 읽으면 벽·개구부는 정규형으로 같다', () => {
  for (const k of ['E3c', 'E2']) assert.match(row(k, '벽 path').verdictA, /같음/);
  assert.equal(row('E2', '개구부 from·s').verdictA, '정규형 같음');
});

test('장면 1: 부모는 빠지고 기준점은 같은 face 안에서 좌표만 바뀐다', () => {
  assert.equal(row('E3c', '실 부모').verdictA, '빠짐');
  assert.equal(row('E3c', '실 기준점').verdictA, '좌표 다름, 같은 face(동치)');
  assert.match(row('E3c', '가상 경계').verdictB, /face 1개/);
});

test('장면 3: 변 순서만 바꾸면 위상은 같고 교점 이름은 갈린다', () => {
  assert.ok(R.X.facesSame && R.X.adjSame);
  assert.equal(R.X.xNamesSame, false);
});

test('장면 4·5: 경로 좌표는 투영으로 돌아오고, 입력 mid 와 관통 구멍은 왕복에서 흔들린다', () => {
  assert.ok(R.T2.back.every((b) => b.same));
  assert.ok(R.T2.midRule.dR > 0.5);
  assert.equal(R.F53.d1.readB.cuts, 4);
  assert.ok(R.F53.d1.afterMove.cutsClash > 0 && R.F53.d1.afterMove.joinsClash === 0);
});
