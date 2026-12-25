// #137 조건 풀기 시험 v0 의 계산과 보고서 수치를 지킨다. node --test 로 돈다(의존성 없음).
import test from 'node:test';
import assert from 'node:assert/strict';
import { term, bar, intersect, verdict, sensitivity, findFixes, unfoldMultiple, unionWidth, samplePlan, clipPolygon, polygonArea, weakest } from './interval.mjs';
import { runAll, PAIRS, BUNDLE, rampDmax } from './pairs.mjs';

const R = runAll();
const P = Object.fromEntries(R.pairs.map((p) => [p.id, p]));

test('겹치기: 남은 구간, 폭, 묶는 끝', () => {
  const a = bar('갑', 'n', [term(2, 'a', '원문확인', '법', 'C1')], [term(5, 'b', '원문확인', '법', 'C1')]);
  const b = bar('을', 'd', [term(3, 'c', '원문확인', '법', 'C1')], []);
  const x = intersect([a, b]);
  assert.deepEqual([x.lo, x.hi, x.width, x.empty, x.bindLo, x.bindHi], [3, 5, 2, false, 1, 0]);
});

test('끝 값의 등급은 항 가운데 가장 약한 등급이다', () => {
  assert.equal(weakest(['원문확인', '2차자료']), '2차자료');
  assert.equal(weakest(['원문확인', '추정', '2차자료']), '추정');
  assert.throws(() => weakest(['확인']));
});

test('어림값으로 불가를 말하지 않는다: 묶는 끝이 모두 법·원문확인일 때만 "불가 후보"', () => {
  const law = (v) => term(v, '법', '원문확인', '법', 'C1');
  const rough = (v) => term(v, '어림', '추정', '어림', 'C8');
  assert.equal(verdict([bar('갑', 'n', [law(4)], []), bar('을', 'n', [], [law(3)])]).verdict, '불가 후보');
  assert.equal(verdict([bar('갑', 'n', [law(4)], []), bar('을', 'n', [], [rough(3)])]).verdict, '미정(끝값 확인)');
  assert.equal(verdict([bar('갑', 'n', [law(3)], []), bar('을', 'n', [], [law(3.02)])]).verdict, '빠듯함');
  // 일곱 짝 가운데 "불가 후보" 는 없다: 빈 두 짝은 모두 묶는 끝에 2차자료나 추정이 있다
  assert.ok(!R.pairs.some((p) => p.verdict === '불가 후보'));
});

test('표 1: 조건부 짝 일곱의 결과', () => {
  assert.equal(PAIRS.length, 7);
  assert.deepEqual([P.P1.lo, P.P1.hi, P.P1.width, P.P1.verdict], [8.1, 12, 3.9, '조건부']);
  assert.deepEqual([P.P2.lo, P.P2.hi, P.P2.verdict], [2.35, 4.8, '조건부']);
  assert.deepEqual([P.P3.width, P.P3.verdict], [-0.138, '미정(끝값 확인)']);
  assert.deepEqual([P.P4.lo, P.P4.hi, P.P4.verdict], [2.35, 3.3, '조건부']);
  assert.deepEqual([P.P5.lo, P.P5.hi, P.P5.width], [0.7, 0.769, 0.069]);
  assert.deepEqual([P.P6.lo, P.P6.hi, P.P6.width], [3.5, 5.8, 2.3]);
  assert.deepEqual([P.P7.width, P.P7.verdict], [-2.6, '미정(끝값 확인)']);
  assert.equal(R.pairs.filter((p) => p.verdict === '조건부').length, 5);
});

test('막대 하나를 줄였을 때 결과가 바뀌는 자리(P1): 라멘의 위끝을 8.1 아래로 내리면 빈다', () => {
  const s = sensitivity(PAIRS[0].bars);
  assert.deepEqual(s[0].binds, ['아래끝']);
  assert.deepEqual(s[1].binds, ['위끝']);
  assert.equal(s[1].hiEmptiesAt, 8.1);
  assert.equal(s[0].loEmptiesAt, 12);
  // 실제로 줄여 본다
  const shrunk = [PAIRS[0].bars[0], bar('라멘', 'd', [term(6, '', '원문확인', '기준', 'C13')], [term(8.0, '', '원문확인', '기준', 'C13')])];
  assert.equal(intersect(shrunk).empty, true);
});

