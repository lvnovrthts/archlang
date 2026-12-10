#!/usr/bin/env node
// #29 도판 생성: plan.json 하나에서 평면과 단면 도판 좌표를 계산해 data.json 의 figures 를 채운다.
// 엔진이 아니다. 명세 시험용 일회성 계산을 재현할 수 있게 남긴 것이다(0단계, 보고서 도판 파이프라인).
// 사용법: node research/reports/2026-12-09-two-room-plan-section/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 검사: 실 안목 면적과 인접·통행 가능을 plan.json 의 값과 다시 계산해 맞춰 본다(다르면 멈춘다).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const plan = JSON.parse(readFileSync(join(DIR, 'plan.json'), 'utf8'));
const r3 = (v) => Math.round(v * 1000) / 1000;
const near = (a, b) => Math.abs(a - b) < 1e-6;

// ---------- plan.json 읽기 ----------
const EL = Object.fromEntries(plan.elements.map((e) => [e.id, e]));
function param(id, k) {
  let e = EL[id];
  while (e) {
    if (e.params && k in e.params) return e.params[k].v;
    e = e.same_as ? EL[e.same_as] : null;
  }
  return undefined;
}
const ofType = (t) => plan.elements.filter((e) => e.type === t).map((e) => e.id);
const rels = (rel) => plan.relations.filter((r) => r.rel === rel);
const grid = EL.G1;
const U = Object.fromEntries(param('G1', 'u_axes').map((a) => [a.tag, a.at])); // u: x 위치의 세로선(G2 임시)
const V = Object.fromEntries(param('G1', 'v_axes').map((a) => [a.tag, a.at]));
const elev = (lv) => param(lv, 'elevation');
const slabTop = (id) => elev(param(id, 'level')) + param(id, 'top_offset');
const bbox = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];

// 높이: 벽·기둥 위끝 = 위 레벨 − 그 레벨 슬래브 두께 (G12 임시). 기둥은 top_offset 칸에 그 값을 적어 두었다.
const slabAt = (lv) => ofType('slab').find((s) => param(s, 'level') === lv);
const topOf = (variant = 'temp') => (variant === 'level' ? elev('L2') : elev('L2') + param('C1A', 'top_offset'));
if (!near(topOf(), elev('L2') - param(slabAt('L2'), 'thickness'))) throw new Error('G12 임시 값: 기둥 top_offset 이 F2 두께와 다르다');

const columns = ofType('column').map((id) => {
  const [u, v] = param(id, 'at');
  return { id, c: [U[u], V[v]], b: param(id, 'b'), d: param(id, 'd'), mg: param(id, 'material_group') };
});
const walls = ofType('wall').map((id) => {
  const [p0, p1] = param(id, 'path');
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
  const left = [-dir[1], dir[0]];
  return { id, p0, p1, len, dir, left, t: param(id, 'thickness'), mg: param(id, 'material_group') };
});
const W = Object.fromEntries(walls.map((w) => [w.id, w]));
const fillOf = (oid) => rels('fills').find((r) => r.obj === oid)?.subj;
const openings = ofType('opening').map((id) => ({
  id, host: W[param(id, 'host')], s: param(id, 's'), w: param(id, 'width'), h: param(id, 'height'), sill: param(id, 'sill'), fill: fillOf(id),
}));
const at = (w, s, off = 0) => [w.p0[0] + w.dir[0] * s + w.left[0] * off, w.p0[1] + w.dir[1] * s + w.left[1] * off];

// 직교 벽만 다룬다(이 평면은 모두 직교). 몸체 사각형: H-A 가설대로 같은 재료군이면 양 끝을 반두께 연장.
function wallRect(w, ext = w.t / 2) {
  const a = at(w, -ext, -w.t / 2), b = at(w, w.len + ext, w.t / 2);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}
function openingRect(o) {
  const a = at(o.host, o.s, -o.host.t / 2), b = at(o.host, o.s + o.w, o.host.t / 2);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}
const colRect = (c) => [c.c[0] - c.b / 2, c.c[1] - c.d / 2, c.c[0] + c.b / 2, c.c[1] + c.d / 2];

// ---------- 사각형 합집합 → 윤곽(좌표 압축 격자) ----------
function cells(adds, subs = []) {
  const xs = [...new Set([...adds, ...subs].flatMap((r) => [r[0], r[2]]).map(r3))].sort((a, b) => a - b);
  const ys = [...new Set([...adds, ...subs].flatMap((r) => [r[1], r[3]]).map(r3))].sort((a, b) => a - b);
  const inside = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
  const f = xs.slice(0, -1).map((x0, i) => ys.slice(0, -1).map((y0, j) => {
    const cx = (x0 + xs[i + 1]) / 2, cy = (y0 + ys[j + 1]) / 2;
    return adds.some((r) => inside(r, cx, cy)) && !subs.some((r) => inside(r, cx, cy));
  }));
  return { xs, ys, f };
}
function area({ xs, ys, f }) {
  let a = 0;
  f.forEach((col, i) => col.forEach((v, j) => { if (v) a += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]); }));
  return a;
}
function trace({ xs, ys, f }) {
  const F = (i, j) => i >= 0 && j >= 0 && i < f.length && j < f[0].length && f[i][j];
  const edges = [];
  f.forEach((col, i) => col.forEach((v, j) => {
    if (!v) return;
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
    if (!F(i, j - 1)) edges.push([[x0, y0], [x1, y0]]);
    if (!F(i + 1, j)) edges.push([[x1, y0], [x1, y1]]);
    if (!F(i, j + 1)) edges.push([[x1, y1], [x0, y1]]);
    if (!F(i - 1, j)) edges.push([[x0, y1], [x0, y0]]);
  }));
  const key = (p) => `${r3(p[0])},${r3(p[1])}`;
  const from = new Map();
  edges.forEach((e, k) => from.set(key(e[0]), [...(from.get(key(e[0])) || []), k]));
  const used = new Set();
  const loops = [];
  for (let k0 = 0; k0 < edges.length; k0++) {
    if (used.has(k0)) continue;
    const loop = [];
    let k = k0;
    while (k !== undefined && !used.has(k)) {
      used.add(k);
      loop.push(edges[k][0]);
      k = (from.get(key(edges[k][1])) || []).find((n) => !used.has(n));
    }
    // 한 직선 위의 점을 지운다
    const s = loop.filter((p, i) => {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
      return !(near(a[0], p[0]) && near(p[0], b[0])) && !(near(a[1], p[1]) && near(p[1], b[1]));
    });
    loops.push(s.map((p) => [r3(p[0]), r3(p[1])]));
  }
  return loops;
}
const union = (adds, subs) => trace(cells(adds, subs));
const rectPts = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const clip = (r, win) => [Math.max(r[0], win[0]), Math.max(r[1], win[1]), Math.min(r[2], win[2]), Math.min(r[3], win[3])];
const valid = (r) => r[2] - r[0] > 1e-9 && r[3] - r[1] > 1e-9;

