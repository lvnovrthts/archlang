#!/usr/bin/env node
// #137 보고서 생성: pairs.mjs 를 돌려 표와 도판을 만들고 data.json 과 results.json 을 쓴다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, PAIRS, BUNDLE, COUPLED, RAMP, WALL_W } from './pairs.mjs';
import { intersect, bar, term, samplePlan } from './interval.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
const strip = (k, v) => (k === 'bars' || k === 'terms' ? undefined : v === Infinity ? 'inf' : v === -Infinity ? '-inf' : v);
writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, strip, 1) + '\n');

const r2 = (x) => Math.round(x * 100) / 100;
const f2 = (x) => (Number.isFinite(x) ? String(r2(x)) : x > 0 ? '∞' : '−∞');
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const line = (points, role = 'note', o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const text = (at, t, size = 's', o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size, ...o });
const rect = (x, y, w, h, role, o = {}) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, o);
const dot = (at, t = '', role) => ({ kind: 'dot', at: [r2(at[0]), r2(at[1])], text: t, ...(role ? { role } : {}) });
const P = Object.fromEntries(R.pairs.map((p) => [p.id, p]));
const PD = Object.fromEntries(PAIRS.map((p) => [p.id, p]));
const [A, B] = R.bundle;
const FX = Object.fromEntries(R.fixed.map((f) => [f.id, f]));
const S = R.samples;
const SHORT = {
  P1: ['주차 3대', '라멘'], P2: ['필로티 주차', '필로티'], P3: ['곧은 계단', '지하 주차 층'], P4: ['들어올리기', '기단과 탑'],
  P5: ['교목', '램프 27.17 m'], P6: ['2인 방', '벽식'], P7: ['양쪽 주차', '판상형 동'],
};

// ---------- 구간 한 줄 그리기 ----------
// 한 줄: 위에 제목, 막대 둘(이상), 아래 축. 값 v → 가로 좌표
const X0 = 7.6, XW = 23.4;
function intervalRow(y, bars, range, title, shortNames, o = {}) {
  const [r0, r1] = range;
  const X = (v) => X0 + ((Math.max(r0, Math.min(r1, v)) - r0) / (r1 - r0)) * XW;
  const S = [];
  const x = intersect(bars);
  const bh = 0.62, gap = 0.95;
  const yb = (i) => y - 0.9 - i * gap;
  const yAxis = yb(bars.length - 1) - 0.75;
  if (title) S.push(text([0.1, y], title, 's', { anchor: 'start' }));
  // 남은 구간(칠함) 또는 틈
  if (!x.empty) S.push(rect(X(x.lo), yAxis, Math.max(0.06, X(x.hi) - X(x.lo)), yb(0) + bh / 2 + 0.15 - yAxis, 'zone'));
  bars.forEach((b, i) => {
    const lo = b.lo.v, hi = b.hi.v;
    const x1 = X(lo), x2 = X(hi);
    S.push(rect(x1, yb(i) - bh / 2, Math.max(0.05, x2 - x1), bh, o.ghost?.[i] ? 'ghost' : 'mass', { label: '' }));
    S.push(text([X0 - 0.3, yb(i)], shortNames[i], 's', { anchor: 'end' }));
    if (Number.isFinite(lo) && lo > r0) S.push(text([x1 - 0.12, yb(i)], f2(lo), 's', { anchor: 'end' }));
    else if (!Number.isFinite(lo) || lo < r0) S.push(text([x1 + 0.15, yb(i)], '←', 's', { anchor: 'start' }));
    if (Number.isFinite(hi) && hi <= r1) S.push(text([x2 + 0.12, yb(i)], f2(hi), 's', { anchor: 'start' }));
    else S.push(text([x2 - 0.15, yb(i)], '→', 's', { anchor: 'end' }));
  });
  if (x.empty) {
    S.push(line([[X(x.hi), yAxis + 0.15], [X(x.hi), yb(0) + 0.5]], 'accent'), line([[X(x.lo), yAxis + 0.15], [X(x.lo), yb(0) + 0.5]], 'accent'));
    S.push(text([(X(x.hi) + X(x.lo)) / 2, yb(0) + 0.75], `틈 ${f2(-x.width)}`, 's', { role: 'accent' }));
  } else {
    // 묶는 끝 표시
    S.push(line([[X(x.lo), yAxis], [X(x.lo), yb(0) + 0.5]], 'accent'), line([[X(x.hi), yAxis], [X(x.hi), yb(0) + 0.5]], 'accent'));
  }
  // 축
  S.push(line([[X0, yAxis], [X0 + XW, yAxis]], 'note'));
  const step = o.step || niceStep(r1 - r0);
  for (let v = Math.ceil(r0 / step) * step; v <= r1 + 1e-9; v += step) {
    S.push(line([[X(v), yAxis], [X(v), yAxis - 0.15]], 'note'), text([X(v), yAxis - 0.45], String(r2(v)), 's'));
  }
  return { shapes: S, bottom: yAxis - 0.8 };
}
function shiftY(shapes, dy) {
  return shapes.map((s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [x, r2(y + dy)]) } : { ...s, at: [s.at[0], r2(s.at[1] + dy)] }));
}
function niceStep(span) {
  for (const s of [0.1, 0.2, 0.25, 0.5, 1, 2, 5]) if (span / s <= 10) return s;
  return 10;
}

// ---------- F1 조건부 짝 일곱의 구간 ----------
function figPairs() {
  let y = 37.2;
  const shapes = [];
  for (const p of PAIRS) {
    const r = R.pairs.find((q) => q.id === p.id);
    const tag = r.verdict === '조건부' ? `남은 폭 ${f2(r.width)}` : r.verdict === '빠듯함' ? `빠듯함 ${f2(r.width)}` : `빔 → ${r.verdict}`;
    const row = intervalRow(y, p.bars, p.range, `${p.id} ${p.dim} · ${tag}`, SHORT[p.id]);
    shapes.push(...row.shapes);
    y = row.bottom - 0.5;
  }
  const dy = -(y + 0.2);
  return { id: 'F1', view: 'diagram', wide: true, width: 31.6, height: r2(37.6 + dy), shapes: shiftY(shapes, dy) };
}

// ---------- F2 막대 하나를 줄였을 때(P1) ----------
function figShrink() {
  const base = PD.P1.bars;
  const T = (v, n, g = '원문확인', k = '기준') => term(v, n, g, k, 'C13');
  const variants = [
    ['(a) 그대로: 8.1 ~ 12', base, [false, false]],
    ['(b) 주차를 4대로: 아래끝 10.6', [bar('주차 4대', 'n', [term(10, '', '원문확인', '법', 'C1'), term(0.6, '', '추정', '어림', 'C8')], []), base[1]], [true, false]],
    ['(c) 라멘 위끝을 8.0 으로: 빈다', [base[0], bar('라멘', 'd', [T(6, '')], [T(8.0, '')])], [false, true]],
  ];
  let y = 14.2;
  const shapes = [];
  variants.forEach(([title, bars, ghost], i) => {
    const row = intervalRow(y, bars, [5, 14], title, i === 1 ? ['주차 4대', '라멘'] : i === 2 ? ['주차 3대', '라멘 ~8.0'] : SHORT.P1, { ghost, step: 1 });
    shapes.push(...row.shapes);
    y = row.bottom - 0.5;
  });
  const dy = -(y + 0.2);
  return { id: 'F2', view: 'diagram', wide: true, width: 31.6, height: r2(14.6 + dy), shapes: shiftY(shapes, dy) };
}

