#!/usr/bin/env node
// #46 정의서 v0.4: 12-11 회의 결정(ADR-0024~0029 초안)을 정의서 칸으로 옮긴 뒤 세 장면을 다시 쓴다.
//  - 두 실 평면: #39 plan-two-room-v03.json → plan-two-room-v04.json
//  - 곡선 경로 장면(#34): #39 plan-curved-v03.json → plan-curved-v04.json (판 = 오프셋 ∪ 덧붙이기 − 뚫기)
//  - T2 곡선 벽 실(#40): plan.json → plan-t2-v04.json (기준점, 세 점 호, 창 pane)
// 다른 카드 폴더는 읽기만 한다. 엔진이 아니다(0단계, 보고서 도판 파이프라인).
// 표시 칸(gap·작업 가설)을 앞뒤로 세고, 계산을 검사하고, article.json + 도판으로 data.json 을 쓴다.
// 사용법: node research/reports/2026-12-12-definitions-v04/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-12-definitions-v04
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

const SRC_TWO = '2026-12-11-definitions-v03/plan-two-room-v03.json';
const SRC_CUR = '2026-12-11-definitions-v03/plan-curved-v03.json';
const SRC_T2 = '2026-12-11-curved-wall-room/plan.json';
const two0 = load(join(REP, SRC_TWO));
const cur0 = load(join(REP, SRC_CUR));
const t20 = load(join(REP, SRC_T2));

const checks = [];
function check(name, expected, got, pass, note = '') {
  checks.push({ name, expected: String(expected), got: String(got), pass, ...(note ? { note } : {}) });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 표시 칸 세기 (#39 figures.mjs 와 같은 규칙, vertices 도 셈) ----------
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
const cellsOf = (p) => [p.conditions, p.orders, p.vertices, p.elements, p.relations, p.views].filter(Boolean);

// 칸 하나에서 표시를 지우고 근거를 단다. drop: 지울 gap·가설 ID('*' = 모두)
function settle(cell, { drop = [], basis, hyp, src, v, extra } = {}) {
  for (const k of ['gap', 'hyp', 'hypothesis']) {
    if (!(k in cell)) continue;
    const keep = [].concat(cell[k]).filter((x) => drop[0] !== '*' && !drop.includes(x));
    if (keep.length) cell[k] = keep; else delete cell[k];
  }
  if (!cell.gap) delete cell.temp;
  if (basis) cell.basis = [...new Set([...(cell.basis || []), basis])];
  if (hyp) cell.hyp = [...new Set([...[].concat(cell.hyp || []), ...[].concat(hyp)])];
  if (src) cell.src = src;
  if (v !== undefined) cell.v = v;
  if (extra) Object.assign(cell, extra);
  return cell;
}
const H46 = [
  { id: 'H-46-1', title: '판 기본 오프셋 거리', content: '외벽이 있으면 외벽 구조체 바깥 면에서 0(ADR-0021 결정 2). 외벽이 없으면 받침 열(질서선 @ d)에서 받침 단면 반폭(받침 바깥 면). H-39-1 을 오프셋 꼴로 옮긴 것', dr: 'decisions.md 2' },
  { id: 'H-46-2', title: '덧붙이는 영역의 원본 꼴', content: '{id, ref: 받침 열(질서선 @ d) 또는 외벽 면, d: ref 에서 판 밖으로 잰 내밂, span: 기본 = 기본 윤곽의 그 변 전체 | [s0, s1]}. 다각형 꼴은 아직 두지 않음', dr: 'decisions.md 2' },
  { id: 'H-46-3', title: 'GL 의 주출입과 단차', content: 'GL 레벨에 entrance(주출입 문 ID)와 step(FL − GL, m, 입력)을 둔다. GL 높이 = 그 층 FL − step(파생). 주출입이 없으면 대지 원점 높이(ADR-0029 결정 2)', dr: 'decisions.md 3' },
  { id: 'H-46-4', title: '위끝 관통 판정의 자리', content: '관통은 priority 숫자가 아니라 재료군 쌍 규칙으로 판정한다: 수직 steel × 수평 steel(보·데크)이면 관통, 그 밖은 수평 부재가 이긴다. 기둥에 pass_through 덮어쓰기 칸. priority 는 평면 접합 전용', dr: 'decisions.md 1' },
  { id: 'H-46-5', title: '평평한 창(pane flat)의 판 위치', content: '현의 가운데를 벽 축에 맞춘다(#40 임시값). flat 판이 벽 두께를 넘으면 경고(ADR-0025 결정 2)', dr: '(결정 요청 없음, 다음 카드 후보)' },
];

// =====================================================================
// 1. 두 실 평면 v0.3 → v0.4
// =====================================================================
const two = clone(two0);
delete two.checks; delete two.metrics;
Object.assign(two, {
  id: 'PLAN-2026-12-12-two-room-v04', version: '0.4.0', updated: '2026-12-12', issue: 46,
  based_on: `PLAN-2026-12-11-two-room-v03 (#39, research/reports/${SRC_TWO}). 장면은 그대로, 칸만 정의서 v0.4 로`,
});
two.decisions = [...two.decisions,
  { id: 'ADR-0024', title: '실 ID = 기준점으로 face 에 붙임, 바깥 경계가 바뀔 때만 새 ID', status: 'proposed (12-11 회의 결정)' },
  { id: 'ADR-0026', title: '판 = 질서선 오프셋 ∪ 덧붙이는 영역 − 뚫기', status: 'proposed (12-11 회의 결정)' },
  { id: 'ADR-0027', title: '위끝 우선순위 예외(수직 부재가 이기면 관통)', status: 'proposed (12-11 회의 결정)' },
  { id: 'ADR-0028', title: '피난 방향 범위, 동률 문, 단면 문짝 닫힘', status: 'proposed (12-11 회의 결정)' },
  { id: 'ADR-0029', title: '높이 기준 셋: 해발 데이텀, GL(주출입 기준), 법령 지표면', status: 'proposed (12-11 회의 결정)' },
];
const closedTwo = { 'H-31-6': 'ADR-0028 결정 4 로 뒤집힘(단면 문짝 닫힘)', 'H-31-7': 'ADR-0029 결정 2 로 대체(GL = 설계 입력, 주출입 기준)', 'H-39-4': 'ADR-0028 결정 3 으로 대체', 'H-39-5': 'ADR-0026 결정 3 으로 대체(보이드 = 뚫기)' };
two.hypotheses = two.hypotheses.map((h) => (closedTwo[h.id] ? { ...h, status: `닫힘: ${closedTwo[h.id]}` } : h));
two.hypotheses.push(...H46.filter((h) => ['H-46-1', 'H-46-2', 'H-46-3', 'H-46-4'].includes(h.id)));
const T = Object.fromEntries(two.elements.map((e) => [e.id, e]));
const tp = (id, k) => { let e = T[id]; while (e) { if (e.params && k in e.params) return e.params[k].v; e = e.same_as ? T[e.same_as] : null; } };
const U = Object.fromEntries(tp('G1', 'u_axes').map((a) => [a.tag, a.at]));
const V = Object.fromEntries(tp('G1', 'v_axes').map((a) => [a.tag, a.at]));
const vtx = (name) => [U[name[0]], V[name[1]]];
const wallIds = two.elements.filter((e) => e.type === 'wall').map((e) => e.id);
const wallEnds = Object.fromEntries(wallIds.map((id) => [id, tp(id, 'ends').map(vtx)]));

// 1-1 실: 기준점(ADR-0024 결정 1·2), 윤곽은 face 바깥 경계(파생, 결정 4)
const polyArea = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const centroid = (P) => { const A = polyArea(P); let cx = 0, cy = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; const k = p[0] * q[1] - q[0] * p[1]; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; }); return [r3(cx / (6 * A)), r3(cy / (6 * A))]; };
const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const refTwo = {};
for (const e of two.elements.filter((x) => x.type === 'space')) {
  const poly = e.params.outline.v;
  const c = centroid(poly);
  refTwo[e.id] = c;
  e.params.ref_point = { v: { point: c, rule: '무게중심' }, src: 'EL-IfcSpace-space v0.4 §4 ref_point: 기준점이 든 face 에 실 ID 가 붙는다. 기본값 = face 무게중심(face 안이면 그대로)', basis: ['ADR-0024 결정 1·2'] };
  settle(e.params.outline, { basis: 'ADR-0024 결정 4: 실 윤곽 = 기준점이 든 face 의 바깥 경계(축 위, 파생)', extra: { derived: true }, src: 'EL-IfcSpace-space v0.4 §4 outline: 파생(원본 아님). 값은 DCEL face 바깥 경계와 같다' });
}
check('R1 두 실의 기준점 = face 무게중심이 face 안에 든다', 'S1 (3, 2.5), S2 (8, 2.5)', `S1 (${refTwo.S1}), S2 (${refTwo.S2})`, near(refTwo.S1[0], 3) && near(refTwo.S2[0], 8) && inPoly(refTwo.S1, tp('S1', 'outline')) && inPoly(refTwo.S2, tp('S2', 'outline')));

