// #90 그림 3: 같은 다세대 한 집 자리(축 7.2 × 9.6 m)를 네 기능 값으로 나눈 평면. 직사각형 조각의 합으로 실을 적고 #38 DCEL 로 계산한다.
// 좌표 m, y 위쪽 +(북). 동쪽 x = 7.2 는 옆집과의 세대 경계벽, 나머지는 바깥벽. 계단실은 옆집과 함께 쓴다.
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
const r2 = (v) => Math.round(v * 100) / 100;
const pk = (a, b) => [a, b].sort().join('|');
export const UNIT = [0, 0, 7.2, 9.6];
const STAIR = [[5.7, 9.6, 8.7, 14.6]];
const PARTY = 7.2;

// rooms: {이름: [[x0,y0,x1,y1], ...]}, doors: [a, b, 너비, [x, y] 가운데, 여는 쪽 실], open: 트임 쌍, win: [실, [x, y] 가운데, 너비]
export const PLANS = {
  H1: {
    rooms: { 계단실: STAIR, 현관: [[5.4, 7.6, 7.2, 9.6]], LDK: [[3.3, 0, 7.2, 7.6]], 침실1: [[0, 0, 3.3, 3.7]], 침실2: [[0, 3.7, 3.3, 6.4]], 침실3: [[0, 6.4, 3.3, 9.6]], 욕실: [[3.3, 7.6, 5.4, 9.6]] },
    open: [['현관', 'LDK']],
    doors: [['계단실', '현관', 1.0, [6.45, 9.6], '계단실'], ['LDK', '침실1', 0.9, [3.3, 3.1], '침실1'], ['LDK', '침실2', 0.9, [3.3, 4.3], '침실2'], ['LDK', '침실3', 0.9, [3.3, 7.0], '침실3'], ['LDK', '욕실', 0.8, [4.7, 7.6], '욕실']],
    win: [['LDK', [5.25, 0], 2.4], ['침실1', [1.65, 0], 1.8], ['침실2', [0, 5.1], 1.5], ['침실3', [1.65, 9.6], 1.5], ['욕실', [4.35, 9.6], 0.6]],
    at: { LDK: [5.25, 3.4], 욕실: [4.35, 8.75], 현관: [6.3, 8.5] },
    fix: [[[6.6, 4.4], [7.1, 4.4], [7.1, 7.4], [6.6, 7.4]]],
  },
  H2: {
    rooms: {
      계단실: STAIR, 현관: [[5.7, 7.0, 7.2, 9.6]], 복도: [[3.0, 2.2, 4.1, 7.0], [4.1, 5.9, 7.2, 7.0]], 거실: [[4.1, 0, 7.2, 3.9], [3.0, 0, 4.1, 2.2]], 주방: [[3.0, 7.0, 5.7, 9.6]],
      침실2: [[0, 0, 3.0, 3.3]], 침실3: [[0, 3.3, 3.0, 5.9]], 침실1: [[0, 5.9, 3.0, 9.6]], 욕실: [[4.1, 3.9, 6.0, 5.9]], 수납: [[6.0, 3.9, 7.2, 5.9]],
    },
    open: [['현관', '복도']],
    doors: [['계단실', '현관', 1.0, [6.45, 9.6], '계단실'], ['복도', '침실2', 0.9, [3.0, 2.75], '침실2'], ['복도', '침실3', 0.9, [3.0, 4.6], '침실3'], ['복도', '침실1', 0.9, [3.0, 6.45], '침실1'], ['복도', '거실', 0.9, [4.1, 2.9], '거실'], ['복도', '주방', 0.9, [4.9, 7.0], '주방'], ['복도', '욕실', 0.8, [5.0, 5.9], '욕실'], ['복도', '수납', 0.7, [6.6, 5.9], '복도']],
    win: [['거실', [5.4, 0], 2.4], ['침실2', [1.5, 0], 1.8], ['침실3', [0, 4.6], 1.5], ['침실1', [1.5, 9.6], 1.8], ['주방', [4.35, 9.6], 1.2]],
    at: { 거실: [5.5, 1.6], 복도: [3.55, 4.6], 주방: [4.2, 8.2], 현관: [6.45, 8.3], 욕실: [5.05, 4.8] },
    fix: [[[3.1, 9.0], [5.6, 9.0], [5.6, 9.5], [3.1, 9.5]]],
  },
  H3: {
    rooms: {
      계단실: STAIR, 현관: [[5.6, 7.2, 7.2, 9.6]], 공용거실: [[3.0, 0, 7.2, 4.4], [3.0, 4.4, 4.4, 7.2], [4.4, 6.2, 7.2, 7.2]],
      방1: [[0, 0, 3.0, 3.4]], 방2: [[0, 3.4, 3.0, 6.2]], 방3: [[0, 6.2, 3.0, 9.6]], 방4: [[3.0, 7.2, 5.6, 9.6]], 욕실1: [[4.4, 4.4, 5.8, 6.2]], 욕실2: [[5.8, 4.4, 7.2, 6.2]],
    },
    open: [['현관', '공용거실']],
    doors: [['계단실', '현관', 1.0, [6.45, 9.6], '계단실'], ['공용거실', '방1', 0.9, [3.0, 2.8], '방1'], ['공용거실', '방2', 0.9, [3.0, 5.1], '방2'], ['공용거실', '방3', 0.9, [3.0, 6.7], '방3'], ['공용거실', '방4', 0.9, [3.8, 7.2], '방4'], ['공용거실', '욕실1', 0.7, [5.1, 6.2], '욕실1'], ['공용거실', '욕실2', 0.7, [6.5, 6.2], '욕실2']],
    win: [['공용거실', [5.1, 0], 2.4], ['방1', [1.5, 0], 1.5], ['방2', [0, 4.8], 1.5], ['방3', [1.5, 9.6], 1.5], ['방4', [4.3, 9.6], 1.2]],
    at: { 공용거실: [5.1, 1.9], 욕실1: [5.1, 5.1], 욕실2: [6.5, 5.1] },
    fix: [[[4.3, 3.8], [7.1, 3.8], [7.1, 4.3], [4.3, 4.3]]],
  },
  H4: {
    rooms: {
      계단실: STAIR, 복도: [[1.5, 4.8, 7.2, 6.0], [6.0, 6.0, 7.2, 9.6]],
      방A: [[0, 0, 3.6, 3.1], [1.5, 3.1, 3.6, 4.8]], 욕실A: [[0, 3.1, 1.5, 4.8]], 방B: [[3.6, 0, 7.2, 3.1], [3.6, 3.1, 5.7, 4.8]], 욕실B: [[5.7, 3.1, 7.2, 4.8]],
      방C: [[0, 6.0, 4.4, 9.6], [4.4, 7.7, 6.0, 9.6], [0, 4.8, 1.5, 6.0]], 욕실C: [[4.4, 6.0, 6.0, 7.7]],
    },
    open: [],
    doors: [['계단실', '복도', 1.0, [6.6, 9.6], '계단실'], ['복도', '방A', 0.9, [3.0, 4.8], '방A'], ['복도', '방B', 0.9, [4.3, 4.8], '방B'], ['복도', '방C', 0.9, [3.6, 6.0], '방C'], ['방A', '욕실A', 0.7, [1.5, 3.7], '욕실A'], ['방B', '욕실B', 0.7, [5.7, 3.7], '욕실B'], ['방C', '욕실C', 0.7, [4.4, 7.1], '욕실C']],
    win: [['방A', [1.8, 0], 1.8], ['방B', [5.4, 0], 1.8], ['방C', [2.2, 9.6], 1.8], ['욕실A', [0, 4.0], 0.5]],
    at: { 방A: [1.8, 1.6], 방B: [5.4, 1.6], 방C: [2.2, 7.8], 욕실A: [0.75, 4.2], 욕실B: [6.45, 4.2], 욕실C: [5.25, 6.6], 복도: [4.6, 5.4] },
    fix: [[[0.1, 0.9], [0.6, 0.9], [0.6, 2.9], [0.1, 2.9]], [[6.6, 0.9], [7.1, 0.9], [7.1, 2.9], [6.6, 2.9]], [[0.1, 6.2], [0.6, 6.2], [0.6, 8.2], [0.1, 8.2]]],
  },
};

