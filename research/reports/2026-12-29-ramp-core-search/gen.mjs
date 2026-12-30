#!/usr/bin/env node
// #160 보고서 생성: search.json(찾기 결과)을 읽어 안마다 다각형으로 다시 펴고, 흔들기를 셈하고, 표·도판을 만들어 data.json 과 results.json 을 쓴다.
// 사용법: node research/reports/2026-12-29-ramp-core-search/search.mjs   (몇 분, search.json)
//         node research/reports/2026-12-29-ramp-core-search/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-29-ramp-core-search
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calc.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const SR = JSON.parse(readFileSync(join(DIR, 'search.json'), 'utf8'));
const { r2, r1, SITE, BLOCK, B1, CORES, B } = C;
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const B1A = (B1[2] - B1[0]) * (B1[3] - B1[1]);
const rng = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(r2(v)); return o; };

// ---------- 안 정리 ----------
const parseKey = (k) => { const [kind, zone, F, junction, core] = k.split('|'); return { kind, zone, F, junction, core }; };
const upper = SR.upper.list.map((s) => ({ ...s, sig: parseKey(s.key) }));
const six = C.distinctSix(upper, 6, 2);
const best = six[0];
const fixedBest = SR.fixed.list[0], freeBest = SR.free.list[0];

// #155 의 1등(직선·가장자리 66대)을 이 보고서의 셈으로 다시 편다
const s155 = B.scheme('직선', '가장자리');
const base = {
  kind: '직선', m: s155.P.m, ox: s155.P.ox, oy: s155.P.oy, F: 'EW', a: s155.lay.centers[0], gx: s155.lay.gx, conn: 'side', junction: 'turn2',
  c1: C.ORIG[0], c2: C.ORIG[1], mode: 'upper', mvs: 0,
};

const JT = { straight: '곧게', turn: '한 번 돎', turn2: '두 번 돎' };
const FT = { EW: '동서', NS: '남북' };
const faceT = (c) => `${c.face === 'S' ? '남' : '북'}면${c.rot ? '·눕힘' : ''}`;
const coreT = (s) => { const [a, b] = [s.c1, s.c2].sort((p, q) => p.r[0] - q.r[0]); return `${faceT(a)} / ${faceT(b)}`; };
const nameOf = (s) => `${s.kind}·${s.zone ?? C.zoneOf(C.placeAt(s.kind, s.m, s.ox, s.oy))}·${FT[s.F]} 차로`;

function full(s) {
  const E = C.exact(s);
  if (!E.ok) throw new Error(`정확한 셈에서 안 됨: ${JSON.stringify({ k: s.kind, ox: s.ox, oy: s.oy })}`);
  const P = E.P;
  const g = C.ground(P, s.c1, s.c2);
  const [a, b] = [s.c1, s.c2].sort((p, q) => p.r[0] - q.r[0]);
  const mv = C.coreMoved(a, b);
  // 램프 끝 회전 검사: 들어오는 차로 = 램프 끝의 내려가는 반쪽(W/2), 잇는 띠가 있으면 그 반쪽(3.0)
  const lane1 = s.conn === 'ahead' || (s.conn === 'perp' && E.rs.connector) ? 3.0 : P.W / 2;
  const turns = s.junction === 'straight' ? [] : s.junction === 'turn2' ? [lane1, 3.0] : [lane1];
  const jc = turns.map((ln) => ({ lane: ln, 승용: C.junctionCheck('승용', ln).min, 소형: C.junctionCheck('소형', ln).min }));
  const zone = C.zoneOf(P);
  const lowHit = C.exactHits(P).low;
  const aisleBlocked = E.G.ewW.some((b) => lowHit([b[0] + 0.05, b[1] + 0.05, b[2] - 0.05, b[3] - 0.05]));
  return { ...s, zone, aisleBlocked, E, P, g, units: C.units(a, b), moved: mv, mvs: r2(mv[0] + mv[1]), cars: E.cars, perCar: r1(B1A / E.cars), jc, cols: C.columnsOf(E).length };
}
const BASE = full(base);
const SIX = six.map(full);
const FIX = full({ ...fixedBest, mode: 'fixed' });
const FREE = full({ ...freeBest, mode: 'free' });
const BEST = SIX[0];
if (BASE.cars !== 66) throw new Error(`#155 1등을 다시 편 대수가 66 이 아니다: ${BASE.cars}`);

// ---------- 흔들기(1등을 1~2 m) ----------
function refitGrid(P, s, cands, mode) {
  const grids = C.gridSet([s.F], rng(s.a - 1, s.a + 1, 0.25), rng(2, 10, 0.1), cands);
  const r = C.search({ kinds: [s.kind], mirrors: [s.m], oxs: [P.ox], oys: [P.oy], grids, cands, mode, keep: 30 });
  for (const x of r.top) { const E = C.exact({ ...x, mode }); if (E.ok) return E.cars; }
  return null;
}
const cand06 = C.coreCands(0.6);
function rampWhy(P) {
  if (!P.all.every((p) => p[0] >= SITE[0] - 1e-6 && p[0] <= SITE[2] + 1e-6 && p[1] >= SITE[1] - 1e-6 && p[1] <= SITE[3] + 1e-6)) return '램프가 대지 밖';
  if (!P.low.every((pc) => pc.bb[0] >= B1[0] - 0.01 && pc.bb[1] >= B1[1] - 0.01 && pc.bb[2] <= B1[2] + 0.01 && pc.bb[3] <= B1[3] + 0.01)) return '깊은 몸통이 지하 벽 밖';
  return '끝이 지하 밖이거나 진입로가 동을 지남';
}
const shake = [];
const D = [-2, -1, 1, 2];
const tryExact = (s) => { const E = C.exact(s); return E.ok ? E.cars : null; };
const mvCore = (c, dx) => ({ ...c, x0: r2(c.x0 + dx), r: C.coreRect(c.x0 + dx, c.face, c.rot) });
const [bc1, bc2] = [BEST.c1, BEST.c2].sort((p, q) => p.r[0] - q.r[0]);
for (const [row, f] of [
  ['램프 동서', (d) => ({ ...BEST, ox: r2(BEST.ox + d) })],
  ['램프 남북', (d) => ({ ...BEST, oy: r2(BEST.oy + d) })],
  ['왼쪽 코어 동서', (d) => ({ ...BEST, c1: mvCore(bc1, d), c2: bc2 })],
  ['오른쪽 코어 동서', (d) => ({ ...BEST, c1: bc1, c2: mvCore(bc2, d) })],
]) {
  const cells = [];
  for (const d of D) {
    const s = f(d);
    const P = C.placeAt(s.kind, s.m, s.ox, s.oy);
    const okR = C.validRamp(P);
    const pair = C.pairOk(s.c1, s.c2, 'upper');
    const why = !okR ? rampWhy(P) : !pair ? '위층 조건' : null;
    const E = okR && pair ? C.exact(s) : null;
    const fixedCars = E && E.ok ? E.cars : null;
    const why2 = why ?? (E && !E.ok ? (E.why ?? '코어가 램프·차로와 부딪침') : null);
    let refit = null;
    if (okR && pair) refit = row.startsWith('램프') ? refitGrid(P, s, cand06, 'upper') : refitGrid(P, s, [s.c1, s.c2], 'fixed');
    if (refit !== null && fixedCars !== null) refit = Math.max(refit, fixedCars);
    cells.push({ d, fixed: fixedCars, refit, why: why2 });
  }
  shake.push({ row, cells });
}

// ---------- results.json ----------
const brief = (x) => ({
  name: nameOf(x), kind: x.kind, zone: x.zone, mirror: x.m === -1, rampHead: [x.ox, x.oy], aisle: FT[x.F], aisleCenters: x.E.G.centers, gx: x.gx, conn: x.conn, junction: x.junction,
  cars: x.cars, perCar: x.perCar, cores: [x.c1, x.c2].sort((p, q) => p.r[0] - q.r[0]).map((c) => ({ rect: c.r, face: c.face, rot: c.rot })), coreMoved: x.moved, units: x.units,
  ground: { rampArea: x.g.area, open: x.g.open, covered: x.g.covered, approach: x.g.approach, near: x.g.near, pedCross: x.g.cross, pedLen: x.g.pedLen, carLen: x.g.carLen },
  turns: x.jc, columns: x.cols,
});
const res = {
  fixed: { SITE, BLOCK, B1, CORES, CORE: C.CORE, UNIT_MIN: C.UNIT_MIN, TOUCH: C.TOUCH, MOD: C.MOD },
  search: { grid: SR.grid, upper: { ramps: SR.upper.nR, valid: SR.upper.nV, evals: SR.upper.nE, kinds: SR.upper.nSig }, fixed: { evals: SR.fixed.nE, kinds: SR.fixed.nSig }, free: { evals: SR.free.nE, kinds: SR.free.nSig } },
  base155: brief(BASE), fixedBest: brief(FIX), freeBest: brief(FREE), six: SIX.map(brief),
  allKinds: upper.map((s) => ({ key: s.key, cars: s.cars, mvs: s.mvs })),
  shake,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(res, null, 1) + '\n');

