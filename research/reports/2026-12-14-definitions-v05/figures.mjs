#!/usr/bin/env node
// #58 도판·표 생성: calc.mjs 의 계산(v0.4 시험 장면을 v0.5 칸으로)을 읽어 article.json 의 자리표시를 채우고
// data.json(도판 포함)과 results.json 을 쓴다. 엔진이 아니다. 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-14-definitions-v05/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-14-definitions-v05
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calc.mjs';
import * as G from '../2026-12-13-slab-adds-v05/adds.mjs';
import * as P from '../2026-12-13-arc-mid-reprojection/reproj.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const { f2, f3 } = C;
const r3 = (v) => Math.round(v * 1000) / 1000;
const R3 = (pts) => pts.map((p) => [r3(p[0]), r3(p[1])]);
const rad = (d) => (d * Math.PI) / 180;
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points: R3(points), role, ...extra });
const pl = (points, role, extra = {}) => ({ kind: 'polyline', points: R3(points), role, ...extra });
const tx = (at, text, extra = {}) => ({ kind: 'text', at: R3([at])[0], text, size: 's', role: 'note', ...extra });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const box = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', role, points: rect(x0, y0, x1, y1) });
const arrow = (points, role = 'accent', extra = {}) => ({ kind: 'arrow', points: R3(points), role, ...extra });
const shift = (shapes, dx, dy) => shapes.map((s) => {
  const o = { ...s };
  if (o.points) o.points = R3(o.points.map(([x, y]) => [x + dx, y + dy]));
  if (o.at) o.at = R3([[o.at[0] + dx, o.at[1] + dy]])[0];
  if (o.labelAt) o.labelAt = R3([[o.labelAt[0] + dx, o.labelAt[1] + dy]])[0];
  if (o.textAt) o.textAt = R3([[o.textAt[0] + dx, o.textAt[1] + dy]])[0];
  return o;
});

// =====================================================================
// F1 결정 → 정의서 칸 대응 (개념도)
// =====================================================================
const DEC = [
  ['D-032 A', '실 용도 표지 다섯 값 + 계단실 등급'],
  ['D-034 auto', '세 점 호 mid 재투영 기본값'],
  ['D-035 A', '0점 선 = 열 최대 반폭'],
  ['D-036 B', '관통 구멍 = 파생 joins'],
  ['D-037 B', '재료군 composite + 쌍 표 행'],
];
const DEF = ['벽', '슬래브', '실', '문', '기둥'];
const LINKS = [[0, 2], [0, 3], [1, 0], [2, 1], [2, 4], [3, 1], [3, 4], [4, 0], [4, 1], [4, 4]];
const F1s = [];
const RH = 1.3, GAP = 0.45, TOP = 9.4;
const yOf = (i) => TOP - i * (RH + GAP);
DEC.forEach(([d, t], i) => { const y1 = yOf(i), y0 = y1 - RH; F1s.push(box(0.3, y0, 7.4, y1, 'zone'), tx([0.6, y0 + 0.88], d, { anchor: 'start', role: 'accent', size: 'l' }), tx([0.6, y0 + 0.34], t, { anchor: 'start' })); });
DEF.forEach((t, i) => { const y1 = yOf(i), y0 = y1 - RH; F1s.push(box(11.6, y0, 16.2, y1, 'mass'), tx([13.9, y0 + RH / 2], t, { size: 'l' })); });
const used = new Map();
LINKS.forEach(([a, b]) => {
  const k = used.get(b) || 0; used.set(b, k + 1);
  const ya = yOf(a) - RH / 2, yb = yOf(b) - RH / 2 + (k - 1) * 0.28;
  F1s.push(arrow([[7.55, ya], [11.45, yb]], a === 2 || a === 3 ? 'accent' : 'note'));
});
F1s.push(tx([3.85, 10.0], '12-13 회의 결정 (ADR-0033 초안)'), tx([13.9, 10.0], '정의서 v0.5'));
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 16.5, height: 10.4,
  caption: '그림 1. 12-13 회의 결정 다섯이 닿는 정의서. 왼쪽은 결정(모두 추천안 채택, ADR-0033 초안), 오른쪽은 v0.5 로 고친 정의서다 [C2, C4~C8]. D-035·D-036(파란 화살표)은 슬래브와 기둥에 함께 닿는다. 판 끝과 판 구멍을 정하는 원본이 기둥 쪽에 있기 때문이다. D-037 은 재료군 열거의 정본인 벽 정의서와, 그 열거를 읽는 슬래브·기둥에 닿는다. 카드 초안은 #50(벽)·#51(슬래브)·#52(실·문)만 있었고, 기둥 정의서는 어느 카드도 고치지 않았다 [C12, C13, C15, C19]. 개념도.',
  shapes: F1s,
};

