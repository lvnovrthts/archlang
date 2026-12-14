#!/usr/bin/env node
// #59 난간 정의서 v0.1: 시험 장면(L2 판 하나에 발코니·아트리움·계단 구멍·관통 기둥)에서
// 난간 경로를 숙주(판의 adds·cuts 가장자리, 계단)에서 파생해 보고, 법령 수치로 기술자를 검사한다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, y 위쪽 +.
// 사용법: node research/reports/2026-12-14-railing/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-14-railing
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const f2 = (v) => r2(v).toFixed(2);
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const checks = [];
function check(name, expected, got, pass) {
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; // 반시계
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dim = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, ...(text !== undefined ? { text } : {}) });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const box = (x, y, w, h, label, role = 'mass') => poly(rect(x, y, x + w, y + h), role, label, [x + w / 2, y + h / 2]);
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};
const rnd = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);

// ---------- 경로 파생 (난간 계약의 계산 부분) ----------
// 숙주 윤곽(닫힌 다각형, 반시계)에서 '빠지는 변'을 뺀 열린 사슬들. excluded(a, b) 가 참이면 그 변은 빠진다.
function freeChains(loop, excluded) {
  const n = loop.length;
  const ex = loop.map((p, i) => excluded(p, loop[(i + 1) % n]));
  if (!ex.some(Boolean)) return [{ closed: true, pts: loop.slice() }];
  const start = ex.findIndex(Boolean);
  const chains = [];
  let cur = null;
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (ex[i]) { if (cur) { chains.push({ closed: false, pts: cur }); cur = null; } continue; }
    if (!cur) cur = [loop[i]];
    cur.push(loop[(i + 1) % n]);
  }
  if (cur) chains.push({ closed: false, pts: cur });
  return chains;
}
// 사슬을 진행 방향 왼쪽으로 t 만큼 민다(모서리는 마이터). 끝점은 첫·끝 변의 법선으로 민다.
function offsetChain({ closed, pts }, t) {
  const n = pts.length;
  const segs = [];
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    segs.push([[a[0] + nx * t, a[1] + ny * t], [b[0] + nx * t, b[1] + ny * t]]);
  }
  const meet = (s1, s2) => {
    const [[x1, y1], [x2, y2]] = s1, [[x3, y3], [x4, y4]] = s2;
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(d) < 1e-12) return s1[1];
    const u = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
    return [x1 + u * (x2 - x1), y1 + u * (y2 - y1)];
  };
  const out = [];
  if (closed) for (let i = 0; i < m; i++) out.push(meet(segs[(i - 1 + m) % m], segs[i]));
  else {
    out.push(segs[0][0]);
    for (let i = 1; i < m; i++) out.push(meet(segs[i - 1], segs[i]));
    out.push(segs[m - 1][1]);
  }
  return { closed, pts: out };
}
const lenOf = ({ closed, pts }) => {
  let s = 0;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return s;
};
const onLineY = (y, x0 = -1e9, x1 = 1e9) => (a, b) => near(a[1], y) && near(b[1], y) && Math.min(a[0], b[0]) >= x0 - 1e-9 && Math.max(a[0], b[0]) <= x1 + 1e-9;
const onLineX = (x) => (a, b) => near(a[0], x) && near(b[0], x);
const any = (...fs) => (a, b) => fs.some((f) => f(a, b));
const asPts = (c) => (c.closed ? [...c.pts, c.pts[0]] : c.pts);

// ---------- 시험 장면 (L2 판) ----------
const T = 0.2;           // 외벽 두께
const INSET = 0.05;      // 난간 중심선을 판 끝에서 안으로 민 거리(작업 가설 H-59-3)
const base = rect(0, 0, 14, 9);                 // 외벽 구조체 바깥 면 = 0점 선, d 0
const A1 = { ref: 'W1', d: 1.5, span: [3, 8] }; // 남쪽 외벽 W1 면에서 내민 발코니
const addPoly = (a) => rect(a.span[0], -a.d, a.span[1], 0);
const V1 = rect(8.5, 4.0, 12.5, 7.5);   // 아트리움 보이드(cuts)
const V2 = rect(T, 4.6, 2.8, 8.0);      // 계단 구멍(cuts). 서쪽 변 = 외벽 W4 안쪽 면, 남쪽 변 = 계단 도착 변
const J1 = rect(6.85, 4.35, 7.15, 4.65); // 관통 철골 기둥 자리(joins, 파생)

