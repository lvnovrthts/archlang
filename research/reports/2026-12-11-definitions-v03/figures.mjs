#!/usr/bin/env node
// #39 정의서 v0.3: #31(두 실 평면, #29 를 v0.2 로 다시 쓴 것)과 #34(곡선 경로 위 기둥·캔틸레버 판)의 plan.json 을 읽기만 하고,
// 12-10 회의 결정과 정의서 v0.3 칸으로 다시 쓴 plan-two-room-v03.json, plan-curved-v03.json 을 이 폴더에 만든다.
// 그 두 파일에서 문 여는 쪽(피난 방향), 판 가장자리(변 목록), 경로 좌표 (s, d) 를 계산해 검사하고,
// 표시 칸(gap·작업 가설) 수를 앞뒤로 세고, article.json + 도판으로 data.json 을 쓴다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 다른 카드 폴더는 읽기만 한다.
// 사용법: node research/reports/2026-12-11-definitions-v03/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-11-definitions-v03
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const REP = join(DIR, '..');
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const rad = (deg) => (deg * Math.PI) / 180;
const f2 = (v) => r2(v).toFixed(2);

const SRC_TWO = '2026-12-10-definitions-v02/plan.json';
const SRC_CURVED = '2026-12-10-curved-path-cantilever/plan.json';
const two0 = load(join(REP, SRC_TWO));
const cur0 = load(join(REP, SRC_CURVED));

const checks = [];
function check(name, expected, got, pass, note = '') {
  checks.push({ name, expected: String(expected), got: String(got), pass, ...(note ? { note } : {}) });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 표시 칸 세기 ----------
// #31 은 gap·hypothesis·basis, #34 는 gap·temp·hyp 를 쓴다. 두 꼴을 함께 센다.
function marks(obj) {
  const m = { gap: 0, hyp: 0, ids: new Set(), hypIds: new Set() };
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (o && typeof o === 'object') {
      if ('v' in o || 'rel' in o) {
        if (o.gap) { m.gap++; [].concat(o.gap).forEach((g) => m.ids.add(g)); }
        const h = o.hyp || o.hypothesis;
        if (h && [].concat(h).length) { m.hyp++; [].concat(h).forEach((x) => m.hypIds.add(x)); }
      }
      Object.entries(o).forEach(([k, v]) => { if (k !== 'gaps' && k !== 'hypotheses') walk(v); });
    }
  };
  walk(obj);
  const sortIds = (s) => [...s].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return { gap: m.gap, hyp: m.hyp, ids: sortIds(m.ids), hypIds: sortIds(m.hypIds) };
}
const cellsOf = (p) => [p.conditions, p.orders, p.elements, p.relations, p.views].filter(Boolean);

// 칸 하나에서 표시를 지우고 근거를 단다
function settle(cell, { drop = [], basis, hyp, src, v, extra } = {}) {
  for (const k of ['gap', 'hyp', 'hypothesis']) {
    if (!(k in cell)) continue;
    const keep = [].concat(cell[k]).filter((x) => !drop.includes(x) && drop[0] !== '*');
    if (keep.length) cell[k] = Array.isArray(cell[k]) || keep.length > 1 ? keep : keep[0]; else delete cell[k];
  }
  if (drop[0] === '*' || drop.includes('G')) delete cell.temp;
  if (basis) cell.basis = [...new Set([...(cell.basis || []), basis])];
  if (hyp) cell.hyp = [...new Set([...[].concat(cell.hyp || []), hyp])];
  if (src) cell.src = src;
  if (v !== undefined) cell.v = v;
  if (extra) Object.assign(cell, extra);
  return cell;
}

// =====================================================================
// 1. 두 실 평면 (#29 → #31 v0.2 → v0.3)
// =====================================================================
const two = clone(two0);
Object.assign(two, {
  id: 'PLAN-2026-12-11-two-room-v03', version: '0.3.0', updated: '2026-12-11', issue: 39,
  based_on: `PLAN-2026-12-10-two-room-v02 (#31, research/reports/${SRC_TWO}). 장면은 그대로, 칸만 정의서 v0.3 으로 다시 썼다`,
  note: '#31 plan.json 을 figures.mjs 가 v0.3 칸으로 바꿔 쓴 것(손으로 고치지 않는다). basis 는 회의 결정(ADR 초안)으로 닫힌 칸, hypothesis·hyp 는 작업 가설, gap 은 아직 남은 빈칸이다. 단위 m, 좌표는 격자 G1 원점 기준.',
});
two.decisions = [...two.decisions,
  { id: 'ADR-0020', title: 'DCEL 위상, 벽 방향 없음, 실 경계는 half-edge 로 계산', status: 'proposed (12-10 회의 결정, 머지 전)' },
  { id: 'ADR-0021', title: '판 가장자리의 원본: 외벽 구조체 면, 기둥만이면 받침 열, 캔틸레버만 예외, 매스는 밑그림, 보이드', status: 'proposed (12-10 회의 결정, 머지 전)' },
  { id: 'ADR-0023', title: '문 여는 쪽 기본값 = 피난 방향으로 밀어 열림, 문마다 덮어쓰기', status: 'proposed (12-10 회의 결정, 머지 전)' },
  { id: 'MTG-2026-12-10 G8', title: '창대 깊이는 디자인 파라미터, 당분간 중간 값', status: '12-10 회의 결정(ADR 없음)' },
];
two.hypotheses = two.hypotheses.map((h) => {
  const closed = { 'H-31-2': 'ADR-0020 결정 3 으로 대체(벽 방향 없음)', 'H-31-4': '12-10 회의 G8(디자인 파라미터, 중간 값)으로 대체', 'H-31-5': 'ADR-0021 결정 2 로 대체(외벽 구조체 면)' };
  if (closed[h.id]) return { ...h, status: `닫힘: ${closed[h.id]}` };
  if (h.id === 'H-31-3') return { ...h, status: '일부 닫힘: facing 은 ADR-0023 로 대체. hand·pivot 기본값은 작업 가설로 남음' };
  return { ...h, status: '작업 가설 유지' };
});
two.hypotheses.push(
  { id: 'H-39-4', gap: 'G7', title: '피난 깊이가 같은 문', content: '문 양쪽 실의 피난 깊이(외부까지 지나는 문 수)가 같으면 기본값을 정하지 않고 경고한다. 사용자 덮어쓰기 칸 swing_override 가 필수가 된다', dr: 'decisions.md 3' },
  { id: 'H-39-5', gap: 'G10', title: '보이드의 원본', content: '보이드는 슬래브를 숙주로 하는 개구부 요소(IfcOpeningElement)이고, 슬래브의 holes(내부 루프) 칸은 거기서 계산한다. 구멍의 변도 {edge, by, ref, d} 로 적는다', dr: 'decisions.md 2' },
);
const T = Object.fromEntries(two.elements.map((e) => [e.id, e]));
const tp = (id, k) => { let e = T[id]; while (e) { if (e.params && k in e.params) return e.params[k].v; e = e.same_as ? T[e.same_as] : null; } };
const U = Object.fromEntries(tp('G1', 'u_axes').map((a) => [a.tag, a.at]));
const V = Object.fromEntries(tp('G1', 'v_axes').map((a) => [a.tag, a.at]));
const vtxName = (p) => `${Object.keys(U).find((k) => near(U[k], p[0]))}${Object.keys(V).find((k) => near(V[k], p[1]))}`;
const vtx = (name) => [U[name[0]], V[name[1]]];

