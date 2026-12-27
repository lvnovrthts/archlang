// #153 생성기의 작은 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './axes.mjs';
import { run, why, measure, population, shapeKey, TWISTS, rng } from './gen.mjs';

test('기준 기록은 걸러지지 않는다', () => { const S = run(BASE); assert.equal(why(S), null); assert.ok(S.size > 100); });
test('떠 있는 덩어리와 대지 밖을 거른다', () => {
  assert.equal(why(new Set(['0,0,1'])), '떠 있는 덩어리');
  assert.equal(why(new Set(['12,0,0'])), '대지 밖');
  assert.equal(why(new Set()), '부피 0');
});
test('같은 씨앗이면 같은 무리', () => {
  const a = population({ name: 't', kind: 'both', base: BASE, n: 20 }), b = population({ name: 't', kind: 'both', base: BASE, n: 20 });
  assert.deepEqual(a.items.map((i) => i.key), b.items.map((i) => i.key));
});
test('꼬기만 무리는 치수를 새로 뽑지 않는다', () => {
  const vals = new Set(BASE.flatMap((s) => [s.a, s.b, s.c]));
  for (const it of population({ name: 't2', kind: 'twist', base: BASE, n: 30 }).items) for (const s of it.record) for (const v of [s.a, s.b, s.c]) assert.ok(vals.has(v));
});
test('정육면체 하나의 흩어짐은 1', () => { const S = new Set(); for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 5; z++) S.add(`${x},${y},${z}`); assert.ok(Math.abs(measure(S).scatter - 1) < 0.01); });
test('차례 바꾸기는 줄 수를 바꾸지 않는다', () => { const r = rng(7); assert.equal(TWISTS['차례 바꾸기'](BASE, r).length, BASE.length); });
test('모양 열쇠는 자리를 무시한다', () => assert.equal(shapeKey(new Set(['1,1,0'])), shapeKey(new Set(['5,4,0']))));