// 1-2 판: 오프셋 ∪ 덧붙이기 − 뚫기(ADR-0026)
const extWalls = wallIds.filter((id) => tp(id, 'is_external'));
const tw0 = tp('W1', 'thickness');
const xs = extWalls.flatMap((id) => wallEnds[id].map((p) => p[0])), ys = extWalls.flatMap((id) => wallEnds[id].map((p) => p[1]));
const baseRect = [[Math.min(...xs) - tw0 / 2, Math.min(...ys) - tw0 / 2], [Math.max(...xs) + tw0 / 2, Math.min(...ys) - tw0 / 2], [Math.max(...xs) + tw0 / 2, Math.max(...ys) + tw0 / 2], [Math.min(...xs) - tw0 / 2, Math.max(...ys) + tw0 / 2]].map((p) => [r3(p[0]), r3(p[1])]);
const v03F2 = T.F2.params.outline.computed;
const samePoly = (A, B) => A.length === B.length && A.every((p) => B.some((q) => near(p[0], q[0]) && near(p[1], q[1])));
check('E1 F2 기본 오프셋(외벽 구조체 바깥 면, d 0)만으로 v0.3 윤곽이 나온다', JSON.stringify(v03F2), JSON.stringify(baseRect), samePoly(baseRect, v03F2), '덧붙이기·뚫기가 없으니 모양은 v0.3 과 같고 칸 꼴만 바뀐다');
for (const sid of ['F1', 'F2']) {
  const e = T[sid];
  e.params.outline = settle(e.params.outline, {
    basis: 'ADR-0026 결정 1·4 (외벽이 있으면 외벽 구조체 면이 기본 오프셋의 기준, ADR-0021 결정 2)',
    v: { base: { from: extWalls.map((w) => `${w} 외부 쪽 구조체 면`), d: 0 }, adds: [] },
    src: 'EL-IfcSlab-slab v0.4 §4 outline = base(오프셋) ∪ adds(덧붙이는 영역) − cuts(뚫기, 파생). 이 장면은 덧붙이기·뚫기 없음',
    extra: { computed: baseRect, was_v03: 'edges [{edge W1..W4, by wall, d 0}]' },
  });
  e.params.cuts = { v: [], src: 'EL-IfcSlab-slab v0.4 §4 cuts: host = 이 판인 개구부 목록(파생). 이 장면에는 없다', basis: ['ADR-0026 결정 3'] };
  settle(e.params.holes, { drop: ['H-39-5'], basis: 'ADR-0026 결정 3: 보이드 = 슬래브 숙주 개구부(뚫기), holes 는 파생', src: 'EL-IfcSlab-slab v0.4 §4 holes: cuts 의 윤곽(파생)' });
}

// 1-3 문: egress_required, 동률 규칙, 단면 문짝 닫힘(ADR-0028)
for (const e of two.elements.filter((x) => x.type === 'door')) {
  e.params.egress_required = { v: false, src: 'EL-IfcDoor-door v0.4 §4 egress_required: 법정 대상(피난계단·특별피난계단 출입구, 옥상 출입문, 지하 비상탈출구, 집회 등 용도 바깥 출구)이 아니다', basis: ['ADR-0028 결정 1'] };
  settle(e.params.swing, { basis: 'ADR-0028 결정 1·3: 모든 여닫이 문 기본값 = 피난 방향, 깊이 동률이면 미정 + 사용자 지정 + 경고', extra: { tie: false } });
  settle(e.params.open_angle, { drop: ['H-31-6'], v: { plan: 90, section: 0, '3d': 0 }, basis: 'G14 닫힘: ADR-0028 결정 4(단면에서 잘린 문짝 = 닫힘)', extra: { was_v03: '단면 90(H-31-6)' } });
}

// 1-4 GL: ADR-0029 결정 2, 단차 칸은 작업 가설 H-46-3
{
  const g = T.GL;
  const step = r3(tp('L1', 'elevation') - g.params.elevation.v);
  settle(g.params.kind, { drop: ['*'], v: 'GL', basis: 'G15 닫힘: ADR-0029 결정 2(GL = 설계 입력, 기본 = 주출입 기준)', src: 'EL-X-level v0.4 §4 kind: FL | GL' });
  g.params.entrance = { v: 'D1', src: 'EL-X-level v0.4 §4 entrance: 주출입 문(바깥 문이 하나뿐이라 D1)', basis: ['ADR-0029 결정 2'], hyp: ['H-46-3'] };
  g.params.step = { v: step, src: 'EL-X-level v0.4 §4 step: FL − GL(문턱 단차, 입력). v0.3 GL 높이 −0.2 를 지키는 값', hyp: ['H-46-3'] };
  settle(g.params.elevation, { drop: ['*'], basis: 'ADR-0029 결정 2: FL = GL + 문턱', src: 'GL = L1 FL − step (파생)', extra: { derived: true } });
  g.params.site_datum = { v: null, src: 'EL-X-level v0.4 §4 site_datum: 건물 ±0 의 해발 높이(IfcSite.RefElevation 대응, 대지 입력). 이 장면은 대지 없음', basis: ['ADR-0029 결정 1'] };
  check('E2 GL = L1 − step (주출입 D1, step 0.20) = v0.3 GL 높이', '-0.2', r3(tp('L1', 'elevation') - step), near(tp('L1', 'elevation') - step, -0.2));
}
for (const v of two.views) if (v.z_range) settle(v.z_range, { drop: ['H-31-7'], basis: 'ADR-0029 결정 2' });

