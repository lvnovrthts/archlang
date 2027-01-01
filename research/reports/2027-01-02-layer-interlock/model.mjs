// #197 층위의 맞물림 v0. 엔진이 아니다. 보고서 도판과 표를 만드는 계산이다. 외부 의존성 없음(Node 22, ESM).
// 가정한 땅(15 × 20 m, 남쪽 6 m 도로, 2종일반주거로 가정) 위의 4층 상가주택 하나(1층 가게, 2층 사무, 3·4층 주인 집).
// 좌표: 땅 x 서→동 0~15, y 남(도로)→북 0~20. 건물 안 좌표는 구조 선 기준 x 0~12(남쪽 면), y 0~12(남→북).
// 관계는 #154 처럼 "b − a ∈ S" 한 줄로 적고 #154 의 구간 셈(propagate)을 그대로 빌린다.
// 값의 근거는 data.json 주장표. 법의 값은 #175 가 옮긴 것(2차자료), 여유 값은 추정이다.
import { norm, inter, propagate, r3, measure } from '../2026-12-28-wall-window-structure-ranges/model.mjs';

export { r3, measure };
const BIG = 1e3;
const r2 = (x) => Math.round(x * 100) / 100;

// ---------------- 값 ----------------
export const SITE = { W: 15, D: 20, road: 6 };
export const LAW = {
  north10: 1.5, north17: 5.0, hBreak: 10.0, // 건축법 제61조 제1항(#175 C1, 2026-11-12 시행)
  side: 0.5, // 민법 제242조(#175 C19, 추정)
  bcr: 0.6, far: 2.0, // 2종일반주거 서울 가정값(#175 C18, 추정)
};
export const SKIN = 0.3; // 구조 선(바깥벽 중심)에서 겉면까지(추정, D-234 의 셈 값)
export const PARK = { w: 2.5, d: 5.0, n: 5 }; // 주차 칸 일반형(추정, 기억), 칸 수는 이 건물의 가정
export const B = { W: 12, D: 12 }; // 1~3층 구조 선 윤곽
export const BX = 1.5; // 건물 x 0 = 땅 x 1.5 (동·서 겉면 여유 1.2)
export const H = { f1: 3.9, f2: 3.3, f3: 2.8, f4: 2.8, parapet: 1.0, slab: 0.2 }; // 층높이(#148 4.02·3.35 를 줄임, 주택 2.8 은 추정)
export const HR = { f1: [3.6, 4.5], f2: [3.3, 3.9], f3: [2.8, 3.0], f4: [2.8, 3.0] }; // 층마다 허락하는 층높이(추정)
export const BEAM = 0.35; // 6 m 보 춤, #148 structure(): up05(6 / 18.5)
export const COL = 0.5, COL_CLEAR = 0.1, PART_T = 0.15, END_T = 0.2, C_SIDE = 0.1, WARD = 0.6; // #154 값
export const PART_OFF = 0.6, SPAN = [3.0, 10.0];
export const MIN = { 침실: 2.7, 거실: 3.6, 욕실: 1.5, 침실깊이: 3.3 };
export const CORE = { w: 2.8, d: 5.2 }; // 꺾인 계단(너비 1.2 둘 + 틈 0.4, 단 0.18 × 0.27, 참 1.2 둘) 추정
export const SIDE_PATH = 0.9; // 옆마당 통로 최소 폭(추정)

// 정북 일조로 생기는 겉면 북쪽 한계(땅 y)
export const northLimit = (top) => SITE.D - (top <= LAW.hBreak + 1e-9 ? LAW.north10 : LAW.north17);
// 주차 칸을 도로에 바로 대면 건물 남쪽 겉면은 PARK.d 뒤
export const southMin = PARK.d + SKIN; // 구조 선 y(땅)

const rng = (lo, hi) => (hi >= lo - 1e-9 ? [[r3(lo), r3(Math.max(lo, hi))]] : []);
const fmt = (u) => (u.length ? u.map(([a, b]) => (Math.abs(a - b) < 1e-6 ? `${r2(a)}` : `${r2(a)}~${r2(b)}`)).join(', ') : '빔');
export { fmt };

