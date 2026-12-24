#!/usr/bin/env node
// #121 주차 깊이 조사 v0: 종류·배치 형식·램프·회전 궤적·지하 기둥 간격.
// #114 의 한 동(85㎡ 홀형, 조각 둘, 15층, 60세대)과 68 × 62 m 대지를 이어 쓴다.
// 회전 궤적은 자전거 모형(앞축 가운데를 길잡이 선에 태우고 뒤축을 끌려오게 하는 추적선, tractrix)으로 계산하고,
// 차체·바퀴가 차로 밖 장애물(벽·기둥·연석·주차된 차)에 닿는지 볼록 다각형 검사로 본다.
// 엔진 코드가 아니다(0단계). 숫자의 출처는 data.json 주장 번호.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dims } from '../2026-12-22-stairhall-slab-type-card/slab.mjs';
import { CASES } from '../2026-12-22-stairhall-slab-type-card/cases.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;
const checks = [];
const check = (name, pass, got) => checks.push({ name, pass: !!pass, got });

// ---- 0. 법규 팩·모듈 값 (ADR-0058) ----
const LAW = {
  stall: { 일반형: [2.5, 5.0], 장애인: [3.3, 5.0], 평행: [2.0, 6.0], 이륜: [1.0, 2.3] }, // #114 C31·C32 (주차장법 시행규칙 제3조)
  aisle: { 평행: 3.3, 직각: 6.0, 60: 4.5, 45: 3.5, 교차: 3.5 }, // C1 (제6조 제1항 제3호 나목, 출입구 2개 이상 값)
  aisle1: { 평행: 5.0, 직각: 6.0, 60: 5.5, 45: 5.0, 교차: 5.0 }, // C1 (출입구 1개 값)
  rampW: { 직선1: 3.3, 직선2: 6.0, 곡선1: 3.6, 곡선2: 6.5 }, // C4
  rampSlope: { 직선: 0.17, 곡선: 0.14, 도로3m직선: 0.085, 도로3m곡선: 0.07 }, // C5·C6
  innerR: { 기본: 6.0, 소규모: 5.0 }, // C3
  clearH: 2.3, // C2
  clearHDelivery: 2.7, // C12 (2차자료)
  gate: { 기본: 3.5, 대수50: 5.5 }, // C7
  perUnit: 1.0, // #114 C39
};
const EST = {
  transLen: 3.6, transRatio: 0.5, // 완화구간 길이·경사 비(별표 1 을 읽지 못해 어림, C10)
  rampDesign: 0.14, // 설계 경사: 법 한도 17% 보다 낮춘 값(C9 의 권고 13~14%)
  slabBeam: 0.6, // 지하 1층 천장 구조 두께(어림)
  clearance: 0.15, // 승용차 최저 지상고(어림)
  col: 0.6, // 지하 기둥 한 변(어림)
  margin: 0.3, // 회전 궤적 설계 여유(어림)
  canopy: 3.0, // 램프 지붕 높이(어림)
};
// 설계기준자동차: 도로의 구조·시설 기준에 관한 규칙 제5조 표(C13). 윤거(바퀴 중심 간격) t 는 표에 없어 어림.
const VEH = {
  승용: { len: 4.7, w: 1.7, wb: 2.7, fo: 0.8, ro: 1.2, R: 6.0, t: 1.45 },
  소형: { len: 6.0, w: 2.0, wb: 3.7, fo: 1.0, ro: 1.3, R: 7.0, t: 1.7 },
  대형: { len: 13.0, w: 2.5, wb: 6.5, fo: 2.5, ro: 4.0, R: 12.0, t: 2.1 },
};
for (const [k, v] of Object.entries(VEH)) check(`${k}: 앞내민 + 축간 + 뒷내민 = 길이`, Math.abs(v.fo + v.wb + v.ro - v.len) < 1e-9, r2(v.fo + v.wb + v.ro));
// 정상 회전(가장 작게 돌 때)의 반지름들. 최소회전반지름은 바깥 앞바퀴 중심의 반지름으로 읽었다(C14).
const steady = (v, Rg) => { // Rg: 앞축 가운데 반지름(없으면 최소)
  const RrMin = Math.sqrt(v.R ** 2 - v.wb ** 2) - v.t / 2; // 뒤축 가운데
  const Rr = Rg ? Math.sqrt(Rg ** 2 - v.wb ** 2) : RrMin;
  return {
    Rr: r2(Rr), Rf: r2(Math.hypot(Rr, v.wb)),
    innerRearWheel: r2(Rr - v.t / 2), innerBody: r2(Rr - v.w / 2),
    outerFrontWheel: r2(Math.hypot(Rr + v.t / 2, v.wb)), outerCorner: r2(Math.hypot(Rr + v.w / 2, v.wb + v.fo)),
    sweep: r2(Math.hypot(Rr + v.w / 2, v.wb + v.fo) - (Rr - v.w / 2)), steerMax: Math.atan(v.wb / RrMin),
  };
};
const STEADY = Object.fromEntries(Object.entries(VEH).map(([k, v]) => [k, steady(v)]));

// ---- 1. 기하 도우미 ----
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2));
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: at.map(r2), text: t, size: 's', ...o });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [a.map(r2), b.map(r2)], offset, ...(t ? { text: t } : {}) });
const mv = (dx, dy) => (s) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (s.points) o.points = s.points.map(m);
  if (s.at) o.at = m(s.at);
  if (s.labelAt) o.labelAt = m(s.labelAt);
  if (s.textAt) o.textAt = m(s.textAt);
  return o;
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const segDist = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot2(sub(p, a), ab) / (dot2(ab, ab) || 1))); return Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1]); };
const segX = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
const edges = (P) => P.map((p, i) => [p, P[(i + 1) % P.length]]);
// 두 다각형 사이 거리(겹치면 0)
const polyDist = (A, B) => {
  if (A.some((p) => inside(p, B)) || B.some((p) => inside(p, A))) return 0;
  for (const [a, b] of edges(A)) for (const [c, d] of edges(B)) if (segX(a, b, c, d)) return 0;
  let m = Infinity;
  for (const p of A) for (const [c, d] of edges(B)) m = Math.min(m, segDist(p, c, d));
  for (const p of B) for (const [a, b] of edges(A)) m = Math.min(m, segDist(p, a, b));
  return m;
};
const arcPts = (c, R, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)]; });

