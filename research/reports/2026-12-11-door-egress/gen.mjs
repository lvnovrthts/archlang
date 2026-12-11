#!/usr/bin/env node
// #42 보고서 생성: article.json(글·근거·출처) + 이 스크립트가 계산한 도판 → data.json.
// 평면 도판(F2~F4)은 #29 plan.json 과 egress.mjs 의 계산에서 나온다. 손으로 좌표를 고치지 않는다.
// 사용법: node research/reports/2026-12-11-door-egress/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-11-door-egress
import { readFileSync, writeFileSync } from 'node:fs';
import { fromPlan, egress, depths, at, wallFrame, OUT } from './egress.mjs';

const here = (p) => new URL(p, import.meta.url);
const article = JSON.parse(readFileSync(here('./article.json'), 'utf8'));
const plan = JSON.parse(readFileSync(here('../2026-12-09-two-room-plan-section/plan.json'), 'utf8'));
const r3 = (x) => Math.round(x * 1000) / 1000;
const P = (p) => p.map(r3);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1]));

// ---- 평면 그리기 ----
// 벽: 개구부 자리를 비운 조각 polygon(cut). 끝은 반두께만큼 늘려 모서리를 닫는다(ext=false 면 늘리지 않음).
function wallShapes(m, off) {
  const out = [];
  for (const w of m.walls) {
    const L = Math.hypot(...sub(w.path[1], w.path[0]));
    const e = w.ext === false ? 0 : w.t / 2;
    const gaps = m.openings.filter((o) => o.host === w.id).map((o) => [o.s, o.s + o.w]).sort((a, b) => a[0] - b[0]);
    let s0 = -e;
    for (const [g0, g1] of [...gaps, [L + e, L + e]]) {
      if (g0 - s0 > 1e-6) out.push({ kind: 'polygon', role: 'cut', points: [at(w, s0, -w.t / 2), at(w, g0, -w.t / 2), at(w, g0, w.t / 2), at(w, s0, w.t / 2)].map((p) => P(add(p, off))) });
      s0 = g1;
    }
  }
  return out;
}
// 여닫이 문: side(+1 = 경로 왼쪽 면 쪽으로 연다), hand 왼쪽(여는 쪽을 바라볼 때 경첩이 왼쪽, IFC SINGLE_SWING_LEFT 꼴)
function doorShapes(w, o, side, off, role = 'opening', label) {
  const { n } = wallFrame(w);
  const f = mul(n, side);
  const leftOfF = [-f[1], f[0]];
  const J0 = at(w, o.s), J1 = at(w, o.s + o.w), mid = at(w, o.s + o.w / 2);
  const [hj, kj] = dot(sub(J0, mid), leftOfF) > 0 ? [J0, J1] : [J1, J0];
  const H = add(hj, mul(f, w.t / 2)), K = add(kj, mul(f, w.t / 2));
  const Pt = add(H, mul(f, o.w));
  const e = unit(sub(K, H));
  const leaf = [H, Pt, add(Pt, mul(e, 0.05)), add(H, mul(e, 0.05))];
  const a0 = Math.atan2(f[1], f[0]), a1 = Math.atan2(e[1], e[0]);
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const arc = Array.from({ length: 13 }, (_, i) => add(H, mul([Math.cos(a0 + (da * i) / 12), Math.sin(a0 + (da * i) / 12)], o.w)));
  const sh = [
    { kind: 'polygon', role, points: leaf.map((p) => P(add(p, off))) },
    { kind: 'polyline', role: role === 'accent' ? 'accent' : 'opening', points: arc.map((p) => P(add(p, off))) },
  ];
  if (label) sh[0].label = label, sh[0].labelAt = P(add(add(H, mul(f, o.w + 0.35)), off));
  return sh;
}
function windowShapes(w, o, off) {
  return [-0.03, 0.03].map((d) => ({ kind: 'polyline', role: 'opening', points: [at(w, o.s, d), at(w, o.s + o.w, d)].map((p) => P(add(p, off))) }));
}
function planShapes(m, off, { sides = {}, roles = {}, labels = {}, names = {}, nameAt = {} } = {}) {
  const sh = [];
  for (const s of m.spaces) sh.push({ kind: 'polygon', role: 'space', points: s.outline.map((p) => P(add(p, off))), label: names[s.id] ?? s.id, ...(nameAt[s.id] ? { labelAt: nameAt[s.id] } : {}) });
  sh.push(...wallShapes(m, off));
  for (const c of m.columns || []) {
    const h = c.b / 2;
    sh.push({ kind: 'polygon', role: 'cut', points: [[-h, -h], [h, -h], [h, h], [-h, h]].map((d) => P(add(add(c.at, d), off))) });
  }
  for (const o of m.openings) {
    const w = m.walls.find((x) => x.id === o.host);
    if (o.kind === 'window') sh.push(...windowShapes(w, o, off));
    if (o.kind === 'door' && sides[o.door] != null) sh.push(...doorShapes(w, o, sides[o.door], off, roles[o.door] ?? 'opening', labels[o.door]));
  }
  return sh;
}
const facingSide = (txt) => (String(txt).includes('왼쪽') ? 1 : -1);

