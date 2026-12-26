// #139 입면과 평면 맞추기 v0. 엔진이 아니다. 평면 하나와 입면 유형 다섯을 맞대어 창이 놓일 수 있는 자리를 구간으로 셈한다.
// 의존성 없음(Node 22, ESM). 구간 계산은 #137 의 interval.mjs 를 그대로 쓴다.
// 근거 번호(C..)는 data.json 의 주장표다. 값 가운데 법은 2차자료(법령 사본), 나머지 어림은 추정이다.
import { term, bar, intersect, verdict, findFixes, unfoldMultiple } from '../2026-12-26-interval-solving/interval.mjs';

export const r3 = (x) => Math.round(x * 1000) / 1000;

// ---------- 공통 값 ----------
export const L = 12.0; // 남쪽 면 길이(m)
export const FLOOR = 3.0; // 층 높이
export const T_END = 0.2; // 끝벽(대린벽) 두께, 조적이면 내력벽 두께 t
export const T_PART = 0.15; // 칸막이 두께(구멍 벽 유형에서는 대린벽 0.2 로 본다)
export const C_SIDE = 0.1; // 창 가장자리와 칸막이 면 사이 여유(창틀·마감·커튼, 추정 C18)
export const WARDROBE = 0.6; // 장 깊이(#122 C43, 추정 C15)
export const BATH_SILL = 1.5; // 욕실 창대 하한(시선, 추정 C17)
export const H_WIN = 1.5; // 기본 창 높이: 창대 0.9, 창머리 2.4
export const SILL = 0.9;

const LAW = '2차자료';
const T = {
  day: (v, room) => term(v, `${room} 채광 1/10`, LAW, '법', 'C1'),
  half: (v, room) => term(v, `${room} 개구부 폭 합 ≤ 벽 길이 1/2`, LAW, '법', 'C4'),
  pier: (v) => term(v, '대린벽 중심에서 2t', LAW, '법', 'C6'),
  side: (v) => term(v, '칸막이 옆 여유 0.1', '추정', '어림', 'C18'),
  face: (v) => term(v, '칸막이 면', '추정', '계산', 'C18'),
  ward: (v) => term(v, '장 깊이 0.6', '추정', '어림', 'C15'),
  vent: (v) => term(v, '욕실 창 폭 어림 0.6', '추정', '어림', 'C17'),
};

// ---------- 평면 ----------
// 방은 남쪽 면을 따라 왼쪽(서)에서 오른쪽(동)으로 선다. parts = 칸막이 중심선의 x. 깊이는 방의 남북 길이.
const ROOMS4 = [
  { id: 'R1', name: '침실1', use: '침실', depth: 3.6, wardrobe: 'left' },
  { id: 'R2', name: '거실', use: '거실', depth: 5.0 },
  { id: 'R3', name: '침실2', use: '침실', depth: 3.6 },
  { id: 'R4', name: '욕실', use: '욕실', depth: 2.4 },
];
export const PLANS = {
  A: { id: 'A', name: '평면 A(기준)', parts: [3.3, 7.5, 10.2], rooms: ROOMS4 },
  B: { id: 'B', name: '평면 B(기둥 줄에 칸막이)', parts: [3.0, 6.0, 9.0], rooms: ROOMS4 },
  C: {
    id: 'C', name: '평면 C(거실 두 칸, 욕실 뒤로)', parts: [3.0, 9.0],
    rooms: [ROOMS4[0], ROOMS4[1], ROOMS4[2]], back: [{ id: 'R4', name: '욕실', x: [9.0, 12.0], y: [3.7, 5.0] }],
  },
};

/** 방마다 경계(중심선)와 안쪽 면, 면적, 채광에 필요한 창 면적 */
export function rooms(plan, tPart = T_PART) {
  const xs = [0, ...plan.parts, L];
  return plan.rooms.map((r, i) => {
    const xL = xs[i], xR = xs[i + 1];
    const fL = r3(xL + (i === 0 ? T_END : tPart) / 2), fR = r3(xR - (i === plan.rooms.length - 1 ? T_END : tPart) / 2);
    const area = r3((xR - xL) * r.depth); // 중심선 치수(어림)
    const habitable = r.use !== '욕실'; // 욕실은 거실이 아니다(C21)
    return { ...r, xL, xR, fL, fR, width: r3(xR - xL), area, needA: habitable ? r3(area / 10) : 0, habitable };
  });
}

