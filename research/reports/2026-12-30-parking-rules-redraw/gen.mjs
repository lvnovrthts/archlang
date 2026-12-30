#!/usr/bin/env node
// #170 보고서 생성: search.json(규칙과 함께 찾은 후보)과 prev160.json(#160 의 여섯 안)을 읽어
// 규칙으로 다시 펴고(rules.mjs judge), 표·도판을 만들어 data.json 과 results.json 을 쓴다.
// 사용법: node research/reports/2026-12-30-parking-rules-redraw/search.mjs   (1~3분, search.json)
//         node research/reports/2026-12-30-parking-rules-redraw/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-30-parking-rules-redraw
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calc.mjs';
import * as R from './rules.mjs';
import { polyHitsRect } from '../2026-12-28-ramp-basement/calc.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const SR = JSON.parse(readFileSync(join(DIR, 'search.json'), 'utf8'));
const PREV = JSON.parse(readFileSync(join(DIR, 'prev160.json'), 'utf8'));
const { r2, r1, SITE, BLOCK, B1 } = C;
const FT = { EW: '동서', NS: '남북' };
const CT = { straight: '곧게', ahead: '곧게 간 뒤 한 번 돎', perp: '곧게 간 뒤 한 번 돎(T)', side: '바로 옆으로 두 번 돎' };
const B1A = (B1[2] - B1[0]) * (B1[3] - B1[1]);

// ---------- 규칙 묶음별 1등과 새 여섯 ----------
const SETK = ['all', 'noR2', 'noR3', 'noR4', 'noR610', 'none'];
const SETT = { all: '꼭 지킬 넷 모두', noR2: 'R2(원형·호형 조건)만 뺌', noR3: 'R3(램프 끝 곧은 길)만 뺌', noR4: 'R4(돌 자리)만 뺌', noR610: 'R6·R10(통로·램프 위 기둥)만 뺌', none: '모두 뺌(닿는 칸만 셈)' };
const okIn = (s, k) => { const r = s.res[k]; return !r.why && (k === 'none' ? r.base : r.ok); };
const best = {};
for (const k of SETK) {
  const l = SR.list.filter((s) => okIn(s, k)).sort((a, b) => b.res[k].cars - a.res[k].cars);
  best[k] = { n: l.length, top: l[0] };
}
const coreKey = (s) => { const [a, b] = [s.c1, s.c2].sort((p, q) => p.r[0] - q.r[0]); return `${a.face}${a.rot}${b.face}${b.rot}`; };
const rampBand = (s) => r1(C.placeAt(s.kind, s.m, s.ox, s.oy).yc);
const sigOf = (s) => ({ zone: s.zone, band: rampBand(s), F: s.F, conn: s.conn, core: coreKey(s), kind: s.kind });
const passing = SR.list.filter((s) => okIn(s, 'all')).sort((a, b) => b.res.all.cars - a.res.all.cars || a.ox - b.ox);
// 그림 검사: 차 길이 램프 끝 뒤에 한 축에서 앞뒤로 되짚으면(예: 북쪽으로 갔다가 남쪽으로) 차로가 꼬인 것으로 보고 뺀다
const reverses = (s) => {
  const J = R.judge(s, R.RULESET.all), D = J.W ? R.drivePath(s, J) : null;
  if (!D) return true;
  const P = J.P, pts = D.path.slice(2 + Math.ceil(P.center.length / 2), -1);
  const seen = new Set();
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
    const k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : dy > 0 ? 'N' : 'S';
    if (Math.hypot(dx, dy) < 0.5) continue;
    seen.add(k);
  }
  return (seen.has('N') && seen.has('S')) || (seen.has('E') && seen.has('W') && [...seen].length > 3);
};
const dropped = { reverse: 0, r1: 0 };
const six = [];
// 되도록 지킬 R1(램프 머리를 도로 곁에)을 먼저 따르고, 모자라면 R1 을 어긴 것도 넣는다
for (const [need, r1ok] of [[2, true], [1, true], [2, false], [1, false]]) for (const s of passing) {
  if (six.length === 6) break;
  if (six.includes(s)) continue;
  if (r1ok && s.ox > R.HEAD_EDGE) { continue; }
  if (s._rev === undefined) { s._rev = reverses(s); if (s._rev) dropped.reverse++; }
  if (s._rev) continue;
  const g = sigOf(s);
  if (six.every((o) => Object.keys(g).filter((k) => sigOf(o)[k] !== g[k]).length >= need)) six.push(s);
}

six.sort((a, b) => b.res.all.cars - a.res.all.cars);
// ---------- 정확히 펴기 ----------
const full = (s, set = R.RULESET.all) => {
  const J = R.judge(s, set);
  const D = J.W ? R.drivePath(s, J) : null;
  const g = C.ground(C.placeAt(s.kind, s.m, s.ox, s.oy), s.c1, s.c2);
  return { s, J, D, g };
};
// 그림 검사 보조: 지하 바닥 가운데 칸·차로·램프·코어 어디에도 쓰이지 않는 몫(0.5 m 칸으로 셈)
const idle = (x) => {
  let n = 0, all = 0;
  const rs = [...x.J.W.stalls, ...x.J.W.pieces.map((p) => p.r), x.s.c1.r, x.s.c2.r];
  for (let X = B1[0] + 0.25; X < B1[2]; X += 0.5) for (let Y = B1[1] + 0.25; Y < B1[3]; Y += 0.5) {
    all++;
    if (rs.some((r) => X > r[0] && X < r[2] && Y > r[1] && Y < r[3])) continue;
    if (x.J.P.polys.some((pp) => polyHitsRect(pp.pts, [X - 0.2, Y - 0.2, X + 0.2, Y + 0.2]))) continue;
    n++;
  }
  return Math.round((100 * n) / all);
};
const NEW = six.map((s) => { const x = full(s); x.idle = idle(x); return x; });
const OLD = PREV.six.map((s) => ({ ...full(s, R.RULESET.none), A: R.judge(s, R.RULESET.all) }));
const BASE = { ...full(PREV.base155, R.RULESET.none), A: R.judge(PREV.base155, R.RULESET.all) };
for (const x of NEW) if (!x.J.ok) throw new Error('새 안이 규칙을 어김');
const NB = NEW[0];

