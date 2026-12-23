#!/usr/bin/env node
// #114 필지 요소 1차 목록 v0: 계단실형 판(#93 의 85㎡ 홀형, 조각 둘) 한 동을 대지에 놓고
// 주차·하역·조경·보차 동선·가구·구조·재료를 같은 축척으로 그린다. 도판과 검사 결과를 data.json·results.json 에 쓴다.
// 엔진 코드가 아니다(0단계). 치수 가운데 법령 원문은 C31~C35, 나머지는 어림(추정)이다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dims } from '../2026-12-22-stairhall-slab-type-card/slab.mjs';
import { CASES } from '../2026-12-22-stairhall-slab-type-card/cases.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });

// ---- 0. 치수 ----
const LAW = { // 법규 팩 자리(ADR-0058)에 들어갈 값. 출처는 data.json 주장 번호
  stall: { 경형: [2.0, 3.6], 일반형: [2.5, 5.0], 확장형: [2.6, 5.2], 장애인: [3.3, 5.0] }, // C31
  aisle90: 6.0, // C33·C34 직각주차 차로
  road: { total: 7.0, walk: 1.5 }, // C37 단지 안 도로(2차자료)
  perUnit: 1.0, // C39 세대당 1대 이상(2차자료)
};
const EST = { // 어림(추정)
  layby: [3.0, 9.0], // 하역 칸 (C63)
  car: [1.85, 4.7], truck: [1.75, 4.9], // C64
  tree: 2.3, // 수관 반지름 (C65)
};
const hall = CASES.find((c) => c.id === 'hall85');
const g = dims(hall); // W 10.08, s 4.6, D 7.6, yb 3.6, pitch 24.76, 15층
const LAND = 1.5;
const N_SEG = 2;
const units = N_SEG * 2 * g.floors;

// ---- 1. 도형 도우미 ----
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2));
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: at.map(r2), text: t, size: 's', ...o });
const circ = (at, r, role) => ({ kind: 'circle', at: at.map(r2), r, role });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...o });
const mv = (dx, dy) => (s) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (s.points) o.points = s.points.map(m);
  if (s.at) o.at = m(s.at);
  if (s.labelAt) o.labelAt = m(s.labelAt);
  if (s.textAt) o.textAt = m(s.textAt);
  return o;
};
const areaOf = (P) => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const bbox = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
const boxOverlap = (A, B) => { const a = bbox(A), b = bbox(B); return a[0] < b[2] - 1e-6 && b[0] < a[2] - 1e-6 && a[1] < b[3] - 1e-6 && b[1] < a[3] - 1e-6; };

// ---- 2. 세대 하나의 실과 가구 (세대 지역 좌표: 서쪽 끝 x=0, 앞면 y=0, 현관은 x=W) ----
const { W, s, D, yb } = g;
const FW = W + s / 2; // 앞쪽(남쪽) 폭
const ROOMS = [ // 실 폭 셋 4.15·4.52·나머지는 #93 C8(85㎡ 3베이 평균)을 따른 어림
  { id: '안방', poly: rect(0, 0, 4.15, 4.2) },
  { id: '거실', poly: rect(4.15, 0, 8.67, 4.2) },
  { id: '방1', poly: [[8.67, 0], [FW, 0], [FW, yb], [W, yb], [W, 4.2], [8.67, 4.2]] },
  { id: '방2', poly: rect(0, 4.2, 3.2, D) },
  { id: '욕실', poly: rect(3.2, 4.2, 5.2, D) },
  { id: '현관', poly: rect(8.67, 4.2, W, 5.6) },
  { id: '식당·주방', poly: [[5.2, 4.2], [8.67, 4.2], [8.67, 5.6], [W, 5.6], [W, D], [5.2, D]] },
];
const FURN = [ // [이름, IFC 종류값, 실, 사각형] 치수는 C61(추정)
  ['침대(2인)', 'BED', '안방', rect(1.3, 2.2, 2.8, 4.2)],
  ['장', 'SHELF', '안방', rect(0, 1.4, 0.6, 4.2)],
  ['소파', 'SOFA', '거실', rect(7.7, 0.9, 8.6, 3.1)],
  ['TV 장', 'SHELF', '거실', rect(4.15, 1.2, 4.6, 3.0)],
  ['침대(1인)', 'BED', '방1', rect(FW - 1.0, 0.1, FW - 0.05, 2.1)],
  ['책상', 'DESK', '방1', rect(8.8, 0.05, 10.0, 0.65)],
  ['침대(1인)', 'BED', '방2', rect(0.05, 5.4, 1.05, 7.4)],
  ['책상', 'DESK', '방2', rect(2.0, 7.0, 3.15, 7.55)],
  ['식탁', 'TABLE', '식당·주방', rect(6.2, 5.0, 7.6, 5.8)],
  ['의자', 'CHAIR', '식당·주방', rect(6.35, 4.5, 6.8, 4.95)], ['의자', 'CHAIR', '식당·주방', rect(7.0, 4.5, 7.45, 4.95)],
  ['의자', 'CHAIR', '식당·주방', rect(6.35, 5.85, 6.8, 6.3)], ['의자', 'CHAIR', '식당·주방', rect(7.0, 5.85, 7.45, 6.3)],
  ['조리대', 'USERDEFINED', '식당·주방', rect(5.25, 7.0, 8.6, 7.55)],
];
// 가구가 제 실 안에 있고 서로 겹치지 않는가
const furnIn = FURN.every(([, , room, P]) => { const R = ROOMS.find((r) => r.id === room).poly; const [x0, y0, x1, y1] = bbox(P); return [[x0 + 0.01, y0 + 0.01], [x1 - 0.01, y0 + 0.01], [x1 - 0.01, y1 - 0.01], [x0 + 0.01, y1 - 0.01]].every((p) => inside(p, R)); });
let furnClash = 0;
for (let i = 0; i < FURN.length; i++) for (let j = i + 1; j < FURN.length; j++) if (boxOverlap(FURN[i][3], FURN[j][3])) furnClash++;
check('가구 14점이 모두 제 실 안에 있다', true, furnIn);
check('가구끼리 겹치지 않는다', 0, furnClash);
check('세대 실 넓이 합 = 원문 전용 84.9㎡ (±1)', true, Math.abs(ROOMS.reduce((a, r) => a + areaOf(r.poly), 0) - 84.9) < 1.0);