// ---------------- 자리 ① 벽면의 구간*(3층 남쪽 면 × 1층 가게 앞): 평면·입면·구조·기물 ----------------
// 변수(건물 x): P1·P2·P3 칸막이, W2 거실 창 가운데(폭 2.4), C1 가운데 기둥 줄(모든 층), D1 가게 문 가운데(폭 1.8),
// G 주차 칸 사이 통로 가운데(폭 2.5). 주차 칸은 땅 폭 15 안에 다섯(12.5)이라 통로 하나가 남는다.
const ray = (lo) => [[lo, BIG]];
const upto = (hi) => [[-BIG, hi]];
const apart = (d) => [[-BIG, -d], [d, BIG]];
export const WIN2 = 2.4, DOOR = 1.8, GAP = PARK.w;
export function wallFaceConfig() {
  const vars = {
    E0: { id: 'E0', label: '서 끝벽', dom: [[0, 0]] }, E4: { id: 'E4', label: '동 끝벽', dom: [[12, 12]] },
    P1: { id: 'P1', label: '칸막이1', dom: [[0, 12]] }, P2: { id: 'P2', label: '칸막이2', dom: [[0, 12]] }, P3: { id: 'P3', label: '칸막이3', dom: [[0, 12]] },
    W2: { id: 'W2', label: '거실 창', dom: [[0, 12]] },
    C1: { id: 'C1', label: '가운데 기둥 줄', dom: [[0, 12]] },
    D1: { id: 'D1', label: '가게 문', dom: [[0.9, 11.1]] },
    G: { id: 'G', label: '주차 통로', dom: [[GAP / 2 - BX, SITE.W - GAP / 2 - BX]] },
  };
  const rels = [
    { a: 'E0', b: 'P1', S: ray(MIN.침실), why: `침실1 폭 ≥ ${MIN.침실}`, layer: '평면–기물' },
    { a: 'P1', b: 'P2', S: ray(MIN.거실), why: `거실 폭 ≥ ${MIN.거실}`, layer: '평면' },
    { a: 'P2', b: 'P3', S: ray(MIN.침실), why: `침실2 폭 ≥ ${MIN.침실}`, layer: '평면–기물' },
    { a: 'P3', b: 'E4', S: ray(MIN.욕실), why: `욕실 폭 ≥ ${MIN.욕실}`, layer: '평면' },
    { a: 'P1', b: 'W2', S: ray(r3(PART_T / 2 + C_SIDE + WIN2 / 2)), why: '창 ↔ 칸막이 면 0.1', layer: '평면–입면' },
    { a: 'W2', b: 'P2', S: ray(r3(PART_T / 2 + C_SIDE + WIN2 / 2)), why: '창 ↔ 칸막이 면 0.1', layer: '평면–입면' },
    { a: 'W2', b: 'C1', S: apart(r3(WIN2 / 2 + COL / 2 + COL_CLEAR)), why: '창 ↔ 기둥 면 0.1', layer: '입면–구조' },
    { a: 'E0', b: 'C1', S: [SPAN], why: `기둥 간격 ${SPAN[0]}~${SPAN[1]}`, layer: '구조' },
    { a: 'C1', b: 'E4', S: [SPAN], why: `기둥 간격 ${SPAN[0]}~${SPAN[1]}`, layer: '구조' },
    ...['P1', 'P2', 'P3'].map((p) => ({ a: p, b: 'C1', S: [[-BIG, -PART_OFF], [0, 0], [PART_OFF, BIG]], why: `칸막이는 기둥 선 위 또는 ${PART_OFF} 이상`, layer: '평면–구조' })),
    { a: 'D1', b: 'C1', S: apart(r3(DOOR / 2 + COL / 2 + COL_CLEAR)), why: '문 ↔ 기둥 면 0.1', layer: '평면–구조(1층)' },
    { a: 'G', b: 'D1', S: [[-(GAP - DOOR) / 2, (GAP - DOOR) / 2]], why: '문은 통로 폭 안', layer: '평면–기물(1층)' },
  ];
  rels.forEach((r, i) => (r.id = `r${i + 1}`));
  return { vars, rels };
}
/** 차례대로 잠그며 남은 범위를 적는다. steps: [[변수, 값], ...] */
export function runOrder(cfg, steps) {
  const doms = Object.fromEntries(Object.values(cfg.vars).map((v) => [v.id, norm(v.dom)]));
  const first = propagate(cfg, doms);
  const out = [{ fix: null, D: first.D, empty: first.empty }];
  let D = first.D;
  for (const [id, val] of steps) {
    const next = { ...D, [id]: inter(D[id], [[val, val]]).length ? [[val, val]] : [] };
    const p = next[id].length ? propagate(cfg, next) : { D: next, empty: id };
    out.push({ fix: [id, val], D: p.D, empty: p.empty, rel: p.rel });
    D = p.D;
    if (p.empty) break;
  }
  return out;
}
export const WALL_ORDERS = {
  A: { name: '창 먼저', steps: [['W2', 5.4], ['P1', 3.3], ['P2', 7.5]] },
  B: { name: '주차·문 먼저', steps: [['G', 4.75], ['D1', 4.75], ['P1', 3.3], ['P2', 7.5]] },
  C: { name: '구조 먼저', steps: [['C1', 6.0], ['P1', 3.3], ['P2', 7.5]] },
};

