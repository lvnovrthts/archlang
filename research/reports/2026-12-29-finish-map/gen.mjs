#!/usr/bin/env node
// #127 마감 지도 v0 도판 생성: 지도 데이터(AXES)에서 그림 1 과 표 1, 마감의 세 깊이(그림 2), 만나는 자리 단면(그림 3),
// 실 마감표에서 가장자리를 읽어낸 시험 평면(그림 4), 먼저 팔 가지와 카드 후보(그림 5), 마감 층 3D(그림 6)를 만든다.
// 가장자리 읽어내기 결과(걸레받이 길이, 모서리, 나눔선)는 results.json 에 적는다.
// 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음.
// 사용법: node research/reports/2026-12-29-finish-map/gen.mjs  (그 뒤 scripts/report/build.mjs)
// 좌표는 m, y 위쪽이 +. 바닥 구성·걸레받이 등 치수는 그리기용 시험값이다(주장 C37, 추정).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r3 = (v) => Math.round(v * 1000) / 1000;
const P = (pts) => pts.map(([x, y]) => [r3(x), r3(y)]);
const rect = (x0, y0, x1, y1) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: P(points), role, ...o });
const box = (x0, y0, x1, y1, role, o = {}) => ({ kind: 'polygon', points: rect(x0, y0, x1, y1), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: P(points), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: [r3(at[0]), r3(at[1])], text: t, size: 's', anchor: 'start', ...o });
const dot = (at, t, role = 'note') => ({ kind: 'dot', at: [r3(at[0]), r3(at[1])], ...(t ? { text: t } : {}), role });
const arrow = (points, role = 'note', o = {}) => ({ kind: 'arrow', points: P(points), role, ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: P([a, b]), offset, ...(t ? { text: t } : {}) });

// ---------- 지도 데이터 ----------
// st: 자료 상황. 원문(원문이 있음) / 2차(2차자료나 우리 시험) / 없음(어림뿐). size: 가짓수 어림. first: 먼저 팔 가지 번호
export const AXES = [
  { axis: '자리', note: 'IFC 마감 종류', branches: [
    { short: '바닥', name: '바닥 FLOORING', size: '~8', st: '원문', refs: 'C8', first: 1 },
    { short: '실 쪽 벽', name: '실 쪽 벽 CLADDING', size: '~8', st: '원문', refs: 'C8', first: 1 },
    { short: '천장', name: '천장 CEILING', size: '2꼴 × ~5', st: '원문', refs: 'C3, C8', first: 1 },
    { short: '외벽(구법)', name: '외벽 CLADDING (구법)', size: '9짝', st: '원문', refs: 'C21, C25' },
    { short: '지붕', name: '지붕 ROOFING·MEMBRANE', size: '~5', st: '원문', refs: 'C8, C10' },
    { short: '가장자리', name: '가장자리 SKIRTINGBOARD·MOLDING·COPING', size: '~6', st: '원문', refs: 'C9, C10', first: 1, sub: '걸레받이·몰딩·두겁·나눔선' },
  ] },
  { axis: '재료', note: '제품의 세계', branches: [
    { name: '돌·타일', size: '수백 제품', st: '없음', refs: 'C33' },
    { name: '나무·마루', size: '수백 제품', st: '2차', refs: 'C31, C33' },
    { name: '칠·벽지', size: '수천 제품', st: '2차', refs: 'C31, C33' },
    { short: '판재', name: '판(석고·금속·유리)', size: '수백 제품', st: '없음', refs: 'C33' },
    { short: '바름·노출', name: '바름·노출', size: '~5', st: '없음', refs: 'C33' },
  ] },
  { axis: '공법', note: '어떻게 붙이나', branches: [
    { short: '붙이기', name: '붙이기(습식)', size: '~3', st: '없음', refs: 'C34' },
    { short: '걸기', name: '걸기(건식)', size: '~4', st: '2차', refs: 'C25, C34' },
    { short: '칠·바르기', name: '칠하기·바르기', size: '~3', st: '없음', refs: 'C34' },
    { name: '깔기', size: '~3', st: '없음', refs: 'C34' },
    { name: '띄우기', size: '~2', st: '없음', refs: 'C34', sub: '이중 바닥·달대 천장' },
  ] },
  { axis: '성능', note: '막고 지키는 것', branches: [
    { name: '내화 등급', size: '3등급', st: '원문', refs: 'C27~C29', first: 3, sub: '불연·준불연·난연' },
    { short: '공기질', name: '공기질(방출)', size: '1', st: '원문', refs: 'C30', first: 3 },
    { name: '방수', size: '2', st: '없음', refs: 'C35' },
    { name: '흡음·차음', size: '~4', st: '없음', refs: 'C35' },
    { name: '미끄럼', size: '~3', st: '없음', refs: 'C35' },
  ] },
  { axis: '감각', note: '보이고 느껴지는 것', branches: [
    { name: '색', size: '4재료 × 4정도', st: '2차', refs: 'C26', first: 2 },
    { name: '줄눈 무늬', size: '9짝(외피)', st: '2차', refs: 'C25, C26', first: 2 },
    { name: '질감·광택', size: '~4', st: '없음', refs: 'C36', first: 2 },
    { short: '촉감', name: '촉감(따뜻함)', size: '~3', st: '없음', refs: 'C36' },
    { short: '소리', name: '소리(울림)', size: '~2', st: '없음', refs: 'C36' },
  ] },
];
const ST_ROLE = { 원문: 'zone', '2차': 'mass', 없음: 'ghost' };
const ST_SHORT = { 원문: '원문', '2차': '2차', 없음: '어림' };
const ST_TEXT = { 원문: '원문 있음', '2차': '2차·우리 시험', 없음: '어림뿐' };

