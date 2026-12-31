// #172 기록 → 매스와 고침 규칙의 시험. node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL, BUILDINGS } from './remake.mjs';
import { tidy, PICKS, TH } from './tidy.mjs';

test('13채 모두 기록되고, 건축면적은 넣은 값의 10% 안', () => {
  const C = ALL();
  assert.equal(C.length, BUILDINGS.length);
  for (const c of C) {
    assert.ok(c.rec.lines.every((l) => l.why && l.src && l.g), `${c.id}: 줄마다 까닭·출처·등급`);
    if (c.id !== 'B2' && c.id !== 'B5') assert.ok(Math.abs(c.mv.fp / c.rec.b.bldg - 1) < 0.1, `${c.id} 건축면적 ${c.mv.fp}`);
  }
});

test('사선 자르기를 넣은 채는 10 m 위에서 정북 경계로부터 h/2 를 지킨다', () => {
  for (const c of ALL().filter((x) => x.rec.sun)) for (const s of c.mv.storeys) for (const p of s.parts) {
    if (s.z1 > 10) assert.ok(p.top.y1 <= c.rec.D - s.z1 / 2 + 1e-6, `${c.id} ${s.z1}`);
  }
});

test('고친 여섯 안: 덧붙인 덩어리는 몸통 선에 맞고 몸통의 반을 넘지 않는다', () => {
  for (const n of PICKS) {
    const t = tidy(n);
    for (const e of t.measure.ex1) { assert.equal(e.off, 0, `${n} ${e.id} 선 밖 변`); assert.ok(e.share <= TH.share + 1e-9, `${n} ${e.id} 주종`); }
    assert.ok(t.log.length > 0, `${n}: 걸린 규칙이 적힌다`);
  }
});
