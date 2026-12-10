#!/usr/bin/env node
// #38 DCEL(half-edge) 위상 시험 스크립트. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 입력(DSL 원본에 해당): 꼭짓점(이름 → 좌표), 벽·가상 경계(꼭짓점 사이의 방향 없는 변), 개구부(숙주 + 잰 꼭짓점 + s),
//   기둥(꼭짓점 위), 실(ID + 기준점). 실 윤곽·경계·인접은 원본에 없다.
// 계산: 평면화(T·X 에서 변 나누기) → half-edge 와 twin → 꼭짓점 둘레 각도 정렬로 next → 순환(CCB) → face(바깥 face 포함)
//   → 실 ID 를 기준점으로 face 에 붙임 → 인접·통행 가능·외부 → IFC 2차 공간 경계 행(벽 면까지 오프셋, 짝).
// 변 기하는 line 만 계산한다. arc·nurbs 는 형식에만 두고 기하 커널 몫으로 남긴다(#40).
// 단독 실행: node dcel.mjs → models.json 의 예제를 계산해 dcel.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OUT = '외부';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const addv = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => mul(a, 1 / len(a));
const left = (u) => [-u[1], u[0]];
const r3 = (x) => Math.round(x * 1000) / 1000;

function shoelace(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) a += crs(pts[i], pts[(i + 1) % pts.length]);
  return a / 2;
}
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// 1. 평면화: 변을 꼭짓점과 교점에서 나눈다. 조각(piece) = DCEL 의 변 하나.
function planarize(model) {
  const tol = model.tol ?? 1e-3;
  const V = Object.fromEntries(Object.entries(model.vertices).map(([k, p]) => [k, [...p]]));
  const elems = model.edges.map((e) => {
    if ((e.geom?.type ?? 'line') !== 'line') throw new Error(`${e.id}: ${e.geom.type} 변은 이 시험 스크립트가 계산하지 않는다(기하 커널 몫)`);
    return { ...e, kind: e.kind ?? 'wall', thickness: e.kind === 'virtual' ? 0 : e.thickness ?? 0.2 };
  });
  let xn = 0;
  for (let guard = 0; guard < 20; guard++) {
    // 교점(X): 두 변의 안쪽끼리 만나면 새 꼭짓점을 만든다
    let added = false;
    const segs = [];
    for (const e of elems) for (let i = 0; i + 1 < e.path.length; i++) segs.push([e, V[e.path[i]], V[e.path[i + 1]]]);
    for (let i = 0; i < segs.length && !added; i++) for (let j = i + 1; j < segs.length && !added; j++) {
      const [, a, b] = segs[i], [, c, d] = segs[j];
      const r = sub(b, a), s = sub(d, c), den = crs(r, s);
      if (Math.abs(den) < 1e-12) continue;
      const t = crs(sub(c, a), s) / den, u = crs(sub(c, a), r) / den;
      const lr = len(r), ls = len(s);
      if (t * lr > tol && (1 - t) * lr > tol && u * ls > tol && (1 - u) * ls > tol) {
        const p = addv(a, mul(r, t));
        if (!Object.values(V).some((q) => len(sub(q, p)) < tol)) { V[`X${++xn}`] = p; added = true; }
      }
    }
    if (!added) break;
  }
  const pieces = [];
  for (const e of elems) {
    let s = 0;
    for (let i = 0; i + 1 < e.path.length; i++) {
      const A = V[e.path[i]], B = V[e.path[i + 1]], L = len(sub(B, A)), u = unit(sub(B, A));
      const cuts = Object.entries(V)
        .map(([k, p]) => ({ k, t: dot(sub(p, A), u), d: Math.abs(crs(u, sub(p, A))) }))
        .filter((c) => c.d < tol && c.t > tol && c.t < L - tol)
        .sort((x, y) => x.t - y.t);
      const chain = [{ k: e.path[i], t: 0 }, ...cuts, { k: e.path[i + 1], t: L }];
      for (let k = 0; k + 1 < chain.length; k++) {
        pieces.push({ id: `${e.id}.${pieces.filter((p) => p.elem === e.id).length + 1}`, elem: e.id, kind: e.kind, thickness: e.thickness, a: chain[k].k, b: chain[k + 1].k, s: [r3(s + chain[k].t), r3(s + chain[k + 1].t)], openings: [] });
      }
      s += L;
    }
    e.length = s;
  }
  // 개구부: 숙주 변의 끝 꼭짓점(from)에서 s 만큼. 경로 순서와 상관없이 같은 자리가 나온다.
  for (const o of model.openings ?? []) {
    const e = elems.find((x) => x.id === o.host);
    if (!e) throw new Error(`${o.id}: 숙주 ${o.host} 가 없다`);
    const fromStart = o.from === e.path[0];
    if (!fromStart && o.from !== e.path[e.path.length - 1]) throw new Error(`${o.id}: from 은 숙주의 끝 꼭짓점이어야 한다`);
    const s0 = fromStart ? o.s : e.length - o.s - o.width, s1 = s0 + o.width;
    const pc = pieces.find((p) => p.elem === e.id && p.s[0] <= s0 + tol && p.s[1] >= s1 - tol);
    if (!pc) throw new Error(`${o.id}: 꼭짓점을 걸친 개구부는 이 스크립트가 다루지 않는다`);
    pc.openings.push({ id: o.id, s: [r3(s0), r3(s1)], fill: o.fill ?? null });
  }
  return { V, elems, pieces, tol };
}

