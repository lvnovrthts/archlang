#!/usr/bin/env node
// #47 DCEL 국소 편집 시험 스크립트. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. #38 dcel.mjs 의 build() 로 첫 상태의 DCEL 을 만든 뒤, 공간 연산을 half-edge 몇 개만 고치는 국소 편집으로 돌린다.
//      국소 편집 다섯 가지: 변 나누기(splitEdge), 변 넣기(insertEdge: 안테나 / face 쪼개기), 변 지우기(removeEdge: face 합치기 / 안테나 지우기),
//      꼭짓점 지우기(mergeVertex), 꼭짓점 옮기기(moveVertices: 위상이 그대로인지 검사).
//   2. 같은 연산을 DSL 원본(꼭짓점, 벽·가상 경계, 개구부, 실 ID 와 기준점)에도 적용하고, 원본에서 build() 로 전체를 다시 계산한다.
//   3. 두 결과의 face(바깥 경계 다각형), 면적, 인접(실 쌍과 경유 요소, 통행), 실 ID 를 맞춰 본다.
//   4. ID 규칙 세 가지 읽기를 연산마다 적용한다: 제안(위상), ADR-0012 글자 그대로(기하), 기준점만(D-016 만).
//   5. 안쪽 점 규칙(무게중심 → 가장 깊은 자리)을 ㄱ자 복도와 원호 띠(폴리라인 근사)에 돌린다.
// 단독 실행: node edits.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, samePolygon, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = (a) => Math.hypot(a[0], a[1]);
export const r3 = (x) => Math.round(x * 1000) / 1000;
const clone = (x) => JSON.parse(JSON.stringify(x));

export function shoelace(pts) { let a = 0; for (let i = 0; i < pts.length; i++) a += crs(pts[i], pts[(i + 1) % pts.length]); return a / 2; }
export function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export function centroid(pts) {
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], k = crs(p, q); A += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; }
  return [cx / (3 * A), cy / (3 * A)];
}
function segDist(p, a, b) { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return len(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t])); }
export function clearance(p, rings) { let d = Infinity; for (const r of rings) for (let i = 0; i < r.length; i++) d = Math.min(d, segDist(p, r[i], r[(i + 1) % r.length])); return d; }
const inside = (p, outer, holes = []) => inPoly(p, outer) && !holes.some((h) => inPoly(p, h));

// ---------- 안쪽 점 규칙 ----------
// 제안 규칙 P: 무게중심 g 가 face 안이고 경계에서 여유 m 이상이면 g. 아니면 "가장 깊은 자리"(경계에서 가장 먼 점, pole of inaccessibility)
//   가운데 g 에 가장 가까운 점. 격자 h 로 찾고, 깊이가 최대에서 h 안인 점을 동률로 본다. 동률이 남으면 x, y 가 작은 쪽.
export function innerPoint(outer, holes = [], { m = 0, h = 0.05 } = {}) {
  const g = centroid(outer), rings = [outer, ...holes];
  const gin = inside(g, outer, holes), gc = gin ? clearance(g, rings) : 0;
  if (gin && gc >= m) return { rule: '무게중심', at: g, g, gInside: gin, gClear: gc, clear: gc };
  const xs = outer.map((p) => p[0]), ys = outer.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cand = [];
  let best = 0;
  for (let x = x0 + h / 2; x < x1; x += h) for (let y = y0 + h / 2; y < y1; y += h) {
    const p = [x, y];
    if (!inside(p, outer, holes)) continue;
    const d = clearance(p, rings);
    cand.push([p, d]);
    if (d > best) best = d;
  }
  const top = cand.filter(([, d]) => d >= best - h).sort((a, b) => len(sub(a[0], g)) - len(sub(b[0], g)) || a[0][0] - b[0][0] || a[0][1] - b[0][1]);
  const at = top[0][0].map(r3);
  return { rule: gin ? '가장 깊은 자리(무게중심 여유 부족)' : '가장 깊은 자리(무게중심이 밖)', at, g, gInside: gin, gClear: gc, clear: clearance(at, rings), depth: best };
}
// 비교용 JTS 식 주사선: 외곽 상자 y 가운데(꼭짓점 y 와 겹치면 조금 옮김)의 수평선이 face 안에서 가장 넓게 지나는 구간의 가운데
export function scanlinePoint(outer, holes = []) {
  const ys = outer.map((p) => p[1]);
  let y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const vy = new Set([...outer, ...holes.flat()].map((p) => r3(p[1])));
  while (vy.has(r3(y))) y += 1e-3;
  const X = [];
  for (const r of [outer, ...holes]) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    if ((a[1] > y) !== (b[1] > y)) X.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
  }
  X.sort((a, b) => a - b);
  let w = -1, at = null;
  for (let i = 0; i + 1 < X.length; i += 2) if (X[i + 1] - X[i] > w) { w = X[i + 1] - X[i]; at = [(X[i] + X[i + 1]) / 2, y]; }
  return { at: at.map(r3), clear: clearance(at, [outer, ...holes]) };
}