function F1() {
  // 줄 = 축이 아니라 칸 = 축: 휴대폰 폭에서 글자가 들어가게 축 다섯을 세로 칸으로 둔다
  const W = 3.0, G = 0.25, H = 1.15, RH = 1.35, maxN = Math.max(...AXES.map((a) => a.branches.length));
  const top = 1.0 + 1.3 + maxN * RH, shapes = [];
  AXES.forEach((a, i) => {
    const x0 = i * (W + G), x1 = x0 + W, hy = top - 1.0;
    shapes.push(box(x0, hy, x1, top, 'cut'), text([(x0 + x1) / 2, hy + 0.5], a.axis, { size: 'l', anchor: 'middle' }));
    a.branches.forEach((b, j) => {
      const y1 = hy - 0.3 - j * RH, y0 = y1 - H;
      shapes.push(box(x0, y0, x1, y1, ST_ROLE[b.st]));
      if (b.first) shapes.push(line([[x0 - 0.08, y0 - 0.08], [x1 + 0.08, y0 - 0.08], [x1 + 0.08, y1 + 0.08], [x0 - 0.08, y1 + 0.08], [x0 - 0.08, y0 - 0.08]], 'accent'));
      shapes.push(text([x0 + 0.15, y1 - 0.35], (b.first ? '①②③'[b.first - 1] + ' ' : '') + (b.short || b.name)));
      shapes.push(text([x0 + 0.15, y0 + 0.3], `${b.size} · ${ST_SHORT[b.st]}`));
    });
  });
  shapes.push(box(0, 0.1, 0.5, 0.5, 'zone'), text([0.65, 0.3], '원문'), box(2.0, 0.1, 2.5, 0.5, 'mass'), text([2.65, 0.3], '2차·우리 시험'),
    box(5.6, 0.1, 6.1, 0.5, 'ghost'), text([6.25, 0.3], '어림뿐'),
    line([[8.2, 0.1], [8.7, 0.1], [8.7, 0.5], [8.2, 0.5], [8.2, 0.1]], 'accent'), text([8.85, 0.3], '먼저 팔 가지 ①②③'));
  return { width: r3(AXES.length * (W + G) - G), height: r3(top), shapes };
}
const mapTable = () => ({
  caption: '표 1. 마감 지도의 가지(그림 1 과 같은 데이터). 가짓수는 어림, 자료 상황은 이번 보고서가 확인한 것. ①②③ 은 먼저 팔 가지',
  head: ['축', '가지', '가짓수 어림', '자료 상황', '근거'],
  rows: AXES.flatMap((a) => a.branches.map((b) => [a.axis, (b.first ? '①②③'[b.first - 1] + ' ' : '') + b.name + (b.sub ? ` (${b.sub})` : ''), b.size, ST_TEXT[b.st], b.refs])),
});

