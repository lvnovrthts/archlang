// #142 주차 램프 v0 의 계산과 보고서 수치를 지킨다. node --test 로 돈다(의존성 없음).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeForm, profile, footprint, sweep, walk, at, minFrontAxleR, VEH } from './ramp.mjs';

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);

test('직선 꼴: 길이 = 완화구간 + 층높이/17%, 완화구간 경사는 절반', () => {
  for (const [H, Lt] of [[3.3, 3.6], [2.9, 0], [3.8, 6]]) {
    const f = makeForm('직선', H, { transLen: Lt });
    const p = profile(f);
    near(p.len, Lt + H / 0.17, 1e-3);
    near(p.drop, H, 1e-6);
    assert.equal(f.segs[0].g, 0.085);
  }
});

test('곡선 꼴은 모두 층높이만큼 내려가고 경사 한도(직선 17%, 곡선 14%)를 넘지 않는다', () => {
  for (const k of ['L형', '호형', '원형']) {
    const f = makeForm(k, 3.3);
    const p = profile(f);
    near(p.drop, 3.3, 1e-6);
    for (const s of f.segs) assert.ok(s.g <= (s.t === 'A' ? 0.14 : 0.17) + 1e-9, `${k} ${s.t} ${s.g}`);
    assert.ok(f.segs[0].g <= 0.085 + 1e-9, '도로 쪽 3 m 오르막 한도');
  }
  near(profile(makeForm('직선', 3.3)).len, 23.012, 0.001);
  near(profile(makeForm('호형', 3.3)).len, 27.171, 0.001); // #121 의 27.17 과 같은 길이(14%, 완화 7%)
});

test('기준선 걷기: 원호 끝이 원 위에 있고 오프셋 점의 반지름은 r0 + d', () => {
  const f = makeForm('원형', 3.3);
  const Wk = walk(f);
  near(Wk.end[0], 0, 1e-6); near(Wk.end[1], 7.2, 1e-6); // 한 바퀴 돌아 시작 직선 위로
  const arc = Wk.segs[1];
  const q = at(Wk, arc.s0 + 5, 2).p;
  near(Math.hypot(q[0] - arc.c[0], q[1] - arc.c[1]), 8, 1e-9);
});

test('바닥: 직선은 길이 × (너비 + 벽 둘), 원형은 고리 + 위·아래 완화구간', () => {
  near(footprint(makeForm('직선', 3.3)).area, 23.01 * 6.6, 0.05);
  const fp = footprint(makeForm('원형', 3.3));
  assert.equal(fp.polys.filter((p) => p.dup).length, 0); // 아래 완화구간은 위 완화구간의 연장선 위(겹치지 않음)
  near(fp.area, Math.PI * (12.8 ** 2 - 5.7 ** 2) + 2 * 3.6 * 7.1, 0.05);
});

test('최소 반지름: 승용 앞축 가운데 5.36, 소형 6.29', () => {
  near(minFrontAxleR(VEH.승용), 5.36); near(minFrontAxleR(VEH.소형), 6.29);
});

test('회전 궤적: 직선은 모두 통과, 소형은 곡선 2차로 안쪽 차로 가운데에서 안쪽 벽에 닿는다', () => {
  const s = makeForm('직선', 3.3);
  for (const v of Object.values(VEH)) { const r = sweep(s, v, 'in', 1.5, { ds: 0.1 }); assert.ok(r.wall > 0 && r.curb > 0 && r.lane > 0); }
  const h = makeForm('호형', 3.3);
  const car = sweep(h, VEH.승용, 'in', h.W / 4 + 0.2, { ds: 0.1 });
  assert.ok(car.wall > 0 && car.curb > 0 && car.lane > 0, '승용은 조금 바깥으로 달리면 통과');
  const tr = sweep(h, VEH.소형, 'in', h.W / 4, { ds: 0.1 });
  assert.ok(tr.touch.length > 0 && tr.touch[0].side === '안쪽 벽');
  near(tr.wall, -0.333, 0.02);
});

test('정상 회전 손계산과 맞는다: 소형이 안쪽 차로 가운데(7.625)를 돌 때 뒤축 안쪽 차체 반지름 ≈ 5.67', () => {
  const Rr = Math.sqrt(7.625 ** 2 - 3.7 ** 2);
  near(Rr - 1.0 - 6, -0.333, 0.01); // 안쪽 벽(6)을 파고드는 깊이 = 궤적 계산 값
});
