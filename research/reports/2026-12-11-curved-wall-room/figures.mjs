#!/usr/bin/env node
// #40 보고서 생성: plan.json → calc.mjs(dcel-arc.mjs) → 검사·지표를 plan.json 에 채우고, 도판·표를 만들어 article.json 과 합쳐 data.json 을 쓴다.
// 본문 글은 article.json. 글 속 {{이름}} 은 아래 vals 의 계산값으로 바꾼다(손으로 적은 숫자 없음).
// 실행: node figures.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIR, plan, path, pathPoint, thetaAt, RAD, E1, E2, R1, R2, T, rIn, rOut, sP, truth, faceOf, OUT, polyApproxArea } from './calc.mjs';
import { sample } from './dcel-arc.mjs';

const r2 = (x) => Math.round(x * 100) / 100;
const f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3), f4 = (x) => x.toFixed(4);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const u = (th) => [Math.cos(th), Math.sin(th)];
const el = (id) => plan.elements.find((e) => e.id === id);
const pv = (id, k) => el(id).params[k].v;
const h = T / 2;
const thW = path.th0, thE = path.th1; // 130°, 50°
// 끝벽 안쪽(실 쪽) 법선: 서쪽 끝은 θ 가 줄어드는 쪽, 동쪽 끝은 θ 가 느는 쪽
const nIn = (th, west) => (west ? [Math.sin(th), -Math.cos(th)] : [-Math.sin(th), Math.cos(th)]);
const onEnd = (th, west, along, o) => add(mul(u(th), along), mul(nIn(th, west), o)); // 방사선에서 along, 실 쪽으로 o
const endAt = (th, west, r, o) => onEnd(th, west, Math.sqrt(r * r - o * o), o); // 끝벽 옆면(o)과 원 r 의 교점
const arc = (r, a, b, n = 64) => Array.from({ length: n + 1 }, (_, i) => mul(u(a + ((b - a) * i) / n), r));
const angOf = (p) => Math.atan2(p[1], p[0]);

// ---------- 검사 ----------
const fS1 = faceOf(R1, 'S1');
const axis1 = fS1.outer.area, net1 = R1.net.S1.area;
const tr1 = truth.E1.S1;
const relErr = (a, b) => Math.abs(a - b) / b;
const approx = [1, 2, 4, 8, 16, 32, 64].map((n) => ({ n, a: polyApproxArea(fS1.outer, R1.P, R1.HE, n) }));

// 창: 축 r 23 의 호 길이 2.4
const rW = path.r + 2, wW = pv('O1', 'width'), sW = pv('O1', 's');
const thA = thetaAt(0) - (sW / rW), thB = thA - wW / rW; // Wo 위 s 는 Wo 축 호 길이(Vw_out 에서)
const alpha = wW / rW / 2, thMid = (thA + thB) / 2;
const chord = 2 * rW * Math.sin(alpha), sag = rW * (1 - Math.cos(alpha));
const fd = pv('Wi1', 'frame_depth');
const pFrame = rW * Math.cos(alpha); // 현까지 중심 거리
const frameInner = pFrame - fd / 2, frameOuterEnd = Math.hypot(pFrame + fd / 2, chord / 2);
const fitOk = frameInner >= rW - h - 1e-9 && frameOuterEnd <= rW + h + 1e-9;
const wMaxCentered = (() => { // 현 끝이 축 위, 틀 가운데가 현 위: 이분법
  let lo = 0, hi = 20;
  for (let i = 0; i < 60; i++) { const w = (lo + hi) / 2, a = w / 2 / rW, p = rW * Math.cos(a); const ok = p - fd / 2 >= rW - h && Math.hypot(p + fd / 2, rW * Math.sin(a)) <= rW + h; ok ? (lo = w) : (hi = w); }
  return lo;
})();
const wMaxBest = 2 * Math.sqrt((rW + h) ** 2 - (rW - h + fd) ** 2);
// 잼 두 읽기: 방사 잼(폭 = 축 호) / 평행 잼(상자, 폭 = 축 현)
const radialIn = wW * (rW - h) / rW, radialOut = wW * (rW + h) / rW;
const parIn = 2 * (rW - h) * Math.asin(chord / 2 / (rW - h)), parOut = 2 * (rW + h) * Math.asin(chord / 2 / (rW + h));
const jambTilt = alpha / RAD;

// L 접합: 끝벽을 곡선 벽 축 너머 반두께까지 늘려 직선으로 자름(ADR-0017 결정 3) → 끝 모서리의 반지름
function jointOvershoot(beta) { // beta: 끝벽이 방사 방향에서 기운 각(°). 꼭짓점 V = (0, rW), 끝벽 방향 = 바깥으로
  const V = [0, rW], b = beta * RAD, dir = [Math.sin(b), Math.cos(b)], n = [Math.cos(b), -Math.sin(b)];
  const E = add(V, mul(dir, h)); // 축 너머 반두께(끝벽 길이 방향으로)
  const cs = [add(E, mul(n, h)), sub(E, mul(n, h))].map((p) => Math.hypot(...p) - (rW + h));
  return { beta, over: Math.max(...cs), under: Math.min(...cs) };
}
const joints = [0, 15, 30].map(jointOvershoot);

// 피난 깊이(H-39-4)로 문 여는 쪽: BFS
function swing(R) {
  const depth = { [OUT]: 0 }, q = [OUT];
  while (q.length) { const x = q.shift(); for (const e of R.adj.pairs.filter((p) => p.passable && (p.a === x || p.b === x))) { const y = e.a === x ? e.b : e.a; if (!(y in depth)) { depth[y] = depth[x] + 1; q.push(y); } } }
  return R.adj.pairs.filter((p) => p.passable).map((p) => { const [hi, lo] = depth[p.a] > depth[p.b] ? [p.a, p.b] : [p.b, p.a]; return { door: p.through, from: hi, toward: lo, tie: depth[p.a] === depth[p.b] }; });
}
const sw1 = swing(R1), sw2 = swing(R2);

