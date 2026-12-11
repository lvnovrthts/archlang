// #40 DCEL(half-edge) 시험 스크립트, 변 기하에 원호(arc)를 더한 판.
// 출처: #38 의 research/reports/2026-12-11-dcel-topology/dcel.mjs (브랜치 origin/claude/research-38-dcel-topology, 커밋 05dce11)
//   의 구조(평면화 → half-edge·twin → 꼭짓점 둘레 정렬로 next → 순환 → face → 기준점으로 실 ID → 인접)를 옮겨 와서,
//   #38 이 "기하 커널 몫"으로 남긴 arc 변을 계산하도록 고쳤다. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 원호가 바꾸는 자리(이 파일에서 #38 과 다른 곳):
//   ① 변 기하: arc = { c(중심), r, mid(호 위의 한 점) }. mid 로 어느 쪽 호인지 정한다. 방향이 없으므로 bulge(부호가 방향에 기댐)를 쓰지 않는다.
//   ② 꼭짓점 위 변 나누기: 꼭짓점이 호 위에 있으면(|거리 − r| < tol, 각도 범위 안) 호를 그 각도에서 나눈다.
//   ③ 꼭짓점 둘레 정렬: half-edge 의 나가는 방향 = 시작점의 접선(현 방향이 아님). 접선이 같으면 곡률로 가른다.
//   ④ 넓이: 선은 cross(a,b)/2, 호는 ½[cross(c, b−a) + r²φ] (φ = 부호 있는 중심각). 다각형 근사 없이 정확하다.
//   ⑤ 안목: half-edge 를 왼쪽으로 두께 반만큼 옮긴다. 선은 평행 이동, 호는 같은 중심에 r ∓ t/2. 이웃과의 교점(선–선, 선–원, 원–원)에서 자른다.
// 교차하는 두 변의 교점(X 접합)은 이 시험 장면에 없어 계산하지 않는다(호–선, 호–호 교점은 기하 커널 몫, 한계에 적음).
export const OUT = '외부';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const addv = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => mul(a, 1 / len(a));
const left = (u) => [-u[1], u[0]];
const ang = (v) => Math.atan2(v[1], v[0]);
const TAU = 2 * Math.PI;
export const r3 = (x) => Math.round(x * 1000) / 1000;
const normPos = (x) => ((x % TAU) + TAU) % TAU;

// 부호 있는 중심각: p 에서 q 까지, 방향 sgn(+1 반시계, −1 시계)
function sweep(c, p, q, sgn) {
  const d = normPos(ang(sub(q, c)) - ang(sub(p, c)));
  return sgn > 0 ? d : d - TAU;
}
// 호 a→b 의 방향을 mid 로 정한다: mid 가 a→b 반시계 호 위에 있으면 +1
function arcSense(c, a, b, mid) {
  const full = normPos(ang(sub(b, c)) - ang(sub(a, c)));
  const m = normPos(ang(sub(mid, c)) - ang(sub(a, c)));
  return m < full ? 1 : -1;
}
export function pointAt(g, a, t) { // 조각 기하 g 위, 시작 a 에서 길이 비율 t
  if (g.type === 'line') return addv(a, mul(sub(g.b, a), t));
  const th = ang(sub(a, g.c)) + g.phi * t;
  return [g.c[0] + g.r * Math.cos(th), g.c[1] + g.r * Math.sin(th)];
}
export function sample(g, a, n = 48) { // 조각을 점 목록으로(그리기·점 포함 판정용. 넓이 계산에는 쓰지 않는다)
  if (g.type === 'line') return [a, g.b];
  const k = Math.max(2, Math.ceil((Math.abs(g.phi) / TAU) * n * 4));
  return Array.from({ length: k + 1 }, (_, i) => pointAt(g, a, i / k));
}
const glen = (g, a) => (g.type === 'line' ? len(sub(g.b, a)) : Math.abs(g.phi) * g.r);

// 조각 하나의 기하: a → b 방향. arc 는 phi(부호 있는 중심각)를 가진다.
function pieceGeom(geom, A, B, sense) {
  if (geom.type === 'line') return { type: 'line', b: B };
  return { type: 'arc', c: geom.c, r: geom.r, b: B, phi: sweep(geom.c, A, B, sense) };
}
function reverseGeom(g, A) {
  if (g.type === 'line') return { type: 'line', b: A };
  return { type: 'arc', c: g.c, r: g.r, b: A, phi: -g.phi };
}

