#!/usr/bin/env node
// #50 세 점 호 mid 재투영 시험 스크립트. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다(0단계).
// 무엇을 하나
//   1. 세 점 호(arc{mid}, ADR-0025)의 끝 꼭짓점 하나가 움직일 때 새 호를 정하는 규칙 네 가지(모양 규칙)를 구현한다.
//      R0 mid 고정(다시 놓지 않음) / R1 중앙각 유지(= 처짐 비율 s/c 유지 = 닮음) / R2 반지름 유지 / R3 처짐(절대값) 유지.
//      놓는 규칙(새 호 위 어디에 mid 를 적나)은 따로 둘: P-t 매개변수 t 유지 / P-½ 호의 가운데(IFC IfcArcIndex 비공식 명제 1).
//   2. T2 곡선 벽 실(#40, 축 r 19·23, 50°~130°)의 두 곡선 벽을 경로 없는 arc{mid} 벽으로 보고, 동쪽 꼭짓점을 여러 방향으로 옮긴다.
//      상태마다 축 면적(호 그대로 정확), 창 O1/Wi1 의 폭(flat = 현, curved = 축 호 길이), 기준점(ADR-0031 결정 2·3)을 잰다.
//   3. 경계 사례(반원 넘김, 직선 퇴화, 한 직선 위 세 점, 아주 짧은 현)를 현 길이 비 c'/c 를 훑어 본다.
// 단독 실행: node reproj.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TAU = 2 * Math.PI;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const len = (a) => Math.hypot(a[0], a[1]);
export const r3 = (x) => Math.round(x * 1000) / 1000;
export const r2 = (x) => Math.round(x * 100) / 100;
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const pol = (r, a) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
const mod = (x, m) => ((x % m) + m) % m;

// ---------- 호 표현 ----------
// 호 = {A, B, sigma, theta}: A→B 현의 왼쪽(sigma +1) 또는 오른쪽(−1)으로 부푼, 중앙각 theta(0~2π) 의 호.
// 왼쪽으로 부푼 호는 A 에서 B 로 시계 방향으로 돈다. theta = 0 이면 직선(퇴화).
export function arcFrom(A, B, sigma, theta) {
  const c = len(sub(B, A));
  const H = mul(add(A, B), 0.5), u = mul(sub(B, A), 1 / c), nL = [-u[1], u[0]];
  if (theta < 1e-9) return { A, B, sigma, theta: 0, c, line: true, R: Infinity, s: 0, M: H };
  const R = c / (2 * Math.sin(theta / 2)), s = R * (1 - Math.cos(theta / 2));
  const M = add(H, mul(nL, sigma * s)), C = sub(M, mul(nL, sigma * R));
  return { A, B, sigma, theta, c, R, s, M, C, L: R * theta };
}
// 호 위 매개변수 t(0 = A, 1 = B, 각도 비례 = 호 길이 비례) 의 점
export function arcAt(a, t) {
  if (a.line) return add(a.A, mul(sub(a.B, a.A), t));
  const aA = Math.atan2(a.A[1] - a.C[1], a.A[0] - a.C[0]), ang = aA - a.sigma * a.theta * t;
  return [a.C[0] + a.R * Math.cos(ang), a.C[1] + a.R * Math.sin(ang)];
}
export function arcPoints(a, n = 90) { return Array.from({ length: n + 1 }, (_, i) => arcAt(a, i / n)); }
// 세 점 A, M, B 로 호를 만든다(세 점 호의 뜻 그대로). 한 직선 위면 직선 퇴화, M 이 A·B 사이가 아니면 불가.
export function arcThrough(A, M, B) {
  const k = crs(sub(B, A), sub(M, A));
  const c = len(sub(B, A));
  if (Math.abs(k) < 1e-9 * c * c) {
    const t = dot(sub(M, A), sub(B, A)) / (c * c);
    return t > 0 && t < 1 ? { ...arcFrom(A, B, 1, 0), tM: t, note: '직선 퇴화' } : { fail: '세 점이 한 직선 위, mid 가 현 밖' };
  }
  const sigma = Math.sign(k);
  // 외접원
  const d = 2 * (A[0] * (M[1] - B[1]) + M[0] * (B[1] - A[1]) + B[0] * (A[1] - M[1]));
  const sq = (p) => p[0] * p[0] + p[1] * p[1];
  const C = [(sq(A) * (M[1] - B[1]) + sq(M) * (B[1] - A[1]) + sq(B) * (A[1] - M[1])) / d, (sq(A) * (B[0] - M[0]) + sq(M) * (A[0] - B[0]) + sq(B) * (M[0] - A[0])) / d];
  const ang = (p) => Math.atan2(p[1] - C[1], p[0] - C[0]);
  const cw = (p) => mod(sigma * (ang(A) - ang(p)), TAU); // A 에서 p 까지 호 진행 방향으로 잰 각
  const theta = cw(B);
  const a = arcFrom(A, B, sigma, theta);
  return { ...a, tM: cw(M) / theta };
}

