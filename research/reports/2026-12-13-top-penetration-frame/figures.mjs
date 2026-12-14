#!/usr/bin/env node
// #53 도판 생성: 철골 라멘 한 칸과 RC 라멘 한 칸을 정의서 v0.4 칸(위끝, pass_through, 재료군 쌍 표, 판 = base ∪ adds − cuts)으로 계산해
// data.json 의 figures 를 채우고 검사 K1~K5 의 값을 출력한다. 엔진이 아니다. 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-13-top-penetration-frame/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 좌표는 m, y 위쪽이 +. 치수(철골 H-300 기둥, H-500 보, 데크 판 0.15 / RC 기둥 0.6, 보 0.4×0.6, 판 0.2, 층고 3.60)는 예시다. 구조 계산이 아니다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points, role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points, role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at, text: t, size: 's', ...extra });
const arrow = (points, t = '', extra = {}) => ({ kind: 'arrow', points, text: t, role: 'note', ...extra });
const fail = (m) => { throw new Error(m); };

// ---------- 장면: 한 칸 (격자 1·2 × A·B, 6.00 × 6.00), 레벨 L1 ±0.00, L2 +3.60, L3 +7.20 ----------
const BAY = 6.0, L = { L1: 0, L2: 3.6, L3: 7.2 };
const STEEL = { col: { b: 0.3, mat: 'steel', kind: 'column' }, beam: { depth: 0.5, b: 0.2, mat: 'steel', kind: 'beam' }, slab: { t: 0.15, mat: 'steel', kind: 'deck' } };
const RC = { col: { b: 0.6, mat: 'concrete', kind: 'column' }, beam: { depth: 0.6, b: 0.4, mat: 'concrete', kind: 'beam' }, slab: { t: 0.2, mat: 'concrete', kind: 'slab' } };

// 재료군 쌍 표 v0 (ADR-0032 결정 1): 수직 steel × 수평 steel 만 관통. pass_through 가 있으면 그것이 이긴다.
const PAIR = { 'steel|steel': true };
const passes = (col, horiz) => (col.pass_through ?? PAIR[`${col.mat}|${horiz.mat}`]) === true;

// 위끝 (ADR-0018 + ADR-0027 결정 2): 보 → 판 → top_level. 관통하면 수평 부재를 건너 top_level.
function columnTop(sys, topLevel = 'L3') {
  const slabBottom = L.L2 - sys.slab.t, beamBottom = slabBottom - sys.beam.depth;
  if (passes(sys.col, sys.beam) && passes(sys.col, sys.slab)) return { top: L[topLevel], ref: topLevel, pass: true, beamBottom, slabBottom };
  return { top: beamBottom, ref: 'beam', pass: false, beamBottom, slabBottom };
}
// 판: base = 받침 열(축)에서 받침 단면 반폭만큼 나간 사각형(ADR-0032 결정 2), adds = 둘레 d, joins = 관통 기둥 단면 외곽(파생, 제안)
const COLS = [[0, 0], [BAY, 0], [BAY, BAY], [0, BAY]];
function slab(sys, d = 0) {
  const h = sys.col.b / 2, e = h + d;
  const outer = [-e, -e, BAY + e, BAY + e];
  const joins = passes(sys.col, sys.slab) ? COLS.map(([x, y]) => [x - h, y - h, x + h, y + h]) : [];
  const touches = (j) => j[0] <= outer[0] + 1e-9 || j[1] <= outer[1] + 1e-9 || j[2] >= outer[2] - 1e-9 || j[3] >= outer[3] - 1e-9;
  const area = (outer[2] - outer[0]) * (outer[3] - outer[1]) - joins.reduce((s, j) => s + (j[2] - j[0]) * (j[3] - j[1]), 0);
  return { outer, joins, notches: joins.filter(touches).length, holes: joins.filter((j) => !touches(j)).length, area: r2(area), gross: r2((outer[2] - outer[0]) ** 2) };
}

