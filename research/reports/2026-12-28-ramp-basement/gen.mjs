#!/usr/bin/env node
// #155 보고서 생성: calc.mjs 를 돌려 표·도판을 만들고 data.json 과 results.json 을 쓴다.
// 사용법: node research/reports/2026-12-28-ramp-basement/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-28-ramp-basement
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calc.mjs';
import { profile } from './ramp.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const { r2, r1, KINDS, POS, SITE, BLOCK, B1, CORES, WALLS, VEH } = C;
const R = C.runAll();
// 들어오는 차로 3.5 에서 소형
C.JUNCTION.lane = 3.5;
const j35 = C.bestJunction(VEH.소형, 'R');
C.JUNCTION.lane = 3.0;
const need = { 소형: C.laneNeed(VEH.소형, 'R'), 승용: C.laneNeed(VEH.승용, 'R') };

const S = Object.fromEntries(R.schemes.map((s) => [s.code, s]));
const codes = R.schemes.map((s) => s.code);
const name = (s) => `${s.kind}·${s.pos}`;
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);

// ---- results.json ----
const res = {
  fixed: { SITE, BLOCK, B1, CORES, WALLS, H0: C.H0, H_TRANSFER: C.H_TRANSFER, MOD: C.MOD, PED: C.PED, NEAR: C.NEAR },
  schemes: R.schemes.map((s) => ({
    code: s.code, kind: s.kind, pos: s.pos, baseLen: s.len, govLen: r2(profile(s.L.f).len), W: s.W, start: [s.P.ox, s.P.oy], mirror: s.P.m === -1, land: s.P.land.map(r2), landDir: s.P.dir,
    cars: s.lay.cars, anchor: s.lay.anchor, conn: s.lay.conn, junction: s.lay.junction, gx: s.lay.gx, aisles: s.lay.centers, colOn: s.lay.on,
    coreMoved: s.lay.coreInfo.map((c) => c.moved), coreGap: s.lay.coreGap, walkMax: s.lay.walk, underBlockStalls: s.lay.underBlock,
    byAnchor: Object.fromEntries(Object.entries(s.byAnchor).map(([k, l]) => [k, { cars: l.cars, conflict: l.coreConflict, junction: l.junction, coreMoved: l.coreInfo.map((c) => c.moved) }])),
    alignBest: { gx: s.align.gx, on: s.align.on, cars: s.align.cars },
    ground: { area: s.g.area, open: s.g.open, covered: s.g.covered, free: s.g.free, approach: s.g.approach, near: s.g.near, pedBlocked: s.g.blocked, wallsOverRamp: s.g.wallsOverRamp, gateGap: s.g.gateGap },
    deep: R.deep[s.code],
  })),
  junction: R.junction, junction35: j35, laneNeed: need,
  reverse: R.rev.map((r) => ({ kind: r.kind, feasible: r.nOk, tried: r.nAll, openCells: r.open, underCells: r.under })),
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(res, null, 1) + '\n');

// ---- 도형 도우미 ----
const P2 = (p) => p.map(r2);
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(P2), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map(P2), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: P2(at), text: t, size: 's', ...o });
const dot = (at, t, role = 'accent') => ({ kind: 'dot', at: P2(at), text: t, role });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map(P2), role, ...o });
const rect = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const OX = 4; // 도로 띠 4 m 를 그림 왼쪽에
const mv = (p) => [p[0] + OX, p[1]];

function runs(stalls) { // 같은 줄의 이어진 칸을 한 사각형으로
  const rows = new Map();
  for (const s of stalls) { const k = `${r2(s[1])}`; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(s); }
  const out = [];
  for (const list of rows.values()) {
    list.sort((a, b) => a[0] - b[0]);
    let cur = [...list[0]];
    for (const s of list.slice(1)) { if (s[0] - cur[2] < 0.05) cur[2] = s[2]; else { out.push(cur); cur = [...s]; } }
    out.push(cur);
  }
  return out;
}
function columns(lay) {
  const pts = new Set();
  for (const s of lay.stalls) for (const x of lay.colX) {
    if (Math.abs(s[0] - (x + 0.3)) < 0.05 || Math.abs(s[2] - (x - 0.3)) < 0.05) for (const y of [s[1], s[3]]) pts.add(`${x},${r2(y)}`);
  }
  return [...pts].map((k) => k.split(',').map(Number));
}
function carPath(s) {
  const P = s.P, lay = s.lay;
  const pts = [[-3.5, P.yc], [P.ox, P.yc]];
  P.down.forEach((p, i) => { if (i % 3 === 0) pts.push(p); });
  pts.push(P.down[P.down.length - 1]);
  const L = P.down[P.down.length - 1];
  const c = lay.connector;
  if (lay.junction === 'straight' && !c) pts.push([L[0] + P.dir[0] * 8, L[1] + P.dir[1] * 8]);
  else if (c) {
    if (lay.junction === 'turn2') { // 옆으로 꺾어 가까운 차로로
      const tgt = lay.centers.slice().sort((a, b) => Math.abs(a - L[1]) - Math.abs(b - L[1]))[0];
      const x = (c[0] + c[2]) / 2;
      pts.push([x, L[1]], [x, tgt], [x + 8, tgt]);
    } else if (P.dir[1] === 0) { const x = P.dir[0] > 0 ? c[2] - 3 : c[0] + 3; const tgt = lay.centers.slice().sort((a, b) => Math.abs(a - L[1]) - Math.abs(b - L[1]))[0]; pts.push([x, L[1]], [x, tgt]); }
    else { const y = P.dir[1] > 0 ? c[3] + 3 : c[1] - 3; pts.push([L[0], y], [L[0] + 8, y]); }
  } else { const tgt = lay.centers.slice().sort((a, b) => Math.abs(a - L[1]) - Math.abs(b - L[1]))[0]; pts.push([L[0], tgt], [L[0] + 8, tgt]); }
  return pts;
}
function planShapes(s) {
  const sh = [];
  const P = s.P, lay = s.lay;
  sh.push(poly(rect([-4, 0, 0, 50]).map(mv), 'ghost'));
  sh.push(poly(rect(SITE).map(mv), 'axis'));
  sh.push(poly(rect(B1).map(mv), 'beyond'));
  for (const r of runs(lay.stalls)) sh.push(poly(rect(r).map(mv), 'space'));
  for (const [x, y] of columns(lay)) sh.push(poly(rect([x - 0.3, y - 0.3, x + 0.3, y + 0.3]).map(mv), 'cut'));
  sh.push(poly(rect(BLOCK).map(mv), 'note'));
  lay.cores.forEach((c, i) => { if (lay.coreInfo[i].moved) sh.push(poly(rect(CORES[i]).map(mv), 'ghost')); sh.push(poly(rect(c).map(mv), 'cut')); });
  for (const p of P.polys) sh.push(poly(p.pts.map(mv), 'zone'));
  if (P.island) sh.push(poly(P.island.map(mv), 'ghost'));
  sh.push(arrow(carPath(s).map(mv), 'accent'));
  for (const c of lay.cores) { const x = (c[0] + c[2]) / 2; sh.push(arrow([[-3.5, C.PED.y], [x, C.PED.y], [x, BLOCK[1]]].map(mv), 'note')); }
  sh.push(text(mv([-2, P.yc + (P.yc > 27 ? 3.2 : -3.2)]), 'G'));
  sh.push(text(mv([-2, C.PED.y + (P.yc > 27 ? -3.2 : 3.2)]), 'P'));
  return sh;
}
const planFig = (kind, id) => ({
  id, view: 'plan', wide: true,
  caption: '',
  panels: POS.map((pos) => { const s = S[C.CODE[kind] + C.PCODE[pos]]; return { title: `${pos} · ${s.lay.cars}대`, width: 64, height: 50, shapes: planShapes(s) }; }),
});