// ---------- results.json ----------
const brief = (x, extra = {}) => ({
  kind: x.s.kind, zone: x.s.zone ?? C.zoneOf(C.placeAt(x.s.kind, x.s.m, x.s.ox, x.s.oy)), rampHead: [x.s.ox, x.s.oy], mirror: x.s.m === -1, aisle: FT[x.s.F], a: x.s.a, gx: x.s.gx, conn: x.s.conn,
  cores: [x.s.c1, x.s.c2].map((c) => ({ rect: c.r, face: c.face, rot: c.rot })), cars: x.J.cars, straight: x.J.straight, turns: x.J.turns, deadEnds: x.J.deadEnds, pockets: x.J.pockets.length,
  fail: x.J.fail, note: x.J.note, base: x.J.base, baseWhy: x.J.baseWhy, unreached: x.J.unreached, drive: x.D ? x.D.len : null, approach: x.g.approach, covered: x.g.covered, ...extra,
});
const res = {
  search: { grid: SR.grid, counts: SR.counts, candidates: SR.list.length },
  rules: { STRAIGHT: R.STRAIGHT, SETBACK: R.SETBACK, POCKET: R.POCKET, HEAD_EDGE: R.HEAD_EDGE },
  bySet: Object.fromEntries(SETK.map((k) => [k, { passing: best[k].n, cars: best[k].top ? best[k].top.res[k].cars : null, top: best[k].top ? { kind: best[k].top.kind, zone: best[k].top.zone, ox: best[k].top.ox, oy: best[k].top.oy, F: best[k].top.F, conn: best[k].top.conn } : null }])),
  newSix: NEW.map((x) => brief(x)),
  old160: OLD.map((x, i) => brief(x, { name: PREV.six[i].name, cars160: PREV.six[i].cars160, allFail: x.A.fail, allWhy: x.A.r3why, colBad: x.A.colInAisle + x.A.colInRamp, allCars: x.A.cars })),
  base155: brief(BASE, { allFail: BASE.A.fail, allWhy: BASE.A.r3why }),
  filtered: Object.entries(SR.list.reduce((m, s) => { const r = s.res.all; const why = r.why ? r.why : !r.base ? '기본 조건' : r.fail.join('+') || '통과'; m[why] = (m[why] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]),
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
const simplify = (pts) => pts.filter((p, i) => i === 0 || i === pts.length - 1 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);

function planShapes(x, o = {}) {
  const sh = [];
  const P = x.J.P;
  sh.push(poly(rect([-4, 0, 0, 50]).map(mv), 'ghost'));
  sh.push(poly(rect(SITE).map(mv), 'axis'));
  sh.push(poly(rect(B1).map(mv), 'beyond'));
  for (const p of x.J.W.pieces) sh.push(poly(rect(p.r).map(mv), 'grid'));
  for (const s of x.J.W.stalls) sh.push(poly(rect([s[0] + 0.15, s[1] + 0.15, s[2] - 0.15, s[3] - 0.15]).map(mv), 'space'));
  const bad = new Set(x.J.W.colBad.map((p) => p.join()));
  const coreR = [x.s.c1.r, x.s.c2.r];
  for (const [cx, cy] of x.J.W.cols) {
    if (coreR.some((c) => cx > c[0] - 0.3 && cx < c[2] + 0.3 && cy > c[1] - 0.3 && cy < c[3] + 0.3)) continue;
    if (bad.has([cx, cy].join())) { if (o.marks) sh.push({ kind: 'circle', at: P2(mv([cx, cy])), r: 1.1, role: 'accent' }); continue; }
    sh.push(poly(rect([cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3]).map(mv), 'cut'));
  }
  sh.push(poly(rect(BLOCK).map(mv), 'note'));
  for (const c of coreR) sh.push(poly(rect(c).map(mv), 'cut'));
  for (const p of P.polys) sh.push(poly(p.pts.map(mv), 'zone'));
  if (P.island) sh.push(poly(P.island.map(mv), 'ghost'));
  for (const pk of x.J.W.pockets) sh.push(poly(rect(pk).map(mv), 'ghost'));
  if (x.D) sh.push(arrow(simplify(x.D.path).map(mv), 'accent'));
  else sh.push(arrow([[-3.5, P.yc], [P.ox, P.yc], ...P.center.filter((_, i) => i % 2 === 0), P.center[P.center.length - 1]].map(mv), 'accent')); // 닿는 칸이 없으면 램프 끝까지만
  // 램프 끝 표시
  const L = x.J.W.Lp;
  sh.push({ kind: 'dot', at: P2(mv(L)), role: 'accent' });
  sh.push(text(mv([-2, P.yc + (P.yc > 25 ? 3.2 : -3.2)]), 'G'));
  if (o.marks && o.why) sh.push(text(mv([30, 47.6]), o.why));
  return sh;
}
const panel = (x, title, o) => ({ title, width: 64, height: 50, shapes: planShapes(x, o) });

// F1 꼭 지킬 규칙 넷의 그림(규칙마다 전 → 후)
function ruleSketch() {
  const W = 40, H = 26;
  const aisle = (y0, x0 = 2, x1 = 38) => poly(rect([x0, y0, x1, y0 + 6]), 'grid');
  const stalls = (y0, x0, x1, skip = []) => { const o = []; for (let x = x0; x + 2.5 <= x1 + 1e-9; x += 2.5) if (!skip.some(([a, b]) => x + 2.5 > a && x < b)) o.push(poly(rect([x + 0.12, y0 + 0.12, x + 2.38, y0 + 4.88]), 'space')); return o; };
  const ramp = (x0, x1, y0) => poly(rect([x0, y0, x1, y0 + 6]), 'zone');
  // (a) R3 전: 램프 끝에서 바로 꺾음
  const a = [ramp(2, 16, 10), aisle(2, 16, 38), poly(rect([16, 2, 22, 16]), 'grid'), ...stalls(16, 22, 38), arrow([[3, 13], [17.5, 13], [19, 11], [19, 5], [36, 5]], 'accent'), text([9, 18], '램프'), text([28, 24], '바로 꺾음')];
  // (b) R3 후: 끝 → 곧은 5 m → 갈림
  const b = [ramp(2, 16, 10), aisle(10, 16, 38), poly(rect([16, 10, 21, 16]), 'ghost'), ...stalls(16, 21, 38), ...stalls(5, 21, 38), arrow([[3, 13], [37, 13]], 'accent'), { kind: 'dim', points: [[16, 8.6], [21, 8.6]], text: '5 m' }, text([9, 18], '램프'), text([28, 24], '곧게 → 갈림')];
  // (c) R4: 막다른 끝 → 돌 자리
  const c = [aisle(10, 2, 38), ...stalls(16, 2, 38, [[2, 7]]), ...stalls(5, 2, 38), poly(rect([2, 16, 7, 21]), 'ghost'), text([4.5, 23], '돌 자리'), arrow([[36, 13], [6, 13], [4.5, 17.5]], 'accent'), poly(rect([0.6, 2, 2, 24]), 'cut'), text([28, 24], '막다른 끝')];
  // (d) R6·R10: 기둥은 통로 선에서 1 m 물림, 램프·통로 위에 없음
  const cols = []; for (const x of [6.1, 14.2, 22.3, 30.4]) for (const y of [4, 20]) cols.push(poly(rect([x - 0.3, y - 0.3, x + 0.3, y + 0.3]), 'cut'));
  const d = [aisle(10, 2, 38), ...stalls(16, 6.4, 30.1), ...stalls(5, 6.4, 30.1), ...cols, line([[2, 16], [38, 16]], 'note'), { kind: 'dim', points: [[33, 16], [33, 20]], text: '1+3' }, poly(rect([31, 2, 37, 24]), 'grid'), text([34, 25], '순환'), text([18, 25], '기둥 사이 칸 셋')];
  return { id: 'F1', view: 'diagram', wide: true, panels: [{ title: 'R3 전: 끝에서 바로 꺾음', width: W, height: H, shapes: a }, { title: 'R3 후: 곧게 5 m 뒤 갈림', width: W, height: H, shapes: b }, { title: 'R4: 막다른 끝에 돌 자리', width: W, height: H, shapes: c }, { title: 'R6·R10: 기둥은 칸 쪽으로 물림', width: W, height: H, shapes: d }] };
}
const F1 = ruleSketch();

const why1 = (x) => {
  const f = x.A.fail.filter((k) => k !== 'R2');
  const t = [];
  if (x.A.r3why) t.push(x.A.r3why);
  if (x.A.fail.includes('R6·R10')) t.push(`기둥 ${x.A.colInAisle + x.A.colInRamp}개가 통로·램프 위`);
  if (x.A.fail.includes('R2')) t.push('원형·호형 조건 밖');
  if (!x.J.base) t.push('닿지 않는 칸');
  void f;
  return t.join(' · ');
};
const OLDP = OLD.map((x, i) => panel(x, `#160 ${i + 1}. ${PREV.six[i].kind}·${x.s.zone ?? C.zoneOf(x.J.P)} · ${PREV.six[i].cars160} → 닿는 칸 ${x.J.cars}`, { marks: true, why: `어김: ${x.A.fail.join('·')}${x.J.base ? '' : ' · 기본 조건'}` }));
const NEWP = NEW.map((x, i) => panel(x, `새 ${i + 1}. ${x.s.kind}·${x.s.zone}·${FT[x.s.F]} · ${x.J.cars}대`));
const F2 = { id: 'F2', view: 'plan', wide: true, panels: OLDP.slice(0, 3) };
const F3 = { id: 'F3', view: 'plan', wide: true, panels: OLDP.slice(3) };
const F4 = { id: 'F4', view: 'plan', wide: true, panels: NEWP.slice(0, 3) };
const F5 = { id: 'F5', view: 'plan', wide: true, panels: NEWP.slice(3) };

// F4 규칙의 값: 규칙 묶음마다 가장 많은 대수(막대)
function valueFig() {
  const rows = SETK.map((k) => [SETT[k], best[k].top ? best[k].top.res[k].cars : 0]);
  const W = 100, rh = 7, H = rows.length * rh + 12, x0 = 40, xw = 54, max = 80;
  const X = (v) => x0 + (v / max) * xw;
  const sh = [];
  rows.forEach(([lab, v], i) => {
    const y = H - 6 - (i + 1) * rh;
    sh.push(text([x0 - 1.5, y + rh / 2], lab, { anchor: 'end' }));
    sh.push(poly(rect([x0, y + 1.2, X(v), y + rh - 1.2]), i === 0 ? 'zone' : 'space'));
    sh.push(text([X(v) + 1.2, y + rh / 2], `${v}`, { anchor: 'start' }));
  });
  sh.push(line([[X(77), 4], [X(77), H - 4]], 'ghost'));
  sh.push(text([X(77), 2], '#160 77', { anchor: 'middle' }));
  sh.push(line([[X(66), 4], [X(66), H - 4]], 'ghost'));
  sh.push(text([X(66), H - 1.5], '#155 66', { anchor: 'middle' }));
  return { id: 'F7', view: 'diagram', wide: true, width: W, height: H, shapes: sh };
}
const F7 = valueFig();

// F5 램프 끝 확대(새 여섯): 끝에서 차로에 드는 길만 크게
function endPanel(x, title) {
  const L = x.J.W.Lp, d = x.J.W.dir;
  const c = [L[0] + d[0] * 6, L[1] + d[1] * 6];
  const win = [c[0] - 13, c[1] - 10, c[0] + 13, c[1] + 10];
  const inW = (r) => r[2] > win[0] && r[0] < win[2] && r[3] > win[1] && r[1] < win[3];
  const clip = (p) => [Math.min(Math.max(p[0], win[0]), win[2]), Math.min(Math.max(p[1], win[1]), win[3])];
  const T = (p) => { const q = clip(p); return [q[0] - win[0], q[1] - win[1]]; };
  const sh = [];
  for (const p of x.J.W.pieces) if (inW(p.r)) sh.push(poly(rect(p.r).map(T), 'grid'));
  for (const s of x.J.W.stalls) if (inW(s)) sh.push(poly(rect([s[0] + 0.12, s[1] + 0.12, s[2] - 0.12, s[3] - 0.12]).map(T), 'space'));
  for (const p of x.J.P.polys) sh.push(poly(p.pts.map(T), 'zone'));
  for (const [cx, cy] of x.J.W.cols) if (cx > win[0] && cx < win[2] && cy > win[1] && cy < win[3]) sh.push(poly(rect([cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3]).map(T), 'cut'));
  for (const cr of [x.s.c1.r, x.s.c2.r]) if (inW(cr)) sh.push(poly(rect(cr).map(T), 'cut'));
  if (x.D) {
    const pts = simplify(x.D.path).filter((p) => p[0] > win[0] - 8 && p[0] < win[2] + 8 && p[1] > win[1] - 8 && p[1] < win[3] + 8);
    if (pts.length > 1) sh.push(arrow(pts.map(T), 'accent'));
  }
  sh.push({ kind: 'dot', at: P2(T(L)), role: 'accent' });
  const e = [L[0] + d[0] * R.STRAIGHT, L[1] + d[1] * R.STRAIGHT];
  const off = d[0] !== 0 ? [0, -4.2] : [-4.2, 0];
  sh.push({ kind: 'dim', points: [P2(T([L[0] + off[0], L[1] + off[1]])), P2(T([e[0] + off[0], e[1] + off[1]]))], text: `${R.STRAIGHT} m` });
  return { title, width: 26, height: 20, shapes: sh };
}
const F6 = { id: 'F6', view: 'plan', wide: true, panels: NEW.map((x, i) => endPanel(x, `새 ${i + 1} · 곧은 길 ${x.J.straight >= 50 ? '끝까지' : `${r1(x.J.straight)} m`} · ${x.J.turns === 0 ? '돌지 않음' : `${x.J.turns}번 돎`}`)) };

// ---------- 주장 ----------
const claims = [];
const cl = (claim, source, locator, grade, quote = '') => { const id = `C${claims.length + 1}`; claims.push({ id, claim, source, locator, quote, grade, verifier: '' }); return id; };
const ref = (...ids) => `[${ids.join(', ')}]`;
const R167 = 'R-2026-12-30-parking-relations';
const cSite = cl('대지 60 × 50 m(서쪽 도로), 판상 동 48 × 12 m, 계단실 코어 둘(각 4.8 × 6.0), 지하 1층 윤곽은 경계에서 2 m 안쪽이고, 칸은 2.5 × 5.0 직각, 차로 6.0, 기둥 8.1 m 간격이다(#155 의 시험 대지·칸 규칙).', 'S1', 'calc.mjs SITE·BLOCK·CORES·B1·MOD', '원문확인');
const cLaw = cl('램프 너비·경사·내변반경은 #142 가 법령 원문에서 읽은 값이고, 완화구간 길이 3.6 m 는 별표 1 을 열지 못한 어림이다.', 'S1', 'R-2026-12-28-ramp-basement C1~C3, C6', '추정');
const c160 = cl('#160 은 같은 대지에서 램프와 코어를 함께 움직여 1등 직선·동 아래 77대를 냈고, 서로 다른 꼴 상위 여섯은 77·77·74·68·68·67대다.', 'S2', 'results.json six', '원문확인');
const cMeet = cl('12-29 회의에서 책임자는 램프에서 나온 차가 우왕좌왕 꺾이고 평면 한가운데에 원형·호형 램프가 박힌다고 짚었고, D-256 은 그대로 두되 대수만으로 고르지 않기로 했다.', 'S5', 'meetings/2026-12-29-evening.md 3. 주차', '원문확인');
const cRules = cl('#167 은 실제 사례 12곳과 지침 7개에서 관계 규칙 R1~R10 을 뽑았고, R3·R10 은 실제 평면 사례가 0곳이라 지침으로만 받친다.', 'S3', `${R167} 표 3`, '원문확인');
const cDecA = cl('결정 요청 #167-가 의 추천안 A 는 R3(램프 끝 완화 → 곧은 차로 5 m → 갈림), R4(막다른 끝마다 돌 자리), R6·R10(통로·램프 경사 위에 기둥·칸 없음) 셋을 꼭 지키고 나머지 일곱을 알림으로 둔다. 아직 결정되지 않았다(A등급 대기).', 'S4', 'issue #167 코멘트 #167-가', '원문확인');
const cGuide3 = cl('R3 은 지침 넷이 받친다: 50대 이상 경사로의 완화구간(법령), 이웃 경사 차의 절반 경사 이음(미국 강의 자료), 가파른 램프 아래 끝 4 m 이상 이음(Vancouver), 출구 표시 뒤 갈림 없음(서울시).', 'S3', `${R167} C2, C27, C28, C30`, '원문확인');
const cGuide4 = cl('R4 는 지침 셋이 받친다: 두 방향 끝 회전 통로(Boise), 10 m 넘게 후진하지 않음(Vancouver), 막다른 통로 끝 칸 3.0 m(LTA).', 'S3', `${R167} C26, C28, C29`, '원문확인');
const cGuide6 = cl('R6 은 칸으로 들어온 기둥을 통로에서 물리라는 지침(Vancouver)과 기둥 옆 칸 넓힘·단스팬 비권장(Boise)이 받치고, R10 은 칸과 이웃 램프는 같은 높이여야 한다는 지침(LTA)이 받친다.', 'S3', `${R167} C26, C28, C29`, '원문확인');
const cR2 = cl('Boise 지침은 주차하지 않는 원형 나선 램프를 공항·대형 판매·행사 시설과 작거나 모난 대지에 쓴다고 쓰고, 광주 49곳 조사에서 원형은 0곳, 곡선은 90° 꺾임 꼴이었다.', 'S3', `${R167} C20, C24`, '원문확인');
const c5m = cl('곧은 길 5 m 와 기둥 물림 1.0 m 는 #167 이 지침을 묶어 낸 우리 제안이고, 지침에 그 숫자가 그대로 있지는 않다.', 'S3', `${R167} C34, C37`, '추정');
const cPocket = cl('돌 자리는 막다른 끝의 칸 둘(5.0 × 5.0)을 비워 T자로 돌게 하는 우리 어림이다. LTA 의 "끝 칸 3.0 m" 보다 넉넉하게 잡았다.', 'S6', 'rules.mjs POCKET', '추정');
const cBranch = cl('이 보고서는 "갈림"에 순환 차로·잇는 길과의 만남뿐 아니라 칸 앞이 열린 곳도 넣었다. 그래서 곧게 닿는 램프는 끝에서 5 m 안의 칸을 비운다(우리 해석).', 'S6', 'rules.mjs judge 4)', '추정');
const cReach = cl(`계산: #155·#160 의 셈은 칸 앞 차로가 램프와 겹치지 않으면 칸을 셌다. 이 보고서는 차로 띠가 램프에 조금이라도 먹히면 그 자리를 차로로 쓰지 않고, 램프 끝에서 차로 조각을 따라 닿는 칸만 센다(기본 조건). 이렇게 세면 #155 1등은 ${BASE.J.cars}대(그대로), #160 여섯은 ${OLD.map((x) => x.J.cars).join('·')}대다.`, 'S6', 'results.json old160[].cars, base155', '원문확인');
const cOldFail = cl(`계산: #160 여섯은 모두 꼭 지킬 규칙을 하나 이상 어긴다. R3 을 어긴 안 ${OLD.filter((x) => x.A.fail.includes('R3')).length}, R6·R10 ${OLD.filter((x) => x.A.fail.includes('R6·R10')).length}, R2(호형) ${OLD.filter((x) => x.A.fail.includes('R2')).length} 이다. #155 1등도 R3·R6·R10 을 어긴다.`, 'S6', 'results.json old160[].allFail, base155.allFail', '원문확인');
const cSearch = cl(`계산: 같은 대지·동으로 램프 머리 ${SR.counts.nR.toLocaleString()}자리(놓일 수 있는 것 ${SR.counts.nV.toLocaleString()}), 차로 방향 둘 × 기준 16 × 기둥 원점 27 을 빠른 셈으로 ${SR.counts.nE.toLocaleString()}번 셌고, 꼴마다 앞선 후보 ${SR.list.length}개를 규칙 묶음 여섯으로 정확히 다시 셌다.`, 'S6', 'search.json counts, list', '원문확인');
const cBest = cl(`계산: 꼭 지킬 넷(R2·R3·R4·R6·R10)을 모두 지키는 후보는 ${best.all.n}개이고 가장 많은 것은 ${best.all.top.res.all.cars}대(${best.all.top.kind}·${best.all.top.zone}·${FT[best.all.top.F]} 차로·${CT[best.all.top.conn]})다.`, 'S6', 'results.json bySet.all', '원문확인');
const cSix = cl(`계산: 새 여섯은 ${NEW.map((x, i) => `${i + 1}. ${x.s.kind}·${x.s.zone}·${CT[x.s.conn]} ${x.J.cars}대`).join(', ')} 이다.`, 'S6', 'results.json newSix', '원문확인');
const cValue = cl(`계산: 규칙을 하나씩 뺀 1등은 R2 ${best.noR2.top.res.noR2.cars}, R3 ${best.noR3.top.res.noR3.cars}, R4 ${best.noR4.top.res.noR4.cars}, R6·R10 ${best.noR610.top.res.noR610.cars}대이고, 모두 빼면(닿는 칸만) ${best.none.top.res.none.cars}대다.`, 'S6', 'results.json bySet', '원문확인');
const cEnds = cl(`계산: 새 여섯의 램프 끝 곧은 길은 ${NEW.map((x) => (x.J.straight >= 50 ? '끝까지' : `${r1(x.J.straight)} m`)).join(', ')}이고, 끝에서 첫 차로에 들 때까지 도는 횟수는 ${NEW.map((x) => x.J.turns).join(', ')}번이다. 막다른 끝은 ${NEW.map((x) => x.J.deadEnds).join(', ')}개이며 모두 돌 자리를 두었다.`, 'S6', 'results.json newSix[].straight, turns, deadEnds', '원문확인');
const cNotes = cl(`계산: 새 여섯의 알림은 R1(램프 머리가 도로에서 ${R.HEAD_EDGE} m 넘게 안쪽) ${NEW.filter((x) => x.J.note.R1).length}안, R5(램프 옆 칸) ${NEW.filter((x) => x.J.note.R5).length}안, R7 벽 줄 맞춤 ${NEW.map((x) => x.J.note.R7.replace('벽 줄 ', '')).join(', ')}, R9 코어가 닿은 차로 밖 칸 ${NEW.map((x) => x.J.note.R9.replace('코어 차로 밖 칸 ', '')).join(', ')} 이다.`, 'S6', 'results.json newSix[].note', '원문확인');
const cRel = cl('대수는 시험 규칙(칸 직각 양쪽, 16 m 주기 차로, 양 끝 순환 차로, 코어 1.2 m 자리)으로 센 상대값이다. 사람은 칸을 비스듬히 두거나 차로를 한 방향으로 쓰기도 한다.', 'S6', 'rules.mjs, calc.mjs', '추정');
const cWhyStraight = cl('우리 해석: 규칙을 지키는 안이 모두 직선 램프를 차로 줄 하나와 같은 높이에 눕힌 까닭은, 그래야 램프 띠(6.6 m)가 물린 기둥 줄 사이(8.0 m)에 들고 끝이 그대로 차로가 되어 R3·R6·R10 을 함께 지키기 때문이다. L형의 곡선과 남북 램프는 기둥 줄을 가로지른다.', 'S6', 'results.json filtered, bySet', '추정');

// ---------- 표 ----------
const TR = {
  caption: '표 1. #167 의 규칙을 이 카드에서 나눈 것. "꼭" 은 어기면 후보에서 뺀다(#167-가 추천안 A 가정 + 카드가 건 R2). "되도록" 은 알림으로 세어 표 3 에 적는다',
  head: ['규칙', '내용(짧게)', '이 카드', '까닭'],
  rows: [
    ['R1', '램프 입구는 차 문 곁 가장자리', '되도록', '사례 2곳·지침 1개뿐이고 동 아래 진입 사례도 있다'],
    ['R2', '직선 기본, 원형·호형은 큰 시설·짧은 대지에서만', '꼭(이 카드)', '카드가 조건으로 걸었다. 이 대지는 1,000대 시설도 아니고 직선이 들어간다. #167-가 A 에서는 알림'],
    ['R3', '램프 끝: 완화 → 곧은 차로 5 m → 갈림', '꼭', '지침 넷이 같은 말을 하고 #160 의 잘못을 그대로 겨눈다'],
    ['R4', '막다른 끝마다 돌 자리', '꼭', '지침 셋. 돌 자리가 없으면 10 m 넘게 후진한다'],
    ['R5', '램프 경사 옆에 칸 두지 않음', '되도록', '사례 1곳. 램프 위 칸은 R10 이 이미 막는다'],
    ['R6', '기둥은 칸 셋마다, 통로 선에서 물림', '꼭(통로에 기둥 없음)', '지침 둘. 간격 8.1 은 격자가 이미 지킨다'],
    ['R7', '기둥과 위층 벽 줄 맞춤', '되도록', '맞추면 대당 면적이 준다. 위층 전이로 풀 수 있다'],
    ['R8', '코어는 칸 줄 띠 안, 앞은 차로', '되도록', '아파트는 코어 자리를 못 고른다. 차로에 닿음은 기본 조건으로 둔다'],
    ['R9', '사람이 차로를 덜 건너게', '되도록', '큰 단지는 피할 수 없다. 보행 표시로 대신한다'],
    ['R10', '램프 띠는 코어·칸 줄 밖, 램프 위 칸·기둥 없음', '꼭(R6 과 함께)', '지침 하나지만 R6 과 같은 말을 한다'],
  ],
};
const sT = (x) => (x.J.straight >= 50 ? '끝까지' : `${r1(x.J.straight)}`);
const T2 = {
  caption: '표 2. #160 의 여섯과 #155 1등을 규칙으로 다시 본 것. 닿는 칸 = 램프 끝에서 차로를 따라 닿는 칸만 센 대수(기본 조건). 어긴 규칙은 꼭 지킬 넷 가운데',
  head: ['안', '#160 대수', '닿는 칸', '램프 끝', '어긴 규칙'],
  rows: [
    ['#155 1등', '66', `${BASE.J.cars}`, BASE.A.r3why ?? '곧게', BASE.A.fail.join(', ')],
    ...OLD.map((x, i) => [`#160 ${i + 1}. ${PREV.six[i].name}`, `${PREV.six[i].cars160}`, `${x.J.cars}`, x.A.r3why ?? '곧게', x.A.fail.join(', ') + (x.J.base ? '' : ' · 닿지 않는 칸')]),
  ],
};
const T3 = {
  caption: `표 3. 새 여섯(꼭 지킬 넷을 모두 지킴). 곧은 길 = 램프 끝에서 첫 갈림까지 m. 돎 = 끝에서 첫 차로에 들 때까지 도는 횟수. 알림: R1 램프 머리가 도로에서 ${R.HEAD_EDGE} m 넘게 안쪽, R5 램프 옆 칸, R7 위층 벽 줄 11 가운데 기둥 줄과 맞는 수, R9 코어가 닿은 차로 밖의 칸. 빈 바닥 = 지하 1층 바닥 가운데 칸·차로·램프·코어 어디에도 쓰이지 않는 몫(그림 검사용, 규칙 아님)`,
  head: ['안', '대수', '한 대당㎡', '곧은 길 m', '돎', '돌 자리', '빈 바닥 %', 'R1', 'R5', 'R7', 'R9'],
  rows: NEW.map((x, i) => [`${i + 1}. ${x.s.kind}·${x.s.zone}·${FT[x.s.F]}`, `${x.J.cars}`, `${r1(B1A / x.J.cars)}`, sT(x), `${x.J.turns}`, `${x.J.pockets.length}`, `${x.idle}`, x.J.note.R1 ? `${r1(x.s.ox)} m` : '-', x.J.note.R5 ? x.J.note.R5.replace('램프 옆 칸 ', '') : '-', x.J.note.R7.replace('벽 줄 ', ''), x.J.note.R9.replace('코어 차로 밖 칸 ', '')]),
};
const T4 = {
  caption: '표 4. 규칙의 값. 같은 후보 묶음에서 규칙 하나만 뺐을 때 가장 많은 대수와 그 안. 값 = 그 규칙을 뺀 대수 − 모두 지킨 대수',
  head: ['규칙 묶음', '통과 후보', '1등 대수', '값', '1등 안'],
  rows: SETK.map((k) => [SETT[k], `${best[k].n}`, `${best[k].top ? best[k].top.res[k].cars : '-'}`, k === 'all' ? '-' : `${best[k].top.res[k].cars - best.all.top.res.all.cars}`, best[k].top ? `${best[k].top.kind}·${best[k].top.zone}·${FT[best[k].top.F]}·${CT[best[k].top.conn]}` : '-']),
};
const T5 = {
  caption: '표 5(부록). 걸러진 후보. 정확히 다시 센 후보를 꼭 지킬 규칙으로 걸렀을 때 걸린 까닭별 수(한 후보가 둘 이상에 걸리면 + 로 이음). "기본 조건" 은 코어가 닿는 차로가 없거나 위층 조건을 어긴 것',
  head: ['걸린 까닭', '후보 수'],
  rows: res.filtered.map(([k, v]) => [k, `${v}`]),
};

// ---------- 캡션 ----------
const legend = '파란 면이 램프, 굵은 파란 화살표가 차 길(도로 G → 램프 → 끝(점) → 차로 → 가장 먼 칸), 가는 사각형이 차가 다니는 차로 조각, 회색 칸 하나가 주차 한 대, 검은 작은 네모가 기둥, 검은 사각형이 코어, 가는 테두리가 동(1층), 옅은 테두리가 돌 자리';
F1.caption = `꼭 지킬 규칙 셋을 그림으로(우리 재구성, 실제 평면이 아님). (a) #160 처럼 램프 끝에서 바로 꺾으면 차가 완화구간에서 곧장 돈다. (b) 끝에서 곧게 5 m 를 두고 그 안의 칸을 비운 뒤 갈린다. (c) 막다른 끝은 칸 둘을 비워 T자로 돌 자리를 둔다. (d) 기둥은 칸 셋마다 서되 통로 선에서 1 m 물려 통로·순환 차로·램프 위에 오지 않는다 ${ref(cGuide3, cGuide4, cGuide6, c5m, cPocket)}.`;
F2.caption = `#160 의 여섯 가운데 1~3(같은 축척). 칸 제목의 앞 숫자는 #160 이 센 대수, 뒤 숫자는 램프 끝에서 차로를 따라 닿는 칸만 센 대수다. 파란 동그라미는 통로나 램프 위에 선 기둥(R6·R10), 아래 글은 어긴 까닭. ${legend} ${ref(cReach, cOldFail)}.`;
F3.caption = `#160 의 여섯 가운데 4~6(F2 와 같은 축척, 같은 범례) ${ref(cReach, cOldFail)}.`;
F4.caption = `새 여섯 가운데 1~3(F2 와 같은 축척, 같은 범례). 꼭 지킬 넷을 모두 지키는 후보 가운데 램프 자리·차로 방향·끝 이음·코어 짝 가운데 둘 이상이 다른 것을 대수 순으로 골랐다(모자라면 하나). 모두 "추천안 가정"(#167-가 A) 결과다 ${ref(cSix, cDecA)}.`;
F5.caption = `새 여섯 가운데 4~6(F2 와 같은 축척, 같은 범례) ${ref(cSix)}.`;
F7.caption = `규칙의 값. 같은 후보 묶음에서 꼭 지킬 규칙을 하나씩 뺐을 때 가장 많은 대수. 파란 막대가 넷을 모두 지킨 1등, 옅은 세로선은 #160 1등 77대와 #155 1등 66대(둘 다 규칙 없이 센 값) ${ref(cValue)}.`;
F6.caption = `새 여섯의 램프 끝 확대(26 × 20 m 창). 점이 램프 끝(완화구간이 끝나는 곳), 치수선이 곧은 길 5 m, 화살표가 차 길이다. 끝에서 곧게 가거나 한 번만 돌아 차로에 든다 ${ref(cEnds)}.`;

// ---------- 요약·초록·본문 ----------
const nb = best.all.top.res.all.cars;
const data = {
  id: 'R-2026-12-30-parking-rules-redraw',
  title: '주차 규칙을 넣어 다시 그리기: #160 의 여섯 안을 고치고 견주기',
  date: '2026-12-30',
  dept: 'research',
  issue: 170,
  summary: [
    `#167 의 규칙을 꼭 지킬 넷(R2 원형·호형 조건, R3 램프 끝 곧은 길 5 m, R4 막다른 끝 돌 자리, R6·R10 통로·램프 위 기둥 없음)과 되도록 여섯으로 나눴다(#167-가 추천안 A 가정 + 카드의 R2).`,
    `같은 대지·동으로 #160 의 찾기를 다시 돌렸다. 넷을 모두 지키는 1등은 ${nb}대로 #160 의 77대보다 ${77 - nb}대 적다. 새 여섯은 모두 직선 램프를 차로 줄과 같은 높이에 눕히고 끝이 곧게 차로가 된다.`,
    `#160 여섯은 모두 R3 과 R6·R10 을 어기고, 셋은 램프 끝에서 차로를 따라 닿지 않는 칸을 셌다(닿는 칸 ${OLD.map((x) => x.J.cars).join('·')}).`,
    `규칙의 값: R3 ${best.noR3.top.res.noR3.cars - nb}대, R4 ${best.noR4.top.res.noR4.cars - nb}대, R6·R10 ${best.noR610.top.res.noR610.cars - nb}대, R2 ${best.noR2.top.res.noR2.cars - nb}대. 모두 빼면 ${best.none.top.res.none.cars}대.`,
    `주장 ${claims.length}: 원문확인 ${claims.filter((c) => c.grade === '원문확인').length} / 2차자료 ${claims.filter((c) => c.grade === '2차자료').length} / 추정 ${claims.filter((c) => c.grade === '추정').length}. 결정 요청 둘, 가장 중요한 것은 "곧은 길 5 m 안의 칸도 갈림으로 보나".`,
  ],
  abstract: `책임자는 #160 의 주차장이 램프에서 나온 차를 우왕좌왕 꺾고 평면 한가운데에 원형·호형 램프를 박는다고 짚었다 ${ref(cMeet)}. #167 은 실제 사례와 지침에서 관계 규칙 열 줄을 찾았고 ${ref(cRules)}, 그 가운데 셋을 생성기가 꼭 지키자는 결정 요청이 대기 중이다 ${ref(cDecA)}. 이 보고서는 그 추천안을 가정하고 카드가 건 원형·호형 조건을 더해 꼭 지킬 넷을 정한 뒤, #160 과 같은 대지·동에서 찾기를 다시 돌렸다 ${ref(cSearch)}. 넷을 모두 지키는 1등은 ${nb}대로 #160 의 77대보다 적다 ${ref(cBest)}. 그런데 #160 의 여섯은 모두 램프 끝에서 곧게 가지 않거나 기둥이 통로·램프 위에 섰고, 셋은 램프 끝에서 차로를 따라 닿지 않는 칸까지 셌다 ${ref(cReach, cOldFail)}. 우리 말로 바꾸면 77대의 상당 부분은 차가 닿지 못하거나 주차장답지 않은 칸이었다. 규칙을 지키는 새 여섯은 모두 직선 램프를 지하 차로 줄 하나와 같은 높이에 눕혀 끝이 곧게 차로로 이어지는 꼴이다 ${ref(cSix, cWhyStraight)}. 규칙 하나를 뺄 때 얻는 대수는 표 4 와 같고, 가장 값비싼 규칙은 ${[['R3', best.noR3.top.res.noR3.cars], ['R4', best.noR4.top.res.noR4.cars], ['R6·R10', best.noR610.top.res.noR610.cars]].sort((a, b) => b[1] - a[1])[0][0]} 이다 ${ref(cValue)}. 모든 값은 시험 규칙으로 센 상대값이다 ${ref(cRel)}.`,
  questions: [
    '#167 의 규칙을 지키게 하면 어떤 안이 남고 대수는 얼마나 줄어드나.',
    '줄어든 대수는 규칙마다 얼마씩인가. 값비싼 규칙은 무엇인가.',
  ],
  sections: [
    {
      title: '1. 규칙을 "꼭"과 "되도록"으로 나누기',
      body: [
        `규칙은 넷을 꼭 지키고 여섯을 알림으로 둔다. #167 은 R1~R10 을 사례와 지침의 수로 받쳤고, 결정 요청 #167-가 의 추천안 A 는 R3, R4, R6·R10 을 꼭 지키자고 한다 ${ref(cRules, cDecA)}. 이 카드는 여기에 "원형·호형 램프는 #167 에서 찾은 조건이 맞을 때만"을 더했다. #167 이 찾은 조건은 1,000대 넘는 시설이나 직선이 들어갈 길이가 없는 대지다 ${ref(cR2)}. 이 대지는 둘 다 아니므로 R2 도 꼭으로 둔다. 결정이 아직 없으므로 아래의 결과는 모두 **추천안 가정**, 곧 #167-가 가 A 로 정해진다고 보고 낸 값이다.`,
        { table: TR },
        `꼭 지킬 셋은 지침이 모두 같은 말을 한다. **R3**, 곧 램프 끝은 완화구간 → 곧은 차로 → 갈림의 차례여야 한다는 규칙은 법령의 완화구간과 지침 셋이 받친다 ${ref(cGuide3)}. **R4**, 곧 막다른 차로 끝마다 돌 자리를 두라는 규칙은 지침 셋이 받친다 ${ref(cGuide4)}. **R6·R10**, 곧 통로와 램프 경사 위에 기둥과 칸이 없어야 한다는 규칙은 기둥을 통로에서 물리라는 지침과 칸·램프 높이 지침이 받친다 ${ref(cGuide6)}. 그림 1 은 셋을 전 → 후로 그린 것이다.`,
        { figure: 'F1' },
        `숫자 셋은 우리 어림이다. 곧은 길 5 m 와 기둥 물림 1.0 m 는 #167 의 제안이고 ${ref(c5m)}, 돌 자리 5 × 5 m 는 이 보고서의 어림이다 ${ref(cPocket)}. 또 이 보고서는 곧은 길 안에 칸 앞이 열리는 것도 갈림으로 본다. 램프에서 내려온 차 앞에서 다른 차가 후진해 나오면 출구 앞 갈림과 같기 때문이다 ${ref(cBranch)}. 이 해석은 결정 요청 #170-가 에 올렸다.`,
      ],
    },
    {
      title: '2. #160 의 여섯은 무엇을 어겼나',
      body: [
        `먼저 셈을 하나 바꿨다. #155·#160 은 칸 앞 차로가 램프와 겹치지 않으면 칸을 셌다. 이 보고서는 차로 띠가 램프에 조금이라도 먹힌 자리는 차로로 쓰지 않고, 램프 끝에서 차로 조각을 따라 실제로 닿는 칸만 센다 ${ref(cReach)}. 이 **기본 조건**은 규칙이 아니라 셈의 바닥이다. #155 1등은 이 셈에서도 66대 그대로다.`,
        { figure: 'F2' },
        { figure: 'F3' },
        { table: T2 },
        `#160 의 여섯은 모두 꼭 지킬 규칙을 어긴다 ${ref(cOldFail)}. 1등(77대)은 램프가 지하 북쪽 차로를 반쯤 덮고 내려와 끝에서 바로 옆으로 두 번 꺾는다. 2등과 6등은 램프 끝이 벽을 마주 보고, 그 끝에서 차로를 따라 갈 수 있는 칸이 없다. 3등(L형)은 램프 끝이 차로 한가운데에 떨어진다. 12-29 회의가 짚은 "우왕좌왕 꺾임"은 R3 의 어김이고, "한가운데 호형"은 R2 의 어김이다 ${ref(cMeet)}.`,
      ],
    },
    {
      title: `3. 규칙과 함께 다시 찾으면 ${nb}대`,
      body: [
        `찾기는 #160 과 같은 대지·동·변수로 다시 돌렸다. 다만 빠른 셈에서 R3(곧은 길)과 R6·R10(기둥이 램프 위)을 미리 표시하고, 그 표시마다 앞선 후보를 따로 남긴 뒤 규칙 묶음마다 정확히 다시 셌다 ${ref(cSearch)}. 넷을 모두 지키는 후보는 ${best.all.n}개였고 1등은 ${nb}대다 ${ref(cBest)}.`,
        { figure: 'F4' },
        { figure: 'F5' },
        { table: T3 },
        `새 여섯은 한 꼴로 모인다. 모두 직선 램프를 도로 쪽에서 동쪽으로 내려 지하 차로 줄 하나와 같은 높이에 눕히고, 램프 끝이 그대로 그 차로가 된다 ${ref(cSix)}. 우리 해석으로는 이것이 R3·R6·R10 을 함께 지키는 거의 유일한 길이다. 직선 램프 띠(6.6 m)는 물린 기둥 줄 사이(8.0 m)에 들고, 끝이 곧게 차로가 되면 돌 필요가 없다. L형의 곡선과 남북 방향 램프는 기둥 줄을 가로지른다 ${ref(cWhyStraight)}.`,
        { figure: 'F6' },
        `램프 끝은 한 장씩 확대해 확인했다(그림 6). 새 여섯은 끝에서 곧은 길이 5 m 이상이고, 첫 차로에 들 때까지 돌지 않는다 ${ref(cEnds)}. 막다른 끝이 생긴 안은 그 끝에 돌 자리를 두었다. 되도록 지킬 규칙은 알림으로 표 3 에 적었다 ${ref(cNotes)}.`,
        `그림 검사에서 남은 것도 적는다. 차 길이 한 축에서 앞뒤로 되짚는 후보 ${dropped.reverse}개는 뺐다. 그래도 4~6안은 지하 바닥의 ${NEW.slice(3).map((x) => x.idle).join('·')}% 가 칸·차로 어디에도 쓰이지 않는다(1·2안 ${NEW[0].idle}·${NEW[1].idle}%). 램프를 가운데 차로 줄에 눕히면 남쪽 띠에 칸 줄이 들어가지 않기 때문이다. 6안은 남북 차로라 돌 자리가 ${NEW[5].J.pockets.length}곳이다. 우리 판단으로는 1~3안이 "말이 되는 주차장" 에 가깝고 4~6안은 규칙은 지키지만 바닥을 버린다. 규칙 넷만으로는 이 버림을 막지 못한다는 것도 이 시험의 결과다.`,
      ],
    },
    {
      title: '4. 규칙의 값',
      body: [
        `규칙마다 값이 다르다. 같은 후보 묶음에서 꼭 지킬 규칙을 하나씩 빼고 1등을 다시 고르면 표 4 와 그림 7 이 된다 ${ref(cValue)}.`,
        { figure: 'F7' },
        { table: T4 },
        `우리 말로 바꾸면, 규칙을 모두 빼고 닿는 칸만 세면 1등은 다시 #160 의 1등(${best.none.top.res.none.cars}대)이다. 그 안은 닿는 칸 셈으로는 살아남지만 R3·R6·R10 을 어긴다. 규칙 넷이 함께 가져가는 것은 ${best.none.top.res.none.cars - nb}대다. 하나씩 뺀 값의 합이 이보다 작은 것은 규칙들이 같은 꼴(차로와 같은 높이의 직선 램프)을 함께 요구해서 서로 겹치기 때문이다. 대수가 줄어도 괜찮다는 카드의 주의대로, 이 보고서는 대수보다 차 길이 말이 되는 쪽을 먼저 둔다 ${ref(cMeet)}.`,
      ],
    },
  ],
  conclusion: [
    `첫째, 꼭 지킬 넷(R2, R3, R4, R6·R10)을 걸면 이 대지의 답은 "직선 램프를 차로 줄과 같은 높이에 눕혀 끝을 곧게 차로로 잇는 꼴" 하나로 모이고 1등은 ${nb}대다 ${ref(cBest, cSix)}. 그래서 엔진의 램프 놓기는 대지 전체를 훑기보다 "차로 줄 위의 직선"을 먼저 놓아 보는 차례가 맞다.`,
    `둘째, #160 의 여섯은 모두 꼭 지킬 규칙을 어겼고, 2·3·6등은 차가 닿지 못하는 칸까지 셌다 ${ref(cReach, cOldFail)}. 그래서 다음 찾기부터는 차 길 그래프에서 닿는 칸만 세는 것을 기본으로 둔다.`,
    `셋째, 가장 값비싼 규칙은 표 4 와 같고, 그 값은 모두 상대값이다 ${ref(cValue, cRel)}. 남은 일은 결정 요청 #167-가 와 #170-가 의 답을 받아 꼭/되도록 표시를 확정하고, 한 방향 순환·비스듬한 칸처럼 사람이 쓰는 다른 차로 꼴을 넣어 보는 것이다.`,
  ],
  method: `#160 의 calc.mjs 를 이 폴더에 그대로 복사해 썼고(#155 의 calc.mjs·ramp.mjs 를 가져다 씀), rules.mjs 가 한 안을 규칙 묶음과 함께 다시 편다: 차로 띠에서 램프가 먹은 자리를 빼 차로 조각을 만들고, 램프 끝에서 이어진 조각만 남겨 닿는 칸을 센다. R3 은 끝에서 첫 순환 차로·벽까지의 곧은 길(≥ ${R.STRAIGHT} m)과 그 안의 칸, R4 는 순환 차로나 잇는 길에 닿지 않는 차로 끝마다 ${R.POCKET} × 5 m 돌 자리, R6·R10 은 통로 선에서 ${R.SETBACK} m 물린 기둥 줄이 순환 차로·잇는 길·램프 위에 오지 않는지 본다. 순환 차로는 기둥 줄 사이에 들 때까지 0.25 m 씩 민다. search.mjs 는 #160 과 같은 격자(램프 머리 1 m, 호형·원형은 2 m)를 빠른 셈으로 훑고 꼴마다 앞선 후보를 남겨 규칙 묶음 여섯으로 정확히 센다. 차 길은 차로 조각 가운데선의 최단 길로 그렸다. 그림은 Chromium 으로 PNG 를 떠서 차 길·램프 끝·막다른 차로를 한 장씩 보았다.`,
  limitations: [
    '새 웹 조사는 하지 않았다. 규칙과 그 근거는 #167 의 주장을 등급 그대로 인용했다. #167 은 실제 평면을 한 장도 열지 못했고 R3·R10 은 사례 0곳이다.',
    '#167-가 가 결정되지 않아 모든 결과는 추천안 가정이다. R2 를 꼭으로 둔 것은 카드의 조건이고 추천안 A 와 다르다.',
    '곧은 길 5 m, 기둥 물림 1.0 m, 돌 자리 5 × 5 m, "칸 앞도 갈림" 은 우리 어림·해석이다(추정).',
    '찾기는 격자를 훑고 꼴마다 앞선 후보만 정확히 센다. 코어 짝은 #160 의 빠른 셈이 고른 것을 그대로 쓰고 규칙에 맞춰 다시 고르지 않았다. 전역 최댓값이 아니다.',
    '차로는 두 방향·직각 칸·16 m 주기만 본다. 한 방향 순환, 비스듬한 칸, 막다른 차로를 줄이는 차로 꼴 바꾸기는 보지 않았다.',
    '새 여섯 가운데 4~6안은 지하 바닥의 3~4할이 비고, 6안은 돌 자리가 많다. 시간 안에 "이상한 것이 하나도 없는" 여섯을 채우지 못했다. 빈 바닥을 줄이는 조건(차로 줄 기준을 램프 띠에 맞춰 다시 펴기)이 다음 일이다.',
    '램프 끝 회전 궤적(#155 의 자전거 모형)은 다시 돌리지 않았다. 새 여섯은 끝에서 돌지 않으므로 그 검사가 필요 없다.',
  ],
  next: [
    '다음 카드 후보 1: 규칙을 지킨 새 1~2안에 한 방향 순환과 막다른 차로 없애기를 넣어, 돌 자리·R9(사람 건넘)를 줄이고 대수가 얼마나 돌아오는지 본다.',
    '다음 카드 후보 2: 동이 둘인 대지(또는 대지를 좁혀 직선이 들어가지 않는 대지)에서 같은 규칙으로 찾아, R2 의 조건(직선 불가)이 실제로 언제 열리는지 본다.',
  ],
  sources: [
    { id: 'S1', title: '저장소: #155 램프와 지하 v0 (research/reports/2026-12-28-ramp-basement/, main)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-28-ramp-basement', kind: '도면' },
    { id: 'S2', title: '저장소: #160 램프와 코어 함께 찾기 v0 (claude/research-160-ramp-core-search 브랜치, results.json; 이 폴더 prev160.json 에 옮김)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-160-ramp-core-search/research/reports/2026-12-29-ramp-core-search', kind: '도면' },
    { id: 'S3', title: '저장소: #167 주차장 관계 규칙 R1~R10 (claude/research-167-parking-relations 브랜치, data.json 표 3·주장표)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-167-parking-relations/research/reports/2026-12-30-parking-relations', kind: '해설' },
    { id: 'S4', title: '이슈 #167 결정 요청 #167-가 코멘트', url: 'https://github.com/lvnovrthts/archlang/issues/167', kind: '원전' },
    { id: 'S5', title: '12-29 저녁 회의록(claude/secretary-meeting-20261229 브랜치) 3. 주차', url: 'https://github.com/lvnovrthts/archlang/blob/claude/secretary-meeting-20261229/meetings/2026-12-29-evening.md', kind: '원전' },
    { id: 'S6', title: '이 보고서의 계산(rules.mjs, search.mjs, search.json, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-170-parking-rules-redraw/research/reports/2026-12-30-parking-rules-redraw', kind: '도면' },
  ],
  claims,
  figures: [F1, F2, F3, F4, F5, F6, F7],
};
// 부록: 걸러진 후보 표
data.sections.push({ title: '부록. 걸러진 후보', body: [`규칙으로 걸러진 후보는 지우지 않고 까닭별로 남긴다. 결정 요청 #167-가 가 B(모두 알림)로 정해지면 이 후보들이 다시 순위에 오른다 ${ref(cDecA, cSearch)}.`, { table: T5 }] });
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
const tally = ['원문확인', '2차자료', '추정'].map((g) => `${g} ${claims.filter((c) => c.grade === g).length}`).join(' / ');
console.log(`data.json: 주장 ${claims.length} (${tally}), 도판 ${data.figures.length}. 규칙 1등 ${nb}대, 새 여섯 ${NEW.map((x) => x.J.cars).join(',')}, 묶음별 ${SETK.map((k) => `${k} ${best[k].top?.res[k].cars}`).join(' ')}`);