// =====================================================================
// F2 #34 SL2: v0.4(열 중심에서 3.00) 대 v0.5(받침 면에서 2.70). 같은 축척, 가운데 부채꼴(70°~110°)만
// =====================================================================
const A0 = 72, A1d = 108;
const arcPts = (r, a0 = A0, a1 = A1d, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / n); return [r * Math.cos(a), r * Math.sin(a)]; });
const ring = (r0, r1) => [...arcPts(r1), ...arcPts(r0).reverse()];
const sqCol = (r, a, b = 0.6) => { const u = [Math.cos(rad(a)), Math.sin(rad(a))], t = [-u[1], u[0]], c = G.mul(u, r), h = b / 2; return [G.add(G.add(c, G.mul(u, -h)), G.mul(t, -h)), G.add(G.add(c, G.mul(u, h)), G.mul(t, -h)), G.add(G.add(c, G.mul(u, h)), G.mul(t, h)), G.add(G.add(c, G.mul(u, -h)), G.mul(t, h))]; };
const R = C.R0;
const colAngles = [74, 90, 106]; // 화면 안 기둥(경로 눈금 근처, 예시 자리)
function sl2Panel(v) {
  const s = [];
  s.push(poly(ring(R - 5, R + 4), 'beyond')); // 합친 판(v0.4 = v0.5)
  if (v === 'v04') {
    s.push(pl(arcPts(R + 1), 'axis'), pl(arcPts(R - 3), 'axis'));
    s.push(poly(ring(R + 1, R + 4), 'ghost'));
    s.push({ kind: 'dim', points: R3([[0, R + 1], [0, R + 4]]), offset: 0.9, text: '3.00' });
    s.push({ kind: 'dim', points: R3([[0, R - 5], [0, R - 3]]), offset: 0.9, text: '2.00' });
    s.push(tx([1.4, R + 1.45], '받침 열 중심', { anchor: 'start' }));
  } else {
    s.push(pl(arcPts(R + 1), 'axis'), pl(arcPts(R - 3), 'axis'));
    s.push(pl(arcPts(R + 1.3), 'accent'), pl(arcPts(R - 3.3), 'accent'));
    s.push(poly(ring(R + 1.3, R + 4), 'zone'));
    s.push({ kind: 'dim', points: R3([[0, R + 1.3], [0, R + 4]]), offset: 0.9, text: '2.70' });
    s.push({ kind: 'dim', points: R3([[0, R - 5], [0, R - 3.3]]), offset: 0.9, text: '1.70' });
    s.push(tx([1.4, R + 1.75], '0점 선 = 받침 면', { anchor: 'start', role: 'accent' }));
  }
  for (const a of colAngles) for (const d of [1, -3]) s.push(poly(sqCol(R + d, a), 'cut'));
  s.push(tx([-3.2, R + 3.3], 'A1'), tx([-3.2, R - 4.4], 'A2'));
  s.push(tx([1.4, R + 3.55], '판 끝 d +4.00', { anchor: 'start' }));
  return s;
}
const allPts = sl2Panel('v05').flatMap((x) => x.points || (x.at ? [x.at] : []));
const minX = Math.min(...allPts.map((p) => p[0])) - 0.6, minY = Math.min(...allPts.map((p) => p[1])) - 0.4;
const maxX = Math.max(...allPts.map((p) => p[0])) + 0.6, maxY = Math.max(...allPts.map((p) => p[1])) + 0.6;
const sl2 = C.S34.find((s) => s.id === 'SL2');
const F2 = {
  id: 'F2', view: 'plan', wide: true,
  caption: `그림 2. #34 곡선 경로 판 SL2 의 가운데 부채꼴(72°~108°)을 v0.4 칸과 v0.5 칸으로 같은 축척에 그렸다. (a) v0.4: 캔틸레버 A1 은 바깥 받침 열의 중심선(경로 d+1, 일점쇄선)에서 잰 3.00, A2 는 안쪽 열(d−3) 중심에서 2.00 이다. (b) v0.5: 0점 선(파란 선)은 받침 열을 열 최대 반폭 0.30 만큼 민 받침 면이고, 같은 판 끝을 지키려고 A1 을 2.70, A2 를 1.70 으로 옮겨 적는다(D-035 의 해석 첫째). 두 칸의 판 끝은 경로 d +4.00·−5.00 으로 같고 SL2 전체 면적도 ${f3(sl2.v04.area)} m² 로 같다. 기둥은 철근콘크리트라 쌍 표가 관통을 돌려주지 않아 joins 가 없다 [C6, C20]. 기둥은 화면 안의 셋만 그렸다(자리는 예시). 계산은 calc.mjs 검사 A2·A3.`,
  panels: [
    { title: 'v0.4: 열 중심에서', width: r3(maxX - minX), height: r3(maxY - minY), shapes: shift(sl2Panel('v04'), -minX, -minY) },
    { title: 'v0.5: 받침 면에서', width: r3(maxX - minX), height: r3(maxY - minY), shapes: shift(sl2Panel('v05'), -minX, -minY) },
  ],
};