// ---- F5 회전 궤적 ----
function junctionPanel(v, lane, best, title) {
  C.JUNCTION.lane = lane;
  const r = C.junctionSweep(v, 'R', best.gIn, best.gOut, best.R, { ds: 0.05, bodyStep: 0.1, keep: true, keepEvery: 40 });
  C.JUNCTION.lane = 3.0;
  const X0 = -8, Y0 = -12, w = 24, h = 20;
  const m = (p) => [p[0] - X0, p[1] - Y0];
  const sh = [];
  sh.push(poly([[lane, Y0], [X0 + w, Y0], [X0 + w, 0], [lane, 0]].map(m), 'space'));
  sh.push(poly([[X0, Y0], [-3, Y0], [-3, 0], [X0, 0]].map(m), 'space'));
  sh.push(poly([[X0, 6], [X0 + w, 6], [X0 + w, Y0 + h], [X0, Y0 + h]].map(m), 'space'));
  sh.push(line([[0, Y0], [0, 0]].map(m), 'axis'));
  sh.push(line([[lane, Y0], [lane, 0], [X0 + w, 0]].map(m), 'beyond'));
  sh.push(line([[X0, 6], [X0 + w, 6]].map(m), 'beyond'));
  for (const ps of r.poses) sh.push(poly(ps.map(m), 'ghost'));
  sh.push(line(r.trace.a.map(m), 'accent'));
  sh.push(line(r.trace.b.map(m), 'accent'));
  if (r.min < 0) sh.push(dot(m(r.worst), `${f2(-r.min)} 넘음`));
  sh.push(text(m([X0 + 3.5, Y0 + 2]), '칸'));
  sh.push(text(m([X0 + w - 3, 7]), '칸'));
  return { title, width: w, height: h, shapes: sh };
}
const J = R.junction;
const F5 = {
  id: 'F5', view: 'plan', wide: true, caption: '',
  panels: [
    junctionPanel(VEH.승용, 3.0, J.승용R, `승용, 차로 3.0 · 여유 ${f2(J.승용R.min)}`),
    junctionPanel(VEH.소형, 3.0, J.소형R, `소형, 차로 3.0 · 넘음 ${f2(-J.소형R.min)}`),
    junctionPanel(VEH.소형, 3.5, j35, `소형, 차로 3.5 · 여유 ${f2(j35.min)}`),
  ],
};

// ---- F6 거꾸로 시험 ----
function revPanel(rv) {
  const sh = [];
  sh.push(poly(rect([-4, 0, 0, 50]).map(mv), 'ghost'));
  sh.push(poly(rect(SITE).map(mv), 'axis'));
  sh.push(poly(rect(B1).map(mv), 'beyond'));
  for (const [src, val, role] of [[rv.cells, 0, 'space'], [rv.heads, 1, 'zone'], [rv.heads, 2, 'accent']]) {
    const rows = new Map();
    for (const [k, v] of src) { if (val && v !== val) continue; const [i, j] = k.split(',').map(Number); if (!rows.has(j)) rows.set(j, []); rows.get(j).push(i); }
    for (const [j, xs] of rows) {
      xs.sort((a, b) => a - b);
      let a = xs[0], b = xs[0];
      const flush = () => sh.push(poly(rect([a, j, b + 1, j + 1]).map(mv), role));
      for (const x of xs.slice(1)) { if (x === b + 1) b = x; else { flush(); a = b = x; } }
      flush();
    }
  }
  for (const c of C.aisleCenters(BLOCK[1] - 3)) sh.push(poly(rect([B1[0], c - 3, B1[2], c + 3]).map(mv), 'ghost'));
  sh.push(poly(rect(BLOCK).map(mv), 'note'));
  for (const c of CORES) sh.push(poly(rect(c).map(mv), 'cut'));
  return { title: `${rv.kind} · 머리 ${rv.headOpen + rv.headUnder}칸(동 아래 ${rv.headUnder})`, width: 64, height: 50, shapes: sh };
}
const F6 = { id: 'F6', view: 'plan', wide: true, caption: '', panels: R.rev.map(revPanel) };

// ---- F7 무엇을 내주나(대수 ↔ 구멍, 대수 ↔ 동 1층) ----
function chart(xKey, xMax, xLabel, showDeep) {
  const W = 100, H = 64, x0 = 12, y0 = 10, xw = 82, yh = 48, cMin = 30, cMax = 70;
  const X = (v) => x0 + (v / xMax) * xw, Y = (c) => y0 + ((c - cMin) / (cMax - cMin)) * yh;
  const sh = [];
  sh.push(line([[x0, y0 + yh], [x0, y0], [x0 + xw, y0]], 'note'));
  for (let c = cMin; c <= cMax; c += 10) { sh.push(line([[x0 - 1, Y(c)], [x0, Y(c)]], 'note')); sh.push(text([x0 - 2.5, Y(c)], `${c}`, { anchor: 'end' })); }
  for (let v = 0; v <= xMax; v += xMax / 5) { sh.push(line([[X(v), y0], [X(v), y0 - 1]], 'note')); sh.push(text([X(v), y0 - 3.5], `${v}`)); }
  sh.push(text([x0 + xw / 2, 1.5], xLabel));
  sh.push(text([x0 - 1, y0 + yh + 4], '대수', { anchor: 'start' }));
  const dots = [], items = [];
  for (const s of R.schemes) {
    const v = s.g[xKey];
    const p = [X(v), Y(s.lay.cars)];
    if (showDeep && R.deep[s.code]) { const d = R.deep[s.code]; const q = [X(d[xKey]), Y(d.cars)]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.2) sh.push(arrow([p, q], 'ghost')); }
    sh.push({ kind: 'circle', at: P2(p), r: 0.9, role: s.pos === '동 아래' ? 'cut' : s.pos === '마당' ? 'zone' : 'mass' });
    dots.push(p);
    if (!(xKey === 'covered' && v === 0)) items.push({ p, code: s.code });
  }
  // 글자 자리: 위·아래·오른쪽·왼쪽 가운데 다른 글자·점과 안 겹치는 첫 자리
  const boxes = [];
  const hit = (b) => boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) || dots.some((d) => d[0] > b[0] - 0.9 && d[0] < b[2] + 0.9 && d[1] > b[1] - 0.9 && d[1] < b[3] + 0.9);
  for (const { p, code } of items.sort((a, b) => b.p[1] - a.p[1])) {
    const w = 7.5, h = 3.4;
    const cands = [[0, 2.8], [0, -2.8], [5.2, 0], [-5.2, 0], [5.2, 2.8], [5.2, -2.8], [-5.2, 2.8], [-5.2, -2.8], [10, 0], [0, 6], [0, -6]];
    let at = null;
    for (const [dx, dy] of cands) { const c = [p[0] + dx, p[1] + dy]; const b = [c[0] - w / 2, c[1] - h / 2, c[0] + w / 2, c[1] + h / 2]; if (!hit(b)) { at = c; boxes.push(b); break; } }
    if (!at) at = [p[0] + 5.2, p[1]];
    sh.push(text(at, code));
  }
  if (xKey === 'covered') sh.push(text([X(0) + 2.5, Y(33)], `땅 위 ${R.schemes.filter((s) => s.g.covered === 0).length}안(0㎡)`, { anchor: 'start' }));
  return { width: W, height: H, shapes: sh };
}
const F7 = {
  id: 'F7', view: 'diagram', wide: true, caption: '',
  panels: [
    { title: '대수 ↔ 땅에 뚫린 구멍(㎡)', ...chart('open', 500, '땅 구멍 ㎡', true) },
    { title: '대수 ↔ 동 1층에서 잃는 면적(㎡)', ...chart('covered', 200, '동 1층 잃음 ㎡', false) },
  ],
};

// ---- F8 기둥 줄 ↔ 위층 벽 줄 ----
function alignFig() {
  const sh = [];
  const rowH = 3.4, n = R.schemes.length, H = n * rowH + 4;
  const LX = 9; // 글자 칸
  const m = (p) => [p[0] + LX, p[1]];
  R.schemes.forEach((s, i) => {
    const y = H - 3 - i * rowH;
    sh.push(text([0.3, y], `${s.code} ${s.lay.on}/11`, { anchor: 'start' }));
    sh.push(line([[B1[0], y], [B1[2], y]].map(m), 'grid'));
    for (const w of WALLS) {
      const hit = s.lay.colX.some((x) => Math.abs(x - w) <= 0.45);
      sh.push(line([[w, y], [w, y + 1.2]].map(m), hit ? 'accent' : 'beyond'));
    }
    for (const x of s.lay.colX) sh.push(poly(rect([x - 0.3, y - 1.2, x + 0.3, y - 0.2]).map(m), 'cut'));
  });
  sh.push(text(m([30, H - 0.6]), '위: 위층 벽 줄(4.8) · 아래: 지하 기둥 줄(8.1)'));
  return { id: 'F8', view: 'diagram', wide: true, width: 58 + LX + 1, height: H, shapes: sh, caption: '' };
}
const F8 = alignFig();

