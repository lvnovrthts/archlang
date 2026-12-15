#!/usr/bin/env node
// #49 DCEL 올리기(덮기·교차) = 겹치기(overlay) 시험 스크립트. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. #47 edits.mjs 의 Local(국소 DCEL)을 이어받아(subclass) 올리기를 국소 편집 + 겹치기 단계로 돌린다.
//      ① 교점 찾기 → ② 변 나누기(splitEdge) → ③ 위 공간 윤곽 넣기(insertEdge: 안테나·잇기·face 쪼개기, 교점이 없으면 새 편집 "순환 넣기")
//      → ④ face 라벨(아래 공간, 위 안/밖) 붙이기 → ⑤ 덮기만: 위 안쪽 변 지우기(removePiece: face 합치기) → ⑥ 고아 꼭짓점 지우기, 요소 다시 이름 붙이기
//      → ⑦ ID·부모·기준점.
//   2. 같은 올리기를 DSL 원본(꼭짓점, 벽·가상 경계, 개구부, 실 ID 와 기준점)에도 적용하고 #38 build() 로 전체를 다시 계산해
//      face(바깥 경계와 구멍), 축 면적, 인접(실 쌍, 경유 요소, 통행), 실 ID 를 맞춘다.
//   3. ID 규칙 읽기 셋(제안: 위상 + 라벨, ADR-0012 글자 그대로, 위상만 ADR-0031)과 기준점 규칙 둘(모두 새로, 부모 점 물려받기)을 함께 계산한다.
//   4. T2 원호 띠는 폴리라인(2°)으로 근사하고, 원호 그대로의 정확한 면적을 따로 적분해 차이를 적는다.
// 단독 실행: node overlay.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, samePolygon, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local, shoelace, inPoly, centroid, clearance, scanlinePoint, arcBand, r3 } from '../2026-12-12-dcel-local-edits/edits.mjs';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = (a) => Math.hypot(a[0], a[1]);
const clone = (x) => JSON.parse(JSON.stringify(x));
const key = (p) => `${r3(p[0])},${r3(p[1])}`;
const inside = (p, outer, holes = []) => inPoly(p, outer) && !holes.some((h) => inPoly(p, h));
function segX(a, b, c, d) { // 두 선분의 안쪽끼리 교점: [t, u, p] 또는 null
  const r = sub(b, a), s = sub(d, c), den = crs(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = crs(sub(c, a), s) / den, u = crs(sub(c, a), r) / den;
  if (t <= 1e-9 || t >= 1 - 1e-9 || u <= 1e-9 || u >= 1 - 1e-9) return null;
  return [t, u, [a[0] + r[0] * t, a[1] + r[1] * t]];
}
function segDist(p, a, b) { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return [len(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t])), [a[0] + ab[0] * t, a[1] + ab[1] * t]]; }

// ---------- 기준점 규칙 (ADR-0031 결정 2 의 근사) ----------
// 무게중심 g 가 face 안이고 축 경계에서 m 이상이면 g. 아니면 medial axis(가장 가까운 경계점이 둘 이상인 점) 가운데
// 경계에서 m 이상인 점 중 g 에 가장 가까운 점. 그런 점이 없으면 가장 깊은 자리. 격자 h 로 근사한다.
export function refPoint(outer, holes = [], { m = 0.5, h = 0.1 } = {}) {
  const g = centroid(outer), rings = [outer, ...holes];
  const gin = inside(g, outer, holes), gc = gin ? clearance(g, rings) : 0;
  if (gin && gc >= m) return { rule: '무게중심', at: g.map(r3), clear: r3(gc) };
  const segs = rings.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]]));
  const xs = outer.map((p) => p[0]), ys = outer.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best = null, deep = null;
  for (let x = x0 + h / 2; x < x1; x += h) for (let y = y0 + h / 2; y < y1; y += h) {
    const p = [x, y];
    if (!inside(p, outer, holes)) continue;
    const ds = segs.map(([a, b]) => segDist(p, a, b));
    const d1 = Math.min(...ds.map((d) => d[0]));
    if (!deep || d1 > deep.d) deep = { p, d: d1 };
    if (d1 < m) continue;
    // 가장 가까운 경계점이 서로 다른 방향(사이각 60° 넘음)에 둘 이상이면 medial axis 위로 본다
    const near = ds.filter((d) => d[0] <= d1 + h).map((d) => sub(d[1], p));
    const medial = near.some((q) => near.some((r) => dot(q, r) < 0.5 * len(q) * len(r)));
    if (!medial) continue;
    const dg = len(sub(p, g));
    if (!best || dg < best.dg - 1e-9) best = { p, dg, d: d1 };
  }
  if (best) return { rule: gin ? 'medial axis(무게중심 여유 부족)' : 'medial axis(무게중심이 밖)', at: best.p.map(r3), clear: r3(best.d) };
  return { rule: '가장 깊은 자리', at: deep.p.map(r3), clear: r3(deep.d) };
}