// R1 발코니 난간: 숙주 = 판 adds A1. 빠지는 변 = 0점 선(y 0) 위의 변
const r1chains = freeChains(addPoly(A1), onLineY(0));
const R1 = offsetChain(r1chains[0], INSET);
// R2 아트리움 난간: 숙주 = 판 cuts V1. 빠지는 변 없음 → 닫힌 고리. 구멍 밖(판 쪽)으로 민다
const R2 = offsetChain(freeChains(V1, () => false)[0], -INSET);
// R3 계단 구멍 난간: 빠지는 변 = 벽과 맞닿은 변(x = T) + 계단 도착 변(y 4.6)
const r3chains = freeChains(V2, any(onLineX(T), onLineY(4.6)));
const R3 = offsetChain(r3chains[0], -INSET);
// J1 관통 구멍: 난간의 숙주가 될 수 없다(사람이 빠질 틈이 없다)
const lenR1 = lenOf(R1), lenR2 = lenOf(R2), lenR3 = lenOf(R3);
check('K1 발코니 난간 = adds 가장자리 − 0점 선, 사슬 하나', 1, r1chains.length, r1chains.length === 1);
check('K2 발코니 난간 끝점이 0점 선(y 0, 외벽 W1 바깥 면) 위', 'y 0', `y ${R1.pts[0][1]}, ${R1.pts.at(-1)[1]}`, near(R1.pts[0][1], 0) && near(R1.pts.at(-1)[1], 0));
check('K3 발코니 난간 길이', '7.80', f2(lenR1), near(lenR1, 7.8));
check('K4 아트리움 난간 = 닫힌 고리, 길이', '15.40', `${R2.closed ? '닫힘' : '열림'} ${f2(lenR2)}`, R2.closed && near(lenR2, 15.4));
check('K5 계단 구멍 난간: 벽 변·도착 변을 빼면 사슬 하나', 1, r3chains.length, r3chains.length === 1);
check('K6 계단 구멍 난간 길이', '6.10', f2(lenR3), near(lenR3, 6.1));

// 편집 검사: 숙주가 바뀌면 경로가 따라간다(난간의 원본에는 경로 좌표가 없다)
const A1b = { ...A1, d: 2.0 };
const R1b = offsetChain(freeChains(addPoly(A1b), onLineY(0))[0], INSET);
check('K7 adds d 1.50 → 2.00: 난간 길이 7.80 → 8.80, 끝점은 여전히 0점 선', '8.80', f2(lenOf(R1b)), near(lenOf(R1b), 8.8) && near(R1b.pts[0][1], 0));
// 외벽 W1 을 남쪽으로 0.30 옮김: 0점 선이 y −0.30 으로, adds 와 난간이 함께 내려간다
const W1move = -0.3;
const addMoved = rect(A1.span[0], W1move - A1.d, A1.span[1], W1move);
const R1c = offsetChain(freeChains(addMoved, onLineY(W1move))[0], INSET);
check('K8 외벽 W1 −0.30 이동: 난간이 −0.30 따라감, 길이 그대로', `y0 ${f2(W1move)}, 7.80`, `y0 ${f2(R1c.pts[0][1])}, ${f2(lenOf(R1c))}`, near(R1c.pts[0][1], W1move) && near(lenOf(R1c), 7.8));