// ---- 2. 회전 궤적: 길잡이 선(앞축 가운데) + 추적선 ----
// 길잡이: 시작점 S, 처음 방향 h0(라디안), 직선 a → 반지름 Rg 원호(dir +1 왼쪽, -1 오른쪽, 각 phi) → 직선 b
function guide(S, h0, a, Rg, dir, phi, b, step = 0.1) {
  const P = [];
  let [x, y] = S, h = h0;
  for (let s = 0; s < a; s += step) P.push([x + s * Math.cos(h), y + s * Math.sin(h)]);
  x += a * Math.cos(h); y += a * Math.sin(h);
  const cx = x - dir * Rg * Math.sin(h), cy = y + dir * Rg * Math.cos(h);
  const n = Math.ceil((Rg * phi) / step);
  for (let i = 0; i < n; i++) { const t = h + dir * (phi * i) / n; P.push([cx + dir * Rg * Math.sin(t), cy - dir * Rg * Math.cos(t)]); }
  h += dir * phi; x = cx + dir * Rg * Math.sin(h); y = cy - dir * Rg * Math.cos(h);
  for (let s = 0; s <= b; s += step) P.push([x + s * Math.cos(h), y + s * Math.sin(h)]);
  return P;
}
function track(v, G, h0) {
  let rear = [G[0][0] - v.wb * Math.cos(h0), G[0][1] - v.wb * Math.sin(h0)];
  const out = [];
  let steerMax = 0;
  for (let i = 0; i < G.length; i++) {
    const f = G[i];
    const d = sub(f, rear), L = Math.hypot(...d);
    rear = [f[0] - (v.wb * d[0]) / L, f[1] - (v.wb * d[1]) / L];
    const h = Math.atan2(f[1] - rear[1], f[0] - rear[0]);
    if (i > 0) { const m = sub(f, G[i - 1]); let dl = Math.atan2(m[1], m[0]) - h; dl = Math.atan2(Math.sin(dl), Math.cos(dl)); steerMax = Math.max(steerMax, Math.abs(dl)); }
    const u = [Math.cos(h), Math.sin(h)], n = [-u[1], u[0]];
    const at = (lon, lat) => [rear[0] + u[0] * lon + n[0] * lat, rear[1] + u[1] * lon + n[1] * lat];
    const body = [at(v.wb + v.fo, v.w / 2), at(-v.ro, v.w / 2), at(-v.ro, -v.w / 2), at(v.wb + v.fo, -v.w / 2)];
    const wheels = { fl: at(v.wb, v.t / 2), fr: at(v.wb, -v.t / 2), rl: at(0, v.t / 2), rr: at(0, -v.t / 2) };
    out.push({ f, rear, h, body, wheels });
  }
  return { states: out, steerMax };
}
// 한 경우를 검사: 장애물마다 가장 가까운 거리
const bb = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
const bbGap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
function sweep(v, G, h0, obstacles, cutoff = -Infinity) {
  const { states, steerMax } = track(v, G, h0);
  let min = Infinity, hit = null;
  for (const o of obstacles) o.bb = o.bb || bb(o.P);
  for (let i = 0; i < states.length && min > cutoff; i++) { const B = states[i].body, bbB = bb(B); for (const o of obstacles) { if (bbGap(bbB, o.bb) >= min) continue; const d = polyDist(B, o.P); if (d < min) { min = d; hit = o.name; } } }
  return { states, steerMax, min: r2(min), hit, steerOk: steerMax <= Math.atan(v.wb / (Math.sqrt(v.R ** 2 - v.wb ** 2) - v.t / 2)) + 1e-3 };
}
// 궤적 그림: 바깥 앞 모서리와 안쪽 뒷바퀴(돌아가는 쪽에 따라), 차체 몇 개
function sweepShapes(res, dir, every = 30) {
  const S = [];
  const outer = res.states.map((s) => (dir < 0 ? s.body[0] : s.body[3])); // 오른쪽으로 돌면 왼쪽 앞 모서리가 바깥
  const innerW = res.states.map((s) => (dir < 0 ? s.wheels.rr : s.wheels.rl));
  const outerB = res.states.map((s) => (dir < 0 ? s.body[1] : s.body[2]));
  const innerB = res.states.map((s) => (dir < 0 ? s.body[2] : s.body[1]));
  // 쓸린 띠(바깥 앞 모서리 궤적 + 안쪽 차체 궤적)를 옅게
  const thin = (A) => A.filter((_, i) => i % 6 === 0 || i === A.length - 1);
  S.push(poly([...thin(outer), ...thin(innerB).reverse()], 'zone'));
  for (let i = 0; i < res.states.length; i += every) S.push(poly(res.states[i].body, 'ghost'));
  S.push(poly(res.states[res.states.length - 1].body, 'mass'));
  S.push(line(thin(outer), 'accent'));
  S.push(line(thin(innerW), 'accent'));
  S.push(line(thin(res.states.map((s) => s.f)), 'axis'));
  void outerB;
  return S;
}

// ---- 3. 대지와 동 (#114 를 이어 쓴다) ----
const hall = CASES.find((c) => c.id === 'hall85');
const g = dims(hall);
const { W, s, D, yb } = g;
const FW = W + s / 2;
const N_SEG = 2, units = N_SEG * 2 * g.floors;
const SITE = { w: 68, h: 62 };
const BX = 6, BY = 26, BL = N_SEG * g.pitch;
const E = [0, 1].map((k) => BX + k * g.pitch + W + s / 2); // 코어 출입구 x
const EY = BY + D;
const CORE = [0, 1].map((k) => rect(BX + k * g.pitch + W, BY + yb, BX + k * g.pitch + W + s, BY + D));
const RD = { walk: [41.5, 43.0], car: [43.0, 49.0] };
const RAMP = { x0: 61.8, x1: 67.8, wall: 0.2, top: 43.0 }; // 2차로 직선 램프 너비 6.0 (C4, 50대 이상 C8)

// ---- 4. 램프 종단 ----
const H1 = LAW.clearHDelivery + EST.slabBeam; // 지하 1층 층높이 3.3
const tSlope = EST.rampDesign * EST.transRatio;
const mainLen = (H1 - 2 * EST.transLen * tSlope) / EST.rampDesign;
const rampLen = 2 * EST.transLen + mainLen;
const RAMP_FOOT = RAMP.top - rampLen;
const profile = [[0, 0], [EST.transLen, -EST.transLen * tSlope], [EST.transLen + mainLen, -EST.transLen * tSlope - mainLen * EST.rampDesign], [rampLen, -H1]];
const lenAt17 = (H1 - 2 * EST.transLen * LAW.rampSlope.직선 * EST.transRatio) / LAW.rampSlope.직선 + 2 * EST.transLen;
check(`램프가 지하 1층(−${r2(H1)})에 닿는다: 종단 끝 높이 = −${r2(H1)}`, Math.abs(profile[3][1] + H1) < 1e-9, r2(profile[3][1]));
check('직선부 설계 경사 ≤ 17% (C5)', EST.rampDesign <= LAW.rampSlope.직선, EST.rampDesign);
check('도로에 접한 3 m 안 경사 ≤ 8.5% (C6)', tSlope <= LAW.rampSlope.도로3m직선 && EST.transLen >= 3.0, tSlope);
check('램프가 대지 안에 들어간다(발이 대지 남쪽 경계 안)', RAMP_FOOT > 2.0, r2(RAMP_FOOT));
// 꺾임에서 앞내민이 바닥을 긁는가(작은 각 근사: 내민 길이 × 경사 변화)
const scrape = (dg) => r2(VEH.승용.fo * dg);
check(`완화구간이 있으면 꺾임마다 앞내민 처짐 < 최저 지상고 ${EST.clearance}`, scrape(EST.rampDesign - tSlope) < EST.clearance, scrape(EST.rampDesign - tSlope));
const noTransScrape = scrape(LAW.rampSlope.직선);
// 머리 위 여유: 램프 지붕(+3.0)과 지하 1층 천장(−0.6) 아래
const ceilB1 = -H1 + LAW.clearHDelivery;
check(`램프 발(높이 −${r2(H1)})에서 지하 천장 아래 ${LAW.clearHDelivery} 가 남는다`, ceilB1 - -H1 >= LAW.clearHDelivery - 1e-9, r2(ceilB1 + H1));