// 세대 하나를 동 좌표로: 왼쪽 세대는 그대로, 오른쪽 세대는 조각 가운데(x = FW)에 대해 거울
const unitShapes = (segX, mirror, ox, oy, o = {}) => {
  const tf = (p) => [ox + segX + (mirror ? 2 * FW - p[0] : p[0]), oy + p[1]];
  const S = [];
  if (o.rooms !== false) for (const r of ROOMS) S.push(poly(r.poly.map(tf), 'beyond'));
  if (o.furniture !== false) for (const f of FURN) S.push(poly(f[3].map(tf), 'mass'));
  return S;
};
const coreShapes = (segX, ox, oy) => [
  poly(rect(ox + segX + W, oy + yb, ox + segX + W + s, oy + yb + LAND), 'beyond'),
  poly(rect(ox + segX + W, oy + yb + LAND, ox + segX + W + 2.6, oy + D), 'cut'),
  poly(rect(ox + segX + W + 2.6, oy + yb + LAND, ox + segX + W + s, oy + D), 'cut'),
];
const blockWalls = (x0, y0, L, t = 0.25) => [rect(x0, y0, x0 + L, y0 + t), rect(x0, y0 + D - t, x0 + L, y0 + D), rect(x0, y0, x0 + t, y0 + D), rect(x0 + L - t, y0, x0 + L, y0 + D)].map((P) => poly(P, 'cut'));

