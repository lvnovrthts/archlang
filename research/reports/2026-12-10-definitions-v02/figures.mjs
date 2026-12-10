#!/usr/bin/env node
// #31 도판 생성: 정의서 v0.2 값으로 다시 쓴 plan.json 하나에서 평면·단면 도판 좌표를 계산해 data.json 의 figures 를 채운다.
// #29 의 figures.mjs(research/reports/2026-12-09-two-room-plan-section/)를 복사해 고친 것이다. #29 폴더는 고치지 않았다.
// 엔진이 아니다. 명세 시험용 일회성 계산을 재현할 수 있게 남긴 것이다(0단계, 보고서 도판 파이프라인).
// 사용법: node research/reports/2026-12-10-definitions-v02/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 검사(다르면 멈춘다): 안목 면적, 인접·통행 가능, 벽·기둥과 위 슬래브의 겹침(v0.1 은 0.2, v0.2 는 0), 개구부 s 의 유효 구간,
//   #29 plan.json 과 이 plan.json 의 gap·temp 표시 칸 수.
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

// 높이(ADR-0018, 정의서 v0.2): 벽·기둥 위끝 = 바로 위 수평 부재(보 → 슬래브 → 위 레벨)의 아랫면 + top_offset.
// 이 평면에는 보가 없으므로 F2 아랫면이다. v01 은 정의서 v0.1 기본값(위 레벨까지).
const slabAt = (lv) => ofType('slab').find((s) => param(s, 'level') === lv);
const slabBottom = (id) => slabTop(id) - param(id, 'thickness');
const topOf = (variant = 'v02') => (variant === 'v01' ? elev('L2') : slabBottom(slabAt('L2')) + param('C1A', 'top_offset'));
if (!String(param('C1A', 'top_ref')).startsWith('F2')) throw new Error('top_ref 가 F2 가 아니다');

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
for (const s of spaces) if (!near(s.bt.top, topOf())) throw new Error(`${s.id} top 이 v0.2 위끝과 다르다`);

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

// ---------- 검사 3: 개구부 s 의 유효 구간(G6, 정의서 v0.2) ----------
// 경로 시작점(축 교점)에서 시작 쪽 잼까지 잰 s 와 폭이, 숙주 경로 위에서 다른 몸체(기둥, 맞댄 벽)가 차지한 구간과 겹치면 안 된다.
function blockedOn(w) {
  const out = [];
  const others = [...columns.map((c) => ({ id: c.id, r: colRect(c) })), ...walls.filter((x) => x !== w).map((x) => ({ id: x.id, r: wallRect(x) }))];
  for (const o of others) {
    const [x0, y0, x1, y1] = o.r;
    // 경로 위의 점을 촘촘히 보며 몸체 안에 드는 s 구간을 찾는다(직교 벽만)
    let a = null;
    for (let k = 0; k <= Math.round(w.len * 100); k++) {
      const s = k / 100, p = at(w, s);
      const inside = p[0] > x0 + 1e-9 && p[0] < x1 - 1e-9 && p[1] > y0 + 1e-9 && p[1] < y1 - 1e-9;
      if (inside && a === null) a = s;
      if (!inside && a !== null) { out.push({ id: o.id, s: [r3(Math.max(0, a - 0.01)), r3(s)] }); a = null; }
    }
    if (a !== null) out.push({ id: o.id, s: [r3(Math.max(0, a - 0.01)), r3(w.len)] });
  }
  return out;
}
const S_CHECK = openings.map((o) => {
  const bl = blockedOn(o.host);
  const hit = bl.find((b) => o.s < b.s[1] - 1e-9 && o.s + o.w > b.s[0] + 1e-9);
  if (hit) throw new Error(`${o.id}: s ${o.s}~${o.s + o.w} 가 ${hit.id} 몸체(${hit.s}) 와 겹친다`);
  return { id: o.id, host: o.host.id, s: [o.s, r3(o.s + o.w)], blocked: bl.map((b) => `${b.id} ${b.s[0]}~${b.s[1]}`) };
});