// ---------- 국소 DCEL ----------
// #38 build() 결과(halfedges: origin, twin, next, prev, face, edge)를 고칠 수 있는 기록으로 바꾼다.
export class Local {
  constructor(model) {
    const r = build(model);
    this.V = clone(r.vertices);
    this.H = {};
    const piece = Object.fromEntries(r.edges.map((p) => [p.id, p]));
    for (const h of r.halfedges) this.H[h.id] = { id: h.id, origin: h.origin, twin: h.twin, next: h.next, prev: h.prev, face: h.face, elem: piece[h.edge].elem, kind: piece[h.edge].kind };
    this.nH = r.halfedges.length;
    this.F = {};
    for (const f of r.faces) this.F[f.id] = { id: f.id, space: f.space };
    this.nF = r.faces.length;
    this.touch = null;
  }
  dest(h) { return this.H[this.H[h].twin].origin; }
  newH(o) { const id = `h${this.nH++}`; this.H[id] = { id, ...o }; this.mark(id); return id; }
  mark(...ids) { if (this.touch) for (const i of ids) this.touch.he.add(i); } // 연결(next·prev·twin)을 고치거나 새로 만들거나 지운 half-edge
  markFace(...ids) { if (this.touch) for (const i of ids) this.touch.fc.add(i); } // face 칸만 바꾼 half-edge
  markF(...ids) { if (this.touch) for (const i of ids) this.touch.f.add(i); }
  begin() { this.touch = { he: new Set(), fc: new Set(), f: new Set(), events: [] }; }
  end() { const t = this.touch; this.touch = null; return t; }
  outgoing(v) { return Object.values(this.H).filter((h) => h.origin === v); } // 검사·선택용(편집 자체는 아래 회전으로 국소)
  cycle(h0) { const ids = []; let h = h0; do { ids.push(h); h = this.H[h].next; } while (h !== h0 && ids.length < 10000); return ids; }
  poly(ids) { return ids.map((i) => this.V[this.H[i].origin]); }
  ang(h) { const a = this.V[this.H[h].origin], b = this.V[this.dest(h)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }
  // 꼭짓점 v 둘레에서 방향 th 로 나가는 새 변이 들어갈 쐐기: 반시계로 바로 앞(ccw)의 나가는 half-edge 의 twin 이 p(들어오는 변)
  wedge(v, th) {
    const outs = this.outgoing(v);
    if (!outs.length) return null;
    const norm = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    // th 에서 반시계로 가장 가까운 나가는 변 = ccw(a)
    const ccw = outs.slice().sort((x, y) => norm(this.ang(x.id) - th) - norm(this.ang(y.id) - th))[0];
    return this.H[ccw.id].twin;
  }
  // 변 나누기: 조각 h(u→w)를 v 에서 나눈다. half-edge 둘을 새로 만들고 둘을 고친다. face 는 그대로
  splitEdge(elem, v, p) {
    const h = Object.values(this.H).find((x) => x.elem === elem && segDist(p, this.V[x.origin], this.V[this.dest(x.id)]) < 1e-9 && x.origin !== v);
    const t = this.H[h.twin], u = h.origin, w = t.origin;
    this.V[v] = p;
    const h2 = this.newH({ origin: v, face: h.face, elem, kind: h.kind, next: h.next, prev: h.id });
    const t2 = this.newH({ origin: v, face: t.face, elem, kind: t.kind, next: t.next, prev: t.id });
    this.H[h.next].prev = h2; this.H[t.next].prev = t2; this.mark(h.next, t.next);
    h.next = h2; t.next = t2;
    h.twin = t2; this.H[t2].twin = h.id; t.twin = h2; this.H[h2].twin = t.id;
    this.mark(h.id, t.id);
    this.touch?.events.push({ type: 'splitEdge', elem, v, u, w });
    return v;
  }
  // 꼭짓점 지우기: 같은 요소의 두 조각 사이, 차수 2 인 v 를 지운다(splitEdge 의 역)
  mergeVertex(v) {
    const outs = this.outgoing(v);
    if (outs.length !== 2 || outs[0].elem !== outs[1].elem) throw new Error(`${v}: 차수 2 의 같은 요소 꼭짓점이 아니다`);
    const [a, b] = outs; // a: v→x, b: v→y. 들어오는 twin(b): y→v 를 남기고 a 를 지운다
    const tb = this.H[b.twin], ta = this.H[a.twin];
    // y→v→x 를 y→x 로: tb 를 늘리고 a 를 지움. x→v→y 를 x→y 로: ta 를 늘리고 b 를 지움
    tb.next = a.next; this.H[a.next].prev = tb.id;
    ta.next = b.next; this.H[b.next].prev = ta.id;
    tb.twin = ta.id; ta.twin = tb.id;
    this.mark(tb.id, ta.id, a.next, b.next, a.id, b.id);
    delete this.H[a.id]; delete this.H[b.id]; delete this.V[v];
    this.touch?.events.push({ type: 'mergeVertex', v });
  }
  // 변 넣기: u 에서 v 로(v 가 없으면 새 꼭짓점, 안테나). 같은 순환의 두 꼭짓점을 이으면 face 가 쪼개진다
  insertEdge(u, v, elem, kind = 'wall', pv) {
    const isNew = !this.V[v];
    if (isNew) this.V[v] = pv;
    const A = this.V[u], B = this.V[v];
    const th = Math.atan2(B[1] - A[1], B[0] - A[0]);
    const pu = this.wedge(u, th), pvw = isNew ? null : this.wedge(v, th + Math.PI);
    const f = this.H[pu].face;
    if (pvw && this.H[pvw].face !== f) throw new Error(`${elem}: 두 끝이 다른 face 에 있다(교차)`);
    const sameCycle = pvw ? this.cycle(pu).includes(pvw) : false;
    const a = this.newH({ origin: u, face: f, elem, kind });
    const b = this.newH({ origin: v, face: f, elem, kind });
    this.H[a].twin = b; this.H[b].twin = a;
    // u 쪽: b → (pu.next), pu → a
    this.H[b].next = this.H[pu].next; this.H[this.H[pu].next].prev = b;
    this.H[pu].next = a; this.H[a].prev = pu;
    if (isNew) { this.H[a].next = b; this.H[b].prev = a; } else {
      this.H[a].next = this.H[pvw].next; this.H[this.H[pvw].next].prev = a;
      this.H[pvw].next = b; this.H[b].prev = pvw;
    }
    this.mark(pu, this.H[b].next, ...(pvw ? [pvw, this.H[a].next] : []));
    if (!sameCycle) { this.touch?.events.push({ type: isNew ? 'antenna' : 'connect', elem, f }); return null; }
    // face 쪼개기: a 쪽 순환은 f 를 지키고, b 쪽 순환에 새 face
    const cb = this.cycle(b), ca = this.cycle(a);
    if (shoelace(this.poly(cb)) <= 0 || shoelace(this.poly(ca)) <= 0) throw new Error(`${elem}: 이 스크립트는 유계 face 를 두 유계 face 로 쪼개는 경우만 다룬다`);
    const nf = `F${this.nF++}`;
    this.F[nf] = { id: nf, space: null };
    for (const i of cb) { this.H[i].face = nf; this.markFace(i); }
    // f 의 구멍(안쪽 순환)을 새 face 로 옮길지: 점 하나로 판정(국소: f 의 순환만 본다)
    const poly = this.poly(cb);
    for (const hc of this.innerCycles(f)) if (inPoly(this.V[this.H[hc[0]].origin], poly)) for (const i of hc) { this.H[i].face = nf; this.markFace(i); }
    this.markF(f, nf);
    this.touch?.events.push({ type: 'splitFace', elem, f, nf });
    return nf;
  }
  innerCycles(f) {
    const seen = new Set(), out = [];
    for (const h of Object.values(this.H)) {
      if (h.face !== f || seen.has(h.id)) continue;
      const c = this.cycle(h.id); c.forEach((i) => seen.add(i));
      if (shoelace(this.poly(c)) <= 1e-9) out.push(c);
    }
    return out;
  }
  // 변 지우기: 두 half-edge 가 다른 face 면 face 를 합친다(남는 쪽 = h 의 face). 같은 face 면 안테나를 지운다
  removeEdge(elem) {
    const hs = Object.values(this.H).filter((x) => x.elem === elem);
    const evs = [];
    for (const h of hs) {
      if (!this.H[h.id]) continue;
      const t = this.H[h.twin];
      const fk = h.face, fg = t.face;
      const tipV = h.next === t.id, tipU = t.next === h.id; // v(=h 의 끝) 또는 u 가 차수 1
      const link = (a, b) => { this.H[a].next = b; this.H[b].prev = a; };
      if (tipV && tipU) { /* 혼자 선 변: 순환째 사라진다 */ }
      else if (tipV) link(h.prev, t.next);
      else if (tipU) link(t.prev, h.next);
      else { link(h.prev, t.next); link(t.prev, h.next); }
      this.mark(h.id, t.id, h.prev, h.next, t.prev, t.next);
      delete this.H[h.id]; delete this.H[t.id];
      if (fk !== fg) {
        for (const x of Object.values(this.H)) if (x.face === fg) { x.face = fk; this.markFace(x.id); } // 지워지는 face 의 순환만 옮긴다
        delete this.F[fg];
        this.markF(fk, fg);
        evs.push({ type: 'mergeFace', elem, keep: fk, gone: fg });
      } else evs.push({ type: 'removeAntenna', elem, f: fk });
    }
    // 고아 꼭짓점(나가는 변이 없음) 지우기
    for (const v of Object.keys(this.V)) if (!this.outgoing(v).length) { delete this.V[v]; evs.push({ type: 'removeVertex', v }); }
    this.touch?.events.push(...evs);
    return evs;
  }
  // 꼭짓점 옮기기: 좌표만 바꾼다. 둘레 순서가 그대로이고 변끼리 새로 교차하지 않으면 위상이 그대로다(국소 편집으로 충분)
  moveVertices(moves) {
    const order = (v) => this.outgoing(v).sort((x, y) => this.ang(x.id) - this.ang(y.id)).map((h) => h.id);
    const around = new Set(Object.keys(moves));
    for (const v of Object.keys(moves)) for (const h of this.outgoing(v)) around.add(this.dest(h.id));
    const before = Object.fromEntries([...around].map((v) => [v, order(v)]));
    const rot = (a) => { const k = a.indexOf([...a].sort()[0]); return [...a.slice(k), ...a.slice(0, k)].join(','); };
    for (const [v, p] of Object.entries(moves)) this.V[v] = p;
    const sameOrder = [...around].every((v) => rot(order(v)) === rot(before[v]));
    // 옮긴 꼭짓점에 닿은 변이 다른 변과 안쪽에서 만나는가
    const segs = Object.values(this.H).filter((h) => h.id < h.twin || !this.H[h.twin]).map((h) => [h.origin, this.dest(h.id)]);
    const moved = segs.filter(([a, b]) => moves[a] || moves[b]);
    const X = (a, b, c, d) => { const r = sub(b, a), s = sub(d, c), den = crs(r, s); if (Math.abs(den) < 1e-12) return false; const t = crs(sub(c, a), s) / den, u = crs(sub(c, a), r) / den; return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9; };
    const crossing = moved.some(([a, b]) => segs.some(([c, d]) => ![a, b].includes(c) && ![a, b].includes(d) && X(this.V[a], this.V[b], this.V[c], this.V[d])));
    const faces = new Set();
    for (const v of Object.keys(moves)) for (const h of this.outgoing(v)) { faces.add(h.face); faces.add(this.H[h.twin].face); }
    this.markF(...faces);
    const ok = sameOrder && !crossing;
    this.touch?.events.push({ type: 'moveVertices', moves: Object.keys(moves), topologyKept: ok, faces: [...faces] });
    return ok;
  }
  // ---- 읽기 ----
  faces() {
    const out = [];
    for (const f of Object.values(this.F)) {
      if (f.id === 'F0') continue;
      const hs = Object.values(this.H).filter((h) => h.face === f.id);
      const seen = new Set(); let outer = null; const holes = [];
      for (const h of hs) { if (seen.has(h.id)) continue; const c = this.cycle(h.id); c.forEach((i) => seen.add(i)); const p = this.poly(c); if (shoelace(p) > 1e-9) outer = p; else holes.push(p); }
      out.push({ id: f.id, space: f.space, outer, holes, area: r3(shoelace(outer)) });
    }
    return out;
  }
  adjacency(model) {
    const sp = (f) => (f === 'F0' ? OUT : this.F[f].space);
    const g = new Map();
    const opMid = openingPoints(model);
    for (const h of Object.values(this.H)) {
      const t = this.H[h.twin];
      if (h.id > t.id) continue;
      let a = sp(h.face), b = sp(t.face);
      if (a === b) continue;
      if (b !== OUT && (a === OUT || a > b)) [a, b] = [b, a];
      const k = `${a}|${b}`; const e = g.get(k) || { a, b, via: new Set(), passable: false };
      e.via.add(h.elem);
      if (h.kind === 'virtual') e.passable = true;
      const A = this.V[h.origin], B = this.V[t.origin];
      for (const o of opMid) if (o.host === h.elem && o.door && segDist(o.p, A, B) < 1e-6) e.passable = true;
      g.set(k, e);
    }
    return [...g.values()].map((e) => ({ ...e, via: [...e.via].sort() })).sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));
  }
}
function openingPoints(model) {
  return (model.openings ?? []).map((o) => {
    const e = model.edges.find((x) => x.id === o.host), V = model.vertices;
    const A = V[e.path[0]], B = V[e.path[e.path.length - 1]], L = len(sub(B, A)), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    const s = (o.from === e.path[0] ? o.s : L - o.s - o.width) + o.width / 2;
    return { host: o.host, p: [A[0] + u[0] * s, A[1] + u[1] * s], door: o.fill?.kind === 'door' };
  });
}
// 전체 재계산 결과를 같은 형식으로
function fullRead(model) {
  const r = build(model), V = r.vertices;
  const faces = r.faces.filter((f) => f.outer).map((f) => ({ id: f.id, space: f.space, outer: f.outer.map((v) => V[v]), holes: f.holes.map((h) => h.map((v) => V[v])), area: f.area }));
  const adjacency = r.adjacency.map((e) => ({ a: e.a, b: e.b, via: [...new Set(e.via.filter((x) => model.edges.some((m) => m.id === x)))].sort(), passable: e.passable }));
  return { faces, adjacency, halfedges: r.halfedges.length };
}
function compare(L, F) {
  const lf = L.faces, ff = F.faces;
  const faceRows = lf.map((f) => {
    const g = ff.find((x) => samePolygon(x.outer, f.outer));
    return { local: f.space, full: g?.space ?? null, polygon: Boolean(g), area: [f.area, g?.area ?? null], idSame: g?.space === f.space };
  });
  const adjKey = (e) => `${e.a}|${e.b}|${e.via.join('·')}|${e.passable}`;
  const la = L.adjacency.map(adjKey).sort(), fa = F.adjacency.map(adjKey).sort();
  return {
    faces: faceRows.every((r) => r.polygon) && lf.length === ff.length,
    areas: faceRows.every((r) => r.area[0] === r.area[1]),
    ids: faceRows.every((r) => r.idSame),
    adjacency: la.join(';') === fa.join(';'),
    faceRows, localAdj: L.adjacency, fullAdj: F.adjacency,
  };
}