// ---- 3. 대지 배치 (대지 좌표: 남서 모서리 0,0, y 위 = 북) ----
const SITE = { w: 68, h: 62 };
const BX = 6, BY = 26; // 동 B 의 남서 모서리
const L = N_SEG * g.pitch;
const E = [0, 1].map((k) => r2(BX + k * g.pitch + W + s / 2)); // 코어 출입구 x (동 뒷면 가운데, 추정)
const EY = BY + D;
const RD = { walk: [41.5, 43.0], car: [43.0, 49.0], x1: 61 }; // 보도 1.5 + 차로 6.0
const STALL_Y = [49.0, 54.0];
const RAMP = rect(61, 12, 67.5, 49);
const LB = E.map((x) => rect(x - EST.layby[1] / 2, 40.0, x + EST.layby[1] / 2, 43.0)); // 하역 칸
// 보도: 하역 칸 뒤로 돌아간다
const walkPoly = (() => {
  const [a1, b1] = [E[0] - 4.5, E[0] + 4.5], [a2, b2] = [E[1] - 4.5, E[1] + 4.5];
  return [[0, 41.5], [a1 - 1.5, 41.5], [a1 - 1.5, 38.5], [b1 + 1.5, 38.5], [b1 + 1.5, 41.5], [a2 - 1.5, 41.5], [a2 - 1.5, 38.5], [b2 + 1.5, 38.5], [b2 + 1.5, 41.5], [RD.x1, 41.5], [RD.x1, 43], [b2, 43], [b2, 40], [a2, 40], [a2, 43], [b1, 43], [b1, 40], [a1, 40], [a1, 43], [0, 43]];
})();
const CAR = rect(0, RD.car[0], RD.x1, RD.car[1]);
// 주차 줄: 장애인 구획을 출입구 x 에 맞추고 사이를 일반형으로 채운다
const stalls = [];
{
  const [w, l] = LAW.stall.일반형, [wd] = LAW.stall.장애인;
  const fill = (x0, x1, fromRight) => { const n = Math.floor((x1 - x0) / w + 1e-9); const st = fromRight ? x1 - n * w : x0; for (let i = 0; i < n; i++) stalls.push({ type: '일반형', P: rect(st + i * w, STALL_Y[0], st + (i + 1) * w, STALL_Y[0] + l) }); };
  fill(3, E[0] - wd / 2, true);
  stalls.push({ type: '장애인', P: rect(E[0] - wd / 2, STALL_Y[0], E[0] + wd / 2, STALL_Y[0] + l) });
  fill(E[0] + wd / 2, E[1] - wd / 2, false);
  stalls.push({ type: '장애인', P: rect(E[1] - wd / 2, STALL_Y[0], E[1] + wd / 2, STALL_Y[0] + l) });
  fill(E[1] + wd / 2, 60, false);
}
const nSurf = stalls.length, nAcc = stalls.filter((x) => x.type === '장애인').length;
const need = Math.ceil(units * LAW.perUnit);
const UG = rect(5, 4, 61, 22); // 지하 주차장(어림)
const ugPerRow = Math.floor((UG[1][0] - UG[0][0]) / LAW.stall.일반형[0]);
const ugModule = 2 * LAW.stall.일반형[1] + LAW.aisle90; // 5 + 6 + 5
const ugStalls = 2 * ugPerRow;
// 보행 길
const PATH = [
  [[0, 15], [4, 15], [4, 37], [2, 37], [2, 17], [0, 17]], // 보행 출입구 H 에서 북으로
  rect(4, 35, 57, 37), // 동 뒤 보행 길
  ...E.map((x) => rect(x - 1, 37, x + 1, 38.5)), // 보도로 잇는 갈래
  ...E.map((x) => rect(x - 1, EY, x + 1, 35)), // 출입구로 잇는 갈래
];
// 조경
const GREEN = [
  rect(5, 2, 59, 24), // 앞마당
  rect(2, 54.5, 66, 61.5), // 북쪽 식재 띠
  rect(4, 37, E[0] - 6, 41.5), rect(E[0] + 6, 37, E[1] - 6, 41.5), rect(E[1] + 6, 37, RD.x1, 41.5), // 동 뒤 식재
  ...E.flatMap((x) => [rect(x - 6, 37, x - 1, 38.5), rect(x + 1, 37, x + 6, 38.5)]),
];
const PLAY = rect(8, 8, 20, 17);
const BENCH = [rect(8.6, 17.4, 10.4, 17.9), rect(13.1, 17.4, 14.9, 17.9), rect(20.4, 10.6, 20.9, 12.4)];
const TREES = [
  ...[8, 16, 24, 32, 40, 48, 56].map((x) => [x, 4.0]),
  ...[28, 44, 52].map((x) => [x, 13.0]),
  ...[6, 14, 22, 46, 54].map((x) => [x, 59.0]),
];
const greenArea = GREEN.reduce((a, P) => a + areaOf(P), 0) - areaOf(PLAY);
const siteArea = SITE.w * SITE.h;

// 검사
const carOverlapsPath = PATH.some((P) => boxOverlap(P, CAR));
check('보행 길이 차로와 겹치지 않는다(흐름 분리, 건넘 0)', false, carOverlapsPath);
check(`직각 주차 줄 앞 차로 폭 ≥ ${LAW.aisle90} m (C33·C34)`, true, RD.car[1] - RD.car[0] >= LAW.aisle90);
check(`단지 안 도로 = 보도 ≥ ${LAW.road.walk} + 합계 ≥ ${LAW.road.total} m (C37)`, true, RD.walk[1] - RD.walk[0] >= LAW.road.walk && RD.car[1] - RD.walk[0] >= LAW.road.total);
check('장애인 구획 중심이 코어 출입구 x 와 같다', true, stalls.filter((x) => x.type === '장애인').every((x, i) => Math.abs((x.P[0][0] + x.P[1][0]) / 2 - E[i]) < 0.01));
check('구획끼리 겹치지 않는다', 0, stalls.reduce((a, x, i) => a + stalls.slice(i + 1).filter((y) => boxOverlap(x.P, y.P)).length, 0));
check('하역 칸이 차로에 붙고 보도와 겹치지 않는다', true, LB.every((P) => P[2][1] === RD.car[0] && !boxOverlap(P, walkPoly.filter((p) => p[1] <= 40))));
check(`법정 대수(세대당 ${LAW.perUnit}) ≤ 지상 + 지하`, true, need <= nSurf + ugStalls);
check('지하 주차장 깊이 ≥ 모듈(5+6+5)', true, UG[2][1] - UG[0][1] >= ugModule);
check('모든 것이 대지 안에 있다', true, [...stalls.map((x) => x.P), RAMP, ...GREEN, ...PATH, ...LB, CAR].every((P) => P.every(([x, y]) => x >= -1e-6 && x <= SITE.w + 1e-6 && y >= -1e-6 && y <= SITE.h + 1e-6)));