/** 방 쪽 조건만으로 창 가장자리가 놓일 수 있는 [lo, hi] 와 그 항 */
export function roomEdges(R) {
  const lo = [T.face(R.fL), T.side(C_SIDE)];
  const loW = R.wardrobe === 'left' ? [T.face(R.fL), T.ward(WARDROBE)] : null;
  const loTerms = loW && R.fL + WARDROBE > R.fL + C_SIDE ? loW : lo;
  const hiTerms = [T.face(R.fR), T.side(-C_SIDE)];
  return { lo: r3(loTerms.reduce((s, t) => s + t.v, 0)), hi: r3(hiTerms.reduce((s, t) => s + t.v, 0)), loTerms, hiTerms };
}

/** 가운데 자리 구간: 가장자리 구간 [lo, hi] 안에 폭 w 창 */
const centerIv = (lo, hi, w) => ({ lo: r3(lo + w / 2), hi: r3(hi - w / 2) });

/** 채광 최소 폭(창 높이 h) */
export const wDay = (R, h) => (R.habitable ? r3(R.needA / h) : 0.6);

// ---------- 방만 (면 조건 없음): 기준선 ----------
export function roomOnly(plan) {
  return rooms(plan).map((R) => {
    const e = roomEdges(R);
    const w = Math.max(wDay(R, H_WIN), 0.6);
    const iv = centerIv(e.lo, e.hi, w);
    return { room: R.id, w: r3(w), h: R.use === '욕실' ? 0.6 : H_WIN, sill: R.use === '욕실' ? BATH_SILL : SILL, set: [iv], move: r3(iv.hi - iv.lo), breaks: [] };
  });
}

// ---------- E1 구멍 벽(조적 내력벽, 고름) ----------
// 대린벽 = 끝벽과 칸막이(내력벽으로 본다, 두께 t = 0.2). 창 가장자리는 대린벽 중심에서 2t 이상(C6), 방 하나의 개구부 폭 합 ≤ 벽 길이/2(C4).
// 고름 = 거실·침실 창은 폭과 높이가 같다(우리 해석). 욕실은 작은 높은 창(변주)으로 고름 밖에 둔다.
export function e1(plan, { h = H_WIN, twoInLiving = false } = {}) {
  const t = T_END;
  const Rs = rooms(plan, t);
  const bars = [];
  const per = Rs.map((R) => {
    const e = roomEdges(R);
    const loE = Math.max(e.lo, R.xL + 2 * t), hiE = Math.min(e.hi, R.xR - 2 * t);
    const n = R.id === 'R2' && twoInLiving ? 2 : 1;
    const wHalf = r3((R.xR - R.xL) / 2 / n);
    const wFit = r3((hiE - loE - (n - 1) * 2 * t) / n);
    const loW = R.habitable ? [T.day(r3(R.needA / h / n), R.name)] : [T.vent(0.6)];
    const hiW = wHalf <= wFit ? [T.half(wHalf, R.name)] : [T.face(wFit)];
    const b = bar(R.name, 'n', loW, hiW);
    if (R.habitable) bars.push(b);
    return { R, loE: r3(loE), hiE: r3(hiE), n, b };
  });
  const v = verdict(bars);
  const out = per.map(({ R, loE, hiE, n, b }) => {
    // 고름: 거실·침실 창은 모두 같은 폭. 겹침이 비면 가장 큰 아래끝(채광이 묶는 폭)으로 그리고, 넘는 방을 망가짐으로 적는다.
    let w = R.habitable ? (n === 2 ? Math.max(v.lo, b.lo.v) : v.lo) : 0.6;
    w = r3(w);
    const breaks = [];
    if (R.habitable && v.empty && (bars[v.bindLo] === b || bars[v.bindHi] === b))
      breaks.push({ kind: '고름 폭 충돌', why: `같은 폭 창의 구간이 비었다(틈 ${r3(-v.width)} m)` });
    if (R.habitable && w > b.hi.v + 1e-9) breaks.push({ kind: '개구부 폭 합 넘음', why: `폭 ${w} > ${b.hi.v}` });
    const span = hiE - loE - (n - 1) * 2 * t;
    let set;
    if (n === 1) set = [centerIv(loE, hiE, w)];
    else {
      // 두 창: 왼쪽 창 가운데의 구간(두 창 사이 벽 2t 를 두고 오른쪽 창은 끝에 붙인다고 볼 때의 최대 폭)
      set = [centerIv(loE, hiE - w - 2 * t, w), centerIv(loE + w + 2 * t, hiE, w)];
    }
    if (span < n * w - 1e-9) breaks.push({ kind: '창 자리 없음', why: '대린벽 2t 와 여유를 빼면 창이 안 든다' });
    return {
      room: R.id, w, h: R.habitable ? h : 0.6, sill: R.habitable ? SILL : BATH_SILL, n, set,
      move: r3(Math.max(0, set[0].hi - set[0].lo)), wIv: [b.lo.v, b.hi.v], breaks,
    };
  });
  return { type: 'E1', common: { lo: v.lo, hi: v.hi, width: v.width, empty: v.empty, verdict: v.verdict, endGrades: v.endGrades }, bars, rooms: out };
}

