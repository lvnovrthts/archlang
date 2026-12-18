#!/usr/bin/env node
// #83 종합 보고서의 예제: 방 셋짜리 작은 사무실을 원본 → 연결표(DCEL) → 평면·단면으로 계산한다.
// 엔진 코드가 아니라 보고서의 표와 그림을 재현하는 최소 계산이다. 연결표는 #38 dcel.mjs 를 그대로 쓴다.
// 원본(SOURCE)만 손으로 적고, 나머지는 모두 compute() 가 만든다. 단독 실행하면 results.json 을 쓴다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';

export { OUT };
const r3 = (x) => Math.round(x * 1000) / 1000;

// ---------- 1. 원본: 저장하는 것은 이것이 전부다 ----------
export const SOURCE = {
  axes: { A: 0, B: 5, C: 9, 1: 0, 2: 2.4, 3: 6 },             // 세로 축 A·B·C 의 x, 가로 축 1·2·3 의 y
  levels: { L1: 0, L2: 3.2 },
  slab: { t: 0.2, levels: ['L1', 'L2'] },                      // 윤곽은 적지 않는다(외벽 바깥 면에서 계산)
  walls: [                                                     // 두 축 교점 사이의 벽
    { id: 'W1', path: ['A1', 'C1'], t: 0.2 }, { id: 'W2', path: ['C1', 'C3'], t: 0.2 },
    { id: 'W3', path: ['C3', 'A3'], t: 0.2 }, { id: 'W4', path: ['A3', 'A1'], t: 0.2 },
    { id: 'W5', path: ['B2', 'B3'], t: 0.2 }, { id: 'W6', path: ['B2', 'C2'], t: 0.2 },
  ],
  virtual: [{ id: 'V1', path: ['B1', 'B2'] }],                 // 벽 없이 트인 경계
  openings: [                                                  // 숙주 벽의 한 끝에서 잰 거리 s, 폭, 아래·위 높이, 채움
    { id: 'O1', host: 'W1', from: 'A1', s: 1.5, width: 1.0, sill: 0, head: 2.1, fill: { id: 'D1', kind: 'door' } },
    { id: 'O2', host: 'W5', from: 'B3', s: 0.6, width: 0.9, sill: 0, head: 2.1, fill: { id: 'D2', kind: 'door' } },
    { id: 'O3', host: 'W4', from: 'A3', s: 1.5, width: 2.4, sill: 0.9, head: 2.4, fill: { id: 'N1', kind: 'window' } },
    { id: 'O4', host: 'W1', from: 'C1', s: 1.0, width: 1.2, sill: 1.1, head: 2.1, fill: { id: 'N2', kind: 'window' } },
    { id: 'O5', host: 'W2', from: 'C3', s: 0.6, width: 1.5, sill: 0.9, head: 2.4, fill: { id: 'N3', kind: 'window' } },
  ],
  spaces: [                                                    // 방의 이름표: ID, 이름, 용도 표지, 실 기준점
    { id: 'S1', name: '사무실', use: '거실', at: [2.5, 3] },
    { id: 'S2', name: '회의실', use: '거실', at: [7, 4.2] },
    { id: 'S3', name: '탕비실', use: '비거실', at: [7, 1.2] },
  ],
  requirement: {                                               // 요구: 방은 점, 관계는 선
    nodes: [{ id: '사무실', area: [25, 40] }, { id: '회의실', area: [12, 20] }, { id: '탕비실', area: [6, 14] }],
    edges: [
      { a: OUT, b: '사무실', kind: '통행', str: '필수' },
      { a: '사무실', b: '회의실', kind: '통행', str: '필수' },
      { a: '사무실', b: '탕비실', kind: '통행', str: '필수' },
      { a: '회의실', b: '탕비실', kind: '통행', str: '금지' },
    ],
  },
};
export const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- 2. 축에 맞는 직사각형만 다루는 작은 도구 ----------
// 직사각형 [x0, y0, x1, y1] 합집합의 바깥선. 구멍은 시계 방향 고리로 나온다.
export function unionLoops(rects) {
  const xs = [...new Set(rects.flatMap((r) => [r[0], r[2]]).map(r3))].sort((a, b) => a - b);
  const ys = [...new Set(rects.flatMap((r) => [r[1], r[3]]).map(r3))].sort((a, b) => a - b);
  const inside = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return false;
    const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2;
    return rects.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
  };
  const E = new Map();
  const add = (a, b) => { const k = a.join(); if (!E.has(k)) E.set(k, []); E.get(k).push(b); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) if (inside(i, j)) {
    if (!inside(i, j - 1)) add([i, j], [i + 1, j]);
    if (!inside(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);
    if (!inside(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);
    if (!inside(i - 1, j)) add([i, j + 1], [i, j]);
  }
  const loops = [];
  while (E.size) {
    const k0 = E.keys().next().value, start = k0.split(',').map(Number);
    const pts = []; let cur = start;
    do { const L = E.get(cur.join()); const nx = L.pop(); if (!L.length) E.delete(cur.join()); pts.push(cur); cur = nx; } while (cur.join() !== k0);
    const keep = pts.filter((p, n) => { const a = pts.at(n - 1), b = pts[(n + 1) % pts.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
    loops.push(keep.map(([i, j]) => [xs[i], ys[j]]));
  }
  return loops;
}
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const unionArea = (rects) => unionLoops(rects).reduce((s, l) => s + area(l), 0);
const clip = (r, b) => { const q = [Math.max(r[0], b[0]), Math.max(r[1], b[1]), Math.min(r[2], b[2]), Math.min(r[3], b[3])]; return q[2] > q[0] && q[3] > q[1] ? q : null; };

// ---------- 3. 계산 ----------
export function compute(src) {
  // 질서를 좌표로: 'B2' = 축 B 의 x, 축 2 의 y
  const V = {};
  for (const e of [...src.walls, ...src.virtual]) for (const k of e.path) V[k] = [src.axes[k[0]], src.axes[k[1]]];
  const model = {
    id: 'E83', tol: 1e-3, vertices: V,
    edges: [...src.walls.map((w) => ({ id: w.id, kind: 'wall', path: w.path, thickness: w.t })), ...src.virtual.map((v) => ({ id: v.id, kind: 'virtual', path: v.path }))],
    openings: src.openings, spaces: src.spaces,
  };
  const net = build(model); // 연결표: 조각, 양쪽 화살표(half-edge), 방(face), 이웃, 경계 행
  const at = net.vertices;
  // 벽 몸체: 축에서 반두께씩, 끝은 반두께만큼 더 나가 모서리를 채운다(ADR-0017)
  const bodies = src.walls.map((w) => {
    const [a, b] = w.path.map((k) => V[k]), h = w.t / 2;
    return { id: w.id, rect: [Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h].map(r3) };
  });
  // 개구부 자리
  const holes = src.openings.map((o) => {
    const w = src.walls.find((x) => x.id === o.host), [p, q] = w.path.map((k) => V[k]);
    const [a, b] = o.from === w.path[0] ? [p, q] : [q, p], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], h = w.t / 2;
    const P = [a[0] + u[0] * o.s, a[1] + u[1] * o.s], Q = [a[0] + u[0] * (o.s + o.width), a[1] + u[1] * (o.s + o.width)];
    const n = [Math.abs(u[1]) * h, Math.abs(u[0]) * h];
    return { ...o, axis: [P.map(r3), Q.map(r3)], rect: [Math.min(P[0], Q[0]) - n[0], Math.min(P[1], Q[1]) - n[1], Math.max(P[0], Q[0]) + n[0], Math.max(P[1], Q[1]) + n[1]].map(r3) };
  });
  // 방: 축 윤곽, 축 면적, 안목 면적(축 윤곽에서 벽 몸체를 뺀 값)
  const rooms = net.faces.filter((f) => f.outer).map((f) => {
    const s = src.spaces.find((x) => x.id === f.space), poly = f.outer.map((k) => at[k]);
    const bb = [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1]))];
    const cut = bodies.map((b) => clip(b.rect, bb)).filter(Boolean);
    return { id: f.space, name: s?.name ?? null, outline: poly, area: f.area, net: r3(f.area - unionArea(cut)) };
  });
  // 통행 그래프에서 외부부터 센 깊이
  const depth = { [OUT]: 0 };
  for (let q = [OUT]; q.length;) { const x = q.shift(); for (const e of net.adjacency.filter((g) => g.passable && (g.a === x || g.b === x))) { const y = e.a === x ? e.b : e.a; if (!(y in depth)) { depth[y] = depth[x] + 1; q.push(y); } } }
  // 문 여는 쪽: 밖으로 나가는 방향(깊이가 얕은 쪽)으로 민다(ADR-0023)
  const doors = net.adjacency.flatMap((g) => g.via.filter((v) => holes.some((h) => h.id === v && h.fill?.kind === 'door')).map((v) => ({ id: holes.find((h) => h.id === v).fill.id, opening: v, to: depth[g.a] < depth[g.b] ? g.a : g.b })));
  // 벽 위끝 = 위 판의 아랫면(ADR-0018), 판 윤곽 = 외벽 바깥 면(ADR-0021)
  const top = r3(src.levels.L2 - src.slab.t);
  const slab = unionLoops([...bodies.map((b) => b.rect), [0, 0, src.axes.C, src.axes[3]]])[0];
  // 요구 대조
  const idOf = (n) => (n === OUT ? OUT : src.spaces.find((s) => s.name === n).id);
  const check = [
    ...src.requirement.nodes.map((n) => { const r = rooms.find((x) => x.name === n.id); return { what: `${n.id} 면적 ${n.area[0]}~${n.area[1]}㎡`, value: r.area, ok: r.area >= n.area[0] && r.area <= n.area[1] }; }),
    ...src.requirement.edges.map((e) => { const a = idOf(e.a), b = idOf(e.b), g = net.adjacency.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); const pass = Boolean(g?.passable); return { what: `${e.a}–${e.b} ${e.kind} ${e.str}`, value: pass ? `이어짐(${g.through})` : '안 이어짐', ok: e.str === '금지' ? !pass : pass }; }),
  ];
  return { net, V: at, bodies, holes, rooms, depth, doors, top, height: r3(top - src.levels.L1), slab, slabArea: r3(area(slab)), check };
}

