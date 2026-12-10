#!/usr/bin/env node
// 생성 시험 유형표(#33) 보고서의 data.json 을 만든다. 도판 좌표는 아래 함수가 계산한다(단위 m, y 위 +).
// 사용법: node research/reports/2026-12-10-generation-test-typology/gen.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const r3 = (v) => Math.round(v * 1000) / 1000;
const rad = (d) => (d * Math.PI) / 180;
const P = (c, r, a) => [r3(c[0] + r * Math.cos(rad(a))), r3(c[1] + r * Math.sin(rad(a)))];
const arc = (c, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => P(c, r, a0 + ((a1 - a0) * i) / n));
const ring = (c, r0, r1, a0, a1, n = 24) => [...arc(c, r1, a0, a1, n), ...arc(c, r0, a1, a0, n)];
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const add = (p, q, k = 1) => [r3(p[0] + q[0] * k), r3(p[1] + q[1] * k)];
// 두 점 사이 두께 t 의 벽 띠
const band = (p, q, t) => {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = [(-(q[1] - p[1]) / L) * (t / 2), ((q[0] - p[0]) / L) * (t / 2)];
  return [add(p, n), add(q, n), add(q, n, -1), add(p, n, -1)];
};
// 중심 c, 방향각 a 인 정사각형(한 변 w)
const sq = (c, w, a = 0) => {
  const u = [Math.cos(rad(a)) * (w / 2), Math.sin(rad(a)) * (w / 2)];
  const v = [-u[1], u[0]];
  return [add(add(c, u), v), add(add(c, u, -1), v), add(add(c, u, -1), v, -1), add(add(c, u), v, -1)];
};
const T = (at, text, o = {}) => ({ kind: 'text', at, text, ...o });

// ---------- 유형별 대표 장면 (칸마다 18 × 14 m, 같은 축척) ----------
const W = 18;
const H = 14;

// T1 곡선 경로 위 기둥과 캔틸레버 판 (#34 와 같은 장면)
const C1 = [9, -9];
const t1Angle = (s, r = 17) => 115 - (s / r) * (180 / Math.PI);
const T1_STATIONS = [1.4, 7.4, 13.4];
function t1Plan({ detail = false } = {}) {
  const sh = [
    { kind: 'polygon', points: ring(C1, 13, 21, 65, 115), role: 'ghost' },
    { kind: 'polygon', points: ring(C1, 13.5, 21, 67, 113), role: 'beyond' },
    { kind: 'polygon', points: ring(C1, 18.3, 21, 67, 113), role: 'zone' },
    { kind: 'polyline', points: arc(C1, 17, 117, 63), role: 'axis' },
  ];
  for (const s of T1_STATIONS) {
    const a = t1Angle(s);
    sh.push({ kind: 'circle', at: P(C1, 14, a), r: 0.3, role: 'cut' });
    sh.push({ kind: 'circle', at: P(C1, 18, a), r: 0.3, role: 'cut' });
    if (detail) sh.push({ kind: 'polyline', points: [P(C1, 13.2, a), P(C1, 21.5, a)], role: 'note' });
  }
  sh.push(T(P(C1, 17.6, 119.5), 'P1', { role: 'note' }));
  sh.push(T(P(C1, 12.1, 104), 'M1', { role: 'ghost', size: 's' }));
  if (detail) {
    const a2 = t1Angle(7.4);
    sh.push({ kind: 'arrow', points: arc(C1, 16.2, 115, t1Angle(7.4) + 1, 8), role: 'accent', text: 's', textAt: P(C1, 15.3, 104) });
    sh.push({ kind: 'dim', points: [P(C1, 18, a2 - 7), P(C1, 21, a2 - 7)], offset: 0.6, text: '3.0' });
    sh.push(T(P(C1, 19.6, 74), '내민 판', { role: 'zone', size: 's' }));
    sh.push({ kind: 'polyline', points: [P(C1, 12.6, a2 - 0.6), P(C1, 12.6, a2 + 0.6)], role: 'accent' });
    sh.push(T(P(C1, 11.7, a2), 'X–X', { size: 's' }));
  }
  return sh;
}
function t1Section() {
  // 가로 = d + 6 (d: 경로 P1 에서 잰 법선 거리), 세로 = z + 2
  const X = (d) => d + 6;
  const Z = (z) => z + 2;
  return [
    { kind: 'polygon', points: rect(X(-2.8), Z(0), X(0.8), Z(3.25)), role: 'space' },
    { kind: 'polygon', points: rect(X(1.2), Z(3.25), X(4), Z(3.5)), role: 'zone' },
    { kind: 'polygon', points: rect(X(-3.5), Z(-0.25), X(1.3), Z(0)), role: 'cut' },
    { kind: 'polygon', points: rect(X(-3.5), Z(3.25), X(4), Z(3.5)), role: 'cut' },
    { kind: 'polygon', points: rect(X(-3.2), Z(0), X(-2.8), Z(3.25)), role: 'cut' },
    { kind: 'polygon', points: rect(X(0.8), Z(0), X(1.2), Z(3.25)), role: 'cut' },
    { kind: 'polyline', points: [[X(0), Z(-1)], [X(0), Z(4.6)]], role: 'axis' },
    { kind: 'polyline', points: [[0.3, Z(0)], [11.7, Z(0)]], role: 'axis' },
    { kind: 'polyline', points: [[0.3, Z(3.5)], [11.7, Z(3.5)]], role: 'axis' },
    T([0.9, Z(0.35)], 'L1', { size: 's' }),
    T([0.9, Z(3.85)], 'L2', { size: 's' }),
    T([X(0) - 0.15, Z(4.75)], 'P1 (d=0)', { size: 's', anchor: 'end' }),
    { kind: 'dim', points: [[X(1), Z(3.5)], [X(4), Z(3.5)]], offset: 0.7, text: '내밂 3.0' },
    { kind: 'dim', points: [[X(-3), Z(-0.25)], [X(0), Z(-0.25)]], offset: -0.7, text: 'd −3' },
    { kind: 'dim', points: [[X(0), Z(-0.25)], [X(1), Z(-0.25)]], offset: -0.7, text: '+1' },
  ];
}

// T2 곡선 벽이 둘러싼 실
function t2Plan() {
  const sh = [
    { kind: 'polygon', points: ring(C1, 14.1, 17.9, 72, 108), role: 'space', label: 'S1', labelAt: P(C1, 16, 99) },
    { kind: 'polyline', points: arc(C1, 16, 110, 70), role: 'axis' },
    { kind: 'polygon', points: ring(C1, 13.9, 14.1, 72, 108), role: 'cut' },
    { kind: 'polygon', points: ring(C1, 17.9, 18.1, 92, 108, 12), role: 'cut' },
    { kind: 'polygon', points: ring(C1, 17.9, 18.1, 72, 88, 12), role: 'cut' },
    { kind: 'polyline', points: arc(C1, 18, 92, 88, 6), role: 'opening' },
    { kind: 'polyline', points: [P(C1, 18, 92), P(C1, 18, 88)], role: 'accent' },
  ];
  // 끝벽 둘(반지름 방향). 동쪽 끝벽에 문 자리
  const radial = (a, r0, r1) => band(P(C1, r0, a), P(C1, r1, a), 0.2);
  sh.push({ kind: 'polygon', points: radial(108, 13.9, 18.1), role: 'cut' });
  sh.push({ kind: 'polygon', points: radial(72, 13.9, 15.0), role: 'cut' });
  sh.push({ kind: 'polygon', points: radial(72, 15.9, 18.1), role: 'cut' });
  sh.push({ kind: 'polyline', points: [P(C1, 15.0, 72), P(C1, 15.0, 72).map((v, i) => r3(v + [-Math.sin(rad(72)), Math.cos(rad(72))][i] * 0.9))], role: 'opening' });
  sh.push(T(P(C1, 16.0, 114.5), 'P1', { role: 'note' }));
  sh.push(T(P(C1, 19.1, 90), '창', { role: 'zone', size: 's' }));
  return sh;
}

// T3 두 격자가 만나는 평면
function t3Plan() {
  const O = [9, 7];
  const u = [Math.cos(rad(-30)), Math.sin(rad(-30))];
  const v = [Math.cos(rad(60)), Math.sin(rad(60))];
  const G2 = (a, b) => add(add(O, u, a), v, b);
  const sh = [
    { kind: 'polygon', points: rect(1, 2, 9, 7), role: 'space', label: 'S1' },
    { kind: 'polygon', points: [G2(0, 0), G2(6, 0), G2(6, 5), G2(0, 5)], role: 'space', label: 'S2' },
    { kind: 'polygon', points: [[9, 2], [9, 7], G2(6, 0), [G2(6, 0)[0], 2]], role: 'zone' },
  ];
  for (const x of [1, 5, 9]) sh.push({ kind: 'polyline', points: [[x, 0.6], [x, 8.6]], role: 'axis' });
  for (const y of [2, 7]) sh.push({ kind: 'polyline', points: [[0.2, y], [10.2, y]], role: 'axis' });
  for (const b of [0, 5]) sh.push({ kind: 'polyline', points: [G2(-1, b), G2(7, b)], role: 'axis' });
  for (const a of [0, 3, 6]) sh.push({ kind: 'polyline', points: [G2(a, -1), G2(a, 6)], role: 'axis' });
  const walls = [[[1, 2], [9, 2]], [[9, 2], [9, 7]], [[9, 7], [1, 7]], [[1, 7], [1, 2]], [G2(0, 0), G2(6, 0)], [G2(6, 0), G2(6, 5)], [G2(6, 5), G2(0, 5)], [G2(0, 5), G2(0, 0)], [G2(6, 0), [G2(6, 0)[0], 2]], [[G2(6, 0)[0], 2], [9, 2]]];
  for (const [p, q] of walls) sh.push({ kind: 'polygon', points: band(p, q, 0.2), role: 'cut' });
  for (const x of [1, 5, 9]) for (const y of [2, 7]) if (!(x === 9 && y === 7)) sh.push({ kind: 'polygon', points: sq([x, y], 0.5), role: 'cut' });
  for (const a of [3, 6]) for (const b of [0, 5]) sh.push({ kind: 'polygon', points: sq(G2(a, b), 0.5, -30), role: 'cut' });
  sh.push({ kind: 'polygon', points: sq(G2(0, 5), 0.5, -30), role: 'cut' });
  sh.push({ kind: 'polygon', points: sq(O, 0.5), role: 'cut' });
  sh.push({ kind: 'circle', at: O, r: 0.7, role: 'accent' });
  sh.push(T([1, 9.2], 'G1', { role: 'note', size: 's' }));
  sh.push(T(G2(6.6, 6.5), 'G2', { role: 'note', size: 's' }));
  sh.push(T([12.2, 2.9], '사이', { role: 'zone', size: 's' }));
  return sh;
}