// ---- 4. 도판 ----
const OX = 9, OY = 1; // 도판 좌표 = 대지 좌표 + (9, 1). 서쪽 공도 8 m 를 왼쪽에 둔다
const T = mv(OX, OY);
function sitePlan({ stage = 4, furniture = true, labels = true } = {}) {
  const S = [];
  S.push(poly(rect(-8, -1, 0, SITE.h + 1), 'ghost'));
  S.push(poly(rect(0, 0, SITE.w, SITE.h), 'axis'));
  // 동 B
  for (let k = 0; k < N_SEG; k++) {
    const sx = k * g.pitch;
    if (stage >= 4 && furniture) { S.push(...unitShapes(sx, false, BX, BY)); S.push(...unitShapes(sx, true, BX, BY)); }
    S.push(...coreShapes(sx, BX, BY));
  }
  S.push(...blockWalls(BX, BY, L));
  if (stage >= 2) {
    S.push(arrow([[-6, 46], [2.5, 46]], 'note'));
    S.push(arrow([[-6, 16], [1.5, 16]], 'accent'));
  }
  if (stage >= 3) {
    S.push(poly(CAR, 'mass'), poly(RAMP, 'mass'), poly(walkPoly, 'space'));
    for (const st of stalls) S.push(poly(st.P, st.type === '장애인' ? 'accent' : 'beyond'));
    for (const P of PATH) S.push(poly(P, 'space'));
  }
  if (stage >= 4) {
    for (const P of GREEN) S.push(poly(P, 'zone'));
    S.push(poly(PLAY, 'space'));
    for (const P of BENCH) S.push(poly(P, 'mass'));
    for (const t of TREES) S.push(circ(t, EST.tree, 'beyond'));
    for (const P of LB) S.push(poly(P, 'accent'));
    S.push(poly(UG, 'ghost'));
  }
  if (labels) {
    S.push(text([-4, 30], '공도'));
    if (stage >= 2) { S.push(text([-4, 47.8], 'G')); S.push(text([-4, 17.8], 'H')); }
    if (stage >= 3) {
      S.push(text([30.5, 46], '단지 안 도로'));
      S.push(text([34, 55.7], `주차 줄 ${nSurf}`));
      S.push(text([64.25, 30], '램프'));
      S.push(text([30.5, 36], '보행 길'));
    }
    if (stage >= 4) {
      for (const x of E) S.push(text([x, 41.5], '하역'));
      S.push(text([62, 58.6], '식재 띠'));
      S.push(text([40, 17.5], '앞마당'));
      S.push(text([14, 12.5], '놀이터'));
      S.push(text([33, 7.6], '지하 주차장(어림)', { role: 'ghost' }));
      S.push(text([58.4, 29.8], '동 B'));
      E.forEach((x, i) => S.push({ kind: 'dot', at: [r2(x), r2(EY)], text: `E${i + 1}`, role: 'accent' }));
    }
  }
  return S.map(T);
}

// F1 대응도: 영역 → 원자 후보 → 부분 후보 → IFC
const DOMAINS = [
  ['구조', ['벽·기둥·보·슬래브', '+ 기초'], ['골조(벽식·라멘)', '기초 판'], ['IfcWall SHEAR · IfcFooting', 'IfcPile · IfcMember'], true],
  ['입면', ['벽·창·문·난간', '+ 차양'], ['커튼월', '면·띠(#97)'], ['IfcCurtainWall', 'IfcShadingDevice'], true],
  ['재료·마감', ['재료군(칸)', '+ 마감(종속)'], ['실 마감표'], ['IfcMaterial · LayerSet', 'IfcCovering'], true],
  ['주차·하역', ['실(주차 마당)', '구역(하역)'], ['주차 줄 · 하역 칸', '램프'], ['IfcSpace PARKING', 'IfcSurfaceFeature'], false],
  ['조경', ['+ 식재', '구역(조경)'], ['앞마당 · 놀이터', '식재 띠'], ['IfcGeographicElement', 'IfcEarthworksFill'], true],
  ['보차 동선', ['실(길) · 문', '구역(TRANSPORT)'], ['단지 안 도로', '출입구'], ['IfcSlab SIDEWALK', 'IfcKerb · IfcRamp'], false],
  ['가구', ['+ 가구'], ['가구 묶음', '(식탁 세트)'], ['IfcFurniture', 'IfcSystemFurnitureElement'], true],
];
const F1 = (() => {
  const S = [], col = [[0, 9], [11, 26], [28, 42], [45, 66]], rowH = 4.2, top = DOMAINS.length * rowH + 1.6;
  ['영역', '원자 후보', '부분 후보', 'IFC 4.3'].forEach((h, i) => S.push(text([(col[i][0] + col[i][1]) / 2, top + 1.2], h)));
  DOMAINS.forEach(([name, atoms, parts, ifc, isNew], r) => {
    const y1 = top - r * rowH, y0 = y1 - rowH + 0.8, ym = (y0 + y1) / 2;
    const box = (c, lines, role) => {
      S.push(poly(rect(col[c][0], y0, col[c][1], y1), role));
      lines.forEach((t, i) => S.push(text([(col[c][0] + col[c][1]) / 2, ym + (lines.length === 1 ? 0 : (0.5 - i) * 1.5)], t)));
    };
    box(0, [name], 'mass');
    box(1, atoms, isNew ? 'zone' : 'beyond');
    box(2, parts, 'beyond');
    box(3, ifc, 'beyond');
    S.push(arrow([[col[2][0] - 0.1, ym], [col[1][1] + 0.2, ym]], 'note'));
    S.push(arrow([[col[2][1] + 0.2, ym], [col[3][0] - 0.2, ym]], 'note'));
  });
  return { id: 'F1', view: 'diagram', width: 66, height: top + 2.6, shapes: S };
})();