// ---------- 도형 도우미 ----------
const P2 = (p) => p.map(r2);
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(P2), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map(P2), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: P2(at), text: t, size: 's', ...o });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map(P2), role, ...o });
const rect = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const OX = 4;
const mv = (p) => [p[0] + OX, p[1]];

function carPath(x) {
  const P = x.P, rs = x.E.rs, G = x.E.G;
  const T = G.F === 'NS' ? (p) => [p[1], p[0]] : (p) => p;
  const pts = [[-3.5, P.yc], [P.ox, P.yc]];
  P.down.forEach((p, i) => { if (i % 3 === 0) pts.push(p); });
  const Lw = P.down[P.down.length - 1];
  pts.push(Lw);
  const L = T(Lw), d = T(P.dir), c = rs.connector;
  const near = (y) => [...G.centers].sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
  let more = [];
  if (x.conn === 'straight') more = [[L[0] + d[0] * 8, L[1]]];
  else if (x.conn === 'side') { const xx = (c[0] + c[2]) / 2, t = near(L[1]); more = [[xx, L[1]], [xx, t], [xx + d[0] * 8, t]]; }
  else if (x.conn === 'ahead') { const xx = d[0] > 0 ? c[2] - 3 : c[0] + 3, t = near(L[1]); more = [[xx, L[1]], [xx, t]]; }
  else { const goN = d[1] > 0; const t = G.centers.filter((cc) => (goN ? cc + 3 >= L[1] : cc - 3 <= L[1])).sort((a, b) => (goN ? a - b : b - a))[0]; more = [[L[0], t], [L[0] + 8 * (L[0] < 30 ? 1 : -1), t]]; }
  return pts.concat(more.map(T));
}
function planShapes(x, o = {}) {
  const sh = [];
  const P = x.P;
  sh.push(poly(rect([-4, 0, 0, 50]).map(mv), 'ghost'));
  sh.push(poly(rect(SITE).map(mv), 'axis'));
  sh.push(poly(rect(B1).map(mv), 'beyond'));
  for (const s of x.E.stalls) sh.push(poly(rect([s[0] + 0.15, s[1] + 0.15, s[2] - 0.15, s[3] - 0.15]).map(mv), 'space')); // 칸 하나하나(셀 수 있게 0.15 m 들여 그림)
  for (const [cx, cy] of C.columnsOf(x.E)) sh.push(poly(rect([cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3]).map(mv), 'cut'));
  sh.push(poly(rect(BLOCK).map(mv), 'note'));
  for (const c of CORES) if (![x.c1, x.c2].some((k) => k.r.join() === c.join())) sh.push(poly(rect(c).map(mv), 'ghost'));
  for (const c of [x.c1, x.c2]) sh.push(poly(rect(c.r).map(mv), 'cut'));
  for (const p of P.polys) sh.push(poly(p.pts.map(mv), 'zone'));
  if (P.island) sh.push(poly(P.island.map(mv), 'ghost'));
  sh.push(arrow(carPath(x).map(mv), 'accent'));
  for (const pl of x.g.peds) sh.push(arrow(pl.map(mv), 'note'));
  sh.push(text(mv([-2, P.yc + (P.yc > 27 ? 3.2 : -3.2)]), 'G'));
  sh.push(text(mv([-2, C.PED.y + (P.yc > 27 ? -3.2 : 3.2)]), 'P'));
  if (o.label) sh.push(text(mv([30, 47.6]), o.label));
  return sh;
}
const panel = (x, title) => ({ title, width: 64, height: 50, shapes: planShapes(x) });

// ---------- 도판 ----------
const F1 = {
  id: 'F1', view: 'plan', wide: true,
  panels: [panel(BASE, `#155 1등 · ${BASE.cars}대`), panel(FIX, `코어 그대로 · ${FIX.cars}대`), panel(BEST, `함께 움직임 · ${BEST.cars}대`)],
};
const sixPanels = SIX.map((x, i) => panel(x, `${i + 1}. ${x.kind}·${x.zone}·${FT[x.F]} · ${x.cars}대`));
const F2 = { id: 'F2', view: 'plan', wide: true, panels: sixPanels.slice(0, 3) };
const F3 = { id: 'F3', view: 'plan', wide: true, panels: sixPanels.slice(3) };

// F5 흔들기
function shakeFig() {
  const sh = [];
  const cw = 13, ch = 7, x0 = 22, rows = shake.length, H = rows * ch + 16, W = x0 + 5 * cw + 2;
  const Y = (i) => H - 9 - (i + 1) * ch;
  const cols = [-2, -1, 0, 1, 2];
  cols.forEach((d, j) => sh.push(text([x0 + j * cw + cw / 2, H - 5], d === 0 ? '1등' : `${d > 0 ? '+' : ''}${d} m`)));
  shake.forEach((r, i) => {
    sh.push(text([x0 - 1.5, Y(i) + ch / 2], r.row, { anchor: 'end' }));
    cols.forEach((d, j) => {
      const c = d === 0 ? { fixed: BEST.cars, refit: BEST.cars, pair: true } : r.cells.find((q) => q.d === d);
      const v = c.fixed;
      const role = d === 0 ? 'accent' : v === null ? 'ghost' : BEST.cars - v >= 5 ? 'cut' : BEST.cars - v >= 1 ? 'space' : 'zone';
      const cell = [x0 + j * cw + 0.4, Y(i) + 0.4, x0 + (j + 1) * cw - 0.4, Y(i) + ch - 0.4];
      sh.push(poly(rect(cell), role));
      const t1 = v === null ? '안 됨' : `${v}`;
      const t2 = c.refit === null ? '' : `→ ${c.refit}`;
      sh.push(text([cell[0] + 3.2, Y(i) + ch / 2], t1, { anchor: 'middle' }));
      if (d !== 0 && t2) sh.push(text([cell[0] + 8.6, Y(i) + ch / 2], t2, { anchor: 'middle' }));
    });
  });
  sh.push(text([x0 + 2.5 * cw, 2.2], '왼쪽 숫자: 나머지 그대로 · 오른쪽: 차로·기둥(램프면 코어도) 다시 맞춤'));
  return { id: 'F5', view: 'diagram', wide: true, width: W, height: H, shapes: sh };
}
const F5 = shakeFig();

// F4 무엇이 닮았나: 꼴마다 가장 많은 대수 ↔ 코어 이동, ↔ 동 1층 잃음
const sigFull = upper.map((s) => { const P = C.placeAt(s.kind, s.m, s.ox, s.oy); return { ...s, covered: r1(C.ground(P, s.c1, s.c2).covered), approach: Math.max(0, s.ox) }; });
const KROLE = { 직선: 'cut', L형: 'accent', 호형: 'zone', 원형: 'mass' };
function chart(xKey, xMax, xLabel) {
  const W = 100, H = 64, x0 = 12, y0 = 10, xw = 82, yh = 48, cMin = 30, cMax = 80;
  const X = (v) => x0 + (Math.min(v, xMax) / xMax) * xw, Y = (c) => y0 + ((c - cMin) / (cMax - cMin)) * yh;
  const sh = [];
  sh.push(line([[x0, y0 + yh], [x0, y0], [x0 + xw, y0]], 'note'));
  for (let c = cMin; c <= cMax; c += 10) { sh.push(line([[x0 - 1, Y(c)], [x0, Y(c)]], 'note')); sh.push(text([x0 - 2.5, Y(c)], `${c}`, { anchor: 'end' })); }
  for (let v = 0; v <= xMax + 1e-9; v += xMax / 5) { sh.push(line([[X(v), y0], [X(v), y0 - 1]], 'note')); sh.push(text([X(v), y0 - 3.5], `${r1(v)}`)); }
  sh.push(text([x0 + xw / 2, 1.5], xLabel));
  sh.push(text([x0 - 1, y0 + yh + 4], '대수', { anchor: 'start' }));
  sh.push(line([[x0, Y(66)], [x0 + xw, Y(66)]], 'ghost'));
  sh.push(text([x0 + xw - 1, Y(66) - 2.2], '#155 66', { anchor: 'end' }));
  for (const s of sigFull) sh.push({ kind: 'circle', at: P2([X(s[xKey]), Y(s.cars)]), r: 0.8, role: KROLE[s.kind] });
  const boxes = [];
  SIX.forEach((x, i) => {
    const v = xKey === 'mvs' ? x.mvs : x.g.covered;
    const p = [X(v), Y(x.cars)];
    const cands = [[3.2, 0], [-3.2, 0], [0, 3], [0, -3], [4.5, 3], [-4.5, 3], [4.5, -3], [-4.5, -3]];
    let at = null;
    for (const [dx, dy] of cands) { const c = [p[0] + dx, p[1] + dy]; const b = [c[0] - 1.8, c[1] - 1.6, c[0] + 1.8, c[1] + 1.6]; if (!boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) { at = c; boxes.push(b); break; } }
    sh.push({ kind: 'circle', at: P2(p), r: 1.4, role: 'accent' });
    sh.push(text(at ?? [p[0] + 3, p[1]], `${i + 1}`));
  });
  return { width: W, height: H, shapes: sh };
}
const F4 = { id: 'F4', view: 'diagram', wide: true, panels: [{ title: '대수 ↔ 코어가 옮긴 거리(둘 합, m)', ...chart('mvs', 30, '코어 이동 m') }, { title: '대수 ↔ 동 1층에서 잃는 면적(㎡)', ...chart('covered', 250, '동 1층 잃음 ㎡') }] };