// T4 여러 층과 단면: 보, 2개 층 높이 보이드 (가로 = x, 세로 = z + 2)
function t4Section() {
  const sh = [
    { kind: 'polygon', points: rect(2.2, 2, 7.8, 4.75), role: 'space' },
    { kind: 'polygon', points: rect(2.2, 5.5, 7.8, 8.25), role: 'space' },
    { kind: 'polygon', points: rect(8.2, 2, 13.8, 8.25), role: 'zone' },
    { kind: 'polyline', points: [[0.3, 1.75], [17.7, 1.75]], role: 'beyond' },
    { kind: 'polygon', points: rect(1.7, 1.75, 14.3, 2), role: 'cut' },
    { kind: 'polygon', points: rect(1.7, 5.25, 8.15, 5.5), role: 'cut' },
    { kind: 'polygon', points: rect(1.7, 8.75, 14.3, 9), role: 'cut' },
  ];
  for (const x of [2, 8]) sh.push({ kind: 'polygon', points: rect(x - 0.15, 4.75, x + 0.15, 5.25), role: 'cut' });
  for (const x of [2, 8, 14]) sh.push({ kind: 'polygon', points: rect(x - 0.15, 8.25, x + 0.15, 8.75), role: 'cut' });
  for (const x of [2, 8]) {
    sh.push({ kind: 'polygon', points: rect(x - 0.2, 2, x + 0.2, 4.75), role: 'cut' });
    sh.push({ kind: 'polygon', points: rect(x - 0.2, 5.5, x + 0.2, 8.25), role: 'cut' });
  }
  sh.push({ kind: 'polygon', points: rect(13.8, 2, 14.2, 8.25), role: 'cut' });
  for (const z of [2, 5.5, 9]) sh.push({ kind: 'polyline', points: [[0.3, z], [16.2, z]], role: 'axis' });
  for (const x of [2, 8, 14]) sh.push({ kind: 'polyline', points: [[x, 0.6], [x, 10.4]], role: 'axis' });
  sh.push(T([0.9, 2.4], 'L1', { size: 's' }), T([0.9, 5.9], 'L2', { size: 's' }), T([0.9, 9.4], 'L3', { size: 's' }));
  sh.push(T([11, 6.4], '보이드', { role: 'zone', size: 's' }));
  sh.push(T([5, 11.2], '보', { role: 'note', size: 's' }));
  sh.push({ kind: 'arrow', points: [[5, 10.7], [7.7, 9.0]], role: 'note' });
  return sh;
}

// T5 불규칙 지지: 점 질서와 무량판
function t5Plan() {
  const slab = [[1.5, 1.5], [15.5, 1], [17, 7.5], [13.5, 12.8], [3, 12], [0.8, 7]];
  const K = [[[4, 4], 0.45, 'K1'], [[9.5, 3], 0.3, 'K2'], [[14, 5.5], 0.6, 'K3'], [[11, 9.5], 0.35, 'K4'], [[5.2, 9.6], 0.5, 'K5'], [[8.2, 6.6], 0.25, 'K6']];
  const sh = [
    { kind: 'polygon', points: [[0.93, 7.3], [7, 8.2], [9.2, 12.47], [3, 12]], role: 'space', label: 'S1', labelAt: [3.4, 10.0] },
    { kind: 'polygon', points: slab, role: 'beyond' },
    { kind: 'polygon', points: band([0.93, 7.3], [7, 8.2], 0.2), role: 'cut' },
    { kind: 'polygon', points: band([7, 8.2], [9.2, 12.47], 0.2), role: 'cut' },
    { kind: 'polyline', points: [[0.93, 7.3], [7, 8.2], [9.2, 12.47]], role: 'accent' },
  ];
  for (const [at, r, name] of K) {
    sh.push({ kind: 'circle', at, r, role: 'cut' });
    sh.push(T([at[0] + r + 0.35, at[1] + r + 0.45], name, { size: 's', anchor: 'start' }));
  }
  return sh;
}

// T6 내민 층과 전이 (가로 = x, 세로 = z + 1)
function t6Section() {
  const sh = [
    { kind: 'polygon', points: rect(2.2, 1, 7.8, 4.25), role: 'space' },
    { kind: 'polygon', points: rect(2.2, 4.5, 7.8, 7.75), role: 'space' },
    { kind: 'polygon', points: rect(8.2, 8, 16, 11.25), role: 'zone' },
    { kind: 'polyline', points: [[0.3, 0.75], [17.7, 0.75]], role: 'beyond' },
    { kind: 'polygon', points: rect(1.7, 0.75, 8.3, 1), role: 'cut' },
    { kind: 'polygon', points: rect(1.7, 4.25, 8.3, 4.5), role: 'cut' },
    { kind: 'polygon', points: rect(1.7, 7.75, 16.3, 8), role: 'cut' },
    { kind: 'polygon', points: rect(1.7, 11.25, 16.3, 11.5), role: 'cut' },
  ];
  for (const x of [2, 8]) {
    sh.push({ kind: 'polygon', points: rect(x - 0.2, 1, x + 0.2, 4.25), role: 'cut' });
    sh.push({ kind: 'polygon', points: rect(x - 0.2, 4.5, x + 0.2, 7.75), role: 'cut' });
    sh.push({ kind: 'polygon', points: rect(x - 0.15, 8, x + 0.15, 11.25), role: 'cut' });
  }
  sh.push({ kind: 'polygon', points: rect(15.85, 8, 16.15, 11.25), role: 'beyond' });
  sh.push({ kind: 'polyline', points: [[8, 8], [10, 11.25], [12, 8], [14, 11.25], [16, 8]], role: 'accent' });
  for (const z of [1, 4.5, 8, 11.5]) sh.push({ kind: 'polyline', points: [[0.3, z], [17.7, z]], role: 'axis' });
  for (const x of [2, 8]) sh.push({ kind: 'polyline', points: [[x, 0.2], [x, 12.8]], role: 'axis' });
  sh.push(T([0.9, 1.4], 'L1', { size: 's' }), T([0.9, 4.9], 'L2', { size: 's' }), T([0.9, 8.4], 'L3', { size: 's' }), T([0.9, 11.9], 'L4', { size: 's' }));
  sh.push({ kind: 'dim', points: [[8, 8], [16, 8]], offset: -2.5, text: '내밂 8.0' });
  return sh;
}

// T7 형식 패턴: 경로 위 트러스와 다발 기둥 (평면)
function t7Plan() {
  const C = [9, -22];
  const sh = [
    { kind: 'polyline', points: arc(C, 30, 107, 73), role: 'axis' },
    { kind: 'polyline', points: arc(C, 28.8, 102, 78), role: 'beyond' },
    { kind: 'polyline', points: arc(C, 31.2, 102, 78), role: 'beyond' },
  ];
  const zig = [];
  for (let i = 0; i <= 8; i++) zig.push(P(C, i % 2 ? 31.2 : 28.8, 102 - i * 3));
  sh.push({ kind: 'polyline', points: zig, role: 'accent' });
  for (const a of [102, 90, 78]) {
    const c = P(C, 30, a);
    const t = a - 90;
    for (const [du, dv] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      const tu = [Math.cos(rad(t)), Math.sin(rad(t))];
      const tv = [-tu[1], tu[0]];
      sh.push({ kind: 'polygon', points: sq(add(add(c, tu, du), tv, dv), 0.5, t), role: 'cut' });
    }
  }
  sh.push(T(P(C, 30.8, 108.2), 'P1', { role: 'note' }));
  sh.push(T(add(P(C, 30, 90), [0, -2.2]), '다발 2×2', { size: 's' }));
  sh.push(T(add(P(C, 30, 84), [0, 2.4]), '사재', { role: 'zone', size: 's' }));
  return sh;
}

// T8 면 위 격자: 다이아그리드 외피를 펼친 입면 (가로 = 둘레 u, 세로 = z)
function t8Elev() {
  const b = 1; // 바닥 여백
  const sh = [{ kind: 'polygon', points: [[6, b], [9, b + 6], [6, b + 12], [3, b + 6]], role: 'zone' }];
  for (const z of [0, 3, 6, 9, 12]) sh.push({ kind: 'polyline', points: [[0, b + z], [18, b + z]], role: 'grid' });
  for (const x of [0, 6, 12]) sh.push({ kind: 'polyline', points: [[x, b], [x + 6, b + 12]], role: 'beyond' });
  for (const x of [6, 12, 18]) sh.push({ kind: 'polyline', points: [[x, b], [x - 6, b + 12]], role: 'beyond' });
  sh.push({ kind: 'polyline', points: [[0, b], [18, b]], role: 'cut' });
  for (const x of [3, 9, 15]) sh.push({ kind: 'dot', at: [x, b + 6] });
  sh.push({ kind: 'dim', points: [[6, b + 12], [12, b + 12]], offset: 0.6, text: 'u 6.0' });
  return sh;
}

// ---------- 다이어그램 ----------
const box = (x0, y0, x1, y1, role, label, sub) => {
  const out = [{ kind: 'polygon', points: rect(x0, y0, x1, y1), role, label, labelAt: [(x0 + x1) / 2, sub ? (y0 + y1) / 2 + 0.3 : (y0 + y1) / 2] }];
  if (sub) out.push(T([(x0 + x1) / 2, (y0 + y1) / 2 - 0.38], sub, { size: 's', role: role === 'zone' ? 'zone' : role === 'ghost' ? 'ghost' : undefined }));
  return out;
};

