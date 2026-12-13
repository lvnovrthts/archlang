#!/usr/bin/env node
// #51 덧붙이는 영역 칸 v0.5 (D-030): 0점 = 받침 면, d 상수 | 등분 목록 + 보간(line | arc | nurbs).
// 세 시험 장면(사각 판 + 상수 발코니, 사각 판 + 등분 nurbs 발코니, #34 곡선 경로 판 + 캔틸레버)을 받침 열을 옮기고·휘고·지우며 계산하고,
// 검사를 돌리고, article.json 의 자리표시를 채워 data.json(도판 포함)과 results.json 을 쓴다.
// 사용법: node research/reports/2026-12-13-slab-adds-v05/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-13-slab-adds-v05
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from './adds.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const REP = join(DIR, '..');
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r3 = (v) => Math.round(v * 1000) / 1000;
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const f3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3);
const rad = (d) => (d * Math.PI) / 180;
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const checks = [];
function check(id, name, expected, got, pass) {
  checks.push({ id, name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${id} ${name} (기대 ${expected}, 얻음 ${got})`);
}
const EPS_DRAW = 0.01; // 도판용 폴리라인 허용 오차
const EPS_DCEL = 0.005; // 제안: DCEL·도면용 폴리라인 허용 오차(현과 곡선의 최대 거리)

// =====================================================================
// 장면 1·2: 사각 판. 격자 x 1(0) 2(6) 3(12), y A(0) B(4.5) C(9). 기둥 0.6 각, 반폭 h 0.3.
// =====================================================================
const H = 0.3;
const XS = [0, 6, 12], YB = 4.5, YC = 9;
const endsRect = { left: { p: [-H, 0], u: [0, 1] }, right: { p: [12 + H, 0], u: [0, 1] } };
const A_SPECS = {
  orig: { kind: 'line', p0: [0, 0], p1: [12, 0] },
  moved: { kind: 'line', p0: [0, -1.5], p1: [12, -1.5] },
  bent: { kind: 'arc', p0: [0, 0], mid: [6, -1.5], p1: [12, 0] },
};
const D_CONST = 1.5;
const D_LIST = [0, 0.9, 1.8, 2.4, 2.1, 1.2, 0]; // n = 6, 받침 기준선(끝 기둥 중심 사이 12 m)을 6 등분 → 2 m 마다
const basePieces = (zero, yTop) => {
  const a = G.startOf(zero), b = G.endOf(zero);
  return [zero, G.seg(b, [12 + H, yTop + H]), G.seg([12 + H, yTop + H], [-H, yTop + H]), G.seg([-H, yTop + H], a)];
};
function rectScene(add) {
  const out = {};
  for (const [k, spec] of Object.entries(A_SPECS)) {
    const sl = G.support(spec, -1);
    const R = G.addRegion(sl, { h: H, ...add }, endsRect);
    const base = basePieces(R.zero, YC);
    out[k] = { sl, R, base, baseA: G.exactArea(base), addA: G.exactArea(R.pieces) };
  }
  // 지움: A 열(기둥 셋)이 사라진다. base 는 B·C 열과 1·3 열에서 다시 만들어진다.
  const slB = G.support({ kind: 'line', p0: [0, YB], p1: [12, YB] }, -1);
  const RB = G.addRegion(slB, { h: H, ...add }, endsRect); // 다시 붙이기(가장 가까운 평행 받침 열 B) 정책
  const baseDel = basePieces(RB.zero, YC);
  out.del = { sl: slB, R: RB, base: baseDel, baseA: G.exactArea(baseDel), addA: 0, reattachA: G.exactArea(RB.pieces) };
  return out;
}
const S1 = rectScene({ d: D_CONST });
const S2 = rectScene({ d: D_LIST, interp: 'nurbs' });

check('K1', '장면 1 상수 발코니 면적 = (12 + 2×0.30) × 1.50', '18.900', f3(S1.orig.addA), near(S1.orig.addA, 12.6 * 1.5, 1e-9));
check('K2', '장면 1 기본 윤곽 면적 = 12.60 × 9.60', '120.960', f3(S1.orig.baseA), near(S1.orig.baseA, 12.6 * 9.6, 1e-9));
check('K3', '장면 1 A 를 1.5 옮기면 발코니 면적은 그대로, 판 끝은 y −1.5 −0.3 −1.5', 'y −3.30, 18.900', `y ${f2(G.endOf(S1.moved.R.edge[0])[1])}, ${f3(S1.moved.addA)}`, near(S1.moved.addA, 18.9, 1e-9) && near(G.endOf(S1.moved.R.edge[0])[1], -3.3));
// nurbs 곡선이 등분점을 지난다
const thruErr = (R) => Math.max(...R.Q.map((q, k) => G.nrm(G.sub(G.bsEval(R.B, R.B.u[k]), q))));
check('N1', '장면 2 nurbs 곡선이 등분점 7개를 지난다(최대 거리)', '< 1e-9 m', thruErr(S2.orig.R).toExponential(1), thruErr(S2.orig.R) < 1e-9);
const polyNear = (P, q) => Math.min(...P.slice(1).map((b, i) => { const a = P[i], ab = G.sub(b, a), t = Math.max(0, Math.min(1, G.dot(G.sub(q, a), ab) / G.dot(ab, ab))); return G.nrm(G.sub(q, G.add(a, G.mul(ab, t)))); }));
{ const P = G.piecePts(S2.orig.R.edge[1], EPS_DCEL); const e = Math.max(...S2.orig.R.Q.map((q) => polyNear(P, q))); check('N2', `폴리라인(ε ${EPS_DCEL})도 등분점을 지난다(꼭짓점에 든다)`, '< 1e-9 m', e.toExponential(1), e < 1e-9); }
// 균등 매개변수 + 곧은 받침 → x(u) 가 선형(곡선이 받침 위의 함수 그래프)
{ const B = S2.orig.R.B; let e = 0; for (let i = 0; i <= 200; i++) { const u = i / 200; e = Math.max(e, Math.abs(G.bsEval(B, u)[0] - 12 * u)); } check('N3', '곧은 받침에서 균등 매개변수 곡선은 x = 12u (받침 위 거리와 같은 눈금)', '< 1e-9 m', e.toExponential(1), e < 1e-9); }
// 옮기면 그대로 따라감
{ const a = S2.orig.R.B, b = S2.moved.R.B; let e = 0; for (let i = 0; i <= 100; i++) { const u = i / 100; const p = G.bsEval(a, u), q = G.bsEval(b, u); e = Math.max(e, G.nrm(G.sub(G.sub(q, p), [0, -1.5]))); } check('N4', '받침 열 A 를 y −1.5 로 옮기면 곡선이 (0, −1.5) 만큼 그대로 따라간다', '< 1e-9 m', e.toExponential(1), e < 1e-9); }
// 휘면 등분점이 호 길이 등분 + 법선 위
{ const R = S2.bent.R, sl = S2.bent.sl; const e = Math.max(...R.Q.map((q, i) => { const pr = G.project(sl, q); return Math.abs(pr.s - (sl.L * i) / 6) + Math.abs(pr.off - H - D_LIST[i]); })); check('N5', `받침 열 A 를 세 점 호로 휘면 등분점은 호 길이 ${f3(S2.bent.sl.L)} 의 6 등분점에서 법선으로 0.30 + d`, '< 1e-9', e.toExponential(1), e < 1e-9 && thruErr(R) < 1e-9); }

// 보간 셋 비교(질문 2), 조정점 비교(질문 3), 음수(질문 4)
const slA = S2.orig.sl;
const interpA = {};
for (const ip of ['line', 'arc', 'nurbs']) interpA[ip] = G.addRegion(slA, { h: H, d: D_LIST, interp: ip }, endsRect);
const areaI = Object.fromEntries(Object.entries(interpA).map(([k, R]) => [k, G.exactArea(R.pieces)]));
check('K4', 'line 보간 면적 = 사다리꼴 합 2 × Σ 내부 d', f3(2 * (0.9 + 1.8 + 2.4 + 2.1 + 1.2)), f3(areaI.line), near(areaI.line, 2 * 8.4, 1e-9));
const chordB = G.interpolate(interpA.nurbs.Q, { params: 'chord' });
const ctrlB = G.controlCurve(interpA.nurbs.Q);
const dAt = (B, x) => { let a = 0, b = 1; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (G.bsEval(B, m)[0] < x) a = m; else b = m; } return -G.bsEval(B, (a + b) / 2)[1] - H; };
const ctrlD = D_LIST.map((_, i) => dAt(ctrlB, 2 * i));
const ctrlDev = Math.max(...ctrlD.map((d, i) => Math.abs(d - D_LIST[i])));
const chordDev = (() => { let e = 0; for (let i = 0; i <= 120; i++) { const x = (12 * i) / 120; e = Math.max(e, Math.abs(dAt(chordB, x) - dAt(interpA.nurbs.B, x))); } return e; })();
check('N6', '같은 d 목록을 조정점으로 쓰면 등분점에서 d 가 어긋난다(점 3, x 6)', '≠ 2.40', f2(ctrlD[3]), Math.abs(ctrlD[3] - 2.4) > 0.05);
const D_SPIKE = [0, 0, 0, 2.4, 0, 0, 0];
const spike = G.addRegion(slA, { h: H, d: D_SPIKE, interp: 'nurbs' }, endsRect);
const spikeRaw = G.piecePts(spike.edge[1], 0.001);
const spikeMin = Math.min(...spikeRaw.map((p) => -p[1] - H));
const spikeClamp = G.clampEdge(slA, H, spikeRaw);
const zeroPts = G.piecePts(spike.zero, 0.001);
const spikeRawA = (() => { const P = [...zeroPts, ...spikeRaw.slice().reverse()]; let s = 0; for (let i = 0; i < P.length; i++) s += G.crs(P[i], P[(i + 1) % P.length]); return s / 2; })(); // 부호 있는 면적(넘친 부분은 빠짐)
const spikeClampA = G.shoelace([...zeroPts, ...spikeClamp.pts.slice().reverse()]);
check('N7', '0 이 이어진 d 목록 [0,0,0,2.4,0,0,0] 의 nurbs 는 0점 선 안으로 넘친다', '< 0', f2(spikeMin), spikeMin < -0.05);
let negErr = ''; try { G.addRegion(slA, { h: H, d: [0, -0.5, 0], interp: 'nurbs' }, endsRect); } catch (e) { negErr = e.message; }
check('N8', '음수 d 는 입력에서 거절된다', '오류', negErr ? '오류' : '통과됨', !!negErr);

// 허용 오차와 면적(질문 5)
const exactN = G.exactArea(S2.orig.R.pieces);
const TOLS = [0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0001];
const tolRows = TOLS.map((e) => { const P = G.polyOf(S2.orig.R.pieces, e); const a = G.shoelace(P); return { eps: e, verts: G.piecePts(S2.orig.R.edge[1], e).length, area: a, err: Math.abs(a - exactN) }; });
check('T1', '허용 오차를 줄이면 폴리라인 면적이 정확한 면적(그린 정리 + 가우스 적분)으로 수렴한다', '오차가 단조 감소하고 모든 ε 에서 오차 ≤ ε × 곡선 길이(약 13 m)', tolRows.map((r) => r.err.toExponential(1)).join(' → '), tolRows.every((r, i) => (i === 0 || r.err <= tolRows[i - 1].err + 1e-12) && r.err <= r.eps * 13));
{ const P = G.piecePts(S2.orig.R.edge[1], EPS_DCEL); let e = 0; for (let i = 0; i <= 2000; i++) e = Math.max(e, polyNear(P, G.bsEval(S2.orig.R.B, i / 2000))); check('T2', `ε ${EPS_DCEL} 폴리라인과 곡선의 최대 거리 ≤ ε`, `≤ ${EPS_DCEL}`, f3(e), e <= EPS_DCEL + 1e-9); }
{ const dense = (() => { const P = []; for (let i = 0; i <= 20000; i++) P.push(G.bsEval(S2.orig.R.B, i / 20000)); return P; })(); const P = [...G.piecePts(S2.orig.R.zero, 1e-6), ...dense.slice().reverse()]; const a = G.shoelace(P); check('T3', '정확한 면적을 균등 표본 20001 점 폴리라인으로 다시 잰다', f3(exactN), f3(a), Math.abs(a - exactN) < 1e-4); }

// =====================================================================
// 장면 3: #34 곡선 경로 판(plan-curved-v04.json 을 읽는다)
// =====================================================================
const cur = load(join(REP, '2026-12-12-definitions-v04/plan-curved-v04.json'));
const CE = Object.fromEntries([...cur.conditions, ...cur.orders, ...cur.elements].map((e) => [e.id, e]));
const cp = (id, k) => { let e = CE[id]; while (e) { if (e.params && k in e.params) return e.params[k].v; e = e.same_as ? CE[e.same_as] : null; } };
const M1 = { rin: cp('M1', 'r_in'), rout: cp('M1', 'r_out'), t0: cp('M1', 't0') ?? cp('M1', 'theta_start'), t1: cp('M1', 'theta_end') };
const R0 = (M1.rin + M1.rout) / 2, SW0 = M1.t0 - M1.t1, L0 = R0 * rad(SW0);
const colB = cp('C01', 'b');
const H3 = colB / 2;
const SL2 = cp('SL2', 'outline');
const A1v4 = SL2.adds.find((a) => a.id === 'A1'), A2v4 = SL2.adds.find((a) => a.id === 'A2');
const ROWS = [-3, 1];
check('K5', '#34 장면을 v0.4 plan 에서 읽음: 경로 r 21, 80°, 받침 열 d −3·+1, 기둥 0.60 각, A1 3.00·A2 2.00', 'r 21, 80°, 0.60, 3/2', `r ${R0}, ${SW0}°, ${f2(colB)}, ${A1v4.d}/${A2v4.d}`, R0 === 21 && SW0 === 80 && colB === 0.6 && A1v4.d === 3 && A2v4.d === 2);
// v0.5 로 다시 적기: 0점 = 받침 면(열 중심 + 0.30). 기하 보존 규칙 → A1 d = 3.00 − 0.30, A2 d = 2.00 − 0.30
const A1d = A1v4.d - H3, A2d = A2v4.d - H3;
function curvedScene({ R = R0, sweep = SW0, rows = ROWS, outer = true, a1 = A1d, reattach = false } = {}) {
  const t0 = 90 + sweep / 2, t1 = 90 - sweep / 2;
  const row = (d, side) => { const r = R + d; const P = (t) => [r * Math.cos(rad(t)), r * Math.sin(rad(t))]; return G.support({ kind: 'arc', p0: P(t0), mid: P(90), p1: P(t1) }, side); };
  const ends = { left: { p: G.mul([-Math.sin(rad(t0)), Math.cos(rad(t0))], H3), u: [Math.cos(rad(t0)), Math.sin(rad(t0))] }, right: { p: G.mul([Math.sin(rad(t1)), -Math.cos(rad(t1))], H3), u: [Math.cos(rad(t1)), Math.sin(rad(t1))] } };
  const inner = row(rows[0], -1);
  const RA2 = G.addRegion(inner, { h: H3, d: A2d }, ends);
  const o = { R, sweep, t0, t1, rows, ends, A2: RA2, A2A: G.exactArea(RA2.pieces) };
  if (outer) {
    const out = row(rows[1], +1);
    const RA1 = G.addRegion(out, { h: H3, d: a1 }, ends);
    o.A1 = RA1; o.A1A = G.exactArea(RA1.pieces);
    o.base = [RA1.zero, G.seg(G.endOf(RA1.zero), G.endOf(RA2.zero)), G.rev(RA2.zero), G.seg(G.startOf(RA2.zero), G.startOf(RA1.zero))];
  } else {
    // 바깥 받침 열을 지움: 남은 받침 열 하나의 양쪽 면이 base(띠)
    const innerOut = row(rows[0], +1);
    const zOut = G.addRegion(innerOut, { h: H3, d: 0 }, ends).zero;
    o.base = [zOut, G.seg(G.endOf(zOut), G.endOf(RA2.zero)), G.rev(RA2.zero), G.seg(G.startOf(RA2.zero), G.startOf(zOut))];
    if (reattach) { const RA1 = G.addRegion(innerOut, { h: H3, d: a1 }, ends); o.A1 = RA1; o.A1A = G.exactArea(RA1.pieces); }
  }
  o.baseA = G.exactArea(o.base);
  o.total = o.baseA + (o.A1A || 0) + o.A2A;
  o.edgeR = o.A1 ? G.nrm(G.endOf(o.A1.edge[0])) : null;
  return o;
}
const C3 = { orig: curvedScene(), moved: curvedScene({ rows: [-3, 1.5] }), bent: curvedScene({ R: 15, sweep: (L0 / 15) * (180 / Math.PI) }), del: curvedScene({ outer: false }), delRe: curvedScene({ outer: false, reattach: true }), alt300: curvedScene({ a1: A1v4.d }) };
// v0.4 합친 윤곽(경로 d −5 ~ +4 의 띠)과 비교
const v04Union = (() => { const sc = C3.orig; const path = G.support({ kind: 'arc', p0: [R0 * Math.cos(rad(sc.t0)), R0 * Math.sin(rad(sc.t0))], mid: [0, R0], p1: [R0 * Math.cos(rad(sc.t1)), R0 * Math.sin(rad(sc.t1))] }, +1); const sO = [G.meetS(path, 4, sc.ends.left, 0), G.meetS(path, 4, sc.ends.right, path.L)], sI = [G.meetS(path, -5, sc.ends.left, 0), G.meetS(path, -5, sc.ends.right, path.L)]; const o = G.offsetPiece(path, 4, sO[0], sO[1]), i = G.offsetPiece(path, -5, sI[0], sI[1]); return G.exactArea([o, G.seg(G.endOf(o), G.endOf(i)), G.rev(i), G.seg(G.startOf(i), G.startOf(o))]); })();
check('K6', '#34 A1 을 받침 면에서 2.70 으로 다시 적으면 판 끝은 v0.4 와 같은 경로 d +4.00', 'd +4.00', `d +${f2(C3.orig.edgeR - R0)}`, near(C3.orig.edgeR - R0, 4));
check('K7', '#34 SL2 의 base + A1 + A2 면적 = v0.4 합친 윤곽(d −5 ~ +4 띠) 면적', f3(v04Union), f3(C3.orig.total), near(C3.orig.total, v04Union, 1e-6));
check('K8', '받침 면에서 3.00 으로 옮기면(대안) 판 끝이 0.30 더 나간다', 'd +4.30', `d +${f2(C3.alt300.edgeR - R0)}`, near(C3.alt300.edgeR - R0, 4.3));
check('K9', '바깥 받침 열을 d +1.5 로 옮기면 판 끝 d +4.50 (v0.4 검사 K5 와 같은 값)', 'd +4.50', `d +${f2(C3.moved.edgeR - R0)}`, near(C3.moved.edgeR - R0, 4.5));
check('K10', `경로를 r 15 로 휘면(호 길이 ${f2(L0)} 유지, ${f2(C3.bent.sweep)}°) 판 끝은 경로 d +4.00 을 지킨다`, 'd +4.00', `d +${f2(C3.bent.edgeR - 15)}`, near(C3.bent.edgeR - 15, 4));
check('K11', '바깥 받침 열을 지우고 A1 을 남은 열에 다시 붙이면 판 끝은 경로 d 0.00', 'd 0.00', `d ${f2(C3.delRe.edgeR - R0)}`, near(C3.delRe.edgeR - R0, 0));

// 질문 1: 단면이 섞인 받침 열
const MIX = [{ x: 0, kind: 'sq', b: 0.6 }, { x: 6, kind: 'sq', b: 0.9 }, { x: 12, kind: 'circ', b: 0.5 }];
const half = (c) => c.b / 2;
const hMax = Math.max(...MIX.map(half)), hRep = half(MIX[0]);
const mixEnds = { left: { p: [-half(MIX[0]), 0], u: [0, 1] }, right: { p: [12 + half(MIX[2]), 0], u: [0, 1] } };
const mixA = G.addRegion(slA, { h: hMax, d: D_CONST }, mixEnds);
const mixC = G.addRegion(slA, { h: hRep, d: D_CONST }, mixEnds);
const perColZero = [[-half(MIX[0]), -half(MIX[0])], ...MIX.map((c) => [c.x, -half(c)]), [12 + half(MIX[2]), -half(MIX[2])]];
const perColEdge = perColZero.map(([x, y]) => [x, y - D_CONST]);
const protrudeRep = hMax - hRep;
const mixRows = [
  ['열 최대 반폭', hMax, '직선', 0, G.exactArea(mixA.pieces)],
  ['기둥마다', '0.25~0.45', '꺾인 선(기둥 면을 이음)', 0, G.shoelace([...perColZero, ...perColEdge.slice().reverse()])],
  ['대표 기둥(첫 기둥)', hRep, '직선', protrudeRep, G.exactArea(mixC.pieces)],
];
check('Q1', '대표 기둥 0.60 을 0점으로 잡으면 0.90 기둥이 판 끝 밖으로 나온다', '0.15', f2(protrudeRep), near(protrudeRep, 0.15));

// =====================================================================
// 결과 표
// =====================================================================
const sceneRow = (name, S, k, extra = '') => [name, k, f2(S[k].baseA), f2(S[k].addA), f2(S[k].baseA + S[k].addA), extra];
const areaTable = [
  sceneRow('1 상수', S1, 'orig'), sceneRow('1 상수', S1, 'moved'), sceneRow('1 상수', S1, 'bent'),
  ['1 상수', 'del', f2(S1.del.baseA), '0.00 (보류)', f2(S1.del.baseA), `다시 붙이면 +${f2(S1.del.reattachA)}`],
  sceneRow('2 nurbs', S2, 'orig'), sceneRow('2 nurbs', S2, 'moved'), sceneRow('2 nurbs', S2, 'bent'),
  ['2 nurbs', 'del', f2(S2.del.baseA), '0.00 (보류)', f2(S2.del.baseA), `다시 붙이면 +${f2(S2.del.reattachA)}`],
  ['3 #34', 'orig', f2(C3.orig.baseA), `${f2(C3.orig.A1A)} + ${f2(C3.orig.A2A)}`, f2(C3.orig.total), `판 끝 d +${f2(C3.orig.edgeR - R0)}`],
  ['3 #34', 'moved', f2(C3.moved.baseA), `${f2(C3.moved.A1A)} + ${f2(C3.moved.A2A)}`, f2(C3.moved.total), `판 끝 d +${f2(C3.moved.edgeR - R0)}`],
  ['3 #34', 'bent', f2(C3.bent.baseA), `${f2(C3.bent.A1A)} + ${f2(C3.bent.A2A)}`, f2(C3.bent.total), `판 끝 d +${f2(C3.bent.edgeR - 15)} (r 15)`],
  ['3 #34', 'del', f2(C3.del.baseA), `0.00 (보류) + ${f2(C3.del.A2A)}`, f2(C3.del.total), `다시 붙이면 A1 +${f2(C3.delRe.A1A)}, 판 끝 d ${f2(C3.delRe.edgeR - R0)}`],
];
const KN = { orig: '원래', moved: '옮김', bent: '휨', del: '지움(A1 보류)' };
areaTable.forEach((r) => { r[1] = KN[r[1]]; });

// =====================================================================
// 도판
// =====================================================================
const R3 = (pts) => pts.map((p) => [r3(p[0]), r3(p[1])]);
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: R3(points), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: R3([labelAt])[0] } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points: R3(points), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: R3([labelAt])[0] } : {}) });
const txt = (at, text, extra = {}) => ({ kind: 'text', at: R3([at])[0], text, size: 's', ...extra });
const dot = (at, text = '', role = 'accent') => ({ kind: 'dot', at: R3([at])[0], text, role });
const dim = (points, offset, text) => ({ kind: 'dim', points: R3(points), offset, ...(text !== undefined ? { text } : {}) });
const circ = (at, r, role) => ({ kind: 'circle', at: R3([at])[0], r, role });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function shift(s, dx, dy) { const m = (p) => [r3(p[0] + dx), r3(p[1] + dy)]; const o = { ...s }; if (o.points) o.points = o.points.map(m); if (o.at) o.at = m(o.at); if (o.labelAt) o.labelAt = m(o.labelAt); if (o.textAt) o.textAt = m(o.textAt); return o; }
const P = (pieces, e = EPS_DRAW) => G.polyOf(pieces, e);
const colSq = (c, t, b) => { const n = [-t[1], t[0]]; const k = (u, v) => [c[0] + t[0] * u + n[0] * v, c[1] + t[1] * u + n[1] * v]; return poly([k(-b / 2, -b / 2), k(b / 2, -b / 2), k(b / 2, b / 2), k(-b / 2, b / 2)], 'cut'); };

// 사각 판 장면 한 칸
function rectPanel(S, k, { label = 'A1', showQ = false } = {}) {
  const sc = S[k];
  const sh = [];
  const sl = k === 'del' ? null : sc.sl;
  sh.push(poly(P(sc.base), 'mass'));
  if (k !== 'del') sh.push(poly(P(sc.R.pieces), 'zone'));
  else sh.push(poly(P(S.orig.R.pieces), 'ghost'));
  // 축
  for (const x of XS) sh.push(pl([[x, k === 'del' ? 3.2 : -1.0], [x, 10]], 'axis'));
  for (const y of [YB, YC]) sh.push(pl([[-1, y], [13, y]], 'axis'));
  if (sl) sh.push(pl(sl.kind === 'line' ? [sl.at(-1), sl.at(sl.L + 1)] : P([G.offsetPiece(sl, 0, -1, sl.L + 1)]), 'axis'));
  // 기둥
  for (const y of [YB, YC]) for (const x of XS) sh.push(colSq([x, y], [1, 0], 0.6));
  if (sl) for (const s of [0, sl.L / 2, sl.L]) sh.push(colSq(sl.at(s), sl.tan(s), 0.6));
  if (sl) sh.push(pl(P([sc.R.zero]), 'accent'));
  if (showQ && k !== 'del' && sc.R.Q) sc.R.Q.forEach((q) => sh.push(dot(q)));
  sh.push(txt([-1.3, YC], 'C', { anchor: 'end' }), txt([-1.3, YB], 'B', { anchor: 'end' }));
  if (sl) sh.push(txt([-1.3, sl.at(0)[1]], 'A', { anchor: 'end' }));
  if (k === 'del') { const lo = Math.min(...P(S.orig.R.pieces).map((p) => p[1])); sh.push(txt([6, lo - 0.9], `${label} 보류`, { anchor: 'middle', role: 'ghost' })); }
  else { const lo = Math.min(...P(sc.R.pieces).map((p) => p[1])); sh.push(txt([6, lo - 0.9], label, { anchor: 'middle', role: 'accent' })); }
  return sh.map((s) => shift(s, 1.8, 6.0));
}
const RW = 15.4, RH = 16.4;
const rectFig = (S, opt) => [
  { title: '원래', width: RW, height: RH, shapes: rectPanel(S, 'orig', opt) },
  { title: 'A 를 1.5 옮김', width: RW, height: RH, shapes: rectPanel(S, 'moved', opt) },
  { title: 'A 를 휨', width: RW, height: RH, shapes: rectPanel(S, 'bent', opt) },
  { title: 'A 를 지움', width: RW, height: RH, shapes: rectPanel(S, 'del', opt) },
];

// 질문 1 그림
function mixPanel(mode) {
  const sh = [];
  const yTop = 3.0;
  const hz = mode === 'max' ? hMax : mode === 'rep' ? hRep : null;
  let zero, edge;
  if (mode === 'col') { zero = perColZero; edge = perColEdge; }
  else if (mode === 'wall') { zero = [[-0.3, -0.1], [12.3, -0.1]]; edge = zero.map(([x, y]) => [x, y - D_CONST]); }
  else { const R = mode === 'max' ? mixA : mixC; zero = P([R.zero]); }
  const xl = zero[0][0], xr = zero.at(-1)[0];
  sh.push(poly([...zero, [xr, yTop], [xl, yTop]], 'mass'));
  sh.push(poly(mode === 'col' || mode === 'wall' ? [...zero, ...edge.slice().reverse()] : P((mode === 'max' ? mixA : mixC).pieces), 'zone'));
  sh.push(pl([[-1, 0], [13, 0]], 'axis'));
  if (mode === 'wall') {
    sh.push(poly(rect(-0.3, -0.1, 12.3, 0.1), 'cut'));
    sh.push(poly(rect(-0.3, -0.25, 12.3, -0.1), 'ghost'));
  } else {
    for (const c of MIX) {
      if (c.kind === 'sq') sh.push(colSq([c.x, 0], [1, 0], c.b)); else sh.push(circ([c.x, 0], c.b / 2, 'cut'));
    }
  }
  sh.push(pl(zero, 'accent'));
  if (mode === 'rep') sh.push(txt([8.6, -0.95], '0.15 나옴', { anchor: 'start', role: 'accent' }), { kind: 'arrow', points: [[8.5, -0.85], [6.5, -0.42]], role: 'accent' });
  sh.push(txt([6, -2.85], mode === 'wall' ? '0점 = 구조체 면' : mode === 'col' ? '0점 = 기둥 면을 이음' : `0점 = 반폭 ${f2(hz)}`, { anchor: 'middle' }));
  return sh.map((s) => shift(s, 1.2, 3.5));
}

// 질문 2·3·4 그림: 받침 A 부근만
const near2 = (shapes) => shapes.map((s) => shift(s, 1.0, 4.1));
function interpPanel(ip) {
  const R = interpA[ip];
  const sh = [poly([[-H, -H], [12 + H, -H], [12 + H, 1.2], [-H, 1.2]], 'mass'), poly(P(R.pieces), 'zone'), pl([[-0.8, 0], [12.8, 0]], 'axis'), pl(P([R.zero]), 'accent')];
  for (const x of XS) sh.push(colSq([x, 0], [1, 0], 0.6));
  R.Q.forEach((q) => sh.push(dot(q)));
  return near2(sh);
}
function ctrlPanel(which) {
  const R = interpA.nurbs;
  const B = which === 'interp' ? R.B : ctrlB;
  const curve = []; for (let i = 0; i <= 240; i++) curve.push(G.bsEval(B, i / 240));
  const sh = [poly([[-H, -H], [12 + H, -H], [12 + H, 1.2], [-H, 1.2]], 'mass'), pl([[-0.8, 0], [12.8, 0]], 'axis'), pl(P([R.zero]), 'accent')];
  sh.push(pl(curve, 'accent'));
  if (which === 'ctrl') { sh.push(pl(R.Q, 'ghost')); sh.push(txt([6, -3.55], `점 3: d ${f2(ctrlD[3])} (목록 2.40)`, { anchor: 'middle', role: 'accent' })); }
  R.Q.forEach((q) => sh.push(dot(q)));
  for (const x of XS) sh.push(colSq([x, 0], [1, 0], 0.6));
  return near2(sh);
}
function spikePanel(mode) {
  const sh = [poly([[-H, -H], [12 + H, -H], [12 + H, 1.2], [-H, 1.2]], 'mass'), pl([[-0.8, 0], [12.8, 0]], 'axis')];
  if (mode === 'raw') { sh.push(pl(spikeRaw, 'accent')); const neg = spikeRaw.filter((p) => -p[1] - H < 0); sh.push(txt([1.6, 0.6], '넘침', { anchor: 'middle', role: 'accent' })); void neg; }
  if (mode === 'clamp') sh.push(poly([...zeroPts, ...spikeClamp.pts.slice().reverse()], 'zone'));
  if (mode === 'cut') { sh.push(poly([[7.5, -H], [10.5, -H], [10.5, 0.7], [7.5, 0.7]], 'space')); sh.push(pl([[7.5, -H], [7.5, 0.7], [10.5, 0.7], [10.5, -H]], 'accent')); sh.push(txt([9, -1.0], '뚫기 V1', { anchor: 'middle' })); }
  sh.push(pl(P([spike.zero]), mode === 'cut' ? 'beyond' : 'accent'));
  if (mode !== 'cut') spike.Q.forEach((q) => sh.push(dot(q)));
  for (const x of XS) sh.push(colSq([x, 0], [1, 0], 0.6));
  return near2(sh);
}

// 질문 5 그림: 허용 오차 대 면적 오차·꼭짓점 수(로그 눈금)
const F5 = [];
{
  const X = (e) => 1.2 + (Math.log10(0.1) - Math.log10(e)) * 4.2; // ε 0.1 → 1.2, 1e-4 → 13.8
  const Y = (err) => 1.0 + (Math.log10(err) + 6) * 1.35; // 1e-6 → 1.0, 1 → 9.1
  F5.push(pl([[1.0, 0.8], [14.2, 0.8]], 'note'), pl([[1.0, 0.8], [1.0, 9.4]], 'note'));
  for (const e of [0.1, 0.01, 0.001, 0.0001]) { F5.push(pl([[X(e), 0.8], [X(e), 9.4]], 'grid')); F5.push(txt([X(e), 0.35], `ε ${e}`, { anchor: 'middle' })); }
  for (const v of [1e-4, 1e-2, 1]) { F5.push(pl([[1.0, Y(v)], [14.2, Y(v)]], 'grid')); F5.push(txt([0.85, Y(v)], v === 1 ? '1 m²' : v === 1e-2 ? '0.01' : '0.0001', { anchor: 'end' })); }
  const pts = tolRows.map((r) => [X(r.eps), Y(Math.max(r.err, 1e-6))]);
  F5.push(pl(pts, 'accent'));
  tolRows.forEach((r, i) => F5.push(dot(pts[i], [0.1, 0.01, 0.005, 0.001, 0.0001].includes(r.eps) ? `${r.verts}점` : '')));
  F5.push(pl([[X(EPS_DCEL), 0.8], [X(EPS_DCEL), 9.4]], 'zone'));
  F5.push(txt([X(EPS_DCEL) + 0.15, 9.0], `제안 ε ${EPS_DCEL}`, { anchor: 'start', role: 'accent' }));
}

// 장면 3 칸
function curvedPanel(sc, label, dy) {
  const sh = [];
  sh.push(poly(P(sc.base, 0.02), 'mass'));
  if (sc.A1) sh.push(poly(P(sc.A1.pieces, 0.02), 'zone'));
  sh.push(poly(P(sc.A2.pieces, 0.02), 'zone'));
  if (label === 'del') sh.push(poly(P(C3.orig.A1.pieces, 0.02), 'ghost'));
  const L = sc.R * rad(sc.sweep);
  const pathPt = (s, d) => { const t = rad(sc.t0 - (s / L) * sc.sweep); return [(sc.R + d) * Math.cos(t), (sc.R + d) * Math.sin(t)]; };
  const tanAt = (s) => { const t = rad(sc.t0 - (s / L) * sc.sweep); return [Math.sin(t), -Math.cos(t)]; };
  sh.push(pl(Array.from({ length: 49 }, (_, i) => pathPt((L * i) / 48, 0)), 'axis'));
  const rows = label === 'del' ? [sc.rows[0]] : sc.rows;
  for (const d of rows) for (let k = 0; k <= 5; k++) { const s = (L * k) / 5; sh.push(colSq(pathPt(s, d), tanAt(s), colB)); }
  if (sc.A1) sh.push(pl(P([sc.A1.zero], 0.02), 'accent'));
  const tip = sc.A1 ? sc.A1 : C3.orig.A1;
  const top = Math.max(...P(tip.pieces, 0.05).map((p) => p[1]));
  sh.push(txt([0, top + 0.9], label === 'del' ? 'A1 보류' : 'A1', { anchor: 'middle', role: label === 'del' ? 'ghost' : 'accent' }));
  sh.push(txt([0, Math.min(...P(sc.A2.pieces, 0.05).map((p) => p[1])) + 0.5], 'A2', { anchor: 'middle', role: 'accent' }));
  return sh.map((s) => shift(s, 19, dy));
}
const CW = 38, CH8 = 17.0, CH9 = 22.6;

// #34 단면 세 칸: 가로 = 경로 d, 세로 = 높이
function secPanel(mode) {
  const X = (d) => d + 0.9, Y = (z) => z - 2.6;
  const edge = mode === 'alt' ? 4.3 : 4.0;
  const sh = [];
  sh.push(poly([[X(0.7), Y(2.75)], [X(1.3), Y(2.75)], [X(1.3), Y(3.8)], [X(0.7), Y(3.8)]], 'cut'));
  const split = mode === 'v04' ? 1.3 : 1.3;
  sh.push(poly([[X(-0.6), Y(3.8)], [X(split), Y(3.8)], [X(split), Y(4.0)], [X(-0.6), Y(4.0)]], 'cut'));
  sh.push(poly([[X(split), Y(3.8)], [X(edge), Y(3.8)], [X(edge), Y(4.0)], [X(split), Y(4.0)]], 'zone'));
  sh.push(pl([[X(1), Y(2.7)], [X(1), Y(4.9)]], 'axis'));
  if (mode !== 'v04') sh.push(pl([[X(1.3), Y(2.7)], [X(1.3), Y(4.9)]], 'accent'));
  const from = mode === 'v04' ? 1 : 1.3;
  sh.push(dim([[X(from), Y(4.0)], [X(edge), Y(4.0)]], 0.45, mode === 'v04' ? '3.00' : mode === 'alt' ? '3.00' : '2.70'));
  sh.push(txt([X(1) - 0.1, Y(4.75)], 'd+1', { anchor: 'end' }));
  sh.push(txt([X(edge), Y(3.5)], `+${f2(edge)}`, { anchor: 'middle' }));
  return sh;
}

const scSum = (S, k) => `${f2(S[k].baseA + S[k].addA)}`;
const figures = [
  { id: 'F1', view: 'plan', wide: true, caption: `그림 1. 단면이 섞인 받침 열 A(기둥 0.60 각, 0.90 각, 지름 0.50 원)에서 0점 선을 잡는 세 방법과 외벽 받침. 파란 선이 0점 선(d 0), 회색이 기본 윤곽, 파란 면이 상수 내밂 1.50. (a) 열 최대 반폭: 0점 선은 축에서 ${f2(hMax)} 떨어진 직선이고 모든 기둥이 판 안에 든다. (b) 기둥마다: 0점 선이 기둥 면을 이어 꺾이고, 상수 d 를 줘도 판 끝이 꺾인다. (c) 대표 기둥(첫 기둥 0.60): 0.90 기둥이 판 끝 밖으로 ${f2(protrudeRep)} 나온다. (d) 외벽 받침: 0점 선 = 외벽 구조체 바깥 면(흐린 띠는 단열, 0점이 아님). 계산은 figures.mjs [C5, C6, C26, C27].`, panels: [
    { title: '열 최대 반폭', width: 14.4, height: 6.9, shapes: mixPanel('max') },
    { title: '기둥마다', width: 14.4, height: 6.9, shapes: mixPanel('col') },
    { title: '대표 기둥', width: 14.4, height: 6.9, shapes: mixPanel('rep') },
    { title: '외벽 받침', width: 14.4, height: 6.9, shapes: mixPanel('wall') },
  ] },
  { id: 'F2', view: 'plan', wide: true, caption: `그림 2. 같은 d 목록 [${D_LIST.join(', ')}](n 6, 받침 기준선 12 m 를 2 m 씩 등분)을 세 가지로 이은 발코니. 점은 등분점(0점 선에서 d 만큼 법선으로 나간 점). (a) line: 꺾인 선, 면적 ${f2(areaI.line)} m². (b) arc: 세 점씩 원호 셋(D-022 세 점 호와 같은 꼴), ${f2(areaI.arc)} m². (c) nurbs: 3차 보간 곡선, ${f2(areaI.nurbs)} m². 세 곡선 모두 등분점을 지난다 [C9, C12, C20].`, panels: [
    { title: 'line', width: 14.4, height: 5.9, shapes: interpPanel('line') },
    { title: 'arc', width: 14.4, height: 5.9, shapes: interpPanel('arc') },
    { title: 'nurbs', width: 14.4, height: 5.9, shapes: interpPanel('nurbs') },
  ] },
  { id: 'F3', view: 'plan', caption: `그림 3. nurbs 의 두 가지 뜻. (a) 보간: 곡선이 등분점(점)을 지나므로 "등분점 3 에서 2.40" 을 그대로 되읽는다(검사 N1). (b) 같은 점을 조정점으로 쓰면 곡선은 조정 다각형(흐린 선) 안쪽으로 당겨져 등분점 3 에서 d ${f2(ctrlD[3])} 이 된다. 치수는 그 차 ${f2(2.4 - ctrlD[3])}. 등분점 7 곳의 최대 차는 ${f2(ctrlDev)} [C13~C16, C21].`, panels: [
    { title: '보간(지나는 곡선)', width: 14.4, height: 5.9, shapes: ctrlPanel('interp') },
    { title: '조정점', width: 14.4, height: 5.9, shapes: ctrlPanel('ctrl') },
  ] },
  { id: 'F4', view: 'plan', wide: true, caption: `그림 4. 음수 d 와 넘침. (a) d 목록 [${D_SPIKE.join(', ')}] 을 nurbs 로 이으면 0 이 이어진 구간에서 곡선이 0점 선 안으로 ${f2(-spikeMin)} 까지 넘친다(검사 N7). (b) 규칙: 넘친 구간은 0점 선으로 자르고(clamp) 경고를 낸다. 면적은 ${f2(spikeClampA)} m² (자르지 않은 부호 있는 면적은 ${f2(Math.abs(spikeRawA))}). (c) 판을 안으로 파고드는 모양은 음수 d 가 아니라 판 가장자리에 닿는 뚫기 V1(cuts)로 적는다. 음수 d 는 입력에서 거절된다(검사 N8) [C4, C17, C22].`, panels: [
    { title: '넘침', width: 14.4, height: 5.9, shapes: spikePanel('raw') },
    { title: '0점에서 자름', width: 14.4, height: 5.9, shapes: spikePanel('clamp') },
    { title: '파고듦 = 뚫기', width: 14.4, height: 5.9, shapes: spikePanel('cut') },
  ] },
  { id: 'F5', view: 'diagram', width: 15, height: 9.8, caption: `그림 5. 장면 2 발코니(nurbs)를 폴리라인으로 근사할 때 허용 오차 ε(가로, 오른쪽으로 작아짐)와 면적 오차(세로, 로그 눈금). 면적 오차는 정확한 면적 ${f3(exactN)} m²(그린 정리 + 가우스 적분)와의 차, 점 옆 숫자는 곡선 구간의 꼭짓점 수. ε 0.1 에서 ${tolRows[0].err.toFixed(3)} m², ${EPS_DCEL} 에서 ${tolRows.find((r) => r.eps === EPS_DCEL).err.toFixed(4)} m², 0.0001 에서 ${tolRows.at(-1).err.toExponential(1)} m² 로 줄어든다(검사 T1). 세로 파란 선이 제안값 [C18, C19, C23].`, shapes: F5 },
  { id: 'F6', view: 'plan', wide: true, caption: `그림 6. 장면 1: 사각 판 + 상수 발코니 A1(받침 열 A 의 면에서 1.50). 회색 = base, 파란 면 = A1, 파란 선 = 0점 선. (a) 원래: 판 합계 ${scSum(S1, 'orig')} m². (b) A 를 y −1.5 로 옮기면 기둥·0점 선·A1 이 함께 내려간다(${scSum(S1, 'moved')} m², 검사 K3). (c) A 를 세 점 호(가운데 −1.5)로 휘면 0점 선이 동심 원호가 되고 A1 은 그 법선으로 1.50 을 지킨다(${scSum(S1, 'bent')} m²). (d) A 를 지우면 base 는 B 열에서 다시 생기고, A1 은 받침을 잃어 보류(흐린 면, 경고)된다(${f2(S1.del.baseA)} m²) [C24, C25].`, panels: rectFig(S1, { label: 'A1 · 1.50' }) },
  { id: 'F7', view: 'plan', wide: true, caption: `그림 7. 장면 2: 사각 판 + 등분 nurbs 발코니 A1(d [${D_LIST.join(', ')}], 받침 기준선 6 등분). 점이 등분점이다. (a) 원래 ${scSum(S2, 'orig')} m². (b) A 를 옮기면 곡선이 (0, −1.5) 만큼 그대로 따라간다(검사 N4, ${scSum(S2, 'moved')} m²). (c) A 를 휘면 등분은 호 길이 ${f2(S2.bent.sl.L)} 의 6 등분, 점은 호의 법선 위로 옮겨지고 곡선은 다시 그 점을 지난다(검사 N5, ${scSum(S2, 'bent')} m²). (d) A 를 지우면 A1 보류(${f2(S2.del.baseA)} m²) [C20, C24, C25].`, panels: rectFig(S2, { label: 'A1 · nurbs', showQ: true }) },
  { id: 'F8', view: 'plan', wide: true, caption: `그림 8. 장면 3: #34 곡선 경로 판 SL2 를 v0.5 로 다시 쓴 평면(v0.4 plan-curved-v04.json 에서 읽음). 파란 선이 바깥 받침 열의 0점 선(경로 d +1.30), A1 은 거기서 ${f2(A1d)}, A2 는 안쪽 열의 0점 선(d −3.30)에서 ${f2(A2d)}. (a) 원래: 판 끝 d +${f2(C3.orig.edgeR - R0)} 로 v0.4 와 같고 면적도 같다(검사 K6·K7). (b) 바깥 받침 열을 d +1.5 로 옮기면 판 끝 d +${f2(C3.moved.edgeR - R0)}(검사 K9) [C10, C11, C24].`, panels: [
    { title: '원래 (v0.5)', width: CW, height: CH8, shapes: curvedPanel(C3.orig, 'orig', -10.9) },
    { title: '바깥 열 옮김', width: CW, height: CH8, shapes: curvedPanel(C3.moved, 'moved', -10.9) },
  ] },
  { id: 'F9', view: 'plan', wide: true, caption: `그림 9. 장면 3 계속. (a) 경로를 r 21 에서 r 15 로 휘면(호 길이 ${f2(L0)} 와 기둥 눈금은 그대로, 펼침 ${f2(C3.bent.sweep)}°) 받침 열·0점 선·A1·A2 가 함께 휘고 판 끝은 경로 d +4.00 을 지킨다(검사 K10). (b) 바깥 받침 열(기둥 6개)을 지우면 base 는 남은 열 하나의 띠가 되고 A1 은 보류(흐린 면)된다. 남은 열에 다시 붙이면 판 끝이 경로 d 0.00 으로 물러난다(검사 K11). 축척은 그림 8 과 같다 [C24, C25].`, panels: [
    { title: '경로를 r 15 로 휨', width: CW, height: CH9, shapes: curvedPanel(C3.bent, 'bent', -4.8) },
    { title: '바깥 열 지움', width: CW, height: CH9, shapes: curvedPanel(C3.del, 'del', -4.8) },
  ] },
  { id: 'F10', view: 'section', wide: true, caption: `그림 10. #34 캔틸레버 A1 을 새 0점으로 다시 적기(단면, 가로 = 경로 d, 세로 = 높이, 판 두께 0.20). 일점쇄선은 받침 열 중심(d+1), 파란 선은 받침 면(d+1.30). (a) v0.4: 열 중심에서 3.00, 판 끝 +4.00. (b) v0.5 채택: 받침 면에서 2.70, 판 끝 +4.00 그대로(검사 K6). (c) 대안: 받침 면에서 3.00, 판 끝 +4.30 으로 0.30 더 나가고 판 면적이 ${f2(C3.alt300.total - C3.orig.total)} m² 는다(검사 K8) [C10, C11, C28].`, panels: [
    { title: 'v0.4 열 중심 3.00', width: 5.6, height: 2.7, shapes: secPanel('v04') },
    { title: 'v0.5 면에서 2.70', width: 5.6, height: 2.7, shapes: secPanel('v05') },
    { title: '대안 면에서 3.00', width: 5.6, height: 2.7, shapes: secPanel('alt') },
  ] },
];