// ---------- 검사 4: gap·temp 표시 칸 수(#29 → v0.2) ----------
const OLD = JSON.parse(readFileSync(join(DIR, '..', '2026-12-09-two-room-plan-section', 'plan.json'), 'utf8'));
function marks(pl) {
  const cells = [];
  for (const e of pl.elements) for (const c of Object.values(e.params || {})) cells.push(c);
  cells.push(...pl.relations);
  for (const v of pl.views) for (const c of Object.values(v)) if (c && typeof c === 'object' && !Array.isArray(c)) cells.push(c);
  const n = (k) => cells.filter((c) => k in c).length;
  const ids = new Set(cells.filter((c) => 'gap' in c).flatMap((c) => [].concat(c.gap)));
  return { gap: n('gap'), temp: n('temp'), hyp: n('hypothesis'), ids: [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))) };
}
const M0 = marks(OLD), M1 = marks(plan);
const VERD = Object.fromEntries(plan.gaps.map((g) => [g.id, g.verdict.v]));
for (const id of M1.ids) if (VERD[id] !== '다른 카드로') throw new Error(`${id}: 판정은 ${VERD[id]} 인데 gap 표시가 남았다`);
for (const g of plan.gaps) if (g.verdict.v !== '다른 카드로' && M1.ids.includes(g.id)) throw new Error(`${g.id} 표시가 남았다`);
const OLD_F2 = OLD.elements.find((e) => e.id === 'F2').params.outline.v;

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

// ---------- 단면 ----------
// variant: 'v02'(정의서 v0.2) / 'v01'(정의서 v0.1 기본값: 위끝 = 위 레벨, 슬래브 윤곽 = #29 임시 값)
function section({ look = 1, variant = 'v02', doorAngle = 90, merge = true, win = null, ground = variant === 'v02' } = {}) {
  const y0 = SEC_Y;
  const zTop = topOf(variant);
  const cut = [];
  for (const id of ofType('slab')) {
    const ol = variant === 'v01' ? OLD_F2 : param(id, 'outline');
    const [x0, ya, x1, yb] = bbox(ol);
    if (ya < y0 && y0 < yb) cut.push({ id, kind: 'slab', r: [x0, slabTop(id) - param(id, 'thickness'), x1, slabTop(id)] });
  }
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
    for (const [a, b] of spans) cut.push({ id: w.id, kind: 'wall', r: [x0, a, x1, b] });
  }
  for (const c of columns) if (c.c[1] - c.d / 2 < y0 && y0 < c.c[1] + c.d / 2) cut.push({ id: c.id, kind: 'column', r: [c.c[0] - c.b / 2, 0, c.c[0] + c.b / 2, zTop] });
  const X = (x) => r3(look === 1 ? x : U['1'] + U['3'] - x);
  const tr = (r) => [Math.min(X(r[0]), X(r[2])), r[1], Math.max(X(r[0]), X(r[2])), r[3]];
  const inWin = (r) => (win ? clip(r, win) : r);
  // 겹침: 수직 부재 ∩ 슬래브
  const overlaps = [];
  for (const a of cut.filter((c) => c.kind !== 'slab')) for (const b of cut.filter((c) => c.kind === 'slab')) {
    const r = [Math.max(a.r[0], b.r[0]), Math.max(a.r[1], b.r[1]), Math.min(a.r[2], b.r[2]), Math.min(a.r[3], b.r[3])];
    if (valid(r)) overlaps.push({ a: a.id, b: b.id, r });
  }
  const s = [];
  for (const sp of spaces) {
    const xsAt = [];
    sp.net.forEach((p, i) => {
      const q = sp.net[(i + 1) % sp.net.length];
      if ((p[1] - y0) * (q[1] - y0) < 0 && near(p[0], q[0])) xsAt.push(p[0]);
    });
    if (xsAt.length < 2) continue;
    const r = inWin(tr([Math.min(...xsAt), sp.bt.bottom, Math.max(...xsAt), Math.min(zTop, slabBottom(slabAt('L2')))]));
    if (valid(r)) s.push(poly(rectPts(r), 'space'));
  }
  const cutRects = cut.map((c) => inWin(tr(c.r))).filter(valid);
  if (merge) s.push(...union(cutRects, []).map((p) => poly(p, 'cut')));
  else s.push(...cutRects.map((r) => poly(rectPts(r), 'cut')));
  if (!merge) for (const o of overlaps) { const r = inWin(tr(o.r)); if (valid(r)) s.push(poly(rectPts(r), 'accent')); }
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
      const outDir = -w.left[0];
      const bx = (side, len) => [xc + side * w.t / 2, xc + side * (w.t / 2 + len)].sort((a, b) => a - b);
      const [o0, o1] = bx(outDir, sb.outside), [i0, i1] = bx(-outDir, sb.inside);
      s.push(poly(rectPts(tr([o0, o.sill - sb.thickness, o1, o.sill])), 'opening'), poly(rectPts(tr([i0, o.sill - sb.thickness, i1, o.sill])), 'opening'));
    }
    if (kindOf(o.fill) === 'door') {
      const d = doorPlan(o.fill);
      if (doorAngle === 90 && Math.sign(d.hinge[1] - y0) === look) {
        const xs = [d.hinge[0], d.hinge[0] + d.fvec[0] * o.w].sort((a, b) => a - b);
        s.push(poly(rectPts(inWin(tr([xs[0], o.sill, xs[1], o.sill + o.h]))), 'opening'));
      }
    }
  }
  for (const c of columns) {
    if (Math.sign(c.c[1] - y0) !== look) continue;
    for (const x of [c.c[0] - c.b / 2, c.c[0] + c.b / 2]) {
      if (win && (x < win[0] || x > win[2])) continue;
      s.push(line([[X(x), 0], [X(x), zTop]], 'beyond'));
    }
  }
  if (ground) {
    const gz = elev('GL');
    const xs = cut.filter((c) => c.kind === 'slab').flatMap((c) => [c.r[0], c.r[2]]);
    const [bx0, bx1] = [Math.min(...xs, ...cut.map((c) => c.r[0])), Math.max(...xs, ...cut.map((c) => c.r[2]))];
    const segs = [[-1.3, bx0], [bx1, 11.3]].map(([a, b]) => (win ? [Math.max(a, win[0]), Math.min(b, win[2])] : [a, b])).filter(([a, b]) => b - a > 1e-9);
    for (const [a, b] of segs) s.push(poly(rectPts([X(a), gz - 0.04, X(b), gz]), 'cut'));
  }
  return { shapes: s, X, zTop, overlaps };
}
// 검사 5: v0.1 기본값이면 벽·기둥이 위 슬래브와 겹치고(0.2), v0.2 면 겹치지 않는다
{
  const o1 = section({ variant: 'v01', merge: false }).overlaps, o2 = section({ variant: 'v02', merge: false }).overlaps;
  if (!o1.length || o1.some((o) => !near(o.r[3] - o.r[1], 0.2))) throw new Error('v0.1 겹침이 예상(0.2)과 다르다');
  if (o2.length) throw new Error(`v0.2 에서 겹침이 남았다: ${o2.map((o) => `${o.a}∩${o.b}`).join(', ')}`);
  if (rels('rests_on').find((r) => r.subj === 'F2').obj.some((id) => !near(slabBottom('F2'), topOf()))) throw new Error('F2 rests_on 이 거짓');
}
function sectionOrder(X, { labels = true, x0 = -1.3, x1 = 11.3 } = {}) {
  const s = [];
  for (const lv of ofType('level').filter((l) => param(l, 'kind') !== '지반')) {
    const z = elev(lv);
    s.push(line([[x0, z], [x1, z]], 'axis'));
    if (labels) s.push(text([-0.5, z + 0.22], `${lv} ${z === 0 ? '±' : '+'}${z.toFixed(2)}`, { anchor: 'end' }));
  }
  for (const [tag, x] of Object.entries(U)) s.push(line([[X(x), -0.45], [X(x), 3.35]], 'axis'), { kind: 'circle', at: [X(x), -0.95], r: 0.3, role: 'note', label: tag });
  return s;
}
const SEC_DX = 2.1, SEC_DY = 1.4, SEC_W = 13.8, SEC_H = 5.0;