function orderDiagram() {
  const sh = [];
  const r1 = [6, 7.6];
  const r2 = [1.8, 3.4];
  const row1 = [[0.2, 'ghost', 'T0', '직교(완료)'], [3.4, 'zone', 'T1', '곡선 경로'], [6.6, 'zone', 'T2', '곡선 벽'], [9.8, 'zone', 'T3', '여러 격자'], [13.0, 'mass', 'T4', '여러 층']];
  const row2 = [[13.0, 'mass', 'T5', '불규칙 지지'], [9.8, 'mass', 'T6', '내민 층'], [6.6, 'mass', 'T7', '형식 패턴'], [3.4, 'mass', 'T8', '면 위 격자']];
  sh.push({ kind: 'polygon', points: rect(3.15, 5.75, 12.65, 8.55), role: 'note' });
  sh.push(T([7.9, 8.2], '첫 세 시험', { role: 'zone', size: 's' }));
  for (const [x, role, l, s] of row1) sh.push(...box(x, r1[0], x + 2.6, r1[1], role, l, s));
  for (const [x, role, l, s] of row2) sh.push(...box(x, r2[0], x + 2.6, r2[1], role, l, s));
  for (const x of [2.8, 6.0, 9.2, 12.4]) sh.push({ kind: 'arrow', points: [[x + 0.02, 6.8], [x + 0.58, 6.8]], role: x === 2.8 ? 'note' : 'accent' });
  sh.push({ kind: 'arrow', points: [[14.3, 5.98], [14.3, 3.42]], role: 'note' });
  for (const x of [12.4, 9.2, 6.0]) sh.push({ kind: 'arrow', points: [[x + 0.58, 2.6], [x + 0.02, 2.6]], role: 'note' });
  // 앞 시험이 뒤 시험에 주는 것
  sh.push(T([3.1, 5.25], 'v0.2', { size: 's', role: 'note' }));
  sh.push(T([6.3, 5.25], '(s,d)·접선', { size: 's', role: 'zone' }));
  sh.push(T([9.5, 5.25], '곡선 경계', { size: 's', role: 'zone' }));
  sh.push(T([12.7, 5.25], '사선 접합', { size: 's', role: 'zone' }));
  sh.push(T([14.1, 4.5], '지지 사슬', { size: 's', role: 'note', anchor: 'end' }));
  sh.push(T([12.7, 1.15], 'at 일반화', { size: 's', role: 'note' }));
  sh.push(T([9.5, 1.15], '전이 부재', { size: 's', role: 'note' }));
  sh.push(T([6.3, 1.15], '기운 부재', { size: 's', role: 'note' }));
  // 기다리는 결정
  sh.push(T([14.3, 8.2], '보·뷰 결정 뒤', { size: 's', role: 'ghost' }));
  sh.push(T([7.9, 3.85], 'O6 결정 뒤', { size: 's', role: 'ghost' }));
  sh.push(T([4.7, 3.85], '매스 정의 뒤', { size: 's', role: 'ghost' }));
  return sh;
}

const COLS = ['O1', 'O2', 'O3', 'O4', 'O5', 'O6', '레벨', '정렬', '맞댐', '지지', '경계', '뚫음', '뷰'];
const MATRIX = [
  ['T1 곡선 경로', { O3: 'G', 레벨: 'U', 정렬: 'G', 지지: 'U', 경계: 'U', 뷰: 'U' }],
  ['T2 곡선 벽', { O3: 'U', 레벨: 'U', 정렬: 'U', 맞댐: 'G', 경계: 'G', 뚫음: 'G', 뷰: 'U' }],
  ['T3 여러 격자', { O1: 'U', O2: 'G', 레벨: 'U', 정렬: 'G', 맞댐: 'G', 지지: 'U', 경계: 'U', 뷰: 'U' }],
  ['T4 여러 층', { O1: 'U', 레벨: 'G', 정렬: 'U', 맞댐: 'U', 지지: 'G', 경계: 'G', 뚫음: 'G', 뷰: 'G' }],
  ['T5 불규칙 지지', { O5: 'G', 레벨: 'U', 정렬: 'G', 맞댐: 'U', 지지: 'G', 경계: 'G', 뷰: 'U' }],
  ['T6 내민 층', { O1: 'U', O3: 'U', O6: 'G', 레벨: 'U', 정렬: 'U', 지지: 'G', 뷰: 'G' }],
  ['T7 형식 패턴', { O3: 'U', O5: 'U', O6: 'G', 정렬: 'U', 맞댐: 'G', 지지: 'G', 뷰: 'U' }],
  ['T8 면 위 격자', { O4: 'G', O6: 'G', 레벨: 'G', 정렬: 'G', 지지: 'U', 뷰: 'G' }],
];
function matrixDiagram() {
  const sh = [];
  const cx = (j) => 4.4 + j * 1.0;
  const ry = (i) => 7.9 - i * 0.95;
  sh.push({ kind: 'polygon', points: rect(3.85, 0.6, 9.95, 8.4), role: 'ghost' });
  sh.push({ kind: 'polygon', points: rect(10.85, 0.6, 15.95, 8.4), role: 'ghost' });
  COLS.forEach((c, j) => sh.push(T([cx(j), 9.0], c, { size: 's' })));
  sh.push(T([6.9, 9.75], '잣대(#27)와 레벨', { size: 's', role: 'note' }));
  sh.push(T([13.4, 9.75], '관계(ADR-0014)', { size: 's', role: 'note' }));
  sh.push(T([16.4, 9.75], '뷰', { size: 's', role: 'note' }));
  MATRIX.forEach(([name, cells], i) => {
    sh.push(T([0.2, ry(i)], name, { size: 's', anchor: 'start' }));
    sh.push({ kind: 'polyline', points: [[0.2, ry(i) - 0.47], [16.9, ry(i) - 0.47]], role: 'grid' });
    COLS.forEach((c, j) => {
      if (!cells[c]) return;
      sh.push(cells[c] === 'G' ? { kind: 'dot', at: [cx(j), ry(i)], role: 'accent' } : { kind: 'dot', at: [cx(j), ry(i)], role: 'ghost' });
    });
  });
  return sh;
}
// 열마다 빈칸 예상 수(본문 문장과 맞춰 보기용)
const gapCount = Object.fromEntries(COLS.map((c) => [c, MATRIX.filter(([, m]) => m[c] === 'G').length]));

function runbookDiagram() {
  const sh = [];
  const top = [[0.3, '카드', 'GT-n, 선행'], [4.1, 'plan.json', '값마다 src'], [7.9, 'figures.mjs', '계산·검사'], [11.7, '도판', '평면·단면 4+']];
  const bot = [[11.7, '빈칸 장부', 'G20~, 무리'], [7.9, '개선점', '카드 ≤2 · D-'], [4.1, '회의', '평가·결정'], [0.3, '정의서', 'v0.x · 가설']];
  top.forEach(([x, l, s], i) => sh.push(...box(x, 5.0, x + 2.8, 6.8, i === 1 ? 'zone' : 'mass', l, s)));
  bot.forEach(([x, l, s], i) => sh.push(...box(x, 1.2, x + 2.8, 3.0, i === 0 ? 'zone' : 'mass', l, s)));
  for (const x of [3.1, 6.9, 10.7]) sh.push({ kind: 'arrow', points: [[x + 0.05, 5.9], [x + 0.95, 5.9]], role: 'note' });
  sh.push({ kind: 'arrow', points: [[13.1, 4.98], [13.1, 3.02]], role: 'note' });
  for (const x of [10.7, 6.9, 3.1]) sh.push({ kind: 'arrow', points: [[x + 0.95, 2.1], [x + 0.05, 2.1]], role: 'note' });
  sh.push({ kind: 'arrow', points: [[1.7, 3.02], [1.7, 4.98]], role: 'accent' });
  sh.push(T([2.0, 4.0], '다음 시험·다시 그리기', { size: 's', role: 'zone', anchor: 'start' }));
  return sh;
}