// ---------- 국소 DCEL 확장 ----------
export class OLocal extends Local {
  constructor(model) {
    super(model);
    for (const f of Object.values(this.F)) f.lower = f.space; // 겹치기 라벨: 아래 공간
  }
  // 변 넣기(#47 insertEdge 와 같고, 바깥 face F0 를 쪼개는 경우를 더했다: 넓이가 양수인 순환이 새 유계 face)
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
    this.H[b].next = this.H[pu].next; this.H[this.H[pu].next].prev = b;
    this.H[pu].next = a; this.H[a].prev = pu;
    if (isNew) { this.H[a].next = b; this.H[b].prev = a; } else {
      this.H[a].next = this.H[pvw].next; this.H[this.H[pvw].next].prev = a;
      this.H[pvw].next = b; this.H[b].prev = pvw;
    }
    this.mark(pu, this.H[b].next, ...(pvw ? [pvw, this.H[a].next] : []));
    if (!sameCycle) { this.touch?.events.push({ type: isNew ? 'antenna' : 'connect', elem, f }); return null; }
    const cb = this.cycle(b), ca = this.cycle(a);
    const sb = shoelace(this.poly(cb)), sa = shoelace(this.poly(ca));
    let newSide;
    if (sb > 1e-9 && sa > 1e-9) newSide = cb; // 유계 face 를 둘로
    else if (sb > 1e-9) newSide = cb; else if (sa > 1e-9) newSide = ca; // 바깥 face 에서 유계 face 하나를 떼어냄
    else throw new Error(`${elem}: 양수 넓이 순환이 없다`);
    const other = newSide === cb ? ca : cb;
    const nf = `F${this.nF++}`;
    this.F[nf] = { id: nf, space: null, lower: this.F[f].lower };
    for (const i of newSide) { this.H[i].face = nf; this.markFace(i); }
    const poly = this.poly(newSide);
    for (const hc of this.innerCycles(f)) if (!hc.includes(other[0]) && inPoly(this.V[this.H[hc[0]].origin], poly)) for (const i of hc) { this.H[i].face = nf; this.markFace(i); }
    this.markF(f, nf);
    this.touch?.events.push({ type: 'splitFace', elem, f, nf });
    return nf;
  }
  // 새 편집: 순환 넣기. 기존 변과 만나지 않는 닫힌 윤곽(pts 반시계)을 face f 안에 넣는다.
  // f 에는 시계 방향 안쪽 순환(구멍)이 생기고, 반시계 순환에 새 face 가 생긴다. f 의 다른 구멍이 윤곽 안이면 새 face 로 옮긴다.
  insertCycle(names, pts, elem, kind, f) {
    const n = pts.length, A = [], B = [];
    names.forEach((v, i) => { this.V[v] = pts[i]; });
    const nf = `F${this.nF++}`;
    this.F[nf] = { id: nf, space: null, lower: this.F[f].lower };
    for (let i = 0; i < n; i++) { A.push(this.newH({ origin: names[i], face: nf, elem, kind })); B.push(this.newH({ origin: names[(i + 1) % n], face: f, elem, kind })); }
    for (let i = 0; i < n; i++) {
      this.H[A[i]].twin = B[i]; this.H[B[i]].twin = A[i];
      this.H[A[i]].next = A[(i + 1) % n]; this.H[A[(i + 1) % n]].prev = A[i];
      this.H[B[i]].next = B[(i - 1 + n) % n]; this.H[B[(i - 1 + n) % n]].prev = B[i];
    }
    const moved = [];
    for (const hc of this.innerCycles(f)) if (!hc.includes(B[0]) && inPoly(this.V[this.H[hc[0]].origin], pts)) { for (const i of hc) { this.H[i].face = nf; this.markFace(i); } moved.push(hc); }
    this.markF(f, nf);
    this.touch?.events.push({ type: 'insertCycle', elem, f, nf });
    return { nf, moved };
  }
  // 변 조각 하나 지우기(#47 removeEdge 는 요소 전체를 지운다. 덮기는 위 공간 안쪽 조각만 지운다)
  removePiece(hid) {
    const h = this.H[hid], t = this.H[h.twin];
    const fk = h.face, fg = t.face;
    const tipV = h.next === t.id, tipU = t.next === h.id;
    const link = (a, b) => { this.H[a].next = b; this.H[b].prev = a; };
    if (tipV && tipU) { /* 혼자 선 변 */ } else if (tipV) link(h.prev, t.next); else if (tipU) link(t.prev, h.next);
    else { link(h.prev, t.next); link(t.prev, h.next); }
    this.mark(h.id, t.id, h.prev, h.next, t.prev, t.next);
    delete this.H[h.id]; delete this.H[t.id];
    const ev = [];
    if (fk !== fg) {
      const keep = fk === 'F0' ? fk : fg === 'F0' ? fg : fk, gone = keep === fk ? fg : fk;
      for (const x of Object.values(this.H)) if (x.face === gone) { x.face = keep; this.markFace(x.id); }
      this.F[keep].up = this.F[keep].up || this.F[gone].up;
      this.F[keep].lowers = [...new Set([...(this.F[keep].lowers || [this.F[keep].lower]), ...(this.F[gone].lowers || [this.F[gone].lower])])];
      this.F[keep].lowerArea = mergeArea(this.F[keep], this.F[gone]);
      this.F[keep].enclosed = false;
      delete this.F[gone];
      this.markF(keep, gone);
      ev.push({ type: 'mergeFace', elem: h.elem, keep, gone });
    } else ev.push({ type: 'removeAntenna', elem: h.elem, f: fk });
    for (const v of [h.origin, t.origin]) if (this.V[v] && !this.outgoing(v).length) { delete this.V[v]; ev.push({ type: 'removeVertex', v }); }
    this.touch?.events.push(...ev);
  }
}
function mergeArea(a, b) {
  const o = { ...(a.lowerArea || {}) };
  for (const [k, v] of Object.entries(b.lowerArea || {})) o[k] = (o[k] || 0) + v;
  return o;
}