// ---- #29 평면 ----
const M = fromPlan(plan);
const OFF = [1.0, 1.6];
const NAMES = { S1: 'S1 실 1', S2: 'S2 실 2' };
const asDrawn = Object.fromEntries(M.openings.filter((o) => o.kind === 'door').map((o) => [o.door, facingSide(o.facing)]));
const E = egress(M);
const ruled = Object.fromEntries(E.map((e) => [e.id, e.side]));
const D = depths(M);
const check = { D1: E.find((e) => e.id === 'D1'), D2: E.find((e) => e.id === 'D2') };
if (check.D1.openTo !== OUT || check.D2.openTo !== 'S1' || D.S1 !== 1 || D.S2 !== 2) throw new Error('규칙 E 결과가 본문 서술(D1 → 외부, D2 → S1, 깊이 1·2)과 다르다');
if (asDrawn.D1 === ruled.D1 || asDrawn.D2 === ruled.D2) throw new Error('#29 그림과 규칙 결과가 같다: 본문의 "둘 다 뒤집힌다" 서술을 고친다');

// F3: #29 그대로 vs 규칙 E
const doorMid = (id) => { const o = M.openings.find((x) => x.door === id); const w = M.walls.find((x) => x.id === o.host); return at(w, o.s + o.w / 2); };
const egressArrows = E.map((e) => {
  const o = M.openings.find((x) => x.door === e.id), w = M.walls.find((x) => x.id === o.host);
  const { n } = wallFrame(w);
  const toSide = e.side;
  const m = doorMid(e.id);
  return { kind: 'arrow', role: 'accent', points: [P(add(add(m, mul(n, -toSide * 1.3)), OFF)), P(add(add(m, mul(n, toSide * 0.5)), OFF))] };
});
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true,
  caption: '#29 두 실 평면에 피난 방향 규칙을 적용하면 문 두 개가 모두 뒤집힌다. (a) #29 가 그린 대로: D1 은 실 S1 쪽으로(안여닫이), D2 는 통행 깊이가 깊은 S2 쪽으로 연다(정의서 v0.2 작업 가설). (b) 규칙 E 적용: 통행 깊이 외부 0, S1 1, S2 2 에서 문마다 깊이가 작은 쪽으로 열어, D1 은 바깥으로(밖여닫이), D2 는 S1 쪽으로 연다. 파란 화살표가 피난 방향, 파란 문짝이 바뀐 문이다. 두 칸 모두 #29 plan.json 에서 egress.mjs 로 계산해 그렸다 [C20, C27].',
  panels: [
    { title: '#29 그대로 (v0.2)', width: 12.2, height: 8.2, shapes: [...planShapes(M, OFF, { sides: asDrawn, names: NAMES, labels: { D1: 'D1', D2: 'D2' } }), { kind: 'text', at: [6, 0.45], text: '외부', role: 'note' }] },
    { title: '규칙 E: 피난 방향으로 밀어 연다', width: 12.2, height: 8.2, shapes: [
      ...planShapes(M, OFF, { sides: ruled, roles: { D1: 'accent', D2: 'accent' }, names: { S1: 'S1 · d=1', S2: 'S2 · d=2' }, labels: { D1: 'D1', D2: 'D2' } }),
      ...egressArrows,
      { kind: 'text', at: [6, 0.45], text: '외부 · d=0', role: 'note' },
    ] },
  ],
};