// ---------- 출처와 주장 ----------
const sources = [
  { id: 'S1', title: '회의록 2026-12-09 저녁 회의 (저장소 브랜치 claude/secretary-meeting-20261209 의 meetings/2026-12-09-evening.md)', kind: '원전' },
  { id: 'S2', title: '이슈 #33 본문 "[research] 생성 시험 유형표" (GitHub lvnovrthts/archlang)', url: 'https://github.com/lvnovrthts/archlang/issues/33', kind: '원전' },
  { id: 'S3', title: 'R-2026-12-09-plan-from-spec: 명세로 평면 한 장 그리기 (#17, research/reports/2026-12-09-plan-from-spec/ 의 data.json·plan.json)', kind: '원전' },
  { id: 'S4', title: 'R-2026-12-09-two-room-plan-section: 두 실 평면과 단면 (#29, research/reports/2026-12-09-two-room-plan-section/ 의 data.json·plan.json·figures.mjs)', kind: '원전' },
  { id: 'S5', title: 'R-2026-12-10-definitions-v02: 정의서 v0.2 (#31, 브랜치 claude/research-31-definitions-v02)', kind: '원전' },
  { id: 'S6', title: 'R-2026-12-10-boundary-face-segment: 실 경계를 벽 면의 구간으로 (#32, 브랜치 claude/research-32-boundary-face-segment)', kind: '원전' },
  { id: 'S7', title: 'R-2026-12-09-orders-beyond-axis: 축 밖의 질서 (#27, research/reports/2026-12-09-orders-beyond-axis/). 실제 건물 사례와 IFC 원문은 이 보고서의 주장을 재인용', kind: '원전' },
  { id: 'S8', title: '요소 정의서 research/elements/ (main 의 v0.1 과 #31 브랜치의 v0.2): EL-IfcColumn-column, EL-IfcSlab-slab, EL-IfcSpace-space, EL-IfcWall-wall, EL-X-axis', kind: '원전' },
  { id: 'S9', title: 'ADR 초안 docs/adr/ADR-0013(원자 목록 v1), ADR-0014(관계 목록 v0), ADR-0016(실 윤곽 원본) (main)', kind: '원전' },
  { id: 'S10', title: '이슈 #34 본문 "[research] 생성 시험 유형 1: 곡선 경로 위 기둥과 캔틸레버 판" (GitHub lvnovrthts/archlang)', url: 'https://github.com/lvnovrthts/archlang/issues/34', kind: '원전' },
  { id: 'S11', title: '작성자의 일반 지식과 추론 (검증 필요)', kind: '추정' },
];
const V = 'research (저장소 파일 열람)';
const c = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : V });
const claims = [
  c('C1', '책임자는 축 밖으로 나가는 것, 곡선으로 만들어지는 매스, 여러 축이 들어가는 것처럼 실험할 경우가 많으니 유형화해서 유형별로 시험하고 개선점을 혼자 찾아보라고 했다.', 'S1', '논의와 결정 2', '원문확인', '유형화를 어느 정도 해서 유형별 테스트를 하고 개선점을 혼자서 찾아봐도 좋을 듯'),
  c('C2', '12-09 회의는 생성 시험 두 번의 빈칸 19곳을 기본값 빈칸, 관계 모델의 구멍, 원자 목록의 빈 자리 세 무리로 나누고 각각 #31, #32, 12-12 조립 회의(원자 목록 M1)에 맡겼다.', 'S1', '논의와 결정 2', '원문확인'),
  c('C3', '책임자는 #29 평가에서 막힌 부분을 다음에 어떻게 풀어 나갈지가 커밋·다시 판정보다 중요하다고 했다.', 'S1', '카드 평가 표 #29 메모', '원문확인', '막힌 부분을 그 다음에 어떻게 나아가야 할지를 생각하는 게 중요하지'),
  c('C4', '12-09 회의는 #27 을 커밋하며 트러스는 질서가 아니라 잣대 위의 형식 패턴이고, 질서 부류의 범위는 토요일 조립 회의에서 정한다고 적었다.', 'S1', '카드 평가 표 #27 메모, 결정 목록', '원문확인'),
  c('C5', '12-09 회의록은 금요일 12/11 칸이 비어 있고, #33 이 낸 유형별 시험 카드와 "다시"로 채운다고 적었다.', 'S1', '현황 요약 페이스 경고, 내일 할 일 버퍼', '원문확인'),
  c('C6', '12-12 조립 회의의 안건은 원자 목록(M1) 확정, 곧 질서 부류 범위, 보, 뷰, 건축적 부분이 요구하는 새 원자다.', 'S1', '열린 질문 / 다음 안건', '원문확인'),
  c('C7', '#33 은 지금까지의 생성 시험(#17 방 하나 평면, #29 두 실 평면 + 단면)이 둘 다 직교 축 위였다고 적는다.', 'S2', '배경', '원문확인'),
  c('C8', '#34 는 곡선 매스의 중심선에서 딴 경로(O3) 위에 기둥을 놓고 받침 축에서 내민 캔틸레버 판을 둔 평면 하나·단면 하나를 첫 유형 시험으로 묻고, 선행을 #31·#33 으로 둔다.', 'S10', '질문 1, 선행', '원문확인'),
  c('C9', '#34 는 가져올 것으로 빈칸 목록(G20~), #27 견본 DSL 한 줄씩의 점검표, 개선점과 다음 시험 카드 후보 최대 2개를 든다.', 'S10', '가져올 것', '원문확인'),
  c('C10', '#17 은 값을 세 단계로 골랐다: 정의서 기본값, 기본값 없는 필수 칸의 입력, 명세가 규칙을 주지 않을 때의 임시 값과 빈칸 번호. 값마다 출처(src)를 달았다.', 'S3', '1절 시험의 조건 둘째 문단, 표 1', '원문확인'),
  c('C11', '#17 의 빈칸 11곳은 그림 모양을 바꾸는 것(G3·G4·G5·G7), 데이터만 모호한 것, 정의서 바깥에 걸친 것으로 나뉘고, 모양을 바꾸는 넷은 두 요소 사이나 요소와 방향 사이에서 생긴다.', 'S3', '5절 마지막 두 문단, 결론 둘째 문단', '원문확인'),
  c('C12', '#29 는 #17 빈칸 11곳 가운데 10곳을 다시 만났고 새 빈칸 8곳(G12~G19)을 찾았다.', 'S4', '요약 2줄, 표 2·표 3', '원문확인'),
  c('C13', '#29 에서 단면은 평면이 숨긴 빈칸, 곧 벽·기둥 위끝과 위 슬래브의 겹침(G12), 단면 뷰의 매개변수(G13), 단면의 문짝(G14)을 드러냈고, 평면에서 사소했던 슬래브 가장자리(G10)가 외벽 모양이 되었다.', 'S4', '결론 둘째 문단, 표 3', '원문확인'),
  c('C14', '#29 에서 T 접합은 "벽 하나 = 인접 하나"를 깨, 경계에 반대편을 적지 않으면 두 실이 외벽으로도 인접한다고 계산됐다(G16).', 'S4', '관계 표기 절 셋째 문단, 그림 4', '원문확인'),
  c('C15', '#29 plan.json 의 최상위 칸은 id, version, status, owner, updated, issue, based_on, note, hypothesis, elements, relations, views, gaps 이고, 요소 매개변수는 {v, src} 에 필요하면 gap·temp·hypothesis 를 단다.', 'S4', 'plan.json 최상위 키와 note', '원문확인'),
  c('C16', '#29 plan.json 의 빈칸 항목은 id, again(다시 만났나), title, where(어느 정의서의 어느 칸), temp(임시 값), options(선택지), this_test(이번 시험에서) 칸을 가진다.', 'S4', 'plan.json gaps 배열', '원문확인'),
  c('C17', '#29 의 figures.mjs 는 plan.json 하나에서 평면과 단면을 계산하고, 안목 면적과 인접 행을 다시 계산해 plan.json 의 값과 맞는지 검사한다.', 'S4', '평면 절 첫 문단, 시험의 조건 절 마지막 문단', '원문확인'),
  c('C18', '#31 은 빈칸 19곳을 닫힘 4, 작업 가설로 닫힘 6, 다른 카드로 9 로 판정했다.', 'S5', '표 1 빈칸 판정표', '원문확인'),
  c('C19', '#31 은 #29 plan.json 을 v0.2 로 다시 써서 gap 표시 칸 74 → 38, temp 칸 18 → 5, 작업 가설 칸 12 → 30 으로 바뀐 것을 스크립트로 셌다.', 'S5', '표 3', '원문확인'),
  c('C20', '#31 은 위끝 규칙이 "바로 위 수평 부재"를 찾으므로 보가 원자 목록에 들어와야 규칙이 닫힌다고 결론짓고, 보가 있는 생성 시험(라멘 한 칸)을 남은 일로 적었다.', 'S5', '결론 셋째·넷째 문단', '원문확인'),
  c('C21', '#32 에서 경계를 벽 단위로 적으면 T 접합의 잘못된 인접이 그대로 나오고, 면 단위는 #29 에서만 맞고 엇갈린 칸막이 변형에서 틀리며, 면의 구간 단위는 두 평면 모두에서 맞았다.', 'S6', '요약 2~3줄, 표 2', '원문확인'),
  c('C22', '#32 는 인접의 정답을 경계 행과 따로 실의 축 윤곽 기하에서 계산해, 언어에서 계산한 인접과 맞춰 봤다.', 'S6', '인접을 다시 계산하면 절 둘째 문단', '원문확인'),
  c('C23', '#32 는 인접(adjoins)을 저장하지 않고 경계에서 계산하는 파생 관계로 표시하는 안을 냈다.', 'S6', '경계만 적고 나머지는 계산한다 절, G18', '원문확인'),
  c('C24', '#27 은 구조 형식 열 가지를 판정해 지금의 축·격자로 다 적히는 것은 라멘과 방사형(·벽식)뿐이라고 결론지었다.', 'S7', '요약 1줄, 2절 구조 형식 × 질서 표', '원문확인'),
  c('C25', '#27 은 라멘 밖 형식이 선 위의 거리(경로, O3), 면 위의 좌표(면 위 격자, O4), 축 없는 점(점 질서, O5) 가운데 하나 이상으로 자리를 얻고, 트러스·다발 같은 형식 패턴(O6)이 따로 남는다고 정리했다.', 'S7', '2절 마지막 문단, 3절 부류 표', '원문확인'),
  c('C26', '#27 은 매스에 맞춰 질서를 만드는 액션 12개의 견본 DSL 을 적었다. 예: `path P1 traces mass M1 (mid e_in, e_out)`, `column C3 aligns path P1 @ s=13, d=+3`.', 'S7', '4절 질서 액션 표', '원문확인'),
  c('C27', '#27 의 표에서 캔틸레버는 기둥은 받침 축이 놓고 판 가장자리는 받침 축에서 잰 거리(O3 의 d) 또는 #24 K2 의 자르기로 정해진다.', 'S7', '2절 표 캔틸레버 행, 그림 F3 a', '원문확인'),
  c('C28', 'IFC 4.3 의 IfcLinearPlacement 는 객체의 위치와 축 방향을 곡선에 대한 참조로 정하는 배치다(#27 C11 재인용).', 'S7', '#27 C11 (IFC 4.3.2 8.7.3.13 의미 정의, 원문확인)', '원문확인'),
  c('C29', 'IFC 의 방사 격자(RADIAL)는 곧은 u축과 중심을 공유하는 동심 원호 v축으로 된다(#27 C8 재인용).', 'S7', '#27 C8 (IFC 4.3.2 5.4.2.13.2, 원문확인)', '원문확인'),
  c('C30', '허스트 타워 다이아그리드는 네 면을 잇는 삼각형 트러스 망이고, 노드는 네 층 간격·40ft 모듈로 놓인다(#27 C25·C26 재인용).', 'S7', '#27 C25, C26 (STRUCTURE magazine 2006-02 p.27, 원문확인)', '원문확인'),
  c('C31', '빌바오 구겐하임은 매스 면에서 띄운 오프셋 면 위에 약 3m × 3m 강골을 짰다(#27 C36·C37 재인용).', 'S7', '#27 C36, C37 (#24 C31·C33, Modern Steel Construction 1998-07, 원문확인)', '원문확인'),
  c('C32', '센다이 미디어테크는 크기가 고르지 않은 튜브 13개를 기능에 따라 불규칙하게 놓고, 바닥판은 보 없이 그 사이에 걸었다(#27 C38·C39 재인용).', 'S7', '#27 C38, C39 (위키백과, 2차자료)', '2차자료'),
  c('C33', 'CCTV 본사는 기둥 열을 2개 층 깊이 트러스로 전이하고 돌출부 층을 탑에서 캔틸레버로 냈다(#27 C41 재인용).', 'S7', '#27 C41 (ENR 2008, 2차자료)', '2차자료'),
  c('C34', '윌리스 타워는 튜브 아홉을 3×3 으로 묶었고 튜브마다 끝나는 층이 다르다(#27 C30·C31 재인용).', 'S7', '#27 C30, C31 (AISC 뉴스·Designing Buildings Wiki, 2차자료)', '2차자료'),
  c('C35', '곡면 지지 구조 연구(슐링 외 2018)에서 부재는 기준 면에 수직으로 서고 면 위 곡선망을 따른다(#27 C34·C35 재인용).', 'S7', '#27 C34, C35 (논문 초록, 2절·3.1절, 원문확인)', '원문확인'),
  c('C36', '기둥 정의서의 위치 칸 at 은 v0.1·v0.2 모두 "축 이름 2개"(교점)뿐이다.', 'S8', 'EL-IfcColumn-column §4 at 행 (main v0.1, #31 v0.2 62행)', '원문확인'),
  c('C37', '슬래브 정의서의 윤곽은 v0.1·v0.2 모두 "닫힌 수평 다각형, 직선 변"이다.', 'S8', 'EL-IfcSlab-slab §4 outline 행 (main v0.1, #31 v0.2 61행)', '원문확인'),
  c('C38', '실 정의서의 축 윤곽은 "닫힌 수평 다각형, 각 변은 경계 요소의 기준선 위"다.', 'S8', 'EL-IfcSpace-space §4 outline 행 (main)', '원문확인'),
  c('C39', '벽 정의서의 경로는 열린 폴리라인이고, 곡선 벽은 원호 구간으로 적는다(IFC 는 IfcCircle 기반이라고 적음).', 'S8', 'EL-IfcWall-wall §4 path 행 (main)', '원문확인'),
  c('C40', '축 정의서의 곡선은 직선(두 점) 또는 원호(중심·반지름·시작·끝 각)뿐이다.', 'S8', 'EL-X-axis §4 curve 행 (main)', '원문확인'),
  c('C41', 'ADR-0014 초안의 관계 목록 v0 은 뚫음, 채움, 맞댐, 지지, 둘러쌈, 정렬, 포함, 인접, 파생의 아홉이다.', 'S9', 'ADR-0014 결정 1', '원문확인'),
  c('C42', 'ADR-0013 초안은 계단을 복합으로 두고, 계단 단은 기운 요소라 ADR-0005 결정 1 의 범위 밖과 함께 보류했다.', 'S9', 'ADR-0013 결정 5', '원문확인'),
  c('C43', 'ADR-0016 초안은 실 윤곽의 원본을 축 윤곽으로 두고, 실의 변이 경계 요소(벽)의 기준선 위에 놓인다고 정했다.', 'S9', 'ADR-0016 결정 1', '원문확인'),
  c('C44', '#24 는 매스가 질서의 매개변수를 혼자 정하지 않고 범위만 제약한다고 정리했다(#27 C48 재인용).', 'S7', '#27 C48 (#24 2절 조건 × 질서 표, 원문확인)', '원문확인'),
  c('C45', '한 시험에 새 변수(새 잣대나 새 원자)를 하나만 더하면 새로 생긴 빈칸의 원인을 그 변수로 좁힐 수 있다.', 'S11', '', '추정'),
  c('C46', '같은 날 두 생성 시험을 병렬로 돌리면 둘 다 다음 전역 번호(예: G20)부터 빈칸을 매겨 번호가 겹칠 수 있다.', 'S11', '', '추정'),
  c('C47', '곡선 변을 다각형으로 근사하면 면적과 경계 구간의 s(현 길이 대 호 길이)가 분할 수에 따라 달라진다.', 'S11', '', '추정'),
  c('C48', '곡면 외피·다이아그리드의 면 위 격자는 기준 면, 곧 매스 면의 정의가 있어야 적을 수 있고, 매스의 형태 정의는 5단계의 일이다.', 'S11', '', '추정'),
  c('C49', '보와 뷰가 정해지기 전에 여러 층 시험을 돌리면 작업 가설 위에 작업 가설이 쌓여 빈칸의 원인을 가르기 어렵다.', 'S11', '', '추정'),
];