// ---------- 그림 1: 빈칸 판정 ----------
const SHORT = {
  G1: '절단 높이', G2: '격자 축 방향', G3: '경로 끝·모서리', G4: '재료군', G5: '벽 경로 방향', G6: '개구부 기준 잼', G7: '문 여는 쪽·손',
  G8: '창대·문턱 치수', G9: '경계 단위', G10: '슬래브 윤곽', G11: '면적 표기', G12: '벽·기둥 위끝', G13: '단면 뷰', G14: '단면의 문짝',
  G15: '지반선', G16: '경계 면·반대편', G17: '공유 구간 좌표', G18: '인접 기록', G19: '통행 가능·외부',
};
const BYSHORT = (g) => ({ G6: 'ADR-0017 3·0011 1에서' }[g.id] || g.verdict.by.replace(/\(.*\)/, '').replace('결정 ', '').trim());
function figVerdict() {
  const cols = [['닫힘', 'zone'], ['작업 가설', 'mass'], ['다른 카드로', 'ghost']];
  const CW = 4.6, GAP = 0.3, BH = 0.95, TOP = 10.0;
  const s = [];
  cols.forEach(([v, role], ci) => {
    const x0 = ci * (CW + GAP);
    const list = plan.gaps.filter((g) => g.verdict.v === v);
    s.push(text([x0 + CW / 2, TOP - 0.1], `${v} ${list.length}`, { size: 'l' }));
    list.forEach((g, k) => {
      const y1 = TOP - 0.6 - k * (BH + 0.12), y0 = y1 - BH;
      s.push(poly([[x0, y0], [x0 + CW, y0], [x0 + CW, y1], [x0, y1]], role));
      s.push(text([x0 + 0.15, y1 - 0.3], `${g.id} ${SHORT[g.id]}`, { anchor: 'start' }));
      s.push(text([x0 + 0.15, y0 + 0.25], BYSHORT(g), { anchor: 'start', role: 'note' }));
    });
  });
  return { id: 'F1', view: 'diagram', wide: true, width: 3 * CW + 2 * GAP, height: TOP + 0.2, shapes: s };
}