// ---------- 그림 2: 세 깊이 ----------
// 벽 구체 x 0.5~0.7, 실은 오른쪽. 아래 판 y 0~0.21, 위 판 y 2.81~3.02. 바닥 바탕 0.105, 마루 0.012, 천장 2.4
// 개념도: 얇은 층이 보이게 두께를 키웠다(축척 없음). 벽 구체 x 0.6~0.9, 실은 오른쪽
const WX0 = 0.6, WX1 = 0.9, SL = 0.25, TOP = 2.35, R = 2.6, FIN = 0.07, BASE = 0.16, CEIL = 1.95;
function depthPanel(kind) {
  const s = [box(0, 0, R, SL, 'cut'), box(0, TOP, R, TOP + SL, 'cut')];
  if (kind === 'a') {
    s.push(box(WX0, SL, WX1, TOP, 'cut'), box(WX1, SL, R, TOP, 'space'));
    s.push(text([1.05, 1.95], '실: 침실'), text([1.05, 1.6], '바닥 = 강마루'), text([1.05, 1.3], '벽 = 벽지'), text([1.05, 1.0], '천장 = 도장'), text([1.05, 0.7], '걸레받이 = 목재'));
  } else if (kind === 'b') {
    s.push(box(WX0, SL, WX1, TOP, 'cut'));
    const f0 = SL + BASE, f1 = f0 + FIN, wf = WX1 + FIN;
    s.push(box(WX1, SL, R, f0, 'mass'), text([1.7, SL + 0.08], 'TOPPING'));
    s.push(box(wf + 0.04, f0, R, f1, 'zone'), text([1.7, f1 + 0.15], 'FLOORING'));
    s.push(box(WX1, f0, wf, CEIL, 'zone'), text([1.05, 1.45], 'CLADDING'));
    s.push(box(wf, f1, wf + 0.05, f1 + 0.22, 'accent'), text([1.05, 0.95], 'SKIRTINGBOARD'), line([[1.03, 0.9], [wf + 0.05, f1 + 0.15]], 'note'));
    s.push(box(wf, CEIL, R, CEIL + FIN, 'zone'), text([1.3, CEIL - 0.18], 'CEILING'));
    for (const x of [1.5, 2.3]) s.push(line([[x, CEIL + FIN], [x, TOP]], 'note'));
  } else {
    s.push(box(WX0 - 0.42, SL, WX0 - 0.36, TOP, 'zone'), box(WX0 - 0.36, SL, WX0, TOP, 'mass'), box(WX0, SL, WX1, TOP, 'cut'), box(WX1, SL, WX1 + FIN, TOP, 'zone'));
    s.push(box(WX1 + FIN, SL, R, SL + BASE, 'mass'), box(WX1 + FIN, SL + BASE, R, SL + BASE + FIN, 'zone'));
    s.push(text([1.1, 2.05], 'Outer finish'), line([[1.08, 2.05], [WX0 - 0.39, 1.95]], 'note'));
    s.push(text([1.1, 1.75], 'Insulation'), line([[1.08, 1.75], [WX0 - 0.18, 1.65]], 'note'));
    s.push(text([1.1, 1.45], 'LoadBearing'), line([[1.08, 1.45], [WX0 + 0.15, 1.4]], 'note'));
    s.push(text([1.1, 1.15], 'Inner finish'), line([[1.08, 1.15], [WX1 + 0.035, 1.1]], 'note'));
    s.push(text([1.1, 0.75], '판의 층: 바탕 + 마감'));
  }
  return s;
}
const F2 = () => ({ panels: [
  { title: '이름만: 실 마감표', width: R, height: TOP + SL, shapes: depthPanel('a') },
  { title: '마감 요소: IfcCovering', width: R, height: TOP + SL, shapes: depthPanel('b') },
  { title: '재료 층: IfcMaterialLayerSet', width: R, height: TOP + SL, shapes: depthPanel('c') },
] });

