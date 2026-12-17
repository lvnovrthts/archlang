// #74 시험: 층수·바닥면적에서 계단실 등급을 채우고 문마다 egress_required 를 켜는 규칙. 실행: node --test (npm test 가 함께 집는다)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { floorGrade, stairGrade, doorTable, needsTwoStairs, buildingA, buildingB } from './grade.mjs';

const g = (n, area, extra = {}) => floorGrade({ n, area }, { residential: false, gallery: false, fireproof: false, compartment200: false, floors: [{ n, area }], ...extra }).grade;

test('제35조 문턱: 4층 직통, 5층 피난, 11층 400㎡ 특별피난, 399㎡ 피난, 지하 2층 피난, 지하 3층 특별피난', () => {
  assert.equal(g(4, 600), '직통');
  assert.equal(g(5, 600), '피난');
  assert.equal(g(11, 400), '특별피난');
  assert.equal(g(11, 399), '피난');
  assert.equal(g(-1, 600), '직통');
  assert.equal(g(-2, 600), '피난');
  assert.equal(g(-3, 600), '특별피난');
  assert.equal(g(-3, 300), '피난');
});

test('공동주택은 16층부터 특별피난, 갓복도식 공동주택은 제2항에서 빠진다', () => {
  assert.equal(g(15, 600, { residential: true }), '피난');
  assert.equal(g(16, 600, { residential: true }), '특별피난');
  assert.equal(g(16, 600, { residential: true, gallery: true }), '피난');
});

test('예제 A: 내화 + 5층 이상 바닥면적 합계 150㎡ → 단서로 직통, 법정 문 0', () => {
  const A = buildingA(150);
  assert.equal(stairGrade(A.stairs[0], A), '직통');
  assert.equal(doorTable(A).filter((d) => d.egress_required).length, 0);
  assert.equal(needsTwoStairs(A).two, false);
});

test("예제 A': 층 250㎡ 이면 단서가 끊겨 피난, 계단 단위면 2~5층 문 넷 모두 법정", () => {
  const A2 = buildingA(250);
  assert.equal(stairGrade(A2.stairs[0], A2), '피난');
  const rows = doorTable(A2, 'stair');
  assert.deepEqual(rows.map((d) => d.egress_required), [true, true, true, true]);
  assert.equal(doorTable(A2, 'floor').filter((d) => d.egress_required).length, 1);
});

test('예제 B: 두 계단 모두 특별피난, 직통계단 2개소 필요, 계단 단위 56/56, 층 단위 40/56', () => {
  const B = buildingB();
  assert.deepEqual(B.stairs.map((s) => stairGrade(s, B)), ['특별피난', '특별피난']);
  assert.equal(needsTwoStairs(B).two, true);
  assert.equal(doorTable(B, 'stair').filter((d) => d.egress_required).length, 56);
  assert.equal(doorTable(B, 'floor').filter((d) => d.egress_required).length, 40);
  const f12 = floorGrade(B.floors.find((f) => f.n === 12), B);
  assert.equal(f12.grade, '피난'); // 350㎡ < 400㎡ 라 제2항에서 빠지고 제1항만
});

test('옥외 피난계단은 T1 을 켜지 않는다(규칙 제9조②2 나목에 열림 방향 문구 없음)', () => {
  const A2 = buildingA(250);
  A2.stairs[0].outdoor = true;
  assert.equal(doorTable(A2).filter((d) => d.egress_required).length, 0);
});
