#!/usr/bin/env node
// #56 다음 계보 지도: 도판과 계산값을 만든다. 엔진 코드가 아니라 이 보고서의 그림과 수를 재현하는 최소 계산이다.
// 1) 판상형 단위 평면 하나(예시 치수)를 #38 DCEL 입력 형식으로 적고 build() 로 실·인접·통행을 계산한다.
// 2) 같은 평면을 두 계보 방식으로 읽는다: 평면·기능 분석(클라인식 동선, March & Steadman 식 인접 그래프, 깊이)
//    과 유형학(아르간식 겹쳐 읽기: 2·3·4베이 변형을 거실 칸에 맞춰 겹친다).
// 3) 같은 그래프의 두 기하(그래프 실현)를 DCEL 로 다시 계산해 그래프가 같은지 확인한다.
// 실행: node gen.mjs  → results.json, data.json(article.json + figures) 을 쓰고, 빌더로 index.html 을 만든다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const r2 = (x) => Math.round(x * 100) / 100;

// ---------- 1. 단위 평면 (DSL 원본에 해당: 꼭짓점, 벽·가상 경계, 개구부, 실 기준점) ----------
const X = [0, 3.0, 7.2, 8.4, 10.2];
const Y = [0, 4.0, 5.4, 7.2];
const v = (x, y) => `${x}_${y}`;
const allV = {};
for (const x of X) for (const y of Y) allV[v(x, y)] = [x, y];
const vertices = {}; // 벽 끝점만 꼭짓점으로 둔다(쓰지 않는 격자점이 변을 나누지 않게)
const wall = (id, a, b, kind = 'wall') => ({ id, kind, path: [v(...a), v(...b)], thickness: kind === 'virtual' ? 0 : 0.2, geom: { type: 'line' } });
const edges = [
  wall('W_S', [0, 0], [10.2, 0]), wall('W_E', [10.2, 0], [10.2, 7.2]), wall('W_N', [10.2, 7.2], [0, 7.2]), wall('W_W', [0, 7.2], [0, 0]),
  wall('W1', [3.0, 0], [3.0, 4.0]), wall('V1', [3.0, 4.0], [3.0, 5.4], 'virtual'), wall('W2', [3.0, 5.4], [3.0, 7.2]),
  wall('W3', [7.2, 0], [7.2, 4.0]), wall('W4', [7.2, 4.0], [7.2, 5.4]), wall('W5', [7.2, 5.4], [7.2, 7.2]),
  wall('W6', [0, 4.0], [3.0, 4.0]), wall('V2', [3.0, 4.0], [7.2, 4.0], 'virtual'), wall('W7', [7.2, 4.0], [10.2, 4.0]),
  wall('W8', [0, 5.4], [3.0, 5.4]), wall('W9', [7.2, 5.4], [10.2, 5.4]), wall('W10', [8.4, 5.4], [8.4, 7.2]),
];
for (const e of edges) for (const k of e.path) vertices[k] = allV[k];
const door = (id, host, from, s, width = 0.9) => ({ id: `O_${id}`, host, from: v(...from), s, width, fill: { id, kind: 'door' } });
const win = (id, host, from, s, width) => ({ id: `O_${id}`, host, from: v(...from), s, width, fill: { id, kind: 'window' } });
const openings = [
  door('D현관', 'W_N', [10.2, 7.2], 2.1), // 현관 북측 입구 (7.35~8.25)
  door('D전실', 'W9', [7.2, 5.4], 0.15), // 현관–전실
  door('D다용도', 'W9', [7.2, 5.4], 1.9, 0.8), // 전실–다용도
  door('D침실1', 'W7', [7.2, 4.0], 0.3), // 전실–침실1
  door('D주방', 'W4', [7.2, 4.0], 0.25), // 전실–주방
  door('D침실2', 'W6', [0, 4.0], 1.05), // 홀–침실2
  door('D욕실', 'W8', [0, 5.4], 1.05, 0.8), // 홀–욕실
  win('Wi거실', 'W_S', [0, 0], 3.6, 3.0), win('Wi침실2', 'W_S', [0, 0], 0.6, 1.8), win('Wi침실1', 'W_S', [0, 0], 7.8, 1.8),
];
const rooms = [
  ['침실2', [1.5, 2.0]], ['거실', [5.1, 2.0]], ['침실1', [8.7, 2.0]], ['홀', [1.5, 4.7]], ['욕실', [1.5, 6.3]],
  ['주방·식당', [5.1, 5.6]], ['전실', [8.7, 4.7]], ['현관', [7.8, 6.3]], ['다용도', [9.3, 6.3]],
];
const unitModel = {
  id: 'U3', title: '판상형 3베이 단위 평면(예시)', tol: 0.001, vertices, edges, openings,
  spaces: rooms.map(([name, at]) => ({ id: name, name, at })),
};
const U = build(unitModel);

