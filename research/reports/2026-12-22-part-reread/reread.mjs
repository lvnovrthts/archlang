#!/usr/bin/env node
// #85 부분 다시 읽기(묶기) 시험. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다. 외부 의존성 없음.
// 무엇을 하나
//   0. #68 gen.mjs 의 부분 정의 셋(DEFS), 펼치기(expand), 상태·액션(apply), 좌표 풀기(resolve)를 옮겨 쓴다(#68 파일은 실행하면 자기 결과를
//      다시 쓰므로 import 하지 않고 같은 코드를 이 파일에 둔다). 액션 '부분 묶기', '들여오기', '격자 읽어내기' 를 더한다.
//   1. 다시 읽기 = 후보 찾기(face 마다 정의별 구조 맞춤) → 불변식 검사(#68 결과 불변식 + 다시 펼침 일치) → 역할 맞추기(역할 → 원자 ID)
//      → 구성 기록(계보에 같은 역할표가 있으면 그 ID 로 되살림, 없으면 새 ID). 결과는 액션 기록에 '부분 묶기' 한 줄로 남긴다.
//   2. #68 의 풀기 넷(X1~X4)과 '모두 풀기' 상태, 고치기 넷(E1~E4)을 모두 푼 상태에서 V1·P1·H1 을 되찾는지 본다.
//   3. 부분 정의 없이 원자만 있는 손으로 그린 평면(격자 없음, 손 오차 ≤ 0.03 m)에서 격자를 읽어내고 부분을 찾는다.
//   4. 허용 오차를 바꿔 가며(문 어긋남 δ) 판정이 어떻게 갈리는지 본다. 묶은 뒤 액션 기록을 처음부터 다시 펼쳐 같은 결과인지 본다.
// 실행: node reread.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { r3 } from '../2026-12-12-dcel-local-edits/edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const clone = (x) => JSON.parse(JSON.stringify(x));
const TOL_EXACT = 0.001; // 계산 허용 오차(dcel tol)
export const TOL = 0.05; // 맞춤 허용 오차(시험값, 설정 줄의 값으로 둘 자리)
let TOLc = TOL; // 지금 다시 읽기에 쓰는 맞춤 허용 오차

// ================= 0. #68 gen.mjs 에서 옮긴 것 (DEFS, expand, state, apply, resolve) =================
const DEFS = {
  홀: { inv: ['벽은 축 위', '평지붕이고 4칸 이상이면 안쪽 교점에 기둥', '실 하나(face 하나)'], prefix: 'H' },
  현관: { inv: ['폭 ≥ 깊이', '앞·뒤 문이 가운데 축 위', '실 하나'], prefix: 'V' },
  포치: { inv: ['폭 ≥ 깊이', '뒷변 두 끝이 기댈 벽 구간 안', '앞은 열림(벽 없음)', '기둥은 앞줄 교점 위'], prefix: 'P' },
};
function expand(def, id, a) {
  const at = [], A = (o) => at.push({ ...o, id: `${id}.${o.role}`, owner: id });
  if (def === '홀') {
    const [i0, i1] = a.x, [j0, j1] = a.y;
    const X = (i) => ({ ref: `G.x${i}` }), Y = (j) => ({ ref: `G.y${j}` });
    A({ t: 'v', role: 'sw', x: X(i0), y: Y(j0) }); A({ t: 'v', role: 'se', x: X(i1), y: Y(j0) });
    A({ t: 'v', role: 'ne', x: X(i1), y: Y(j1) }); A({ t: 'v', role: 'nw', x: X(i0), y: Y(j1) });
    A({ t: 'e', role: 'w.s', path: [`${id}.sw`, `${id}.se`] }); A({ t: 'e', role: 'w.e', path: [`${id}.se`, `${id}.ne`] });
    A({ t: 'e', role: 'w.n', path: [`${id}.ne`, `${id}.nw`] }); A({ t: 'e', role: 'w.w', path: [`${id}.nw`, `${id}.sw`] });
    if (a.roof === '평' && i1 - i0 >= 4) for (let i = i0 + 1; i < i1; i++) for (let j = j0 + 1; j < j1; j++) A({ t: 'c', role: `col.${i - i0}.${j - j0}`, x: X(i), y: Y(j) });
    A({ t: 's', role: 'space', use: '홀', x: { avg: [X(i0), X(i1)] }, y: { avg: [Y(j0), Y(j1)] } });
  }
  if (def === '현관') {
    const [i0, i1] = a.x, X = (i) => ({ ref: `G.x${i}` }), F = { ref: `G.y${a.front}` }, Bk = { ref: a.against };
    A({ t: 'v', role: 'sw', x: X(i0), y: F }); A({ t: 'v', role: 'se', x: X(i1), y: F });
    A({ t: 'v', role: 'ne', x: X(i1), y: Bk }); A({ t: 'v', role: 'nw', x: X(i0), y: Bk });
    A({ t: 'e', role: 'w.s', path: [`${id}.sw`, `${id}.se`] }); A({ t: 'e', role: 'w.e', path: [`${id}.se`, `${id}.ne`] }); A({ t: 'e', role: 'w.w', path: [`${id}.nw`, `${id}.sw`] });
    A({ t: 'o', role: 'door.front', host: `${id}.w.s`, s: { mid: `${id}.w.s`, d: -a.door / 2 }, width: a.door, door: true });
    A({ t: 'o', role: 'door.back', host: a.against, s: { mid: a.against, d: -a.door / 2 }, width: a.door, door: true });
    A({ t: 's', role: 'space', use: '현관', x: { avg: [X(i0), X(i1)] }, y: { avg: [F, Bk] } });
  }
  if (def === '포치') {
    const H = a.host, half = (a.n * a.bay) / 2, Fy = { ref: H, d: -a.depth };
    A({ t: 'v', role: 'bl', x: { mid: H, d: -half }, y: { ref: H } }); A({ t: 'v', role: 'br', x: { mid: H, d: half }, y: { ref: H } });
    A({ t: 'v', role: 'fl', x: { mid: H, d: -half }, y: Fy }); A({ t: 'v', role: 'fr', x: { mid: H, d: half }, y: Fy });
    A({ t: 'e', role: 'e.front', kind: 'virtual', path: [`${id}.fl`, `${id}.fr`] });
    A({ t: 'e', role: 'e.l', kind: 'virtual', path: [`${id}.bl`, `${id}.fl`] }); A({ t: 'e', role: 'e.r', kind: 'virtual', path: [`${id}.fr`, `${id}.br`] });
    for (let k = 0; k <= a.n; k++) A({ t: 'c', role: `col.${k}`, x: { mid: H, d: r3(-half + k * a.bay) }, y: Fy });
    if (a.roof === '볼트') for (let k = 0; k <= a.n; k++) A({ t: 'c', role: `col.b.${k}`, x: { mid: H, d: r3(-half + k * a.bay) }, y: { ref: H } });
    A({ t: 's', role: 'space', use: '포치', x: { mid: H }, y: { ref: H, d: -a.depth / 2 } });
  }
  return at;
}
const leansOf = (def, args) => (def === '현관' ? [args.against] : def === '포치' ? [args.host] : ['G']);
const newState = () => ({ grid: null, atoms: new Map(), parts: new Map(), lineage: [], log: [], alerts: [] });
const cloneState = (S) => ({ grid: clone(S.grid), atoms: new Map([...S.atoms].map(([k, v]) => [k, clone(v)])), parts: new Map([...S.parts].map(([k, v]) => [k, clone(v)])), lineage: clone(S.lineage), log: clone(S.log), alerts: [] });

// 이름 바꾸기: 원자·부분 인자·기댄 것 안의 ID 문자열을 바꾼다(계보와 기록은 역사이므로 그대로 둔다)
function deepRename(x, map) {
  if (typeof x === 'string') return map[x] ?? x;
  if (Array.isArray(x)) return x.map((y) => deepRename(y, map));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'role' || k === 'use' ? v : deepRename(v, map)]));
  return x;
}