// ---- 5. 지하 1층 평면 ----
const BAY = g.pitch / 3; // 동 간격의 1/3 = 8.25
const COLX = Array.from({ length: 7 }, (_, k) => BX + k * BAY); // 6 … 55.53
const ROWS = [ // [이름, y0, y1, 기둥 y(차로 쪽 앞)]
  ['A남', 2.6, 7.6, 7.3], ['A북', 13.6, 18.6, 13.9], ['B남', 18.6, 23.6, 23.3], ['B북', 29.6, 34.6, 29.9],
];
const AISLE = { A: [7.6, 13.6], B: [23.6, 29.6] };
const B1 = { x0: 6.0, x1: RAMP.x1, y0: 2.3, y1: 34.9 };
const XA_W = [B1.x0, COLX[1] - EST.col / 2]; // 서쪽 가로 차로
const XA_E = [COLX[6] + EST.col / 2, RAMP.x0 - RAMP.wall]; // 동쪽 가로 차로
const stallsB1 = [];
const colsB1 = [];
for (const [name, y0, y1, cy] of ROWS) {
  for (let k = 1; k < 6; k++) {
    const x0 = COLX[k] + EST.col / 2, x1 = COLX[k + 1] - EST.col / 2;
    const coreHit = CORE.find((C) => name === 'B북' && C[0][0] < x1 && C[1][0] > x0);
    const ec = E.find((ex) => ex > x0 && ex < x1);
    if (coreHit) continue; // 코어가 내려와 구획을 지운다
    if (name === 'B남' && ec !== undefined) { // 코어 맞은편: 장애인 구획 하나 + 이륜 구획 둘
      const [wd] = LAW.stall.장애인;
      stallsB1.push({ type: '장애인', row: name, P: rect(ec - wd / 2, y0, ec + wd / 2, y1) });
      stallsB1.push({ type: '이륜', row: name, P: rect(x0, y1 - LAW.stall.이륜[1], x0 + LAW.stall.이륜[0], y1) });
      stallsB1.push({ type: '이륜', row: name, P: rect(x1 - LAW.stall.이륜[0], y1 - LAW.stall.이륜[1], x1, y1) });
      continue;
    }
    for (let i = 0; i < 3; i++) stallsB1.push({ type: '일반형', row: name, P: rect(x0 + i * 2.5, y0, x0 + (i + 1) * 2.5, y1) });
  }
  for (let k = 1; k <= 6; k++) colsB1.push({ name: `기둥 ${name}${k}`, P: rect(COLX[k] - EST.col / 2, cy - EST.col / 2, COLX[k] + EST.col / 2, cy + EST.col / 2) });
}
const carsB1 = stallsB1.filter((x) => x.type !== '이륜');
const nB1 = carsB1.length, nB1acc = stallsB1.filter((x) => x.type === '장애인').length;
// 지상 주차 줄(#114 와 같은 자리, 하역 칸을 옮긴 뒤 다시 센다)
const surf = [];
{
  const [w] = LAW.stall.일반형, [wd] = LAW.stall.장애인, Y = [49.0, 54.0];
  const fill = (x0, x1, fromRight) => { const n = Math.floor((x1 - x0) / w + 1e-9); const st = fromRight ? x1 - n * w : x0; for (let i = 0; i < n; i++) surf.push({ type: '일반형', P: rect(st + i * w, Y[0], st + (i + 1) * w, Y[1]) }); };
  fill(3, E[0] - wd / 2, true);
  surf.push({ type: '장애인', P: rect(E[0] - wd / 2, Y[0], E[0] + wd / 2, Y[1]) });
  fill(E[0] + wd / 2, E[1] - wd / 2, false);
  surf.push({ type: '장애인', P: rect(E[1] - wd / 2, Y[0], E[1] + wd / 2, Y[1]) });
  fill(E[1] + wd / 2, 60, false);
}
const need = Math.ceil(units * LAW.perUnit);
check(`법정 ${need}대 ≤ 지하 ${nB1} + 지상 ${surf.length}`, need <= nB1 + surf.length, nB1 + surf.length);
check('지하 대수 ≥ 50 이면 램프는 2차로 6.0 이상(C8)', nB1 < 50 || RAMP.x1 - RAMP.x0 >= LAW.rampW.직선2, r2(RAMP.x1 - RAMP.x0));
check('지하 기둥 사이 맑은 폭 ≥ 일반형 3대(7.5)', BAY - EST.col >= 3 * LAW.stall.일반형[0], r2(BAY - EST.col));
check('지하 구획 앞 차로 폭 = 6.0 이상(C1)', AISLE.A[1] - AISLE.A[0] >= LAW.aisle.직각 && AISLE.B[1] - AISLE.B[0] >= LAW.aisle.직각, AISLE.A[1] - AISLE.A[0]);
check('코어 남쪽 면이 차로 B 북쪽 변에 붙는다(코어 문이 차로로 열린다)', Math.abs(CORE[0][0][1] - AISLE.B[1]) < 1e-9, CORE[0][0][1]);
let stallClash = 0;
for (const st of stallsB1) for (const c of colsB1) if (polyDist(st.P, c.P) === 0 && polyDist(rect(st.P[0][0] + 0.01, st.P[0][1] + 0.01, st.P[2][0] - 0.01, st.P[2][1] - 0.01), c.P) === 0) stallClash++;
check('지하 구획과 기둥이 겹치지 않는다', stallClash === 0, stallClash);

// 위층 벽과 기둥 줄 맞춤(질문 3)
const wallX = [];
for (let k = 0; k < N_SEG; k++) for (const x of [0, 4.15, 8.67, W, W + s, 2 * FW - 8.67, 2 * FW - 4.15, FW, W + 2.6]) wallX.push(r2(BX + k * g.pitch + x));
wallX.push(r2(BX + BL));
const uniq = [...new Set(wallX)].sort((a, b) => a - b);
const offsetTo = (cols) => uniq.map((x) => r2(Math.min(...cols.map((c) => Math.abs(c - x)))));
const COLX81 = Array.from({ length: 7 }, (_, k) => BX + k * 8.1);
const onGrid = (cols) => uniq.filter((x, i) => offsetTo(cols)[i] <= EST.col / 2).length;
const alignA = onGrid(COLX81), alignB = onGrid(COLX);
check('동 간격 1/3 격자에서 조각 경계벽(동 양 끝·조각 사이)이 모두 기둥 줄에 선다', [BX, BX + g.pitch, BX + BL].every((x) => COLX.some((c) => Math.abs(c - x) < 1e-6)), [BX, BX + g.pitch, BX + BL].map(r2));