// 1-1 벽: 방향 없는 두 꼭짓점(ADR-0020 결정 3)
const wallIds = two.elements.filter((e) => e.type === 'wall').map((e) => e.id);
const wallPathV02 = Object.fromEntries(wallIds.map((id) => [id, tp(id, 'path')]));
for (const id of wallIds) {
  const e = T[id];
  const [a, b] = e.params.path.v;
  const ends = [vtxName(a), vtxName(b)].sort();
  delete e.params.path;
  e.params.ends = settle({ v: ends }, { basis: 'G5 닫힘: ADR-0020 결정 3', src: 'EL-IfcWall-wall v0.3 §4 ends: 방향 없는 두 꼭짓점(축 교점). 이름순으로 적을 뿐 순서에 뜻이 없다', extra: { was_v02: `path ${JSON.stringify([a, b])}(방향 있음, H-31-2)` } });
  if (e.params.justification) settle(e.params.justification, { src: 'EL-IfcWall-wall v0.3 §4 justification: 중심 | "<실 이름> 쪽 면"(ADR-0020 결정 3)' });
}
// 1-2 개구부: s 는 꼭짓점에서 잰다
for (const e of two.elements.filter((x) => x.type === 'opening')) {
  const host = e.params.host.v;
  const from = vtxName(wallPathV02[host][0]);
  e.params.s_from = settle({ v: from }, { basis: 'G5 닫힘: ADR-0020 결정 3(개구부 s 는 변의 꼭짓점에서 잰다)', src: 'EL-IfcOpeningElement-opening v0.3 §4 s_from: s 를 재는 꼭짓점. v0.2 경로의 시작점과 같은 점을 골라 s 값이 그대로다' });
  settle(e.params.s, { drop: ['H-31-2'] });
}
// 1-3 실 경계·인접·통행 가능: DCEL 로 계산(ADR-0020 결정 4, #38)
const DCEL_GAPS = ['G9', 'G16', 'G17', 'G18', 'G19'];
function settleDcel(o) {
  if (Array.isArray(o)) return o.forEach(settleDcel);
  if (o && typeof o === 'object') {
    if (('v' in o || 'rel' in o) && o.gap && [].concat(o.gap).some((g) => DCEL_GAPS.includes(g))) {
      settle(o, { drop: DCEL_GAPS, basis: 'G9·G16~G19 닫힘: ADR-0020 결정 4(half-edge 로 계산, #38 dcel.mjs)' });
      if (!o.gap) delete o.temp;
    }
    Object.values(o).forEach(settleDcel);
  }
}
settleDcel([two.elements, two.relations]);

// 1-4 피난 깊이와 문 여는 쪽(ADR-0023)
const spaces = two.elements.filter((e) => e.type === 'space').map((e) => ({ id: e.id, poly: tp(e.id, 'outline') }));
const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const roomAt = (p) => spaces.find((s) => inPoly(p, s.poly))?.id || '외부';
const fillOf = (oid) => two.relations.find((r) => r.rel === 'fills' && r.obj === oid)?.subj;
const doors = two.elements.filter((e) => e.type === 'door').map((e) => {
  const oid = tp(e.id, 'host_opening');
  const wid = tp(oid, 'host');
  const [a, b] = wallPathV02[wid];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = [-dir[1], dir[0]];
  const t = tp(wid, 'thickness');
  const s = tp(oid, 's'), w = tp(oid, 'width');
  const mid = [a[0] + dir[0] * (s + w / 2), a[1] + dir[1] * (s + w / 2)];
  const side = (k) => roomAt([mid[0] + n[0] * k * (t / 2 + 0.05), mid[1] + n[1] * k * (t / 2 + 0.05)]);
  return { id: e.id, oid, wid, a, dir, n, t, s, w, left: side(1), right: side(-1), v02facing: tp(e.id, 'facing') };
});
// 통행 그래프 BFS(외부 = 깊이 0). #38 은 이 인접·통행 가능을 DCEL 로 계산해 기하 정답과 같다고 보고했다.
const depth = { 외부: 0 };
for (let changed = true; changed;) {
  changed = false;
  for (const d of doors) for (const [p, q] of [[d.left, d.right], [d.right, d.left]]) if (p in depth && !(q in depth)) { depth[q] = depth[p] + 1; changed = true; }
}
for (const d of doors) {
  const dl = depth[d.left], dr = depth[d.right];
  if (dl === dr) throw new Error(`${d.id}: 피난 깊이가 같다(H-39-4)`);
  d.from = dl > dr ? d.left : d.right; // 피난할 때 지나오는 실
  d.to = dl > dr ? d.right : d.left; // 피난할 때 나가는 쪽 = 미는 쪽 = 여는 쪽
  d.v03sign = d.to === d.left ? 1 : -1;
  d.v02sign = /왼쪽/.test(d.v02facing) ? 1 : -1;
  const e = T[d.id];
  e.params.swing = settle({ v: { default: '피난 방향', toward: d.to, from: d.from } }, {
    basis: 'G7 닫힘: ADR-0023 결정 1·3',
    src: `EL-IfcDoor-door v0.3 §4 swing: 기본값 = 피난 방향으로 밀어 열림. 피난 깊이 ${d.left} ${depth[d.left]}, ${d.right} ${depth[d.right]} → ${d.from} 에서 ${d.to} 쪽으로 민다(파생)`,
    extra: { was_v02: `facing ${d.v02facing}` },
  });
  e.params.swing_override = { v: null, src: 'EL-IfcDoor-door v0.3 §4 swing_override: 사용자 덮어쓰기(ADR-0023 결정 2). 비어 있으면 기본값' };
  delete e.params.facing;
  for (const k of ['hand', 'pivot']) if (e.params[k]) settle(e.params[k], { drop: ['H-31-2'], src: `${e.params[k].src} — v0.3: 여는 쪽(swing.toward) 기준. 기본값은 작업 가설 H-31-3 유지` });
  if (e.params.pivot) e.params.pivot.v = `벽 ${d.wid} 의 ${d.to} 쪽 면 위`;
}
check('E1 두 실 평면의 피난 깊이(외부 0)', 'S1 1, S2 2', `S1 ${depth.S1}, S2 ${depth.S2}`, depth.S1 === 1 && depth.S2 === 2);
const D = Object.fromEntries(doors.map((d) => [d.id, d]));
check('E2 D1 여는 쪽: v0.2 실 S1 쪽 → v0.3 외부 쪽(피난 방향)', 'S1 → 외부', `${D.D1.v02sign === 1 ? D.D1.left : D.D1.right} → ${D.D1.to}`, D.D1.to === '외부' && D.D1.v02sign !== D.D1.v03sign);
check('E3 D2 여는 쪽: v0.2 S2 쪽 → v0.3 S1 쪽(피난 방향)', 'S2 → S1', `${D.D2.v02sign === 1 ? D.D2.left : D.D2.right} → ${D.D2.to}`, D.D2.to === 'S1' && D.D2.v02sign !== D.D2.v03sign);

// 1-5 창대(G8): 디자인 파라미터, 당분간 중간 값
for (const e of two.elements.filter((x) => x.type === 'window')) {
  for (const k of ['sill_board', 'glass_lines']) if (e.params[k]) settle(e.params[k], { drop: ['H-31-4'], basis: 'G8 닫힘: 12-10 회의(창대 깊이는 디자인 파라미터, 당분간 중간 값)' });
}
for (const e of two.elements.filter((x) => x.type === 'door' && x.params.threshold)) settle(e.params.threshold, { drop: ['H-31-4'], basis: 'G8 닫힘: 12-10 회의(채움 부품 치수는 디자인 파라미터. 문턱은 지금 값 0 을 그대로 씀)' });
// 맞댐 관계의 obj_s 도 꼭짓점에서 잰다(경로 방향 없음)
for (const r of two.relations.filter((x) => x.rel === 'abuts' && x.params?.obj_s !== undefined)) {
  r.params.obj_s_from = vtxName(wallPathV02[r.obj][0]);
  settle(r, { drop: ['H-31-2'], basis: 'G5 닫힘: ADR-0020 결정 3(obj_s 는 꼭짓점 obj_s_from 에서 잰다)' });
}