// ---------- 재투영 규칙 ----------
export const RULES = [
  { id: 'R0', name: 'mid 고정', short: 'mid 고정', keeps: 'mid 좌표(세 점 그대로)', formula: "새 호 = 세 점 A, M, B' 의 외접원 호" },
  { id: 'R1', name: '중앙각 유지', short: '중앙각', keeps: "θ (= s/c = tan(θ/4)/2, 닮음)", formula: "R' = c'/(2 sin(θ/2)), s' = c'·s/c" },
  { id: 'R2', name: '반지름 유지', short: '반지름', keeps: 'R (작은 호/큰 호 종류도)', formula: "θ' = 2 asin(c'/2R), c' > 2R 이면 불가" },
  { id: 'R3', name: '처짐 유지', short: '처짐', keeps: 's (현 가운데에서 호까지)', formula: "R' = (c'²/4 + s²)/(2s), θ' = 2 acos((R'−s)/R')" },
];
// 옛 호 old(A, B, M) 에서 끝 B 가 B2 로 갔을 때(A 는 그대로). 끝 둘이 다 움직이면 A2 도 준다.
export function reproject(rule, old, A2, B2) {
  const c2 = len(sub(B2, A2));
  if (c2 < 1e-9) return { fail: '두 끝이 겹침' };
  if (rule === 'R0') {
    const a = arcThrough(A2, old.M, B2);
    if (a.fail) return a;
    return { ...a, flipped: a.sigma !== old.sigma, major: a.theta > Math.PI };
  }
  const sigma = old.sigma; // 부푼 쪽: 새 현 A2→B2 의 같은 쪽(왼쪽/오른쪽)
  let theta;
  if (rule === 'R1') theta = old.theta;
  if (rule === 'R2') {
    if (c2 > 2 * old.R + 1e-12) return { fail: `현 ${r2(c2)} > 지름 ${r2(2 * old.R)}` };
    const h = 2 * Math.asin(Math.min(1, c2 / (2 * old.R)));
    theta = old.theta > Math.PI ? TAU - h : h;
  }
  if (rule === 'R3') {
    const R = (c2 * c2) / 4 / (2 * old.s) + old.s / 2;
    theta = 2 * Math.acos((R - old.s) / R);
  }
  const a = arcFrom(A2, B2, sigma, theta);
  return { ...a, flipped: false, major: theta > Math.PI };
}
// 놓는 규칙: 새 호 위 mid 의 저장 좌표. P-t = 옛 t 유지, P-½ = 호의 가운데
export function place(a, mode, tOld) { return arcAt(a, mode === 'Pt' ? tOld : 0.5); }