// 문 중심(그림·경로용)
const doorAt = {};
for (const o of openings) {
  const e = edges.find((x) => x.id === o.host);
  const a = vertices[e.path[0]], b = vertices[e.path[1]];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const fromStart = o.from === e.path[0];
  const s0 = fromStart ? o.s : L - o.s - o.width;
  const t = (s0 + o.width / 2) / L;
  doorAt[o.fill.id] = [r2(a[0] + (b[0] - a[0]) * t), r2(a[1] + (b[1] - a[1]) * t)];
}

// 그래프: 통행 변(문·열린 경계)과 벽 인접 변, 바깥 제외
const pairs = U.adjacency.filter((p) => p.a !== OUT && p.b !== OUT);
const passEdges = pairs.filter((p) => p.passable).map((p) => [p.a, p.b, p.through]);
const wallEdges = pairs.filter((p) => !p.passable).map((p) => [p.a, p.b]);
const adjOf = (name) => passEdges.flatMap(([a, b]) => (a === name ? [b] : b === name ? [a] : []));
const depth = { 현관: 0 };
for (let q = ['현관']; q.length;) {
  const n = q.shift();
  for (const m of adjOf(n)) if (!(m in depth)) { depth[m] = depth[n] + 1; q.push(m); }
}
const names = rooms.map(([n]) => n);
const meanDepth = r2(names.filter((n) => n !== '현관').reduce((s, n) => s + depth[n], 0) / (names.length - 1));
const area = Object.fromEntries(U.faces.filter((f) => f.space !== OUT).map((f) => [f.space, f.area]));

// 클라인식 동선: 실 기준점 → 문 중심 → ... → 실 기준점. 실 순서는 그래프의 최단 경로(BFS)에서 얻는다.
const atOf = Object.fromEntries(rooms);
const through = Object.fromEntries(passEdges.flatMap(([a, b, t]) => [[`${a}|${b}`, t], [`${b}|${a}`, t]]));
function route(from, to) {
  const prev = { [from]: null };
  for (let q = [from]; q.length;) {
    const n = q.shift();
    for (const m of adjOf(n)) if (!(m in prev)) { prev[m] = n; q.push(m); }
  }
  const seq = [];
  for (let n = to; n; n = prev[n]) seq.unshift(n);
  return seq;
}
const openMid = { 'V1': [3.0, 4.7], 'V2': [5.1, 4.0] };
function pathPts(seq) {
  const pts = [atOf[seq[0]]];
  for (let i = 1; i < seq.length; i++) {
    const t = through[`${seq[i - 1]}|${seq[i]}`];
    pts.push(doorAt[t] ?? openMid[t]);
  }
  pts.push(atOf[seq[seq.length - 1]]);
  return pts;
}
const plen = (pts) => r2(pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0));
const routesDef = [
  { id: 'P1', name: '현관 → 주방', from: '현관', to: '주방·식당' },
  { id: 'P2', name: '현관 → 거실', from: '현관', to: '거실' },
  { id: 'P3', name: '침실1 → 욕실', from: '침실1', to: '욕실' },
  { id: 'P4', name: '침실2 → 욕실', from: '침실2', to: '욕실' },
];
const routes = routesDef.map((r) => { const seq = route(r.from, r.to); const pts = pathPts(seq); return { ...r, seq, pts, length: plen(pts) }; });
const passCount = {};
for (const r of routes) for (const n of r.seq.slice(1, -1)) passCount[n] = (passCount[n] ?? 0) + 1;
const shared = Object.entries(passCount).filter(([, c]) => c >= 2).map(([n]) => n); // 두 경로 이상이 지나는 실(클라인의 동선 겹침)
const straight = Object.fromEntries(routes.map((r) => { const a = r.pts[0], b = r.pts[r.pts.length - 1]; return [r.id, r2(Math.hypot(b[0] - a[0], b[1] - a[1]))]; }));