// ---------- 그림 2: v0.2 평면과 바뀐 자리 ----------
const PLAN_DX = 1.9, PLAN_DY = 1.3, PLAN_W = 14.0, PLAN_H = 8.2;
function figPlan() {
  const s = [];
  s.push(...planOrder());
  s.push(slabEdge('F1'));
  for (const sp of spaces) s.push(poly(sp.net, 'space'));
  s.push(...planCut(), ...planFills(), ...sectionMark());
  s.push(text([3.0, 3.35], 'S1 실 1', { size: 'l' }), text([8.05, 4.1], 'S2 실 2', { size: 'l' }));
  // 닫힘(파란 원), 작업 가설(파란 글자)
  s.push({ kind: 'circle', at: [6, 0], r: 0.42, role: 'zone' }, { kind: 'circle', at: [6, 5], r: 0.42, role: 'zone' }, { kind: 'circle', at: [0, 0], r: 0.5, role: 'zone' });
  s.push(text([6.0, -0.78], 'G3·G4 T 합침', { role: 'accent' }), text([-0.5, -0.78], 'G4 기둥 80 > 벽 50', { role: 'accent', anchor: 'start' }));
  s.push({ kind: 'dim', points: [[6.0, 0.0], [6.0, 2.0]], offset: -0.45, text: 'G6 s 2.0' });
  s.push(line([[6.25, 0.0], [6.25, 0.1]], 'accent'), text([6.9, 0.38], '막힘 0~0.1', { role: 'accent', anchor: 'start' }));
  s.push({ kind: 'arrow', points: [[6.0, 3.1], [6.0, 4.45]], role: 'accent' }, text([5.8, 4.25], 'H2 남 → 북', { role: 'accent', anchor: 'end' }));
  s.push(text([7.15, 2.0], 'H3 D2 → S2', { role: 'accent', anchor: 'start' }), text([2.05, 0.6], 'H3 D1 → S1', { role: 'accent', anchor: 'start' }));
  s.push(text([9.7, 1.45], 'H4 창대', { role: 'accent', anchor: 'end' }));
  s.push(text([-0.3, 1.2], 'H5 슬래브 =', { role: 'accent', anchor: 'end' }), text([-0.3, 0.8], '벽 바깥 면', { role: 'accent', anchor: 'end' }));
  s.push(text([3.0, 2.75], 'G9·G11·G16~19 → #32·#35', { role: 'note' }));
  return { id: 'F2', view: 'plan', units: 'm', wide: true, width: PLAN_W + 1.6, height: PLAN_H, shapes: place(s, PLAN_DX + 1.6, PLAN_DY) };
}

// ---------- 그림 3: 단면 전/후 (부재별 윤곽, 위아래로 쌓음) ----------
function figBeforeAfter() {
  const one = (variant, title) => {
    const { shapes, X } = section({ variant, merge: false });
    const s = [...sectionOrder(X), ...shapes];
    s.push(text([3.0, 1.4], 'S1'), text([8.45, 1.4], 'S2'), text([-1.2, 3.85], title, { size: 'l', anchor: 'start' }));
    if (variant === 'v01') s.push(text([11.3, 3.85], '겹침 0.2 (W4·W5·W2 ∩ F2)', { role: 'accent', anchor: 'end' }));
    else s.push(text([11.3, 3.85], '겹침 없음, 위끝 2.80', { role: 'accent', anchor: 'end' }), text([-1.2, -0.45], 'GL', { role: 'note', anchor: 'start' }));
    return s;
  };
  const shapes = [...place(one('v01', '(a) 정의서 v0.1 기본값'), SEC_DX, SEC_DY + 5.4), ...place(one('v02', '(b) 정의서 v0.2'), SEC_DX, SEC_DY)];
  return { id: 'F3', view: 'section', units: 'm', wide: true, width: SEC_W, height: SEC_H + 5.4, shapes };
}