// ---------- 검사 1: 안목 윤곽과 면적 ----------
const bodyRects = [...walls.map((w) => wallRect(w)), ...columns.map(colRect)];
const spaces = ofType('space').map((id) => {
  const outline = param(id, 'outline');
  const c = cells([bbox(outline)], bodyRects);
  const net = trace(c);
  const a = r3(area(c));
  const given = param(id, 'area');
  if (net.length !== 1) throw new Error(`${id} 안목 윤곽이 하나가 아니다`);
  if (!near(a, given.net)) throw new Error(`${id} 안목 면적: 계산 ${a} ≠ plan.json ${given.net}`);
  const gp = param(id, 'net_outline');
  if (!near(Math.abs(gp.reduce((s, p, i) => s + p[0] * gp[(i + 1) % gp.length][1] - gp[(i + 1) % gp.length][0] * p[1], 0)) / 2, a))
    throw new Error(`${id} plan.json 의 net_outline 면적이 계산과 다르다`);
  return { id, outline, net: net[0], area: given, bt: param(id, 'bottom_top') };
});
const SP = Object.fromEntries(spaces.map((s) => [s.id, s]));
for (const s of spaces) if (!near(s.bt.top, topOf())) throw new Error(`${s.id} top 이 G12 임시 값과 다르다`);

// ---------- 검사 2: 인접과 통행 가능(경계의 반대편에서 계산) ----------
const isOpening = (id) => EL[id]?.type === 'opening';
const kindOf = (id) => EL[id]?.type;
function adjacency() {
  const groups = new Map();
  for (const r of rels('bounded_by')) {
    const opp = r.params?.opposite;
    if (!opp) continue;
    const pair = [r.subj, opp].sort((a, b) => (a === '외부' ? 1 : b === '외부' ? -1 : a < b ? -1 : 1));
    const k = pair.join('|');
    const g = groups.get(k) || { pair, via: new Set() };
    g.via.add(r.obj);
    groups.set(k, g);
  }
  return [...groups.values()].map((g) => {
    const ops = [...g.via].filter(isOpening);
    const door = ops.map(fillOf).find((f) => f && kindOf(f) === 'door');
    const empty = ops.find((o) => !fillOf(o));
    const win = ops.map(fillOf).find((f) => f && kindOf(f) === 'window');
    return { a: g.pair[0], b: g.pair[1], via: [...g.via], passable: Boolean(door || empty), door, win };
  });
}
// 순진한 규칙: 같은 요소를 경계로 가진 두 실은 인접(면·반대편을 안 봄)
function naiveAdjacency() {
  const by = new Map();
  for (const r of rels('bounded_by')) if (r.params?.edge) by.set(r.obj, new Set([...(by.get(r.obj) || []), r.subj]));
  const out = new Map();
  for (const [el, ss] of by) {
    const list = [...ss].sort();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const k = `${list[i]}|${list[j]}`;
      out.set(k, [...(out.get(k) || []), el]);
    }
  }
  return [...out].map(([k, via]) => ({ a: k.split('|')[0], b: k.split('|')[1], via }));
}
const ADJ = adjacency();
const NAIVE = naiveAdjacency();
for (const row of rels('adjoins')) {
  const got = ADJ.find((g) => [g.a, g.b].sort().join() === [row.subj, row.obj].sort().join());
  if (!got) throw new Error(`adjoins ${row.subj}–${row.obj}: 계산 결과에 없다`);
  if (got.passable !== row.params.passable) throw new Error(`adjoins ${row.subj}–${row.obj}: 통행 가능 계산 ${got.passable} ≠ ${row.params.passable}`);
  if ([...got.via].sort().join() !== [...row.params.via].sort().join()) throw new Error(`adjoins ${row.subj}–${row.obj}: via 계산 ${got.via} ≠ ${row.params.via}`);
}
if (ADJ.length !== rels('adjoins').length) throw new Error('adjoins 행 수가 계산과 다르다');

// ---------- 도형 도우미 ----------
const shift = (dx, dy) => (p) => [r3(p[0] + dx), r3(p[1] + dy)];
function place(shapes, dx, dy) {
  const T = shift(dx, dy);
  return shapes.map((s) => {
    const o = { ...s };
    if (o.points) o.points = o.points.map(T);
    if (o.at) o.at = T(o.at);
    if (o.labelAt) o.labelAt = T(o.labelAt);
    if (o.textAt) o.textAt = T(o.textAt);
    return o;
  });
}
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points, role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points, role, ...extra });
const text = (at_, t, extra = {}) => ({ kind: 'text', at: at_, text: t, size: 's', ...extra });
const arc = (c, rad, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [r3(c[0] + rad * Math.cos(a)), r3(c[1] + rad * Math.sin(a))];
});

// ---------- 평면 ----------
const CUT_H = plan.views.find((v) => v.kind === 'plan').cut_height.v;
const isCutInPlan = (o) => o.sill < CUT_H && CUT_H < o.sill + o.h;
const sideSign = (txt) => (String(txt).includes('오른쪽') ? -1 : 1); // 왼쪽 면 = +left