// =====================================================================
// data.json
// =====================================================================
const vars = {
  hMax: f2(hMax), hRep: f2(hRep), protrude: f2(protrudeRep),
  mixAreaMax: f2(mixRows[0][4]), mixAreaCol: f2(mixRows[1][4]), mixAreaRep: f2(mixRows[2][4]),
  areaLine: f2(areaI.line), areaArc: f2(areaI.arc), areaNurbs: f2(areaI.nurbs),
  ctrlD3: f2(ctrlD[3]), ctrlDev: f2(ctrlDev), chordDev: f3(chordDev),
  spikeMin: f2(spikeMin), spikeClampA: f2(spikeClampA), spikeNeg: f2(-spikeMin),
  exactN: f3(exactN), errTol01: tolRows[0].err.toFixed(3), errTolD: tolRows.find((r) => r.eps === EPS_DCEL).err.toFixed(4), errTolMin: tolRows.at(-1).err.toExponential(1),
  vertsD: tolRows.find((r) => r.eps === EPS_DCEL).verts, vertsMin: tolRows.at(-1).verts, epsD: EPS_DCEL,
  errTol001: tolRows.find((r) => r.eps === 0.01).err.toFixed(4),
  s1orig: scSum(S1, 'orig'), s1moved: scSum(S1, 'moved'), s1bent: scSum(S1, 'bent'), s1del: f2(S1.del.baseA), s1re: f2(S1.del.reattachA), s1bentAdd: f2(S1.bent.addA),
  s2orig: scSum(S2, 'orig'), s2moved: scSum(S2, 'moved'), s2bent: scSum(S2, 'bent'), s2del: f2(S2.del.baseA), s2add: f2(S2.orig.addA), s2bentAdd: f2(S2.bent.addA), s2bentL: f2(S2.bent.sl.L),
  c3total: f2(C3.orig.total), c3v04: f2(v04Union), c3alt: f2(C3.alt300.total), c3altDiff: f2(C3.alt300.total - C3.orig.total), c3moved: f2(C3.moved.total), c3bent: f2(C3.bent.total), c3bentSw: f2(C3.bent.sweep), c3del: f2(C3.del.total), c3delRe: f2(C3.delRe.total), c3A1: f2(C3.orig.A1A), c3A2: f2(C3.orig.A2A), c3base: f2(C3.orig.baseA),
  A1d: f2(A1d), A2d: f2(A2d), L0: f2(L0), nChecks: checks.length,
};
const article = load(join(DIR, 'article.json'));
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(`{{${k}}}`).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
// 표 자리표시: {"table": "AREA"} 등
const TABLES = {
  AREA: { caption: '표 3. 세 장면 × 네 편집의 면적(m², 정확한 적분). 지움은 추천 정책(보류 + 경고)의 값이고, 오른쪽 칸은 다시 붙이기 정책일 때다. figures.mjs 출력', head: ['장면', '편집', 'base', '덧붙인 영역', '판 합계', '메모'], rows: areaTable },
  TOL: { caption: `표 2. 장면 2 발코니의 폴리라인 근사(곡선 구간 꼭짓점 수, 면적, 정확한 면적 ${f3(exactN)} 과의 차). figures.mjs 출력`, head: ['ε (m)', '꼭짓점', '면적 (m²)', '오차 (m²)'], rows: tolRows.map((r) => [String(r.eps), String(r.verts), r.area.toFixed(4), r.err.toExponential(2)]) },
  MIX: { caption: '표 1. 단면이 섞인 받침 열 A 의 0점 선(그림 1 a~c). 덧붙인 영역 면적은 상수 d 1.50 일 때. figures.mjs 출력', head: ['0점 규칙', '반폭 (m)', '0점 선 모양', '판 밖으로 나온 기둥 (m)', '덧붙인 영역 (m²)'], rows: mixRows.map((r) => [r[0], typeof r[1] === 'number' ? f2(r[1]) : r[1], r[2], f2(r[3]), f2(r[4])]) },
  A1: { caption: '표 4. #34 캔틸레버 A1 을 새 0점으로 다시 적는 두 방법. figures.mjs 출력', head: ['', '0점', 'A1 d', '판 끝 (경로 d)', 'SL2 면적 (m²)'], rows: [['v0.4', '받침 열 중심 d+1', '3.00', '+4.00', f2(v04Union)], ['v0.5 채택', '받침 면 d+1.30', f2(A1d), `+${f2(C3.orig.edgeR - R0)}`, f2(C3.orig.total)], ['v0.5 대안', '받침 면 d+1.30', '3.00', `+${f2(C3.alt300.edgeR - R0)}`, f2(C3.alt300.total)]] },
};
for (const s of data.sections) s.body = s.body.map((b) => (b && typeof b === 'object' && typeof b.table === 'string' ? { table: TABLES[b.table] } : b));
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ id: 'RES-2026-12-13-slab-adds-v05', issue: 51, eps_dcel: EPS_DCEL, checks, areas: areaTable, tolerance: tolRows, interp_areas: areaI, mixed: mixRows, a1: { v04: 3, v05: A1d, alt: 3, edge_v05: C3.orig.edgeR - R0, edge_alt: C3.alt300.edgeR - R0 } }, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.id} ${c.name}: ${c.got}`).join('\n'));
console.log(JSON.stringify(vars));