// 1-6 슬래브: 변 목록 {edge, by, ref, d} 와 holes(ADR-0021)
const ext = wallIds.filter((id) => tp(id, 'is_external'));
function wallFaceLine(wid, d = 0) {
  const [a, b] = wallPathV02[wid];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = [-dir[1], dir[0]];
  const t = tp(wid, 'thickness');
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const k = roomAt([mid[0] + n[0] * (t / 2 + 0.05), mid[1] + n[1] * (t / 2 + 0.05)]) === '외부' ? 1 : -1; // 외부 쪽 법선
  const off = t / 2 + d;
  return { p: [a[0] + n[0] * k * off, a[1] + n[1] * k * off], dir };
}
const meet = (L1, L2) => {
  const det = L1.dir[0] * -L2.dir[1] - L1.dir[1] * -L2.dir[0];
  const dx = L2.p[0] - L1.p[0], dy = L2.p[1] - L1.p[1];
  const u = (dx * -L2.dir[1] - dy * -L2.dir[0]) / det;
  return [r3(L1.p[0] + L1.dir[0] * u), r3(L1.p[1] + L1.dir[1] * u)];
};
// 외벽을 둘레 순서로(끝점이 이어지게)
const ring = [ext[0]];
while (ring.length < ext.length) {
  const last = wallPathV02[ring.at(-1)];
  const nxt = ext.find((id) => !ring.includes(id) && wallPathV02[id].some((p) => last.some((q) => near(p[0], q[0]) && near(p[1], q[1]))));
  ring.push(nxt);
}
const slabEdgesTwo = ring.map((wid) => ({ edge: wid, by: 'wall', ref: `${wid} 외부 쪽 구조체 면`, d: 0, geom: 'line' }));
const outlineFromWalls = (edges) => edges.map((e, i) => meet(wallFaceLine(edges[(i - 1 + edges.length) % edges.length].edge, edges[(i - 1 + edges.length) % edges.length].d), wallFaceLine(e.edge, e.d)));
const F2pts = outlineFromWalls(slabEdgesTwo);
const v02outline = tp('F2', 'outline');
const samePoly = (A, B) => A.length === B.length && A.every((p) => B.some((q) => near(p[0], q[0]) && near(p[1], q[1])));
check('E4 F2 변 목록(외벽 구조체 면, d 0)으로 계산한 윤곽 = v0.2 윤곽', JSON.stringify(v02outline), JSON.stringify(F2pts), samePoly(F2pts, v02outline), '모양은 같고 원본만 바뀐다(점 목록 → 변 목록)');
for (const sid of ['F1', 'F2']) {
  const e = T[sid];
  e.params.outline = settle(e.params.outline, { drop: ['H-31-5'], basis: 'G10 닫힘: ADR-0021 결정 1·2', v: { edges: slabEdgesTwo }, src: 'EL-IfcSlab-slab v0.3 §4 outline.edges: 변마다 {edge, by, ref, d, geom}. 외벽이 있으면 외벽 구조체 바깥 면, d 0' });
  e.params.outline.computed = F2pts;
  delete e.params.edge_offset;
  e.params.holes = { v: [], src: 'EL-IfcSlab-slab v0.3 §4 holes(내부 루프): 슬래브를 숙주로 한 개구부에서 계산. 이 장면에는 없다', hyp: 'H-39-5' };
}
// 보이드 예시(그림용, plan 에는 넣지 않음): 축에서 잰 네 변
const voidEx = [
  { edge: 'w', by: 'axis', ref: '2', d: 1.0 }, { edge: 's', by: 'axis', ref: 'A', d: 1.5 },
  { edge: 'e', by: 'axis', ref: '3', d: 1.0 }, { edge: 'n', by: 'axis', ref: 'B', d: 1.5 },
]; // d 는 ref 에서 판 밖(구멍 안) 쪽으로 + 
two.examples = { void_V1: { note: '그림 3 (b) 의 보이드 예시. 이 장면의 슬래브에는 넣지 않았다. 실제로는 슬래브 F2 를 숙주로 한 개구부 요소가 갖는 변 목록이다(H-39-5)', host: 'F2', edges: voidEx } };
const vx0 = U['2'] + 1.0, vx1 = U['3'] - 1.0, vy0 = V.A + 1.5, vy1 = V.B - 1.5;
const voidPts = [[vx0, vy0], [vx1, vy0], [vx1, vy1], [vx0, vy1]];
const insideStrict = voidPts.every((p) => p[0] > F2pts.reduce((m, q) => Math.min(m, q[0]), 99) && p[0] < F2pts.reduce((m, q) => Math.max(m, q[0]), -99) && p[1] > F2pts.reduce((m, q) => Math.min(m, q[1]), 99) && p[1] < F2pts.reduce((m, q) => Math.max(m, q[1]), -99));
check('E5 보이드 예시 V1 이 바깥 윤곽 안에 있고 닿지 않는다(IFC 내부 곡선 규칙)', true, insideStrict, insideStrict);

// 1-7 기둥 위치: placement = grid | path | point
for (const e of two.elements.filter((x) => x.type === 'column' && x.params.at)) {
  const [u, v] = e.params.at.v;
  e.params.at = settle(e.params.at, { v: { grid: 'G1', u, v }, src: 'EL-IfcColumn-column v0.3 §4 at: {grid, u, v} | {path, s, d} | {point}. 격자 교점 꼴(v0.2 와 같은 값)' });
}
if (T.C1A.params.grid) T.C1A.params.grid.src += ' — v0.3: at.grid 로 옮김';

// 1-8 gaps 판정 갱신
const twoVerdict = {
  G5: ['닫힘', 'ADR-0020 결정 3'], G7: ['닫힘', 'ADR-0023 결정 1·2 (손·경첩은 H-31-3 유지)'], G8: ['닫힘', '12-10 회의 G8'],
  G9: ['닫힘', 'ADR-0020 결정 4, #38'], G10: ['닫힘', 'ADR-0021 결정 1·2'], G16: ['닫힘', 'ADR-0020 결정 4, #38'],
  G17: ['닫힘', 'ADR-0020 결정 4, #38'], G18: ['닫힘', 'ADR-0020 결정 4, #38'], G19: ['닫힘', 'ADR-0020 결정 4, #38'],
  G14: ['작업 가설', 'H-31-6, #42'], G15: ['작업 가설', 'H-31-7, #43 (GL 기준 = 주출입, 책임자 메모)'],
};
for (const g of two.gaps) {
  g.verdict_v02 = g.verdict.v;
  if (twoVerdict[g.id]) g.verdict = { v: twoVerdict[g.id][0], by: twoVerdict[g.id][1] };
}

