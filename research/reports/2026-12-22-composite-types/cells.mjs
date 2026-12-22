// #92 복합 유형 v0: 기능 값(#90 다세대 a~d) × 접근 값(#89) 조합 판정과 시험 평면. 엔진이 아니다(0단계).
// 선행 폴더는 고치지 않고 import 해서 쓴다. 시험 표기(#89-가 축 값 묶음, #90-가 요구 노드 칸 셋)는 이 스크립트 안에서만 쓴다.
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { PROGRAMS } from '../2026-12-19-function-type-axes/programs.mjs';
import { evaluate, layers } from '../2026-12-19-function-type-axes/axes.mjs';
import { compare } from '../2026-12-19-function-type-axes/plans.mjs';
import { read, rect } from '../2026-12-19-form-type-axes/form.mjs';

export { OUT, PROGRAMS, evaluate, layers, compare, read, rect };
export const r2 = (v) => Math.round(v * 100) / 100;
const pk = (a, b) => [a, b].sort().join('|');
export const byId = Object.fromEntries(PROGRAMS.map((g) => [g.id, g]));

// ---------- 기능 값 넷(#90 그림 2) ----------
export const FUNCS = [
  { k: 'a', id: 'H1', name: '거실 길목' },
  { k: 'b', id: 'H2', name: '복도 길목' },
  { k: 'c', id: 'H3', name: '방을 나눠 쓰는 집' },
  { k: 'd', id: 'H4', name: '원룸 셋' },
];
// ---------- 접근 값 넷(#89 접근 축 여섯 가운데 판상 다세대에 걸 수 있는 넷) ----------
// sides: 단위가 바깥에 닿는 면 수(가운데 세대 기준). stairCut: 계단실이 단위 뒷면에서 가져가는 길이(#90 평면의 계단실 3.0 m 를 두 집이 나눔)
export const ACCESS = [
  { k: '직접', sides: 2, stairCut: 0, hall: false },
  { k: '코어 직접', sides: 2, stairCut: 1.5, hall: false },
  { k: '편복도', sides: 1, stairCut: 0, hall: true },
  { k: '중복도', sides: 1, stairCut: 0, hall: true },
];

// ---------- 외기 예산(표 5 첫째 자리: 바깥에 닿아야 하는 방의 수) ----------
// 방마다 바깥 면에서 차지하는 최소 폭(시험값, 우리 판단): 취침 2.4, 모임(LDK·거실·공용거실) 3.3, 조리만 하는 주방 2.1, 원룸 3.0
export const WMIN = { 취침: 2.4, 모임: 3.3, 주방: 2.1, 원룸: 3.0 };
const wOf = (n) => (n.fn.includes('취침') && n.fn.includes('조리') ? WMIN.원룸 : n.fn.includes('취침') ? WMIN.취침 : n.fn.includes('거실') ? WMIN.모임 : WMIN.주방);
export const BACK = 1.2;  // 한 면 단위의 뒤 띠(욕실·현관) 최소 깊이, 시험값
export const ROOMD = 3.3; // 바깥에 닿는 방의 최소 깊이, 시험값
export const ZONE = { W: 7.2, D: 9.6 }; // #90 의 한 집 자리
export function budget(f) {
  const g = byId[f.id];
  const extIds = g.edges.filter((e) => e.kind === '인접' && e.str === '필수' && e.b === OUT).map((e) => e.a);
  const ext = g.nodes.filter((n) => extIds.includes(n.id));
  const need = r2(ext.reduce((s, n) => s + wOf(n), 0));
  const own = g.nodes.filter((n) => n.share === 1 || (f.k === 'c' && n.share === 4));
  const amax = own.reduce((s, n) => s + n.area[1], 0), amin = own.reduce((s, n) => s + n.area[0], 0);
  const corridor = evaluate(g).길목 === '통로 길목' && f.k !== 'd' ? 1.0 : 0; // 몫 안 복도
  return { ext: ext.map((n) => n.id), nExt: ext.length, need, amin: r2(amin), amax: r2(amax), dmin: r2(ROOMD + BACK + corridor) };
}
export function facade(f, a) {
  const B = budget(f);
  const have = (W) => r2(a.sides * W - a.stairCut);
  if (a.sides === 2) {
    const ok = B.need <= have(ZONE.W);
    return { ...B, have: have(ZONE.W), verdict: ok ? '섬' : '좁혀짐', wNeed: ok ? ZONE.W : r2((B.need + a.stairCut) / 2) };
  }
  const wNeed = B.need; // 한 면에 모두 닿아야 한다
  const wMax = r2(B.amax / B.dmin); // 면적 상한을 지키며 가장 얕을 때의 폭
  return { ...B, have: have(ZONE.W), wNeed, wMax, verdict: wNeed <= ZONE.W ? '섬' : wNeed <= wMax ? '좁혀짐' : '막힘' };
}