// ---------- 검사 ----------
const sT = columnTop(STEEL), rT = columnTop(RC);
if (!(sT.pass && sT.top > L.L2)) fail('K1: 철골 기둥이 L2 판을 지나가야 한다');
if (!(!rT.pass && r2(rT.top) === 2.8)) fail(`K2: RC 기둥 위끝은 보 아랫면 2.80 이어야 한다 (${rT.top})`);
const steelBeamLen = r2(BAY - STEEL.col.b); // 보는 기둥 면에서 끝난다
const s0 = slab(STEEL, 0), s1 = slab(STEEL, 1.0), rc0 = slab(RC, 0);
if (!(s0.notches === 4 && s0.holes === 0)) fail('K3: 0점 판에서 모서리 관통은 홈 4, 구멍 0');
if (!(s1.notches === 0 && s1.holes === 4)) fail('K4: 둘레 d 1.0 이면 구멍 4');
if (rc0.joins.length !== 0) fail('K2: RC 판에는 관통이 없어야 한다');
// K5: 축 2 를 +0.50 옮긴다(기둥이 따라간다). cuts 원본이면 구멍은 제자리, 파생이면 따라간다.
const MOVE = 0.5, w = STEEL.col.b;
const ov = Math.max(0, w - MOVE) * w; // 옛 구멍과 새 기둥 단면의 겹침
const K5 = { cuts: { clash: r2(w * w - ov), stale: r2(w * w - ov) }, derived: { clash: 0, stale: 0 } };
if (!(K5.cuts.clash > 0)) fail('K5');

// ---------- F1 단면 A축 (같은 축척 두 칸) ----------
const SX = 1.0, SY = 0.4, SW = 8.0, SH = 5.4; // 칸 원점 이동: 축 1 → x 1.0, L1 → y 0.4
const sx = (x) => r2(x + SX), sy = (y) => r2(y + SY);
function levelMarks() {
  return [line([[0, sy(L.L1)], [SW, sy(L.L1)]], 'axis'), text([0.05, sy(L.L1) + 0.16], 'L1', { role: 'note', anchor: 'start' }),
    line([[0, sy(L.L2)], [SW, sy(L.L2)]], 'axis'), text([0.05, sy(L.L2) + 0.16], 'L2', { role: 'note', anchor: 'start' }),
    line([[sx(0), 0], [sx(0), 0.25]], 'axis'), text([sx(0), 0.12], '1', { role: 'note' }),
    line([[sx(BAY), 0], [sx(BAY), 0.25]], 'axis'), text([sx(BAY), 0.12], '2', { role: 'note' })];
}
function steelSection() {
  const h = STEEL.col.b / 2, sb = L.L2 - STEEL.slab.t, bb = sb - STEEL.beam.depth;
  const cols = [0, BAY].map((x) => poly(rect(sx(x - h), sy(L.L1), sx(x + h), SH), 'cut'));
  return [...levelMarks(), ...cols,
    poly(rect(sx(h), sy(bb), sx(BAY - h), sy(sb)), 'cut', { label: '철골 보', labelAt: [4.0, sy(bb + STEEL.beam.depth / 2)] }),
    poly(rect(sx(h), sy(sb), sx(BAY - h), sy(L.L2)), 'cut'),
    text([4.0, sy(L.L2) + 0.22], '데크 판', { role: 'note' }),
    line([[sx(h), sy(bb)], [sx(h), sy(L.L2)]], 'accent'), line([[sx(BAY - h), sy(bb)], [sx(BAY - h), sy(L.L2)]], 'accent'),
    text([sx(h) + 0.08, sy(bb) - 0.22], '자름', { role: 'accent', anchor: 'start' }),
    arrow([[sx(BAY) - 0.55, SH - 0.25], [sx(BAY) - 0.55, SH - 0.02]], '', { role: 'accent' }),
    text([sx(BAY) - 0.7, SH - 0.2], 'L3 까지 관통', { role: 'accent', anchor: 'end' }),
    text([sx(0) + 0.3, sy(1.6)], '철골 기둥', { role: 'note', anchor: 'start' })];
}
function rcSection() {
  const h = RC.col.b / 2, sb = L.L2 - RC.slab.t, bb = sb - RC.beam.depth;
  const pts = [[sx(-h), sy(L.L1)], [sx(h), sy(L.L1)], [sx(h), sy(bb)], [sx(BAY - h), sy(bb)], [sx(BAY - h), sy(L.L1)], [sx(BAY + h), sy(L.L1)], [sx(BAY + h), sy(L.L2)], [sx(-h), sy(L.L2)]];
  return [...levelMarks(), poly(pts, 'cut'),
    line([[sx(h), sy(sb)], [sx(BAY - h), sy(sb)]], 'ghost'),
    line([[sx(-h), sy(bb)], [sx(h), sy(bb)]], 'accent'), line([[sx(BAY - h), sy(bb)], [sx(BAY + h), sy(bb)]], 'accent'),
    text([sx(h) + 0.1, sy(bb) - 0.24], '위끝 = 보 아랫면', { role: 'accent', anchor: 'start' }),
    text([4.0, sy(bb + RC.beam.depth / 2)], 'RC 보', { role: 'note' }),
    text([4.0, sy(L.L2) + 0.22], 'RC 판', { role: 'note' }),
    text([sx(0) + 0.45, sy(1.6)], 'RC 기둥', { role: 'note', anchor: 'start' }),
    text([4.0, sy(4.55)], '위층 없음', { role: 'note' })];
}