// ---------- 시나리오 ----------
// DSL 원본(models.json 형식)에 같은 연산을 적용하는 도우미
const dsl = {
  addVertex: (m, v, p) => { m.vertices[v] = p; },
  addEdge: (m, id, path, kind = 'wall') => { m.edges.push({ id, kind, path, ...(kind === 'wall' ? { thickness: 0.2 } : {}) }); },
  removeEdge: (m, id) => {
    m.edges = m.edges.filter((e) => e.id !== id);
    const used = new Set(m.edges.flatMap((e) => e.path));
    for (const v of Object.keys(m.vertices)) if (!used.has(v)) delete m.vertices[v];
  },
};
const base = (spaces) => ({
  id: 'E3', tol: 0.001,
  vertices: { '1A': [0, 0], '3A': [10, 0], '3B': [10, 6], '1B': [0, 6] },
  edges: [
    { id: 'W1', kind: 'wall', path: ['1A', '3A'], thickness: 0.2 },
    { id: 'W2', kind: 'wall', path: ['3A', '3B'], thickness: 0.2 },
    { id: 'W3', kind: 'wall', path: ['3B', '1B'], thickness: 0.2 },
    { id: 'W4', kind: 'wall', path: ['1B', '1A'], thickness: 0.2 },
  ],
  openings: [{ id: 'O1', host: 'W1', from: '1A', s: 1.0, width: 0.9, fill: { id: 'D1', kind: 'door' } }],
  spaces,
});