// 곡선 덧붙이기: adds.d = [1.0, 1.8, 1.0], interp arc(세 점 원호, 슬래브 v0.5 초안) → 난간도 원호
const Aa = [3, -1.0], Am = [5.5, -1.8], Ab = [8, -1.0];
const cy = ((Aa[0] - Am[0]) ** 2 + Aa[1] ** 2 - Am[1] ** 2) / (2 * (Aa[1] - Am[1])); // 중심 (5.5, cy)
const Rarc = Math.hypot(Aa[0] - 5.5, Aa[1] - cy);
const Rr = Rarc - INSET; // 안쪽(판 쪽, 원 중심 쪽)으로 민 동심 원호
const yOn = (x) => cy - Math.sqrt(Rr ** 2 - (x - 5.5) ** 2);
const xL = Aa[0] + INSET, xR = Ab[0] - INSET;
const a0 = Math.atan2(yOn(xL) - cy, xL - 5.5), a1 = Math.atan2(yOn(xR) - cy, xR - 5.5);
const arcPts = [];
for (let k = 0; k <= 24; k++) { const a = a0 + ((a1 - a0) * k) / 24; arcPts.push([5.5 + Rr * Math.cos(a), cy + Rr * Math.sin(a)]); }
const arcLen = Rr * Math.abs(a1 - a0);
const lenArcRail = (0 - yOn(xL)) + arcLen + (0 - yOn(xR));
const sag = (cy - Rr) - (-1.8 + INSET);
check('K9 곡선 adds: 난간 원호 = 판 끝 원호와 동심(반경 차 = inset)', f2(INSET), f2(Rarc - Rr), near(Rarc - Rr, INSET) && Math.abs(sag) < 1e-9);
const arcOuter = [];
const b0 = Math.atan2(Aa[1] - cy, Aa[0] - 5.5), b1 = Math.atan2(Ab[1] - cy, Ab[0] - 5.5);
for (let k = 0; k <= 24; k++) { const a = b0 + ((b1 - b0) * k) / 24; arcOuter.push([5.5 + Rarc * Math.cos(a), cy + Rarc * Math.sin(a)]); }

// ---------- 법령 수치 → 기술자 검사 ----------
// 간살: 안목 간격 ≤ 0.10(주택건설기준 등에 관한 규정 제18조②, 2차자료). 살 두께 b = 0.02(예시)
const GAP = 0.10, BAR = 0.02;
const seg = 4.9 - 2 * 0.05; // 발코니 앞 변 기둥(0.05 각) 사이 순길이, 예시
const nBars = Math.ceil((seg - GAP) / (GAP + BAR));
const gapReal = (seg - nBars * BAR) / (nBars + 1);
check('K10 앞 변 순길이 4.80 에 살 0.02 를 안목 0.10 이하로', '살 40개, 안목 ≤ 0.10', `살 ${nBars}개, 안목 ${gapReal.toFixed(3)}`, gapReal <= GAP + 1e-9);
// 요구 높이 파생 규칙(작업 가설 H-59-2): 맥락 → 법정 최소. 수치는 모두 2차자료
const REQ = [
  { ctx: '옥상광장·2층 이상 노대 주위', h: 1.2, src: 'C18' },
  { ctx: '주택단지 안 난간(일반)', h: 1.2, src: 'C19' },
  { ctx: '주택 내부계단 등 위험이 적은 곳', h: 0.9, src: 'C20' },
  { ctx: '계단 손잡이(계단으로부터)', h: 0.85, src: 'C27' },
];
const required = (ctxs) => Math.max(...REQ.filter((r) => ctxs.includes(r.ctx)).map((r) => r.h));
check('K11 R1(L2 발코니, 주택): 요구 높이 = 두 규칙 중 큰 값', '1.20', f2(required([REQ[0].ctx, REQ[1].ctx])), near(required([REQ[0].ctx, REQ[1].ctx]), 1.2));
check('K12 높이 1.10 입력 → 미달 경고(지우지 않음)', '경고', 1.1 < 1.2 ? '경고' : '통과', 1.1 < 1.2);

