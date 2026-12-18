// #89 형식 축 판정 시험. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 평면(실 윤곽 + 문 + 열린 경계)을 #38 DCEL 입력으로 바꿔 build() 로 돌리고, 나온 face·인접·변만 보고 축 값을 판정한다.
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';

export const r1 = (x) => Math.round(x * 10) / 10;
export const r2 = (x) => Math.round(x * 100) / 100;
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; } return a / 2; };
export const inPoly = (p, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const segDist = (p, [a, b]) => {
  const L2 = dist(a, b) ** 2 || 1e-12;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2));
  return dist(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
};
const onSeg = (p, a, b) => segDist(p, [a, b]) < 1e-6;
const bbox = (ps) => [Math.min(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))];
const centroid = (p) => { const A = area(p); let x = 0, y = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length], k = a * d - c * b; x += (a + c) * k; y += (b + d) * k; } return [x / (6 * A), y / (6 * A)]; };
function hull(ps) {
  const s = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q) => { const h = []; for (const p of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(s), ...half([...s].reverse())];
}
const inside = (poly) => { const c = centroid(poly); if (inPoly(c, poly)) return c; const [x0, y0, x1, y1] = bbox(poly); let best = null, bd = 0; for (let x = x0 + 0.13; x < x1; x += 0.25) for (let y = y0 + 0.13; y < y1; y += 0.25) if (inPoly([x, y], poly)) { const d = Math.min(...poly.map((p, i) => segDist([x, y], [p, poly[(i + 1) % poly.length]]))); if (d > bd) { bd = d; best = [x, y]; } } return best; };

// 평면 → DCEL 입력. rooms: {id, use, poly, at?}, voids: 윤곽만 있고 이름 없는 칸, doors: {at, w?}, open: [p, q] 열린 경계
export function toModel(plan) {
  const key = (p) => `${Math.round(p[0] * 1000)}_${Math.round(p[1] * 1000)}`;
  const polys = [...plan.rooms.map((r) => r.poly), ...(plan.voids ?? [])];
  const V = {};
  for (const poly of polys) for (const p of poly) V[key(p)] = p;
  const names = Object.fromEntries(Object.keys(V).map((k, i) => [k, `P${i + 1}`]));
  const edges = new Map();
  for (const poly of polys) poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const on = Object.entries(V).filter(([, p]) => onSeg(p, a, b)).sort((x, y) => dist(x[1], a) - dist(y[1], a));
    for (let k = 0; k + 1 < on.length; k++) {
      const id = [on[k][0], on[k + 1][0]].sort().join('|');
      if (!edges.has(id)) edges.set(id, { id: `W${edges.size + 1}`, path: [names[on[k][0]], names[on[k + 1][0]]], p: on[k][1], q: on[k + 1][1] });
    }
  });
  const E = [...edges.values()];
  for (const e of E) if ((plan.open ?? []).some(([a, b]) => onSeg(e.p, a, b) && onSeg(e.q, a, b))) e.kind = 'virtual';
  const openings = (plan.doors ?? []).map((d, i) => {
    const w = d.w ?? 0.9;
    const e = E.find((x) => onSeg(d.at, x.p, x.q) && dist(d.at, x.p) >= w / 2 - 1e-6 && dist(d.at, x.q) >= w / 2 - 1e-6);
    if (!e) throw new Error(`${plan.id}: 문 ${d.at} 이 놓일 벽이 없다`);
    return { id: `D${i + 1}`, host: e.id, from: e.path[0], s: dist(d.at, e.p) - w / 2, width: w, fill: { kind: 'door', id: `D${i + 1}` } };
  });
  return {
    id: plan.id,
    vertices: Object.fromEntries(Object.entries(V).map(([k, p]) => [names[k], p])),
    edges: E.map(({ id, path, kind }) => ({ id, path, ...(kind ? { kind } : {}) })),
    openings,
    spaces: plan.rooms.map((r) => ({ id: r.id, at: r.at ?? inside(r.poly) })),
  };
}

const CORE = new Set(['계단실', '승강로', '홀', '화장실', '샤프트']); // 코어 묶음에 드는 표지. 계단실 말고는 지금의 실 용도 표지 다섯에 없다
const HALL = new Set(['복도', '홀']);
export const T = { slab: 2, branch: 0.75, shallow: 10, deep: 15, corridor: 3, low: 0.5, high: 2, oneSide: 0.5, ends: 0.7 }; // 문턱값. 얕음·깊음(5m×2, 15m)만 문헌에서 왔고 나머지는 이 보고서의 제안