// 1-5 위끝: ADR-0027. H-31-1 숫자를 그대로 쓰면 기둥 80 > 슬래브 60 이라 관통하게 된다
const prio = { column: tp('C1A', 'priority'), slab: tp('F2', 'priority'), wall: tp('W1', 'priority'), beam: 70 };
const literalPierce = prio.column > prio.slab;
check('P1 H-31-1 숫자를 ADR-0027 결정 2 에 그대로 넣으면 RC 기둥 C1A 가 F2 를 관통한다(모순)', '관통(80 > 60)', literalPierce ? `관통(${prio.column} > ${prio.slab})` : '관통 없음', literalPierce, '결정 2 의 기본값은 "철골 기둥 > 철골 보·데크, 그 밖은 수평 ≥ 수직" 이라 RC 기둥은 관통하면 안 된다');
const pierce = (vert, horiz) => vert === 'steel' && horiz === 'steel'; // H-46-4
check('P2 재료군 쌍 규칙(H-46-4): concrete 기둥 × concrete 판 → 관통 없음, steel × steel → 관통', '없음 / 관통', `${pierce(tp('C1A', 'material_group'), tp('F2', 'material_group')) ? '관통' : '없음'} / ${pierce('steel', 'steel') ? '관통' : '없음'}`, !pierce('concrete', 'concrete') && pierce('steel', 'steel'));
settle(T.C1A.params.top_ref, { hyp: 'H-46-4', src: 'EL-IfcColumn-column v0.4 §4 top_ref: 보 → 슬래브(지판·주두 포함) → 위 레벨. 관통 판정은 재료군 쌍(concrete × concrete → 관통 없음, F2 아랫면)', basis: 'ADR-0027 결정 1·2' });
T.C1A.params.pass_through = { v: null, src: 'EL-IfcColumn-column v0.4 §4 pass_through: 사용자 덮어쓰기(없으면 재료군 쌍 규칙)', hyp: ['H-46-4'] };

const twoVerdict = { G14: ['닫힘', 'ADR-0028 결정 4'], G15: ['닫힘', 'ADR-0029 결정 2 (단차 칸은 H-46-3)'] };
for (const g of two.gaps) { g.verdict_v03 = g.verdict.v; if (twoVerdict[g.id]) g.verdict = { v: twoVerdict[g.id][0], by: twoVerdict[g.id][1] }; }