function doorPlan(did) {
  const o = openings.find((x) => x.fill === did);
  const w = o.host;
  const fs = sideSign(param(did, 'facing'));
  const fvec = [w.left[0] * fs, w.left[1] * fs]; // 국소 +Y(여는 쪽)
  const lf = [-fvec[1], fvec[0]]; // +Y 를 바라볼 때 왼쪽
  const jA = at(w, o.s, fs * w.t / 2), jB = at(w, o.s + o.w, fs * w.t / 2);
  const mid = [(jA[0] + jB[0]) / 2, (jA[1] + jB[1]) / 2];
  const leftHand = !String(param(did, 'hand')).includes('오른쪽');
  const dotA = (jA[0] - mid[0]) * lf[0] + (jA[1] - mid[1]) * lf[1];
  const [hinge, other] = (dotA > 0) === leftHand ? [jA, jB] : [jB, jA];
  const u = [(other[0] - hinge[0]) / o.w, (other[1] - hinge[1]) / o.w];
  const tip = [hinge[0] + fvec[0] * o.w, hinge[1] + fvec[1] * o.w];
  const lt = 0.04;
  const leaf = [hinge, tip, [tip[0] + u[0] * lt, tip[1] + u[1] * lt], [hinge[0] + u[0] * lt, hinge[1] + u[1] * lt]].map((p) => [r3(p[0]), r3(p[1])]);
  const a0 = Math.atan2(fvec[1], fvec[0]), a1 = Math.atan2(u[1], u[0]);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return { o, hinge, fvec, leaf, arc: arc(hinge, o.w, a0, a0 + d) };
}
function windowPlan(wid) {
  const o = openings.find((x) => x.fill === wid);
  const w = o.host;
  const fd = param(wid, 'frame_depth');
  const sb = param(wid, 'sill_board');
  const ext = W[o.host.id] && param(o.host.id, 'is_external') ? -1 : 1; // 바깥 = 경로의 오른쪽(실을 왼쪽에 둔 외벽)
  const frame = [at(w, o.s, -fd / 2), at(w, o.s + o.w, -fd / 2), at(w, o.s + o.w, fd / 2), at(w, o.s, fd / 2)].map((p) => p.map(r3));
  const glass = [at(w, o.s, 0), at(w, o.s + o.w, 0)].map((p) => p.map(r3));
  const board = (side, out) => [
    at(w, o.s - sb.overhang, side * w.t / 2), at(w, o.s - sb.overhang, side * (w.t / 2 + out)),
    at(w, o.s + o.w + sb.overhang, side * (w.t / 2 + out)), at(w, o.s + o.w + sb.overhang, side * w.t / 2),
  ].map((p) => p.map(r3));
  return { o, frame, glass, outside: board(ext, sb.outside), inside: board(-ext, sb.inside) };
}

function planCut(opts = {}) {
  const adds = [...walls.map((w) => wallRect(w)), ...columns.map(colRect)];
  const subs = openings.filter(isCutInPlan).map(openingRect);
  const mgs = new Set([...walls, ...columns].map((x) => x.mg));
  if (mgs.size !== 1) throw new Error('재료군이 여럿이면 합집합 대신 우선순위 정리가 필요하다(이 시험 범위 밖)');
  return union(adds, subs).map((p) => poly(p, opts.role || 'cut'));
}
function planFills(role = 'opening', sillRole = 'beyond') {
  const out = [];
  for (const did of ofType('door')) {
    const d = doorPlan(did);
    out.push(poly(d.leaf, role), line(d.arc, role));
  }
  for (const wid of ofType('window')) {
    const w = windowPlan(wid);
    out.push(poly(w.frame, role), line(w.glass, role), line(w.outside, sillRole), line(w.inside, sillRole));
  }
  return out;
}
function planOrder(axisRole = 'axis') {
  const out = [];
  for (const [tag, x] of Object.entries(U)) {
    out.push(line([[x, -0.9], [x, 6.0]], axisRole), { kind: 'circle', at: [x, 6.35], r: 0.3, role: 'note', label: tag });
  }
  for (const [tag, y] of Object.entries(V)) {
    out.push(line([[-1.0, y], [11.0, y]], axisRole), { kind: 'circle', at: [-1.35, y], r: 0.3, role: 'note', label: tag });
  }
  return out;
}
const slabEdge = (id, role = 'beyond') => poly(param(id, 'outline'), role);
const sectionLine = plan.views.find((v) => v.kind === 'section');
const SEC_Y = sectionLine.cut_line.v[0][1];
function sectionMark(role = 'accent') {
  const look = String(sectionLine.look.v).startsWith('+y') ? 1 : -1;
  const out = [];
  for (const [x0, x1] of [[-1.0, -0.45], [10.45, 11.0]]) {
    const xm = (x0 + x1) / 2;
    out.push(line([[x0, SEC_Y], [x1, SEC_Y]], role), { kind: 'arrow', points: [[xm, SEC_Y], [xm, SEC_Y + look * 0.55]], role });
    out.push(text([xm, SEC_Y + look * 0.85], sectionLine.name.split('–')[0], { role }));
  }
  return out;
}

const PLAN_DX = 1.9, PLAN_DY = 1.3, PLAN_W = 14.0, PLAN_H = 8.2;
function figPlan() {
  const s = [];
  s.push(...planOrder());
  s.push(slabEdge('F1'));
  for (const sp of spaces) s.push(poly(sp.net, 'space'));
  s.push(...planCut(), ...planFills(), ...sectionMark());
  s.push({ kind: 'dim', points: [[U['1'], V.B], [U['2'], V.B]], offset: 0.85 }, { kind: 'dim', points: [[U['2'], V.B], [U['3'], V.B]], offset: 0.85 });
  s.push({ kind: 'dim', points: [[U['3'], V.A], [U['3'], V.B]], offset: -1.35 });
  s.push(text([3.0, 3.25], 'S1 실 1', { size: 'l' }), text([3.0, 2.7], `안목 ${SP.S1.area.net.toFixed(2)}㎡ · 축 ${SP.S1.area.axis.toFixed(2)}㎡`, { role: 'note' }));
  s.push(text([8.05, 4.1], 'S2 실 2', { size: 'l' }), text([8.05, 3.55], `안목 ${SP.S2.area.net.toFixed(2)}`, { role: 'note' }), text([8.05, 3.15], `축 ${SP.S2.area.axis.toFixed(2)}㎡`, { role: 'note' }));
  s.push(text([3.6, -0.62], 'W1', { role: 'note' }), text([10.45, 4.25], 'W2', { role: 'note', anchor: 'start' }), text([3.6, 5.42], 'W3', { role: 'note' }), text([-0.45, 3.7], 'W4', { role: 'note', anchor: 'end' }), text([5.75, 4.25], 'W5', { role: 'note', anchor: 'end' }));
  s.push(text([2.05, 0.6], 'D1', { role: 'note', anchor: 'start' }), text([7.15, 1.95], 'D2', { role: 'note', anchor: 'start' }), text([9.75, 1.45], 'Wi1', { role: 'note', anchor: 'end' }));
  s.push(text([8.0, -0.62], 'F1 가장자리(너머)', { role: 'note' }));
  s.push(text([-0.45, -0.5], 'C1A', { role: 'note', anchor: 'end' }), text([10.45, -0.5], 'C3A', { role: 'note', anchor: 'start' }), text([10.45, 5.5], 'C3B', { role: 'note', anchor: 'start' }), text([-0.45, 5.5], 'C1B', { role: 'note', anchor: 'end' }));
  return { id: 'F1', view: 'plan', units: 'm', wide: true, width: PLAN_W, height: PLAN_H, shapes: place(s, PLAN_DX, PLAN_DY) };
}