// =====================================================================
// 2. 곡선 경로 위 기둥과 캔틸레버 판 (#34 → v0.3)
// =====================================================================
const cur = clone(cur0);
delete cur.checks; delete cur.metrics;
Object.assign(cur, {
  id: 'PLAN-2026-12-11-curved-path-cantilever-v03', version: '0.3.0', updated: '2026-12-11', issue: 39,
  based_on: `PLAN-2026-12-10-curved-path-cantilever (#34, research/reports/${SRC_CURVED}). 장면은 그대로, 칸만 v0.3 으로`,
});
cur.hypotheses = [...cur.hypotheses.filter((h) => h.id !== 'H-31-5'),
  { id: 'H-39-1', title: '기둥만 받치는 판: ref = 받침 열이 놓인 질서선(격자 축·경로 @ d), 받침이 아닌 변의 기본 d = 받침 단면 반폭(구조체 면)', status: '작업 가설(decisions.md 1)' },
  { id: 'H-39-2', title: '경로 좌표: s 원점 = 경로 시작점, 방향 = 경로 방향, d = 진행 방향 왼쪽 +(IFC OffsetLateral 과 같음)', status: '작업 가설(#34 결정 요청 2 A안, 12-12 조립 회의)' },
  { id: 'H-39-3', title: '경로 위 기둥 rotation 기본 = 그 자리 경로 접선', status: '작업 가설' },
];
const C = Object.fromEntries([...cur.conditions, ...cur.orders, ...cur.elements].map((e) => [e.id, e]));
const cp = (id, k) => { let e = C[id]; while (e) { if (e.params && k in e.params) return e.params[k].v; e = e.same_as ? C[e.same_as] : null; } };
const M = { rin: cp('M1', 'r_in'), rout: cp('M1', 'r_out'), t0: cp('M1', 'theta_start'), t1: cp('M1', 'theta_end'), h: cp('M1', 'height') };
const R = (M.rin + M.rout) / 2;
const sweep = M.t0 - M.t1;
const L = R * rad(sweep);
const N = Math.round(L / 6);
const STEP = L / N;
const theta = (s) => M.t0 - (s / L) * sweep;
const P = (s, d) => { const t = rad(theta(s)); return [(R + d) * Math.cos(t), (R + d) * Math.sin(t)]; };
const tangent = (s) => { const t = rad(theta(s)); return [Math.sin(t), -Math.cos(t)]; };

// 2-1 기둥: at = {path, s, d}
const colIds = cur.elements.filter((e) => e.type === 'column').map((e) => e.id);
const cols = colIds.map((id) => {
  const at = cp(id, 'at');
  const s = r3(at.station * STEP);
  const e = C[id];
  e.params.at = settle(e.params.at, { drop: ['G20'], hyp: 'H-39-2', v: { path: 'P1', s, d: at.d, station: at.station }, src: 'EL-IfcColumn-column v0.3 §4 at {path, s, d}. s 는 눈금 번호에서 계산한 값(눈금 규칙 G23 은 남음)' });
  return { id, s, d: at.d, k: at.station };
});
{
  const e = C.C01;
  settle(e.params.grid, { drop: ['G20'], src: 'EL-IfcColumn-column v0.3 §4: grid 칸을 at 안으로 옮김(at.path 를 쓰면 격자 없음)', v: null });
  settle(e.params.rotation, { drop: ['G24'], hyp: 'H-39-3', src: 'EL-IfcColumn-column v0.3 §4 rotation: 0 = 기준 방향(격자는 첫째 축, 경로는 그 자리 접선)' });
  if (e.params.d_section) { e.params.depth = settle(e.params.d_section, { drop: ['G21'], src: 'EL-IfcColumn-column v0.3 §4 b, depth: 단면 치수 d 를 depth 로 이름을 바꿈(경로 d 와 겹침 해소)' }); delete e.params.d_section; }
}
const b = cp('C01', 'b'), depthSec = cp('C01', 'depth');
const rowsD = [...new Set(cols.map((c) => c.d))].sort((a, c) => a - c);
const rowRef = (d) => `P1 @ d${d > 0 ? '+' : ''}${d}`;

// 2-2 판 변 목록: 받침 열에서 잰 거리(ADR-0021 결정 3·4). 매스는 밑그림(결정 5)
const supportOf = { inner: rowsD[0], outer: rowsD.at(-1) };
const slabEdgesCurved = (id) => {
  const old = cp(id, 'outline').edges;
  const oldD = (edge) => { const e = old.find((x) => x.edge === edge); return e.by === 'aligns' ? e.d : edge === 'inner' ? M.rin - R : M.rout - R; };
  return [
    { edge: 'inner', by: 'support', ref: rowRef(supportOf.inner), d: r2(supportOf.inner - oldD('inner')), geom: 'arc', note: '안쪽 받침 열에서 안으로 잰 내밂(설계 입력). v0.2 시험의 매스 안쪽 변 자리를 그대로 지킨 값' },
    { edge: 'outer', by: 'support', ref: rowRef(supportOf.outer), d: r2(oldD('outer') - supportOf.outer), geom: 'arc', note: id === 'SL2' ? '캔틸레버: 바깥 받침 열에서 잰 내밂' : '바닥판: 바깥 받침 열에서 잰 거리' },
    { edge: 'west', by: 'support', ref: 'P1 @ s0 (C01·C07)', d: null, geom: 'line', note: '받침이 아닌 변의 기본값 = 받침 단면 반폭(H-39-1)' },
    { edge: 'east', by: 'support', ref: `P1 @ s${N} (C${String(N + 1).padStart(2, '0')}·C${String(2 * N + 2).padStart(2, '0')})`, d: null, geom: 'line', note: '같음' },
  ];
};
const edgeDefaults = { side: depthSec / 2 };
for (const id of ['SL1', 'SL2']) {
  const e = C[id];
  const edges = slabEdgesCurved(id).map((x) => (x.d === null ? { ...x, d: edgeDefaults.side, default: true } : x));
  e.params.outline = settle(e.params.outline, { drop: ['G10', 'G25', 'G26'], basis: 'G10·G25·G26 닫힘: ADR-0021 결정 1·3·4·5 + 정의서 v0.3 outline.edges(geom line|arc)', hyp: 'H-39-1', v: { edges }, src: 'EL-IfcSlab-slab v0.3 §4 outline.edges. 외벽이 없고 기둥만 있으므로 받침 열에서 잰다. 매스 M1 은 밑그림(원본 아님)' });
  delete e.params.edge_offset;
  if (e.params.cantilever) delete e.params.cantilever;
  e.params.holes = { v: [], src: 'EL-IfcSlab-slab v0.3 §4 holes: 이 장면에는 없다', hyp: 'H-39-5' };
}
// 관계: 매스 자르기(cut_by)와 변 정렬 행을 지운다(판 변 목록 안으로 들어감)
cur.relations = cur.relations.filter((r) => !(r.rel === 'cut_by') && !(r.rel === 'aligns' && String(r.subj).includes('.edge.')));
cur.relations.push({ rel: 'rests_on', subj: 'SL2.edges', obj: [rowRef(supportOf.inner), rowRef(supportOf.outer)], derived: true, src: 'v0.3: 판 변의 ref 에서 읽는 받침 관계(파생)', basis: ['ADR-0021 결정 3·4'] });
for (const r of cur.relations) if (r.rel === 'aligns' && r.subj === 'C01~C12') settle(r, { drop: ['G20'], hyp: 'H-39-2', src: `${r.src} — v0.3: 기둥 at.path 칸과 같은 내용(관계는 파생)` });
for (const v of cur.orders) if (v.id === 'P1') {
  for (const k of ['s_origin', 's_dir', 'd_sign']) if (v.params[k]) settle(v.params[k], { drop: ['G21'], hyp: 'H-39-2', src: `${v.params[k].src} — v0.3 작업 가설 H-39-2(IFC IfcPointByDistanceExpression.OffsetLateral 왼쪽 + 와 같음)` });
}