// ---------- 유형표 ----------
const typeRows = [
  ['T0 직교 격자 (완료)', '#17 방 하나, #29 두 실 + 단면', '정의서 10, 관계 8종', 'O1', 'G1~G19 (10곳 닫힘) [C12, C18]', '-', '-', '-'],
  ['T1 곡선 경로 위 기둥과 캔틸레버 판', '원호 띠 매스 M1 의 중심선에서 딴 경로 P1, s 6m 간격 기둥 두 줄, 바깥으로 3m 내민 판. 평면 + 경로에 수직인 단면 (그림 1 a, 그림 5·6)', '기둥·슬래브·레벨·실 / 정렬(경로 @ s, d)·지지·둘러쌈', 'O3 (+ K2)', '기둥 위치 칸이 교점뿐 [C36], 슬래브 윤곽이 직선 변뿐 [C37], 매스에서 따기(traces)의 입력, 기둥의 국소 방향, 판 가장자리 d 대 자르기 [C27]', '중', '#31, #33', '축 밖 · 곡선 매스'],
  ['T2 곡선 벽이 둘러싼 실', '경로 P1 을 ±2m 띄운 곡선 벽 둘과 끝벽 둘, 곡선 벽의 창 하나, 끝벽의 문 하나, 실 하나 (그림 1 b)', '벽(원호 경로)·개구부·창·문·실·슬래브 / 둘러쌈(면의 구간)·뚫음·채움·맞댐', 'O3 (offsets)', '실 윤곽이 다각형 [C38, C43], 경계 구간 s 의 호 길이 [C21, C47], 곡선 벽 위 평평한 창, 곡선–직선 L 정리', '중', 'T1, #32', '곡선 매스'],
  ['T3 여러 격자가 만나는 평면', '직교 격자 G1 과 30° 돌린 격자 G2 가 한 기둥을 공유하고, 둘 사이에 쐐기 실이 남는 평면 (그림 1 c)', '격자 둘·축·기둥·벽·실 / 정렬(두 격자)·맞댐(사선 T·L)·둘러쌈', 'O1 + O1 회전 (+ O2)', '겹친 자리를 어느 격자가 통제하나, 사선 접합의 정리, 격자 축 방향(G2)과 이름 충돌, 쐐기 실의 축 윤곽', '중상', 'T1, #31(ADR-0017)', '여러 축'],
  ['T4 여러 층과 단면', '세 레벨, 보가 받치는 슬래브, 2개 층 높이 보이드(슬래브 개구부), 층마다 다른 실 (그림 1 d)', '레벨·슬래브·보·기둥·슬래브 개구부·실 / 지지 사슬·뚫음(숙주 슬래브)·포함', 'O1 + 레벨', '보 원자 [C20], 단면 뷰(G13) [C13], 두 층 높이 실의 층 소속, 슬래브 개구부 좌표', '중', '12-12 결정(보·뷰)', '-'],
  ['T5 불규칙 지지', '축 없이 이름 붙은 점 K1~K6 에 지름이 다른 기둥, 보 없는 판, 축에 놓이지 않은 벽 (그림 2 a)', '점 질서·기둥(원)·슬래브·벽·실 / 정렬(점)·지지(판 → 기둥)·둘러쌈', 'O5', '기둥 위치 칸 [C36], 축 없는 벽의 실 윤곽 원본 [C43], 보 없는 지지 사슬', '중상', 'T1, T3', '축 밖'],
  ['T6 내민 층과 전이', '두 층 위에 8m 내민 한 층, 한 층 깊이 트러스가 받침 (그림 2 b)', '레벨·기둥(끊김)·보·슬래브 / 지지(기둥 → 보)·정렬', 'O1 + O3 d + O6', '수직 부재의 아래끝 규칙, 전이 부재(O6) [C4], 가장자리 d 대 자르기', '상', 'T1, T4', '축 밖'],
  ['T7 형식 패턴', '경로 위 세 점의 2×2 다발 기둥과 그 사이 워런 트러스 (그림 2 c)', '기둥·보(현)·사재 / 정렬·지지·조립(목록에 없음)', 'O3 + O5 + O6', 'O6 의 자리 [C4, C25], 기운 부재가 범위 밖 [C42], 묶음(조립) 관계가 관계 목록에 없음 [C41]', '상', 'T6, #27 결정 1', '축 밖'],
  ['T8 면 위 격자', '다이아그리드 외피를 펼친 입면: 둘레 6m·두 층마다 노드 (그림 2 d)', '부재·레벨 / 정렬(면 @ u, v)·지지', 'O4 (+ 레벨, O6)', '기준 면(매스 면) 정의 [C48], 기운 부재 [C42], 펼친 입면 뷰', '최상', 'T6, T7, 매스 정의(5단계)', '축 밖 · 곡선 매스'],
];