// 1. 평면화: 변을 그 위에 놓인 꼭짓점에서 나눈다(선·호). 교점(X)은 만들지 않는다.
function planarize(model) {
  const tol = model.tol ?? 1e-3;
  const V = Object.fromEntries(Object.entries(model.vertices).map(([k, p]) => [k, [...p]]));
  const pieces = [];
  const elems = model.edges.map((e) => ({ ...e, kind: e.kind ?? 'wall', thickness: e.kind === 'virtual' ? 0 : e.thickness ?? 0.2, geom: e.geom ?? { type: 'line' } }));
  for (const e of elems) {
    if (e.path.length !== 2) throw new Error(`${e.id}: 이 스크립트는 두 꼭짓점 변만 받는다(ADR-0020 결정 3)`);
    const A = V[e.path[0]], B = V[e.path[1]];
    let cuts, total, sense = 1;
    if (e.geom.type === 'line') {
      const L = len(sub(B, A)), u = unit(sub(B, A));
      total = L;
      cuts = Object.entries(V).map(([k, p]) => ({ k, t: dot(sub(p, A), u), d: Math.abs(crs(u, sub(p, A))) }))
        .filter((c) => c.d < tol && c.t > tol && c.t < L - tol).map((c) => ({ k: c.k, t: c.t }));
    } else if (e.geom.type === 'arc') {
      const { c, r } = e.geom;
      if (Math.abs(len(sub(A, c)) - r) > tol || Math.abs(len(sub(B, c)) - r) > tol) throw new Error(`${e.id}: 끝 꼭짓점이 호 위에 없다`);
      sense = arcSense(c, A, B, e.geom.mid);
      const phi = sweep(c, A, B, sense);
      total = Math.abs(phi) * r;
      cuts = Object.entries(V).map(([k, p]) => {
        const off = Math.abs(len(sub(p, c)) - r);
        const t = Math.abs(sweep(c, A, p, sense)) * r;
        return { k, t, off };
      }).filter((q) => q.off < tol && q.t > tol && q.t < total - tol).map((q) => ({ k: q.k, t: q.t }));
    } else throw new Error(`${e.id}: ${e.geom.type} 변은 이 시험 스크립트가 계산하지 않는다(nurbs 는 범위 밖)`);
    cuts.sort((x, y) => x.t - y.t);
    const chain = [{ k: e.path[0], t: 0 }, ...cuts, { k: e.path[1], t: total }];
    for (let i = 0; i + 1 < chain.length; i++) {
      const a = chain[i].k, b = chain[i + 1].k;
      pieces.push({ id: `${e.id}.${i + 1}`, elem: e.id, kind: e.kind, thickness: e.thickness, a, b, s: [r3(chain[i].t), r3(chain[i + 1].t)], geom: pieceGeom(e.geom, V[a], V[b], sense), openings: [] });
    }
    e.length = total; e.sense = sense;
  }
  // 개구부: 숙주의 끝 꼭짓점 from 에서 변을 따라 잰 s(호면 축 호 길이, 정의서 v0.3 EL-IfcOpeningElement §4 s)
  for (const o of model.openings ?? []) {
    const e = elems.find((x) => x.id === o.host);
    const fromStart = o.from === e.path[0];
    if (!fromStart && o.from !== e.path[1]) throw new Error(`${o.id}: from 은 숙주의 끝 꼭짓점이어야 한다`);
    const s0 = fromStart ? o.s : e.length - o.s - o.width, s1 = s0 + o.width;
    const pc = pieces.find((p) => p.elem === e.id && p.s[0] <= s0 + tol && p.s[1] >= s1 - tol);
    if (!pc) throw new Error(`${o.id}: 꼭짓점을 걸친 개구부는 다루지 않는다`);
    pc.openings.push({ id: o.id, s: [r3(s0), r3(s1)], fill: o.fill ?? null });
  }
  return { V, elems, pieces, tol };
}

