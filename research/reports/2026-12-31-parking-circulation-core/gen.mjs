#!/usr/bin/env node
// #177 보고서 생성: 순환 동선·코어·기둥이 램프와 맺는 관계.
// 사용법: node research/reports/2026-12-31-parking-circulation-core/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-31-parking-circulation-core
// 이 실행은 도면 그림을 한 장도 보지 못했다(예약 실행의 네트워크 막힘, #176-가). 묶음 그림은 실제 도면을 다시 그린 것이 아니라
// 지침 글과 회의 기록으로 짠 "후보 꼴"이다. 관계 표의 그림 칸은 "그림 못 봄"으로 비운다.
// #170 의 막다른 길 셈만은 저장소의 #170 data.json 을 직접 읽어 센다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
const rect = (x0, y0, x1, y1) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points: P(points), role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points: P(points), role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at: P([at])[0], text: t, ...extra });
const dot = (at, t, role = 'accent') => ({ kind: 'dot', at: P([at])[0], text: t, role });
const dim = (a, b, t, offset = 0.8) => ({ kind: 'dim', points: P([a, b]), text: t, offset });
const arrow = (points, role = 'accent', extra = {}) => ({ kind: 'arrow', points: P(points), role, ...extra });
const arc = (c, r, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
});
const sector = (c, ri, ro, a0, a1, n = 18) => [...arc(c, ro, a0, a1, n), ...arc(c, ri, a1, a0, n)];
// 벽: 꺾은선을 두께 0.3 의 띠 조각(절단)으로. 닫힌 꺾은선을 cut 으로 그리면 안이 칠해지므로 조각으로 나눈다
const WALL = 0.3;
function walls(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const [ux, uy] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const [nx, ny] = [-uy * WALL / 2, ux * WALL / 2];
    const [ex, ey] = [ux * WALL / 2, uy * WALL / 2];
    out.push({ kind: 'polygon', role: 'cut', points: P([[a[0] - ex + nx, a[1] - ey + ny], [b[0] + ex + nx, b[1] + ey + ny], [b[0] + ex - nx, b[1] + ey - ny], [a[0] - ex - nx, a[1] - ey - ny]]) });
  }
  return out;
}

// ---- 기준값 ----
const K = {
  sw: 2.5, sd: 5.0, // 칸 2.5 × 5.0 (#121 C17, #167 C4)
  aisle: 6.0, // 차로 (#167 C4)
  col: 0.6, mod: 8.1, // 칸 셋 + 기둥 0.6 = 8.1 (#167 C11, R6)
  setback: 1.0, // 기둥을 통로 선에서 물림 (#167 C34)
  rampS: 23.0, rampW2: 6.0, rampW1: 3.6, // 직선 램프 길이(#176 C35), 폭(#176 C1, LTA 3.6)
  landing: 5.0, // 램프 끝 곧은 길(#167 C37 제안)
  blindStalls: 6, blindExtra: 1.0, // AS/NZS 2890.1 초안 2.4.2(c): 막다른 통로 최대 = 90° 칸 여섯 폭 + 1.0 m
};
const BLIND_MAX = r2(K.blindStalls * K.sw + K.blindExtra); // 우리 칸 폭 2.5 로 바꾼 값(추정)
const res = { K, blindMax: BLIND_MAX };

// ==== 0. #170 의 새 여섯에서 막다른 길 세기 (저장소 data.json 을 읽음) ====
const d170 = JSON.parse(readFileSync(join(DIR, '..', '2026-12-30-parking-rules-redraw', 'data.json'), 'utf8'));
const bbox = (s) => { const xs = s.points.map((q) => q[0]); const ys = s.points.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const overlap = (a, b, t = 0.01) => a[0] < b[2] + t && b[0] < a[2] + t && a[1] < b[3] + t && b[1] < a[3] + t;
function deadEnds170(panel) {
  const aisles = panel.shapes.filter((s) => s.kind === 'polygon' && s.role === 'grid').map(bbox);
  const ramp = panel.shapes.filter((s) => s.kind === 'polygon' && s.role === 'zone').map(bbox);
  const rampBox = ramp.length ? [Math.min(...ramp.map((r) => r[0])), Math.min(...ramp.map((r) => r[1])), Math.max(...ramp.map((r) => r[2])), Math.max(...ramp.map((r) => r[3]))] : null;
  const out = [];
  aisles.forEach((a, i) => {
    const horiz = a[2] - a[0] > a[3] - a[1];
    // 다른 차로와 닿는 구간(차로 축 방향 좌표)
    const touches = [];
    aisles.forEach((b, j) => { if (i !== j && overlap(a, b)) touches.push(horiz ? [Math.max(a[0], b[0]), Math.min(a[2], b[2])] : [Math.max(a[1], b[1]), Math.min(a[3], b[3])]); });
    if (rampBox && overlap(a, rampBox, 0.5)) touches.push(horiz ? [Math.max(a[0], rampBox[0]), Math.min(a[2], rampBox[2])] : [Math.max(a[1], rampBox[1]), Math.min(a[3], rampBox[3])]);
    const lo = horiz ? a[0] : a[1];
    const hi = horiz ? a[2] : a[3];
    if (!touches.length) return;
    const tMin = Math.min(...touches.map((t) => t[0]));
    const tMax = Math.max(...touches.map((t) => t[1]));
    // 칸 하나 폭(2.5)보다 짧은 끝은 막다른 길로 세지 않는다
    if (tMin - lo > K.sw) out.push(r1(tMin - lo));
    if (hi - tMax > K.sw) out.push(r1(hi - tMax));
  });
  return out.sort((x, y) => y - x);
}
const new170 = ['F4', 'F5'].flatMap((fid) => d170.figures.find((f) => f.id === fid).panels).map((p) => ({ title: p.title, dead: deadEnds170(p) }));
res.dead170 = new170;

// ==== 1. 평면 조각 만들기 ====
// 축: 'h' 는 u = x, w = y. 'v' 는 u = y, w = x.
const M = (o) => (u, w) => (o === 'h' ? [u, w] : [w, u]);
function stallsAlong(o, u0, nMod, w0, w1) {
  // u0 부터 [기둥 0.6][칸 셋 7.5] × nMod + 마지막 기둥 0.6. w0..w1 이 칸 깊이(5 m)
  const m = M(o);
  const sh = [];
  let n = 0;
  for (let k = 0; k < nMod; k++) {
    const base = u0 + K.col + k * K.mod;
    for (let j = 0; j < 3; j++) {
      const a = base + j * K.sw + 0.08;
      const b = base + (j + 1) * K.sw - 0.08;
      const lo = Math.min(w0, w1) + 0.08;
      const hi = Math.max(w0, w1) - 0.08;
      sh.push(poly([m(a, lo), m(b, lo), m(b, hi), m(a, hi)], 'space'));
      n++;
    }
  }
  return { sh, n };
}
function columnsAlong(o, u0, nMod, w) {
  const m = M(o);
  const sh = [];
  for (let k = 0; k <= nMod; k++) {
    const c = u0 + K.col / 2 + k * K.mod;
    sh.push(poly([m(c - 0.3, w - 0.3), m(c + 0.3, w - 0.3), m(c + 0.3, w + 0.3), m(c - 0.3, w + 0.3)], 'cut'));
  }
  return sh;
}
// 겹줄 한 묶음: 차로 가운데 wc, 칸은 u0 부터 nMod 모듈. sides: 'both' | 'lo' | 'hi'
function bay(o, u0, nMod, wc, sides = 'both', { cols = true } = {}) {
  const sh = [];
  let n = 0;
  const half = K.aisle / 2;
  if (sides !== 'hi') { const r = stallsAlong(o, u0, nMod, wc - half - K.sd, wc - half); sh.push(...r.sh); n += r.n; if (cols) sh.push(...columnsAlong(o, u0, nMod, wc - half - K.setback)); }
  if (sides !== 'lo') { const r = stallsAlong(o, u0, nMod, wc + half, wc + half + K.sd); sh.push(...r.sh); n += r.n; if (cols) sh.push(...columnsAlong(o, u0, nMod, wc + half + K.setback)); }
  return { sh, n };
}
const spanOf = (nMod) => nMod * K.mod + K.col;
const aisleRect = (x0, y0, x1, y1) => poly(rect(x0, y0, x1, y1), 'grid');
const core = (x0, y0, x1, y1, label = '코어') => poly(rect(x0, y0, x1, y1), 'mass', { label });
const crossing = (x0, y0, x1, y1) => poly(rect(x0, y0, x1, y1), 'opening');
const twoWay = (a, b, off = 1.2) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / L * off, dx / L * off];
  return [arrow([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]]), arrow([[b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]])];
};
const dist = (a, b) => r1(Math.hypot(a[0] - b[0], a[1] - b[1]));
// 점에서 사각형까지 거리
const distRect = (p, [x0, y0, x1, y1]) => r1(Math.hypot(Math.max(x0 - p[0], 0, p[0] - x1), Math.max(y0 - p[1], 0, p[1] - y1)));

// 기본 지하(G1, G2, G4, G5, G6 공통): 겹줄 둘. y: 칸 4–9, 차로 A 9–15, 칸 15–25, 차로 B 25–31, 칸 31–36
const Y = { s0: 4, a0: 9, a1: 15, b0: 25, b1: 31, n1: 36, aC: 12, bC: 28 };
const PANEL = { width: 86, height: 41 };
// 지하 벽: 서쪽 x0 에서 시작, 램프 이음 띠(x0-5..x0)는 band 만큼 튀어나옴
function basementWall(x0, x1, notches = []) {
  // notches: [{y0, y1}] 서쪽으로 5 m 튀어나온 이음 띠
  const pts = [[x0, Y.s0], [x1, Y.s0], [x1, Y.n1], [x0, Y.n1]];
  const sorted = [...notches].sort((a, b) => b.y0 - a.y0);
  for (const n of sorted) pts.push([x0, n.y1], [x0 - K.landing, n.y1], [x0 - K.landing, n.y0], [x0, n.y0]);
  pts.push([x0, Y.s0]);
  return walls(pts);
}
const straightRamp = (x1, y0, y1, label = '램프') => poly(rect(x1 - K.rampS, y0, x1, y1), 'zone', { label, labelAt: [x1 - K.rampS / 2, (y0 + y1) / 2] });

// ---- G1: 한 방향 한 바퀴 고리 × 램프가 고리 한 변과 한 줄 × 코어가 겹줄 가운데 ----
function plateLoop(x0, nMod, { coreMod = 1, twoWayAisles = false } = {}) {
  // x0: 서쪽 가로 통로 시작. 가로 통로 6, 칸 spanOf(nMod), 동쪽 가로 통로 6
  const sx0 = x0 + K.aisle;
  const sx1 = sx0 + spanOf(nMod);
  const x1 = sx1 + K.aisle;
  const sh = [];
  sh.push(aisleRect(x0, Y.a0, x1, Y.a1), aisleRect(x0, Y.b0, x1, Y.b1));
  sh.push(aisleRect(x0, Y.a1, x0 + K.aisle, Y.b0), aisleRect(sx1, Y.a1, x1, Y.b0));
  const A = bay('h', sx0, nMod, Y.aC, 'both');
  const B = bay('h', sx0, nMod, Y.bC, 'both');
  // 가운데 띠의 칸은 A 의 hi 와 B 의 lo 가 함께 만든다. 코어 자리 모듈의 칸은 뺀다
  const cx0 = sx0 + K.col + coreMod * K.mod - 0.0;
  const cx1 = cx0 + K.mod - K.col;
  const inCore = (s) => s.role === 'space' && s.points.every(([x, y]) => x >= cx0 - 0.01 && x <= cx1 + 0.01 && y > Y.a1 && y < Y.b0);
  const keep = [...A.sh, ...B.sh].filter((s) => !inCore(s));
  const removed = A.sh.length + B.sh.length - keep.length;
  sh.push(...keep);
  return { sh, x1, sx0, sx1, stalls: A.n + B.n - removed, coreBox: [cx0, Y.a1, cx1, Y.b0] };
}