// ---------- 전체 재계산(#47 fullRead 와 같고 구멍도 비교) ----------
function fullRead(model) {
  const r = build(model), V = r.vertices;
  const faces = r.faces.filter((f) => f.outer).map((f) => ({ id: f.id, space: f.space, outer: f.outer.map((v) => V[v]), holes: f.holes.map((h) => h.map((v) => V[v])), area: f.area }));
  const adjacency = r.adjacency.map((e) => ({ a: e.a, b: e.b, via: [...new Set(e.via.filter((x) => model.edges.some((m) => m.id === x)))].sort(), passable: e.passable }));
  return { faces, adjacency, halfedges: r.halfedges.length };
}
// build() 는 꼭짓점 좌표를 1mm 로 반올림해 돌려준다. 그래서 다각형 대조는 1mm 안에서 같으면 같다고 본다
const TOL = 1.5e-3;
function compare(L, F) {
  const rows = L.faces.map((f) => {
    const g = F.faces.find((x) => samePolygon(x.outer, f.outer, TOL));
    const holes = Boolean(g) && g.holes.length === f.holes.length && f.holes.every((h) => g.holes.some((k) => samePolygon(k, h, TOL)));
    return { local: f.space, full: g?.space ?? null, polygon: Boolean(g) && holes, area: [f.area, g?.area ?? null], idSame: g?.space === f.space };
  });
  const k = (e) => `${e.a}|${e.b}|${e.via.join('·')}|${e.passable}`;
  return {
    faces: rows.every((r) => r.polygon) && L.faces.length === F.faces.length,
    areas: rows.every((r) => r.area[0] === r.area[1]),
    ids: rows.every((r) => r.idSame),
    adjacency: L.adjacency.map(k).sort().join(';') === F.adjacency.map(k).sort().join(';'),
    faceRows: rows,
  };
}