// ---------- 공용 겹(표 5 둘째 자리): 접근 값이 길에 놓는 공용 동선과 요구의 나눔 수 열 ----------
// 시험값: 층 3, 계단참마다 2집(#90), 복도 하나에 4집(a~c)·9실(d)
export const FLOORS = 3;
export function sharePath(f, a) {
  const g = byId[f.id];
  const inner = g.nodes.filter((n) => typeof n.share === 'number' && n.share > 1 && n.use !== '계단실' && n.use !== '복도');
  const innerShares = [...new Set(inner.map((n) => n.share))]; // 몫 안의 공용(c 의 현관·공용거실 4)
  const perLanding = f.k === 'd' ? 6 : 2, perCorr = f.k === 'd' ? 9 : 4;
  let path;
  if (a.k === '직접') path = [];
  else if (a.k === '코어 직접') path = f.k === 'd' ? [perLanding * FLOORS, 3] : [perLanding * FLOORS];
  else path = [perCorr * FLOORS, perCorr];
  const seq = [...path, ...innerShares].filter((v, i, s) => i === 0 || s[i - 1] !== v);
  const val = !seq.length ? '바로' : seq.length >= 2 ? '겹겹' : seq[0] <= 6 ? '몇이 한 겹' : '여럿이 한 겹';
  return { seq, val, want: evaluate(g).공용겹 };
}

// ---------- 칸 판정 ----------
export function judge(f, a) {
  const sp = sharePath(f, a), fc = facade(f, a), g = byId[f.id];
  const who = evaluate(g).손님접면;
  const why = [];
  let v = '섬';
  if (sp.val !== sp.want) { v = '막힘'; why.push({ seat: '공용 겹', kind: '정의', text: `공용 겹이 '${sp.want}'에서 '${sp.val}'로 바뀐다` }); }
  if (fc.verdict === '막힘') { v = '막힘'; why.push({ seat: '외기 방 수', kind: '치수', text: `바깥 면 ${fc.wNeed} m 가 필요한데 면적 안에서 ${fc.wMax} m 까지만 넓힐 수 있다` }); }
  else if (fc.verdict === '좁혀짐') { if (v === '섬') v = '좁혀짐'; why.push({ seat: '외기 방 수', kind: '치수', text: `바깥에 닿을 방 ${fc.nExt}개가 한 면에 서려면 전면 폭 ${fc.wNeed} m 이상(7.2 m 자리로는 모자람)` }); }
  if (who !== '접면 없음') why.push({ seat: '손님 길', kind: '요구', text: '손님 길을 따로 내야 한다' });
  // 단위 읽기: 공용 겹을 접근에서 읽는 값으로 보고 빼면
  const unit = a.k === '직접' || fc.verdict === '막힘' ? '막힘' : fc.verdict; // 직접은 '계단실을 함께 쓴다'는 다세대 전제와 어긋난다
  return { f: f.k, a: a.k, v, why, sp, fc, who, unit, tight: a.sides === 2 && fc.have - fc.need < 0.5 };
}

