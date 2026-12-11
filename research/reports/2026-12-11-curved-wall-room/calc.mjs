// #40 계산: plan.json 만 읽어 꼭짓점 좌표를 풀고 DCEL(dcel-arc.mjs)로 face·면적·인접·안목을 계산한 뒤,
// 기하 정답(원호 띠 공식, 따로 계산)과 대조한다. figures.mjs 가 이 결과로 도판과 표를 만든다.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, polyApproxArea, OUT } from './dcel-arc.mjs';

export const DIR = dirname(fileURLToPath(import.meta.url));
export const plan = JSON.parse(readFileSync(join(DIR, 'plan.json'), 'utf8'));
const P1 = plan.orders.find((o) => o.id === 'P1').params.curve.v;
export const RAD = Math.PI / 180;
export const path = { c: P1.center, r: P1.r, th0: P1.from * RAD, th1: P1.to * RAD };
path.sweep = path.th1 - path.th0; // 음수 = 시계(서 → 동)
path.L = Math.abs(path.sweep) * path.r;
const el = (id) => plan.elements.find((e) => e.id === id);
const v = (e, k) => e.params[k].v;

// 경로 좌표 {s, d} → xy. H-39-2: s 는 시작점에서 경로를 따라, d 는 진행 방향 왼쪽 +
export function pathPoint(s, d) {
  const sv = s === 'end' ? path.L : s === 'mid' ? path.L / 2 : s;
  const th = path.th0 + Math.sign(path.sweep) * (sv / path.r);
  // 시계 방향 진행이면 왼쪽 = 바깥(반지름 +)
  const rr = path.r + (path.sweep < 0 ? d : -d);
  return [path.c[0] + rr * Math.cos(th), path.c[1] + rr * Math.sin(th)];
}
export const thetaAt = (s) => path.th0 + Math.sign(path.sweep) * (s / path.r);

function wallEdge(e, verts) {
  const [a, b] = v(e, 'ends');
  const va = verts[a], vb = verts[b];
  const t = v(e, 'thickness');
  const kind = e.params.kind?.v === 'PARTITIONING' ? 'wall' : 'wall';
  if (va.at.d === vb.at.d) { // v0.3: 같은 경로·같은 d → 경로를 d 만큼 띄운 원호
    const d = va.at.d, rr = path.r + (path.sweep < 0 ? d : -d);
    const sa = va.at.s === 'end' ? path.L : va.at.s, sb = vb.at.s === 'end' ? path.L : vb.at.s;
    return { id: e.id, kind, path: [a, b], thickness: t, geom: { type: 'arc', c: path.c, r: rr, mid: pathPoint((sa + sb) / 2, d) } };
  }
  return { id: e.id, kind, path: [a, b], thickness: t, geom: { type: 'line' } };
}

export function model(withVariant) {
  const vs = [...plan.vertices];
  const els = [...plan.elements];
  const variant = plan.variants[0];
  if (withVariant) { vs.push(...variant.add_vertices); els.push(...variant.add_elements); }
  const verts = Object.fromEntries(vs.map((x) => [x.id, { at: x.at.v }]));
  const vertices = Object.fromEntries(vs.map((x) => [x.id, pathPoint(x.at.v.s, x.at.v.d)]));
  const walls = els.filter((e) => e.type === 'wall');
  const edges = walls.map((e) => wallEdge(e, verts));
  const fills = Object.fromEntries(els.filter((e) => e.type === 'window' || e.type === 'door').map((f) => [v(f, 'host_opening'), { id: f.id, kind: f.type }]));
  const openings = els.filter((e) => e.type === 'opening').map((o) => ({ id: o.id, host: v(o, 'host'), from: v(o, 's_from'), s: v(o, 's'), width: v(o, 'width'), fill: fills[o.id] ?? null }));
  const spaces = withVariant
    ? variant.spaces.map((s) => ({ id: s.id, name: s.name, at: pathPoint(s.at.s, s.at.d) }))
    : els.filter((e) => e.type === 'space').map((s) => ({ id: s.id, name: s.name, at: pathPoint(v(s, 'at').s, v(s, 'at').d) }));
  return { id: withVariant ? 'E2' : 'E1', tol: 0.001, vertices, edges, openings, spaces };
}

// ---------- 기하 정답(DCEL 과 따로): 원호 띠와 방사선에 평행한 띠 ----------
const F = (y, r) => (y * Math.sqrt(r * r - y * y) + r * r * Math.asin(y / r)) / 2; // ∫ sqrt(r²−y²) dy
const strip = (h, r1, r2) => (F(h, r2) - F(0, r2)) - (F(h, r1) - F(0, r1)); // 방사선과 거리 h 사이, r1~r2 안
export function truthArea(dth, rIn, rOut, ends, t) {
  const axis = 0.5 * Math.abs(dth) * (rOut * rOut - rIn * rIn);
  const r1 = rIn + t / 2, r2 = rOut - t / 2;
  const net = 0.5 * Math.abs(dth) * (r2 * r2 - r1 * r1) - ends * strip(t / 2, r1, r2);
  return { axis, net };
}

export const E1 = model(false), E2 = model(true);
export const R1 = build(E1), R2 = build(E2);
export const T = 0.2;
export const rIn = path.r - 2, rOut = path.r + 2;
export const sP = plan.variants[0].add_vertices[0].at.v.s;
export const truth = {
  E1: { S1: truthArea(path.sweep, rIn, rOut, 2, T) },
  E2: { S1a: truthArea(sP / path.r, rIn, rOut, 2, T), S1b: truthArea((path.L - sP) / path.r, rIn, rOut, 2, T) },
};
export const faceOf = (R, sp) => R.FF.F.find((f) => f.space === sp);
export { OUT, polyApproxArea };

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [R, name] of [[R1, 'E1'], [R2, 'E2']]) {
    console.log(name, JSON.stringify({ ...R.summary, adjacency: R.summary.adjacency.map((a) => `${a.a}-${a.b} ${a.via.join('·')} ${a.passable ? '통행 ' + a.through : a.visible ? '보임 ' + a.visible : ''}`) }));
    for (const f of R.FF.F) console.log(' ', f.space, 'axis', f.outer.area.toFixed(4), 'net', R.net[f.space].area.toFixed(4), 'truth', JSON.stringify(truth[name][f.space]));
  }
  const f = faceOf(R1, 'S1');
  for (const n of [1, 2, 4, 8, 16, 32, 64]) console.log('n', n, polyApproxArea(f.outer, R1.P, R1.HE, n).toFixed(4));
}