// ID 규칙 세 가지 읽기. 연산의 사건(events)과 앞뒤 face 를 보고 실 ID 를 정한다
//   제안(위상): face 가 쪼개지거나 합쳐질 때만 새 ID(ADR-0012 결정 3 을 face 수의 변화로 읽음). 안쪽 순환·꼭짓점 옮기기는 유지. 기준점은 액션이 고친다.
//   기하(글자 그대로): 바깥 경계 다각형(축 윤곽)이 바뀐 face 는 모두 새 ID.
//   기준점만(D-016 만): 액션은 기준점을 고치지 않는다. 전체 재계산이 기준점으로 붙인 ID 를 그대로 쓴다.
function runChain(name, model0, ops, { m = 0 } = {}) {
  const loc = new Local(model0);
  let model = clone(model0);
  const ids = { n: Math.max(0, ...model0.spaces.map((s) => Number(s.id.slice(1)) || 0)) };
  const nextId = () => `S${++ids.n}`;
  const geomIds = { map: Object.fromEntries(loc.faces().map((f) => [f.id, f.space])), n: ids.n };
  const lineage = [];
  const states = [snapshot('처음', null)];
  function snapshot(title, op, extra = {}) {
    const L = { faces: loc.faces(), adjacency: loc.adjacency(model) };
    const F = fullRead(model);
    return { title, op, model: clone(model), local: L, full: F, cmp: compare(L, F), ...extra };
  }
  for (const op of ops) {
    const prevFaces = loc.faces();
    loc.begin();
    const sp0 = clone(model.spaces);
    op.local(loc);
    op.dsl?.(model);
    const t = loc.end();
    // --- 제안 규칙: 사건에 따라 ID 와 기준점 ---
    const notes = [];
    const fp = (fid) => loc.faces().find((f) => f.id === fid);
    for (const ev of t.events) {
      if (ev.type === 'splitFace') {
        const old = loc.F[ev.f].space;
        const kids = [ev.f, ev.nf].map((fid) => {
          const f = fp(fid), ip = innerPoint(f.outer, f.holes, { m }), id = nextId();
          const nm = op.names?.shift();
          loc.F[fid].space = id;
          return { id, name: nm, at: ip.at.map(r3), parent: old, rule: ip.rule, g: ip.g.map(r3), clear: r3(ip.clear) };
        });
        model.spaces = model.spaces.filter((s) => s.id !== old).concat(kids.map(({ id, name, at, parent }) => ({ id, ...(name ? { name } : {}), at, parent })));
        lineage.push({ op: op.title, from: [old], to: kids.map((k) => k.id), why: 'face 쪼개기' });
        notes.push(...kids.map((k) => `${k.id}${k.name ? ' ' + k.name : ''}: 기준점 ${k.rule} (${k.at.join(', ')})`));
      }
      if (ev.type === 'mergeFace') {
        const a = sp0.find((s) => s.id === prevFaces.find((f) => f.id === ev.keep)?.space)?.id, b = sp0.find((s) => s.id === prevFaces.find((f) => f.id === ev.gone)?.space)?.id;
        const f = fp(ev.keep), ip = innerPoint(f.outer, f.holes, { m }), id = nextId();
        loc.F[ev.keep].space = id;
        model.spaces = model.spaces.filter((s) => s.id !== a && s.id !== b).concat([{ id, at: ip.at.map(r3), parent: [a, b] }]);
        lineage.push({ op: op.title, from: [a, b], to: [id], why: 'face 합치기' });
        notes.push(`${id}: 기준점 ${ip.rule} (${ip.at.map(r3).join(', ')})`);
      }
      if (ev.type === 'moveVertices') {
        if (!ev.topologyKept) notes.push('위상이 바뀜: 지우고 다시 넣기로 처리해야 한다');
        for (const fid of ev.faces) {
          if (fid === 'F0') continue;
          const f = fp(fid), s = model.spaces.find((x) => x.id === f.space);
          if (s && !inside(s.at, f.outer, f.holes)) {
            notes.push(`알림: ${s.id} 의 기준점 (${s.at.join(', ')}) 이 자기 face 밖으로 넘어감`);
            if (op.fixRefs) { const ip = innerPoint(f.outer, f.holes, { m }); notes.push(`고침: ${s.id} 기준점을 ${ip.rule} (${ip.at.map(r3).join(', ')}) 로 다시 놓음`); s.at = ip.at.map(r3); }
          }
        }
      }
    }
    // --- 기하 읽기: 바깥 경계 다각형이 바뀐 face 는 새 ID ---
    const geo = [];
    const now = loc.faces();
    const gmap = {};
    for (const f of now) {
      const before = prevFaces.find((p) => samePolygon(p.outer, f.outer));
      if (before && geomIds.map[before.id]) gmap[f.id] = geomIds.map[before.id];
      else { gmap[f.id] = `S${++geomIds.n}*`; geo.push(gmap[f.id]); }
    }
    geomIds.map = gmap;
    // --- 기준점만 읽기: 액션 전 기준점 그대로 전체 재계산 ---
    const refOnly = fullRead({ ...model, spaces: sp0 }).faces.map((f) => f.space);
    states.push(snapshot(op.title, op.key, {
      touched: { he: t.he.size, fc: [...t.fc].filter((i) => !t.he.has(i)).length, v: t.events.filter((e) => e.type === 'moveVertices').flatMap((e) => e.moves).length, f: [...t.f].filter((x) => x !== 'F0').length, totalHe: Object.keys(loc.H).length },
      segs: [...new Set([...t.he, ...t.fc, ...t.events.filter((e) => e.type === 'moveVertices').flatMap((e) => e.moves.flatMap((v) => loc.outgoing(v).flatMap((h) => [h.id, h.twin])))])].filter((i) => loc.H[i]).map((i) => [loc.V[loc.H[i].origin], loc.V[loc.dest(i)]]),
      events: t.events.map((e) => e.type), notes,
      readings: { proposal: now.map((f) => f.space), geometric: now.map((f) => gmap[f.id]), refOnly },
    }));
  }
  return { name, states, lineage };
}

