// #154 벽·창·구조의 상호참조 v0. 엔진이 아니다. 평면 하나(#139 평면 A)의 남쪽 면에서
// 벽(칸막이)·창·기둥의 자리를 x 하나로 보고, 관계를 방향 없이 "b − a ∈ S" 한 줄로 적은 뒤
// 어느 쪽을 먼저 정해도 나머지의 범위를 셈하고, 부딪치면 누가 비키는지 세 방법으로 견준다.
// 의존성 없음(Node 22, ESM). 평면 값과 창 여유·장 깊이는 #139 model.mjs 에서 가져왔다(출처 S1).
// 근거 번호(C..)는 data.json 의 주장표다. 값 가운데 기둥 간격은 #135 값 표의 어림(추정), 나머지 여유는 추정이다.

export const r3 = (x) => Math.round(x * 1000) / 1000;
const EPS = 1e-9;
const BIG = 1e3;

// ---------------- 구간 합집합(정렬된 [lo, hi] 배열) ----------------
export function norm(u) {
  const s = u.filter(([a, b]) => b >= a - EPS).map(([a, b]) => [r3(a), r3(Math.max(a, b))]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of s) {
    const last = out.at(-1);
    if (last && a <= last[1] + 1e-6) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
export function inter(A, B) {
  const out = [];
  for (const [a1, a2] of A) for (const [b1, b2] of B) { const lo = Math.max(a1, b1), hi = Math.min(a2, b2); if (hi >= lo - EPS) out.push([lo, hi]); }
  return norm(out);
}
/** A ⊕ S = { a + s } */
export const plus = (A, S) => norm(A.flatMap(([a1, a2]) => S.map(([s1, s2]) => [Math.max(-BIG, a1 + s1), Math.min(BIG, a2 + s2)])));
/** B ⊖ S = { b − s } */
export const minus = (B, S) => norm(B.flatMap(([b1, b2]) => S.map(([s1, s2]) => [Math.max(-BIG, b1 - s2), Math.min(BIG, b2 - s1)])));
export const measure = (u) => u.reduce((s, [a, b]) => s + (b - a), 0);
export const contains = (u, x) => u.some(([a, b]) => x >= a - 1e-6 && x <= b + 1e-6);
export const dist = (u, x) => (u.length ? Math.min(...u.map(([a, b]) => (x < a ? a - x : x > b ? x - b : 0))) : Infinity);
const same = (A, B) => A.length === B.length && A.every(([a, b], i) => Math.abs(a - B[i][0]) < 1e-6 && Math.abs(b - B[i][1]) < 1e-6);

// ---------------- 값(근거는 data.json) ----------------
export const L = 12.0; // 남쪽 면 길이, 구조 선(바깥벽 중심) 위 치수(D-234)
export const T_END = 0.2, T_PART = 0.15; // 끝벽·칸막이 두께(#139)
export const C_SIDE = 0.1; // 창 가장자리와 벽 면 사이 여유(#139 C18, 추정)
export const WARDROBE = 0.6; // 장 깊이(#139, #122)
export const COL = 0.5; // 기둥 한 변(#135 C3: 필로티 기둥 500×500 부터)
export const COL_CLEAR = 0.1; // 창 가장자리와 기둥 면 사이 여유(추정, 창틀)
export const PART_OFF = 0.6; // 칸막이가 기둥 선에 안 실리면 중심끼리 이만큼 떨어진다(추정, 틈 0.275)
export const SPAN = [3.0, 10.0]; // 기둥 간격(#135 표 2: 벽식 3~6, 라멘 6~10 의 양 끝, 추정)
export const CANTI = 2.0; // 모서리 기둥을 물릴 때 판 내밈 한계(추정)
// 방 최소 폭(중심선). 침실 2.7 은 #122 의 값이지만 평면 A 침실2 가 중심선 2.7 이라, 안목으로 걸면 처음부터 0.15 모자란다(#139 에서도 나옴).
// 이 카드는 그 다툼을 빼려고 중심선으로 건다(판단, 한계에 적음). 거실·욕실은 추정.
export const MIN_C = { 침실: 2.7, 거실: 3.6, 욕실: 1.5 };
export const RHYTHM = 1.5; // 창 줄 맞춤 리듬(#139 E4 멀리언 1.5 를 빌림, 추정)
export const GRID = 0.05; // 찾기 눈금

// ---------------- 관계: 방향 없이 한 줄 ----------------
// 모든 관계는 { a, b, S } 로 "b − a ∈ S" 다. 어느 쪽이 정해져도 같은 줄로 다른 쪽의 범위가 나온다:
// a 가 정해지면 b ∈ a ⊕ S, b 가 정해지면 a ∈ b ⊖ S.
const ray = (lo) => [[lo, BIG]];
const apartS = (d) => [[-BIG, -d], [d, BIG]];
export const REL = {
  wallWin: (wall, win, d, why) => ({ kind: '벽–창', a: wall, b: win, S: d >= 0 ? ray(d) : [[-BIG, d]], why }),
  wallCol: (wall, col) => ({ kind: '벽–기둥', a: wall, b: col, S: [[-BIG, -PART_OFF], [0, 0], [PART_OFF, BIG]], why: `같은 선 또는 ${PART_OFF} 이상` }),
  winCol: (win, col, w) => ({ kind: '창–기둥', a: win, b: col, S: apartS(r3(w / 2 + COL / 2 + COL_CLEAR)), why: `|차| ≥ ${r3(w / 2 + COL / 2 + COL_CLEAR)}` }),
  roomW: (l, r, min, why) => ({ kind: '방 폭', a: l, b: r, S: ray(min), why }),
  span: (c1, c2) => ({ kind: '기둥 간격', a: c1, b: c2, S: [SPAN], why: `${SPAN[0]}~${SPAN[1]}` }),
  rhythm: (w1, w2) => ({ kind: '창 줄 맞춤', a: w1, b: w2, S: Array.from({ length: 8 }, (_, k) => [r3((k + 1) * RHYTHM - 0.05), r3((k + 1) * RHYTHM + 0.05)]), why: `${RHYTHM} 의 배수 ±0.05` }),
  pin: (a, b, v, why) => ({ kind: '의도', a, b, S: [[v, v]], why }),
};

/** S 를 사람이 읽는 한 줄로 */
export function relLine(r, name = (id) => id) {
  const S = r.S.map(([a, b]) => (a <= -BIG + 1 ? `(−∞, ${b}]` : b >= BIG - 1 ? `[${a}, ∞)` : a === b ? `{${a}}` : `[${a}, ${b}]`));
  const s = r.kind === '창 줄 맞춤' ? `${RHYTHM}·k ± 0.05` : S.join(' ∪ ');
  return `${name(r.b)} − ${name(r.a)} ∈ ${s}`;
}

// ---------------- 평면 A 와 시험 구성 ----------------
// 방은 남쪽 면을 따라 서에서 동으로. 칸막이 중심 3.3, 7.5, 10.2(#139 평면 A).
export const ROOMS = [
  { id: 'R1', name: '침실1', use: '침실', depth: 3.6 },
  { id: 'R2', name: '거실', use: '거실', depth: 5.0 },
  { id: 'R3', name: '침실2', use: '침실', depth: 3.6 },
  { id: 'R4', name: '욕실', use: '욕실', depth: 2.4 },
];
export const WALLS = ['E0', 'P1', 'P2', 'P3', 'E4'];
const WALL_X = { E0: 0, P1: 3.3, P2: 7.5, P3: 10.2, E4: L };
const tOf = (id) => (id[0] === 'E' ? T_END : T_PART);

/**
 * 구성 하나 = 평면 A + 기둥 줄 + 창 + 사람이 더한 뜻.
 * o.grid: 기둥 x 들. o.win: 방마다 { w, x }. o.corner: 침실1 창이 서쪽 모서리를 연다(장은 동쪽으로).
 * o.rhythm: 창 줄 맞춤. o.important: "중요" 라고 한 창 id.
 */
export function makeConfig(o) {
  const vars = {};
  const v = (id, type, label, desired, dom, extra = {}) => (vars[id] = { id, type, label, desired, dom: norm(dom), ...extra });
  for (const id of WALLS) {
    const fixed = id[0] === 'E';
    v(id, 'wall', fixed ? (id === 'E0' ? '서 끝벽' : '동 끝벽') : `칸막이 ${id}`, WALL_X[id], fixed ? [[WALL_X[id], WALL_X[id]]] : [[0, L]], { fixed });
  }
  const win = o.win;
  ROOMS.forEach((R, i) => v(`W${i + 1}`, 'window', `${R.name} 창`, win[i].x, [[0, L]], { w: win[i].w, room: R.id, important: o.important === `W${i + 1}` }));
  const n = o.grid.length;
  o.grid.forEach((x, k) => {
    const dom = k === 0 ? [[0, CANTI]] : k === n - 1 ? [[L - CANTI, L]] : [[0, L]];
    v(`C${k}`, 'column', `기둥 C${k}`, x, dom);
  });
  const rels = [];
  ROOMS.forEach((R, i) => {
    const Lw = WALLS[i], Rw = WALLS[i + 1], W = `W${i + 1}`, w = win[i].w;
    let clL = C_SIDE, clR = C_SIDE, whyL = '벽 면 + 0.1', whyR = '벽 면 + 0.1';
    const wr = o.corner || o.wardrobeRight; // 모서리 창이면 장을 동쪽(칸막이 쪽)으로 옮긴다
    if (R.id === 'R1' && !wr) { clL = WARDROBE; whyL = '벽 면 + 장 0.6'; }
    if (R.id === 'R1' && wr) { clR = WARDROBE; whyR = '벽 면 + 장 0.6'; }
    if (R.id === 'R1' && o.corner) rels.push(REL.pin(Lw, W, r3(-T_END / 2 + w / 2), '모서리를 연다(창 끝 = 바깥 모서리)'));
    else rels.push(REL.wallWin(Lw, W, r3(tOf(Lw) / 2 + clL + w / 2), whyL));
    rels.push(REL.wallWin(W, Rw, r3(tOf(Rw) / 2 + clR + w / 2), whyR));
    rels.push(REL.roomW(Lw, Rw, MIN_C[R.use], `${R.name} 중심선 폭 ≥ ${MIN_C[R.use]}`));
  });
  for (let k = 0; k < n; k++) {
    for (const wl of WALLS) rels.push(REL.wallCol(wl, `C${k}`));
    for (let i = 1; i <= 4; i++) rels.push(REL.winCol(`W${i}`, `C${k}`, win[i - 1].w));
    if (k < n - 1) rels.push(REL.span(`C${k}`, `C${k + 1}`));
  }
  if (o.rhythm) rels.push(REL.rhythm('W1', 'W2'), REL.rhythm('W2', 'W3'));
  rels.forEach((r, i) => (r.id = `r${i + 1}`));
  return { id: o.id, name: o.name, note: o.note, opts: o, vars, rels };
}

const BASE_WIN = [{ w: 1.2, x: 1.9 }, { w: 1.4, x: 5.4 }, { w: 1.2, x: 8.85 }, { w: 0.6, x: 11.1 }];
export const CONFIGS = {
  K1: { id: 'K1', name: '거실 창 1.4 × 가운데 기둥', grid: [0, 6, 12], win: BASE_WIN },
  K2: { id: 'K2', name: '거실 큰 창 2.4 × 가운데 기둥', grid: [0, 6, 12], win: BASE_WIN.map((q, i) => (i === 1 ? { w: 2.4, x: 5.4 } : q)), important: 'W2' },
  K3: { id: 'K3', name: '침실1 모서리 창 × 모서리 기둥', grid: [0, 6, 12], win: BASE_WIN.map((q, i) => (i === 0 ? { w: 1.5, x: 0.65 } : q)), corner: true, important: 'W1' },
  K4: { id: 'K4', name: '창 줄 맞춤 1.5', grid: [0, 6, 12], win: BASE_WIN, rhythm: true },
  K5: { id: 'K5', name: '4 m 기둥 줄', grid: [0, 4, 8, 12], win: BASE_WIN },
};
export const config = (k) => makeConfig(CONFIGS[k]);

// ---------------- 범위 계산(짝마다 맞춤, arc consistency) ----------------
export function propagate(cfg, doms, maxIter = 60) {
  const D = { ...doms };
  for (let it = 0; it < maxIter; it++) {
    let changed = false;
    for (const r of cfg.rels) {
      const A = D[r.a], B = D[r.b];
      if (!A.length || !B.length) return { D, empty: r.a in D && !A.length ? r.a : r.b, rel: r.id };
      const A2 = inter(A, minus(B, r.S)), B2 = inter(B, plus(A, r.S));
      if (!same(A2, A)) { D[r.a] = A2; changed = true; }
      if (!same(B2, B)) { D[r.b] = B2; changed = true; }
      if (!A2.length) return { D, empty: r.a, rel: r.id };
      if (!B2.length) return { D, empty: r.b, rel: r.id };
    }
    if (!changed) return { D, empty: null };
  }
  return { D, empty: null };
}
export const initDoms = (cfg, lock = {}) =>
  Object.fromEntries(Object.values(cfg.vars).map((x) => [x.id, x.id in lock ? [[lock[x.id], lock[x.id]]] : x.dom]));

// ---------------- 찾기: 옮긴 값의 무게 합이 가장 작은 자리 ----------------
function candidates(u, d, cap = 12) {
  // L1 무게 합의 가장 작은 값은 바라는 값이나 범위의 끝에 있다(차이 관계). 끝·바라는 값·가운데만 본다.
  const pts = new Set();
  if (contains(u, d)) pts.add(r3(d));
  for (const [a, b] of u) { pts.add(r3(a)); pts.add(r3(b)); pts.add(r3(Math.round((a + b) / 2 / GRID) * GRID)); }
  return [...pts].filter((x) => x > -BIG + 1 && x < BIG - 1 && contains(u, x)).sort((p, q) => Math.abs(p - d) - Math.abs(q - d) || p - q).slice(0, cap);
}

/**
 * weight(v) → 무게(0 이면 아무 데나 둔다). lock: { id: 값 }.
 * 비용 = Σ 무게 × |옮김| + 옮긴 것 수 × 0.001(같은 값이면 덜 옮긴 안).
 */
export function solve(cfg, { weight = () => 1, lock = {}, maxNodes = 60000 } = {}) {
  const ids = Object.keys(cfg.vars);
  const W = Object.fromEntries(ids.map((id) => [id, weight(cfg.vars[id])]));
  let best = null, nodes = 0;
  const tie = 0.001;
  const lb = (D, asg) => ids.reduce((s, id) => (id in asg ? s : s + W[id] * dist(D[id], cfg.vars[id].desired) + (W[id] > 0 && !contains(D[id], cfg.vars[id].desired) ? tie : 0)), 0);
  function rec(D, asg, cost) {
    if (++nodes > maxNodes) return;
    const p = propagate(cfg, D);
    if (p.empty) return;
    D = p.D;
    // 하나로 좁혀진 변수는 정해진 것으로 본다
    for (const id of ids) if (!(id in asg) && D[id].length === 1 && D[id][0][1] - D[id][0][0] < 1e-6) {
      const x = D[id][0][0], d = Math.abs(x - cfg.vars[id].desired);
      asg = { ...asg, [id]: x };
      cost += W[id] * d + (W[id] > 0 && d > 1e-6 ? tie : 0);
    }
    if (best && cost + lb(D, asg) >= best.cost - 1e-9) return;
    const rest = ids.filter((id) => !(id in asg));
    if (!rest.length) { best = { x: { ...asg }, cost }; return; }
    // 무게 없는 것만 남으면 있기만 하면 된다: 범위를 반씩 갈라 찾는다(끝값 고르기로는 안쪽 값을 놓친다)
    if (rest.every((id) => W[id] === 0)) {
      const f = split(cfg, D, maxNodes - nodes);
      if (f) best = { x: { ...asg, ...f }, cost };
      return;
    }
    // 고를 변수: 바라는 값이 범위 밖인 것 중 무게가 큰 것, 없으면 범위가 가장 좁은 것
    rest.sort((a, b) => {
      const oa = contains(D[a], cfg.vars[a].desired) ? 0 : 1, ob = contains(D[b], cfg.vars[b].desired) ? 0 : 1;
      return ob - oa || W[b] - W[a] || measure(D[a]) - measure(D[b]);
    });
    const id = rest.filter((q) => W[q] > 0)[0];
    for (const x of candidates(D[id], cfg.vars[id].desired)) {
      const d = Math.abs(x - cfg.vars[id].desired);
      rec({ ...D, [id]: [[x, x]] }, { ...asg, [id]: x }, cost + W[id] * d + (W[id] > 0 && d > 1e-6 ? tie : 0));
    }
  }
  rec(initDoms(cfg, lock), {}, 0);
  if (!best) return null;
  const moved = ids.filter((id) => Math.abs(best.x[id] - cfg.vars[id].desired) > 1e-6).map((id) => ({ id, from: cfg.vars[id].desired, to: best.x[id], d: r3(best.x[id] - cfg.vars[id].desired) }));
  return { x: best.x, cost: r3(best.cost), moved, nodes };
}
/** 있기만 하면 되는 찾기: 가장 넓은 범위를 조각이면 조각별로, 아니면 반으로 가른다 */
function split(cfg, D0, budget = 20000) {
  let n = 0;
  function rec(D) {
    if (++n > budget) return null;
    const p = propagate(cfg, D);
    if (p.empty) return null;
    D = p.D;
    const open = Object.keys(D).filter((id) => measure(D[id]) > 0.004 || D[id].length > 1);
    if (!open.length) return Object.fromEntries(Object.keys(D).map((id) => [id, r3(D[id][0][0])]));
    const id = open.sort((a, b) => measure(D[b]) - measure(D[a]) || D[b].length - D[a].length)[0];
    const u = D[id];
    const parts = u.length > 1 ? u.map((iv) => [iv]) : [[[u[0][0], (u[0][0] + u[0][1]) / 2]], [[(u[0][0] + u[0][1]) / 2, u[0][1]]]];
    for (const part of parts) { const r = rec({ ...D, [id]: part }); if (r) return r; }
    return null;
  }
  return rec(D0);
}
export const feasible = (cfg, lock = {}) => !!solve(cfg, { weight: () => 0, lock, maxNodes: 20000 });

// ---------------- 부딪친 자리: 바라는 값 그대로 둘 때 어긋나는 관계 ----------------
export function violations(cfg, x = Object.fromEntries(Object.values(cfg.vars).map((v) => [v.id, v.desired]))) {
  return cfg.rels.filter((r) => !contains(r.S, r3(x[r.b] - x[r.a]))).map((r) => ({ rel: r.id, kind: r.kind, a: r.a, b: r.b, gap: r3(dist(r.S, r3(x[r.b] - x[r.a]))) }));
}

// ---------------- 비키는 방법 셋 ----------------
export const GROUPS = { wall: ['P1', 'P2', 'P3'], window: ['W1', 'W2', 'W3', 'W4'] };
const colIds = (cfg) => Object.keys(cfg.vars).filter((id) => id[0] === 'C');
export const ORDERS = {
  wallFirst: { name: '벽 먼저', seq: ['wall', 'window', 'column'] },
  winFirst: { name: '창 먼저', seq: ['window', 'wall', 'column'] },
  colFirst: { name: '구조 먼저', seq: ['column', 'wall', 'window'] },
};
const groupIds = (cfg, g) => (g === 'column' ? colIds(cfg) : GROUPS[g]);
export const MU = 5; // "중요" 한 창의 곱(시험값)
export const LAMBDA = 3; // 구조 무게(시험값, 추천 후보)
const baseW = (mu) => (v) => (v.fixed ? 0 : v.type === 'window' && v.important ? mu : 1);

/** (가) 먼저 정한 쪽을 지킨다. 단계마다: 앞 단계는 잠그고, 이 무리는 가장 덜 옮기고, 뒤 무리는 아무 데나(있기만 하면). */
export function sequential(cfg, orderKey, { mu = MU } = {}) {
  const seq = ORDERS[orderKey].seq;
  const lock = {};
  const steps = [{ group: null, D: propagate(cfg, initDoms(cfg)).D, lock: {} }];
  for (const g of seq) {
    const ids = groupIds(cfg, g);
    const s = solve(cfg, { lock, weight: (v) => (ids.includes(v.id) ? baseW(mu)(v) : 0) });
    if (!s) {
      steps.push({ group: g, empty: true, D: propagate(cfg, initDoms(cfg, lock)).D, lock: { ...lock } });
      return { order: orderKey, steps, x: null, branches: branches(cfg, lock, g, seq, { mu }) };
    }
    for (const id of ids) lock[id] = s.x[id];
    steps.push({ group: g, D: propagate(cfg, initDoms(cfg, lock)).D, lock: { ...lock }, moved: s.moved.filter((m) => ids.includes(m.id)) });
  }
  const x = { ...lock, E0: 0, E4: L };
  return { order: orderKey, steps, x, moved: movedOf(cfg, x), cost: costOf(cfg, x, { lambda: 1, mu }) };
}
export function movedOf(cfg, x) {
  return Object.values(cfg.vars).filter((v) => Math.abs(x[v.id] - v.desired) > 1e-6).map((v) => ({ id: v.id, from: v.desired, to: x[v.id], d: r3(x[v.id] - v.desired) }));
}
export function costOf(cfg, x, { lambda, mu }) {
  return r3(Object.values(cfg.vars).reduce((s, v) => s + (v.type === 'column' ? lambda : baseW(mu)(v)) * Math.abs(x[v.id] - v.desired), 0));
}
/** (나) 구조는 늘 고정 */
export function structureFixed(cfg, { mu = MU } = {}) {
  const lock = Object.fromEntries(colIds(cfg).map((id) => [id, cfg.vars[id].desired]));
  const s = solve(cfg, { lock, weight: baseW(mu) });
  return s ? { ...s, x: { ...s.x } } : { x: null, branches: branches(cfg, lock, 'window', ['column'], { mu }) };
}
/** (다) 옮기는 값에 무게: 벽 1, 창 1(중요하면 μ), 기둥 λ */
export function weighted(cfg, { lambda = LAMBDA, mu = MU } = {}) {
  return solve(cfg, { weight: (v) => (v.type === 'column' ? lambda : baseW(mu)(v)) });
}
export const structureMoved = (cfg, x, col = null) => (col ? [col] : colIds(cfg)).some((id) => Math.abs(x[id] - cfg.vars[id].desired) > 1e-6);
/** 구성마다 지켜보는 기둥(그 자리의 부딪침에 낀 기둥) */
export const WATCH = { K1: 'C1', K2: 'C1', K3: 'C0', K4: 'C1', K5: 'C2' };

/** 모서리 창 같은 '뜻' 은 관계다. 무게 방법(다)에서는 뜻을 지킨 안과 내려놓은 안(창이 옮김)을 둘 다 셈해 싼 쪽을 고른다. */
export function weightedSoft(cfg, o = {}) {
  const keep = weighted(cfg, o);
  if (!cfg.opts.corner) return { ...keep, intent: null };
  const cfg2 = makeConfig({ ...cfg.opts, corner: false, wardrobeRight: true });
  const drop = weighted(cfg2, o);
  if (!keep || (drop && drop.cost < keep.cost)) return { ...drop, intent: 'dropped' };
  return { ...keep, intent: 'kept' };
}
/** 무게를 바꿀 때 뒤집히는 자리: μ 마다 λ 를 이분해서 구조가 서기 시작하는 λ* */
export function flipLambda(cfg, mu, lo = 0.05, hi = 30) {
  const sm = (l) => structureMoved(cfg, weightedSoft(cfg, { lambda: l, mu }).x, WATCH[cfg.id]);
  if (!sm(lo)) return { lambda: null, note: '구조가 늘 선다' };
  if (sm(hi)) return { lambda: Infinity, note: '구조가 늘 비킨다' };
  for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (sm(m)) lo = m; else hi = m; }
  return { lambda: r3((lo + hi) / 2) };
}

// ---------------- 범위가 빌 때 갈라지는 안(D-238: 막음은 신호, 푸는 길을 낸다) ----------------
/** 창이 놓일 수 있는 가장자리 조각들: 방의 가장자리 구간에서 기둥 띠를 뺀다 */
export function windowPieces(cfg, x, W) {
  const v = cfg.vars[W], i = Number(W.slice(1)) - 1;
  const Lw = WALLS[i], Rw = WALLS[i + 1];
  const corner = cfg.opts.corner && W === 'W1';
  const wr = cfg.opts.corner || cfg.opts.wardrobeRight;
  const lo = corner ? -T_END / 2 : x[Lw] + tOf(Lw) / 2 + (i === 0 && !wr ? WARDROBE : C_SIDE);
  const hi = x[Rw] - tOf(Rw) / 2 - (i === 0 && wr ? WARDROBE : C_SIDE);
  let pieces = [[lo, hi]];
  for (const c of colIds(cfg)) {
    const cx = x[c];
    const band = [[cx - COL / 2 - COL_CLEAR, cx + COL / 2 + COL_CLEAR]];
    pieces = pieces.flatMap(([a, b]) => {
      const [[p, q]] = band;
      if (q <= a || p >= b) return [[a, b]];
      return [[a, p], [q, b]].filter(([s, t]) => t - s > 1e-6);
    });
  }
  return pieces.map(([a, b]) => [r3(a), r3(b)]);
}
export function branches(cfg, lock, g, seq, { mu = MU } = {}) {
  const out = [];
  // 1) 앞에서 잠근 무리를 하나씩 푼다
  const before = seq.slice(0, seq.indexOf(g));
  for (const h of before) {
    const ids = groupIds(cfg, h);
    const lk = Object.fromEntries(Object.entries(lock).filter(([id]) => !ids.includes(id)));
    const s = solve(cfg, { lock: lk, weight: (v) => (ids.includes(v.id) || groupIds(cfg, g).includes(v.id) ? baseW(mu)(v) : 0) });
    if (s) out.push({ kind: 'unlock', group: h, x: s.x, moved: movedOf(cfg, s.x).filter((m) => !(m.id in lock) || ids.includes(m.id)), label: `${{ wall: '벽', window: '창', column: '기둥' }[h]} 잠금을 푼다` });
  }
  // 2) 창의 꼴을 바꾼다(줄이기, 둘로 나누기): 잠근 것은 그대로
  if (g === 'window') {
    const x0 = { ...Object.fromEntries(Object.values(cfg.vars).map((v) => [v.id, v.desired])), ...lock };
    for (const W of GROUPS.window) {
      const v = cfg.vars[W];
      const isCorner = cfg.opts.corner && W === 'W1';
      const pcs = windowPieces(cfg, x0, W).filter(([a]) => !isCorner || Math.abs(a + T_END / 2) < 1e-6);
      const fits = pcs.some(([a, b]) => b - a >= v.w - 1e-6 && (!(cfg.opts.corner && W === 'W1') || Math.abs(a + T_END / 2) < 1e-6));
      if (fits) continue;
      const widest = pcs.reduce((m, p) => (p[1] - p[0] > m[1] - m[0] ? p : m), [0, 0]);
      const wMax = r3(Math.floor((widest[1] - widest[0]) / GRID + 1e-6) * GRID);
      if (wMax >= 0.6) out.push({ kind: 'shrink', win: W, w: wMax, at: r3((widest[0] + widest[1]) / 2), piece: widest, label: `${v.label} 폭 ${v.w} → ${wMax}` });
      const usable = pcs.filter(([a, b]) => b - a >= 0.6 - 1e-6);
      const sum = r3(usable.reduce((s, [a, b]) => s + b - a, 0));
      if (usable.length >= 2 && sum >= v.w - 1e-6) out.push({ kind: 'split', win: W, pieces: usable, label: `${v.label}을 기둥 양쪽 둘로 나눈다(조각 ${usable.map(([a, b]) => r3(b - a)).join(' + ')})` });
      if (isCorner) out.push({ kind: 'intent', win: W, label: '모서리 뜻을 내려놓는다(창이 기둥 옆으로 옮김)', x: solve(makeConfig({ ...cfg.opts, corner: false, wardrobeRight: true }), { lock, weight: baseW(mu) })?.x ?? null });
    }
  }
  return out;
}

// ---------------- 짝은 되는데 셋 이상이면 빈다: 가장 작은 빈 묶음 ----------------
/** 바라는 값에 고정한 원소 묶음 가운데, 묶음 자체는 비지만 그 부분은 모두 되는 것(가장 작은 빈 묶음) */
export function minimalEmptySets(cfg, maxSize = 4) {
  const ids = Object.keys(cfg.vars).filter((id) => !cfg.vars[id].fixed);
  const des = (S) => Object.fromEntries(S.map((id) => [id, cfg.vars[id].desired]));
  const memo = new Map();
  const ok = (S) => { const k = [...S].sort().join(','); if (!memo.has(k)) memo.set(k, feasible(cfg, des(S))); return memo.get(k); };
  const found = [];
  const combos = (k, start = 0, cur = []) => (cur.length === k ? [cur] : ids.slice(start).flatMap((id, i) => combos(k, start + i + 1, [...cur, id])));
  for (let k = 1; k <= maxSize; k++)
    for (const S of combos(k)) {
      if (found.some((F) => F.every((id) => S.includes(id)))) continue; // 더 작은 빈 묶음을 품으면 건너뜀
      if (ok(S)) continue;
      const subsOk = S.every((_, i) => ok(S.filter((__, j) => j !== i)));
      if (subsOk) {
        const pairsOk = S.length <= 2 || combos(2).filter((p) => p.every((id) => S.includes(id))).every((p) => ok(p));
        const ac = propagate(cfg, initDoms(cfg, des(S)));
        found.push(Object.assign([...S], { pairsOk, acSees: !!ac.empty }));
      }
    }
  return found.map((S) => ({ set: [...S], size: S.length, pairsOk: S.pairsOk, acSees: S.acSees, kinds: [...new Set(S.map((id) => cfg.vars[id].type))] }));
}

// ---------------- 베이: 같은 선을 나눠 쓰는 데서 나오나 ----------------
/** 기둥 선마다 그 선에 실린 벽을 찾고, 이웃한 기둥 선 사이(칸)마다 안에 든 벽·창, 양 끝이 벽과 함께인지를 적는다 */
export function bays(cfg, x) {
  const cols = colIds(cfg).map((id) => ({ id, x: x[id] })).sort((p, q) => p.x - q.x);
  const shared = cols.map((c) => ({ ...c, walls: WALLS.filter((w) => Math.abs(x[w] - c.x) < 1e-6) }));
  const segs = shared.slice(0, -1).map((c, k) => {
    const d = shared[k + 1];
    const inWalls = WALLS.filter((w) => x[w] > c.x + 1e-6 && x[w] < d.x - 1e-6);
    const inWins = GROUPS.window.filter((w) => x[w] > c.x && x[w] < d.x);
    return { from: c.x, to: d.x, span: r3(d.x - c.x), bothShared: c.walls.length > 0 && d.walls.length > 0, inWalls, inWins };
  });
  return { lines: shared, segs, sharedCount: shared.filter((c) => c.walls.length).length };
}

// ---------------- 모두 돌리기 ----------------
export function runAll() {
  const out = {};
  for (const k of Object.keys(CONFIGS)) {
    const cfg = config(k);
    const seq = Object.fromEntries(Object.keys(ORDERS).map((o) => [o, sequential(cfg, o)]));
    const fixed = structureFixed(cfg);
    const wt = weightedSoft(cfg);
    const flips = [1, 3, 5, 10].map((mu) => ({ mu, ...flipLambda(cfg, mu) }));
    out[k] = { id: k, name: cfg.name, viol: violations(cfg), seq, fixed, wt, flips };
  }
  return out;
}

// ---------------- 질문 2: 나머지가 모두 정해졌을 때 한 원소의 범위 ----------------
/** 관계 하나가 v 에 주는 범위(상대는 x 에 고정) */
export function relRange(cfg, r, v, x) {
  if (r.a === v) return inter(cfg.vars[v].dom, minus([[x[r.b], x[r.b]]], r.S));
  return inter(cfg.vars[v].dom, plus([[x[r.a], x[r.a]]], r.S));
}
const isUnion = (r) => r.S.length > 1;
/**
 * 원소마다: 닿는 관계들이 주는 범위를 겹친다. 비면, 함께 비는 가장 작은 관계 묶음을 찾는다.
 * 1차원에서 범위가 모두 한 토막(볼록)이면 짝마다 겹칠 때 전체도 겹친다(헬리 정리). 그래서 셋 이상이 함께 비는 묶음에는
 * 반드시 두 토막 이상인 범위(피하는 관계)가 있다. 이 함수는 그것을 셈으로 확인한다.
 */
export function rangesGivenOthers(cfg, x = Object.fromEntries(Object.values(cfg.vars).map((v) => [v.id, v.desired]))) {
  const out = [];
  for (const v of Object.values(cfg.vars)) {
    if (v.fixed) continue;
    const rs = cfg.rels.filter((r) => r.a === v.id || r.b === v.id).map((r) => ({ r, u: relRange(cfg, r, v.id, x) }));
    const all = rs.reduce((acc, q) => inter(acc, q.u), v.dom);
    const row = { id: v.id, range: all, empty: !all.length, desiredIn: contains(all, v.desired) };
    if (!all.length) {
      let minimal = null;
      for (let k = 1; k <= 3 && !minimal; k++) {
        const pick = (start, cur) => {
          if (minimal) return;
          if (cur.length === k) { if (!cur.reduce((acc, q) => inter(acc, q.u), v.dom).length) minimal = cur; return; }
          for (let i = start; i < rs.length; i++) pick(i + 1, [...cur, rs[i]]);
        };
        pick(0, []);
      }
      row.minimal = minimal?.map((q) => ({ rel: q.r.id, kind: q.r.kind, other: q.r.a === v.id ? q.r.b : q.r.a, u: q.u, union: isUnion(q.r) }));
      row.pairsOk = !!minimal && minimal.length >= 3;
    }
    out.push(row);
  }
  return out;
}