// 2. half-edge, twin, next, prev
function halfEdges({ V, pieces }) {
  const H = [];
  for (const p of pieces) {
    const h0 = { id: `h${H.length}`, edge: p.id, origin: p.a, dest: p.b, fwd: true };
    const h1 = { id: `h${H.length + 1}`, edge: p.id, origin: p.b, dest: p.a, fwd: false };
    h0.twin = h1.id; h1.twin = h0.id;
    H.push(h0, h1);
  }
  const byId = Object.fromEntries(H.map((h) => [h.id, h]));
  const out = {};
  for (const h of H) {
    h.angle = Math.atan2(V[h.dest][1] - V[h.origin][1], V[h.dest][0] - V[h.origin][0]);
    (out[h.origin] ||= []).push(h);
  }
  for (const k in out) out[k].sort((x, y) => x.angle - y.angle); // 반시계 순서
  for (const h of H) {
    const list = out[h.dest];
    const i = list.findIndex((x) => x.id === h.twin);
    const nx = list[(i - 1 + list.length) % list.length]; // twin 의 바로 시계 방향 이웃 = 왼쪽 face 를 따라 도는 다음 변
    h.next = nx.id; nx.prev = h.id;
  }
  return { H, byId, out };
}

// 3. 순환(CCB) → face. 넓이 > 0 이면 유계 face 의 바깥 경계, 아니면 안쪽 경계(구멍, 혼자 선 벽, 건물 바깥 둘레)
function faces(model, P, HE) {
  const { V } = P; const { H, byId } = HE;
  const cycles = [];
  const seen = new Set();
  for (const h of H) {
    if (seen.has(h.id)) continue;
    const ids = [];
    let c = h;
    while (!seen.has(c.id)) { seen.add(c.id); ids.push(c.id); c = byId[c.next]; }
    const poly = ids.map((id) => V[byId[id].origin]);
    cycles.push({ ids, poly, area: shoelace(poly) });
  }
  // 연결 성분(꼭짓점 기준)
  const comp = {};
  const find = (x) => (comp[x] === undefined || comp[x] === x ? (comp[x] = x) : (comp[x] = find(comp[x])));
  for (const p of P.pieces) comp[find(p.a)] = find(p.b);
  const F = [];
  const tol2 = P.tol * P.tol;
  for (const cy of cycles.filter((c) => c.area > tol2)) F.push({ id: `F${F.length + 1}`, outer: cy, holes: [], comp: find(byId[cy.ids[0]].origin) });
  const unbounded = { id: 'F0', outer: null, holes: [], space: OUT };
  for (const cy of cycles.filter((c) => c.area <= tol2)) {
    const v = byId[cy.ids[0]].origin, k = find(v);
    const host = F.filter((f) => f.comp !== k && inPoly(V[v], f.outer.poly)).sort((a, b) => a.outer.area - b.outer.area)[0];
    (host || unbounded).holes.push(cy);
  }
  for (const f of [unbounded, ...F]) for (const cy of [f.outer, ...f.holes].filter(Boolean)) for (const id of cy.ids) byId[id].face = f.id;
  // 실 ID: 기준점이 들어 있는 가장 작은 유계 face
  const seeds = {};
  for (const s of model.spaces ?? []) {
    const f = F.filter((x) => inPoly(s.at, x.outer.poly)).sort((a, b) => a.outer.area - b.outer.area)[0];
    if (!f) throw new Error(`${s.id}: 기준점이 어느 face 에도 없다`);
    (seeds[f.id] ||= []).push(s);
  }
  for (const f of F) {
    const ss = seeds[f.id] || [];
    f.space = ss.length === 1 ? ss[0].id : ss.length ? `충돌(${ss.map((s) => s.id).join('·')})` : '이름 없음';
    f.name = ss.length === 1 ? ss[0].name ?? null : null;
  }
  return { F, unbounded, cycles };
}

