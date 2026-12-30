// #162 네 무리 생성기의 작은 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { make, extrasDraw, GROUP_IDS } from './exp.mjs';
import { check } from './check.mjs';
import { skeleton, dims } from './gen.mjs';
import { rect } from './geom.mjs';

const S = Array.from({ length: 40 }, (_, s) => s);

test('같은 씨앗이면 네 무리의 골격(대지·목표·주된 생각·돕는 액션)과 치수, 덧붙이기 뽑기가 같다', () => {
  for (const s of S) {
    const a = skeleton('free', s), b = skeleton('lang', s);
    assert.deepEqual({ ...a, ver: 0 }, { ...b, ver: 0 });
    assert.deepEqual(dims(a, 0), dims(b, 0));
    const items = GROUP_IDS.map((g) => make(s, g));
    for (const it of items) { assert.deepEqual(it.site, items[0].site); assert.equal(it.idea, items[0].idea); assert.deepEqual(it.extras, items[0].extras); }
  }
});
test('같은 씨앗, 같은 무리면 같은 안', () => assert.deepEqual(make(7, 'both').floors, make(7, 'both').floors));
test('다듬은 말로 적힌 덧붙이기는 모두 자리·받치는 것·까닭 칸이 차 있고, 까닭이 빈 것은 적히지 않는다', () => {
  for (const s of S) {
    const it = make(s, 'lang');
    for (const r of it.rec.filter((x) => x.x)) {
      if (r.dropped) assert.ok(r.note);
      else { assert.ok(/^(위에|붙여):/.test(r.at), r.at); assert.ok(r.support); assert.ok(r.reason); }
    }
    const blanks = extrasDraw(s).filter((e) => !e.reason).length;
    assert.ok(it.dropped >= blanks);
  }
});
test('다듬은 말(언어만)에는 떠 있는 덩어리가 없다', () => {
  for (const s of S) assert.ok(!make(s, 'lang').after.includes('float'), `씨앗 ${s}`);
});
test('밖의 검사는 안을 버리지 않는다: 네 무리 모두 씨앗마다 안이 하나 있고 층이 비지 않는다', () => {
  for (const s of S) for (const g of GROUP_IDS) { const it = make(s, g); assert.ok(it.floors.length > 0 && it.me && it.me.gfa > 0, `${g} ${s}`); }
});
test('검사는 떠 있는 덩어리를 찾고, 고치면 내려 앉힌다', () => {
  const m = { site: { W: 20, D: 20 }, h: 3, floors: [0, 1, 2].map((k) => ({ k, z0: k * 3, z1: k * 3 + 3, parts: [] })) };
  for (const k of [0, 1, 2]) m.floors[k].parts.push({ id: 'M', role: '주', bot: rect(1, 1, 9, 9), top: rect(1, 1, 9, 9) });
  m.floors[2].parts.push({ id: 'E1', role: '덧', x: true, bot: rect(12, 12, 18, 18), top: rect(12, 12, 18, 18) });
  assert.ok(check(JSON.parse(JSON.stringify(m))).flags.some((f) => f.id === 'float' && f.what === 'E1'));
  const r = check(m, { fix: true });
  assert.ok(r.fixes.some((f) => f.id === 'float'));
  assert.ok(m.floors[0].parts.some((p) => p.id === 'E1'), '땅까지 내려 앉았다');
  assert.ok(!check(m).flags.some((f) => f.id === 'float'));
});