function G1() {
  const x0 = 29; // 서쪽 가로 통로
  const p = plateLoop(x0, 4, { coreMod: 1 });
  const sh = [];
  sh.push(...basementWall(x0, p.x1, [{ y0: Y.a0, y1: Y.a1 }]));
  sh.push(straightRamp(x0 - K.landing, Y.a0, Y.a1, '램프'));
  sh.push(aisleRect(x0 - K.landing, Y.a0, x0, Y.a1));
  sh.push(...p.sh);
  const cb = p.coreBox;
  sh.push(core(...cb));
  // 순환(한 방향)
  const xm = x0 + 3, xe = p.x1 - 3;
  sh.push(arrow([[xm, Y.aC], [xe, Y.aC], [xe, Y.bC], [xm, Y.bC], [xm, Y.aC + 1.5]]));
  sh.push(...twoWay([x0 - K.landing - K.rampS + 2, Y.aC], [x0 - 1, Y.aC]));
  const rampEnd = [x0 - K.landing, Y.aC];
  sh.push(dot(rampEnd, ''));
  // 건널 자리: 남·북 칸 줄에서 코어로
  const mx = (cb[0] + cb[2]) / 2;
  sh.push(crossing(mx - 0.9, Y.a0, mx + 0.9, Y.a1), crossing(mx - 0.9, Y.b0, mx + 0.9, Y.b1));
  return { title: 'G1 한 방향 고리 · 코어 겹줄 가운데', ...PANEL, shapes: sh, meta: { stalls: p.stalls, dead: 0, coreFromRampEnd: distRect(rampEnd, cb), crossings: 2 } };
}

// ---- G2: 두 방향 격자(교차로) × 램프가 주 차로 끝 × 코어가 동마다 칸 띠 안 ----
function G2() {
  const x0 = 29;
  const nMod = 2;
  const seg = spanOf(nMod);
  const xs = [x0, x0 + K.aisle + seg, x0 + 2 * (K.aisle + seg)]; // 가로 통로 셋의 서쪽 변
  const x1 = xs[2] + K.aisle;
  const sh = [];
  sh.push(...basementWall(x0, x1, [{ y0: Y.a0, y1: Y.a1 }]));
  sh.push(straightRamp(x0 - K.landing, Y.a0, Y.a1, '램프'));
  sh.push(aisleRect(x0 - K.landing, Y.a0, x0, Y.a1));
  sh.push(aisleRect(x0, Y.a0, x1, Y.a1), aisleRect(x0, Y.b0, x1, Y.b1));
  for (const xa of xs) sh.push(aisleRect(xa, Y.a1, xa + K.aisle, Y.b0));
  let stalls = 0;
  const cores = [];
  [0, 1].forEach((i) => {
    const sx0 = xs[i] + K.aisle;
    const A = bay('h', sx0, nMod, Y.aC, 'both');
    const B = bay('h', sx0, nMod, Y.bC, 'both');
    const cm = i === 0 ? 0 : 1; // 동 코어 자리(모듈)
    const cx0 = sx0 + K.col + cm * K.mod;
    const cx1 = cx0 + K.mod - K.col;
    const inCore = (s) => s.role === 'space' && s.points.every(([x, y]) => x >= cx0 - 0.01 && x <= cx1 + 0.01 && y > Y.a1 && y < Y.b0);
    const keep = [...A.sh, ...B.sh].filter((s) => !inCore(s));
    stalls += A.n + B.n - (A.sh.length + B.sh.length - keep.length);
    sh.push(...keep);
    cores.push([cx0, Y.a1, cx1, Y.b0]);
  });
  cores.forEach((cb, i) => sh.push(core(...cb, `코어 ${i + 1}`)));
  // 두 방향 화살표
  sh.push(...twoWay([x0 + 1, Y.aC], [x1 - 1, Y.aC]), ...twoWay([x0 + 1, Y.bC], [x1 - 1, Y.bC]));
  for (const xa of xs) sh.push(...twoWay([xa + 3, Y.a1 + 1], [xa + 3, Y.b0 - 1]));
  sh.push(...twoWay([x0 - K.landing - K.rampS + 2, Y.aC], [x0 - 1, Y.aC]));
  const rampEnd = [x0 - K.landing, Y.aC];
  sh.push(dot(rampEnd, ''));
  // 교차로 표시 (가운데 가로 통로와 차로 A·B 의 만남)
  sh.push(dot([xs[1] + 3, Y.aC], '교차'), dot([xs[1] + 3, Y.bC], '교차'));
  return { title: 'G2 두 방향 격자 · 코어 동마다', ...PANEL, shapes: sh, meta: { stalls, dead: 0, coreFromRampEnd: distRect(rampEnd, cores[0]), crossings: 4 } };
}

// ---- G3: 짧은 막다른 통로 × 램프 끝이 통로 머리 × 코어가 막다른 끝(모서리) ----
function G3() {
  const x0 = 34; // 램프 끝
  const nMod = 2;
  const len = spanOf(nMod) + K.blindExtra; // 칸 + 끝 1 m 늘림
  const yC = 12;
  const sh = [];
  const xa1 = x0 + len;
  const coreW = 6.0;
  sh.push(...walls([[x0, yC - 3 - K.sd], [xa1 + coreW, yC - 3 - K.sd], [xa1 + coreW, yC + 3 + K.sd], [x0, yC + 3 + K.sd], [x0, yC - 3 - K.sd]]));
  sh.push(straightRamp(x0, yC - 3, yC + 3, '램프'));
  sh.push(aisleRect(x0, yC - 3, xa1, yC + 3));
  const b = bay('h', x0, nMod, yC, 'both');
  sh.push(...b.sh);
  const cb = [xa1, yC - 4, xa1 + coreW, yC + 4];
  sh.push(core(...cb));
  sh.push(...twoWay([x0 - K.rampS + 2, yC], [xa1 - 1.5, yC]));
  sh.push(dot([x0, yC], ''));
  sh.push(dot([xa1 - 0.4, yC - 1.6], ''));
  sh.push(dim([x0, yC - 3 - K.sd], [xa1, yC - 3 - K.sd], `${r1(len)} m (한도 ${BLIND_MAX})`, -1.4));
  return { title: 'G3 짧은 막다른 통로 · 코어 끝', ...PANEL, shapes: sh, meta: { stalls: b.n, dead: 1, deadLen: r1(len), coreFromRampEnd: distRect([x0, yC], cb), crossings: 0 } };
}

// ---- G4: 모서리 굽은 90° 램프 × 램프 끝이 고리 모퉁이 × 코어가 램프 안쪽 섬 곁 ----
function G4() {
  const x0 = 29;
  const p = plateLoop(x0, 4, { coreMod: 3 });
  const sh = [];
  const xe = x0 - K.landing; // 굽은 램프 끝(동쪽을 봄)
  const Ri = 6, Ro = 12.5; // 내변 6, 폭 6.5 (#176 C4, C1)
  const yc = Y.aC - (Ri + Ro) / 2 + (Ri + Ro); // 원 중심 y: 램프 끝 띠 [yc-Ro, yc-Ri] 가 차로 A 와 같은 가운데
  const c = [xe, Y.aC + (Ri + Ro) / 2];
  const rampArc = sector(c, Ri, Ro, -Math.PI / 2, -Math.PI, 18);
  sh.push(poly(rampArc, 'zone'));
  const top = PANEL.height - 1;
  sh.push(poly(rect(c[0] - Ro, c[1], c[0] - Ri, top), 'zone', { label: '램프', labelAt: [c[0] - 9.25, top - 9] }));
  sh.push(...walls([[c[0] - Ro - 0.15, top], [c[0] - Ro - 0.15, c[1]], ...arc(c, Ro + 0.15, -Math.PI, -Math.PI / 2, 18)]));
  sh.push(...basementWall(x0, p.x1, [{ y0: Y.a0, y1: Y.a1 }]));
  sh.push(aisleRect(xe, Y.a0, x0, Y.a1));
  sh.push(...p.sh);
  // 코어: 램프 안쪽 섬 곁(서쪽 이음 띠 북쪽, 지하 벽 밖으로 붙은 실)
  const cb = [xe - 1, Y.a1 + 1, x0, Y.a1 + 9];
  sh.push(core(...cb));
  const xm = x0 + 3, xE = p.x1 - 3;
  sh.push(arrow([[xm, Y.aC], [xE, Y.aC], [xE, Y.bC], [xm, Y.bC], [xm, Y.aC + 1.5]]));
  sh.push(arrow([[c[0] - 9.25, top - 1], [c[0] - 9.25, c[1]], ...arc(c, 9.25, -Math.PI, -Math.PI / 2, 10).slice(1), [x0 - 1, Y.aC]]));
  sh.push(dot([xe, Y.aC], ''));
  sh.push(crossing(x0 + 0.2, Y.a1 + 3, x0 + K.aisle - 0.2, Y.a1 + 4.8));
  return { title: 'G4 모서리 굽은 램프 · 코어 섬 곁', ...PANEL, shapes: sh, meta: { stalls: p.stalls, dead: 0, coreFromRampEnd: distRect([xe, Y.aC], cb), crossings: 1, center: c } };
}

// ---- G5: 들고 남 램프 나눔 × 한 방향 고리를 지나감 × 코어가 램프 반대 끝 ----
function G5() {
  const x0 = 29;
  const p = plateLoop(x0, 4, { coreMod: 3 });
  const sh = [];
  const w = K.rampW1;
  const inY = [Y.aC - w / 2, Y.aC + w / 2];
  const outY = [Y.bC - w / 2, Y.bC + w / 2];
  sh.push(...basementWall(x0, p.x1, [{ y0: inY[0], y1: inY[1] }, { y0: outY[0], y1: outY[1] }]));
  sh.push(straightRamp(x0 - K.landing, inY[0], inY[1], '드는 램프'));
  sh.push(straightRamp(x0 - K.landing, outY[0], outY[1], '나는 램프'));
  sh.push(aisleRect(x0 - K.landing, inY[0], x0, inY[1]), aisleRect(x0 - K.landing, outY[0], x0, outY[1]));
  sh.push(...p.sh);
  const cb = p.coreBox;
  sh.push(core(...cb));
  const xm = x0 + 3, xe = p.x1 - 3;
  sh.push(arrow([[x0 - K.landing - K.rampS + 2, Y.aC], [xe, Y.aC], [xe, Y.bC], [x0 - K.landing - K.rampS + 2, Y.bC]]));
  sh.push(arrow([[xm, Y.bC - 1.2], [xm, Y.aC + 1.5]], 'note'));
  sh.push(dot([x0 - K.landing, Y.aC], ''), dot([x0 - K.landing, Y.bC], ''));
  const mx = (cb[0] + cb[2]) / 2;
  sh.push(crossing(mx - 0.9, Y.a0, mx + 0.9, Y.a1), crossing(mx - 0.9, Y.b0, mx + 0.9, Y.b1));
  return { title: 'G5 들고 남 나눔 · 코어 반대 끝', ...PANEL, shapes: sh, meta: { stalls: p.stalls, dead: 0, coreFromRampEnd: distRect([x0 - K.landing, Y.aC], cb), crossings: 2 } };
}