// ---------- DSL 쪽 올리기 ----------
// 벽(경로)을 윤곽 P 로 자른다: P 안쪽 조각을 버리고 남은 연속 구간(run)을 돌려준다. 교점 이름은 names(좌표 → 이름)를 쓴다.
function clipPath(model, e, P, names) {
  const V = model.vertices, pts = e.path.map((v) => ({ n: v, p: V[v] }));
  const runs = []; let cur = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    const cuts = [];
    for (let j = 0; j < P.length; j++) { const x = segX(a.p, b.p, P[j], P[(j + 1) % P.length]); if (x) { const nm = Object.entries(names).find(([k]) => len(sub(k.split(',').map(Number), x[2])) < 2e-3); cuts.push({ t: x[0], n: nm[1], p: x[2] }); } }
    cuts.sort((x, y) => x.t - y.t);
    const chain = [{ ...a, t: 0 }, ...cuts, { ...b, t: 1 }];
    for (let k = 0; k + 1 < chain.length; k++) {
      const m = [(chain[k].p[0] + chain[k + 1].p[0]) / 2, (chain[k].p[1] + chain[k + 1].p[1]) / 2];
      if (inPoly(m, P)) { if (cur.length) runs.push(cur); cur = []; continue; }
      if (!cur.length) cur.push(chain[k]);
      cur.push(chain[k + 1]);
    }
  }
  if (cur.length) runs.push(cur);
  return runs.map((r) => r.map((x) => ({ n: x.n, p: x.p })));
}