// ---------- 그림 3: 만나는 자리 단면 ----------
const BUILD = [['완충재', 0.02], ['경량기포', 0.04], ['모르타르', 0.045]]; // 합 0.105 (C37, 추정)
const BT = BUILD.reduce((a, b) => a + b[1], 0), MARU = 0.012;
function joinA() { // 벽–바닥. 슬래브 윗면 y 0.2
  const s = [], y0 = 0.2, W1 = 0.2, R = 0.9;
  s.push(box(0, 0, R, y0, 'cut'), box(0, y0, W1, 0.7, 'cut'));
  let y = y0; for (const [, t] of BUILD) { s.push(box(W1, y, R, y + t, 'mass')); y += t; }
  s.push(box(W1, y, W1 + 0.0125, 0.7, 'zone')); // 석고보드
  s.push(box(W1 + 0.0125 + 0.008, y, R, y + MARU, 'zone')); // 마루, 벽에서 0.008 띄움
  s.push(box(W1 + 0.0125, y + 0.002, W1 + 0.0125 + 0.012, y + 0.002 + 0.08, 'accent'));
  s.push(text([0.4, 0.6], '석고보드·벽지'), line([[0.39, 0.6], [W1 + 0.01, 0.55]], 'note'));
  s.push(text([0.4, 0.45], '걸레받이 0.08'), line([[0.39, 0.45], [W1 + 0.025, y + 0.05]], 'note'));
  s.push(text([0.5, y + 0.06], '마루'));
  s.push(dim([R, y0], [R, y + MARU], -0.04, `${r3(BT + MARU)}`));
  return s;
}
function joinB() { // 벽–천장. 위 슬래브 y 0.5~0.7
  const s = [], R = 0.9, W1 = 0.2, c = 0.22;
  s.push(box(0, 0.5, R, 0.7, 'cut'), box(0, 0, W1, 0.5, 'cut'));
  s.push(box(W1, 0, W1 + 0.0125, c, 'zone'));
  s.push(box(W1 + 0.0125, c, R, c + 0.0125, 'zone'));
  for (const x of [0.45, 0.8]) s.push(line([[x, c + 0.0125], [x, 0.5]], 'note'));
  s.push(poly([[W1 + 0.0125, c - 0.05], [W1 + 0.03, c - 0.05], [W1 + 0.0625, c - 0.005], [W1 + 0.0625, c], [W1 + 0.0125, c]], 'accent'));
  s.push(text([0.3, 0.1], '몰딩(반자돌림)'), line([[0.29, 0.12], [W1 + 0.04, c - 0.03]], 'note'));
  s.push(text([0.5, c + 0.07], '천장 판'), text([0.5, 0.4], '달대'));
  return s;
}
function joinC() { // 문 아래. 왼쪽 방(마루), 오른쪽 욕실(타일), 가운데 벽 두께 0.2 의 문턱
  const s = [], y0 = 0.2, R = 1.2, a = 0.5, b = 0.7, top = y0 + BT + MARU, wet = top - 0.03;
  s.push(box(0, 0, R, y0, 'cut'));
  s.push(box(0, y0, a, y0 + BT, 'mass'), box(0, y0 + BT, a, top, 'zone'));
  s.push(box(b, y0, R, wet - 0.01 - 0.003, 'mass'), box(b, wet - 0.013, R, wet - 0.01, 'accent'), box(b, wet - 0.01, R, wet, 'zone'));
  s.push(box(a, y0, b, top + 0.01, 'cut'));
  s.push(poly([[a + 0.03, top + 0.01], [a + 0.07, top + 0.01], [a + 0.07, top + 0.33], [a + 0.03, top + 0.33]], 'ghost'));
  s.push(text([0.05, top + 0.06], '방: 마루'), text([b + 0.05, wet + 0.05], '욕실: 타일'));
  s.push(text([b + 0.05, y0 + 0.02], '방수층'), line([[b + 0.2, y0 + 0.05], [b + 0.25, wet - 0.012]], 'note'));
  s.push(text([a + 0.12, top + 0.3], '문턱 = 나눔선'), line([[a + 0.1, top + 0.3], [a + 0.1, top + 0.02]], 'accent'));
  s.push(dim([R, wet], [R, top], -0.05, '0.03'));
  return s;
}
const F3 = () => ({ panels: [
  { title: '벽–바닥: 걸레받이', width: 0.9, height: 0.75, shapes: joinA() },
  { title: '벽–천장: 몰딩', width: 0.9, height: 0.75, shapes: joinB() },
  { title: '문 아래: 높이 차와 나눔선', width: 1.2, height: 0.75, shapes: joinC() },
] });