// ---------- 2. 아르간식 겹쳐 읽기: 2·3·4 베이 변형 ----------
const variants = [
  { id: 'A', title: '2베이', south: [['침실', 3.0], ['거실', 4.2]], north: [['현관', 1.5], ['욕실', 1.5], ['주방', 4.2]] },
  { id: 'B', title: '3베이', south: [['침실', 3.0], ['거실', 4.2], ['침실', 3.0]], north: [['욕실', 3.0], ['주방', 4.2], ['현관', 3.0]] },
  { id: 'C', title: '4베이', south: [['침실', 3.0], ['침실', 3.0], ['거실', 4.2], ['침실', 3.0]], north: [['욕실', 3.0], ['드레스', 3.0], ['주방', 4.2], ['현관', 3.0]] },
];
for (const V of variants) {
  let x = 0; V.s = V.south.map(([n, w]) => { const r = { n, x0: x, x1: x + w }; x += w; return r; }); V.width = x;
  x = 0; V.n = V.north.map(([n, w]) => { const r = { n, x0: x, x1: x + w }; x += w; return r; });
  V.living = V.s.find((r) => r.n === '거실').x0; // 겹칠 때 맞추는 기준
}
// 겹친 뒤 모든 변형에 공통인 칸(거실 칸 기준 좌표)
const common = (() => {
  const shifted = variants.map((V) => ({ s: V.s.map((r) => ({ ...r, x0: r2(r.x0 - V.living), x1: r2(r.x1 - V.living) })), n: V.n.map((r) => ({ ...r, x0: r2(r.x0 - V.living), x1: r2(r.x1 - V.living) })) }));
  const key = (r) => `${r.n}:${r.x0}:${r.x1}`;
  const inAll = (band) => shifted[0][band].filter((r) => shifted.every((S) => S[band].some((q) => key(q) === key(r))));
  return { south: inAll('s'), north: inAll('n'), shifted };
})();

// ---------- 3. 그래프 실현: 같은 그래프, 두 기하 ----------
const G = { nodes: ['현관', '거실', '주방', '침실'], edges: [['현관', '거실'], ['거실', '주방'], ['거실', '침실'], ['현관', '주방']] };
function rectModel(id, rects, doors) {
  const V = {}, E = [];
  const key = (p) => `${p[0]}_${p[1]}`;
  const segs = new Map();
  for (const [, [x0, y0, x1, y1]] of rects) {
    const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    c.forEach((p) => (V[key(p)] = p));
  }
  // 직사각 분할의 모든 변을 꼭짓점에서 쪼갠 조각으로 만든다(겹치는 변은 한 번만)
  const pts = Object.values(V);
  for (const [, [x0, y0, x1, y1]] of rects) {
    const sides = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]];
    for (const [a, b] of sides) {
      const on = pts.filter((p) => (a[0] === b[0] ? p[0] === a[0] && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]) : p[1] === a[1] && p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0])));
      on.sort((p, q) => (a[0] === b[0] ? p[1] - q[1] : p[0] - q[0]));
      for (let i = 1; i < on.length; i++) { const k = [key(on[i - 1]), key(on[i])].sort().join('|'); if (!segs.has(k)) segs.set(k, [on[i - 1], on[i]]); }
    }
  }
  let n = 0;
  for (const [, [a, b]] of segs) E.push({ id: `E${++n}`, kind: 'wall', path: [key(a), key(b)], thickness: 0.2, geom: { type: 'line' } });
  // 문: 두 실이 공유하는 변 조각 중 가장 긴 것의 가운데
  const R = Object.fromEntries(rects);
  const openingsOut = [];
  for (const [d, a, b] of doors) {
    const ra = R[a], rb = R[b];
    let best = null;
    for (const e of E) {
      const p = V[e.path[0]], q = V[e.path[1]];
      const touches = (r) => (p[0] === q[0] ? (p[0] === r[0] || p[0] === r[2]) && Math.min(p[1], q[1]) >= r[1] && Math.max(p[1], q[1]) <= r[3] : (p[1] === r[1] || p[1] === r[3]) && Math.min(p[0], q[0]) >= r[0] && Math.max(p[0], q[0]) <= r[2]);
      if (touches(ra) && touches(rb)) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!best || L > best.L) best = { e, L }; }
    }
    if (!best) throw new Error(`${id}: ${a}–${b} 공유 변 없음`);
    openingsOut.push({ id: `O_${d}`, host: best.e.id, from: best.e.path[0], s: r2((best.L - 0.9) / 2), width: 0.9, fill: { id: d, kind: 'door' } });
  }
  return { id, tol: 0.001, vertices: V, edges: E, openings: openingsOut, spaces: rects.map(([nm, [x0, y0, x1, y1]]) => ({ id: nm, name: nm, at: [(x0 + x1) / 2, (y0 + y1) / 2] })) };
}
const realize = [
  { id: 'G1', title: '분할 1', rects: [['거실', [0, 0, 6, 3.5]], ['침실', [0, 3.5, 2.5, 6]], ['주방', [2.5, 3.5, 4.5, 6]], ['현관', [4.5, 3.5, 6, 6]]] },
  { id: 'G2', title: '분할 2', rects: [['침실', [0, 0, 2, 6]], ['거실', [2, 0, 4, 6]], ['주방', [4, 0, 6, 3]], ['현관', [4, 3, 6, 6]]] },
];
const gkey = (e) => [...e].sort().join('–');
const Gset = new Set(G.edges.map(gkey));
for (const R of realize) {
  R.model = rectModel(R.id, R.rects, G.edges.map(([a, b], i) => [`d${i + 1}`, a, b]));
  R.dcel = build(R.model);
  const ps = R.dcel.adjacency.filter((p) => p.a !== OUT && p.b !== OUT);
  R.pass = ps.filter((p) => p.passable).map((p) => gkey([p.a, p.b])).sort();
  R.wallOnly = ps.filter((p) => !p.passable).map((p) => gkey([p.a, p.b])).sort();
  R.sameGraph = R.pass.length === Gset.size && R.pass.every((k) => Gset.has(k));
  R.doorAt = Object.fromEntries(R.model.openings.map((o) => {
    const e = R.model.edges.find((x) => x.id === o.host); const a = R.model.vertices[e.path[0]], b = R.model.vertices[e.path[1]];
    return [o.fill.id, [r2((a[0] + b[0]) / 2), r2((a[1] + b[1]) / 2)]];
  }));
}