// ---------- F3 묶음의 단면 쌓기: 지면에서 지하 1층 바닥까지 ----------
function figStack() {
  const cols = [
    ['A 최소 춤', A], ['B 어림 춤', B], ['B + 대관목', FX['B+shrub']], ['B + 무량판', FX['B+flat']], ['B + 램프 +2', FX['B+ramp']],
  ];
  const S = [];
  const W = 3.2, G = 1.6, ox = 3.2;
  const Y = (d) => 6 - d * 1.2; // 깊이 d(m) → 그림 y. 0 = 지면
  S.push(line([[0.2, Y(0)], [ox + cols.length * (W + G), Y(0)]], 'note'), text([0.2, Y(0) + 0.4], '지면 0', 's', { anchor: 'start' }));
  for (const d of [1, 2, 3, 4]) S.push(text([0.2, Y(d)], `−${d}`, 's', { anchor: 'start' }), line([[1.3, Y(d)], [1.6, Y(d)]], 'note'));
  cols.forEach(([name, c], i) => {
    const x = ox + i * (W + G);
    const soil = c.bars[0].lo.terms[0].v, drain = 0.1, beamD = c.bars[0].lo.terms[3].v, clear = c.bars[0].lo.terms[2].v;
    let d = 0;
    const seg = (h, role, label) => { S.push(rect(x, Y(d + h), W, h * 1.2, role, label ? { label } : {})); d += h; };
    seg(soil, 'space', `흙 ${r2(soil)}`);
    seg(drain, 'ghost');
    seg(beamD, 'cut', '');
    S.push(text([x + W + 0.1, Y(d - beamD / 2)], `${r2(beamD)}`, 's', { anchor: 'start' }));
    seg(clear, 'mass', `맑은 ${r2(clear)}`);
    // 램프가 닿는 깊이
    const ok = c.verdict !== '미정(끝값 확인)';
    S.push(line([[x - 0.4, Y(c.Dmax)], [x + W + 0.4, Y(c.Dmax)]], 'accent'));
    S.push(text([x + W / 2, Y(c.needAtXlo) - 0.5], `${r2(c.needAtXlo)}`, 's'));
    S.push(text([x + W / 2, Y(0) + 1.5], name, 's'), text([x + W / 2, Y(0) + 0.75], ok ? `남음 ${r2(c.width)}` : `모자람 ${r2(c.gap)}`, 's', ok ? {} : { role: 'accent' }));
  });
  return { id: 'F3', view: 'diagram', wide: true, width: ox + cols.length * (W + G), height: 8.6, shapes: S.map((s) => (s.kind === 'text' ? s : s)) };
}

// ---------- F4 묶음의 (x, D) 평면: 결합 조건을 다각형으로 ----------
function figRegion() {
  const X = (x) => 2 + (x - 7) * 3.2, Yd = (D) => 1.6 + (D - 3.6) * 14;
  const panelOf = (c, title) => {
    const S = [];
    // 축
    S.push(line([[X(7), Yd(3.6)], [X(12.6), Yd(3.6)]], 'note'), line([[X(7), Yd(3.6)], [X(7), Yd(4.45)]], 'note'));
    for (const x of [8, 9, 10, 11, 12]) S.push(line([[X(x), Yd(3.6)], [X(x), Yd(3.6) - 0.15]], 'note'), text([X(x), Yd(3.6) - 0.5], String(x), 's'));
    for (const D of [3.7, 3.9, 4.1, 4.3]) S.push(text([X(7) - 0.2, Yd(D)], String(D), 's', { anchor: 'end' }), line([[X(7), Yd(D)], [X(7) + 0.15, Yd(D)]], 'note'));
    // 제약선: x 범위, D 위끝(램프), D 아래끝(x 에 매달림)
    S.push(line([[X(8.1), Yd(3.6)], [X(8.1), Yd(4.45)]], 'axis'), line([[X(12), Yd(3.6)], [X(12), Yd(4.45)]], 'axis'));
    S.push(line([[X(7), Yd(c.Dmax)], [X(12.6), Yd(c.Dmax)]], 'beyond'), text([X(12.55), Yd(c.Dmax) + 0.3], '램프', 's', { anchor: 'end' }));
    const lo = (x) => c.K + x / c.r;
    const x0 = 7, x1 = Math.min(12.6, c.r * (4.45 - c.K));
    S.push(line([[X(x0), Yd(lo(x0))], [X(x1), Yd(lo(x1))]], 'beyond'), text([X(7.15), Yd(lo(7.15)) + 0.45], `D ≥ ${r2(c.K)} + x/${c.r}`, 's', { anchor: 'start' }));
    if (c.poly.length >= 3) S.push(poly(c.poly.map(([x, D]) => [X(x), Yd(D)]), 'zone'));
    else S.push(text([X(10), Yd(3.8)], `빔: 모자람 ${r2(c.gap)}`, 's', { role: 'accent' }));
    S.push(text([X(7) + 0.1, Yd(4.45) + 0.4], 'D(m)', 's', { anchor: 'start' }), text([X(12.6), Yd(3.6) - 1.05], 'x(m)', 's', { anchor: 'end' }));
    return { title, width: 21, height: 14.6, shapes: S };
  };
  return {
    id: 'F4', view: 'diagram', wide: true,
    panels: [panelOf(A, `A 최소 춤: x ≤ ${A.x[1]}`), panelOf(B, 'B 어림 춤: 빈다'), panelOf(FX['B+flat'], 'B + 무량판: x 전 구간')],
  };
}

// ---------- F5 구간으로 못 적는 조건: (a) 정수배 펼침 (b) 방 크기 계단 경계 ----------
function figCoupled() {
  const N1 = R.coupled.N1;
  const Xw = (w) => 3.2 + (w - 2.5) * 4.2;
  const a = [];
  a.push(line([[Xw(2.5), 0.8], [Xw(6.5), 0.8]], 'note'));
  for (const w of [3, 4, 5, 6]) a.push(line([[Xw(w), 0.8], [Xw(w), 0.65]], 'note'), text([Xw(w), 0.3], String(w), 's'));
  a.push(rect(Xw(3), 1.1, Xw(6) - Xw(3), 0.5, 'ghost'), text([Xw(2.5) - 0.2, 1.35], '벽식 3~6', 's', { anchor: 'end' }));
  N1.parts.forEach((q, i) => {
    const y = 2.2 + i * 1.0;
    a.push(rect(Xw(q.wlo), y, Math.max(0.08, Xw(q.whi) - Xw(q.wlo)), 0.5, 'mass'), text([Xw(2.5) - 0.2, y + 0.25], `k = ${q.k}`, 's', { anchor: 'end' }));
    a.push(text([Xw(q.whi) + 0.15, y + 0.25], `x ${r2(q.xlo)}~${r2(q.xhi)}`, 's', { anchor: 'start' }));
  });
  for (const [g0, g1] of N1.gaps) {
    a.push(rect(Xw(g0), 0.8, Xw(g1) - Xw(g0), 4.4, 'zone'));
    a.push(text([Xw(g1) + 0.1, 5.5], `틈 ${g0}~${g1}`, 's', { role: 'accent', anchor: 'start' }));
  }
  a.push(text([Xw(6.5), 0.3], 'w(m)', 's', { anchor: 'end' }));
  // (b) 2인 방: 너비 × 깊이 계단 경계(research/cases/fit heat.json)
  const STAIR = [[2.7, 3.5], [3.5, 2.7], [3.9, 2.6], [4.2, 2.6]];
  const Xr = (w) => 1.8 + (w - 2.0) * 3.6, Yr = (d) => 0.8 + (d - 2.0) * 3.2;
  const b = [];
  b.push(line([[Xr(2), Yr(2)], [Xr(4.4), Yr(2)]], 'note'), line([[Xr(2), Yr(2)], [Xr(2), Yr(4.3)]], 'note'));
  for (const w of [2.5, 3, 3.5, 4]) b.push(text([Xr(w), Yr(2) - 0.45], String(w), 's'), line([[Xr(w), Yr(2)], [Xr(w), Yr(2) - 0.15]], 'note'));
  for (const d of [2.5, 3, 3.5, 4]) b.push(text([Xr(2) - 0.2, Yr(d)], String(d), 's', { anchor: 'end' }));
  const top = 4.2;
  const reg = [[Xr(2.7), Yr(top)], [Xr(2.7), Yr(3.5)], [Xr(3.5), Yr(3.5)], [Xr(3.5), Yr(2.7)], [Xr(3.9), Yr(2.7)], [Xr(3.9), Yr(2.6)], [Xr(4.2), Yr(2.6)], [Xr(4.2), Yr(top)]];
  b.push(poly(reg, 'zone'));
  b.push(rect(Xr(2.7), Yr(2.6), Xr(4.2) - Xr(2.7), Yr(top) - Yr(2.6), 'ghost'));
  b.push(line([[Xr(2), Yr(3.0)], [Xr(4.4), Yr(3.0)]], 'accent'), text([Xr(2.05), Yr(3.0) - 0.4], '깊이 3.0 → w ≥ 3.5', 's', { anchor: 'start' }));
  b.push(text([Xr(4.4), Yr(2) - 1.0], '너비 w', 's', { anchor: 'end' }), text([Xr(2) + 0.1, Yr(4.3) + 0.35], '깊이 d', 's', { anchor: 'start' }));
  for (const [w, d] of STAIR.slice(0, 3)) b.push(dot([Xr(w), Yr(d)]));
  return {
    id: 'F5', view: 'diagram', wide: true,
    panels: [{ title: 'x = k·w 를 k 로 펼침', width: 22, height: 6.2, shapes: a }, { title: '2인 방의 계단 경계', width: 11, height: 8.4, shapes: b }],
  };
}