const checks = [
  { name: 'K1 E1 face 수: 유계 face 1(S1) + 바깥 face', expected: '1', got: String(R1.FF.F.length), pass: R1.FF.F.length === 1 && fS1.space === 'S1' },
  { name: 'K2 S1 축 면적: DCEL(호 공식) = 원호 띠 ½Δθ(R²−r²)', expected: f4(tr1.axis), got: f4(axis1), pass: relErr(axis1, tr1.axis) < 1e-9 },
  { name: 'K3 S1 안목 면적: DCEL(half-edge 를 반두께 옮겨 자름) = 원호 띠 − 끝벽 띠 두 개', expected: f4(tr1.net), got: f4(net1), pass: relErr(net1, tr1.net) < 1e-9 },
  { name: 'K4 E1 인접: S1–외부 하나, 문 D1 로 통행', expected: 'S1–외부 통행 D1', got: R1.adj.pairs.map((p) => `${p.a}–${p.b} ${p.passable ? '통행 ' + p.through : ''}`).join(', '), pass: R1.adj.pairs.length === 1 && R1.adj.pairs[0].through === 'D1' },
  { name: 'K5 E2 인접(칸막이 변형): S1a–S1b 통행 D2, S1a–외부 통행 D1, S1b–외부 보임 Wi1', expected: '3쌍', got: `${R2.adj.pairs.length}쌍`, pass: R2.adj.pairs.length === 3 && R2.adj.pairs.some((p) => p.a === 'S1a' && p.b === 'S1b' && p.through === 'D2') && R2.adj.pairs.some((p) => p.a === 'S1b' && p.visible === 'Wi1') },
  { name: 'K6 E2 면적: S1a·S1b 축·안목 면적 = 기하 정답, 합 = E1 축 면적', expected: `${f4(truth.E2.S1a.axis)} / ${f4(truth.E2.S1b.axis)}`, got: `${f4(faceOf(R2, 'S1a').outer.area)} / ${f4(faceOf(R2, 'S1b').outer.area)}`, pass: ['S1a', 'S1b'].every((s) => relErr(faceOf(R2, s).outer.area, truth.E2[s].axis) < 1e-9 && relErr(R2.net[s].area, truth.E2[s].net) < 1e-9) && Math.abs(faceOf(R2, 'S1a').outer.area + faceOf(R2, 'S1b').outer.area - axis1) < 1e-9 },
  { name: 'K7 평평한 창 Wi1(현 2.4m 급)의 틀이 벽 두께 안에 든다', expected: `틀 안쪽 ≥ ${f3(rW - h)}, 바깥 끝 ≤ ${f3(rW + h)}`, got: `${f3(frameInner)} / ${f3(frameOuterEnd)}`, pass: fitOk },
  { name: 'K8 문 여는 쪽(피난 깊이): E1 D1 → 외부, E2 D2 → S1a', expected: 'D1→외부, D2→S1a', got: [...sw1, ...sw2.filter((s) => s.door === 'D2')].map((s) => `${s.door}→${s.toward}`).join(', '), pass: sw1[0].toward === OUT && sw2.find((s) => s.door === 'D2').toward === 'S1a' },
  { name: 'K9 꼭짓점 정렬에 접선을 썼다(현 방향과 다른 half-edge 수 > 0 이면 접선이 필요한 장면)', expected: '> 0', got: String(R1.summary.chordVsTangent), pass: R1.summary.chordVsTangent > 0 },
];
plan.checks = checks;

// ---------- 지표 ----------
const cells = [];
const walk = (o) => { if (o && typeof o === 'object') { if ('v' in o && 'src' in o) cells.push(o); Object.values(o).forEach(walk); } };
walk(plan.elements); walk(plan.orders); walk(plan.vertices); walk(plan.views); walk(plan.variants);
const gapCells = cells.filter((c) => c.gap).length, tempCells = cells.filter((c) => c.temp).length, hypCells = cells.filter((c) => c.hyp).length;
const newG = plan.gaps.filter((g) => !g.again), againG = plan.gaps.filter((g) => g.again);
const dsl = plan.dsl_check.reduce((m, x) => ((m[x.status] = (m[x.status] || 0) + 1), m), {});
plan.metrics = { gap_cells: gapCells, temp_cells: tempCells, hyp_cells: hypCells, new_gaps: newG.length, again_gaps: againG.length, new_ids: newG.map((g) => g.id), again_ids: againG.map((g) => g.id), shape_gaps: plan.gaps.filter((g) => g.shape).length, elements: plan.elements.length, vertices: plan.vertices.length, dsl, checks_pass: `${checks.filter((c) => c.pass).length}/${checks.length}` };
writeFileSync(join(DIR, 'plan.json'), JSON.stringify(plan, null, 1) + '\n');
const prev = JSON.parse(readFileSync(join(DIR, '../2026-12-10-curved-path-cantilever/plan.json'), 'utf8')).metrics;

// ---------- 그리기 ----------
const OX = 16.8, OY = -13.2; // 장면 → 그림 좌표
const P = ([x, y]) => [r2(x + OX), r2(y + OY)];
const PS = (pts) => pts.map(P);
const W = 34, H = 10.6;
const doorR = [rIn + pv('O2', 's'), rIn + pv('O2', 's') + pv('O2', 'width')];