// ---------- 올리기 한 번 ----------
// base: DSL 원본. up: { id, name, poly(반시계), elem }. mode: '덮기' | '교차'
export function raise(base, up, mode, { m = 0.5 } = {}) {
  const loc = new OLocal(base);
  let model = clone(base);
  const before = { faces: loc.faces(), spaces: clone(base.spaces) };
  const nId = { n: Math.max(0, ...base.spaces.map((s) => Number(s.id.slice(1)) || 0), Number(up.id.slice(1))) };
  const nextId = () => `S${++nId.n}`;
  const steps = [];
  const P = up.poly;
  const step = (name, fn) => { loc.begin(); const out = fn(); const t = loc.end(); steps.push({ name, he: t.he.size, fc: [...t.fc].filter((i) => !t.he.has(i)).length, f: [...t.f].filter((x) => x !== 'F0').length, events: t.events.map((e) => e.type) }); return [out, t]; };
  const allTouchF = new Set();

  // ① 교점 찾기 + ② 변 나누기
  const names = {};
  const [cross] = step('교점·변 나누기', () => {
    const segs = Object.values(loc.H).filter((h) => h.id < h.twin).map((h) => ({ elem: h.elem, a: loc.V[h.origin], b: loc.V[loc.dest(h.id)] }));
    const xs = [];
    for (let j = 0; j < P.length; j++) for (const s of segs) {
      const x = segX(P[j], P[(j + 1) % P.length], s.a, s.b);
      if (x && !xs.some((y) => key(y.p) === key(x[2]))) xs.push({ edge: j, t: x[0], p: x[2], elem: s.elem });
    }
    xs.forEach((x, i) => { x.name = `X${i + 1}`; names[key(x.p)] = x.name; loc.splitEdge(x.elem, x.name, x.p); });
    return xs;
  });
  // ③ 위 공간 윤곽 넣기
  const ring = [];
  P.forEach((p, j) => { ring.push({ name: `${up.elem}c${j + 1}`, p, isNew: true }); cross.filter((x) => x.edge === j).sort((a, b) => a.t - b.t).forEach((x) => ring.push({ name: x.name, p: x.p, isNew: false })); });
  let moved = [];
  const [, t3] = step(cross.length ? '윤곽 넣기(안테나·잇기·face 쪼개기)' : '순환 넣기(새 편집)', () => {
    if (!cross.length) {
      // 점 위치 찾기: P 의 한 점이 든 가장 작은 유계 face, 없으면 바깥 face
      const fs = loc.faces().filter((f) => inside(P[0], f.outer, f.holes)).sort((a, b) => a.area - b.area);
      const r = loc.insertCycle(ring.map((x) => x.name), P, up.elem, 'virtual', fs[0]?.id ?? 'F0');
      moved = r.moved;
      return;
    }
    const k0 = ring.findIndex((x) => !x.isNew);
    const seq = [...ring.slice(k0), ...ring.slice(0, k0), ring[k0]];
    for (let i = 0; i + 1 < seq.length; i++) loc.insertEdge(seq[i].name, seq[i + 1].name, up.elem, 'virtual', seq[i + 1].p);
  });
  t3.f.forEach((f) => allTouchF.add(f));
  // ④ 라벨: 건드린 face 마다 (아래 공간, 위 안/밖). 옮긴 구멍 순환의 안쪽 face 는 통째로 위 안에 든다
  const [labeled] = step('라벨(겹치기 단계)', () => {
    const fs = loc.faces();
    const enclosed = new Set();
    for (const hc of moved) for (const i of hc) { const tf = loc.H[loc.H[i].twin].face; if (tf !== 'F0') enclosed.add(tf); }
    const out = [];
    for (const f of fs) {
      if (!allTouchF.has(f.id) && !enclosed.has(f.id)) continue;
      const pt = scanlinePoint(f.outer, f.holes).at;
      const F = loc.F[f.id];
      F.up = inPoly(pt, P);
      F.lowers = [F.lower];
      F.lowerArea = { [F.lower]: f.area };
      F.labeled = true; F.enclosed = enclosed.has(f.id) && !allTouchF.has(f.id);
      out.push({ f: f.id, lower: F.lower, up: F.up, enclosed: F.enclosed });
    }
    return out;
  });
  // ⑤ 덮기: 위 안쪽 변 지우기(양쪽 face 가 모두 위 안)
  let removedElems = new Set();
  if (mode === '덮기') {
    step('위 안쪽 변 지우기(face 합치기)', () => {
      for (;;) {
        const h = Object.values(loc.H).find((x) => x.elem !== up.elem && x.face !== 'F0' && loc.F[x.face]?.up && loc.H[x.twin].face !== 'F0' && loc.F[loc.H[x.twin].face]?.up);
        if (!h) break;
        removedElems.add(h.elem);
        loc.removePiece(h.id);
      }
    });
  }
  // ⑥ 요소 다시 이름 붙이기: 가운데가 지워진 벽은 남은 구간(run)마다 요소가 갈린다(DSL 과 같은 이름)
  const runsByElem = {};
  for (const e of base.edges) if (removedElems.has(e.id)) runsByElem[e.id] = clipPath(base, e, P, names);
  step('요소 다시 이름 붙이기', () => {
    for (const [eid, runs] of Object.entries(runsByElem)) runs.forEach((run, k) => {
      if (!k) return;
      const vs = new Set(run.map((x) => key(x.p)));
      for (const h of Object.values(loc.H)) if (h.elem === eid && vs.has(key(loc.V[h.origin])) && vs.has(key(loc.V[loc.dest(h.id)]))) { h.elem = `${eid}~${k + 1}`; loc.markFace(h.id); }
    });
  });
  // ⑦ ID·부모·기준점
  const kids = [];
  const keptIds = [];
  const fsNow = loc.faces();
  const oldPts = Object.fromEntries(base.spaces.map((s) => [s.id, s.at]));
  for (const f of fsNow) {
    const F = loc.F[f.id];
    if (!F.labeled) { keptIds.push(F.space); continue; }
    const lowers = (F.lowers || [F.lower]).filter((x) => x !== OUT);
    let kind, parents;
    if (F.up && mode === '덮기') { kind = '위 공간(덮기)'; parents = [{ id: up.id, role: '주', area: r3(f.area) }, ...lowers.map((l) => ({ id: l, role: '영역', area: r3(F.lowerArea[l]) }))]; }
    else if (F.up && lowers.length) { kind = '겹친 부분'; parents = [{ id: lowers[0], role: '영역', area: r3(f.area) }, { id: up.id, role: '영역', area: r3(f.area) }]; }
    else if (F.up) { kind = '남은 위'; parents = [{ id: up.id, role: '주', area: r3(f.area) }]; }
    else { kind = '남은 아래'; parents = [{ id: F.lower, role: '주', area: r3(f.area) }]; }
    const holeOnly = kind === '남은 아래' && before.faces.some((b) => b.space === F.lower && samePolygon(b.outer, f.outer));
    const enclosedSame = F.enclosed;
    const rp = refPoint(f.outer, f.holes, { m });
    const main = parents.find((p) => p.role === '주')?.id;
    const inherit = main && oldPts[main] && inside(oldPts[main], f.outer, f.holes) && clearance(oldPts[main], [f.outer, ...f.holes]) >= m ? oldPts[main] : null;
    const name = main === up.id ? up.name : main ? base.spaces.find((s) => s.id === main)?.name : undefined;
    kids.push({ face: f.id, kind, parents, holeOnly, enclosedSame, ref: rp, inheritAt: inherit, name: name ?? null, area: f.area });
  }
  // 제안 읽기(위상 + 라벨): 구멍만 생긴 아래 공간은 ID 유지(ADR-0024 결정 5), 나머지 라벨 붙은 face 는 새 ID
  kids.sort((a, b) => ['남은 아래', '겹친 부분', '위 공간(덮기)', '남은 위'].indexOf(a.kind) - ['남은 아래', '겹친 부분', '위 공간(덮기)', '남은 위'].indexOf(b.kind) || a.ref.at[0] - b.ref.at[0]);
  for (const k of kids) {
    k.id = k.holeOnly ? k.parents[0].id : nextId();
    loc.F[k.face].space = k.id;
    const sameOuter = before.faces.some((b) => b.space === k.parents[0].id && samePolygon(b.outer, fsNow.find((f) => f.id === k.face).outer));
    k.readings = { proposal: k.id, adr0012: k.holeOnly ? '새 ID' : k.id, topology: k.holeOnly || k.enclosedSame ? k.parents[0].id : k.id, geometric: sameOuter ? k.parents[0].id : k.id };
  }
  // DSL 원본에 같은 올리기를 적용
  const ringNames = ring.filter((x) => x.isNew);
  ringNames.forEach((x) => { model.vertices[x.name] = x.p; });
  cross.forEach((x) => { model.vertices[x.name] = x.p; });
  model.edges.push({ id: up.elem, kind: 'virtual', path: [...ringNames.map((x) => x.name), ringNames[0].name] });
  if (mode === '덮기') {
    const out = [];
    for (const e of model.edges) {
      if (!removedElems.has(e.id)) { out.push(e); continue; }
      runsByElem[e.id].forEach((run, k) => out.push({ ...e, id: k ? `${e.id}~${k + 1}` : e.id, path: run.map((x) => x.n) }));
    }
    model.edges = out;
    model.openings = (model.openings || []).filter((o) => model.edges.some((e) => e.id === o.host));
    const used = new Set(model.edges.flatMap((e) => e.path));
    for (const v of Object.keys(model.vertices)) if (!used.has(v)) delete model.vertices[v];
  }
  model.spaces = [
    ...base.spaces.filter((s) => keptIds.includes(s.id)),
    ...kids.map((k) => ({ id: k.id, ...(k.name ? { name: k.name } : {}), at: k.holeOnly ? base.spaces.find((s) => s.id === k.id).at : k.ref.at, parent: k.parents.map((p) => p.id) })),
  ];
  const L = { faces: loc.faces(), adjacency: loc.adjacency(model) };
  const Fu = fullRead(model);
  return {
    mode, up, steps, cross: cross.map((x) => ({ name: x.name, p: x.p.map(r3), elem: x.elem })), labeled, kids, keptIds,
    local: L, full: Fu, cmp: compare(L, Fu), model, totalHe: Object.keys(loc.H).length,
    removed: [...removedElems],
  };
}