function figGaps() {
  const s = [];
  s.push(...planOrder('ghost'));
  s.push(slabEdge('F1', 'ghost'));
  s.push(...planCut({ role: 'ghost' }), ...planFills('ghost', 'ghost'));
  const T = [6, 0], T2 = [6, 5];
  s.push({ kind: 'circle', at: T, r: 0.42, role: 'zone' }, { kind: 'circle', at: T2, r: 0.42, role: 'zone' });
  s.push(text([6.0, -0.75], 'G3·G4 T', { role: 'accent' }), text([6.0, 5.75], 'G3·G4 T', { role: 'accent' }));
  for (const c of columns) s.push({ kind: 'circle', at: c.c, r: 0.42, role: 'zone' });
  s.push(text([-0.5, -0.65], 'G4', { role: 'accent', anchor: 'end' }));
  s.push({ kind: 'arrow', points: [[6.0, 0.55], [6.0, 4.45]], role: 'accent' }, text([5.8, 4.25], 'G5 방향', { role: 'accent', anchor: 'end' }));
  s.push({ kind: 'dim', points: [[6.0, 0.0], [6.0, 2.0]], offset: -0.45, text: 'G6 s 2.0' });
  const d2 = doorPlan('D2');
  s.push({ kind: 'circle', at: [6.55, 2.45], r: 0.62, role: 'zone' }, text([7.2, 3.3], 'G7·G19', { role: 'accent', anchor: 'start' }));
  s.push(poly([[0.3, 0.1], [9.7, 0.1], [9.7, 0.22], [0.3, 0.22]], 'zone'), text([3.8, 0.5], 'G16 한 면에 두 실', { role: 'accent' }));
  s.push(line([[1.0, -0.15], [1.0, -0.4], [1.9, -0.4], [1.9, -0.15]], 'accent'), text([1.45, -0.72], 'G19 외부', { role: 'accent' }));
  s.push(poly([[10.1, 1.85], [10.18, 1.85], [10.18, 3.15], [10.1, 3.15]], 'zone'), text([10.45, 3.45], 'G8', { role: 'accent', anchor: 'start' }));
  s.push(poly([[-0.3, 0.3], [-0.1, 0.3], [-0.1, 4.7], [-0.3, 4.7]], 'zone'), text([-0.5, 1.4], 'G10', { role: 'accent', anchor: 'end' }));
  s.push(text([3.0, 2.95], 'G9·G11', { role: 'accent' }), text([8.05, 4.0], 'G9·G11', { role: 'accent' }));
  s.push(line([[-1.0, SEC_Y], [11.0, SEC_Y]], 'accent'), text([11.15, SEC_Y + 0.3], 'G13', { role: 'accent', anchor: 'start' }));
  s.push(text([-1.8, 6.85], 'G1 절단 높이 1.2 (도면 전체)', { role: 'accent', anchor: 'start' }), text([10.45, 6.35], 'G2', { role: 'accent', anchor: 'start' }));
  s.push(text([3.0, 1.75], 'G12·G14·G15 는 단면에서', { role: 'note' }));
  void d2;
  return { id: 'F2', view: 'plan', units: 'm', wide: true, width: PLAN_W, height: PLAN_H, shapes: place(s, PLAN_DX, PLAN_DY) };
}