// ---------------- 자리 ② 높이 10 m 선*(단면·매스·대지) ----------------
// 3층이 북쪽 끝(띄움 1.5)까지 가려면 3층의 가장 높은 곳(4층 바닥) ≤ 10. 난간은 투시형이라 높이에 넣지 않는다(추정).
export function heightLine() {
  const sumMin = (ks) => ks.reduce((s, k) => s + HR[k][0], 0);
  // 차례 A: 매스(3층 전체 깊이)를 먼저 정한다 → 층높이의 범위
  const A = {
    name: '매스 먼저(3층을 북쪽 1.5 m 선까지)',
    f1: rng(HR.f1[0], Math.min(HR.f1[1], LAW.hBreak - sumMin(['f2', 'f3']))),
    f2: rng(HR.f2[0], Math.min(HR.f2[1], LAW.hBreak - sumMin(['f1', 'f3']))),
    f3: rng(HR.f3[0], Math.min(HR.f3[1], LAW.hBreak - sumMin(['f1', 'f2']))),
  };
  A.afterF1 = { f1: 3.9, f2: rng(HR.f2[0], Math.min(HR.f2[1], LAW.hBreak - 3.9 - HR.f3[0])), f3: rng(HR.f3[0], Math.min(HR.f3[1], LAW.hBreak - 3.9 - HR.f2[0])) };
  // 차례 B: 단면을 먼저 정한다(가게 4.5, 사무 3.6 — 높은 가게를 바람) → 3층 윗부분이 10 m 를 넘어 매스가 비킨다
  const hB = { f1: 4.5, f2: 3.6, f3: 2.8 };
  const z4B = r3(hB.f1 + hB.f2 + hB.f3);
  const lossDepth = r3(LAW.north17 - LAW.north10);
  const B = {
    name: '단면 먼저(가게 4.5, 사무 3.6)', h: hB, z4: z4B, over: r3(z4B - LAW.hBreak),
    loseDepth: lossDepth, loseArea: r3(lossDepth * B_W()),
    // 갈래: 북쪽 3.5 m 띠만 천장을 10 m 아래로 낮춘다 → 그 띠의 안 높이
    stripClear: r3(LAW.hBreak - (hB.f1 + hB.f2) - H.slab),
  };
  return { A, B };
}
const B_W = () => B.W;