// ---------- 결과 ----------
const results = {
  unit: {
    area, totalArea: r2(Object.values(area).reduce((s, a) => s + a, 0)),
    passEdges, wallEdges, depth, meanDepth,
    routes: routes.map(({ id, name, seq, length }) => ({ id, name, seq, length, straight: straight[id], detour: r2(length / straight[id]) })),
    passCount, shared,
  },
  argan: { common: { south: common.south, north: common.north } },
  realize: realize.map((R) => ({ id: R.id, pass: R.pass, wallOnly: R.wallOnly, sameGraph: R.sameGraph, faces: R.dcel.faces.filter((f) => f.space !== OUT).map((f) => [f.space, f.area]) })),
};
writeFileSync(join(here, 'results.json'), JSON.stringify(results, null, 2) + '\n');

// ---------- 도판 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const roomRects = {
  침실2: rect(0, 0, 3.0, 4.0), 거실: rect(3.0, 0, 7.2, 4.0), 침실1: rect(7.2, 0, 10.2, 4.0), 홀: rect(0, 4.0, 3.0, 5.4), 욕실: rect(0, 5.4, 3.0, 7.2),
  '주방·식당': rect(3.0, 4.0, 7.2, 7.2), 전실: rect(7.2, 4.0, 10.2, 5.4), 현관: rect(7.2, 5.4, 8.4, 7.2), 다용도: rect(8.4, 5.4, 10.2, 7.2),
};
const wallShapes = (role = 'cut') => edges.filter((e) => e.kind !== 'virtual').map((e) => ({ kind: 'polyline', role: role === 'cut' ? 'beyond' : role, points: e.path.map((k) => vertices[k]) }));
const virtShapes = edges.filter((e) => e.kind === 'virtual').map((e) => ({ kind: 'polyline', role: 'ghost', points: e.path.map((k) => vertices[k]) }));
const doorDots = (role) => Object.entries(doorAt).map(([, p]) => ({ kind: 'dot', at: p, role }));
const shortName = { '주방·식당': '주방' };