// ---------- F6 치수 몇 벌: 꺾임과 점 조건 ----------
function figSamples() {
  const X = (x) => 2.4 + (x - 8.1) * 6.6;
  const S0 = [];
  const stalls = (x) => Math.floor((x - 0.6) / 2.5 + 1e-9);
  // 결과 띠 셋: 대수, 묶음 A, 벽 줄
  const bands = [
    ['대수', [[8.1, 10.6, '3대'], [10.6, 12, '4대']]],
    ['묶음 A', [[8.1, S.xmaxA, '됨'], [S.xmaxA, 12, '안 됨']]],
    ['벽 줄 4.5', [[8.1, 8.95, '어긋남'], [8.95, 9.05, ''], [9.05, 12, '어긋남']]],
  ];
  bands.forEach(([name, segs], i) => {
    const y = 5.2 - i * 1.2;
    S0.push(text([2.2, y + 0.42], name, 's', { anchor: 'end' }));
    segs.forEach(([a, b, t], j) => {
      const on = t === '3대' || t === '됨' || t === '';
      S0.push(rect(X(a), y, X(b) - X(a), 0.85, on ? 'zone' : 'mass'));
      if (t) S0.push(text([(X(a) + X(b)) / 2, y + 0.42], t, 's'));
    });
  });
  S0.push(text([X(9.0), 2.35], '9.0 맞음', 's', { role: 'accent' }));
  const axisY = 1.3;
  S0.push(line([[X(8.1), axisY], [X(12), axisY]], 'note'));
  for (const v of [8.1, 9, 10, 11, 12]) S0.push(text([X(v), axisY - 0.45], String(v), 's'));
  for (const p of S.plan) S0.push(dot([X(p), axisY]));
  for (const p of S.plain) S0.push(line([[X(p), axisY - 0.9], [X(p), axisY - 1.25]], 'accent'));
  S0.push(text([X(12) + 0.6, axisY], `${S.plan.length}벌`, 's', { anchor: 'start' }), text([X(12) + 0.6, axisY - 1.1], `${S.plain.length}벌`, 's', { anchor: 'start', role: 'accent' }));
  return { id: 'F6', view: 'diagram', wide: true, width: 31, height: 6.9, shapes: S0.map((s) => ({ ...s, ...(s.kind === 'polygon' || s.kind === 'polyline' ? { points: s.points.map(([x, y]) => [x, r2(y + 0.6)]) } : { at: [s.at[0], r2(s.at[1] + 0.6)] }) })) };
}

const FIGS = [figPairs(), figShrink(), figStack(), figRegion(), figCoupled(), figSamples()];
const CAP = {
  F1: `조건부 짝 일곱의 허용 구간. 줄마다 가로축이 치수 하나(단위 m)이고, 회색 막대는 형식 하나가 허용하는 구간, 파란 칸은 두 막대가 겹쳐 남은 구간, 파란 세로선은 그 구간을 묶는 끝이다. 화살표는 그쪽 끝이 없다는 뜻이다. P3 과 P7 은 막대가 떨어져 틈이 생겼다. 틈을 만든 끝에 2차자료나 추정이 있어 "불가" 가 아니라 "미정(끝값 확인)" 이다. P5 는 남은 폭이 ${f2(P.P5.width)} m 로 가장 좁다. 값과 출처는 표 1(C1~C18, C21~C23).`,
  F2: `막대 하나를 줄였을 때 결과가 바뀌는 자리(P1, 지하 기둥 간격). (a) 그대로면 주차 3대의 아래끝 8.1 과 라멘의 위끝 12 가 구간을 묶는다 (b) 한 칸에 4대를 넣으려 주차 막대를 10.6 으로 줄이면 남은 폭이 ${r2(12 - 10.6)} 로 준다 (c) 라멘의 위끝을 8.0 으로 줄이면 주차의 아래끝 8.1 을 지나 구간이 빈다. 묶지 않는 끝(라멘의 아래끝 6)은 8.1 까지 올려도 결과가 그대로다. 옅은 막대가 바꾼 막대다(C1, C8, C13).`,
  F3: `묶음(지하 주차 + 위층 라멘 + 지하 위 교목 + 램프)을 지면에서 지하 1층 바닥까지 쌓은 단면 기둥. 위부터 흙(옅은 칸), 배수층, 보 춤(굵은 테두리 칸), 차가 지나는 맑은 높이(회색 칸)다. 파란 가로선은 대지 안 램프(${RAMP.L} m, 17%)가 닿는 깊이 ${A.Dmax} m 다. A 는 기준의 최소 춤(l/18.5)이라 ${A.width} m 남고, B 는 흙을 이는 보의 어림 춤(l/12)이라 ${B.gap} m 모자란다. 오른쪽 셋은 B 에 고칠 방법을 하나씩 넣은 것이다: 지하 위를 대관목으로(흙 0.45), 무량판(l/30), 램프 2 m 늘림. 기둥 간격은 8.1 로 두었다(C5~C12, C25).`,
  F4: `같은 묶음을 기둥 간격 x 와 지하 깊이 D 의 평면에 그렸다. 세로 일점쇄선은 x 의 구간(8.1~12, P1), 가는 가로선은 램프가 닿는 깊이, 기운 선은 D 의 아래끝이 x 에 매달린 선(흙 + 배수 + 맑은 높이 + x/r)이다. 파란 다각형이 남은 (x, D) 이다. (a) 최소 춤이면 x 가 ${A.x[1]} 이하에서만 된다 (b) 어림 춤이면 다각형이 사라진다 (c) 무량판이면 x 전 구간이 된다. 기운 선이 있어 D 의 구간은 x 를 고른 뒤에야 정해진다: 구간 하나로 못 적는 결합 조건의 예다(C11, C12, C25).`,
  F5: `구간으로 못 적는 조건 둘. (a) 지하 기둥 간격 x 가 위층 벽 간격 w 의 정수배여야 할 때(벽식을 전이 없이 받기, N1). x 를 8.1~12 로 두고 k 마다 w 의 구간을 펼치면 k = 3 은 3~4, k = 2 는 4.05~6, k = 4 는 한 점 3 이다. 그 사이 4.00~4.05 에는 맞는 k 가 없다(파란 띠) (b) 2인 방에 기물이 놓이는 너비 × 깊이(파란 칸, research/cases/fit 의 계산, 검은 점은 꺾인 점). 너비를 줄이면 깊이가 더 드는 계단 꼴이라 두 구간의 곱(옅은 사각형)으로 못 적는다. 깊이를 3.0 으로 고정하면 너비 3.5 이상이라는 구간이 된다(P6)(C17, C18, C31).`,
  F6: `남은 구간(P1, x = 8.1~12)에서 몇 벌을 시험해야 하나. 위의 띠 셋은 검사 결과다: 한 칸의 주차 대수(10.6 에서 꺾임), 묶음 A 의 가능 여부(${S.xmaxA} 에서 꺾임), 위층 벽 간격 4.5 와 기둥 줄이 맞는지(9.0 한 점, 오차 0.05). 파란 짧은 선 ${S.plain.length}벌(두 끝과 가운데)은 결과 넷 가운데 셋만 만나고 "벽 줄 맞음" 을 놓친다. 검은 점 ${S.plan.length}벌은 꺾임과 점 조건의 자리를 넣은 표본이고, 0.01 m 간격 ${S.denseCount}벌과 같은 결과 넷을 모두 만난다(C26).`,
};
for (const f of FIGS) f.caption = CAP[f.id];

