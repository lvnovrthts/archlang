// #201 아홉 채 단면의 계단이 #186 의 검사(sec.mjs check)를 그대로 통과하고, 뮐러 주택의 높이가 원문과 맞는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, stair, slab } from '../2027-01-01-architect-section-1/sec.mjs';
import { HOUSES, tierOf, mz } from './cases2.mjs';
import { mullerRooms, storeyView } from './raum.mjs';

test('아홉 채의 곧은 계단은 모두 #186 검사를 통과한다', () => {
  let n = 0;
  for (const h of HOUSES) for (const r of check(h.build().els)) { n++; assert.ok(r.ok, `${h.name}: ${r.bad}`); }
  assert.ok(n >= 10, `검사한 계단 ${n}줄`);
});
test('같은 검사가 머리 높이 모자란 계단을 여전히 잡는다', () => {
  const s = stair(0, 0, 3.6, 1);
  const r = check([slab(-1, 10, 0), slab(-1, 10, 3.6), s]);
  assert.ok(r[0].bad.some((b) => b.startsWith('머리 높이')));
});
test('뮐러 주택 계단은 원문 단 높이 0.17 m, 현관–거실·거실–식당은 일곱 단', () => {
  const rs = check(HOUSES[0].build().els);
  for (const r of rs) assert.equal(r.r, 0.17);
  assert.ok(Math.abs(mz('거실(살롱)') - mz('현관 홀') - 1.19) < 1e-9);
  assert.equal(Math.round((mz('식당·부엌') - mz('거실(살롱)')) / 0.17), 7);
});
test('뮐러 주택 방마다 맑은 높이가 2.1 m 이상이고, 거실과 식당은 천장을 함께 쓴다', () => {
  const rooms = mullerRooms();
  assert.equal(rooms.length, 10);
  for (const r of rooms) assert.ok(r.clear >= 2.1, `${r.name} ${r.clear}`);
  const s = rooms.find((r) => r.name === '거실(살롱)'), d = rooms.find((r) => r.name === '식당·부엌');
  assert.equal(s.ceil, d.ceil);
  assert.notEqual(s.floor, d.floor);
  assert.ok(storeyView(rooms).filter((v) => v.offset === 0).length < rooms.length / 2);
});
test('매스에서 받은 자리는 중간에도 있다(두 자리 가설 반례)', () => {
  let mid = 0;
  for (const h of HOUSES) { const b = h.build(); mid += b.places.filter((p) => tierOf(p.z, b.lo, b.hi) === '중간').length; }
  assert.ok(mid > 0);
});
