// node --test research/reports/2026-12-27-combination-v1/pipeline.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, runAll, TRANS } from './pipeline.mjs';
import { score, ROWS } from './blind.mjs';
import { PICK } from './split.mjs';

test('칸이 함께면 구간으로 넘기지 않고 가능', () => {
  const r = run('입면:드러난 뼈대 | 입면:띠창');
  assert.equal(r.path, '칸');
  assert.equal(r.verdict, '가능');
});
test('칸이 막은 일곱 → 조건부 4 · 미정 2 · 이산 1, 불가 후보 0', () => {
  const { inner } = runAll();
  const blocked = inner.filter((x) => x.slot === '막음');
  assert.equal(blocked.length, 7);
  assert.equal(blocked.filter((x) => x.path === '구간' && x.verdict === '조건부').length, 4);
  assert.equal(blocked.filter((x) => x.verdict === '미정').length, 2);
  assert.equal(blocked.filter((x) => x.path === '이산').length, 1);
  assert.equal(inner.filter((x) => x.verdict === '불가 후보').length, 0);
});
test('빈 구간은 고칠 방법을 낸다', () => {
  const r = run('입면:발코니 켜 | 입면:이중 외피');
  assert.equal(r.verdict, '미정');
  assert.ok(r.fixes.length >= 1);
});
test('옮기는 법이 덮지 못하는 칸이 있으면 막음이 남는다(불가 후보)', () => {
  const r = run('평면:선 | 평면:중심');
  assert.equal(r.verdict, '불가 후보');
});
test('P3 를 무량판으로 고치면 빠듯함', () => {
  const { p3Flat } = runAll();
  assert.equal(p3Flat.iv, '빠듯함');
  assert.equal(p3Flat.width, 0.03);
});
test('눈 가린 시험: 56 짝, 판정자 A 네 값 27 · 두 값 35', () => {
  assert.equal(PICK.length, 56);
  const s = score(ROWS, 0);
  assert.equal(s.agree, 27);
  assert.equal(s.agree2, 35);
});
test('옮기는 표의 짝은 모두 61 형식 안의 짝 이름이다', () => {
  for (const k of Object.keys(TRANS)) assert.equal(k.split(' | ').length, 2);
});