// ---------- 표 ----------
const endTxt = (e) => (Number.isFinite(e.v) ? `${f2(e.v)} (${e.terms.map((t) => t.claim).filter((c, i, a) => a.indexOf(c) === i).join('·')}, ${e.grade})` : '없음');
const t1rows = PAIRS.map((p) => {
  const r = P[p.id];
  return [`${p.id} ${p.dim}`, ...p.bars.map((b) => `${b.form} [${b.how === 'd' ? '정함' : '필요'}]: ${endTxt(b.lo)} ~ ${endTxt(b.hi)}`), r.width >= 0 ? `${f2(r.lo)} ~ ${f2(r.hi)} (폭 ${f2(r.width)})` : `빔 (틈 ${f2(-r.width)})`, r.verdict];
});
const T1 = { caption: '표 1. 조건부 짝 일곱: 형식마다 허용 구간(끝 값, 근거, 끝 값의 등급), 겹친 구간과 남은 폭(m), 판정. [정함]·[필요] 는 #136 의 표기다', head: ['짝과 치수', '형식 1', '형식 2', '겹친 구간', '판정'], rows: t1rows };
const T2 = {
  caption: '표 2. 막대를 줄였을 때 결과가 바뀌는 자리. 묶는 끝은 그 값을 조금만 옮겨도 남은 구간이 바뀌고, 빈 짝은 틈만큼 옮겨야 열린다',
  head: ['짝', '아래끝을 묶는 형식', '위끝을 묶는 형식', '이 값을 지나면 빈다 / 이만큼 옮기면 열린다'],
  rows: R.pairs.map((r) => [r.id, `${r.bindLo} (${f2(r.lo)})`, `${r.bindHi} (${f2(r.hi)})`, r.width >= 0 ? `위끝이 ${f2(r.lo)} 아래로, 또는 아래끝이 ${f2(r.hi)} 위로` : `틈 ${f2(-r.width)}: ${r.fixes.map((f) => `${f.labels.join(' + ')}(${f.levers.join('·')}, 남는 ${f2(f.spare)})`).join(' / ')}`]),
};
const T3 = {
  caption: '표 3. 묶음을 푼 결과. D 는 지면에서 지하 1층 바닥까지(m), x 는 기둥 간격(m). 판정은 묶는 끝의 등급에 따른다',
  head: ['경우', 'D 아래끝(x = 8.1)', 'D 위끝(램프)', '남은 폭', '되는 x', '판정'],
  rows: [...R.bundle, ...R.fixed].map((c) => [`${c.id} ${c.label}`, f2(c.needAtXlo), f2(c.Dmax), c.width >= 0 ? f2(c.width) : `모자람 ${f2(c.gap)}`, c.x ? `${c.x[0]} ~ ${c.x[1]}` : '없음', c.verdict]),
};
const T4 = {
  caption: `표 4. B 가 비었을 때 계산으로 뽑은 고칠 방법(틈 ${B.gap} m). 지렛대는 바꾸는 것의 종류다: 자리(형식을 다른 자리로), 형식(다른 형식으로), 길이, 전제, 재료. 인공토(0.1)는 혼자서 못 메우고, 같은 흙 켜의 다른 방법과는 함께 쓰지 않는다`,
  head: ['고칠 방법', '지렛대', '줄이는 양', '남는 양', '근거 등급'],
  rows: B.fixes.map((f) => [f.labels.join(' + '), f.levers.join('·'), f2(f.saves), f2(f.spare), f.grade]),
};
const T5 = { caption: '표 5. 구간으로 못 적는 조건과 다룰 방법 후보', head: ['', '조건', '꼴', '까닭', '다룰 방법'], rows: COUPLED.map((c) => [c.id, c.cond, c.kind, c.why, c.how]) };
const C136 = R.class136;
const T6 = { caption: '표 6. #136 이 조건부로 다시 판정한 14짝을 이 카드의 셋으로 가름(우리 판정, 추정). 구간 = 자리 값 하나를 두면 구간 / 결합 = 다른 값에 매달림 / 이산 = 치수가 아니라 고르기', head: ['짝', '#136 의 풀이', '꼴'], rows: C136.map((c) => [c.pair, c.how, c.cls]) };
const n136 = (c) => C136.filter((r) => r.cls === c).length;