// ---------- 그림 4: 가장자리 읽어내기 ----------
// 실 경계는 안쪽 면(마감 면). 반시계 방향. 문은 실 경계 위의 구간
const ROOMS = [
  { id: 'R1', name: '방', pts: [[0.2, 0.2], [4.2, 0.2], [4.2, 2.2], [2.8, 2.2], [2.8, 3.4], [0.2, 3.4]],
    finish: { 바닥: '마루', 걸레받이: '목재', 벽: '벽지', 천장: '도장' } },
  { id: 'R2', name: '욕실', pts: [[3.0, 2.4], [4.2, 2.4], [4.2, 3.4], [3.0, 3.4]],
    finish: { 바닥: '타일', 걸레받이: '없음', 벽: '타일', 천장: '판' } },
];
const OUTSIDE = { id: '복도', finish: { 바닥: '마루' } };
const DOORS = [
  { id: 'D1', between: ['R1', '복도'], at: [[0.8, 0.2], [1.7, 0.2]], wall: [[0.8, 0], [1.7, 0.2]] },
  { id: 'D2', between: ['R1', 'R2'], at: [[2.8, 2.6], [2.8, 3.3]], wall: [[2.8, 2.6], [3.0, 3.3]] },
];
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function derive() {
  const out = { rooms: [], dividers: [] };
  for (const r of ROOMS) {
    const n = r.pts.length; let per = 0, inner = 0, outer = 0; const corners = [];
    for (let i = 0; i < n; i++) {
      const a = r.pts[(i + n - 1) % n], b = r.pts[i], c = r.pts[(i + 1) % n];
      per += len(b, c);
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      // 반시계 다각형: 왼쪽으로 꺾이면(cross > 0) 실 안에서 본 안 모서리, 오른쪽이면 밖 모서리
      if (cross > 0) inner++; else outer++;
      corners.push({ at: b, kind: cross > 0 ? '안' : '밖' });
    }
    const doorW = DOORS.filter((d) => d.between.includes(r.id)).reduce((s, d) => s + len(d.at[0], d.at[1]), 0);
    const skirting = r.finish.걸레받이 === '없음' ? 0 : per - doorW;
    out.rooms.push({ id: r.id, name: r.name, perimeter: r3(per), doorWidth: r3(doorW), skirting: r3(skirting), inner, outer, corners });
  }
  const fin = (id) => (ROOMS.find((r) => r.id === id) || OUTSIDE).finish.바닥;
  for (const d of DOORS) { const [a, b] = d.between.map(fin); out.dividers.push({ door: d.id, between: d.between, floors: [a, b], line: a !== b }); }
  return out;
}
// 걸레받이 선: 실 경계를 안쪽으로 0.06 밀고 문 구간을 뺀다(직교 평면만)
function skirtingLines(r) {
  const n = r.pts.length, o = 0.06, segs = [];
  const off = r.pts.map((b, i) => { // 직교 다각형 꼭짓점을 안쪽으로 민다
    const a = r.pts[(i + n - 1) % n], c = r.pts[(i + 1) % n];
    const nA = [-(b[1] - a[1]) / len(a, b), (b[0] - a[0]) / len(a, b)], nC = [-(c[1] - b[1]) / len(b, c), (c[0] - b[0]) / len(b, c)];
    return [b[0] + (nA[0] + nC[0]) * o, b[1] + (nA[1] + nC[1]) * o];
  });
  for (let i = 0; i < n; i++) {
    const a = off[i], b = off[(i + 1) % n]; let cuts = [[0, 1]];
    for (const d of DOORS.filter((d) => d.between.includes(r.id))) {
      const [p, q] = d.at, horiz = Math.abs(a[1] - b[1]) < 1e-9, sameLine = horiz ? Math.abs(p[1] - q[1]) < 1e-9 && Math.abs(p[1] - r.pts[i][1]) < 1e-9 : Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[0] - r.pts[i][0]) < 1e-9;
      if (!sameLine) continue;
      const k = horiz ? 0 : 1, t0 = (Math.min(p[k], q[k]) - a[k]) / (b[k] - a[k]), t1 = (Math.max(p[k], q[k]) - a[k]) / (b[k] - a[k]);
      const [lo, hi] = [Math.min(t0, t1), Math.max(t0, t1)];
      cuts = cuts.flatMap(([u, v]) => (hi <= u || lo >= v ? [[u, v]] : [[u, lo], [hi, v]].filter(([x, y]) => y - x > 1e-6)));
    }
    for (const [u, v] of cuts) segs.push([[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]]);
  }
  return segs;
}
const WALLS = [[0, 0, 0.8, 0.2], [1.7, 0, 4.4, 0.2], [0, 3.4, 4.4, 3.6], [0, 0.2, 0.2, 3.4], [4.2, 0.2, 4.4, 3.4], [2.8, 2.2, 4.2, 2.4], [2.8, 2.4, 3.0, 2.6], [2.8, 3.3, 3.0, 3.4]];
function planBase(showFinish) {
  const s = WALLS.map(([a, b, c, d]) => box(a, b, c, d, 'cut'));
  for (const r of ROOMS) s.push(poly(r.pts, 'space'));
  s.push(line([[0.8, 0.2], [0.8, 1.1]], 'opening'), line([[2.8, 2.6], [2.1, 2.6]], 'opening'));
  if (showFinish) {
    s.push(text([0.5, 2.6], '방'), text([0.5, 2.25], '바닥 마루 · 벽 벽지'), text([0.5, 1.9], '걸레받이 목재'));
    s.push(text([3.15, 3.0], '욕실'), text([3.15, 2.7], '타일'));
  }
  s.push(text([1.9, 0.5], showFinish ? '문 너머 복도: 마루' : '복도 문: 같은 마루, 선 없음'));
  return s;
}
function F4(res) {
  const a = planBase(true), b = planBase(false);
  for (const r of ROOMS) if (r.finish.걸레받이 !== '없음') for (const sg of skirtingLines(r)) b.push(line(sg, 'accent'));
  for (const rr of res.rooms) for (const c of rr.corners) b.push(dot(c.at, '', c.kind === '밖' ? 'accent' : 'note'));
  b.push(text([3.0, 1.85], '밖 모서리'));
  for (const d of res.dividers) if (d.line) { const [[x0, y0], [x1, y1]] = DOORS.find((q) => q.id === d.door).wall; const xm = (x0 + x1) / 2; b.push(box(xm - 0.03, y0, xm + 0.03, y1, 'accent')); }
  b.push(text([0.6, 1.3], `걸레받이 ${res.rooms[0].skirting} m`), text([1.4, 3.8], '나눔선(문턱)'), line([[2.5, 3.75], [2.9, 3.3]], 'note'));
  return { panels: [
    { title: '기록한 것: 실 둘, 문 둘, 실 마감표', width: 4.4, height: 4.1, shapes: a },
    { title: '읽어낸 것: 걸레받이, 모서리, 나눔선', width: 4.4, height: 4.0, shapes: b },
  ], flow: true };
}