export function read(plan) {
  const d = build(toModel(plan));
  const use = Object.fromEntries(plan.rooms.map((r) => [r.id, r.use]));
  const V = d.vertices;
  const F = Object.fromEntries(d.faces.map((f) => [f.id, f]));
  const ext = (id) => F[id].space === OUT || F[id].space === '이름 없음';
  const cyc = (ids) => ids.map((k) => V[k]);
  const net = (f) => f.area - f.holes.reduce((s, h) => s + Math.abs(area(cyc(h))), 0);
  const inner = d.faces.filter((f) => f.outer && !ext(f.id));
  const courts = d.faces.filter((f) => f.outer && ext(f.id));
  const side = {}; // 변 → 양쪽 face
  for (const h of d.halfedges) (side[h.edge] ||= []).push(h);
  const E = d.edges.map((e) => ({ ...e, p: V[e.a], q: V[e.b], faces: side[e.id].map((h) => h.face), hs: side[e.id] }));
  const env = E.filter((e) => ext(e.faces[0]) !== ext(e.faces[1])); // 외피 = 안과 밖이 갈리는 변
  const envSeg = env.map((e) => [e.p, e.q]);
  const envLen = env.reduce((s, e) => s + dist(e.p, e.q), 0);
  const outlines = F.F0.holes.map((h) => cyc(h));
  const pts = outlines.flat();
  const [x0, y0, x1, y1] = bbox(pts);
  const long = Math.max(x1 - x0, y1 - y0), short = Math.min(x1 - x0, y1 - y0);
  const foot = inner.reduce((s, f) => s + net(f), 0);
  const isIn = (p) => outlines.some((o) => inPoly(p, o)) && !courts.some((c) => inPoly(p, cyc(c.outer)));
  // 가장 깊은 자리: 외피에서 가장 먼 안쪽 점. 몸통 깊이 = 그 거리 × 2
  let best = [0, null];
  const scan = (bx0, by0, bx1, by1, st) => { for (let x = bx0; x <= bx1; x += st) for (let y = by0; y <= by1; y += st) if (isIn([x, y])) { const r = Math.min(...envSeg.map((s) => segDist([x, y], s))); if (r > best[0]) best = [r, [x, y]]; } };
  scan(x0 + 0.01, y0 + 0.01, x1, y1, 0.5);
  for (const st of [0.1, 0.02]) { const [cx, cy] = best[1]; scan(cx - st * 6, cy - st * 6, cx + st * 6, cy + st * 6, st); }
  const depth = 2 * best[0];
  const solid = foot / Math.abs(area(hull(pts)));
  const outline = courts.length ? '고리' : solid < T.branch ? '가지' : long / depth >= T.slab ? '판' : '점';
  const body = depth <= T.shallow ? '얕음' : depth <= T.deep ? '보통' : '깊음';

  // 문: 자리, 양쪽 실
  const doors = E.flatMap((e) => e.openings.map((o) => { const t = (o.s[0] + o.s[1]) / 2 - e.s[0], L = dist(e.p, e.q); return { id: o.id, at: [e.p[0] + ((e.q[0] - e.p[0]) * t) / L, e.p[1] + ((e.q[1] - e.p[1]) * t) / L], e, sp: e.hs.map((h) => F[h.face].space) }; }));
  // 동선 칸: 열린 경계로 이어진 복도·홀을 하나로
  const halls = inner.filter((f) => HALL.has(use[f.space]));
  const root = Object.fromEntries(halls.map((f) => [f.space, f.space]));
  const find = (x) => (root[x] === x ? x : (root[x] = find(root[x])));
  for (const e of E) if (e.kind === 'virtual') { const [a, b] = e.faces.map((f) => F[f].space); if (root[a] && root[b]) root[find(a)] = find(b); }
  const units = plan.rooms.filter((r) => r.use === '세대').map((r) => r.id);
  const unitDoors = doors.filter((x) => x.sp.some((s) => use[s] === '세대')).map((x) => ({ ...x, unit: x.sp.find((s) => use[s] === '세대'), to: x.sp.find((s) => use[s] !== '세대') }));
  const groups = {};
  const acc = {};
  for (const x of unitDoors) { if (x.to === OUT) acc[x.unit] = '직접'; else (groups[find(x.to)] ||= []).push(x); }
  const gInfo = Object.entries(groups).map(([g, list]) => {
    const members = new Set(halls.filter((f) => find(f.space) === g).map((f) => f.id));
    const wall = E.filter((e) => members.has(e.faces[0]) !== members.has(e.faces[1]));
    const inG = (p) => [...members].some((id) => inPoly(p, cyc(F[id].outer)) && !F[id].holes.some((h) => inPoly(p, cyc(h))));
    // 동선 폭 = 문에서 맞은편 벽까지 곧게 잰 거리의 가장 작은 값
    const look = list.map((x) => {
      const L = dist(x.e.p, x.e.q), n = [-(x.e.q[1] - x.e.p[1]) / L, (x.e.q[0] - x.e.p[0]) / L];
      let t0 = Infinity;
      for (const e of wall) { const r = [e.q[0] - e.p[0], e.q[1] - e.p[1]], den = n[0] * r[1] - n[1] * r[0]; if (Math.abs(den) < 1e-9) continue; const w = [e.p[0] - x.at[0], e.p[1] - x.at[1]]; const t = Math.abs((w[0] * r[1] - w[1] * r[0]) / den), sg = Math.sign((w[0] * r[1] - w[1] * r[0]) / den), u = (w[0] * n[1] - w[1] * n[0]) / den; const pr = [x.at[0] + n[0] * sg * 0.05, x.at[1] + n[1] * sg * 0.05]; if (t > 0.05 && u >= -1e-9 && u <= 1 + 1e-9 && inG(pr)) t0 = Math.min(t0, t); }
      return t0;
    });
    const width = Math.min(...look);
    let span = 0; for (const a of list) for (const b of list) span = Math.max(span, dist(a.at, b.at));
    // 바깥에 면한 길이 ÷ 세대에 면한 길이
    const along = (test) => wall.filter((e) => test(e.faces.find((f) => !members.has(f)))).reduce((s, e) => s + dist(e.p, e.q), 0);
    const outShare = along(ext) / along((f) => use[F[f].space] === '세대');
    const loop = [...members].some((id) => F[id].holes.length > 0);
    const kind = span / width < T.corridor ? '코어 직접' : loop ? '둘레 복도' : outShare >= T.oneSide ? '편복도' : '중복도';
    list.forEach((x) => (acc[x.unit] = kind));
    return { n: list.length, width: r2(width), span: r1(span), ratio: r1(span / width), outShare: r2(outShare), loop, kind };
  });
  const accKinds = [...new Set(Object.values(acc))];
  const access = !units.length ? null : accKinds.length === 1 ? accKinds[0] : `섞임(${accKinds.join('+')})`;

  // 코어: 맞닿은 계단실·승강로·홀·화장실·샤프트 묶음. 승강로가 있으면 주 코어, 계단만이면 보조 계단
  const cr = inner.filter((f) => CORE.has(use[f.space]));
  const cp = Object.fromEntries(cr.map((f) => [f.id, f.id]));
  const cf = (x) => (cp[x] === x ? x : (cp[x] = cf(cp[x])));
  for (const e of E) if (cp[e.faces[0]] && cp[e.faces[1]]) cp[cf(e.faces[0])] = cf(e.faces[1]);
  const cl = {};
  for (const f of cr) (cl[cf(f.id)] ||= []).push(f);
  const cores = Object.values(cl).filter((fs) => fs.some((f) => use[f.space] === '계단실')).map((fs) => {
    const ids = new Set(fs.map((f) => f.id));
    const per = E.filter((e) => ids.has(e.faces[0]) !== ids.has(e.faces[1]));
    const tot = per.reduce((s, e) => s + dist(e.p, e.q), 0);
    const out = per.filter((e) => e.faces.some((f) => !ids.has(f) && ext(f))).reduce((s, e) => s + dist(e.p, e.q), 0);
    const A = fs.reduce((s, f) => s + net(f), 0);
    const c = fs.reduce((s, f) => { const g = centroid(cyc(f.outer)), a = net(f); return [s[0] + (g[0] * a) / A, s[1] + (g[1] * a) / A]; }, [0, 0]);
    const rest = hull(inner.filter((f) => !ids.has(f.id)).flatMap((f) => cyc(f.outer)));
    return { outside: !inPoly(c, rest), main: fs.some((f) => use[f.space] === '승강로'), area: r1(A), out: r2(out / tot), c };
  });
  const main = cores.filter((c) => c.main);
  const where = (c) => (c.out < 1e-6 ? '가운데' : c.outside ? '바깥' : '가장자리');
  const core = !main.length ? '없음'
    : main.length === 1 ? where(main[0])
    : main.length === 2 && dist(main[0].c, main[1].c) >= T.ends * long ? '양끝' : '나눠 놓기';

  // 단위 잇기: 세대 윤곽 + 문 자리가 어떤 합동 변환으로 첫 세대에서 옮겨지나
  let join = null, isoSet = [];
  if (units.length) {
    const U = units.map((id) => { const f = inner.find((x) => x.space === id); const poly = cyc(f.outer).filter((p, i, a) => { const q = a[(i - 1 + a.length) % a.length], r = a[(i + 1) % a.length]; return Math.abs((p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0])) > 1e-6; }); return { id, poly, door: unitDoors.find((x) => x.unit === id).at, c: centroid(poly) }; });
    const ISO = { 그대로: [1, 0, 0, 1], '좌우 뒤집기': [-1, 0, 0, 1], '앞뒤 뒤집기': [1, 0, 0, -1], '반 바퀴': [-1, 0, 0, -1], '직각 돌리기': [0, -1, 1, 0], '직각 돌리기 ': [0, 1, -1, 0], '직각 돌려 뒤집기': [0, 1, 1, 0], '직각 돌려 뒤집기 ': [0, -1, -1, 0] };
    const rel = (u) => { const m = bbox(u.poly), c = [(m[0] + m[2]) / 2, (m[1] + m[3]) / 2]; return { P: u.poly.map((p) => [p[0] - c[0], p[1] - c[1]]), D: [u.door[0] - c[0], u.door[1] - c[1]] }; };
    const base = rel(U[0]);
    const ap = ([a, b, c, e], p) => [a * p[0] + b * p[1], c * p[0] + e * p[1]];
    const found = U.map((u) => { const t = rel(u); return Object.entries(ISO).filter(([, M]) => dist(ap(M, base.D), t.D) < 0.2 && base.P.every((p) => t.P.some((q) => dist(ap(M, p), q) < 0.2))).map(([k]) => k.trim()); });
    isoSet = [...new Set(found.map((f) => f[0] ?? '다른 단위'))];
    const rows = (k) => new Set(U.map((u) => Math.round(u.c[k] / 2.5))).size;
    const nRows = Math.min(rows(0), rows(1));
    join = isoSet.some((k) => k.startsWith('직각')) ? '돌려 놓기' : isoSet.includes('다른 단위') ? '섞임' : nRows === 1 ? '한 줄' : nRows === 2 ? '두 줄' : '판 잇기';
  }
  const H = (plan.floors ?? 0) * (plan.fh ?? 2.9);
  const height = !plan.floors ? null : H / long < T.low ? '눕힘' : H / long < T.high ? '중간' : '세움';
  const stack = !units.length || !plan.floors ? null : plan.unitFloors >= plan.floors ? '땅에 붙음' : plan.unitFloors > 1 ? '복층 쌓기' : '단층 쌓기';

  // 검사 재료
  const roomArea = plan.rooms.reduce((s, r) => s + Math.abs(area(r.poly)), 0) - (plan.holeArea ?? 0);
  const adj = {}; for (const a of d.adjacency) if (a.passable) { (adj[a.a] ||= []).push(a.b); (adj[a.b] ||= []).push(a.a); }
  const reach = (s) => { const seen = new Set([s]); const q = [s]; while (q.length) { const x = q.shift(); if (use[x] === '계단실' || x === OUT) return true; for (const y of adj[x] ?? []) if (!seen.has(y) && (use[y] !== '세대')) { seen.add(y); q.push(y); } } return false; };
  const lit = units.filter((u) => { const id = inner.find((f) => f.space === u).id; return env.some((e) => e.faces.includes(id) && dist(e.p, e.q) >= 2); });
  // 세대가 바깥에 면한 방향 수(2 m 이상인 면만). 개방형식은 축이 아니라 여기서 나오는 파생값
  const faceDirs = units.map((u) => { const id = inner.find((f) => f.space === u).id; const s = new Set(); for (const e of env) if (e.faces.includes(id)) { const L = dist(e.p, e.q); const dx = Math.abs(e.q[0] - e.p[0]) / L > 0.5; const c = F[id]; const g = centroid(cyc(c.outer)); const k = dx ? (e.p[1] > g[1] ? '북' : '남') : e.p[0] > g[0] ? '동' : '서'; s[k] = (s[k] ?? 0) + L; if (s[k] >= 2) s.add(k); } return s.size; });
  // #66 동선 기술자만으로 보는 지문: 층 평면(외부 뺌)의 고리 수 μ, 세대의 고리 유형, 동선 칸마다 세대 수
  const nodes = inner.map((f) => f.space), links = d.adjacency.filter((a) => a.passable && a.b !== OUT && a.a !== OUT);
  const seen = new Set(); let comps = 0;
  for (const n of nodes) if (!seen.has(n)) { comps++; const q = [n]; seen.add(n); while (q.length) for (const y of adj[q.shift()] ?? []) if (y !== OUT && !seen.has(y)) { seen.add(y); q.push(y); } }
  const sig = { mu: links.length - nodes.length + comps, perHall: gInfo.map((g) => g.n).sort((a, b) => b - a), unitDeg: [...new Set(units.map((u) => (adj[u] ?? []).length))] };
  const unitArea = units.reduce((s, u) => s + net(inner.find((f) => f.space === u)), 0);
  return {
    id: plan.id, name: plan.name, d, E, F, use, doors, unitDoors, outlines, courts: courts.map((c) => cyc(c.outer)), deepest: best[1],
    m: { foot: r1(foot), long: r1(long), short: r1(short), boxRatio: r2(long / short), depth: r1(depth), slender: r2(long / depth), solid: r2(solid), holes: courts.length, H: r1(H), hRatio: r2(H / long), env: r1(envLen), units: units.length, unitArea: r1(unitArea), common: r2(1 - unitArea / foot), nMain: main.length, nCore: cores.length, coreArea: r1(main.reduce((s, c) => s + c.area, 0)), cores: cores.map(({ main: m, area: a, out }) => ({ main: m, area: a, out })), groups: gInfo, iso: isoSet, sig, faceDirs },
    v: { outline, body, height, access, core, join, stack },
    ok: { faces: d.faces.length - 1 === plan.rooms.length + (plan.voids ?? []).length && !inner.some((f) => f.space.startsWith('충돌')), area: Math.abs(roomArea - foot) < 0.01, reach: units.every(reach), lit: lit.length === units.length },
  };
}