// =====================================================================
// 2. 곡선 경로 장면 v0.3 → v0.4
// =====================================================================
const cur = clone(cur0);
delete cur.checks; delete cur.metrics;
Object.assign(cur, {
  id: 'PLAN-2026-12-12-curved-path-cantilever-v04', version: '0.4.0', updated: '2026-12-12', issue: 46,
  based_on: `PLAN-2026-12-11-curved-path-cantilever-v03 (#39, research/reports/${SRC_CUR}). 장면은 그대로, 칸만 v0.4 로`,
});
cur.hypotheses = cur.hypotheses.map((h) => (h.id === 'H-39-1' ? { ...h, status: '닫힘: ADR-0026 결정 1·2 로 대체. 기본 거리만 H-46-1 로 옮김' } : h.id === 'H-31-7' ? { ...h, status: '닫힘: ADR-0029 결정 2' } : h));
cur.hypotheses.push(...H46.filter((h) => ['H-46-1', 'H-46-2', 'H-46-4'].includes(h.id)));
const C = Object.fromEntries([...cur.conditions, ...cur.orders, ...cur.elements].map((e) => [e.id, e]));
const cp = (id, k) => { let e = C[id]; while (e) { if (e.params && k in e.params) return e.params[k].v; e = e.same_as ? C[e.same_as] : null; } };
const M = { rin: cp('M1', 'r_in'), rout: cp('M1', 'r_out'), t0: cp('M1', 'theta_start'), t1: cp('M1', 'theta_end'), h: cp('M1', 'height') };
const R = (M.rin + M.rout) / 2;
const sweep = M.t0 - M.t1;
const L = R * rad(sweep);
const cols = cur.elements.filter((e) => e.type === 'column').map((e) => ({ id: e.id, ...cp(e.id, 'at') }));
const N = Math.max(...cols.map((c) => c.station));
const STEP = L / N;
const P = (s, d) => { const t = rad(M.t0 - (s / L) * sweep); return [(R + d) * Math.cos(t), (R + d) * Math.sin(t)]; };
const tangent = (s) => { const t = rad(M.t0 - (s / L) * sweep); return [Math.sin(t), -Math.cos(t)]; };
const b = cp('C01', 'b'), depthSec = cp('C01', 'depth');
const rows = [...new Set(cols.map((c) => c.d))].sort((a, c) => a - c);
const rowRef = (d) => `P1 @ d${d > 0 ? '+' : ''}${d}`;
const cur0E = Object.fromEntries(cur0.elements.map((e) => [e.id, e]));
const v03edges = (id) => Object.fromEntries(cur0E[id].params.outline.v.edges.map((e) => [e.edge, e]));
const half = depthSec / 2; // H-46-1 기본 오프셋 거리
// 판 = base(받침 열 띠를 half 만큼 오프셋) ∪ adds(받침 열에서 잰 내밂)
function slabV04(id) {
  const E = v03edges(id);
  return {
    base: { from: [rowRef(rows[0]), rowRef(rows.at(-1)), `P1 @ s0 (C01·C${String(N + 2).padStart(2, '0')})`, `P1 @ s${N}`], d: half, note: '받침 열이 둘러싼 띠를 받침 단면 반폭만큼 밖으로 오프셋(H-46-1)' },
    adds: [
      { id: 'A1', ref: rowRef(rows.at(-1)), d: E.outer.d, span: 'base', note: id === 'SL2' ? '캔틸레버: 바깥 받침 열에서 잰 내밂' : '바닥판 바깥 내밂' },
      { id: 'A2', ref: rowRef(rows[0]), d: E.inner.d, span: 'base', note: '안쪽 받침 열에서 안으로 잰 내밂' },
    ],
  };
}
// d 범위 [dlo, dhi], 끝 변은 끝 기둥 반지름선에서 off 만큼 밖으로 평행 이동한 선
const endLine = (thDeg, sign, off) => (r) => { const a = Math.sqrt(r * r - off * off); const u = [Math.cos(rad(thDeg)), Math.sin(rad(thDeg))]; const t = [-Math.sin(rad(thDeg)) * sign, Math.cos(rad(thDeg)) * sign]; return [a * u[0] + off * t[0], a * u[1] + off * t[1]]; };
const ang = (p) => (Math.atan2(p[1], p[0]) * 180) / Math.PI;
const arcPts = (r, a0, a1, segs = 40) => Array.from({ length: segs + 1 }, (_, i) => { const t = rad(a0 + ((a1 - a0) * i) / segs); return [r * Math.cos(t), r * Math.sin(t)]; });
function band(dlo, dhi, off = half) {
  const W = endLine(M.t0, 1, off), Ea = endLine(M.t1, -1, off);
  const rI = R + dlo, rO = R + dhi;
  return { rI, rO, pts: [...arcPts(rO, ang(W(rO)), ang(Ea(rO))), ...arcPts(rI, ang(Ea(rI)), ang(W(rI)))] };
}
function regions(id) {
  const o = C[id].params.outline.v;
  const base = band(rows[0] - o.base.d, rows.at(-1) + o.base.d);
  const A1 = o.adds.find((a) => a.id === 'A1'), A2 = o.adds.find((a) => a.id === 'A2');
  const a1 = band(rows.at(-1), rows.at(-1) + A1.d), a2 = band(rows[0] - A2.d, rows[0]);
  const union = band(Math.min(base.rI, a2.rI) - R, Math.max(base.rO, a1.rO) - R); // 세 띠가 같은 끝 변을 쓰고 겹치므로 합집합 = 바깥 띠
  return { base, a1, a2, union, A1, A2 };
}
const v03poly = (id) => { const E = v03edges(id); return { rI: R + rows[0] - E.inner.d, rO: R + rows.at(-1) + E.outer.d }; };
for (const id of ['SL1', 'SL2']) {
  const e = C[id];
  e.params.outline = settle(e.params.outline, {
    drop: ['H-39-1'], hyp: ['H-46-1', 'H-46-2'], v: slabV04(id),
    basis: 'ADR-0026 결정 1·2·4: 판 = 받침 열 오프셋 ∪ 덧붙이는 영역 − 뚫기',
    src: 'EL-IfcSlab-slab v0.4 §4 outline.base·outline.adds. 매스 M1 은 밑그림(ADR-0021 결정 5 그대로)',
    extra: { was_v03: 'edges inner·outer·west·east, 변마다 d' },
  });
  e.params.cuts = { v: [], src: 'EL-IfcSlab-slab v0.4 §4 cuts(파생): 이 장면에는 없다', basis: ['ADR-0026 결정 3'] };
  settle(e.params.holes, { drop: ['H-39-5'], basis: 'ADR-0026 결정 3', src: 'EL-IfcSlab-slab v0.4 §4 holes: cuts 의 윤곽(파생)' });
}
const G2 = regions('SL2'), G1r = regions('SL1');
check('K1 SL2 덧붙인 영역 A1 = 바깥 받침 열(P1 @ d+1)에서 잰 3.00 (확인 방법 2)', '3.00', f2(G2.a1.rO - (R + rows.at(-1))), near(G2.a1.rO - (R + rows.at(-1)), 3));
check('K2 SL2 = 오프셋 ∪ A1 ∪ A2 의 바깥 두 원호가 v0.3 변 목록과 같은 자리(d −5, +4)', 'd −5 / +4', `d ${r2(G2.union.rI - R)} / +${r2(G2.union.rO - R)}`, near(G2.union.rI, v03poly('SL2').rI) && near(G2.union.rO, v03poly('SL2').rO));
check('K3 SL1 도 같은 꼴로 v0.3 자리(d −5, +5)', 'd −5 / +5', `d ${r2(G1r.union.rI - R)} / +${r2(G1r.union.rO - R)}`, near(G1r.union.rI, v03poly('SL1').rI) && near(G1r.union.rO, v03poly('SL1').rO));
check('K4 A1 을 지우면 판 끝은 기본 오프셋 d +1.30 으로 돌아간다(덧붙이기가 따로 지워진다)', '+1.30', `+${f2(G2.base.rO - R)}`, near(G2.base.rO - R, rows.at(-1) + half));
{ const moved = rows.at(-1) + 0.5; const a1m = band(moved, moved + G2.A1.d); check('K5 바깥 받침 열을 d +1.5 로 옮기면 기본 오프셋은 +1.80, A1 끝은 +4.50(내밂 3.00 유지)', '+1.80 / +4.50', `+${f2(moved + half)} / +${f2(a1m.rO - R)}`, near(a1m.rO - R, 4.5)); }
// 위끝: 기둥 top_ref 에 H-46-4
settle(C.C01.params.top_ref, { hyp: 'H-46-4', basis: 'ADR-0027 결정 1·2', src: 'EL-IfcColumn-column v0.4 §4 top_ref: concrete × concrete → 관통 없음, SL2 아랫면' });
// GL: 주출입 없음 → 대지 원점 높이
for (const k of ['elevation', 'kind']) settle(C.GL.params[k], { drop: ['*'], basis: 'ADR-0029 결정 2: 주출입이 없으면 대지 원점 높이(필로티 장면, 문 없음)' });
C.GL.params.kind.v = 'GL';
// 실 S1(필로티): 기준점 + 윤곽 파생(원호 변)
const sectorCentroidR = (r1, r2, sw) => { const a = rad(sw / 2); return ((2 / 3) * (r2 ** 3 - r1 ** 3)) / (r2 ** 2 - r1 ** 2) * (Math.sin(a) / a); };
const curS1 = { r1: R + rows[0], r2: R + rows.at(-1), sw: sweep };
const curRbar = sectorCentroidR(curS1.r1, curS1.r2, curS1.sw);
C.S1.params.ref_point = { v: { path: 'P1', s: r3(L / 2), d: r3(curRbar - R), rule: '무게중심' }, src: 'EL-IfcSpace-space v0.4 §4 ref_point(기본 = face 무게중심)', basis: ['ADR-0024 결정 1·2'] };
settle(C.S1.params.outline, { drop: ['G25'], v: 'face 바깥 경계(파생): 기둥 열 중심선 두 원호(arc{mid}) + 두 끝 선', basis: 'G25 닫힘: ADR-0024 결정 4 + ADR-0025 결정 1', src: 'EL-IfcSpace-space v0.4 §4 outline: 파생' });
check('R2 곡선 장면 S1(띠 d −3~+1, 80°)의 무게중심이 face 안', `${f2(curS1.r1)} < r̄ < ${f2(curS1.r2)}`, `r̄ ${f2(curRbar)} (d ${f2(curRbar - R)})`, curRbar > curS1.r1 && curRbar < curS1.r2);
const curVerdict = { G25: '닫힘: ADR-0024 결정 4 + ADR-0025 결정 1(실 윤곽 = face 바깥 경계, 원호 변 arc{mid})', G10: '닫힘: ADR-0026 결정 1·4(받침 열 오프셋)', G26: '닫힘: ADR-0026 결정 2(돌출은 덧붙이는 영역)', G27: '닫힘: ADR-0026 결정 2(내밂은 받침 열에서 잰 d)' };
for (const g of cur.gaps) { g.status_v03 = g.status; if (curVerdict[g.id]) g.status = curVerdict[g.id]; }