// ---------- 주장표 ----------
const V121 = 'research #121 (law.go.kr 국토교통부령 제1604호 열람). 이 카드는 재사용';
const claims = [
  ['C1', '주차장법 시행규칙 제3조 제1항의 일반형 주차단위구획은 너비 2.5 m, 길이 5.0 m 다.', 'S1', '제3조 제1항', '원문확인', V121],
  ['C2', '지하식·건축물식 노외주차장의 차로 높이는 주차 바닥면에서 2.3 m 이상이다.', 'S1', '제6조 제1항', '원문확인', V121],
  ['C3', '경사로의 종단경사도는 직선 부분 17%, 곡선 부분 14% 를 넘을 수 없다.', 'S1', '제6조 제1항', '원문확인', V121],
  ['C4', '도로와 접한 부분에서 3 m 이내의 오르막 경사로는 직선부 8.5%, 곡선부 7% 를 넘을 수 없다.', 'S1', '제6조 제1항', '원문확인', V121],
  ['C5', '2018-06 개정안은 지상공원형 아파트 등의 지하주차장 높이를 2.3 m 이상에서 2.7 m 이상으로 올리는 내용이다.', 'S3', '기사 본문', '2차자료', 'research #121 C12 재사용'],
  ['C6', '#121 은 별표 1 완화구간을 읽지 못해 길이 3.6 m, 경사는 직선부의 1/2 로 어림했다.', 'S2', 'data.json C10', '추정', ''],
  ['C7', '#121 은 지하 1층 층높이 3.3 을 완화구간 둘(3.6 m, 7%)과 직선부 14% 로 내려 대지 안에 27.17 m 램프를 그렸다.', 'S2', 'results.json ramp', '원문확인', 'research #137 (저장소 열람)'],
  ['C8', '기둥 폭 0.6 m, 바깥벽 두께 0.3 m 는 어림이다(#121 의 EST.col 과 같다).', 'S16', '', '추정', ''],
  ['C9', '조경기준(2009)의 인공지반 식재 토심은 교목 70(인공토 60), 대관목 45(30), 소관목 30(20) cm 이상이다.', 'S5', '표(#123 C13 재사용)', '2차자료', 'research #123'],
  ['C10', '배수층 두께 0.1 m 는 #123 의 어림이다.', 'S4', 'data.json C44', '추정', ''],
  ['C11', 'ACI 318-19 표 9.3.1.1 의 비프리스트레스 보 최소 춤은 단순 l/16, 한쪽 연속 l/18.5, 양쪽 연속 l/21 이고, 표 8.3.1.1 의 보 없는 판은 기둥머리 판 없이 ln/30 이다.', 'S7', '표 9.3.1.1, 8.3.1.1(#135 C10·C11 재사용)', '2차자료', 'research #135'],
  ['C12', '흙을 이는 지하 천장 보의 실제 춤은 스팬의 1/12 안팎이라고 어림했다(기억, 구조 계산 아님).', 'S16', '', '추정', ''],
  ['C13', '강 보 위에 판을 얹는 방식(downstand beam)의 유효 스팬은 6~12 m 안팎이다.', 'S8', 'Floor systems(#135 C15 재사용)', '원문확인', 'research #135 (WebFetch). 이 카드는 재사용'],
  ['C14', '조사한 임대아파트 필로티의 높이는 2.35~4.8 m 다.', 'S9', '964쪽 무렵(#135 C2 재사용)', '원문확인', 'research #135 (WebFetch). 이 카드는 재사용'],
  ['C15', '높이 3 m 를 넘는 계단에는 높이 3 m 이내마다 유효너비 120 cm 이상의 계단참을 둔다.', 'S10', '건축물의 피난·방화구조 등의 기준에 관한 규칙 제15조 제1항 제1호(재수록)', '2차자료', 'research #137 (WebFetch)'],
  ['C16', '정북 방향 인접 대지경계선에서 높이 10 m 이하 부분은 1.5 m 이상, 10 m 를 넘는 부분은 그 높이의 1/2 이상 띄운다.', 'S11', '건축법 시행령 제86조 제1항(해설)', '2차자료', 'research #137 (WebFetch)'],
  ['C17', '국내 벽식 아파트의 내력벽 두께는 0.18~0.25 m, 벽 간격은 3~6 m 안팎이다(#135 의 추정).', 'S6', 'data.json C33', '추정', ''],
  ['C18', '기물로 방을 푸는 계산에서 2인 방(2인 침대 1.5×2.0, 장 1.8×0.6)은 깊이 3.0 일 때 너비 3.5 부터 놓는 방법이 생기고, 너비 3.5 이상이면 깊이 2.7, 3.9 이상이면 2.6 이면 된다(계산 범위 2.1~4.2, 0.1 간격).', 'S12', 'heat.json double', '원문확인', 'research #137 (저장소 열람)'],
  ['C19', '#136 은 손 판정이 막음인 55짝을 네 값으로 다시 판정해 조건부 14 를 얻었고, 풀이를 자리·켜·각·다른 형식으로 적었다.', 'S13', 'results.json rejudge', '원문확인', 'research #137 (브랜치 열람)'],
  ['C20', 'ADR-0066 은 불가는 까닭을 증명해야 하고 지어진 반례 하나면 깨지며, 조건 풀기는 허용 치수 구간을 겹치는 것이라고 정했다(D-201, D-204).', 'S14', 'D-201, D-204', '원문확인', 'research #137'],
  ['C21', '#121 의 계산에서 직각 양쪽 주차의 모듈 깊이는 5.0 + 6.0 + 5.0 = 16.0 m 다.', 'S2', 'results.json forms', '원문확인', 'research #137 (저장소 열람)'],
  ['C22', '판상형 아파트 동의 깊이는 10~14 m 안팎이라고 어림했다.', 'S16', '', '추정', ''],
  ['C23', '탑을 기단 지붕에서 한 층(층높이 어림 3.3)보다 더 띄우면 기단 위에 앉은 탑으로 읽히지 않는다고 보았다. #136 의 풀이 "한 층 띄운다" 를 위끝으로 읽은 우리 해석이다.', 'S13', 'rejudge 매스:기단과 탑', '추정', ''],
  ['C24', `계산 결과: 조건부 짝 일곱 가운데 조건부 ${R.pairs.filter((p) => p.verdict === '조건부').length}, 미정(끝값 확인) ${R.pairs.filter((p) => p.verdict.startsWith('미정')).length}, 불가 후보 0 이고, 가장 좁은 남은 폭은 P5 의 ${P.P5.width} m 다.`, 'S15', 'results.json pairs', '원문확인', 'research #137'],
  ['C25', `계산 결과: 묶음은 최소 춤이면 ${A.width} m 남아 x ${A.x[0]}~${A.x[1]} 에서 되고, 어림 춤이면 ${B.gap} m 모자란다. 고칠 방법 다섯이 나오고 그 가운데 셋을 넣으면 모두 열린다.`, 'S15', 'results.json bundle, fixed', '원문확인', 'research #137'],
  ['C26', `계산 결과: P1 의 남은 구간에서 두 끝과 가운데 ${S.plain.length}벌은 결과 넷 가운데 셋을 만나고, 꺾임과 점 조건을 넣은 ${S.plan.length}벌은 0.01 m 간격 ${S.denseCount}벌과 같은 넷을 만난다.`, 'S15', 'results.json samples', '원문확인', 'research #137'],
  ['C27', `#136 의 조건부 14짝을 가르면 구간 ${n136('구간')}, 결합 ${n136('결합')}, 이산 ${n136('이산')} 이다(이 카드의 판정).`, 'S15', 'pairs.mjs CLASS136', '추정', ''],
  ['C28', '#123 은 교목 흙 0.7 을 지면에 맞추면 지하 1층 바닥이 0.8 내려가고 14% 램프가 5.7 m 길어진다고 계산했다.', 'S4', 'data.json C35', '원문확인', 'research #137 (저장소 열람)'],
  ['C29', '12-25 회의는 "지하 격자 = 동 간격 ÷ n" 기본값을 버리고 주차 칸과 위층 구조가 서로 맞추는 조건으로 고쳤다.', 'S17', '논의 3', '원문확인', 'research #137'],
  ['C30', 'ACI 318 의 내민 판 최소 두께는 l/10 이라고 #135 가 기억으로 적었다.', 'S6', 'data.json C44', '추정', ''],
  ['C31', `계산 결과: x 8.1~12, w 3~6 에서 x = k·w 를 펼치면 k = 3 은 w 3~4, k = 2 는 4.05~6 이고 4.00~4.05 에는 맞는 k 가 없다(합집합 폭 ${R.coupled.N1.union}/3).`, 'S15', 'results.json coupled', '원문확인', 'research #137'],
].map(([id, claim, source, locator, grade, verifier]) => ({ id, claim, source, locator, quote: id === 'C15' ? '높이 3미터이내마다 유효너비 120센티미터 이상의 계단참' : '', grade, verifier }));
const cnt = (g) => claims.filter((c) => c.grade === g).length;
const GRADE = `원문확인 ${cnt('원문확인')} / 2차자료 ${cnt('2차자료')} / 추정 ${cnt('추정')}`;