// F2: 규칙 E 의 세 단계(위상만, 두께 없음)
const faceLines = (txt) => [
  { kind: 'polygon', role: 'space', points: [[0, 0], [6, 0], [6, 5], [0, 5]].map((p) => P(add(p, OFF))), label: txt.S1 },
  { kind: 'polygon', role: 'space', points: [[6, 0], [10, 0], [10, 5], [6, 5]].map((p) => P(add(p, OFF))), label: txt.S2 },
  { kind: 'polyline', role: 'beyond', points: [[0, 0], [10, 0], [10, 5], [0, 5], [0, 0]].map((p) => P(add(p, OFF))) },
  { kind: 'polyline', role: 'beyond', points: [[6, 0], [6, 5]].map((p) => P(add(p, OFF))) },
];
const doorEdge = (id) => { const o = M.openings.find((x) => x.door === id); const w = M.walls.find((x) => x.id === o.host); return [at(w, o.s), at(w, o.s + o.w)].map((p) => P(add(p, OFF))); };
const F2 = {
  id: 'F2', view: 'diagram', flow: true, wide: true,
  caption: '피난 방향 규칙 E 를 #29 평면의 위상으로 계산하는 세 단계. (a) DCEL 의 face 는 실 S1·S2 와 바깥 face(외부)이고, 문이 채운 변(굵은 파란 선) 둘만 통행 가능하다. 창 O3 은 통행 가능 변이 아니다. (b) 바깥 face 를 0 으로 두고 문 변을 건너며 통행 깊이 d 를 센다. (c) 문마다 d 가 큰 face 에서 작은 face 로 건너는 쪽이 피난 방향이고, 문은 그 방향으로 밀려 열린다(여는 쪽 = d 가 작은 face). #38 DCEL 의 twin face 와 통행 가능 판정을 그대로 쓴다 [C21, C24, C25].',
  panels: [
    { title: 'face 와 문 변', width: 12.2, height: 8.2, shapes: [...faceLines({ S1: 'S1', S2: 'S2' }), { kind: 'polyline', role: 'accent', points: doorEdge('D1'), label: 'D1', labelAt: P(add(doorMid('D1'), [OFF[0], OFF[1] - 0.55])) }, { kind: 'polyline', role: 'accent', points: doorEdge('D2'), label: 'D2', labelAt: P(add(doorMid('D2'), [OFF[0] + 0.6, OFF[1]])) }, { kind: 'text', at: [6, 0.45], text: '바깥 face', role: 'note' }] },
    { title: '통행 깊이 d', width: 12.2, height: 8.2, shapes: [...faceLines({ S1: 'd=1', S2: 'd=2' }), { kind: 'polyline', role: 'accent', points: doorEdge('D1') }, { kind: 'polyline', role: 'accent', points: doorEdge('D2') }, { kind: 'text', at: [6, 0.45], text: '외부 d=0', role: 'note' }] },
    { title: '피난 방향 = 여는 쪽', width: 12.2, height: 8.2, shapes: [...faceLines({ S1: 'S1', S2: 'S2' }), { kind: 'polyline', role: 'accent', points: doorEdge('D1') }, { kind: 'polyline', role: 'accent', points: doorEdge('D2') }, ...egressArrows, { kind: 'text', at: [6, 0.45], text: '외부', role: 'note' }] },
  ],
};

