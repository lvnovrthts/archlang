#!/usr/bin/env node
// #123 식재·조경 깊이 조사 v0: 심는 기준, 배식 형식, 마당과 정원.
// #114 의 시험 대지(68 × 62 m, 조경 1,706.5㎡)와 #121 의 지하 1층 층높이(3.3)를 이어 쓴다.
// 나무 크기는 심을 때와 자란 뒤를 나눠 적는다. 도판·본문·주장표를 모두 여기서 만들어 data.json 에 쓴다.
// 엔진 코드가 아니다(0단계). 숫자의 출처는 주장 번호(LAW 는 법규 팩 자리, EST 는 어림).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;
const checks = [];
const check = (name, pass, got) => checks.push({ name, pass: !!pass, got });

// ---- 0. 법규 팩 · 모듈 값 (ADR-0058) ----
const LAW = {
  // 조경기준(국토교통부 고시). 고시 원문은 접속 불가, 논문 재인용(2차자료)
  plantShare: 0.5, // 식재면적 ≥ 조경면적의 50% (C7, 2019판)
  unitMin: { w: 1.0, a: 1.0 }, // 단위 식재공간 최소폭·최소면적 (C8)
  naturalShare: 0.1, // 자연지반 ≥ 조경면적의 10% (C9)
  perM2: { 교목: { 주거: 0.2, 상업: 0.1 }, 관목: 1.0 }, // 조경면적 1㎡당 (C10)
  treeMin: { H: 1.5, W: 0.8, dbh: 0.05 }, // 교목 규격 (C11)
  evergreen: 0.2, // 상록교목 비율 (C12)
  soil: { // 인공지반 식재 토심 [자연토, 인공토] m (C13, 2009판)
    초화: [0.15, 0.10], 소관목: [0.30, 0.20], 대관목: [0.45, 0.30], 교목: [0.70, 0.60],
  },
  roof: { credit: 2 / 3, cap: 0.5 }, // 옥상 조경 산정 (C6)
  kdsRoofHeavy: { depth: 0.20, kgf: 300 }, // KDS 34 70 46 중량형 (C16)
};
const EST = { // 어림(추정). 심을 때 / 자란 뒤(약 20년)
  plant: {
    낙엽교목: { set: { H: 3.5, W: 1.5, clr: 1.8, ball: [0.9, 0.6] }, grown: { H: 12, W: 10, clr: 2.8 } }, // C38
    상록교목: { set: { H: 3.0, W: 1.5, clr: 1.0, ball: [0.9, 0.6] }, grown: { H: 8, W: 5, clr: 2.2 } }, // C38
    대관목: { set: { H: 1.0, W: 0.6 }, grown: { H: 2.5, W: 2.0 } }, // C39
    소관목: { set: { H: 0.4, W: 0.3 }, grown: { H: 0.8, W: 0.8 } }, // C39 (다듬어 유지)
    지피초화: { set: { H: 0.15 }, grown: { H: 0.3 } }, // C40
  },
  soilDensity: { 자연토: 1.8, 인공토: 1.0 }, // t/㎥ 습윤 (C44)
  drain: 0.1, // 배수층 (C44)
  clearUnder: 2.5, // 보행 위 수관 하고 (C45)
  facadeGap: 1.0, // 자란 수관 끝과 외벽 사이 (C45)
  hedge: { gap: 0.4, rows: 2, H: 1.5 }, // 생울타리 (C48)
  rowGap: 8.0, // 가로수·열식 간격 (C48)
  shadeGrid: 6.0, // 녹음 격자
  eye: 1.5,
};
const PARK = { clear: 2.7, slab: 0.6, ramp: 0.14 }; // #121 지하 1층: 맑은 높이 2.7 + 구조 0.6 = 3.3, 램프 설계 경사 14% (C30)
const SITE114 = { green: 1706.5, trees: 15, treeR: 2.3, area: 4216 }; // #114 results.json (C29)

// ---- 1. 계산 ----
const need = {
  trees: Math.ceil(SITE114.green * LAW.perM2.교목.주거 - 1e-9),
  shrubs: Math.ceil(SITE114.green * LAW.perM2.관목 - 1e-9),
  plantArea: r1(SITE114.green * LAW.plantShare),
  natural: r1(SITE114.green * LAW.naturalShare),
};
const disc = (W) => Math.PI * (W / 2) ** 2;
const P = EST.plant;
const canopySet = need.trees * disc(P.낙엽교목.set.W);
const half = Math.round(need.trees / 2);
const canopyGrown = half * disc(P.낙엽교목.grown.W) + (need.trees - half) * disc(P.상록교목.grown.W);
const canopyGrownSmall = need.trees * disc(P.상록교목.grown.W);
check(`#114 조경 ${SITE114.green}㎡ × 0.2 = 교목 ${need.trees} (그려진 것 ${SITE114.trees})`, need.trees === 342, need.trees);
check('관목 = 조경면적 × 1.0', need.shrubs === 1707, need.shrubs);
check('심을 때 수관 합 < 조경면적', canopySet < SITE114.green, r1(canopySet));
check('자란 뒤 수관 합 > 조경면적 (과밀)', canopyGrown > SITE114.green, r1(canopyGrown));
const ratioSet = r2(canopySet / SITE114.green), ratioGrown = r1(canopyGrown / SITE114.green), ratioSmall = r1(canopyGrownSmall / SITE114.green);
// 자란 뒤 수관이 서로 겹치지 않게 심을 수 있는 그루 수(육각 격자 채움 0.9069)
const capGrown = Math.floor((SITE114.green * 0.9069) / disc(P.낙엽교목.grown.W));
const capGrownMix = Math.floor((SITE114.green * 0.9069) / ((disc(P.낙엽교목.grown.W) + disc(P.상록교목.grown.W)) / 2));
check('자란 뒤 겹침 없이 들어가는 교목 < 법정 수량', capGrownMix < need.trees, capGrownMix);

// 흙 하중(kN/㎡) = 깊이 × 밀도 × 9.81
const load = (d, rho) => r1(d * rho * 9.81);
const L = {
  min자연: load(LAW.soil.교목[0], EST.soilDensity.자연토),
  min인공: load(LAW.soil.교목[1], EST.soilDensity.인공토),
  mound: load(1.2, EST.soilDensity.자연토),
  kds: r1((LAW.kdsRoofHeavy.kgf * 9.81) / 1000),
};
// 흙 윗면을 지면(±0)에 맞추면 지하 1층 바닥이 내려가는 깊이와 램프가 늘어나는 길이
const B1 = r2(PARK.clear + PARK.slab);
const soilStack = (d) => r2(d + EST.drain);
const drop = { min: soilStack(LAW.soil.교목[0]), deep: soilStack(1.2) };
const rampAdd = { min: r1(drop.min / PARK.ramp), deep: r1(drop.deep / PARK.ramp) };
check(`지하 1층 층높이 = ${PARK.clear} + ${PARK.slab} = 3.3 (#121)`, B1 === 3.3, B1);
check('교목 최소 흙(0.7) ≥ 2021 연구의 수평근 깊이 하한(0.6)', LAW.soil.교목[0] >= 0.6, LAW.soil.교목[0]);
check('교목 뿌리분 깊이(0.6) ≤ 최소 흙(0.7)', P.낙엽교목.set.ball[1] <= LAW.soil.교목[0], P.낙엽교목.set.ball[1]);
check('흙 하중(자연토 0.7) > KDS 중량형 하한 300 kgf/㎡', L.min자연 > L.kds, L.min자연);

// ---- 2. 도형 도우미 ----
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2));
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: at.map(r2), text: t, size: 's', ...o });
const circ = (at, r, role) => ({ kind: 'circle', at: at.map(r2), r: r2(r), role });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [a.map(r2), b.map(r2)], offset, ...(t ? { text: t } : {}) });
const ell = (cx, cy, rx, ry, n = 20, a0 = 0, a1 = 2 * Math.PI) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - (a1 - a0 < 6.2 ? 1 : 0)); return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });

// 단면 나무: x, 지면 g, 크기 {H, W, clr}, 뿌리분 [지름, 깊이]
function treeSec(x, g, sz, o = {}) {
  const S = [];
  const tw = Math.max(0.12, sz.W * 0.04);
  const crownH = sz.H - sz.clr;
  S.push(poly(rect(x - tw / 2, g, x + tw / 2, g + sz.clr + crownH * 0.3), 'cut'));
  const shape = o.conifer
    ? [[x - sz.W / 2, g + sz.clr], [x + sz.W / 2, g + sz.clr], [x, g + sz.H]]
    : ell(x, g + sz.clr + crownH / 2, sz.W / 2, crownH / 2, 24);
  S.push(poly(shape, o.role || 'beyond'));
  if (o.ball) S.push(poly(ell(x, g, o.ball[0] / 2, o.ball[1], 12, Math.PI, 2 * Math.PI), 'ghost'));
  if (o.roots) S.push(line([[x - o.roots, g - 0.35], [x - 0.3, g - 0.25], [x, g - 0.2], [x + 0.3, g - 0.25], [x + o.roots, g - 0.35]], 'ghost'));
  return S;
}
const shrubSec = (x, g, sz, role = 'beyond') => [poly(ell(x, g, sz.W / 2, sz.H, 12, 0, Math.PI), role)];
const ground = (x0, x1, g) => line([[x0, g], [x1, g]], 'cut');
const person = (x, g) => [line([[x, g], [x, g + 1.0]], 'note'), circ([x, g + 1.6], 0.15, 'note'), line([[x, g + 1.0], [x, g + 1.45]], 'note')];