// 2. half-edge. 나가는 방향 = 시작점 접선, 곡률 k(왼쪽으로 휘면 +)
function tangentAt(g, A) {
  if (g.type === 'line') return { t: unit(sub(g.b, A)), k: 0 };
  const u = unit(sub(A, g.c));
  const t = g.phi > 0 ? left(u) : mul(left(u), -1);
  return { t, k: (g.phi > 0 ? 1 : -1) / g.r };
}
function halfEdges({ V, pieces }) {
  const H = [];
  for (const p of pieces) {
    const g0 = p.geom, g1 = reverseGeom(p.geom, V[p.a]);
    const h0 = { id: `h${H.length}`, edge: p.id, origin: p.a, dest: p.b, geom: g0 };
    const h1 = { id: `h${H.length + 1}`, edge: p.id, origin: p.b, dest: p.a, geom: g1 };
    h0.twin = h1.id; h1.twin = h0.id; h0.fwd = true; h1.fwd = false;
    H.push(h0, h1);
  }
  const byId = Object.fromEntries(H.map((h) => [h.id, h]));
  const out = {};
  for (const h of H) {
    const { t, k } = tangentAt(h.geom, V[h.origin]);
    h.angle = ang(t); h.k = k; h.chordAngle = ang(sub(V[h.dest], V[h.origin]));
    (out[h.origin] ||= []).push(h);
  }
  // 반시계 정렬. 접선이 같으면 왼쪽으로 더 휘는 쪽(k 큰 쪽)이 반시계로 조금 더 간 것이다
  for (const k in out) out[k].sort((x, y) => (Math.abs(x.angle - y.angle) > 1e-9 ? x.angle - y.angle : x.k - y.k));
  for (const h of H) {
    const list = out[h.dest];
    const i = list.findIndex((x) => x.id === h.twin);
    const nx = list[(i - 1 + list.length) % list.length];
    h.next = nx.id; nx.prev = h.id;
  }
  return { H, byId, out };
}

// 부호 있는 넓이: 선 cross(a,b)/2, 호 ½[cross(c, b−a) + r²φ]
export function segArea(g, A) {
  if (g.type === 'line') return crs(A, g.b) / 2;
  return (crs(g.c, sub(g.b, A)) + g.r * g.r * g.phi) / 2;
}
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const cyclePoly = (cy, V, byId) => cy.ids.flatMap((id) => { const h = byId[id]; return sample(h.geom, V[h.origin]).slice(0, -1); });

// 3. 순환 → face, 기준점으로 실 ID
function faces(model, P, HE) {
  const { V } = P; const { H, byId } = HE;
  const cycles = [], seen = new Set();
  for (const h of H) {
    if (seen.has(h.id)) continue;
    const ids = []; let c = h;
    while (!seen.has(c.id)) { seen.add(c.id); ids.push(c.id); c = byId[c.next]; }
    const area = ids.reduce((s, id) => s + segArea(byId[id].geom, V[byId[id].origin]), 0);
    cycles.push({ ids, area });
  }
  for (const cy of cycles) cy.poly = cyclePoly(cy, V, byId);
  const F = [];
  const tol2 = P.tol * P.tol;
  for (const cy of cycles.filter((c) => c.area > tol2)) F.push({ id: `F${F.length + 1}`, outer: cy, holes: [] });
  const unbounded = { id: 'F0', outer: null, holes: [], space: OUT };
  for (const cy of cycles.filter((c) => c.area <= tol2)) {
    const v = byId[cy.ids[0]].origin;
    const host = F.filter((f) => !f.outer.ids.some((id) => byId[id].origin === v) && inPoly(V[v], f.outer.poly)).sort((a, b) => a.outer.area - b.outer.area)[0];
    (host || unbounded).holes.push(cy);
  }
  for (const f of [unbounded, ...F]) for (const cy of [f.outer, ...f.holes].filter(Boolean)) for (const id of cy.ids) byId[id].face = f.id;
  const seeds = {};
  for (const s of model.spaces ?? []) {
    const f = F.filter((x) => inPoly(s.at, x.outer.poly)).sort((a, b) => a.outer.area - b.outer.area)[0];
    if (!f) throw new Error(`${s.id}: 기준점이 어느 face 에도 없다`);
    (seeds[f.id] ||= []).push(s);
  }
  for (const f of F) {
    const ss = seeds[f.id] || [];
    f.space = ss.length === 1 ? ss[0].id : ss.length ? `충돌(${ss.map((s) => s.id).join('·')})` : '이름 없음';
  }
  return { F, unbounded, cycles };
}