// ---- 표 ----
const jtxt = { straight: '곧게', turn: '한 번 돎', turn2: '두 번 돎', dead: '막힘' };
const moved = (s) => { const m = s.lay.coreInfo.map((c, i) => (c.moved ? `C${i + 1} ${f1(c.moved)}` : '')).filter(Boolean); return m.length ? m.join(', ') : '0'; };
const T1 = {
  caption: '표 1. 땅 위에서 내주는 것(층높이 3.3, 열두 안). 구멍 = 덮이지 않은 램프 바닥, 빈터 = 대지 − 동 − 구멍 − 땅 위 진입로, 나란히 = 사람 길 가운데 차 길 4.5 m 안을 걷는 길이, 막힘 = 사람 길이 램프 구멍에 끊기는 현관 수(둘 중)',
  head: ['안', '구멍㎡', '동 1층 잃음㎡', '빈터㎡', '진입로 m', '나란히 m', '막힘'],
  rows: R.schemes.map((s) => [`${s.code} ${name(s)}`, f1(s.g.open), f1(s.g.covered), `${s.g.free}`, f1(s.g.approach), f1(s.g.near), `${s.g.blocked}`]),
};
const T2 = {
  caption: '표 2. 지하 1층이 따라 바뀌는 것. 대수는 차로 기준 둘(코어 남면에 맞춤 / 램프 끝에 맞춤)과 기둥 원점 81가지 가운데 코어가 갈 곳이 있는 것 중 가장 많은 값. "부딪힘" 은 차로가 코어를 지나 코어를 동 안에서 옮길 곳이 없다는 뜻',
  head: ['안', '대수', '코어 기준 / 램프 기준', '램프 끝 잇기', '코어 이동 m', '가장 먼 칸→코어 m'],
  rows: R.schemes.map((s) => [s.code, `${s.lay.cars}`, `${s.byAnchor.core.cars}${s.byAnchor.core.coreConflict ? '(부딪힘)' : ''} / ${s.byAnchor.ramp.cars}${s.byAnchor.ramp.coreConflict ? '(부딪힘)' : ''}`, jtxt[s.lay.junction], moved(s), f1(s.lay.walk)]),
};
const T3 = {
  caption: '표 3. 전이 세 갈래를 안마다. (a) 전이 판: 바닥 4.05 로 다시 놓고 편 대수. (b) 동 아래 비움: 동 바닥 밑 칸을 뺀 대수. (c) 위층 기둥식: 대수는 그대로, 동 높이 +3.6 m(#143). 맞춤 = 위층 벽 줄 11 가운데 기둥 줄 0.45 m 안에 서는 수(대수 최대 / 맞춤 최대일 때 대수)',
  head: ['안', '전이 없음', '(a) 4.05 m', '(b) 비움', '맞춤', '맞춤 최대'],
  rows: R.schemes.map((s) => { const d = R.deep[s.code]; return [s.code, `${s.lay.cars}`, d ? `${d.cars}` : '못 놓음', `${s.lay.cars - s.lay.underBlock}`, `${s.lay.on}/11`, `${s.align.on}/11 · ${s.align.cars}대`]; }),
};
const T4 = {
  caption: '표 4. 램프 끝(들어오는 차로 3.0, 오른쪽 반)에서 6.0 차로로 90° 도는 자리의 회전 궤적. 여유 = 차체가 차로 띠 안에 남는 가장 작은 거리(음수면 넘음). 길잡이 반지름은 앞축 가운데',
  head: ['차', '오른쪽으로', '왼쪽으로', '앞축 최소 반지름', '지나는 들어오는 차로'],
  rows: ['승용', '소형'].map((vn) => [vn, f2(J[`${vn}R`].min), f2(J[`${vn}L`].min), f2(J[`${vn}R`].Rmin), need[vn] ? `${f2(need[vn].lane)} m (여유 ${f2(need[vn].min)})` : '6.0 넘음']),
};

// ---- 숫자 모음(본문용) ----
const by = (f) => R.schemes.slice().sort((a, b) => f(b) - f(a));
const most = by((s) => s.lay.cars)[0], least = by((s) => -s.lay.cars)[0];
const coreWins = R.schemes.filter((s) => s.lay.anchor === 'core').length;
const rampConf = R.schemes.filter((s) => s.byAnchor.ramp.coreConflict).length;
const rampMore = R.schemes.filter((s) => s.byAnchor.ramp.cars > s.byAnchor.core.cars);
const movedS = R.schemes.filter((s) => s.lay.coreInfo.some((c) => c.moved));
const blockedS = R.schemes.filter((s) => s.g.blocked > 0);
const nearS = R.schemes.filter((s) => s.g.near > 0);
const fail43 = R.schemes.filter((s) => !R.deep[s.code]);
const deepDrop = R.schemes.filter((s) => R.deep[s.code]).map((s) => s.lay.cars - R.deep[s.code].cars);
const onBest = R.schemes.map((s) => s.lay.on), onAlign = R.schemes.map((s) => s.align.on);
const alignCost = R.schemes.map((s) => s.lay.cars - s.align.cars);
const rv = Object.fromEntries(R.rev.map((r) => [r.kind, r]));
const list = (arr) => arr.map((s) => s.code).join('·');
const S_ = (c) => S[c];

// ---- 캡션 ----
const planCap = (kind) => `${kind} 램프를 대지 가장자리(남쪽 지하 벽), 남쪽 마당 가운데, 동 아래에 놓고 지하 1층을 함께 편 평면(같은 축척). 파란 칸이 램프 바닥, 굵은 파란 화살표가 차 길(도로 G → 램프 → 지하 차로), 가는 화살표가 사람 길(사람 문 P → 동 앞 → 현관), 회색 칸이 주차 칸 줄, 검은 작은 네모가 기둥, 검은 사각형이 코어(옅은 테두리는 옮기기 전 자리), 가는 테두리가 동(1층). 지하 1층은 위층과 겹쳐 그렸다. 칸 제목의 대수는 표 2 의 값 [C27, C28].`;
const figs = [
  { ...planFig('직선', 'F1'), caption: planCap('직선') + ` (a) 차로가 램프 끝 높이(y ${f1(S_('직가').P.land[1])})와 어긋나 끝에서 옆으로 꺾어 코어 기준 차로로 든다. (c) 동 아래 직선은 램프 띠가 코어 C1 줄을 지나 C1 을 ${f1(S_('직동').lay.coreInfo[0].moved)} m 민다.` },
  { ...planFig('L형', 'F2'), caption: planCap('L형') + ` L형은 끝이 남북으로 닿아 동서 차로로 한 번 돌아 든다. (c) 는 거울로 놓아 남쪽으로 돈다.` },
  { ...planFig('호형', 'F3'), caption: planCap('호형') + ` 이 보고서의 호형은 반원(180°)이다. 끝이 들어온 방향의 반대로 닿는다.` },
  { ...planFig('원형', 'F4'), caption: planCap('원형') + ` 원형은 한 바퀴에 한 층을 내려가고 가운데 섬(옅은 원)은 지하에서 쓰지 못한다고 보았다 [C24].` },
  { ...F5, caption: `램프 끝에서 6.0 m 동서 차로로 오른쪽 90° 도는 자리의 회전 궤적(국소 좌표, 같은 축척). 들어오는 차로는 내려가는 반쪽(너비 3.0 또는 3.5), 가는 일점쇄선이 마주 오는 반쪽과의 경계, 회색이 칸. 옅은 사각형은 차체 자세, 파란 두 선은 안쪽 뒷바퀴 옆과 바깥 앞 모서리의 자취. (a) 승용은 여유 ${f2(J.승용R.min)} m 로 지난다. (b) 소형은 가장 나은 길잡이로도 ${f2(-J.소형R.min)} m 넘는다. (c) 들어오는 차로를 3.5 로 넓히면 지난다 [C33, C34].` },
  { ...F6, caption: `거꾸로 시험: 동·코어와 코어 기준 차로(옅은 띠, 가운데 y 10·26·42)를 먼저 고정하고, 램프 머리를 1 m 격자로 옮기며 놓일 수 있는 안을 모두 찾았다. 회색은 그 안들의 바닥이 한 번이라도 지나는 칸, 파란 칸은 램프 머리(땅에서 내려가기 시작하는 곳, 차로 가운데)가 설 수 있는 칸, 파란 테두리 칸은 머리가 동 아래라 1층을 내주는 칸이다. 조건은 대지 안, 코어와 0.3 m 띄움, 땅 위 진입로가 동을 안 지남, 끝이 지하 1층 안, 끝에서 가장 가까운 차로까지 잇는 6 m 띠가 코어를 안 지남 [C35].` },
  { ...F7, caption: `무엇을 내주나: 열두 안의 대수(세로)를 땅 구멍(a)과 동 1층에서 잃는 면적(b)에 놓았다. 회색 점은 가장자리, 파란 점은 마당, 검은 점은 동 아래. (a) 의 옅은 화살표는 전이 판으로 바닥이 4.05 m 로 깊어질 때 같은 안이 옮겨 가는 곳. 글자는 표의 안 기호(직가 = 직선·가장자리) [C27, C31, C36].` },
  { ...F8, caption: `기둥 줄과 위층 벽 줄의 맞춤을 안마다 한 줄로 폈다. 위 눈금은 벽식 4.8 m 벽 줄 11개(파란 눈금은 기둥 줄 0.45 m 안에 서는 것), 아래 검은 네모는 지하 8.1 m 기둥 줄. 기둥 원점은 안마다 대수가 가장 많은 자리로 밀었다. 왼쪽 숫자가 맞는 줄 수 [C37].` },
];