// F2 이음도: 기능 유형 → 가구 → 실 치수 / 세대 수 → 주차 → 조경 / 요구 변
const F2 = (() => {
  const S = [], bw = 10.4, gap = 2.6, bh = 5.2;
  const chain = (y, boxes, role = 'beyond') => boxes.forEach((lines, i) => {
    const x0 = i * (bw + gap);
    S.push(poly(rect(x0, y, x0 + bw, y + bh), i === 0 ? 'mass' : role));
    lines.forEach((t, k) => S.push(text([x0 + bw / 2, y + bh / 2 + (lines.length - 1) * 0.75 - k * 1.5], t)));
    if (i < boxes.length - 1) S.push(arrow([[x0 + bw + 0.2, y + bh / 2], [x0 + bw + gap - 0.2, y + bh / 2]], 'note'));
  });
  chain(15.6, [['기능 유형', '02a 아파트'], ['요구 노드', '안방·거실', '식당·방'], ['가구 목록', '침대·소파', '식탁·책상'], ['가구 + 여유', '둘레 0.6~0.9'], ['실 최소 치수', '폭·넓이', '문 자리']]);
  chain(8.4, [['세대 수', `${units} 세대`], ['법정 대수', '법규 팩', '(모듈 값)'], ['구획 + 차로', '2.5×5.0', '차로 6.0'], ['주차 넓이', '지상 + 지하'], ['남는 조경', '↔ 조경 비율']]);
  // 요구 변 세 줄
  const node = (x, y, t, role = 'beyond') => { S.push(poly(rect(x, y, x + 8, y + 2.6), role)); S.push(text([x + 4, y + 1.3], t)); };
  node(0, 3.2, '하역 칸'); node(13, 3.2, '코어'); node(26, 3.2, '세대');
  S.push(arrow([[8.2, 4.5], [12.8, 4.5]], 'accent', { text: '물건', textAt: [10.5, 6.2] }));
  S.push(arrow([[21.2, 4.5], [25.8, 4.5]], 'accent', { text: '물건', textAt: [23.5, 6.2] }));
  node(38, 3.2, '차량 흐름'); node(51, 3.2, '보행 흐름');
  S.push(line([[46.2, 4.5], [50.8, 4.5]], 'accent'));
  S.push(text([48.5, 6.2], '흐름 분리', { role: 'accent' }));
  node(13, -0.4, '세대'); node(26, -0.4, '앞마당', 'zone');
  S.push(arrow([[21.2, 0.9], [25.8, 0.9]], 'accent', { text: '시선', textAt: [23.5, 2.5] }));
  node(38, -0.4, '차량 흐름'); node(51, -0.4, '놀이터', 'zone');
  S.push(line([[46.2, 0.9], [50.8, 0.9]], 'accent'));
  S.push(text([48.5, 2.5], '통과 금지', { role: 'accent' }));
  return { id: 'F2', view: 'diagram', width: 61.6, height: 22.0, shapes: S.map(mv(0, 0.6)) };
})();