// ---------------- 자리 ③ 코어 자리*(평면·매스·대지·기물) ----------------
// 변수: ys = 건물 남쪽 구조 선(땅 y), y0 = 코어 남쪽 끝(건물 y). 코어는 동쪽 x 9.2~12, 침실2(깊이 3.6)와 욕실(2.4) 뒤.
// 관계: ys ≥ 주차 5.0 + 겉 0.3, ys + 12 + 0.3 ≤ 20 − 1.5(3층), 4층 북쪽 구조 선 = 20 − 5 − 0.3 = 14.7(땅) 이므로
//       4층 깊이 d4 = 14.7 − ys, y0 ≥ 3.6(침실2 깊이), y0 + 5.2 ≤ d4, y0 + 5.2 ≤ 12.
export const ROOM2_DEPTH = 3.6;
export function coreSpot() {
  const n4 = r3(northLimit(LAW.hBreak + 1) - SKIN); // 14.7
  const n3 = r3(northLimit(LAW.hBreak) - SKIN); // 18.2
  const ysR = rng(southMin, n3 - B.D); // [5.3, 6.2]
  const y0R = (ys, depth = ROOM2_DEPTH) => rng(depth, Math.min(n4 - ys, B.D) - CORE.d);
  const A = { name: '매스 먼저(앞마당을 가장 넓게, ys 6.2)', ys: ysR[0][1], y0: y0R(ysR[0][1]) };
  A.short = r3(ROOM2_DEPTH - (n4 - ysR[0][1] - CORE.d)); // 모자란 길이
  const C = { name: '주차 먼저(ys 를 주차 칸 바로 뒤 5.3)', ys: ysR[0][0], y0: y0R(ysR[0][0]) };
  // 차례 B: 코어를 북쪽 벽에 붙인다(흔한 자리, y0 = 6.8) → 4층이 코어를 품으려면 ys ≤ 14.7 − 12
  const y0B = B.D - CORE.d;
  const Bo = { name: '코어 먼저(북쪽 벽에 붙임, y0 6.8)', y0: y0B, ys: rng(southMin, Math.min(n3 - B.D, n4 - (y0B + CORE.d))) };
  Bo.front = r3(n4 - (y0B + CORE.d) - SKIN); // 그때 남는 앞마당 깊이(겉면까지)
  // 갈래(막지 않는다): A 가 비었을 때
  const branches = [
    { id: 'a', text: '매스를 남쪽으로 0.3 옮긴다(ys 5.9)', y0: y0R(5.9), cost: '앞마당 5.6 (주차 5.0 은 남음)' },
    { id: 'b', text: `침실2 깊이를 ${ROOM2_DEPTH} → ${MIN.침실깊이}`, y0: y0R(ysR[0][1], MIN.침실깊이), cost: '침실2 바닥 0.81㎡ 줄어듦' },
    { id: 'c', text: '4층을 주인 집 안 계단으로 잇고 공용 코어는 3층에서 멈춘다', y0: rng(ROOM2_DEPTH, B.D - CORE.d), cost: '4층은 임대할 수 없음, 안 계단 자리 3.0 × 1.0 필요(추정)' },
    { id: 'd', text: '코어를 곧은 계단(1.2 × 7.1)으로 욕실 뒤에', y0: rng(2.4, n4 - ysR[0][1] - 7.1), cost: '욕실 깊이 2.4 뒤라도 7.1 이 4층 깊이 8.5 에 안 들어감' },
  ];
  return { n3, n4, ysR, A, B: Bo, C, branches };
}

// ---------------- 자리 ④ 창가*(기물·평면·입면·구조): 3층 침실1 ----------------
export function windowSide(P1 = 3.3) {
  // 차례 A: 장 먼저(서쪽 벽, 깊이 0.6) → 창(폭 1.2) 가운데 범위
  const w = 1.2;
  const A = { name: '장 먼저(서쪽 벽)', w, win: rng(END_T / 2 + WARD + C_SIDE + w / 2, P1 - PART_T / 2 - C_SIDE - w / 2) };
  A.col = '모서리 기둥 x 0 그대로(창과 0.95 이상 떨어짐)';
  // 차례 B: 창 먼저(모서리를 연다, 폭 1.5, 창 끝 = 바깥 모서리) → 장은 동쪽, 모서리 기둥은 안으로
  const wb = 1.5, xb = r3(-END_T / 2 + wb / 2);
  const Bo = {
    name: '창 먼저(모서리 창 1.5)', w: wb, x: xb,
    wardrobe: rng(xb + wb / 2 + C_SIDE, P1 - PART_T / 2 - WARD), // 장 서쪽 끝이 놓일 수 있는 곳
    col: rng(xb + wb / 2 + COL / 2 + COL_CLEAR, 2.0), // 모서리 기둥(내밈 한계 2.0, #154 CANTI)
  };
  Bo.wardrobeFixed = r3(P1 - PART_T / 2 - WARD); // 장은 칸막이에 붙는다 → 한 점
  return { A, B: Bo };
}