// =====================================================================
// 3. T2 곡선 벽 실(#40) → v0.4
// =====================================================================
const t2 = clone(t20);
delete t2.checks; delete t2.metrics;
Object.assign(t2, {
  id: 'PLAN-2026-12-12-t2-curved-wall-room-v04', version: '0.4.0', updated: '2026-12-12', issue: 46,
  based_on: `#40 T2 plan.json (research/reports/${SRC_T2}). 장면은 그대로(변형 E1), 칸만 v0.4 로`,
});
t2.hypotheses = t2.hypotheses.map((h) => (h.id === 'D-016A' ? { ...h, status: '닫힘: ADR-0024 결정 1·2' } : h.id === 'H-39-4' ? { ...h, status: '닫힘: ADR-0028 결정 3' } : h));
t2.hypotheses.push(H46.find((h) => h.id === 'H-46-5'));
const X2 = Object.fromEntries([...t2.orders, ...t2.elements].map((e) => [e.id, e]));
const curve = X2.P1.params.curve.v;
const RT = curve.r, ta = curve.from, tb = curve.to, swT = ta - tb;
const dIn = -2, dOut = 2; // 꼭짓점 d(#40 카드 초안 1)
const rbarT = sectorCentroidR(RT + dIn, RT + dOut, swT);
check('R3 T2 실(축 r 19~23, 80°)의 무게중심이 face 안', '19 < r̄ < 23', `r̄ ${r3(rbarT)} (d ${f2(rbarT - RT)}, 안쪽 벽 축에서 ${f2(rbarT - RT - dIn)})`, rbarT > RT + dIn && rbarT < RT + dOut);
// 무게중심이 face 밖으로 나가는 펼침각
let lo = swT, hi = 359;
for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (sectorCentroidR(RT + dIn, RT + dOut, m) > RT + dIn) lo = m; else hi = m; }
const swCrit = lo;
check('R4 같은 띠를 더 펼치면 무게중심이 안쪽 벽 축을 넘는 펼침각', '80° < 임계 < 180°', `${swCrit.toFixed(1)}°`, swCrit > 80 && swCrit < 180, 'ADR-0024 결정 2 의 "face 안쪽 점" 규칙(#47)이 필요한 자리');
const swDemo = 140;
const rbarDemo = sectorCentroidR(RT + dIn, RT + dOut, swDemo);
settle(X2.S1.params.at, { drop: ['D-016A'], basis: 'ADR-0024 결정 1·2', v: { path: 'P1', s: 'mid', d: r3(rbarT - RT), rule: '무게중심' }, extra: { was: '{path P1, s mid, d 0}(D-016 A 추천안, 경로 위 점)' }, src: 'EL-IfcSpace-space v0.4 §4 ref_point. 무게중심 = 경로 가운데 방사선 위 r̄' });
X2.S1.params.ref_point = X2.S1.params.at; delete X2.S1.params.at;
settle(X2.S1.params.outline, { drop: ['G25'], basis: 'G25 닫힘: ADR-0024 결정 4 + ADR-0025 결정 1', src: 'EL-IfcSpace-space v0.4 §4 outline: face 바깥 경계(파생), 원호 변은 arc{mid}' });
for (const w of ['Wo', 'Wi']) settle(X2[w].params.geom, { basis: 'ADR-0025 결정 1: 원호 변 = 세 점 호 arc{mid}. 경로 위 벽은 mid 를 파생(입력 없음)', src: 'EL-IfcWall-wall v0.4 §4 geom: line | arc{mid}' });
// 창: pane flat → 폭 = 현, 평행 잼
const wO = X2.O1.params.width.v, rAxis = RT + dOut;
const arcOfChord = 2 * rAxis * Math.asin(wO / (2 * rAxis));
settle(X2.O1.params.width, { drop: ['G29'], basis: 'G29 닫힘: ADR-0025 결정 2(채움 Wi1 이 flat → 폭 = 현, 평행 잼)', src: `EL-IfcOpeningElement-opening v0.4 §4 width: 채움을 따른다. 값 2.4 를 현으로 읽음(축 호 길이로는 ${r3(arcOfChord)})` });
check('W1 O1 폭 2.4 를 현으로 읽을 때 축(r 23) 호 길이와의 차', '< 0.01', r3(arcOfChord - wO), arcOfChord - wO < 0.01, '창 하나에서는 작다. s(호 길이)와 width(현)가 다른 잣대라는 것이 바뀐 점');
settle(X2.Wi1.params.pane, { drop: ['G30'], v: 'flat', basis: 'G30 닫힘: ADR-0025 결정 2(pane flat | curved, 기본 flat)', src: 'EL-IfcWindow-window v0.4 §4 pane' });
settle(X2.Wi1.params.frame_position, { drop: ['G30'], hyp: 'H-46-5', src: 'EL-IfcWindow-window §4 frame_position: flat 판 위치 = 현 가운데를 벽 축에(#40 임시값을 작업 가설로)' });
settle(X2.D1.params.swing, { drop: ['H-39-4'], basis: 'ADR-0028 결정 1·3', v: { default: '피난 방향', toward: '외부', from: 'S1' } });
X2.D1.params.egress_required = { v: false, src: 'EL-IfcDoor-door v0.4 §4 egress_required', basis: ['ADR-0028 결정 1'] };
const t2Verdict = { G25: '닫힘: ADR-0024 결정 4 + ADR-0025 결정 1', G28: '닫힘: ADR-0025 결정 1(세 점 호)', G29: '닫힘: ADR-0025 결정 2(채움을 따름)', G30: '닫힘: ADR-0025 결정 2(pane). 판 위치는 작업 가설 H-46-5' };
for (const g of t2.gaps) { g.status_v03 = g.status; if (t2Verdict[g.id]) g.status = t2Verdict[g.id]; }

// ---------- 표시 칸 수 앞뒤 ----------
const scenes = [['두 실', two0, two], ['곡선 경로', cur0, cur], ['T2 곡선 벽', t20, t2]];
const metrics = {};
for (const [name, a, z] of scenes) {
  const m0 = marks(cellsOf(a)), m1 = marks(cellsOf(z));
  const openOf = (p) => p.gaps.filter((g) => !/^닫힘/.test(g.verdict ? g.verdict.v : g.status)).length;
  metrics[name] = { gap_cells: [m0.gap, m1.gap], hyp_cells: [m0.hyp, m1.hyp], gap_ids: [m0.ids, m1.ids], hyp_ids: [m0.hypIds, m1.hypIds], open_gaps: [openOf(a), openOf(z)], total_gaps: z.gaps.length };
}
const mt = metrics['두 실'], mc = metrics['곡선 경로'], m2 = metrics['T2 곡선 벽'];
check('M1 T2: gap 칸이 준다', `< ${m2.gap_cells[0]}`, m2.gap_cells[1], m2.gap_cells[1] < m2.gap_cells[0]);
check('M2 곡선 경로: gap 칸이 준다', `< ${mc.gap_cells[0]}`, mc.gap_cells[1], mc.gap_cells[1] < mc.gap_cells[0]);
for (const [p, re] of [[two, /^[ERP]/], [cur, /^K|^R2/], [t2, /^R3|^R4|^W/]]) p.checks = checks.filter((c) => re.test(c.name));
two.metrics = mt; cur.metrics = mc; t2.metrics = m2;
writeFileSync(join(DIR, 'plan-two-room-v04.json'), JSON.stringify(two, null, 1) + '\n');
writeFileSync(join(DIR, 'plan-curved-v04.json'), JSON.stringify(cur, null, 1) + '\n');
writeFileSync(join(DIR, 'plan-t2-v04.json'), JSON.stringify(t2, null, 1) + '\n');