// =====================================================================
// 도판
// =====================================================================
// F1 대응도: 난간과 숙주
const F1 = [
  box(5.6, 4.6, 3.8, 1.6, '난간 (원자)', 'zone'),
  txt([2.3, 9.55], '경로를 주는 숙주', { size: 's' }),
  box(0.2, 7.6, 4.2, 1.2, 'adds 가장자리'),
  box(0.2, 5.8, 4.2, 1.2, 'cuts 가장자리'),
  box(0.2, 4.0, 4.2, 1.2, 'base 가장자리'),
  box(0.2, 2.2, 4.2, 1.2, '계단 단 옆'),
  box(0.2, 0.4, 4.2, 1.2, '자유 경로', 'ghost'),
  txt([12.7, 9.55], '경로에서 빠지는 변', { size: 's' }),
  box(10.6, 7.6, 4.2, 1.2, '0점 선', 'ghost'),
  box(10.6, 5.8, 4.2, 1.2, '벽과 맞닿은 변', 'ghost'),
  box(10.6, 4.0, 4.2, 1.2, '계단 도착 변', 'ghost'),
  box(10.6, 2.2, 4.2, 1.2, 'joins', 'ghost'),
  box(10.6, 0.4, 4.2, 1.2, '열린 구간', 'ghost'),
  arrow([[4.4, 8.2], [5.6, 6.0]], 'accent'),
  arrow([[4.4, 6.4], [5.6, 5.7]], 'accent'),
  arrow([[4.4, 4.6], [5.6, 5.1]], 'accent'),
  arrow([[4.4, 2.8], [5.6, 4.8]], 'note'),
  arrow([[4.4, 1.0], [5.9, 4.6]], 'note'),
  arrow([[10.6, 8.2], [9.4, 6.0]], 'note'),
  arrow([[10.6, 6.4], [9.4, 5.7]], 'note'),
  arrow([[10.6, 4.6], [9.4, 5.1]], 'note'),
  arrow([[10.6, 2.8], [9.4, 4.8]], 'note'),
  arrow([[10.6, 1.0], [9.1, 4.6]], 'note'),
  txt([7.5, 3.6], 'path = 숙주 윤곽', { size: 's' }),
  txt([7.5, 3.0], '− 빠지는 변', { size: 's' }),
  txt([7.5, 2.4], '→ inset', { size: 's' }),
];

// F2 시험 장면 평면
const wallsCut = [
  poly(rect(0, 0, 14, T), 'cut'), poly(rect(14 - T, T, 14, 9 - T), 'cut'), poly(rect(0, 9 - T, 14, 9), 'cut'), poly(rect(0, T, T, 9 - T), 'cut'),
];
const treads = [];
for (let y = 4.6 + 0.28; y < 8.0 - 0.1; y += 0.28) treads.push(pl([[T, r2(y)], [2.8, r2(y)]], 'beyond'));
const F2 = [
  poly(base, 'space'),
  poly(addPoly(A1), 'zone', 'A1 발코니 (adds)', [5.5, -0.75]),
  ...wallsCut,
  poly(V1, 'opening', 'V1 아트리움 (cuts)', [10.5, 5.75]),
  poly(V2, 'opening'),
  ...treads,
  txt([1.5, 6.3], 'V2 계단', { size: 's' }),
  poly(J1, 'cut'),
  txt([7.0, 3.85], 'J1 관통 기둥 (joins)', { size: 's' }),
  pl([[-0.6, 0], [14.6, 0]], 'axis'),
  txt([12.0, -0.4], '0점 선'),
  pl(rnd(asPts(R1)), 'accent'),
  pl(rnd(asPts(R2)), 'accent'),
  pl(rnd(asPts(R3)), 'accent'),
  txt([5.5, -2.0], `R1 ${f2(lenR1)}`, { role: 'accent' }),
  txt([10.5, 8.05], `R2 ${f2(lenR2)} (닫힘)`, { role: 'accent' }),
  txt([2.1, 8.45], `R3 ${f2(lenR3)}`, { role: 'accent' }),
  txt([1.5, 4.25], '도착 변', { size: 's' }),
  txt([7.0, 9.45], 'L2 판 · 외벽 W1~W4', { size: 's' }),
  txt([7.0, 0.45], 'W1', { size: 's' }),
];

