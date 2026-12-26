// #125 방 풀기 계산기 검사. node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, candidates, doorRects, overlap, pathField, reachZones } from './fit.mjs';
import { RACK } from './cards.mjs';

const room = (W, D) => ({ W, D, door: { wall: 0, at: W - 1.0, w: 0.9 }, windows: [] });

test('몸체끼리 겹치면 불가: 2.0 × 2.0 방에 2인 침대 둘은 놓을 수 없다', () => {
  const bed = (id) => ({ id, w: 1.5, d: 2.0 });
  assert.equal(solve(room(2.0, 2.0), [bed('가'), bed('나')]).ways, 0);
});

test('몸체는 문 열림과 겹치지 않는다', () => {
  const r = room(3.0, 3.0), { swing } = doorRects(r);
  const c = candidates(r, { id: '장', w: 1.2, d: 0.6 });
  assert.ok(c.length > 0);
  assert.ok(c.every((p) => !overlap(p.body, swing)));
});

test('쓰는 자리끼리 겹치면 불편으로 세고 버리지 않는다', () => {
  // 깊이 2.0 방에서 마주 보는 책상 둘: 의자 자리 0.9 가 0.2 겹친다. 놓을 수는 있고 불편이 남는다
  const desk = (id) => ({ id, w: 1.2, d: 0.6, walls: [0, 2], use: [{ side: 'front', depth: 0.9 }] });
  const res = solve(room(2.6, 2.0), [desk('가'), desk('나')]);
  assert.ok(res.ways >= 1);
  assert.ok(res.best.soft >= 1);
});

test('길: 문에서 들어간 사람이 침대 옆 0.6 자리에 닿는다', () => {
  const r = room(3.0, 3.0);
  const placed = [{ fx: '침대', body: [0, 1.0, 2.0, 2.0], zones: [{ rect: [0, 0.4, 2.0, 1.0] }] }];
  const reach = reachZones(pathField(r, placed), placed);
  assert.ok(Number.isFinite(reach[0].len));
});

test('거꾸로: 리치 트럭(통로 2.44)의 기둥 사이 겹줄 하나는 9.58 m 부터 든다', () => {
  const fits = (X) => { const { room: rm, fixtures } = RACK.bay(X, 2.44, 1); return solve(rm, fixtures, { r: RACK.truckR, res: 0.1, step: 0.05, need: 1, sample: 4 }).ways > 0; };
  assert.equal(fits(9.55), false);
  assert.equal(fits(9.6), true);
});