// F4: 경계 사례 두 가지
// (a) 동률: S2 에 바깥 문 D3 를 더하면 S1·S2 깊이가 같아 D2 는 정해지지 않는다
const M2 = JSON.parse(JSON.stringify(M));
M2.openings.push({ id: 'O4', host: 'W2', s: 3.6, w: 0.9, kind: 'door', door: 'D3' });
const E2 = egress(M2);
const e2 = Object.fromEntries(E2.map((e) => [e.id, e]));
if (e2.D2.openTo !== null || e2.D3.openTo !== OUT) throw new Error('F4 (a) 동률 사례 계산이 본문과 다르다');
const sidesA = { D1: e2.D1.side, D3: e2.D3.side };
const d2 = M2.openings.find((o) => o.door === 'D2'), wW5 = M2.walls.find((w) => w.id === 'W5');
// (b) 상층 복도형: 실 셋 → 복도 → 피난계단실. 목표 face = 계단실(층 사이 피난)
const C = {
  walls: [
    { id: 'Wn', path: [[0, 6], [9, 6]], t: 0.2 }, { id: 'Ws', path: [[9, 1.4], [0, 1.4]], t: 0.2 },
    { id: 'Ww', path: [[0, 1.4], [0, 6]], t: 0.2 }, { id: 'Wc', path: [[0, 3.0], [9, 3.0]], t: 0.2, ext: false },
    { id: 'Wr1', path: [[3, 3], [3, 6]], t: 0.2, ext: false }, { id: 'Wr2', path: [[6, 3], [6, 6]], t: 0.2, ext: false },
    { id: 'Wst', path: [[9, 0.6], [9, 6.6]], t: 0.2 }, { id: 'Wsn', path: [[9, 6.6], [11.6, 6.6]], t: 0.2 },
    { id: 'Wse', path: [[11.6, 6.6], [11.6, 0.6]], t: 0.2 }, { id: 'Wss', path: [[11.6, 0.6], [9, 0.6]], t: 0.2 },
  ],
  openings: [
    { id: 'Oa', host: 'Wc', s: 1.8, w: 0.9, kind: 'door', door: 'Da' },
    { id: 'Ob', host: 'Wc', s: 4.8, w: 0.9, kind: 'door', door: 'Db' },
    { id: 'Oc', host: 'Wc', s: 7.8, w: 0.9, kind: 'door', door: 'Dc' },
    { id: 'Od', host: 'Wst', s: 1.2, w: 0.9, kind: 'door', door: 'Ds' },
  ],
  spaces: [
    { id: 'R1', outline: [[0, 3], [3, 3], [3, 6], [0, 6]] }, { id: 'R2', outline: [[3, 3], [6, 3], [6, 6], [3, 6]] },
    { id: 'R3', outline: [[6, 3], [9, 3], [9, 6], [6, 6]] }, { id: '복도', outline: [[0, 1.4], [9, 1.4], [9, 3], [0, 3]] },
    { id: '계단실', outline: [[9, 0.6], [11.6, 0.6], [11.6, 6.6], [9, 6.6]] },
  ],
};
const EC = egress(C, ['계단실']);
const ec = Object.fromEntries(EC.map((e) => [e.id, e]));
if (['Da', 'Db', 'Dc'].some((k) => ec[k].openTo !== '복도') || ec.Ds.openTo !== '계단실') throw new Error('F4 (b) 복도형 계산이 본문과 다르다');
const OFF2 = [0.3, 0.2];
const treads = Array.from({ length: 8 }, (_, i) => ({ kind: 'polyline', role: 'beyond', points: [[9.25, 3.4 + i * 0.28], [11.35, 3.4 + i * 0.28]].map((p) => P(add(p, OFF2))) }));
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true,
  caption: '규칙 E 가 답을 못 내거나 실무와 어긋나는 두 자리. (a) #29 에 S2 의 바깥 문 D3 를 더하면 S1·S2 의 통행 깊이가 둘 다 1 이 되어, 실 사이 문 D2 는 피난 방향이 정해지지 않는다(점선 대신 흐린 선으로 개구부만 표시). (b) 상층 복도형 평면(가상 예): 목표 face 를 피난계단실로 두면 실 R1~R3 의 문은 모두 복도 쪽으로, 복도의 문 Ds 는 계단실 쪽으로 열린다. Ds 는 법령이 피난 방향 열림을 요구하는 문이고 [C2], 실 문 셋은 법령 근거를 찾지 못한 문이다 [C16]. 실 문이 복도 쪽으로 열리면 문짝이 복도 폭 1.4 m 의 대부분을 쓸고 지나간다 [C36]. 두 칸 모두 egress.mjs 로 계산했다 [C26].',
  panels: [
    { title: '동률: D2 미정', width: 12.2, height: 8.2, shapes: [
      ...planShapes(M2, OFF, { sides: sidesA, roles: { D3: 'accent' }, names: { S1: 'S1 · d=1', S2: 'S2 · d=1' }, labels: { D1: 'D1' } }),
      { kind: 'text', at: [11.55, 4.7], text: 'D3', role: 'accent' },
      { kind: 'polygon', role: 'ghost', points: [at(wW5, d2.s, -0.1), at(wW5, d2.s + d2.w, -0.1), at(wW5, d2.s + d2.w, 0.1), at(wW5, d2.s, 0.1)].map((p) => P(add(p, OFF))) },
      { kind: 'text', at: [7.25, 3.4], text: 'D2 ?', role: 'accent', anchor: 'start' },
      { kind: 'text', at: [6, 0.45], text: '외부 · d=0', role: 'note' },
    ] },
    { title: '상층 복도형: 목표 = 계단실', width: 12.2, height: 8.2, shapes: [
      ...planShapes(C, OFF2, { sides: Object.fromEntries(EC.map((e) => [e.id, e.side])), roles: { Ds: 'accent' }, names: { R1: 'R1 · d=2', R2: 'R2 · d=2', R3: 'R3 · d=2', 복도: '복도 · d=1', 계단실: '' }, nameAt: { 복도: [1.3, 2.4] } }),
      { kind: 'text', at: [10.9, 3.4], text: 'Ds', role: 'accent' },
      ...treads,
      { kind: 'text', at: P(add([10.3, 1.2], OFF2)), text: '계단실 d=0', role: 'note' },
    ] },
  ],
};