// F6 위층이 내주는 것: 동 띠에 코어와 세대 폭
function upperFig() {
  const rows = [['#155', BASE], ...SIX.map((x, i) => [`${i + 1}`, x])];
  const rh = 7, LX = 6, H = rows.length * rh + 3, W = 48 + LX + 2;
  const sh = [];
  rows.forEach(([lab, x], i) => {
    const y = H - (i + 1) * rh;
    const m = (p) => [p[0] - BLOCK[0] + LX, p[1] - BLOCK[1] + y];
    const s = 0.4; // 12 m 깊이를 4.8 로 줄여 그린다(가로는 실제)
    const mm = (p) => { const q = m(p); return [q[0], y + (p[1] - BLOCK[1]) * s]; };
    sh.push(text([0.5, y + 2.4], lab, { anchor: 'start' }));
    sh.push(poly(rect(BLOCK).map(mm), 'note'));
    for (const w of C.WALLS) sh.push(line([[w, BLOCK[1]], [w, BLOCK[3]]].map(mm), 'grid'));
    const [a, b] = [x.c1, x.c2].sort((p, q) => p.r[0] - q.r[0]);
    for (const c of CORES) sh.push(poly(rect(c).map(mm), 'ghost'));
    for (const c of [a, b]) {
      sh.push(poly(rect(c.r).map(mm), 'cut'));
      const cx = (c.r[0] + c.r[2]) / 2;
      sh.push(arrow([[cx, c.face === 'S' ? BLOCK[1] - 2.5 : BLOCK[3] + 2.5], [cx, c.face === 'S' ? BLOCK[1] : BLOCK[3]]].map(mm), 'accent'));
    }
    const segs = [[BLOCK[0], a.r[0]], [a.r[2], b.r[0]], [b.r[2], BLOCK[2]]];
    segs.forEach(([p, q], k) => sh.push(text(mm([(p + q) / 2, (BLOCK[1] + BLOCK[3]) / 2]), `${f1(x.units[k])}`)));
  });
  return { id: 'F6', view: 'diagram', wide: true, width: W, height: H, shapes: sh };
}
const F6 = upperFig();

// ---------- 표 ----------
const turnTxt = (x) => x.jc.length ? x.jc.map((j) => `${f2(j.lane)}: 승용 ${f2(j.승용)} · 소형 ${f2(j.소형)}`).join(' / ') : '돌지 않음';
const T1 = {
  caption: `표 1. 견주기. 같은 대지·같은 동·같은 칸 규칙(2.5 × 5.0, 차로 6.0, 기둥 8.1)으로 센 대수. 한 대당 = 지하 1층 바닥 ${Math.round(B1A)}㎡ ÷ 대수. 코어 이동 = 원래 자리(#155)에서 코어 가운데가 옮긴 거리`,
  head: ['안', '대수', '한 대당㎡', '차로', '램프 끝', '코어 이동 m'],
  rows: [['#155 1등(직선·가장자리)', BASE], ['코어 그대로, 램프·차로만 찾기', FIX], ['함께 움직임(1등)', BEST], ['위층 조건을 풂', FREE]].map(([n, x]) => [n, `${x.cars}`, f1(x.perCar), FT[x.F], JT[x.junction], x.moved.map(f1).join(' + ')]),
};
const T2 = {
  caption: '표 2. 상위 여섯(서로 다른 꼴). 꼴은 램프 꼴, 자리, 차로 방향, 램프 끝 이음, 코어 짝 다섯 가운데 둘 이상이 앞선 안들과 다르도록 골랐다. 코어는 왼쪽 / 오른쪽, "눕힘" 은 코어를 90° 돌린 것(동서 6.0 × 남북 4.8)',
  head: ['순위', '안', '대수', '한 대당㎡', '램프 끝', '코어(현관 면)', '코어 이동 m'],
  rows: SIX.map((x, i) => [`${i + 1}`, nameOf(x), `${x.cars}`, f1(x.perCar), JT[x.junction], coreT(x), x.moved.map(f1).join(' + ')]),
};
const T3 = {
  caption: `표 3. 안마다 차 길·사람 길·램프 끝 회전(알림, 막지 않음). 진입로 = 도로에서 램프 머리까지 땅 위를 달리는 길이. 나란히 = 사람 길 가운데 차 길 ${C.NEAR} m 안을 걷는 길이. 건넘 = 사람 길이 진입로나 열린 램프 구멍을 지나는 현관 수(둘 중). 차로 막힘 = 동서 차로 띠가 낮은 램프 몸통(지하 바닥에서 2.6 m 아래)과 겹쳐 그 너머가 막다른 차로가 되는 곳이 있음(#155 규칙처럼 막지 않고 그 앞 칸만 지웠다). 회전 = 들어오는 차로 너비: 차체가 차로 띠 안에 남는 가장 작은 여유(m, 음수면 넘음)`,
  head: ['안', '진입로 m', '땅 구멍㎡', '동 1층 잃음㎡', '사람 길 m', '나란히 m', '건넘', '차로 막힘', '램프 끝 회전'],
  rows: [['#155', BASE], ...SIX.map((x, i) => [`${i + 1}`, x])].map(([n, x]) => [n, f1(x.g.approach), f1(x.g.open), f1(x.g.covered), x.g.pedLen.map(f1).join(' / '), f1(x.g.near), `${x.g.cross}`, x.aisleBlocked ? '있음' : '없음', turnTxt(x)]),
};
const T4 = {
  caption: `표 4. 위층이 내주는 것. 세대 폭 = 동(48 m)을 코어 둘이 나눈 왼쪽·가운데·오른쪽 길이(가운데는 두 세대). #155 는 9.6 / 19.2 / 9.6. 벽 줄 = 코어 양옆 벽이 위층 벽 줄(4.8 간격)에서 어긋난 가장 큰 거리`,
  head: ['안', '세대 폭 m', '현관 면', '벽 줄 어긋남 m', '코어 이동 m'],
  rows: [['#155', BASE], ...SIX.map((x, i) => [`${i + 1}`, x])].map(([n, x]) => {
    const edges = [x.c1, x.c2].flatMap((c) => [c.r[0], c.r[2]]);
    const off = Math.max(...edges.map((e) => Math.min(...C.WALLS.map((w) => Math.abs(w - e)))));
    return [n, x.units.map(f1).join(' / '), coreT(x), f1(off), x.moved.map(f1).join(' + ')];
  }),
};