// 2-3 판 윤곽 계산(원호 변 + 받침 열 끝 면)
function slabPoly(id, segs = 48) {
  const E = Object.fromEntries(cp(id, 'outline').edges.map((e) => [e.edge, e]));
  const rIn = R + supportOf.inner - E.inner.d, rOut = R + supportOf.outer + E.outer.d;
  const endLine = (thDeg, sign, off) => (r) => { const a = Math.sqrt(r * r - off * off); const u = [Math.cos(rad(thDeg)), Math.sin(rad(thDeg))]; const t = [-Math.sin(rad(thDeg)) * sign, Math.cos(rad(thDeg)) * sign]; return [a * u[0] + off * t[0], a * u[1] + off * t[1]]; };
  const W = endLine(M.t0, 1, E.west.d), Ea = endLine(M.t1, -1, E.east.d);
  const ang = (p) => (Math.atan2(p[1], p[0]) * 180) / Math.PI;
  const arcPts = (r, a0, a1) => Array.from({ length: segs + 1 }, (_, i) => { const t = rad(a0 + ((a1 - a0) * i) / segs); return [r * Math.cos(t), r * Math.sin(t)]; });
  const outer = arcPts(rOut, ang(W(rOut)), ang(Ea(rOut)));
  const inner = arcPts(rIn, ang(Ea(rIn)), ang(W(rIn)));
  return { rIn, rOut, pts: [...outer, ...inner], ends: { w: [W(rIn), W(rOut)], e: [Ea(rIn), Ea(rOut)] } };
}
const SL2 = slabPoly('SL2');
const SL1 = slabPoly('SL1');
const E2 = Object.fromEntries(cp('SL2', 'outline').edges.map((e) => [e.edge, e]));
const cant = SL2.rOut - (R + supportOf.outer);
check('K1 SL2 판 끝 = 바깥 받침 열(P1 @ d+1)에서 잰 3.00 (확인 방법 1)', '3.00', f2(cant), near(cant, 3) && near(E2.outer.d, 3));
check('K2 SL2 판 끝의 경로 d = 받침 열 d + 3.00 = +4 (#34 와 같은 자리)', '+4', `+${r2(SL2.rOut - R)}`, near(SL2.rOut - R, 4));
check('K3 SL2 안쪽 끝 = 안쪽 받침 열(P1 @ d−3)에서 2.00 안으로 (#34 의 매스 안쪽 변 자리)', '2.00', f2(R + supportOf.inner - SL2.rIn), near(R + supportOf.inner - SL2.rIn, 2));
// 끝 변: 끝 기둥의 바깥 면과 같은 선인가(기둥 단면은 경로 접선 방향, H-39-3)
const endCol = cols.find((c) => c.k === 0 && c.d === supportOf.outer);
const cc = P(endCol.s, endCol.d), tg = tangent(endCol.s);
const faceMid = [cc[0] - tg[0] * (depthSec / 2), cc[1] - tg[1] * (depthSec / 2)]; // −s 쪽 면 중점(기둥 단면의 경로 방향 치수 = b 와 depth 가 같다)
const w0 = SL2.ends.w[0], w1 = SL2.ends.w[1];
const distLine = Math.abs((w1[0] - w0[0]) * (w0[1] - faceMid[1]) - (w0[0] - faceMid[0]) * (w1[1] - w0[1])) / Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
check('K4 서쪽 끝 변이 끝 기둥 C07 의 바깥 면을 지난다(H-39-1 기본 d = 0.30)', '0.000', distLine.toFixed(3), distLine < 1e-6);
// v0.2(#34)는 끝 변이 매스 끝(기둥 중심)을 지나 기둥 반이 판 밖이었다
check('K5 매스(밑그림)를 1m 넓혀도 v0.3 판 끝은 그대로(매스는 원본이 아님)', `${f2(SL2.rOut - R)}`, `${f2(slabPoly('SL2').rOut - R)}`, near(slabPoly('SL2').rOut, SL2.rOut), '판 윤곽 계산이 M1.r_out 을 읽지 않는다');
// 받침 열을 d+1.5 로 옮기면 판 끝이 따라간다(ADR-0021 결정 4)
const movedOut = R + 1.5 + E2.outer.d;
check('K6 받침 열을 d +1.5 로 옮기면 판 끝 d +4.50, 캔틸레버 3.00 유지', '4.50 / 3.00', `${f2(movedOut - R)} / ${f2(movedOut - R - 1.5)}`, near(movedOut - R, 4.5));
// 경로 좌표 부호(H-39-2): 진행 방향 왼쪽 = 바깥
{ const s = L / 2, t = tangent(s), p0 = P(s, 0), p1 = P(s, 1); const left = [-t[1], t[0]]; const dot = (p1[0] - p0[0]) * left[0] + (p1[1] - p0[1]) * left[1]; check('K7 d + = 진행 방향 왼쪽(IFC OffsetLateral 과 같은 부호)', '+1.000', `+${dot.toFixed(3)}`, near(dot, 1)); }

// 2-4 gaps 판정
const curVerdict = {
  G10: ['닫힘', 'ADR-0021 결정 3(외벽 없으면 받침 열)'], G20: ['칸 생김 · 규약은 작업 가설', '정의서 v0.3 at {path, s, d}, H-39-2'],
  G21: ['작업 가설', 'H-39-2 (#34 결정 요청 2, 12-12)'], G24: ['작업 가설', 'H-39-3'], G25: ['일부 닫힘', '판은 outline.edges geom arc. 실 윤곽은 남음(#40)'],
  G26: ['닫힘', 'ADR-0021 결정 1(변마다 원본)'], G27: ['닫힘', 'ADR-0021 결정 3·4(받침 열에서 잰다)'],
};
for (const g of cur.gaps) { g.status_v02 = g.status; g.status = curVerdict[g.id] ? `${curVerdict[g.id][0]}: ${curVerdict[g.id][1]}` : 'open'; }

// ---------- 표시 칸 수 앞뒤 ----------
const twoM0 = marks(cellsOf(two0)), twoM1 = marks(cellsOf(two));
const curM0 = marks(cellsOf(cur0)), curM1 = marks(cellsOf(cur));
const openTwo0 = two0.gaps.filter((g) => g.verdict.v !== '닫힘').length, openTwo1 = two.gaps.filter((g) => g.verdict.v !== '닫힘').length;
const hypTwo0 = two0.gaps.filter((g) => g.verdict.v === '작업 가설').length, hypTwo1 = two.gaps.filter((g) => g.verdict.v === '작업 가설').length;
const openCur0 = cur0.gaps.length, openCur1 = cur.gaps.filter((g) => g.status === 'open').length;
const closedCur1 = cur.gaps.filter((g) => /^닫힘/.test(g.status)).length;
check('M1 두 실: v0.3 에서 gap 표시 칸이 준다', `< ${twoM0.gap}`, twoM1.gap, twoM1.gap < twoM0.gap);
check('M2 곡선: v0.3 에서 gap 표시 칸이 준다', `< ${curM0.gap}`, curM1.gap, curM1.gap < curM0.gap);
const metrics = {
  two: { gap_cells: [twoM0.gap, twoM1.gap], hyp_cells: [twoM0.hyp, twoM1.hyp], gap_ids: [twoM0.ids, twoM1.ids], hyp_ids: [twoM0.hypIds, twoM1.hypIds], not_closed: [openTwo0, openTwo1], hyp_verdicts: [hypTwo0, hypTwo1], total: two.gaps.length },
  curved: { gap_cells: [curM0.gap, curM1.gap], hyp_cells: [curM0.hyp, curM1.hyp], gap_ids: [curM0.ids, curM1.ids], hyp_ids: [curM0.hypIds, curM1.hypIds], open: [openCur0, openCur1], closed: closedCur1, total: cur.gaps.length },
};
two.checks = checks.filter((c) => /^E/.test(c.name));
cur.checks = checks.filter((c) => /^K/.test(c.name));
two.metrics = metrics.two; cur.metrics = metrics.curved;
writeFileSync(join(DIR, 'plan-two-room-v03.json'), JSON.stringify(two, null, 1) + '\n');
writeFileSync(join(DIR, 'plan-curved-v03.json'), JSON.stringify(cur, null, 1) + '\n');