// ---------- E2 띠창 ----------
// 층마다 창대 1.0, 창머리 2.4 의 띠가 면 끝에서 끝까지 간다. 칸막이 끝에는 멀리언을 둔다(어디든 된다, C12).
export const E2_SILL = 1.0, E2_H = 1.4;
export function e2(plan) {
  return {
    type: 'E2',
    rooms: rooms(plan).map((R) => {
      const breaks = [];
      if (R.use === '욕실' && E2_SILL < BATH_SILL) breaks.push({ kind: '욕실 시선', why: `띠의 창대 ${E2_SILL} < ${BATH_SILL}` });
      if (R.wardrobe) breaks.push({ kind: '장 뒤 유리', why: `띠가 장 뒤로 ${WARDROBE} m 지나간다` });
      const c = r3((R.fL + R.fR) / 2);
      const w = r3(R.fR - R.fL);
      const ok = !R.habitable || w * E2_H >= R.needA - 1e-9;
      if (!ok) breaks.push({ kind: '채광 모자람', why: '' });
      return { room: R.id, w, h: E2_H, sill: E2_SILL, set: [{ lo: c, hi: c }], move: 0, breaks, glass: [R.fL, R.fR] };
    }),
  };
}

// ---------- E3 뼈대 격자 ----------
// 기둥 0.4 이 칸 g 마다 서고 칸은 창 하나(기둥 면 사이 전부) 또는 벽으로 찬다(C10). 칸막이는 기둥 폭 안에서만 유리를 피한다.
export const E3_G = 3.0, E3_COL = 0.4;
export function e3(plan, { g = E3_G, bays = null } = {}) {
  const n = Math.round(L / g);
  const cols = Array.from({ length: n + 1 }, (_, k) => r3(k * g));
  const glass = Array.from({ length: n }, (_, k) => [r3(k * g + E3_COL / 2), r3((k + 1) * g - E3_COL / 2)]);
  const tol = r3(E3_COL / 2 - T_PART / 2); // 칸막이 중심이 기둥 줄에서 벗어나도 되는 폭
  const hits = plan.parts.map((x) => ({ x, ok: cols.some((c) => Math.abs(x - c) <= tol + 1e-9), off: r3(Math.min(...cols.map((c) => Math.abs(x - c)))) }));
  // 칸막이가 지나는 칸은 벽으로 채운다(그 칸의 창을 지운다)
  const crossed = glass.map(([a, b]) => plan.parts.some((x) => x + T_PART / 2 > a && x - T_PART / 2 < b));
  const glazed = glass.map((gl, k) => (bays ? bays[k] : !crossed[k]));
  const Rs = rooms(plan);
  const out = Rs.map((R) => {
    const mine = glass.map((gl, k) => ({ k, gl })).filter(({ gl, k }) => glazed[k] && gl[0] >= R.fL - 1e-9 && gl[1] <= R.fR + 1e-9);
    const breaks = [];
    const partsHere = hits.filter((p) => !p.ok && p.x > R.xL - 1e-9 && p.x < R.xR + 1e-9 && (p.x === R.xL || p.x === R.xR));
    if (partsHere.length) breaks.push({ kind: '칸막이가 칸 가운데', why: partsHere.map((p) => `x ${p.x}(기둥 줄에서 ${p.off})`).join(', ') });
    if (!mine.length) breaks.push({ kind: '창 없음', why: '방 안에 온전한 칸이 없다' });
    const area = r3(mine.length * (g - E3_COL) * H_WIN);
    if (mine.length && R.habitable && area < R.needA - 1e-9) breaks.push({ kind: '채광 모자람', why: `${area} < ${R.needA}` });
    if (mine.length && R.use === '욕실') breaks.push({ kind: '욕실 시선', why: `칸 창의 창대 ${SILL}` });
    if (mine.length && R.wardrobe && mine.some(({ gl }) => gl[0] < R.fL + WARDROBE)) breaks.push({ kind: '장 뒤 유리', why: `칸 유리가 장 앞면 ${r3(R.fL + WARDROBE)} 보다 왼쪽에서 시작` });
    return {
      room: R.id, w: r3(g - E3_COL), h: H_WIN, sill: SILL, set: mine.map(({ gl }) => ({ lo: r3((gl[0] + gl[1]) / 2), hi: r3((gl[0] + gl[1]) / 2) })),
      move: 0, bays: mine.map(({ k }) => k), breaks,
    };
  });
  // 평면을 맞출 때 칸막이가 움직일 수 있는 띠
  const partZones = cols.slice(1, -1).map((c) => ({ lo: r3(c - tol), hi: r3(c + tol) }));
  return { type: 'E3', g, cols, glass, glazed, hits, rooms: out, partZones, tol };
}