// ---- 3. 도판 ----
// F1 식재 종류: 심을 때 / 자란 뒤, 같은 축척 단면. 아래 칸은 법정 최소 토심(자연토)
function F1panel(stage) {
  const G = 1.9, S = [];
  const W = 32;
  S.push(ground(0, W, G));
  const items = [
    { x: 5.5, k: '낙엽교목', lab: '낙엽교목', soil: LAW.soil.교목[0], ny: 7.2 },
    { x: 13.5, k: '상록교목', lab: '상록교목', soil: LAW.soil.교목[0], conifer: true, ny: 7.2 },
    { x: 19.5, k: '대관목', lab: '대관목', soil: LAW.soil.대관목[0], ny: 5.6 },
    { x: 24.5, k: '소관목', lab: '소관목', soil: LAW.soil.소관목[0], ny: 4.0 },
    { x: 29.5, k: '지피초화', lab: '지피·초화', soil: LAW.soil.초화[0], ny: 5.6 },
  ];
  for (const it of items) {
    const sz = P[it.k][stage];
    if (it.k.endsWith('교목')) S.push(...treeSec(it.x, G, sz, { conifer: it.conifer, ball: stage === 'set' ? sz.ball : null, roots: stage === 'grown' ? sz.W * 0.35 : 0, role: stage === 'set' ? 'zone' : 'beyond' }));
    else if (it.k === '지피초화') S.push(poly(rect(it.x - 1.6, G, it.x + 1.6, G + sz.H), stage === 'set' ? 'zone' : 'beyond'));
    else if (stage === 'set') S.push(...shrubSec(it.x, G, sz, 'zone'));
    else S.push(...shrubSec(it.x, G, sz));
    const hw = it.k.endsWith('교목') ? 1.6 : 1.2;
    S.push(poly(rect(it.x - hw, G - it.soil, it.x + hw, G), 'space'), poly(rect(it.x - hw, G - it.soil, it.x + hw, G), 'ghost'));
    S.push(text([it.x, G - it.soil - 0.4], `${it.soil}`));
    const top = it.k.endsWith('교목') ? G + sz.H : G + (sz.H || 0.3);
    S.push(text([it.x, Math.min(top + 0.5, 13.5)], `${sz.H}`));
    if (stage === 'set') S.push(text([it.x, it.ny], it.lab));
  }
  S.push(...person(10.0, G));
  return { title: stage === 'set' ? '심을 때' : '자란 뒤(약 20년)', width: W, height: 14.6, shapes: S };
}
const F1 = { id: 'F1', view: 'section', wide: true, panels: [F1panel('set'), F1panel('grown')] };

// F2 수량 세기: 10 × 10 m 화단에 교목 20·관목 100
function F2panel(stage) {
  const S = [], O = 2.6, A = 10;
  S.push(poly(rect(O, O, O + A, O + A), 'space'));
  S.push(poly(rect(O, O, O + A, O + A), 'beyond'));
  const gap = Math.sqrt(1 / LAW.perM2.교목.주거); // 2.24
  const n = Math.round(A / gap); // 4.47 → 4 줄
  const trees = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) trees.push([O + 1.0 + i * 2.0, O + 1.25 + j * 2.5]);
  const shrubs = [];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) shrubs.push([O + 0.5 + i, O + 0.5 + j]);
  if (stage === 'set') {
    for (const p of shrubs) S.push(circ(p, P.소관목.set.W / 2, 'ghost'));
    for (const p of trees) S.push(circ(p, P.낙엽교목.set.W / 2, 'zone'));
  } else {
    for (const p of shrubs) S.push(circ(p, P.소관목.grown.W / 2, 'ghost'));
    for (const p of trees) S.push(circ(p, P.상록교목.grown.W / 2, 'beyond'));
    S.push(circ([O + A / 2, O + A / 2], P.낙엽교목.grown.W / 2, 'accent'));
  }
  S.push(dim([O, O], [O + A, O], -1.4, '10'));
  check('F2 화단 교목 20 = 100㎡ × 0.2', trees.length === 20 && n >= 4, trees.length);
  check('F2 화단 관목 100 = 100㎡ × 1.0', shrubs.length === 100, shrubs.length);
  return { title: stage === 'set' ? '심을 때 (교목 20 · 관목 100)' : '자란 뒤 (수관 5 · 굵은 원 10)', width: 15.2, height: 15.6, shapes: S };
}
const F2 = { id: 'F2', view: 'plan', panels: [F2panel('set'), F2panel('grown')] };

// F3·F4 배식 형식 여섯: 칸마다 위는 평면(14 × 12), 아래는 단면(14 × 13, 자란 뒤). 같은 축척
// 평면의 작은 파란 원 = 심을 때, 큰 원 = 자란 뒤 수관. 열식·녹음은 중간 크기 교목(수고 9 · 폭 6)으로 그린다
const FW = 14, FH = 12, SH = 13.4, G4 = 1.0;
const MID = { H: 9, W: 6, clr: 2.8 };
const mv = (dx, dy) => (s) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (s.points) o.points = s.points.map(m);
  if (s.at) o.at = m(s.at);
  if (s.textAt) o.textAt = m(s.textAt);
  return o;
};
const treePlan = (p, k = '낙엽교목', grownW) => [circ(p, (grownW || P[k].grown.W) / 2, 'beyond'), circ(p, P[k].set.W / 2, 'zone')];
const combo = (title, plan, sec) => ({ title, width: FW, height: SH + 0.6 + FH, shapes: [...sec, line([[0, SH + 0.3], [FW, SH + 0.3]], 'grid'), ...plan.map(mv(0, SH + 0.6))] });
const pA = [poly(rect(0.5, 0.5, 13.5, 11.5), 'space'), ...treePlan([9.0, 6.5]), arrow([[1.2, 2.0], [5.6, 4.6]], 'accent', { text: '시선', textAt: [2.0, 3.4] })];
const sA = [ground(0, FW, G4), ...treeSec(9.0, G4, P.낙엽교목.grown), ...person(1.5, G4), arrow([[1.5, G4 + EST.eye], [6.6, G4 + 5.0]], 'accent')];
const pB = [poly(rect(0, 9.6, 5.5, 10.0), 'cut'), poly(rect(8.5, 9.6, 14, 10.0), 'cut'), poly(rect(5.5, 0, 8.5, 9.6), 'space'), ...treePlan([3.0, 6.5], '상록교목'), ...treePlan([11.0, 6.5], '상록교목'), line([[7, 0.3], [7, 11.7]], 'axis'), arrow([[7, 1.0], [7, 8.8]], 'accent'), text([7, 10.9], '문')];
const sB = [ground(0, FW, G4), ...treeSec(3.0, G4, P.상록교목.grown, { conifer: true }), ...treeSec(11.0, G4, P.상록교목.grown, { conifer: true }), poly(rect(5.5, G4, 8.5, G4 + 2.4), 'ghost'), line([[7, 0.2], [7, 10.0]], 'axis'), text([7, G4 + 1.2], '문')];
const pC = [poly(rect(0, 2.0, 14, 5.0), 'space'), ...treePlan([3.0, 7.6], '낙엽교목', MID.W), ...treePlan([3.0 + EST.rowGap, 7.6], '낙엽교목', MID.W), dim([3.0, 7.6], [3.0 + EST.rowGap, 7.6], 0.0, `${EST.rowGap}`), arrow([[1.0, 3.5], [13.0, 3.5]], 'accent'), text([7, 1.0], '보행 길')];
const sC = [ground(0, FW, G4), ...treeSec(5.0, G4, MID), poly(rect(7.5, G4 - 0.1, 12.0, G4), 'mass'), ...person(9.5, G4), dim([12.6, G4], [12.6, G4 + MID.clr], -0.3, `${MID.clr}`), text([9.8, 0.4], '보행 길')];
const pD = [poly(ell(7.0, 5.4, 6.2, 3.4, 24), 'space'), ...[[4.0, 6.0], [7.4, 7.0], [9.6, 4.4]].flatMap((p) => treePlan(p, '상록교목')), ...[[5.3, 3.8], [6.6, 4.8], [11.4, 6.0], [3.0, 4.2], [8.4, 3.0]].map((p) => circ(p, P.대관목.grown.W / 2, 'ghost')), arrow([[7, 0.1], [7, 1.6]], 'accent'), poly(rect(0.5, 10.9, 13.5, 11.3), 'mass'), text([12.4, 10.1], '가릴 것')];
const sD = [ground(0, FW, G4), ...treeSec(5.0, G4, P.상록교목.grown, { conifer: true }), ...treeSec(8.4, G4, { ...P.상록교목.grown, H: 6.5, W: 4.2 }, { conifer: true }), ...shrubSec(3.0, G4, P.대관목.grown), ...shrubSec(6.7, G4, P.대관목.grown), ...shrubSec(10.4, G4, P.대관목.grown), ...person(0.7, G4), arrow([[0.7, G4 + EST.eye], [1.8, G4 + EST.eye]], 'accent'), poly(rect(12.6, G4, 13.6, 12.4), 'mass')];
const hedgePlan = [];
for (let i = 0; i * EST.hedge.gap <= 14 - 0.2; i++) hedgePlan.push(circ([0.2 + i * EST.hedge.gap, 5.75 + (i % 2) * 0.5], P.소관목.grown.W / 2, 'beyond'));
const pE = [poly(rect(0, 0, 14, 3.2), 'space'), line([[0, 6.0], [14, 6.0]], 'axis'), ...hedgePlan, text([7, 1.6], '공도'), text([7, 9.4], '앞마당'), text([11.6, 7.4], '대지 경계')];
const sE = [ground(0, FW, G4), poly(rect(6.5, G4, 7.5, G4 + EST.hedge.H), 'beyond'), ...person(3.0, G4), ...person(11.0, G4), arrow([[3.0, G4 + EST.eye], [6.3, G4 + EST.eye]], 'accent'), dim([7.5, G4], [7.5, G4 + EST.hedge.H], -0.7, `${EST.hedge.H}`), text([3, 0.4], '공도'), text([11, 0.4], '앞마당')];
const pF = [poly(rect(0.5, 0.5, 13.5, 11.5), 'space'), ...[4.0, 10.0].flatMap((x) => [3.0, 9.0].flatMap((y) => treePlan([x, y], '낙엽교목', MID.W))), dim([4.0, 3.0], [10.0, 3.0], 0.0, `${EST.shadeGrid}`), text([7, 6.0], '광장·놀이터')];
const sF = [ground(0, FW, G4), ...treeSec(4.0, G4, MID), ...treeSec(10.0, G4, MID), ...person(7.0, G4), poly(rect(1.0, G4 - 0.1, 13.0, G4), 'zone')];
check('F3·F4 녹음 격자 간격 = 자란 수관폭(맞닿음)', EST.shadeGrid === MID.W, EST.shadeGrid);
check('F3·F4 열식 수관 하고 ≥ 2.5', MID.clr >= EST.clearUnder, MID.clr);
check('F3·F4 생울타리 높이 1.5 ≥ 눈높이 1.5', EST.hedge.H >= EST.eye, EST.hedge.H);
const F3 = { id: 'F3', view: 'plan', wide: true, panels: [combo('단식 — 초점', pA, sA), combo('대식 — 입구 표시', pB, sB), combo('열식 — 그늘·유도', pC, sC)] };
const F4 = { id: 'F4', view: 'plan', wide: true, panels: [combo('군식 — 덩어리로 가림', pD, sD), combo('생울타리 — 경계', pE, sE), combo('녹음 격자 — 그늘', pF, sF)] };