// ---------- 면 · 면적 · 기준점 ----------
export function shoelace(P) { let s = 0; for (let i = 0; i < P.length; i++) s += crs(P[i], P[(i + 1) % P.length]); return s / 2; }
export function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export function centroid(P) {
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], k = crs(p, q); A += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; }
  return [cx / (3 * A), cy / (3 * A)];
}
function foot(p, a, b) { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return add(a, mul(ab, t)); }
export function clearance(p, P) { let d = Infinity; for (let i = 0; i < P.length; i++) d = Math.min(d, len(sub(p, foot(p, P[i], P[(i + 1) % P.length])))); return d; }
function segX(p1, p2, q1, q2) {
  const d1 = crs(sub(p2, p1), sub(q1, p1)), d2 = crs(sub(p2, p1), sub(q2, p1)), d3 = crs(sub(q2, q1), sub(p1, q1)), d4 = crs(sub(q2, q1), sub(p2, q1));
  return d1 * d2 < 0 && d3 * d4 < 0;
}
export function simple(P) {
  const n = P.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segX(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) return false;
  }
  return true;
}
// 원호 변이 있는 면의 정확한 면적: 꼭짓점 다각형(shoelace, 반시계 +) + 변마다 활꼴 넓이(바깥으로 부풀면 +)
// 활꼴 넓이 = R²/2 (θ − sin θ). 면 둘레를 반시계로 돌 때 호가 진행 방향 오른쪽(sigma −1)으로 부풀면 바깥이다.
export function exactArea(loop) {
  const corners = loop.map((e) => e.A);
  let a = shoelace(corners);
  for (const e of loop) if (!e.line && e.theta) a += -e.sigma * (e.R * e.R / 2) * (e.theta - Math.sin(e.theta));
  return a;
}
// ADR-0031 결정 2: 무게중심이 face 안이고 경계에서 m 이상이면 무게중심. 아니면 medial axis 가운데 경계에서 m 이상인 부분 중
// 무게중심에 가장 가까운 점. 그런 부분이 없으면 가장 깊은 자리. medial axis 는 격자 h 로 근사한다:
// 가장 가까운 경계점이 둘 이상이고 서로 다른 쪽에 있는 격자점(두 번째 거리가 첫 거리 + h 안, 두 방향의 사잇각 > 약 78°).
export function refPoint(P, { m = 0.5, h = 0.1 } = {}) {
  const g = centroid(P);
  const gin = inPoly(g, P), gc = gin ? clearance(g, P) : 0;
  if (gin && gc >= m) return { rule: '무게중심', at: g, g, gInside: gin, gClear: gc, clear: gc };
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best = null, deep = null;
  for (let x = Math.ceil(x0 / h) * h; x < x1; x += h) for (let y = Math.ceil(y0 / h) * h; y < y1; y += h) {
    const p = [x, y];
    if (!inPoly(p, P)) continue;
    let d1 = Infinity, q1 = null;
    const fs = [];
    for (let i = 0; i < P.length; i++) { const q = foot(p, P[i], P[(i + 1) % P.length]), d = len(sub(p, q)); fs.push([d, q]); if (d < d1) { d1 = d; q1 = q; } }
    if (!deep || d1 > deep.clear) deep = { at: p, clear: d1 };
    if (d1 < m) continue;
    // 두 번째 가장 가까운 점이 첫 점과 다른 쪽(두 방향의 사잇각 > 약 78°)에 있으면 능선(medial axis) 위
    const u1 = mul(sub(q1, p), 1 / d1);
    const medial = fs.some(([d, q]) => d <= d1 + h && dot(u1, mul(sub(q, p), 1 / d)) < 0.2);
    if (!medial) continue;
    const dg = len(sub(p, g));
    if (!best || dg < best.dg - 1e-12) best = { at: p, clear: d1, dg };
  }
  if (best) return { rule: gin ? 'medial axis(무게중심 여유 부족)' : 'medial axis(무게중심이 밖)', at: best.at, g, gInside: gin, gClear: gc, clear: best.clear };
  return { rule: '가장 깊은 자리', at: deep.at, g, gInside: gin, gClear: gc, clear: deep.clear };
}