// F1 계보 지도 (diagram)
const box = (x, y, w, h, label, role = 'mass') => ({ kind: 'polygon', role, points: rect(x, y, x + w, y + h), label });
const nb = (x, y, name, year, role = 'mass') => [box(x, y, 4.0, 1.4, name, role), { kind: 'text', at: [x + 2.0, y - 0.45], text: year, size: 's', role: role === 'ghost' ? 'ghost' : 'note' }];
const COLX = [0.2, 4.8, 9.4, 14.0];
const row = (y, items, role) => items.flatMap(([n, yr], i) => nb(COLX[i], y, n, yr, role));
const links = (y) => [0, 1, 2].map((i) => ({ kind: 'arrow', role: 'note', points: [[COLX[i] + 4.0, y + 0.7], [COLX[i + 1], y + 0.7]] }));
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 24, height: 12,
  caption: '계보 지도. 형식 문법(#12, 옅은 줄)이 "어떻게 결합하나"를 다뤘다면, 남은 두 줄은 "무엇이 같은가"(유형학)와 "어떻게 쓰이는가"(평면·기능 분석)를 다룬다. 줄마다 왼쪽에서 오른쪽으로 연도 순(상자 아래 숫자)이며 칸 간격은 연도에 비례하지 않는다. 오른쪽 상자는 각 줄이 주로 들어오는 우리 칸이다 [C1, C19~C33]. 저작 연도와 내용은 대부분 추정 등급이다(부록 B).',
  shapes: [
    { kind: 'text', at: [0.2, 11.4], text: '형식 문법 (#12): 어떻게 결합하나', size: 's', anchor: 'start', role: 'ghost' },
    ...row(9.3, [['뒤랑', '1802'], ['스티니', '1978'], ['아이젠만 외', '1960~70s'], ['힐리어', '1984']], 'ghost'),
    { kind: 'text', at: [0.2, 7.9], text: '유형학: 무엇이 같은가', size: 's', anchor: 'start', role: 'accent' },
    ...row(5.8, [['카트르메르', '1825'], ['아르간', '1963'], ['로시', '1966'], ['모네오', '1978']]), ...links(5.8),
    { kind: 'text', at: [0.2, 4.4], text: '평면·기능 분석: 어떻게 쓰이는가', size: 's', anchor: 'start', role: 'accent' },
    ...row(2.3, [['클라인', '1928'], ['마치·스테드먼', '1971'], ['힐리어·핸슨', '1984'], ['요구 그래프', '실무 관행']]), ...links(2.3),
    box(19.4, 6.7, 4.4, 1.2, '유형 카드', 'zone'), box(19.4, 5.2, 4.4, 1.2, '복합 액션', 'zone'), box(19.4, 3.4, 4.4, 1.2, '기술자', 'zone'), box(19.4, 1.9, 4.4, 1.2, '조건·입력', 'zone'),
    { kind: 'arrow', role: 'accent', points: [[18.0, 6.8], [19.4, 7.3]] }, { kind: 'arrow', role: 'accent', points: [[18.0, 6.2], [19.4, 5.8]] },
    { kind: 'arrow', role: 'accent', points: [[18.0, 3.3], [19.4, 4.0]] }, { kind: 'arrow', role: 'accent', points: [[18.0, 2.7], [19.4, 2.5]] },
    { kind: 'text', at: [21.6, 8.6], text: '우리 칸', size: 's', role: 'accent' },
  ],
};

// F2 대응도: 단위 → 칸 / 빈칸
const units = [
  ['원리(유형≠모델)', 'g'], ['사례 계열·뿌리 형태', 'g'], ['형식 구조·변형', 'g'], ['도시 조직', 'm'],
  ['동선·면적', 'd'], ['인접 그래프', 'o'], ['깊이·통합도', 'o'], ['요구(실·면적·인접)', 'm'],
];
const slots = { card: [13.5, 9.0, '유형 카드'], act: [13.5, 6.9, '복합 액션'], desc: [13.5, 4.8, '기술자'], cond: [13.5, 2.7, '조건·입력'], rel: [13.5, 0.6, '관계(인접)'] };
const map = [
  [0, 'card', 'm'], [1, 'card', 'g'], [2, 'act', 'g'], [3, 'cond', 'm'], [4, 'desc', 'd'], [5, 'rel', 'o'], [6, 'desc', 'o'], [7, 'cond', 'm'],
];
const roleOf = { o: 'accent', d: 'note', g: 'note', m: 'ghost' };
const F2 = {
  id: 'F2', view: 'diagram', wide: true, width: 24, height: 11,
  caption: '계보가 다루는 단위(왼쪽)가 우리 칸(가운데)에 들어오는 길. 굵은 파란 화살표는 지금 칸으로 그대로 옮겨지는 것(인접 그래프, 깊이), 가는 화살표는 우회해서 옮겨지는 것, 옅은 화살표는 칸은 있지만 적을 형식이 아직 없는 것이다. 오른쪽 상자는 우회·못 옮김 행에서 빠진 이름 일곱이다(표 1) [C9, C16, C19~C33].',
  shapes: [
    ...units.map(([t], i) => box(0.2, 9.4 - i * 1.3, 6.6, 1.0, t)),
    ...Object.values(slots).map(([x, y, t]) => box(x - 3.2, y, 5.4, 1.2, t, 'zone')),
    ...map.map(([i, s, k]) => ({ kind: 'arrow', role: roleOf[k], points: [[6.8, 9.9 - i * 1.3], [slots[s][0] - 3.2, slots[s][1] + 0.6]] })),
    box(17.4, 0.6, 6.4, 9.6, '', 'ghost'),
    { kind: 'text', at: [20.6, 9.5], text: '빠진 이름', size: 's', role: 'accent' },
    ...['유형 불변식', '겹쳐 읽기', '유형 파생 기록', '동선 기술자', '요구 그래프 입력', '조직(필지·블록) 입력', '그래프 실현'].map((t, i) => ({ kind: 'text', at: [17.8, 8.4 - i * 1.15], text: t, size: 's', anchor: 'start' })),
  ],
};

