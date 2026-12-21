// #105 다시 펼치기 시험의 보고서 수치를 지킨다(표 2~4, 그림 3~10). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll } from './replay.mjs';

const R = runAll();

test('표 2: #78 장면 1~3 의 기록을 펼치면 정규형으로 같다', () => {
  for (const k of ['E3c', 'E2', 'X']) assert.equal(R.scenes[k].allSame, true, k);
  assert.equal(R.scenes.E3c.withoutSettings.tol, null); // 설정 기록이 없으면 tol 을 적는 액션이 없다
});

test('표 2: 장면 3 은 #38 교점 이름이 갈리고 D-102 이름은 같다', () => {
  assert.equal(R.scenes.X.buildNamesSame, false);
  assert.equal(R.scenes.X.d102Same, true);
});

test('표 2: 장면 4 는 부모만 다르고, 입력 mid 를 든 기록은 끝 옮기기 뒤에도 원래 원', () => {
  assert.deepEqual(R.scenes.T2.rows.filter((r) => !r.same).map((r) => r.field), ['실 부모']);
  assert.ok(R.scenes.T2.mid.dR < 0.001);
  assert.equal(R.scenes.F53.d1.cuts, 0);
  assert.equal(R.scenes.F53.d1.afterMove.clash, 0);
});

test('표 3: 문 옮기기·이름 바꾸기는 두 방식이 같고, 끌기·지우기는 갈린다', () => {
  assert.equal(R.edits['문 옮기기'].sameNow && R.edits['문 옮기기'].sameNext, true);
  assert.equal(R.edits['이름 바꾸기'].sameNow && R.edits['이름 바꾸기'].sameNext, true);
  assert.equal(R.edits.끌기.sameNow, false);
  assert.equal(R.edits.지우기.sameNow, false);
  assert.equal(R.edits.지우기.edit.now.held.length, 3);
});

test('그림 6: 축 옮기기 뒤 벽 자리는 끌기가 {ref, d} 를 지키는지가 정한다', () => {
  assert.equal(R.edits.끌기.append.next.w5x, 3.6);
  assert.equal(R.edits.끌기.edit.next.w5x, 3.6);
  assert.equal(R.edits.끌기.editFixed.next.w5x, 2.4);
});

test('그림 8·표 4: 쪽으로 맞추면 이름이 살고, 기록된 기준점으로 맞추면 충돌한다', () => {
  assert.equal(R.edits.끌기.edit.now.unnamedFaces, 0);
  assert.equal(R.editsAt.끌기.edit.now.unnamedFaces, 1);
  assert.ok(R.cache.q_w5_at.alerts.some((a) => /충돌/.test(a)));
});

test('표 4: 접두 규칙과 이름 의존 추적의 기록 수', () => {
  assert.deepEqual(R.cache.e2_axis2.prefix, { kept: 1, replayed: 19 });
  assert.equal(R.cache.e2_axis2.byName.rerun, 5);
  assert.equal(R.cache.e2_o3.faces.recomputed, 0);
  assert.equal(R.cache.q_w5_side.byName.rerun, 5);
});

test('그림 10: 들여오기 한 줄은 원래와 같고, 축 옮기기는 보류된다. 같은 기록은 늘 같은 결과', () => {
  assert.equal(R.imp.sameAsSource, true);
  assert.equal(R.imp.after.held.length, 1);
  assert.equal(R.det.sameTwice, true);
});