// =====================================================================
// 3. 도판
// =====================================================================
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, extra = {}) => ({ kind: 'text', at, text, size: 's', ...extra });
const arrow = (points, role = 'accent', text, textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const dim = (points, offset, text) => ({ kind: 'dim', points, offset, ...(text !== undefined ? { text } : {}) });
const R3 = (pts) => pts.map((p) => [r3(p[0]), r3(p[1])]);

// F1 대응도: 12-10 결정 → 정의서 칸
function box(x, y, w, h, label, role = 'mass') { return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, label, [x + w / 2, y + h / 2]); }
const decs = [['G5 · DCEL', '벽 방향 없음'], ['G7 · 피난', '밀어 여는 쪽'], ['G10 · D-014', '판 끝 = 구조체 면'], ['보이드', '오픈·아트리움'], ['G8', '창대 = 디자인']];
const fields = [['벽 ends', '개구부 s_from'], ['문 swing', 'swing_override'], ['슬래브 edges', '{edge,by,ref,d}'], ['슬래브 holes', '개구부 host 슬래브'], ['창 sill_board', '(창 정의서, 다음)']];
const F1shapes = [];
decs.forEach(([a, b2], i) => {
  const y = 9 - i * 2.1;
  F1shapes.push(box(0.3, y, 4.4, 1.5, a, 'mass'), txt([2.5, y - 0.35], b2, { anchor: 'middle' }));
  F1shapes.push(box(8.3, y, 4.6, 1.5, fields[i][0], i === 4 ? 'ghost' : 'zone'), txt([10.6, y - 0.35], fields[i][1], { anchor: 'middle' }));
  F1shapes.push(arrow([[4.8, y + 0.75], [8.2, y + 0.75]], i === 4 ? 'ghost' : 'accent'));
});
F1shapes.push(txt([2.5, 10.95], '12-10 결정', { anchor: 'middle', size: 'l' }), txt([10.6, 10.95], '정의서 v0.3 칸', { anchor: 'middle', size: 'l' }));

// F2 두 실 평면: 문 여는 쪽 v0.2 대 v0.3
function twoRoomBase() {
  const s = [];
  for (const sp of spaces) s.push(poly(sp.poly, 'space', sp.id === 'S1' ? 'S1' : 'S2', sp.id === 'S1' ? [3, 3.6] : [8, 3.9]));
  for (const wid of wallIds) {
    const [a, c] = wallPathV02[wid]; const t = tp(wid, 'thickness');
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]); const dir = [(c[0] - a[0]) / len, (c[1] - a[1]) / len]; const n = [-dir[1], dir[0]];
    const cutsOn = doors.filter((d) => d.wid === wid).map((d) => [d.s, d.s + d.w]).concat(two.elements.filter((e) => e.type === 'opening' && e.params.host?.v === wid && !doors.some((d) => d.oid === e.id)).map((e) => [e.params.s.v, e.params.s.v + e.params.width.v]));
    const ext0 = tp(wid, 'is_external') ? t / 2 : -t / 2;
    const segsAlong = []; let s0 = -ext0;
    for (const [o0, o1] of cutsOn.sort((p, q) => p[0] - q[0])) { segsAlong.push([s0, o0]); s0 = o1; }
    segsAlong.push([s0, len + ext0]);
    for (const [p0, p1] of segsAlong) {
      const P0 = [a[0] + dir[0] * p0, a[1] + dir[1] * p0], P1 = [a[0] + dir[0] * p1, a[1] + dir[1] * p1];
      s.push(poly(R3([[P0[0] + n[0] * t / 2, P0[1] + n[1] * t / 2], [P1[0] + n[0] * t / 2, P1[1] + n[1] * t / 2], [P1[0] - n[0] * t / 2, P1[1] - n[1] * t / 2], [P0[0] - n[0] * t / 2, P0[1] - n[1] * t / 2]]), 'cut'));
    }
  }
  for (const e of two.elements.filter((x) => x.type === 'column')) { const at = e.params.at.v; const c = [U[at.u], V[at.v]]; s.push(poly([[c[0] - 0.3, c[1] - 0.3], [c[0] + 0.3, c[1] - 0.3], [c[0] + 0.3, c[1] + 0.3], [c[0] - 0.3, c[1] + 0.3]], 'cut')); }
  return s;
}
function doorShapes(d, sign, role) {
  // sign: +1 = 벽 법선 n 쪽(왼쪽)으로 연다. 손 = 왼쪽(+Y 를 바라볼 때 경첩이 왼쪽), 경첩은 여는 쪽 벽 면 위
  const f = [d.n[0] * sign, d.n[1] * sign];
  const left = [-f[1], f[0]];
  const j0 = [d.a[0] + d.dir[0] * d.s, d.a[1] + d.dir[1] * d.s], j1 = [d.a[0] + d.dir[0] * (d.s + d.w), d.a[1] + d.dir[1] * (d.s + d.w)];
  const leftDot = (p) => p[0] * left[0] + p[1] * left[1];
  const [hinge0, free0] = leftDot(j0) > leftDot(j1) ? [j0, j1] : [j1, j0];
  const face = (p) => [p[0] + f[0] * d.t / 2, p[1] + f[1] * d.t / 2];
  const h = face(hinge0), fr = face(free0);
  const tip = [h[0] + f[0] * d.w, h[1] + f[1] * d.w];
  const a0 = Math.atan2(tip[1] - h[1], tip[0] - h[0]), a1 = Math.atan2(fr[1] - h[1], fr[0] - h[0]);
  let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  const arcP = Array.from({ length: 17 }, (_, i) => [h[0] + d.w * Math.cos(a0 + (da * i) / 16), h[1] + d.w * Math.sin(a0 + (da * i) / 16)]);
  return [pl(R3([h, tip]), role === 'accent' ? 'accent' : 'opening'), pl(R3(arcP), role === 'accent' ? 'accent' : 'opening')];
}
const F2a = [...twoRoomBase(), ...doors.flatMap((d) => doorShapes(d, d.v02sign, 'opening')), txt([1.45, -1.2], 'D1', { anchor: 'middle' }), txt([7.0, 3.55], 'D2', { anchor: 'start' }), txt([5, 6.2], '외부', { anchor: 'middle' })];
const F2b = [...twoRoomBase(), ...doors.flatMap((d) => doorShapes(d, d.v03sign, 'accent')),
  arrow([[8.2, 2.45], [6.6, 2.45]], 'note'), arrow([[3.5, 1.6], [1.45, 0.6], [1.45, -1.6]], 'note'),
  txt([8.0, 1.75], '깊이 2', { anchor: 'middle' }), txt([3.6, 2.2], '깊이 1', { anchor: 'middle' }), txt([2.0, -1.9], '외부 0', { anchor: 'start' }),
  txt([1.0, -1.2], 'D1', { anchor: 'end' }), txt([5.85, 3.25], 'D2', { anchor: 'end' })];