// ---------- 단면 ----------
function section({ look = 1, top = 'temp', doorAngle = 90, merge = true, win = null } = {}) {
  const y0 = SEC_Y;
  const zTop = topOf(top);
  const cut = [];
  // 슬래브
  for (const id of ofType('slab')) {
    const [x0, ya, x1, yb] = bbox(param(id, 'outline'));
    if (ya < y0 && y0 < yb) cut.push({ id, r: [x0, slabTop(id) - param(id, 'thickness'), x1, slabTop(id)] });
  }
  // 벽: 절단면과 직교하는(경로가 y 방향) 벽만 이 평면에서 잘린다
  const cutOpenings = [];
  for (const w of walls) {
    const [x0, ya, x1, yb] = wallRect(w);
    if (!(ya < y0 && y0 < yb)) continue;
    if (Math.abs(w.dir[0]) > 1e-9) throw new Error(`${w.id}: 절단면에 비스듬한 벽은 이 시험 범위 밖`);
    const s0 = (y0 - w.p0[1]) * w.dir[1];
    const holes = openings.filter((o) => o.host === w && o.s < s0 && s0 < o.s + o.w);
    let spans = [[0, zTop]];
    for (const o of holes) {
      cutOpenings.push(o);
      spans = spans.flatMap(([a, b]) => [[a, Math.min(b, o.sill)], [Math.max(a, o.sill + o.h), b]]).filter(([a, b]) => b - a > 1e-9);
    }
    for (const [a, b] of spans) cut.push({ id: w.id, r: [x0, a, x1, b] });
  }
  for (const c of columns) if (c.c[1] - c.d / 2 < y0 && y0 < c.c[1] + c.d / 2) cut.push({ id: c.id, r: [c.c[0] - c.b / 2, 0, c.c[0] + c.b / 2, zTop] });
  const X = (x) => r3(look === 1 ? x : U['1'] + U['3'] - x);
  const tr = (r) => [Math.min(X(r[0]), X(r[2])), r[1], Math.max(X(r[0]), X(r[2])), r[3]];
  const inWin = (r) => (win ? clip(r, win) : r);
  const s = [];
  // 실: 절단선 위 안목 구간 × [bottom, top]
  for (const sp of spaces) {
    const xsAt = [];
    sp.net.forEach((p, i) => {
      const q = sp.net[(i + 1) % sp.net.length];
      if ((p[1] - y0) * (q[1] - y0) < 0 && near(p[0], q[0])) xsAt.push(p[0]);
    });
    if (xsAt.length < 2) continue;
    const r = inWin(tr([Math.min(...xsAt), sp.bt.bottom, Math.max(...xsAt), zTop]));
    if (valid(r)) s.push(poly(rectPts(r), 'space'));
  }
  // 절단
  const cutRects = cut.map((c) => inWin(tr(c.r))).filter(valid);
  if (merge) s.push(...union(cutRects, []).map((p) => poly(p, 'cut')));
  else s.push(...cutRects.map((r) => poly(rectPts(r), 'cut')));
  // 잘린 개구부: 보는 쪽 잼(너머), 채움
  for (const o of cutOpenings) {
    const w = o.host;
    const xa = w.p0[0] - w.t / 2, xb = w.p0[0] + w.t / 2;
    const jamb = [xa, xb].map((x) => line([[X(x), o.sill], [X(x), o.sill + o.h]], 'beyond'));
    if (!win || (xa >= win[0] && xb <= win[2])) s.push(...jamb);
    if (!o.fill) continue;
    if (kindOf(o.fill) === 'window') {
      const fd = param(o.fill, 'frame_depth'), sb = param(o.fill, 'sill_board');
      const xc = w.p0[0];
      s.push(poly(rectPts(tr([xc - fd / 2, o.sill, xc + fd / 2, o.sill + o.h])), 'opening'), line([[X(xc), o.sill], [X(xc), o.sill + o.h]], 'opening'));
      if (!param(w.id, 'is_external')) throw new Error(`${w.id}: 내벽 창의 창대 방향은 이 시험 범위 밖`);
      const outDir = -w.left[0]; // 실을 왼쪽에 둔 외벽: 경로 오른쪽이 바깥(G5 임시 값)
      const bx = (side, len) => [xc + side * w.t / 2, xc + side * (w.t / 2 + len)].sort((a, b) => a - b);
      const [o0, o1] = bx(outDir, sb.outside), [i0, i1] = bx(-outDir, sb.inside);
      s.push(poly(rectPts(tr([o0, o.sill - sb.thickness, o1, o.sill])), 'opening'), poly(rectPts(tr([i0, o.sill - sb.thickness, i1, o.sill])), 'opening'));
    }
    if (kindOf(o.fill) === 'door') {
      const d = doorPlan(o.fill);
      if (doorAngle === 0) {
        const r = inWin(tr([w.p0[0] - 0.02, o.sill, w.p0[0] + 0.02, o.sill + o.h]));
        s.push(poly(rectPts(r), 'zone'));
      } else if (doorAngle === 90 && Math.sign(d.hinge[1] - y0) === look) {
        const xs = [d.hinge[0], d.hinge[0] + d.fvec[0] * o.w].sort((a, b) => a - b);
        s.push(poly(rectPts(inWin(tr([xs[0], o.sill, xs[1], o.sill + o.h]))), 'opening'));
      }
    }
  }
  // 너머: 보는 쪽 기둥 모서리
  for (const c of columns) {
    if (Math.sign(c.c[1] - y0) !== look) continue;
    for (const x of [c.c[0] - c.b / 2, c.c[0] + c.b / 2]) {
      if (win && (x < win[0] || x > win[2])) continue;
      s.push(line([[X(x), 0], [X(x), zTop]], 'beyond'));
    }
  }
  // 너머: 보는 쪽에 선 벽(절단면과 나란한 벽)의 개구부와 그 문짝
  for (const o of openings) {
    const w = o.host;
    if (Math.abs(w.dir[1]) > 1e-9 || Math.sign(w.p0[1] - y0) !== look) continue;
    const a = at(w, o.s)[0], b = at(w, o.s + o.w)[0];
    s.push(poly(rectPts(tr([Math.min(a, b), o.sill, Math.max(a, b), o.sill + o.h])), 'beyond'));
    if (o.fill && kindOf(o.fill) === 'door' && doorAngle === 90) {
      const d = doorPlan(o.fill);
      s.push(poly(rectPts(tr([d.hinge[0], o.sill, d.hinge[0] + 0.04, o.sill + o.h])), 'opening'));
    }
  }
  return { shapes: s, X, zTop };
}
function sectionOrder(X, { labels = true, x0 = -1.3, x1 = 11.3 } = {}) {
  const s = [];
  for (const lv of ofType('level')) {
    const z = elev(lv);
    s.push(line([[x0, z], [x1, z]], 'axis'));
    if (labels) s.push(text([-0.5, z + 0.22], `${lv} ${z === 0 ? '±' : '+'}${z.toFixed(2)}`, { anchor: 'end' }));
  }
  for (const [tag, x] of Object.entries(U)) s.push(line([[X(x), -0.45], [X(x), 3.35]], 'axis'), { kind: 'circle', at: [X(x), -0.78], r: 0.3, role: 'note', label: tag });
  return s;
}
const SEC_DX = 2.1, SEC_DY = 1.2, SEC_W = 13.8, SEC_H = 4.8;
function figSection() {
  const { shapes, X } = section({ look: 1 });
  const s = [...sectionOrder(X), ...shapes];
  s.push(text([3.0, 1.55], 'S1 실 1', { size: 'l' }), text([3.0, 1.05], `천장고 ${SP.S1.bt.height.toFixed(2)}`, { role: 'note' }));
  s.push(text([8.45, 1.55], 'S2 실 2', { size: 'l' }), text([8.45, 1.05], `천장고 ${SP.S2.bt.height.toFixed(2)}`, { role: 'note' }));
  s.push(text([0, 3.28], 'W4', { role: 'note' }), text([6, 3.28], 'W5', { role: 'note' }), text([10, 3.28], 'W2', { role: 'note' }), text([3.0, 3.28], 'F2', { role: 'note' }), text([3.0, -0.42], 'F1', { role: 'note' }));
  s.push(text([6.55, 1.2], 'D2', { role: 'note' }), text([9.7, 0.55], 'Wi1', { role: 'note', anchor: 'end' }));
  s.push(text([0.4, 2.45], 'C1B 모서리(너머)', { role: 'note', anchor: 'start' }), text([9.6, 2.45], 'C3B(너머)', { role: 'note', anchor: 'end' }));
  s.push({ kind: 'dim', points: [[5.9, 0], [5.9, 2.1]], offset: 0.4 });
  s.push({ kind: 'dim', points: [[10.1, 0], [10.1, 0.9]], offset: -0.55 }, { kind: 'dim', points: [[10.1, 0.9], [10.1, 2.1]], offset: -0.55 }, { kind: 'dim', points: [[10.1, 2.1], [10.1, 2.8]], offset: -0.55 });
  return { id: 'F6', view: 'section', units: 'm', wide: true, width: SEC_W, height: SEC_H, shapes: place(s, SEC_DX, SEC_DY) };
}
function figLook() {
  const panel = (look, title) => {
    const { shapes, X } = section({ look });
    const s = [...sectionOrder(X, { labels: false }), ...shapes];
    s.push(text([X(3.0), 1.4], 'S1'), text([X(8.0), 1.4], 'S2'));
    if (look === 1) s.push(text([X(6.55), 2.45], 'D2 문짝', { role: 'accent' }), text([X(0.3) + 0.15, 2.45], 'C1B', { role: 'note', anchor: 'start' }));
    else s.push(text([X(1.45), 2.45], 'O1·D1', { role: 'accent' }), text([X(9.7) + 0.15, 2.45], 'C3A', { role: 'note', anchor: 'start' }));
    return { title, width: SEC_W, height: SEC_H - 0.2, shapes: place(s, SEC_DX, SEC_DY - 0.2) };
  };
  return { id: 'F8', view: 'section', units: 'm', wide: true, panels: [panel(1, '북쪽을 봄 (임시 값)'), panel(-1, '남쪽을 봄')] };
}