// ---------- 시험 장면 ----------
const W = (id, path) => ({ id, kind: 'wall', path, thickness: 0.2 });
const rectRoom = (extra = {}) => ({
  id: 'R', tol: 0.001,
  vertices: { '1A': [0, 0], '3A': [10, 0], '3B': [10, 6], '1B': [0, 6], ...(extra.vertices || {}) },
  edges: [W('W1', ['1A', '3A']), W('W2', ['3A', '3B']), W('W3', ['3B', '1B']), W('W4', ['1B', '1A']), ...(extra.edges || [])],
  openings: [{ id: 'O1', host: 'W1', from: '1A', s: 1.0, width: 0.9, fill: { id: 'D1', kind: 'door' } }],
  spaces: extra.spaces || [{ id: 'S1', name: '홀', at: [5, 3] }],
});
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function t2Model() {
  const o = arcBand(23, 23, 50, 130).slice(0, 41), i = arcBand(19, 19, 50, 130).slice(0, 41);
  const vertices = {};
  o.forEach((p, k) => (vertices[`o${k}`] = p.map(r3)));
  i.forEach((p, k) => (vertices[`i${k}`] = p.map(r3)));
  const m = { id: 'T2', tol: 0.001, vertices, edges: [W('Wo', o.map((_, k) => `o${k}`)), W('Wi', i.map((_, k) => `i${k}`)), W('We', ['i0', 'o0']), W('Ww', ['i40', 'o40'])], openings: [], spaces: [] };
  const poly = [...o, ...i.slice().reverse()].map((p) => p.map(r3));
  m.spaces = [{ id: 'S1', name: '곡선 실', at: refPoint(poly, [], { m: 0.5 }).at }];
  return m;
}
export const SCENES = [
  { key: 'R1', title: '사각 실 모서리에 사각 올리기', base: () => rectRoom(), up: { id: 'S2', name: '증축', elem: 'B2', poly: rect(7, 3.5, 13, 9) } },
  { key: 'R2', title: '두 실에 걸쳐 올리기', base: () => rectRoom({ vertices: { M0: [6, 0], M1: [6, 6] }, edges: [{ id: 'VB1', kind: 'virtual', path: ['M0', 'M1'] }], spaces: [{ id: 'S1', name: '거실', at: [3, 3] }, { id: 'S2', name: '주방', at: [8, 3] }] }), up: { id: 'S3', name: '식당', elem: 'B3', poly: rect(4, 2, 8, 8) } },
  { key: 'R3', title: '실 안에 올리기(구멍)', base: () => rectRoom(), up: { id: 'S2', name: '방', elem: 'B2', poly: rect(6.5, 2, 9, 4.5) } },
  { key: 'R4', title: '실을 통째로 덮어 올리기', base: () => rectRoom(), up: { id: 'S2', name: '큰 홀', elem: 'B2', poly: rect(-2, -2, 12, 8) } },
  { key: 'T2', title: '곡선 T2 실에 사각 올리기(가로지름)', base: () => t2Model(), up: { id: 'S2', name: '다리', elem: 'B2', poly: rect(-2.5, 17.5, 1.5, 24.5) } },
];