// ---------- 그림 4: v0.2 로 다시 그린 단면 ----------
function figSection() {
  const { shapes, X } = section({ look: 1 });
  const s = [...sectionOrder(X), ...shapes];
  s.push(text([3.0, 1.55], 'S1 실 1', { size: 'l' }), text([3.0, 1.05], `천장고 ${SP.S1.bt.height.toFixed(2)}`, { role: 'note' }));
  s.push(text([8.45, 1.55], 'S2 실 2', { size: 'l' }), text([8.45, 1.05], `천장고 ${SP.S2.bt.height.toFixed(2)}`, { role: 'note' }));
  s.push(text([0, 3.28], 'W4', { role: 'note' }), text([6, 3.28], 'W5', { role: 'note' }), text([10, 3.28], 'W2', { role: 'note' }), text([3.0, 3.28], 'F2', { role: 'note' }), text([3.0, -0.48], 'F1', { role: 'note' }));
  s.push(text([6.55, 1.2], 'D2', { role: 'note' }), text([9.7, 0.55], 'Wi1', { role: 'note', anchor: 'end' }));
  s.push(text([-1.25, -0.45], `GL ${elev('GL').toFixed(2)}`, { role: 'note', anchor: 'start' }));
  s.push({ kind: 'dim', points: [[5.9, 0], [5.9, 2.1]], offset: 0.4 });
  s.push({ kind: 'dim', points: [[10.1, 0], [10.1, 0.9]], offset: -0.55 }, { kind: 'dim', points: [[10.1, 0.9], [10.1, 2.1]], offset: -0.55 }, { kind: 'dim', points: [[10.1, 2.1], [10.1, 2.8]], offset: -0.55 });
  return { id: 'F4', view: 'section', units: 'm', wide: true, width: SEC_W, height: SEC_H, shapes: place(s, SEC_DX, SEC_DY) };
}

// ---------- 그림 5: 접합 정리 v0.2 (재료군 + 우선순위 기본값 + 관계 덮어쓰기) ----------
function figJoint() {
  const win = [4.7, -0.7, 7.3, 1.5];
  const W1r = clip(wallRect(W.W1), win), W5ext = clip(wallRect(W.W5), win);
  const order = [line([[4.7, 0], [7.3, 0]], 'axis'), line([[6, -0.7], [6, 1.5]], 'axis')];
  const lab = (a, b) => [text([5.1, -0.45], a, { role: 'note' }), text([6.25, 1.15], b, { role: 'note', anchor: 'start' })];
  const P = (shapes, title, la = 'W1', lb = 'W5') => ({ title, width: 2.6, height: 2.2, shapes: place([...order, ...shapes, ...lab(la, lb)], -4.7, 0.7) });
  const C = [5.7, -0.3, 6.3, 0.3];
  return {
    id: 'F5', view: 'plan', units: 'm',
    panels: [
      P(union([W1r, W5ext], []).map((p) => poly(p, 'cut')), '같은 재료군: 합침'),
      P([poly(rectPts(W1r), 'cut'), poly(rectPts(clip([5.9, 0.1, 6.1, 5], win)), 'cut'), line([[5.9, 0.1], [6.1, 0.1]], 'accent')], '다름, 50 = 50: 이어지는 W1'),
      P([poly(rectPts(clip([4.7, -0.1, 5.9, 0.1], win)), 'cut'), poly(rectPts(clip([6.1, -0.1, 7.3, 0.1], win)), 'cut'), poly(rectPts(clip([5.9, -0.1, 6.1, 5], win)), 'cut'), line([[5.9, -0.1], [5.9, 0.1]], 'accent'), line([[6.1, -0.1], [6.1, 0.1]], 'accent')], '관계가 덮어씀: W5 > W1'),
      P([poly(rectPts(C), 'cut'), poly(rectPts(clip([4.7, -0.1, 5.7, 0.1], win)), 'cut'), poly(rectPts(clip([6.3, -0.1, 7.3, 0.1], win)), 'cut'), poly(rectPts(clip([5.9, 0.3, 6.1, 5], win)), 'cut'), line([[5.7, -0.1], [5.7, 0.1]], 'accent'), line([[5.9, 0.3], [6.1, 0.3]], 'accent')], '다름, 기둥 80 > 벽 50'),
    ],
  };
}