// ---------- 상세 도판 ----------
function figT() {
  const win = [4.7, -0.7, 7.3, 1.5];
  const w1 = W.W1, w5 = W.W5;
  const W1r = clip(wallRect(w1), win);
  const W5raw = clip([5.9, 0, 6.1, 5], win); // 경로 그대로(연장 없음)
  const W5ext = clip(wallRect(w5), win);
  const W5trim = clip([5.9, 0.1, 6.1, 5], win);
  const C = [5.7, -0.3, 6.3, 0.3];
  const order = [line([[4.7, 0], [7.3, 0]], 'axis'), line([[6, -0.7], [6, 1.5]], 'axis')];
  const lab = [text([5.15, -0.42], 'W1', { role: 'note' }), text([6.3, 1.05], 'W5', { role: 'note', anchor: 'start' })];
  const P = (shapes, title) => ({ title, width: 2.6, height: 2.2, shapes: place([...order, ...shapes, ...lab], -4.7, 0.7) });
  return {
    id: 'F3', view: 'plan', units: 'm',
    panels: [
      P([poly(rectPts(W1r), 'cut'), poly(rectPts(W5raw), 'cut'), poly(rectPts([5.9, 0, 6.1, 0.1]), 'accent')], '정리 없음'),
      P(union([W1r, W5ext], []).map((p) => poly(p, 'cut')), '같은 재료군: 합침 (임시)'),
      P([poly(rectPts(W1r), 'cut'), poly(rectPts(W5trim), 'cut'), line([[5.9, 0.1], [6.1, 0.1]], 'accent')], '재료군 다름: W1 > W5'),
      P(union([W1r, W5ext, C], []).map((p) => poly(p, 'cut')), '교점에 기둥'),
    ],
  };
}
function figAdj() {
  const N = { 외부: [2.5, 3.0], S1: [1.0, 0.75], S2: [4.0, 0.75] };
  const nodes = (ghostOut = false) => Object.entries(N).map(([k, p]) => ({ kind: 'dot', at: p, text: k === '외부' && ghostOut ? '외부 (노드 없음)' : k, role: k === '외부' && ghostOut ? 'ghost' : undefined }));
  const viaTxt = (v) => v.filter((x) => !x.startsWith('C')).join('·');
  const edgeLabelAt = (a, b) => {
    if ([a, b].includes('외부')) {
      const sp = a === '외부' ? b : a;
      return sp === 'S1' ? { at: [1.6, 2.05], anchor: 'end' } : { at: [3.4, 2.05], anchor: 'start' };
    }
    return { at: [2.5, 0.35], anchor: 'middle' };
  };
  const edge = (a, b, role) => line([N[a], N[b]], role);
  const naive = [];
  for (const e of NAIVE) {
    const wrong = e.via.filter((v) => kindOf(v) === 'wall' && param(v, 'is_external'));
    naive.push(edge(e.a, e.b, 'note'));
    const L = edgeLabelAt(e.a, e.b);
    naive.push(text(L.at, e.via.join('·'), { anchor: L.anchor }));
    if (wrong.length) naive.push(text([2.5, -0.05], `${wrong.join('·')} 는 잘못`, { role: 'accent' }));
  }
  const proper = [];
  for (const e of ADJ) {
    proper.push(edge(e.a, e.b, 'note'));
    const L = edgeLabelAt(e.a, e.b);
    proper.push(text(L.at, viaTxt(e.via), { anchor: L.anchor }));
  }
  const pass = [];
  const depth = { 외부: 0 };
  const queue = ['외부'];
  while (queue.length) {
    const n = queue.shift();
    for (const e of ADJ.filter((x) => x.passable && (x.a === n || x.b === n))) {
      const m = e.a === n ? e.b : e.a;
      if (!(m in depth)) { depth[m] = depth[n] + 1; queue.push(m); }
    }
  }
  for (const e of ADJ) {
    pass.push(edge(e.a, e.b, e.passable ? 'accent' : 'ghost'));
    const L = edgeLabelAt(e.a, e.b);
    pass.push(text(L.at, e.passable ? `${e.door} 통행` : `${e.win} 보임`, { anchor: L.anchor, role: e.passable ? 'accent' : 'ghost' }));
  }
  for (const [k, p] of Object.entries(N)) pass.push(k === '외부' ? text([p[0] - 0.25, p[1]], `깊이 ${depth[k]}`, { role: 'note', anchor: 'end' }) : text([p[0], p[1] - 0.42], `깊이 ${depth[k]}`, { role: 'note' }));
  if (depth.S1 !== 1 || depth.S2 !== 2) throw new Error('통행 깊이가 D2 facing 임시 값의 근거와 다르다');
  const P = (shapes, title, ghostOut) => ({ title, width: 5.0, height: 3.6, shapes: place([...shapes, ...nodes(ghostOut)], 0, 0.3) });
  return {
    id: 'F4', view: 'diagram', wide: true,
    panels: [P(naive, '경계 요소를 같이 가지면', true), P(proper, '반대편으로 계산한 인접'), P(pass, '통행 가능 (계산)')],
  };
}
function figPair() {
  const win = [4.4, -0.3, 7.6, 5.3];
  const adds = [...walls.map((w) => wallRect(w))].map((r) => clip(r, win)).filter(valid);
  const subs = openings.filter(isCutInPlan).map(openingRect);
  const base = [line([[6, -0.3], [6, 5.3]], 'axis'), ...[SP.S1, SP.S2].map((sp) => poly(rectPts(clip(bbox(sp.net), win)), 'space')), ...union(adds, subs).map((p) => poly(p, 'cut'))];
  const d = doorPlan('D2');
  base.push(poly(d.leaf, 'opening'), line(d.arc, 'opening'));
  base.push(line([[5.9, 2.0], [5.9, 2.9]], 'accent'), line([[6.1, 2.0], [6.1, 2.9]], 'accent'));
  const row = (sp, obj) => rels('bounded_by').find((r) => r.subj === sp && r.obj === obj);
  const r1 = row('S1', 'O2').params, r2 = row('S2', 'O2').params;
  const f = (a) => `${a[0].toFixed(1)}~${a[1].toFixed(1)}`;
  const A = [
    { kind: 'arrow', points: [[4.75, 0.3], [4.75, 4.35]], role: 'accent' }, text([4.6, 4.62], 'S1 변 2', { role: 'accent', anchor: 'start' }),
    { kind: 'arrow', points: [[7.3, 4.35], [7.3, 0.3]], role: 'accent' }, text([7.45, 4.62], 'S2 변 2', { role: 'accent', anchor: 'end' }),
    text([5.8, 1.55], `S1 ${f(r1.span)}`, { anchor: 'end', role: 'accent' }),
    text([6.2, 1.55], `S2 ${f(r2.span)}`, { anchor: 'start', role: 'accent' }),
  ];
  const B = [
    { kind: 'arrow', points: [[6.0, 0.3], [6.0, 4.7]], role: 'accent' }, text([6.2, 4.4], 'W5 경로 s', { role: 'accent', anchor: 'start' }),
    text([5.8, 1.55], `S1 s ${f(r1.wall_s)}`, { anchor: 'end', role: 'accent' }), text([5.8, 1.15], '왼쪽 면', { anchor: 'end', role: 'note' }),
    text([6.2, 1.55], `S2 s ${f(r2.wall_s)}`, { anchor: 'start', role: 'accent' }), text([6.2, 1.15], '오른쪽 면', { anchor: 'start', role: 'note' }),
  ];
  if (r1.span.join() === r2.span.join()) throw new Error('G17: 실 변 기준 구간이 같다(시험 전제와 다름)');
  if (r1.wall_s.join() !== r2.wall_s.join()) throw new Error('G17: 벽 경로 기준 구간이 다르다');
  const P = (shapes, title) => ({ title, width: 3.2, height: 5.6, shapes: place([...base, ...shapes], -4.4, 0.3) });
  return { id: 'F5', view: 'plan', units: 'm', panels: [P(A, '실 변 기준 (임시 G9)'), P(B, '벽 경로 s 기준')] };
}
function figTop() {
  const win = [-0.9, -0.5, 1.1, 3.4];
  const order = [line([[-0.9, 0], [1.1, 0]], 'axis'), line([[-0.9, 3.0], [1.1, 3.0]], 'axis'), line([[0, -0.5], [0, 3.35]], 'axis')];
  const F1r = clip([-0.3, -0.2, 10.3, 0], win), F2r = clip([-0.3, 2.8, 10.3, 3.0], win);
  const wallTo = (z) => [-0.1, 0, 0.1, z];
  const sp = poly(rectPts([0.1, 0, 1.1, 2.8]), 'space');
  const labs = [text([-0.85, 3.2], 'L2', { role: 'note', anchor: 'start' }), text([-0.85, 0.2], 'L1', { role: 'note', anchor: 'start' })];
  const P = (shapes, title) => ({ title, width: 2.0, height: 3.9, shapes: place([sp, ...order, ...shapes, ...labs], 0.9, 0.5) });
  const merged = union([F1r, F2r, wallTo(2.8)], []).map((p) => poly(p, 'cut'));
  const flush = union([clip([-0.1, -0.2, 10.3, 0], win), clip([-0.1, 2.8, 10.3, 3.0], win), wallTo(2.8)], []).map((p) => poly(p, 'cut'));
  return {
    id: 'F7', view: 'section', units: 'm',
    panels: [
      P([poly(rectPts(F1r), 'cut'), poly(rectPts(F2r), 'cut'), poly(rectPts(wallTo(3.0)), 'cut'), poly(rectPts([-0.1, 2.8, 0.1, 3.0]), 'accent'), text([0.2, 3.2], '겹침 0.2', { role: 'accent', anchor: 'start' })], '위끝 = L2'),
      P([...merged, text([0.6, 2.5], '2.80', { role: 'note' })], '위끝 = F2 아랫면 (임시)'),
      P([poly(rectPts(F1r), 'cut'), poly(rectPts(F2r), 'cut'), poly(rectPts(wallTo(2.8)), 'cut'), line([[-0.1, 2.8], [0.1, 2.8]], 'accent'), line([[-0.1, 0], [0.1, 0]], 'accent'), text([0.6, 2.5], '경계선', { role: 'accent' })], '재료군 다름'),
      P([...flush, poly(rectPts([-0.3, 2.8, -0.1, 3.0]), 'ghost'), poly(rectPts([-0.3, -0.2, -0.1, 0]), 'ghost'), text([-0.5, 1.4], '내밂 없음', { role: 'accent' })], '슬래브 = 벽 바깥 면'),
    ],
  };
}
function figDoorState() {
  const win = [5.3, -0.4, 7.5, 3.2];
  const P = (angle, extra, title) => {
    const { shapes } = section({ look: 1, doorAngle: angle, win });
    const order = [line([[5.3, 0], [7.5, 0]], 'axis'), line([[5.3, 3.0], [7.5, 3.0]], 'axis'), line([[6, -0.4], [6, 3.2]], 'axis')];
    return { title, width: 2.2, height: 3.6, shapes: place([...order, ...shapes, ...extra], -5.3, 0.4) };
  };
  return {
    id: 'F9', view: 'section', units: 'm',
    panels: [
      P(90, [text([6.55, 1.1], '문짝', { role: 'note' })], '열림 90° (임시)'),
      P(0, [text([6.25, 1.1], '문짝 절단', { role: 'accent', anchor: 'start' })], '닫힘 0°'),
      P(-1, [text([6.25, 1.1], '잼만', { role: 'note', anchor: 'start' })], '문짝 안 그림'),
    ],
  };
}