test('빈 짝의 고칠 방법은 계산으로 나온다(P3: 셋, P7: 셋)', () => {
  assert.deepEqual(P.P3.fixes.map((f) => f.ids[0]), ['landing', 'clear23', 'flat']);
  assert.ok(P.P3.fixes.every((f) => f.spare >= 0));
  assert.deepEqual(P.P7.fixes.map((f) => f.ids[0]), ['oneSide', 'widen', 'parallel']);
  // 하나로 못 메우는 둘은 합쳐서 낸다
  const two = findFixes(0.3, [{ id: 'a', label: 'a', saves: 0.2, lever: '자리', grade: '추정' }, { id: 'b', label: 'b', saves: 0.15, lever: '형식', grade: '추정' }]);
  assert.deepEqual(two.map((f) => f.ids), [['a', 'b']]);
});

test('묶음(주차 + 라멘 + 교목 + 램프): 최소 춤이면 0.069 m 남고, 어림 춤이면 0.168 m 모자라 미정', () => {
  assert.equal(rampDmax(), 4.007);
  const [A, B] = R.bundle;
  assert.deepEqual([A.needAtXlo, A.width, A.verdict, A.x], [3.938, 0.069, '조건부', [8.1, 9.379]]);
  assert.deepEqual([B.needAtXlo, B.gap, B.verdict, B.x], [4.175, 0.168, '미정(끝값 확인)', null]);
  assert.equal(B.rampNeed, 28.159);
  assert.deepEqual(B.fixes.map((f) => f.ids.join('+')), ['shrub', 'mound', 'flat', 'ramp2', 'clear23']);
  // 고칠 방법 셋을 넣으면 모두 열린다
  assert.ok(R.fixed.every((f) => f.verdict === '조건부' && f.x));
  assert.deepEqual(R.fixed.map((f) => f.x[1]), [9.084, 12, 10.164]);
  assert.equal(BUNDLE.forms.length >= 3, true);
});

test('결합 조건 N1: 벽 간격 × k 를 펼치면 구간 합집합, 4.00~4.05 에는 맞는 k 가 없다', () => {
  const k = unfoldMultiple(8.1, 12, 3, 6);
  assert.deepEqual(k.map((q) => q.k), [2, 3, 4]);
  assert.equal(unionWidth(k), 2.95);
  assert.deepEqual(R.coupled.N1.gaps, [[4, 4.05]]);
});

test('표본: 구간만이면 세 벌, 꺾임과 점 조건을 넣으면 촘촘한 격자와 같은 결과를 12 벌로 찾는다', () => {
  assert.deepEqual(samplePlan(0, 1), [0, 0.5, 1]);
  const S = R.samples;
  assert.equal(S.plain.length, 3);
  assert.equal(S.plan.length, 12);
  assert.deepEqual(S.fromPlan, S.dense);
  assert.ok(S.fromPlain.length < S.dense.length); // 세 벌은 "벽 줄 맞음" 을 놓친다
  assert.equal(S.denseCount, 391);
});

test('반평면 자르기와 넓이', () => {
  const sq = [[0, 0], [2, 0], [2, 2], [0, 2]];
  assert.equal(polygonArea(sq), 4);
  assert.equal(polygonArea(clipPolygon(sq, [1, 1, 2])), 2);
  assert.equal(clipPolygon(sq, [1, 0, -1]).length, 0);
});

test('#136 조건부 14짝: 구간 6 · 결합 5 · 이산 3', () => {
  const n = (c) => R.class136.filter((r) => r.cls === c).length;
  assert.deepEqual([R.class136.length, n('구간'), n('결합'), n('이산')], [14, 6, 5, 3]);
});