// F1: 법령이 피난 방향 열림을 요구하는 네 자리(가상 평면, 위상만)
function mini(model, sides, roles, names, arrows, texts) {
  return [...planShapes(model, [0, 0], { sides, roles, names }), ...arrows, ...texts];
}
const box = (id, x0, y0, x1, y1) => ({ id, outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const ring = (pfx, x0, y0, x1, y1, t = 0.2) => [
  { id: pfx + 's', path: [[x0, y0], [x1, y0]], t }, { id: pfx + 'e', path: [[x1, y0], [x1, y1]], t },
  { id: pfx + 'n', path: [[x1, y1], [x0, y1]], t }, { id: pfx + 'w', path: [[x0, y1], [x0, y0]], t },
];
// (a) 내부 피난계단: 복도 → 계단실
const A = { walls: ring('a', 1.6, 2.0, 4.6, 4.6), openings: [{ id: 'o', host: 'as', s: 0.6, w: 0.9, kind: 'door', door: 'd' }], spaces: [box('복도', 0.3, 0.5, 5.3, 1.9), box('계단실', 1.6, 2.0, 4.6, 4.6)] };
const Ae = egress(A, ['계단실']);
// (b) 특별피난계단: 복도 → 부속실 → 계단실
const B = { walls: [...ring('b', 0.6, 2.0, 2.4, 4.6), ...ring('c', 2.4, 2.0, 5.0, 4.6).filter((w) => w.id !== 'cw')], openings: [{ id: 'o1', host: 'bs', s: 0.45, w: 0.9, kind: 'door', door: 'd1' }, { id: 'o2', host: 'be', s: 0.4, w: 0.9, kind: 'door', door: 'd2' }], spaces: [box('복도', 0.3, 0.5, 5.3, 1.9), box('부속실', 0.6, 2.0, 2.4, 4.6), box('계단실', 2.4, 2.0, 5.0, 4.6)] };
const Be = egress(B, ['계단실']);
// (c) 관람실 → 바깥: 출구 문은 안여닫이 금지
const Cc = { walls: ring('k', 0.6, 1.6, 5.0, 4.6), openings: [{ id: 'o', host: 'ks', s: 1.6, w: 1.2, kind: 'door', door: 'd' }], spaces: [box('관람실', 0.6, 1.6, 5.0, 4.6)] };
const Ce = egress(Cc);
// (d) 일반 실 → 복도: 법령 근거 없음(기본값만)
const Dd = { walls: ring('r', 1.2, 2.0, 4.4, 4.6), openings: [{ id: 'o', host: 'rs', s: 1.1, w: 0.9, kind: 'door', door: 'd' }], spaces: [box('복도', 0.3, 0.5, 5.3, 1.9), box('거실', 1.2, 2.0, 4.4, 4.6)] };
const De = egress(Dd, ['복도']);
for (const [nm, r, want] of [['a', Ae, '계단실'], ['b1', [Be[0]], '부속실'], ['b2', [Be[1]], '계단실'], ['c', Ce, OUT], ['d', De, '복도']]) if (r[0].openTo !== want) throw new Error(`F1 ${nm} 계산이 다르다: ${r[0].openTo}`);
const sd = (r) => Object.fromEntries(r.map((e) => [e.id, e.side]));
const W1 = 5.6, H1 = 5.2;
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true,
  caption: '법령이 문을 "피난의 방향으로" 열게 하거나 안여닫이를 금지하는 네 자리와 그렇지 않은 자리를 같은 축척의 가상 평면으로 다시 그렸다(원문 도판 없음, 조문 서술에서 재구성). (a) 내부 피난계단: 복도에서 계단실로 들어가는 출입구 [C2]. (b) 특별피난계단: 복도 → 부속실(또는 노대) → 계단실, 출입구는 피난 방향으로 [C4, C5]. (c) 관람실·집회실에서 바깥쪽으로의 출구, 문화·집회, 종교, 장례, 위락 용도의 바깥 출구: 안여닫이 금지 [C7, C8]. (d) 일반 거실에서 복도로 나가는 문: 이번에 찾은 조문에는 여는 방향 요구가 없다 [C16]. 파란 문짝이 법령 대상, 흐린 문짝은 기본값만 적용되는 문이다.',
  panels: [
    { title: '피난계단 출입구', width: W1, height: H1, shapes: mini(A, sd(Ae), { d: 'accent' }, { 복도: '복도', 계단실: '계단실' }, [{ kind: 'arrow', role: 'accent', points: [[3.0, 0.9], [3.0, 2.3]] }], [{ kind: 'text', at: [2.8, 5.0], text: '제9조②1 바목', role: 'note' }]) },
    { title: '특별피난계단', width: W1, height: H1, shapes: mini(B, sd(Be), { d1: 'accent', d2: 'accent' }, { 복도: '복도', 부속실: '부속실', 계단실: '계단실' }, [{ kind: 'arrow', role: 'accent', points: [[1.5, 0.9], [1.5, 2.3]] }, { kind: 'arrow', role: 'accent', points: [[1.9, 2.85], [2.9, 2.85]] }], [{ kind: 'text', at: [2.8, 5.0], text: '제9조②3 자·카목', role: 'note' }]) },
    { title: '관람실·집회 용도의 바깥 출구', width: W1, height: H1, shapes: mini(Cc, sd(Ce), { d: 'accent' }, { 관람실: '관람실' }, [{ kind: 'arrow', role: 'accent', points: [[2.8, 2.6], [2.8, 0.4]] }], [{ kind: 'text', at: [2.8, 5.0], text: '제10조① · 제11조②', role: 'note' }, { kind: 'text', at: [4.6, 0.7], text: '외부', role: 'note' }]) },
    { title: '일반 실 문', width: W1, height: H1, shapes: mini(Dd, sd(De), { d: 'ghost' }, { 복도: '복도', 거실: '거실' }, [], [{ kind: 'text', at: [2.8, 5.0], text: '조문 없음(찾지 못함)', role: 'note' }]) },
  ],
};

// F5: 단면에서 잘린 문짝 표기 네 가지. 단면 가로 = 벽에 직교한 방향, 세로 = 높이. FL = 0.5
const FL = 0.5, HD = FL + 2.1, CL = FL + 2.8;
const slabs = [
  { kind: 'polygon', role: 'cut', points: [[0, FL - 0.2], [3.2, FL - 0.2], [3.2, FL], [0, FL]] },
  { kind: 'polygon', role: 'cut', points: [[0, CL], [3.2, CL], [3.2, CL + 0.2], [0, CL + 0.2]] },
];
const head = { kind: 'polygon', role: 'cut', points: [[1.0, HD], [1.2, HD], [1.2, CL], [1.0, CL]] };
const jamb = { kind: 'polygon', role: 'beyond', points: [[1.0, FL], [1.2, FL], [1.2, HD], [1.0, HD]] };
const sides = [{ kind: 'text', at: [0.5, 1.6], text: '외부', role: 'note' }, { kind: 'text', at: [2.75, 3.05], text: '실', role: 'note' }];
const F5 = {
  id: 'F5', view: 'section', units: 'm', wide: true,
  caption: '단면이 여닫이 문을 가로지를 때 문짝을 그리는 네 가지 방법(같은 축척, 벽 두께 0.2, 문 높이 2.1, 층고 2.8 예). (a) 닫힘: 문짝이 벽 면 안에 있어 얇게 잘린다. 3D 의 닫힌 문을 그대로 자른 결과다. (b) 90° 열림: 문짝이 단면과 나란한 면에 놓여 너머의 판(0.9 × 2.1)으로 보인다. 평면 기호의 90° 를 단면에 옮긴 것이다. (c) 생략: 상인방 위 벽만 자르고, 개구부 안쪽은 너머의 잼만 보인다. (d) 단면 너머 벽에 있는 문: 닫힌 윤곽에 경첩 쪽을 꼭짓점으로 한 열림 표시(실무는 보통 파선, 여기서는 가는 선). 어느 것이 관행인지는 원문 표준으로 확인하지 못했다 [C30~C35].',
  panels: [
    { title: '닫힘: 문짝 절단', width: 3.2, height: 3.8, shapes: [...slabs, head, { kind: 'polygon', role: 'opening', points: [[1.08, FL], [1.12, FL], [1.12, HD], [1.08, HD]], label: '문짝', labelAt: [1.75, 1.6] }, ...sides] },
    { title: '90° 열림', width: 3.2, height: 3.8, shapes: [...slabs, head, jamb, { kind: 'polygon', role: 'beyond', points: [[1.2, FL], [2.1, FL], [2.1, HD], [1.2, HD]], label: '문짝(너머)', labelAt: [1.65, 1.6] }, ...sides] },
    { title: '생략: 개구부만', width: 3.2, height: 3.8, shapes: [...slabs, head, { ...jamb, label: '잼', labelAt: [1.6, 1.6] }, ...sides] },
    { title: '너머의 문(입면)', width: 3.2, height: 3.8, shapes: [
      ...slabs,
      { kind: 'polygon', role: 'beyond', points: [[0.9, FL], [2.0, FL], [2.0, HD + 0.05], [0.9, HD + 0.05]] },
      { kind: 'polygon', role: 'beyond', points: [[0.95, FL], [1.95, FL], [1.95, HD], [0.95, HD]] },
      { kind: 'polyline', role: 'note', points: [[1.95, FL], [0.95, (FL + HD) / 2], [1.95, HD]] },
      { kind: 'text', at: [0.95, HD + 0.32], text: '경첩 쪽', role: 'note' },
    ] },
  ],
};

const data = { ...article, figures: [F1, F2, F3, F4, F5] };
writeFileSync(here('./data.json'), JSON.stringify(data, null, 2) + '\n');
console.log('data.json 생성: 도판', data.figures.length, '· 주장', data.claims.length, '· 등급', JSON.stringify(data.claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {})));
console.log('규칙 E (#29):', E.map((e) => `${e.id}: ${e.from} → ${e.openTo}`).join(', '), '| 동률:', E2.map((e) => `${e.id}: ${e.openTo ?? '미정'}`).join(', '), '| 복도형:', EC.map((e) => `${e.id}: ${e.openTo}`).join(', '));
