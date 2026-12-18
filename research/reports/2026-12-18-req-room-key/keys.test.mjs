// #82 대응 키 시험의 결과를 고정한다(보고서 표 1~3 의 근거). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll } from './keys.mjs';

const R = runAll();
const S = Object.fromEntries(R.scenes.map((s) => [s.key, s]));
const broken = (sc, k) => S[sc].keys[k].status.broken.length;

test('편집 전 판정은 #65 예제 A 와 같다(맞음 14, 필수 없음 1, 금지 있음 1, 선호 없음 1, 면적 밖 1)', () => {
  assert.deepEqual(S.base.rules.rec.tally, { 맞음: 14, '필수 없음': 1, '선호 없음': 1, '금지 있음': 1, '노드 면적 밖': 1 });
});

test('국소 편집 = 전체 재계산(인접·통행)', () => {
  for (const sc of ['split', 'merge', 'lift', 'chain']) for (const l of S[sc].st.log) assert.equal(l.localEqFull, true, `${sc} ${l.op}`);
});

test('req 키만 세 편집과 연달아 편집 모두에서 끊긴 변이 0', () => {
  for (const sc of ['split', 'merge', 'lift', 'chain']) assert.equal(broken(sc, 'req'), 0, sc);
  assert.equal(broken('split', 'name'), 5);
  assert.equal(broken('merge', 'name'), 6);
  assert.equal(broken('lift', 'name'), 0);
  assert.equal(broken('chain', 'label'), 14);
  assert.equal(broken('chain', 'id'), 14);
  assert.equal(broken('merge', 'point'), 0);
  assert.equal(broken('split', 'point'), 5);
});

test('req 를 영역 부모까지 물리면 올리기 뒤 대응이 어긋나고 침실2 면적 밖이 가려진다', () => {
  assert.equal(S.liftAll.keys.req.status.nodes['침실2'], '어긋남');
  assert.equal(S.lift.rules.rec.nodes.find((n) => n.id === '침실2').verdict, '면적 밖');
  assert.equal(S.liftAll.rules.rec.nodes.find((n) => n.id === '침실2').verdict, '맞음');
});

test('판정 규칙: 모두 규칙은 쪼개기에서 거짓 오류, 실마다 면적은 합치기에서 거짓 오류, 묶음 안 통행은 문 없는 쪼개기를 잡는다', () => {
  assert.equal(S.split.rules['all-comp'].tally['필수 없음'], 4);
  assert.equal(S.split.rules.rec.tally['필수 없음'], 1);
  assert.equal(S.merge.rules['any-each'].tally['노드 면적 밖'], 3);
  assert.equal(S.merge.rules.rec.tally['노드 면적 밖'], 1);
  assert.equal(S.splitNoDoor.rules.rec.tally['노드 묶음 끊김'], 1);
  assert.equal(S.splitNoDoor.rules['any-node'].tally['노드 묶음 끊김'], undefined);
});