const W5ops = {
  antenna: { key: 'antenna', title: '벽 W5 세우기(매달린 벽)', local: (l) => { l.splitEdge('W1', 'K', [6, 0]); l.insertEdge('K', 'T', 'W5', 'wall', [6, 3.5]); }, dsl: (m) => { dsl.addVertex(m, 'K', [6, 0]); dsl.addVertex(m, 'T', [6, 3.5]); dsl.addEdge(m, 'W5', ['K', 'T']); } },
  vb: { key: 'vb', title: '가상 경계 VB1 긋기(쪼개기)', names: ['거실', '주방'], local: (l) => { l.splitEdge('W3', 'M', [6, 6]); l.insertEdge('T', 'M', 'VB1', 'virtual'); }, dsl: (m) => { dsl.addVertex(m, 'M', [6, 6]); dsl.addEdge(m, 'VB1', ['T', 'M'], 'virtual'); } },
  move: { key: 'move', title: '벽 옮기기(W5·VB1 을 x 6 → 7)', local: (l) => l.moveVertices({ K: [7, 0], T: [7, 3.5], M: [7, 6] }), dsl: (m) => { m.vertices.K = [7, 0]; m.vertices.T = [7, 3.5]; m.vertices.M = [7, 6]; } },
  unvb: { key: 'unvb', title: '가상 경계 VB1 지우기(합치기)', local: (l) => { l.removeEdge('VB1'); l.mergeVertex('M'); }, dsl: (m) => dsl.removeEdge(m, 'VB1') },
  unw5: { key: 'unw5', title: '벽 W5 지우기(매달린 벽)', local: (l) => { l.removeEdge('W5'); l.mergeVertex('K'); }, dsl: (m) => dsl.removeEdge(m, 'W5') },
};
export function scenarios() {
  const s0 = base([{ id: 'S0', at: [5, 3] }]);
  const chainA = runChain('E3 계열', s0, [W5ops.antenna, W5ops.vb, W5ops.move, W5ops.unvb, W5ops.unw5]);
  // 기준점이 넘어가는 예: 쪼갠 뒤 칸막이를 x 6 → 2 로 크게 옮긴다. 알림만(고치지 않음) / 알림 + 고침
  const far = (fix) => ({ key: fix ? 'farfix' : 'far', title: fix ? '벽 크게 옮기기 + 기준점 고침' : '벽 크게 옮기기(x 6 → 2)', fixRefs: fix, local: (l) => l.moveVertices({ K: [2, 0], T: [2, 3.5], M: [2, 6] }), dsl: (m) => { m.vertices.K = [2, 0]; m.vertices.T = [2, 3.5]; m.vertices.M = [2, 6]; } });
  const chainB = runChain('기준점 넘어감', s0, [W5ops.antenna, W5ops.vb, far(false)]);
  const chainB2 = runChain('기준점 넘어감 + 고침', s0, [W5ops.antenna, W5ops.vb, far(true)]);
  // ㄱ자 복도를 만드는 쪼개기: 꺾인 벽 W6 (K2 → C → E)
  const chainC = runChain('ㄱ자 쪼개기', s0, [{
    key: 'L', title: '꺾인 벽 W6 세우기(쪼개기)', names: ['복도', '방'],
    local: (l) => { l.splitEdge('W1', 'K2', [2, 0]); l.splitEdge('W2', 'E', [10, 4.5]); l.insertEdge('K2', 'C', 'W6', 'wall', [2, 4.5]); l.insertEdge('C', 'E', 'W6', 'wall'); },
    dsl: (m) => { dsl.addVertex(m, 'K2', [2, 0]); dsl.addVertex(m, 'C', [2, 4.5]); dsl.addVertex(m, 'E', [10, 4.5]); dsl.addEdge(m, 'W6', ['K2', 'C', 'E']); },
  }]);
  // 크기와 상관없이 국소인지: 4 × 3 칸 격자(실 12)에서 한 실만 쪼개고 칸막이를 옮긴다
  const g = { id: 'G', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [] };
  const X = [0, 5, 10, 15, 20], Y = [0, 4, 8, 12];
  X.forEach((x, i) => Y.forEach((y, j) => (g.vertices[`g${i}${j}`] = [x, y])));
  Y.forEach((y, j) => g.edges.push({ id: `H${j}`, kind: 'wall', path: [`g0${j}`, `g4${j}`], thickness: 0.2 }));
  X.forEach((x, i) => g.edges.push({ id: `U${i}`, kind: 'wall', path: [`g${i}0`, `g${i}3`], thickness: 0.2 }));
  let k = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) g.spaces.push({ id: `S${++k}`, at: [X[i] + 2.5, Y[j] + 2] });
  const chainD = runChain('격자 12실', g, [
    { key: 'gsplit', title: 'S6 을 가상 경계로 쪼개기', local: (l) => { l.splitEdge('H1', 'P', [7.5, 4]); l.splitEdge('H2', 'Q', [7.5, 8]); l.insertEdge('P', 'Q', 'VB2', 'virtual'); }, dsl: (m) => { dsl.addVertex(m, 'P', [7.5, 4]); dsl.addVertex(m, 'Q', [7.5, 8]); dsl.addEdge(m, 'VB2', ['P', 'Q'], 'virtual'); } },
    { key: 'gmove', title: '가상 경계 옮기기(x 7.5 → 8)', local: (l) => l.moveVertices({ P: [8, 4], Q: [8, 8] }), dsl: (m) => { m.vertices.P = [8, 4]; m.vertices.Q = [8, 8]; } },
    { key: 'gmerge', title: '가상 경계 지우기(합치기)', local: (l) => { l.removeEdge('VB2'); l.mergeVertex('P'); l.mergeVertex('Q'); }, dsl: (m) => dsl.removeEdge(m, 'VB2') },
  ]);
  return { chainA, chainB, chainB2, chainC, chainD };
}