// ---------- F2 L2 평면 (세 칸, 같은 축척) ----------
const PO = 1.4, PW = 8.8; // 축 1 → x 1.4, 축 A → y 1.4
const px = (v) => r2(v + PO);
const R = (a) => rect(px(a[0]), px(a[1]), px(a[2]), px(a[3]));
function grid() {
  return [line([[px(0), 0.2], [px(0), PW - 0.2]], 'axis'), line([[px(BAY), 0.2], [px(BAY), PW - 0.2]], 'axis'),
    line([[0.2, px(0)], [PW - 0.2, px(0)]], 'axis'), line([[0.2, px(BAY)], [PW - 0.2, px(BAY)]], 'axis'),
    text([px(0), PW - 0.05], '1', { role: 'note' }), text([px(BAY), PW - 0.05], '2', { role: 'note' }),
    text([0.08, px(0)], 'A', { role: 'note', anchor: 'start' }), text([0.08, px(BAY)], 'B', { role: 'note', anchor: 'start' })];
}
function hShape(cx, cy, b) { // H형강 단면(두께는 보이게 키운 예시)
  const h = b / 2, tf = 0.05, tw = 0.04;
  return [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy - h + tf], [cx + tw / 2, cy - h + tf], [cx + tw / 2, cy + h - tf], [cx + h, cy + h - tf], [cx + h, cy + h], [cx - h, cy + h], [cx - h, cy + h - tf], [cx - tw / 2, cy + h - tf], [cx - tw / 2, cy - h + tf], [cx - h, cy - h + tf]].map(([x, y]) => [r2(x), r2(y)]);
}
function notchedOutline(s) { // 0점 판: 모서리 기둥 자리를 뺀 바깥 윤곽(홈 4)
  const [a, , b] = s.outer, h = STEEL.col.b / 2;
  return [[h, a], [BAY - h, a], [BAY - h, -h + 2 * h], [b, h], [b, BAY - h], [BAY - h, BAY - h], [BAY - h, b], [h, b], [h, BAY - h], [a, BAY - h], [a, h], [h, h]].map(([x, y]) => [px(x), px(y)]);
}
function planSteel(s, label) {
  const sh = [...grid()];
  if (s.notches) sh.push(poly(notchedOutline(s), 'beyond'));
  else sh.push(poly(R(s.outer), 'beyond'));
  s.joins.forEach((j) => sh.push(poly(R(j), 'zone')));
  COLS.forEach(([x, y]) => sh.push(poly(hShape(px(x), px(y), STEEL.col.b), 'cut')));
  sh.push(text([PW / 2, PW / 2], label, { role: 'note' }));
  sh.push(text([px(0) + 0.35, px(0) + 0.45], s.notches ? '홈' : '구멍', { role: 'accent', anchor: 'start' }));
  return sh;
}
function planRC(s) {
  return [...grid(), poly(R(s.outer), 'beyond'), text([PW / 2, PW / 2], '구멍 0', { role: 'note' })];
}