// ---------- 그림 6: 외벽 W4 위아래 확대 (G10·G12·G15) ----------
function figEdge() {
  const win = [-1.1, -0.5, 1.1, 3.4];
  const order = [line([[-1.1, 0], [1.1, 0]], 'axis'), line([[-1.1, 3.0], [1.1, 3.0]], 'axis'), line([[0, -0.5], [0, 3.35]], 'axis')];
  const sp = poly(rectPts([0.1, 0, 1.1, 2.8]), 'space');
  const labs = [text([-1.05, 3.2], 'L2', { role: 'note', anchor: 'start' }), text([-1.05, 0.2], 'L1', { role: 'note', anchor: 'start' })];
  const P = (shapes, title) => ({ title, width: 2.2, height: 3.9, shapes: place([sp, ...order, ...shapes, ...labs], 1.1, 0.5) });
  const F1o = clip([-0.3, -0.2, 10.3, 0], win), F2o = clip([-0.3, 2.8, 10.3, 3.0], win);
  const F1n = clip([-0.1, -0.2, 10.1, 0], win), F2n = clip([-0.1, 2.8, 10.1, 3.0], win);
  const wallTo = (z) => [-0.1, 0, 0.1, z];
  const gl = poly(rectPts([-1.1, elev('GL') - 0.04, -0.1, elev('GL')]), 'cut');
  return {
    id: 'F6', view: 'section', units: 'm',
    panels: [
      P([poly(rectPts(F1o), 'cut'), poly(rectPts(F2o), 'cut'), poly(rectPts(wallTo(3.0)), 'cut'), poly(rectPts([-0.1, 2.8, 0.1, 3.0]), 'accent'), text([0.25, 3.25], '겹침', { role: 'accent', anchor: 'start' }), text([-0.35, 2.45], '내밂 0.2', { role: 'accent', anchor: 'end' })], 'v0.1 기본값'),
      P([...union([F1n, F2n, wallTo(2.8)], []).map((p) => poly(p, 'cut')), gl, text([0.6, 2.45], '2.80', { role: 'note' }), text([-0.6, -0.5], 'GL', { role: 'note' })], 'v0.2 (같은 재료군)'),
      P([poly(rectPts(F1n), 'cut'), poly(rectPts(F2n), 'cut'), poly(rectPts(wallTo(2.8)), 'cut'), gl, line([[-0.1, 2.8], [0.1, 2.8]], 'accent'), line([[-0.1, 0], [0.1, 0]], 'accent'), text([0.6, 2.45], '경계선', { role: 'accent' })], 'v0.2 (재료군 다름)'),
      P([...union([F1n, clip([-1.0, 2.8, 10.1, 3.0], win), wallTo(2.8)], []).map((p) => poly(p, 'cut')), gl, text([-0.55, 2.5], '내밂 0.9', { role: 'accent' })], 'v0.2 내민 슬래브'),
    ],
  };
}

// ---------- 그림 7: 보 정의서 — 지지 사슬 셋과 위끝 (ADR-0018) ----------
function figBeam() {
  const T = 0.2, LV = 3.0, BD = 0.5;
  const base = (shapes, title) => ({ title, width: 4.4, height: 4.0, shapes: place([line([[-0.2, LV], [4.2, LV]], 'axis'), line([[-0.2, 0], [4.2, 0]], 'axis'), line([[0.3, -0.3], [0.3, 3.4]], 'axis'), line([[3.7, -0.3], [3.7, 3.4]], 'axis'), text([-0.15, LV + 0.22], 'L2', { role: 'note', anchor: 'start' }), ...shapes], 0.2, 0.4) });
  const slab = [-0.2, LV - T, 4.2, LV];
  const colAt = (x, z) => [x - 0.25, 0, x + 0.25, z];
  const beam = [0.05, LV - T - BD, 3.95, LV - T];
  const lab = (z, t) => text([2.0, z], t, { role: 'accent' });
  return {
    id: 'F7', view: 'section', units: 'm',
    panels: [
      base([poly(rectPts(slab), 'cut'), poly(rectPts(beam), 'cut'), poly(rectPts(colAt(0.3, LV - T - BD)), 'cut'), poly(rectPts(colAt(3.7, LV - T - BD)), 'cut'),
        line([[0.05, LV - T], [3.95, LV - T]], 'accent'), line([[0.05, LV - T - BD], [0.55, LV - T - BD]], 'accent'), line([[3.45, LV - T - BD], [3.95, LV - T - BD]], 'accent'),
        text([2.0, LV - T - BD / 2], '보', { role: 'note' }), lab(1.2, '기둥 → 보 → 슬래브')], '라멘'),
      base([poly(rectPts(slab), 'cut'), poly(rectPts([0.2, 0, 0.4, LV - T]), 'cut'), poly(rectPts([3.6, 0, 3.8, LV - T]), 'cut'), line([[0.2, LV - T], [0.4, LV - T]], 'accent'), line([[3.6, LV - T], [3.8, LV - T]], 'accent'), lab(1.2, '벽 → 슬래브')], '벽식'),
      base([poly(rectPts(slab), 'cut'), poly(rectPts(colAt(0.3, LV - T)), 'cut'), poly(rectPts(colAt(3.7, LV - T)), 'cut'), line([[0.05, LV - T], [0.55, LV - T]], 'accent'), line([[3.45, LV - T], [3.95, LV - T]], 'accent'), lab(1.2, '기둥 → 슬래브')], '무량판'),
      base([...union([slab, [0.05, LV - BD, 3.95, LV]], []).map((p) => poly(p, 'cut')), poly(rectPts(colAt(0.3, LV - BD)), 'cut'), poly(rectPts(colAt(3.7, LV - BD)), 'cut'), poly(rectPts([0.05, LV - T, 3.95, LV]), 'ghost'), text([2.0, LV - BD / 2 - 0.1], '보 = 레벨', { role: 'note' }), lab(1.2, '열린 질문')], '보 윗면 = 레벨'),
    ],
  };
}