// ---------------- 다 지은 건물(최종안) ----------------
// 갈래 ③a(매스를 0.3 남쪽), ① 창 먼저의 해(C1 7.5 = 칸막이2 선), ② 층높이 3.9/3.3/2.8/2.8 를 고른 안.
export const FINAL = {
  ys: 5.9, d4: 8.8,
  gridX: [0, 7.5, 12], gridY: [0, 8.8, 12],
  parts: { P1: 3.3, P2: 7.5, P3: 10.2 },
  core: { x: [9.2, 12], y: [3.6, 3.6 + CORE.d] },
  gap: 4.75, // 주차 통로 가운데(건물 x) → 땅 x 6.25 (칸 2.5 의 배수 자리)
  z: [0, 3.9, 7.2, 10.0, 12.8], top: 13.8,
  // 남쪽 면 창(건물 x, 층 바닥에서 창대·머리)
  windows: [
    { id: 'W1-a', floor: 1, x: [0.6, 3.4], sill: 0.0, head: 2.7, name: '가게 진열창' },
    { id: 'W1-d', floor: 1, x: [3.85, 5.65], sill: 0.0, head: 2.4, name: '가게 문' },
    { id: 'W1-b', floor: 1, x: [7.85, 11.4], sill: 0.0, head: 2.7, name: '가게 진열창' },
    { id: 'W2-a', floor: 2, x: [0.9, 2.9], sill: 0.9, head: 2.4, name: '사무 창' },
    { id: 'W2-b', floor: 2, x: [4.4, 6.4], sill: 0.9, head: 2.4, name: '사무 창' },
    { id: 'W2-c', floor: 2, x: [8.75, 10.75], sill: 0.9, head: 2.4, name: '사무 창' },
    { id: 'W3-1', floor: 3, x: [1.3, 2.5], sill: 0.9, head: 2.4, name: '침실1 창' },
    { id: 'W3-2', floor: 3, x: [4.2, 6.6], sill: 0.3, head: 2.4, name: '거실 창' },
    { id: 'W3-3', floor: 3, x: [8.4, 9.6], sill: 0.9, head: 2.4, name: '침실2 창' },
    { id: 'W3-4', floor: 3, x: [10.8, 11.4], sill: 1.5, head: 2.4, name: '욕실 창' },
    { id: 'W4-a', floor: 4, x: [1.0, 3.0], sill: 0.9, head: 2.4, name: '가족실 창' },
    { id: 'W4-b', floor: 4, x: [4.4, 6.4], sill: 0.9, head: 2.4, name: '가족실 창' },
    { id: 'W4-c', floor: 4, x: [8.6, 10.6], sill: 0.9, head: 2.4, name: '침실3 창' },
  ],
};
FINAL.windows.forEach((w) => { w.z = [r3(FINAL.z[w.floor - 1] + w.sill), r3(FINAL.z[w.floor - 1] + w.head)]; });

/** 최종안이 지키는지 본다(모두 참이어야 한다). */
export function finalChecks() {
  const F = FINAL, c = [];
  const ck = (name, pass, got) => c.push({ name, pass: !!pass, got });
  const areaFoot = B.W * B.D;
  ck('건폐율 ≤ 60%', areaFoot / (SITE.W * SITE.D) <= LAW.bcr, `${r2((areaFoot / 300) * 100)}%`);
  const gfa = areaFoot * 3 + B.W * F.d4;
  ck('용적률 ≤ 200%', gfa / 300 <= LAW.far, `${r2(gfa)}㎡ = ${r2((gfa / 300) * 100)}%`);
  ck('3층 최고 높이 ≤ 10 m', F.z[3] <= LAW.hBreak + 1e-9, `${F.z[3]}`);
  ck('3층 북쪽 겉면 ≤ 18.5', F.ys + B.D + SKIN <= northLimit(10) + 1e-9, `${r3(F.ys + B.D + SKIN)}`);
  ck('4층 북쪽 겉면 ≤ 15.0', F.ys + F.d4 + SKIN <= northLimit(11) + 1e-9, `${r3(F.ys + F.d4 + SKIN)}`);
  ck('앞마당 ≥ 주차 5.0', F.ys - SKIN >= PARK.d - 1e-9, `${r3(F.ys - SKIN)}`);
  ck('코어가 4층 안', F.core.y[1] <= F.d4 + 1e-9, `${r3(F.core.y[1])} ≤ ${F.d4}`);
  ck('코어가 침실2 뒤', F.core.y[0] >= ROOM2_DEPTH - 1e-9, `${F.core.y[0]}`);
  ck('옆마당 ≥ 통로 0.9', BX - SKIN >= SIDE_PATH, `${r3(BX - SKIN)}`);
  for (let i = 1; i < F.gridX.length; i++) { const s = F.gridX[i] - F.gridX[i - 1]; ck(`x 기둥 간격 ${s} ∈ [3, 10]`, s >= 3 && s <= 10, s); }
  for (let i = 1; i < F.gridY.length; i++) { const s = r3(F.gridY[i] - F.gridY[i - 1]); ck(`y 기둥 간격 ${s} ∈ [3, 10]`, s >= 3 && s <= 10, s); }
  // 창과 기둥(모든 층 같은 기둥 줄)
  for (const w of F.windows) for (const g of F.gridX) {
    const gap = Math.max(w.x[0] - (g + COL / 2), (g - COL / 2) - w.x[1]);
    const inside = (g === 0 || g === 12) ? true : gap >= COL_CLEAR - 1e-9; // 끝 기둥은 창이 안쪽에 있으면 됨
    if (g === 0) ck(`${w.id} ↔ 기둥 ${g}`, w.x[0] >= COL / 2 + COL_CLEAR - 1e-9, r3(w.x[0] - COL / 2));
    else if (g === 12) ck(`${w.id} ↔ 기둥 ${g}`, w.x[1] <= 12 - COL / 2 - COL_CLEAR + 1e-9, r3(12 - COL / 2 - w.x[1]));
    else ck(`${w.id} ↔ 기둥 ${g}`, inside, r3(gap));
  }
  // 창 머리 ≤ 층높이 − 보 춤
  for (const w of F.windows) { const h = F.z[w.floor] - F.z[w.floor - 1]; ck(`${w.id} 머리 ≤ 층높이 − 보`, w.head <= h - BEAM + 1e-9, `${w.head} ≤ ${r3(h - BEAM)}`); }
  // 3층 창과 칸막이(여유 0.1)
  const P = [0, F.parts.P1, F.parts.P2, F.parts.P3, 12];
  for (const w of F.windows.filter((q) => q.floor === 3)) {
    const k = P.findIndex((p, i) => i < 4 && w.x[0] >= p && w.x[1] <= P[i + 1]);
    ck(`${w.id} 가 한 방 안, 칸막이 면 + 0.1`, k >= 0 && w.x[0] - P[k] - (k ? PART_T / 2 : END_T / 2) >= C_SIDE - 1e-9 && P[k + 1] - (k + 1 < 4 ? PART_T / 2 : END_T / 2) - w.x[1] >= C_SIDE - 1e-9, k);
  }
  // 문이 통로 안, 칸막이2 가 기둥 선 위
  const door = F.windows.find((w) => w.id === 'W1-d');
  ck('가게 문이 주차 통로 안', door.x[0] >= F.gap - GAP / 2 - 1e-9 && door.x[1] <= F.gap + GAP / 2 + 1e-9, `${door.x} ⊂ ${[F.gap - GAP / 2, F.gap + GAP / 2]}`);
  ck('칸막이2 가 기둥 줄 7.5 위', F.parts.P2 === F.gridX[1], F.parts.P2);
  return c;
}