// ---------- 닮은 것 세기(앞선 꼴들) ----------
const lead = upper.filter((s) => s.cars >= BEST.cars - 6);
const count = (f) => { const m = new Map(); for (const s of lead) m.set(f(s), (m.get(f(s)) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const cKind = count((s) => s.sig.kind), cF = count((s) => FT[s.sig.F]), cJ = count((s) => JT[s.sig.junction]), cZone = count((s) => s.sig.zone);
const cFace = count((s) => (s.c1.face === 'S' && s.c2.face === 'S' ? '둘 다 남면' : s.c1.face === 'N' && s.c2.face === 'N' ? '둘 다 북면' : '남·북 섞임'));
const cRot = count((s) => [s.c1, s.c2].filter((c) => c.rot).length);
const cAisle = count((s) => `${s.a % 16}`);
const cntTxt = (c) => c.map(([k, n]) => `${k} ${n}`).join(', ');
const NS = upper.filter((s) => s.F === 'NS').sort(C.cmp)[0];
const EWn = upper.filter((s) => s.F === 'EW').length, NSn = upper.filter((s) => s.F === 'NS').length;
const shakeMin = Math.min(...shake.flatMap((r) => r.cells.map((c) => c.fixed ?? 0)));
const shakeAll = shake.flatMap((r) => r.cells);
const shakeBad = shakeAll.filter((c) => c.fixed === null).length;
const drop = (r) => r.cells.filter((c) => c.fixed !== null).map((c) => BEST.cars - c.fixed);
const refitGain = shakeAll.filter((c) => c.fixed !== null && c.refit !== null).map((c) => c.refit - c.fixed);
const rampCells = shake.slice(0, 2).flatMap((r) => r.cells), coreCells = shake.slice(2).flatMap((r) => r.cells);
const okVals = (cs) => cs.filter((c) => c.fixed !== null).map((c) => c.fixed);
const rangeTxt = (v) => (v.length ? (Math.min(...v) === Math.max(...v) ? `${v[0]}` : `${Math.min(...v)}~${Math.max(...v)}`) : '-');
const whyTxt = (cs) => { const m = new Map(); for (const c of cs) if (c.why) m.set(c.why, (m.get(c.why) ?? 0) + 1); return [...m].map(([k, n]) => `${k} ${n}`).join(', '); };
const rampBad = rampCells.filter((c) => c.fixed === null).length, coreBad = coreCells.filter((c) => c.fixed === null).length;
const maxDrop = Math.max(0, ...shake.flatMap(drop));
const flat = maxDrop <= 2;
const leadSmallMove = lead.filter((s) => s.mvs <= 3).length;
const sixRot = SIX.filter((x) => x.c1.rot || x.c2.rot).length, sixN = SIX.filter((x) => x.c1.face === 'N' || x.c2.face === 'N').length;
const fixSameAisle = FIX.E.G.centers.join() === BASE.E.G.centers.join() && FIX.F === 'EW';
const bestSameAisle = BEST.E.G.centers.join() === BASE.E.G.centers.join() && BEST.F === 'EW';
const fixWhat = fixSameAisle ? `차로는 #155 와 같은 코어 기준(가운데 y ${BASE.E.G.centers.join('·')})이고, 늘어난 것은 램프를 #155 가 손으로 고른 세 자리 밖(${nameOf(FIX)}, 머리 x ${FIX.ox}·y ${FIX.oy})에 둔 덕분이다` : `차로 기준을 #155 의 두 기준(코어 남면, 램프 끝) 밖으로 옮기고(가운데 y ${FIX.E.G.centers.join('·')}) 램프 자리를 함께 찾은 덕분이다`;
const smallFail = [BASE, ...SIX].filter((x) => x.jc.some((j) => j.소형 < 0));
const carFail = [BASE, ...SIX].filter((x) => x.jc.some((j) => j.승용 < 0));

// ---------- 주장표 ----------
const claims = [];
const cl = (claim, source, locator, grade, quote = '') => { const id = `C${claims.length + 1}`; claims.push({ id, claim, source, locator, quote, grade, verifier: '' }); return id; };
const R155 = 'R-2026-12-28-ramp-basement';
// 물려받은 것
const cLaw = cl('주차장 경사로 차로 너비는 직선 2차로 6 m, 곡선 2차로 6.5 m 이상, 종단경사도는 직선 17%·곡선 14% 이하, 곡선부 내변반경 6 m 이상이다(#142 가 법제처 원문에서 읽은 것을 #155 가 등급 그대로 인용).', 'S1', `${R155} C1, C2, C3`, '원문확인');
const cTrans = cl('완화구간 길이 3.6 m 는 별표 1 을 열지 못한 어림이다. 이 보고서도 #155 의 램프 꼴을 그대로 쓰므로 같은 어림을 안는다.', 'S1', `${R155} C6`, '추정');
const cVeh = cl('설계기준자동차 승용 폭 1.7·축간 2.7·최소회전반지름 6.0, 소형 2.0·3.7·7.0 m 는 #121 이 2015 판 재수록본에서 읽은 값이다.', 'S1', `${R155} C8`, '2차자료');
const cBike = cl('램프 끝 회전 궤적은 앞축 가운데를 직선–원호–직선 길잡이에 태우는 평면 자전거 모형이고, 최소회전반지름을 바깥 앞바퀴 중심으로 읽었다.', 'S1', `${R155} C9, C10`, '추정');
const cStall = cl('칸은 2.5 × 5.0 직각 양쪽 배치, 차로 6.0, 기둥 8.1 m 간격(칸 셋 + 기둥 0.6)이다(#121·#143 값을 #155 가 이음).', 'S1', `${R155} C14, C25`, '원문확인');
const cSite = cl('대지 60 × 50 m(서쪽 도로), 판상 동 48 × 12 m, 계단실 코어 둘(각 4.8 × 6.0, 동 남면), 지하 1층 윤곽은 경계에서 2 m 안쪽, 위층 벽 줄 4.8 m 간격 11개다(#143 의 시험 대지를 #155 가 그대로 씀).', 'S1', `${R155} 1절, calc.mjs SITE·BLOCK·CORES·WALLS`, '원문확인');
const cUnder = cl('램프 바닥 아래와 원형 램프의 가운데 섬에는 칸을 두지 않고, 차로는 램프 면이 지하 바닥에서 2.6 m 이상 높은 곳 밑으로만 지난다.', 'S1', `${R155} C24`, '추정');
const cJ155 = cl(`#155 계산: 들어오는 차로 3.0 에서 6.0 차로로 90° 도는 자리에서 승용은 여유 0.31 m 로 지나고 소형은 0.06 m 넘으며, 들어오는 차로가 3.5 m 면 소형도 지난다.`, 'S1', `${R155} C33, C34`, '원문확인');
const c155 = cl('#155 계산: 동·코어를 먼저 두고 램프 꼴 넷 × 자리 셋을 놓은 열두 안의 대수는 38~66대이고 1등은 직선·가장자리 66대다. 열두 안 모두 코어 남면에 맞춘 차로가 뽑혔다.', 'S1', `${R155} C27, C28`, '원문확인');
// 회의·결정
const cOwn1 = cl('책임자(12-28): "램프랑 코어 위치를 같이 잡았던 것 같아."', 'S2', '회의록 2026-12-28 저녁 5절', '원문확인', '램프랑 코어 위치를 같이 잡았던 것 같아');
const cOwn2 = cl('책임자(12-28): 코어의 형식을 정해도 램프와 같이 이리저리 움직여 맞춰 볼 수 있고, 주차가 가장 많이 나오는 안을 찾는 데 힘을 쏟았다고 했다.', 'S2', '회의록 2026-12-28 저녁 5절', '원문확인', '주차 면적이 최대한 많이 나올 수 있는 방안을 찾는 데에 노력을 치중했던 듯 해');
const cD256 = cl('ADR-0076 D-256: 지하는 출입구(차, 사람) → 램프와 코어를 함께 → 차로 → 칸·기둥 차례로 풀고, 코어의 형식은 정해 두고 자리는 램프와 함께 움직이며, 램프 끝 이음에도 회전 궤적 검사를 단다(제안 상태).', 'S3', 'ADR-0076 결정 3', '원문확인');
const cD241 = cl('ADR-0073 D-238·D-241: 막음은 판정이 아니라 신호이고, 만드는 흐름은 많이 만들기 → 펼치기 → 사람이 고르기다(#155 가 인용, 제안 상태).', 'S1', `${R155} C22`, '원문확인');
// 이 보고서의 시험 규칙
const cRule1 = cl(`코어의 형식(4.8 × 6.0 한 덩어리)은 바꾸지 않고, 자리(동 안 동서 0.6 m 간격), 방향(세움·90° 눕힘), 붙는 면(동 남면·북면, 현관이 그 면에 난다)만 바꾼다.`, 'S5', 'calc.mjs CORE, coreCands', '추정');
const cRule2 = cl(`위층 조건(시험 규칙): 코어 둘이 나눈 동의 왼쪽·오른쪽 끝 세대 폭은 ${C.UNIT_MIN} m 이상, 가운데(두 세대)는 ${2 * C.UNIT_MIN} m 이상이어야 한다. 코어 한 면은 지하 차로 띠에서 ${C.TOUCH} m 안에 있어야 한다.`, 'S5', 'calc.mjs UNIT_MIN, TOUCH, pairOk, coreOkSide', '추정');
const cRule3 = cl('지하 차로는 #155 의 규칙(6.0 차로를 16 m 주기, 양 끝 순환 차로, 끝 이음 셋)을 그대로 쓰되, 주기의 기준 높이를 코어나 램프에 묶지 않고 1 m(좁힐 때 0.25 m) 간격으로 찾고, 차로 방향을 동서·남북 둘로 한다.', 'S5', 'calc.mjs grid, rampSide', '추정');
const cRule4 = cl('램프 면이 지하 바닥에서 2.6 m 보다 낮은 조각은 지하 1층 벽 안에 있어야 한다고 더했다. 자리를 자유롭게 옮기면 램프가 지하 벽 밖 흙 속으로 나갈 수 있어서다.', 'S5', 'calc.mjs validRamp', '추정');
const cLowFind = cl('계산: 이 조건으로 보면 #155 의 원형·가장자리와 원형·동 아래는 원 바깥쪽 몸통이 지하 벽(x 2) 밖으로 최대 1.3 m 나가 있었다. #155 의 1등(66대)은 이 조건을 지킨다.', 'S4', 'calc.mjs validRamp 를 #155 scheme() 열두 안에 적용', '원문확인');
// 계산 결과
const cParity = cl(`계산: 이 보고서의 셈(calc.mjs exact)으로 #155 의 직선·가장자리, L형·가장자리, 직선·동 아래, 원형·가장자리를 다시 펴면 #155 와 같은 66·61·64·52대가 나온다. 그래서 대수를 그대로 견줄 수 있다.`, 'S4', 'calc.test.mjs "#155 와 같은 셈"', '원문확인');
const cSearch = cl(`계산: 램프 머리 자리 ${SR.upper.nR.toLocaleString()}곳(꼴 넷 × 거울 둘 × 1 m 격자) 가운데 놓일 수 있는 것은 ${SR.upper.nV.toLocaleString()}곳이고, 차로·기둥 격자 864가지와 짝지어 ${SR.upper.nE.toLocaleString()}번 셌다. 앞선 꼴 ${SR.upper.nSig}가지를 0.5·0.25·0.1 m 로 다시 좁혔다.`, 'S4', 'search.json upper; results.json search', '원문확인');
const cBest = cl(`계산: 램프와 코어를 함께 움직이면 1등은 ${nameOf(BEST)} ${BEST.cars}대로, #155 의 1등 66대보다 ${BEST.cars - 66}대 많다(한 대당 ${f1(BASE.perCar)} → ${f1(BEST.perCar)}㎡).`, 'S4', 'results.json six[0], base155', '원문확인');
const cFix = cl(`계산: 코어를 #155 자리에 두고 램프와 차로 격자만 같은 방법으로 찾아도 ${FIX.cars}대(${nameOf(FIX)})가 나온다. 66 에서 ${BEST.cars} 까지 늘어난 ${BEST.cars - 66}대 가운데 ${FIX.cars - 66}대는 차로 기준과 램프 자리를 자유롭게 찾은 몫이고, 코어를 움직인 몫은 ${BEST.cars - FIX.cars}대다.`, 'S4', 'results.json fixedBest', '원문확인');
const cFree = cl(`계산: 위층 세대 폭 조건을 풀고 #155 의 띄움(코어 사이 4.8 m)만 남기면 ${FREE.cars}대이고, 이때 세대 폭은 ${FREE.units.map(f1).join(' / ')} m 가 된다.`, 'S4', 'results.json freeBest', '원문확인');
const cSix = cl(`계산: 서로 다른 꼴 상위 여섯은 ${SIX.map((x) => `${nameOf(x)} ${x.cars}대`).join(', ')} 이다.`, 'S4', 'results.json six', '원문확인');
const cLead = cl(`계산: 1등에서 6대 안쪽(${BEST.cars - 6}대 이상)의 꼴 ${lead.length}가지를 세면 램프 꼴은 ${cntTxt(cKind)}, 차로는 ${cntTxt(cF)}, 램프 끝은 ${cntTxt(cJ)}, 코어 현관 면은 ${cntTxt(cFace)} 이다.`, 'S4', 'results.json allKinds', '원문확인');
const cNS = cl(`계산: 남북 차로 꼴 ${NSn}가지 가운데 가장 많은 것은 ${NS ? `${nameOf({ ...NS, zone: NS.sig.zone })} ${NS.cars}대` : '없음'} 이고, 동서 차로 꼴(${EWn}가지)보다 적다. 지하 1층(56 × 43 m)의 긴 변을 따라 차로를 놓아야 칸 줄이 길다.`, 'S4', 'results.json allKinds', '원문확인');
const cShake = cl(`계산: 1등의 램프 머리를 1~2 m 옮기면 여덟 칸 가운데 ${rampBad}칸은 안이 되지 않고(${whyTxt(rampCells) || '없음'}), 되는 칸은 ${rangeTxt(okVals(rampCells))}대다. 코어 하나를 1~2 m 옮기면 여덟 칸 가운데 ${coreBad}칸이 안 되고(${whyTxt(coreCells) || '없음'}), 되는 칸은 ${rangeTxt(okVals(coreCells))}대다. 차로·기둥을 다시 맞추면 ${refitGain.length ? `${Math.min(...refitGain)}~${Math.max(...refitGain)}대` : '0대'} 달라진다.`, 'S4', 'results.json shake', '원문확인');
const cTurn = cl(`계산: 상위 여섯과 #155 1등 가운데 램프 끝에서 소형이 넘는 안은 ${smallFail.length}개, 승용이 넘는 안은 ${carFail.length}개다. 곧게 드는 안은 회전 검사가 없다.`, 'S4', 'results.json six[].turns', '원문확인');
const cGround = cl(`계산: 1등은 땅 위 진입로가 ${f1(BEST.g.approach)} m 이고 동 1층을 ${f1(BEST.g.covered)}㎡ 잃으며, 사람 길이 차 길 ${C.NEAR} m 안을 ${f1(BEST.g.near)} m 걷는다. #155 1등은 진입로 ${f1(BASE.g.approach)} m, 동 1층 ${f1(BASE.g.covered)}㎡, 나란히 ${f1(BASE.g.near)} m 다.`, 'S4', 'results.json six[0].ground, base155.ground', '원문확인');
const cUpper = cl(`계산: 상위 여섯의 세대 폭은 ${SIX.map((x, i) => `${i + 1}등 ${x.units.map(f1).join('/')}`).join(', ')} m 이고, 코어가 옮긴 거리(둘 합)는 ${Math.min(...SIX.map((x) => x.mvs)).toFixed(1)}~${Math.max(...SIX.map((x) => x.mvs)).toFixed(1)} m 다.`, 'S4', 'results.json six[].units, coreMoved', '원문확인');
const cRel = cl('대수는 이 보고서의 시험 규칙(칸 줄·차로 주기·코어 닿음·위층 조건)으로 센 상대값이다. 사람이 그린 지하나 실제 단지의 대수와 바로 견줄 수 없다.', 'S5', '어림', '추정');

const grade = (g) => claims.filter((c) => c.grade === g).length;
const tally = `원문확인 ${grade('원문확인')} / 2차자료 ${grade('2차자료')} / 추정 ${grade('추정')}`;
const ref = (...ids) => `[${ids.join(', ')}]`;

// ---------- 캡션 ----------
const legend = '파란 칸이 램프 바닥, 굵은 파란 화살표가 차 길(도로 G → 램프 → 지하 차로), 가는 화살표가 사람 길(사람 문 P → 현관), 회색 칸 하나가 주차 한 대(칸 사이 흰 틈은 셀 수 있게 그림에서만 둔 것), 검은 작은 네모가 기둥, 검은 사각형이 코어(옅은 사각형은 #155 의 코어 자리), 가는 테두리가 동(1층). 지하 1층은 위층과 겹쳐 그렸다.';
F1.caption = `견주기(같은 축척). (a) #155 의 1등: 코어를 먼저 두고 차로를 코어 남면에 맞춘 뒤 램프를 남쪽 가장자리에 놓았다. (b) 코어는 그대로 두고 램프와 차로 격자만 찾았다. (c) 램프와 코어를 함께 움직인 1등. ${legend} 칸 제목의 대수는 그림의 회색 칸 수와 같다 ${ref(c155, cFix, cBest)}.`;
F2.caption = `서로 다른 꼴 상위 여섯 가운데 1~3등(같은 축척). 다섯 기준(램프 꼴, 자리, 차로 방향, 램프 끝 이음, 코어 짝) 가운데 둘 이상이 앞선 안과 다른 것만 골랐다. ${legend} ${ref(cSix)}`;
F3.caption = `서로 다른 꼴 상위 여섯 가운데 4~6등(F2 와 같은 축척, 같은 범례). 6등은 사람 길이 램프 구멍을 지난다(표 3) ${ref(cSix)}.`;
F5.caption = `1등 흔들기. 줄마다 1등의 램프 머리 또는 코어 하나를 동서·남북으로 1~2 m 옮겼다. 왼쪽 숫자는 나머지(차로·기둥·다른 코어)를 그대로 둔 대수, 오른쪽 "→" 숫자는 차로 기준과 기둥 원점을 다시 맞춘 대수다(램프를 옮긴 줄은 코어도 다시 고름). 파란 칸 = 1등, 옅은 칸 = 대수가 그대로, 회색 칸 = 1~4대 줆, 검은 칸 = 5대 넘게 줆, 옅은 테두리 = 안이 되지 않음(코어가 램프·차로와 부딪치거나 위층 조건을 어김) ${ref(cShake)}.`;
F4.caption = `무엇이 닮았나. 찾은 꼴 ${upper.length}가지(꼴마다 가장 많은 안)를 점으로 찍었다. 검은 점 직선, 파란 점 L형, 옅은 파란 점 반원(호형), 회색 점 원형. 큰 파란 점과 숫자가 상위 여섯, 옅은 가로선이 #155 의 66대. (a) 코어가 옮긴 거리, (b) 동 1층에서 잃는 면적 ${ref(cLead, cUpper)}.`;
F6.caption = `위층이 내주는 것. 동(48 m)을 한 줄씩 펴고 코어(검은 사각형)와 현관 방향(화살표), #155 의 코어 자리(옅은 사각형), 위층 벽 줄(가는 선)을 그렸다. 숫자는 코어가 나눈 세대 폭(m). 깊이는 0.4 배로 줄여 그렸다 ${ref(cRule2, cUpper)}.`;

// ---------- 본문 ----------
const b1 = SIX[0], b2 = SIX[1];
const data = {
  id: 'R-2026-12-29-ramp-core-search',
  title: '램프와 코어를 함께 움직여 주차가 가장 많이 나오는 안 찾기 v0',
  date: '2026-12-29',
  dept: 'research',
  issue: 160,
  summary: [
    `#155 와 같은 대지·동·칸 규칙에서 램프(꼴 넷, 자리, 방향)와 코어 둘(자리, 방향, 현관 면)을 함께 움직이고 차로·기둥을 따라 폈다. 1등은 ${nameOf(BEST)} ${BEST.cars}대(#155 1등 66대).`,
    `늘어난 ${BEST.cars - 66}대 가운데 ${FIX.cars - 66}대는 코어를 그대로 두고 차로 기준과 램프 자리를 자유롭게 찾아도 나온다. 코어를 옮긴 몫은 ${BEST.cars - FIX.cars}대, 위층 조건을 풀면 ${FREE.cars}대.`,
    `앞선 꼴(1등에서 6대 안)은 ${cF[0][0]} 차로 ${cF[0][1]}/${lead.length}, ${cKind[0][0]} ${cKind[0][1]}/${lead.length}. 1등이 내주는 것은 ${BEST.g.approach > 1 ? `땅 위 진입로 ${f1(BEST.g.approach)} m 와 ` : ''}동 1층 ${f1(BEST.g.covered)}㎡ 다. 1~2 m 흔들면 ${shakeBad}/16 칸이 조건에 걸려 안 되고, 되는 칸은 ${maxDrop}대 안쪽으로만 준다.`,
    `램프 끝 회전: 상위 여섯과 #155 1등 가운데 소형이 넘는 안 ${smallFail.length}개(알림). 대수는 시험 규칙으로 센 상대값이다.`,
    `주장 ${claims.length}: ${tally}. 결정 요청 셋. 가장 중요: D-256 의 찾기에서 램프 자리는 대지 전체를 훑는 변수로 두고 차로 기준도 함께 찾는다.`,
  ],
  abstract: `책임자는 램프와 코어의 자리를 같이 잡고, 이리저리 움직여 주차가 가장 많이 나오는 안을 찾았다고 했다 ${ref(cOwn1, cOwn2)}. #155 는 동과 코어를 먼저 두고 램프만 옮겨 66대가 가장 많았다 ${ref(c155)}. 이 보고서는 같은 대지·같은 동·같은 칸 규칙에서 램프의 꼴·자리·방향과 코어 둘의 자리·방향·현관 면을 함께 움직이고, 차로와 기둥은 둘에 맞춰 따라오게 해서 대수가 가장 많은 안을 찾았다 ${ref(cD256, cSearch)}. 1등은 ${nameOf(BEST)} ${BEST.cars}대다 ${ref(cBest)}. 그런데 늘어난 ${BEST.cars - 66}대 가운데 ${FIX.cars - 66}대는 코어를 #155 자리에 둔 채 차로 기준과 램프 자리만 자유롭게 찾아도 나왔고, 코어를 움직인 몫은 ${BEST.cars - FIX.cars}대였다 ${ref(cFix)}. 우리 말로 바꾸면 이 대지에서 대수를 가장 많이 가른 것은 ${fixSameAisle ? '램프를 어디에 눕히느냐' : '램프 자리와 차로 줄의 시작 높이'}이고, 코어는 위층 세대 폭이 허락하는 안에서 램프와 차로를 비켜 주는 몫(${BEST.cars - FIX.cars}대)을 했다. 앞선 안들은 ${cF[0][0]} 차로와 ${cKind[0][0]} 램프를 많이 썼다 ${ref(cLead)}. 1등은 ${BEST.g.approach > 1 ? `땅 위 진입로 ${f1(BEST.g.approach)} m 와 ` : ''}동 1층 ${f1(BEST.g.covered)}㎡ 를 내주고, 1~2 m 흔들면 대수는 ${maxDrop}대 안쪽으로만 줄지만 ${shakeBad}/16 칸에서는 램프나 코어가 조건에 걸려 안이 되지 않는다 ${ref(cGround, cShake)}. 모든 값은 시험 규칙으로 센 상대값이고, 막지 않고 알림으로 냈다 ${ref(cRel, cD241)}.`,
  questions: [
    '코어의 형식(크기, 계단과 승강기의 짜임)은 고정하고 자리만 램프와 함께 움직이면 주차가 얼마나 더 나오나.',
    '주차가 많이 나오는 안들은 무엇이 닮았나(램프 자리, 코어 자리, 차로 꼴, 기둥 간격).',
    '코어를 옮긴 만큼 위층 평면과 현관은 무엇을 내주나.',
  ],
  sections: [
    {
      title: '1. 시험: 무엇을 고정하고 무엇을 움직였나',
      body: [
        `대지, 동, 칸 규칙은 #155 의 것을 그대로 쓴다. 60 × 50 m 대지에 서쪽 도로, 판상 동 하나(48 × 12 m)와 계단실 코어 둘, 지하 1층은 경계에서 2 m 안쪽이다 ${ref(cSite)}. 칸은 2.5 × 5.0 직각 양쪽, 차로 6.0, 기둥 8.1 m 간격이다 ${ref(cStall)}. 램프 꼴 넷(직선·L형·반원·원형)과 법정 너비·경사도 #155 의 것이다 ${ref(cLaw, cTrans)}.`,
        `셈이 같은지 먼저 확인했다. 이 보고서의 셈으로 #155 의 네 안을 다시 펴면 66·61·64·52대로 #155 와 같다 ${ref(cParity)}. 그래서 아래의 대수는 #155 의 66대와 그대로 견줄 수 있다.`,
        `움직인 것은 셋이다. 첫째, **램프**: 꼴 넷 × 곡선이 도는 쪽 둘 × 머리 자리(땅에서 내려가기 시작하는 곳)를 대지 안 1 m 격자로. 둘째, **코어**: 형식(4.8 × 6.0 한 덩어리)은 그대로 두고 동 안의 동서 자리, 방향(세움·90° 눕힘), 붙는 면(남면·북면)을 바꾼다. 현관은 코어가 붙은 면에 난다 ${ref(cRule1)}. 셋째, **차로**: #155 의 규칙(16 m 주기, 양 끝 순환 차로)은 그대로 두되 주기의 기준 높이를 코어나 램프에 묶지 않고 찾고, 방향을 동서·남북 둘로 한다 ${ref(cRule3)}. 기둥 원점도 함께 민다.`,
        `조건도 셋을 걸었다. 코어 양옆 세대 폭은 ${C.UNIT_MIN} m 이상이어야 하고(**위층 조건**, 시험 규칙), 코어 한 면은 지하 차로에 닿아야 하며, 깊이 내려간 램프 몸통은 지하 벽 안에 있어야 한다 ${ref(cRule2, cRule4)}. 마지막 조건으로 보면 #155 의 원형 두 안은 몸통이 지하 벽 밖으로 1.3 m 나가 있었다. #155 의 1등은 이 조건을 지킨다 ${ref(cLowFind)}.`,
        { note: `대수는 이 시험 규칙으로 센 상대값이다. 사람이 그린 지하나 실제 단지의 대수와 바로 견주지 않는다 ${ref(cRel)}.` },
      ],
    },
    {
      title: `2. 함께 움직이면 ${BEST.cars}대, 그 가운데 코어의 몫은 ${BEST.cars - FIX.cars}대`,
      body: [
        `램프와 코어를 함께 움직이면 1등은 ${nameOf(BEST)} ${BEST.cars}대로, #155 의 66대보다 ${BEST.cars - 66}대 많다 ${ref(cBest)}. 한 대가 차지하는 지하 바닥은 ${f1(BASE.perCar)}㎡ 에서 ${f1(BEST.perCar)}㎡ 로 준다. 램프 머리 ${SR.upper.nV.toLocaleString()}곳과 격자 864가지를 짝지어 ${SR.upper.nE.toLocaleString()}번 셌고, 앞선 꼴은 더 촘촘히 다시 좁혔다 ${ref(cSearch)}.`,
        { figure: 'F1' },
        `그런데 늘어난 몫의 ${FIX.cars - 66 >= BEST.cars - FIX.cars ? '대부분은 코어가 아니라 램프를 자유롭게 놓은 데서' : '절반 넘게는 코어를 움직인 데서'} 왔다. 코어를 #155 자리에 그대로 두고 램프와 차로 격자만 같은 방법으로 찾아도 ${FIX.cars}대가 나온다(F1 b). ${fixWhat}. 코어를 움직여 더한 것은 ${BEST.cars - FIX.cars}대다 ${ref(cFix)}.`,
        { table: T1 },
        `위층 조건을 풀면 ${FREE.cars}대까지 간다. 그때 세대 폭은 ${FREE.units.map(f1).join(' / ')} m 로, 한쪽 끝 세대가 위층 평면이 되기 어려운 폭이 된다 ${ref(cFree)}. 우리 말로 바꾸면 위층 조건이 코어의 움직임을 묶는 가장 큰 끈이고, 그 끈을 푼 값(${FREE.cars - BEST.cars}대)이 위층이 지하에 양보한 크기다.`,
      ],
    },
    {
      title: '3. 상위 여섯과 그들이 닮은 것',
      body: [
        `상위 여섯은 서로 다른 꼴로 골랐다. 같은 램프를 0.5 m 옮긴 안이 1~6등을 채우지 않도록, 다섯 기준(램프 꼴, 자리, 차로 방향, 램프 끝 이음, 코어 짝) 가운데 둘 이상이 앞선 안과 다른 것만 남겼다 ${ref(cSix)}.`,
        { figure: 'F2' },
        { figure: 'F3' },
        { table: T2 },
        `앞선 안들은 동서 차로를 쓴다. 1등에서 6대 안쪽 꼴 ${lead.length}가지 가운데 차로는 ${cntTxt(cF)}, 램프 꼴은 ${cntTxt(cKind)}, 코어 현관 면은 ${cntTxt(cFace)} 다 ${ref(cLead)}. 남북 차로는 가장 많은 것도 ${NS ? NS.cars : '-'}대에 그쳤다. 56 × 43 m 지하에서는 긴 변을 따라 차로를 놓아야 칸 줄이 길기 때문이다 ${ref(cNS)}.`,
        `램프 끝 이음별로는 ${cntTxt(cJ)}, 자리별로는 ${cntTxt(cZone)} 였다 ${ref(cLead)}. 우리 해석으로는 직선 램프가 강한 까닭은 바닥이 가장 작고(6.6 m 띠 하나) 그 띠를 차로나 칸 줄 하나와 나란히 눕히면 지우는 칸 줄이 한 줄뿐이기 때문이다. 곡선 꼴은 바닥이 두 줄 이상을 덮는다.`,
        { figure: 'F4' },
        `코어를 많이 옮긴다고 대수가 느는 것은 아니었다. 앞선 꼴 ${lead.length}가지 가운데 ${leadSmallMove}가지는 코어를 둘 합 3 m 안쪽으로만 옮겼다(F4 a). 동 1층을 내준 안(동 아래 램프)도 앞선 무리에 섞여 있다(F4 b) ${ref(cLead, cUpper)}.`,
      ],
    },
    {
      title: '4. 1등은 얼마나 단단한가',
      body: [
        `1등 둘레는 대수로는 ${flat ? '평평하고' : '가파르고'}, 조건으로는 좁다. 램프 머리를 1~2 m 옮기면 여덟 칸 가운데 ${rampBad}칸에서 안이 되지 않고(${whyTxt(rampCells) || '없음'}), 되는 칸은 ${rangeTxt(okVals(rampCells))}대다. 코어 하나를 1~2 m 옮기면 ${coreBad}칸이 안 되고(${whyTxt(coreCells) || '없음'}), 되는 칸은 ${rangeTxt(okVals(coreCells))}대다 ${ref(cShake)}.`,
        { figure: 'F5' },
        `차로와 기둥을 다시 맞춘 값(F5 의 "→" 숫자)은 그대로 둔 값과 ${refitGain.length && Math.max(...refitGain) > 0 ? `최대 ${Math.max(...refitGain)}대 다르다` : '같다'}. 우리 말로 바꾸면 이 1등에서 램프·코어를 조금 옮겨도 대수는 거의 지켜지고, 옮길 수 있는 범위를 정하는 것은 대수가 아니라 조건(깊은 몸통이 지하 벽 안, 코어가 차로에 닿음, 세대 폭)이다. 그래서 사람이 1등을 손으로 옮길 때 엔진이 먼저 알려야 할 것은 대수의 변화보다 어느 조건에 걸렸는지다 ${ref(cShake, cD241)}.`,
      ],
    },
    {
      title: '5. 차 길, 사람 길, 램프 끝 회전',
      body: [
        `안마다 차 길과 사람 길, 램프 끝 회전을 적었다. 막지 않고 알린다 ${ref(cD241)}.`,
        { table: T3 },
        `1등은 땅 위 진입로가 ${f1(BEST.g.approach)} m 이고 동 1층을 ${f1(BEST.g.covered)}㎡ 잃으며, 사람 길이 차 길 ${C.NEAR} m 안을 ${f1(BEST.g.near)} m 걷는다. #155 1등은 진입로 ${f1(BASE.g.approach)} m, 동 1층 ${f1(BASE.g.covered)}㎡, 나란히 ${f1(BASE.g.near)} m 였다 ${ref(cGround)}. ${BEST.g.approach > 10 ? `1등은 램프 머리를 도로에서 멀리 두고 그 사이를 땅 위 차 길로 달리게 해서, 지하의 칸 줄을 지키는 대신 남쪽 마당 띠(${f1(BEST.g.approach)} × ${f1(BEST.P.W)} m)를 차 길로 내준다.` : ''}`,
        `램프 끝 회전은 #155 의 자전거 모형을 들어오는 차로 너비마다 다시 돌렸다 ${ref(cBike, cVeh)}. 상위 여섯과 #155 1등 가운데 소형이 넘는 안은 ${smallFail.length}개, 승용이 넘는 안은 ${carFail.length}개다 ${ref(cTurn, cJ155)}. 곧게 드는 안은 끝에서 돌지 않으므로 이 검사가 없다. 표 3 의 "차로 막힘" 은 #155 1등을 포함해 모든 안에 있다. #155 의 규칙이 동서 차로 띠가 낮은 램프 몸통과 겹치는 것을 막지 않고 그 앞 칸만 지우기 때문이다. 대수를 견주려고 이 규칙을 그대로 두었고, 결정 요청 #160-다 에 올렸다. 들어오는 차로가 3.25 m(곡선 램프 끝)이면 소형 여유가 ${f2(C.junctionCheck('소형', 3.25).min)} m, 3.0 m(직선 램프 끝과 잇는 띠)이면 ${f2(C.junctionCheck('소형', 3.0).min)} m 다.`,
      ],
    },
    {
      title: '6. 위층이 내주는 것',
      body: [
        `코어를 옮기면 위층은 세대 폭과 현관 면을 내준다. #155 의 세대 폭은 9.6 / 19.2 / 9.6 m 이고 두 현관이 남면이다. 상위 여섯은 ${SIX.map((x, i) => `${i + 1}등 ${x.units.map(f1).join('/')}`).join(', ')} m 다 ${ref(cUpper)}.`,
        { figure: 'F6' },
        { table: T4 },
        `상위 여섯 가운데 ${sixRot}안이 코어를 눕혔고(동서 6.0), ${sixN}안이 북면 현관을 썼다. 코어를 눕히면 코어 양옆 벽이 위층 벽 줄(4.8)에서 어긋나고(표 4), 북면에 붙이면 현관이 동 뒤로 가서 사람 길이 동을 돌아간다. 위층 조건(세대 폭 ${C.UNIT_MIN} m 이상)은 지켰지만, 세대 평면이 실제로 들어가는지는 이 시험이 보지 않았다 ${ref(cRule2)}. 우리 말로 바꾸면 지하에서 코어를 옮길 때 위층에 남는 숫자는 셋(세대 폭, 현관 면, 벽 줄 어긋남)이고, 엔진은 이 셋을 지하 대수 옆에 나란히 보여 주어야 한다.`,
        { list: [
          '다음 카드 후보 1: 1등 둘레 다듬기 — 상위 여섯 가운데 책임자가 고른 둘을 받아 위층 세대 평면(#141 계단실형)을 실제로 넣어 보고, 세대 폭·현관이 버티는지 본다. 지하 대수와 위층 세대 수를 한 표로.',
          '다음 카드 후보 2: 땅 위 진입로의 값 — 진입로 길이와 마당 면적을 조건(상한)으로 넣으면 1~6등이 어떻게 바뀌나. 램프 머리를 도로 가까이 묶는 안과 견준다.',
        ] },
      ],
    },
  ],
  conclusion: [
    `첫째, 램프와 코어를 함께 움직이면 이 대지에서 ${BEST.cars}대로 #155 보다 ${BEST.cars - 66}대 많다. 다만 그 가운데 ${FIX.cars - 66}대는 코어를 그대로 두고 램프 자리${fixSameAisle ? '' : '와 차로 기준'}를 자유롭게 찾은 몫이다 ${ref(cBest, cFix)}. 그래서 D-256 의 찾기에서 램프 자리는 손으로 고른 몇 자리가 아니라 대지 전체를 훑는 변수로 두고, 차로 기준도 코어·램프 어느 쪽에 묶지 않고 함께 찾는다.`,
    `둘째, 1등을 1~2 m 흔들면 대수는 ${maxDrop}대 안쪽으로만 줄지만 ${shakeBad}/16 칸은 조건에 걸려 안이 되지 않는다 ${ref(cShake)}. 그래서 엔진은 1등 하나만 내지 않고 서로 다른 꼴 여럿(상위 여섯)을 펴서 사람이 고르게 하고, 사람이 고른 안을 옮길 때는 대수보다 걸린 조건을 먼저 알린다.`,
    `셋째, 지하에서 얻은 대수는 위층 세대 폭·현관 면과 땅 위 진입로·동 1층에서 온다 ${ref(cGround, cUpper, cFree)}. 그래서 찾기의 목표는 대수 하나로 두되, 이 넷을 곁들인 숫자로 늘 나란히 보인다. 남은 일은 위층 세대 평면을 실제로 넣어 보는 것과 진입로에 상한을 거는 것이다.`,
  ],
  method: `#155 의 calc.mjs 와 ramp.mjs 를 바꾸지 않고 가져다 썼다(램프 꼴, 놓기, 칸 규칙, 회전 궤적). 이 폴더의 calc.mjs 는 (1) 코어 자리·방향·면을 입력으로 받는 지하 펴기, (2) 차로 방향 둘과 기준 높이를 자유롭게 둔 격자, (3) 빠른 셈(0.25 m 칸 누적합)과 정확한 셈(다각형)을 둔다. search.mjs 는 램프 머리 1 m 격자 × 꼴 넷 × 거울 둘, 차로 방향 둘 × 기준 1 m × 기둥 원점 0.3 m, 코어 1.2 m 를 빠른 셈으로 훑고, 꼴(램프 꼴·자리·차로 방향·끝 이음·코어 짝)마다 앞선 셋을 0.5·0.25·0.1·0.6 m 로 다시 좁힌 뒤, 정확한 셈으로 다시 센 대수만 남긴다. 같은 방법을 코어 고정(#155 자리)과 위층 조건 없음으로도 돌렸다. gen.mjs 는 search.json 을 읽어 안마다 다각형으로 다시 펴고(그림의 칸 = 센 칸), 흔들기와 회전 검사를 셈해 results.json 과 data.json 을 쓴다. 법령 값은 #155 가 인용한 앞 보고서의 주장을 등급 그대로 인용했고 새 웹 조사는 하지 않았다. 테스트: calc.test.mjs.`,
  limitations: [
    '새 웹 조사는 하지 않았다. 법령 값은 #142·#143·#155 의 주장을 등급 그대로 인용했다.',
    '대수는 시험 규칙(칸 줄 직각 양쪽, 16 m 주기 차로, 코어 닿음, 위층 세대 폭 7.2)으로 센 상대값이다. 사람은 칸을 비스듬히 두거나 차로 끝을 막다른 길로 쓰기도 한다.',
    '찾기는 격자를 훑는 방법이라 전역 최댓값을 보장하지 않는다. 앞선 꼴을 다시 좁혔고, 좁은 방식(코어 고정)의 결과를 넓은 방식의 씨앗으로 넣어 넓은 쪽이 적게 나오지 않게 했다.',
    '램프의 출발 방향은 #155 처럼 동쪽(도로에서 들어오는 방향) 하나다. 땅 위에서 한 번 돈 뒤 남북으로 내려가는 램프는 보지 않았다.',
    '위층 조건은 세대 폭 하한 하나다. 세대 평면, 채광, 동 1층 현관 홀의 크기는 보지 않았다.',
    '차로가 낮은 램프 몸통 옆을 지날 때 남는 너비, 기둥 모서리, 연석은 넣지 않았다. 램프 끝 회전은 평면 모형이다.',
    '지하 2층 이하, 환기 풍량, 구조 해석은 범위 밖이다.',
  ],
  next: [
    '상위 여섯 가운데 책임자가 고른 안에 위층 세대 평면을 넣어 보기.',
    '땅 위 진입로 길이·마당 면적에 상한을 걸고 다시 찾기.',
    '동이 둘 이상일 때 코어 넷과 램프를 함께 움직이기.',
  ],
  sources: [
    { id: 'S1', title: '저장소: #155 램프와 지하 v0 (research/reports/2026-12-28-ramp-basement/ 의 data.json, calc.mjs, ramp.mjs)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-28-ramp-basement', kind: '도면' },
    { id: 'S2', title: '저장소: 회의록 2026-12-28 저녁 회의 (meetings/2026-12-28-evening.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-28-evening.md', kind: '원전' },
    { id: 'S3', title: '저장소: ADR-0076 비킴은 잠금·차례·가중치로, 지하는 램프와 코어를 함께 (제안)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0076-who-yields-basement-order-two-areas.md', kind: '원전' },
    { id: 'S4', title: '이 보고서의 계산: calc.mjs, search.mjs, gen.mjs, search.json, results.json, calc.test.mjs', kind: '도면' },
    { id: 'S5', title: '어림(출처 없음, 이 보고서의 시험 규칙)', kind: '해설' },
  ],
  claims,
  figures: [F1, F2, F3, F5, F4, F6],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 주장 ${claims.length} (${tally}), 도판 ${data.figures.length}. 1등 ${nameOf(BEST)} ${BEST.cars}대, 코어 고정 ${FIX.cars}, 위층 조건 없음 ${FREE.cars}`);
console.log(SIX.map((x) => `${x.key} ${x.cars} turns ${JSON.stringify(x.jc)} ground ${JSON.stringify({ a: x.g.approach, c: x.g.covered, n: x.g.near, x: x.g.cross })}`).join('\n'));
console.log('shake', JSON.stringify(shake));