// ---------- 시험 평면 풀이: 실 = 직사각 조각의 합, 문 = 두 실 사이 가장 긴 공유 벽의 가운데 ----------
const on = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-9 && p[0] >= Math.min(a[0], b[0]) - 1e-9 && p[0] <= Math.max(a[0], b[0]) + 1e-9 && p[1] >= Math.min(a[1], b[1]) - 1e-9 && p[1] <= Math.max(a[1], b[1]) + 1e-9;
const key = (p) => `${r2(p[0])}_${r2(p[1])}`;
export function solve(P) {
  const R = Object.entries(P.rooms).flatMap(([nm, rs]) => rs.map((r) => [nm, r]));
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
  const openSet = new Set((P.open || []).map(([a, b]) => pk(a, b)));
  const E = [];
  for (const seg of segs.values()) {
    const w = touch(seg);
    if (w.length === 2 && w[0] === w[1]) continue;
    const pair = w.length === 2 ? pk(...w) : pk(w[0], OUT);
    E.push({ id: `E${E.length + 1}`, seg, pair, len: Math.hypot(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]), kind: openSet.has(pair) ? 'virtual' : 'wall' });
  }
  const openings = [], doors = [];
  for (const [a, b, w = 0.9] of P.doors) {
    const c = E.filter((x) => x.pair === pk(a, b) && x.kind === 'wall').sort((x, y) => y.len - x.len)[0];
    if (!c || c.len < w + 0.1) throw new Error(`${P.id}: ${a}–${b} 문을 둘 벽이 없다`);
    const [p, q] = c.seg; const s = r2((c.len - w) / 2);
    openings.push({ id: `O${openings.length}`, host: c.id, from: key(p), s, width: w, fill: { id: `D:${a}|${b}`, kind: 'door' } });
    doors.push({ e: c.id, s, w, p, u: [(q[0] - p[0]) / c.len, (q[1] - p[1]) / c.len], into: b === OUT ? a : b, a, b });
  }
  // 창: 바깥에 닿을 실마다 가장 긴 바깥 변 가운데
  const wins = (P.win || []).map((room) => {
    const c = E.filter((x) => x.pair === pk(room, OUT)).sort((x, y) => y.len - x.len)[0];
    if (!c) return null;
    const w = Math.min(1.8, c.len - 0.6); const [p, q] = c.seg;
    return { e: c.id, s: (c.len - w) / 2, w, p, u: [(q[0] - p[0]) / c.len, (q[1] - p[1]) / c.len] };
  }).filter(Boolean);
  const model = {
    id: P.id, tol: 0.001, vertices: V,
    edges: E.map((e) => ({ id: e.id, kind: e.kind, path: e.seg.map(key), thickness: e.kind === 'virtual' ? 0 : 0.2, geom: { type: 'line' } })),
    openings, spaces: Object.entries(P.rooms).map(([nm, [[x0, y0, x1, y1]]]) => ({ id: nm, name: nm, at: [(x0 + x1) / 2, (y0 + y1) / 2] })),
  };
  const D = build(model);
  const pairs = D.adjacency.map((p) => ({ a: p.a, b: p.b, passable: p.passable }));
  const area = Object.fromEntries(D.faces.filter((f) => f.space !== OUT).map((f) => [f.space, r2(f.area)]));
  return { P, E, doors, wins, pairs, area, overlap: r2(overlap), nFace: Object.keys(area).length };
}