// ---- G6: ㄷ자 램프(지하 1층 → 2층) 섬에 코어 × 고리에서 갈려 내려감 ----
function G6() {
  const x0 = 29;
  const p = plateLoop(x0, 4, { coreMod: 3 });
  const sh = [];
  const w = K.rampW1, Ri = 5, Ro = Ri + w; // #176 C36: 1차로 3.6, 내변 5, 섬 10
  const xw1 = x0 - K.landing; // 날개 동쪽 끝
  const wing = 13.31; // #176 C36
  const xc = xw1 - wing;
  const y1 = [Y.a0, Y.a0 + w];
  const yc = y1[1] + Ri; // 섬 가운데
  const y2 = [yc + Ri, yc + Ri + w];
  sh.push(...basementWall(x0, p.x1, [{ y0: y1[0], y1: y1[1] }]));
  sh.push(poly(rect(xc, y1[0], xw1, y1[1]), 'zone', { label: '', labelAt: [xc + wing / 2, y1[0] + w / 2] }));
  sh.push(poly(sector([xc, yc], Ri, Ro, Math.PI / 2, 1.5 * Math.PI, 18), 'zone', { label: '되돌이', labelAt: [xc - Ri - w / 2, yc] }));
  sh.push(poly(rect(xc, y2[0], xw1, y2[1]), 'ghost', { label: '지하 2층으로', labelAt: [xc + wing / 2 + 1, y2[1] + 1.3] }));
  sh.push(aisleRect(xw1, y1[0], x0, y1[1]));
  sh.push(...p.sh);
  const cb = [xc + 1.5, yc - 3.5, xw1 + 0.5, yc + 3.5];
  sh.push(core(...cb, '코어 (섬)'));
  sh.push(line([[xw1, y1[1]], [xw1 + K.landing, y1[1]], [x0, Y.a1]], 'note'));
  const xm = x0 + 3, xe = p.x1 - 3;
  sh.push(arrow([[xm, Y.aC], [xe, Y.aC], [xe, Y.bC], [xm, Y.bC], [xm, Y.aC + 1.5]]));
  sh.push(arrow([[xm - 1, Y.a0 + w / 2], [xc, Y.a0 + w / 2], ...arc([xc, yc], Ri + w / 2, -Math.PI / 2, -1.5 * Math.PI, 10).slice(1), [xc + 6, yc + Ri + w / 2]]));
  sh.push(dot([xw1, Y.a0 + w / 2], ''));
  sh.push(crossing(xw1 + 0.6, y1[1] + 0.1, x0 - 0.6, y1[1] + 1.9));
  return { title: 'G6 ㄷ자 램프 섬에 코어', ...PANEL, shapes: sh, meta: { stalls: p.stalls, dead: 0, coreFromRampEnd: distRect([xw1, Y.a0 + w / 2], cb), crossings: 1, island: r2(2 * Ri) } };
}

const g = { G1: G1(), G2: G2(), G3: G3(), G4: G4(), G5: G5(), G6: G6() };
res.groups = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.meta]));
const strip = ({ meta, ...p }) => p;

// ==== 2. #170 한쪽 이음 → 고리로 (F1) ====
function plan170(fix) {
  const sh = [];
  // #170 새 1안을 줄인 것: 지하 x 6–62, y 2–45, 차로 셋(동서)과 동쪽 세로 통로, 서쪽 램프(차로 1 과 같은 높이)
  sh.push(...walls([[6, 2], [62, 2], [62, 45], [6, 45], [6, 13.3], [4, 13.3], [4, 6.7], [6, 6.7], [6, 2]]));
  const aisles = [[27.25, 7, 62, 13], [6, 23, 62, 29], [6, 39, 62, 45], [56, 7, 62, 45]];
  for (const a of aisles) sh.push(aisleRect(...a));
  sh.push(poly(rect(4, 6.7, 27.01, 13.3), 'zone', { label: '램프', labelAt: [15.5, 10] }));
  // 칸 줄(묶어서 띠로)
  const rows = fix
    ? [[27.25, 2, 56, 7], [27.25, 13, 56, 18], [12, 18, 56, 23], [12, 29, 56, 34], [12, 34, 56, 39], [6, 13.3, 12, 18]]
    : [[27.25, 2, 56, 7], [27.25, 13, 56, 18], [6, 18, 56, 23], [6, 29, 56, 34], [6, 34, 56, 39], [6, 13.3, 27, 18]];
  for (const r of rows) sh.push(poly(rect(...r), 'space'));
  if (fix) {
    sh.push(poly(rect(6, 18, 12, 45), 'zone', { label: '', labelAt: [9, 36.5] }));
    sh.push(arrow([[28.5, 10], [59, 10], [59, 26], [9, 26], [9, 42], [59, 42], [59, 28]]));
    sh.push(text([9, 33.5], '새 통로', { size: 's', anchor: 'start' }));
  } else {
    sh.push(arrow([[28.5, 10], [59, 10], [59, 26], [8, 26]]));
    sh.push(arrow([[59, 26], [59, 42], [8, 42]]));
    sh.push(dot([6.4, 26], '막'), dot([6.4, 42], '막'));
    sh.push(dim([6, 29], [56, 29], '50 m', 1.6));
    sh.push(dim([6, 45], [56, 45], '50 m', 1.2));
  }
  return sh;
}
const deadOld = new170[0].dead;
// 고친 안: 서쪽 세로 통로(6 m × 27 m)가 칸 줄 끝을 먹는다. 띠 길이로 어림
const lostStalls = Math.floor(6 / K.sw) * 3; // 칸 줄 셋의 서쪽 끝 6 m (어림)
res.fix170 = { deadOld, deadNew: [], lostStallsApprox: lostStalls };

// ==== 3. 재는 법 (F2): G1 위에 재는 항목 ====
function measurePanel() {
  const base = G1();
  const sh = base.shapes.filter((s) => !(s.kind === 'dot'));
  const x0 = 29;
  const cb = [x0 + K.aisle + K.col + K.mod, Y.a1, x0 + K.aisle + K.col + 2 * K.mod - K.col, Y.b0];
  sh.push(dot([x0 - K.landing, Y.aC], '③ 램프 끝'));
  sh.push(dim([x0 - K.landing, Y.a1], [cb[0], Y.a1], '④ 코어까지', 3.2));
  // 기둥 간격과 차로까지 거리
  const sx0 = x0 + K.aisle;
  const c1 = sx0 + K.col / 2 + 2 * K.mod, c2 = c1 + K.mod;
  sh.push(dim([c1, Y.n1], [c2, Y.n1], '⑤ 8.1', 1.2));
  sh.push(dim([c2 + 0.3, Y.b1], [c2 + 0.3, Y.b1 + K.setback], '⑥', 1.4));
  sh.push(text([60, 20], '① 고리', { size: 's' }));
  sh.push(text([77, 20], '② 막다른 길 0', { size: 's' }));
  return { ...PANEL, width: 86, shapes: sh };
}

// ==== 4. 기둥 줄을 정하는 것 (F6) ====
const CP = { width: 22, height: 25 };
// 칸 아래에 글자 자리를 두려고 모든 도형을 2 m 올린다
const up = (shapes, dy = 2) => shapes.map((o) => {
  const q = { ...o };
  if (q.points) q.points = P(q.points.map(([x, y]) => [x, y + dy]));
  if (q.at) q.at = P([[q.at[0], q.at[1] + dy]])[0];
  if (q.labelAt) q.labelAt = P([[q.labelAt[0], q.labelAt[1] + dy]])[0];
  return q;
});
function colA() {
  const sh = [];
  const b = bay('v', 2, 2, 11, 'both');
  sh.push(aisleRect(8, 2, 14, 2 + spanOf(2)), ...b.sh);
  sh.push(dim([7, 2.3], [7, 2.3 + K.mod], '8.1', -1.0));
  sh.push(dim([7, 20], [15, 20], '8.0', 1.2));
  sh.push(text([11, -1.1], '칸 셋 + 물림 1 m', { size: 's' }));
  return { title: '칸 묶음이 정함', ...CP, shapes: sh };
}
function colB() {
  const sh = [];
  const b = bay('v', 2, 2, 11, 'both', { cols: false });
  sh.push(aisleRect(8, 2, 14, 2 + spanOf(2)), ...b.sh);
  for (const yv of [2.3, 2.3 + K.mod, 2.3 + 2 * K.mod]) for (const xv of [2.7, 19.3]) sh.push(poly(rect(xv - 0.3, yv - 0.3, xv + 0.3, yv + 0.3), 'cut'));
  sh.push(dim([2.7, 20], [19.3, 20], '16.6', 1.2));
  sh.push(text([11, -1.1], '긴 경간: 칸 뒤에만', { size: 's' }));
  return { title: '긴 경간', ...CP, shapes: sh };
}
function colC() {
  const sh = [];
  const b = bay('v', 2, 2, 11, 'both');
  sh.push(aisleRect(8, 2, 14, 2 + spanOf(2)), ...b.sh);
  // 위층 벽 줄(옛 것, 6.0 간격 어림)
  for (const xv of [3, 9, 15]) sh.push(line([[xv, 1], [xv, 19.5]], 'ghost'));
  sh.push(poly(rect(1.5, 18.3, 20.5, 19.6), 'zone', { label: '', labelAt: [11, 19] }));
  sh.push(text([11, -1.1], '위층 벽 줄 ↔ 전이', { size: 's' }));
  return { title: '위층 구조와 어긋남', ...CP, shapes: sh };
}
function colD() {
  const sh = [];
  // 직선 램프 띠 6.6 가 기둥 줄 사이(8.0)에 든다 + 램프 위 기둥은 뺌
  sh.push(poly(rect(7.7, 2, 14.3, 19), 'zone', { label: '램프 6.6', labelAt: [11, 10.6] }));
  for (const yv of [2.3, 2.3 + K.mod, 2.3 + 2 * K.mod]) {
    for (const xv of [7, 15]) sh.push(poly(rect(xv - 0.3, yv - 0.3, xv + 0.3, yv + 0.3), 'cut'));
    sh.push(poly(rect(10.7, yv - 0.3, 11.3, yv + 0.3), 'ghost'));
  }
  const b1 = stallsAlong('v', 2, 2, 2, 7 - 0.6);
  const b2 = stallsAlong('v', 2, 2, 15 + 0.6, 20);
  sh.push(...b1.sh, ...b2.sh);
  sh.push(dim([7, 20], [15, 20], '8.0', 1.2));
  sh.push(text([11, -1.1], '램프 위 기둥 뺌', { size: 's' }));
  return { title: '램프 곁에서 비킴', ...CP, shapes: sh };
}