// ---- 주장표 ----
const claims = [];
const cl = (claim, source, locator, grade, quote = '') => { const id = `C${claims.length + 1}`; claims.push({ id, claim, source, locator, quote, grade, verifier: '' }); return id; };
// 앞 보고서에서 물려받은 것(등급 그대로)
cl('주차장 경사로 차로 너비는 직선 2차로 6 m, 곡선 2차로 6.5 m 이상이고 벽면에서 30 cm 떨어진 연석 부분을 너비에 넣는다(#142 가 법제처 원문 제6조 제1항 제5호 다목에서 읽음).', 'S1', 'R-2026-12-27-parking-ramp C1', '원문확인');
cl('경사로 종단경사도는 직선 17%, 곡선 14% 를 넘지 못한다(#142, 같은 호 라목).', 'S1', 'R-2026-12-27-parking-ramp C2', '원문확인');
cl('곡선 부분은 내변반경 6 m 이상으로 돌 수 있어야 한다(#142, 같은 호 나목).', 'S1', 'R-2026-12-27-parking-ramp C4', '원문확인');
cl('주차대수 50대 이상의 경사로는 너비 6 m 이상 2차로를 두거나 진입·진출 차로를 나눈다(#142, 같은 호 다목).', 'S1', 'R-2026-12-27-parking-ramp C5', '원문확인');
cl('50대 이상 경사로에는 완화구간을 두며, 완화구간 경사는 최대 종단경사도의 1/2 이하다(#142, 같은 호 사목).', 'S1', 'R-2026-12-27-parking-ramp C7', '원문확인');
cl('완화구간 길이(별표 1)는 #142 도 열지 못했고 3.6 m 어림을 이어 썼다. 이 보고서도 3.6 m 를 쓴다.', 'S1', 'R-2026-12-27-parking-ramp C8', '추정');
cl('지상 차로가 없는 공동주택 단지에서 주차장 차로 높이는 주차 바닥면에서 2.7 m 이상이다(주택건설기준 등에 관한 규칙 제6조의2, #142 가 재수록본으로 읽음).', 'S1', 'R-2026-12-27-parking-ramp C9', '2차자료');
cl('설계기준자동차 승용 폭 1.7·길이 4.7·축간 2.7·최소회전반지름 6.0, 소형 2.0·6.0·3.7·7.0 m 는 #121 이 2015 판 재수록본에서 읽은 값이다.', 'S1', 'R-2026-12-27-parking-ramp C16', '2차자료');
cl('최소회전반지름을 바깥 앞바퀴 중심 반지름으로 읽고 윤거·타이어 반폭을 어림했다.', 'S1', 'R-2026-12-27-parking-ramp C17', '추정');
cl('회전 궤적은 앞축 가운데를 길잡이 선에 태우고 뒤축을 끌려오게 하는 자전거 모형으로 그리고, 경사가 평면 궤적에 주는 영향은 무시한다.', 'S1', 'R-2026-12-27-parking-ramp C18', '추정');
cl('#142 계산: 소형은 곡선 2차로(내변반경 6, 너비 6.5)의 안쪽 차로 가운데로 달리면 안쪽 벽에 0.26~0.35 m 닿고, 내변반경 9.0 또는 너비 7.2 면 들어간다.', 'S1', 'R-2026-12-27-parking-ramp C22, C23', '원문확인');
cl('#143 이 인용한 D-212: 지하 격자는 주차 칸과 위층 구조가 서로 맞추는 조건으로 적고, 지하를 넣으면 지하 먼저(진입과 램프, 격자, 코어, 위층)가 양보 순서의 기본값이다.', 'S2', 'R-2026-12-27-basement-first C2', '원문확인');
cl('#143 은 전이 판 춤 1.35 m(#135 어림)를 쓰고, 흙 0 에서 B1 바닥 깊이를 전이 판 4.05, 동 아래 비움·위층 기둥식 3.30 m 로, 흙 0.8 에서는 셋 모두 4.10 m 로 냈다. 동 아래 비움은 25대를 잃고 위층 기둥식은 동이 3.6 m 높아진다.', 'S2', 'R-2026-12-27-basement-first C30', '원문확인');
cl('#143 은 구획 2.5 × 5.0 과 차로 6.0 의 직각 양쪽 배치를 대당 20.0㎡ 로 쓴 #121 값을 이었다.', 'S2', 'R-2026-12-27-basement-first C26', '원문확인');
cl('#143 계산: 위층 벽 줄 11개(4.8 m) 가운데 8.1 m 기둥 격자 0.45 m 안에 서는 것은 2개다.', 'S2', 'R-2026-12-27-basement-first C29', '원문확인');
cl('#143 계산: 같은 대지의 진입 꼴 넷은 모두 보차 교차 0 이고, 마당을 함께 쓰는 꼴만 사람이 차 옆을 42.3 m 걷는다. 램프를 동 안에 넣으면 땅 구멍 39.6㎡, 동 1층 151.9㎡, 코어 C1 이동 14.4 m 다.', 'S2', 'R-2026-12-27-basement-first C28', '원문확인');
cl('#143 의 진입 꼴 넷은 그 보고서의 분류이고 사례를 모아 센 것이 아니다.', 'S2', 'R-2026-12-27-basement-first C36', '추정');
// 회의·결정
cl('책임자(12-27): "주차램프 조사는 좋아. 지하는 이거 배치하는 거랑 같이 생각해야 할 듯. 그렇게 같이 조사해보고."', 'S4', '#155 배경 첫 항', '원문확인', '지하는 이거 배치하는 거랑 같이 생각해야 할 듯');
cl('책임자(12-25): "중요한 건 주차 진입하고 도보 진입을 어떻게 풀 건가이지."', 'S4', '#155 배경 셋째 항', '원문확인', '중요한 건 주차 진입하고 도보 진입을 어떻게 풀 건가이지');
cl('ADR-0074 D-245: 램프마다 들어갈 차를 적고 곡선부를 회전 궤적으로 검사한다. 기본은 승용, 차로 높이 2.7 m 가 걸리는 단지는 소형이다(회의 PR 브랜치, 제안 상태).', 'S3', 'ADR-0074 결정 4', '원문확인');
cl('ADR-0074 는 #143-가·나·다(지하 먼저 첫 줄, 전이 세 갈래, 환기 자리)를 램프와 지하를 함께 놓아 본 뒤 정한다고 남겼다(→ #155).', 'S3', 'ADR-0074 정하지 않은 것', '원문확인');
cl('ADR-0073 D-238·D-241: 막음은 판정이 아니라 신호이고 푸는 길을 알려 준다. 만드는 흐름은 많이 만들기 → 펼치기 → KPI 는 곁들인 숫자 → 사람이 고르기다(제안 상태).', 'S5', 'ADR-0073 결정 1, 4', '원문확인');
// 이 보고서의 가정
cl(`이 보고서의 호형은 반원(180°)이다. 층높이 3.3 에서 곡선 경사 ${f1(S_('호가').L.f.segs[1].g * 100)}%, 다스리는 선 길이 ${f2(profile(S_('호가').L.f).len)} m, 바닥 ${f1(S_('호가').g.area)}㎡ 이고, 4.05 에서는 14% 로 돌고 직선 ${f2(C.local('호형', C.H_TRANSFER).f.segs[2].len)} m 를 더한다.`, 'S6', 'ramp.mjs makeForm 호형; results.json schemes', '원문확인');
cl('램프 바닥 아래 지하 1층에는 칸을 두지 않는다고 보았다. 원형 램프의 가운데 섬도 지하에서 쓰지 못한다고 보았다. 다만 차로는 램프 면이 지하 바닥에서 2.6 m(맑은 높이 2.3 + 램프 판 0.3 어림) 이상 높은 곳 밑으로는 지날 수 있다고 보았다.', 'S7', '어림(calc.mjs PASS_UNDER)', '추정');
cl('지하 1층을 펴는 규칙은 이 보고서의 시험 규칙이다: 동서 차로 6.0 을 16 m 간격으로 코어 남면(y 29) 또는 램프 끝에 맞추고, 양 끝에 남북 순환 차로를 두며, 기둥은 8.1 m 간격(칸 3개 + 기둥 0.6), 코어는 램프·차로와 겹치면 벽 줄 간격 4.8 m 의 배수로 동 안에서 민다.', 'S7', '어림(calc.mjs layout)', '추정');
cl('사람 문은 서쪽 경계 y 27 에 고정하고 사람 길은 동 남면 2 m 앞을 따라 현관(코어 남면 가운데)으로 간다. 들어오는 차로는 2차로의 내려가는 반쪽 3.0 m 로 보았다.', 'S7', '어림(calc.mjs PED, JUNCTION)', '추정');
// 계산 결과
cl(`계산: 열두 안의 지하 1층 대수는 ${least.lay.cars}대(${name(least)})에서 ${most.lay.cars}대(${name(most)})까지다. 자리별 순서는 ${POS.map((pos) => `${pos} ${R.schemes.filter((s) => s.pos === pos).sort((a, b) => b.lay.cars - a.lay.cars).map((s) => `${s.kind}(${s.lay.cars})`).join(' > ')}`).join(', ')} 이다.`, 'S6', 'results.json schemes[].cars', '원문확인');
cl(`계산: 램프 끝에 동서 차로를 맞추면 ${rampConf}안에서 차로가 코어 줄(y 29~35)을 지나 코어가 갈 곳이 없다. 코어가 갈 곳이 있는 것만 남기면 ${coreWins}/12 안에서 코어 남면에 맞춘 차로가 뽑힌다. 램프 기준이 대수가 더 많은 안(${list(rampMore)})은 코어와 부딪친 안이다.`, 'S6', 'results.json schemes[].byAnchor', '원문확인');
cl(`계산: 코어 기준 차로에서 램프 끝은 ${R.schemes.filter((s) => s.lay.junction === 'turn').length}안에서 한 번, ${R.schemes.filter((s) => s.lay.junction === 'turn2').length}안에서 두 번 돌아 차로에 든다. 곧게 드는 안은 ${R.schemes.filter((s) => s.lay.junction === 'straight').length}개다.`, 'S6', 'results.json schemes[].junction', '원문확인');
cl(`계산: 코어를 옮겨야 하는 안은 ${movedS.map((s) => `${s.code}(${moved(s)} m)`).join(', ')} 이다. 동 아래 직선·호형·원형은 C1 을 14.4 m 민다.`, 'S6', 'results.json schemes[].coreMoved', '원문확인');
cl(`계산: 땅에 뚫린 구멍은 ${f1(S_('직동').g.open)}㎡(직선·동 아래)에서 ${f1(S_('원가').g.open)}㎡(원형, 땅 위)까지이고, 동 아래 안은 동 1층을 ${f1(S_('L동').g.covered)}~${f1(S_('원동').g.covered)}㎡ 잃는다. 땅 위 빈터는 ${Math.min(...R.schemes.map((s) => s.g.free))}~${Math.max(...R.schemes.map((s) => s.g.free))}㎡ 다.`, 'S6', 'results.json schemes[].ground', '원문확인');
cl(`계산: 사람 길이 차 길 4.5 m 안을 걷는 안은 ${nearS.length}개(${list(nearS)})이고 가장 긴 것은 ${name(by((s) => s.g.near)[0])} ${f1(by((s) => s.g.near)[0].g.near)} m 다. 사람 길이 램프 구멍에 끊기는 안은 ${blockedS.length}개(${list(blockedS)})다. 직선을 가장자리·마당·동 아래에 둔 셋은 둘 다 0 이다.`, 'S6', 'results.json schemes[].ground.near, pedBlocked', '원문확인');
cl(`계산: 들어오는 차로 3.0 에서 6.0 차로로 90° 도는 자리에서 승용은 여유 ${f2(J.승용R.min)} m 로 지나고, 소형은 가장 나은 길잡이(반지름 ${f2(J.소형R.R)})로도 ${f2(-J.소형R.min)} m 넘는다. 오른쪽·왼쪽이 같다.`, 'S6', 'results.json junction', '원문확인');
cl(`계산: 소형이 그 자리를 지나려면 들어오는 차로가 ${need.소형 ? f2(need.소형.lane) : '?'} m 여야 한다(여유 ${need.소형 ? f2(need.소형.min) : '?'}). 앞축 최소 반지름은 승용 ${f2(J.승용R.Rmin)}, 소형 ${f2(J.소형R.Rmin)} m 다.`, 'S6', 'results.json laneNeed, junction35', '원문확인');
cl(`계산: 거꾸로 시험(램프 머리 1 m 격자 2,601곳 × 곡선 남·북)에서 놓일 수 있는 안은 직선 ${rv.직선.nOk}, L형 ${rv.L형.nOk}, 호형 ${rv.호형.nOk}, 원형 ${rv.원형.nOk}개이고, 머리가 설 수 있는 칸은 ${KINDS.map((k) => `${k} ${rv[k].headOpen + rv[k].headUnder}(동 아래 ${rv[k].headUnder})`).join(', ')} 이다. 바닥이 지나는 칸은 땅 위 ${Math.min(...KINDS.map((k) => rv[k].open))}~${Math.max(...KINDS.map((k) => rv[k].open))}㎡, 동 아래 ${Math.min(...KINDS.map((k) => rv[k].under))}~${Math.max(...KINDS.map((k) => rv[k].under))}㎡ 다.`, 'S6', 'results.json reverse', '원문확인');
cl(`계산: 전이 판으로 바닥이 4.05 m 가 되면 램프를 다시 놓은 안의 대수는 ${Math.min(...deepDrop)}~${Math.max(...deepDrop)}대 준다${fail43.length ? `. ${list(fail43)} 는 놓을 자리가 없다` : ''}. 동 아래 비움은 안마다 ${Math.min(...R.schemes.map((s) => s.lay.underBlock))}~${Math.max(...R.schemes.map((s) => s.lay.underBlock))}대를 잃는다.`, 'S6', 'results.json schemes[].deep, underBlockStalls', '원문확인');
cl(`계산: 대수가 가장 많은 기둥 원점에서 위층 벽 줄과 맞는 줄은 ${Math.min(...onBest)}~${Math.max(...onBest)}/11 이고, 원점을 맞춤 쪽으로 밀어도 ${Math.max(...onAlign)}/11 이며 그때 대수는 ${Math.min(...alignCost)}~${Math.max(...alignCost)}대 준다.`, 'S6', 'results.json schemes[].colOn, alignBest', '원문확인');
cl('층높이 3.3 은 차로 높이 2.7 에 지하 1층 천장 구조 0.6(어림)을 더한 값이다.', 'S1', 'R-2026-12-27-parking-ramp C25', '추정');