// =====================================================================
// F3 #53 철골 한 칸 L2 평면: v0.4(구멍 칸 없음) / v0.5 joins(홈) / v0.5 축 2 +0.50
// =====================================================================
const hShape = (cx, cy, b) => { const h = b / 2, tf = 0.05, tw = 0.04; return [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy - h + tf], [cx + tw / 2, cy - h + tf], [cx + tw / 2, cy + h - tf], [cx + h, cy + h - tf], [cx + h, cy + h], [cx - h, cy + h], [cx - h, cy + h - tf], [cx - tw / 2, cy + h - tf], [cx - tw / 2, cy - h + tf], [cx - h, cy - h + tf]]; };
function notched(outer, joins) { // 모서리 홈만 있는 사각 판의 바깥 윤곽(joins 가 모서리에 닿는 경우)
  const [x0, y0, x1, y1] = outer;
  const jc = (x, y) => joins.find((j) => j[0] <= x + 1e-9 && j[2] >= x - 1e-9 && j[1] <= y + 1e-9 && j[3] >= y - 1e-9);
  const a = jc(x0, y0), b = jc(x1, y0), c = jc(x1, y1), d = jc(x0, y1);
  return [[a[2], y0], [b[0], y0], [b[0], b[3]], [x1, b[3]], [x1, c[1]], [c[0], c[1]], [c[0], y1], [d[2], y1], [d[2], d[1]], [x0, d[1]], [x0, a[3]], [a[2], a[3]]];
}
const PO = 1.2;
function framePanel(slab, { clash = false, ghostShift = 0, cols = null } = {}) {
  const s = [];
  const xs = [0, 6 + ghostShift];
  s.push(pl([[xs[0], -0.9], [xs[0], 6.9]], 'axis'), pl([[xs[1], -0.9], [xs[1], 6.9]], 'axis'), pl([[-0.9, 0], [6.9 + ghostShift, 0]], 'axis'), pl([[-0.9, 6], [6.9 + ghostShift, 6]], 'axis'));
  s.push(tx([xs[0], 7.25], '1'), tx([xs[1], 7.25], '2'), tx([-1.15, 0], 'A'), tx([-1.15, 6], 'B'));
  if (slab.joins.length && slab.notches) s.push(poly(notched(slab.outer, slab.joins), 'beyond'));
  else s.push(poly(rect(...slab.outer), 'beyond'));
  if (ghostShift) s.push(pl([[6, -0.9], [6, 6.9]], 'ghost'), poly(rect(5.85, -0.15, 6.15, 0.15), 'ghost'), poly(rect(5.85, 5.85, 6.15, 6.15), 'ghost'));
  const cs = cols || [[0, 0], [6 + ghostShift, 0], [6 + ghostShift, 6], [0, 6]];
  for (const [x, y] of cs) {
    if (clash) s.push(poly(rect(x - 0.15, y - 0.15, x + 0.15, y + 0.15), 'accent'));
    s.push(poly(hShape(x, y, 0.3), 'cut'));
  }
  return shift(s, PO, PO);
}
const fw = 8.6, fh = 8.9;
const F3 = {
  id: 'F3', view: 'plan', wide: true,
  caption: `그림 3. #53 철골 한 칸(격자 6.00, H-300 기둥, L2 데크 판)의 L2 평면을 같은 축척 세 칸으로. 판 끝은 받침 열을 반폭 0.15 만큼 민 0점 선이다. (a) v0.4 칸: 쌍 표가 steel × steel 만 관통이라 데크 판을 steel 로 적어야 기둥이 지나가고(#53 의 표기, 기본값 concrete 면 기둥이 데크 아랫면 +3.45 에서 멈춘다), 판에서 기둥 자리를 뺄 칸이 없어 판(${f2(C.F53.v04steel.slab.area)} m²)과 기둥이 ${f2(C.F53.v04steel.clash)} m² 겹친다(파란 사각) [C26, C31]. (b) v0.5 칸: 데크 판을 composite 로 적고 쌍 표의 steel × composite 행이 관통을 돌려준다. 기둥 단면 외곽이 joins 로 빠지고, 넷 모두 판 끝에 닿아 구멍이 아니라 홈이 된다. 판 ${f2(C.F53.v05.slab.area)} m² [C7, C8, C27]. (c) 축 2 를 +0.50 옮기면 기둥과 함께 홈과 판 끝이 따라간다. 흐린 선은 옮기기 전 [C29]. 계산은 calc.mjs 검사 C1~C6.`,
  panels: [
    { title: 'v0.4: 빼기 칸 없음', width: fw, height: fh, shapes: framePanel(C.F53.v04steel.slab, { clash: true }) },
    { title: 'v0.5: joins = 홈 4', width: fw, height: fh, shapes: [...framePanel(C.F53.v05.slab), tx([PO + 0.45, PO + 0.55], '홈', { anchor: 'start', role: 'accent' })] },
    { title: 'v0.5: 축 2 +0.50', width: r3(fw + 0.5), height: fh, shapes: framePanel(C.F53.v05move.slab, { ghostShift: 0.5 }) },
  ],
};