function apply(S, act) {
  S.log.push(clone(act));
  if (act.act === '격자 놓기' || act.act === '격자 고치기' || act.act === '격자 읽어내기') { S.grid = { ...(S.grid || {}), ...act.args }; return; }
  if (act.act === '들여오기') { for (const x of act.atoms) S.atoms.set(x.id, { ...clone(x), owner: null }); return; }
  if (act.act === '부분 놓기') {
    const atoms = expand(act.def, act.id, act.args);
    for (const x of atoms) S.atoms.set(x.id, x);
    S.parts.set(act.id, { id: act.id, def: `${act.def}@v0`, args: clone(act.args), members: Object.fromEntries(atoms.map((x) => [x.role, x.id])), leans: leansOf(act.def, act.args), step: S.log.length });
    return;
  }
  if (act.act === '부분 고치기') {
    const P = S.parts.get(act.id); const args = { ...P.args, ...act.args }, def = P.def.split('@')[0];
    const atoms = expand(def, act.id, args), ids = new Set(atoms.map((x) => x.id));
    for (const i of Object.values(P.members)) if (!ids.has(i)) S.atoms.delete(i);
    for (const x of atoms) S.atoms.set(x.id, x);
    P.args = args; P.members = Object.fromEntries(atoms.map((x) => [x.role, x.id]));
    return;
  }
  if (act.act === '부분 풀기') {
    const P = S.parts.get(act.id);
    S.lineage.push({ ...clone(P), exploded: S.log.length, by: act.by || '부분 풀기' });
    for (const i of Object.values(P.members)) S.atoms.get(i).owner = null;
    S.parts.delete(act.id);
    return;
  }
  if (act.act === '꼭짓점 옮기기') {
    const x = S.atoms.get(act.id);
    if (x.owner) { S.alerts.push(`${act.id} 는 ${x.owner} 의 구성원이다 → ${x.owner} 를 풀고 고침`); apply(S, { act: '부분 풀기', id: x.owner, by: `직접 고치기(${act.id})` }); }
    for (const ax of ['x', 'y']) if (act.d[ax]) x[ax] = typeof x[ax] === 'number' ? r3(x[ax] + act.d[ax]) : { ...x[ax], d: r3((x[ax].d || 0) + act.d[ax]) };
    return;
  }
  if (act.act === '부분 묶기') {
    // 결과 칸(역할 → 묶을 때의 원자 ID)대로만 한다. 다시 펼칠 때 찾기를 다시 하지 않는다(ADR-0047 D-129 의 결과 칸 꼴).
    const { id, def, args } = act, was = act.result.members;
    // 붙임 보존: 구성원 벽 위에 놓인 남의 꼭짓점(T 교점)은 그 벽 선을 참조하게 바꿔, 맞춤으로 벽이 옮겨져도 떨어지지 않게 한다
    for (const [vid, axis, wid] of act.result.attach || []) S.atoms.get(vid)[axis] = { ref: wid };
    const ren = Object.fromEntries(Object.entries(was).filter(([role, old]) => old !== `${id}.${role}`).map(([role, old]) => [old, `${id}.${role}`]));
    if (Object.keys(ren).length) {
      const atoms = [...S.atoms.values()].map((x) => deepRename(x, ren));
      S.atoms = new Map(atoms.map((x) => [x.id, x]));
      for (const [k, P] of S.parts) S.parts.set(k, deepRename(P, ren));
    }
    const ex = expand(def, id, args);
    for (const x of ex) S.atoms.set(x.id, x); // 다시 펼친 자리식으로 바꿔 끼운다(맞춤)
    const P = { id, def: `${def}@v0`, args: clone(args), members: Object.fromEntries(ex.map((x) => [x.role, x.id])), leans: leansOf(def, args), step: S.log.length, bound: act.result.revived ? '되살림' : '새로 묶음' };
    S.parts.set(id, P);
    return;
  }
  throw new Error(act.act);
}

function resolve(S) {
  const g = S.grid, ax = { x: (i) => g.x0 + i * g.bay, y: (j) => g.y0 + j * g.bay };
  const P = {};
  const vtx = (id) => { if (!P[id]) { const v = S.atoms.get(id); if (!v) throw new Error(`없는 꼭짓점 ${id}`); P[id] = [ev(v.x, 'x'), ev(v.y, 'y')]; } return P[id]; };
  const wall = (id) => S.atoms.get(id).path.map(vtx);
  function ev(e, k) {
    if (typeof e === 'number') return e;
    const d = e.d || 0;
    if (e.avg) return (ev(e.avg[0], k) + ev(e.avg[1], k)) / 2 + d;
    if (e.mid) { const [a, b] = wall(e.mid); return (k === 'x' ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2) + d; }
    const m = /^G\.([xy])(\d+)$/.exec(e.ref);
    if (m) return ax[m[1]](+m[2]) + d;
    const [a] = wall(e.ref); return (k === 'x' ? a[0] : a[1]) + d;
  }
  const model = { id: 'REREAD', tol: TOL_EXACT, vertices: {}, edges: [], openings: [], spaces: [], columns: [] };
  const cols = [];
  for (const x of S.atoms.values()) {
    if (x.t === 'v') model.vertices[x.id] = vtx(x.id).map((v) => Math.round(v * 1e6) / 1e6);
    if (x.t === 'e') model.edges.push({ id: x.id, kind: x.kind || 'wall', path: x.path, ...(x.kind === 'virtual' ? {} : { thickness: 0.2 }) });
    if (x.t === 'c') cols.push({ id: x.id, at: [ev(x.x, 'x'), ev(x.y, 'y')], owner: x.owner });
    if (x.t === 's') model.spaces.push({ id: x.id, name: x.use ?? '', at: [ev(x.x, 'x'), ev(x.y, 'y')] });
  }
  for (const x of S.atoms.values()) if (x.t === 'o') {
    const [a, b] = wall(x.host), L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = L / 2 + (x.s.d || 0), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = s + x.width / 2;
    model.openings.push({ id: x.id, host: x.host, from: S.atoms.get(x.host).path[0], s: Math.round(s * 1e6) / 1e6, width: x.width, fill: { kind: 'door', id: `${x.id}.fill` }, center: [a[0] + u[0] * c, a[1] + u[1] * c] });
  }
  return { model, cols };
}

// ================= 1. 다시 읽기 =================
const near = (a, b, t = TOL_EXACT) => Math.abs(a - b) <= t;
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const SIDES = ['s', 'e', 'n', 'w'];

