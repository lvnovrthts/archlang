// node --test research/reports/2026-12-28-essential-defaults/essential.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compute, ALL } from './combo2.mjs';
import { FORMS, SLOT } from './forms.mjs';

test('형식 61, 꼭 필요한 것은 칸 표의 값만 쓴다', () => {
  assert.equal(FORMS.length, 61);
  for (const f of FORMS) for (const [s, [v, at]] of Object.entries(f.E)) {
    assert.ok(SLOT[s], `${f.id}: 칸 ${s}`);
    assert.ok(['W', 'P'].includes(at));
    for (const x of v) assert.ok(SLOT[s].values.includes(x), `${f.id}.${s}: ${x}`);
  }
});
test('쌓기 × 비틀기는 기본값을 바꿔 가능(터닝 토르소)', () => {
  const r = compute('단면:쌓기', '매스:비틀기');
  assert.equal(r.verdict, '함께');
  assert.equal(r.kind, '기본값 바꿈');
});
test('물러남 × 내밈은 자리 나누기로 조건부, 풀이 한 줄', () => {
  const r = compute('단면:물러남', '단면:내밈');
  assert.equal(r.verdict, '조건부');
  assert.equal(r.fix.length, 1);
});
test('막음은 언제나 까닭을 낸다', () => {
  const b = ALL.filter((r) => r.v1.verdict === '막음');
  assert.equal(b.length, 9);
  for (const r of b) assert.ok(r.v1.fix.length >= 1 && r.v1.fix[0].includes('요구한다'));
});
test('v0 이 막은 93 가운데 v1 에서 막음은 7', () => {
  assert.equal(ALL.filter((r) => r.v0 === '막음').length, 93);
  assert.equal(ALL.filter((r) => r.v0 === '막음' && r.v1.verdict === '막음').length, 7);
});