// 4. 인접 = 변의 두 half-edge 가 가리키는 두 face. 같은 face 면 매달린 변(쪼개지 않음)
function adjacency(P, HE, FF) {
  const { byId } = HE;
  const spaceOf = Object.fromEntries([FF.unbounded, ...FF.F].map((f) => [f.id, f.space]));
  const groups = new Map(), dangling = [];
  for (const p of P.pieces) {
    const h0 = Object.values(byId).find((h) => h.edge === p.id && h.fwd), h1 = byId[h0.twin];
    const a = spaceOf[h0.face], b = spaceOf[h1.face];
    if (a === b) { dangling.push({ edge: p.id, elem: p.elem, space: a }); continue; }
    const [x, y] = b === OUT || (a !== OUT && a < b) ? [a, b] : [b, a];
    const k = `${x}|${y}`;
    const g = groups.get(k) || { a: x, b: y, via: [], edges: [], openings: [] };
    if (!g.via.includes(p.elem)) g.via.push(p.elem);
    g.edges.push(p.id);
    for (const o of p.openings) { g.openings.push({ ...o, host: p.elem }); if (!g.via.includes(o.id)) g.via.push(o.id); }
    if (p.kind === 'virtual') g.open = (g.open || []).concat(p.elem);
    groups.set(k, g);
  }
  return {
    dangling,
    pairs: [...groups.values()].map((g) => {
      const door = g.openings.find((o) => o.fill?.kind === 'door')?.fill.id;
      const empty = g.openings.find((o) => !o.fill)?.id;
      const win = g.openings.find((o) => o.fill?.kind === 'window')?.fill.id;
      const through = door || empty || g.open?.[0];
      return { a: g.a, b: g.b, via: g.via, edges: g.edges, passable: Boolean(through), through: through || null, visible: !through && win ? win : null };
    }).sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`)),
  };
}

// 5. IFC 2차 공간 경계 행. 같은 요소·같은 직선·같은 반대편 face 인 이웃 half-edge 는 한 행으로 합치고,
//    벽 면(두께의 반)까지 오프셋해 이웃 경계·기둥에서 자른 안목 구간을 숙주 경로 s 로 적는다. 개구부 자리는 따로 가상 행.
function ifcRows(model, P, HE, FF) {
  const { V } = P; const { byId } = HE;
  const piece = Object.fromEntries(P.pieces.map((p) => [p.id, p]));
  const spaceOf = Object.fromEntries([FF.unbounded, ...FF.F].map((f) => [f.id, f.space]));
  const col = Object.fromEntries((model.columns ?? []).map((c) => [c.at, c.half]));
  const dir = (h) => unit(sub(V[h.dest], V[h.origin]));
  const half = (h) => piece[h.edge].thickness / 2;
  const offPt = (h) => addv(V[h.origin], mul(left(dir(h)), half(h)));
  const rows = [];
  for (const f of FF.F) {
    for (const cy of [f.outer, ...f.holes]) {
      const hs = cy.ids.map((id) => byId[id]);
      // 합치기: 같은 요소, 같은 방향, 같은 반대편
      const groups = [];
      for (const h of hs) {
        const g = groups[groups.length - 1];
        const same = g && piece[g.at(-1).edge].elem === piece[h.edge].elem && Math.abs(crs(dir(g.at(-1)), dir(h))) < 1e-9 && dot(dir(g.at(-1)), dir(h)) > 0 && byId[g.at(-1).twin].face === byId[h.twin].face;
        if (same) g.push(h); else groups.push([h]);
      }
      if (groups.length > 1) {
        const g0 = groups[0], gl = groups.at(-1), h = gl.at(-1), k = g0[0];
        if (piece[h.edge].elem === piece[k.edge].elem && Math.abs(crs(dir(h), dir(k))) < 1e-9 && dot(dir(h), dir(k)) > 0 && byId[h.twin].face === byId[k.twin].face) groups[0] = [...groups.pop(), ...g0];
      }
      for (const g of groups) {
        const hf = g[0], hl = g.at(-1), pc = piece[hf.edge];
        const P0 = V[hf.origin], Q = V[hl.dest], u = dir(hf), Lg = len(sub(Q, P0)), base = offPt(hf);
        const trim = (other, atStart) => {
          if (other.id === (atStart ? hf.twin : hl.twin)) return atStart ? 0 : Lg; // 매달린 끝: 끝면을 감싸 돈다(끝면 행은 생략)
          const uo = dir(other), den = crs(u, uo);
          if (Math.abs(den) < 1e-9) return atStart ? 0 : Lg;
          return crs(sub(offPt(other), base), uo) / den;
        };
        let d0 = trim(byId[hf.prev], true), d1 = trim(byId[hl.next], false);
        if (col[hf.origin]) d0 = Math.max(d0, col[hf.origin]);
        if (col[hl.dest]) d1 = Math.min(d1, Lg - col[hl.dest]);
        // 숙주 경로 s 로
        const sAt = (d) => {
          const p = addv(P0, mul(u, d));
          const e = P.elems.find((x) => x.id === pc.elem);
          const A = V[e.path[0]];
          return r3(dot(sub(p, A), unit(sub(V[e.path[1]], A))) + 0);
        };
        const axis = [sAt(0), sAt(Lg)].sort((x, y) => x - y);
        const inner = [sAt(d0), sAt(d1)].sort((x, y) => x - y);
        const twinFace = byId[hf.twin].face;
        const opp = spaceOf[twinFace];
        const ext = opp === OUT ? 'EXTERNAL' : 'INTERNAL';
        const isV = pc.kind === 'virtual';
        const ops = g.flatMap((h) => piece[h.edge].openings).filter((o) => o.s[1] > inner[0] && o.s[0] < inner[1]).sort((a, b) => a.s[0] - b.s[0]);
        const base0 = { space: f.space, host: pc.elem, ext, opposite: opp, halfedges: g.map((h) => h.id), from: hf.origin, to: hl.dest, axis, dangling: twinFace === f.id };
        let t = inner[0];
        const push = (s, extra) => { if (s[1] - s[0] > P.tol) rows.push({ ...base0, s: [r3(s[0]), r3(s[1])], ...extra }); };
        for (const o of ops) {
          push([t, o.s[0]], { element: pc.elem, kind: isV ? 'virtual' : 'wall', type: isV ? 'VIRTUAL' : 'PHYSICAL' });
          push(o.s, { element: o.id, kind: 'opening', type: 'VIRTUAL', fill: o.fill?.id ?? null });
          t = o.s[1];
        }
        push([t, inner[1]], { element: pc.elem, kind: isV ? 'virtual' : 'wall', type: isV ? 'VIRTUAL' : 'PHYSICAL' });
      }
    }
  }
  rows.forEach((r, i) => (r.id = `B${i + 1}`));
  // 짝(CorrespondingBoundary): 같은 요소, 반대편 face 의 행, s 가 길이를 가지고 겹침
  for (const r of rows) {
    if (r.ext === 'EXTERNAL') { r.pair = null; continue; }
    const q = rows.find((x) => x !== r && x.element === r.element && x.host === r.host && (r.dangling ? x.space === r.space && x.halfedges.some((id) => r.halfedges.includes(byId[id].twin)) : x.space === r.opposite && x.opposite === r.space) && Math.min(x.s[1], r.s[1]) - Math.max(x.s[0], r.s[0]) > P.tol);
    r.pair = q ? q.id : null;
  }
  return rows;
}

export function build(model) {
  const P = planarize(model);
  const HE = halfEdges(P);
  const FF = faces(model, P, HE);
  const adj = adjacency(P, HE, FF);
  const rows = ifcRows(model, P, HE, FF);
  const byId = HE.byId;
  return {
    id: model.id,
    vertices: Object.fromEntries(Object.entries(P.V).map(([k, p]) => [k, p.map(r3)])),
    edges: P.pieces,
    halfedges: HE.H.map(({ id, edge, origin, dest, twin, next, prev, face }) => ({ id, edge, origin, dest, twin, next, prev, face })),
    faces: [
      { id: 'F0', space: OUT, outer: null, holes: FF.unbounded.holes.map((c) => c.ids.map((id) => byId[id].origin)) },
      ...FF.F.map((f) => ({ id: f.id, space: f.space, name: f.name, area: r3(f.outer.area), outer: f.outer.ids.map((id) => byId[id].origin), holes: f.holes.map((c) => c.ids.map((id) => byId[id].origin)) })),
    ],
    dangling: adj.dangling,
    adjacency: adj.pairs,
    ifc: rows,
  };
}

// 기하 정답과 대조: face 의 바깥 경계(한 직선 위 꼭짓점 지움)와 실 윤곽(축 윤곽, ADR-0016)이 같은가
export function samePolygon(a, b, tol = 1e-6) {
  const clean = (pts) => {
    let p = pts.slice();
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < p.length; i++) {
        const A = p[(i - 1 + p.length) % p.length], B = p[i], C = p[(i + 1) % p.length];
        if (Math.abs(crs(sub(B, A), sub(C, B))) < tol) { p.splice(i, 1); changed = true; break; }
      }
    }
    if (shoelace(p) < 0) p.reverse();
    const k = p.reduce((m, q, i) => (q[0] < p[m][0] - tol || (Math.abs(q[0] - p[m][0]) < tol && q[1] < p[m][1]) ? i : m), 0);
    return [...p.slice(k), ...p.slice(0, k)];
  };
  const x = clean(a), y = clean(b);
  return x.length === y.length && x.every((p, i) => len(sub(p, y[i])) < tol);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const models = JSON.parse(readFileSync(join(DIR, 'models.json'), 'utf8')).models;
  const res = models.map(build);
  for (const r of res) {
    console.log(`\n# ${r.id}: face ${r.faces.length - 1} + 바깥, half-edge ${r.halfedges.length}, 매달린 변 ${r.dangling.length}, IFC 행 ${r.ifc.length}`);
    for (const f of r.faces) console.log(`  ${f.id} ${f.space} ${f.outer ? f.outer.join('→') : ''}${f.holes.length ? ` 구멍 ${f.holes.map((h) => h.join('→')).join(' / ')}` : ''}`);
    for (const e of r.adjacency) console.log(`  ${e.a}–${e.b} [${e.via.join('·')}]${e.passable ? ` 통행(${e.through})` : e.visible ? ` 보임(${e.visible})` : ''}`);
  }
}