// 평면 절단 윤곽: 벽 몸체에서 개구부 자리를 뺀 조각들의 합집합
export function poche(c) {
  const rects = [];
  for (const b of c.bodies) {
    const H = c.holes.filter((h) => h.host === b.id), hor = b.rect[2] - b.rect[0] > b.rect[3] - b.rect[1], i = hor ? 0 : 1;
    let t = b.rect[i];
    for (const h of [...H].sort((x, y) => x.rect[i] - y.rect[i])) { const r = [...b.rect]; r[i] = t; r[i + 2] = h.rect[i]; rects.push(r); t = h.rect[i + 2]; }
    const r = [...b.rect]; r[i] = t; rects.push(r);
  }
  return unionLoops(rects);
}

// ---------- 4. 편집 셋 ----------
export const moveAxis = (src, k, v) => { const s = clone(src); s.axes[k] = v; return s; };
// 사무실을 벽 W7 로 둘로: 옛 이름 S1 은 부모로만 남고 자식 둘이 새 이름(ADR-0012·0031)
export function splitOffice(src) {
  const s = clone(src); s.axes[4] = 3.4;
  s.walls.push({ id: 'W7', path: ['A4', 'B4'], t: 0.2 });
  s.openings.push({ id: 'O6', host: 'W7', from: 'B4', s: 0.6, width: 0.9, sill: 0, head: 2.1, fill: { id: 'D3', kind: 'door' } });
  s.openings = s.openings.map((o) => (o.id === 'O3' ? { ...o, s: 0.4, width: 1.8 } : o)); // 창이 새 벽과 겹치지 않게 줄인다
  s.spaces = [{ id: 'S4', name: '사무실', use: '거실', at: [2.5, 1.7], parents: ['S1'] }, { id: 'S5', name: '안쪽 사무실', use: '거실', at: [2.5, 4.7], parents: ['S1'] }, ...s.spaces.filter((x) => x.id !== 'S1')];
  return s;
}
// 회의실과 탕비실 사이 벽 W6 를 지워 하나로: 새 이름 S6, 부모 둘
export function mergeRooms(src) {
  const s = clone(src); s.walls = s.walls.filter((w) => w.id !== 'W6');
  s.spaces = [...s.spaces.filter((x) => !['S2', 'S3'].includes(x.id)), { id: 'S6', name: '회의 겸 탕비실', use: '거실', at: [7, 3], parents: ['S2', 'S3'] }];
  return s;
}