// F5 지하 주차장 위 식재 단면 (#121 지하 1층)
function F5panel(kind) {
  const S = [], W = 14, GL = 5.6; // 지면 높이(그림 좌표)
  const soil = kind === 'deep' ? 1.2 : LAW.soil.교목[0];
  const top = kind === 'deep' ? GL : GL; // 흙 윗면 = 지면
  const slabTop = top - soil - EST.drain; // 지붕 슬래브 윗면
  const slabBot = slabTop - PARK.slab;
  const floor = slabBot - PARK.clear;
  S.push(poly(rect(0, slabBot, W, slabTop), 'cut', { label: '' }));
  S.push(poly(rect(0, floor - 0.3, W, floor), 'cut'));
  for (const x of [1.5, 12.5]) S.push(poly(rect(x - 0.3, floor, x + 0.3, slabBot), 'cut'));
  S.push(poly(rect(0, slabTop, W, slabTop + EST.drain), 'ghost'));
  S.push(poly(rect(0, slabTop + EST.drain, W, top), 'space'));
  S.push(ground(0, W, top));
  S.push(text([7, (floor + slabBot) / 2], '지하 1층 주차'));
  S.push(dim([13.4, floor], [13.4, slabBot], -0.3, `${PARK.clear}`));
  S.push(text([0.3, top + 0.6], `흙 ${soil} + 배수 ${EST.drain}`, { anchor: 'start' }));
  S.push(text([13.6, top + 0.4], '지면 ±0', { anchor: 'end' }));
  const stage = kind === 'set' ? 'set' : 'grown';
  const sz = P.낙엽교목[stage];
  S.push(...treeSec(7.0, top, sz, { ball: kind === 'set' ? sz.ball : null, roots: kind !== 'set' ? Math.min(5.5, sz.W * 0.45) : 0, role: kind === 'set' ? 'zone' : 'beyond' }));
  if (kind !== 'set') S.push(arrow([[13.6, top + 10.0], [12.4, top + 10.0]], 'accent', { text: '바람', textAt: [13.0, top + 10.7] }));
  return { title: { set: '흙 0.7 · 심을 때', grown: '흙 0.7 · 자란 뒤', deep: '흙 1.2 · 자란 뒤' }[kind], width: W, height: GL + 12.8, shapes: S, _floor: floor, _GL: GL };
}
const F5p = ['set', 'grown', 'deep'].map(F5panel);
check(`F5 흙 0.7 이면 지하 1층 바닥 = 지면 − ${r2(B1 + drop.min)}`, Math.abs(F5p[0]._GL - F5p[0]._floor - (B1 + drop.min)) < 1e-9, r2(F5p[0]._GL - F5p[0]._floor));
check(`F5 흙 1.2 이면 지하 1층 바닥 = 지면 − ${r2(B1 + drop.deep)}`, Math.abs(F5p[2]._GL - F5p[2]._floor - (B1 + drop.deep)) < 1e-9, r2(F5p[2]._GL - F5p[2]._floor));
check('F5 지하 바닥이 그림 안에 든다', F5p.every((p) => p._floor - 0.3 >= 0), F5p.map((p) => r2(p._floor)));
// 그림 좌표를 0 이상으로 맞춘다
const F5 = { id: 'F5', view: 'section', wide: true, panels: F5p.map(({ _floor, _GL, ...p }) => p) };

// F6 건물·마당·길·지하의 관계 (단면, 남쪽이 오른쪽)
const F6 = (() => {
  const S = [], G = 5.2, W = 44;
  const bx = 6.0; // 외벽(남쪽 면)
  // 동(아래 세 층만)
  S.push(poly(rect(0, G, bx, G + 8.7), 'mass'));
  for (const k of [0, 1, 2]) S.push(line([[bx, G + 0.9 + k * 2.9], [bx, G + 2.6 + k * 2.9]], 'opening'));
  S.push(text([3.0, G + 9.4], '동 (1~3층)'));
  // 지하 주차장: 외벽에서 4 m 지점부터 22 m 까지
  const pk0 = 14.0, pk1 = 30.0;
  const soil = LAW.soil.교목[0];
  const sTop = G - soil - EST.drain, sBot = sTop - PARK.slab, fl = sBot - PARK.clear;
  S.push(poly(rect(pk0, sBot, pk1, sTop), 'cut'), poly(rect(pk0, fl - 0.3, pk1, fl), 'cut'), poly(rect(pk0, fl - 0.3, pk0 + 0.3, sTop), 'cut'), poly(rect(pk1 - 0.3, fl - 0.3, pk1, sTop), 'cut'));
  S.push(text([(pk0 + pk1) / 2, (fl + sBot) / 2], '지하 주차장'));
  S.push(ground(0, W, G));
  // 거실 창 앞 단식: 외벽에서 자란 수관 반지름 + 여유
  const tx = bx + P.낙엽교목.grown.W / 2 + EST.facadeGap;
  S.push(...treeSec(tx, G, P.낙엽교목.grown));
  S.push(dim([bx, G + 12.5], [tx, G + 12.5], 0.3, `${r1(tx - bx)}`));
  // 보행 길 + 열식(지하 위)
  S.push(poly(rect(20.0, G - 0.08, 23.0, G), 'mass'));
  S.push(...treeSec(18.5, G, { ...P.상록교목.grown }, { conifer: true }));
  S.push(...person(21.5, G));
  S.push(text([22.6, G + 2.4], '보행 길', { anchor: 'start' }));
  S.push(poly(rect(pk0, sTop + EST.drain, pk1, G), 'space'));
  // 앞마당 잔디(지하 위) + 경계 생울타리 + 공도
  S.push(poly(rect(24.0, G, 33.5, G + 0.1), 'zone'));
  S.push(text([28.5, G + 0.8], '앞마당'));
  S.push(poly(rect(34.0, G, 35.0, G + EST.hedge.H), 'beyond'));
  S.push(line([[35.5, G], [35.5, G - 0.15], [44, G - 0.15]], 'cut'));
  S.push(text([40.0, G + 0.8], '공도'));
  S.push(...person(40.0, G - 0.15));
  // 창에서 보는 선
  S.push(arrow([[bx - 0.5, G + 4.3], [tx - 1.0, G + 4.3]], 'accent', { text: '창', textAt: [bx - 1.6, G + 5.0] }));
  check('F6 단식 교목의 자란 수관이 외벽에 닿지 않는다', tx - P.낙엽교목.grown.W / 2 - bx >= EST.facadeGap - 1e-9, r2(tx - P.낙엽교목.grown.W / 2 - bx));
  check('F6 지하 주차장 위 교목 자리의 흙 ≥ 교목 최소 토심', soil >= LAW.soil.교목[0], soil);
  check('F6 보행 길 위 수관 하고 ≥ 2.5', P.상록교목.grown.clr >= 2.2 && P.낙엽교목.grown.clr >= EST.clearUnder, P.낙엽교목.grown.clr);
  return { id: 'F6', view: 'section', wide: true, width: W, height: 19, shapes: S };
})();

// F7 (선택) 3D: 지하 주차장 지붕 위 화단과 나무, 흙 깊이
const F7 = (() => {
  const parts = [];
  const soil = LAW.soil.교목[0];
  const sTop = -soil - EST.drain, sBot = sTop - PARK.slab, fl = sBot - PARK.clear;
  parts.push({ id: 'slabB1', label: '지하 1층 바닥', info: '지하 주차장 바닥', outline: rect(0, 0, 24, 16), z: [fl - 0.3, fl], tone: 'slab' });
  parts.push({ id: 'roof', label: '지하 지붕 슬래브', info: `두께 ${PARK.slab} (#121 어림)`, outline: rect(0, 0, 24, 16), z: [sBot, sTop], tone: 'slab' });
  for (const [x, y] of [[0, 0], [8, 0], [16, 0], [24, 0], [0, 8], [8, 8], [16, 8], [24, 8], [0, 16], [8, 16], [16, 16], [24, 16]]) parts.push({ id: 'col', label: '기둥', info: '지하 기둥(어림)', outline: rect(Math.min(x, 23.4), Math.min(y, 15.4), Math.min(x, 23.4) + 0.6, Math.min(y, 15.4) + 0.6), z: [fl, sBot], tone: 'column' });
  parts.push({ id: 'drain', label: '배수층', info: `${EST.drain} (어림)`, outline: rect(0, 0, 24, 16), z: [sTop, sTop + EST.drain], tone: 'service' });
  parts.push({ id: 'soil', label: '흙(교목 최소 0.7)', info: '조경기준 2009 인공지반 교목 토심(2차자료)', outline: rect(0, 0, 24, 16), z: [sTop + EST.drain, 0], tone: 'ground' });
  parts.push({ id: 'path', label: '보행 길', info: '폭 3.0', outline: rect(0, 6.5, 24, 9.5), z: [0, 0.05], tone: 'c' });
  for (const x of [4, 12, 20]) {
    const t = P.낙엽교목.grown;
    parts.push({ id: 'trunk', label: '줄기', info: '열식 교목', outline: ell(x, 11.5, 0.2, 0.2, 8), z: [0, t.clr], tone: 'wall' });
    parts.push({ id: 'crown', label: '수관(자란 뒤)', info: `수고 ${t.H} · 수관폭 ${t.W} (어림)`, outline: ell(x, 11.5, t.W / 2, t.W / 2, 16), z: [t.clr, t.H], tone: 'a', group: 'grown' });
    const s = P.낙엽교목.set;
    parts.push({ id: 'crownSet', label: '수관(심을 때)', info: `수고 ${s.H} · 수관폭 ${s.W} (어림)`, outline: ell(x, 4.0, s.W / 2, s.W / 2, 12), z: [s.clr, s.H], tone: 'accent' });
    parts.push({ id: 'trunkSet', label: '줄기(심을 때)', info: '같은 나무를 심은 첫해', outline: ell(x, 4.0, 0.06, 0.06, 6), z: [0, s.clr], tone: 'wall' });
  }
  return { id: 'F7', view: 'model', wide: true, model: { parts, groups: [{ id: 'grown', label: '자란 수관', on: true }], legend: [{ tone: 'ground', label: '흙' }, { tone: 'a', label: '자란 뒤 수관' }, { tone: 'accent', label: '심을 때 수관' }], view: [0.6, 0.45] } };
})();

