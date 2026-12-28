// #155 램프와 지하 v0 의 계산을 지킨다. node --test 로 돈다(의존성 없음).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeForm, profile } from './ramp.mjs';
import { local, place, placeRamp, layout, junctionSweep, clipArea, aisleCenters, minFrontAxleR, VEH, BLOCK, B1, MOD, JUNCTION } from './calc.mjs';

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);

test('반원 호형: 180° 를 돌고 층높이만큼 내려가며 곡선 경사 14% 이하', () => {
  for (const H of [3.3, 4.05]) {
    const f = makeForm('호형', H);
    const arc = f.segs.find((s) => s.t === 'A');
    near(arc.ang, Math.PI, 1e-9);
    assert.ok(arc.g <= 0.14 + 1e-9);
    near(profile(f).drop, H, 1e-6);
  }
  // 끝이 들어온 방향의 반대(서쪽)로 닿는다
  const L = local('호형', 3.3);
  near(Math.cos(L.thEnd), -1, 1e-9);
});

test('거울로 놓으면 곡선이 남쪽으로 돌고 끝 방향이 뒤집힌다', () => {
  const L = local('L형', 3.3);
  const up = place(L, { ox: 0, oy: 30, m: 1 }), dn = place(L, { ox: 0, oy: 30, m: -1 });
  assert.deepEqual(up.dir, [0, 1]);
  assert.deepEqual(dn.dir.map((v) => v + 0), [0, -1]);
  near(up.land[1] - 30, -(dn.land[1] - 30), 1e-9);
});

test('대수 손계산: 램프가 없으면 코어 기준 차로 셋, 칸 줄 다섯, 기둥 사이 3칸', () => {
  // 램프를 대지 밖 멀리 두어 장애물이 없게 한다(끝 방향만 쓰인다)
  const L = local('직선', 3.3);
  const P = place(L, { ox: -500, oy: -500, m: 1 });
  P.land = [-500, 26]; // 차로와 맞은 끝
  assert.deepEqual(aisleCenters(BLOCK[1] - 3), [10, 26, 42]);
  const l = layout(P, 'core', B1[0] + 6 - 0.3);
  assert.equal(l.strips, 5);
  // 남쪽 줄(y 2~7)은 순환 차로 밖이라 장애물이 없다: 칸 수 = 지하 폭 안에 온전히 드는 칸(기둥 사이 3칸, 기둥 0.6)
  let expect = 0;
  for (let b = l.gx - MOD.span + MOD.col / 2; b < B1[2]; b += MOD.span) for (let i = 0; i < 3; i++) { const x0 = b + i * MOD.stall; if (x0 >= B1[0] - 1e-6 && x0 + MOD.stall <= B1[2] + 1e-6) expect++; }
  const perRow = l.stalls.reduce((m, s) => m.set(s[1], (m.get(s[1]) ?? 0) + 1), new Map());
  assert.equal(perRow.get(2), expect);
  assert.equal(expect, 20);
  assert.ok(perRow.get(29) < perRow.get(13), '코어 줄은 칸이 적다');
});

test('동 아래 직선 램프는 코어 C1 을 옮기게 하고, 땅 구멍 + 덮인 면적 = 램프 바닥', () => {
  const { P } = placeRamp('직선', '동 아래');
  const covered = P.polys.reduce((s, p) => s + clipArea(p.pts, BLOCK), 0);
  near(covered, 6.6 * (23.01 - BLOCK[0]), 0.1);
  const l = layout(P, 'core', 5.6, 'side');
  assert.ok(l.coreInfo[0].moved > 0);
});

test('회전 궤적: 앞축 최소 반지름 승용 5.36·소형 6.29, 오른쪽·왼쪽 돌기는 거울로 같다', () => {
  near(minFrontAxleR(VEH.승용), 5.36); near(minFrontAxleR(VEH.소형), 6.29);
  const a = junctionSweep(VEH.승용, 'R', 1.25, 4.5, 5.36, { ds: 0.1 });
  const b = junctionSweep(VEH.승용, 'L', 3.0 - 1.25, 4.5, 5.36, { ds: 0.1 });
  near(a.min, b.min, 0.02);
});

test('회전 궤적: 3.0 차로에서 승용은 지나고 소형은 넘는다(가장 나은 길잡이 근처)', () => {
  JUNCTION.lane = 3.0;
  const car = junctionSweep(VEH.승용, 'R', 1.25, 4.5, 5.36, { ds: 0.05, bodyStep: 0.1 });
  assert.ok(car.min > 0.25);
  let best = -Infinity;
  for (let g = 1.0; g <= 2.0; g += 0.1) for (let go = 3.5; go <= 5.0; go += 0.25) for (const R of [6.29, 6.79, 7.29]) best = Math.max(best, junctionSweep(VEH.소형, 'R', g, go, R, { ds: 0.2, bodyStep: 0.4 }).min);
  assert.ok(best < 0, `소형 여유 ${best}`);
});