// F3 같은 단위 평면을 평면·기능 분석으로 읽기: (a) 평면 (b) 클라인식 동선 (c) 인접 그래프와 깊이
const planBase = () => [
  ...Object.entries(roomRects).map(([n, pts]) => ({ kind: 'polygon', role: 'space', points: pts })),
  ...wallShapes('beyond'), ...virtShapes,
];
const routeRole = { P1: 'accent', P2: 'accent', P3: 'accent', P4: 'accent' };
const gAt = (n) => ({ 현관: [6.9, 7.0], 다용도: [9.4, 6.0] })[n] ?? atOf[n]; // 그래프 그림에서 글자가 겹치지 않게 두 점만 옮김
const F3 = {
  id: 'F3', view: 'plan', wide: true,
  caption: `판상형 3베이 단위 평면(예시 치수, 축 윤곽 ${results.unit.totalArea}㎡)을 평면·기능 분석의 두 방식으로 읽는다. (a) 평면: 벽과 열린 경계(옅은 선), 문(점). 입구는 현관 북측 벽에 있다. 실·인접·통행은 #38 DCEL 로 계산했다. (b) 클라인식 동선: 실 기준점에서 문을 거쳐 가는 경로 넷. 파란 칸은 두 경로 이상이 지나가는 실(${shared.join('·')})이다. 침실1 → 욕실은 ${routes[2].length} m 로 직선거리의 ${r2(routes[2].length / straight.P3)}배이고 주방·식당을 지나며, 전실은 네 경로 중 ${passCount['전실'] ?? 0}개가 지난다. (c) 마치·스테드먼식 인접 그래프: 실 = 점, 통행(문·열린 경계) = 굵은 선, 문 없는 벽 인접 = 옅은 선. 숫자는 현관에서의 깊이(평균 ${meanDepth}). (c)에서 현관·다용도 점은 글자가 겹치지 않게 실 밖으로 옮겨 그렸다 [C26, C29, C32, C36~C38].`,
  panels: [
    { title: '단위 평면', width: 11.4, height: 8.4, shapes: [
      ...planBase(), ...doorDots('accent'),
      ...rooms.map(([n, at]) => ({ kind: 'text', at, text: shortName[n] ?? n, size: 's' })),
      { kind: 'dim', points: [[0, 7.2], [10.2, 7.2]], offset: 0.3, text: '10.2' },
    ] },
    { title: '클라인식 동선', width: 11.4, height: 8.4, shapes: [
      ...planBase(), ...shared.map((n) => ({ kind: 'polygon', role: 'zone', points: roomRects[n] })),
      ...routes.map((r) => ({ kind: 'polyline', role: routeRole[r.id], points: r.pts })),
      ...routes.map((r) => ({ kind: 'dot', at: r.pts[r.pts.length - 1], role: 'accent' })),
      { kind: 'text', at: [1.5, 2.6], text: 'P4', size: 's' }, { kind: 'text', at: [8.7, 2.6], text: 'P3', size: 's' },
      { kind: 'text', at: [5.1, 1.4], text: 'P2', size: 's' }, { kind: 'text', at: [8.1, 6.85], text: 'P1', size: 's' },
    ] },
    { title: '인접 그래프·깊이', width: 11.4, height: 8.4, shapes: [
      ...Object.values(roomRects).map((pts) => ({ kind: 'polygon', role: 'ghost', points: pts })),
      ...wallEdges.map(([a, b]) => ({ kind: 'polyline', role: 'ghost', points: [gAt(a), gAt(b)] })),
      ...passEdges.map(([a, b]) => ({ kind: 'polyline', role: 'accent', points: [gAt(a), gAt(b)] })),
      ...rooms.map(([n, at]) => ({ kind: 'dot', at: gAt(n), text: `${shortName[n] ?? n} ${depth[n]}`, role: n === '현관' ? 'accent' : undefined })),
    ] },
  ],
};