// 4. 인접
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
    for (const o of p.openings) { g.openings.push(o); g.via.push(o.id); }
    groups.set(k, g);
  }
  return {
    dangling,
    pairs: [...groups.values()].map((g) => {
      const door = g.openings.find((o) => o.fill?.kind === 'door')?.fill.id;
      const win = g.openings.find((o) => o.fill?.kind === 'window')?.fill.id;
      return { a: g.a, b: g.b, via: g.via, edges: g.edges, passable: Boolean(door), through: door || null, visible: !door && win ? win : null };
    }).sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`)),
  };
}

// 5. 안목: half-edge 를 왼쪽으로 두께 반만큼 옮겨 이웃과 자른다
function offsetCurve(h, V, piece) {
  const hw = piece.thickness / 2, A = V[h.origin], g = h.geom;
  if (g.type === 'line') { const n = mul(left(unit(sub(g.b, A))), hw); return { type: 'line', p: addv(A, n), q: addv(g.b, n) }; }
  return { type: 'arc', c: g.c, r: g.r - Math.sign(g.phi) * hw, sense: Math.sign(g.phi) };
}
function intersect(c1, c2, near) {
  const cand = [];
  const lineLine = (L1, L2) => { const r = sub(L1.q, L1.p), s = sub(L2.q, L2.p), den = crs(r, s); if (Math.abs(den) < 1e-12) return []; const t = crs(sub(L2.p, L1.p), s) / den; return [addv(L1.p, mul(r, t))]; };
  const lineCircle = (L, C) => { const d = unit(sub(L.q, L.p)), f = sub(L.p, C.c); const b = dot(f, d), cc = dot(f, f) - C.r * C.r, disc = b * b - cc; if (disc < 0) return []; const s = Math.sqrt(disc); return [addv(L.p, mul(d, -b - s)), addv(L.p, mul(d, -b + s))]; };
  const circleCircle = (A, B) => { const dv = sub(B.c, A.c), d = len(dv); if (d < 1e-12) return []; const a = (A.r * A.r - B.r * B.r + d * d) / (2 * d), h2 = A.r * A.r - a * a; if (h2 < 0) return []; const m = addv(A.c, mul(dv, a / d)), h = Math.sqrt(h2), n = mul(left(unit(dv)), h); return [addv(m, n), sub(m, n)]; };
  if (c1.type === 'line' && c2.type === 'line') cand.push(...lineLine(c1, c2));
  else if (c1.type === 'line') cand.push(...lineCircle(c1, c2));
  else if (c2.type === 'line') cand.push(...lineCircle(c2, c1));
  else cand.push(...circleCircle(c1, c2));
  return cand.sort((x, y) => len(sub(x, near)) - len(sub(y, near)))[0];
}
function netRegion(cy, P, HE) {
  const { V } = P; const { byId } = HE;
  const piece = Object.fromEntries(P.pieces.map((p) => [p.id, p]));
  const hs = cy.ids.map((id) => byId[id]);
  const offs = hs.map((h) => offsetCurve(h, V, piece[h.edge]));
  const n = hs.length;
  const corner = hs.map((h, i) => intersect(offs[i], offs[(i + 1) % n], V[h.dest])); // i 와 i+1 사이
  const segs = hs.map((h, i) => {
    const p = corner[(i - 1 + n) % n], q = corner[i], o = offs[i];
    const g = o.type === 'line' ? { type: 'line', b: q } : { type: 'arc', c: o.c, r: o.r, b: q, phi: sweep(o.c, p, q, o.sense) };
    return { half: h.id, edge: h.edge, elem: piece[h.edge].elem, from: p, geom: g, length: glen(g, p) };
  });
  const area = segs.reduce((s, x) => s + segArea(x.geom, x.from), 0);
  return { segs, corner, area };
}

// 다각형 근사 넓이: 호마다 n 등분 현
export function polyApproxArea(cy, P, HE, n) {
  const { V } = P; const { byId } = HE;
  const pts = cy.ids.flatMap((id) => {
    const h = byId[id], A = V[h.origin];
    if (h.geom.type === 'line') return [A];
    return Array.from({ length: n }, (_, i) => pointAt(h.geom, A, i / n));
  });
  let a = 0;
  for (let i = 0; i < pts.length; i++) a += crs(pts[i], pts[(i + 1) % pts.length]);
  return a / 2;
}

export function build(model) {
  const P = planarize(model);
  const HE = halfEdges(P);
  const FF = faces(model, P, HE);
  const adj = adjacency(P, HE, FF);
  const net = Object.fromEntries(FF.F.map((f) => [f.space, netRegion(f.outer, P, HE)]));
  return {
    id: model.id, P, HE, FF, adj, net,
    summary: {
      vertices: Object.keys(P.V).length,
      edges: P.pieces.length,
      halfedges: HE.H.length,
      faces: FF.F.map((f) => ({ id: f.id, space: f.space, area: f.outer.area, outer: f.outer.ids.map((id) => HE.byId[id].origin), kinds: f.outer.ids.map((id) => HE.byId[id].geom.type) })),
      adjacency: adj.pairs,
      dangling: adj.dangling,
      chordVsTangent: Object.values(HE.out).flat().filter((h) => Math.abs(h.angle - h.chordAngle) > 1e-6).length,
    },
  };
}