// ---------- E4 유리 격자 ----------
// 멀리언이 x = k·m 에 선다(면 끝 0 과 12 도 멀리언). 칸막이는 멀리언에 닿아야 한다(허용 ±0.05, C19). m ∈ [1.2, 1.6](#134, C11).
export const E4_TOL = 0.05, E4_M = [1.2, 1.6];
/** 칸막이 x 하나가 멀리언에 닿는 m 의 구간들(정수배 펼치기, #137 unfoldMultiple) */
export const mFor = (x) => unfoldMultiple(x - E4_TOL, x + E4_TOL, E4_M[0], E4_M[1], 12).map((u) => ({ k: u.k, lo: u.wlo, hi: u.whi }));
/** 여러 구간 목록의 교집합 */
export function intersectUnions(lists) {
  let cur = lists[0].map((i) => [i.lo, i.hi]);
  for (const l of lists.slice(1)) {
    const nxt = [];
    for (const [a, b] of cur) for (const i of l) { const lo = Math.max(a, i.lo), hi = Math.min(b, i.hi); if (hi >= lo) nxt.push([r3(lo), r3(hi)]); }
    cur = nxt;
  }
  return cur;
}
export function e4(plan, { m = 1.5 } = {}) {
  const lines = Array.from({ length: Math.round(L / m) + 1 }, (_, k) => r3(k * m));
  const hits = plan.parts.map((x) => {
    const off = r3(Math.min(...lines.map((c) => Math.abs(x - c))));
    return { x, ok: off <= E4_TOL + 1e-9, off };
  });
  const endsOk = Math.abs(Math.round(L / m) * m - L) <= E4_TOL;
  const mScan = { parts: plan.parts.map((x) => ({ x, ivs: mFor(x) })), end: mFor(L) };
  mScan.all = intersectUnions([...mScan.parts.map((p) => p.ivs), mScan.end]);
  const out = rooms(plan).map((R) => {
    const breaks = [];
    const bad = hits.filter((p) => !p.ok && (p.x === R.xL || p.x === R.xR));
    if (bad.length) breaks.push({ kind: '칸막이가 유리에 닿음', why: bad.map((p) => `x ${p.x}(멀리언에서 ${p.off})`).join(', ') });
    if (R.use === '욕실') breaks.push({ kind: '욕실 시선', why: '바닥부터 유리' });
    if (R.wardrobe) breaks.push({ kind: '장 뒤 유리', why: `유리가 장 뒤로 ${WARDROBE} m` });
    // 여닫는 칸(한 모듈)이 들 수 있는 모듈의 가운데
    const mods = lines.slice(0, -1).map((a) => [a, r3(a + m)]).filter(([a, b]) => a >= R.fL - 1e-9 && b <= R.fR + 1e-9);
    return { room: R.id, w: m, h: 2.4, sill: 0.3, set: mods.map(([a, b]) => ({ lo: r3((a + b) / 2), hi: r3((a + b) / 2) })), move: 0, breaks, glass: [R.fL, R.fR] };
  });
  return { type: 'E4', m, lines, hits, endsOk, mScan, rooms: out };
}

// ---------- E5 패널 판 ----------
// 판 0.6 × 0.75(#138 C13 의 석재 판 시험값). 창의 네 변은 줄눈 위(C12, C13). 칸막이는 판 뒤 벽에 닿으므로 줄눈과 무관.
export const E5_GX = 0.6, E5_GY = 0.75;
export function e5(plan) {
  return {
    type: 'E5',
    rooms: rooms(plan).map((R) => {
      const e = roomEdges(R);
      const bath = R.use === '욕실';
      const h = bath ? E5_GY : 2 * E5_GY; // 거실·침실: 창대 0.75, 창머리 2.25. 욕실: 창대 1.5
      const wMin = Math.max(wDay(R, h), bath ? 0.6 : 0);
      const w = r3(Math.ceil(wMin / E5_GX - 1e-9) * E5_GX);
      const pts = [];
      for (let a = Math.ceil(e.lo / E5_GX - 1e-9) * E5_GX; a + w <= e.hi + 1e-9; a += E5_GX) pts.push(r3(a + w / 2));
      const breaks = pts.length ? [] : [{ kind: '창 자리 없음', why: '줄눈 위 가장자리가 방 구간에 안 든다' }];
      return { room: R.id, w, h, sill: bath ? 2 * E5_GY : E5_GY, set: pts.map((p) => ({ lo: p, hi: p })), move: pts.length ? r3(pts.at(-1) - pts[0]) : 0, count: pts.length, edge: e, breaks };
    }),
  };
}