// 외부공간: 대지 윤곽과 건물 윤곽을 한 DCEL 에 넣고, 건물이 아닌 face(빈 칸)의 수와 대지 경계에 닿는지를 본다
export function readSite({ id, site, bld }) {
  const d = build(toModel({ id, rooms: bld.map((poly, i) => ({ id: `건물${i + 1}`, use: '건물', poly, at: poly.seed })), voids: [site, ...(bld.holes ?? [])] }));
  const F = Object.fromEntries(d.faces.map((f) => [f.id, f]));
  const voids = d.faces.filter((f) => f.outer && f.space === '이름 없음');
  const touch = (f) => d.halfedges.some((h) => h.face === f.id && F[d.halfedges.find((g) => g.id === h.twin).face].space === OUT);
  const inner = voids.filter((f) => !touch(f)).length;
  const V = d.vertices;
  let attach = 0; // 건물이 대지 경계에 붙은 길이
  for (const h of d.halfedges) if (F[h.face].space.startsWith('건물') && F[d.halfedges.find((g) => g.id === h.twin).face].space === OUT) attach += dist(V[h.origin], V[h.dest]);
  const A = bld.reduce((s, p) => s + Math.abs(area(p)), 0) - (bld.holes ?? []).reduce((s, p) => s + Math.abs(area(p)), 0);
  const solid = A / Math.abs(area(hull(bld.flat())));
  const value = inner ? '품기' : voids.length >= 2 ? '가르기' : solid < T.branch + 0.05 ? '반쯤 품기' : attach > 1e-6 ? '붙이기' : '떼어 놓기';
  return { voids: voids.length, inner, attach: r1(attach), solid: r2(solid), area: r1(A), value };
}

// 단면: 층마다 바닥 구간 [x0, x1] 목록(아래층부터)
export function readSection(fl) {
  const len = (f) => f.reduce((s, [a, b]) => s + b - a, 0);
  const span = (f) => [f[0][0], f.at(-1)[1]];
  const total = fl.reduce((s, f) => s + len(f), 0);
  const gap = fl.filter((f) => f.length > 1).length;
  const w = fl.map((f) => { const [a, b] = span(f); return b - a; });
  const steps = w.slice(1).map((x, i) => x - w[i]).filter((x) => Math.abs(x) > 1e-6);
  const value = w[0] < 0.5 * w[1] ? '들어 올림' : gap >= 2 ? '비움' : !steps.length ? '그대로 쌓기' : steps.every((x) => x > 0) ? '내밈' : steps.length === 1 ? '기단과 탑' : steps.every((x) => x < 0) ? '물러남' : '섞임';
  return { total: r1(total), gap, steps: steps.length, value };
}