const sources = [
  { id: 'S1', title: '법제처 국가법령정보센터, 주차장법 시행규칙(국토교통부령 제1604호, 2026-07-27 시행) 제3조·제6조. #121 이 열람', url: 'https://www.law.go.kr/lsLinkCommonInfo.do%3FlspttninfSeq%3D81561%26chrClsCd%3D010202', kind: '원전' },
  { id: 'S2', title: '저장소: #121 주차 깊이 조사 v0 (data.json, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-parking-depth', kind: '도면' },
  { id: 'S3', title: '데일리안, 2018-06-19, 아파트 지하주차장 높이 2.7m 이상으로 상향', url: 'https://www.dailian.co.kr/news/view/720456', kind: '해설' },
  { id: 'S4', title: '저장소: #123 식재·조경 v0 (data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-planting-landscape', kind: '도면' },
  { id: 'S5', title: '길승호·송병화·양병이, 「옥상조경 구성 요소들의 특성을 분석한 정량적 유형구분 기준에 관한 연구」, 한국생태환경건축학회논문집 11(1), 2011', url: 'https://koreascience.kr/article/JAKO201130360544703.pdf', kind: '논문' },
  { id: 'S6', title: '저장소: #135 구조 형식 보고서 (브랜치 claude/research-135-structural-systems)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/research-135-structural-systems/research/reports/2026-12-26-structural-systems/data.json', kind: '도면' },
  { id: 'S7', title: 'ideCAD, Beam Design Limits per ACI 318-19 (Table 9.3.1.1 재수록)', url: 'https://idecad.atlassian.net/wiki/spaces/IKP/pages/1529381921', kind: '해설' },
  { id: 'S8', title: 'SCI / BCSA, steelconstruction.info "Floor systems"', url: 'https://steelconstruction.info/Floor_systems', kind: '해설' },
  { id: 'S9', title: '송병하 (2011) 「임대아파트 필로티 공간의 계획에 관한 연구」, 한국산학기술학회논문지 12(2)', url: 'https://koreascience.kr/article/JAKO201110264496254.pdf', kind: '논문' },
  { id: 'S10', title: '네플라, 건축물의 피난·방화구조 등의 기준에 관한 규칙 제15조(계단의 설치기준) 재수록(2025-09-19 시행본)', url: 'https://www.nepla.ai/wiki/국토와-건설-부동산/건설-건축-주거환경/-유권해석-건축물의-피난-방화구조-등의-기준에-관한-규칙-제15조-계단의-설치기준-3wo9q4w0o8lp', kind: '해설' },
  { id: 'S11', title: '찾기쉬운 생활법령정보, 일조 등의 확보를 위한 건축물 높이 제한', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/1409/1-2-2-6/parsed/content.view.html', kind: '해설' },
  { id: 'S12', title: '저장소: research/cases/fit (기물로 방을 푸는 계산, heat.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/cases/fit', kind: '도면' },
  { id: 'S13', title: '저장소: #136 조합 판정 시험 v0 (브랜치 claude/research-136-combination-test)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-136-combination-test/research/reports/2026-12-26-combination-test', kind: '도면' },
  { id: 'S14', title: '저장소: ADR-0066 엔진의 핵심은 액션 조합 모델이다', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0066-action-combination-model.md', kind: '원전' },
  { id: 'S15', title: '이 보고서의 계산: interval.mjs, pairs.mjs, results.json (node --test interval.test.mjs)', kind: '도면' },
  { id: 'S16', title: '어림과 기억(출처 없음)', kind: '해설' },
  { id: 'S17', title: '저장소: 회의록 meetings/2026-12-25-evening.md', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-25-evening.md', kind: '원전' },
];

// ---------- 본문 ----------
const nCond = R.pairs.filter((p) => p.verdict === '조건부').length;
const data = {
  id: 'R-2026-12-26-interval-solving',
  title: '조건 풀기 시험 v0: 조건부 조합을 치수 구간으로 겹쳐 되는 범위를 찾기',
  date: '2026-12-26',
  dept: 'research',
  issue: 137,
  summary: [
    `조건부 짝 일곱을 치수 하나의 구간으로 겹쳤다: 조건부 ${nCond}(남은 폭 0.069~3.9 m) · 미정 2 · 불가 후보 0. 빈 두 짝은 틈을 만든 끝에 2차자료·추정이 있어 불가라 하지 않았다.`,
    `묶음(지하 주차 + 위층 라멘 + 지하 위 교목 + 램프 27.17 m): 기준 최소 춤이면 ${A.width} m 남고(x ${A.x[0]}~${A.x[1]}), 어림 춤(l/12)이면 ${B.gap} m 모자란다. 고칠 방법 다섯을 계산으로 뽑았고 셋(대관목·무량판·램프 +2 m)을 넣으면 모두 열린다.`,
    `구간으로 못 적는 조건 여덟(정수배·합·곱·선형·계단 경계·약수·계단 함수). #136 조건부 14짝은 구간 ${n136('구간')} · 결합 ${n136('결합')} · 이산 ${n136('이산')}.`,
    `표본: 구간뿐이면 세 벌(두 끝 + 가운데). 꺾임과 점 조건이 있으면 조각마다 세 벌: P1 은 ${S.plan.length}벌로 ${S.denseCount}벌 격자와 같은 결과.`,
    `주장 ${claims.length}: ${GRADE}. 결정 요청 셋(가장 중요: 끝 값을 항·등급·종류로 적고 불가는 법·원문확인 끝에서만).`,
  ],
  abstract: `ADR-0066 은 조합의 조건을 "허용 치수 구간을 겹치는 것" 으로 풀자고 정했다. 이 보고서는 그것을 손으로 해 보았다. 형식마다 치수 하나에 허용 구간을 적고, 구간의 끝 값을 법·기준·사례·어림·계산의 항으로 나누어 출처와 등급을 달았다. 조건부 짝 일곱을 겹치니 다섯은 구간이 남았고(가장 좁은 것은 지하 위 교목과 램프의 0.069 m), 둘은 비었다. 빈 둘은 틈을 만든 끝에 2차자료나 어림이 있어 "불가" 가 아니라 "미정(끝값 확인)" 으로 적었다. 지하 주차, 위층 라멘, 지하 위 교목, 램프 넷이 함께 걸린 묶음은 지하 깊이가 기둥 간격에 매달려 구간 하나로 못 적는다. 기둥 간격을 먼저 고르고 깊이를 계산하면 풀리는데, 보 춤을 기준의 최솟값으로 두면 ${A.width} m 남고 어림으로 두면 ${B.gap} m 모자란다. 모자랄 때 고칠 방법은 묶는 끝의 항마다 대안 값을 적어 두면 계산으로 나온다: 다섯이 나왔고 셋을 넣어 모두 열리는 것을 확인했다. 구간으로 못 적는 조건은 여덟 꼴로 모았고, 대부분 한 값을 고정하거나 정수를 펼치면 구간이나 구간의 합집합으로 내려온다. 구간이 남으면 두 끝과 가운데 세 벌이면 되지만, 검사 결과가 꺾이는 자리와 점 조건이 있으면 그 자리를 표본에 넣어야 한다. 끝 값의 등급으로 판정을 가르는 규칙을 결정 요청으로 남긴다.`,
  questions: [
    '구간 겹치기만으로 풀리는 조건과, 두 값이 서로 매달려 구간으로 못 적는 조건은 무엇인가.',
    '남는 구간이 비었을 때 무엇을 바꾸면 열리나. 고칠 방법을 계산으로 뽑을 수 있나.',
    '구간이 남으면 치수 몇 벌을 시험해야 충분한가.',
  ],
  sections: [
    {
      title: '형식마다 막대 하나: 조건부 짝 일곱을 겹치다',
      body: [
        `**구간 겹치기**, 곧 형식마다 치수 하나에 허용하는 범위를 막대로 적고 막대들이 함께 덮는 자리를 찾는 일은 ADR-0066 이 정한 조건 풀기의 꼴이다 [C20]. 남는 자리가 있으면 조건부, 없으면 "그 범위에서는 안 된다" 다. 우리는 막대의 양 끝을 **항**, 곧 출처 하나에서 온 값 하나의 합으로 적었다. 예를 들어 지하 주차 3대 한 칸의 아래끝 8.1 m 는 일반형 구획 2.5 m 셋(법, 원문확인)과 기둥 폭 0.6 m(어림, 추정)의 합이다 [C1, C8].`,
        '끝 값의 등급은 항 가운데 가장 약한 등급으로 정했다. 끝 값에는 종류도 붙였다: 법(넘으면 허가가 안 난다), 기준(설계 기준이나 공학 지침), 사례(지어진 것의 관측 범위), 어림, 계산. 우리 해석으로는 사례 끝은 한계가 아니다. 관측 범위 밖이라도 지어질 수 있으므로 D-201 의 "드문 것은 불가가 아니다" 에 따라 막대를 넓히는 근거가 될 뿐이다 [C20].',
        { note: '판정 규칙(이 카드의 시험안). 겹친 구간이 남고 폭이 0.05 m 이상이면 조건부, 그보다 좁으면 빠듯함. 비었을 때는 틈을 만든 두 끝(가장 큰 아래끝, 가장 작은 위끝)이 모두 법이고 원문확인일 때만 "불가 후보", 하나라도 아니면 "미정(끝값 확인)". 불가 후보도 D-201 에 따라 지어진 반례를 찾기 전까지는 후보다.' },
        `일곱 짝을 이 규칙으로 겹쳤다 [F1]. 지하 기둥 간격(P1)은 주차 3대의 8.1 과 보 받침 판의 스팬 6~12 가 겹쳐 3.9 m 가 남는다 [C1, C8, C13]. 필로티 높이(P2)는 차로 높이 2.3 과 임대아파트 필로티의 관측 범위 2.35~4.8 이 겹친다 [C2, C14]. 2인 방과 벽식(P6)은 기물 계산의 3.5 와 벽 간격의 어림이 겹쳐 2.3 m 가 남는다 [C17, C18]. 기단과 탑, 들어올리기(P4)는 #136 이 조건부로 다시 판정한 짝이고, "탑을 한 층 띄운다" 는 풀이를 2.35~3.3 m 의 빈 높이로 바꿔 적을 수 있었다 [C14, C19, C23].`,
        { figure: 'F1' },
        { table: T1 },
        `빈 짝은 둘이다. 참 없는 곧은 계단과 지하 주차 층(P3)은 계단이 3.0 m 까지만 오르는데 주차 층은 맑은 높이 2.7 과 보 춤 0.44 를 더해 3.14 m 가 든다 [C5, C11, C15]. 동 아래만 판 지하와 직각 양쪽 주차(P7)는 주차 모듈 16.6 m 가 판상형 동 깊이 어림 14 m 보다 넓다 [C21, C22]. 둘 다 틈을 만든 끝에 2차자료나 추정이 있다. 그래서 "불가" 라고 쓰지 않고 "미정(끝값 확인)" 으로 두었다. 일곱 짝 모두에서 불가 후보는 나오지 않았다 [C24].`,
        `가장 좁게 남은 것은 지하 위 교목과 램프(P5)다. 교목은 흙 0.7 m 를 원하고 [C9], 대지 안 램프 27.17 m 는 17% 로 4.007 m 까지만 내려가므로 배수층·보·맑은 높이를 빼면 흙에 0.769 m 가 남는다 [C3, C6, C7]. 남은 폭은 0.069 m 다. #123 이 "흙 0.7 이면 램프가 5.7 m 길어진다" 고 한 것을 반대 방향, 곧 램프 길이가 정해졌을 때 흙이 얼마까지 되는가로 읽은 것이다 [C28].`,
      ],
    },
    {
      title: '막대 하나를 줄이면: 결과가 바뀌는 자리',
      body: [
        '구간을 묶는 것은 막대 전부가 아니라 끝 둘이다. 가장 큰 아래끝과 가장 작은 위끝만 결과를 정하고, 나머지 끝은 그 둘을 넘지 않는 한 옮겨도 결과가 그대로다. 그래서 카드가 묻는 "막대 하나를 줄였을 때 결과가 바뀌는 자리" 는 묶는 끝 둘을 짚으면 바로 읽힌다 [F2].',
        `P1 에서 한 칸에 4대를 넣으려고 주차 막대의 아래끝을 10.6 으로 올리면 남은 폭은 3.9 에서 1.4 로 준다. 라멘 막대의 위끝을 8.0 으로 줄이면 주차의 아래끝 8.1 을 지나 구간이 빈다. 라멘의 아래끝 6 은 묶지 않는 끝이라 8.1 까지 올려도 아무것도 바뀌지 않는다 [C1, C13]. 표 2 는 일곱 짝에서 묶는 끝과, 빈 짝이면 계산으로 뽑은 고칠 방법을 모았다.`,
        { figure: 'F2' },
        { table: T2 },
        '우리 말로 바꾸면 묶는 끝은 "이 조합이 무엇에 걸려 있는가" 의 답이다. 화면에서 사용자가 형식 하나의 값을 바꿀 때, 묶는 끝을 건드리는 바꿈만 다시 풀면 된다. 나머지 바꿈은 겹친 구간을 그대로 둔다.',
      ],
    },
    {
      title: '넷이 함께 걸린 묶음: 지하 주차 + 위층 라멘 + 지하 위 교목 + 램프',
      body: [
        `세 형식 이상이 함께 걸리면 치수 하나로 끝나지 않는다. 지하 주차를 위층 라멘이 받고 그 위에 교목을 심고 대지 안 램프로 내려가는 묶음에는 두 값이 있다: 기둥 간격 x 와 지면에서 지하 1층 바닥까지의 깊이 D 다. D 의 아래끝은 흙 + 배수층 + 보 춤 + 맑은 높이이고, 보 춤이 스팬 x 에 비례하므로 D 는 x 에 매달린다 [C9~C12]. D 의 위끝은 램프가 정한다: 길이 L 에서 경사 m 이면 m(L − 3.6) 이다 [C3, C6].`,
        `풀이는 두 단계다. 먼저 x 를 짝 P1 의 구간 8.1~12 에서 고른다. D 의 아래끝은 x 가 클수록 커지므로(단조) x 의 아래끝 8.1 에서 가장 작다. 그 값을 램프의 위끝과 겹치면 D 의 구간이 나온다 [F3]. 보 춤을 기준의 최소(l/18.5)로 두면 D 는 ${A.needAtXlo}~${A.Dmax} m 로 ${A.width} m 남고, x 는 ${A.x[1]} 이하에서만 된다. 흙을 이는 보의 어림 춤(l/12)으로 두면 ${B.needAtXlo} m 가 들어 ${B.gap} m 모자란다 [C11, C12, C25].`,
        { figure: 'F3' },
        `B 가 빈 것은 불가가 아니다. 틈을 만든 끝에 보 춤 어림(추정), 2.7 m(2차자료), 완화구간 어림(추정)이 있다. 그래서 판정은 미정이고, 엔진이 할 일은 고칠 방법을 내는 것이다. 묶는 끝의 항마다 바꿀 수 있는 다른 값(지렛대)을 적어 두면, 틈 ${B.gap} m 를 혼자 메우는 지렛대와 둘을 합쳐야 메우는 짝을 계산으로 뽑을 수 있다 [C25]. 표 4 가 그 결과다. 램프만으로 열려면 ${B.rampNeed} m 가 필요하다.`,
        { table: T4 },
        `고칠 방법 셋을 하나씩 넣어 다시 풀면 모두 열린다 [F3, F4]. (1) 자리: 지하 위는 대관목(흙 0.45)으로 하고 교목은 자연지반으로 옮긴다. x ${FX['B+shrub'].x[0]}~${FX['B+shrub'].x[1]} 에서 ${FX['B+shrub'].width} m 남는다 [C9]. (2) 형식: 보 대신 무량판(l/30)이면 x 전 구간 8.1~12 가 되고 ${FX['B+flat'].width} m 남는다 [C11]. (3) 길이: 램프를 2 m 늘리면 x ${FX['B+ramp'].x[0]}~${FX['B+ramp'].x[1]} 에서 ${FX['B+ramp'].width} m 남는다 [C3]. 지상공원형 단지가 아니면 맑은 높이를 2.3 으로 두는 전제 바꿈도 열리지만, 단지의 성격을 바꾸므로 셋에서 뺐다 [C2, C5].`,
        { table: T3 },
        { figure: 'F4' },
        '우리 해석으로는 F4 가 묶음의 진짜 모양이다. 남은 (x, D) 는 사각형이 아니라 기운 선에 잘린 다각형이고, 막대(구간)는 그 다각형을 x 를 고정해 자른 단면이다. 구간 겹치기는 이 다각형이 볼록하고 단조일 때 끝점 계산만으로 정확하다.',
      ],
    },
    {
      title: '구간으로 못 적는 조건',
      body: [
        `구간으로 못 적는 조건은 여덟 꼴로 모였다(표 5). 공통점은 허용 값이 한 덩어리가 아니거나(정수배, 약수, 계단 함수), 다른 값에 매달려 있다는 것이다(합, 곱, 선형 결합, 계단 경계). 다룰 방법은 세 갈래다: 정수를 펼쳐 구간의 합집합으로, 매달린 값을 고정하거나 단조성으로 끝점을 계산해 구간으로 내림, 두 값의 영역을 다각형이나 꺾인 점의 표로 적기 [C16~C18, C30].`,
        { table: T5 },
        `가장 실무적인 것은 N1, 곧 벽식 위층을 전이 없이 받으려면 지하 기둥 간격이 벽 간격의 정수배여야 한다는 조건이다. 12-25 회의가 "동 간격 ÷ n" 기본값을 버리고 주차 칸과 위층 구조가 서로 맞추는 조건으로 고친 바로 그 자리다 [C29]. x 를 8.1~12 로 두고 k 를 펼치면 벽 간격 3~4 는 k = 3, 4.05~6 은 k = 2 로 맞고, 4.00~4.05 에는 맞는 k 가 없다 [F5, C31]. 구간 하나로 적었다면 이 틈을 놓친다. 다만 실제 벽 줄은 고르지 않아서(#121 의 벽 줄 19), 이 계산은 벽이 고른 간격일 때의 상한이다 [C17].`,
        { figure: 'F5' },
        `#136 이 조건부로 다시 판정한 14짝을 같은 눈으로 가르면 구간 ${n136('구간')}, 결합 ${n136('결합')}, 이산 ${n136('이산')} 이다 [C19, C27]. "기둥을 면 앞으로" 나 "선큰을 몸통 밖에" 같은 자리 풀이는 떨어진 거리 하나를 두면 구간이 된다. "안으로 물림" 셋과 "끝 기둥을 한 베이 안으로" 는 내민 판의 길이가 판 두께에 매달려 결합이다 [C30]. "차양을 기둥 사이로" 처럼 어느 칸에 넣는지를 고르는 풀이는 치수가 아니다. 이 셋째 갈래는 #136 의 칸 계산이 맡고, 조건 풀기는 앞의 둘을 맡는다고 나누는 것이 우리 추천이다.`,
        { table: T6 },
      ],
    },
    {
      title: '구간이 남으면 몇 벌을 시험하나',
      body: [
        `조건이 모두 구간이면 남은 구간은 한 덩어리이고, 두 끝과 가운데 세 벌이면 충분하다. 두 끝은 묶는 끝이 맞는지를, 가운데는 구간 안이 비지 않았는지를 본다. 두 값이면 남은 다각형의 꼭짓점과 가운데다. 묶음 A 의 다각형은 꼭짓점이 ${S.corners} 개라 네 벌이면 된다 [F4].`,
        `세 벌로 모자라는 것은 검사 결과가 구간 안에서 꺾일 때다. P1 의 구간 8.1~12 에서 한 칸의 주차 대수는 10.6 에서 3대에서 4대로 꺾이고, 묶음 A 는 ${S.xmaxA} 에서 안 되게 꺾이며, 위층 벽 간격이 4.5 이면 기둥 줄은 9.0 한 점에서만 벽 줄에 맞는다 [F6]. 두 끝과 가운데 세 벌은 결과 넷 가운데 "벽 줄 맞음" 을 놓친다. 꺾임과 점 조건의 자리로 구간을 조각 내고 조각마다 세 벌을 두면 ${S.plan.length}벌이고, 0.01 m 간격 ${S.denseCount}벌과 같은 결과 넷을 만난다 [C26].`,
        { figure: 'F6' },
        `그래서 답은 "구간 수 × 3" 이다. 꺾이는 자리는 4절의 결합 조건이 알려 준다: 계단 함수의 꺾임(N8), 정수배를 펼친 점(N1), 결합에서 온 끝(N2) 이다. 이 자리를 모르면 오차(0.05 m) 간격 격자, 곧 P1 에서 ${S.grid}벌로 돌아가야 한다. 우리 해석으로는 이것이 D-204 의 "평가는 싼 것부터" 의 첫 단에 맞는다. 구간 계산으로 꺾임을 먼저 알고, 비싼 검사는 그 자리에서만 돌린다.`,
      ],
    },
  ],
  conclusion: [
    `1. 구간 겹치기는 짝 일곱 가운데 다섯에서 바로 답을 냈고, 끝 값을 항으로 나눈 덕에 빈 두 짝을 불가가 아니라 미정으로 둘 수 있었다. 그래서 우리에게는: 끝 값을 "항의 합 + 등급 + 종류" 로 적는 것이 판정 네 값(D-201)을 지키는 가장 싼 방법이다. 불가는 법·원문확인 끝에서만 후보가 된다.`,
    `2. 세 형식 이상이 걸리면 값이 서로 매달린다. 단조인 결합은 한 값을 먼저 고르고 끝점을 계산하면 구간으로 내려오고, 비었을 때 고칠 방법은 묶는 끝의 항마다 대안을 적어 두면 계산으로 나온다(묶음에서 다섯). 그래서 우리에게는: 메모(D-205)에 남길 "치수 구간" 은 구간 하나가 아니라 묶는 끝과 지렛대 목록까지다.`,
    `3. 구간이 남으면 세 벌로 시작하되, 결합 조건이 알려 주는 꺾임과 점 조건의 자리를 넣어 조각마다 세 벌을 시험한다. 그래서 우리에게는: 조건 풀기가 평가의 첫 단(싼 검사)이 되고, 비싼 검사(궤적, 기물 배치)는 그 표본에서만 돌린다.`,
    `남은 일: 미정 셋(P3·P7·묶음 B)의 묶는 끝 값(보 춤, 2.7 m 의 시행 여부와 뜻, 판상형 동 깊이, 완화구간)을 원문으로 굳히는 것, 그리고 이 계산을 #136 의 칸 계산에 붙여 조건부 짝마다 풀이를 구간·결합·이산으로 자동으로 적는 것이다. 다음 카드 후보 둘: (1) "조건 풀기 v1: 묶는 끝 값 확인" — 미정 셋의 끝 값을 원문·기준으로 확인하고 법규 팩 값으로 옮겨 판정을 다시 낸다(가져올 것: 끝 값 표, 바뀐 판정, 남은 추정 목록) (2) "칸 계산 + 구간 풀기 잇기" — #136 의 조건부 짝마다 자리 값 하나를 두어 구간을 적고, 결합은 다각형으로 풀어 판정을 조건부/미정으로 가르는 시험(가져올 것: 14짝 구간 표, 결합 다각형 셋, 손 판정과 견주기).`,
  ],
  claims,
  sources,
  method: `선행 보고서(#121 주차, #123 식재, #135 구조, #136 조합 판정, research/cases/fit)의 값과 계산을 읽어 형식마다 치수 하나의 허용 구간을 적고, 법 값 둘(계단참, 일조)은 해설 재수록본을 열어 확인했다(2차자료). 계산은 의존성 없는 ESM 코드(interval.mjs: 겹치기·판정·묶는 끝·고칠 방법·정수배 펼치기·표본 계획·반평면 자르기, pairs.mjs: 자료)이고 node --test interval.test.mjs 가 보고서 수치를 지킨다. 도판은 gen.mjs 가 계산 결과에서 만든 폴리곤이다.`,
  limitations: [
    '구조 값은 개략이다. 보 춤 l/18.5 는 처짐을 위한 최소 춤이고, 흙을 이는 보의 실제 춤(l/12)은 기억에서 온 어림이다. 구조 계산이 아니다(C11, C12).',
    '지하 천장 아래의 설비(스프링클러, 덕트, 조명) 높이를 넣지 않았다. 넣으면 묶음은 더 빠듯해진다.',
    '"2.7 m" 는 2018 개정안 기사(2차자료)이고, 그것이 층높이인지 맑은 높이인지, 지금 시행 중인지 확인하지 못했다. #121 의 읽기(맑은 높이)를 따랐다(C5).',
    '주차장법 값(C1~C4)은 이 카드가 직접 열지 않고 #121 이 법령 원문을 연 결과를 재사용했다. 계단참과 일조는 재수록·해설본만 열었다(2차자료).',
    '판상형 동 깊이(10~14), 벽 간격(3~6), 기둥 폭(0.6), 한 층 높이(3.3)는 어림이다. 그래서 P6·P7 의 결과는 판정이 아니라 방법의 예다.',
    '#136 조건부 14짝의 구간·결합·이산 가름은 이 카드의 판정(추정)이고, 손 판정과 견주지 않았다.',
    'fit 계산은 문과 창 자리가 고정이고 0.1 m 간격, 너비 2.1~4.2 범위다. 4.2 를 넘는 너비는 같은 결과라고 보았다(추정).',
    '고칠 방법의 "비용" 은 세지 않았다. 셋을 고른 것은 지렛대의 종류(자리·형식·길이)를 하나씩 보이려는 것이다.',
  ],
  next: [
    '미정 셋의 묶는 끝 값(보 춤, 2.7 m, 동 깊이, 완화구간)을 원문으로 확인하면 판정이 어떻게 바뀌나.',
    '#136 의 칸 계산에 자리 값 하나를 더해 조건부 짝의 구간을 자동으로 적을 수 있나.',
    '고칠 방법마다 비용(면적, 공사비, 나무 수)을 매겨 셋을 고르는 평가는 무엇인가(D-204 의 둘째 단).',
  ],
  figures: FIGS,
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 도판 ${FIGS.length}, 주장 ${claims.length} (${GRADE})`);