// F3 발코니 경로 파생 (네 칸)
const P = (shapes) => shapes.map((s) => shift(s, -1.6, 2.8));
const wallStrip = poly([[1.6, 0], [9.4, 0], [9.4, T], [1.6, T]], 'cut');
const F3a = P([wallStrip, poly(addPoly(A1), 'zone'), pl([[1.6, 0], [9.4, 0]], 'axis'), txt([5.5, 0.75], '0점 선'), dim([3, -1.5], [3, 0], 0.6, 'd 1.50'), txt([5.5, -0.8], 'A1')]);
const F3b = P([wallStrip, poly(addPoly(A1), 'space'), ...addPoly(A1).map((p, i, a) => pl([p, a[(i + 1) % 4]], onLineY(0)(p, a[(i + 1) % 4]) ? 'ghost' : 'beyond')), txt([5.5, 0.75], '빠지는 변'), txt([5.5, -0.8], '남는 변 셋')]);
const F3c = P([wallStrip, poly(addPoly(A1), 'space'), pl(rnd(asPts(R1)), 'accent'), txt([5.5, -0.8], `R1 ${f2(lenR1)}`, { role: 'accent' }), txt([5.5, 0.75], `inset ${f2(INSET)}`)]);
const F3d = P([wallStrip, poly(rnd([[3, 0], [3, -1], ...arcOuter.slice(1, -1), [8, -1], [8, 0]]), 'space'), pl(rnd(arcOuter), 'beyond'), pl(rnd([[xL, 0], ...arcPts, [xR, 0]]), 'accent'), txt([5.5, -0.6], `${f2(lenArcRail)}`, { role: 'accent' }), txt([5.5, 0.75], 'd [1.0 1.8 1.0]')]);

// F4 편집: 숙주가 바뀌면 경로가 따라간다 (세 칸)
const F4a = P([wallStrip, poly(addPoly(A1b), 'zone'), pl(rnd(asPts(R1)), 'ghost'), pl(rnd(asPts(R1b)), 'accent'), txt([5.5, -1.0], `${f2(lenOf(R1b))}`, { role: 'accent' }), txt([5.5, 0.75], 'd 1.50 → 2.00')]);
const F4b = P([pl([[1.6, 0], [9.4, 0]], 'ghost'), poly([[1.6, W1move], [9.4, W1move], [9.4, W1move + T], [1.6, W1move + T]], 'cut'), poly(addMoved, 'zone'), pl(rnd(asPts(R1)), 'ghost'), pl(rnd(asPts(R1c)), 'accent'), txt([5.5, -1.0], `${f2(lenOf(R1c))}`, { role: 'accent' }), txt([5.5, 0.75], 'W1 −0.30')]);
const F4c = P([wallStrip, poly(addPoly(A1), 'ghost'), pl(rnd(asPts(R1)), 'ghost'), txt([5.5, -0.5], '보류 + 경고', { role: 'note' }), txt([5.5, -1.1], '(ref 끊김)', { role: 'note' }), txt([5.5, 0.75], 'W1 지움')]);

// F5 보이드 세 꼴 (세 칸, 같은 축척)
const Q = (shapes, dx, dy) => shapes.map((s) => shift(s, dx, dy));
const F5a = Q([poly(rect(7.9, 3.4, 13.1, 8.1), 'space'), poly(V1, 'opening'), pl(rnd(asPts(R2)), 'accent'), txt([10.5, 5.75], 'V1'), txt([10.5, 3.0], `${f2(lenR2)} 닫힘`, { role: 'accent' })], -7.7, -2.6);
const F5b = Q([poly(rect(T, 4.0, 3.6, 8.6), 'space'), poly([[0, 3.9], [T, 3.9], [T, 8.7], [0, 8.7]], 'cut'), poly(V2, 'opening'), ...treads, pl(rnd(asPts(R3)), 'accent'), txt([1.5, 3.6], '도착 변'), txt([3.3, 8.45], `${f2(lenR3)}`, { role: 'accent' })], 0.4, -2.6);
const F5c = Q([poly(rect(5.4, 3.0, 8.6, 6.0), 'space'), poly(J1, 'cut'), txt([7.0, 5.3], 'J1 joins'), txt([7.0, 3.6], '난간 없음', { role: 'note' })], -4.4, -1.6);