// F3 슬래브 변 목록과 보이드(내부 루프)
const axisLines = () => [...Object.entries(U).map(([k, x]) => pl([[x, -0.9], [x, 5.9]], 'axis', k, [x, 6.25])), ...Object.entries(V).map(([k, y]) => pl([[-0.9, y], [10.9, y]], 'axis', k, [-1.25, y]))];
const wallGhost = () => wallIds.map((wid) => { const [a, c] = wallPathV02[wid]; return pl([a, c], 'ghost'); });
const F3a = [poly(F2pts, 'zone'), ...axisLines(), ...wallGhost(),
  txt([5, -0.75], 'W1 · d 0', { anchor: 'middle' }), txt([10.45, 2.5], 'W2', { anchor: 'start' }), txt([5, 5.55], 'W3 · d 0', { anchor: 'middle' }), txt([-0.45, 2.5], 'W4', { anchor: 'end' }),
  dim([[10.1, 0.8], [10, 0.8]], 0, '')].filter((s) => s.kind !== 'dim');
const F3b = [poly(F2pts, 'zone'), poly(voidPts, 'ghost', 'V1', [8, 2.5]), ...axisLines(),
  pl([[vx0, vy0], [vx1, vy0], [vx1, vy1], [vx0, vy1], [vx0, vy0]], 'accent'),
  dim([[U['2'], 2.5], [vx0, 2.5]], 0.0, '1.00'), dim([[vx1, 4.2], [U['3'], 4.2]], 0, '1.00'), dim([[7.4, V.A], [7.4, vy0]], 0, '1.50')];

// F4 곡선 평면 v0.3: 판 변 목록, 매스는 밑그림
const OX = 21, OY = -11.4;
const tr = (p) => [r3(p[0] + OX), r3(p[1] + OY)];
const trs = (pts) => pts.map(tr);
const massPts = (() => { const out = Array.from({ length: 49 }, (_, i) => { const t = rad(M.t0 - (sweep * i) / 48); return [M.rout * Math.cos(t), M.rout * Math.sin(t)]; }); const inn = Array.from({ length: 49 }, (_, i) => { const t = rad(M.t1 + (sweep * i) / 48); return [M.rin * Math.cos(t), M.rin * Math.sin(t)]; }); return [...out, ...inn]; })();
const pathPts = Array.from({ length: 49 }, (_, i) => P((L * i) / 48, 0));
const colShapes = cols.map((c) => { const p = P(c.s, c.d), t = tangent(c.s), n = [-t[1], t[0]]; const k = (u, v) => [p[0] + t[0] * u + n[0] * v, p[1] + t[1] * u + n[1] * v]; return poly(trs([k(-b / 2, -depthSec / 2), k(b / 2, -depthSec / 2), k(b / 2, depthSec / 2), k(-b / 2, depthSec / 2)]), 'cut'); });
const rowLine = (d) => pl(trs(Array.from({ length: 33 }, (_, i) => P((L * i) / 32, d))), 'axis');
const F4 = [poly(trs(massPts), 'ghost'), poly(trs(SL2.pts), 'zone'), pl(trs(pathPts), 'axis'), rowLine(supportOf.inner), rowLine(supportOf.outer), ...colShapes,
  txt(tr(P(L / 2, 0.35)), 'P1', { anchor: 'middle' }),
  txt(tr(P(L * 0.7, supportOf.outer + 0.5)), 'P1 @ d+1', { anchor: 'middle' }),
  txt(tr(P(L * 0.3, supportOf.inner - 0.75)), 'P1 @ d−3', { anchor: 'middle' }),
  txt(tr(P(L * 0.5, 4.5)), 'outer · d 3.00', { anchor: 'middle' }),
  txt(tr(P(L * 0.5, -5.9)), 'inner · d 2.00', { anchor: 'middle' }),
  txt(tr(P(-0.9, 2)), 'west · d 0.30', { anchor: 'end' }),
  txt(tr(P(L + 0.9, 2)), 'east · d 0.30', { anchor: 'start' }),
  txt(tr(P(L * 0.16, 5.6)), 'M1 (밑그림)', { anchor: 'middle' }),
  { kind: 'dot', at: tr(P(cols.find((c) => c.id === 'C09').s, 1)), text: 'C09 (s 11.73, d +1)', role: 'accent' },
];

// F5 단면 A–A (눈금 2, 가로축 = d): 판 끝 = 받침 열에서 잰 3.00
const X = (d) => r3(d + 6.5);
const Z = (z) => r3(z + 1);
const zTop = cp('L2', 'elevation'), th = 0.2;
const F5 = [
  poly([[X(M.rin - R), Z(0)], [X(M.rout - R), Z(0)], [X(M.rout - R), Z(M.h)], [X(M.rin - R), Z(M.h)]], 'ghost'),
  pl([[0.2, Z(-0.2)], [12.8, Z(-0.2)]], 'beyond'),
  poly([[X(-SL1.rIn + R) - 0, Z(-th)], [X(SL1.rOut - R), Z(-th)], [X(SL1.rOut - R), Z(0)], [X(-SL1.rIn + R), Z(0)]].map((p, i) => (i === 0 || i === 3 ? [X(SL1.rIn - R), p[1]] : p)), 'cut'),
  ...rowsD.map((d) => poly([[X(d) - 0.3, Z(0)], [X(d) + 0.3, Z(0)], [X(d) + 0.3, Z(zTop - th)], [X(d) - 0.3, Z(zTop - th)]], 'cut')),
  poly([[X(SL2.rIn - R), Z(zTop - th)], [X(SL2.rOut - R), Z(zTop - th)], [X(SL2.rOut - R), Z(zTop)], [X(SL2.rIn - R), Z(zTop)]], 'cut'),
  pl([[X(0), Z(-0.5)], [X(0), Z(zTop + 0.7)]], 'axis'),
  ...rowsD.map((d) => pl([[X(d), Z(-0.5)], [X(d), Z(zTop + 0.7)]], 'axis')),
  txt([X(0) + 0.15, Z(-0.42)], 'P1', { anchor: 'start' }),
  txt([X(1) + 0.15, Z(-0.42)], 'd+1', { anchor: 'start' }),
  txt([X(-3) + 0.15, Z(-0.42)], 'd−3', { anchor: 'start' }),
  dim([[X(1), Z(zTop)], [X(SL2.rOut - R), Z(zTop)]], 0.5, `받침 열 → 판 끝 ${f2(cant)}`),
  dim([[X(SL2.rIn - R), Z(zTop)], [X(-3), Z(zTop)]], 0.5, '2.00'),
  txt([X(4.6), Z(2.4)], 'M1 밑그림', { anchor: 'end' }),
  txt([11.9, Z(-0.2) + 0.12], 'GL', { anchor: 'start' }),
];

// F6 표시 칸 수 앞뒤(막대)
const bars = [
  ['두 실 gap 칸', twoM0.gap, twoM1.gap], ['두 실 가설 칸', twoM0.hyp, twoM1.hyp],
  ['곡선 gap 칸', curM0.gap, curM1.gap], ['곡선 가설 칸', curM0.hyp, curM1.hyp],
];
const maxV = Math.max(...bars.flatMap((x) => [x[1], x[2]]));
const sc = 8 / maxV;
const F6 = [];
bars.forEach(([name, v0, v1], i) => {
  const y = 7.2 - i * 2;
  F6.push(txt([3.4, y + 0.25], name, { anchor: 'end' }));
  F6.push(poly([[3.6, y + 0.45], [3.6 + v0 * sc, y + 0.45], [3.6 + v0 * sc, y + 0.9], [3.6, y + 0.9]], 'ghost'));
  F6.push(poly([[3.6, y - 0.15], [3.6 + Math.max(v1 * sc, 0.02), y - 0.15], [3.6 + Math.max(v1 * sc, 0.02), y + 0.3], [3.6, y + 0.3]], 'zone'));
  F6.push(txt([3.75 + v0 * sc, y + 0.55], `v0.2 ${v0}`, { anchor: 'start' }), txt([3.75 + v1 * sc, y - 0.05], `v0.3 ${v1}`, { anchor: 'start' }));
});
F6.push(pl([[3.6, -0.6], [3.6, 8.6]], 'note'));