// ---------- 그림 5: 먼저 팔 가지와 카드 후보 ----------
function F5() {
  // 왼쪽: 먼저 팔 가지, 가운데: 카드 후보, 오른쪽: 이어지는 저장소의 일. ③ 은 카드 A 의 검사 칸으로 들어간다
  const rows = [
    ['③ 법규 등급', 'A 실 마감표 v0', '#141 · 마감표 도서'],
    ['① 자리·가장자리', 'B 가장자리 v0', '#148 · IfcCovering'],
    ['② 감각', 'C 실 안 감각 v0', '#152 · #161 뷰어'],
  ];
  const s = [], W = 4.4, H = 0.9, X = [0, 5.4, 10.8], top = 4.6, mid = (i) => top - i * 1.4 - H / 2;
  rows.forEach((r, i) => {
    const y1 = top - i * 1.4, y0 = y1 - H;
    r.forEach((t, k) => { s.push(box(X[k], y0, X[k] + W, y1, k === 1 ? 'zone' : 'mass'), text([X[k] + 0.25, (y0 + y1) / 2], t)); });
    s.push(arrow([[X[0] + W, mid(i)], [X[1], mid(i)]], i === 0 ? 'accent' : 'note'), arrow([[X[1] + W, mid(i)], [X[2], mid(i)]]));
  });
  s.push(arrow([[X[0] + W, mid(1) + 0.2], [X[1], mid(0) - 0.25]]));
  s.push(text([X[0] + W + 0.05, top + 0.2], '검사 칸'));
  s.push(box(0, 0, 15.2, 0.7, 'ghost'), text([0.25, 0.35], '뒤로: 재료 목록 · 공법 · 흡음·미끄럼·촉감·소리'));
  return { width: 15.2, height: 5.0, shapes: s };
}