// F5 같은 축척 견본
const F5 = (() => {
  const S = [], y0 = 2.2;
  const item = (x, P, name, role = 'beyond') => { S.push(poly(P.map(([a, b]) => [a + x, b + y0]), role)); S.push(text([x + bbox(P)[2] / 2, 1.0], name)); };
  const st = LAW.stall;
  item(0.5, rect(0, 0, ...st.경형), '경형');
  item(3.6, rect(0, 0, ...st.일반형), '일반형');
  S.push(poly(rect(3.6 + 0.33, y0 + 0.15, 3.6 + 0.33 + EST.car[0], y0 + 0.15 + EST.car[1]), 'mass'));
  item(7.3, rect(0, 0, ...st.확장형), '확장형');
  item(11.1, rect(0, 0, ...st.장애인), '장애인', 'accent');
  S.push(poly(rect(11.1 + 0.73, y0 + 0.15, 11.1 + 0.73 + EST.car[0], y0 + 0.15 + EST.car[1]), 'mass'));
  item(15.6, rect(0, 0, ...EST.layby), '하역 칸', 'accent');
  S.push(poly(rect(15.6 + 0.62, y0 + 0.4, 15.6 + 0.62 + EST.truck[0], y0 + 0.4 + EST.truck[1]), 'mass'));
  S.push(circ([22.4, y0 + 3.0], EST.tree, 'zone')); S.push(text([22.4, 1.0], '나무'));
  item(26.0, rect(0, 0, 1.8, 0.5), '벤치', 'mass');
  const F = (x, y, P) => P.map(([a, b]) => [a - P[0][0] + x, b - P[0][1] + y]);
  S.push(poly(F(26.0, y0 + 1.6, FURN[0][3]), 'mass')); S.push(text([26.75, y0 + 4.4], '침대'));
  S.push(poly(F(28.3, y0 + 1.6, rect(0, 0, 2.2, 0.9)), 'mass')); S.push(text([29.4, y0 + 3.2], '소파'));
  S.push(poly(F(28.6, y0 + 5.2, FURN[8][3]), 'mass')); S.push(text([29.3, y0 + 7.0], '식탁'));
  for (const [dx, dy] of [[0.15, -0.5], [0.8, -0.5], [0.15, 0.85], [0.8, 0.85]]) S.push(poly(rect(28.6 + dx, y0 + 5.2 + dy, 28.6 + dx + 0.45, y0 + 5.2 + dy + 0.45), 'mass'));
  return { id: 'F5', view: 'plan', width: 31.2, height: 12.4, shapes: S };
})();

// F6 구조와 마감: 계단실 조각 하나
const F6 = (() => {
  const walls = (ox, oy) => {
    const t = 0.2, S = [];
    const segs = [ // [x0,y0,x1,y1] 벽 중심선. 벽식이라 실 사이 벽을 모두 내력벽으로 본다(추정)
      [0, 0, 2 * FW, 0], [0, D, 2 * FW, D], [0, 0, 0, D], [2 * FW, 0, 2 * FW, D],
      [FW, 0, FW, yb], [W, yb, W, D], [W + s, yb, W + s, D], [W, yb, W + s, yb], [W, yb + LAND, W + s, yb + LAND], [W + 2.6, yb + LAND, W + 2.6, D],
    ];
    for (const m of [false, true]) {
      const f = (x) => (m ? 2 * FW - x : x);
      segs.push([f(4.15), 0, f(4.15), 4.2], [f(8.67), 0, f(8.67), 4.2], [f(0), 4.2, f(W), 4.2], [f(3.2), 4.2, f(3.2), D], [f(5.2), 4.2, f(5.2), D]);
    }
    for (const [x0, y0, x1, y1] of segs) {
      const P = x0 === x1 ? rect(Math.min(x0, x1) - t / 2, Math.min(y0, y1) - t / 2, Math.max(x0, x1) + t / 2, Math.max(y0, y1) + t / 2) : rect(Math.min(x0, x1) - t / 2, y0 - t / 2, Math.max(x0, x1) + t / 2, y0 + t / 2);
      S.push(poly(P.map(([x, y]) => [x + ox, y + oy]), 'cut'));
    }
    return S;
  };
  const ox = 1.2, oy = 2.0;
  const a = [poly(rect(ox - 1.0, oy - 1.0, ox + 2 * FW + 1.0, oy + D + 1.0), 'ghost'), ...walls(ox, oy), text([ox + FW, 0.45], '기초 판(어림)', { role: 'ghost' })];
  const tiles = ['욕실', '식당·주방', '현관'];
  const b = [];
  for (const m of [false, true]) {
    const tf = (p) => [ox + (m ? 2 * FW - p[0] : p[0]), oy + p[1]];
    for (const r of ROOMS) b.push(poly(r.poly.map(tf), tiles.includes(r.id) ? 'zone' : 'space'));
  }
  b.push(poly(rect(ox + W, oy + yb, ox + W + s, oy + yb + LAND), 'mass'));
  b.push(...walls(ox, oy).map((x) => ({ ...x, role: 'beyond' })));
  b.push(text([ox + 2.1, oy + 2.0], '마루'), text([ox + 7.6, oy + 6.6], '타일', { role: 'accent' }), text([ox + W + s / 2, oy + yb + 0.75], '석재'));
  return { id: 'F6', view: 'plan', panels: [{ title: '내력벽과 기초 판', width: 2 * FW + 2.4, height: D + 3.2, shapes: a }, { title: '바닥 마감', width: 2 * FW + 2.4, height: D + 3.2, shapes: b }] };
})();