// ---------- 거꾸로: 입면(E3, 칸 넷 모두 창) 하나에 평면 셋 ----------
// 검사 차례: 칸막이 자리 → 방마다 창 → 채광 → 침실 폭 → 욕실 시선 → 장 뒤 유리. 앞의 것이 기하, 뒤로 갈수록 가구.
export const BED_MIN = 2.7; // #122 침실 최소 내법 폭(C16)
export const CHECKS = ['칸막이 자리', '방마다 창', '채광', '침실 폭', '욕실 시선', '장 뒤 유리'];
export function reverse(plan) {
  const all = [true, true, true, true];
  const r = e3(plan, { bays: all });
  const Rs = rooms(plan);
  const res = Object.fromEntries(CHECKS.map((c) => [c, []]));
  r.hits.filter((p) => !p.ok).forEach((p) => res['칸막이 자리'].push(`x ${p.x}`));
  Rs.forEach((R, i) => {
    const mine = r.glass.filter((gl) => gl[0] >= R.fL - 1e-9 && gl[1] <= R.fR + 1e-9);
    if (!mine.length) res['방마다 창'].push(R.name);
    if (R.habitable && mine.length * (r.g - E3_COL) * H_WIN < R.needA - 1e-9) res['채광'].push(R.name);
    if (R.use === '침실' && R.fR - R.fL < BED_MIN - 1e-9) res['침실 폭'].push(R.name);
    if (R.use === '욕실') res['욕실 시선'].push(R.name);
    if (R.wardrobe && r.glass.some((gl) => gl[0] < R.fL + WARDROBE && gl[1] > R.fL)) res['장 뒤 유리'].push(R.name);
  });
  const first = CHECKS.find((c) => res[c].length) || null;
  return { plan: plan.id, res, first, partZones: r.partZones, glass: r.glass };
}

// ---------- 고칠 방법(E1 고름 폭 충돌) ----------
// 틈을 메우는 지렛대: #137 findFixes 를 쓴다. saves = 틈을 줄이는 양(m).
export function e1Fixes(gap) {
  const A2 = rooms(PLANS.A).find((r) => r.id === 'R2').needA;
  return findFixes(gap, [
    { id: 'h18', label: '창 높이 1.5 → 1.8(창대 0.6)', saves: r3(A2 / 1.5 - A2 / 1.8), lever: '형식', grade: '2차자료' },
    { id: 'two', label: '거실 창을 둘로(고름 유지)', saves: r3(A2 / 1.5 - A2 / 1.5 / 2), lever: '형식', grade: '2차자료' },
    { id: 'r3w', label: '침실2 칸막이를 동쪽으로 0.1(폭 2.8)', saves: 0.05, lever: '자리', grade: '2차자료' },
    { id: 'r3w2', label: '침실2 칸막이를 동쪽으로 0.05', saves: 0.025, lever: '자리', grade: '2차자료', group: 'part' },
    { id: 'h16', label: '창 높이 1.5 → 1.55', saves: r3(A2 / 1.5 - A2 / 1.55), lever: '형식', grade: '2차자료', group: 'h' },
  ]);
}

export function runAll() {
  const A = PLANS.A;
  const types = { E1: e1(A), E2: e2(A), E3: e3(A), E4: e4(A), E5: e5(A) };
  const base = roomOnly(A);
  const e1h = e1(A, { h: 1.8 });
  const e1two = e1(A, { twoInLiving: true });
  const e1wide = e1({ ...A, parts: [3.3, 7.5, 10.3] });
  const e4m = e4(A).mScan;
  const rev = ['A', 'B', 'C'].map((k) => reverse(PLANS[k]));
  const broken = [];
  for (const [k, t] of Object.entries(types)) for (const r of t.rooms) for (const b of r.breaks) broken.push({ type: k, room: r.room, ...b });
  return { rooms: rooms(A), base, types, e1h, e1two, e1wide, e1fix: e1Fixes(-types.E1.common.width), e4m, rev, broken };
}