// ---------- T2 장면 ----------
export const T2 = { rO: 23, rI: 19, a0: 130, a1: 50, t: 0.2, win: { s: 14.857, w: 2.4 } };
export function baseWalls() {
  const VwO = pol(T2.rO, T2.a0), VeO = pol(T2.rO, T2.a1), VwI = pol(T2.rI, T2.a0), VeI = pol(T2.rI, T2.a1);
  // 벽에는 방향이 없지만 계산은 서쪽 끝 → 동쪽 끝(A = 서, B = 동)으로 한다
  const Wo = arcThrough(VwO, [0, T2.rO], VeO), Wi = arcThrough(VwI, [0, T2.rI], VeI);
  return { VwO, VeO, VwI, VeI, Wo, Wi };
}
// 면 둘레(반시계): 안쪽 벽 서→동, 동쪽 끝벽 안→밖, 바깥 벽 동→서, 서쪽 끝벽 밖→안
function rev(a) { return a.line ? { ...a, A: a.B, B: a.A } : { ...a, A: a.B, B: a.A, sigma: -a.sigma }; }
const lineE = (A, B) => ({ A, B, line: true });
export function faceOf(Wo, Wi) {
  const loop = [Wi, lineE(Wi.B, Wo.B), rev(Wo), lineE(Wo.A, Wi.A)];
  const ring = [];
  for (const e of loop) { const pts = e.line ? [e.A] : arcPoints(e, 120).slice(0, -1); ring.push(...pts); }
  return { loop, ring };
}
// 창 O1(숙주 Wo, s_from = 서쪽 끝, s = 축 호 길이 14.857 에서 시작). flat: 폭 = 현 2.4. curved: 폭 = 축 호 길이(기준 상태 값)
export function windowOn(Wo) {
  const { s, w } = T2.win;
  if (Wo.line) return { flat: { chord: w, arc: w, sag: 0 }, curved: { arc: w, chord: w }, end: s + w, L: Wo.c, fits: s + w <= Wo.c };
  const R = Wo.R, arcFlat = 2 * R * Math.asin(w / (2 * R)), sag = R - Math.sqrt(R * R - (w / 2) ** 2);
  const arc0 = 2 * T2.rO * Math.asin(w / (2 * T2.rO)); // 기준 상태 축 호 길이(curved 로 적었을 때의 입력값)
  const chordCurved = 2 * R * Math.sin(arc0 / (2 * R));
  const L = Wo.L, end = s + arcFlat;
  const mid = arcAt(Wo, (s + arcFlat / 2) / L);
  return { flat: { chord: w, arc: arcFlat, sag }, curved: { arc: arc0, chord: chordCurved }, end, L, fits: end <= L, mid };
}

// 꼭짓점 이동(동쪽 바깥 꼭짓점 VeO 하나, 또는 동쪽 두 꼭짓점). 방향은 50° 자리의 접선·반지름 방향
const tOut = [Math.sin(rad(50)), -Math.cos(rad(50))]; // 접선, 호가 길어지는 쪽(시계)
const rOut = [Math.cos(rad(50)), Math.sin(rad(50))];
export const MOVES = [
  { id: 'M1', name: '접선 바깥 2', who: 'VeO', v: mul(tOut, 2) },
  { id: 'M2', name: '접선 바깥 6', who: 'VeO', v: mul(tOut, 6) },
  { id: 'M3', name: '접선 안 6', who: 'VeO', v: mul(tOut, -6) },
  { id: 'M4', name: '반지름 바깥 2', who: 'VeO', v: mul(rOut, 2) },
  { id: 'M5', name: '반지름 바깥 6', who: 'VeO', v: mul(rOut, 6) },
  { id: 'M6', name: '반지름 안 1.5', who: 'VeO', v: mul(rOut, -1.5) },
  { id: 'M7', name: '동쪽 끝벽 동 3', who: 'both', v: [3, 0] },
  { id: 'M8', name: '동쪽 끝벽 남 3', who: 'both', v: [0, -3] },
  { id: 'M9', name: '바깥 벽 통째 북 1', who: 'outer', v: [0, 1] },
  { id: 'M10', name: '접선 바깥 10', who: 'VeO', v: mul(tOut, 10) },
];