// ---------- 새로 그린 한 면 단위 평면 넷(선 칸 + 단위 읽기 하나). 좌표 m, y 위쪽 +. 남쪽 y=0 이 바깥 면 ----------
// 옆집은 양옆 1.2 m 띠로만 그린다(가운데 세대 조건: 옆 벽은 바깥이 아니다)
const ghosts = (W, D) => ({ 옆집1: [[-1.2, 0, 0, D]], 옆집2: [[W, 0, W + 1.2, D]] });
export const PLANS = {
  a편: { // a × 편복도(단위 읽기). LDK 가 침실 뒤를 돌아 침실 셋에 닿는다
    id: 'a편', f: 'a', acc: '편복도', W: 11.1, D: 6.0,
    rooms: { 침실1: [[0, 0, 3.0, 3.6]], 침실2: [[3.0, 0, 5.4, 3.6]], LDK: [[5.4, 0, 8.7, 3.6], [0, 3.6, 8.7, 4.8], [3.0, 4.8, 8.7, 6.0], [8.7, 3.6, 9.6, 6.0]], 침실3: [[8.7, 0, 11.1, 3.6]], 욕실: [[0, 4.8, 3.0, 6.0]], 현관: [[9.6, 3.6, 11.1, 6.0]], 복도: [[-1.2, 6.0, 12.3, 7.5]], ...ghosts(11.1, 6.0) },
    open: [['현관', 'LDK']], doors: [['복도', '현관'], ['LDK', '침실1'], ['LDK', '침실2'], ['LDK', '침실3'], ['LDK', '욕실', 0.8]],
    win: ['침실1', '침실2', 'LDK', '침실3'],
  },
  c편: { // c × 편복도. 공용거실이 뒤 띠로 늘어나 방 넷에 닿는다. 복도가 두 군데 들어온다(복도 턱)
    id: 'c편', f: 'c', acc: '편복도', W: 13.2, D: 6.0,
    rooms: { 방1: [[0, 0, 2.4, 3.6]], 방2: [[2.4, 0, 4.8, 3.6]], 공용거실: [[4.8, 0, 8.4, 3.6], [0, 3.6, 13.2, 4.8]], 방3: [[8.4, 0, 10.8, 3.6]], 방4: [[10.8, 0, 13.2, 3.6]], 욕실1: [[0, 4.8, 2.4, 6.0]], 현관: [[5.4, 4.8, 7.2, 6.0]], 욕실2: [[10.8, 4.8, 13.2, 6.0]],
      복도: [[-1.2, 6.0, 14.4, 7.5], [2.4, 4.8, 5.4, 6.0], [7.2, 4.8, 10.8, 6.0]], ...ghosts(13.2, 6.0) },
    open: [['현관', '공용거실']], doors: [['복도', '현관'], ...['방1', '방2', '방3', '방4'].map((r) => ['공용거실', r]), ['공용거실', '욕실1', 0.7], ['공용거실', '욕실2', 0.7]],
    win: ['방1', '방2', '공용거실', '방3', '방4'],
  },
  c중: null, // 아래에서 c편 에 맞은 세대를 붙여 만든다
  d편: { // d × 편복도. 원룸 셋이 한 면에 3.0 m 씩
    id: 'd편', f: 'd', acc: '편복도', W: 9.0, D: 6.6,
    rooms: { ...Object.fromEntries(['A', 'B', 'C'].flatMap((k, i) => [[`방${k}`, [[3 * i, 0, 3 * i + 3, 4.8], [3 * i + 1.5, 4.8, 3 * i + 3, 6.6]]], [`욕실${k}`, [[3 * i, 4.8, 3 * i + 1.5, 6.6]]]])), 복도: [[-1.2, 6.6, 10.2, 8.1]], ...ghosts(9.0, 6.6) },
    doors: ['A', 'B', 'C'].flatMap((k) => [['복도', `방${k}`], [`방${k}`, `욕실${k}`, 0.7]]),
    win: ['방A', '방B', '방C'],
  },
};
PLANS.c중 = { ...PLANS.c편, id: 'c중', acc: '중복도', rooms: { ...PLANS.c편.rooms, 맞은세대: [[-1.2, 7.5, 14.4, 9.3]] } };

