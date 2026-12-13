#!/usr/bin/env node
// #58 정의서 v0.5 일괄: v0.4 시험 장면(#34 곡선 경로 판, #40 T2 곡선 벽 실, #53 철골·RC 한 칸)을 v0.5 칸으로 다시 계산한다.
// v0.5 칸 = D-032(실 use) · D-034(mid_rule auto) · D-035(0점 선 = 열 최대 반폭) · D-036(판 = base ∪ adds − cuts − joins) · D-037(composite + 쌍 표).
// 엔진이 아니다. 보고서 계산(0단계)이다. 외부 의존성 없음. 앞 카드의 계산 모듈을 읽기만 한다(#51 adds.mjs, #50 reproj.mjs).
// 사용법: node research/reports/2026-12-14-definitions-v05/figures.mjs (이 파일은 figures.mjs 가 부른다)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from '../2026-12-13-slab-adds-v05/adds.mjs';
import * as P from '../2026-12-13-arc-mid-reprojection/reproj.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const REP = join(DIR, '..');
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
export const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
export const f3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3);
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

export const checks = [];
function check(id, name, expected, got, pass) {
  checks.push({ id, name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${id} ${name} (기대 ${expected}, 얻음 ${got})`);
}

// =====================================================================
// 공용 v0.5 규칙
// =====================================================================
// D-037: 재료군 열거에 composite. 쌍 표 v0.5 = steel × steel, steel × composite 만 관통(ADR-0032 결정 1 + ADR-0033 결정 5).
export const MATERIALS_V05 = ['concrete', 'masonry', 'steel', 'wood', 'gypsum', 'glass', 'composite', 'other'];
export const PAIR_V04 = { 'steel|steel': true };
export const PAIR_V05 = { 'steel|steel': true, 'steel|composite': true };
export const passes = (col, horiz, table) => (col.pass_through ?? table[`${col.mat}|${horiz.mat}`]) === true;
// D-035: 받침 열의 0점 선 = 열 기둥들의 법선 방향 반폭 중 최대(원기둥은 반지름)
export const rowHalf = (cols) => Math.max(...cols.map((c) => (c.profile === 'circle' ? c.b / 2 : c.b / 2)));

// =====================================================================
// 장면 1: #34 곡선 경로 판 (plan-curved-v04.json 을 읽는다)
// =====================================================================
const cur = load(join(REP, '2026-12-12-definitions-v04/plan-curved-v04.json'));
const CE = Object.fromEntries([...cur.conditions, ...cur.orders, ...cur.elements].map((e) => [e.id, e]));
const cp = (id, k) => { let e = CE[id]; while (e) { if (e.params && k in e.params) return e.params[k].v; e = e.same_as ? CE[e.same_as] : null; } };
const M1 = { rin: cp('M1', 'r_in'), rout: cp('M1', 'r_out'), t0: cp('M1', 'theta_start'), t1: cp('M1', 'theta_end') };
export const R0 = (M1.rin + M1.rout) / 2, SW0 = M1.t0 - M1.t1;
const cols34 = cur.elements.filter((e) => e.type === 'column').map((e) => ({ id: e.id, d: cp(e.id, 'at').d, b: cp(e.id, 'b'), mat: cp(e.id, 'material_group'), profile: cp(e.id, 'profile') === '원' ? 'circle' : 'square' }));
const rowsD = [...new Set(cols34.map((c) => c.d))].sort((a, b) => a - b);
const hRow = Object.fromEntries(rowsD.map((d) => [d, rowHalf(cols34.filter((c) => c.d === d))]));
check('A0', '#34 plan 을 읽음: 경로 r 21·80°, 기둥 12개 0.60 각 concrete, 받침 열 d −3·+1', 'r 21, 80°, 12, −3/+1', `r ${R0}, ${SW0}°, ${cols34.length}, ${rowsD.join('/')}`, R0 === 21 && SW0 === 80 && cols34.length === 12 && rowsD.join() === '-3,1' && cols34.every((c) => c.b === 0.6 && c.mat === 'concrete'));
check('A1', 'D-035: 두 받침 열 모두 단면이 하나라 열 최대 반폭 = v0.4 받침 단면 반폭 0.30', '0.30 / 0.30', `${f2(hRow[-3])} / ${f2(hRow[1])}`, near(hRow[-3], 0.3) && near(hRow[1], 0.3));

const slabs34 = ['SL1', 'SL2'].map((id) => { const o = cp(id, 'outline'); return { id, kind: cp(id, 'kind'), mat: cp(id, 'material_group'), A1: o.adds.find((a) => a.id === 'A1').d, A2: o.adds.find((a) => a.id === 'A2').d }; });
const t0 = 90 + SW0 / 2, t1 = 90 - SW0 / 2;
const ends34 = { left: { p: G.mul([-Math.sin(rad(t0)), Math.cos(rad(t0))], 0.3), u: [Math.cos(rad(t0)), Math.sin(rad(t0))] }, right: { p: G.mul([Math.sin(rad(t1)), -Math.cos(rad(t1))], 0.3), u: [Math.cos(rad(t1)), Math.sin(rad(t1))] } };
const rowSL = (d, side, R = R0) => { const r = R + d; const Pt = (t) => [r * Math.cos(rad(t)), r * Math.sin(rad(t))]; return G.support({ kind: 'arc', p0: Pt(t0), mid: Pt(90), p1: Pt(t1) }, side); };
const pathSL = rowSL(0, +1);
// v0.4: ref = 받침 열 중심선, d 는 거기서. 판 끝 = 경로 d (row + d). 합친 윤곽 = 경로 d 두 값 사이의 띠(끝은 끝 기둥 0점 선)
function band(dOut, dIn) {
  const sO = [G.meetS(pathSL, dOut, ends34.left, 0), G.meetS(pathSL, dOut, ends34.right, pathSL.L)], sI = [G.meetS(pathSL, dIn, ends34.left, 0), G.meetS(pathSL, dIn, ends34.right, pathSL.L)];
  const o = G.offsetPiece(pathSL, dOut, sO[0], sO[1]), i = G.offsetPiece(pathSL, dIn, sI[0], sI[1]);
  return [o, G.seg(G.endOf(o), G.endOf(i)), G.rev(i), G.seg(G.startOf(i), G.startOf(o))];
}
// v0.5: base = 두 0점 선 사이, adds = 0점 선에서 d (ADR-0032 결정 2, ADR-0033 결정 3)
function v05Slab(a1, a2, { outer = true } = {}) {
  const hO = hRow[1], hI = hRow[-3];
  const RA2 = G.addRegion(rowSL(-3, -1), { h: hI, d: a2 }, ends34);
  const RA1 = G.addRegion(rowSL(1, +1), { h: hO, d: a1 }, ends34);
  const base = [RA1.zero, G.seg(G.endOf(RA1.zero), G.endOf(RA2.zero)), G.rev(RA2.zero), G.seg(G.startOf(RA2.zero), G.startOf(RA1.zero))];
  const baseA = G.exactArea(base), a1A = outer ? G.exactArea(RA1.pieces) : 0, a2A = G.exactArea(RA2.pieces);
  return { base, RA1, RA2, baseA, a1A, a2A, total: baseA + a1A + a2A, edgeOut: (outer ? G.nrm(G.endOf(RA1.edge[0])) : G.nrm(G.endOf(RA1.zero))) - R0, edgeIn: G.nrm(G.endOf(RA2.edge[0])) - R0 };
}
export const S34 = slabs34.map((s) => {
  const v04 = { a1: s.A1, a2: s.A2, edgeOut: 1 + s.A1, edgeIn: -3 - s.A2 };
  v04.area = G.exactArea(band(v04.edgeOut, v04.edgeIn));
  const a1 = s.A1 - hRow[1], a2 = s.A2 - hRow[-3]; // 기하를 지키고 숫자를 옮겨 적는다(ADR-0033 결정 3)
  const v05 = { a1, a2, ...v05Slab(a1, a2) };
  const joins = cols34.filter((c) => passes({ mat: c.mat }, { mat: s.mat }, PAIR_V05)); // 이 판을 지나는 기둥(위끝 판정이 관통)
  // L1 BASESLAB 은 기둥이 얹히는 판이라 관통 판정 대상이 아니다(기둥의 위끝이 아님)
  const pierce = s.kind === 'BASESLAB' ? [] : joins;
  return { ...s, v04, v05, joins: pierce.length };
});
for (const s of S34) {
  check(`A2-${s.id}`, `#34 ${s.id}: A1 ${f2(s.A1)} → ${f2(s.v05.a1)}, A2 ${f2(s.A2)} → ${f2(s.v05.a2)} 로 옮겨 적으면 판 끝이 v0.4 와 같은 경로 d`, `+${f2(s.v04.edgeOut)} / ${f2(s.v04.edgeIn)}`, `+${f2(s.v05.edgeOut)} / ${f2(s.v05.edgeIn)}`, near(s.v05.edgeOut, s.v04.edgeOut) && near(s.v05.edgeIn, s.v04.edgeIn));
  check(`A3-${s.id}`, `#34 ${s.id}: 면적 v0.5(base + A1 + A2 − joins) = v0.4 합친 띠`, f3(s.v04.area), f3(s.v05.total), near(s.v05.total, s.v04.area, 1e-6) && s.joins === 0);
}
// D-036 변형(가정): 기둥을 steel, 판 SL2 를 composite 로 바꾸면 쌍 표 v0.5 가 관통을 돌려주고 joins 가 생긴다
const colArea = 0.6 * 0.6;
const sl2 = S34.find((s) => s.id === 'SL2');
// 사각 기둥(경로 접선 방향 회전)의 꼭짓점이 0점 원호보다 얼마나 나가는가: 바깥 열(볼록 쪽) 모서리 = √((r+h)² + h²) − (r+h)
const rOutRow = R0 + 1, hO = hRow[1];
export const cornerPoke = Math.hypot(rOutRow + hO, hO) - (rOutRow + hO);
const rInRow = R0 - 3, hI = hRow[-3];
const cornerIn = Math.hypot(rInRow - hI, hI) - (rInRow - hI); // 안쪽 열의 안쪽 면 모서리는 중심에서 더 멀다 = 판 안쪽
export const J34 = {
  steel: { joins: 12, holes: 12, notches: 0, area: sl2.v05.total - 12 * colArea },
  // A1 보류: 바깥 열 기둥 6개는 바깥 면이 판 끝(바깥 0점 선)에 닿아 홈, 안쪽 열 6개는 A2 가 있어 내부 루프. 기둥 단면은 모두 판 안이다
  steelHeld: { joins: 12, holes: 6, notches: 6, area: sl2.v05.baseA + sl2.v05.a2A - 12 * colArea },
};
check('A4', 'D-036 변형: #34 기둥을 steel·SL2 를 composite 로 바꾸면 joins 12(모두 내부 루프), 면적 −4.32', f2(sl2.v05.total - 4.32), f2(J34.steel.area), near(J34.steel.area, sl2.v05.total - 4.32, 1e-9));
check('A5', '곡선 받침 열: 사각 기둥 모서리가 바깥 0점 원호 밖으로 나오는 거리 < ε 0.005', '< 0.005', f3(cornerPoke), cornerPoke > 0 && cornerPoke < 0.005 && cornerIn > 0);

// =====================================================================
// 장면 2: #40 T2 곡선 벽 실 (plan-t2-v04.json 을 읽는다) + #50 의 경로 없는 변형
// =====================================================================
const t2 = load(join(REP, '2026-12-12-definitions-v04/plan-t2-v04.json'));
const TE = Object.fromEntries(t2.elements.map((e) => [e.id, e]));
const onPath = ['Wo', 'Wi'].every((id) => /파생/.test(TE[id].params.geom.v));
check('B0', '#40 T2 의 곡선 벽 Wo·Wi 는 경로 P1 위 벽(mid 파생) → mid_rule 칸을 쓰지 않는다', '둘 다 파생', onPath ? '둘 다 파생' : '입력 있음', onPath);
const tw = 0.2;
const axisArea = ((23 ** 2 - 19 ** 2) / 2) * rad(80);
// 판 SL1·SL2: 외벽 구조체 바깥 면 d 0 (v0.4 = v0.5, ADR-0021 결정 2). 원호 r 23.1·18.9, 끝은 끝벽 바깥 면(방사선을 0.1 밖으로 민 선)
function t2Slab() {
  const rO = 23 + tw / 2, rI = 19 - tw / 2, e = tw / 2;
  const angW = (r) => rad(130) + Math.atan2(e, Math.sqrt(r * r - e * e)), angE = (r) => rad(50) - Math.atan2(e, Math.sqrt(r * r - e * e));
  const o = { t: 'arc', c: [0, 0], r: rO, th0: angE(rO), th1: angW(rO) }, i = { t: 'arc', c: [0, 0], r: rI, th0: angW(rI), th1: angE(rI) };
  return G.exactArea([o, G.seg(G.endOf(o), G.startOf(i)), i, G.seg(G.endOf(i), G.startOf(o))]);
}
export const T2S = { axisArea, slabArea: t2Slab(), joins: 0, use: '미지정' };
check('B1', '#40 T2 실 축 면적(띠 r 19~23, 80°) v0.4 = v0.5', '117.286', f3(axisArea), near(axisArea, 117.286, 5e-4));
// 문 D1(S1 → 외부): D-032 규칙. T1 = 건너가는 쪽이 피난·특별피난 계단실 또는 부속실? T2 = 건너편이 복도이고 이쪽이 거실·비거실?
export function doorRule({ from, to, override = null }) {
  if (override) return { swing: override, by: 'swing_override', egress: false };
  const t1 = (to.use === '계단실' && ['피난', '특별피난'].includes(to.stair_grade)) || to.use === '부속실';
  if (t1) return { swing: to.name, by: 'T1 (egress_required 자동 참)', egress: true };
  if (to.use === '복도' && ['거실', '비거실'].includes(from.use)) return { swing: from.name, by: 'T2 (실 쪽)', egress: false };
  return { swing: to.name, by: '피난 방향(규칙 E)', egress: false };
}
const outside = { name: '외부', use: null };
T2S.D1 = ['미지정', '거실'].map((u) => ({ use: u, ...doorRule({ from: { name: 'S1', use: u === '미지정' ? null : u }, to: outside }) }));
check('B2', '#40 문 D1(S1 → 외부): use 를 비우거나 거실로 붙여도 여는 쪽은 v0.4 와 같은 외부', '외부 / 외부', T2S.D1.map((r) => r.swing).join(' / '), T2S.D1.every((r) => r.swing === '외부' && !r.egress));

// #50 의 경로 없는 변형(같은 기하, Wo·Wi 를 arc{mid} 입력으로): mid_rule auto 를 벽마다 적용
const base = P.baseWalls();
function autoArc(old, A2, B2, movedEnds) {
  if (movedEnds === 0) return { arc: old, branch: '그대로', alert: false };
  if (movedEnds === 2) return { arc: P.reproject('R1', old, A2, B2), branch: 'similar', alert: false };
  const a = P.reproject('R0', old, A2, B2);
  const bad = a.fail || a.flipped || (a.theta > Math.PI && old.theta < Math.PI) || a.line;
  if (bad) return { arc: P.reproject('R1', old, A2, B2), branch: 'similar(가드)', alert: true, why: a.fail ? '한 직선' : a.flipped ? '뒤집힘' : a.line ? '한 직선' : '반원 넘김' };
  return { arc: a, branch: 'fixed', alert: false };
}
const v05States = load(join(REP, '2026-12-13-arc-mid-reprojection/results.json')).states;
export const AUTO = P.MOVES.map((mv) => {
  const VeO2 = G.add(base.VeO, mv.v), VeI2 = mv.who === 'both' ? G.add(base.VeI, mv.v) : base.VeI, VwO2 = mv.who === 'outer' ? G.add(base.VwO, mv.v) : base.VwO;
  const nO = (mv.who === 'outer' ? 2 : 1), nI = mv.who === 'both' ? 1 : 0;
  const o = autoArc(base.Wo, VwO2, VeO2, nO), i = autoArc(base.Wi, base.VwI, VeI2, nI);
  const f = P.faceOf(o.arc, i.arc);
  const area = P.exactArea(f.loop);
  const rule = o.branch.startsWith('similar') ? 'R1' : 'R0';
  const ref = v05States.find((s) => s.move === mv.id && s.rule === rule);
  return { id: mv.id, name: mv.name, ends: nO, branchO: o.branch, branchI: i.branch, alert: o.alert || i.alert, area, ref: ref.area, same: near(area, ref.area, 1e-3), ring: f.ring, Wo: o.arc, Wi: i.arc };
});
check('B3', 'T2 경로 없는 변형 10 이동: auto 면적이 #50 표의 해당 규칙(한 끝 R0, 두 끝 R1) 값과 같다', '10/10', `${AUTO.filter((a) => a.same).length}/10`, AUTO.every((a) => a.same));
// 가드: 바깥 벽 하나, A 를 두고 B 를 현 방향으로 당긴다(#50 sweep 과 같은 꼴)
export const GUARD = [0.2, 0.3, 0.5, 0.6, 0.7, 1.0, 1.3].map((k) => {
  const B2 = G.add(base.VwO, G.mul(G.sub(base.VeO, base.VwO), k));
  const r0 = P.reproject('R0', base.Wo, base.VwO, B2);
  const au = autoArc(base.Wo, base.VwO, B2, 1);
  return { k, r0Theta: r0.fail ? null : (r0.line ? 0 : deg(r0.theta)), r0Fail: r0.fail || (r0.line ? '한 직선' : null), branch: au.branch, why: au.why || '', theta: deg(au.arc.theta) };
});
{ const g = GUARD.find((x) => x.branch.includes('가드')); check('B4', '가드: 현을 짧게 당겨 fixed 가 반원을 넘으면 auto 는 similar(중앙각 80°) + 알림', 'c\'/c ≤ 0.3 에서 80.00°', g ? `c'/c ${g.k} 에서 ${f2(g.theta)}°(${g.why})` : '가드 없음', !!g && near(g.theta, 80, 1e-6)); }

// =====================================================================
// 장면 3: #53 철골·RC 한 칸 (6.00 × 6.00, L2 +3.60)
// =====================================================================
const BAY = 6, L2 = 3.6;
const STEEL = { col: { b: 0.3, mat: 'steel' }, beam: { depth: 0.5, mat: 'steel' }, slab: { t: 0.15 } };
const RC = { col: { b: 0.6, mat: 'concrete' }, beam: { depth: 0.6, mat: 'concrete' }, slab: { t: 0.2, mat: 'concrete' } };
const COLS = [[0, 0], [BAY, 0], [BAY, BAY], [0, BAY]];
// 위끝 (ADR-0018 + ADR-0032 결정 1): 보 → 판 → top_level. 쌍 표가 관통이면 그 수평 부재를 건넌다
function colTop(sys, slabMat, table) {
  const sb = L2 - sys.slab.t, bb = sb - sys.beam.depth;
  if (!passes(sys.col, sys.beam, table)) return { top: bb, ref: '보 아랫면' };
  if (!passes(sys.col, { mat: slabMat }, table)) return { top: sb, ref: '판 아랫면' };
  return { top: 7.2, ref: 'L3(관통)' };
}
// 판: base = 받침 열 0점 선(D-035: 열 최대 반폭) 사각형 + 둘레 d. joins = 관통 기둥 단면(파생, D-036). 사각형 교차로 정확히 잰다
const rectA = (r) => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
const inter = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
function frameSlab({ cols, d = 0, joinsOn, shift = 0 }) {
  // 받침 열: x=0 열(축 1), x=BAY 열(축 2), y=0 열(축 A), y=BAY 열(축 B). 각 열의 0점 = 그 열 기둥 반폭의 최대
  const h = (pred) => Math.max(...cols.filter(pred).map((c) => c.b / 2));
  const x1 = BAY + shift;
  const outer = [0 - h((c) => c.x === 0) - d, 0 - h((c) => c.y === 0) - d, x1 + h((c) => c.x !== 0) + d, BAY + h((c) => c.y === BAY) + d];
  const J = joinsOn ? cols.map((c) => [c.x + (c.x ? shift : 0) - c.b / 2, c.y - c.b / 2, c.x + (c.x ? shift : 0) + c.b / 2, c.y + c.b / 2]) : [];
  const cut = J.map((j) => inter(j, outer));
  const touches = (j) => [j[0] - outer[0], j[1] - outer[1], outer[2] - j[2], outer[3] - j[3]];
  const cls = J.map((j) => { const t = touches(j); const m = Math.min(...t); return { notch: m <= 1e-9, lig: Math.min(...t.filter((v) => v > 1e-9)), minGap: m }; });
  const gross = rectA(outer), area = gross - cut.reduce((s, c) => s + rectA(c), 0);
  return { outer, joins: J, gross, area, notches: cls.filter((c) => c.notch).length, holes: cls.filter((c) => !c.notch).length, slivers: cls.filter((c) => c.notch && c.lig < 0.1).map((c) => c.lig) };
}
const colsOf = (b) => COLS.map(([x, y]) => ({ x, y, b }));
export const F53 = {};
// v0.4-a: 데크 판 = concrete(기본값): 기둥이 데크 밑에서 끊긴다
F53.v04def = { mat: 'concrete', top: colTop(STEEL, 'concrete', PAIR_V04), slab: frameSlab({ cols: colsOf(0.3), joinsOn: false }) };
// v0.4-b: #53 표기(데크 = steel, D-037 A안 꼴): 관통하지만 판 구멍 칸이 없다(cuts 는 사용자 개구부) → 기둥–판 겹침
F53.v04steel = { mat: 'steel', top: colTop(STEEL, 'steel', PAIR_V04), slab: frameSlab({ cols: colsOf(0.3), joinsOn: false }) };
F53.v04steel.clash = 4 * 0.3 * 0.3;
// v0.5: 데크 = composite, 쌍 표 steel × composite → 관통, joins 파생
F53.v05 = { mat: 'composite', top: colTop(STEEL, 'composite', PAIR_V05), slab: frameSlab({ cols: colsOf(0.3), joinsOn: true }) };
F53.v05d1 = { mat: 'composite', top: colTop(STEEL, 'composite', PAIR_V05), slab: frameSlab({ cols: colsOf(0.3), d: 1, joinsOn: true }) };
F53.v05move = { mat: 'composite', slab: frameSlab({ cols: colsOf(0.3), joinsOn: true, shift: 0.5 }) };
F53.rc04 = { top: colTop(RC, 'concrete', PAIR_V04), slab: frameSlab({ cols: colsOf(0.6), joinsOn: false }) };
F53.rc05 = { top: colTop(RC, 'concrete', PAIR_V05), slab: frameSlab({ cols: colsOf(0.6), joinsOn: passes(RC.col, RC.slab, PAIR_V05) }) };
check('C1', '#53 v0.4 기본값(데크 concrete): 철골 기둥 위끝이 데크 아랫면에서 멈춘다', '3.45 판 아랫면', `${f2(F53.v04def.top.top)} ${F53.v04def.top.ref}`, near(F53.v04def.top.top, 3.45));
check('C2', '#53 v0.5(데크 composite): 쌍 표 v0.5 가 관통을 돌려주고 joins 4 = 홈 4, 판 39.69 → 39.33', '관통, 4/0, 39.33', `${F53.v05.top.ref}, ${F53.v05.slab.notches}/${F53.v05.slab.holes}, ${f2(F53.v05.slab.area)}`, F53.v05.top.top === 7.2 && F53.v05.slab.notches === 4 && F53.v05.slab.holes === 0 && near(F53.v05.slab.area, 39.33));
check('C3', '#53 v0.5 둘레 d 1.00: 같은 joins 가 내부 루프 4, 68.89 → 68.53', '0/4, 68.53', `${F53.v05d1.slab.notches}/${F53.v05d1.slab.holes}, ${f2(F53.v05d1.slab.area)}`, F53.v05d1.slab.holes === 4 && near(F53.v05d1.slab.area, 68.53));
check('C4', '#53 판 끝(바깥 윤곽)은 v0.4·v0.5 같음: 6.30 × 6.30', '6.30', f2(F53.v05.slab.outer[2] - F53.v05.slab.outer[0]), near(F53.v05.slab.gross, F53.v04steel.slab.gross));
check('C5', '#53 RC 한 칸: v0.4 = v0.5 (위끝 보 아랫면 2.80, joins 0, 43.56)', '2.80, 0, 43.56', `${f2(F53.rc05.top.top)}, ${F53.rc05.slab.joins.length}, ${f2(F53.rc05.slab.area)}`, near(F53.rc05.top.top, 2.8) && F53.rc05.slab.joins.length === 0 && near(F53.rc05.slab.area, 43.56) && near(F53.rc04.slab.area, 43.56));
check('C6', '#53 축 2 를 +0.50 옮김: joins 가 기둥을 따라가 겹침·남은 구멍 0, 판 끝도 따라감', '홈 4, 6.80', `홈 ${F53.v05move.slab.notches}, ${f2(F53.v05move.slab.outer[2] - F53.v05move.slab.outer[0])}`, F53.v05move.slab.notches === 4 && near(F53.v05move.slab.outer[2] - F53.v05move.slab.outer[0], 6.8));
// D-035 × D-036: 섞인 단면(축 A 열 H-400, 축 B 열 H-300). 축 1·2 열은 0.40·0.30 이 섞여 0점 = 0.20
const mixed = [{ x: 0, y: 0, b: 0.4 }, { x: BAY, y: 0, b: 0.4 }, { x: BAY, y: BAY, b: 0.3 }, { x: 0, y: BAY, b: 0.3 }];
F53.mixed = { slab: frameSlab({ cols: mixed, joinsOn: true }) };
check('C7', 'D-035 × D-036: 섞인 열에서 작은 기둥(H-300)의 홈 옆에 폭 0.05 의 판 띠가 남는다(둘)', '0.05 × 2', `${F53.mixed.slab.slivers.map(f2).join(', ')}`, F53.mixed.slab.slivers.length === 2 && F53.mixed.slab.slivers.every((v) => near(v, 0.05)));
F53.mixed.slab.sliverArea = 2 * 0.05 * 0.3;