// ==== 5. 규칙 다시 세기 (F7) ====
// draw: 도면으로 받친 장수(회의 기록 포함, 이번 실행은 0장 봄), guide: 지지하는 지침 수, verdict
const RULES = [
  { r: 'R1', name: '램프 입구는 차 문 곁 가장자리', draw: 1, drawNote: '비치로드(모서리, 회의)', guide: 3, guideNote: 'Essex, Boise, #167 공고 2곳', v: '맞음', fix: '그대로. 모서리도 가장자리로 센다', c: 'C3, C22, C27, C30' },
  { r: 'R2', name: '직선이 기본, 곡선은 90° 까지, 원형은 큰 시설만', draw: 3, drawNote: '회의가 본 3장이 모두 굽은 램프(반례)', guide: 1, guideNote: 'Boise(원형 나선 조건)', v: '버릴 것', fix: '"직선이 기본"을 거르기로 쓰지 않는다. 원형 나선만 조건부로 남긴다', c: 'C2, C3, C29' },
  { r: 'R3', name: '램프 끝은 완화 → 곧은 차로 → 갈림', draw: 1, drawNote: '비치로드 위아래 완화(회의), Hurontario 7.5% 글자', guide: 4, guideNote: 'Boise 전이, LTA, Vancouver, 서울시', v: '맞음', fix: '그대로. 곧은 길 5 m 는 숫자 근거가 아직 없다', c: 'C3, C25, C29' },
  { r: 'R4', name: '고리·격자로 잇고, 막다른 끝엔 돌 자리', draw: 0, drawNote: '—', guide: 6, guideNote: 'AS/NZS, LTA, Vancouver, Boise, uidaho, 최적화 논문', v: '고칠 것', fix: '돌 자리만으로 넘기지 않는다. 막다른 통로는 두 방향일 때만, 길이는 칸 여섯 + 1 m 안', c: 'C7~C12, C14' },
  { r: 'R5', name: '칸 줄은 차로 양쪽, 램프 경사 옆 칸 없음', draw: 0, drawNote: '—', guide: 2, guideNote: 'LTA, Boise(두 방향 90°)', v: '맞음', fix: '그대로', c: 'C14, C29' },
  { r: 'R6', name: '기둥은 칸 셋 8.1 마다, 통로에서 물림', draw: 0, drawNote: '—', guide: 4, guideNote: 'building, Boise, AS/NZS, SH', v: '고칠 것', fix: '긴 경간(칸 뒤에만 기둥, 약 16 m)을 둘째 꼴로 더한다', c: 'C16, C18, C19, C23' },
  { r: 'R7', name: '위층과 어긋나면 위층이 전이로 맞춤', draw: 0, drawNote: '—', guide: 1, guideNote: 'SH 연구', v: '보류', fix: '도면 단면이 있어야 센다', c: 'C23' },
  { r: 'R8', name: '코어는 칸 줄 띠 안', draw: 1, drawNote: 'Hurontario: 램프 곁(회의)', guide: 2, guideNote: 'Boise(모서리·끝), building', v: '고칠 것', fix: '코어 자리를 셋으로: 칸 띠 안 / 램프 곁 / 막다른 모서리', c: 'C2, C13, C17' },
  { r: 'R9', name: '사람이 차로를 건너지 않게', draw: 0, drawNote: '—', guide: 4, guideNote: 'Boise, building, AS/NZS, AT', v: '고칠 것', fix: '"건너지 않게"가 아니라 "건넘을 정한 자리로 모은다"', c: 'C13, C17, C19, C21' },
  { r: 'R10', name: '램프 띠는 코어·칸 줄 밖, 램프 아래 칸 없음', draw: 2, drawNote: 'Hurontario 코어 곁, 900 Lakeshore 램프 밑 칸(글자)', guide: 1, guideNote: 'LTA', v: '고칠 것', fix: '램프 아래는 맑은 높이가 남는 곳부터 칸 허용. 코어는 램프 곁에 붙어도 됨', c: 'C2, C26, C31' },
];
res.rules = RULES.map(({ r, draw, guide, v }) => ({ r, draw, guide, v }));
function rulesChart() {
  const sh = [];
  const H = 2.2;
  const top = RULES.length * H + 2.4;
  sh.push(text([0.2, top - 0.6], '규칙', { size: 's', anchor: 'start' }));
  sh.push(text([8.0, top - 0.6], '도면(장)', { size: 's', anchor: 'start' }));
  sh.push(text([17.5, top - 0.6], '지침(개)', { size: 's', anchor: 'start' }));
  sh.push(text([31.5, top - 0.6], '판정', { size: 's', anchor: 'start' }));
  RULES.forEach((q, i) => {
    const y = top - 2 - i * H;
    sh.push(text([0.2, y], q.r, { size: 's', anchor: 'start' }));
    for (let k = 0; k < 3; k++) sh.push(poly(rect(4 + k * 1.3, y - 0.45, 4 + k * 1.3 + 1.0, y + 0.45), k < q.draw ? 'mass' : 'ghost'));
    for (let k = 0; k < 6; k++) sh.push(poly(rect(13.5 + k * 1.3, y - 0.45, 13.5 + k * 1.3 + 1.0, y + 0.45), k < q.guide ? 'zone' : 'ghost'));
    sh.push(text([31.5, y], q.v, { size: 's', anchor: 'start', role: q.v === '맞음' ? undefined : 'accent' }));
  });
  return { width: 38, height: top + 0.4, shapes: sh };
}

