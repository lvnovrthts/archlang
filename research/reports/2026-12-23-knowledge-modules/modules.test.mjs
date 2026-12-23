// #107 시험: 모듈 꼴, 충돌 규칙, 기록의 판 잠금과 재현. 실행: node --test (npm test 가 함께 집는다)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORE, MODULES, resolve, expand, makeLog, scenarios, satisfies, tri, BASE_LOCK } from './modules.mjs';

const S = scenarios();
const coreBefore = JSON.stringify(CORE);

test('판 범위: ^1.0.0 은 1.x 만, 0.x 는 같은 MINOR 만, 맨 판은 정확히 그 판', () => {
  assert.ok(satisfies('1.1.0', '^1.0.0'));
  assert.ok(!satisfies('2.0.0', '^1.0.0'));
  assert.ok(satisfies('0.1.3', '^0.1.0'));
  assert.ok(!satisfies('0.2.0', '^0.1.0'));
  assert.ok(!satisfies('1.0.1', '1.0.0'));
});

test('확인 1: 예시 모듈 셋(재료·디자인 언어·법규 팩)은 코어를 고치지 않고 더해진다', () => {
  const R = resolve(BASE_LOCK);
  assert.equal(R.ok, true, R.errors.join(' | '));
  assert.equal(JSON.stringify(CORE), coreBefore);
  for (const m of MODULES.filter((m) => ['mat.rc-kr', 'lang.corridor', 'kr.law.bldg'].includes(m.name))) {
    for (const k of Object.keys(m.exports)) assert.ok(CORE.slots[k], `${m.name} ${k}`);
    for (const w of m.exports.재료 ?? []) assert.ok(CORE.enums.재료군.includes(w.재료군));
  }
});

test('같은 기록 → 같은 결과(잠금이 기록 안에 있다)', () => {
  assert.deepEqual(S.A.model, S.A2.model);
  assert.deepEqual(S.A.judge, S.A2.judge);
});

test('확인 2: 같은 기록이 모듈 판에 따라 달라진다(1.0.0 통과, 1.1.0 같음, 2.0.0 실패)', () => {
  assert.equal(S.A.judge[0].판정, '통과');
  assert.equal(S.A.judge[0].잰값, 1.2);
  assert.deepEqual(S.C.model, S.A.model);
  assert.equal(S.D2.judge[0].판정, '실패');
  assert.equal(S.D2.judge[0].잰값, 1.15);
});

test('판 바꾸기 줄 앞까지 펼치면 옛 결과가 그대로 나온다(접두 규칙)', () => {
  assert.deepEqual(S.D2prefix.model, S.A.model);
  assert.deepEqual(S.D2prefix.judge, S.A.judge);
});

test('법규 팩이 없으면 거르기는 미정이고 까닭은 팩 없음이다(통과로 치지 않는다)', () => {
  assert.equal(S.B.judge[0].판정, '미정');
  assert.match(S.B.judge[0].까닭, /팩 없음/);
});

test('팩이 있으면 단계에 따라 미정 → 통과: 옆 실 용도를 정하기 전은 미정', () => {
  assert.equal(expand(makeLog(), 1).judge[0].판정, '미정');
  assert.equal(expand(makeLog(), 3).judge[0].판정, '통과');
});

test('충돌 규칙: 의존 어긋남·없는 판·같은 자리 둘·코어 다시 정의는 멈춘다', () => {
  assert.ok(S.D1.stopped && S.D1.errors[0].startsWith('R4'));
  assert.ok(S.E.stopped && S.E.errors[0].startsWith('R5'));
  assert.ok(S.F1.stopped && S.F1.errors[0].startsWith('R3'));
  assert.ok(S.G.stopped && S.G.errors.some((e) => e.startsWith('R2')));
  assert.equal(S.F2.judge[0].from, 'kr.law.local');
});

test('세 값 판정(이상 쪽)', () => {
  assert.equal(tri(1.2, 1.2, 1.2, 'min'), '통과');
  assert.equal(tri(1.15, 1.15, 1.2, 'min'), '실패');
  assert.equal(tri(1.0, 1.4, 1.2, 'min'), '미정');
});