// ---------- F3 대응도: 구멍의 원본 두 갈래 ----------
const box = (x, y, wd, ht, label, role = 'mass') => poly(rect(x, y, x + wd, y + ht), role, { label });
function originDiagram() {
  const W = 10.8, ya = 3.6, yb = 0.9, bw = 2.3, bh = 0.9;
  const xs = [0.2, 2.9, 5.6, 8.3];
  const rowA = ['철골 기둥 C1', '관통 판정', '개구부 O1 (원본)', '판 − cuts'];
  const rowB = ['철골 기둥 C1', '관통 판정', 'joins (파생)', '판 − cuts − joins'];
  const sh = [];
  rowA.forEach((t, i) => sh.push(box(xs[i], ya, bw, bh, t, i === 2 ? 'ghost' : 'mass')));
  rowB.forEach((t, i) => sh.push(box(xs[i], yb, bw, bh, t, i === 2 ? 'zone' : 'mass')));
  for (let i = 0; i < 3; i++) {
    sh.push(arrow([[xs[i] + bw + 0.05, ya + bh / 2], [xs[i + 1] - 0.05, ya + bh / 2]]));
    sh.push(arrow([[xs[i] + bw + 0.05, yb + bh / 2], [xs[i + 1] - 0.05, yb + bh / 2]], '', { role: i === 1 ? 'accent' : 'note' }));
  }
  sh.push(text([0.2, ya + bh + 0.4], '(A) cuts 원본', { role: 'note', anchor: 'start', size: 'l' }));
  sh.push(text([0.2, yb + bh + 0.4], '(B) 파생 (제안)', { role: 'accent', anchor: 'start', size: 'l' }));
  sh.push(text([xs[2] + bw / 2, ya - 0.3], 'IfcOpeningElement + IfcRelVoidsElement', { role: 'note' }));
  sh.push(text([xs[2] + bw / 2, yb - 0.3], 'IfcRelInterferesElements 또는 내보낼 때 개구부', { role: 'note' }));
  return { width: W, height: 5.6, shapes: sh };
}

// ---------- F4 축 2 를 옮기면 (세 칸 흐름, 기둥 2A 주변 확대) ----------
function moveTest() {
  const W = 3.0, c = 1.2, h = w / 2; // 축 2 원래 자리 x = 1.2, 축 A y = 1.5
  const cy = 1.5;
  const axis = (x, role = 'axis') => line([[x, 0.15], [x, W - 0.15]], role);
  const axA = line([[0.15, cy], [W - 0.15, cy]], 'axis');
  const plate = poly(rect(0.1, 0.1, W - 0.1, W - 0.1), 'beyond');
  const hole = (x, role, extra = {}) => poly(rect(r2(x - h), r2(cy - h), r2(x + h), r2(cy + h)), role, extra);
  const col = (x) => poly(hShape(x, cy, w), 'cut');
  const nx = r2(c + MOVE);
  return [
    { title: '전', width: W, height: W, shapes: [plate, axis(c), axA, hole(c, 'zone'), col(c), text([c, 2.5], '축 2', { role: 'note' })] },
    { title: '(A) cuts 원본', width: W, height: W, shapes: [plate, axis(c, 'ghost'), axis(nx), axA, hole(c, 'zone'), col(nx), poly(rect(r2(nx - h), r2(cy - h), r2(nx + h), r2(cy + h)), 'accent'), text([c - 0.05, 0.55], '남은 구멍', { role: 'note', anchor: 'end' }), text([nx + 0.25, 2.25], '판과 겹침', { role: 'accent', anchor: 'start' }), arrow([[c, 2.5], [nx, 2.5]], '+0.50')] },
    { title: '(B) 파생', width: W, height: W, shapes: [plate, axis(c, 'ghost'), axis(nx), axA, hole(c, 'ghost'), hole(nx, 'zone'), col(nx), text([nx + 0.25, 2.25], '구멍이 따라감', { role: 'accent', anchor: 'start' }), arrow([[c, 2.5], [nx, 2.5]], '+0.50')] },
  ];
}