// E1 포셰: 문과 창에서 끊긴 두 조각(같은 재료군이라 접합은 한 윤곽, ADR-0017)
function pocheE1() {
  const NWo = endAt(thW, true, rOut + h, -h), NWi = endAt(thW, true, rOut - h, h);
  const NEo = endAt(thE, false, rOut + h, -h), NEi = endAt(thE, false, rOut - h, h);
  const SEo = endAt(thE, false, rIn - h, -h), SEi = endAt(thE, false, rIn + h, h);
  const SWo = endAt(thW, true, rIn - h, -h), SWi = endAt(thW, true, rIn + h, h);
  const a = [
    onEnd(thW, true, doorR[1], -h), NWo, ...arc(rOut + h, angOf(NWo), thA, 48), ...arc(rOut - h, thA, angOf(NWi), 48), NWi, onEnd(thW, true, doorR[1], h),
  ];
  const b = [
    ...arc(rOut + h, thB, angOf(NEo), 48), NEo, SEo, ...arc(rIn - h, angOf(SEo), angOf(SWo), 96), SWo, onEnd(thW, true, doorR[0], -h),
    onEnd(thW, true, doorR[0], h), SWi, ...arc(rIn + h, angOf(SWi), angOf(SEi), 96), SEi, NEi, ...arc(rOut - h, angOf(NEi), thB, 48),
  ];
  return [a, b].map((pts) => ({ kind: 'polygon', points: PS(pts), role: 'cut' }));
}
const netPts = (R, sp) => R.net[sp].segs.flatMap((s) => sample(s.geom, s.from).slice(0, -1));
const axisPts = (R, f) => f.outer.ids.flatMap((id) => { const hh = R.HE.byId[id]; return sample(hh.geom, R.P.V[hh.origin]).slice(0, -1); });
function windowShapes(role = 'opening') {
  const pa = mul(u(thA), rW), pb = mul(u(thB), rW);
  return [
    { kind: 'polyline', points: PS(arc(rW + h, thA, thB, 12)), role: 'beyond' },
    { kind: 'polyline', points: PS(arc(rW - h, thA, thB, 12)), role: 'beyond' },
    { kind: 'polyline', points: PS([pa, pb]), role },
  ];
}
function doorShapes() {
  const hinge = onEnd(thW, true, doorR[0], -h), out = mul(nIn(thW, true), -1);
  const tip = add(hinge, mul(out, doorR[1] - doorR[0]));
  const jamb = onEnd(thW, true, doorR[1], -h);
  const swingArc = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI / 2; const ru = u(thW); return add(hinge, add(mul(ru, Math.cos(t) * 0.9), mul(out, Math.sin(t) * 0.9))); });
  return [{ kind: 'polyline', points: PS([hinge, tip]), role: 'opening' }, { kind: 'polyline', points: PS(swingArc), role: 'note' }, { kind: 'polyline', points: PS([onEnd(thW, true, doorR[0], h), onEnd(thW, true, doorR[1], h)]), role: 'note' }, { kind: 'dot', at: P(jamb), text: '' }].filter((s) => s.kind !== 'dot');
}
const pathLine = { kind: 'polyline', points: PS(arc(path.r, thW, thE, 96)), role: 'axis' };
const guides = [-2, 2].map((d) => ({ kind: 'polyline', points: PS(arc(path.r + d, thW, thE, 96)), role: 'grid' }));

// 그림 1: 질서 → 원본
const ticks = [0, 5, 10, 15, 20, 25, path.L].map((s) => ({ s, p: pathPoint(s, 0) }));
const vtx = plan.vertices.map((x) => ({ id: x.id, p: pathPoint(x.at.v.s, x.at.v.d) }));
const seed = pathPoint('mid', 0);
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 1. 질서와 원본. (a) 질서: #34 의 경로 P1(중심 원점, r ${path.r}, 130° → 50°, 길이 ${f2(path.L)}m)과 그 위의 거리 s 눈금. 가는 선 둘은 d = ±2 자리다. (b) DSL 원본: 꼭짓점 넷은 모두 경로 좌표 {P1, s, d} 로만 적었고(정의서 v0.3, 작업 가설 H-39-2), 벽 넷은 두 꼭짓점 사이의 방향 없는 변이다. 두 끝의 d 가 같은 Wo·Wi 는 원호, 다른 Ww·We 는 직선이 정의서 v0.3 규칙으로 파생된다. 개구부 O1(창 Wi1)·O2(문 D1)는 숙주와 잰 꼭짓점과 s 만 있고, 실 S1 은 기준점(점) 하나다(D-016 A안). 실 윤곽은 원본에 없다. 근거 C1, C4~C7, C9.`,
  panels: [
    { title: '질서: 경로 P1 과 s', width: W, height: H, shapes: [pathLine, ...guides, ...ticks.map((t) => ({ kind: 'dot', at: P(t.p), text: t.s === path.L ? `s ${f2(path.L)}` : `s ${t.s}` })), { kind: 'text', at: P([0, path.r - 3.1]), text: 'P1 (r 21)', size: 's' }, { kind: 'text', at: P(add(pathPoint(2, 2), [0, 0.8])), text: 'd +2', size: 's' }, { kind: 'text', at: P(add(pathPoint(2, -2), [0.9, -0.9])), text: 'd −2', size: 's' }] },
    { title: '원본: 꼭짓점·변·실 기준점', width: W, height: H, shapes: [pathLine,
      ...['Wo', 'Wi', 'Ww', 'We'].map((id) => { const e = E1.edges.find((x) => x.id === id); const A = E1.vertices[e.path[0]], B = E1.vertices[e.path[1]]; const pts = e.geom.type === 'arc' ? arc(e.geom.r, angOf(A), angOf(B), 64) : [A, B]; return { kind: 'polyline', points: PS(pts), role: 'accent', label: id, labelAt: P(e.geom.type === 'arc' ? mul(u(Math.PI / 2 + (id === 'Wo' ? 0.12 : -0.12)), e.geom.r + (id === 'Wo' ? 0.9 : -0.9)) : add(mul(u(angOf(A)), 19.8), id === 'Ww' ? [-1.5, 0] : [1.5, 0])) }; }),
      ...vtx.map((x) => ({ kind: 'dot', at: P(x.p), text: '' })),
      ...vtx.map((x) => { const o = { Vw_out: [[0.6, 0.5], 'start'], Vw_in: [[0.5, -0.6], 'start'], Ve_out: [[-0.4, 0.9], 'end'], Ve_in: [[-0.5, -0.6], 'end'] }[x.id]; return { kind: 'text', at: P(add(x.p, o[0])), text: x.id, size: 's', anchor: o[1] }; }),
      { kind: 'dot', at: P(seed), text: 'S1 기준점' },
      { kind: 'polyline', points: PS(arc(rW, thA, thB, 8)), role: 'opening', label: 'O1', labelAt: P(mul(u(thMid - 0.08), rW + 1.0)) },
      { kind: 'polyline', points: PS([onEnd(thW, true, doorR[0], 0), onEnd(thW, true, doorR[1], 0)]), role: 'opening', label: 'O2', labelAt: P(add(onEnd(thW, true, 21, 0), [1.4, 0.4])) },
    ] },
  ],
};