// 평면을 요구와 대조하고, 평면의 통행에서 기능 값을 다시 계산한다
export function checkPlan(P) {
  const S = solve(P);
  const f = FUNCS.find((x) => x.k === P.f), g = byId[f.id];
  const circ = g.nodes.filter((n) => n.use === '계단실' || n.use === '복도').map((n) => n.id);
  // 이 층 조각에서 볼 수 없는 변: 계단실·공용 복도에 걸린 요구(공용 겹 자리에서 따로 본다)
  const skip = (e) => circ.includes(e.a) || circ.includes(e.b);
  const unitNodes = g.nodes.filter((n) => !circ.includes(n.id));
  const g2 = { ...g, nodes: unitNodes };
  const C = compare(g2, S, skip);
  // 공용 동선에서 단위 문까지: 단위의 첫 실(현관 또는 원룸)이 복도와 통행 가능한가
  const entry = unitNodes.filter((n) => g.edges.some((e) => e.kind === '통행' && e.str === '필수' && circ.includes(e.a) && e.b === n.id)).map((n) => n.id);
  const entryOk = entry.every((id) => S.pairs.some((p) => p.passable && pk(p.a, p.b) === pk(id, '복도')));
  // 다시 계산: 요구 노드 + 계단실(N) + 복도(n), 변 = 평면의 통행
  const sp = sharePath(f, ACCESS.find((a) => a.k === P.acc));
  const h = {
    nodes: [...unitNodes, { id: '계단실', use: '계단실', area: [10, 18], fn: ['계단'], share: sp.seq[0], who: ['안사람'], op: '관리' }, { id: '복도', use: '복도', area: [5, 60], fn: ['복도'], share: sp.seq[1], who: ['안사람'], op: '관리' }],
    edges: [{ a: OUT, b: '계단실', kind: '통행', str: '필수' }, { a: '계단실', b: '복도', kind: '통행', str: '필수' }, ...S.pairs.filter((p) => p.passable && p.a !== OUT && p.b !== OUT && g.nodes.concat([{ id: '복도' }]).some((n) => n.id === p.a) && g.nodes.concat([{ id: '복도' }]).some((n) => n.id === p.b)).map((p) => ({ a: p.a, b: p.b, kind: '통행', str: '필수' }))],
  };
  const before = evaluate(g), after = evaluate(h);
  const changed = Object.keys(before).filter((k) => before[k] !== after[k] && after[k] !== null);
  const unitArea = r2(unitNodes.reduce((s, n) => s + (S.area[n.id] || 0), 0));
  return { S, bad: C.bad, entryOk, before, after, changed, unitArea, nEdges: C.edges.length };
}

// ---------- 접근 값을 #89 의 판정식으로 읽기: 단위를 한 칸으로 둔 층 평면 ----------
const u = (id, poly) => ({ id, use: '세대', poly });
export function accessFloor(a, W, D, n = 4) {
  const p = { id: `${a}-${W}`, rooms: [], doors: [] };
  if (a === '직접') {
    for (let i = 0; i < n; i++) { p.rooms.push(u(`세대${i + 1}`, rect(W * i, 0, W * (i + 1), D))); p.doors.push({ at: [W * i + 1, 0] }); }
  } else if (a === '편복도' || a === '중복도') {
    const c = 1.5;
    for (let i = 0; i < n; i++) { p.rooms.push(u(`세대${i + 1}`, rect(W * i, 0, W * (i + 1), D))); p.doors.push({ at: [W * i + 1, D] }); }
    if (a === '중복도') for (let i = 0; i < n; i++) { p.rooms.push(u(`세대${n + i + 1}`, rect(W * i, D + c, W * (i + 1), 2 * D + c))); p.doors.push({ at: [W * i + 1, D + c] }); }
    p.rooms.push({ id: '복도', use: '복도', poly: rect(0, D, W * n + 2.6, D + c) });
    p.rooms.push({ id: '계단', use: '계단실', poly: a === '중복도' ? rect(W * n, D + c, W * n + 2.6, D + c + 5) : rect(W * n, D - 5, W * n + 2.6, D) }); p.doors.push({ at: [W * n + 1.3, a === '중복도' ? D + c : D] });
  } else { // 코어 직접: 계단실 하나에 두 집, 홀 1.5 m
    p.rooms.push(u('세대1', [[0, 0], [W, 0], [W, D], [0, D]]), u('세대2', [[W + 3, 0], [2 * W + 3, 0], [2 * W + 3, D], [W + 3, D]]));
    p.rooms.push({ id: '홀', use: '홀', poly: rect(W, D - 2.5, W + 3, D) }, { id: '계단', use: '계단실', poly: rect(W, D, W + 3, D + 5) });
    p.doors.push({ at: [W, D - 1.25] }, { at: [W + 3, D - 1.25] }, { at: [W + 1.5, D] });
  }
  return read(p);
}