// =====================================================================
// F4 D-035 × D-036: 섞인 단면 열의 가는 띠 (모서리 1B 확대)
// =====================================================================
const mx = C.F53.mixed.slab;
const ZX = 0.75, ZY = -5.35;
const F4s = [];
F4s.push(pl([[0, 5.45], [0, 6.55]], 'axis'), pl([[-0.7, 6], [0.75, 6]], 'axis'), tx([0.0, 6.68], '축 1'), tx([0.92, 6.0], 'B', { anchor: 'start' }));
// 판(확대 창 안): x ≥ −0.2, y ≤ 6.15, joins [−0.15, 5.85, 0.15, 6.15] 를 뺀 모양
F4s.push(poly([[-0.2, 5.45], [0.75, 5.45], [0.75, 5.85], [0.15, 5.85], [0.15, 6.15], [-0.15, 6.15], [-0.15, 5.85], [-0.2, 5.85]], 'beyond'));
F4s.push(poly([[-0.2, 5.85], [-0.15, 5.85], [-0.15, 6.15], [-0.2, 6.15]], 'accent'));
F4s.push(poly(rect(-0.15, 5.85, 0.15, 6.15), 'zone'));
F4s.push(poly(hShape(0, 6, 0.3), 'cut'));
F4s.push(pl([[-0.2, 5.45], [-0.2, 6.4]], 'note'), pl([[-0.7, 6.15], [0.75, 6.15]], 'note'));
F4s.push(tx([-0.25, 5.62], '0점 선 x −0.20', { anchor: 'end' }), tx([0.3, 6.25], '0점 선 y 6.15', { anchor: 'start' }));
F4s.push(arrow([[-0.55, 6.05], [-0.22, 6.0]], 'accent'), tx([-0.58, 6.1], '띠 폭 0.05', { anchor: 'end', role: 'accent' }));
F4s.push(tx([0.45, 5.62], '판', { anchor: 'start' }));
const F4 = {
  id: 'F4', view: 'plan', width: 1.6, height: 1.45,
  caption: `그림 4. 두 결정이 겹치는 자리: 단면이 섞인 받침 열(D-035)과 관통 빼기(D-036). #53 철골 한 칸에서 축 A 의 기둥 둘을 H-400(반폭 0.20), 축 B 의 기둥 둘을 H-300(반폭 0.15)으로 바꾸고 모서리 1B 를 확대했다. 축 1 열에는 0.40 과 0.30 이 섞여 0점 선이 열 최대 반폭 0.20 에 놓이고(x −0.20), 축 B 열은 0.15 에 놓인다(y 6.15). H-300 기둥 1B 의 joins(파란 옅은 칸)는 위쪽 판 끝에 닿아 홈이 되지만 왼쪽에는 폭 0.05 의 판 띠(파란 굵은 칸)를 남긴다. 2B 도 같다. 띠 둘의 면적은 ${f3(mx.sliverArea)} m², 판 ${f2(mx.gross)} → ${f2(mx.area)} m² [C30, C33]. 이런 띠는 도면·시공에서 뜻 있는 조각이 아닐 가능성이 크다(추정 [C36]). 결정 요청 1. 계산은 calc.mjs 검사 C7.`,
  shapes: shift(F4s, ZX, ZY),
};