export function runState(rule, move, base, ref0) {
  const VeO2 = add(base.VeO, move.v), VeI2 = move.who === 'both' ? add(base.VeI, move.v) : base.VeI;
  const VwO2 = move.who === 'outer' ? add(base.VwO, move.v) : base.VwO;
  const Wo = reproject(rule, base.Wo, VwO2, VeO2);
  const Wi = move.who === 'both' ? reproject(rule, base.Wi, base.VwI, VeI2) : base.Wi;
  const out = { rule, move: move.id, VeO2, VeI2, VwO2 };
  if (Wo.fail || Wi.fail) return { ...out, fail: Wo.fail || Wi.fail };
  const f = faceOf(Wo, Wi);
  const valid = simple(f.ring) && shoelace(f.ring) > 0;
  const area = exactArea(f.loop), areaPoly = shoelace(f.ring);
  const win = windowOn(Wo);
  const refIn = inPoly(ref0.at, f.ring), refClear = refIn ? clearance(ref0.at, f.ring) : -clearance(ref0.at, f.ring);
  const rp = valid ? refPoint(f.ring) : null;
  return {
    ...out, Wo, Wi, ring: f.ring, valid, area, areaPoly,
    Ro: Wo.R, thetaO: deg(Wo.theta), sO: Wo.s, flipped: !!(Wo.flipped || Wi.flipped), major: !!(Wo.major || Wi.major), tM: Wo.tM,
    win, refIn, refClear, rp,
    // 띠 폭: 바깥 벽 호의 가운데(t ½)에서 안쪽 벽까지 거리(곡선 띠가 4m 로 남는가)
    band: clearance(arcAt(Wo, 0.5), arcPoints(Wi, 240)),
    // 옛 mid 자리에서 새 호까지 거리: 설계자가 찍은 점을 새 벽이 아직 지나는가(국소성)
    midShift: clearance(base.Wo.M, arcPoints(Wo, 720)),
  };
}

// 되돌리기 시험: B → B' → B 로 돌아오면 처음 호와 같은가. P-½ 로 mid 를 옮겨 적으면 R0 는 다음 편집의 입력이 바뀐다
export function roundTrip(rule, placeMode, base, move) {
  const B2 = add(base.VeO, move.v);
  const a1 = reproject(rule, base.Wo, base.VwO, B2);
  if (a1.fail) return { fail: a1.fail };
  const tOld = base.Wo.tM ?? 0.5;
  const stored = { ...a1, M: place(a1, placeMode, rule === 'R0' ? a1.tM : tOld) };
  const a2 = reproject(rule, stored, base.VwO, base.VeO);
  if (a2.fail) return { fail: a2.fail };
  return { dR: Math.abs(a2.R - base.Wo.R), dTheta: Math.abs(deg(a2.theta - base.Wo.theta)), dMid: len(sub(arcAt(a2, 0.5), arcAt(base.Wo, 0.5))) };
}

// 경계 사례: 바깥 벽 하나를 두고, 현 방향을 그대로 둔 채 B 를 A 쪽으로 당기거나 밀어 c'/c 를 훑는다
export function sweep(base, ks = [0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.55, 1.6, 1.8, 2]) {
  const A = base.VwO, u = sub(base.VeO, A);
  return ks.map((k) => {
    const B2 = add(A, mul(u, k));
    const row = { k };
    for (const r of RULES) {
      const a = reproject(r.id, base.Wo, A, B2);
      row[r.id] = a.fail ? { fail: a.fail } : { R: a.R, theta: deg(a.theta), s: a.s, major: a.theta > Math.PI, flipped: !!a.flipped, line: !!a.line };
    }
    return row;
  });
}
// 한 직선 위 세 점: R0 에서 B' 를 A–M 직선 위(M 너머, M 앞)에 놓을 때
export function collinear(base) {
  const A = base.VwO, M = base.Wo.M, d = sub(M, A);
  return [1.6, 2, 0.6].map((k) => ({ k, R0: arcThrough(A, M, add(A, mul(d, k))) })).map(({ k, R0 }) => ({ k, fail: R0.fail ?? null, line: !!R0.line, R: R0.R ?? null }));
}