// T2 원호 그대로의 정확한 면적(띠 r 19~23 와 사각 x0..x1, y0..y1). x 로 적분(심프슨), 띠의 각도 조건은 |x| ≤ 2.5 에서 걸리지 않는다
export function t2Exact(P) {
  const [x0, y0] = P[0], [x1, y1] = P[2];
  const N = 20000, hx = (x1 - x0) / N;
  const f = (x, lo, hi) => Math.max(0, Math.min(hi, Math.sqrt(529 - x * x)) - Math.max(lo, Math.sqrt(361 - x * x)));
  const simpson = (g) => { let s = g(x0) + g(x1); for (let k = 1; k < N; k++) s += (k % 2 ? 4 : 2) * g(x0 + k * hx); return (s * hx) / 3; };
  const overlap = simpson((x) => f(x, y0, y1));
  const below = simpson((x) => Math.max(0, Math.min(y1, Math.sqrt(361 - x * x)) - y0));
  const above = simpson((x) => Math.max(0, y1 - Math.max(y0, Math.sqrt(529 - x * x))));
  const band = (80 / 360) * Math.PI * (529 - 361);
  // 남은 아래 둘: 띠 조각 왼쪽(각 > x0 쪽)과 오른쪽. 띠는 y축 대칭이 아니므로 각각: 부채꼴 띠(각 범위) − 사각 안 부분
  // 오른쪽 조각 = 50° ~ x1 선까지. x1 선과 원 사이의 원호 조각(활꼴)을 더하고 뺀다: 정확히는 적분으로
  const right = simpson0(x1, 23 * Math.cos((50 * Math.PI) / 180), (x) => bandSlice(x, 50));
  const left = simpson0(23 * Math.cos((130 * Math.PI) / 180), x0, (x) => bandSlice(x, 130));
  return { band: r3(band), overlap: r3(overlap), below: r3(below), above: r3(above), right: r3(right), left: r3(left), check: r3(band - overlap - right - left) };
}
function bandSlice(x, edgeDeg) { // x 에서 띠(r 19~23, 50°~130°)의 세로 길이
  const t = Math.tan((edgeDeg * Math.PI) / 180), lim = Math.abs(x * t); // 끝 반지름선 y = |x| tan
  const hi = Math.sqrt(Math.max(0, 529 - x * x)), lo = Math.max(Math.abs(x) <= 19 ? Math.sqrt(361 - x * x) : 0, (x > 0 && edgeDeg === 50) || (x < 0 && edgeDeg === 130) ? lim : 0);
  return Math.max(0, hi - lo);
}
function simpson0(a, b, g, N = 40000) { if (a > b) [a, b] = [b, a]; const h = (b - a) / N; let s = g(a) + g(b); for (let k = 1; k < N; k++) s += (k % 2 ? 4 : 2) * g(a + k * h); return (s * h) / 3; }