// ---------- data.json ----------
const data = {
  id: 'R-2026-12-10-generation-test-typology',
  title: '생성 시험 유형표: 무엇을 어떤 순서로 그려 볼 것인가',
  date: '2026-12-10',
  dept: 'research',
  issue: 33,
  summary: [
    '생성 시험(정의서만으로 도면을 그려 빈칸을 찾는 시험)을 여덟 유형으로 나눴다. 기준은 "정의서의 칸이 처음 모자라는 자리"다. 축 밖(T1·T5~T8), 곡선 매스(T1·T2·T8), 여러 축(T3)이 각각 한 줄 이상이다.',
    '순서: T1 곡선 경로 위 기둥과 캔틸레버(#34) → T2 곡선 벽이 둘러싼 실 → T3 여러 격자가 만나는 평면. 여러 층(T4)과 형식 패턴(T7)·면 위 격자(T8)는 12-12 결정과 매스 정의 뒤로.',
    '시험 한 번이 남길 것(runbook 초안): 값마다 출처를 단 plan.json, 그것만 읽어 도판과 검사를 계산하는 figures.mjs, 전역 번호 빈칸 장부(무리·모양 여부·다음 처리), 다음 카드 후보 최대 2, 표시 칸 수.',
    '카드 초안 3장(T2·T3·T4)과 결정 요청 3건. 가장 중요한 것 D-012: 유형표와 순서를 채택하고 runbook 은 T1~T3 세 번 써 본 뒤 템플릿으로 올린다(추천).',
    `주장 ${claims.length}개: 원문확인 ${claims.filter((x) => x.grade === '원문확인').length} / 2차자료 ${claims.filter((x) => x.grade === '2차자료').length} / 추정 ${claims.filter((x) => x.grade === '추정').length}. 근거는 저장소의 보고서·정의서·회의록이고, 실제 건물은 #27 재인용이다.`,
  ],
  abstract:
    '생성 시험은 엔진 없이 요소 정의서와 관계 목록만으로 도면을 그려 보고, 명세가 값을 정하지 못해 임시로 골라야 한 자리, 곧 빈칸을 찾는 시험이다. 지금까지 두 번(#17 방 하나, #29 두 실과 단면)은 모두 직교 격자 위였다. 12-09 회의에서 책임자는 축 밖의 질서, 곡선 매스, 여러 축이 들어가는 경우를 유형으로 나눠 시험하고 개선점을 스스로 찾으라고 했다. 이 보고서는 세 가지에 답한다. 첫째, 시험할 건물의 경우를 여덟 유형으로 나눴다. 나눈 기준은 건물의 용도가 아니라 "지금 정의서의 칸이 처음 모자라는 자리"이고, #27 의 잣대(경로, 면 위 격자, 점 질서, 형식 패턴)와 정의서의 위치·윤곽 칸이 그 자리를 알려 준다. 둘째, 순서는 곡선 경로 위 기둥과 캔틸레버(T1, #34) → 곡선 벽이 둘러싼 실(T2) → 여러 격자가 만나는 평면(T3)으로 시작한다. 앞 시험이 정한 칸을 뒤 시험이 그대로 쓰도록 짰고, 보·뷰·형식 패턴·매스처럼 회의 결정이나 뒤 단계를 기다려야 하는 유형은 뒤에 두었다. 셋째, 시험 한 번이 남길 것을 runbook 초안으로 적었다. 값마다 출처를 단 plan.json, 그 파일 하나에서 도판과 검사를 계산하는 스크립트, 전역 번호로 매긴 빈칸 장부, 그리고 다음 카드 후보 둘 이하다. 다음 세 시험의 카드 초안(T2·T3·T4)을 함께 낸다.',
  questions: [
    '명세로 그려 봐야 할 건물의 경우를 유형으로 나누면 무엇인가(축 밖 질서, 곡선 매스, 여러 축·격자가 만나는 평면, 여러 층과 단면, 캔틸레버, 불규칙 지지 등)?',
    '유형마다 무엇을 시험하나(어느 정의서·관계·#27 잣대를 쓰나), 어떤 순서로 돌리나?',
    '에이전트가 혼자 시험을 돌리고 개선점을 다음 카드로 이어 가려면 한 번의 시험이 무엇을 남겨야 하나?',
  ],
  method:
    '새 외부 자료보다 저장소 안의 기록을 먼저 읽었다. 생성 시험 네 장(#17, #29, #31, #32)의 보고서와 plan.json 을 열어 시험이 무엇을 남겼는지(칸, 빈칸 항목, 검사 방식, 표시 칸 수)를 모았고, #27 의 구조 형식 × 질서 표와 질서 액션 견본, 12-09 회의록, 이슈 #33·#34 본문, 요소 정의서(main 의 v0.1 과 #31 브랜치의 v0.2)의 위치·윤곽 칸, ADR-0013·0014·0016 초안을 읽었다. 아직 main 에 없는 자료는 카드 브랜치에서 git show 로 읽었다. 유형은 "어느 칸이 처음 모자라는가"로 나눴고, 예상 빈칸은 정의서 칸의 글자와 대조해 적었다. 실제 건물 사례는 #27 이 확인한 주장을 등급 그대로 재인용했다. 대표 장면은 원본 도판을 옮기지 않고 보고서 폴더의 gen.mjs 가 좌표를 계산해 그렸다(같은 축척, 단위 m, y 위 +). IFC 의 IfcWall 원문(곡선 벽 축 표현)을 확인하려 했으나 접속 승인 시간이 지나 열지 못했다.',
  sections: [
    {
      title: '1. 지금까지의 시험과 남은 경우',
      body: [
        '**생성 시험**은 엔진 없이 정의서의 칸만으로 도면을 그려 보는 일이고, 계약만으로 그림이 나오지 않는 자리가 **빈칸**, 곧 명세가 값이나 규칙을 주지 않아 임시로 골라야 했던 자리다. #17 은 값을 정의서 기본값, 필수 입력, 임시 값의 세 단계로 고르고 임시 값마다 빈칸 번호를 달았다 [C10]. 그렇게 방 하나에서 빈칸 열하나를 [C11], #29 는 두 실과 단면에서 새 빈칸 여덟을 찾았다 [C12]. #31 은 열아홉 가운데 열을 닫았고 [C18], #32 는 관계 쪽 빈칸을 경계 = 면의 구간이라는 한 규칙으로 정리했다 [C21, C23].',
        '그러나 두 시험 모두 직교 격자 위였다 [C7]. #27 은 구조 형식 열 가지를 판정해, 지금의 축·격자로 자리가 다 적히는 것은 라멘과 방사형(·벽식)뿐이라고 했다 [C24]. 나머지는 선 위의 거리(경로), 면 위의 좌표(면 위 격자), 축 없는 점(점 질서)이 있어야 자리를 얻고, 트러스·다발 같은 형식 패턴이 따로 남는다 [C25]. 우리 말로 바꾸면, 지금까지의 시험은 계약 가운데 가장 쉬운 구역만 걸어 본 것이다.',
        '책임자는 이 남은 경우들을 유형으로 나눠 시험하고 개선점을 스스로 찾으라고 했다 [C1]. 같은 회의에서 "막힌 부분을 다음에 어떻게 풀어 나갈지가 중요하다"고도 했다 [C3]. 그래서 이 보고서에서 유형화의 목적은 분류 자체가 아니라, 다음에 막힐 자리를 미리 골라 한 번에 하나씩 막혀 보는 순서를 만드는 것이다.',
        '유형을 나누는 기준은 건물의 용도가 아니라 **처음 모자라는 칸**, 곧 그 경우를 그리려 할 때 정의서나 관계 목록에서 가장 먼저 값을 줄 수 없는 칸이다. 같은 칸에서 막히는 경우는 한 유형으로 묶었다. 예컨대 곡선 매스 위 기둥 열과 캔틸레버 판은 둘 다 "축에서 잰 거리"가 없어서 막히므로 한 유형(T1)이다. 반대로 곡선 매스라도 기둥이 아니라 벽이 곡선이면 막히는 칸이 실 윤곽으로 바뀌므로 다른 유형(T2)이다. 이 시험 유형은 research/types 의 용도·형식 유형 카드와 이름이 겹치므로 따로 GT 로 부르기를 제안한다(결정 요청 D-012b).',
      ],
    },
    {
      title: '2. 생성 시험 유형표: 여덟 유형',
      body: [
        '유형은 직교 기준(T0, 이미 함) 밖에 여덟이다. 표 1 은 유형마다 대표 장면, 쓰는 원자와 관계, #27 의 잣대, 예상 빈칸, 난이도, 선행을 적는다. 마지막 칸은 12-09 회의에서 책임자가 든 세 경우(축 밖, 곡선 매스, 여러 축)와의 대응이다 [C1]. 축 밖은 다섯 유형(T1, T5~T8), 곡선 매스는 세 유형(T1, T2, T8), 여러 축은 T3 에 들어간다. 계단과 경사 요소는 원자 목록이 보류한 범위 밖이라 유형에 넣지 않았다 [C42].',
        { table: { caption: '표 1. 생성 시험 유형표. 예상 빈칸은 정의서 칸과 대조한 예상이고 시험이 확인한다. 난이도는 우리 판단(새 잣대·원자 수와 3차원 여부). 잣대 O1~O6 은 #27 의 질서 부류 후보 [C25]', head: ['유형', '대표 장면', '원자 / 관계', '잣대', '예상 빈칸', '난이도', '선행', '회의의 말'], rows: typeRows } },
        { figure: 'F1' },
        '첫 네 유형은 하나씩 다른 칸을 건드린다. T1 은 기둥과 판의 자리를 경로 위 거리 (s, d)로 적어야 하는데, 기둥 정의서의 위치 칸은 교점 이름 둘뿐이고 [C36] 슬래브 윤곽은 직선 변뿐이다 [C37]. IFC 에는 곡선을 참조하는 배치가 이미 있다 [C28]. T2 는 벽 경로가 원호를 이미 받으므로 [C39] 벽은 그려지지만, 실 윤곽이 "다각형, 변은 벽 기준선 위"라서 [C38, C43] 곡선 벽을 따라갈 수 없다. T3 은 두 격자 각각은 지금 칸으로 적히지만, 둘이 만나는 기둥 하나와 사선 접합, 쐐기 실이 어느 격자에 속하는지를 정할 칸이 없다. 방사 격자는 IFC 에 있는 종류이고 [C29] 축 정의서가 원호를 이미 허용하므로 [C40] T3 의 변형으로 넣었다. T4 는 직교 격자이지만 보와 단면 뷰가 정해져야 그릴 수 있다 [C13, C20].',
        { figure: 'F2' },
        '뒤 네 유형은 실제 건물이 근거다. T5 는 기능이 정한 점에 튜브를 놓고 보 없이 판을 건 센다이 미디어테크의 꼴이다 [C32]. T6 은 기둥 열을 2개 층 깊이 트러스로 전이하고 돌출부를 캔틸레버로 낸 CCTV 본사의 꼴이다 [C33]. T7 은 튜브를 3×3 으로 묶고 끝나는 층을 달리한 윌리스 타워처럼 묶음의 모양이 질서처럼 보이는 경우다 [C34]. T8 은 노드를 층 간격과 둘레 모듈에 맞춘 허스트 타워의 다이아그리드 [C30], 매스 면에서 띄운 면 위에 강골을 짠 빌바오 [C31], 부재가 기준 면에 수직으로 서는 곡면 지지 구조 [C35] 의 꼴이다.',
        '유형과 칸의 대응을 한 장으로 모으면 어디가 가장 많이 흔들릴지 보인다. 그림 3 은 행이 유형, 열이 잣대·레벨·관계·뷰이고, 파란 점이 빈칸이 예상되는 칸이다 [F3]. 관계 목록 v0 의 아홉 관계 [C41] 가운데 정렬과 지지가 각각 네 유형에서 빈칸을 낼 것으로 보인다. 정렬은 "무엇에 맞추나"의 대상이 축 밖으로 넓어지기 때문이고, 지지는 보·무량판·전이처럼 받치는 사슬의 모양이 바뀌기 때문이다. 뷰는 세 유형(T4, T6, T8)에서 다시 막힐 것이다.',
        { figure: 'F3' },
      ],
    },
    {
      title: '3. 시험 순서: 쉬운 것에서 어려운 것으로',
      body: [
        '순서는 세 원칙으로 정했다. 첫째, 한 시험에 새 변수 하나만 더한다. 새로 생긴 빈칸의 원인을 그 변수로 좁힐 수 있기 때문이다 [C45]. 둘째, 앞 시험이 정한 칸을 뒤 시험이 그대로 쓴다. 셋째, 회의 결정을 기다려야 하는 유형은 그 결정 뒤에 둔다. 12-12 조립 회의가 질서 부류의 범위, 보, 뷰를 정하므로 [C4, C6], 그 칸이 꼭 필요한 유형은 넷째부터다. 결정 전에 돌리면 작업 가설 위에 작업 가설이 쌓인다 [C49].',
        { figure: 'F4' },
        '첫 세 시험은 T1 → T2 → T3 이다(그림 4). T1 은 #34 가 이미 묻는 장면이다 [C8]. 새 잣대 하나(경로)만 더하고 벽·문을 빼서, 빈칸의 원인이 경로로 좁혀진다. T1 이 경로 위 좌표 (s, d)와 기둥의 국소 방향(접선)을 정하면, T2 는 그것으로 곡선 벽의 경로, 개구부의 s, 경계 구간의 s 를 적는다. T2 는 #32 가 정리한 "경계 = 면의 구간" [C21] 을 곡선 위에서 다시 시험한다. 곡선을 다각형으로 근사하면 면적과 구간 s 가 분할 수에 따라 달라지므로 [C47], 원호 그대로 둘지 근사할지가 T2 의 핵심 빈칸이 될 것이다. T3 은 T1·T2 의 곡선 경계와 국소 방향을 받아, 두 질서가 한 평면에서 만나는 자리를 본다. 지금 접합 정리 규칙은 직교 위에서만 시험됐다 [C11].',
        '넷째부터는 결정을 기다린다. T4 여러 층은 직교이지만 보 원자와 단면 뷰가 12-12 에 정해진 뒤가 낫다 [C20, C13]. T5 불규칙 지지는 T1 에서 일반화한 위치 칸(교점 → 경로 → 점)을 쓰고, T6 내민 층은 T4 의 지지 사슬과 T1 의 d 를 함께 쓴다. T7 형식 패턴은 "트러스는 질서가 아니라 형식 패턴"이라는 회의의 말이 결정(#27 결정 요청 1)으로 굳은 뒤에 돌린다 [C4]. T8 면 위 격자는 매스 면의 정의가 있어야 기준 면을 적을 수 있어 [C48] 5단계 쪽 일과 맞물린다.',
        { table: { caption: '표 2. 시험 순서와 앞 시험이 뒤 시험에 주는 것. 일정은 제안이고 스케줄표는 회의가 정한다', head: ['순서', '유형', '쓰는 앞 결과', '뒤에 주는 것', '기다리는 것', '일정 제안'], rows: [
          ['1', 'T1 곡선 경로 (#34)', '정의서 v0.2 [C18]', '(s, d) 좌표, 국소 방향, 판 가장자리 규칙', '-', '목 14:07 (스케줄 그대로)'],
          ['2', 'T2 곡선 벽', 'T1 (s, d), #32 면의 구간', '곡선 경계·호 길이 s, 곡선 실 윤곽', '-', '금 12/11 [C5]'],
          ['3', 'T3 여러 격자', 'T1 국소 방향, T2 곡선 경계', '사선 접합, 격자 우선순위', '-', '토 12/12 이전'],
          ['4', 'T4 여러 층', 'v0.2 위끝 규칙', '지지 사슬, 단면 뷰 값', '보·뷰 결정(12-12)', '12-12 뒤'],
          ['5', 'T5 불규칙 지지', 'T1·T3 위치 칸', '점 위치, 축 없는 실 윤곽', '질서 부류 범위(12-12)', '다음 주'],
          ['6', 'T6 내민 층', 'T1 d, T4 지지 사슬', '아래끝 규칙, 전이 부재', '-', '다음 주'],
          ['7', 'T7 형식 패턴', 'T6 전이 부재', '조립 관계, 기운 부재', 'O6 결정(#27 결정 요청 1)', '결정 뒤'],
          ['8', 'T8 면 위 격자', 'T6·T7', '면 위 좌표, 펼친 입면 뷰', '매스 정의(5단계)', '5단계 무렵'],
        ] } },
        { h3: '첫 시험의 장면: #34 와 맞추기' },
        'T1 의 장면은 #34 의 질문을 그대로 그렸다 [C8]. 원호 띠 매스 M1 의 두 변 중간에서 경로 P1 을 따고, P1 을 s 6m 간격으로 나눠 d = −3, +1 에 기둥 두 줄을 놓고, 판은 바깥 기둥 열에서 3m 내민다(그림 5, 그림 6). #27 의 견본으로 적으면 `path P1 traces mass M1 (mid e_in, e_out)`, `path P1 divides (step~6)`, `column C1 aligns path P1 @ s=1.4, d=-3`, 그리고 판 가장자리는 `slab SL1 cut_by mass M1` 또는 `edge aligns path P1 @ d=+4` 다 [C26, C27].',
        { figure: 'F5' },
        { figure: 'F6' },
        '이 장면에서 예상하는 빈칸은 넷이다. 기둥의 위치 칸이 교점 이름뿐이라 `@ s, d` 를 받을 곳이 없다 [C36]. 판 윤곽이 직선 변뿐이라 원호 가장자리를 적지 못한다 [C37]. 매스는 원자가 아니라 범위를 제약하는 조건이므로 [C44] "매스에서 딴다"의 입력(변 e_in, e_out)이 어느 칸에 들어가는지 정해야 한다. 판 가장자리를 매스가 자를지(K2), 경로의 d 로 적을지는 #27 이 열어 둔 선택이다 [C27]. #34 는 이 넷을 G20 부터 번호를 매기고 [C9], 결과를 아래 4절의 규칙으로 남기면 된다.',
      ],
    },
    {
      title: '4. 시험 한 번이 남길 것 (runbook 초안)',
      body: [
        '시험 한 번은 다음 시험이 이어받을 수 있는 상태를 남겨야 한다. 지금까지의 시험은 이미 대부분을 그렇게 했다. #29 의 plan.json 은 값마다 출처(src)와 빈칸(gap)·임시 값(temp)·작업 가설을 달고 [C15], 빈칸마다 어디가 비었는지와 선택지를 적었다 [C16]. 스크립트는 그 파일 하나에서 도판을 계산하며 면적과 인접을 다시 계산해 맞춰 봤다 [C17]. #31 은 표시 칸의 수를 세어 정의서 개정의 효과를 보였고 [C19], #32 는 정답을 기하에서 따로 계산해 언어의 결과와 맞췄다 [C22]. runbook 초안(보고서 폴더의 runbook-draft.md)은 이 관행을 한 절차로 묶고 몇 칸을 더한다(그림 7).',
        { figure: 'F7' },
        { table: { caption: '표 3. 시험 한 번의 산출물. "선례"는 이미 한 시험, "더할 것"은 runbook 초안이 새로 요구하는 칸', head: ['산출물', '무엇', '선례', '더할 것'], rows: [
          ['plan.json', '요소·관계·뷰·빈칸. 값마다 {v, src} + gap·temp·hyp', '#17, #29 [C15]', 'test 칸(유형 GT-n, 선행, 정의서 커밋), dsl_check, checks, metrics'],
          ['figures.mjs', 'plan.json 하나에서 도판과 검사를 계산', '#29, #31 [C17]', '기하 정답과의 비교 [C22], 표시 칸 수 출력 [C19]'],
          ['빈칸 장부', '빈칸마다 어디·임시 값·선택지', '#29 gaps [C16]', 'cls(무리), shape(모양을 바꾸나), status, next(닫을 곳)'],
          ['다음 카드 후보', '최대 2, 이슈 형식(질문·가져올 것·선행)', '#34 가져올 것 [C9]', '후보마다 닫을 빈칸 번호'],
          ['decisions.md', '결정 요청 초안', '모든 카드', '빈칸 번호와 연결'],
        ] } },
        '빈칸 번호는 전역 일련번호로 매긴다. #29 는 #17 의 번호를 그대로 이어 G12 부터 매겼고, 다시 만난 빈칸은 같은 번호에 again 을 달았다 [C12, C16]. runbook 은 이것을 규칙으로 올린다. 새 빈칸은 장부의 마지막 번호 다음부터, 다시 만난 빈칸은 같은 번호, 닫힌 빈칸이 다시 열리면 같은 번호에 reopened 를 단다. 문제는 병렬이다. 같은 날 두 시험이 둘 다 G20 부터 매기면 번호가 겹친다 [C46]. 그래서 생성 시험 카드는 한 실행 슬롯에 하나씩 돌리거나, 시험 중에는 이슈 번호를 붙인 임시 번호(G34-1)를 쓰고 회의 PR 이 전역 번호를 주는 안 가운데 하나를 골라야 한다(결정 요청 D-012a).',
        '빈칸마다 무리를 적는다. 12-09 회의가 나눈 세 무리, 곧 기본값 빈칸, 관계 모델의 구멍, 원자 목록의 빈 자리 [C2] 에 #17·#29 에서 따로 드러난 뷰를 더해 넷으로 둔다 [C13]. 무리가 곧 다음 처리처다. 기본값은 정의서 개정 카드(#31 같은)로, 관계는 관계 카드(#32 같은)로, 원자·뷰는 조립 회의 안건으로 간다. 또 그림의 모양을 바꾸는 빈칸인지(shape)를 적는다. #17 에서 모양을 바꾼 넷이 모두 두 요소 사이에서 생겼듯 [C11], 모양을 바꾸는 빈칸이 먼저 닫혀야 다음 시험의 그림이 비교 가능해진다.',
        '개선점은 다음 카드 후보로 남기되, 카드마다 닫을 빈칸 번호를 단다. #34 처럼 후보는 최대 둘이다 [C9]. 후보 하나는 보통 "같은 무리의 빈칸을 묶어 닫는 카드"이고, 다른 하나는 "다음 유형 시험"이다. 이슈는 만들지 않고 결과 코멘트의 "다음 카드 후보"에 적어, 회의나 버퍼 규칙이 고르게 한다. 마지막으로 시험마다 표시 칸 수(gap, temp, 작업 가설)를 metrics 에 남긴다. 유형이 바뀔 때 계약이 얼마나 버티는지, 정의서 개정이 얼마나 줄였는지를 숫자로 이어 볼 수 있다 [C19].',
      ],
    },
    {
      title: '5. 유형별 시험 카드 초안 셋',
      body: [
        '첫 시험(T1)은 #34 로 이미 있으므로 [C8], 그다음 세 유형의 카드 초안을 보고서 폴더의 card-drafts.md 에 적었다. 금요일 칸을 채울 카드가 필요하다는 회의 메모에 맞춘 것이다 [C5]. 이슈는 만들지 않았다.',
        { list: [
          'T2 "생성 시험 유형 2: 곡선 벽이 둘러싼 실" — 곡선 벽·창·문·실 하나를 경로 P1 에서 띄워 그리고, 실 윤곽과 경계 구간(면의 구간)이 곡선에서 무엇을 요구하는지 본다. 선행 #34, #32 [C21, C38].',
          'T3 "생성 시험 유형 3: 두 격자가 만나는 평면" — 직교 격자와 30° 돌린 격자가 기둥 하나를 공유하는 평면을 그리고, 겹친 자리의 통제와 사선 접합 정리를 본다. 방사 격자 변형을 하나 더한다. 선행 유형 2 [C29, C40].',
          'T4 "생성 시험 유형 4: 보와 보이드가 있는 두 층 단면" — 12-12 결정(보·뷰)을 받아, 보가 받치는 슬래브와 2개 층 높이 보이드를 평면 둘과 단면 하나로 그린다. 선행 12-12 조립 회의 [C20, C13].',
        ] },
      ],
    },
  ],
  conclusion: [
    '**첫째, 생성 시험은 여덟 유형으로 나뉘고, 기준은 "처음 모자라는 칸"이다.** 축 밖은 다섯, 곡선 매스는 셋, 여러 축은 한 유형에 들어가며, 정렬과 지지가 가장 많은 유형에서 흔들릴 것으로 보인다 [C25, C41]. 그래서 우리에게: 유형 시험은 정의서를 늘리는 일이 아니라 위치·윤곽·지지 칸 몇 개를 축 밖으로 넓히는 일이고, 그 순서를 미리 알 수 있다.',
    '**둘째, 순서는 T1 곡선 경로 → T2 곡선 벽 → T3 여러 격자로 시작한다.** 한 시험에 새 변수 하나를 더하고, 앞 시험이 정한 (s, d)·곡선 경계·사선 접합을 뒤 시험이 쓰며, 보·뷰·형식 패턴·매스를 기다리는 유형은 뒤로 미룬다 [C6, C45]. 그래서 우리에게: 12-12 결정 전에도 첫 세 시험은 막힘 없이 돌 수 있고, 그 결과가 12-12 의 질서 부류 논의에 바로 쓰인다.',
    '**셋째, 시험 한 번은 plan.json, 그것을 읽는 스크립트, 전역 번호의 빈칸 장부, 닫을 빈칸이 달린 다음 카드 후보를 남긴다.** 대부분은 #17~#32 가 이미 하던 것이고 [C15, C17, C22], 새로 더하는 것은 유형·무리·모양 여부·표시 칸 수다. 그래서 우리에게: 에이전트가 혼자 시험을 돌려도 빈칸이 다음 카드로 이어지는 길이 하나로 정해진다.',
    '남은 일: #34 결과로 runbook 초안을 고치고, T2·T3 을 같은 규칙으로 돌린 뒤 템플릿으로 올릴지 정한다(D-012). 빈칸 장부를 공용 파일 하나로 둘지(D-012a)와 시험 유형의 이름(D-012b)도 함께 정한다.',
  ],
  sources,
  claims,
  figures: [
    { id: 'F1', view: 'plan', wide: true, caption: `그림 1. 유형 T1~T4 의 대표 장면(같은 축척, 칸마다 ${W} × ${H}m). (a) T1 곡선 경로 위 기둥과 캔틸레버 판: 흐린 선은 매스 M1(조건), 일점쇄선은 그 중심선에서 딴 경로 P1, 굵은 원은 경로 위 s 간격의 기둥 두 줄, 가는 선은 판 가장자리, 파란 영역은 바깥 기둥 열에서 내민 부분이다. (b) T2 곡선 벽이 둘러싼 실: P1 을 ±2m 띄운 곡선 벽 둘과 끝벽 둘, 바깥 곡선 벽의 창 자리(파란 직선은 곡선 벽 위의 평평한 창), 동쪽 끝벽의 문 자리. (c) T3 여러 격자가 만나는 평면: 직교 격자 G1 과 30° 돌린 격자 G2 가 기둥 하나(파란 원)를 공유하고, 둘 사이에 쐐기 실(파란 영역)이 남는다. (d) T4 여러 층과 단면: 세 레벨, 보(작은 절단 사각형)가 받치는 슬래브, 2개 층 높이 보이드(파란 영역). 모두 우리가 만든 예시 장면이다 [C8, C36~C40].`, panels: [
      { title: 'T1 곡선 경로', width: W, height: H, shapes: t1Plan() },
      { title: 'T2 곡선 벽', width: W, height: H, shapes: t2Plan() },
      { title: 'T3 여러 격자', width: W, height: H, shapes: t3Plan() },
      { title: 'T4 여러 층 (단면)', view: 'section', width: W, height: H, shapes: t4Section() },
    ] },
    { id: 'F2', view: 'plan', wide: true, caption: `그림 2. 유형 T5~T8 의 대표 장면(그림 1 과 같은 축척). (a) T5 불규칙 지지: 이름 붙은 점 K1~K6 에 지름이 다른 기둥, 보 없는 판(가는 선), 축에 놓이지 않은 벽(파란 선) 둘이 실 S1 을 가른다. 센다이 미디어테크의 꼴이다 [C32]. (b) T6 내민 층과 전이(단면): 두 층 위에 한 층이 8m 내밀고, 파란 지그재그는 한 층 깊이 트러스의 사재다. CCTV 본사의 꼴이다 [C33]. (c) T7 형식 패턴(평면): 경로 P1 위 세 점의 2×2 다발 기둥과 그 사이 워런 트러스(가는 선은 현, 파란 선은 사재) [C34]. (d) T8 면 위 격자(펼친 입면): 가는 가로선은 층(3m), 사선은 다이아그리드 부재, 점은 두 층마다의 노드, 파란 마름모는 면 위 격자의 한 칸이다. 허스트 타워처럼 노드 높이를 레벨에 묶었다 [C30]. 모두 원문 서술에서 재구성한 예시이고 원본 도판을 옮기지 않았다.`, panels: [
      { title: 'T5 불규칙 지지', width: W, height: H, shapes: t5Plan() },
      { title: 'T6 내민 층 (단면)', view: 'section', width: W, height: H, shapes: t6Section() },
      { title: 'T7 형식 패턴', width: W, height: H, shapes: t7Plan() },
      { title: 'T8 면 위 격자 (입면)', view: 'elevation', width: W, height: H, shapes: t8Elev() },
    ] },
    { id: 'F3', view: 'diagram', wide: true, width: 17, height: 10.2, caption: `그림 3. 유형 × 잣대·관계·뷰 대응. 행은 유형 T1~T8, 열은 #27 의 잣대 O1~O6 과 레벨, 관계 목록 v0 의 관계(경계 = 둘러쌈, 뚫음 = 뚫음·채움), 뷰다. 회색 점은 그 유형이 쓰는 칸, 파란 점은 빈칸이 예상되는 칸이다. 열마다 파란 점의 수: 정렬 ${gapCount['정렬']}, 지지 ${gapCount['지지']}, 경계·맞댐·뷰·O6 각 ${gapCount['경계']}, 레벨·뚫음 각 ${gapCount['레벨']}. 포함·인접·파생은 모든 유형에서 그대로 쓰여 뺐다. 예상은 표 1 과 같다 [C25, C41].`, shapes: matrixDiagram() },
    { id: 'F4', view: 'diagram', wide: true, width: 16, height: 9, caption: '그림 4. 시험 순서. 윗줄 왼쪽에서 오른쪽, 아랫줄 오른쪽에서 왼쪽으로 읽는다. 흐린 상자 T0 은 이미 한 직교 시험(#17, #29, #31 다시 그리기), 파란 상자는 첫 세 시험 T1 곡선 경로(#34) → T2 곡선 벽 → T3 여러 격자다. 화살표 아래 글자는 앞 시험이 뒤 시험에 넘기는 것, 흐린 글자는 그 유형이 기다리는 결정이나 단계다. T4 는 12-12 의 보·뷰 결정, T7 은 형식 패턴(O6) 결정, T8 은 매스 정의 뒤에 둔다 [C4, C6, C48].', shapes: orderDiagram() },
    { id: 'F5', view: 'plan', width: W, height: H, caption: '그림 5. 유형 1(T1, #34)의 평면. 매스 M1(흐린 선)의 두 변 중간에서 딴 경로 P1(일점쇄선). 파란 화살표는 P1 을 따라 잰 거리 s, 가는 반지름선은 s 6m 간격의 기둥 자리이고 기둥은 d = −3, +1 의 두 줄이다. 치수 3.0 은 바깥 기둥 열에서 판 가장자리까지의 내민 길이(파란 영역), 파란 짧은 선 X–X 는 그림 6 의 단면 자리다. #27 견본 액션 traces·divides·aligns path 의 결과로 그린 예시다 [C26].', shapes: t1Plan({ detail: true }) },
    { id: 'F6', view: 'section', width: 12, height: 7.4, caption: '그림 6. 유형 1 의 단면 X–X(경로 P1 에 수직, 가로축 = P1 에서 잰 거리 d). 기둥 둘(d = −3, +1)이 레벨 L1·L2 사이에 서고, L2 판이 d = +1 기둥에서 3.0 내민다(파란 영역). 판 끝은 축 위의 자리가 아니라 받침 축에서 잰 거리로 적힌다 [C27]. 치수는 예시다.', shapes: t1Section() },
    { id: 'F7', view: 'diagram', width: 16, height: 8, caption: '그림 7. 시험 한 번의 산출물 흐름(runbook 초안). 카드가 유형(GT-n)과 선행을 정하면, plan.json 에 값마다 출처를 달아 쓰고(파란 상자), figures.mjs 가 그 파일 하나에서 도판과 검사(면적, 인접, 기하 정답)를 계산한다. 임시 값을 고른 자리는 빈칸 장부(파란 상자)에 전역 번호로 들어가고, 다시 만난 빈칸은 같은 번호를 쓴다. 장부에서 개선점(다음 카드 후보 둘 이하, 결정 요청)이 나오고, 회의가 정하면 정의서가 개정되며, 그 값으로 다음 시험을 하거나 이전 plan.json 을 다시 그린다(파란 화살표) [C15~C19, C22].', shapes: runbookDiagram() },
  ],
  limitations: [
    'IFC 4.3 IfcWall 원문(곡선 벽의 축 표현)은 접속 승인 시간이 지나 열지 못했다(접속 불가). 곡선 벽이 IfcCircle 기반이라는 말은 벽 정의서의 서술을 옮긴 것이다 [C39].',
    '예상 빈칸과 난이도는 정의서 칸과 대조한 예상이다. 실제 빈칸은 유형 시험이 확인한다. 특히 T5~T8 은 앞 시험의 결과에 따라 바뀐다.',
    '실제 건물 사례는 모두 #27 의 주장을 재인용했고 새 원문은 열지 않았다. 센다이·CCTV·윌리스는 2차자료다.',
    '유형 여덟이 기본설계 수준의 경우를 다 덮는지는 #35·#36(기본설계 도서, 건축적 부분)의 결과와 맞춰 봐야 한다. 코어·계단·외피·주차는 아직 유형에 없다.',
    '대표 장면의 치수(간격 6m, 내밂 3m·8m, 회전 30° 등)는 예시이며 실제 건물에서 따온 값이 아니다.',
  ],
  next: [
    '#34(T1) 결과로 runbook 초안의 plan.json 칸과 빈칸 규칙을 고친다.',
    'T2·T3 카드(card-drafts.md)를 회의에서 골라 금·토 칸에 넣을지 정한다.',
    '빈칸 장부를 공용 파일(예: research/gaps.json)로 둘지, 보고서마다 둘지 정한다(D-012a).',
    '#35·#36 의 건축적 부분 목록이 나오면 코어·계단·외피 유형을 유형표에 더할지 본다.',
  ],
};

writeFileSync(join(here, 'data.json'), JSON.stringify(data, null, 2) + '\n');
console.log('data.json 작성', { claims: claims.length, figures: data.figures.length, gapCount });