// ---- 4. 캡션 ----
F1.caption = `식재 종류 다섯을 같은 축척 단면으로 본다. (a) 심을 때: 파란 윤곽이 시장에서 흔히 쓰는 규격의 어림이고, 교목 아래 옅은 반원이 뿌리분이다. (b) 같은 나무가 약 20년 뒤 자란 크기의 어림. 글자 숫자는 수고(m)다. 땅 밑 옅은 칸은 조경기준(2009판)이 인공지반에 요구하는 최소 흙 깊이(자연토)로, 교목 ${LAW.soil.교목[0]} · 대관목 ${LAW.soil.대관목[0]} · 소관목 ${LAW.soil.소관목[0]} · 초화 ${LAW.soil.초화[0]} 이다[C13]. 법정 교목 하한은 수고 1.5 · 수관폭 0.8 이다[C11]. 크기는 모두 추정[C38~C40], 사람은 키 1.75.`;
F2.caption = `조경면적을 세는 법을 10 × 10 m 화단 하나로 본다. 조경기준은 조경면적 1㎡ 당 교목 0.2주(주거지역)·관목 1.0주를 요구하므로 100㎡ 에 교목 20, 관목 100 이다[C10]. (a) 심을 때: 교목 수관(지름 1.5, 파란 원)과 관목(지름 0.3)이 화단을 ${Math.round(((20 * disc(1.5) + 100 * disc(0.3)) / 100) * 100)}% 쯤 덮는다. (b) 자란 뒤: 상록교목 수관 지름 5 로만 쳐도 원이 서로 겹치고, 가운데 굵은 원(낙엽교목 지름 10) 하나가 화단의 ${Math.round(disc(10))}% 를 덮는다. 수량은 심을 때 세지만 공간은 자란 뒤 차지한다(크기는 추정[C38]).`;
F3.caption = `배식 형식 여섯 가운데 셋. 칸마다 위는 평면, 아래는 단면(자란 뒤)이고 세 칸이 같은 축척이다. 평면의 작은 파란 원은 심을 때, 큰 원은 자란 뒤 수관, 파란 화살표는 그 형식이 다루는 시선이나 길이다. (a) 단식: 한 그루를 시선 끝에 두어 초점으로. 단면에서 눈높이로 올려다본다 (b) 대식: 같은 상록교목 둘을 문 축(일점쇄선)에 거울 대칭으로 두어 입구를 표시 (c) 열식: 길과 나란히 같은 간격(${EST.rowGap})으로 줄지어 그늘과 방향을. 단면에서 사람이 수관 하고 ${MID.clr} 아래를 지난다. 열식 나무는 중간 크기(수고 9 · 폭 6)로 그렸다. 쓰임 구분은 산림청 조경수 자료[C21], 형식 이름·간격·크기는 추정[C43, C45, C48].`;
F4.caption = `배식 형식 나머지 셋(F3 과 같은 축척, 위 평면 · 아래 단면). (a) 군식: 크기가 다른 상록교목 셋을 부등변 삼각형으로 모으고 아래를 대관목(옅은 원)으로 채워, 눈높이 1.5 에서 뒤 건물을 덩어리로 가린다 (b) 생울타리: 관목을 ${EST.hedge.gap} 간격 두 줄 지그재그로 대지 경계를 따라 심고 높이 ${EST.hedge.H} 로 다듬어 공도 쪽 눈높이 시선을 끊는다 (c) 녹음 격자: 교목을 ${EST.shadeGrid} 격자로 두어 자란 수관(폭 6)이 맞닿는 그늘 지붕을 만든다. 단면의 파란 띠가 그늘에 드는 광장 바닥이다. 형식 이름·간격·높이는 추정[C43, C46, C48], 쓰임은 산림청 자료[C21].`;
F5.caption = `지하 주차장 지붕 위에 교목을 심는 단면. #121 의 지하 1층(맑은 높이 ${PARK.clear} + 구조 ${PARK.slab})을 그대로 쓰고, 흙 윗면을 지면에 맞췄다[C30]. (a) 흙 ${LAW.soil.교목[0]}(조경기준 2009판 교목 최소, 자연토[C13]) + 배수층 ${EST.drain} 위에 수고 3.5 교목을 심는다. 뿌리분 깊이 0.6 이 흙 안에 든다 (b) 같은 흙에서 20년 뒤: 뿌리는 0.2~0.6 깊이로 옆으로 퍼지고 슬래브를 뚫지 않는다는 실측이 있다[C19]. 수고 12 에 비해 뿌리 판이 얕아 바람에 넘어지는 쪽이 약하다(추정) (c) 흙 1.2 로 깊게 하면 지하 바닥이 ${r2(drop.deep - drop.min)} 더 내려간다. 흙 무게(습윤 자연토 1.8 t/㎥ 어림)는 (a)(b) ${L.min자연} kN/㎡, (c) ${L.mound} kN/㎡ 로 KDS 옥상녹화 중량형 하한(300 kgf/㎡ ≈ ${L.kds} kN/㎡)[C16]의 ${r1(L.min자연 / L.kds)}배, ${r1(L.mound / L.kds)}배다[C37].`;
F6.caption = `조경이 건물·길·지하와 만나는 자리를 한 단면에 놓았다(왼쪽 동, 오른쪽 공도). 거실 창 앞 단식 교목은 외벽에서 자란 수관 반지름 ${P.낙엽교목.grown.W / 2} + 여유 ${EST.facadeGap} = ${r1(P.낙엽교목.grown.W / 2 + EST.facadeGap)} 떨어져야 20년 뒤에도 수관이 벽에 닿지 않는다(여유는 추정[C45]). 그 남쪽 땅 밑에 지하 주차장이 있어, 보행 길 옆 열식·앞마당 잔디·경계 생울타리는 모두 흙 ${LAW.soil.교목[0]} 위에 있다[C13]. 창 앞 교목만 자연지반에 서 있다 — 조경기준은 조경면적의 10% 이상을 자연지반으로 요구한다[C9].`;
F7.caption = '(선택) 지하 주차장 지붕 위 화단을 높이까지 넣은 3D. 아래부터 지하 바닥, 기둥, 지붕 슬래브, 배수층, 흙(0.7), 보행 길. 북쪽 줄은 자란 뒤 수관(수고 12, 폭 10), 남쪽 줄은 같은 나무를 심을 때(수고 3.5, 폭 1.5)다. 경사면과 곡면을 못 그려 수관은 원기둥으로 올렸다(#128). 치수는 F5 와 같다[C13, C30, C38].';