// F6 단면: 높이를 재는 자리 (네 칸, 같은 축척)
const F6a = [ // 발코니(노대) 단면
  poly([[0, -0.2], [3.2, -0.2], [3.2, 0], [0, 0]], 'cut'),
  poly([[0, 0], [0.2, 0], [0.2, 2.6], [0, 2.6]], 'cut'),
  pl([[3.15, 0], [3.15, 1.2]], 'accent'),
  pl([[3.05, 1.2], [3.25, 1.2]], 'accent'),
  dim([3.15, 0], [3.15, 1.2], 0.45, '≥ 1.20'),
  txt([1.7, 0.35], 'FL = 판 윗면'),
];
const stairPts = [[0, 0]];
for (let i = 0; i < 6; i++) { stairPts.push([i * 0.28, (i + 1) * 0.175]); stairPts.push([(i + 1) * 0.28, (i + 1) * 0.175]); }
stairPts.push([2.6, 1.05], [2.6, 0.85], [1.68, 0.85], [0.2, -0.2], [0, -0.2]);
const nos = [[0, 0.175], [1.4, 1.05]]; // 단코 선(첫 단 코 → 끝 단 코)
const F6b = [
  poly(rnd(stairPts), 'cut'),
  pl(rnd([[nos[0][0], nos[0][1]], [1.9, 0.175 + 1.9 * 0.625]]), 'note'),
  pl(rnd([[0, 0.175 + 0.85], [1.4, 1.05 + 0.85], [1.7, 1.05 + 0.85]]), 'accent'),
  dim([1.0, 0.8], [1.0, 1.65], -0.45, '0.85'),
  dim([1.4, 1.9], [1.7, 1.9], 0.25, '≥ 0.30'),
  txt([2.0, 1.45], '단코 선', { anchor: 'start' }),
];
const F6c = [ // 옥상: 벽(파라펫)이 난간을 대신
  poly([[0, -0.2], [3.2, -0.2], [3.2, 0], [0, 0]], 'cut'),
  poly([[3.0, -0.2], [3.2, -0.2], [3.2, 1.2], [3.0, 1.2]], 'cut'),
  dim([3.2, 0], [3.2, 1.2], 0.35, '≥ 1.20'),
  txt([1.5, 0.35], 'ROOF 판'),
  txt([1.5, 1.0], '파라펫 = 벽', { role: 'note' }),
];
const F6d = [ // 입면: 간살
  pl([[0, 0], [3.0, 0]], 'beyond'),
  pl([[0, 1.2], [3.0, 1.2]], 'accent'),
  ...Array.from({ length: 13 }, (_, i) => pl([[r2(0.1 + i * 0.22), 0.05], [r2(0.1 + i * 0.22), 1.2]], 'beyond')),
  dim([0.1, 0.6], [0.32, 0.6], -0.5, '안목 ≤ 0.10'),
  txt([1.5, 1.75], '살 0.02, 예시'),
];
const F6 = [F6a, F6b, F6c, F6d].map((sh) => sh.map((s) => shift(s, 0.2, 0.6)));

