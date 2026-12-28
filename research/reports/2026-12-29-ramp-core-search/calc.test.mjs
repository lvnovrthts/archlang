// #160 램프와 코어 함께 찾기 v0 의 계산을 지킨다. node --test 로 돈다(의존성 없음, 찾기 자체는 돌리지 않는다).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from './calc.mjs';

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);
const connOf = (s) => (s.lay.junction === 'turn2' ? 'side' : s.P.dir[1] !== 0 ? 'perp' : s.lay.junction === 'straight' ? 'straight' : 'ahead');

test('#155 와 같은 셈: 네 안을 다시 펴면 #155 의 대수가 그대로 나온다', () => {
  for (const [k, pos, cars] of [['직선', '가장자리', 66], ['L형', '가장자리', 61], ['직선', '동 아래', 64], ['원형', '가장자리', 52]]) {
    const s = C.B.scheme(k, pos);
    assert.equal(s.lay.cars, cars);
    const cores = s.lay.cores.map((r) => ({ x0: r[0], face: 'S', rot: 0, r }));
    const E = C.exact({ kind: k, m: s.P.m, ox: s.P.ox, oy: s.P.oy, F: 'EW', a: s.lay.centers[0], gx: s.lay.gx, conn: connOf(s), c1: cores[0], c2: cores[1], mode: 'free' });
    assert.ok(E.ok, `${k}·${pos}`);
    assert.equal(E.cars, cars, `${k}·${pos}`);
  }
});

test('코어 형식은 하나: 방향만 바꾸면 4.8 × 6.0 이 6.0 × 4.8 이 되고 면적은 그대로', () => {
  for (const c of C.coreCands(0.6)) {
    const w = c.r[2] - c.r[0], d = c.r[3] - c.r[1];
    near(w * d, 4.8 * 6.0, 1e-6);
    assert.ok(c.r[0] >= C.BLOCK[0] - 1e-9 && c.r[2] <= C.BLOCK[2] + 1e-9, '동 안');
    assert.ok(c.face === 'S' ? c.r[1] === C.BLOCK[1] : c.r[3] === C.BLOCK[3], '면에 붙음');
  }
  assert.deepEqual(C.ORIG.map((c) => c.r), C.CORES);
});

test('위층 조건: #155 코어 자리는 지키고, 끝 세대가 7.2 보다 좁으면 어긴다', () => {
  assert.ok(C.pairOk(C.ORIG[0], C.ORIG[1], 'upper'));
  assert.deepEqual(C.units(C.ORIG[0], C.ORIG[1]), [9.6, 19.2, 9.6]);
  const left = { r: C.coreRect(6 + 6.6, 'S', 0) };
  assert.ok(!C.pairOk(left, C.ORIG[1], 'upper'));
  assert.ok(C.pairOk(left, C.ORIG[1], 'free'));
});

test('남북 틀은 동서 틀을 x·y 바꾼 것: 칸 수는 지하 윤곽의 변 길이에 따라 달라진다', () => {
  const ew = C.grid('EW', 10, 7.5), ns = C.grid('NS', 10, 7.5);
  assert.deepEqual(ew.centers, [10, 26, 42]);
  assert.deepEqual(ns.centers, [10, 26, 42]);
  for (const s of ns.stalls) { near(s.w[2] - s.w[0], C.MOD.depth, 1e-6); near(s.w[3] - s.w[1], C.MOD.stall, 1e-6); }
  for (const s of ew.stalls) { near(s.w[2] - s.w[0], C.MOD.stall, 1e-6); near(s.w[3] - s.w[1], C.MOD.depth, 1e-6); }
});

test('빠른 셈과 정확한 셈: #155 1등에서 같은 대수', () => {
  const s = C.B.scheme('직선', '가장자리');
  const P = C.placeAt('직선', 1, s.P.ox, s.P.oy);
  const G = C.grid('EW', 10, s.lay.gx);
  const cands = C.ORIG.map((c) => ({ c, st: C.coreGridState(c, G) }));
  const hit = C.fastHits(P);
  const r = C.evalRampGrid(P, hit, G, cands, C.ORIG.map((c) => C.coreOkRamp(c, hit)), 'fixed');
  assert.equal(r.cars, 66);
});

test('깊은 램프 몸통은 지하 벽 안: #155 1등은 지키고 원형·가장자리는 어긴다', () => {
  const a = C.B.scheme('직선', '가장자리'), b = C.B.scheme('원형', '가장자리');
  assert.ok(C.validRamp(C.placeAt('직선', a.P.m, a.P.ox, a.P.oy)));
  assert.ok(!C.validRamp(C.placeAt('원형', b.P.m, b.P.ox, b.P.oy)));
});

test('서로 다른 꼴 고르기: 다섯 기준 가운데 둘 이상 달라야 남는다', () => {
  const mk = (kind, zone, F, junction, core, cars) => ({ cars, sig: { kind, zone, F, junction, core } });
  const list = [mk('L형', '마당', 'EW', 'turn', 'S·S', 70), mk('L형', '마당', 'EW', 'turn', 'S·S눕', 69), mk('직선', '마당', 'EW', 'straight', 'S·S', 68)];
  const six = C.distinctSix(list, 6, 2);
  assert.deepEqual(six.map((s) => s.cars), [70, 68]);
});