// F4 유형학으로 읽기: 아르간식 겹쳐 읽기
const DY = { A: 16.8, B: 8.4, C: 0 };
const vShapes = (V, dy) => [
  ...V.s.map((r) => ({ kind: 'polygon', role: r.n === '거실' ? 'zone' : 'space', points: rect(r.x0, dy, r.x1, dy + 4.0) })),
  ...V.n.map((r) => ({ kind: 'polygon', role: r.n === '주방' ? 'zone' : 'space', points: rect(r.x0, dy + 4.0, r.x1, dy + 7.2) })),
  ...V.s.map((r) => ({ kind: 'polyline', role: 'beyond', points: [...rect(r.x0, dy, r.x1, dy + 4.0), [r.x0, dy]] })),
  ...V.n.map((r) => ({ kind: 'polyline', role: 'beyond', points: [...rect(r.x0, dy + 4.0, r.x1, dy + 7.2), [r.x0, dy + 4.0]] })),
  ...V.s.map((r) => ({ kind: 'text', at: [(r.x0 + r.x1) / 2, dy + 2.0], text: r.n, size: 's' })),
  ...V.n.map((r) => ({ kind: 'text', at: [(r.x0 + r.x1) / 2, dy + 5.6], text: r.n, size: 's' })),
  { kind: 'text', at: [0, dy + 7.75], text: `${V.title} · 폭 ${V.width} m`, size: 's', anchor: 'start', role: 'note' },
];
const sh = common.shifted;
const off = 6.0; // 겹친 칸에서 거실 칸 x0 위치
const oy = 8.4;
const F4 = {
  id: 'F4', view: 'plan', wide: true, flow: true,
  caption: '같은 계열을 유형학의 방식(아르간식 겹쳐 읽기)으로 읽는다. (a) 2·3·4베이 변형은 폭이 7.2·10.2·13.2 m 로 다르고 실 수도 다르다(예시 치수). (b) 거실 칸의 왼쪽 끝을 맞춰 셋을 겹치면(옅은 선), 셋 모두에 같은 자리로 남는 것은 남측 거실 칸, 그 왼쪽 침실 한 칸, 거실 뒤 주방 칸 셋뿐이다(파란 칸). 나머지는 "양옆으로 3.0 m 칸을 n개, m개 붙인다"는 규칙으로만 남는다. 이 뿌리 형태가 유형의 불변식 후보이고, 이것은 좌표가 아니라 관계와 범위로 적힌다 [C20, C21, C39].',
  panels: [
    { title: '세 변형', width: 13.6, height: 25.0, shapes: variants.flatMap((V) => vShapes(V, DY[V.id])) },
    { title: '겹친 뒤 남는 것', width: 13.6, height: 25.0, shapes: [
      ...sh.flatMap((S) => [...S.s.map((r) => ({ kind: 'polyline', role: 'ghost', points: [...rect(r.x0 + off, oy, r.x1 + off, oy + 4.0), [r.x0 + off, oy]] })), ...S.n.map((r) => ({ kind: 'polyline', role: 'ghost', points: [...rect(r.x0 + off, oy + 4.0, r.x1 + off, oy + 7.2), [r.x0 + off, oy + 4.0]] }))]),
      ...common.south.map((r) => ({ kind: 'polygon', role: 'zone', points: rect(r.x0 + off, oy, r.x1 + off, oy + 4.0), label: r.n })),
      ...common.north.map((r) => ({ kind: 'polygon', role: 'zone', points: rect(r.x0 + off, oy + 4.0, r.x1 + off, oy + 7.2), label: r.n })),
      { kind: 'arrow', role: 'accent', points: [[off - 3.2, oy - 1.0], [off - 5.8, oy - 1.0]], text: '+3.0 × n', textAt: [off - 4.5, oy - 1.6] },
      { kind: 'arrow', role: 'accent', points: [[off + 4.4, oy - 1.0], [off + 7.0, oy - 1.0]], text: '+3.0 × m', textAt: [off + 5.7, oy - 1.6] },
    ] },
  ],
};