// ---------- 캡션 ----------
const CAP = {
  F1: '그림 1. plan.json 에서 계산한 완성 평면(1F, 절단 높이 1.2 임시). 굵은 선과 채움은 절단된 벽·기둥(cut), 가는 선은 문짝·궤적·창틀·유리(opening), 창대와 슬래브 F1 가장자리는 너머(beyond), 일점쇄선은 격자 축(axis), 옅은 채움은 실 S1·S2 의 안목 윤곽(space)이다. 축 2 위의 칸막이벽 W5 가 W1·W3 과 T 로 만나고, 그 위의 문 D2 가 두 실을 잇는다. 양 끝의 파란 기호 X 는 단면 X–X 의 절단선과 보는 방향(북쪽)이다. 접합부의 합친 포셰는 작업 가설(#17 결정 요청 1 A안)을 따른 것이고, 임시 값 자리는 그림 2 가 표시한다. 근거 C1~C9, C14, C19, C20.',
  F2: '그림 2. 그림 1 위에 표시한 빈칸. 흐린 선은 그림 1, 파란 영역·선·글자는 임시 값을 고른 자리다. #17 에서 나온 G1~G11 가운데 G3·G4(T 접합 두 곳과 기둥 네 곳), G5(W5 경로 방향), G6(W5 위 s 를 교점에서 잼), G7(D2 여는 쪽), G8(창대), G9·G11(실 경계·면적), G10(슬래브 가장자리)이 다시 나왔다. 새 빈칸 가운데 평면에 자리가 있는 것은 G13(단면 절단선), G16(W1 의 한 면이 두 실을 둘러쌈), G19(문 D1 의 건너편인 외부)다. G12·G14·G15 는 단면에서만 보인다(그림 6~9). 번호는 표 2 와 같다.',
  F3: '그림 3. T 접합의 정리 선택지(W1 두께 0.2 가 이어지고 W5 두께 0.2 가 끝남, 경로는 축 위). (a) 정리 없이 경로대로 돌출: W5 가 교점 2A 에서 끝나 W1 몸체와 0.1 겹친다(파란 테두리). (b) 같은 재료군: 연장해 합친 윤곽, 교차선 없음. 이 보고서의 임시 값(작업 가설 A안). (c) 재료군이 다르고 W1 이 우선: W5 가 W1 면에서 끝나고 경계선(파란 선)이 남는다. (d) 교점에 기둥이 있으면 T 가 기둥 속으로 사라지고 벽–벽 맞댐 대신 벽–기둥 맞댐 둘이 된다(#17 G4). 그래서 이번 격자는 축 2 에 기둥을 두지 않았다. 근거 C10~C13, C15.',
  F4: '그림 4. plan.json 의 둘러쌈 행에서 계산한 인접 그래프(figures.mjs 가 계산하고 plan.json 의 adjoins 행과 맞춰 봄). (a) "같은 경계 요소를 가지면 인접"으로 세면 S1 과 S2 가 W5·O2 뿐 아니라 외벽 W1·W3 으로도 인접한다고 나온다. T 때문에 두 실이 W1 의 같은 면을 나눠 쓰기 때문이다. 외부는 실이 아니라 노드가 없다. (b) 경계 행마다 반대편(opposite)을 적고 (실, 반대편) 쌍으로 묶으면 연결선 셋이 바르게 나온다(기둥은 글자에서 뺐다). (c) 통행 가능 = 경유 개구부가 비었거나 문으로 채워짐. 외부–S2 는 창 Wi1 이라 "보임"만이다. 외부에서 깊이를 세면 S1 은 1, S2 는 2 이고, 이것이 D2 의 "들어가는 실"(S2)을 정한다. 근거 C16~C18, C21~C24.',
  F5: '그림 5. 공유 경계 쌍의 구간 좌표(축 2 부근 확대). 파란 세로선은 개구부 O2 의 자리, 곧 S1 과 S2 가 함께 가진 가상 경계다. (a) #17 의 임시 값처럼 구간을 실 윤곽의 변 방향으로 재면 S1 의 변 2 는 남 → 북, S2 의 변 2 는 북 → 남으로 돌아 같은 O2 가 2.0~2.9 와 2.1~3.0 으로 적힌다. (b) 벽 경로 s(W5 는 남 → 북)로 재면 쌍의 두 행이 같은 값을 갖고, 어느 실 쪽인지는 면(왼쪽·오른쪽)이 말한다. 근거 C16, C17, C25.',
  F6: '그림 6. 같은 plan.json 에서 계산한 단면 X–X(절단선 y = 2.45, 북쪽을 봄, 임시 값). 굵은 선과 채움은 절단된 슬래브 F1·F2 와 벽 W4·W5·W2 다. 같은 재료군(작업 가설)이라 한 윤곽으로 합쳤다. W5 는 문 머리 2.1 위만, W2 는 창 아래 0.9 와 머리 위만 잘린다. 문 D2 의 문짝은 북쪽 잼에 붙어 S2 쪽으로 열려 있어 너머로 보이고, 창 Wi1 은 틀·유리·창대가 잘린다. 기둥은 절단선 위에 없어 북쪽 모서리 C1B·C3B 의 면만 너머로 보인다. 레벨선 L1·L2 와 격자 축 1·2·3 은 일점쇄선이다. 벽·기둥 위끝 2.80, 천장고 2.80, 문 머리 2.1 은 모두 plan.json 의 칸에서 계산했다. 근거 C26~C33, C35.',
  F7: '그림 7. 외벽 W4 위아래 확대: 단면에서 새로 드러난 G12 와 커진 G10. (a) 벽 정의서 기본값대로 위끝을 L2(3.00)까지 올리면 슬래브 F2(2.80~3.00)와 0.2 겹친다(파란 테두리). (b) 이 보고서의 임시 값: 위끝 = F2 아랫면 2.80. 같은 재료군이라 한 포셰다. 슬래브는 축에서 0.3 바깥(#17 G10 임시 값)까지라 벽 바깥 면보다 0.2 내민다. (c) 재료군이 다르면 벽과 슬래브 사이에 경계선(파란 선)이 남는다. (d) 슬래브 가장자리를 벽 바깥 면에 맞추면 내밂이 없어진다(흐린 선은 (b) 의 내민 부분). 근거 C26~C29, C34, C36.',
  F8: '그림 8. 같은 절단선, 보는 방향만 다른 두 단면. (a) 북쪽을 봄(이 보고서의 임시 값): 문 D2 의 문짝과 북쪽 기둥 C1B·C3B 의 모서리가 너머로 보인다. (b) 남쪽을 봄: x 가 뒤집히고, 문짝 D2 는 등 뒤라 사라지며, 대신 외벽 W1 의 문 O1·D1 과 남쪽 기둥 C1A·C3A 가 보인다. 절단선만으로는 단면이 하나로 정해지지 않는다(G13). 근거 C31, C37.',
  F9: '그림 9. 단면에서 문짝의 상태(W5 문 부근 확대, 북쪽을 봄). (a) 평면처럼 90° 열림: 문짝이 절단면 너머 북쪽 잼에 서 있어 가는 선 사각형으로 보인다(이 보고서의 임시 값). (b) 3D 기본값처럼 닫힘(0°): 문짝이 절단면에 잘려 얇은 띠가 된다(파란 영역). (c) 문짝을 그리지 않고 잼만 그린다. 문 정의서는 평면 90°, 3D 0° 만 적고 단면 값이 없다(G14). 근거 C30, C38.',
};

const figures = [figPlan(), figGaps(), figT(), figAdj(), figPair(), figSection(), figTop(), figLook(), figDoorState()].map((f) => ({ id: f.id, caption: CAP[f.id], ...f }));
const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = figures;
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');
console.log(`도판 ${figures.length}장 생성. 검사 통과: 안목 면적 ${spaces.map((s) => `${s.id} ${s.area.net}`).join(', ')}, 인접 ${ADJ.length}행, 순진한 인접 ${NAIVE.map((e) => `${e.a}–${e.b}(${e.via.join('·')})`).join(', ')}`);