// ---------- 캡션 ----------
const CAP = {
  F1: `그림 1. 생성 시험 두 번(#17, #29)이 찾은 빈칸 19곳의 판정. 파란 칸은 12-09 회의 결정(ADR-0017·0018 초안)으로 닫힌 것, 회색 칸은 결정 요청의 추천안을 작업 가설(H-31-1~7)로 넣어 닫은 것, 흐린 칸은 관계 모델(#32)·뷰 원자(12-12 조립 회의)·기본설계 면적 기준(#35)으로 넘긴 것이다. 칸 아래 줄은 닫은 근거나 넘긴 곳이다. 번호는 #29 plan.json 의 gaps 와 같다. 근거 C1~C7, C11.`,
  F2: `그림 2. 정의서 v0.2 값으로 다시 쓴 plan.json 에서 계산한 평면(1F, 절단 높이 1.2 는 아직 임시 값 G1). 파란 원은 회의 결정으로 닫힌 자리다: T 접합 두 곳은 재료군이 같아 합치고(G3·G4), 모서리 기둥은 우선순위 기본값 80 이 벽 50 을 이긴다. 치수 G6 은 개구부 O2 의 s 를 축 교점에서 시작 쪽 잼까지 잰 값이고, 처음 0.1 은 W1 몸체가 막은 구간이라 s 가 그 밖에 있어야 한다(figures.mjs 가 검사). 파란 글자 H2~H5 는 작업 가설: W5 경로 방향(내벽은 좌표가 커지는 쪽), 문 여는 쪽(D1 은 실 쪽, D2 는 통행 깊이가 깊은 S2 쪽), 창대 치수, 슬래브 가장자리(외벽 바깥 면). #29 그림 1 과 모양이 달라진 곳은 슬래브 F1 가장자리뿐이고, 벽 바깥 면과 겹쳐 따로 보이지 않는다. 근거 C3, C4, C15, C16, C21.`,
  F3: `그림 3. 같은 절단선(y = 2.45, 북쪽을 봄)에서 부재마다 따로 그린 단면. 재료군이 같아도 합치지 않고 윤곽을 하나씩 그려 겹침을 드러냈다. (a) 정의서 v0.1 기본값(벽·기둥 위끝 = 위 레벨 L2 3.00)이면 벽 W4·W5·W2 가 위 슬래브 F2(2.80~3.00)와 0.2 겹친다(파란 칸). 슬래브는 #29 임시 값대로 축에서 0.3 내민다. (b) 정의서 v0.2(위끝 = 바로 위 수평 부재의 아랫면, ADR-0018)이면 위끝이 2.80 이 되어 겹침이 없고, 'F2 가 벽·기둥에 얹힌다'는 지지 관계가 데이터에서 참이다. 슬래브 끝은 외벽 바깥 면에 맞고(H-31-5), 바깥에 지반선 GL 이 생겼다(H-31-7). figures.mjs 가 두 경우의 겹침(0.2, 0)을 계산해 다르면 멈춘다. 근거 C5, C10, C14, C18.`,
  F4: `그림 4. 정의서 v0.2 로 다시 그린 단면 X–X(같은 재료군이라 한 포셰로 합침). #29 그림 6 과 달라진 곳은 셋이다. 벽·기둥 위끝 2.80 이 임시 값이 아니라 정의서 규칙에서 나오고, 슬래브 F1·F2 가 외벽 바깥 면에서 끝나며, 건물 바깥에 지반선 GL −0.20 이 있다. 문 D2 의 문짝은 단면 기본값 90° 로 북쪽 잼에 서 있다(H-31-6). 천장고 2.80, 문 머리 2.1, 창대 0.9 는 plan.json 의 칸에서 계산했다. 근거 C5, C14, C17.`,
  F5: `그림 5. T 접합의 정리 규칙 v0.2(W1 이 이어지고 W5 가 끝남, 경로 끝은 축 교점). 재료군은 요소 속성, 우선순위는 요소 기본값을 맞댐 관계가 접합마다 덮어쓰는 IFC 꼴이다. (a) 재료군이 같으면 W5 를 W1 기준선 너머 반두께까지 늘려 합친다. (b) 재료군이 다르고 기본값이 같으면(벽 50 = 50) 이어지는 쪽(IFC 의 Relating, ATPATH)이 이겨 W5 가 W1 면에서 끝나고 경계선(파란 선)이 남는다. (c) 맞댐 관계가 우선순위를 덮어쓰면(W5 > W1) W1 이 W5 면에서 끊긴다. IFC RelatingPriorities·RelatedPriorities 와 같은 자리다. (d) 교점에 기둥이 있고 재료군이 다르면 기둥 80 이 벽 50 을 이겨 벽들이 기둥 면에서 끝난다. 근거 C3, C4, C24~C27.`,
  F6: `그림 6. 외벽 W4 위아래 확대: 빈칸 G10·G12·G15. (a) 정의서 v0.1 기본값: 벽이 L2 까지 서서 슬래브 F2 와 겹치고(파란 칸), 슬래브가 축에서 0.3, 벽 바깥 면에서 0.2 내민다(#29 임시 값). (b) v0.2, 같은 재료군: 벽 위끝 = F2 아랫면 2.80, 슬래브 끝 = 외벽 바깥 면(edge_offset 0), 지반선 GL. (c) v0.2, 재료군이 다름: 벽과 슬래브 사이에 경계선이 남는다. 위아래 모두 수평 부재가 이긴다(ADR-0018 은 우선순위가 아니라 위끝 규칙으로 정한다). (d) 발코니처럼 내밀 때는 edge_offset 을 적는다(여기서는 0.9, 예시). 근거 C5, C20, C38, C40.`,
  F7: `그림 7. 보 정의서 초안의 지지 사슬 세 가지와 대안 하나(ADR-0018 결정 2, 개념 단면, 같은 축척). 굵은 채움은 절단된 부재, 파란 선은 '수직 부재 위끝 = 바로 위 수평 부재 아랫면'이 적용된 자리다. (a) 라멘: 기둥 → 보 → 슬래브. 보 윗면 = 슬래브 아랫면, 기둥 위끝 = 보 아랫면. (b) 벽식: 벽 → 슬래브. (c) 무량판: 기둥 → 슬래브. (d) 보 윗면을 슬래브 윗면(레벨)에 맞추고 겹친 부분(흐린 선)을 같은 재료군으로 합치는 모델링 관행. 이 경우 보 춤 안에 슬래브가 들어간다. 정의서 초안은 (a)를 기본값으로 두고 (d)를 열린 질문으로 남겼다. 치수(보 춤 0.5, 슬래브 0.2)는 예시다. 근거 C6, C29, C34, C41.`,
};

const figures = [figVerdict(), figPlan(), figBeforeAfter(), figSection(), figJoint(), figEdge(), figBeam()].map((f) => ({ id: f.id, caption: CAP[f.id], ...f }));
const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = figures;
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');
console.log(`도판 ${figures.length}장 생성. 검사 통과: 안목 면적 ${spaces.map((s) => `${s.id} ${s.area.net}`).join(', ')}, 인접 ${ADJ.length}행, 위끝 ${topOf()}(v0.1 ${topOf('v01')}),`);
console.log(`표시 칸: gap ${M0.gap} → ${M1.gap}, temp ${M0.temp} → ${M1.temp}, hypothesis ${M0.hyp} → ${M1.hyp}. 남은 gap ID ${M1.ids.join(' ')}`);
console.log(`s 검사: ${S_CHECK.map((c) => `${c.id}(${c.host} ${c.s.join('~')}; 막힘 ${c.blocked.join(', ')})`).join(' / ')}`);
console.log(`판정: ${['닫힘', '작업 가설', '다른 카드로'].map((v) => `${v} ${plan.gaps.filter((g) => g.verdict.v === v).length}`).join(' / ')}`);