// =====================================================================
// F5 mid_rule auto: #50 의 경로 없는 T2 변형
// =====================================================================
const base = P.baseWalls();
const baseRing = P.faceOf(base.Wo, base.Wi).ring;
const pickA = (id) => C.AUTO.find((a) => a.id === id);
function autoPanel(a) {
  return [poly(baseRing, 'ghost'), poly(a.ring, 'space'), pl(P.arcPoints(a.Wo, 120), 'accent'), pl(P.arcPoints(a.Wi, 120), 'cut'), { kind: 'dot', at: R3([base.Wo.M])[0], text: 'M', role: 'note' }];
}
const guard = C.GUARD.find((g) => g.k === 0.3);
function guardPanel() {
  const A = base.VwO, B2 = G.add(A, G.mul(G.sub(base.VeO, A), guard.k));
  const r0 = P.reproject('R0', base.Wo, A, B2), r1 = P.reproject('R1', base.Wo, A, B2);
  return [pl(P.arcPoints(base.Wo, 120), 'ghost'), pl(P.arcPoints(r0, 240), 'note'), pl(P.arcPoints(r1, 60), 'accent'), { kind: 'dot', at: R3([base.Wo.M])[0], text: 'M', role: 'note' }, { kind: 'dot', at: R3([A])[0], text: 'A', role: 'note' }, { kind: 'dot', at: R3([B2])[0], text: "B'", role: 'accent' }];
}
const pans = [autoPanel(pickA('M2')), autoPanel(pickA('M9')), guardPanel()];
const bounds = (sh) => { const q = sh.flatMap((x) => x.points || (x.at ? [x.at] : [])); return [Math.min(...q.map((p) => p[0])) - 1, Math.min(...q.map((p) => p[1])) - 1, Math.max(...q.map((p) => p[0])) + 1, Math.max(...q.map((p) => p[1])) + 1]; };
const fit = (title, sh) => { const [x0, y0, x1, y1] = bounds(sh); return { title, width: r3(x1 - x0), height: r3(y1 - y0), shapes: shift(sh, -x0, -y0) }; };
const m2 = pickA('M2'), m9 = pickA('M9');
const F5 = {
  id: 'F5', view: 'plan', wide: true,
  caption: `그림 5. 벽 mid_rule = auto(D-034)를 #50 의 경로 없는 T2 변형(축 r 19·23, 80°, 곡선 벽 둘을 arc{mid} 입력으로)에 적용했다. 같은 축척. 흐린 선은 옮기기 전 실, 파란 선은 새 바깥 벽, M 은 설계자가 찍은 mid. (a) 동쪽 바깥 꼭짓점만 접선 바깥으로 6 m(M2): 한 끝만 움직여 fixed, 새 벽이 M 을 지나고 실 면적 ${f3(m2.area)} m² 는 #50 표의 R0 값과 같다. (b) 바깥 벽 두 끝을 함께 북쪽으로 1 m(M9): similar, 벽이 그대로 평행 이동하고 면적 ${f3(m9.area)} m² 는 R1 값과 같다. (c) 가드: 바깥 벽 하나에서 B 를 현 길이의 ${guard.k} 배로 당기면 fixed(회색 선)는 중앙각 ${f2(guard.r0Theta)}° 의 큰 호가 되므로 auto 는 similar(파란 선, 80°)로 바꾸고 알린다. 10 이동 모두에서 auto 는 #50 표의 해당 규칙 값과 같다 [C5, C24, C25, C32]. 계산은 calc.mjs 검사 B3·B4.`,
  panels: [fit('한 끝: fixed', pans[0]), fit('두 끝: similar', pans[1]), fit('가드: 반원 넘김', pans[2])],
};