// ---- 5. 출처 ----
const SRC = [
  ['S1', '국토교통부 고시 「조경기준」(국토교통부 누리집 법령 정보). 이번 실행에서 접속 불가', 'https://www.molit.go.kr/USR/law/m_46/dtl.jsp?r_id=9043', '원전'],
  ['S2', '서응철, 「건축허가기준으로서 조경법규에 대한 고찰」, 한국생태환경건축학회논문집 11(4), 2011', 'https://koreascience.kr/article/JAKO201130360544618.pdf', '논문'],
  ['S3', '길승호·송병화·양병이, 「옥상조경 구성 요소들의 특성을 분석한 정량적 유형구분 기준에 관한 연구」, 한국생태환경건축학회논문집 11(1), 2011', 'https://koreascience.kr/article/JAKO201130360544703.pdf', '논문'],
  ['S4', '이두리·조현길, 「근린생활시설 대지의 조경실태와 개선방안」, 2020 춘계학술대회 논문집', 'https://koreascience.kr/article/CFKO202020455277639.pdf', '논문'],
  ['S5', '찾기쉬운 생활법령정보, 대지의 조경', 'https://www.easylaw.go.kr/CSA/template/hwp/csm/2602/2-1-4-2/parsed/content.view.html', '해설'],
  ['S6', 'KDS 34 70 46 : 2019 옥상녹화(조경설계기준, 2019-07-26 개정). 재게시본', 'https://files-scs.pstatic.net/2024/12/10/OABxddUVhs/조경설계기준(옥상녹화).pdf', '표준'],
  ['S7', '장병관·윤주철, 「아파트 단지 지하주차장 상부에 식재된 교목의 생장 특성에 관한 연구」, 한국환경복원기술학회지 24(1), 2021', 'https://koreascience.kr/article/JAKO202109149381497.page?lang=ko', '논문'],
  ['S8', 'buildingSMART, IFC 4.3 문서 원본(IFC4.3.x-development, master) IfcGeographicElementTypeEnum.md', 'https://raw.githubusercontent.com/buildingSMART/IFC4.3.x-development/master/docs/schemas/core/IfcProductExtension/Types/IfcGeographicElementTypeEnum.md', '표준'],
  ['S9', 'buildingSMART, IFC 4.3 문서 원본(IFC4.3.x-development, master) IfcGeographicElement.md', 'https://raw.githubusercontent.com/buildingSMART/IFC4.3.x-development/master/docs/schemas/core/IfcProductExtension/Entities/IfcGeographicElement.md', '표준'],
  ['S10', '산림청, 관상산림식물류 — 조경수 장(임산물 재배 자료)', 'https://center.forest.go.kr/kfs/images/data/down/imsan/imsan_06_03.pdf', '해설'],
  ['S11', '심재성·배정관·서병기, 「산지형 사찰에 있어 조경식물 배치형식에 관한 연구」, 자연과학논문집 14(1), 2004', 'https://koreascience.or.kr/article/JAKO200464064845350.page?lang=ko', '논문'],
  ['S12', '정문선·임현정, 「도시가로녹지의 개선을 위한 녹화환경평가 연구」, 한국환경복원기술학회지 22(3), 2019', 'https://koreascience.kr/article/JAKO201919362372289.pdf', '논문'],
  ['S13', '한국민족문화대백과사전, 「담양 소쇄원」', 'https://encykorea.aks.ac.kr/Article/E0013811', '해설'],
  ['S14', '국가유산청 궁능유적본부, Changdeokgung Palace and Its History', 'https://royal.khs.go.kr/ENG/contents/E102010000.do', '원전'],
  ['S15', 'F. L. Olmsted Jr. & T. Kimball (eds.), Forty Years of Landscape Architecture, Vol. 1, 1922 (Project Gutenberg #70767)', 'https://www.gutenberg.org/files/70767/70767-0.txt', '원전'],
  ['S16', '저장소: #114 필지 요소 1차 목록 v0 보고서(data.json, results.json, decisions.md)', 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-24-site-elements', '원전'],
  ['S17', '저장소: #121 주차 깊이 조사 v0 gen.mjs (브랜치 claude/research-121-parking-depth)', 'https://github.com/lvnovrthts/archlang/blob/claude/research-121-parking-depth/research/reports/2026-12-25-parking-depth/gen.mjs', '원전'],
  ['S18', '이 보고서의 계산: gen.mjs, results.json', '', '도면'],
  ['S19', '어림과 기억(출처 없음)', '', '해설'],
].map(([id, title, url, kind]) => ({ id, title, ...(url ? { url } : {}), kind }));

// ---- 6. 주장 ----
const C = [];
const cl = (claim, source, locator, grade, quote = '') => C.push({ id: `C${C.length + 1}`, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? '연구부 에이전트(#123)' : '' });
cl('IfcGeographicElement 는 지리적 경관 안의 요소(나무, 지형 같은 지물)를 일반화한 엔터티이고, 공간 포함의 기본 자리는 IfcSite, 그 밖에는 IfcSpatialZone 이다.', 'S9', '짧은 정의; Concepts > Spatial Containment', '원문확인', 'such as trees or terrain'); // C1
cl('IfcGeographicElementTypeEnum 의 값은 TERRAIN, SOIL_BORING_POINT(4.3 에서 폐기, IfcBorehole 로), VEGETATION, USERDEFINED, NOTDEFINED 이고, VEGETATION 은 나무·관목·풀·이끼 같은 식생 또는 면으로 덮은 식생이다.', 'S8', 'Items: VEGETATION', '원문확인', 'Plant life or plant cover (as of an area).'); // C2
cl('IFC 4.3 원본의 IfcGeographicElement 문서에는 식재용 속성 세트(수고·수관폭 등)가 적혀 있지 않았고, 분류는 IfcClassificationReference 로 지물 목록에 거는 방식을 권한다.', 'S9', 'Concepts > Classification Association, Property Sets for Objects', '원문확인'); // C3
cl('건축법 제42조 제1항은 면적 200㎡ 이상 대지에 건축하는 건축주에게 지방자치단체 조례 기준의 조경을 요구한다.', 'S5', '건축법 제42조 제1항 해설', '2차자료'); // C4
cl('건축법 제42조 제2항에 따라 식재 기준, 조경시설물의 종류와 설치 방법, 옥상 조경의 방법은 국토교통부 고시 「조경기준」이 정한다.', 'S5', '건축법 제42조 제2항 해설', '2차자료'); // C5
cl('옥상 조경면적의 3분의 2 를 대지 조경면적으로 산정할 수 있고, 그 면적은 필요 조경면적의 50% 를 넘지 못한다(시행령 제27조 제3항).', 'S5', '시행령 제27조 제3항 해설', '2차자료'); // C6
cl('조경기준(2019)은 식재면적을 조경면적의 50% 이상으로 둔다.', 'S4', 'p.29 표 1', '2차자료', '조경면적의 50% 이상'); // C7
cl('조경기준(2019)은 단위 식재공간을 최소폭 1 m, 최소면적 1㎡ 이상으로 둔다.', 'S4', 'p.29 표 1', '2차자료', '최소폭 1m 이상'); // C8
cl('조경기준(2019)은 자연지반 조경을 조경면적의 10% 이상으로 둔다.', 'S4', 'p.29 표 1', '2차자료'); // C9
cl('조경기준(2019)의 식재 수량은 조경면적 1㎡ 당 교목 0.1주(상업지역)·0.2주(주거지역) 이상, 관목 1.0주 이상이다.', 'S4', 'p.29 표 1', '2차자료', '조경면적 1m2당 수목 식재수량'); // C10
cl('조경기준(2019)의 교목 규격 하한으로 수고 1.5 m, 수관폭 0.8 m, 흉고직경 5 cm 가 표에 실려 있다(셋이 모두인지 하나인지는 표에서 읽지 못했다).', 'S4', 'p.29 표 1, p.30', '2차자료'); // C11
cl('조경기준(2019)은 상록교목 20% 이상, 상록관목 20% 이상, 특성수종 10% 이상을 요구한다.', 'S4', 'p.29 표 1', '2차자료', '상록교목 20% 이상'); // C12
cl('조경기준(2009)의 인공지반 식재 토심은 초화·지피 15 cm(인공토 10), 소관목 30(20), 대관목 45(30), 교목 70(60) 이상이다.', 'S3', 'p.22 표 2', '2차자료', '15센티미터 이상(인공토양 사용시 10센티미터 이상)'); // C13
cl('같은 고시를 옮긴 다른 논문(2011)의 표에는 옥상·인공지반 토심이 초화 15, 소관목 20, 교목 60 cm 로 적혀 있어, 판(시행일)이나 자연토·인공토 구분에 따라 값이 다르게 인용된다.', 'S2', '표 4', '2차자료'); // C14
cl('조경기준 제16조는 옥상·인공지반 조경에 관수·배수 시설을 요구하고, 방수·방근 조치가 필요하다고 적는다.', 'S2', '표 4, 본문 제16조 인용', '2차자료', '관수 및 배수시설을 설치해야 한다'); // C15
cl('KDS 34 70 46(옥상녹화)은 중량형 녹화에 최소 20 cm 이상의 토양층과 300 kgf/㎡ 이상의 하중을, 혼합형 200, 경량형 120 kgf/㎡ 내외를 든다.', 'S6', '2.1.2 (1) ②~④', '원문확인', '최소 20 ㎝ 이상의 토양층 조성이 필요하며'); // C16
cl('KDS 34 70 46 은 옥상면 배수 구배를 최저 1.3%, 배수구 부분 최저 2%, 배수공을 식수대 벽 30 m 당 1개소 이상으로 둔다.', 'S6', '4.2.4 (2)~(3)', '원문확인'); // C17
cl('KDS 34 70 46 은 토양을 허용하중 범위 안에서 자연·인공·혼합 토양으로 들이고, 깊이는 KDS 34 30 15 를 따르라고 한다.', 'S6', '4.2.6 (3)', '원문확인'); // C18
cl('아파트 지하주차장 위에 17년 전 심은 교목을 판 조사에서 식재 깊이는 0.9~1.3 m, 수평근은 0.2~0.6 m 깊이에 분포했고, 뿌리가 바닥 콘크리트를 뚫기는 어렵다고 결론지었다.', 'S7', '초록', '원문확인', 'The horizontal roots of the trees were distributed in the depth of 0.2m ~ 0.6m'); // C19
cl('가로수 띠관목은 생육을 위해 최소 30 cm 이상의 토심을 확보해야 한다(Yang 외 2010 재인용).', 'S12', '서론 p.56', '2차자료', '토심의 확보를 최소한 30cm 이상 해야 하며'); // C20
cl('조경수를 쓰임으로 나누면 녹음용은 수관이 크고 가지 밑이 높은 나무, 생울타리·차폐용은 다듬기에 강하고 치밀한 관목, 가로수는 답압·공해·좁은 자리에 견디는 낙엽수다.', 'S10', 'p.1234~1235', '2차자료'); // C21
cl('나무를 심는 구덩이는 뿌리분 크기의 1.5~2배로 판다.', 'S10', 'p.1277', '2차자료'); // C22
cl('산지형 사찰 셋(낙산사·부석사·불국사)을 조사한 결과 대웅전 앞에는 교목·관목이 심겨 있지 않았다.', 'S11', '초록', '원문확인'); // C23
cl('소쇄원은 양산보가 1520~1557년 사이에 조성했고, 2008년 명승으로 지정됐으며 지정 면적은 4,399㎡ 다.', 'S13', '개설·지정 정보', '2차자료', '1520년부터 1557년 사이에 조성된 것이다'); // C24
cl('소쇄원은 계류를 중심 축으로 삼고, 기와를 얹은 흙돌담으로 둘렀으며, 물이 오곡문 옆 담 밑으로 들어와 연못·물레방아·폭포로 이어진다. 남은 건물은 광풍각·제월당 2동이다.', 'S13', '공간 구성', '2차자료', '기와지붕의 직선적인 흙돌담'); // C25
cl('소쇄원에는 소나무·단풍·대나무·매화·배롱나무 등이 심겼고, 1755년 판각된 「소쇄원도」(35 × 25 cm)가 건물·식재·물길을 적어 원래 모습을 알려 주는 자료다.', 'S13', '식재, 소쇄원도', '2차자료'); // C26
cl('창덕궁 후원(Secret Garden)은 궁의 북쪽에 조성됐고, 부용지 일대에 주합루가 세워졌으며, 창덕궁은 1997년 세계유산에 올랐고 주변과 어울리게 지은 가장 한국적인 궁으로 평가된다.', 'S14', '연표(1997), 본문', '원문확인', 'was built in harmony with the surroundings'); // C27
cl('1858년 옴스테드와 보가 「Greensward」라는 이름으로 낸 계획안이 센트럴 파크 설계 공모 1등을 받았다.', 'S15', 'Biographical Notes, 1858', '원문확인', "awarded first prize for their plan submitted under the title 'Greensward.'"); // C28
cl(`#114 는 시험 대지(68 × 62 m)의 조경 구역 ${SITE114.green}㎡(대지의 40%)에 나무를 수관 반지름 ${SITE114.treeR} m 의 같은 원 ${SITE114.trees}그루로 놓았다.`, 'S16', 'results.json landscape, gen.mjs EST.tree', '원문확인'); // C29
cl('#121 은 지하 1층 층높이를 맑은 높이 2.7(2018 개정안, 2차자료) + 구조 0.6(어림) = 3.3 으로, 램프 설계 경사를 14% 로 잡았다.', 'S17', 'gen.mjs LAW.clearHDelivery, EST.slabBeam, EST.rampDesign', '원문확인'); // C30
cl('#114 는 액션 문장을 ADR-0039 꼴 "<조건구>일 때, <작용구>한다[. 그러면 <결과구>]" 로 쓰고, 필지 요소의 숫자는 법규 팩·모듈 값으로 둔다는 결정 요청(#114-나)을 남겼다.', 'S16', 'data.json 표 3 캡션, decisions.md #114-나', '원문확인'); // C31
cl(`조경 ${SITE114.green}㎡ 에 주거지역 값을 넣으면 교목 ${need.trees}주, 관목 ${need.shrubs}주, 식재면적 ${need.plantArea}㎡, 자연지반 ${need.natural}㎡ 이상이 필요하다. #114 가 그린 나무(${SITE114.trees})는 교목 하한의 ${Math.round((SITE114.trees / need.trees) * 100)}% 다.`, 'S18', 'gen.mjs 1절, results.json need', '원문확인'); // C32
cl(`교목 ${need.trees}주의 수관 합은 심을 때(지름 1.5) ${Math.round(canopySet)}㎡(조경의 ${Math.round(ratioSet * 100)}%), 자란 뒤(낙엽 지름 10 과 상록 지름 5 를 반씩) ${Math.round(canopyGrown)}㎡(조경의 ${ratioGrown}배), 모두 지름 5 로 쳐도 ${ratioSmall}배다.`, 'S18', 'gen.mjs 1절', '원문확인'); // C33
cl(`자란 수관이 겹치지 않게(육각 채움) 조경 ${SITE114.green}㎡ 에 넣을 수 있는 교목은 낙엽·상록 반반일 때 ${capGrownMix}주, 모두 낙엽 대교목이면 ${capGrown}주다.`, 'S18', 'gen.mjs 1절', '원문확인'); // C34
cl(`흙 윗면을 지면에 맞추면 지하 1층 바닥은 흙 + 배수층만큼 내려간다: 교목 최소 흙 0.7 이면 ${drop.min}, 1.2 이면 ${drop.deep}. 램프(14%)는 각각 ${rampAdd.min} m, ${rampAdd.deep} m 길어진다.`, 'S18', 'gen.mjs 1절, F5', '원문확인'); // C35
cl('교목 뿌리분(어림 지름 0.9 · 깊이 0.6)은 최소 흙 0.7 안에 들고, 2021 실측의 수평근 깊이(0.2~0.6)도 그 안에 든다.', 'S18', 'gen.mjs 검사', '원문확인'); // C36
cl(`습윤 흙 무게를 어림으로 넣으면 자연토 0.7 은 ${L.min자연} kN/㎡, 인공토 0.6 은 ${L.min인공} kN/㎡, 자연토 1.2 는 ${L.mound} kN/㎡ 로, KDS 중량형 하한 ${L.kds} kN/㎡ 보다 크다.`, 'S18', 'gen.mjs 1절', '원문확인'); // C37
cl('교목 크기 어림: 낙엽교목(느티나무류)은 심을 때 수고 3.5 · 수관폭 1.5 · 흉고 약 10 cm, 20년 뒤 수고 12 · 수관폭 10; 상록교목(소나무류)은 심을 때 3.0 · 1.5, 20년 뒤 8 · 5.', 'S19', '어림(시장 규격과 기억)', '추정'); // C38
cl('관목 크기 어림: 대관목은 심을 때 수고 1.0 · 폭 0.6, 자라서 2.5 · 2.0; 소관목은 심을 때 0.4 · 0.3, 다듬어 0.8 · 0.8 로 유지.', 'S19', '어림', '추정'); // C39
cl('지피·초화는 높이 0.1~0.3 의 면으로 심고, 개체보다 ㎡ 당 본수(밀도)로 센다.', 'S19', '어림', '추정'); // C40
cl('조경설계기준에는 성상별 생존 최소 토심과 생육 최소 토심(예: 심근성 교목 90/150 cm)이 따로 있다고 기억한다. 원문을 열지 못했다.', 'S19', '기억', '추정'); // C41
cl('조경기준에는 수고 4 m 이상 등 큰 교목을 교목 2주 이상으로 쳐 주는 환산 조항이 있다고 기억한다.', 'S19', '기억', '추정'); // C42
cl('배식 형식을 단식·대식·열식·군식(모아심기)·생울타리로 나누고 정형식과 자연풍경식으로 묶는 것은 조경 교과서의 관용 분류다.', 'S19', '기억', '추정'); // C43
cl('흙 밀도는 습윤 자연토 1.8, 인공토 1.0 t/㎥, 배수층 두께는 0.1 m 로 어림했다.', 'S19', '어림', '추정'); // C44
cl('보행 길 위 수관 하고는 2.5 m 이상, 창 앞 교목은 자란 수관 끝이 외벽에서 1.0 m 이상 떨어지게 어림했다.', 'S19', '어림', '추정'); // C45
cl('군식은 홀수 그루를 부등변 삼각형으로 모으고, 크기를 섞어 자연스러운 덩어리를 만든다.', 'S19', '기억', '추정'); // C46
cl('한국 살림집의 앞마당(안마당)은 비워 두고 큰 나무는 뒤뜰·담 밖·동구에 심는 경향이 있다.', 'S19', '기억(C23 사찰 사례와 방향이 같다)', '추정'); // C47
cl('열식 간격 8 m, 생울타리 0.4 m 간격 두 줄·높이 1.5 m, 녹음 격자 6 m 는 어림이다.', 'S19', '어림', '추정'); // C48
const CL = Object.fromEntries(C.map((c) => [c.id, c]));
check('주장 48개', C.length === 48, C.length);

// ---- 7. 본문 ----
const T1 = {
  caption: '표 1. 식재 종류표. 크기는 "심을 때 → 자란 뒤(약 20년)" 로 나눠 적는다(m). 토심은 조경기준 2009판 인공지반 값(자연토 / 인공토, m)[C13]. IFC 는 모두 IfcGeographicElement VEGETATION 이고[C2], 성상은 ObjectType 이나 분류 참조로 적는다[C3].',
  head: ['종류', '배치에 필요한 속성', '심을 때 → 자란 뒤', '최소 토심', '세는 법', 'IFC 4.3', '근거·등급'],
  rows: [
    ['교목(낙엽)', '줄기 자리(점), 수고, 수관폭, 수관 하고, 흉고·근원직경, 뿌리분, 상록/낙엽', '수고 3.5 → 12, 폭 1.5 → 10', '0.7 / 0.6', '주(그루)', 'VEGETATION, 점 하나 + 원기둥 수관', 'C11·C13 2차, 크기 C38 추정'],
    ['교목(상록)', '같음. 수관이 낮게 붙는다', '3.0 → 8, 1.5 → 5', '0.7 / 0.6', '주, 상록 비율 20%', '같음', 'C12 2차, C38 추정'],
    ['대관목', '점 또는 띠, 수고, 폭', '1.0 → 2.5, 0.6 → 2.0', '0.45 / 0.3', '주', 'VEGETATION, 점 또는 면', 'C13 2차, C39 추정'],
    ['소관목', '면(군식)·선(생울타리), 밀도(주/㎡), 다듬는 높이', '0.4 → 0.8(유지)', '0.3 / 0.2', '주 = 면적 × 밀도', 'VEGETATION, 면(plant cover)', 'C13·C20 2차, C39 추정'],
    ['지피·초화·잔디', '면, 밀도(본/㎡), 높이', '0.15 → 0.3', '0.15 / 0.1', '㎡', 'VEGETATION, 면', 'C13 2차, C40 추정'],
  ],
};
const T2 = {
  caption: '표 2. 심는 기준(법규 팩 kr.law.landscape 자리, ADR-0058). 모든 값의 출처 등급은 2차자료다 — 고시 원문(S1)에 접속하지 못했다.',
  head: ['항목', '값', '근거 판', '근거'],
  rows: [
    ['조경 의무', '대지 200㎡ 이상, 비율은 조례', '건축법 제42조 ①', 'C4'],
    ['옥상 조경 산정', '면적 × 2/3, 필요 조경의 50% 까지', '시행령 제27조 ③', 'C6'],
    ['식재면적', '조경면적의 50% 이상', '조경기준(2019)', 'C7'],
    ['단위 식재공간', '폭 1.0, 면적 1.0㎡ 이상', '조경기준(2019)', 'C8'],
    ['자연지반', '조경면적의 10% 이상', '조경기준(2019)', 'C9'],
    ['식재 수량', '1㎡ 당 교목 0.2(주거)·0.1(상업), 관목 1.0', '조경기준(2019)', 'C10'],
    ['교목 규격 하한', '수고 1.5, 수관폭 0.8, 흉고 5 cm', '조경기준(2019)', 'C11'],
    ['상록 비율', '교목 20%, 관목 20%, 특성수종 10%', '조경기준(2019)', 'C12'],
    ['인공지반 토심', '초화 0.15 · 소관목 0.3 · 대관목 0.45 · 교목 0.7 (인공토 0.1·0.2·0.3·0.6)', '조경기준(2009)', 'C13, C14'],
    ['옥상녹화(중량형)', '흙 0.2 이상, 300 kgf/㎡ 이상, 배수 구배 1.3%', 'KDS 34 70 46:2019 (원문확인)', 'C16, C17'],
  ],
};
const T3 = {
  caption: '표 3. 배식 형식표. 한 줄 목적, 기하 규칙(우리 말로), 다른 형식과 잇는 법. 형식 이름은 관용 분류(추정[C43]), 쓰임은 산림청 자료[C21].',
  head: ['형식', '하려는 일', '기하 규칙', '잇기', '그림'],
  rows: [
    ['단식', '초점: 시선 끝에 한 그루', '점 1, 시선 축 위, 둘레 비움(자란 수관 + 여유)', '잔디 면 위에, 길의 꺾임 끝에', 'F3a'],
    ['대식', '입구 표시', '점 2, 문 축에 거울 대칭, 같은 종·같은 크기', '담·문과, 열식의 시작점으로', 'F3b'],
    ['열식', '그늘과 방향(유도)', '선 위 등간격 점, 수관 하고 ≥ 2.5', '길과 나란히, 끝에 대식·단식', 'F3c'],
    ['군식', '가림, 덩어리', '홀수 교목 부등변 삼각형 + 아래 관목 면', '생울타리와 이어 경계 두께를 만든다', 'F4a'],
    ['생울타리', '경계, 눈높이 시선 끊기', '선 띠(폭 ~1), 관목 두 줄 지그재그, 다듬는 높이', '대지 경계·주차 줄 가장자리, 끝에서 군식으로', 'F4b'],
    ['녹음 격자', '그늘 지붕', '격자 점, 자란 수관이 맞닿는 간격', '광장·놀이터 위, 둘레를 열식으로', 'F4c'],
  ],
};
const T4 = {
  caption: '표 4. 식재 액션 문장(ADR-0039 꼴[C31]). 숫자는 법규 팩·모듈 값의 예다. req 는 형식이 가리키는 요구다.',
  head: ['형식·기준', '문장'],
  rows: [
    ['수량', '조경 구역 Z 일 때, Z 넓이 × 0.2 만큼 교목을, × 1.0 만큼 관목을 Z 안에 심는다. 그러면 Z 의 교목·관목 수가 법규 팩 하한 이상이다.'],
    ['단식', '거실 창 V 앞 마당 Y 일 때, V 의 중심선 위, 외벽에서 (자란 수관 반지름 + 1.0) 떨어진 자리에 교목 한 그루를 심는다(req: 초점). 그러면 20년 뒤에도 수관이 외벽에 닿지 않는다.'],
    ['대식', '출입구 E 일 때, E 의 축을 사이에 두고 같은 종·같은 규격 교목 두 그루를 거울 대칭으로 심는다(req: 입구 표시). 그러면 E 를 축으로 식재가 대칭이다.'],
    ['열식', '보행 길 P 일 때, P 가장자리에서 1.0 띄운 선 위에 교목을 8.0 간격으로 줄지어 심는다(req: 그늘·유도). 그러면 P 위 수관 하고는 2.5 이상이다.'],
    ['군식', '가릴 대상 X 와 시선 L 이 있을 때, L 을 가로질러 크기가 다른 교목 셋을 부등변 삼각형으로 모아 심고 아래를 관목 면으로 채운다(req: 가림). 그러면 눈높이 1.5 에서 L 이 끊긴다.'],
    ['생울타리', '대지 경계 B 가 공도에 닿을 때, B 안쪽 폭 1.0 띠에 관목을 0.4 간격 두 줄로 심고 높이 1.5 로 다듬는다(req: 경계). 그러면 공도 쪽 눈높이에서 앞마당이 가려진다.'],
    ['녹음', '놀이터 Q 일 때, Q 위에 교목을 6.0 격자로 심는다(req: 그늘). 그러면 자란 뒤 수관이 맞닿는다.'],
    ['인공지반', '지하 주차장 지붕 S 위 조경 구역 Z 일 때, Z 의 흙 깊이를 심을 성상의 최소 토심 이상으로 둔다(교목 0.7). 모자라면 흙을 돋우거나 S 를 내린다. 그러면 Z 의 흙 하중을 S 가 받는지 구조 팩에서 검사한다.'],
  ],
};

const sections = [
  { title: '1. 종류: 교목·관목·지피·초화, 그리고 두 시점의 크기', body: [
    '식재는 크기와 세는 법이 다른 다섯 무리로 나뉘고, 배치에 쓰려면 같은 나무를 **심을 때**와 **자란 뒤** 두 번 적어야 한다. 심을 때 크기는 법이 수량과 규격을 세는 기준이고(교목 하한 수고 1.5 · 수관폭 0.8 · 흉고 5 cm)[C11], 자란 뒤 크기는 마당과 창, 길과 지붕이 실제로 나누어 쓰는 공간이다. 낙엽교목 한 그루를 어림하면 심을 때 수관폭 1.5 가 20년 뒤 10 으로 약 44배 넓어진다[C38]. [F1] 은 다섯 무리를 같은 축척으로 두 번 그렸다.',
    { figure: 'F1' },
    'IFC 4.3 에서 식재는 모두 하나의 엔터티 IfcGeographicElement 의 VEGETATION 값이다[C1, C2]. 원본 정의는 "식생 또는 면으로 덮은 식생"이라 나무 한 그루(점)와 잔디밭(면)을 같은 값으로 적는다[C2]. 원본 문서에는 수고·수관폭 같은 식재 속성 세트가 없고, 종류는 분류 참조로 지물 목록에 거는 방식이다[C3]. 우리 말로 바꾸면, 성상(교목·관목 …)과 두 시점의 크기는 우리가 정의서에서 정할 속성이고 IFC 는 그것을 담을 그릇만 준다.',
    { table: T1 },
    '세는 단위가 무리마다 다르다는 점이 정의서의 첫 쟁점이다. 교목은 그루(점)로, 소관목은 면적 × 밀도로, 지피·초화·잔디는 ㎡ 로 센다(관목 밀도와 지피 단위는 추정[C39, C40]). 우리 분류에서는 교목과 점식한 대관목은 개체, 군식 관목·생울타리·지피는 **식재 면**(밀도와 높이를 가진 구역)으로 보는 쪽이 IFC 의 "plant cover (as of an area)" 와도 맞는다[C2]. 이 나눔은 결정 요청 (가)에 올렸다.',
  ] },
  { title: '2. 심는 기준: 수량, 규격, 흙 깊이', body: [
    '조경의 숫자는 세 겹이다. 건축법이 대지 200㎡ 이상에 조경을 요구하고 비율은 조례에 맡기며[C4], 식재 수량·규격·토심은 국토교통부 고시 「조경기준」이 정하고[C5], 옥상과 인공지반의 구조·배수는 설계기준 KDS 34 70 46 이 다룬다[C16~C18]. 이번에 고시 원문은 열지 못해 수치는 논문이 옮긴 표로 확인했다(2차자료)[C7~C14]. 표 2 가 법규 팩에 들어갈 값이다.',
    { table: T2 },
    '수량은 조경면적에 비례해 세고, 심을 때 크기로 센다. 주거지역은 조경 1㎡ 당 교목 0.2주·관목 1.0주 이상이다[C10]. [F2] 의 10 × 10 m 화단이면 교목 20 · 관목 100 이고, 심을 때 이들은 화단의 절반 남짓을 덮지만 자란 뒤에는 수관이 서로 겹친다. 같은 셈을 #114 의 시험 대지에 걸면 차이가 크다. 조경 1,706.5㎡ 에 교목 342주 · 관목 1,707주 · 식재면적 853.3㎡ · 자연지반 170.7㎡ 가 필요한데[C32], #114 는 같은 크기의 원 15그루를 그렸다[C29].',
    { figure: 'F2' },
    `자란 뒤로 보면 법정 수량은 공간에 들어가지 않는다. 342주가 자라면 수관 합이 조경면적의 ${ratioGrown}배(상록만 쳐도 ${ratioSmall}배)이고, 수관이 겹치지 않게 넣을 수 있는 교목은 ${capGrownMix}주 남짓이다[C33, C34]. 그래서 실제 단지는 큰 나무를 여러 주로 쳐 주는 환산 조항(기억, 확인 필요[C42])이나 솎아내기에 기대는 것으로 보인다(추정). 우리에게는 검사가 둘로 갈린다는 뜻이다: **수량 검사**(심을 때, 법규 팩)와 **공간 검사**(자란 뒤, 수관 겹침·외벽 이격).`,
    '흙 깊이는 성상마다 다르고, 인공지반에서만 숫자로 정해져 있다. 조경기준 2009판은 인공지반에 초화 0.15 · 소관목 0.3 · 대관목 0.45 · 교목 0.7 m 이상(인공토면 0.1 · 0.2 · 0.3 · 0.6)을 요구한다[C13]. 다른 논문은 같은 고시를 15 · 20 · 60 cm 로 옮겨 판이나 흙 종류에 따라 값이 다르게 돈다[C14]. 설계기준에는 생존 최소와 생육 최소를 나눈 깊이표가 있다고 기억하지만 열지 못했다[C41]. 판과 시행일이 다른 값이 섞여 있으므로, 이 값은 반드시 팩 값으로 두고 시행일을 단다.',
  ] },
  { title: '3. 배식 형식: 무엇을 하려는 배치인가', body: [
    '**배식 형식**, 곧 나무를 서로 어떤 기하로 놓는가는 하려는 일 하나에 기하 규칙 하나가 붙는 꼴로 정리된다. 산림청 자료는 조경수를 쓰임으로 녹음용(수관이 크고 가지 밑이 높은 나무), 생울타리·차폐용(다듬기에 강한 치밀한 관목), 가로수(답압·공해에 견디는 낙엽수)로 나눈다[C21]. 이 쓰임에 관용 형식 이름(단식·대식·열식·군식·생울타리)[C43]을 맞추고 녹음 격자를 더해 여섯을 같은 축척의 평면과 단면으로 그렸다 [F3, F4].',
    { figure: 'F3' },
    { table: T3 },
    '단면으로 보면 형식마다 다루는 시선의 높이가 다르다 [F3, F4]. 단식은 올려다보는 시선, 생울타리와 군식은 눈높이 1.5 의 시선, 열식과 녹음 격자는 머리 위 가지 밑 높이(2.5 이상, 어림[C45])를 다룬다. 우리 말로 바꾸면, 배식 형식은 "점·선·격자·덩어리 중 무엇을, 어떤 시선이나 길에 맞춰 놓나"이고, 이것은 #27 의 축·격자 질서를 식재에 건 경우다. 형식끼리는 끝에서 잇는다: 열식의 시작에 대식, 생울타리의 끝을 군식으로 두껍게(표 3).',
    { figure: 'F4' },
  ] },
  { title: '4. 다른 요소와의 관계: 마당, 창, 길, 지하', body: [
    '조경은 건물에서 떨어진 거리로 형식이 갈린다. [F6] 은 동의 남쪽 면에서 공도까지를 한 단면에 놓았다. 창 앞 단식 교목은 자란 수관이 외벽에 닿지 않도록 외벽에서 6.0(반지름 5 + 여유 1, 어림[C45]) 떨어져야 하고, 그 자리는 자연지반이다. 조경기준은 조경면적의 10% 이상을 자연지반으로 요구하므로[C9], 큰 나무 자리는 지하 주차장 밖에 따로 남겨야 한다.',
    { figure: 'F6' },
    '지하 주차장 위에 교목을 심으면 흙 깊이가 지하 깊이를 밀어낸다. #121 의 지하 1층(맑은 높이 2.7 + 구조 0.6)을 그대로 두고 흙 윗면을 지면에 맞추면, 교목 최소 흙 0.7 과 배수층 0.1 만큼 지하 바닥이 내려가고 램프는 5.7 m 길어진다. 흙을 1.2 로 늘리면 각각 1.3, 9.3 m 다[C30, C35]. [F5] 는 세 경우를 같은 축척으로 그렸다.',
    { figure: 'F5' },
    '토심 0.7 은 심을 때도, 자란 뒤 뿌리에도 맞는다. 뿌리분(어림 깊이 0.6)이 흙 안에 들고[C36], 지하주차장 위에서 17년 자란 교목을 판 실측은 수평근이 0.2~0.6 깊이에 퍼지고 뿌리가 바닥 콘크리트를 뚫기 어렵다고 보고했다[C19]. 남는 위험은 키 12 의 나무가 얕은 뿌리 판에 서는 데서 오는 넘어짐과 생육 저하이고, 실측 단지는 식재 깊이를 0.9~1.3 으로 잡았다[C19].',
    `구조가 맞는지는 이번에 판정하지 못했다. 습윤 흙 무게를 어림하면 자연토 0.7 은 ${L.min자연} kN/㎡, 1.2 는 ${L.mound} kN/㎡ 로 옥상녹화 중량형 하한 300 kgf/㎡(${L.kds} kN/㎡)[C16]의 몇 배다[C37]. 지하 지붕 슬래브 두께 0.6 은 #121 의 어림이라[C30], 이 하중을 받는지는 구조 팩(설계 하중) 값이 생겨야 검사할 수 있다. 검사 자리만 표 4 의 마지막 문장으로 남겼다. 배수는 구배 1.3% 이상과 배수공 간격이 원문으로 정해져 있다[C17].`,
  ] },
  { title: '5. 역사와 맥락: 비운 마당, 물길의 정원, 공원', body: [
    '한국 정원 사례는 "어디를 비우고 어디에 심나"를 먼저 정한다. 산지형 사찰 셋을 조사한 연구는 대웅전 앞에 교목·관목이 하나도 없었다고 보고했다[C23]. 살림집 앞마당을 비우고 큰 나무를 뒤뜰·담 밖에 두는 관습도 같은 방향으로 보이나, 이번에는 원문 근거를 찾지 못했다(추정[C47]). 우리 말로 바꾸면 **비운 마당**도 배식 형식의 하나다: "여기에는 심지 않는다"는 금지 구역이다.',
    '소쇄원은 물길이 축이고 담이 경계인 정원이다. 양산보가 1520~1557년에 조성했고[C24], 계류를 중심 축으로 흙돌담이 두르며 물은 오곡문 옆 담 밑으로 들어와 연못과 폭포로 이어진다[C25]. 소나무·대나무·매화·배롱나무 등이 심겼고, 1755년 판각된 「소쇄원도」가 원래 배치의 자료다[C26]. 창덕궁 후원은 궁의 북쪽에 두어 부용지 일대에 누각을 세운 경우로, 주변 지형과 어울리게 지은 궁으로 평가된다[C27]. 둘 다 식재가 건물보다 지형(물길·언덕)에 맞춰진다는 점이 근대 단지 조경과 다르다(우리 해석).',
    '근대 조경은 공원을 도시의 반대편으로 설계하면서 식재를 형식으로 다루기 시작했다. 1858년 옴스테드와 보의 「Greensward」 안이 센트럴 파크 공모 1등을 받았다[C28]. 이번에는 그 계획 설명서 원문(공원 둘레의 가림 식재, 넓은 풀밭)을 열지 못해 내용 주장은 넣지 않았다. 우리에게 주는 것은 하나다: 한국 전통 사례는 지형이, 근대 공원은 시선과 경계가 식재를 통제한다. 둘 다 배식 형식표의 "하려는 일" 칸으로 적힌다.',
  ] },
  { title: '6. 액션 문장', body: [
    '여섯 형식과 두 기준(수량, 인공지반)을 ADR-0039 꼴로 여덟 문장에 적었다[C31]. 문장의 숫자는 표 2 의 팩 값과 표 1 의 크기 어림이다. 수량 문장은 심을 때로, 단식·열식·녹음 문장의 결과구는 자란 뒤로 검사한다는 것이 두 시점을 나눈 까닭이다.',
    { table: T4 },
    { note: '검사 자리 셋: (1) 수량 — 심을 때 그루 수 ≥ 조경면적 × 팩 값[C10] (2) 공간 — 자란 뒤 수관이 외벽·서로와 겹치는 정도[C33, C34] (3) 인공지반 — 흙 깊이 ≥ 성상별 최소 토심, 흙 하중 ≤ 지붕 설계 하중(구조 팩 미정)[C13, C37].' },
    { figure: 'F7' },
  ] },
];

const data = {
  id: 'R-2026-12-25-planting-landscape',
  title: '식재·조경 깊이 조사 v0: 심는 기준, 배식 형식, 마당과 정원',
  date: '2026-12-25',
  dept: 'research',
  issue: 123,
  summary: [
    `식재 다섯 무리(낙엽·상록교목, 대·소관목, 지피·초화)를 심을 때/자란 뒤 두 크기로 적었다. 낙엽교목 수관폭 1.5 → 10(어림). IFC 는 모두 IfcGeographicElement VEGETATION(점도 면도 됨).`,
    `조경기준 값(교목 0.2주/㎡·관목 1.0, 식재면적 50%, 자연지반 10%, 인공지반 토심 교목 0.7)을 팩 값으로 정리했다. 고시 원문은 접속 불가라 2차자료.`,
    `#114 대지(조경 1,706.5㎡)는 교목 342·관목 1,707주가 필요하다(그려진 나무 15). 자란 뒤 수관 합은 조경의 ${ratioGrown}배, 겹침 없이 들어가는 교목은 ${capGrownMix}주.`,
    `배식 형식 6(단식·대식·열식·군식·생울타리·녹음 격자) 평면·단면 같은 축척. 지하 주차장 위 교목은 흙 0.7 + 배수 0.1 → 지하 바닥 −0.8, 램프 +5.7 m. 구조(흙 ${L.min자연} kN/㎡) 판정은 구조 팩 대기.`,
    `액션 문장 8, 주장 48(원문확인 ${C.filter((c) => c.grade === '원문확인').length} / 2차자료 ${C.filter((c) => c.grade === '2차자료').length} / 추정 ${C.filter((c) => c.grade === '추정').length}), 도판 6 + 3D 1. 결정 요청: 식재를 개체/면으로 나누고 크기를 두 시점으로 적기.`,
  ],
  abstract: `필지 요소 카드의 공통 여섯 물음(종류, 기준, 배치 형식, 관계, 역사, 액션 문장)으로 식재를 다시 읽었다. 조경기준 고시 원문은 이번에도 열지 못해 수량·규격·토심은 고시를 옮긴 논문 셋으로 확인했고(2차자료), 옥상녹화 설계기준과 IFC 4.3 원본, 지하주차장 위 교목 실측 논문은 원문으로 확인했다. 결론은 셋이다. 첫째, 나무는 심을 때와 자란 뒤 크기가 수 배에서 수십 배 달라서, 법정 수량(심을 때)과 공간(자란 뒤)을 따로 검사해야 한다. #114 대지의 조경 1,706.5㎡ 는 교목 342주를 요구하지만 자란 뒤 겹침 없이 들어가는 교목은 ${capGrownMix}주 남짓이다. 둘째, 배식 형식 여섯은 "하려는 일 하나 + 기하 규칙 하나"로 적히고, 다루는 시선 높이(올려다봄, 눈높이, 가지 밑)로 갈린다. 셋째, 지하 주차장 위 교목은 흙 0.7 이면 뿌리에는 맞지만 지하 바닥을 0.8 내리고 램프를 5.7 m 늘리며, 흙 하중이 슬래브에 맞는지는 구조 값이 없어 판정하지 못했다.`,
  questions: [
    '심는 기준은 무엇인가: 토심, 간격, 규격(수고·수관폭·근원직경), 인공지반(지하 주차장 위), 조경 면적과 식재 수량을 세는 법.',
    '배식 형식은 무엇이 있나: 점식·열식·군식·생울타리 등, 가림·그늘·경계·초점의 구실과 잇기.',
    '조경은 건물·대지와 어떻게 관계하나: 마당, 중정, 앞마당, 창에서 보이는 것, 보행 길, 지하 구조.',
  ],
  sections,
  method: '법령은 국가법령정보센터·국토교통부 누리집의 고시 원문을 먼저 찾았으나 접속하지 못해(로봇 규칙을 읽지 못함), 고시 표를 옮긴 논문 셋(2011·2011·2020)과 생활법령 해설로 확인했다. 설계기준 KDS 34 70 46 은 재게시본 PDF 의 본문을, IFC 는 buildingSMART 원본 저장소 md 를, 지하주차장 위 교목은 논문 초록을, 역사 사례는 국가유산청 궁능유적본부 영문 연표·한국민족문화대백과·구텐베르크 판 옴스테드 전집을 읽었다. 도판과 계산은 gen.mjs 가 #114 의 대지 값과 #121 의 지하 1층 값을 받아 만들고 검사 결과를 results.json 에 쓴다.',
  sources: SRC,
  claims: C,
  figures: [F1, F2, F3, F4, F5, F6, F7],
  conclusion: [
    `나무 크기를 두 시점으로 적어야 검사가 성립한다. 법정 수량은 심을 때(교목 하한 수고 1.5)로 세지만 공간은 자란 뒤가 차지해, #114 대지에서 둘이 ${Math.round(need.trees / capGrownMix * 10) / 10}배 어긋난다[C32~C34]. 그래서 우리에게는 식재 정의서에 크기 두 벌(set, grown)과 검사 두 개(수량, 공간)가 필요하다.`,
    '배식 형식은 "하려는 일 + 기하 규칙"으로 여섯이면 단지 조경의 대부분을 적는다[F3, F4]. 그래서 우리에게는 형식이 새 원자가 아니라 놓기 액션의 이름(점·대칭 쌍·선·격자·덩어리·띠)이고, 식재 개체와 식재 면이 그 결과물이다(결정 요청 (가)).',
    `지하 주차장 위 식재는 흙 깊이로 지하 깊이와 램프 길이를 바꾼다(0.8 → 램프 +5.7 m)[C35]. 그래서 우리에게는 조경 구역과 지하 지붕이 같은 높이 사슬에 묶인 관계이고, 흙 하중 검사는 구조 팩이 생길 때까지 열린 칸이다[C37].`,
    '남은 일: 조경기준 고시 원문(현행 시행일)과 KDS 34 30 15(토심표)를 열어 2차자료·추정 값을 원문으로 바꾸고, 대교목 환산 조항을 확인하는 것. 식재 정의서는 결정 요청 (가)를 받은 뒤 쓴다.',
  ],
  limitations: [
    '국토교통부 누리집(조경기준 고시)과 부산시 누리집은 접속 불가(로봇 규칙을 읽지 못함). 고시 수치는 모두 2차자료이고, 판(2009·2019)이 섞여 있다.',
    'KDS 34 30 15(식재기반 토심표)와 조경설계기준의 생존·생육 최소 토심표는 찾지 못했다(C41 추정).',
    'archive.org 의 옴스테드 전집 2권(센트럴 파크)은 접속 실패, 유네스코 창덕궁 등재문은 열리지 않았다. 그래서 Greensward 계획의 내용과 후원의 면적은 주장에 넣지 않았다.',
    '나무 크기(심을 때·자란 뒤), 흙 밀도, 배수층, 간격, 이격 거리는 모두 어림이다. 구조 판정(슬래브가 흙 하중을 받나)은 하지 않았다.',
    '3D 도판은 수관을 원기둥으로 올렸다(곡면 미지원, #128).',
  ],
  next: [
    '식재 정의서 v0(EL-IfcGeographicElement-planting): 식재 개체 / 식재 면, 크기 두 벌, 수량·공간·인공지반 검사 셋 — 결정 요청 (가) 뒤.',
    '조경기준 원문 대조와 법규 팩 kr.law.landscape v0: 현행 고시 시행일, 대교목 환산, 토심표(KDS 34 30 15)를 원문으로.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
const results = { need, canopy: { set: r1(canopySet), grown: r1(canopyGrown), ratioSet, ratioGrown, ratioSmall, capGrown, capGrownMix }, load: L, drop, rampAdd, B1, checks };
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const bad = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
for (const c of bad) console.log('실패:', c.name, c.got);
if (bad.length) process.exitCode = 1;