// ---------- 그림 6: 마감 층 3D ----------
function F6() {
  const parts = [], L = 2.4, T = 0.2, H0 = -SL;
  const put = (id, label, info, outline, z, tone, from) => parts.push({ id, label, info, outline: P(outline), z: z.map(r3), tone, from });
  const B = 0.0125, F0 = BT, F1 = BT + MARU, C = 2.3;
  put('S', '바닥판(구체)', '철근콘크리트 0.21. 마감이 아니다', rect(-T, -T, L, L), [H0, 0], 'slab', 1);
  put('W', '벽(구체)', '철근콘크리트 0.2. 모델에서는 한 겹(D-208)', rect(-T, -T, L, 0), [0, 2.6], 'wall', 1);
  put('W', '벽(구체)', '철근콘크리트 0.2. 모델에서는 한 겹(D-208)', rect(-T, 0, 0, L), [0, 2.6], 'wall', 1);
  put('TOP', '바닥 바탕 TOPPING', `완충재 0.02 + 경량기포 0.04 + 모르타르 0.045 = ${r3(BT)}`, rect(0, 0, L, L), [0, F0], 'd', 2);
  put('CL', '벽 마감 CLADDING', '석고보드 0.0125 + 벽지. 바닥 바탕 위에서 천장까지', rect(0, 0, L, B), [F0, C], 'c', 3);
  put('CL', '벽 마감 CLADDING', '석고보드 0.0125 + 벽지. 바닥 바탕 위에서 천장까지', rect(0, B, B, L), [F0, C], 'c', 3);
  put('FL', '바닥 마감 FLOORING', `마루 ${MARU}. 벽 마감에서 0.008 띄워 깐다`, rect(B + 0.008, B + 0.008, L, L), [F0, F1], 'a', 4);
  put('SK', '걸레받이 SKIRTINGBOARD', '높이 0.08, 두께 0.012. 벽 마감과 마루 사이 틈을 덮는다', rect(B, B, L, B + 0.012), [F0 + 0.002, F0 + 0.082], 'accent', 5);
  put('SK', '걸레받이 SKIRTINGBOARD', '높이 0.08, 두께 0.012. 벽 마감과 마루 사이 틈을 덮는다', rect(B, B + 0.012, B + 0.012, L), [F0 + 0.002, F0 + 0.082], 'accent', 5);
  put('CE', '천장 CEILING', '달대 천장 판 0.0125, 천장 높이(마루 위) ' + r3(C - F1), rect(B, B, L, L), [C, C + 0.0125], 'b', 6);
  for (const [x, y] of [[0.8, 0.8], [1.8, 0.8], [0.8, 1.8], [1.8, 1.8]]) put('HG', '달대', '천장 판을 위층 바닥판에 매단다', rect(x - 0.015, y - 0.015, x + 0.015, y + 0.015), [C + 0.0125, 2.6], 'column', 6);
  put('MO', '몰딩 MOLDING', '반자돌림 0.05 × 0.05. 벽 마감과 천장 판의 안 모서리를 덮는다', rect(B, B, L, B + 0.05), [C - 0.05, C], 'accent', 7);
  put('MO', '몰딩 MOLDING', '반자돌림 0.05 × 0.05. 벽 마감과 천장 판의 안 모서리를 덮는다', rect(B, B + 0.05, B + 0.05, L), [C - 0.05, C], 'accent', 7);
  put('UP', '위층 바닥판', '옅게 그렸다', rect(-T, -T, L, L), [2.6, 2.81], 'ghost', 1);
  return {
    view: [2.35, 0.45],
    steps: [
      { n: 1, text: '구체: 바닥판과 벽 두 장' },
      { n: 2, text: '바닥 바탕(TOPPING) 0.105' },
      { n: 3, text: '벽 마감(CLADDING): 석고보드 + 벽지' },
      { n: 4, text: '바닥 마감(FLOORING): 마루 0.012' },
      { n: 5, text: '걸레받이(SKIRTINGBOARD)' },
      { n: 6, text: '천장(CEILING): 달대와 판' },
      { n: 7, text: '몰딩(MOLDING)' },
    ],
    legend: [{ tone: 'wall', label: '구체' }, { tone: 'd', label: '바탕' }, { tone: 'c', label: '벽 마감' }, { tone: 'a', label: '바닥 마감' }, { tone: 'b', label: '천장' }, { tone: 'accent', label: '가장자리' }],
    parts,
  };
}