// 원호 띠(폴리라인 근사): 중심 (0,0), 반지름 r0~r1, 각도 a0~a1(도), 2° 마다 꼭짓점
export function arcBand(r0, r1, a0, a1, step = 2) {
  const n = Math.round((a1 - a0) / step), P = [];
  for (let i = 0; i <= n; i++) { const t = ((a0 + i * step) * Math.PI) / 180; P.push([r1 * Math.cos(t), r1 * Math.sin(t)]); }
  for (let i = n; i >= 0; i--) { const t = ((a0 + i * step) * Math.PI) / 180; P.push([r0 * Math.cos(t), r0 * Math.sin(t)]); }
  return P;
}
export function innerCases() {
  const L = [[0, 0], [2, 0], [2, 4.5], [10, 4.5], [10, 6], [0, 6]];
  const rect = [[2, 0], [10, 0], [10, 4.5], [2, 4.5]];
  const t2 = arcBand(19, 23, 50, 130), u = arcBand(19, 23, 0, 180);
  const exactSector = (r0, r1, deg) => { const a = (deg * Math.PI) / 360; return ((2 / 3) * (r1 ** 3 - r0 ** 3) / (r1 ** 2 - r0 ** 2)) * Math.sin(a) / a; };
  const rows = [
    { id: 'rect', name: '직사각형 방(8 × 4.5)', poly: rect },
    { id: 'L', name: 'ㄱ자 복도(폭 2·1.5)', poly: L },
    { id: 't2', name: 'T2 원호 띠 80°(r 19~23)', poly: t2, exactG: [0, r3(exactSector(19, 23, 80))] },
    { id: 'u', name: '반원 띠 180°(r 19~23, 변형)', poly: u, exactG: [0, r3(exactSector(19, 23, 180))] },
  ];
  return rows.map((c) => {
    const h = c.id === 't2' || c.id === 'u' ? 0.1 : 0.05;
    const a = innerPoint(c.poly, [], { m: 0, h }), b = innerPoint(c.poly, [], { m: 0.5, h }), s = scanlinePoint(c.poly);
    return { ...c, area: r3(shoelace(c.poly)), g: a.g.map(r3), gInside: a.gInside, gClear: r3(a.gClear), m0: { rule: a.rule, at: a.at.map(r3), clear: r3(a.clear) }, m05: { rule: b.rule, at: b.at.map(r3), clear: r3(b.clear) }, scan: { at: s.at, clear: r3(s.clear) }, h };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const S = scenarios(), I = innerCases();
  const strip = (c) => ({ name: c.name, lineage: c.lineage, states: c.states.map((s) => ({ title: s.title, op: s.op, touched: s.touched, events: s.events, notes: s.notes, readings: s.readings, cmp: { faces: s.cmp.faces, areas: s.cmp.areas, ids: s.cmp.ids, adjacency: s.cmp.adjacency, faceRows: s.cmp.faceRows, localAdj: s.cmp.localAdj, fullAdj: s.cmp.fullAdj }, spaces: s.model.spaces, fullHalfedges: s.full.halfedges })) });
  writeFileSync(join(DIR, 'results.json'), JSON.stringify({ id: 'EDITS-2026-12-12-results', updated: '2026-12-12', issue: 47, note: 'edits.mjs 가 계산한 결과. 상태마다 국소 편집(local)과 전체 재계산(full)의 대조(cmp), 건드린 half-edge 수(touched), ID 규칙 세 읽기(readings), 계보(lineage). inner 는 안쪽 점 규칙.', chains: Object.fromEntries(Object.entries(S).map(([k, c]) => [k, strip(c)])), inner: I.map(({ poly, ...r }) => r) }, null, 1) + '\n');
  for (const c of Object.values(S)) {
    console.log(`\n# ${c.name}`);
    for (const s of c.states) console.log(`  ${s.title}: 국소=전체 face ${s.cmp.faces} 면적 ${s.cmp.areas} ID ${s.cmp.ids} 인접 ${s.cmp.adjacency}${s.touched ? ` | 연결 ${s.touched.he} face칸 ${s.touched.fc} 꼭짓점 ${s.touched.v} / 전체 ${s.touched.totalHe}, face ${s.touched.f}` : ''} | 제안 ${s.readings?.proposal ?? s.local.faces.map((f) => f.space)} 기하 ${s.readings?.geometric ?? '-'} 기준점만 ${s.readings?.refOnly ?? '-'} ${s.notes?.join(' / ') ?? ''}`);
    console.log('  계보', JSON.stringify(c.lineage));
  }
  for (const r of I) console.log(r.name, r.area, 'g', r.g, r.gInside, r.gClear, 'm0', r.m0, 'm0.5', r.m05, 'scan', r.scan, r.exactG ?? '');
}
