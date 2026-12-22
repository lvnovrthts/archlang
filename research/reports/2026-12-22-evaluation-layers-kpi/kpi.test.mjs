// #95 시험: 평가 층(거르기 세 값, 알림, KPI 파레토, 다양성 격자). 실행: node --test (npm test 가 함께 집는다)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tri, dominates, pareto, evaluate, elites } from './kpi.mjs';

const R = evaluate();
const byId = Object.fromEntries(R.map((r) => [r.id, r]));
const rows = R.map((r) => ({ id: r.id, ...r.kpi }));
const front = (keys, eps) => pareto(rows, keys, eps).filter((x) => x.front).map((x) => x.id).sort();

test('세 값 판정: 아래 한계가 문턱을 넘으면 실패, 위 한계가 문턱 안이면 통과, 그 사이는 미정', () => {
  assert.equal(tri(31, 40, 30), '실패');
  assert.equal(tri(10, 30, 30), '통과');
  assert.equal(tri(10, 31, 30), '미정');
});

test('지배: 같은 값은 누르지 않는다, 하나라도 나쁘면 누르지 않는다', () => {
  const a = { id: 'a', foot: 100, height: 10 }, b = { id: 'b', foot: 100, height: 10 }, c = { id: 'c', foot: 90, height: 12 };
  assert.equal(dominates(a, b, ['foot', 'height']), false);
  assert.equal(dominates(c, a, ['foot', 'height']), false);
  assert.equal(dominates(a, c, ['foot', 'height']), false);
});

test('일곱 안은 모두 #89 무결성 검사(겹침·면적·통행·채광)를 통과한다', () => {
  for (const r of R) assert.deepEqual(r.ok, { faces: true, area: true, reach: true, lit: true }, r.id);
});

test('건축면적 합 × 높이: 전선 넷(계단실형·홀형·중정형·줄집), 밀린 셋은 모두 계단실형에 눌린다', () => {
  assert.deepEqual(front(['foot', 'height']), ['계단실형', '줄집', '중정형', '홀형'].sort());
  for (const id of ['편복도', '중복도', 'ㄱ자']) assert.ok(pareto(rows, ['foot', 'height']).find((x) => x.id === id).by.includes('계단실형'), id);
});

test('허용 오차 2 % 면 편복도형(609.3㎡)이 계단실형(600.4㎡)과 같다고 보아 전선으로 돌아온다', () => {
  assert.ok(front(['foot', 'height'], 0.02).includes('편복도'));
  assert.ok(!front(['foot', 'height'], 0.02).includes('중복도'));
});

test('전용률 × 두 방향 열린 세대: 줄집 하나만 남는다(두 KPI 가 같은 쪽으로 움직임)', () => {
  assert.deepEqual(front(['net', 'dual']), ['줄집']);
});

test('거르기는 단계에 따라 바뀐다: 중복도 복도 너비 = 중심선 통과 → 벽 두께 미정 → 옆 실이 거실이면 실패', () => {
  const c = byId['중복도'].corridor[0];
  assert.equal(c.plan, '통과');
  assert.equal(c.walls, '미정');
  assert.equal(c.rooms.거실, '실패');
  assert.equal(c.rooms.비거실, '통과');
});

test('보행거리: 편복도형은 30 m 로는 미정, 내화 50 m 로는 통과. 계단실형은 30 m 로도 통과', () => {
  assert.equal(byId['편복도'].walk.base, '미정');
  assert.equal(byId['편복도'].walk.fire, '통과');
  assert.equal(byId['계단실형'].walk.base, '통과');
});

test('알림: 6층 안은 피난계단, 4층 중정형과 2층 줄집은 직통(시행령 제35조①, #74 floorGrade)', () => {
  assert.equal(byId['계단실형'].alert.stairGrade, '피난');
  assert.equal(byId['홀형'].alert.stairGrade, '피난');
  assert.equal(byId['중정형'].alert.stairGrade, '직통');
  assert.equal(byId['줄집'].alert.stairGrade, '직통');
});

test('다양성 격자(접근 × 높이 비): ㄱ자형이 편복도형과 한 칸에 들어 밀려난다. 윤곽 축을 쓰면 일곱이 모두 남는다', () => {
  assert.deepEqual(elites(R, 'access', 'height', 'net').dropped.map((x) => x.id), ['ㄱ자']);
  assert.equal(elites(R, 'access', 'outline', 'net').dropped.length, 0);
});