// ==== 6. 출처 ====
const SESSION = 'https://claude.ai/code/session_012YfDucZjfca3o7ezyPxezd';
const sources = [
  { id: 'S1', title: '저장소: #177 카드 본문(주차 ② 순환 동선·코어·기둥), gh api 로 읽음', url: 'https://github.com/lvnovrthts/archlang/issues/177', kind: '원전' },
  { id: 'S2', title: '저장소: 12-30 저녁 회의록 2절 "주차: 실제 도면부터" (meetings/2026-12-30-evening.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-30-evening.md', kind: '원전' },
  { id: 'S3', title: '저장소: #176 램프의 자리와 형식 (R-2026-12-31-ramp-position-forms, 브랜치 claude/research-176-ramp-forms). 도면 25장 목록(글자만)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-176-ramp-forms/research/reports/2026-12-31-ramp-position-forms/', kind: '해설' },
  { id: 'S4', title: '저장소: #167 주차 관계 규칙 R1~R10 (R-2026-12-30-parking-relations). SH 연구, 국내 공고 넷, LTA, Vancouver 를 원문확인한 보고서', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-30-parking-relations/', kind: '해설' },
  { id: 'S5', title: '저장소: #170 주차 다시 그리기 (R-2026-12-30-parking-rules-redraw) data.json 의 새 여섯 평면', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-30-parking-rules-redraw/', kind: '도면' },
  { id: 'S6', title: 'Standards Australia/NZ, AS/NZS 2890.1 Parking facilities Part 1: Off-street car parking, 공개 의견 수렴용 작업 초안(WebFetch 글자 요약)', url: 'https://consultations.standards.govt.nz/draft-standards/as-nzs-2890-1-parking-facilities-off-street-car-pa/user_uploads/105480-asnzs-2890.1-working-draft.pdf', kind: '표준' },
  { id: 'S7', title: 'CCDC Boise Parking Structure Design Guidelines 발췌(City of Lake Forest Park 게시, WebFetch 글자 요약)', url: 'https://www.cityoflfp.gov/DocumentCenter/View/7697/Excerpts-from-Boise-Parking-Structure-Design-Guidelines', kind: '해설' },
  { id: 'S8', title: 'Building (UK), Cost model: Car parks (WebFetch 글자 요약)', url: 'https://building.co.uk/main-navigation/cost-model-car-parks/5075855.article', kind: '해설' },
  { id: 'S9', title: 'University of Idaho NIATT Lab Manual, Design of Off-Street Facilities (WebFetch 글자 요약)', url: 'https://www.webpages.uidaho.edu/niatt_labmanual/Chapters/ParkingLotDesign/ProfessionalPractice/DesignOfOffStreetFacilities.htm', kind: '해설' },
  { id: 'S10', title: 'A Branch-and-Cut Algorithm for the Optimal Design of Parking Lots with One-way and Two-way Lanes, arXiv:2506.09961 (WebFetch 글자 요약)', url: 'https://arxiv.org/pdf/2506.09961', kind: '논문' },
  { id: 'S11', title: 'Auckland Transport, Engineering Design Code: Parking (version 2) (WebFetch 글자 요약)', url: 'https://AT.govt.nz/media/1991687/engineering-design-code-parking-version-2.pdf', kind: '표준' },
  { id: 'S12', title: 'Essex Design Guide, Underground parking (WebFetch 글자 요약)', url: 'https://www.essexdesignguide.co.uk/design-details/parking-design/underground-parking/', kind: '해설' },
  { id: 'S13', title: '이 보고서의 셈과 그림: gen.mjs, results.json', url: `https://github.com/lvnovrthts/archlang/blob/claude/research-177-parking-circulation-core/research/reports/2026-12-31-parking-circulation-core/gen.mjs`, kind: '도면' },
  { id: 'S14', title: '어림과 해석(출처 없음)', kind: '해설' },
  { id: 'S15', title: '이 예약 실행의 작업 지시(부모 세션, 12-31): 네트워크 확인 결과와 #176-가 (나) 적용', kind: '원전' },
];

const d6 = new170.map((n) => n.dead);
const claims = [
  { id: 'C1', claim: '카드는 #170 의 새 안이 차로가 한쪽에서만 이어져 반대쪽 끝이 모두 막다른 길이라고 적고, 책임자의 12-28 말로 램프와 코어는 같이 잡고 코어 형식을 정한 뒤 램프와 함께 움직여 맞춘다고 적는다.', source: 'S1', locator: '"배경" 둘째·셋째 줄', quote: '', grade: '원문확인', verifier: 'gh api issues/177' },
  { id: 'C2', claim: '12-30 회의는 미시소가 P1(3115 Hurontario)과 더블린 314171 의 램프가 90도로 굽어 내려가고, 앞의 것은 엘리베이터 코어 옆에 붙어 있다고 적었다. 도면은 그 회의 세션에서만 열렸다.', source: 'S2', locator: '2절 셋째 항목', quote: '앞의 것은 엘리베이터 코어 옆에 붙어 있다', grade: '원문확인', verifier: '회의록 파일' },
  { id: 'C3', claim: '카드는 회의가 연 더블린 비치로드 지하 램프가 대지 모서리를 따라 굽어 내려가고, 중심선 반경 약 10.6 m, 가운데 물매 16.6%, 위아래 완화 구간이 적혀 있다고 쓴다.', source: 'S1', locator: '"도면을 여는 길"', quote: '', grade: '2차자료' },
  { id: 'C4', claim: '#176 은 공개 도면 25장(아일랜드 21, 미시소가 4)의 글자 층만 읽었고 그림은 0장 보았다. 25장 어느 글자에도 램프 폭·반경 숫자가 없다.', source: 'S3', locator: '표 1, C24, C39', quote: '', grade: '2차자료' },
  { id: 'C5', claim: '이번 실행의 셸은 pleanala.ie, mississauga.ca, limerick.ie, koreascience.kr, planningapplicationie(amazonaws)에 프록시 403 을 받았고, pleanala PDF 의 WebFetch 도 승인 대기로 실패했다(부모 세션 확인). 우회하지 않았다.', source: 'S15', locator: '지시문 "network situation" 절', quote: '', grade: '2차자료' },
  { id: 'C6', claim: `계산: #170 의 새 여섯 평면에서 다른 차로·램프와 닿지 않는 차로 끝을 세면 1~3안은 둘씩(${d6[0].join('·')} m), 4·5안은 하나(${d6[3].join('·')} m), 6안은 다섯(${d6[5].join('·')} m)이다.`, source: 'S5', locator: 'data.json F4·F5 의 차로(grid) 사각형, results.json dead170', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
  { id: 'C7', claim: 'AS/NZS 2890.1 작업 초안은 막다른 통로와 끝 칸을 마지막 칸 너머 1.0 m 이상 늘리고, 끝에서 돌아 앞으로 나갈 수 없으면 막다른 통로의 길이를 90° 칸 여섯의 폭 + 1.0 m 이하로 둔다.', source: 'S6', locator: '2.4.2(c), 그림 2.3', quote: 'the maximum length of a blind aisle shall be equal to the width of six 90 degree spaces plus 1.0 m', grade: '2차자료' },
  { id: 'C8', claim: `우리 칸 너비 2.5 m 로 바꾸면 그 한도는 ${BLIND_MAX} m 다. #170 의 50 m 막다른 길은 그 세 배가 넘는다.`, source: 'S13', locator: 'results.json blindMax', quote: '', grade: '추정' },
  { id: 'C9', claim: 'uidaho 설계 자료는 90° 칸의 두 방향 통로는 짧은 막다른 통로를 둘 수 있다고 하고, 한 방향 통로는 먼 길을 피하려고 가로 통로를 더 두어야 한다고 쓴다.', source: 'S9', locator: '90° parking, one-way circulation 항목', quote: 'can allow short, dead-end aisles', grade: '2차자료' },
  { id: 'C10', claim: '한 방향·두 방향 차로 주차장 최적 배치 논문은 두 방향 모델에서 막다른 끝의 되돌기를 허용하고, 한 방향 모델은 막다른 길과 막힌 골목이 생기지 않게 제약을 건다.', source: 'S10', locator: '3.2절, 4.2절', quote: 'the driving layouts will also not contain dead ends or cul-de-sacs', grade: '2차자료' },
  { id: 'C11', claim: '#167 이 원문확인한 바로, 싱가포르 LTA 는 막다른 통로의 끝 칸을 3.0 m 로 넓히고 한 방향 순환과 입구·출구 분리를 권하며, Vancouver 는 차가 10 m 넘게 후진하지 않게 한다.', source: 'S4', locator: '#167 C28, C29', quote: '', grade: '2차자료' },
  { id: 'C12', claim: '#167 이 원문확인한 국내 아파트 공고 넷은 모두 지하에 교차로가 생겨 보차가 간섭한다고 쓰고, 한 곳은 회차 공간이 없어 불편하다고 쓴다.', source: 'S4', locator: '#167 C15, C18', quote: '', grade: '2차자료' },
  { id: 'C13', claim: 'Boise 지침은 계단·엘리베이터 탑을 보행자가 차로를 건너지 않게 두고, 계단은 대개 죽은 모서리에, 엘리베이터는 보행 방향의 끝에 두며, 계단은 둘 이상이다.', source: 'S7', locator: 'p.22, p.28', quote: '', grade: '2차자료' },
  { id: 'C14', claim: '같은 지침은 90° 칸에 한 방향 흐름을 쓰지 말고 두 방향을 쓰라고 한다.', source: 'S7', locator: 'p.15', quote: '', grade: '2차자료' },
  { id: 'C15', claim: '같은 지침은 칸 줄이 한 줄뿐이면 돌기가 매우 어렵고, 회전 통로 양쪽 첫 칸을 물리며, 두 방향 끝 회전 통로를 26 ft(약 7.9 m) 이상으로 하라고 쓴다.', source: 'S7', locator: 'p.26', quote: '', grade: '2차자료' },
  { id: 'C16', claim: '영국 주차 건물 비용 모델은 기둥을 칸 둘(4.8 m)이나 흔히 칸 셋(7.2 m)마다, 또는 약 16 m 긴 경간으로 두고, 받침을 차로 양쪽에 두어 경간을 줄이며, 기둥 자리는 칸과 문 열림을 막지 않게 정한다고 쓴다.', source: 'S8', locator: 'structural grid 문단', quote: 'columns at every second parking bay, 4.8m, or typically every third at 7.2m', grade: '2차자료' },
  { id: 'C17', claim: '같은 글은 보행 길을 엘리베이터·계단 코어와 정산기로 잇고 알맞은 곳에 정한 건널 자리를 두며, 차에서 목적지까지 최대 180 m 를 든다.', source: 'S8', locator: 'pedestrian routes 문단', quote: '', grade: '2차자료' },
  { id: 'C18', claim: 'Boise 지침은 겹줄 묶음 폭을 약 54~60 ft(16.5~18.3 m)로, 현장타설 기둥 간격을 약 20~27 ft(6.1~8.2 m)로 들고, 시야를 가리는 짧은 경간을 권하지 않는다.', source: 'S7', locator: 'p.9, p.31, p.44', quote: '', grade: '2차자료' },
  { id: 'C19', claim: 'AS/NZS 2890.1 작업 초안은 양옆에 기둥이 있는 칸을 2.6 m 이상으로, 기둥이 문 열림을 막는 쪽은 0.3 m 더 넓히고, 바쁜 순환 차로를 건너는 보행자는 안전한 건널 자리로 이끌게 한다.', source: 'S6', locator: '6.3, 2.4.1.4(b)(ii), 5.1.1', quote: 'they shall be guided to a safe crossing point', grade: '2차자료' },
  { id: 'C20', claim: '같은 초안은 반 층 엇갈림 주차장에서 엇갈림 자리에 계단이나 보행 경사로를 두어 보행자가 차량 램프를 쓰지 않게 한다.', source: 'S6', locator: '5.1.2', quote: '', grade: '2차자료' },
  { id: 'C21', claim: '오클랜드 교통국 설계 기준은 큰 주차장에서 주차 통로를 순환로로 쓰면 붐빌 때 안전·정체 문제가 생길 수 있어 순환로를 따로 두라고 하고, 차가 도로로 후진해 나가지 않게 대지 안에서 돌게 한다.', source: 'S11', locator: '1.3절', quote: '', grade: '2차자료' },
  { id: 'C22', claim: 'Essex 설계 지침은 지하주차장 램프를 도로에서 바로 들고, 모든 지하주차장에 지상 출입 로비로 가는 엘리베이터를 두게 한다.', source: 'S12', locator: 'Underground parking 쪽', quote: 'must be located directly off a street', grade: '2차자료' },
  { id: 'C23', claim: '#167 이 원문확인한 SH 장수명주택 연구는 지하 기둥을 8 × 8 m 격자에 칸 셋으로 두고, 위층과 어긋나면 전이층으로 대수를 늘렸다(509 → 517대).', source: 'S4', locator: '#167 C7, C9', quote: '', grade: '2차자료' },
  { id: 'C24', claim: '#167 이 원문확인한 국내 공고 넷 가운데 셋은 대수를 늘리려고 기둥 간격이 일정하지 않다고 쓴다.', source: 'S4', locator: '#167 C14', quote: '', grade: '2차자료' },
  { id: 'C25', claim: '#176 이 읽은 클레어몬트 주차 평면 글자는 "RAMP TO BASEMENT" 와 "RAMP FROM BASEMENT" 를 따로 적는다.', source: 'S3', locator: '#176 C23', quote: '', grade: '2차자료' },
  { id: 'C26', claim: '#176 이 읽은 900 Lakeshore P1 의 글자에는 "PARKING SPACES BELOW RAMP FROM GRADE" 가 있고, 3115 Hurontario P1 에는 램프 위·아래 맑은 높이 2.5 m 가 있다.', source: 'S3', locator: '#176 C16, C17', quote: '', grade: '2차자료' },
  { id: 'C27', claim: '#167 이 원문확인한 우미린 어반파크 공고는 단지 주출입구·지하주차장 출입구·회차로를 한 자리에 모았다.', source: 'S4', locator: '#167 C16', quote: '', grade: '2차자료' },
  { id: 'C28', claim: '카드는 320285 의 다른 장에 램프 1:14.5 와 주차장 1,413㎡ 가 적혀 있다고 쓴다.', source: 'S1', locator: '"도면을 여는 길" 320285 줄', quote: '', grade: '2차자료' },
  { id: 'C29', claim: '#167 이 원문확인한 Boise 지침은 주차하지 않는 원형 나선 램프를 공항·대형 판매 같은 큰 시설과 작거나 모난 대지에 쓴다고 한다.', source: 'S4', locator: '#167 C24', quote: '', grade: '2차자료' },
  { id: 'C30', claim: '#176 이 읽은 코넬스코트 지하 평면 글자에는 "PROPOSED ACCESS FROM N11" 이 있다.', source: 'S3', locator: '#176 표 1 23번', quote: '', grade: '2차자료' },
  { id: 'C31', claim: '#167 이 원문확인한 LTA 지침은 칸과 이웃 램프가 같은 높이여야 한다고 해서 램프 경사 옆에 칸을 붙이지 않는다.', source: 'S4', locator: '#167 C29', quote: '', grade: '2차자료' },
  { id: 'C32', claim: '#176 의 셈으로 ㄷ자 램프(1차로 3.6, 내변 5)는 가운데에 폭 10 m 의 섬이 생기고 날개 하나가 13.31 m 다.', source: 'S3', locator: '#176 C36', quote: '', grade: '2차자료' },
  { id: 'C33', claim: '#170 은 직선 램프 띠(6.6 m)가 물린 기둥 줄 사이(8.0 m)에 들어 R3·R6·R10 을 함께 지키는 거의 유일한 길이라고 해석했다.', source: 'S5', locator: '#170 3절, C23', quote: '', grade: '2차자료' },
  { id: 'C34', claim: '묶음 여섯(G1~G6)은 실제 도면에서 센 것이 아니라 지침 글과 회의 기록을 묶은 후보 꼴이다. 묶음마다 "몇 장 중 몇 장"은 비어 있다.', source: 'S14', locator: '이 보고서 해석', quote: '', grade: '추정' },
  { id: 'C35', claim: `계산: 묶음 그림의 칸 수는 G1 ${g.G1.meta.stalls}, G2 ${g.G2.meta.stalls}, G3 ${g.G3.meta.stalls}, G4 ${g.G4.meta.stalls}, G5 ${g.G5.meta.stalls}, G6 ${g.G6.meta.stalls} 대이고, 램프 끝에서 코어까지 곧은 거리는 G1 ${g.G1.meta.coreFromRampEnd}, G2 ${g.G2.meta.coreFromRampEnd}, G3 ${g.G3.meta.coreFromRampEnd}, G4 ${g.G4.meta.coreFromRampEnd}, G5 ${g.G5.meta.coreFromRampEnd}, G6 ${g.G6.meta.coreFromRampEnd} m 다.`, source: 'S13', locator: 'results.json groups', quote: '', grade: '원문확인', verifier: 'gen.mjs' },
  { id: 'C36', claim: `#170 1안을 고리로 닫으려면 서쪽에 세로 통로 하나(6 × 약 27 m)를 더해야 하고, 칸 줄 셋의 끝을 먹어 칸 약 ${lostStalls}대를 내준다.`, source: 'S13', locator: 'results.json fix170', quote: '', grade: '추정' },
  { id: 'C37', claim: '규칙 열 줄의 판정(맞음·고칠 것·버릴 것·보류)은 위 지침 글과 회의 기록으로 내린 우리 판단이다. 도면으로 받친 장수는 회의 기록과 #176 의 글자뿐이다.', source: 'S14', locator: '표 3, F7', quote: '', grade: '추정' },
  { id: 'C38', claim: 'ㄷ자 섬에 코어를 두는 꼴(G6)과 굽은 램프 섬 곁의 코어(G4)는 #176 표 3 의 어림("섬에 코어나 칸")과 회의 기록 한 장에서 나온 추정이다.', source: 'S14', locator: '#176 표 3, C2', quote: '', grade: '추정' },
  { id: 'C39', claim: '#167 은 IStructE 권고의 목차에 막다른 주차(5.4.2), 기둥 위치(5.3.7), 엘리베이터와 계단 코어(4.3)가 따로 있지만 본문은 열지 못했다고 적었다.', source: 'S4', locator: '#167 C32', quote: '', grade: '2차자료' },
];
const gradeCount = claims.reduce((a, c) => ({ ...a, [c.grade]: (a[c.grade] || 0) + 1 }), {});

// ==== 7. 표 ====
// 관계 표: #176 표 1 의 25장을 행으로
const d176rows = [
  ['IE-305680 라헤니', '1:500', '465', '—'],
  ['IE-320285 몽크스타운 D1', '1:200', '81', '다른 장: 램프 1:14.5, 주차 1,413㎡ (C28)'],
  ['IE-313331a 소즈 PL-21-301', '1:400', '300', '—'],
  ['IE-304782 밀타운', '1:200', '64', '—'],
  ['IE-314458 산트리', '1:200', '213', '—'],
  ['CA-2224 3115 Hurontario P1', '1:150', '34', '굽은 90° 램프, 엘리베이터 코어 곁(회의, C2). 거리 모름'],
  ['CA-2508 900 Lakeshore P1', '1:150', '60', '램프 밑에 칸(글자, C26)'],
  ['CA-2415 Erin Mills P1', '1:400', '736', '—'],
  ['CA-Bloor P1', '1:250', '1035', '램프 둘(차고 A·B)'],
  ['IE-306102a 클레어몬트', '1:500', '439', '드는 램프·나는 램프 따로(글자, C25)'],
  ['IE-306102b 클레어몬트 도로', '1:2000', '—', '—'],
  ['IE-311591a 휴스턴 -1층', '1:200', '—', '−1↔−2 두 차로 램프 새 선형(글자)'],
  ['IE-311591b 휴스턴 지하', '1:500', '—', '—'],
  ['IE-313331b 소즈 PL-21-303', '1:200', '—', '—'],
  ['IE-309026a 글레나먹 B1', '1:250?', '—', '"RAMP TO BASEMENT LEVEL 1/2"'],
  ['IE-309026b 글레나먹 B2', '1:200?', '—', '—'],
  ['IE-305982a 노크나캐라 배치', '1:250', '—', '드나드는 램프 하나(글자)'],
  ['IE-305982b 노크나캐라 주차', '1:200', '181', '—'],
  ['IE-310413a 케넴', '1:200', '132', '—'],
  ['IE-310413b 케넴 도로', '1:500', '—', '—'],
  ['IE-305319 클롱그리핀 14동', '1:250', '162', '—'],
  ['IE-304346 시버스', '1:250', '181', '—'],
  ['IE-312132 코넬스코트', '1:200', '236', 'N11 에서 들어옴(글자, C30)'],
  ['IE-314171 베일리 깁슨 2', '1:200', '78', '굽은 90° 램프(회의, C2)'],
  ['IE-304028 오페라 2B', '1:100', '—', '—'],
];
const NS = '그림 못 봄';
const relTable = {
  caption: `표 1. 관계 표(빈 틀). 행은 #176 표 1 의 25장이다. 그림이 있어야 채우는 여섯 칸은 모두 "${NS}"이다(이번 실행은 그림 0장). 마지막 칸만 글자와 회의 기록에서 옮겼다. 다음 실행이 F2 의 재는 법으로 채운다 [C4, C5].`,
  head: ['#', '도면', '축척', '대수', '순환 꼴', '막다른 길 수·길이', '램프 끝 자리', '코어–램프 거리·쪽', '기둥 간격', '기둥–차로', '글자·회의에서 아는 것'],
  rows: d176rows.map((r, i) => [String(i + 1), r[0], r[1], r[2], NS, NS, NS, NS, NS, NS, r[3]]),
};
const groupTable = {
  caption: '표 2. 되풀이될 짝 묶음 후보 여섯(순환 꼴 × 램프 자리 × 코어 자리). "몇 장 중 몇 장"은 그림을 봐야 세므로 비웠다. 받치는 것은 지침 글과 회의 기록이고 묶음 자체는 우리 추정이다 [C34].',
  head: ['묶음', '순환 꼴', '램프 끝이 닿는 자리', '코어 자리', '쓰일 법한 곳(추정)', '받치는 글', '장수'],
  rows: [
    ['G1', '한 방향 한 바퀴 고리', '고리 한 변과 한 줄, 곧은 길 뒤 첫 갈림', '겹줄 가운데 띠, 양쪽 차로에 닿음', '업무·상업 지하, 칸 50~150', 'C11, C14(반례), C17', '—'],
    ['G2', '두 방향 격자(교차로)', '주 차로 끝', '동마다 칸 띠 안', '국내 아파트 단지 지하', 'C12, C23, C24', '—'],
    ['G3', '두 방향 한 줄, 짧은 막다른 끝', '통로 머리', '막다른 끝(모서리)', '근생·다세대, 칸 스무 대 안팎', 'C7, C9, C13', '—'],
    ['G4', '고리(한 방향 또는 두 방향)', '대지 모서리 굽은 램프 끝이 고리 모퉁이', '굽은 램프 안쪽 섬 곁', '모서리 대지, 램프가 들어갈 길이가 모자랄 때', 'C2, C3, C38', '회의 2장(Hurontario 코어 곁, 비치로드 모서리)'],
    ['G5', '한 방향 고리를 지나감', '드는 램프와 나는 램프를 따로', '램프 반대 끝', '대수가 많은 시설', 'C11, C25', '—'],
    ['G6', '고리 + 아래층으로 가는 갈림', 'ㄷ자 램프 날개 머리', 'ㄷ자 섬 안', '여러 층 지하', 'C32, C38', '—'],
  ],
};
const ruleTable = {
  caption: '표 3. #167 의 규칙 열 줄을 다시 센 것. "도면"은 그림으로 받친 장수로, 모두 12-30 회의 기록이나 #176 의 글자다(이번 실행이 본 장은 0). "지침"은 같은 말을 하는 지침 수다. 판정은 우리 판단이다 [C37].',
  head: ['규칙', '내용(#167)', '도면 받침', '지침 지지', '판정', '고쳐 쓸 것', '근거'],
  rows: RULES.map((q) => [q.r, q.name, `${q.draw}장: ${q.drawNote}`, `${q.guide}: ${q.guideNote}`, q.v, q.fix, q.c]),
};

// ==== 8. 도판 ====
const figures = [
  {
    id: 'F1', view: 'plan', wide: true, units: 'm', flow: true,
    caption: `#170 새 1안의 막다른 길과 고리로 닫은 안(같은 축척, #170 data.json 의 차로·램프 좌표를 줄여 그림). 가는 사각형이 차로, 연한 띠가 칸 줄, 파란 면이 램프, 굵은 파란 화살표가 차 길이다. (a) #170: 램프 끝에서 동쪽 세로 통로를 거쳐야만 위 두 차로에 들고, 두 차로의 서쪽 끝(점)이 50 m 막다른 길이다. (b) 서쪽에 세로 통로 하나(파란 띠)를 더하면 고리가 닫히고 막다른 길이 없어진다. 대신 칸 줄 끝을 먹어 칸 약 ${lostStalls}대를 내준다(어림) [C6, C36].`,
    panels: [
      { title: '#170 새 1: 한쪽에서만 이음', width: 66, height: 48, shapes: plan170(false) },
      { title: '서쪽 통로를 더해 고리로', width: 66, height: 48, shapes: plan170(true) },
    ],
  },
  {
    id: 'F2', view: 'plan', wide: true, units: 'm',
    caption: '관계 표의 여섯 칸을 도면에서 재는 법(G1 그림 위에 표시, 실제 도면 아님). ① 순환 꼴: 화살표를 따라 고리·격자·빗살을 가린다. ② 막다른 길: 다른 차로와 만나는 마지막 자리에서 끝까지 잰 길이와 수. ③ 램프 끝: 완화가 끝나는 점이 고리의 변·모퉁이·통로 머리 가운데 어디에 닿는가. ④ 코어–램프: 램프 끝 점에서 코어 벽까지 곧은 거리와 방향. ⑤ 기둥 간격: 차로 방향 중심 간격. ⑥ 기둥–차로: 기둥 면에서 차로 선까지. 가는 줄무늬 칸은 사람이 차로를 건널 자리다 [C34].',
    ...measurePanel(),
  },
  {
    id: 'F3', view: 'plan', wide: true, units: 'm',
    caption: `되풀이될 짝 묶음 후보 ① (같은 축척, 같은 색: 회색 칸이 칸, 가는 사각형이 차로, 파란 면이 램프, 진한 회색이 코어, 검은 작은 네모가 기둥, 굵은 파란 화살표가 차 길, 파란 점이 램프 끝, 가는 줄무늬 칸이 건널 자리). (a) G1: 램프가 차로 A 와 한 줄로 들어와 곧은 길 5 m 뒤 한 방향 고리에 든다. 코어는 겹줄 가운데 한 모듈을 차지해 두 차로에 닿고, 바깥 칸 줄의 사람은 정한 자리에서 차로를 건넌다. (b) G2: 가로 통로 셋이 두 방향 격자를 만들고, 동 코어 둘이 칸 띠 안에 선다. 교차가 넷 생긴다. 칸 ${g.G1.meta.stalls}·${g.G2.meta.stalls}대 [C11, C12, C17, C34, C35].`,
    panels: [strip(g.G1), strip(g.G2)],
  },
  {
    id: 'F4', view: 'plan', wide: true, units: 'm',
    caption: `되풀이될 짝 묶음 후보 ② (F3 과 같은 축척·색). (a) G3: 작은 대지의 두 방향 한 줄 통로. 램프 끝(왼쪽 점)이 통로 머리이고 막다른 끝(오른쪽 점)에 코어가 선다(엘리베이터는 보행 방향의 끝). 통로 길이 ${g.G3.meta.deadLen} m 는 AS/NZS 초안 한도를 우리 칸으로 바꾼 ${BLIND_MAX} m 를 조금 넘어 끝 1 m 를 돌 자리로 쓴다. (b) G4: 대지 모서리를 따라 굽은 90° 램프(내변 6, 폭 6.5)가 고리의 서남 모퉁이로 들고, 코어는 램프 안쪽 섬 곁에 붙는다. 램프 끝에서 코어까지 ${g.G4.meta.coreFromRampEnd} m [C2, C3, C7, C9, C13, C35, C38].`,
    panels: [strip(g.G3), strip(g.G4)],
  },
  {
    id: 'F5', view: 'plan', wide: true, units: 'm',
    caption: `되풀이될 짝 묶음 후보 ③ (F3 과 같은 축척·색). (a) G5: 한 차로(3.6) 드는 램프와 나는 램프를 나눠, 차는 한 방향 고리를 한 번 지나 나간다. 가는 화살표는 자리를 못 찾은 차가 다시 도는 길. 코어는 램프 반대 끝. (b) G6: 지하 1층 고리에서 갈려 ㄷ자 램프로 지하 2층에 내려간다. 내변 5 m 되돌이가 만든 폭 10 m 섬에 코어를 둔다. 옅은 띠는 지하 2층으로 가는 날개, 가는 선은 사람이 코어에서 지하 1층으로 나오는 길 [C11, C25, C32, C38].`,
    panels: [strip(g.G5), strip(g.G6)],
  },
  {
    id: 'F6', view: 'plan', wide: true, units: 'm',
    caption: '기둥 줄을 정하는 넷(같은 축척, 겹줄 하나 16 m). (a) 칸 묶음: 칸 셋 + 기둥 0.6 = 8.1 m 마다, 통로 선에서 1 m 물려 차로 건너 8.0 m. (b) 긴 경간: 칸 뒤에만 기둥, 겹줄을 한 경간(약 16.6 m)으로 건넘. (c) 위층 구조: 옅은 선이 위층 벽 줄(어림 6 m 간격), 파란 띠가 전이 보. 주차 격자를 지키고 위층이 맞춘다. (d) 램프 곁: 직선 램프 띠 6.6 m 가 물린 기둥 줄 사이 8.0 m 에 들고, 격자가 램프 위에 떨어지는 기둥(옅은 네모)은 뺀다 [C16, C18, C23, C33].',
    panels: [colA(), colB(), colC(), colD()].map((q) => ({ ...q, shapes: up(q.shapes) })),
  },
  {
    id: 'F7', view: 'diagram',
    caption: '#167 규칙 열 줄 다시 세기. 회색 칸은 그림으로 받친 장수(회의 기록과 #176 글자, 최대 3), 파란 칸은 같은 말을 하는 지침 수(최대 6), 오른쪽이 판정이다. 도면 받침은 R2 의 반례 셋을 빼면 0~2장이다 [C37].',
    ...rulesChart(),
  },
];

// ==== 9. 본문 ====
const data = {
  id: 'R-2026-12-31-parking-circulation-core',
  title: '주차의 순환 동선·코어·기둥이 램프와 맺는 관계: 짝 묶음 후보와 재는 법',
  date: '2026-12-31',
  dept: 'research',
  issue: 177,
  summary: [
    '이번 예약 실행도 도면 그림을 한 장도 보지 못했다(프록시 막힘, #176-가 (나)로 진행). 관계 표는 #176 의 25장을 행으로 둔 빈 틀이고, 다시 그리기 열두 장과 묶음별 장수는 비웠다.',
    `#170 의 막다른 길은 저장소 좌표로 셌다: 새 1~3안은 50 m 막다른 길 둘, 4·5안 하나, 6안 다섯. AS/NZS 초안 한도(칸 여섯 + 1 m, 우리 칸으로 ${BLIND_MAX} m)의 세 배가 넘는다. 서쪽 세로 통로 하나로 고리가 닫힌다(F1).`,
    '지침 글로 짝 묶음 후보 여섯(G1~G6)을 같은 축척·같은 색으로 그렸다: 한 방향 고리, 두 방향 격자, 짧은 막다른 통로, 모서리 굽은 램프 + 섬 곁 코어, 들고 남 나눔, ㄷ자 섬 코어. 장수는 비었다.',
    '#167 규칙 다시 세기: 맞음 R1·R3·R5, 고칠 것 R4(막다른 길 길이 한도)·R6(긴 경간)·R8(코어 자리 셋)·R9(건넘을 모음)·R10(램프 밑 칸), 버릴 것 R2(직선 기본), 보류 R7. 도면 받침은 0~2장.',
    `주장 ${claims.length}개: 원문확인 ${gradeCount['원문확인'] || 0} / 2차자료 ${gradeCount['2차자료'] || 0} / 추정 ${gradeCount['추정'] || 0}. 결정 요청 #177-가(막다른 길 한도) 가 가장 중요하다.`,
  ],
  abstract: `카드는 #176 이 모은 도면 위에 순환 동선, 코어, 기둥을 얹어 되풀이되는 짝을 찾으라고 했다 [C1]. 이번 예약 실행은 그 일의 바탕인 도면 그림을 한 장도 열지 못했다. 셸의 프록시가 도면이 있는 누리집을 막았고 우회하지 않았다 [C5]. 그래서 결정 요청 #176-가 의 기본 동작 (나)를 따라, 그림이 있어야 채우는 칸은 비우고 세 가지를 했다. 첫째, 관계 표를 #176 의 25장을 행으로 하는 빈 틀로 만들고, 각 칸을 도면에서 어떻게 재는지 그림으로 정했다. 둘째, 지침 글과 12-30 회의 기록에서 짝 묶음 후보 여섯을 뽑아 같은 축척·같은 색으로 그렸다 [C34]. 셋째, #167 의 규칙 열 줄을 지침 글로 다시 셌다. 도면 없이도 분명한 것이 하나 있다. #170 의 새 안은 차로가 한쪽에서만 이어져 막다른 길이 50 m 에 이르고 [C6], 이것은 AS/NZS 초안이 막다른 통로에 거는 한도(칸 여섯 + 1 m)의 세 배가 넘는다 [C7, C8]. 그래서 #167 의 R4 는 "돌 자리만 두면 된다"에서 "두 방향일 때 짧게만"으로 고쳐야 한다.`,
  questions: [
    '실제 도면에서 순환 동선은 어떤 꼴인가: 한 바퀴 고리, 두 고리, 막다른 빗살, 한 방향/두 방향. 막다른 길은 언제 있고 얼마나 긴가.',
    '램프 끝은 순환의 어디에 닿나. 코어는 순환과 램프에서 어느 쪽, 얼마나 떨어져 있나. 사람은 차로를 건너나.',
    '기둥 줄은 무엇이 정하나: 주차칸 묶음인가, 위층 구조인가, 코어인가. 램프 곁에서 기둥 줄은 어떻게 비키나.',
  ],
  method: `도면 그림은 볼 수 없었다(C5). 그래서 (1) #176 의 data.json 에서 25장 목록과 글자 주석을 가져와 관계 표의 행으로 두고, (2) WebSearch 로 주차 설계 지침을 찾아 WebFetch 로 글자를 읽었다(AS/NZS 2890.1 작업 초안, Boise 지침 발췌, 영국 Building 비용 모델, uidaho 자료, 오클랜드 교통국 기준, Essex 지침, 최적 배치 논문). WebFetch 는 작은 모델이 요약해 주므로 모두 2차자료로 매겼다. (3) #167 이 원문확인한 국내 공고·SH 연구·LTA·Vancouver 값은 #167 을 거쳐 2차자료로 옮겼다. (4) #170 의 data.json 에서 새 여섯 평면의 차로 사각형을 읽어 다른 차로·램프와 닿지 않는 끝을 셌다(gen.mjs deadEnds170). (5) 묶음 그림은 gen.mjs 가 칸 2.5 × 5.0, 차로 6.0, 기둥 모듈 8.1, 물림 1.0, 램프 곧은 길 5 m 로 만든 같은 축척 평면이다. 세션: ${SESSION}`,
  sources,
  claims,
  sections: [
    {
      title: '무엇을 하지 못했고, 다음 실행은 무엇부터 하나',
      body: [
        '이 보고서의 중심 작업, 곧 실제 도면 열두 장을 같은 축척으로 다시 그려 순환·램프·코어·기둥의 짝을 세는 일은 하지 못했다. 이번 예약 실행의 셸은 아일랜드 계획위원회, 미시소가시, 리머릭시, 코리아사이언스와 허가 도면 저장소에 프록시 403 을 받았고, PDF 를 WebFetch 로 여는 것도 승인 대기로 실패했다 [C5]. 12-30 회의가 도면을 열 수 있었던 것은 책임자가 그 회의 세션에서만 네트워크를 열어 주었기 때문이다 [C2]. #176 도 같은 벽에 막혀 25장의 글자만 읽었다 [C4].',
        '그래서 결정 요청 #176-가 의 회의 전 기본 동작 (나)를 따랐다. 예약 실행은 목록·기준·그리는 법만 하고, 그림이 있어야 채우는 칸은 비운다. 이 보고서에서 "그림 못 봄"이라 적은 칸과 "장수"가 빈 칸이 그것이다. 지침 글로 그린 묶음 그림을 실제 도면을 다시 그린 것으로 읽으면 안 된다 [C34].',
        { note: '다음 실행(도면을 열 수 있는 회의나 허용 도메인을 넓힌 예약 실행)이 할 차례: (1) 회의가 이미 본 굽은 램프 장(314171, Hurontario)과 Erin Mills, 클레어몬트를 먼저 연다. (2) 장마다 F2 의 재는 법으로 표 1 의 여섯 칸을 채운다. (3) 같은 축척(1:500 상당)·같은 색으로 열두 장을 다시 그린다. (4) 표 2 의 묶음 G1~G6 에 장을 나눠 넣고 "몇 장 중 몇 장"을 적는다. 어느 묶음에도 안 들면 새 묶음을 연다. (5) 표 3 의 "도면 받침" 칸을 다시 센다. (6) 막다른 길 길이를 모아 결정 요청 #177-가 의 한도를 확인한다.' },
        '이번에 할 수 있었던 것 가운데 가장 단단한 것은 #170 의 막다른 길 셈이다. 그것은 우리 저장소의 좌표에서 나왔으므로 도면 없이도 셀 수 있었다 [C6].',
      ],
    },
    {
      title: '순환의 꼴과 막다른 길',
      body: [
        `#170 의 새 안은 카드의 지적대로 차로가 한쪽에서만 이어진다 [C1]. 새 1안을 보면 램프는 서쪽에서 첫 차로와 같은 높이로 들어오고, 위의 두 차로는 동쪽 세로 통로 하나에만 붙어 있다. 그래서 두 차로의 서쪽 끝이 모두 막다른 길이고 길이는 50 m 다. 새 여섯의 차로 좌표를 세면 1~3안은 막다른 길이 둘씩(${d6[0].join('·')} m), 4·5안은 하나, 6안은 다섯이다 [C6]. #170 은 막다른 끝에 돌 자리를 두어 R4 를 지켰지만, 돌 자리는 길이를 묻지 않는다.`,
        { figure: 'F1' },
        `지침은 막다른 길의 길이를 묻는다. AS/NZS 2890.1 작업 초안은 끝에서 돌아 앞으로 나갈 수 없으면 막다른 통로를 90° 칸 여섯의 폭에 1 m 를 더한 길이 안에 두게 한다 [C7]. 우리 칸 2.5 m 로 바꾸면 ${BLIND_MAX} m 다 [C8]. Vancouver 는 후진을 10 m 이하로 두고, LTA 는 막다른 끝 칸을 넓힌다 [C11]. 50 m 막다른 길에서 끝까지 갔다 빈 칸이 없으면 차는 50 m 를 되짚어 나와야 한다. 그림 1(b)처럼 서쪽에 세로 통로 하나를 더하면 고리가 닫히고 막다른 길이 없어지며, 칸 몇 대를 내준다 [C36].`,
        '막다른 길은 두 방향 통로에서만 받아들여진다. uidaho 자료는 90° 칸의 두 방향 통로에 짧은 막다른 통로를 허용하고 [C9], Boise 는 90° 칸에는 두 방향을 쓰라고 한다 [C14]. 한 방향 순환을 다룬 최적 배치 논문은 한 방향 모델에서 막다른 길을 제약으로 막는다 [C10]. 우리 말로 바꾸면, 막다른 길은 "두 방향 + 짧게(칸 여섯 안팎)"일 때의 꼴이고, 한 방향 고리에는 없어야 한다.',
        '순환의 꼴은 규모와 용도를 따라 갈린다는 것이 지침과 국내 자료의 공통된 말이다. 국내 아파트 공고 넷은 모두 교차로가 있는 두 방향 격자이고 [C12], LTA 는 한 방향 순환과 들고 남의 분리를 권한다 [C11]. 오클랜드 교통국은 큰 주차장에서 주차 통로를 순환로로 겸하면 붐빌 때 위험하다고 쓴다 [C21]. 실제 도면에서 어느 꼴이 몇 장인지는 표 1 을 채워야 알 수 있다. 각 칸은 그림 2 의 차례로 잰다.',
        { figure: 'F2' },
        { table: relTable },
      ],
    },
    {
      title: '램프 끝, 코어, 사람: 되풀이될 짝 묶음 여섯',
      body: [
        '짝 묶음은 "순환 꼴 × 램프 끝 자리 × 코어 자리"의 세 값이다. 아래 여섯은 도면에서 센 것이 아니라 지침 글과 회의 기록이 같은 짝을 말하는 것끼리 묶은 후보다 [C34]. 그림 3~5 는 모두 같은 축척, 같은 색, 같은 칸·차로·기둥 값으로 그렸고, 램프 끝 다음 5 m 는 곧게 두었다.',
        { table: groupTable },
        { figure: 'F3' },
        `**G1 한 방향 고리**는 램프가 고리의 한 변과 한 줄로 들어오는 꼴이다. 코어는 겹줄 가운데 띠에서 한 모듈을 차지해 두 차로에 모두 닿는다. 이 꼴에서 바깥 칸 줄의 사람은 차로를 한 번 건너야 한다. 영국 비용 모델은 보행 길을 코어로 잇고 정한 건널 자리를 둔다고 쓰고 [C17], AS/NZS 초안은 보행자를 안전한 건널 자리로 이끌게 한다 [C19]. 다만 Boise 는 90° 칸에 한 방향을 쓰지 말라고 하므로 [C14], G1 은 경사 칸이거나 차로가 넓을 때의 꼴일 수 있다. **G2 두 방향 격자**는 국내 아파트의 꼴이다 [C12]. 코어는 동이 정하고 지하는 그 둘레에 칸을 채운다. 교차가 넷 생기고 사람은 교차에서 차로를 건넌다.`,
        { figure: 'F4' },
        `**G3 짧은 막다른 통로**는 작은 대지의 꼴이다. 램프 끝이 통로 머리이고, 코어는 막다른 끝에 선다. Boise 는 계단을 죽은 모서리에, 엘리베이터를 보행 방향의 끝에 둔다고 쓴다 [C13]. 이 꼴에서는 사람이 차로를 건너지 않고 통로를 따라 끝의 코어로 간다. **G4 모서리 굽은 램프**는 회의 기록에서 온다. 비치로드는 대지 모서리를 따라 굽어 내려가고 [C3], Hurontario 의 굽은 램프는 엘리베이터 코어 옆에 붙어 있다 [C2]. 우리 그림은 코어를 굽은 램프 안쪽 섬 곁에 두어 램프 끝에서 ${g.G4.meta.coreFromRampEnd} m 거리다. 책임자가 말한 "램프와 코어를 같이 잡는다"는 이 묶음에서 가장 분명하다 [C1, C38].`,
        { figure: 'F5' },
        '**G5 들고 남 나눔**은 드는 램프와 나는 램프를 따로 두어 차가 한 방향 고리를 한 번 지나 나가게 한다. 클레어몬트의 글자가 두 램프를 따로 적고 [C25], LTA 가 들고 남의 분리를 권한다 [C11]. 코어는 램프 반대 끝에 두어 램프 앞의 사람·차 엇갈림을 줄였다. **G6 ㄷ자 섬 코어**는 지하 층 사이 ㄷ자 램프가 만드는 폭 10 m 섬을 코어 자리로 쓰는 꼴이다 [C32]. #176 이 "섬에 코어나 칸"이라 어림한 것을 그린 것이고 실제 예는 아직 없다 [C38].',
        '램프 끝이 닿는 자리는 여섯 가지 후보에서 셋으로 모인다. 고리의 한 변과 한 줄(G1, G2, G5), 고리의 모퉁이(G4), 통로 머리(G3, G6)다. 코어 자리는 넷이다. 겹줄 가운데 띠(G1, G2, G5), 막다른 끝 모서리(G3), 굽은 램프 섬 곁(G4), ㄷ자 섬 안(G6)이다. 사람이 차로를 건너는가는 코어 자리가 정한다. 겹줄 가운데 코어는 바깥 줄 사람이 건너고, 끝·모서리 코어는 건너지 않는다 [C13, C17, C35].',
      ],
    },
    {
      title: '기둥 줄은 무엇이 정하나',
      body: [
        '지침이 말하는 기둥 줄은 칸 묶음에서 나온다. 영국 비용 모델은 기둥을 칸 둘이나 흔히 칸 셋마다 둔다고 쓰고 [C16], Boise 의 현장타설 기둥 간격 6.1~8.2 m 도 칸 셋 안팎이다 [C18]. #167 이 원문확인한 SH 연구의 8 × 8 m 격자도 칸 셋이다 [C23]. 그림 6(a)가 이 꼴이다. 칸 셋과 기둥 0.6 이 8.1 m 이고, 기둥을 통로 선에서 1 m 물리면 차로를 건너는 간격이 8.0 m 가 된다.',
        { figure: 'F6' },
        '둘째 꼴은 긴 경간이다. 영국 비용 모델은 약 16 m 경간을 들고 [C16], Boise 는 시야를 가리는 짧은 경간을 권하지 않는다 [C18]. 그림 6(b)처럼 기둥이 칸 뒤에만 서면 차로와 칸 앞에는 기둥이 없다. 이 꼴은 #167 의 R6 에 없다. 지하 위에 주거가 서는 국내 단지는 위층 벽 줄과의 관계가 더해진다. SH 연구는 위층이 어긋나면 전이층으로 주차 격자를 지켜 대수를 늘렸고 [C23], 공고 셋은 반대로 기둥 간격을 흔들어 대수를 늘렸다 [C24]. 그림 6(c)는 앞의 길이다. 실제 도면에서 어느 쪽이 많은지는 단면이 있어야 센다.',
        '램프 곁에서 기둥 줄은 램프 띠를 사이에 둔다. #170 은 직선 램프 띠 6.6 m 가 물린 기둥 줄 사이 8.0 m 에 들어가는 것이 규칙 셋을 함께 지키는 길이라고 해석했다 [C33]. 그림 6(d)는 격자가 램프 위에 떨어지는 기둥을 빼는 꼴이다. 굽은 램프는 기둥을 섬 가장자리와 바깥 벽에 둘 수밖에 없고(그림 4(b)), 그래서 섬 곁의 코어가 기둥 노릇을 함께 할 수 있다. 이 마지막 문장은 우리 추정이다 [C38].',
      ],
    },
    {
      title: '#167 의 규칙 열 줄을 다시 세기',
      body: [
        '규칙 열 줄 가운데 셋은 맞고, 다섯은 고치고, 하나는 버리고, 하나는 보류한다(표 3, 그림 7). 도면으로 받친 장수는 회의 기록과 #176 의 글자를 다 합쳐도 0~2장이다. 판정은 우리 판단이다 [C37].',
        { figure: 'F7' },
        { table: ruleTable },
        '버릴 것은 R2 의 "직선이 기본"이다. 회의가 그림으로 본 셋이 모두 굽은 램프였고 [C2, C3], 그 가운데 둘은 모서리와 코어 곁의 작은 자리다. 원형 나선만 큰 시설·모난 대지의 조건부로 남긴다 [C29]. 가장 크게 고칠 것은 R4 다. 돌 자리만 두면 지키는 지금의 R4 로는 #170 의 50 m 막다른 길을 막지 못했다 [C6]. R10 의 "램프 아래 칸 없음"은 900 Lakeshore 의 글자 "램프 밑 주차 칸"과 어긋나고, Hurontario 는 램프 위·아래 맑은 높이 2.5 m 를 적었다 [C26]. 우리 말로 바꾸면 램프 밑 칸은 금지가 아니라 맑은 높이 검사다.',
        'R8·R9 는 코어 자리와 건넘의 말을 바꾼다. 지침은 코어를 모서리·보행 끝에 두고 [C13], 건넘을 없애기보다 정한 자리로 모은다 [C17, C19]. 회의가 본 Hurontario 는 코어가 램프 곁이다 [C2]. 그래서 R8 은 코어 자리 셋(칸 띠 안, 램프 곁, 막다른 모서리)을 두고, R9 는 "건넘을 정한 자리로 모은다"로 쓴다. IStructE 권고 본문(막다른 주차 5.4.2, 기둥 위치 5.3.7, 코어 4.3)은 아직 열지 못했다 [C39].',
      ],
    },
  ],
  conclusion: [
    `첫째, 막다른 길은 길이로 막아야 한다. #170 의 새 안은 돌 자리를 두고도 50 m 막다른 길을 남겼고 [C6], 지침은 막다른 통로를 두 방향일 때 칸 여섯 + 1 m(우리 칸으로 ${BLIND_MAX} m) 안에 둔다 [C7, C8, C9]. 그래서 생성기 검사에 "막다른 통로의 수와 길이"를 넣고 R4 를 고친다. 한도는 결정 요청 #177-가 로 남긴다.`,
    '둘째, 짝 묶음은 코어 자리가 가른다. 램프 끝은 고리의 변·모퉁이·통로 머리 셋에 닿고, 코어는 겹줄 가운데·모서리·램프 섬 곁·ㄷ자 섬에 서며, 사람의 건넘은 코어 자리에서 따라 나온다 [C13, C17, C34]. 그래서 다음 생성기는 램프와 코어를 한 짝으로 고르고(G4, G6) 순환은 그 짝에 맞춰 닫는다. 코어 자리 셋 이상을 둘지는 #177-나 로 남긴다.',
    '셋째, 이번 결과의 장수는 모두 비어 있다 [C5, C34]. 그래서 다음 도면 실행은 F2 의 재는 법으로 표 1 을 채우고 G1~G6 에 장을 나눠 넣는 것부터 한다. 기둥 줄은 칸 묶음(8.1)과 긴 경간(약 16 m) 두 꼴을 함께 두고, 위층 전이는 단면을 본 뒤 센다 [C16, C18, C23].',
  ],
  figures,
  limitations: [
    '도면 그림을 한 장도 보지 못했다(C5). 다시 그리기 열두 장, 관계 표의 그림 칸, 묶음별 장수는 비었다. 묶음 그림은 실제 도면이 아니다.',
    '지침은 모두 WebFetch 의 요약으로 읽었다. 작은 모델의 요약이므로 원문 쪽수·문구가 틀릴 수 있어 2차자료로 매겼다. AS/NZS 2890.1 은 공개 의견 수렴용 작업 초안이라 확정판과 다를 수 있다.',
    '버밍엄 주차장 설계 지침은 목차만 나왔고 본문을 읽지 못했다. IStructE 본문, 국토부 지침(molit.go.kr 은 robots 확인 실패), 코리아사이언스 논문은 열지 못했다.',
    '#170 막다른 길 셈은 #170 data.json 의 차로 사각형이 서로 닿는지만 본다. 칸 앞 차로가 아닌 돌 자리나 램프 경사 위 차로는 구분하지 않았다.',
    `칸 수, 코어 거리, #170 고친 안이 내주는 칸(약 ${lostStalls}대)은 우리 그림 값이고 실제 도면과 견주지 않았다.`,
  ],
  next: [
    '도면을 열 수 있는 실행에서 314171, Hurontario, Erin Mills, 클레어몬트부터 열어 표 1 을 채우고, 열두 장을 같은 축척으로 다시 그려 G1~G6 에 나눠 넣는다.',
    '#178 은 생성기에 막다른 길 길이 검사와 램프–코어 짝 고르기(G4·G6)를 넣고, #170 의 새 안과 견준다.',
  ],
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify(res, null, 1) + '\n');
console.log(JSON.stringify({ dead170: res.dead170, groups: res.groups, blindMax: BLIND_MAX, grades: gradeCount, claims: claims.length }, null, 1));