const grade = (g) => claims.filter((c) => c.grade === g).length;
const tally = `원문확인 ${grade('원문확인')} / 2차자료 ${grade('2차자료')} / 추정 ${grade('추정')}`;

// ---- 본문 ----
const data = {
  id: 'R-2026-12-28-ramp-basement',
  title: '램프와 지하를 함께 놓기 v0: 램프 꼴과 자리를 바꾸며 차로·기둥·코어·대수를 같이 풀기',
  date: '2026-12-28',
  dept: 'research',
  issue: 155,
  summary: [
    `같은 대지·같은 동에 램프 꼴 넷(직선·L·반원·원) × 자리 셋(가장자리·마당·동 아래) = 열두 안을 놓고 지하 1층을 함께 폈다. 대수 ${least.lay.cars}~${most.lay.cars}대, 가장 많은 것은 ${name(most)}.`,
    `램프 끝에 차로를 맞추면 ${rampConf}/12 안에서 차로가 코어 줄을 지나 부딪친다. 코어가 갈 곳이 있는 것만 남기면 열두 안 모두 코어 남면에 맞춘 차로가 뽑히고, 램프 끝은 한두 번 돌아 들어간다. 동 아래 램프는 코어를 14.4 m 민다.`,
    `램프 끝 90° 회전: 승용은 여유 ${f2(J.승용R.min)} m 로 지나고 소형은 ${f2(-J.소형R.min)} m 넘는다. 들어오는 차로를 ${need.소형 ? f2(need.소형.lane) : '?'} m 로 넓히면 지난다.`,
    `무엇을 내주나: 땅 위에 두면 구멍(152~463㎡)과 진입로, 동 아래에 두면 동 1층(62~183㎡)과 코어 자리, 전이 판으로 깊어지면 대수(${Math.min(...deepDrop)}~${Math.max(...deepDrop)}대). 사람 길을 안 건드리는 것은 직선뿐이었다.`,
    `주장 ${claims.length}: ${tally}. 결정 요청 셋(#143-가·나·다 다시 쓰기). 가장 중요: 지하 먼저 첫 줄을 "차 문·사람 문 + 코어 기준 차로" 로.`,
  ],
  abstract: `책임자는 지하를 램프 배치와 같이 생각하자고 했다 [C18]. 그래서 #143 의 시험 대지(60 × 50 m, 서쪽 도로)와 판상 동 하나, 코어 둘을 고정하고, #142 의 램프 꼴 넷을 대지 가장자리·남쪽 마당·동 아래에 놓아 열두 안을 만들었다. 안마다 지하 1층의 차로·기둥 줄·칸·코어를 같은 규칙으로 폈고, 램프 끝에서 차로로 도는 자리의 회전 궤적을 승용과 소형으로 검사했다. 결과는 셋이다. 첫째, 지하 차로는 램프가 아니라 코어가 정한다: 램프 끝에 차로를 맞추면 대개 코어와 부딪치고, 코어에 맞춘 차로가 열두 안 모두에서 뽑힌다. 램프는 끝에서 한두 번 돌아 들어가며, 그 도는 자리가 소형에게는 좁다. 둘째, 동과 코어를 먼저 고정하면 램프 머리는 남쪽 마당과 동 서쪽 끝에만 서고, 동 앞과 코어 줄에는 거의 서지 못한다. 셋째, 안마다 내주는 것이 다르다. 땅 위 램프는 구멍과 진입로를, 동 아래 램프는 동 1층과 코어 자리를, 전이 판은 대수를 내준다. 모든 값은 막지 않고 알림으로 냈다 [C22].`,
  questions: [
    '램프의 꼴과 자리를 바꾸면 지하의 차로, 기둥 줄, 주차 대수, 코어 자리가 어떻게 따라 바뀌나.',
    '거꾸로 위층 동과 코어가 먼저 정해지면 램프가 놓일 수 있는 범위는 어디인가.',
    '깊이, 주차 대수, 땅 위 빈터, 동 1층 면적 가운데 무엇을 내주게 되나.',
  ],
  sections: [
    {
      title: '1. 시험: 같은 대지, 같은 동, 열두 안',
      body: [
        `대지와 동은 #143 의 것을 그대로 쓴다. 60 × 50 m 대지에 서쪽 도로, 판상 동 하나(48 × 12 m)와 계단실 코어 둘, 지하 1층 윤곽은 경계에서 2 m 안쪽이다 [C12, C16]. 위층은 벽식이고 벽 줄은 4.8 m 간격으로 11개다 [C15].`,
        `램프 꼴은 #142 의 넷이다. 법정 너비(직선 2차로 6.0, 곡선 2차로 6.5), 경사(직선 17%, 곡선 14%), 내변반경 6 m, 완화구간 3.6 m 어림을 그대로 쓴다 [C1~C6]. 층높이는 3.3 m 다 [C38]. 한 가지만 바꿨다. **반원 호형**, 곧 180° 를 도는 곡선 램프다. #142 의 호형은 150° 를 돌아 끝이 비스듬히 닿았는데, 이번에는 지하 차로 격자와 나란히 닿게 반원으로 돌렸다 [C23].`,
        `자리는 셋이다. **가장자리**는 램프 바깥 벽을 지하 남쪽 벽에 붙인 자리, **마당**은 동 남쪽 빈터의 가운데, **동 아래**는 램프 띠를 동 바닥 가운데에 넣은 자리다. 곡선 램프는 가장자리·마당에서 북쪽으로, 동 아래에서는 남쪽으로 돈다. 차는 모두 서쪽 도로의 차 문 G 에서 들어온다.`,
        `지하 1층은 같은 규칙으로 편다. 동서 차로(6.0)를 16 m 간격으로 놓되 그 기준을 **코어 기준**(코어 남면) 또는 **램프 기준**(램프 끝) 둘로 해 보고, 양 끝에 남북 순환 차로를 둔다. 기둥은 8.1 m 간격(칸 셋)이고 원점을 0.1 m 씩 81가지로 밀어 본다. 코어가 램프나 차로와 겹치면 벽 줄 간격 4.8 m 의 배수로 동 안에서 민다. 이 조합 가운데 코어가 갈 곳이 있고 대수가 가장 많은 것을 그 안의 지하로 삼는다 [C14, C25].`,
        { note: '우리 말로 바꾸면 이 시험은 "램프 놓기" 한 줄을 바꿨을 때 뒤의 "차로 놓기 · 질서 놓기 · 코어 놓기" 줄이 어떻게 따라 움직이나를 본 것이다. 엔진이 안을 많이 만들고 펼치는 흐름(D-241)의 아주 작은 판이다 [C22].' },
      ],
    },
    {
      title: '2. 램프를 옮기면 지하가 따라 바뀐다',
      body: [
        `지하 차로는 램프 끝이 아니라 코어가 정한다. 램프 끝에 동서 차로를 맞추면 ${rampConf}/12 안에서 그 격자의 한 차로가 코어 줄(y 29~35)을 지나가고, 코어는 동서로 밀어도 차로를 피할 수 없다. 코어가 갈 곳이 있는 것만 남기면 열두 안 모두 코어 남면에 맞춘 차로가 뽑혔다. 램프 기준이 대수가 더 많았던 안(${list(rampMore)})도 코어와 부딪친 안이었다 [C27, C28].`,
        { figure: 'F1' },
        `그 대가로 램프 끝은 차로로 곧게 들지 못한다. 코어 기준 차로에서 ${R.schemes.filter((s) => s.lay.junction === 'turn').length}안은 한 번, ${R.schemes.filter((s) => s.lay.junction === 'turn2').length}안은 두 번 돌아 차로에 든다 [C29]. 직선 램프를 가장자리에 두면 끝이 남쪽 벽 가까이(y ${f1(S_('직가').P.land[1])})에 닿아, 바로 옆으로 꺾어 북쪽 차로로 올라간다 [F1].`,
        { figure: 'F2' },
        `L형은 끝이 남북으로 닿아 한 번 돌면 되므로 지하와 잘 맞물린다. 가장자리 L형은 ${S_('L가').lay.cars}대로 열두 안 가운데 ${by((s) => s.lay.cars).findIndex((s) => s.code === 'L가') + 1}번째이고, 마당에서는 L형이 가장 많다(${S_('L마').lay.cars}대). 다만 끝이 코어 C1 앞을 막아 C1 을 ${f1(S_('L가').lay.coreInfo[0].moved)} m 밀어야 했다 [C27, C30].`,
        { figure: 'F3' },
        { figure: 'F4' },
        `원형과 반원은 바닥이 커서 가장자리와 동 아래에서 대수가 가장 적다(${S_('호가').lay.cars}~${S_('원가').lay.cars}대, ${S_('호동').lay.cars}~${S_('원동').lay.cars}대). 원형은 가운데 섬을 쓰지 못한다고 본 탓도 있다. 마당에서는 직선도 ${S_('직마').lay.cars}대로 적다. 마당 가운데에 놓인 램프 띠가 칸 줄을 끊고, 끝에서 두 번 돌아 드는 띠가 또 칸을 지우기 때문이다 [C24, C27, C29].`,
        `동 아래에 넣으면 코어가 움직인다. 램프 띠(6.6~7.1 m)와 코어(6 m)는 12 m 깊이의 동 바닥에 나란히 들어가지 않는다. 그래서 직선·반원·원형을 동 아래에 두면 코어 C1 을 14.4 m 옮겨야 했고, L형은 9.6 m 였다 [C30]. #143 의 "동 안 램프" 꼴이 C1 을 14.4 m 옮긴 것과 같은 값이다 [C16].`,
        { table: T2 },
        `기둥 줄은 램프가 끊는 자리에 맞춰 밀린다. 대수가 가장 많은 원점은 안마다 달랐고(${Math.min(...R.schemes.map((s) => s.lay.gx))}~${Math.max(...R.schemes.map((s) => s.lay.gx))} m), 그 원점에서 위층 벽 줄과 맞는 줄은 ${Math.min(...onBest)}~${Math.max(...onBest)}/11 이다 [C37]. 4.8 과 8.1 은 공배수가 멀어서, 원점을 어디에 두어도 셋을 넘지 못한다 [C15, C37, F8].`,
      ],
    },
    {
      title: '3. 램프 끝에서 차로로 도는 자리',
      body: [
        `램프 끝의 90° 회전은 승용은 지나고 소형은 못 지난다. 들어오는 차로를 2차로의 내려가는 반쪽 3.0 m 로 보고 6.0 m 차로로 돌렸더니, 승용은 여유 ${f2(J.승용R.min)} m 를 남기고 소형은 가장 나은 길잡이로도 ${f2(-J.소형R.min)} m 넘었다 [C26, C33].`,
        { figure: 'F5' },
        `소형이 지나려면 들어오는 차로가 ${need.소형 ? f2(need.소형.lane) : '?'} m 여야 한다 [C34]. **들어갈 차**, 곧 램프마다 적는 검사용 차량(D-245)이 소형인 단지라면 2.7 m 조항이 걸리는 바로 그 단지다 [C7, C20]. 그곳에서는 램프 끝 회전 자리를 0.5 m 넓히거나 모서리를 따야 한다.`,
        { table: T4 },
        `이 결과는 #142 의 곡선 램프 결과와 같은 방향이다. 법정 너비를 지켜도 소형은 곡선 2차로 안쪽 차로에서 벽에 닿았다 [C11]. 우리 말로 바꾸면 소형은 램프 몸통과 램프 끝, 두 군데에서 따로 걸린다. 회전 궤적 검사는 램프 곡선부만이 아니라 램프 끝과 차로의 이음에도 걸어야 한다.`,
        `계산은 평면 자전거 모형이고 경사·완화구간의 높이 변화는 넣지 않았다 [C10]. 최소 반지름도 #142 의 읽기(바깥 앞바퀴 중심)를 이어 썼다 [C9]. 그래서 0.06 m 넘음은 "아슬아슬하게 안 된다" 로 읽어야 한다.`,
      ],
    },
    {
      title: '4. 거꾸로: 동과 코어가 먼저면 램프는 어디에 놓이나',
      body: [
        `동과 코어, 코어 기준 차로를 먼저 고정하면 램프 머리가 설 수 있는 곳은 남쪽 마당과 동 서쪽 끝(x 0~6)이다. 램프 머리를 1 m 격자로 옮기고 곡선은 남·북 두 방향으로 돌려 보며 조건을 지나는 안을 모두 찾았다 [C35].`,
        { figure: 'F6' },
        `동 남면 앞과 코어 줄(y 26~38)에는 머리가 거의 서지 못한다. 그 띠에 선 머리는 네 꼴을 합쳐 ${KINDS.reduce((n, k) => n + [...rv[k].heads.keys()].filter((key) => { const y = Number(key.split(',')[1]); return y >= 26 && y <= 38; }).length, 0)}칸뿐이다. 그곳에서 시작하면 땅 위 진입로가 동을 지나거나, 끝에서 차로로 잇는 6 m 띠가 코어를 지나기 때문이다. 동 아래로 몸통이 지나는 안은 있지만 머리가 동 바닥 안에 서는 것은 ${KINDS.filter((k) => rv[k].headUnder).map((k) => `${k} ${rv[k].headUnder}칸`).join(', ')}뿐이고 모두 동 서쪽 끝(x 6)에 붙어 있다 [C35].`,
        `직선이 놓일 자리가 가장 많고(${rv.직선.nOk}안), 곡선 꼴은 직선의 ${Math.round((Math.min(rv.L형.nOk, rv.호형.nOk) / rv.직선.nOk) * 100)}~${Math.round((Math.max(rv.L형.nOk, rv.원형.nOk) / rv.직선.nOk) * 100)}% 다 [C35]. 반원은 끝이 들어온 쪽으로 돌아오므로 머리가 마당 남쪽(y 3~8)이나 코어 앞(y 20~25) 두 줄에만 선다. 우리 말로 바꾸면 "동과 코어가 먼저" 일 때 램프 꼴을 고르는 첫 기준은 바닥 넓이가 아니라 끝이 차로에 어떻게 닿느냐다.`,
        { note: '이 그림은 엔진이 "램프 놓기" 줄에 낼 알림의 모양이다. 칠해지지 않은 곳에 램프를 놓아도 막지 않는다. 대신 무엇이 걸리는지(코어, 진입로, 잇는 띠)를 함께 낸다(D-238) [C22].' },
      ],
    },
    {
      title: '5. 무엇을 내주나',
      body: [
        `램프를 땅 위에 두면 구멍과 진입로를, 동 아래에 두면 동 1층과 코어 자리를 내준다. 땅 구멍은 ${f1(S_('직동').g.open)}㎡(직선·동 아래)에서 ${f1(S_('원가').g.open)}㎡(원형)까지 벌어지고, 동 아래 안은 동 1층을 ${f1(S_('L동').g.covered)}~${f1(S_('원동').g.covered)}㎡ 잃는다 [C31].`,
        { figure: 'F7' },
        { table: T1 },
        `사람 길을 건드리지 않은 것은 직선뿐이었다. 곡선 꼴은 바닥이 동 쪽으로 솟아 동 앞 사람 길 4.5 m 안에 들어오거나(${nearS.length}안), 사람 길을 끊었다(${blockedS.length}안) [C34 → C33]. 마당 원형처럼 사람 길이 끊긴 안은 다리나 돌아가는 길이 든다.`.replace('[C34 → C33]', `[${claims.find((c) => c.claim.includes('4.5 m 안을 걷는')).id}]`),
        `깊이는 대수로 갚는다. 전이 판으로 바닥이 4.05 m 가 되면 램프가 길어져 같은 자리에서 ${Math.min(...deepDrop)}~${Math.max(...deepDrop)}대가 준다. 동 아래를 비우면 ${Math.min(...R.schemes.map((s) => s.lay.underBlock))}~${Math.max(...R.schemes.map((s) => s.lay.underBlock))}대를 잃는다. 위층을 기둥식으로 바꾸면 대수는 그대로지만 동이 3.6 m 높아진다 [C13, C36].`,
        { figure: 'F8' },
        { table: T3 },
        `흥미로운 것은 동 아래 램프다. 동 아래 바닥을 램프가 차지하니 그 아래에 칸이 적고, 전이 (b) 의 손실이 열두 안 가운데 가장 작다(동 아래 넷 ${Math.min(...R.schemes.filter((s) => s.pos === '동 아래').map((s) => s.lay.underBlock))}~${Math.max(...R.schemes.filter((s) => s.pos === '동 아래').map((s) => s.lay.underBlock))}대, 나머지 ${Math.min(...R.schemes.filter((s) => s.pos !== '동 아래').map((s) => s.lay.underBlock))}~${Math.max(...R.schemes.filter((s) => s.pos !== '동 아래').map((s) => s.lay.underBlock))}대) [C36]. 우리 말로 바꾸면 동 아래 램프는 동 1층을 내주는 대신 전이 문제의 일부를 덜어 준다. 다만 덮인 램프를 가로지르는 위층 벽 줄 ${Math.min(...R.schemes.filter((s) => s.pos === '동 아래').map((s) => s.g.wallsOverRamp))}~${Math.max(...R.schemes.filter((s) => s.pos === '동 아래').map((s) => s.g.wallsOverRamp))}개는 램프 위에서 받아야 한다(results.json ground.wallsOverRamp).`,
      ],
    },
    {
      title: '6. #143 의 결정 요청 셋을 이 결과로 다시 쓰기',
      body: [
        `#143-가(지하 먼저 첫 줄)는 "차 문·사람 문 두 줄" 에 "코어 기준 차로" 한 줄을 붙여 다시 쓴다. 이번 결과에서 차로는 램프가 아니라 코어를 따랐고, 램프 끝은 그 차로로 도는 자리에서 검사된다 [C28, C29]. 나란히 걷기와 교차 두 검사는 그대로 쓸 만했다. 곡선 꼴이 사람 길을 건드린 것을 그 둘이 잡았다 [C16, C32].`,
        `#143-나(흙 깊이와 전이 세 갈래)는 "안마다 세 갈래의 값을 나란히" 로 다시 쓴다. 전이 판의 비용은 깊이만이 아니라 램프가 길어져 잃는 대수(${Math.min(...deepDrop)}~${Math.max(...deepDrop)}대)로도 나타나고, 동 아래 램프는 (b) 의 손실을 줄인다 [C36].`,
        `#143-다(환기 자리)는 바꿀 근거가 이번에 생기지 않았다. 다만 땅 위 램프 구멍(${f1(S_('직가').g.open)}~${f1(S_('원가').g.open)}㎡)은 그 자체로 바깥 공기가 드는 자리이므로 땅 나누기에서 급기구와 함께 놓는다 [C31]. 세 요청의 전문은 보고서 폴더의 decisions.md 에 있다.`,
        { list: [
          '다음 카드 후보 1: 램프 끝 이음 검사 — 램프 끝과 차로의 이음에 회전 궤적을 걸고, 소형이 걸리면 회전 자리 넓히기·모서리 따기·1차로 분리 세 길을 낸다(D-245 의 확장, 알림만).',
          '다음 카드 후보 2: 동 둘 이상에서 램프와 지하 — 동이 둘이면 코어 줄이 둘이 되어 코어 기준 차로가 서로 다툰다. 같은 시험을 #114 대지 두 동에서 돌린다.',
        ] },
      ],
    },
  ],
  conclusion: [
    `첫째, 지하 차로는 코어가 정하고 램프는 그 차로에 맞춰 돈다. 열두 안 모두 코어 기준 차로가 뽑혔다 [C28]. 그래서 우리에게는 지하 먼저 기록의 순서가 "차 문·사람 문 → 코어 기준 차로 → 램프" 이고, 램프 줄은 끝의 회전 검사를 결과구로 단다.`,
    `둘째, 램프 끝 회전 자리는 소형에게 0.06 m 좁다 [C33, C34]. 그래서 들어갈 차가 소형인 단지(2.7 m 조항)에서는 회전 궤적 검사를 램프 곡선부뿐 아니라 끝의 이음에도 걸어야 한다.`,
    `셋째, 안마다 내주는 것이 다르다. 땅 위 램프는 구멍과 진입로, 동 아래 램프는 동 1층과 코어 자리, 전이 판은 대수를 내준다 [C31, C36]. 그래서 엔진은 안을 막지 않고 이 넷(대수, 깊이, 구멍·빈터, 동 1층)을 나란히 보여 주고 사람이 고르게 한다. 남은 일은 동이 둘 이상일 때 코어 기준 차로끼리의 다툼과, 램프 끝 이음 검사를 법규 팩에 넣는 일이다.`,
  ],
  method: `#142 의 ramp.mjs 를 이 폴더로 복사해 호형만 반원으로 고쳤고, #143 의 대지·동·코어·벽 줄 값과 진입 지표(나란히 걷기 4.5 m, 교차)를 calc.mjs 로 옮겨 열두 안을 계산했다. 램프 놓기는 자리마다 조건(대지 안, 끝이 지하 1층 안, 땅 위 자리는 동에서 1 m 띄움)을 만족하는 가장 가까운 자리를 0.1~0.5 m 간격으로 찾았다. 지하 1층은 차로 기준 둘 × 잇는 방법 둘 × 기둥 원점 81가지를 펴서 고른다. 회전 궤적은 #142 의 자전거 모형을 직선–원호–직선 길잡이로 바꿔 길잡이 위치·반지름을 훑었다. 거꾸로 시험은 1 m 격자의 램프 머리 2,601곳 × 곡선 방향 둘 × 꼴 넷을 검사했다. 법령 값은 앞 보고서(#142, #143)의 주장을 등급 그대로 인용했고 새 웹 조사는 하지 않았다. 계산은 gen.mjs 를 돌리면 results.json 과 이 data.json 이 함께 다시 만들어진다. 테스트: calc.test.mjs.`,
  limitations: [
    '새 웹 조사는 하지 않았다(셸의 외부 접속 제한). 법령 값은 #142·#143 의 주장을 등급 그대로 인용했다.',
    '지하 1층을 펴는 규칙(차로 16 m 간격, 양 끝 순환 차로, 코어를 4.8 배수로 밀기)은 시험 규칙이다. 사람이 그린 지하보다 대수가 적게 나올 수 있다. 대수는 상대 비교로만 읽는다.',
    '램프 바닥 아래와 원형의 가운데 섬을 모두 못 쓴다고 보았다. 실제로는 램프 높은 쪽 아래를 창고·설비로 쓰기도 한다.',
    '사람 문을 한 자리(y 27)에 고정했다. 사람 문을 옮기면 곡선 꼴의 나란히 걷기와 막힘은 줄 수 있다.',
    '회전 궤적은 평면 모형이고 램프 끝 완화구간의 높이 변화, 기둥 모서리, 연석은 넣지 않았다. 차로 쪽은 칸 선을 벽처럼 보았다.',
    '지하 2층 이하, 환기 풍량·덕트, 구조 해석은 범위 밖이다. 전이 (c) 의 +3.6 m 는 #143 값을 그대로 썼다.',
    '동 아래 램프 위를 가로지르는 벽 줄의 수는 세었지만 받는 방법(2층 전이 보)은 다루지 않았다.',
  ],
  next: [
    '램프 끝 이음 검사: 회전 자리 넓히기·모서리 따기·1차로 분리 가운데 어느 것이 대수를 가장 적게 잃나.',
    '동 둘 이상: 코어 줄이 둘이면 코어 기준 차로가 어느 동을 따르나.',
    '사람 문을 옮기며(경계 위 1 m 간격) 곡선 램프의 나란히 걷기와 막힘이 0 이 되는 자리가 있나.',
  ],
  sources: [
    { id: 'S1', title: '저장소: #142 주차 램프 v0 (평가 대기, 원격 브랜치 claude/research-142-parking-ramp 의 data.json, ramp.mjs, decisions.md)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-142-parking-ramp/research/reports/2026-12-27-parking-ramp', kind: '도면' },
    { id: 'S2', title: '저장소: #143 지하 먼저 v0 (평가 대기, 원격 브랜치 claude/research-143-basement-first 의 data.json, calc.mjs, decisions.md)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-143-basement-first/research/reports/2026-12-27-basement-first', kind: '도면' },
    { id: 'S3', title: '저장소: ADR-0074 방·램프·차양은 숫자 대신 조건으로 (제안, 회의 PR 브랜치 claude/secretary-meeting-20261227)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/secretary-meeting-20261227/docs/adr/ADR-0074-rooms-ramps-shading-as-checks.md', kind: '원전' },
    { id: 'S4', title: '저장소: 이슈 #155 카드 본문', url: 'https://github.com/lvnovrthts/archlang/issues/155', kind: '원전' },
    { id: 'S5', title: '저장소: ADR-0073 막지 않고 많이 만든다 (제안, 회의 PR 브랜치 claude/secretary-meeting-20261227)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/secretary-meeting-20261227/docs/adr/ADR-0073-generate-first-judge-as-advice.md', kind: '원전' },
    { id: 'S6', title: '이 보고서의 계산: ramp.mjs(#142 에서 복사·수정), calc.mjs, gen.mjs, results.json', kind: '도면' },
    { id: 'S7', title: '어림(출처 없음, 이 보고서의 시험 규칙)', kind: '해설' },
  ],
  claims,
  figures: figs,
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 주장 ${claims.length} (${tally}), 도판 ${figs.length}`);