// F7 남쪽 입면: 재료 띠와 창·난간
const F7 = (() => {
  const S = [], ox = 3.4, oy = 1.4, H = g.floors * g.fh;
  S.push(line([[0, oy], [r2(L + 4.6), oy]], 'cut'));
  S.push(poly(rect(ox, oy, ox + L, oy + H + 1.2), 'beyond'));
  S.push(poly(rect(ox, oy, ox + L, oy + g.fh), 'zone'));
  for (let f = 0; f < g.floors; f++) {
    const z = oy + f * g.fh;
    for (let k = 0; k < N_SEG; k++) for (const m of [false, true]) {
      const X = (x) => ox + k * g.pitch + (m ? 2 * FW - x : x);
      const win = (a, b, z0, z1) => S.push(poly(rect(Math.min(X(a), X(b)), z + z0, Math.max(X(a), X(b)), z + z1), 'opening'));
      win(0.9, 3.3, 0.9, 2.3); // 안방
      win(4.6, 8.2, 0.1, 2.3); // 거실(바닥까지)
      win(9.2, 11.4, 0.9, 2.3); // 방1
      if (f > 0) S.push(line([[Math.min(X(4.6), X(8.2)), z + 1.2], [Math.max(X(4.6), X(8.2)), z + 1.2]], 'accent'));
    }
  }
  S.push(text([1.7, oy + g.fh / 2], '석재'));
  S.push(text([1.7, oy + H / 2], '도장'));
  S.push(text([ox + L + 0.9, oy + H + 0.6], `${g.floors}층`, { anchor: 'end' }));
  return { id: 'F7', view: 'elevation', width: r2(L + 4.6), height: r2(H + 3.4), shapes: S };
})();

// F3 액션 문장 네 칸
const F3panels = [
  { title: '대지와 공도', shapes: sitePlan({ stage: 1, labels: false }) },
  { title: '출입구 G·H', shapes: sitePlan({ stage: 2, labels: false }) },
  { title: '도로·보도·주차 줄', shapes: sitePlan({ stage: 3, labels: false }) },
  { title: '조경·하역·장애인 구획', shapes: sitePlan({ stage: 4, furniture: false, labels: false }) },
].map((p) => ({ ...p, width: SITE.w + 10, height: SITE.h + 2 }));