// F5 그래프 실현: 같은 그래프, 다른 기하
const gPos = { 현관: [4.8, 4.6], 거실: [3.0, 1.4], 주방: [1.2, 4.6], 침실: [5.4, 1.4] };
const F5 = {
  id: 'F5', view: 'plan', flow: false, wide: true,
  caption: `마치·스테드먼의 요점은 같은 관계(그래프)가 여러 기하로 실현된다는 것이다. (a) 실 넷과 통행 넷으로 된 요구 그래프. (b)(c) 서로 다른 직사각 분할 두 개를 #38 DCEL 로 다시 계산하면 통행 그래프는 둘 다 (a)와 같다(${realize.map((R) => R.sameGraph ? '같음' : '다름').join(', ')}). 다른 것은 문 없는 벽 인접(옅은 선)과 면적뿐이다. 우리 엔진은 (b)(c) → (a) 읽어내기는 이미 하고, (a) → (b)(c) 실현은 아직 액션이 없다 [C29, C40].`,
  panels: [
    { title: '요구 그래프', width: 6.6, height: 6.6, shapes: [
      ...G.edges.map(([a, b]) => ({ kind: 'polyline', role: 'accent', points: [gPos[a], gPos[b]] })),
      ...G.nodes.map((n) => ({ kind: 'dot', at: gPos[n], text: n, role: 'accent' })),
    ] },
    ...realize.map((R, i) => ({ title: R.title, width: 6.6, height: 6.6, shapes: [
      ...R.rects.map(([, [x0, y0, x1, y1]]) => ({ kind: 'polygon', role: 'space', points: rect(x0, y0, x1, y1) })),
      ...R.model.edges.map((e) => ({ kind: 'polyline', role: 'beyond', points: e.path.map((k) => R.model.vertices[k]) })),
      ...R.dcel.adjacency.filter((p) => p.a !== OUT && p.b !== OUT && !p.passable).map((p) => ({ kind: 'polyline', role: 'ghost', points: [R.model.spaces.find((s) => s.id === p.a).at, R.model.spaces.find((s) => s.id === p.b).at] })),
      ...Object.values(R.doorAt).map((p) => ({ kind: 'dot', at: p, role: 'accent' })),
      ...R.model.spaces.map((s) => ({ kind: 'text', at: s.at, text: s.name, size: 's' })),
    ] })),
  ],
};

// F6 카드 순서 (diagram)
const cards = [
  ['K1 요구 그래프 입력', 0.2, 6.4], ['K2 동선·깊이 기술자', 0.2, 3.9], ['K3 원전 확인', 0.2, 1.4],
  ['K4 사례 5 겹쳐 읽기', 8.4, 6.4], ['K5 그래프 실현 시험', 8.4, 3.9],
  ['K6 유형 카드 v0 한 장', 16.6, 6.4], ['K7 조직 입력(로시)', 16.6, 2.6],
];
const F6 = {
  id: 'F6', view: 'diagram', wide: true, width: 24, height: 10,
  caption: 'P3·P4 카드 후보 일곱의 순서 제안. 왼쪽 줄(K1~K3)은 서로 독립이라 다음 주(12-14~)에 병렬로 돌 수 있다. 가운데 줄은 K1·K2 의 칸을 쓰고, K6 유형 카드 한 장은 K1·K2·K4 를 모은다(M4 01-10 전). K7 은 대지 입력(#43, ADR-0029)을 넓히는 일이라 P4 로 미룬다 [C15, C41].',
  shapes: [
    { kind: 'text', at: [3.7, 9.4], text: 'W51 (12-14~)', size: 's', role: 'accent' },
    { kind: 'text', at: [11.9, 9.4], text: 'W52~53', size: 's', role: 'accent' },
    { kind: 'text', at: [20.1, 9.4], text: 'P3 (01-04~) · P4', size: 's', role: 'accent' },
    ...cards.map(([t, x, y]) => box(x, y, 7.0, 1.6, t, t.startsWith('K6') ? 'zone' : 'mass')),
    { kind: 'arrow', role: 'note', points: [[7.2, 7.2], [8.4, 7.2]] }, { kind: 'arrow', role: 'note', points: [[7.2, 4.7], [8.4, 7.0]] },
    { kind: 'arrow', role: 'note', points: [[7.2, 6.8], [8.4, 4.9]] }, { kind: 'arrow', role: 'note', points: [[7.2, 2.2], [8.4, 6.6]] },
    { kind: 'arrow', role: 'accent', points: [[15.4, 7.2], [16.6, 7.2]] }, { kind: 'arrow', role: 'note', points: [[15.4, 4.7], [16.6, 6.8]] },
    { kind: 'arrow', role: 'ghost', points: [[7.2, 1.8], [16.6, 3.2]] },
  ],
};

const figures = [F1, F2, F3, F4, F5, F6];
const article = JSON.parse(readFileSync(join(here, 'article.json'), 'utf8'));
writeFileSync(join(here, 'data.json'), JSON.stringify({ ...article, figures }, null, 2) + '\n');
console.log(JSON.stringify(results, null, 1).slice(0, 4000));