const on = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-9 && p[0] >= Math.min(a[0], b[0]) - 1e-9 && p[0] <= Math.max(a[0], b[0]) + 1e-9 && p[1] >= Math.min(a[1], b[1]) - 1e-9 && p[1] <= Math.max(a[1], b[1]) + 1e-9;
const key = (p) => `${r2(p[0])}_${r2(p[1])}`;

export function solve(id) {
  const P = PLANS[id];
  const R = Object.entries(P.rooms).flatMap(([nm, rs]) => rs.map((r) => [nm, r]));
  // 겹침 없음: 직사각 조각끼리
  let overlap = 0;
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const [a, b] = [R[i][1], R[j][1]];
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w > 1e-9 && h > 1e-9) overlap += w * h;
  }
  const V = {};
  for (const [, [x0, y0, x1, y1]] of R) for (const p of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) V[key(p)] = p.map(r2);
  const pts = Object.values(V);
  const segs = new Map();
  for (const [, [x0, y0, x1, y1]] of R) for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x0, y1], [x1, y1]], [[x0, y0], [x0, y1]]]) {
    const L = pts.filter((p) => on(p, a, b)).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (let i = 1; i < L.length; i++) segs.set(`${key(L[i - 1])}|${key(L[i])}`, [L[i - 1], L[i]]);
  }
  const touch = ([p, q]) => {
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    return R.filter(([, [x0, y0, x1, y1]]) => on(m, [x0, y0], [x1, y0]) || on(m, [x1, y0], [x1, y1]) || on(m, [x0, y1], [x1, y1]) || on(m, [x0, y0], [x0, y1])).map(([nm]) => nm);
  };
  const openSet = new Set(P.open.map(([a, b]) => pk(a, b)));
  const E = [];
  for (const seg of segs.values()) {
    const w = touch(seg);
    if (w.length === 2 && w[0] === w[1]) continue; // 같은 실의 조각 사이는 변이 아니다
    const pair = w.length === 2 ? pk(...w) : pk(w[0], OUT);
    E.push({ id: `E${E.length + 1}`, seg, pair, kind: openSet.has(pair) ? 'virtual' : 'wall' });
  }
  const openings = [], doors = [];
  for (const [a, b, w, at, into] of P.doors) {
    const e = E.find((x) => x.pair === pk(a, b) && x.kind === 'wall' && on(at, ...x.seg));
    if (!e) throw new Error(`${id}: ${a}–${b} 문 자리에 공유 벽이 없다`);
    const [p, q] = e.seg; const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const s = r2(Math.hypot(at[0] - p[0], at[1] - p[1]) - w / 2);
    if (s < 0.05 || s + w > len - 0.05 + 1e-9) throw new Error(`${id}: ${a}–${b} 문이 벽 조각(${r2(len)}m)을 벗어난다 (s=${s}, w=${w})`);
    openings.push({ id: `O${openings.length}`, host: e.id, from: key(p), s, width: w, fill: { id: `D:${a}|${b}`, kind: 'door' } });
    doors.push({ e: e.id, s, w, p, u: [(q[0] - p[0]) / len, (q[1] - p[1]) / len], into, a, b });
  }
  const wins = P.win.map(([room, at, w]) => {
    const e = E.find((x) => x.pair === pk(room, OUT) && on(at, ...x.seg));
    if (!e) throw new Error(`${id}: ${room} 창 자리에 바깥벽이 없다`);
    if (Math.abs(at[0] - PARTY) < 1e-9 && e.seg[0][0] === PARTY) throw new Error(`${id}: ${room} 창이 세대 경계벽에 있다`);
    const [p, q] = e.seg; const len = Math.hypot(q[0] - p[0], q[1] - p[1]); const s = Math.hypot(at[0] - p[0], at[1] - p[1]) - w / 2;
    if (s < 0.1 || s + w > len - 0.1) throw new Error(`${id}: ${room} 창이 벽 조각을 벗어난다`);
    return { e: e.id, s, w, p, u: [(q[0] - p[0]) / len, (q[1] - p[1]) / len] };
  });
  const model = {
    id, tol: 0.001, vertices: V,
    edges: E.map((e) => ({ id: e.id, kind: e.kind, path: e.seg.map(key), thickness: e.kind === 'virtual' ? 0 : 0.2, geom: { type: 'line' } })),
    openings, spaces: Object.entries(P.rooms).map(([nm, [[x0, y0, x1, y1]]]) => ({ id: nm, name: nm, at: [(x0 + x1) / 2, (y0 + y1) / 2] })),
  };
  const D = build(model);
  // 옆집과의 경계벽은 외기가 아니다: 외부 인접은 경계벽이 아닌 변이 있을 때만 참
  const outer = new Set(E.filter((e) => e.pair.includes(OUT) && !(e.seg[0][0] === PARTY && e.seg[1][0] === PARTY && e.seg[0][1] < UNIT[3])).flatMap((e) => e.pair.split('|')).filter((x) => x !== OUT));
  const pairs = D.adjacency.map((p) => ({ a: p.a, b: p.b, passable: p.passable })).filter((p) => (p.a !== OUT && p.b !== OUT) || outer.has(p.a === OUT ? p.b : p.a));
  const area = Object.fromEntries(D.faces.filter((f) => f.space !== OUT).map((f) => [f.space, r2(f.area)]));
  return { P, E, doors, wins, pairs, area, overlap: r2(overlap), nFace: Object.keys(area).length };
}
// #65 대조 규칙(같은 판정). skip: 이 층 평면에서 볼 수 없는 변
export function compare(g, S, skip = () => false) {
  const get = (a, b) => S.pairs.find((p) => pk(p.a, p.b) === pk(a, b));
  const edges = g.edges.filter((e) => !skip(e)).map((e) => {
    const p = get(e.a, e.b); const holds = e.kind === '통행' ? Boolean(p?.passable) : Boolean(p);
    return { ...e, verdict: e.str === '금지' ? (holds ? '금지 있음' : '맞음') : holds ? '맞음' : `${e.str} 없음` };
  });
  const nodes = g.nodes.map((n) => ({ id: n.id, area: n.area, got: S.area[n.id], verdict: S.area[n.id] === undefined ? '실 없음' : S.area[n.id] < n.area[0] || S.area[n.id] > n.area[1] ? '면적 밖' : '맞음' }));
  return { edges, nodes, bad: [...edges, ...nodes].filter((x) => x.verdict !== '맞음') };
}