// 보행 길: 가장 먼 구획 → 코어 문 (차로 가운데를 따라 걷는다)
const doorPt = E.map((x) => [x, AISLE.B[1] - 0.1]);
const walkLen = (st) => {
  const cx = (st.P[0][0] + st.P[1][0]) / 2, isA = st.row.startsWith('A');
  const ay = isA ? (AISLE.A[0] + AISLE.A[1]) / 2 : (AISLE.B[0] + AISLE.B[1]) / 2;
  const sy = st.row.endsWith('남') ? st.P[2][1] : st.P[0][1];
  let best = Infinity, route = null;
  for (const d of doorPt) {
    if (!isA) { const L = Math.abs(sy - ay) + Math.abs(cx - d[0]) + Math.abs(ay - d[1]); if (L < best) { best = L; route = [[cx, sy], [cx, ay], [d[0], ay], d]; } continue; }
    for (const xa of [(XA_W[0] + XA_W[1]) / 2, (XA_E[0] + XA_E[1]) / 2]) {
      const by = (AISLE.B[0] + AISLE.B[1]) / 2;
      const L = Math.abs(sy - ay) + Math.abs(cx - xa) + Math.abs(ay - by) + Math.abs(xa - d[0]) + Math.abs(by - d[1]);
      if (L < best) { best = L; route = [[cx, sy], [cx, ay], [xa, ay], [xa, by], [d[0], by], d]; }
    }
  }
  return { L: r2(best), route };
};
const walks = carsB1.map((st) => ({ st, ...walkLen(st) }));
const far = walks.reduce((a, b) => (b.L > a.L ? b : a));
// 보행 길이 벽·기둥·다른 구획을 뚫지 않는지(구획에서 차로로 나오는 첫 마디는 빼고) 0.25 간격으로 본다
const walkBlocked = (() => {
  const pts = [];
  for (let i = 1; i < far.route.length - 1; i++) { const [a, b] = [far.route[i], far.route[i + 1]]; const n = Math.ceil(Math.hypot(...sub(b, a)) / 0.25); for (let k = 0; k <= n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  const obs = [...colsB1.map((c) => c.P), ...stallsB1.map((x) => x.P), ...CORE];
  return pts.filter((p) => obs.some((P) => inside(p, P))).length;
})();
check(`가장 먼 구획에서 코어 문까지 걷는 길이 막히지 않는다(${far.L} m)`, walkBlocked === 0, walkBlocked);

// ---- 6. 회전 궤적 네 경우 + 램프 입구 ----
const CASE = {};
// (a) 승용: 6.0 차로에서 앞으로 직각 주차(한 번에). 지역 좌표: 차로 y 0..A, 목표 구획 x 0..2.5 (북쪽 줄)
function stallCase(A) {
  const obs = [
    { name: '왼쪽 주차된 차', P: rect(-2.5 + 0.4, A + 0.15, -0.4, A + 4.85) },
    { name: '오른쪽 주차된 차', P: rect(2.5 + 0.4, A + 0.15, 5.0 - 0.4, A + 4.85) },
    { name: '맞은편 주차된 차', P: rect(-20, -4.85, 12, -0.15) },
  ];
  let best = null;
  for (let ye = 0.95; ye <= A - 0.95; ye += 0.2) for (let Rg = STEADY.승용.Rf; Rg <= STEADY.승용.Rf + 4; Rg += 0.25) {
    const cx = 1.25 - Rg;
    const G = guide([cx - 12, ye], 0, 12, Rg, 1, Math.PI / 2, 4.6);
    const res = sweep(VEH.승용, G, 0, obs, best ? best.min : -Infinity);
    if (!res.steerOk) continue;
    const endOk = res.states[res.states.length - 1].body.every((p) => p[1] > A - 0.2 && p[0] > -0.4 && p[0] < 2.9);
    if (endOk && (!best || res.min > best.min)) best = { ...res, ye: r2(ye), Rg: r2(Rg), A, obs };
  }
  return best;
}
for (const A of [5.0, 5.5, 6.0, 6.5, 7.0]) { const b = stallCase(A); CASE[`stall${A}`] = b ? { min: b.min, hit: b.hit, ye: b.ye, Rg: b.Rg } : null; if (A === 6.0) CASE.stall = b; }
const minAisleHeadIn = [5.0, 5.5, 6.0, 6.5, 7.0].find((A) => CASE[`stall${A}`] && CASE[`stall${A}`].min >= 0.1);
check('승용: 6.0 차로에서 앞으로 한 번에 직각 주차할 때 차체가 이웃 차·맞은편 차에 닿지 않는다', CASE.stall && CASE.stall.min > 0, CASE.stall && CASE.stall.min);

// (b) 승용: 지하 1층 램프 발에서 차로 A 로 오른쪽으로 돌기
const obsB1 = [
  ...colsB1.filter((c) => /A북|A남/.test(c.name)),
  ...stallsB1.filter((x) => x.row.startsWith('A')).map((x) => ({ name: '구획(주차된 차)', P: x.P })),
  { name: '램프 서쪽 벽', P: rect(RAMP.x0 - RAMP.wall, RAMP_FOOT, RAMP.x0, RAMP.top) },
  { name: '램프 동쪽 벽', P: rect(RAMP.x1, B1.y0 - 0.3, RAMP.x1 + RAMP.wall, RAMP.top) },
  { name: '남쪽 벽', P: rect(B1.x0, B1.y0 - 0.3, RAMP.x1 + RAMP.wall, B1.y0) },
];
{
  let best = null;
  for (const xl of [62.8, 63.3, 63.8]) for (let Rg = 5.5; Rg <= 9; Rg += 0.25) {
    const yEnd = 12.1, cy = yEnd + Rg;
    const G = guide([xl, RAMP_FOOT + 6], -Math.PI / 2, RAMP_FOOT + 6 - cy, Rg, -1, Math.PI / 2, 14);
    if (RAMP_FOOT + 6 - cy < 0) continue;
    const res = sweep(VEH.승용, G, -Math.PI / 2, obsB1, best ? best.min : -Infinity);
    if (res.steerOk && (!best || res.min > best.min)) best = { ...res, xl, Rg };
  }
  CASE.b1 = best;
}
check('승용: 램프 발 → 차로 A 오른쪽 돌기에서 차체가 벽·기둥·구획에 닿지 않는다', CASE.b1 && CASE.b1.min > 0, CASE.b1 && CASE.b1.min);

// (c)(d) 공도 → 대지 출입구 G 오른쪽 돌기: 소형(하역)과 대형(소방차 대신)
// 안쪽 모서리 = 보도·식재(x ≥ 0, y ≤ 43)를 반지름 rc 로 깎는다. 공도는 x −8..0 (양쪽 차로를 다 쓴다고 본다)
const cornerObs = (rc) => {
  const pts = rc > 0 ? [[0, 20], ...arcPts([rc, RD.car[0] - rc], rc, Math.PI, Math.PI / 2, 16), [30, RD.car[0]], [30, 20]] : [[0, 20], [0, RD.car[0]], [30, RD.car[0]], [30, 20]];
  return [
    { name: '안쪽 모서리(보도·식재)', P: pts },
    { name: '북쪽 주차 줄', P: rect(0, RD.car[1], 30, 56) },
    { name: '공도 건너편', P: rect(-12, 10, -8, 70) },
  ];
};
function gateCase(v, rc) {
  let best = null;
  const obs = cornerObs(rc);
  for (let xe = -1.2; xe >= -6.8; xe -= 0.8) for (let yx = 44.2; yx <= 47.8; yx += 0.6) for (let Rg = steady(v).Rf; Rg <= steady(v).Rf + 8; Rg += 1.0) {
    const cx = xe + Rg, cy = yx - Rg;
    const startY = cy - (v.len + 4);
    const G = guide([xe, startY], Math.PI / 2, cy - startY, Rg, -1, Math.PI / 2, v.len + 6);
    const res = sweep(v, G, Math.PI / 2, obs, best ? best.min : -Infinity);
    if (res.steerOk && (!best || res.min > best.min)) best = { ...res, xe: r2(xe), yx: r2(yx), Rg: r2(Rg), rc, obs };
  }
  return best;
}
function needCorner(v) {
  for (let rc = 0; rc <= 14; rc += 1) { const b = gateCase(v, rc); if (b && b.min >= EST.margin) return b; }
  return null;
}
CASE.small = needCorner(VEH.소형);
CASE.large = needCorner(VEH.대형);
CASE.largeSquare = gateCase(VEH.대형, 0);
check(`소형(하역): G 에서 여유 ${EST.margin} 이상으로 돈다`, CASE.small && CASE.small.min >= EST.margin, CASE.small && { rc: CASE.small.rc, min: CASE.small.min });
check(`대형(소방차 대신): G 에서 여유 ${EST.margin} 이상으로 돈다`, CASE.large && CASE.large.min >= EST.margin, CASE.large && { rc: CASE.large.rc, min: CASE.large.min });
const RC = Math.max(CASE.small?.rc ?? 0, CASE.large?.rc ?? 0);

// (e) 승용: 단지 안 도로 동쪽 끝 → 램프 머리 오른쪽 돌기
{
  const corner2 = (rc) => (rc > 0 ? [[50, 20], [50, RD.car[0]], ...arcPts([RAMP.x0 - RAMP.wall - rc, RD.car[0] - rc], rc, Math.PI / 2, 0, 12), [RAMP.x0 - RAMP.wall, 20]] : rect(50, 20, RAMP.x0 - RAMP.wall, RD.car[0]));
  for (let rc2 = 0; rc2 <= 6; rc2 += 1) {
  const obs = [
    { name: '램프 머리 서쪽 모서리', P: corner2(rc2) },
    { name: '북쪽 주차 줄', P: rect(40, RD.car[1], 60, 54) },
    { name: '대지 동쪽 경계', P: rect(RAMP.x1, 10, RAMP.x1 + 2, 60) },
    { name: '램프 북쪽 끝 벽', P: rect(60, RD.car[1], RAMP.x1 + 2, RD.car[1] + 0.5) },
  ];
  let best = null;
  for (let ye = 43.95; ye <= 45.95; ye += 0.4) for (let Rg = 5.4; Rg <= 9.4; Rg += 0.5) for (const xl of [62.8, 63.3, 63.8]) {
    const cx = xl - Rg, cy = ye; // 동쪽으로 가다 오른쪽(남)으로: 원 중심은 남쪽
    const G = guide([cx - 12, ye], 0, 12, Rg, -1, Math.PI / 2, 12);
    void cy;
    const res = sweep(VEH.승용, G, 0, obs, best ? best.min : -Infinity);
    if (res.steerOk && (!best || res.min > best.min)) best = { ...res, ye: r2(ye), Rg: r2(Rg), xl, obs, rc: rc2 };
  }
  CASE.rampTop = best;
  if (best && best.min >= EST.margin) break;
  }
}
check(`승용: 도로 → 램프 머리 오른쪽 돌기에서 여유 ${EST.margin} 이상(모서리 깎기 포함)`, CASE.rampTop && CASE.rampTop.min >= EST.margin, CASE.rampTop && { rc: CASE.rampTop.rc, min: CASE.rampTop.min });
// 곡선 램프(내변반경 6, 1차로 3.6)에 차가 들어가는가: 정상 회전, 안쪽 차체를 연석에서 0.3 띄운다
const curve = Object.fromEntries(['승용', '소형'].map((k) => {
  const v = VEH[k], Rr = LAW.innerR.기본 + EST.margin + v.w / 2;
  const outer = Math.hypot(Rr + v.w / 2, v.wb + v.fo);
  const outerWheel = Math.hypot(Rr + v.t / 2, v.wb);
  return [k, { need: r2(outer - LAW.innerR.기본), spare: r2(LAW.innerR.기본 + LAW.rampW.곡선1 - outer), steerOk: outerWheel >= v.R }];
}));
check('곡선 램프(내변반경 6.0, 너비 3.6)에 승용·소형 차체가 들어간다', curve.승용.spare > 0 && curve.소형.spare > 0, curve);

// ---- 7. 지상 배치 고치기: 하역 칸을 현관 앞에서 옆으로 ----
const APRON = E.map((x) => rect(x - 1.5, EY, x + 1.5, RD.walk[0])); // 현관 앞 마당 + 갈래(빈 채로 둔다)
const LB_OLD = E.map((x) => rect(x - 4.5, 40.0, x + 4.5, 43.0)); // #114 그림 4 의 하역 칸
const LB = E.map((x) => rect(x + 2.0, 40.0, x + 11.0, 43.0)); // 고친 자리: 현관 갈래 동쪽 0.5 띄움
const truckIn = LB.map((P) => rect(P[0][0] + 2.0, 40.5, P[0][0] + 2.0 + VEH.소형.len, 40.5 + VEH.소형.w)); // 뒤 2.0 은 내리는 자리
const cartLen = LB.map((P, i) => r2(Math.abs(P[0][0] - E[i]) + (RD.walk[0] - EY))); // 칸 뒤끝 → 보도 → 갈래 → 현관
const overlap = (A, B) => { const a = [A[0][0], A[0][1], A[2][0], A[2][1]], b = [B[0][0], B[0][1], B[2][0], B[2][1]]; return a[0] < b[2] - 1e-6 && b[0] < a[2] - 1e-6 && a[1] < b[3] - 1e-6 && b[1] < a[3] - 1e-6; };
check('#114 그림 4: 하역 칸이 현관 앞 갈래와 겹쳤다(고칠 잘못을 다시 확인)', LB_OLD.every((P, i) => overlap(P, rect(E[i] - 1.5, EY, E[i] + 1.5, 43))), true);
check('고친 하역 칸은 현관 앞 마당·갈래(현관 ±1.5, 동 면 → 보도)와 겹치지 않는다', LB.every((P, i) => !overlap(P, rect(E[i] - 1.5, EY, E[i] + 1.5, 43))), true);
check('하역 칸 뒤끝 → 현관 손수레 길 ≤ 15 m (어림 기준)', cartLen.every((L) => L <= 15), cartLen);
check('하역 칸이 지상 구획과 겹치지 않는다', LB.every((P) => surf.every((st) => !overlap(P, st.P))), true);
check('하역 칸이 램프 머리(x ≥ 61.6)에 닿지 않는다', LB.every((P) => P[1][0] < RAMP.x0 - RAMP.wall), LB.map((P) => P[1][0]));

// ---- 8. 대당 면적: 배치 형식 넷 (같은 구획 2.5 × 5.0, 평행은 2.0 × 6.0) ----
const angled = (deg, aisle) => {
  const t = (deg * Math.PI) / 180, [w, l] = LAW.stall.일반형;
  const along = w / Math.sin(t), depth = l * Math.sin(t) + w * Math.cos(t);
  return { deg, along: r2(along), depth: r2(depth), aisle, module: r2(2 * depth + aisle), per: r2(((2 * depth + aisle) * along) / 2) };
};
const FORMS = [
  { name: '직각(90°) 양쪽', ...angled(90, LAW.aisle.직각), way: '양방' },
  { name: '60° 대향', ...angled(60, LAW.aisle[60]), way: '일방' },
  { name: '45° 대향', ...angled(45, LAW.aisle[45]), way: '일방' },
  { name: '평행 양쪽', deg: 0, along: 6.0, depth: 2.0, aisle: LAW.aisle.평행, module: r2(2 * 2.0 + LAW.aisle.평행), per: r2(((2 * 2.0 + LAW.aisle.평행) * 6.0) / 2), way: '일방' },
];

// ======================= 도판 =======================
// F1 종류: 같은 축척 단면 넷
const F1 = (() => {
  const W0 = 30, Hh = 16, gl = 5;
  const ground = (S) => S.push(line([[0, gl], [W0, gl]], 'cut'));
  const car = (x, z, role = 'mass') => poly([[x, z], [x + 4.7, z], [x + 4.7, z + 0.9], [x + 3.6, z + 0.9], [x + 3.0, z + 1.45], [x + 1.2, z + 1.45], [x + 0.6, z + 0.9], [x, z + 0.9]], role);
  const bldg = (S, x0, x1, z0, n, fh = 2.8) => { for (let i = 0; i < n; i++) S.push(poly(rect(x0, z0 + i * fh, x1, z0 + i * fh + 0.25), 'cut')); S.push(poly(rect(x0, z0, x0 + 0.25, z0 + n * fh), 'cut')); S.push(poly(rect(x1 - 0.25, z0, x1, z0 + n * fh), 'cut')); };
  const a = []; ground(a); bldg(a, 14, 28, gl, 3); a.push(car(2, gl)); a.push(car(7.4, gl));
  const b = []; ground(b); bldg(b, 6, 24, gl + 3.0, 3); b.push(poly(rect(6, gl, 6.4, gl + 3.0), 'cut'), poly(rect(15, gl, 15.4, gl + 3.0), 'cut'), poly(rect(23.6, gl, 24, gl + 3.0), 'cut'));
  b.push(car(8.6, gl), car(17.6, gl));
  const c = []; ground(c); bldg(c, 14.5, 28, gl, 3);
  c.push(poly(rect(0, gl - 3.55, 28, gl - 3.3), 'cut'), poly(rect(14.5, gl - 0.25, 28, gl), 'cut'), poly(rect(27.75, gl - 3.55, 28, gl), 'cut'));
  c.push(line([[0, gl], [10.5, gl - 1.47], [14.5, gl - 3.3]], 'accent'));
  c.push(car(16, gl - 3.3), car(21.5, gl - 3.3)); c.push(text([6, gl + 1.2], '램프'));
  const d = []; ground(d);
  d.push(poly(rect(8, gl - 3.3, 8.25, gl + 10.6), 'cut'), poly(rect(14.25, gl - 3.3, 14.5, gl + 10.6), 'cut'), poly(rect(8, gl + 10.6, 14.5, gl + 10.85), 'cut'));
  for (let i = 0; i < 6; i++) { const z = gl - 3.0 + i * 2.2; d.push(poly(rect(8.3, z - 0.1, 14.2, z), 'beyond')); d.push(car(8.9, z, i === 2 ? 'accent' : 'mass')); }
  d.push(poly(rect(1.5, gl, 7.6, gl + 0.12), 'zone')); d.push(car(2.2, gl + 0.12)); d.push(text([4.0, gl + 3.0], '공지'));
  bldg(d, 17, 28, gl, 2);
  return { id: 'F1', view: 'section', panels: [{ title: '노외·지상', width: W0, height: Hh, shapes: a }, { title: '필로티', width: W0, height: Hh, shapes: b }, { title: '지하 자주식', width: W0, height: Hh, shapes: c }, { title: '기계식', width: W0, height: Hh, shapes: d }] };
})();

// F2 배치 형식: 같은 축척 평면 넷(길이 20 m 띠)
const F2 = (() => {
  const Lx = 20;
  const panel = (f) => {
    const S = [], Hm = f.module;
    const [w, l] = f.deg ? LAW.stall.일반형 : LAW.stall.평행;
    S.push(poly(rect(0, f.depth, Lx, f.depth + f.aisle), 'space'));
    const t = (f.deg * Math.PI) / 180;
    const stall = (x, top) => { // 기울어진 구획 하나: 차로 변의 앞 모서리 x
      if (!f.deg) { const y0 = top ? f.depth + f.aisle : 0; return rect(x, y0, x + l, y0 + w); }
      const u = [Math.cos(t), Math.sin(t)], n = [Math.sin(t), -Math.cos(t)]; // u: 구획 깊이 방향(차로에서 멀어짐), n: 폭 방향
      const yE = top ? f.depth + f.aisle : f.depth, sg = top ? 1 : -1;
      const p0 = [x, yE], p1 = [x + w / Math.sin(t), yE];
      const dpt = (p) => [p[0] + u[0] * l * (top ? 1 : 1) * (top ? 1 : -1) * (top ? 1 : 1), p[1] + sg * u[1] * l];
      const q0 = [p0[0] + (top ? 1 : -1) * u[0] * l * 0 + u[0] * l * (top ? 1 : 1), yE + sg * u[1] * l];
      void n; void dpt;
      const q1 = [p1[0] + u[0] * l, yE + sg * u[1] * l];
      return [p0, p1, q1, q0].map((p) => p.map(r2));
    };
    const step = f.along;
    let cnt = 0;
    for (const top of [false, true]) for (let x = 0; ; x += step) {
      const P = stall(x, top);
      if (P.some((p) => p[0] > Lx + 1e-6 || p[0] < -1e-6)) { if (x > Lx) break; continue; }
      S.push(poly(P, 'beyond')); cnt++;
    }
    const ya = f.depth + f.aisle / 2;
    if (f.way === '양방') { S.push(arrow([[2, ya - 1.2], [9, ya - 1.2]], 'note')); S.push(arrow([[16, ya + 1.2], [11, ya + 1.2]], 'note')); }
    else S.push(arrow([[2, ya], [16, ya]], 'note'));
    S.push(dim([Lx + 0.6, 0], [Lx + 0.6, Hm], 0.8, `${Hm}`));
    S.push(text([Lx / 2, Hm + 1.2], `${f.per} ㎡/대`));
    return { title: f.name, width: Lx + 3.4, height: 19.6, shapes: S, cnt };
  };
  const P = FORMS.map(panel);
  FORMS.forEach((f, i) => { f.countIn20 = P[i].cnt; });
  return { id: 'F2', view: 'plan', panels: P.map(({ cnt, ...p }) => p) };
})();

// F3 회전 궤적 넷
const F3 = (() => {
  // (a) 직각 주차
  const a = (() => {
    const c = CASE.stall, A = 6.0, S = [];
    S.push(poly(rect(-8, 0, 8, A), 'space'));
    for (let x = -7.5; x < 7.5; x += 2.5) { S.push(poly(rect(x, A, x + 2.5, A + 5), 'beyond')); S.push(poly(rect(x, -5, x + 2.5, 0), 'beyond')); }
    for (const o of c.obs.slice(0, 2)) S.push(poly(o.P, 'mass'));
    for (let x = -7.5; x < 7.5; x += 2.5) S.push(poly(rect(x + 0.4, -4.85, x + 2.1, -0.15), 'mass'));
    S.push(...sweepShapes({ states: c.states.filter((st) => st.f[0] > -9) }, 1, 25));
    S.push(dim([-8.6, 0], [-8.6, A], -0.6, '6.0'));
    return { title: `승용 직각 주차(여유 ${c.min})`, width: 18, height: 12, shapes: S.map(mv(9.6, 5.6)) };
  })();
  // (b) 지하 램프 발 → 차로 A
  const b = (() => {
    const c = CASE.b1, S = [], ox = -50, oy = -1;
    S.push(poly(rect(XA_E[0], AISLE.A[0], RAMP.x1, AISLE.A[1]), 'space'));
    S.push(poly(rect(RAMP.x0, B1.y0, RAMP.x1, RAMP_FOOT + 6), 'space'));
    for (const st of stallsB1.filter((x) => x.row.startsWith('A') && x.P[1][0] > 44)) S.push(poly(st.P, 'beyond'));
    for (const cl of colsB1.filter((x) => /A/.test(x.name) && x.P[1][0] > 44)) S.push(poly(cl.P, 'cut'));
    S.push(poly(rect(RAMP.x0 - RAMP.wall, RAMP_FOOT, RAMP.x0, RAMP_FOOT + 6), 'cut'), poly(rect(RAMP.x1, B1.y0, RAMP.x1 + RAMP.wall, RAMP_FOOT + 6), 'cut'), poly(rect(44, B1.y0 - 0.25, RAMP.x1 + RAMP.wall, B1.y0), 'cut'));
    S.push(...sweepShapes({ states: c.states.filter((st) => st.f[0] > 45 && st.f[1] < RAMP_FOOT + 6) }, -1, 25));
    S.push(text([64.8, RAMP_FOOT + 4.4], '램프 발'));
    return { title: `승용 램프 발 → 차로(여유 ${c.min})`, width: 25, height: 21, shapes: S.map(mv(ox + 5.6, oy + 0.8)) };
  })();
  const gate = (c, title, extra = []) => {
    const S = [];
    S.push(poly(rect(-8, 24, 0, 62), 'space'));
    S.push(poly(rect(0, RD.car[0], 26, RD.car[1]), 'space'));
    S.push(poly(c.obs[0].P.map((p) => [Math.min(p[0], 26), Math.max(p[1], 24)]), 'mass'));
    S.push(poly(rect(0, RD.car[1], 26, 56), 'beyond'));
    for (let x = 3; x < 25; x += 2.5) S.push(poly(rect(x, 49, x + 2.5, 54), 'beyond'));
    S.push(...extra);
    S.push(...sweepShapes({ states: c.states.filter((st) => st.rear[1] > 24 && st.f[0] < 26) }, -1, 22));
    S.push(text([-4, 56], '공도'));
    return { title, width: 36, height: 34, shapes: S.map(mv(10, -23)) };
  };
  const c = gate(CASE.largeSquare, `대형, 모서리 그대로(여유 ${CASE.largeSquare.min})`);
  const d = gate(CASE.large, `대형, 모서리 r ${CASE.large.rc}(여유 ${CASE.large.min})`, [line([[0, 20], [0, RD.car[0]], [26, RD.car[0]]], 'ghost')]);
  return { id: 'F3', view: 'plan', wide: true, panels: [a, b, c, d] };
})();

// F4 램프 종단
const F4 = (() => {
  const S = [], ox = 2, oy = 6.6, sx = 1;
  const P = profile.map(([x, z]) => [ox + x * sx, oy + z]);
  S.push(poly([...P, [ox + rampLen, oy - H1 - 0.4], [ox, oy - H1 - 0.4]].map((p, i) => (i === P.length ? [ox + rampLen, oy - H1 - 0.4] : p)), 'mass'));
  S.push(line([[0, oy], [ox, oy]], 'cut'), line([[ox + rampLen, oy - H1], [ox + rampLen + 6, oy - H1]], 'cut'));
  S.push(poly(rect(ox + rampLen - 0.2, oy - H1 + LAW.clearHDelivery, ox + rampLen + 6, oy - H1 + H1), 'cut'));
  S.push(line([[ox - 2, oy + EST.canopy], [ox + rampLen, oy + EST.canopy]], 'beyond'));
  S.push(line(P.map(([x, z]) => [x, z + LAW.clearHDelivery]), 'ghost'));
  // 앞내민 긁힘 보기: 완화구간 없는 꺾임(ghost)
  S.push(line([[ox, oy], [ox + H1 / LAW.rampSlope.직선, oy - H1]], 'ghost'));
  const segs = [[0, EST.transLen, `${r1(tSlope * 100)}%`], [EST.transLen, EST.transLen + mainLen, `${r1(EST.rampDesign * 100)}%`], [EST.transLen + mainLen, rampLen, `${r1(tSlope * 100)}%`]];
  for (const [a, b, t] of segs) S.push(text([ox + (a + b) / 2 + 1.2, oy + (profile.find((p) => p[0] >= (a + b) / 2)?.[1] ?? 0) * 0 + interpZ((a + b) / 2) + 0.9], t));
  S.push(dim([ox, oy - H1 - 0.4], [ox + rampLen, oy - H1 - 0.4], -1.0, `${r2(rampLen)}`));
  S.push(dim([ox + rampLen + 6.6, oy - H1], [ox + rampLen + 6.6, oy], 0.6, `${r2(H1)}`));
  S.push(text([ox + 4, oy + EST.canopy + 0.7], '램프 지붕'));
  S.push(text([ox + rampLen + 3.2, oy + 0.9], '지하 1층 천장'));
  S.push(text([ox + rampLen + 3.2, oy - H1 + 0.5], '지하 1층'));
  S.push(text([1.2, oy + 0.5], '도로'));
  return { id: 'F4', view: 'section', width: r2(rampLen + 11), height: 12.6, shapes: S };
  function interpZ(x) { for (let i = 0; i < profile.length - 1; i++) { const [a, za] = profile[i], [b, zb] = profile[i + 1]; if (x >= a && x <= b) return oy + za + ((zb - za) * (x - a)) / (b - a) - oy; } return 0; }
})();

// F5 지하 1층 평면 + 위층 벽·코어 + 길
const wallsAbove = () => {
  const S = [], t = 0.2;
  for (let k = 0; k < N_SEG; k++) {
    const ox = BX + k * g.pitch, oy = BY;
    const segs = [[0, 0, 2 * FW, 0], [0, D, 2 * FW, D], [0, 0, 0, D], [2 * FW, 0, 2 * FW, D], [FW, 0, FW, yb], [W, yb, W, D], [W + s, yb, W + s, D], [W + 2.6, yb + 1.5, W + 2.6, D]];
    for (const m of [false, true]) { const f = (x) => (m ? 2 * FW - x : x); segs.push([f(4.15), 0, f(4.15), 4.2], [f(8.67), 0, f(8.67), 4.2], [f(0), 4.2, f(W), 4.2], [f(3.2), 4.2, f(3.2), D], [f(5.2), 4.2, f(5.2), D]); }
    for (const [x0, y0, x1, y1] of segs) {
      const P = x0 === x1 ? rect(x0 - t / 2, Math.min(y0, y1) - t / 2, x0 + t / 2, Math.max(y0, y1) + t / 2) : rect(Math.min(x0, x1) - t / 2, y0 - t / 2, Math.max(x0, x1) + t / 2, y0 + t / 2);
      S.push(poly(P.map(([x, y]) => [x + ox, y + oy]), 'ghost'));
    }
  }
  return S;
};
const F5 = (() => {
  const S = [];
  S.push(poly(rect(B1.x0 - 0.3, B1.y0 - 0.3, RAMP.x1 + RAMP.wall, B1.y1 + 0.3), 'beyond'));
  S.push(poly(rect(B1.x0, AISLE.A[0], RAMP.x1, AISLE.A[1]), 'space'), poly(rect(XA_W[0], AISLE.A[1], XA_W[1], AISLE.B[1]), 'space'), poly(rect(XA_E[0], AISLE.A[1], XA_E[1], AISLE.B[1]), 'space'), poly(rect(B1.x0, AISLE.B[0], XA_E[1], AISLE.B[1]), 'space'));
  S.push(poly(rect(RAMP.x0, B1.y0, RAMP.x1, AISLE.A[1]), 'space'));
  S.push(poly(rect(RAMP.x0, RAMP_FOOT, RAMP.x1, RAMP.top), 'zone'));
  S.push(poly(rect(RAMP.x0 - RAMP.wall, RAMP_FOOT, RAMP.x0, RAMP.top), 'cut'), poly(rect(RAMP.x1, B1.y0, RAMP.x1 + RAMP.wall, RAMP.top), 'cut'));
  for (const st of stallsB1) S.push(poly(st.P, st.type === '일반형' ? 'beyond' : 'accent'));
  for (const c of colsB1) S.push(poly(c.P, 'cut'));
  S.push(...wallsAbove());
  for (const C of CORE) S.push(poly(C, 'cut'));
  // 차 길: 램프 → 차로 A → 서쪽 가로 → 차로 B → 장애인 구획
  const ax = (AISLE.A[0] + AISLE.A[1]) / 2 + 1.2, bx = (AISLE.B[0] + AISLE.B[1]) / 2 - 1.2;
  S.push(arrow([[63.3, RAMP.top - 1], [63.3, ax], [(XA_W[0] + XA_W[1]) / 2 + 1, ax], [(XA_W[0] + XA_W[1]) / 2 + 1, bx], [E[0] - 1.0, bx], [E[0] - 1.0, AISLE.B[0] + 0.3]], 'note'));
  // 사람 길: 가장 먼 구획 → 코어 문
  S.push(arrow(far.route.map(([x, y], i) => [x + (i ? 0.6 : 0.6), y - (i > 0 && i < far.route.length - 1 ? 0.9 : 0)]), 'accent'));
  S.push(text([64.8, 30], '램프'), text([(XA_W[0] + XA_W[1]) / 2, 21.1], '가로'), text([(XA_E[0] + XA_E[1]) / 2, 21.1], '가로'));
  CORE.forEach((C, i) => S.push(text([(C[0][0] + C[1][0]) / 2, 32.3], `코어 ${i + 1}`)));
  S.push(text([33, AISLE.A[0] + 1.0], '차로 A'), text([30, AISLE.B[0] + 1.0], '차로 B'));
  return { id: 'F5', view: 'plan', wide: true, width: 70, height: 46, shapes: S.map(mv(1, 1)) };
})();

// F6 기둥 줄과 위층 벽: 8.1 격자 대 동 간격 1/3(8.25) 격자
const F6 = (() => {
  const panel = (cols, title) => {
    const S = [], y0 = 1.2;
    S.push(...wallsAbove().map(mv(-BX + 1, -BY + y0 + 2.2)));
    cols.forEach((x) => { const xx = x - BX + 1; S.push(line([[xx, y0], [xx, y0 + D + 4.4]], 'axis')); S.push(poly(rect(xx - 0.3, y0 + 0.4, xx + 0.3, y0 + 1.0), 'cut')); S.push(poly(rect(xx - 0.3, y0 + D + 3.4, xx + 0.3, y0 + D + 4.0), 'cut')); });
    uniq.forEach((x, i) => { const off = offsetTo(cols)[i]; if (off > EST.col / 2) S.push({ kind: 'dot', at: [r2(x - BX + 1), r2(y0 + 2.2 + D / 2)], role: 'accent' }); });
    return { title, width: BL + 3, height: D + 7, shapes: S };
  };
  return { id: 'F6', view: 'plan', wide: true, panels: [panel(COLX81, `8.1 격자: 벽 ${uniq.length} 줄 중 ${alignA} 줄이 기둥 위`), panel(COLX, `동 간격 ÷ 3 = ${r2(BAY)} 격자: ${alignB} 줄`)] };
})();

// F7 고친 지상 배치
const F7 = (() => {
  const S = [];
  S.push(poly(rect(-8, -1, 0, SITE.h + 1), 'ghost'));
  S.push(poly(rect(0, 0, SITE.w, SITE.h), 'axis'));
  S.push(poly(rect(B1.x0 - 0.3, B1.y0 - 0.3, RAMP.x1 + RAMP.wall, B1.y1 + 0.3), 'ghost'));
  S.push(poly(rect(BX, BY, BX + BL, BY + D), 'mass'));
  for (const C of CORE) S.push(poly(C, 'cut'));
  // 도로(모서리 깎기 포함)
  const roadPoly = [[0, RD.car[0] - RC], ...arcPts([RC, RD.car[0] - RC], RC, Math.PI, Math.PI / 2, 10).slice(1, -1), [RC, RD.car[0]], [RAMP.x1, RD.car[0]], [RAMP.x1, RD.car[1]], [0, RD.car[1]]];
  S.push(poly(roadPoly, 'mass'));
  S.push(poly(rect(RAMP.x0, RAMP_FOOT, RAMP.x1, RD.car[0]), 'mass'));
  // 보도: 하역 칸 뒤로 돌아간다
  const walk = [];
  { const xs = []; LB.forEach((P) => xs.push([P[0][0] - 0.0, P[1][0]])); let x = RC; const top = RD.walk[1], bot = RD.walk[0];
    S.push(poly([[x, bot], [xs[0][0], bot], [xs[0][0], 38.5], [xs[0][1], 38.5], [xs[0][1], bot], [xs[1][0], bot], [xs[1][0], 38.5], [xs[1][1], 38.5], [xs[1][1], bot], [RAMP.x0 - RAMP.wall, bot], [RAMP.x0 - RAMP.wall, top], [xs[1][1], top], [xs[1][1], 40], [xs[1][0], 40], [xs[1][0], top], [xs[0][1], top], [xs[0][1], 40], [xs[0][0], 40], [xs[0][0], top], [x, top]], 'space')); x = 0; void walk; }
  for (const P of APRON) S.push(poly(P, 'space'));
  for (const P of LB_OLD) S.push(poly(P, 'ghost'));
  for (const P of LB) S.push(poly(P, 'accent'));
  for (const P of truckIn) S.push(poly(P, 'mass'));
  for (const st of surf) S.push(poly(st.P, st.type === '장애인' ? 'accent' : 'beyond'));
  // 대형 궤적(G)과 승용 램프 머리 궤적
  S.push(...sweepShapes({ states: CASE.large.states.filter((st) => st.rear[1] > 30 && st.f[0] < 30) }, -1, 1000).filter((x) => x.role !== 'mass'));
  S.push(...sweepShapes({ states: CASE.rampTop.states.filter((st) => st.f[0] > 50) }, -1, 1000).filter((x) => x.role !== 'mass'));
  E.forEach((x, i) => S.push({ kind: 'dot', at: [r2(x), r2(EY)], text: `E${i + 1}`, role: 'accent' }));
  S.push(text([-4, 30], '공도'), text([44, 46], '단지 안 도로'), text([64.8, 30], '램프'), text([33, 29.8], '동 B'));
  LB.forEach((P, i) => S.push(text([(P[0][0] + P[1][0]) / 2, 37.4], `하역 ${i + 1}`)));
  S.push(text([33, 12], '지하 1층 윤곽', { role: 'ghost' }));
  return { id: 'F7', view: 'plan', wide: true, width: SITE.w + 10, height: SITE.h + 2, shapes: S.map(mv(9, 1)) };
})();

const FIG = {
  F1: { ...F1, caption: '주차의 종류를 같은 축척 단면으로 본다. (a) 노외·지상: 건물 밖 마당에 구획을 둔다 (b) 필로티: 건물 1층을 기둥만 남겨 주차에 쓴다 (c) 지하 자주식: 차가 램프로 스스로 내려간다. 파란 선이 램프다 (d) 기계식(승강기식): 차를 전면 공지(파란 칸)에 세우면 장치가 실어 올린다. 단면 치수는 어림이다. 종류별 기준은 표 1[C1~C8, C15, C16].' },
  F2: { ...F2, caption: `배치 형식 넷을 같은 축척(길이 20 m 띠)으로 그렸다. (a) 직각 양쪽: 구획 2.5×5.0, 차로 6.0, 모듈 ${FORMS[0].module} m (b) 60° 대향: 차로 4.5 (c) 45° 대향: 차로 3.5 (d) 평행 양쪽: 구획 2.0×6.0, 차로 3.3. 차로 폭은 출입구 2개 이상일 때의 법령 값이다[C1]. 대당 면적은 (모듈 깊이 × 차로 방향 구획 간격) ÷ 2 로 우리가 계산했다(표 2, C17). 기울인 형식은 일방 통행(화살표 하나)이라 순환 차로가 필요하다.` },
  F3: { ...F3, caption: `회전 궤적. 앞축 가운데가 길잡이 선(일점쇄선)을 따라가고 뒤축이 끌려오는 자전거 모형으로 계산했다(C18). 파란 굵은 선은 바깥 앞 모서리와 안쪽 뒷바퀴의 궤적, 파란 띠는 차체가 쓸고 간 자리, 옅은 윤곽은 중간 자세다. 차 치수는 「도로의 구조·시설 기준에 관한 규칙」 제5조 설계기준자동차[C13]. (a) 승용차가 6.0 차로에서 앞으로 한 번에 직각 주차한다. 이웃 차와의 최소 간격 ${CASE.stall.min} m (b) 지하 1층에서 램프 발로 내려온 승용차가 차로 A 로 오른쪽으로 돈다. 벽·기둥·구획과 최소 ${CASE.b1.min} m (c) 대형자동차(소방차 대신)가 공도에서 대지 출입구 G 로 들 때, #114 의 직각 모서리 그대로면 최소 간격 ${CASE.largeSquare.min} m 로 ${CASE.largeSquare.min > 0 ? '여유가 모자란다' : '모서리를 넘는다'} (d) 모서리를 반지름 ${CASE.large.rc} m 로 깎으면 여유 ${CASE.large.min} m 로 지난다. 검사 결과는 표 4.` },
  F4: { ...F4, caption: `램프 종단(길이 방향 단면, 가로·세로 같은 축척). 도로(0)에서 지하 1층 바닥(−${r2(H1)})까지: 위 완화구간 ${EST.transLen} m(${r1(tSlope * 100)}%) → 직선부 ${r2(mainLen)} m(${r1(EST.rampDesign * 100)}%) → 아래 완화구간 ${EST.transLen} m. 합계 ${r2(rampLen)} m 로 대지 동쪽 띠(43 m)에 들어간다. 층높이 ${r2(H1)} 은 택배차 높이 기준 2.7[C12] + 천장 구조 0.6(어림). 옅은 사선은 완화구간 없이 법 한도 17%로 곧게 내린 경우(${r2(H1 / LAW.rampSlope.직선)} m)이고, 옅은 꺾은선은 바닥에서 2.7 위 머리 선이다. 한도와 완화구간은 C5, C6, C10.` },
  F5: { ...F5, caption: `지하 1층 평면에 위층(동 B)의 벽(옅은 선)과 내려오는 코어(검은 칸)를 겹쳤다. 기둥(검은 점)은 동 간격의 1/3 인 ${r2(BAY)} m 마다 서고, 한 칸에 일반형 구획 셋이 든다. 차로 A·B 는 6.0, 두 가로 차로가 둘을 이어 순환 차로를 만든다. 회색 화살표는 차 길(램프 → 차로 A → 서쪽 가로 → 차로 B → 코어 1 맞은편 장애인 구획), 파란 화살표는 가장 먼 구획에서 코어 문까지 걷는 길(${far.L} m)이다. 코어 맞은편 칸은 장애인 구획 하나와 이륜 구획 둘(파란 칸)로 바꿨다. 지하 ${nB1}대(장애인 ${nB1acc}) + 지상 ${surf.length}대 = ${nB1 + surf.length} ≥ 법정 ${need}. 구획·차로 값은 C1, #114 C31.` },
  F6: { ...F6, caption: `지하 기둥 줄(일점쇄선)과 위층 벽(옅은 선)의 맞물림. 파란 점은 기둥 줄에서 ${EST.col / 2} m 넘게 떨어져 전이(위 벽의 힘을 보로 옮김)가 필요한 벽 줄이다. (a) 흔히 쓰는 8.1 m 격자(구획 셋 7.5 + 기둥 0.6)는 동 서쪽 끝에서만 맞고 갈수록 어긋난다 (b) 동 간격(${r2(g.pitch)} m)을 셋으로 나눈 ${r2(BAY)} m 격자는 조각 경계벽 셋(동 양 끝과 조각 사이)이 모두 기둥 줄에 서고, 구획 셋이 여유 ${r2(BAY - EST.col - 7.5)} m 로 든다. 세대 안 벽은 어느 격자에서도 대부분 기둥 사이에 떨어진다: 벽식 위층과 라멘 지하는 전이층이나 동 아래를 주차에서 빼는 선택이 따른다(C19~C21, 추정).` },
  F7: { ...F7, caption: `#114 그림 4 를 고친 지상 배치. 옅은 칸이 #114 의 하역 칸 자리(현관 E 바로 앞, 갈래를 막았다)이고, 파란 칸이 고친 자리다: 현관 앞 마당·갈래(현관 ±1.5, 옅은 회색)를 비우고 동쪽으로 0.5 띄워 길이 9.0 칸을 도로 변에 붙였다. 화물차(소형, 6.0×2.0)는 뒤를 현관 쪽으로 두고 서며, 칸 뒤끝에서 현관까지 손수레 길은 ${cartLen[0]} m 다. 보도는 칸 뒤로 돌아간다. 출입구 G 의 모서리를 반지름 ${RC} m 로 깎아 대형자동차가 돌게 했고(파란 띠), 램프 머리에서 승용차가 도는 자리도 그렸다. 지하 1층 윤곽은 옅은 선. 하역 조건은 본문 4절, 어림 값은 C22.` },
};

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].map((k) => FIG[k]);
writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');

const pick = (c) => c && ({ min: c.min, hit: c.hit, steerMaxDeg: r1((c.steerMax * 180) / Math.PI), Rg: c.Rg, rc: c.rc, xe: c.xe, yx: c.yx, ye: c.ye });
const results = {
  vehicles: VEH, steady: Object.fromEntries(Object.entries(STEADY).map(([k, v]) => [k, { ...v, steerMax: r1((v.steerMax * 180) / Math.PI) }])),
  ramp: { H1: r2(H1), transLen: EST.transLen, transSlope: tSlope, mainLen: r2(mainLen), total: r2(rampLen), foot: r2(RAMP_FOOT), lenAt17NoTrans: r2(H1 / LAW.rampSlope.직선), lenAt17WithTrans: r2(lenAt17), scrapeWith: scrape(EST.rampDesign - tSlope), scrapeNoTrans: noTransScrape },
  curve,
  forms: FORMS,
  b1: { bay: r2(BAY), stalls: nB1, accessible: nB1acc, moto: stallsB1.filter((x) => x.type === '이륜').length, surface: surf.length, required: need, farWalk: far.L, wallLines: uniq.length, alignedAt81: alignA, alignedAtBay: alignB, wallOffsets81: offsetTo(COLX81), wallOffsetsBay: offsetTo(COLX) },
  sweep: { stall: pick(CASE.stall), b1: pick(CASE.b1), small: pick(CASE.small), large: pick(CASE.large), largeSquare: pick(CASE.largeSquare), rampTop: pick(CASE.rampTop), stallByAisle: Object.fromEntries([5.0, 5.5, 6.0, 6.5, 7.0].map((A) => [A, CASE[`stall${A}`]])), minAisleHeadIn },
  loading: { old: LB_OLD, now: LB, cartLen },
  checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const fail = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - fail.length}/${checks.length} 통과`);
for (const c of fail) console.log('실패:', c.name, '값', JSON.stringify(c.got));
console.log(JSON.stringify({ ramp: results.ramp, b1: { ...results.b1, wallOffsets81: undefined, wallOffsetsBay: undefined }, sweep: results.sweep, curve, steady: results.steady, forms: FORMS.map((f) => [f.name, f.module, f.per, f.countIn20]) }, null, 0));
process.exitCode = fail.length ? 1 : 0;