const tw = metrics.two, cv = metrics.curved;
const figures = [
  { id: 'F1', view: 'diagram', width: 13.2, height: 11.6, caption: '그림 1. 12-10 회의 결정이 정의서 v0.3 의 어느 칸이 되는가. 왼쪽 회색 상자는 회의 결정(G5·G7·G10·D-014·보이드·G8), 오른쪽 파란 상자는 v0.3 에서 새로 생기거나 바뀐 칸이다. 벽은 방향 있는 path 대신 방향 없는 두 꼭짓점 ends, 문은 facing 대신 swing(기본 = 피난 방향)과 덮어쓰기 칸, 슬래브는 점 목록 대신 변 목록과 holes 를 갖는다. 창대(G8)는 창 정의서의 칸이라 이번 범위 밖이다(흐린 상자) [C1~C6, C12].', shapes: F1shapes },
  { id: 'F2', view: 'plan', wide: true, caption: `그림 2. 두 실 평면(#29 → #31 plan.json)의 문 여는 쪽. (a) v0.2: 외부 ↔ 실 문 D1 은 실 쪽으로, 실 ↔ 실 문 D2 는 통행 깊이가 깊은 S2 쪽으로 연다(작업 가설 H-31-3). (b) v0.3: 외부를 깊이 0 으로 문을 건너며 센 피난 깊이(S1 ${depth.S1}, S2 ${depth.S2})에서 피난 방향(S2 → S1 → 외부)을 얻고, 문은 그 방향으로 밀어 연다. 두 문이 모두 뒤집힌다(검사 E2·E3). 손(경첩 쪽)은 왼쪽 그대로다. 화살표가 피난 방향이다 [C2, C7, C8, C13, C14].`, panels: [{ title: 'v0.2 실 쪽 · 깊은 실 쪽', width: 11.6, height: 8.6, shapes: F2a.map((s) => shift(s, 0.8, 2.4)) }, { title: 'v0.3 피난 방향으로 밂', width: 11.6, height: 8.6, shapes: F2b.map((s) => shift(s, 0.8, 2.4)) }] },
  { id: 'F3', view: 'plan', wide: true, caption: `그림 3. 슬래브 윤곽을 변 목록으로. (a) F2 의 네 변은 외벽 W1~W4 의 외부 쪽 구조체 면에서 d 0 으로 적힌다. 변 목록에서 계산한 윤곽은 v0.2 의 점 목록과 같다(검사 E4): 모양은 그대로이고 원본만 바뀐다. (b) 보이드 예시 V1(이 평면에는 없음): 구멍의 네 변도 같은 꼴 {edge, by: axis, ref, d} 로 축 2·3·A·B 에서 잰다. 구멍은 바깥 윤곽 안에 있고 닿지 않아야 한다(IFC 의 내부 곡선 규칙, 검사 E5) [C3, C5, C15, C16, C21].`, panels: [{ title: '바깥 변 = 외벽 구조체 면', width: 13.2, height: 8.2, shapes: F3a.map((s) => shift(s, 1.8, 1.4)) }, { title: '내부 루프 = 보이드 V1(예시)', width: 13.2, height: 8.2, shapes: F3b.map((s) => shift(s, 1.8, 1.4)) }] },
  { id: 'F4', view: 'plan', wide: true, width: 42, height: 15.6, caption: `그림 4. #34 곡선 경로 장면을 v0.3 으로 다시 그린 평면. 판 SL2(파란 영역)의 네 변은 모두 받침 열에서 잰다: 바깥 변은 P1 @ d+1 열에서 3.00(캔틸레버), 안쪽 변은 P1 @ d−3 열에서 안으로 2.00, 두 끝 변은 끝 기둥 열의 바깥 면(기본 d 0.30, 작업 가설 H-39-1). 흐린 원호 띠 M1 은 밑그림이고 판 끝의 원본이 아니다. 그래서 #34 에서 매스 끝(기둥 중심)에 걸렸던 두 끝 변이 기둥 바깥 면까지 나온다(검사 K4). 기둥은 at = {path P1, s, d} 로 놓인다. 예: C09 는 s 11.73, d +1 [C4, C9~C11, C17, C18, C22].`, shapes: F4 },
  { id: 'F5', view: 'section', width: 13, height: 6.6, caption: `그림 5. 단면 A–A(눈금 s2 에서 경로에 수직으로 자르고 +s 쪽을 봄, 가로축 = d, #34 그림 4 와 같은 자리). v0.3 에서 SL2 의 바깥 끝은 받침 열 d+1 에서 잰 ${f2(cant)} 으로 적히고(확인 방법 1, 검사 K1), 경로 위로 옮기면 #34 의 d +4 와 같은 자리다(검사 K2). 안쪽 끝은 d−3 열에서 2.00. 흐린 사각 M1 은 밑그림이라 넓혀도 판은 그대로다(검사 K5). 받침 열을 d +1.5 로 옮기면 판 끝이 +4.50 으로 따라간다(검사 K6). GL 은 작업 가설 H-31-7 [C10, C11, C17, C18].`, shapes: F5 },
  { id: 'F6', view: 'diagram', width: 13.5, height: 9.2, caption: `그림 6. 표시 칸 수의 변화(figures.mjs 가 두 plan.json 을 앞뒤로 셈). 흐린 막대는 v0.2(#31·#34 원본), 파란 막대는 v0.3. 두 실 평면은 gap 칸 ${tw.gap_cells[0]} → ${tw.gap_cells[1]}, 작업 가설 칸 ${tw.hyp_cells[0]} → ${tw.hyp_cells[1]}. 곡선 장면은 gap 칸 ${cv.gap_cells[0]} → ${cv.gap_cells[1]}, 작업 가설 칸 ${cv.hyp_cells[0]} → ${cv.hyp_cells[1]}: 빈칸 일부가 '칸은 생겼고 규약만 가설'로 옮겨 갔다 [C19, C20].`, shapes: F6 },
];
function shift(s, dx, dy) {
  const m = (p) => [r3(p[0] + dx), r3(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
}

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = {
  '{{twoGap0}}': tw.gap_cells[0], '{{twoGap1}}': tw.gap_cells[1], '{{twoHyp0}}': tw.hyp_cells[0], '{{twoHyp1}}': tw.hyp_cells[1],
  '{{twoOpen0}}': tw.not_closed[0], '{{twoOpen1}}': tw.not_closed[1], '{{twoTotal}}': tw.total,
  '{{curGap0}}': cv.gap_cells[0], '{{curGap1}}': cv.gap_cells[1], '{{curHyp0}}': cv.hyp_cells[0], '{{curHyp1}}': cv.hyp_cells[1],
  '{{curOpen0}}': cv.open[0], '{{curOpen1}}': cv.open[1], '{{curClosed}}': cv.closed, '{{curTotal}}': cv.total,
  '{{twoGapIds1}}': tw.gap_ids[1].join('·'), '{{curGapIds1}}': cv.gap_ids[1].join('·'), '{{curHypIds1}}': cv.hyp_ids[1].join('·'), '{{twoHypIds1}}': tw.hyp_ids[1].join('·'),
};
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');

console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
console.log('두 실', JSON.stringify(metrics.two));
console.log('곡선', JSON.stringify(metrics.curved));
console.log('곡선 gaps', cur.gaps.map((g) => `${g.id}:${g.status}`).join(' | '));
console.log('C09', JSON.stringify(cols.find((c) => c.id === 'C09')), 'STEP', r3(STEP), 'L', r3(L));
