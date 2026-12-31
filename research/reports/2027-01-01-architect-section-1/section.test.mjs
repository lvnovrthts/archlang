// #186 그림에 들어간 계단이 모두 검사를 통과하고, 검사가 틀린 계단을 잡는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, stair, slab } from './sec.mjs';
import { OPS } from './ops.mjs';
import { VARIANTS, measure } from './remake.mjs';

test('조작 사전과 B3 안의 계단은 모두 통과한다', () => {
  for (const o of OPS) for (const r of check(o.build())) assert.ok(r.ok, `${o.name}: ${r.bad}`);
  for (const v of VARIANTS) for (const r of measure(v).stairs) assert.ok(r.ok, `${v.name}: ${r.bad}`);
});
test('머리 높이가 모자란 계단을 잡는다', () => {
  const s = stair(0, 0, 3.6, 1);
  const r = check([slab(-1, 10, 0), slab(-1, 10, 3.6), s]); // 위층 판에 구멍이 없다
  assert.equal(r[0].ok, false);
  assert.ok(r[0].bad.some((b) => b.startsWith('머리 높이')));
});
test('위 끝이 판에 닿지 않는 계단을 잡는다', () => {
  const s = stair(0, 0, 3.6, 1);
  const r = check([slab(-1, 10, 0), slab(s.xTop + 1, 12, 3.6), s]);
  assert.ok(r[0].bad.includes('위 끝이 위층 판에 닿지 않는다'));
});