// 그림 2: DCEL — half-edge(원호 화살표)와 face, 변형 E2
function halfArrows(R, inset = 0.45) {
  const S = [];
  for (const hh of R.HE.H) {
    const A = R.P.V[hh.origin], g = hh.geom;
    let pts;
    if (g.type === 'line') { const d = sub(g.b, A), L = Math.hypot(...d), t = mul(d, 1 / L), n = [-t[1], t[0]]; pts = [add(add(A, mul(t, 0.5)), mul(n, inset)), add(sub(g.b, mul(t, 0.5)), mul(n, inset))]; }
    else { const rr = g.r - Math.sign(g.phi) * inset, a0 = angOf(sub(A, g.c)), trim = 0.6 / g.r * Math.sign(g.phi); pts = arc(rr, a0 + trim, a0 + g.phi - trim, 40); }
    S.push({ kind: 'arrow', points: PS(pts), role: 'note' });
  }
  return S;
}
const ghostWalls = (R) => R.P.pieces.map((p) => ({ kind: 'polyline', points: PS(sample(p.geom, R.P.V[p.a])), role: 'ghost' }));
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 2. DCEL 계산(dcel-arc.mjs). (a) E1: 벽 넷이 변 넷, half-edge 여덟이 된다. 화살표 하나가 half-edge 하나이고 화살표의 왼쪽이 그 face 다. 원호 변의 half-edge 는 원호 그대로 돈다. 반시계 순환 하나가 유계 face F1 이고 기준점이 들어 있어 S1 이 붙는다. 시계 순환은 바깥 face F0(외부)다. 꼭짓점에서 다음 half-edge 를 고를 때 현이 아니라 접선 방향으로 정렬했다(검사 K9: 현과 접선이 다른 half-edge ${R1.summary.chordVsTangent}개). (b) 변형 E2: 칸막이 Wp 의 두 끝이 원호 위에 놓여 Wo·Wi 를 각각 두 조각으로 나눈다(호를 각도에서 나눔). face 가 둘이 되고 쪼개기 액션이 준 기준점 둘이 S1a·S1b 를 붙인다. 인접은 변마다 두 half-edge 의 face 쌍이다. 근거 C5, C8, C9, C10.`,
  panels: [
    { title: 'E1: half-edge 8, face 1', width: W, height: H, shapes: [{ kind: 'polygon', points: PS(axisPts(R1, fS1)), role: 'space', label: 'F1 = S1', labelAt: P(seed) }, ...ghostWalls(R1), ...halfArrows(R1), ...vtx.map((x) => ({ kind: 'dot', at: P(x.p), text: '' })), { kind: 'text', at: P([0, 24.3]), text: 'F0 외부', size: 's' }] },
    { title: 'E2: 칸막이 Wp 로 나눔', width: W, height: H, shapes: [
      ...R2.FF.F.map((f) => ({ kind: 'polygon', points: PS(axisPts(R2, f)), role: f.space === 'S1a' ? 'zone' : 'space', label: f.space, labelAt: P(pathPoint(plan.variants[0].spaces.find((s) => s.id === f.space).at.s, 0)) })),
      ...ghostWalls(R2), ...halfArrows(R2),
      { kind: 'polyline', points: PS([pathPoint(sP, -2), pathPoint(sP, 2)]), role: 'accent', label: 'Wp', labelAt: P(add(pathPoint(sP, 0), [0.9, 0.9])) },
      { kind: 'dot', at: P(pathPoint(sP, -2)), text: '' }, { kind: 'dot', at: P(pathPoint(sP, 2)), text: '' }] },
  ],
};

// 그림 3: 면적 대조 — 축 face / 안목 / 다각형 근사
const A1 = [{ kind: 'polygon', points: PS(axisPts(R1, fS1)), role: 'zone', label: `축 face ${f2(axis1)}㎡`, labelAt: P(add(seed, [0, 0.6])) }, ...ghostWalls(R1)];
const A2 = [{ kind: 'polygon', points: PS(axisPts(R1, fS1)), role: 'ghost' }, { kind: 'polygon', points: PS(netPts(R1, 'S1')), role: 'zone', label: `안목 ${f2(net1)}㎡`, labelAt: P(add(seed, [0, 0.6])) }, ...pocheE1().map((s) => ({ ...s, role: 'beyond' }))];
const n4 = fS1.outer.ids.flatMap((id) => {
  const hh = R1.HE.byId[id], A = R1.P.V[hh.origin], g = hh.geom;
  if (g.type === 'line') return [A];
  const a0 = angOf(sub(A, g.c));
  return [0, 1, 2, 3].map((k) => add(g.c, mul(u(a0 + (g.phi * k) / 4), g.r)));
});
const a4 = approx.find((x) => x.n === 4).a;
const A3 = [{ kind: 'polygon', points: PS(axisPts(R1, fS1)), role: 'ghost' }, { kind: 'polygon', points: PS(n4), role: 'zone', label: `n = 4: ${f2(a4)}㎡`, labelAt: P(add(seed, [0, 0.6])) }, ...n4.map((p) => ({ kind: 'dot', at: P(p), text: '' }))];
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true,
  caption: `그림 3. 면적 대조(확인 방법 1). (a) 축 face: DCEL 이 원호 half-edge 마다 ½[cross(c, b−a) + r²φ] 를 더해 얻은 ${f4(axis1)}㎡ 가, 경계와 따로 원호 띠 공식 ½Δθ(R²−r²)(Δθ = 80°, R ${rOut}, r ${rIn})으로 계산한 ${f4(tr1.axis)}㎡ 와 같다. (b) 안목: half-edge 를 벽 면까지 옮겨 이웃(선–원 교점)에서 자른 영역 ${f4(net1)}㎡ 가, 원호 띠(r ${rIn + h} ~ ${rOut - h})에서 끝벽 옆면과 방사선 사이 띠 둘을 뺀 기하 정답 ${f4(tr1.net)}㎡ 와 같다. (c) 원호를 4등분 현으로 근사하면 ${f2(a4)}㎡(−${(relErr(a4, tr1.axis) * 100).toFixed(2)}%)로 분할 수에 따라 값이 달라진다(표 3, G31). 근거 C10, C14.`,
  panels: [
    { title: '축 face = 원호 띠', width: W, height: H, shapes: A1 },
    { title: '안목 영역', width: W, height: H, shapes: A2 },
    { title: '다각형 근사 n = 4', width: W, height: H, shapes: A3 },
  ],
};

// 그림 3: 완성 평면 + 단면 X–X
const xCut = [mul(u(Math.PI / 2), rIn - 1.5), mul(u(Math.PI / 2), rOut + 1.5)];
const planShapes = [
  { kind: 'polygon', points: PS(netPts(R1, 'S1')), role: 'space', label: `S1 곡선 실  안목 ${f2(net1)}㎡`, labelAt: P(add(seed, [0, -0.2])) },
  pathLine, ...pocheE1(), ...windowShapes(), ...doorShapes(),
  { kind: 'polyline', points: PS([xCut[0], mul(u(Math.PI / 2), rIn - 0.4)]), role: 'accent' }, { kind: 'polyline', points: PS([mul(u(Math.PI / 2), rOut + 0.4), xCut[1]]), role: 'accent' },
  { kind: 'text', at: P(add(xCut[0], [0.5, -0.3])), text: 'X', size: 's' }, { kind: 'text', at: P(add(xCut[1], [0.5, 0.3])), text: 'X', size: 's' },
  { kind: 'arrow', points: PS([add(xCut[1], [0, 0.0]), add(xCut[1], [-1.4, 0])]), role: 'note' },
  { kind: 'text', at: P(mul(u(thMid - 0.09), rW + 0.9)), text: 'Wi1', size: 's' },
  { kind: 'text', at: P(add(onEnd(thW, true, 21, -h), [-1.4, -0.8])), text: 'D1', size: 's' },
];
// 단면: 가로 = 절단선 위 반지름 r(17 기준), 세로 = z
const SX = (r, z) => [r2(r - (rIn - 2.6)), r2(z + 0.8)];
const box = (r0, r1, z0, z1, role) => ({ kind: 'polygon', points: [SX(r0, z0), SX(r1, z0), SX(r1, z1), SX(r0, z1)], role });
const zL2 = plan.orders.find((o) => o.id === 'L2').params.elevation.v, tS = pv('SL2', 'thickness');
const sill = pv('O1', 'sill'), head = sill + pv('O1', 'height');
const secShapes = [
  box(rIn - h, rOut + h, -tS, 0, 'cut'), box(rIn - h, rOut + h, zL2 - tS, zL2, 'cut'),
  box(rIn - h, rIn + h, 0, zL2 - tS, 'cut'), box(rOut - h, rOut + h, 0, sill, 'cut'), box(rOut - h, rOut + h, head, zL2 - tS, 'cut'),
  { kind: 'polyline', points: [SX(pFrame, sill), SX(pFrame, head)], role: 'opening' },
  box(pFrame - fd / 2, pFrame + fd / 2, sill, sill + 0.05, 'beyond'), box(pFrame - fd / 2, pFrame + fd / 2, head - 0.05, head, 'beyond'),
  { kind: 'polyline', points: [SX(rIn - 1.6, 0), SX(rOut + 1.6, 0)], role: 'axis', label: 'L1 ±0.00', labelAt: SX(rIn - 1.2, -0.3) },
  { kind: 'polyline', points: [SX(rIn - 1.6, zL2), SX(rOut + 1.6, zL2)], role: 'axis', label: 'L2 +4.00', labelAt: SX(rIn - 1.2, zL2 + 0.3) },
  { kind: 'polyline', points: [SX(path.r, -0.5), SX(path.r, zL2 + 0.5)], role: 'axis' },
  { kind: 'text', at: SX(path.r, 2.6), text: 'S1', size: 's' },
  { kind: 'dim', points: [SX(rIn + h, 3.0), SX(rOut - h, 3.0)], offset: 0, text: f2(rOut - rIn - T) },
  { kind: 'text', at: SX(rOut + 1.1, 1.5), text: 'Wi1', size: 's' },
];
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true,
  caption: `그림 4. 완성 평면(절단 높이 1.2, 임시 G1). 같은 재료군 벽 넷은 접합에서 한 윤곽으로 합쳤고(ADR-0017), 문 O2·창 O1 자리에서 끊긴다. 옅은 영역이 DCEL 이 half-edge 를 반두께 옮겨 자른 안목 영역이고, 네 변 가운데 둘이 원호다. 실 윤곽이 곡선 벽을 따라간다. 창 Wi1 은 축(r ${rW}) 위 두 잼 점을 잇는 평평한 판(현)이고, 문 D1 은 피난 깊이 규칙대로 외부로 민다(H-39-4). X–X 는 θ = 90° 의 방사선이다(임시, G13). 근거 C5, C6, C11.`,
  width: W, height: H, shapes: planShapes,
};
const F5 = {
  id: 'F5', view: 'section', units: 'm',
  caption: `그림 5. 단면 X–X(서쪽을 봄). 가로는 원점에서 절단선을 따라 잰 거리다. 벽 위끝은 지붕판 SL2 아랫면(ADR-0018), 판 끝은 외벽 구조체 바깥 면(ADR-0021)으로 정의서 칸만으로 정해졌다. 바깥 곡선 벽의 창 자리에서 평평한 판은 벽 축보다 ${(sag * 1000).toFixed(0)}mm 안에 선다(시위). 너머로는 바깥 곡선 벽 Wo 의 안쪽 면이 시야를 다 막아, 서쪽 끝벽과 문 D1 은 보이지 않는다(그리지 않음, G13). 근거 C12, C13.`,
  width: 10.4, height: 5.6, shapes: secShapes,
};
// 그림 5: 곡선 벽 위 평평한 창, 잼 두 읽기, L 접합 — 확대(국소 좌표: 창 가운데를 원점, y = 반지름 방향)
const K = 1, KR = 5; // 접선 방향은 그대로, 반지름 방향은 5배 과장(캡션에 적음)
const loc = (p, th0, r0) => { const d = sub(p, mul(u(th0), r0)), t = [-Math.sin(th0), Math.cos(th0)].map((x) => -x), n = u(th0); return [r2((d[0] * t[0] + d[1] * t[1]) * K + 1.8), r2((d[0] * n[0] + d[1] * n[1]) * KR + 1.0)]; };
const L5 = (pts) => pts.map((p) => loc(p, thMid, rW));
const wallBand = (t0, t1) => ({ kind: 'polygon', points: L5([...arc(rW + h, t0, t1, 24), ...arc(rW - h, t1, t0, 24)]), role: 'cut' });
const ext = 0.45 / rW;
const pa = mul(u(thA), rW), pb = mul(u(thB), rW);
const parA = (r) => add(mul(u(thMid), Math.sqrt(r * r - (chord / 2) ** 2)), mul([-Math.sin(thMid), Math.cos(thMid)], chord / 2));
const parB = (r) => add(mul(u(thMid), Math.sqrt(r * r - (chord / 2) ** 2)), mul([Math.sin(thMid), -Math.cos(thMid)], chord / 2));
const panelWin = (radial) => [
  wallBand(thA + ext, radial ? thA : angOf(parA(rW))), wallBand(radial ? thB : angOf(parB(rW)), thB - ext),
  { kind: 'polyline', points: L5(arc(rW, thA + ext, thB - ext, 48)), role: 'axis' },
  { kind: 'polyline', points: L5([pa, pb]), role: 'accent', label: '평평한 판(현)', labelAt: loc(mul(u(thMid), rW - 0.16), thMid, rW) },
  { kind: 'polygon', points: L5([add(pa, mul(u(thMid), fd / 2)), add(pb, mul(u(thMid), fd / 2)), sub(pb, mul(u(thMid), fd / 2)), sub(pa, mul(u(thMid), fd / 2))]), role: 'opening' },
  ...(radial ? [] : [{ kind: 'polyline', points: L5(arc(rW + h, thA, angOf(parA(rW)), 6)), role: 'ghost' }]),
  { kind: 'text', at: loc(mul(u(thMid), rW + 0.16), thMid, rW), text: radial ? `안 ${f3(radialIn)} / 밖 ${f3(radialOut)}` : `안 ${f3(parIn)} / 밖 ${f3(parOut)}`, size: 's' },
];
const jointPanel = (beta) => {
  const b = beta * RAD, V = [0, 0], dir = [Math.sin(b), Math.cos(b)], n = [Math.cos(b), -Math.sin(b)];
  const c = [0, -rW]; // 곡선 벽 중심(국소)
  const band = { kind: 'polygon', points: [...arc(rW + h, Math.PI / 2 + 0.06, Math.PI / 2 - 0.06, 24).map((p) => add(p, c)), ...arc(rW - h, Math.PI / 2 - 0.06, Math.PI / 2 + 0.06, 24).map((p) => add(p, c))].map(([x, y]) => [r2(x * 4 + 2.4), r2(y * 4 + 2.2)]), role: 'cut' };
  const E = add(V, mul(dir, h));
  const back = sub(V, mul(dir, 0.3));
  const wall = [add(back, mul(n, h)), add(E, mul(n, h)), sub(E, mul(n, h)), sub(back, mul(n, h))];
  const S4 = (pts) => pts.map(([x, y]) => [r2(x * 4 + 2.4), r2(y * 4 + 2.2)]);
  return [band, { kind: 'polygon', points: S4(wall), role: 'zone' }, { kind: 'polyline', points: S4([sub(V, mul(dir, 0.5)), add(V, mul(dir, 0.25))]), role: 'axis' }, { kind: 'text', at: [2.4, 0.45], text: `β ${beta}°: ${(jointOvershoot(beta).over * 1000).toFixed(1)}mm / ${(jointOvershoot(beta).under * 1000).toFixed(1)}mm`, size: 's' }];
};
const F6 = {
  id: 'F6', view: 'diagram', units: 'm', wide: true,
  caption: `그림 6. 곡선 벽 위 평평한 창(확대, 반지름 방향 5배 과장). (a) 방사 잼: 잼을 벽에 직교(반지름 방향)로 자르고 폭 ${wW} 을 축 호 길이로 읽으면, 벽 안쪽 면 폭 ${f3(radialIn)}·바깥 면 폭 ${f3(radialOut)} 으로 면마다 다르다. (b) 평행 잼: 정의서의 '벽에 직교인 상자'를 창 가운데 법선 방향으로 읽으면 잼이 방사선에서 ${jambTilt.toFixed(2)}° 기울고, 두 면의 폭이 거의 현 ${f3(chord)} 로 같다. 어느 쪽이든 평평한 판(파란 선)은 축(일점쇄선)보다 시위 ${(sag * 1000).toFixed(1)}mm 안에 서고, 틀(깊이 ${fd}, 가는 상자)은 벽 두께 안에 든다(K7). 이 벽에서 평평한 판이 두께 안에 드는 최대 폭은 판을 축에 걸칠 때 ${f2(wMaxCentered)}m, 가장 유리하게 놓을 때 ${f2(wMaxBest)}m 다. 근거 C6, C18, C20.`,
  panels: [
    { title: '방사 잼', width: 3.6, height: 2.0, shapes: panelWin(true) },
    { title: '평행 잼', width: 3.6, height: 2.0, shapes: panelWin(false) },
  ],
};
const F7 = {
  id: 'F7', view: 'diagram', units: 'm', wide: true,
  caption: `그림 7. 곡선–직선 L 접합(4배 확대). 끝벽(파란 영역)을 곡선 벽 축 너머 반두께까지 늘려 직선으로 자르는 규칙(ADR-0017 결정 3)을 끝벽 기울기 β 별로 본 것. 숫자는 끝 모서리 두 점이 곡선 벽 바깥 면에서 벗어난 거리(+ 튀어나옴, − 모자람)다. 끝벽이 방사(β 0°)면 ${(joints[0].over * 1000).toFixed(1)}mm 로 허용 오차 1mm 안이지만, 기울면 수십 mm 로 커진다(G32). 근거 C11, C27.`,
  panels: [
    { title: 'β 0°', width: 4.8, height: 4.2, shapes: jointPanel(0) },
    { title: 'β 15°', width: 4.8, height: 4.2, shapes: jointPanel(15) },
    { title: 'β 30°', width: 4.8, height: 4.2, shapes: jointPanel(30) },
  ],
};

// 그림 8: 빈칸 표시
const markAt = {
  G28: mul(u(thMid + 0.25), rIn - 1.0), G29: mul(u(thA + 0.02), rOut + 0.9), G30: mul(u(thB - 0.03), rOut + 0.9),
  G31: add(seed, [0, -1.0]), G32: mul(u(thE - 0.02), rOut + 0.6), G25: add(seed, [3.5, 0.3]), G21: pathPoint(3, 0), G13: add(xCut[0], [0.9, 0.2]), G1: add(onEnd(thW, true, 21, 0), [2.2, -1.2]),
};
const F8 = {
  id: 'F8', view: 'plan', units: 'm', wide: true,
  caption: `그림 8. 빈칸 표시. 파란 글자가 이번에 새로 연 빈칸 ${newG.length}개(${newG.map((g) => g.id).join('·')}), 검은 글자가 다시 만난 빈칸 ${againG.length}개(${againG.map((g) => g.id).join('·')})다. 원본 칸이 모자란 첫 자리는 원호 표기(G28)가 아니라 개구부와 창(G29·G30)이었다: 이 장면의 곡선 벽은 v0.3 의 '경로 위 벽' 규칙으로 원호가 파생되어 DSL 에 그대로 옮겨졌다. 장부는 표 4, 근거 C4~C7.`,
  width: W, height: H,
  shapes: [{ kind: 'polygon', points: PS(netPts(R1, 'S1')), role: 'space' }, ...pocheE1().map((s) => ({ ...s, role: 'beyond' })), ...windowShapes('accent'), pathLine,
    ...plan.gaps.map((g) => ({ kind: 'text', at: P(markAt[g.id]), text: g.id, size: 's', role: g.again ? undefined : 'accent' }))],
};

// ---------- 표 ----------
const tableArea = {
  caption: '표 2. 면적 대조(m²). DCEL 은 dcel-arc.mjs 가 half-edge 기하(선·원호)로 계산한 값, 기하 정답은 경계와 따로 원호 띠 공식으로 계산한 값이다(calc.mjs truthArea). E2 는 칸막이 Wp(s = 12)로 나눈 변형',
  head: ['실', '축 면적 DCEL', '축 면적 정답', '안목 DCEL', '안목 정답', '차이'],
  rows: [
    ['E1 S1', f4(axis1), f4(tr1.axis), f4(net1), f4(tr1.net), (Math.max(Math.abs(axis1 - tr1.axis), Math.abs(net1 - tr1.net))).toExponential(1)],
    ...['S1a', 'S1b'].map((s) => [`E2 ${s}`, f4(faceOf(R2, s).outer.area), f4(truth.E2[s].axis), f4(R2.net[s].area), f4(truth.E2[s].net), Math.max(Math.abs(faceOf(R2, s).outer.area - truth.E2[s].axis), Math.abs(R2.net[s].area - truth.E2[s].net)).toExponential(1)]),
  ],
};
const tableApprox = {
  caption: '표 3. 원호를 n 등분 현으로 근사한 S1 축 면적(G31). 오차는 기하 정답 대비. 한 등분의 시위(현 높이)는 바깥 원호(r 23) 기준',
  head: ['n', '근사 면적', '오차', '시위(mm)'],
  rows: approx.map(({ n, a }) => [String(n), f3(a), `${(relErr(a, tr1.axis) * 100).toFixed(3)}%`, (rOut * (1 - Math.cos(80 * RAD / n / 2)) * 1000).toFixed(1)]),
};
const tableAdj = {
  caption: '표 1. 인접과 통행(DCEL 계산, K4·K5·K8). 경유는 그 쌍의 경계 변과 개구부, 여는 쪽은 피난 깊이(외부 0, 문 하나마다 +1)가 줄어드는 쪽',
  head: ['장면', '쌍', '경유', '통행/보임', '문 여는 쪽'],
  rows: [[R1, sw1, 'E1'], [R2, sw2, 'E2']].flatMap(([R, sw, nm]) => R.adj.pairs.map((p) => [nm, `${p.a}–${p.b}`, p.via.join('·'), p.passable ? `통행 ${p.through}` : p.visible ? `보임 ${p.visible}` : '-', p.through ? `${p.through} → ${sw.find((s) => s.door === p.through).toward}` : '-'])),
};
const gapsTable = {
  caption: `표 4. 빈칸 장부(전역 번호, runbook 4절). 새 빈칸 ${newG.length}개, 다시 만난 빈칸 ${againG.length}개. 무리(cls)가 곧 다음 처리처이고, 모양은 그 빈칸이 그림의 모양을 바꾸는가`,
  head: ['ID', '새/다시', '무리', '모양', '빈칸', '이번 임시 값', '선택지'],
  rows: [...newG, ...againG].map((g) => [g.id, g.again ? '다시' : '새', g.cls, g.shape ? '예' : '아니오', g.title, g.temp, g.options.join(' / ')]),
};
const tableMetrics = {
  caption: '표 5. 지표를 앞 시험(#34 T1)과 나란히. 표시 칸 = plan.json 에서 gap·temp·hyp 가 달린 값의 수(figures.mjs 가 셈)',
  head: ['지표', '#34 T1 곡선 경로', '#40 T2 곡선 벽'],
  rows: [
    ['요소 수', String(prev.elements), String(plan.metrics.elements)],
    ['gap 칸', String(prev.gap_cells), String(gapCells)], ['temp 칸', String(prev.temp_cells), String(tempCells)], ['hyp 칸', String(prev.hyp_cells), String(hypCells)],
    ['새 빈칸', String(prev.new_gaps), String(newG.length)], ['다시 만난 빈칸', String(prev.again_gaps), String(againG.length)], ['모양을 바꾸는 빈칸', String(prev.shape_gaps), String(plan.metrics.shape_gaps)],
    ['DSL 견본 줄: 옮김/일부/못 옮김', `${prev.dsl['옮김'] || 0}/${prev.dsl['일부'] || 0}/${prev.dsl['못 옮김'] || 0}`, `${dsl['옮김'] || 0}/${dsl['일부'] || 0}/${dsl['못 옮김'] || 0}`],
    ['검사 통과', '-', plan.metrics.checks_pass],
  ],
};
const tableDsl = {
  caption: '표 6. DSL 견본 줄 점검(dsl_check). 견본 표기는 이 시험이 쓴 것이고 DSL 결정이 아니다',
  head: ['견본 줄', '옮긴 자리', '상태', '빈칸'],
  rows: plan.dsl_check.map((x) => [x.line, x.data, x.status, x.gap || '-']),
};
const tableChecks = {
  caption: '표 7. 검사(plan.json checks, figures.mjs 가 계산)',
  head: ['검사', '기대', '결과', '통과'],
  rows: checks.map((c) => [c.name, c.expected, c.got, c.pass ? '통과' : '실패']),
};
const tableWindow = {
  caption: `표 8. 곡선 벽 위 창 O1(축 r ${rW}, 두께 ${T}, 폭 ${wW})의 두 읽기(G29·G30)`,
  head: ['읽기', '안쪽 면 폭', '바깥 면 폭', '잼 기울기', '판'],
  rows: [
    ['a) 방사 잼, 폭 = 축 호', f3(radialIn), f3(radialOut), '0°(방사)', `평평한 판 현 ${f3(chord)}, 시위 ${(sag * 1000).toFixed(1)}mm`],
    ['b) 평행 잼(상자), 폭 = 축 현', f3(parIn), f3(parOut), `${jambTilt.toFixed(2)}°`, '같음'],
    ['평평한 판 최대 폭', `축에 걸칠 때 ${f2(wMaxCentered)}`, `가장 유리할 때 ${f2(wMaxBest)}`, '-', `틀 깊이 ${fd} 가 벽 면 안에`],
  ],
};

// ---------- data.json ----------
const vals = {
  L: f2(path.L), axis1: f4(axis1), truthAxis: f4(tr1.axis), net1: f4(net1), truthNet: f4(tr1.net), net1r: f2(net1), axis1r: f2(axis1),
  n1: f2(approx[0].a), n1e: (relErr(approx[0].a, tr1.axis) * 100).toFixed(1), n4: f2(a4), n4e: (relErr(a4, tr1.axis) * 100).toFixed(2), n16e: (relErr(approx[4].a, tr1.axis) * 100).toFixed(3),
  chord: f3(chord), sag: (sag * 1000).toFixed(1), radialIn: f3(radialIn), radialOut: f3(radialOut), parIn: f3(parIn), parOut: f3(parOut), tilt: jambTilt.toFixed(2),
  wMaxC: f2(wMaxCentered), wMaxB: f2(wMaxBest), j0: (joints[0].over * 1000).toFixed(1), j30: (joints[2].over * 1000).toFixed(1), j30u: Math.abs(joints[2].under * 1000).toFixed(1),
  newN: newG.length, againN: againG.length, newIds: newG.map((g) => g.id).join('·'), againIds: againG.map((g) => g.id).join('·'),
  checksPass: plan.metrics.checks_pass, gapCells, tempCells, hypCells, prevGap: prev.gap_cells, chordTan: R1.summary.chordVsTangent,
  s1a: f2(faceOf(R2, 'S1a').outer.area), s1b: f2(faceOf(R2, 'S1b').outer.area),
};
const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in vals)) throw new Error(`값 없음: ${k}`); return String(vals[k]); });
const deep = (x) => (typeof x === 'string' ? fill(x) : Array.isArray(x) ? x.map(deep) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deep(v)])) : x);
const art = deep(JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8')));
const tables = { area: tableArea, approx: tableApprox, adj: tableAdj, gaps: gapsTable, metrics: tableMetrics, dsl: tableDsl, checks: tableChecks, window: tableWindow };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : b));
const data = { ...art, figures: [F1, F2, F3, F4, F5, F6, F7, F8] };
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? 'ok' : 'XX'} ${c.name}: ${c.got}`).join('\n'));
console.log(JSON.stringify(vals));