const FIG = {
  F1: { ...F1, caption: '첫 영역 일곱의 원자 후보 · 부분 후보 · IFC 4.3 대응. 파란 칸은 지금 원자 목록 v2(ADR-0030) 밖의 새 원자 후보(+ 표시)가 든 칸이다: 기초, 차양, 마감, 식재, 가구. 주차·하역과 보차 동선은 새 원자 없이 지금 원자(실·구역·문)와 부분으로 적힌다. 화살표는 부분이 원자로 펼쳐지고, 원자가 IFC 엔터티로 나간다는 뜻이다. IFC 이름은 IFC 4.3 문서 원본에서 확인했다[C1~C28]. 영역별 근거는 표 1.' },
  F2: { ...F2, caption: '필지 요소가 기능 유형(#96)과 요구 그래프(ADR-0034)에 걸리는 세 길. 위: 기능 유형이 실(요구 노드)을 정하고, 실마다 가구 목록과 둘레 여유가 실의 최소 치수를 정한다(가구 치수와 여유는 추정[C61, C62]). 가운데: 세대 수가 법정 주차 대수를 정하고, 구획·차로 치수가 주차 넓이를, 그 나머지가 조경 넓이를 정한다. 숫자는 법규 팩 값이다[C31, C33, C39, C53]. 아래: 하역은 물건 변(ADR-0041)으로 코어를 거쳐 세대에 닿고, 보차 분리는 흐름 분리, 놀이터 보호는 통과 금지(ADR-0057)로 적힌다[C51, C52].' },
  F3: { id: 'F3', view: 'plan', wide: true, flow: true, panels: F3panels, caption: '액션 문장(ADR-0039 꼴)이 대지에 차례로 걸리는 모습. (a) 대지와 서쪽 공도 (b) 공도 변에 차량 출입구 G(회색 화살표)와 보행 출입구 H(파란 화살표)를 떨어뜨려 낸다 (c) G 에서 단지 안 도로(보도 1.5 + 차로 6.0)를 동 B 뒤로 끌고, 도로 북쪽에 직각 주차 줄을, 동쪽 끝에 지하 램프를 놓는다. 보행 길은 H 에서 동 뒤로 따로 간다 (d) 앞마당·식재 띠를 조경 구역으로 두고, 코어 출입구 앞 도로 변에 하역 칸을, 출입구 x 에 장애인 구획을 둔다. 문장은 본문 표 3[C31, C33, C37, C50].' },
  F4: { ...{ id: 'F4', view: 'plan', width: SITE.w + 10, height: SITE.h + 2, wide: true, shapes: sitePlan() }, caption: `계단실형 판(#93 의 85㎡ 홀형, 계단실 조각 둘, ${g.floors}층, ${units}세대) 한 동 B 를 68 × 62 m 대지에 놓고 첫 영역을 모두 같은 축척으로 그렸다. 회색은 차량(단지 안 도로·램프), 옅은 회색은 보행(보도·보행 길·놀이터), 파란 칸은 조경, 동그라미는 나무 수관, 파란 굵은 선은 장애인 구획과 하역 칸, 동 안의 작은 회색 상자는 가구다. 지상 주차 ${nSurf}대(장애인 ${nAcc}), 법정 ${need}대(세대당 1대, 2차자료[C39])의 나머지는 지하(어림 ${ugStalls}대)다. 구획 치수와 차로 폭은 법령 원문[C31, C33], 도로 폭은 2차자료[C37], 동 치수는 #93 어림[C54], 하역 칸·가구·나무는 추정[C61~C65]. 조경 면적은 ${r2(greenArea)}㎡ 로 대지의 ${Math.round((greenArea / siteArea) * 100)}% 다(우리 계산[C60]).` },
  F5: { ...F5, caption: '같은 축척의 견본. 주차 구획 넷(경형 2.0×3.6, 일반형 2.5×5.0, 확장형 2.6×5.2, 장애인 3.3×5.0)은 주차장법 시행규칙 제3조 원문 값이다[C31]. 승용차(1.85×4.7)·1톤 화물차(1.75×4.9)·하역 칸(3.0×9.0)·나무 수관(지름 4.6)·벤치·침대(1.5×2.0)·소파·4인 식탁은 어림이다[C61, C63~C65]. 침대 한 개가 장애인 구획 폭의 절반쯤이고, 나무 한 그루가 일반형 구획 둘을 덮는다.' },
  F6: { ...F6, caption: '구조와 재료 영역을 계단실 조각 하나로 본다. (a) 벽식 구조로 보고 실 사이 벽을 모두 내력벽(굵은 칸)으로, 그 아래를 기초 판(옅은 선)으로 그렸다. 국내 아파트가 벽식 구조를 써 왔다는 것은 원문확인[C45], 어느 벽이 내력벽인지와 기초 형식은 추정이다 (b) 같은 조각의 바닥 마감. 파란 칸은 타일(욕실·식당·주방·현관), 옅은 칸은 마루, 회색은 층계참 석재다. 마감은 IfcCovering FLOORING 으로 실에 담긴다[C7~C9].' },
  F7: { ...F7, caption: `동 B 의 남쪽 입면(${g.floors}층, 층고 ${g.fh} 어림[C54]). 1층 띠(파란 칸)는 석재, 그 위는 도장으로 외장 마감 재료를 면의 층 범위로 나눴다. 거실 창마다 파란 선이 난간이다. 창 크기와 재료 띠는 어림이고, 입면 형식(나눔·구멍·차례·깊이·관계)은 #97 이 따로 다뤘다[C57]. 외장 마감은 IfcCovering CLADDING, 난간은 IfcRailing 으로 나간다[C8].` },
};

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].map((k) => FIG[k]);
writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');

const results = {
  block: { W: r2(W), s, D, yb: r2(yb), pitch: r2(g.pitch), length: r2(L), floors: g.floors, units, entrancesX: E },
  site: { w: SITE.w, h: SITE.h, area: siteArea },
  parking: { surface: nSurf, accessible: nAcc, required: need, underground: ugStalls, ugPerRow, aisle: RD.car[1] - RD.car[0], road: RD.car[1] - RD.walk[0] },
  landscape: { area: r2(greenArea), ratio: r2(greenArea / siteArea), trees: TREES.length, benches: BENCH.length },
  furniture: FURN.map(([n, t, r, P]) => ({ name: n, ifc: `IfcFurniture.${t}`, room: r, w: r2(bbox(P)[2] - bbox(P)[0]), d: r2(bbox(P)[3] - bbox(P)[1]) })),
  rooms: ROOMS.map((r) => ({ id: r.id, area: r2(areaOf(r.poly)) })),
  checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const fail = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - fail.length}/${checks.length} 통과`);
for (const c of fail) console.log('실패:', c.name, '기대', c.want, '값', c.got);
console.log(JSON.stringify({ parking: results.parking, landscape: results.landscape, rooms: results.rooms }, null, 0));
process.exitCode = fail.length ? 1 : 0;