// ---------- F5 판정이 갈리는 장면 (네 칸, 같은 축척 2.6 × 3.6, 위 레벨 y 2.0) ----------
function pairScenes() {
  const W = 2.6, H = 3.6, LV = 2.0, X0 = 1.0;
  const lv = () => [line([[0, LV], [W, LV]], 'axis'), text([0.05, LV + 0.14], 'L2', { role: 'note', anchor: 'start' })];
  const platform = () => { // 목조 플랫폼: 아래 벽 → 바닥판(장선+깔판) → 위 벽
    const a = X0 - 0.07, b = X0 + 0.07, fb = LV - 0.3;
    return [...lv(), poly(rect(a, 0, b, fb), 'cut'), poly(rect(0, fb, W, LV), 'cut'), poly(rect(a, LV, b, H), 'cut'),
      line([[0, LV], [W, LV]], 'accent'), text([1.25, fb - 0.2], '바닥판이 이김', { role: 'accent', anchor: 'start' })];
  };
  const balloon = () => { // 목조 발룬: 스터드가 이어지고 장선이 옆에 붙는다
    const a = X0 - 0.07, b = X0 + 0.07, jb = LV - 0.3;
    return [...lv(), poly(rect(a, 0, b, H), 'cut'), poly(rect(b, jb, W, LV), 'cut'), poly(rect(b, jb - 0.12, b + 0.05, jb), 'cut'),
      line([[a, 0.1], [a, H - 0.1]], 'accent'), text([1.25, jb - 0.35], '스터드 관통', { role: 'accent', anchor: 'start' }), text([1.25, 0.5], '벽: 칸 없음', { role: 'note', anchor: 'start' })];
  };
  const steelOnRC = () => { // 철골 기둥 × RC 판: 규칙은 판이 이김(ghost), 관행은 관통일 수 있음(pass_through)
    const a = X0 - 0.15, b = X0 + 0.15, sb = LV - 0.25;
    return [...lv(), poly(rect(a, 0, b, H), 'cut'), poly(rect(0, sb, a, LV), 'cut'), poly(rect(b, sb, W, LV), 'cut'),
      line([[a - 0.15, sb], [b + 0.15, sb]], 'ghost'), text([1.25, sb - 0.45], '규칙: 판이 이김', { role: 'note', anchor: 'start' }),
      text([1.25, 2.6], 'pass_through 참', { role: 'accent', anchor: 'start' })];
  };
  const src = () => { // SRC: 바깥 콘크리트는 보 아랫면에서 끝나고 심재 H 는 이어진다
    const a = X0 - 0.3, b = X0 + 0.3, sb = LV - 0.2, bb = sb - 0.5;
    return [...lv(), poly([[a, 0], [b, 0], [b, bb], [W, bb], [W, LV], [b, LV], [b, H], [a, H], [a, LV], [0, LV], [0, bb], [a, bb]], 'cut'),
      poly(rect(X0 - 0.03, 0.05, X0 + 0.03, H - 0.05), 'accent'), text([1.45, bb - 0.3], '심재만 관통', { role: 'accent', anchor: 'start' }),
      text([1.45, 0.5], '재료군 없음', { role: 'note', anchor: 'start' })];
  };
  return [['목조 플랫폼', platform], ['목조 발룬', balloon], ['철골 기둥 × RC 판', steelOnRC], ['SRC 기둥', src]].map(([title, fn]) => ({ title, width: W, height: H, shapes: fn() }));
}

// ---------- 칸 밖 검사 ----------
function inside(p, title) {
  for (const s of p.shapes) {
    const pts = s.points || [s.at];
    for (const [x, y] of pts) if (x < -1e-9 || y < -1e-9 || x > p.width + 1e-9 || y > p.height + 1e-9) fail(`${title}: 칸 밖 도형 ${JSON.stringify(pts)}`);
  }
}

const figures = [
  { id: 'F1', view: 'section', units: 'm', panels: [{ title: '철골 라멘 한 칸', width: SW, height: SH, shapes: steelSection() }, { title: 'RC 라멘 한 칸', width: SW, height: SH, shapes: rcSection() }] },
  { id: 'F2', view: 'plan', units: 'm', wide: true, panels: [{ title: '철골, 0점 판', width: PW, height: PW, shapes: planSteel(s0, '홈 4 · 구멍 0') }, { title: '철골, 둘레 d 1.00', width: PW, height: PW, shapes: planSteel(s1, '구멍 4') }, { title: 'RC, 0점 판', width: PW, height: PW, shapes: planRC(rc0) }] },
  { id: 'F3', view: 'diagram', units: 'm', ...originDiagram() },
  { id: 'F4', view: 'plan', units: 'm', flow: true, panels: moveTest() },
  { id: 'F5', view: 'section', units: 'm', wide: true, panels: pairScenes() },
];
figures.forEach((f) => (f.panels || [f]).forEach((p) => inside(p, `${f.id} ${p.title || ''}`)));

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
const caps = Object.fromEntries((data.figures || []).map((f) => [f.id, f.caption]));
data.figures = figures.map((f) => ({ id: f.id, caption: caps[f.id] || `(캡션 없음) ${f.id}`, ...f }));
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');

console.log(JSON.stringify({
  K1_steel: { top: sT.top, ref: sT.ref, beamLen: steelBeamLen, beamBottom: r2(sT.beamBottom), slabBottom: r2(sT.slabBottom) },
  K2_rc: { top: r2(rT.top), ref: rT.ref, slabJoins: rc0.joins.length, gross: rc0.gross },
  K3_steel_d0: { gross: s0.gross, area: s0.area, notches: s0.notches, holes: s0.holes },
  K4_steel_d1: { gross: s1.gross, area: s1.area, notches: s1.notches, holes: s1.holes },
  K5_move: K5,
}));