// ---------------- 요구 그래프(ADR-0057 꼴) ----------------
export const NODES = [
  { id: 'road', name: '길', at: [1, 0.6] },
  { id: 'park', name: '주차 5', at: [4, 0.6] },
  { id: 'shop', name: '가게', at: [1, 2.6] },
  { id: 'seat', name: '앉는 자리', at: [4, 1.6] },
  { id: 'office', name: '사무', at: [1, 4.6] },
  { id: 'stair', name: '공용 계단', at: [4, 4.6] },
  { id: 'hall', name: '집 현관', at: [7, 2.6] },
  { id: 'live', name: '거실', at: [7, 4.6] },
  { id: 'bed', name: '침실 셋', at: [10, 4.6] },
  { id: 'bath', name: '욕실', at: [11.2, 3.2] },
  { id: 'out', name: '집 옥외', at: [7, 6.6] },
  { id: 'sun', name: '남쪽 볕', at: [10, 6.6] },
];
export const EDGES = [
  { a: 'road', b: 'shop', kind: '필수', text: '길에 면함' },
  { a: 'road', b: 'park', kind: '필수', text: '길에서 바로' },
  { a: 'shop', b: 'seat', kind: '바람', text: '가게 앞', t: 0.75 },
  { a: 'road', b: 'stair', kind: '필수', text: '옆마당으로', t: 0.75 },
  { a: 'stair', b: 'office', kind: '필수', text: '' },
  { a: 'stair', b: 'hall', kind: '필수', text: '' },
  { a: 'shop', b: 'hall', kind: '금지', text: '흐름 분리' },
  { a: 'hall', b: 'live', kind: '필수', text: '' },
  { a: 'live', b: 'bed', kind: '필수', text: '' },
  { a: 'bed', b: 'bath', kind: '필수', text: '' },
  { a: 'live', b: 'out', kind: '바람', text: '가까이' },
  { a: 'live', b: 'sun', kind: '바람', text: '창가' },
  { a: 'bed', b: 'sun', kind: '바람', text: '창가' },
  { a: 'out', b: 'sun', kind: '바람', text: '볕' },
  { a: 'bath', b: 'sun', kind: '금지', text: '시선' },
];