// =====================================================================
// 4. 도판
// =====================================================================
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: R3(points), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: R3([labelAt])[0] } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points: R3(points), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: R3([labelAt])[0] } : {}) });
const txt = (at, text, extra = {}) => ({ kind: 'text', at: R3([at])[0], text, size: 's', ...extra });
const dot = (at, text, role = 'accent') => ({ kind: 'dot', at: R3([at])[0], text, role });
const dim = (points, offset, text) => ({ kind: 'dim', points: R3(points), offset, ...(text !== undefined ? { text } : {}) });
function R3(pts) { return pts.map((p) => [r3(p[0]), r3(p[1])]); }
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function shift(s, dx, dy) {
  const m = (p) => [r3(p[0] + dx), r3(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
}

// F1 결정 × 정의서 행렬
const cols9 = ['벽', '문', '창', '개구부', '판', '기둥', '보', '실', '레벨'];
const decRows = [
  ['D-016 기준점', [7]], ['D-017 ID 계보', [7]], ['D-022 세 점 호', [0, 7]], ['D-023 창 pane', [2, 3]],
  ['D-020A\' 오프셋·덧붙이기', [4]], ['보이드 = 뚫기', [3, 4]], ['D-018 위끝', [0, 5, 6, 4]], ['D-019 시공 단위', []],
  ['D-021 피난·동률·문짝', [1]], ['D-024 높이 기준 셋', [8]], ['D-025 대지 가져오기', []],
];
const F1 = [];
const cx0 = 5.6, cw = 1.25, rh = 0.95, top = decRows.length * rh + 0.2;
cols9.forEach((c, j) => F1.push(txt([cx0 + j * cw, top + 0.45], c, { anchor: 'middle' })));
decRows.forEach(([name, js], i) => {
  const y = top - (i + 1) * rh + rh / 2;
  F1.push(txt([5.0, y - 0.15], name, { anchor: 'end', ...(js.length ? {} : { role: 'ghost' }) }));
  F1.push(pl([[5.1, y - rh / 2], [cx0 + 8 * cw + 0.6, y - rh / 2]], 'grid'));
  if (!js.length) F1.push(txt([cx0 + 4 * cw, y - 0.15], '칸 없음 (범위 밖)', { anchor: 'middle' }));
  js.forEach((j) => F1.push({ kind: 'circle', at: [r3(cx0 + j * cw), r3(y)], r: 0.22, role: 'accent' }));
});
cols9.forEach((c, j) => F1.push(pl([[cx0 + j * cw, 0.2], [cx0 + j * cw, top]], 'grid')));

// F2 판 = 오프셋 ∪ 덧붙이기 − 뚫기 (두 실 평면 위의 예시)
const axisL = () => [...Object.entries(U).map(([k, x]) => pl([[x, -2.4], [x, 5.9]], 'axis', k, [x, 6.25])), ...Object.entries(V).map(([k, y]) => pl([[-0.9, y], [10.9, y]], 'axis'))];
const wallG = () => wallIds.map((w) => pl(wallEnds[w], 'ghost'));
const [bx0, by0] = baseRect[0], [bx1, by1] = baseRect[2];
const balc = rect(U['1'] + 1, by0 - 1.5, U['2'] - 1, by0); // 덧붙이는 영역 예시: W1 면에서 1.5, span 축 1+1 ~ 2−1
const vd = rect(U['2'] + 1, V.A + 1.5, U['3'] - 1, V.B - 1.5); // 뚫기 예시 V1(#39 그림 3 b 와 같은 자리)
const unionPts = [[bx0, by0], [balc[0][0], by0], [balc[0][0], balc[0][1]], [balc[1][0], balc[1][1]], [balc[1][0], by0], [bx1, by0], [bx1, by1], [bx0, by1]];
const F2a = [poly(baseRect, 'zone', 'base · d 0', [5, 2.5]), ...axisL(), ...wallG()];
const F2b = [poly(baseRect, 'ghost'), poly(balc, 'zone', 'A1', [3, -0.85]), ...axisL(), dim([[0.5, by0], [0.5, by0 - 1.5]], 0, '1.50')];
const F2c = [poly(unionPts, 'ghost'), poly(vd, 'zone', 'V1', [8, 2.5]), ...axisL()];
const F2d = [poly(unionPts, 'mass'), poly(vd, 'space'), pl([...vd, vd[0]], 'accent'), pl([...unionPts, unionPts[0]], 'accent'), ...axisL(), txt([8, 2.35], 'holes', { anchor: 'middle' })];

// F3 곡선 장면 평면 v0.4
const OX = 21, OY = -11.4;
const tr = (p) => [p[0] + OX, p[1] + OY];
const trs = (pts) => pts.map(tr);
const massPts = [...arcPts(M.rout, M.t0, M.t1, 48), ...arcPts(M.rin, M.t1, M.t0, 48)];
const colShapes = cols.map((c) => { const s = c.station * STEP; const p = P(s, c.d), t = tangent(s), n = [-t[1], t[0]]; const k = (u, v) => [p[0] + t[0] * u + n[0] * v, p[1] + t[1] * u + n[1] * v]; return poly(trs([k(-b / 2, -depthSec / 2), k(b / 2, -depthSec / 2), k(b / 2, depthSec / 2), k(-b / 2, depthSec / 2)]), 'cut'); });
const rowLine = (d) => pl(trs(Array.from({ length: 33 }, (_, i) => P((L * i) / 32, d))), 'axis');
const F3 = [poly(trs(massPts), 'ghost'), poly(trs(G2.base.pts), 'mass'), poly(trs(G2.a1.pts), 'zone'), poly(trs(G2.a2.pts), 'zone'),
  pl(trs(Array.from({ length: 49 }, (_, i) => P((L * i) / 48, 0))), 'axis'), rowLine(rows[0]), rowLine(rows.at(-1)), ...colShapes,
  txt(tr(P(L * 0.5, 2.3)), 'A1 · P1 @ d+1 에서 3.00', { anchor: 'middle' }),
  txt(tr(P(L * 0.5, -4.35)), 'A2 · d−3 에서 2.00', { anchor: 'middle' }),
  txt(tr(P(L * 0.5, -1.0)), 'base · 받침 열 띠 + 0.30', { anchor: 'middle' }),
  txt(tr(P(-0.9, 2)), 'P1 @ s0', { anchor: 'end' }),
  txt(tr(P(L * 0.12, 5.7)), 'M1 (밑그림)', { anchor: 'middle' }),
];

// F4 단면 A–A: base 는 cut, 덧붙인 영역은 zone
const X = (d) => r3(d + 6.5), Z = (z) => r3(z + 1);
const zTop = cp('L2', 'elevation'), th = 0.2;
const bandSec = (d0, d1, z0, z1, role, label, labelAt) => poly([[X(d0), Z(z0)], [X(d1), Z(z0)], [X(d1), Z(z1)], [X(d0), Z(z1)]], role, label, labelAt);
const F4 = [
  poly([[X(M.rin - R), Z(0)], [X(M.rout - R), Z(0)], [X(M.rout - R), Z(M.h)], [X(M.rin - R), Z(M.h)]], 'ghost'),
  pl([[0.2, Z(cp('GL', 'elevation'))], [12.8, Z(cp('GL', 'elevation'))]], 'beyond'),
  bandSec(G1r.union.rI - R, G1r.union.rO - R, -th, 0, 'cut'),
  ...rows.map((d) => bandSec(d - half, d + half, 0, zTop - th, 'cut')),
  bandSec(G2.base.rI - R, G2.base.rO - R, zTop - th, zTop, 'cut'),
  bandSec(G2.base.rO - R, G2.a1.rO - R, zTop - th, zTop, 'zone'),
  bandSec(G2.a2.rI - R, G2.base.rI - R, zTop - th, zTop, 'zone'),
  pl([[X(0), Z(-0.5)], [X(0), Z(zTop + 1.5)]], 'axis'),
  ...rows.map((d) => pl([[X(d), Z(-0.5)], [X(d), Z(zTop + 1.5)]], 'axis')),
  txt([X(0) + 0.12, Z(-0.45)], 'P1', { anchor: 'start' }), txt([X(1) + 0.12, Z(-0.45)], 'd+1', { anchor: 'start' }), txt([X(-3) + 0.12, Z(-0.45)], 'd−3', { anchor: 'start' }),
  dim([[X(1), Z(zTop)], [X(G2.a1.rO - R), Z(zTop)]], 0.55, `A1 ${f2(G2.a1.rO - R - rows.at(-1))}`),
  dim([[X(G2.a2.rI - R), Z(zTop)], [X(-3), Z(zTop)]], 0.55, 'A2 2.00'),
  txt([X(2.65), Z(zTop - 0.75)], '덧붙인 영역 A1', { anchor: 'middle' }),
  txt([X(-1), Z(zTop - 0.75)], 'base', { anchor: 'middle' }),
  txt([X(4.6), Z(2.2)], 'M1 밑그림', { anchor: 'end' }),
  txt([12.75, Z(cp('GL', 'elevation')) - 0.4], 'GL', { anchor: 'end' }),
];

// F5 T2: 기준점(무게중심)과 임계 펼침각
function t2Panel(sw, withPlan) {
  const a0 = 90 + sw / 2, a1 = 90 - sw / 2;
  const s = [];
  const rI = RT + dIn, rO = RT + dOut, tw2 = 0.1;
  s.push(poly([...arcPts(rO, a0, a1, 48), ...arcPts(rI, a1, a0, 48)], 'space'));
  const wallBand = (r, from, to) => poly([...arcPts(r + tw2, from, to, 32), ...arcPts(r - tw2, to, from, 32)], 'cut');
  if (withPlan) {
    const wa = (rAxis * 1) ; // 창 O1 자리(θ 87~93)
    const h = (wO / 2) / rAxis * 180 / Math.PI;
    s.push(wallBand(rO, a0, 90 + h), wallBand(rO, 90 - h, a1), wallBand(rI, a0, a1));
    const c0 = [rAxis * Math.cos(rad(90 + h)), rAxis * Math.sin(rad(90 + h))], c1 = [rAxis * Math.cos(rad(90 - h)), rAxis * Math.sin(rad(90 - h))];
    s.push(pl([c0, c1], 'accent'));
    void wa;
  } else {
    s.push(wallBand(rO, a0, a1), wallBand(rI, a0, a1));
  }
  for (const a of [a0, a1]) { const u = [Math.cos(rad(a)), Math.sin(rad(a))]; s.push(pl([[u[0] * (rI - tw2), u[1] * (rI - tw2)], [u[0] * (rO + tw2), u[1] * (rO + tw2)]], 'cut')); }
  s.push(pl(arcPts(RT, a0, a1, 48), 'axis'));
  const rb = sectorCentroidR(rI, rO, sw);
  s.push(dot([0, rb], `기준점 r ${f2(rb)}`));
  if (withPlan) s.push({ kind: 'dot', at: [0, RT], text: '', role: 'ghost' }, txt([-0.7, RT - 0.15], 'v0.3 d 0', { anchor: 'end' }));
  return s;
}
const F5a = t2Panel(swT, true).map((s) => shift(s, 0, -12));
const F5b = t2Panel(swDemo, false).map((s) => shift(s, 0, -4));

// F6 표시 칸 수 앞뒤
const bars = [];
for (const [name] of scenes) { const m = metrics[name]; bars.push([`${name} gap`, m.gap_cells[0], m.gap_cells[1]], [`${name} 가설`, m.hyp_cells[0], m.hyp_cells[1]]); }
const maxV = Math.max(...bars.flatMap((x) => [x[1], x[2]]));
const sc = 7.5 / maxV;
const F6 = [];
bars.forEach(([name, v0, v1], i) => {
  const y = 11 - i * 1.8;
  F6.push(txt([3.4, y + 0.2], name, { anchor: 'end' }));
  F6.push(poly(rect(3.6, y + 0.38, 3.6 + Math.max(v0 * sc, 0.02), y + 0.78), 'ghost'));
  F6.push(poly(rect(3.6, y - 0.12, 3.6 + Math.max(v1 * sc, 0.02), y + 0.28), 'zone'));
  F6.push(txt([3.75 + v0 * sc, y + 0.45], `v0.3 ${v0}`, { anchor: 'start' }), txt([3.75 + v1 * sc, y - 0.05], `v0.4 ${v1}`, { anchor: 'start' }));
});
F6.push(pl([[3.6, 0.2], [3.6, 12.2]], 'note'));

const g2t = (x) => x.join('·') || '없음';
const figures = [
  { id: 'F1', view: 'diagram', width: 17.4, height: 11.8, caption: '그림 1. 12-11 결정 열한 줄(D-016~D-025 열 개 번호 + 번호 없는 "보이드 = 뚫기")이 어느 정의서의 칸이 되는가. 파란 점이 v0.4 에서 바뀐 정의서다. D-019(시공 단위)와 D-025(대지 가져오기)는 회의가 형식 언어 밖으로 정했거나 이 카드의 범위 밖이라 칸이 없다. 칸 이름은 표 1 [C1~C8].', shapes: F1 },
  { id: 'F2', view: 'plan', wide: true, flow: true, caption: '그림 2. 판 = 오프셋 ∪ 덧붙이기 − 뚫기의 칸 꼴(두 실 평면 위 예시). (a) base: 외벽 W1~W4 의 구조체 바깥 면에서 d 0 으로 오프셋한 기본 윤곽. (b) adds: 발코니 A1 = W1 면에서 1.50 내민 영역(span 축 1+1.0 ~ 축 2−1.0, 예시). (c) cuts: 판을 숙주로 한 개구부 V1(뚫기, #39 그림 3 의 예시 자리). (d) 결과: 바깥 윤곽과 holes 는 파생이다. 두 실 평면의 실제 판은 (a) 만 쓰고 모양은 v0.3 과 같다(검사 E1) [C9~C12, C25].', panels: [
    { title: 'base', width: 13, height: 9.6, shapes: F2a.map((s) => shift(s, 1.6, 3.0)) },
    { title: '+ adds', width: 13, height: 9.6, shapes: F2b.map((s) => shift(s, 1.6, 3.0)) },
    { title: '− cuts', width: 13, height: 9.6, shapes: F2c.map((s) => shift(s, 1.6, 3.0)) },
    { title: '윤곽·holes 파생', width: 13, height: 9.6, shapes: F2d.map((s) => shift(s, 1.6, 3.0)) },
  ] },
  { id: 'F3', view: 'plan', wide: true, width: 42, height: 15.6, caption: `그림 3. #34 곡선 경로 장면을 v0.4 로 다시 그린 평면. 회색 띠 base 는 두 받침 열(P1 @ d−3, P1 @ d+1)과 끝 기둥 열이 둘러싼 띠를 받침 단면 반폭 0.30 만큼 오프셋한 기본 윤곽이다(작업 가설 H-46-1). 파란 띠 A1 은 바깥 받침 열에서 잰 3.00 의 캔틸레버, A2 는 안쪽 받침 열에서 안으로 2.00 내민 영역이고 둘 다 덧붙이는 영역(adds)이다. 합친 윤곽은 v0.3 변 목록과 같은 자리다(검사 K2). 흐린 띠 M1 은 밑그림이다 [C9, C10, C13, C14].`, shapes: F3 },
  { id: 'F4', view: 'section', width: 13, height: 7.6, caption: `그림 4. 단면 A–A(눈금 s2 에서 경로에 수직, 가로축 = d, #34·#39 와 같은 자리). SL2 는 base(굵은 절단 띠, d ${f2(G2.base.rI - R)} ~ +${f2(G2.base.rO - R)})와 덧붙인 영역 A1·A2(파란 띠)로 나뉘어 그려진다. A1 은 받침 열 d+1 에서 잰 ${f2(G2.a1.rO - R - rows.at(-1))} 이다(확인 방법 2, 검사 K1). A1 을 지우면 판 끝은 +1.30 으로 돌아가고(K4), 받침 열을 d+1.5 로 옮기면 A1 끝은 +4.50 으로 따라간다(K5). GL 은 주출입이 없는 장면이라 대지 원점 높이 −0.20(ADR-0029 결정 2) [C9, C10, C13~C15, C22].`, shapes: F4 },
  { id: 'F5', view: 'plan', wide: true, caption: `그림 5. T2 곡선 벽 실(#40)의 기준점. (a) 축 r 19~23, 80° 띠의 무게중심은 r ${f2(rbarT)} 로 face 안이지만 안쪽 벽 축에서 ${f2(rbarT - RT - dIn)} 떨어져 있을 뿐이다(검사 R3). 흐린 점은 #40 이 임시로 둔 경로 위 점(d 0)이다. 파란 선은 평평한 창 Wi1(pane flat)의 현 2.40 이다. (b) 같은 띠를 ${swDemo}° 로 펼치면 무게중심 r ${f2(rbarDemo)} 가 face 밖(안쪽 벽 바깥)에 떨어진다. 펼침각 ${swCrit.toFixed(1)}° 를 넘으면 ADR-0024 결정 2 의 "face 안쪽 점" 규칙이 필요하다(검사 R4, 규칙은 #47) [C3, C16, C17].`, panels: [
    { title: `T2 · ${swT}°`, width: 46, height: 14, shapes: F5a.map((s) => shift(s, 23, -2.6)) },
    { title: `같은 띠 · ${swDemo}°`, width: 46, height: 14, shapes: F5b.map((s) => shift(s, 23, -2.6)) },
  ] },
  { id: 'F6', view: 'diagram', width: 14, height: 12.6, caption: `그림 6. 세 장면의 표시 칸 수(figures.mjs 가 plan 을 앞뒤로 셈). 흐린 막대는 v0.3(T2 는 #40 원본), 파란 막대는 v0.4. gap 칸: 두 실 ${mt.gap_cells[0]} → ${mt.gap_cells[1]}, 곡선 경로 ${mc.gap_cells[0]} → ${mc.gap_cells[1]}, T2 ${m2.gap_cells[0]} → ${m2.gap_cells[1]}. 작업 가설 칸: 두 실 ${mt.hyp_cells[0]} → ${mt.hyp_cells[1]}, 곡선 경로 ${mc.hyp_cells[0]} → ${mc.hyp_cells[1]}, T2 ${m2.hyp_cells[0]} → ${m2.hyp_cells[1]}. 가설 칸이 줄지 않은 곳은 새 칸 규약(H-46-1~5)이 들어온 자리다 [C18~C21].`, shapes: F6 },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = {
  '{{twoGap0}}': mt.gap_cells[0], '{{twoGap1}}': mt.gap_cells[1], '{{twoHyp0}}': mt.hyp_cells[0], '{{twoHyp1}}': mt.hyp_cells[1],
  '{{curGap0}}': mc.gap_cells[0], '{{curGap1}}': mc.gap_cells[1], '{{curHyp0}}': mc.hyp_cells[0], '{{curHyp1}}': mc.hyp_cells[1],
  '{{t2Gap0}}': m2.gap_cells[0], '{{t2Gap1}}': m2.gap_cells[1], '{{t2Hyp0}}': m2.hyp_cells[0], '{{t2Hyp1}}': m2.hyp_cells[1],
  '{{twoOpen0}}': mt.open_gaps[0], '{{twoOpen1}}': mt.open_gaps[1], '{{curOpen0}}': mc.open_gaps[0], '{{curOpen1}}': mc.open_gaps[1], '{{t2Open0}}': m2.open_gaps[0], '{{t2Open1}}': m2.open_gaps[1],
  '{{twoGapIds1}}': g2t(mt.gap_ids[1]), '{{curGapIds1}}': g2t(mc.gap_ids[1]), '{{t2GapIds1}}': g2t(m2.gap_ids[1]),
  '{{twoHypIds1}}': g2t(mt.hyp_ids[1]), '{{curHypIds1}}': g2t(mc.hyp_ids[1]), '{{t2HypIds1}}': g2t(m2.hyp_ids[1]),
  '{{rbarT}}': f2(rbarT), '{{rbarTin}}': f2(rbarT - RT - dIn), '{{swCrit}}': swCrit.toFixed(1), '{{rbarDemo}}': f2(rbarDemo), '{{curRbar}}': f2(curRbar), '{{curRbarD}}': f2(curRbar - R),
  '{{arcDiff}}': r3(arcOfChord - wO).toFixed(4), '{{nChecks}}': checks.length,
};
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');

console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
for (const [n] of scenes) console.log(n, JSON.stringify(metrics[n]));