// ---------- 쓰기 ----------
const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
const cap = (id) => data.figures.find((f) => f.id === id);
const res = derive();
const fig = (id, view, body) => ({ id, view, wide: true, caption: cap(id).caption, ...body });
data.figures = [
  fig('F1', 'diagram', F1()), fig('F2', 'diagram', F2()), fig('F3', 'section', F3()),
  fig('F4', 'plan', F4(res)), fig('F5', 'diagram', F5()), fig('F6', 'model', { model: F6() }),
];
for (const s of data.sections) for (const b of s.body) if (b && b.gen === 'map') b.table = mapTable();
const g = data.claims.reduce((m, c) => ((m[c.grade] = (m[c.grade] || 0) + 1), m), {});
const nb = AXES.reduce((s, a) => s + a.branches.length, 0);
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ branches: nb, edges: res, grades: g }, null, 2) + '\n');
writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');
console.log(`가지 ${nb}, 걸레받이 ${res.rooms.map((r) => `${r.name} ${r.skirting}`).join(', ')}, 모서리 ${res.rooms.map((r) => `${r.name} 안 ${r.inner} 밖 ${r.outer}`).join(', ')}, 나눔선 ${res.dividers.filter((d) => d.line).length}/${res.dividers.length}, 등급 ${JSON.stringify(g)}`);