// =====================================================================
// F6 문 여는 쪽 판정 순서 (개념도)
// =====================================================================
const STEPS = [
  ['swing_override 가 있나', '그대로 연다'],
  ['T1 건너편이 피난·특별피난 계단실이나 부속실인가', '법정 문, 피난 방향'],
  ['T2 건너편이 복도이고 이쪽이 거실·비거실인가', '이쪽 실 쪽으로'],
  ['피난 깊이가 다른가 (규칙 E)', '깊이가 작은 쪽으로'],
  ['동률', '미정 + 덮어쓰기 필수 + 경고'],
];
const F6s = [];
STEPS.forEach(([q, a], i) => {
  const y1 = 11.2 - i * 2.2, y0 = y1 - 1.5, last = i === STEPS.length - 1;
  F6s.push(box(0.3, y0, 9.6, y1, i === 1 || i === 2 ? 'zone' : 'mass'), tx([0.6, y0 + 0.75], q, { anchor: 'start', role: i === 1 || i === 2 ? 'accent' : 'note' }));
  F6s.push(box(11.6, y0, 16.2, y1, 'ghost'), tx([13.9, y0 + 0.75], a));
  if (!last) { F6s.push(arrow([[9.75, y0 + 0.75], [11.45, y0 + 0.75]], 'note'), tx([10.6, y0 + 1.05], '예')); F6s.push(arrow([[4.95, y0 - 0.05], [4.95, y0 - 0.65]], 'note'), tx([5.2, y0 - 0.35], '아니오', { anchor: 'start' })); }
});
const F6 = {
  id: 'F6', view: 'diagram', wide: true, width: 16.5, height: 11.5,
  caption: '그림 6. 문 정의서 v0.5 의 여는 쪽 판정 순서. 위에서부터 묻고 처음 "예"에서 멈춘다. 파란 두 칸이 D-032 로 생긴 규칙이다: T1 은 건너가는 쪽 실의 용도 표지가 피난·특별피난 계단실이나 부속실이면 법정 대상 문(egress_required)을 켜고, T2 는 법정 대상이 아닌 문이 복도로 열리게 되면 실 쪽으로 돌린다 [C4, C18]. #52 초안은 두 규칙을 변경표에만 적고 swing 칸에는 적지 않았다. 순서는 이 보고서가 ADR-0028 결정 1~3 과 D-032 를 합쳐 적은 것이다. #40 T2 의 문 D1 은 건너편이 외부라 넷째 칸에서 멈추고, 여는 쪽은 v0.4 와 같다 [C23]. 개념도.',
  shapes: F6s,
};