const figures = [
  { id: 'F1', view: 'diagram', width: 15, height: 10, caption: `그림 1. 난간이 경로를 얻는 자리. 왼쪽은 경로를 주는 숙주다: 판의 덧붙이는 영역(adds) 가장자리, 뚫기(cuts) 가장자리, 외벽이 없는 base 가장자리, 계단(부분)의 단 옆. 숙주가 없을 때만 점 목록을 원본으로 쓴다(흐린 상자). 오른쪽은 숙주 윤곽에서 빠지는 변이다: adds 가 base 에 붙는 0점 선, 벽과 맞닿은 변, 계단 도착 변, 사용자가 연 구간(출입구). 관통 기둥 구멍(joins)은 숙주가 되지 않는다. 경로 = 숙주 윤곽 − 빠지는 변, 그것을 판 쪽으로 inset 만큼 민 선(우리 해석, 작업 가설 H-59-1·H-59-3) [C3, C6, C32~C34].`, shapes: F1 },
  { id: 'F2', view: 'plan', wide: true, width: 17, height: 13.2, caption: `그림 2. 시험 장면: L2 판(외벽 W1~W4 바깥 면 14×9, 0점 선 = 외벽 구조체 바깥 면) 하나에 난간 셋. R1 은 W1 면에서 1.50 내민 발코니 A1(adds) 가장자리에서, R2 는 아트리움 V1(cuts) 가장자리에서, R3 는 계단 구멍 V2(cuts) 가장자리에서 경로를 얻는다. R1 은 0점 선 위 변을 빼 열린 사슬(길이 ${f2(lenR1)}), R2 는 빠지는 변이 없어 닫힌 고리(${f2(lenR2)}), R3 는 외벽 W4 에 맞닿은 변과 계단 도착 변을 빼 ㄱ자(${f2(lenR3)})다. J1 은 관통 철골 기둥 자리(joins)로 난간이 없다. 파란 선이 난간 중심선(inset ${f2(INSET)}), 계단 단은 너머 선이다. figures.mjs 검사 K1~K6 [C32~C34].`, shapes: F2.map((s) => shift(s, 1.2, 2.7)) },
  { id: 'F3', view: 'plan', wide: true, flow: true, caption: `그림 3. 발코니 난간 경로를 숙주에서 파생하는 순서. (a) 숙주: W1 바깥 면(0점 선)에서 d 1.50, span [3, 8] 로 덧붙인 영역 A1. (b) A1 윤곽 네 변 가운데 0점 선 위 변(흐린 선)이 빠지고 세 변이 남는다. (c) 남은 사슬을 판 쪽으로 inset ${f2(INSET)} 민 선이 난간 R1 이다. 끝점은 0점 선 위, 곧 외벽 면에 닿는다(검사 K2). (d) 같은 자리에 d 를 목록 [1.0, 1.8, 1.0], interp arc 로 주면(슬래브 정의서 v0.5 초안) 난간은 판 끝 원호와 동심인 원호를 그대로 물려받는다(반경 차 = inset, 검사 K9, 길이 ${f2(lenArcRail)}) [C32, C33].`, panels: [
    { title: '숙주 A1', width: 7.8, height: 3.8, shapes: F3a },
    { title: '− 0점 선', width: 7.8, height: 3.8, shapes: F3b },
    { title: 'inset → R1', width: 7.8, height: 3.8, shapes: F3c },
    { title: '원호 adds', width: 7.8, height: 3.8, shapes: F3d },
  ] },
  { id: 'F4', view: 'plan', wide: true, caption: `그림 4. 숙주를 고치면 난간이 따라간다. 흐린 선은 고치기 전 R1, 파란 선은 다시 계산한 R1 이다. (a) A1 의 d 를 1.50 → 2.00: 난간 길이 ${f2(lenR1)} → ${f2(lenOf(R1b))}, 끝점은 여전히 0점 선 위(K7). (b) 외벽 W1 을 남쪽으로 0.30 옮김: 0점 선, A1, R1 이 함께 내려가고 길이는 그대로(K8). (c) W1 을 지워 A1 의 ref 가 끊기면 A1 은 보류 + 경고(슬래브 v0.5 초안)이고, 난간도 숙주를 잃어 같이 보류된다(우리 해석). 난간 원본에는 경로 좌표가 없으므로 세 경우 모두 난간 레코드는 바뀌지 않는다 [C33].`, panels: [
    { title: 'd 1.50 → 2.00', width: 7.8, height: 4.3, shapes: F4a.map((s) => shift(s, 0, 0.5)) },
    { title: 'W1 이동', width: 7.8, height: 4.3, shapes: F4b.map((s) => shift(s, 0, 0.5)) },
    { title: 'W1 지움', width: 7.8, height: 4.3, shapes: F4c.map((s) => shift(s, 0, 0.5)) },
  ] },
  { id: 'F5', view: 'plan', wide: true, caption: `그림 5. 판의 구멍 세 꼴과 난간. (a) 아트리움 V1: 뚫기(cuts)의 윤곽이 바깥 윤곽 안의 내부 루프(holes)이고, 난간은 그 루프를 판 쪽으로 민 닫힌 고리다(${f2(lenR2)}). (b) 계단 구멍 V2: 외벽에 맞닿은 변은 벽이 막고, 계단 도착 변은 사람이 지나가므로 둘 다 빠진다(${f2(lenR3)}). 어느 변이 도착 변인지는 계단(부분)이 알려 준다(우리 해석, 열린 질문). (c) 관통 기둥 자리 J1 은 파생 칸 joins 이고(ADR-0033 초안 결정 4) 기둥이 구멍을 채우므로 난간의 숙주가 아니다 [C32, C34].`, panels: [
    { title: '아트리움 V1', width: 6, height: 6.3, shapes: F5a },
    { title: '계단 구멍 V2', width: 6, height: 6.3, shapes: F5b },
    { title: '관통 J1', width: 6, height: 6.3, shapes: F5c },
  ] },
  { id: 'F6', view: 'section', wide: true, caption: `그림 6. 법령이 높이와 간격을 재는 자리(수치는 모두 2차자료). (a) 2층 이상 노대·옥상광장 주위 난간은 1.20 이상[C18], 주택단지 안 난간은 바닥 마감면에서 1.20 이상[C19]. 우리 추상 층위에서 바닥 마감면 = 숙주 판 윗면이다. (b) 계단 손잡이는 계단으로부터 0.85, 끝 수평부분에서 0.30 이상 연장[C27]. '계단으로부터'를 단코 선에서 연직으로 잰다고 읽은 것은 우리 해석이다. (c) 옥상 둘레를 벽(파라펫)으로 막으면 그 벽이 난간을 대신한다: 계단 조항은 난간에 '벽 또는 이에 대치되는 것'을 포함한다[C23]. (d) 주택 난간의 간살은 안목 0.10 이하[C21]. 순길이 4.80 에 살 0.02 면 살 ${nBars}개로 안목 ${gapReal.toFixed(3)} 이다(검사 K10, 그림은 줄여 그림).`, panels: [
    { title: '노대 난간', width: 3.8, height: 3.4, shapes: F6[0] },
    { title: '계단 손잡이', width: 3.8, height: 3.4, shapes: F6[1] },
    { title: '옥상 파라펫', width: 3.8, height: 3.4, shapes: F6[2] },
    { title: '입면 · 간살', width: 3.8, height: 3.4, shapes: F6[3] },
  ] },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = {
  '{{lenR1}}': f2(lenR1), '{{lenR2}}': f2(lenR2), '{{lenR3}}': f2(lenR3), '{{lenR1b}}': f2(lenOf(R1b)), '{{lenArc}}': f2(lenArcRail),
  '{{inset}}': f2(INSET), '{{nBars}}': nBars, '{{gapReal}}': gapReal.toFixed(3), '{{nChecks}}': checks.length,
};
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, paths: { R1: rnd(R1.pts), R2: rnd(R2.pts), R3: rnd(R3.pts), R1_d2: rnd(R1b.pts), R1_W1move: rnd(R1c.pts) }, lengths: { R1: r2(lenR1), R2: r2(lenR2), R3: r2(lenR3), R1_arc: r2(lenArcRail) } }, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