export function runAll() {
  const out = [];
  for (const sc of SCENES) {
    const base = sc.base();
    const b0 = new OLocal(base);
    const L0 = { faces: b0.faces(), adjacency: b0.adjacency(base) }, F0 = fullRead(base);
    const start = { faces: L0.faces, cmp: compare(L0, F0), totalHe: Object.keys(b0.H).length, model: base };
    const runs = ['교차', '덮기'].map((mode) => raise(base, sc.up, mode));
    out.push({ key: sc.key, title: sc.title, up: sc.up, start, runs, exact: sc.key === 'T2' ? t2Exact(sc.up.poly) : null });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const R = runAll();
  const strip = (r) => ({ mode: r.mode, steps: r.steps, cross: r.cross, labeled: r.labeled, removed: r.removed, keptIds: r.keptIds, totalHe: r.totalHe, fullHalfedges: r.full.halfedges,
    kids: r.kids.map(({ face, ...k }) => k), cmp: { faces: r.cmp.faces, areas: r.cmp.areas, ids: r.cmp.ids, adjacency: r.cmp.adjacency, faceRows: r.cmp.faceRows }, localAdj: r.local.adjacency, fullAdj: r.full.adjacency, spaces: r.model.spaces, edges: r.model.edges.map((e) => `${e.id}:${e.path.length}`) });
  writeFileSync(join(DIR, 'results.json'), JSON.stringify({ id: 'OVERLAY-2026-12-15-results', updated: '2026-12-15', issue: 49, note: 'overlay.mjs 가 계산한 결과. 장면마다 처음 상태와 교차·덮기 두 올리기. steps 는 단계별로 고친 half-edge(he: 연결을 고치거나 만들거나 지움, fc: face 칸·요소 칸만 바꿈)와 건드린 유계 face 수. kids 는 자식(ID, 종류, 부모와 역할, 기준점 두 규칙, ID 읽기 셋). cmp 는 국소 = 전체 재계산 대조.', scenes: R.map((s) => ({ key: s.key, title: s.title, up: s.up, start: { cmp: { faces: s.start.cmp.faces, areas: s.start.cmp.areas, ids: s.start.cmp.ids, adjacency: s.start.cmp.adjacency }, totalHe: s.start.totalHe, spaces: s.start.model.spaces }, exact: s.exact, runs: s.runs.map(strip) })) }, null, 1) + '\n');
  for (const s of R) {
    console.log(`\n# ${s.key} ${s.title}: 처음 국소=전체 ${s.start.cmp.faces && s.start.cmp.areas && s.start.cmp.ids && s.start.cmp.adjacency} he ${s.start.totalHe}`);
    for (const r of s.runs) {
      console.log(`  [${r.mode}] face ${r.cmp.faces} 면적 ${r.cmp.areas} ID ${r.cmp.ids} 인접 ${r.cmp.adjacency} | he 전체 ${r.totalHe}`);
      for (const st of r.steps) console.log(`     ${st.name}: 연결 ${st.he} 칸 ${st.fc} face ${st.f} ${st.events.join(',')}`);
      for (const k of r.kids) console.log(`     ${k.id} ${k.kind} ${k.area}㎡ 부모 ${k.parents.map((p) => `${p.id}(${p.role} ${p.area})`).join(' ')} 기준점 ${k.ref.rule} ${k.ref.at} 물려받기 ${k.inheritAt ?? '-'} 읽기 ${JSON.stringify(k.readings)}`);
      if (!(r.cmp.faces && r.cmp.areas && r.cmp.ids && r.cmp.adjacency)) console.log('     다름', JSON.stringify(r.cmp.faceRows), JSON.stringify(r.local.adjacency), JSON.stringify(r.full.adjacency));
    }
    if (s.exact) console.log('  정확', JSON.stringify(s.exact));
  }
}