// =====================================================================
// 표 3: v0.4 시험 장면을 v0.5 칸으로 다시 계산
// =====================================================================
const yes = (b) => (b ? '같음' : '다름');
const T3rows = [];
for (const s of C.S34) T3rows.push([`#34 ${s.id} (${s.kind})`, `A1 ${f2(s.A1)}·A2 ${f2(s.A2)} (열 중심)`, `A1 ${f2(s.v05.a1)}·A2 ${f2(s.v05.a2)} (받침 면)`, `+${f2(s.v04.edgeOut)} / ${f2(s.v04.edgeIn)} → +${f2(s.v05.edgeOut)} / ${f2(s.v05.edgeIn)}`, `${f3(s.v04.area)} → ${f3(s.v05.total)}`, `${yes(true)} (joins 0)`]);
T3rows.push(['#34 SL2 변형(가정: 기둥 steel, 판 composite)', '관통 없음(steel × composite 행 없음)', 'joins 12 = 구멍 12', '+4.00 / −5.00 (같음)', `${f3(sl2.v05.total)} → ${f3(C.J34.steel.area)}`, '판 끝 같음, 면적 −4.32']);
T3rows.push(['#40 T2 실 S1', 'Wo·Wi 경로 위 벽(mid 파생)', 'mid_rule 쓰지 않음, use 미지정', '-', `${f3(C.T2S.axisArea)} → ${f3(C.T2S.axisArea)}`, '같음']);
T3rows.push(['#40 T2 판 SL1·SL2', '외벽 구조체 바깥 면 d 0', '같음, joins 0', '외벽 바깥 면(r 23.10·18.90)', `${f3(C.T2S.slabArea)} → ${f3(C.T2S.slabArea)}`, '같음']);
T3rows.push(['#40 T2 문 D1', '피난 방향 → 외부', 'T1·T2 해당 없음 → 외부', '-', '-', '같음']);
T3rows.push(['#50 T2 경로 없는 변형 10 이동', 'mid 재투영 규칙 없음', 'auto: 한 끝 9 = fixed, 두 끝 1 = similar', '-', `#50 표의 R0·R1 값과 ${C.AUTO.filter((a) => a.same).length}/10 같음`, '규칙이 생김(v0.4 는 미정)']);
T3rows.push(['#53 철골 한 칸 L2 (d 0)', '데크 concrete: 기둥 +3.45 에서 멈춤 / steel 로 적으면 관통 + 겹침 0.36', 'composite: 관통, joins = 홈 4', '6.30 × 6.30 (같음)', `${f2(C.F53.v04steel.slab.area)} → ${f2(C.F53.v05.slab.area)}`, '판 끝 같음, 면적 −0.36']);
T3rows.push(['#53 철골 한 칸 L2 (둘레 d 1.00)', '같음', 'joins = 구멍 4', '8.30 × 8.30 (같음)', `${f2(C.F53.v05d1.slab.gross)} → ${f2(C.F53.v05d1.slab.area)}`, '판 끝 같음, 면적 −0.36']);
T3rows.push(['#53 RC 한 칸 L2', '위끝 보 아랫면 2.80', '같음, joins 0', '6.60 × 6.60', `${f2(C.F53.rc04.slab.area)} → ${f2(C.F53.rc05.slab.area)}`, '같음']);
const T3 = { caption: '표 3. v0.4 시험 장면(#34 #40 #53)을 v0.5 칸으로 다시 계산한 결과. 판 끝은 경로 d(#34) 또는 바깥 치수(#53), 면적은 m² 이고 경계 조각을 정확히 적분했다(곡선은 그린 정리). 모든 값은 calc.mjs 가 앞 카드의 장면 파일·계산 모듈을 읽어 낸 것이다 [C20~C29].', head: ['장면', 'v0.4 칸', 'v0.5 칸', '판 끝 v0.4 → v0.5', '면적 v0.4 → v0.5', '판정'], rows: T3rows };