export function experiment() {
  const base = baseWalls();
  const f0 = faceOf(base.Wo, base.Wi);
  const ref0 = refPoint(f0.ring);
  const area0 = exactArea(f0.loop);
  const win0 = windowOn(base.Wo);
  const states = [];
  for (const mv of MOVES) for (const r of RULES) states.push(runState(r.id, mv, base, ref0));
  const trips = [];
  for (const r of RULES) for (const pm of ['Pt', 'Ph']) for (const mv of [MOVES[1], MOVES[4], MOVES[5]]) trips.push({ rule: r.id, place: pm, move: mv.id, ...roundTrip(r.id, pm, base, mv) });
  // 반원을 넘는 c'/c: R3 은 s = c'/2 에서(닫힌 식), R0 는 이분법
  const A = base.VwO, u = sub(base.VeO, A);
  const th0 = (k) => reproject('R0', base.Wo, A, add(A, mul(u, k))).theta;
  let lo = 0.05, hi = 1;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (th0(mid) > Math.PI) lo = mid; else hi = mid; }
  const cross = { R0: (lo + hi) / 2, R3: (2 * base.Wo.s) / base.Wo.c };
  return { base, f0, ref0, area0, win0, states, trips, sweep: sweep(base), collinear: collinear(base), cross };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const E = experiment();
  const slim = (s) => ({
    rule: s.rule, move: s.move, fail: s.fail ?? null, valid: s.valid, area: s.area && r3(s.area), areaPoly: s.areaPoly && r3(s.areaPoly),
    Ro: s.Ro && r3(s.Ro), midShift: s.midShift && r3(s.midShift), thetaO: s.thetaO && r3(s.thetaO), sO: s.sO && r3(s.sO), flipped: s.flipped, major: s.major, band: s.band && r3(s.band),
    win: s.win && { flatArc: r3(s.win.flat.arc), flatSag: r3(s.win.flat.sag), curvedChord: r3(s.win.curved.chord), fits: s.win.fits, L: r3(s.win.L) },
    refIn: s.refIn, refClear: s.refClear && r3(s.refClear), rp: s.rp && { rule: s.rp.rule, at: s.rp.at.map(r3), g: s.rp.g.map(r3), gInside: s.rp.gInside, gClear: r3(s.rp.gClear) },
  });
  const out = { base: { area: r3(E.area0), ref0: { rule: E.ref0.rule, at: E.ref0.at.map(r3), g: E.ref0.g.map(r3), gClear: r3(E.ref0.gClear), clear: r3(E.ref0.clear) }, win: { flatArc: r3(E.win0.flat.arc), flatSag: r3(E.win0.flat.sag), L: r3(E.win0.L) } }, states: E.states.map(slim), trips: E.trips, sweep: E.sweep, collinear: E.collinear };
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(out, (k, v) => (typeof v === 'number' ? r3(v) : v), 1) + '\n');
  console.log(JSON.stringify(out.base));
  for (const s of out.states) console.log(s.move, s.rule, s.fail ?? '', s.valid, s.area, s.Ro, s.thetaO, s.flipped ? 'FLIP' : '', s.major ? 'MAJ' : '', 'band', s.band, 'shift', s.midShift, 'win', JSON.stringify(s.win), 'ref', s.refIn, s.refClear, s.rp && s.rp.rule, s.rp && s.rp.at);
  for (const t of out.trips) console.log('trip', JSON.stringify(t));
  for (const w of out.sweep) console.log('sweep', w.k, RULES.map((r) => r.id + ':' + (w[r.id].fail ? 'X' : `${r2(w[r.id].theta)}°/${r2(w[r.id].R)}`)).join(' '));
  console.log('collinear', JSON.stringify(out.collinear));
}