// face 마다 직사각형이면 변(남·동·북·서)별 원자, 모서리 꼭짓점, 안의 기둥·실, 변 위 개구부를 모은다
function analyze(S) {
  const { model, cols } = resolve(S);
  const r = build({ ...model, columns: [], openings: model.openings.map(({ center, ...o }) => o) });
  const piece = Object.fromEntries(r.edges.map((p) => [p.id, p]));
  const elemLen = (id) => { const e = model.edges.find((x) => x.id === id); const [a, b] = e.path.map((v) => model.vertices[v]); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const faces = [];
  for (const f of r.faces.filter((x) => x.outer)) {
    const pts = f.outer.map((v) => r.vertices[v]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const bb = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    // 거의 직사각형: 모든 꼭짓점이 바깥 상자 변에서 허용 오차 안, 네 모서리에 꼭짓점이 있음(손 오차를 받는다)
    const t = TOLc;
    const corner = (x, y) => { const c = f.outer.filter((v) => near(r.vertices[v][0], x, t) && near(r.vertices[v][1], y, t)); return c.sort((p, q) => dist(r.vertices[p], [x, y]) - dist(r.vertices[q], [x, y]))[0]; };
    const rect = f.holes.length === 0 && pts.every((p) => near(p[0], bb.x0, t) || near(p[0], bb.x1, t) || near(p[1], bb.y0, t) || near(p[1], bb.y1, t)) && [[bb.x0, bb.y0], [bb.x1, bb.y0], [bb.x1, bb.y1], [bb.x0, bb.y1]].every(([x, y]) => corner(x, y));
    const hes = r.halfedges.filter((h) => h.face === f.id).map((h) => piece[h.edge]);
    const sideOf = (p) => { const a = r.vertices[p.a], b = r.vertices[p.b]; if (near(a[1], b[1], t) && near(a[1], bb.y0, t) && near(b[1], bb.y0, t)) return 's'; if (near(a[1], b[1], t) && near(a[1], bb.y1, t) && near(b[1], bb.y1, t)) return 'n'; if (near(a[0], b[0], t) && near(a[0], bb.x0, t) && near(b[0], bb.x0, t)) return 'w'; if (near(a[0], b[0], t) && near(a[0], bb.x1, t) && near(b[0], bb.x1, t)) return 'e'; return null; };
    const side = Object.fromEntries(SIDES.map((s) => [s, { elems: [...new Set(hes.filter((p) => sideOf(p) === s).map((p) => p.elem))], kinds: [...new Set(hes.filter((p) => sideOf(p) === s).map((p) => p.kind))] }]));
    for (const s of SIDES) {
      const L = s === 's' || s === 'n' ? bb.x1 - bb.x0 : bb.y1 - bb.y0;
      const S1 = side[s];
      S1.len = L; S1.single = S1.elems.length === 1; S1.kind = S1.kinds.length === 1 ? S1.kinds[0] : 'mixed';
      S1.own = S1.single && near(elemLen(S1.elems[0]), L, t);
      S1.openings = model.openings.filter((o) => S1.elems.includes(o.host) && (s === 's' || s === 'n' ? o.center[0] > bb.x0 && o.center[0] < bb.x1 && near(o.center[1], s === 's' ? bb.y0 : bb.y1, t) : o.center[1] > bb.y0 && o.center[1] < bb.y1 && near(o.center[0], s === 'w' ? bb.x0 : bb.x1, t)));
    }
    const inBox = (p, m = TOLc) => p[0] >= bb.x0 - m && p[0] <= bb.x1 + m && p[1] >= bb.y0 - m && p[1] <= bb.y1 + m;
    const toOut = r.adjacency.some((e) => (e.a === OUT || e.b === OUT) && (e.a === f.space || e.b === f.space) && e.passable);
    faces.push({ fid: f.id, space: f.space, area: f.area, outer: pts, bb, rect, side, corners: { sw: corner(bb.x0, bb.y0), se: corner(bb.x1, bb.y0), ne: corner(bb.x1, bb.y1), nw: corner(bb.x0, bb.y1) },
      cols: cols.filter((c) => inBox(c.at) && f.outer.length && pointInFace(c.at, pts, bb)), spaces: model.spaces.filter((s) => s.at[0] > bb.x0 && s.at[0] < bb.x1 && s.at[1] > bb.y0 && s.at[1] < bb.y1), toOut });
  }
  return { model, cols, r, faces };
}
function pointInFace(p, poly, bb) { // 경계 위(허용 오차 안)도 안으로 본다
  if (p[0] < bb.x0 - TOLc || p[0] > bb.x1 + TOLc || p[1] < bb.y0 - TOLc || p[1] > bb.y1 + TOLc) return false;
  return true;
}

// 격자 축 번호와 어긋남(m)
const axisIdx = (v, o, bay) => { const k = Math.round((v - o) / bay); return { k, dev: Math.abs(v - (o + k * bay)) }; };

// 후보 하나 = { def, face, members(역할 → 원자 ID), args, ambiguous, structural, checks }
function candidates(S, A) {
  const out = [];
  const g = S.grid;
  for (const F of A.faces) {
    if (!F.rect) { out.push({ def: '-', face: F, structural: '직사각형 아님' }); continue; }
    const sd = F.side, bb = F.bb, w = bb.x1 - bb.x0, h = bb.y1 - bb.y0, cx = (bb.x0 + bb.x1) / 2;
    const spaceRole = F.spaces.length === 1 ? { space: F.spaces[0].id } : {};
    // 홀: 네 변이 모두 자기 벽(원자 하나, 변 길이와 같음)
    {
      const c = { def: '홀', face: F, members: {}, checks: [], soft: [] };
      if (!SIDES.every((s) => sd[s].own && sd[s].kind === 'wall')) c.structural = `벽 넷이 자기 벽이 아님(${SIDES.filter((s) => !(sd[s].own && sd[s].kind === 'wall')).map((s) => `w.${s}`).join('·')})`;
      else if (!g) c.structural = '격자 없음';
      else {
        const ix0 = axisIdx(bb.x0, g.x0, g.bay), ix1 = axisIdx(bb.x1, g.x0, g.bay), iy0 = axisIdx(bb.y0, g.y0, g.bay), iy1 = axisIdx(bb.y1, g.y0, g.bay);
        const axDev = Math.max(ix0.dev, ix1.dev, iy0.dev, iy1.dev);
        const inner = [];
        for (let i = ix0.k + 1; i < ix1.k; i++) for (let j = iy0.k + 1; j < iy1.k; j++) inner.push({ i, j, at: [g.x0 + i * g.bay, g.y0 + j * g.bay] });
        const hit = inner.map((q) => ({ ...q, col: F.cols.find((c2) => dist(c2.at, q.at) <= TOLc) }));
        const nHit = hit.filter((q) => q.col).length, wide = ix1.k - ix0.k >= 4;
        let roof, amb = null;
        if (nHit && nHit === inner.length) roof = '평';
        else if (!nHit) { if (wide) roof = '볼트'; else { roof = '평'; amb = ['평', '볼트']; } }
        else roof = '평';
        c.args = { x: [ix0.k, ix1.k], y: [iy0.k, iy1.k], roof }; c.ambiguous = amb ? { roof: amb } : null;
        Object.assign(c.members, F.corners, { 'w.s': sd.s.elems[0], 'w.e': sd.e.elems[0], 'w.n': sd.n.elems[0], 'w.w': sd.w.elems[0] }, spaceRole);
        if (roof === '평' && wide) for (const q of hit) if (q.col) c.members[`col.${q.i - ix0.k}.${q.j - iy0.k}`] = q.col.id;
        c.checks.push(['벽은 축 위', axDev <= TOLc, r3(axDev)]);
        c.checks.push(['안쪽 교점 기둥', roof === '평' && wide ? nHit === inner.length : nHit === 0, `${nHit}/${roof === '평' && wide ? inner.length : 0}`]);
        c.checks.push(['실 하나', F.spaces.length <= 1, F.spaces.length]);
      }
      out.push(c);
    }
    // 현관: 앞(남)·오른·왼이 자기 벽, 뒤(북)는 원자 하나인 벽(기댐), 앞 문과 뒤 문
    {
      const c = { def: '현관', face: F, members: {}, checks: [], soft: [] };
      const bad = ['s', 'e', 'w'].filter((s) => !(sd[s].own && sd[s].kind === 'wall'));
      if (bad.length) c.structural = `앞·옆 벽이 자기 벽이 아님(${bad.map((s) => `w.${s}`).join('·')})`;
      else if (!(sd.n.single && sd.n.kind === 'wall')) c.structural = '뒤가 벽 하나가 아님';
      else if (!g) c.structural = '격자 없음';
      else {
        const fd = sd.s.openings.sort((p, q) => Math.abs(p.center[0] - cx) - Math.abs(q.center[0] - cx))[0];
        const bd = sd.n.openings.sort((p, q) => Math.abs(p.center[0] - cx) - Math.abs(q.center[0] - cx))[0];
        const ix0 = axisIdx(bb.x0, g.x0, g.bay), ix1 = axisIdx(bb.x1, g.x0, g.bay), iy0 = axisIdx(bb.y0, g.y0, g.bay);
        const axDev = Math.max(ix0.dev, ix1.dev, iy0.dev);
        c.args = { against: sd.n.elems[0], x: [ix0.k, ix1.k], front: iy0.k, door: fd ? fd.width : null };
        Object.assign(c.members, F.corners, { 'w.s': sd.s.elems[0], 'w.e': sd.e.elems[0], 'w.w': sd.w.elems[0] }, fd ? { 'door.front': fd.id } : {}, bd ? { 'door.back': bd.id } : {}, spaceRole);
        c.checks.push(['벽은 축 위', axDev <= TOLc, r3(axDev)]);
        const dDev = fd && bd ? Math.max(Math.abs(fd.center[0] - cx), Math.abs(bd.center[0] - cx)) : Infinity;
        c.checks.push(['앞·뒤 문이 가운데 축 위', dDev <= TOLc, fd && bd ? r3(dDev) : `문 ${fd ? '' : '앞 '}${bd ? '' : '뒤 '}없음`.trim()]);
        c.checks.push(['실 하나', F.spaces.length <= 1, F.spaces.length]);
        c.soft.push(['폭 ≥ 깊이', w >= h - TOL_EXACT, `${r3(w)} / ${r3(h)}`]);
        if (fd && bd && Math.abs(fd.width - bd.width) > TOLc) c.checks.push(['앞·뒤 문 폭 같음', false, `${fd.width} / ${bd.width}`]);
      }
      out.push(c);
    }
    // 포치: 뒤(북)는 벽 하나(기댐), 앞·옆은 가상 경계, 앞줄 기둥
    {
      const c = { def: '포치', face: F, members: {}, checks: [], soft: [] };
      const bad = ['s', 'e', 'w'].filter((s) => !(sd[s].single && sd[s].kind === 'virtual'));
      if (bad.length) c.structural = `앞·옆이 가상 경계 하나가 아님(${bad.map((s) => `e.${s}`).join('·')})`;
      else if (!(sd.n.single && sd.n.kind === 'wall')) c.structural = '뒤가 벽 하나가 아님';
      else {
        const front = F.cols.filter((q) => Math.abs(q.at[1] - bb.y0) <= TOLc).sort((p, q) => p.at[0] - q.at[0]);
        const back = F.cols.filter((q) => Math.abs(q.at[1] - bb.y1) <= TOLc).sort((p, q) => p.at[0] - q.at[0]);
        const n = front.length - 1, bay = n > 0 ? (front[n].at[0] - front[0].at[0]) / n : 0;
        const host = sd.n.elems[0], hv = A.model.edges.find((e) => e.id === host).path.map((v) => A.model.vertices[v]);
        const lo = Math.min(hv[0][0], hv[1][0]), hi = Math.max(hv[0][0], hv[1][0]);
        c.args = { host, n, bay: Math.round(bay * 100) / 100, depth: Math.round((bb.y1 - bb.y0) * 100) / 100, roof: back.length ? '볼트' : '평' };
        Object.assign(c.members, { bl: F.corners.nw, br: F.corners.ne, fl: F.corners.sw, fr: F.corners.se, 'e.front': sd.s.elems[0], 'e.l': sd.w.elems[0], 'e.r': sd.e.elems[0] }, spaceRole);
        front.forEach((q, k) => { c.members[`col.${k}`] = q.id; }); back.forEach((q, k) => { c.members[`col.b.${k}`] = q.id; });
        c.checks.push(['기둥 둘 이상', n >= 1, front.length]);
        c.checks.push(['뒷변이 기댈 벽 안', bb.x0 > lo + TOL_EXACT && bb.x1 < hi - TOL_EXACT, `${r3(bb.x0)}~${r3(bb.x1)} ⊂ ${r3(lo)}~${r3(hi)}`]);
        c.checks.push(['앞이 외부로 열림', F.toOut, F.toOut ? '예' : '아니오']);
        c.checks.push(['실 하나', F.spaces.length <= 1, F.spaces.length]);
        c.soft.push(['폭 ≥ 깊이', w >= h - TOL_EXACT, `${r3(w)} / ${r3(h)}`]);
      }
      out.push(c);
    }
  }
  return out;
}

// 다시 펼침 일치: 읽은 인자로 정의를 펼쳐 역할마다 지금 원자와 자리를 맞춘다
function trial(S, A, c, tol) {
  const T = cloneState(S), tid = '§';
  const ex = expand(c.def, tid, c.args);
  for (const x of ex) T.atoms.set(x.id, x);
  const { model, cols } = resolve(T);
  const posOf = (id, t) => {
    if (t === 'v') return [model.vertices[id]];
    if (t === 'c') return [cols.find((q) => q.id === id)?.at];
    if (t === 'e') return model.edges.find((e) => e.id === id).path.map((v) => model.vertices[v]);
    if (t === 'o') return [model.openings.find((o) => o.id === id)?.center];
    return null;
  };
  const roles = [];
  for (const x of ex) {
    const have = c.members[x.role];
    if (!have) { roles.push({ role: x.role, t: x.t, id: null, verdict: x.t === 's' ? '더함(실)' : '없음' }); continue; }
    if (x.t === 's') { roles.push({ role: x.role, t: 's', id: have, dev: 0, verdict: '일치' }); continue; }
    const P = posOf(x.id, x.t), Q = posOf(have, x.t);
    let dev;
    if (!P || !Q || P.some((q) => !q) || Q.some((q) => !q)) dev = Infinity;
    else if (x.t === 'e') dev = Math.min(Math.max(dist(P[0], Q[0]), dist(P[1], Q[1])), Math.max(dist(P[0], Q[1]), dist(P[1], Q[0])));
    else dev = dist(P[0], Q[0]);
    if (x.t === 'o') { const o = model.openings.find((q) => q.id === have); dev = Math.max(dev, Math.abs(o.width - x.width)); const hostWant = x.host.startsWith(`${tid}.`) ? c.members[x.host.slice(2)] : x.host; if (o.host !== hostWant) dev = Infinity; }
    roles.push({ role: x.role, t: x.t, id: have, dev: r3(dev), verdict: dev <= TOL_EXACT ? '일치' : dev <= tol ? '맞춤' : '어긋남' });
  }
  const exRoles = new Set(ex.map((x) => x.role));
  const leftover = Object.entries(c.members).filter(([role]) => !exRoles.has(role)).map(([role, id]) => ({ role, id }));
  const devs = roles.filter((q) => q.dev !== undefined).map((q) => q.dev);
  return { roles, leftover, maxDev: devs.length ? Math.max(...devs) : 0, missing: roles.filter((q) => q.verdict === '없음').map((q) => q.role), added: roles.filter((q) => q.verdict === '더함(실)').map((q) => q.role), ghost: model, ghostCols: cols.filter((q) => q.id.startsWith(`${tid}.`)) };
}

// 판정. 후보 하나 → 묶음 가능 여부와 이유
function judge(S, A, c, tol) {
  if (c.structural) return { ok: false, why: `구조 아님: ${c.structural}` };
  const owned = Object.values(c.members).filter((id) => S.atoms.get(id)?.owner);
  if (owned.length) return { ok: false, owned, why: `이미 묶인 원자(${[...new Set(owned.map((i) => S.atoms.get(i).owner))].join('·')} 소유: ${owned.slice(0, 3).join('·')}${owned.length > 3 ? ' 외' : ''})` };
  const T = trial(S, A, c, tol);
  c.trial = T;
  const hardBad = c.checks.filter((k) => !k[1]);
  if (hardBad.length) return { ok: false, why: `불변식 어긋남: ${hardBad.map((k) => `${k[0]} (${k[2]})`).join(', ')}`, maxDev: T.maxDev };
  if (T.missing.length) return { ok: false, why: `그려지지 않은 원자: ${T.missing.join('·')}`, maxDev: T.maxDev };
  if (T.maxDev > tol) return { ok: false, why: `다시 펼침 어긋남 ${r3(T.maxDev)} > ${tol} (${T.roles.filter((q) => q.verdict === '어긋남').map((q) => q.role).join('·')})`, maxDev: T.maxDev };
  return { ok: true, maxDev: T.maxDev, band: T.maxDev <= TOL_EXACT ? '일치' : '맞춤', coverage: Object.keys(c.members).length - T.leftover.length };
}

// 계보에서 같은 정의·같은 역할표를 찾는다(되살림)
function lineageMatch(S, c, T) {
  const mine = Object.fromEntries(T.roles.filter((q) => q.id).map((q) => [q.role, q.id]));
  for (let k = S.lineage.length - 1; k >= 0; k--) {
    const L = S.lineage[k];
    if (L.def !== `${c.def}@v0` || S.parts.has(L.id)) continue;
    const lr = Object.keys(L.members).sort().join(), mr = Object.keys(mine).sort().join();
    if (lr === mr && Object.entries(mine).every(([role, id]) => L.members[role] === id)) return L;
  }
  return null;
}
function newId(S, def) {
  const used = new Set([...S.parts.keys(), ...S.lineage.map((l) => l.id)]);
  for (let k = 1; ; k++) if (!used.has(`${DEFS[def].prefix}${k}`)) return `${DEFS[def].prefix}${k}`;
}

// 다시 읽기: 받아들일 후보가 없을 때까지 하나씩 묶는다. 매번 다시 분석한다
export function reread(S, { tol = TOL, readGrid: rg = true, keepAttach = true } = {}) {
  TOLc = tol;
  const rounds = [];
  let gridAct = null;
  if (!S.grid && rg) { const G = readGrid(S, tol); if (G) { gridAct = { act: '격자 읽어내기', id: 'G', args: G.grid, result: { 맞춘선: G.lines, 최대어긋남: G.maxDev } }; apply(S, gridAct); } }
  let first = null;
  for (let guard = 0; guard < 20; guard++) {
    const A = analyze(S), C = candidates(S, A);
    for (const c of C) c.j = judge(S, A, c, tol);
    if (!first) first = C.map((c) => summarize(S, c));
    const okC = C.filter((c) => c.j.ok);
    if (!okC.length) { rounds.push({ final: C.map((c) => summarize(S, c)) }); break; }
    for (const c of okC) c.L = lineageMatch(S, c, c.trial);
    // 기대는 원자가 아직 묶이지 않은 다른 후보의 구성원이면 뒤로(먼저 놓인 부분이 경계를 소유, D-077)
    const memberOf = (c) => new Set(Object.values(c.members));
    for (const c of okC) c.waits = okC.some((o) => o !== c && (c.args.against || c.args.host) && memberOf(o).has(c.args.against || c.args.host));
    const key = (c) => [c.waits ? 1 : 0, c.L ? 0 : 1, -c.j.coverage, c.j.maxDev];
    okC.sort((p, q) => { const a = key(p), b = key(q); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
    const top = okC[0];
    const rival = okC.find((o) => o !== top && [...memberOf(o)].some((id) => memberOf(top).has(id)) && JSON.stringify(key(o)) === JSON.stringify(key(top)));
    if (rival) { rounds.push({ tie: [summarize(S, top), summarize(S, rival)] }); S.alerts.push(`경합 동률: ${top.def}(${top.face.fid}) 와 ${rival.def}(${rival.face.fid}) → 묶지 않음, 사람이 고른다`); top.j = { ok: false, why: '경합 동률' }; break; }
    const pid = top.L ? top.L.id : newId(S, top.def);
    const before = resolve(S);
    const alerts = [];
    for (const k of top.soft) if (!k[1]) alerts.push(`권고 불변식 어긋남: ${k[0]} (${k[2]})`);
    if (top.ambiguous) for (const [k, v] of Object.entries(top.ambiguous)) alerts.push(`인자 ${k} 가 원자로 정해지지 않음: ${v.join(' | ')} → 정의의 첫 값 ${top.args[k]}`);
    const leftover = top.trial.leftover.map((q) => q.id);
    const members = Object.fromEntries(top.trial.roles.filter((q) => q.id).map((q) => [q.role, q.id]));
    const attach = [];
    if (keepAttach) {
      const { model } = resolve(S), mem = new Set(Object.values(members));
      for (const x of S.atoms.values()) if (x.t === 'v' && !mem.has(x.id)) for (const wid of mem) {
        const e = S.atoms.get(wid); if (!e || e.t !== 'e') continue;
        const [p, q] = e.path.map((v) => model.vertices[v]), v = model.vertices[x.id];
        if (Math.abs(p[1] - q[1]) < 1e-6 && typeof x.y === 'number' && Math.abs(v[1] - p[1]) <= TOL_EXACT && v[0] > Math.min(p[0], q[0]) && v[0] < Math.max(p[0], q[0])) attach.push([x.id, 'y', wid]);
        if (Math.abs(p[0] - q[0]) < 1e-6 && typeof x.x === 'number' && Math.abs(v[0] - p[0]) <= TOL_EXACT && v[1] > Math.min(p[1], q[1]) && v[1] < Math.max(p[1], q[1])) attach.push([x.id, 'x', wid]);
      }
    }
    const act = { act: '부분 묶기', id: pid, def: top.def, args: clone(top.args), result: { members, attach, revived: Boolean(top.L), from: top.L ? `계보 ${top.L.id}(풀기 줄 ${top.L.exploded})` : null, added: top.trial.added, leftover, maxDev: r3(top.j.maxDev), band: top.j.band, alerts } };
    apply(S, act);
    const after = resolve(S);
    // 맞춤 이동: 같은 원자(이름 바꾼 뒤 ID 로)의 좌표 변화
    const ren = Object.fromEntries(Object.entries(members).map(([role, old]) => [old, `${pid}.${role}`]));
    const moved = [];
    for (const [id, p] of Object.entries(before.model.vertices)) { const q = after.model.vertices[ren[id] ?? id]; if (q && dist(p, q) > 1e-9) moved.push([ren[id] ?? id, r3(dist(p, q))]); }
    for (const c of before.cols) { const q = after.cols.find((x) => x.id === (ren[c.id] ?? c.id)); if (q && dist(c.at, q.at) > 1e-9) moved.push([q.id, r3(dist(c.at, q.at))]); }
    act.result.moved = moved; S.log[S.log.length - 1].result.moved = moved;
    rounds.push({ bound: { id: pid, def: top.def, face: top.face.fid, args: top.args, revived: Boolean(top.L), band: top.j.band, maxDev: r3(top.j.maxDev), renamed: Object.entries(ren).filter(([a, b]) => a !== b).length, moved: moved.length, alerts, leftover, roles: top.trial.roles.map((q) => [q.role, q.id, q.verdict, q.dev ?? null]) }, act });
  }
  TOLc = TOL;
  return { gridAct, first, rounds, bound: rounds.filter((x) => x.bound).map((x) => x.bound), final: rounds.at(-1).final ?? null };
}
function summarize(S, c) {
  return { face: c.face.fid, space: c.face.space, def: c.def, ok: Boolean(c.j?.ok), why: c.j?.why ?? '', band: c.j?.band ?? null, maxDev: c.j?.maxDev ?? null, args: c.args ?? null, ambiguous: c.ambiguous ?? null, checks: [...(c.checks || []), ...(c.soft || []).map((k) => [`(권고) ${k[0]}`, k[1], k[2]])], coverage: c.j?.coverage ?? null };
}

// 격자 읽어내기: 벽 선(수직 벽의 x, 수평 벽의 y)과 벽으로 닫힌 face 안 기둥에서 간격 하나·원점 둘을 찾는다
function readGrid(S, tol) {
  const { model, cols } = resolve(S);
  const xs = [], ys = [];
  for (const e of model.edges) {
    if (e.kind === 'virtual') continue;
    const [a, b] = e.path.map((v) => model.vertices[v]);
    if (Math.abs(a[0] - b[0]) < 1e-6) xs.push(a[0]); else if (Math.abs(a[1] - b[1]) < 1e-6) ys.push(a[1]);
  }
  const A = analyze(S);
  for (const F of A.faces) if (SIDES.every((s) => F.side[s].kind === 'wall')) for (const c of F.cols) { xs.push(c.at[0]); ys.push(c.at[1]); }
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const vals = [...xs.map((v) => v - x0), ...ys.map((v) => v - y0)];
  const cands = [];
  for (const d of vals) for (let k = 1; k <= 8; k++) { const b = d / k; if (b >= 2.4 && b <= 12) cands.push(b); }
  const res = (b) => Math.max(...vals.map((v) => Math.abs(v - Math.round(v / b) * b)));
  const ok = cands.filter((b) => res(b) <= tol).sort((p, q) => q - p);
  if (!ok.length) return null;
  // 최소제곱으로 간격·원점을 다듬고 0.01 m 로 둥근다
  const b0 = ok[0];
  const fit = (arr) => arr.map((v) => [Math.round((v - Math.min(...arr)) / b0), v]);
  const P = [...fit(xs).map((q) => [...q, 'x']), ...fit(ys).map((q) => [...q, 'y'])];
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const kx = P.filter((p) => p[2] === 'x'), ky = P.filter((p) => p[2] === 'y');
  const cen = [...kx.map((p) => [p[0] - mean(kx.map((q) => q[0])), p[1] - mean(kx.map((q) => q[1]))]), ...ky.map((p) => [p[0] - mean(ky.map((q) => q[0])), p[1] - mean(ky.map((q) => q[1]))])];
  const bay = Math.round((cen.reduce((s, p) => s + p[0] * p[1], 0) / cen.reduce((s, p) => s + p[0] * p[0], 0)) * 100) / 100;
  const ox = Math.round((mean(kx.map((q) => q[1])) - bay * mean(kx.map((q) => q[0]))) * 100) / 100;
  const oy = Math.round((mean(ky.map((q) => q[1])) - bay * mean(ky.map((q) => q[0]))) * 100) / 100;
  const maxDev = Math.max(...kx.map((p) => Math.abs(p[1] - (ox + p[0] * bay))), ...ky.map((p) => Math.abs(p[1] - (oy + p[0] * bay))));
  const nx = Math.max(...kx.map((p) => p[0])) + 1, ny = Math.max(...ky.map((p) => p[0])) + 1;
  return { grid: { bay, x0: ox, y0: oy, nx, ny }, lines: new Set([...xs.map((v) => r3(v)), ...ys.map((v) => r3(v))]).size, maxDev: r3(maxDev), firstBay: r3(b0) };
}

// 기록을 처음부터 다시 펼쳐 지금 상태와 같은지(같은 기록 → 같은 결과)
function replay(log) { const s = newState(); for (const a of log) apply(s, clone(a)); return s; }
function sameState(S1, S2) {
  const a = resolve(S1), b = resolve(S2);
  const ka = Object.keys(a.model.vertices).sort().join(), kb = Object.keys(b.model.vertices).sort().join();
  if (ka !== kb) return false;
  if (Object.entries(a.model.vertices).some(([k, p]) => dist(p, b.model.vertices[k]) > 1e-9)) return false;
  if ([...S1.atoms.keys()].sort().join() !== [...S2.atoms.keys()].sort().join()) return false;
  return JSON.stringify([...S1.parts.values()].map((p) => [p.id, p.def, p.members]).sort()) === JSON.stringify([...S2.parts.values()].map((p) => [p.id, p.def, p.members]).sort());
}
function facesOf(S) { const { model } = resolve(S); const r = build({ ...model, columns: [], openings: model.openings.map(({ center, ...o }) => o) }); return { faces: r.faces.filter((f) => f.outer).map((f) => ({ fid: f.id, space: f.space, area: f.area, outer: f.outer.map((v) => r.vertices[v]) })), adj: r.adjacency.map((e) => `${e.a}|${e.b}|${e.passable}`).sort() }; }

// ================= 2. #68 시나리오 다시 만들기 =================
const PROGRAM = [
  { act: '격자 놓기', id: 'G', args: { bay: 3.0, x0: 1.5, y0: 0, nx: 6, ny: 6 } },
  { act: '부분 놓기', id: 'H1', def: '홀', args: { x: [0, 5], y: [2, 5], roof: '평' } },
  { act: '부분 놓기', id: 'V1', def: '현관', args: { against: 'H1.w.s', x: [1, 4], front: 1, door: 1.5 } },
  { act: '부분 놓기', id: 'P1', def: '포치', args: { host: 'V1.w.s', n: 3, bay: 2.4, depth: 3.0, roof: '평' } },
];
const BASE = newState(); for (const a of PROGRAM) apply(BASE, a);
const XS = [];
{
  const s = cloneState(BASE);
  for (const [key, title, acts] of [
    ['X1', '현관 V1 풀기', [{ act: '부분 풀기', id: 'V1' }]],
    ['X2', '풀린 벽 V1.w.e 를 1.5 옮김', [{ act: '꼭짓점 옮기기', id: 'V1.ne', d: { x: 1.5 } }, { act: '꼭짓점 옮기기', id: 'V1.se', d: { x: 1.5 } }]],
    ['X3', '격자 간격 3.0 → 3.3', [{ act: '격자 고치기', id: 'G', args: { bay: 3.3 } }]],
    ['X4', '포치 기둥 간격 2.4 → 2.8', [{ act: '부분 고치기', id: 'P1', args: { bay: 2.8 } }]],
  ]) { for (const a of acts) apply(s, a); XS.push({ key, title, S: cloneState(s) }); }
}
const EDITS = [
  ['E1', '포치 기둥 간격 2.4 → 2.8', { act: '부분 고치기', id: 'P1', args: { bay: 2.8 } }],
  ['E2', '포치 기둥 사이 3 → 5', { act: '부분 고치기', id: 'P1', args: { n: 5, bay: 1.6 } }],
  ['E3', '격자 간격 3.0 → 3.3', { act: '격자 고치기', id: 'G', args: { bay: 3.3 } }],
  ['E4', '포치 기둥 사이 3 → 1', { act: '부분 고치기', id: 'P1', args: { n: 1 } }],
];
const explodeAll = (s) => { for (const id of ['P1', 'V1', 'H1']) if (s.parts.has(id)) apply(s, { act: '부분 풀기', id }); return s; };
const cell = (S0, R, id) => {
  if (S0.parts.has(id)) return { v: '묶여 있음', code: 'kept' };
  const b = R.bound.find((x) => x.id === id);
  if (b) return { v: `되살림 (같은 ID${b.band === '맞춤' ? ', 맞춤' : ''})`, code: 'revived', b };
  // 못 되살림: 그 부분이 있던 face 의 판정 이유
  const L = S0.lineage.filter((l) => l.id === id).at(-1);
  const sp = L.members.space;
  const f = (R.final || []).filter((c) => c.space === sp && c.def === L.def.split('@')[0])[0];
  const nb = R.bound.find((x) => x.def === L.def.split('@')[0] && x.roles.some((q) => q[0] === 'space' && q[1] === sp));
  if (nb) return { v: `새 ID ${nb.id}`, code: 'new', b: nb };
  return { v: f ? `후보만: ${f.why}` : '못 찾음', code: 'cand', why: f?.why, maxDev: f?.maxDev };
};
const ROWS = [];
function runRow(key, title, S0, mode) {
  const S = cloneState(S0); if (mode === 'all') explodeAll(S);
  const Sb = cloneState(S);
  const R = reread(S);
  const rep = replay(S.log), same = sameState(S, rep);
  const fb = facesOf(Sb), fa = facesOf(S);
  const topo = fb.faces.length === fa.faces.length && fb.adj.length === fa.adj.length;
  ROWS.push({ key, title, mode, cells: Object.fromEntries(['V1', 'P1', 'H1'].map((id) => [id, cell(Sb, R, id)])), bound: R.bound.map((b) => ({ id: b.id, def: b.def, revived: b.revived, band: b.band, maxDev: b.maxDev, moved: b.moved, alerts: b.alerts })), replaySame: same, topoSame: topo, logTail: S.log.slice(Sb.log.length).map(logLine), final: R.final, S, Sb, R });
}
runRow('B*', '기본 상태 → 모두 풀기', BASE, 'all');
for (const x of XS) { runRow(x.key, x.title, x.S, 'free'); runRow(`${x.key}*`, `${x.title} → 모두 풀기`, x.S, 'all'); }
for (const [k, t, a] of EDITS) { const s = cloneState(BASE); apply(s, a); runRow(`${k}*`, `${t} → 모두 풀기`, s, 'all'); }

// ================= 3. 손으로 그린 평면 (원자만, 격자 없음) =================
// 손 오차: 벽 선 ≤ 0.03 m, 기둥 ≤ 0.03 m. T 교점은 그리는 도구가 벽 위에 붙인다(스냅). ID 는 그린 순서대로 a·w·v·d·c·r.
export function handPlan({ doorDev = 0.03 } = {}) {
  const V = (id, x, y) => ({ t: 'v', id, x, y });
  const W = (id, a, b, kind) => ({ t: 'e', id, path: [a, b], ...(kind ? { kind } : {}) });
  const atoms = [
    V('a1', 0.0, 6.62), V('a2', 16.52, 6.62), V('a3', 16.52, 16.49), V('a4', 0.0, 16.49),
    V('a5', 23.08, 6.62), V('a6', 23.08, 16.49),
    V('a7', 3.28, 6.62), V('a8', 13.21, 6.62), V('a9', 13.21, 3.31), V('a10', 3.28, 3.31),
    V('a11', 0.0, 3.31),
    V('a12', 4.36, 3.31), V('a13', 12.13, 3.31), V('a14', 4.35, 0.31), V('a15', 12.14, 0.30),
    W('w1', 'a1', 'a2'), W('w2', 'a2', 'a3'), W('w3', 'a3', 'a4'), W('w4', 'a4', 'a1'),
    W('w5', 'a2', 'a5'), W('w6', 'a5', 'a6'), W('w7', 'a6', 'a3'),
    W('w8', 'a7', 'a10'), W('w9', 'a10', 'a9'), W('w10', 'a9', 'a8'),
    W('w11', 'a11', 'a10'), W('w12', 'a11', 'a1'),
    W('v1', 'a14', 'a15', 'virtual'), W('v2', 'a12', 'a14', 'virtual'), W('v3', 'a15', 'a13', 'virtual'),
    // 문: s.d = 벽 가운데에서 문 시작까지(#68 꼴). d1 앞 문은 현관 가운데에서 doorDev 만큼 비켜 그렸다
    { t: 'o', id: 'd1', host: 'w9', s: { d: r3(doorDev - 0.75) }, width: 1.5 },
    { t: 'o', id: 'd2', host: 'w1', s: { d: r3(8.245 + 0.01 - 8.26 - 0.75) }, width: 1.5 },
    { t: 'o', id: 'd3', host: 'w1', s: { d: r3(1.6 - 8.26 - 0.45) }, width: 0.9 },
    { t: 'o', id: 'd4', host: 'w2', s: { d: -0.6 }, width: 1.2 },
    // 기둥: 홀 안 8 + 포치 앞줄 4
    ...[[3.31, 9.92], [6.58, 9.89], [9.91, 9.9], [13.22, 9.88], [3.29, 13.21], [6.61, 13.19], [9.88, 13.22], [13.2, 13.21]].map((p, k) => ({ t: 'c', id: `c${k + 1}`, x: p[0], y: p[1] })),
    ...[[4.35, 0.31], [6.96, 0.32], [9.53, 0.3], [12.14, 0.3]].map((p, k) => ({ t: 'c', id: `c${k + 9}`, x: p[0], y: p[1] })),
    // 실 이름표(기준점). 포치에는 그리지 않았다
    { t: 's', id: 'r1', use: '', x: 8.0, y: 15.2 }, { t: 's', id: 'r2', use: '', x: 8.2, y: 5.0 }, { t: 's', id: 'r3', use: '', x: 1.6, y: 5.0 }, { t: 's', id: 'r4', use: '', x: 19.8, y: 11.5 },
  ];
  const s = newState(); apply(s, { act: '들여오기', atoms }); return s;
}
const HAND0 = handPlan();
const HAND = cloneState(HAND0);
const HR = reread(HAND);
const handReplay = sameState(HAND, replay(HAND.log));
const handFacesB = facesOf(HAND0), handFacesA = facesOf(HAND);
// 대조: 붙임 보존 없이 묶으면(구성원만 맞춤) T 교점이 벽에서 떨어진다
const NOATT = cloneState(HAND0); const NR = reread(NOATT, { keepAttach: false }); const noAttFaces = facesOf(NOATT);
const noAtt = { bound: NR.bound.map((b) => b.id), faces: noAttFaces.faces.length, spaces: noAttFaces.faces.map((f) => f.space), adjSame: JSON.stringify(noAttFaces.adj) === JSON.stringify(handFacesB.adj.map((x) => x)), gap: (() => { const { model } = resolve(NOATT); const v = model.vertices; const w = NOATT.atoms.get('H1.w.s'); const y = w ? v[w.path[0]][1] : null; return y === null ? null : r3(Math.max(...['a7', 'a8', 'V1.nw', 'V1.ne'].filter((k) => v[k]).map((k) => Math.abs(v[k][1] - y)))); })() };

// 허용 오차 시험: 앞 문 어긋남 δ × 허용 오차 tol
const DELTAS = [0, 0.02, 0.04, 0.06, 0.1, 0.3, 0.75], TOLS = [0.01, 0.05, 0.1];
const SWEEP = DELTAS.map((d) => ({ d, by: TOLS.map((t) => { const s = handPlan({ doorDev: d }); const R = reread(s, { tol: t }); const v = R.bound.find((b) => b.def === '현관'); const g = R.gridAct; const why = (R.final || []).find((c) => c.def === '현관' && c.space === 'r2'); return { tol: t, grid: Boolean(g), bound: R.bound.map((b) => `${b.id}`).join('·'), vest: v ? `묶음(${v.band}, ${v.maxDev})` : why ? why.why : '못 찾음', vestOk: Boolean(v) }; }) }));

// ---------- results.json ----------
function logLine(a) { return a.act === '부분 묶기' ? `부분 묶기 ${a.id} = ${a.def}@v0 ${JSON.stringify(a.args)} → 결과 { ${a.result.revived ? `되살림: ${a.result.from}` : '새로 묶음'}, 역할 ${Object.keys(a.result.members).length}, 맞춤 ${a.result.band} ${a.result.maxDev}${a.result.moved?.length ? `, 옮긴 원자 ${a.result.moved.length}` : ''}${a.result.added.length ? `, 더함 ${a.result.added.join('·')}` : ''}${a.result.alerts.length ? `, 알림 ${a.result.alerts.length}` : ''} }` : a.act === '격자 읽어내기' ? `격자 읽어내기 G ${JSON.stringify(a.args)} → 결과 { 맞춘 선 ${a.result.맞춘선}, 최대 어긋남 ${a.result.최대어긋남} }` : a.act === '부분 풀기' ? `부분 풀기 ${a.id}` : a.act === '들여오기' ? `들여오기 (원자 ${a.atoms.length})` : `${a.act} ${a.id}`; }
const results = {
  tol: { exact: TOL_EXACT, fit: TOL },
  table: ROWS.map((r) => ({ key: r.key, title: r.title, mode: r.mode, V1: r.cells.V1.v, P1: r.cells.P1.v, H1: r.cells.H1.v, bound: r.bound, replaySame: r.replaySame, topoSame: r.topoSame, logTail: r.logTail })),
  x1: { first: ROWS.find((r) => r.key === 'X1').R.first, bound: ROWS.find((r) => r.key === 'X1').R.bound, record: [...ROWS.find((r) => r.key === 'X1').S.parts.values()].find((p) => p.id === 'V1'), lineageBefore: XS[0].S.lineage.find((l) => l.id === 'V1') },
  hand: { grid: HR.gridAct, first: HR.first, bound: HR.bound, final: HR.final, alerts: HAND.alerts, records: [...HAND.parts.values()], log: HAND.log.map(logLine), replaySame: handReplay, faces: { before: handFacesB.faces.length, after: handFacesA.faces.length, adjSame: handFacesB.adj.length === handFacesA.adj.length } },
  sweep: SWEEP,
  noAttach: noAtt,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

// ================= 4. 그림 =================
const rect = (a, b, t) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * t / 2, ny = (dx / L) * t / 2; return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map((p) => p.map(r3)); };
const T = (p, o) => [r3(p[0] + o[0]), r3(p[1] + o[1])];
// 평면 그리기: face(공간/강조), 벽(문 자리 비움), 가상 경계, 기둥. label(face) 가 글자를 정한다
function plan(S, { o = [0, 0], zone = () => false, label = () => null, accent = [], ghost = null, clip = null, showGrid = false } = {}) {
  const { model, cols } = resolve(S), out = [];
  const inClip = (p) => !clip || (p[0] >= clip[0] && p[0] <= clip[2] && p[1] >= clip[1] && p[1] <= clip[3]);
  if (showGrid && S.grid) { const g = S.grid; for (let i = 0; i < g.nx; i++) out.push({ kind: 'polyline', role: 'grid', points: [T([g.x0 + i * g.bay, g.y0 - 0.8], o), T([g.x0 + i * g.bay, g.y0 + (g.ny - 1) * g.bay + 0.8], o)] }); for (let j = 0; j < g.ny; j++) out.push({ kind: 'polyline', role: 'grid', points: [T([g.x0 - 0.8, g.y0 + j * g.bay], o), T([g.x0 + (g.nx - 1) * g.bay + 0.8, g.y0 + j * g.bay], o)] }); }
  const F = facesOf(S).faces;
  for (const f of F) { const L = label(f); out.push({ kind: 'polygon', role: zone(f) ? 'zone' : 'space', points: f.outer.map((p) => T(p, o)), ...(L ? { label: L.text, labelAt: T(L.at, o) } : {}) }); }
  if (ghost) for (const s of ghost) out.push(s.points ? { ...s, points: s.points.map((p) => T(p, o)) } : { ...s, at: T(s.at, o) });
  for (const e of model.edges) {
    const [a, b] = e.path.map((v) => model.vertices[v]);
    if (!inClip(a) && !inClip(b)) continue;
    if (e.kind === 'virtual') { out.push({ kind: 'polyline', role: accent.includes(e.id) ? 'accent' : 'note', points: [T(a, o), T(b, o)] }); continue; }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const gaps = model.openings.filter((x) => x.host === e.id).map((x) => [x.s, x.s + x.width]).sort((p, q) => p[0] - q[0]);
    let s0 = 0; const segs = []; for (const [g0, g1] of gaps) { segs.push([s0, g0]); s0 = g1; } segs.push([s0, L]);
    const at = (s) => [a[0] + u[0] * s, a[1] + u[1] * s];
    for (const [p, q] of segs) if (q - p > 1e-6) out.push({ kind: 'polygon', role: accent.includes(e.id) ? 'accent' : 'cut', points: rect(at(p), at(q), 0.2).map((x) => T(x, o)) });
    for (const [g0, g1] of gaps) out.push({ kind: 'polyline', role: 'opening', points: [T(at(g0), o), T(at(g1), o)] });
  }
  for (const c of cols) if (inClip(c.at)) out.push({ kind: 'circle', role: accent.includes(c.id) ? 'accent' : 'cut', at: T(c.at, o), r: 0.2 });
  return out;
}
const box = (x, y, w, h, role = 'mass') => ({ kind: 'polygon', role, points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
const txt = (x, y, t, size = 's', anchor) => ({ kind: 'text', at: [x, y], text: t, size, ...(anchor ? { anchor } : {}) });

// F1 절차
const F1 = {
  id: 'F1', view: 'diagram', units: 'm', width: 16, height: 25,
  caption: '',
  shapes: [
    box(0.4, 19.6, 12.6, 4.8), txt(6.7, 23.6, '1 후보 찾기', 'l'), txt(0.9, 22.4, 'face 마다: 직사각형인가', 's', 'start'), txt(0.9, 21.5, '변마다 원자 · 종류(벽/가상)', 's', 'start'), txt(0.9, 20.6, '정의별 구조 맞춤(자기 벽, 기댄 벽)', 's', 'start'),
    { kind: 'arrow', role: 'accent', points: [[6.7, 19.5], [6.7, 18.6]] },
    box(0.4, 13.4, 12.6, 5.0), txt(6.7, 17.6, '2 불변식 검사', 'l'), txt(0.9, 16.4, '결과 불변식(#68): 축 위, 문 가운데 …', 's', 'start'), txt(0.9, 15.5, '+ 다시 펼침 일치: 읽은 인자로 펼쳐', 's', 'start'), txt(0.9, 14.6, '   역할마다 자리 어긋남 ≤ 허용 오차', 's', 'start'),
    { kind: 'arrow', role: 'accent', points: [[6.7, 13.3], [6.7, 12.4]] },
    box(0.4, 7.2, 12.6, 5.0), txt(6.7, 11.4, '3 역할 맞추기', 'l'), txt(0.9, 10.2, '역할 → 원자 ID (sw → V1.sw, …)', 's', 'start'), txt(0.9, 9.3, '경합: 기댐 → 되살림 → 덮는 원자 → 어긋남', 's', 'start'), txt(0.9, 8.4, '동률이면 묶지 않고 알림', 's', 'start'),
    { kind: 'arrow', role: 'accent', points: [[6.7, 7.1], [6.7, 6.2]] },
    box(0.4, 0.4, 12.6, 5.6, 'zone'), txt(6.7, 5.2, '4 구성 기록', 'l'), txt(0.9, 4.0, '계보에 같은 역할표 → 같은 ID 로 되살림', 's', 'start'), txt(0.9, 3.1, '없으면 새 ID, 원자 이름 바꿈', 's', 'start'), txt(0.9, 2.2, '기록 끝에 "부분 묶기" 한 줄', 's', 'start'), txt(0.9, 1.3, '+ 결과 칸(역할표, 맞춤 이동, 알림)', 's', 'start'),
    { kind: 'arrow', role: 'note', points: [[13.1, 15.9], [14.6, 15.9], [14.6, 22.0], [13.1, 22.0]] }, txt(14.9, 19.4, '어긋남', 's', 'start'), txt(14.9, 18.6, '→ 후보만', 's', 'start'),
  ],
};
// F2 X1: 풀린 상태 → 후보와 역할 → 되살림
const X1row = ROWS.find((r) => r.key === 'X1'), X2row = ROWS.find((r) => r.key === 'X2');
const ZO = [-0.5, 1.4], ZW = 18.5, ZH = 12.6, clipZ = [0.5, -1.4, 19, 11.2];
const lab = (S) => (f) => { const sp = f.space; const owner = String(sp).split('.')[0]; const P = S.parts.get(owner); const c = centroidOf(f.outer); return { text: P ? `${owner} ${P.def.split('@')[0]}` : `${sp} (주인 없음)`, at: [c[0], Math.min(c[1], ZH - 2.4)] }; };
const centroidOf = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [r3((Math.min(...xs) + Math.max(...xs)) / 2), r3((Math.min(...ys) + Math.max(...ys)) / 2)]; };
const vMembers = (S) => [...S.atoms.values()].filter((x) => x.id.startsWith('V1.')).map((x) => x.id);
const roleTags = (S, o) => { const { model } = resolve(S); const v = model.vertices; return [['V1.sw', 'sw', [-0.6, -0.7]], ['V1.se', 'se', [0.6, -0.7]], ['V1.nw', 'nw', [-0.6, 0.6]], ['V1.ne', 'ne', [0.6, 0.6]]].filter(([id]) => v[id]).map(([id, t, d]) => ({ kind: 'dot', role: 'accent', at: T(v[id], o), text: t, ...(d ? {} : {}) })); };
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, caption: '',
  panels: [
    { title: 'X1: V1 을 푼 상태', shapes: plan(XS[0].S, { o: ZO, clip: clipZ, accent: vMembers(XS[0].S), label: lab(XS[0].S), zone: () => false }) },
    { title: '후보: face 하나, 역할 맞추기', shapes: [...plan(XS[0].S, { o: ZO, clip: clipZ, zone: (f) => f.space === 'V1.space', label: (f) => (f.space === 'V1.space' ? { text: '현관 후보', at: [9, 5.1] } : null) }), ...roleTags(XS[0].S, ZO)] },
    { title: '묶은 뒤: V1 되살림', shapes: plan(X1row.S, { o: ZO, clip: clipZ, zone: (f) => f.space === 'V1.space', label: lab(X1row.S) }) },
  ].map((p) => ({ ...p, width: ZW, height: ZH })),
};
// F3 X2~X4 의 V1 후보: 다시 펼친 현관(흐린 선)과 실제(강조)
function ghostOfTrial(row) {
  const S = cloneState(row.Sb), A = analyze(S), C = candidates(S, A).filter((c) => c.def === '현관' && c.face.space === 'V1.space');
  const c = C[0]; if (!c || c.structural) return [];
  const Tr = trial(S, A, c, TOL);
  const m = Tr.ghost, out = [];
  for (const e of m.edges.filter((e) => e.id.startsWith('§.'))) { const pts = e.path.map((v) => m.vertices[v]); out.push({ kind: 'polygon', role: 'ghost', points: rect(pts[0], pts[1], 0.2) }); }
  for (const o of m.openings.filter((o) => o.id.startsWith('§.'))) out.push({ kind: 'circle', role: 'ghost', at: o.center.map(r3), r: 0.35 });
  return out;
}
const xRows = ['X2', 'X3', 'X4'].map((k) => ROWS.find((r) => r.key === k));
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true, caption: '',
  panels: xRows.map((row) => ({ title: `${row.key}: V1 ${row.cells.V1.code === 'revived' ? '되살림' : '후보만'}`, width: ZW, height: ZH,
    shapes: [...plan(row.Sb, { o: ZO, clip: clipZ, accent: ['V1.w.e', 'V1.w.s', 'V1.w.w'], zone: (f) => f.space === 'V1.space', label: (f) => (f.space === 'V1.space' ? { text: `어긋남 ${row.cells.V1.maxDev ?? ''}`, at: [9.5, 5.3] } : null), ghost: ghostOfTrial(row) })] })),
};
// F4 손으로 그린 평면
const HO = [0.8, 1.0], HW = 24.8, HH = 18.6;
const handLab = (S, bound) => (f) => { const c = centroidOf(f.outer); const owner = String(f.space).split('.')[0]; const P = S.parts.get(owner); if (P) return { text: `${owner} ${P.def.split('@')[0]}`, at: c }; return { text: f.space === '이름 없음' ? '(이름 없음)' : `${f.space}`, at: c }; };
const handFirst = (k) => HR.final?.filter((c) => c.space === k) ?? [];
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true, caption: '',
  panels: [
    { title: `그린 그대로: 원자 ${HAND0.atoms.size}개, 부분 없음`, shapes: plan(HAND0, { o: HO, label: (f) => ({ text: f.space === '이름 없음' ? '(이름 없음)' : f.space, at: centroidOf(f.outer) }) }) },
    { title: `격자 읽어내기: 간격 ${HR.gridAct?.args.bay}`, shapes: plan((() => { const s = cloneState(HAND0); s.grid = HR.gridAct.args; return s; })(), { o: HO, showGrid: true }) },
    { title: '찾은 부분 윤곽', shapes: plan(HAND, { o: HO, zone: (f) => HAND.parts.has(String(f.space).split('.')[0]), label: handLab(HAND, HR.bound) }) },
  ].map((p) => ({ ...p, width: HW, height: HH })),
};
// F5 허용 오차: 현관 앞 문 어긋남 δ (가까이 본 창)
const SO = [-2.2, 1.2], SW = 12.6, SH = 7.6, clipS = [2.5, -1.5, 14.5, 7.5];
const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true, caption: '',
  panels: [0.04, 0.1, 0.75].map((d, i) => {
    const s = handPlan({ doorDev: d }); const R = reread(s);
    const v = R.bound.find((b) => b.def === '현관');
    const { model } = resolve(s); const w = model.edges.find((e) => e.id === (v ? 'V1.w.s' : 'w9')); const [a, b] = w.path.map((q) => model.vertices[q]); const mx = (a[0] + b[0]) / 2;
    const dr = model.openings.find((o) => o.id === (v ? 'V1.door.front' : 'd1'));
    return { title: `δ = ${d} m → ${v ? `묶음(${v.band})` : '후보만'}`, width: SW, height: SH,
      shapes: [...plan(s, { o: SO, clip: clipS, zone: (f) => f.space === 'V1.space' || f.space === 'r2', label: () => null }),
        { kind: 'polyline', role: 'axis', points: [T([mx, 2.0], SO), T([mx, 6.0], SO)] },
        { kind: 'dot', role: 'accent', at: T(dr.center, SO), text: '문' }] };
  }),
};
// F6 액션 기록
const F6lines = (arr, x, y0, dy = 0.9) => arr.map((t, k) => txt(x, y0 - k * dy, t, 's', 'start'));
const F6 = {
  id: 'F6', view: 'diagram', units: 'm', width: 24, height: 12.8, wide: true, caption: '',
  shapes: [
    box(0.3, 5.6, 11.4, 6.9), txt(6, 11.8, '(a) X1 → 다시 읽기', 'l'),
    ...F6lines(['1 격자 놓기 G', '2 부분 놓기 H1 = 홀', '3 부분 놓기 V1 = 현관', '4 부분 놓기 P1 = 포치', '5 부분 풀기 V1 → 계보'], 0.7, 10.8, 0.85),
    box(0.4, 5.75, 11.2, 1.1, 'zone'), txt(0.7, 6.1, '6 부분 묶기 V1 = 현관@v0 → 되살림', 's', 'start'),
    box(12.3, 5.6, 11.4, 6.9), txt(18, 11.8, '(b) 손으로 그린 평면', 'l'),
    ...F6lines([`1 들여오기 (원자 ${HAND0.atoms.size})`], 12.7, 10.8),
    box(12.4, 6.85, 11.2, 3.5, 'zone'),
    ...F6lines([`2 격자 읽어내기 G (간격 ${HR.gridAct?.args.bay})`, ...HR.bound.map((b, k) => `${k + 3} 부분 묶기 ${b.id} = ${b.def}@v0 (새로)`)], 12.7, 9.8, 0.85),
    box(0.3, 0.3, 23.4, 4.6), txt(12, 4.2, '결과 칸 (엔진이 묶을 때 채움, 다시 펼칠 때 찾기를 다시 하지 않음)', 'l'),
    ...F6lines(['역할 → 묶을 때 원자 ID  (sw → a10, w.s → w9, door.front → d1, …)', '되살림: 계보의 어느 줄인가 / 새로 묶음', '맞춤: 최대 어긋남, 옮긴 원자와 거리, 붙임 보존 목록', '더함(실 이름표), 남음(정의가 설명하지 않은 원자), 알림'], 0.9, 3.3, 0.8),
  ],
};

// ---------- 표 ----------
const tblVerdict = {
  caption: '',
  head: ['상태', '바뀐 것', 'V1 현관', 'P1 포치', 'H1 홀', '다시 펼침 같음'],
  rows: ROWS.map((r) => [r.key, r.title, r.cells.V1.v, r.cells.P1.v, r.cells.H1.v, r.replaySame && r.topoSame ? '예' : `아니오(${r.replaySame ? '' : '기록'}${r.topoSame ? '' : ' 위상'})`]),
};
const tblHand = {
  caption: '',
  head: ['face (실 이름표)', '후보', '판정', '이유·값'],
  rows: (HR.first || []).filter((c) => c.def !== '-' && !String(c.why).startsWith('구조 아님')).map((c) => {
    const b = HR.bound.find((x) => x.face === c.face && x.def === c.def);
    const fin = (HR.final || []).find((x) => x.face === c.face && x.def === c.def);
    const amb = c.ambiguous ? `, 인자가 하나로 안 정해짐(지붕 ${c.ambiguous.roof.join(' | ')})` : '';
    return [`${c.face} (${c.space})`, c.def, b ? `묶음 → ${b.id} (${b.band})` : c.ok ? '경합 짐' : '묶지 않음', b ? `인자 ${JSON.stringify(b.args)}, 역할 ${b.roles.length}, 최대 어긋남 ${b.maxDev}, 옮긴 원자 ${b.moved}${b.alerts.length ? `, 알림: ${b.alerts.join('; ')}` : ''}` : c.ok ? `불변식은 맞음(어긋남 ${r3(c.maxDev)}, 덮는 원자 ${c.coverage})${amb}. ${fin?.why ?? ''}` : c.why];
  }),
};
const tblSweep = {
  caption: '',
  head: ['앞 문 어긋남 δ (m)', ...TOLS.map((t) => `허용 오차 ${t}`)],
  rows: SWEEP.map((s) => [String(s.d), ...s.by.map((b) => (b.grid ? b.vest.replace(/^불변식 어긋남: /, '어긋남: ') : '격자 못 읽음'))]),
};
const tblRules = {
  caption: '',
  head: ['단계', '규칙(시험값)', '근거'],
  rows: [
    ['허용 오차 띠', `≤ ${TOL_EXACT}: 일치(좌표 그대로) / ≤ ${TOL}: 맞춤(묶고 다시 펼친 자리로 옮김, 이동을 결과 칸에) / 넘으면: 후보만, 알림`, '표 3, 그림 5'],
    ['권고 불변식', '폭 ≥ 깊이 는 어겨도 묶고 알린다(#68 E4 와 같은 처리). 축 위·문 가운데·다시 펼침 일치는 어기면 묶지 않는다', '표 2 E4*'],
    ['그려지지 않은 원자', '정의가 만들 물리 원자(벽·기둥·문)가 없으면 묶지 않는다. 실 이름표만 더할 수 있다', '표 4 포치'],
    ['경합 순서', '① 기댄 원자를 가진 후보가 먼저 묶인 뒤 ② 계보와 역할표가 같은 후보(되살림) ③ 덮는 원자가 많은 후보 ④ 어긋남이 작은 후보. 모두 같으면 묶지 않고 알림', '표 4 홀·딸린 방'],
    ['인자가 원자로 정해지지 않을 때', '다시 펼친 결과가 같은 값이 여럿이면 정의의 첫 값으로 두고 알린다(홀 2칸, 기둥 없음 → 지붕 평 | 볼트)', '표 4'],
  ],
};

// ---------- data.json ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const caps = art.captions; delete art.captions;
const figs = { F1, F2, F3, F4, F5, F6 };
const N = {
  handAtoms: HAND0.atoms.size, grid: JSON.stringify(HR.gridAct?.args), gridDev: HR.gridAct?.result.최대어긋남, gridLines: HR.gridAct?.result.맞춘선,
  hBound: HR.bound.map((b) => `${b.id} ${b.def}`).join(', '), hMoved: HR.bound.map((b) => b.moved).reduce((a, b) => a + b, 0), hMax: Math.max(...HR.bound.map((b) => b.maxDev)),
  revivedAll: ROWS.filter((r) => r.mode === 'all').map((r) => Object.values(r.cells).filter((c) => c.code === 'revived').length).reduce((a, b) => a + b, 0),
  allCells: ROWS.filter((r) => r.mode === 'all').length * 3, replayAll: ROWS.every((r) => r.replaySame) && handReplay ? '모두 같았다' : '다른 경우가 있었다',
  naBound: noAtt.bound.join('·') || '없음', naGap: noAtt.gap, naFaces: noAtt.faces, naSpaces: noAtt.spaces.join('·'),
  x2why: ROWS.find((r) => r.key === 'X2').cells.V1.why, x2dev: ROWS.find((r) => r.key === 'X2').cells.V1.maxDev,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => (N[k] === undefined ? `{{${k}}}` : String(N[k]))) : x);