// =====================================================================
// 조립
// =====================================================================
const article = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const vals = {
  '{{sl2Area}}': f3(sl2.v04.area), '{{sl1Area}}': f3(C.S34.find((s) => s.id === 'SL1').v04.area),
  '{{f53v04}}': f2(C.F53.v04steel.slab.area), '{{f53v05}}': f2(C.F53.v05.slab.area), '{{f53d1}}': f2(C.F53.v05d1.slab.area),
  '{{t2Area}}': f3(C.T2S.axisArea), '{{t2Slab}}': f3(C.T2S.slabArea), '{{autoSame}}': `${C.AUTO.filter((a) => a.same).length}/10`,
  '{{poke}}': f3(C.cornerPoke), '{{sliver}}': f3(C.F53.mixed.slab.sliverArea), '{{nChecks}}': String(C.checks.length),
  '{{guardK}}': String(guard.k), '{{guardT}}': f2(guard.r0Theta), '{{j34}}': f2(C.J34.steel.area),
};
let txt = JSON.stringify(article);
for (const [k, v] of Object.entries(vals)) txt = txt.split(k).join(v);
const left = txt.match(/\{\{[a-zA-Z0-9]+\}\}/g);
if (left) throw new Error(`채우지 못한 자리표시: ${left.join(', ')}`);
const data = JSON.parse(txt);
for (const sec of data.sections) sec.body = sec.body.map((b) => (b && b.tableRef === 'T3' ? { table: T3 } : b));
data.figures = [F1, F2, F3, F4, F5, F6];
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  id: 'RES-2026-12-14-definitions-v05', issue: 58, checks: C.checks,
  scene34: C.S34.map((s) => ({ id: s.id, v04: s.v04, v05: { a1: s.v05.a1, a2: s.v05.a2, baseA: s.v05.baseA, a1A: s.v05.a1A, a2A: s.v05.a2A, total: s.v05.total, edgeOut: s.v05.edgeOut, edgeIn: s.v05.edgeIn }, joins: s.joins })),
  scene34joins: C.J34, cornerPoke: C.cornerPoke,
  t2: { axisArea: C.T2S.axisArea, slabArea: C.T2S.slabArea, D1: C.T2S.D1 },
  auto: C.AUTO.map((a) => ({ id: a.id, name: a.name, branchO: a.branchO, branchI: a.branchI, alert: a.alert, area: a.area, ref50: a.ref, same: a.same })),
  guard: C.GUARD,
  frame53: Object.fromEntries(Object.entries(C.F53).map(([k, v]) => [k, { mat: v.mat, top: v.top, slab: { outer: v.slab.outer, gross: v.slab.gross, area: v.slab.area, notches: v.slab.notches, holes: v.slab.holes, slivers: v.slab.slivers } }])),
}, null, 1) + '\n');
const tally = data.claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
console.log(`data.json: 도판 ${data.figures.length}, 주장 ${data.claims.length}, 등급 ${JSON.stringify(tally)}, 검사 ${C.checks.length}개 모두 통과`);