// 원본에 적은 칸과 값의 수(그림·표의 숫자)
export function counts(src, c) {
  return {
    stored: { 축: Object.keys(src.axes).length, 레벨: Object.keys(src.levels).length, 벽: src.walls.length, 트인경계: src.virtual.length, 개구부: src.openings.length, 방이름표: src.spaces.length },
    computed: { 꼭짓점: Object.keys(c.net.vertices).length, 벽조각: c.net.edges.length, 양쪽화살표: c.net.halfedges.length, 방면: c.rooms.length, 이웃쌍: c.net.adjacency.length, 경계행: c.net.ifc.length },
  };
}
export const leaves = (o, p = '') => (o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => leaves(v, `${p}.${k}`)) : [[p, o]]);
export const diff = (a, b) => { const A = Object.fromEntries(leaves(a)), B = Object.fromEntries(leaves(b)); return [...new Set([...Object.keys(A), ...Object.keys(B)])].filter((k) => A[k] !== B[k]).map((k) => ({ at: k, from: A[k], to: B[k] })); };

if (import.meta.url === `file://${process.argv[1]}`) {
  const brief = (src) => { const c = compute(src); return { rooms: c.rooms, adjacency: c.net.adjacency.map(({ a, b, passable, through }) => ({ a, b, passable, through })), depth: c.depth, doors: c.doors, height: c.height, slabArea: c.slabArea, check: c.check, counts: counts(src, c) }; };
  const moved = moveAxis(SOURCE, 2, 3.4);
  const out = { base: brief(SOURCE), moved: { sourceDiff: diff(SOURCE, moved), ...brief(moved) }, split: brief2(splitOffice(SOURCE)), merged: brief2(mergeRooms(SOURCE)) };
  function brief2(s) { const c = compute({ ...s, requirement: { nodes: [], edges: [] } }); return { rooms: c.rooms, parents: s.spaces.map((x) => [x.id, x.parents ?? null]), adjacency: c.net.adjacency.map(({ a, b, passable, through }) => ({ a, b, passable, through })), depth: c.depth }; }
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'results.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify(out, null, 1));
}