for (const [k, f] of Object.entries(figs)) f.caption = fill(caps[k]);
const tables = { verdict: tblVerdict, hand: tblHand, sweep: tblSweep, rules: tblRules };
for (const [k, t] of Object.entries(tables)) t.caption = fill(art.tableCaptions[k]);
delete art.tableCaptions;
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : typeof b === 'string' ? fill(b) : b && b.list ? { list: b.list.map(fill) } : b && b.note ? { note: fill(b.note) } : b));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract); art.conclusion = art.conclusion.map(fill);
for (const c of art.claims) c.claim = fill(c.claim);
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: Object.values(figs) }, null, 1) + '\n');
console.log(JSON.stringify({ N, table: results.table.map((r) => [r.key, r.V1, r.P1, r.H1, r.replaySame, r.topoSame]), hand: { grid: HR.gridAct?.args, gdev: HR.gridAct?.result, bound: HR.bound.map((b) => [b.id, b.def, b.face, JSON.stringify(b.args), b.band, b.maxDev, b.moved, b.alerts]), final: (HR.final || []).filter((c) => c.def !== '-').map((c) => [c.face, c.space, c.def, c.why]), replay: handReplay, faces: results.hand.faces, alerts: HAND.alerts }, sweep: SWEEP.map((s) => [s.d, ...s.by.map((b) => b.vest)]), log: results.hand.log }, null, 1));
