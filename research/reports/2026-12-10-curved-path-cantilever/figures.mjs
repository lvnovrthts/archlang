#!/usr/bin/env node
// #34 생성 시험 T1: plan.json 하나에서 경로 P1 의 (s, d) 좌표, 기둥·판·실의 평면·단면 좌표, 검사, 표시 칸 수를 계산해
// data.json 의 figures 와 plan.json 의 checks·metrics 를 채운다. 엔진이 아니다(0단계, 보고서 도판 파이프라인).
// 형식은 #29·#31 의 figures.mjs 를 따라 새로 썼다(그 폴더는 읽기만 했다).
// 사용법: node research/reports/2026-12-10-curved-path-cantilever/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 검사가 하나라도 틀리면 멈춘다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const planPath = join(DIR, 'plan.json');
const plan = JSON.parse(readFileSync(planPath, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const rad = (deg) => (deg * Math.PI) / 180;

// ---------- plan.json 읽기 ----------
const ALL = [...plan.conditions, ...plan.orders, ...plan.elements];
const EL = Object.fromEntries(ALL.map((e) => [e.id, e]));
function param(id, k) {
  let e = EL[id];
  while (e) {
    if (e.params && k in e.params) return e.params[k].v;
    e = e.same_as ? EL[e.same_as] : null;
  }
  return undefined;
}
const ofType = (t) => plan.elements.filter((e) => e.type === t).map((e) => e.id);

// ---------- 매스 M1 과 경로 P1 (traces: mid e_in, e_out) ----------
const M = { c: param('M1', 'center'), rin: param('M1', 'r_in'), rout: param('M1', 'r_out'), t0: param('M1', 'theta_start'), t1: param('M1', 'theta_end'), h: param('M1', 'height') };
const tr = param('P1', 'traces');
if (tr.mass !== 'M1' || tr.rule !== 'mid') throw new Error('P1 traces 규칙이 예상과 다르다');
const R = (M.rin + M.rout) / 2; // G22 임시: 두 변의 중간
const sweep = M.t0 - M.t1; // 도, 시작 → 끝(시계 방향)
const L = R * rad(sweep);
const STEP_TARGET = Number(String(param('P1', 'divides').step).replace('~', ''));
const nRule = { round: Math.round(L / STEP_TARGET), floor: Math.floor(L / STEP_TARGET), ceil: Math.ceil(L / STEP_TARGET) };
const N = nRule.round; // G23 임시
const STEP = L / N;
const stations = Array.from({ length: N + 1 }, (_, k) => k * STEP);
// (s, d) → 평면 좌표. s 원점 = 시작점(θ0), 방향 = 시작 → 끝, d = 진행 방향 왼쪽 + (G21 임시). 시계 방향 진행에서 왼쪽 = 바깥.
const theta = (s) => M.t0 - (s / L) * sweep;
const P = (s, d) => {
  const t = rad(theta(s));
  return [M.c[0] + (R + d) * Math.cos(t), M.c[1] + (R + d) * Math.sin(t)];
};
const tangent = (s) => { const t = rad(theta(s)); return [Math.sin(t), -Math.cos(t)]; };
const normal = (s) => { const t = rad(theta(s)); return [Math.cos(t), Math.sin(t)]; };
// 진행 방향 왼쪽이 normal(바깥) 인지 검사: 왼쪽 = (-ty, tx)
{ const s = L / 2, [tx, ty] = tangent(s), [nx, ny] = normal(s); if (!near(-ty, nx) || !near(tx, ny)) throw new Error('d 부호 규약 검사 실패'); }
const arc = (d, s0 = 0, s1 = L, n = 64) => Array.from({ length: n + 1 }, (_, i) => P(s0 + ((s1 - s0) * i) / n, d));

// ---------- 실체 ----------
const columns = ofType('column').map((id) => {
  const at = param(id, 'at');
  const s = stations[at.station];
  const b = param(id, 'b'), ds = param(id, 'd_section');
  const c = P(s, at.d), t = tangent(s), n = normal(s);
  const corner = (u, v) => [c[0] + t[0] * u + n[0] * v, c[1] + t[1] * u + n[1] * v];
  return { id, s, d: at.d, k: at.station, c, b, ds, pts: [corner(-b / 2, -ds / 2), corner(b / 2, -ds / 2), corner(b / 2, ds / 2), corner(-b / 2, ds / 2)] };
});
const rows = [...new Set(columns.map((c) => c.d))].sort((a, b) => a - b);
const elev = (lv) => param(lv, 'elevation');
const slabTop = (id) => elev(param(id, 'level')) + param(id, 'top_offset');
const slabBottom = (id) => slabTop(id) - param(id, 'thickness');
// 판 윤곽: 변마다 원본(cut_by 매스 또는 경로의 d). 원호 변은 arc_segments 등분(G25 임시)
function edgeD(id, edge) {
  const e = param(id, 'outline').edges.find((x) => x.edge === edge);
  if (e.by === 'cut_by') return edge === 'inner' ? M.rin - R : edge === 'outer' ? M.rout - R : null;
  if (e.by === 'aligns' && e.ref === 'P1') return e.d;
  throw new Error(`${id} ${edge} 변 원본을 모른다`);
}
function slabOutline(id) {
  const seg = param(id, 'outline').arc_segments;
  const din = edgeD(id, 'inner'), dout = edgeD(id, 'outer');
  return { din, dout, pts: [...arc(din, 0, L, seg), ...arc(dout, 0, L, seg).reverse()] };
}
const SL1 = slabOutline('SL1'), SL2 = slabOutline('SL2');
const support = Math.max(...rows); // 바깥 열 = 캔틸레버의 받침
const cantilever = SL2.dout - support;
const cantileverK2 = M.rout - R - support;
// 기둥 위끝: top_ref = 보 → 슬래브 → 레벨. 보가 없으므로 L2 의 슬래브 SL2 아랫면(ADR-0018)
const slabAt = (lv) => ofType('slab').find((s) => param(s, 'level') === lv);
const colTop = slabBottom(slabAt(param('C01', 'top_level'))) + param('C01', 'top_offset');
const colBase = slabTop(slabAt(param('C01', 'base_level'))) + param('C01', 'base_offset');

// 실 S1: 축 윤곽 = 두 기둥 열 중심선, 눈금 사이 현(G25 임시)
const S1o = param('S1', 'outline');
const sOutline = (segs) => [...arc(S1o.d[0], 0, L, segs), ...arc(S1o.d[1], 0, L, segs).reverse()];
const area = (pts) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// 기하 정답: 원환 부채꼴 넓이 = (각/2)(r2² − r1²)
const exactBand = (d0, d1) => (rad(sweep) / 2) * ((R + d1) ** 2 - (R + d0) ** 2);
const S1exact = exactBand(S1o.d[0], S1o.d[1]);
const S1area = area(sOutline(N));
const APPROX = [N, 2 * N, 16, 64].map((segs) => ({ segs, s1: r2(area(sOutline(segs))), s1err: r2((100 * (area(sOutline(segs)) - S1exact)) / S1exact), sl2: r2(area([...arc(SL2.din, 0, L, segs), ...arc(SL2.dout, 0, L, segs).reverse()])) }));
const SL2exact = exactBand(SL2.din, SL2.dout);

// ---------- 검사 (기하 정답과 따로 계산) ----------
const checks = [];
const check = (name, expected, got, pass, note = '') => { checks.push({ name, expected, got, pass, ...(note ? { note } : {}) }); if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`); };
const ds = rows.map((d) => columns.filter((c) => c.d === d).sort((a, b) => a.s - b.s));
const sGaps = ds.flatMap((row) => row.slice(1).map((c, i) => c.s - row[i].s));
check('K1 기둥 s 간격이 일정(두 열 모두)', r3(STEP), [...new Set(sGaps.map(r3))].join(','), sGaps.every((g) => near(g, STEP)));
const dErr = Math.max(...columns.map((c) => Math.abs(Math.hypot(c.c[0] - M.c[0], c.c[1] - M.c[1]) - R - c.d)));
check('K2 기둥과 P1 사이 거리 = |d|', 0, r3(dErr), dErr < 1e-9);
const rowSpacing = rows.map((d) => ({ d, arc: r2(STEP * (R + d) / R), chord: r2(2 * (R + d) * Math.sin(rad(sweep / N) / 2)) }));
const chordMeasured = ds.map((row) => r2(Math.hypot(row[1].c[0] - row[0].c[0], row[1].c[1] - row[0].c[1])));
check('K3 열마다 실제 기둥 간격(현) = 2(R+d)sin(Δθ/2)', rowSpacing.map((r) => r.chord).join(' / '), chordMeasured.join(' / '), rowSpacing.every((r, i) => near(r.chord, chordMeasured[i], 0.006)), '같은 s 간격이라도 안쪽 열은 좁고 바깥 열은 넓다');
check('K4 캔틸레버 = 판 끝 d − 받침 열 d (경로안)', 3, r2(cantilever), near(cantilever, 3));
check('K5 캔틸레버 (K2 안: 매스가 자름)', 4, r2(cantileverK2), near(cantileverK2, 4));
check('K6 기둥 위끝 = SL2 아랫면', r2(elev('L2') - param('SL2', 'thickness')), r2(colTop), near(colTop, elev('L2') - param('SL2', 'thickness')));
const s1err = (100 * (S1area - S1exact)) / S1exact;
check('K7 S1 축 면적: 현 근사 대 기하 정답(허용 2%)', r2(S1exact), r2(S1area), Math.abs(s1err) < 2, `차이 ${r2(s1err)}%`);
// 방사 격자로도 같은 자리가 적히는가: 눈금 각도 등간격, 열 = 동심원
const angs = stations.map((s) => theta(s));
const radial = angs.slice(1).every((a, i) => near(angs[i] - a, sweep / N)) && rows.every((d) => columns.filter((c) => c.d === d).every((c) => near(Math.hypot(...c.c), R + d)));
check('K8 같은 기둥 자리를 방사 격자(16°, 고리 18·22)로도 적을 수 있다', true, radial, radial === true, '원호 경로라서 성립. 자유 곡선이면 성립하지 않는다');

// ---------- 표시 칸 수(metrics) ----------
function marks(obj) {
  const m = { gap: 0, temp: 0, hyp: 0 };
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (o && typeof o === 'object') {
      if ('v' in o || 'rel' in o) { if (o.gap) m.gap++; if (o.temp) m.temp++; if (o.hyp) m.hyp++; }
      Object.values(o).forEach(walk);
    }
  };
  walk(obj);
  return m;
}
const M1 = marks([plan.conditions, plan.orders, plan.elements, plan.relations, plan.views]);
const metrics = {
  gap_cells: M1.gap, temp_cells: M1.temp, hyp_cells: M1.hyp,
  new_gaps: plan.gaps.filter((g) => !g.again).length,
  again_gaps: plan.gaps.filter((g) => g.again).length,
  reopened: plan.gaps.filter((g) => g.reopened).map((g) => g.id),
  shape_gaps: plan.gaps.filter((g) => g.shape).length,
  elements: plan.elements.length, orders: plan.orders.length, conditions: plan.conditions.length,
  dsl: Object.fromEntries(['옮김', '일부', '안 씀', '범위 밖', '못 옮김'].map((k) => [k, plan.dsl_check.filter((x) => x.status === k).length])),
};
plan.checks = checks;
plan.metrics = metrics;
writeFileSync(planPath, JSON.stringify(plan, null, 2) + '\n');

// ---------- 도형 도우미 ----------
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const line = (points, role, label, labelAt) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const text = (at, t, o = {}) => ({ kind: 'text', at, text: t, ...o });
const dot = (at, t, role) => ({ kind: 'dot', at, ...(t ? { text: t } : {}), ...(role ? { role } : {}) });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [a, b], offset, ...(t !== undefined ? { text: t } : {}) });
const rnd = (p) => [r3(p[0]), r3(p[1])];
// 평면: 좌표를 그림 칸으로 옮김
const PX = 18, PY = -10.5, PW = 36, PH = 17;
const T = (p) => rnd([p[0] + PX, p[1] + PY]);
const TT = (pts) => pts.map(T);
const massPts = [...arc(M.rin - R), ...arc(M.rout - R).reverse()];
const massShape = (role = 'mass', label) => poly(TT(massPts), role, label, label ? T(P(L * 0.5, 3.4)) : undefined);
const p1 = (label = true) => line(TT(arc(0)), 'axis', label ? 'P1' : undefined, label ? T(P(L * 0.3, -0.9)) : undefined);
const colShapes = (role = 'cut') => columns.map((c) => poly(TT(c.pts), role));
const pos = (s, d) => T(P(s, d));

// F1 질서를 놓는 순서
function figOrders() {
  return {
    id: 'F1', view: 'plan', units: 'm', flow: true, wide: true,
    panels: [
      { title: '조건: 매스 M1', width: PW, height: PH, shapes: [massShape('mass', 'M1'), line(TT(arc(M.rin - R)), 'accent'), line(TT(arc(M.rout - R)), 'accent'), text(pos(L * 0.5, M.rin - R - 1.4), 'e_in', { role: 'accent' }), text(pos(L * 0.5, M.rout - R + 1.3), 'e_out', { role: 'accent' })] },
      { title: '딴다: P1 traces (mid)', width: PW, height: PH, shapes: [massShape('ghost'), line(TT(arc(0)), 'accent'), text(pos(L * 0.5, 1.5), 'P1', { role: 'accent' }), text(pos(L * 0.5, -2.2), 'r = 21', { size: 's' })] },
      { title: '나눈다: divides (step~6)', width: PW, height: PH, shapes: [massShape('ghost'), p1(false), ...stations.map((s, k) => dot(pos(s, 0), k === 0 || k === N ? `s${k}` : '', 'accent')), text(pos(L * 0.5, -2.2), `${N} × ${r2(STEP)}`, { size: 's' })] },
    ],
  };
}
// F2 실체를 놓는 순서
function figBodies() {
  return {
    id: 'F2', view: 'plan', units: 'm', flow: true, wide: true,
    panels: [
      { title: '기둥 12: P1 @ (s_k, d)', width: PW, height: PH, shapes: [massShape('ghost'), p1(false), ...rows.map((d) => line(TT(arc(d)), 'ghost')), ...colShapes('cut'), text(pos(-0.5, -3), 'd−3', { size: 's', anchor: 'end' }), text(pos(-0.5, 1.2), 'd+1', { size: 's', anchor: 'end' })] },
      { title: '판 SL2: 변마다 원본', width: PW, height: PH, shapes: [massShape('ghost'), poly(TT(SL2.pts), 'zone'), line(TT(arc(SL2.dout)), 'accent'), ...colShapes('beyond'), text(pos(L * 0.5, SL2.dout + 1.3), 'P1 @ d+4', { role: 'accent', size: 's' }), text(pos(L * 0.5, SL2.din - 1.3), 'M1 으로 자름', { size: 's' })] },
      { title: '실 S1: 축 윤곽(현 근사)', width: PW, height: PH, shapes: [massShape('ghost'), poly(TT(sOutline(N)), 'space', 'S1', T(P(L * 0.5, -1))), ...colShapes('cut')] },
    ],
  };
}
// F3 완성 평면
function figPlan() {
  const st = (k) => stations[k];
  const sec = [P(st(2), -6.2), P(st(2), 6.2)];
  return {
    id: 'F3', view: 'plan', units: 'm', wide: true, width: PW, height: PH,
    shapes: [
      massShape('ghost'),
      line(TT(arc(SL1.din)), 'beyond'), line(TT(arc(SL1.dout)), 'beyond'),
      poly(TT(sOutline(N)), 'space', `S1 ${r2(S1area)}㎡`, T(P(L * 0.5, -1))),
      p1(true),
      ...rows.map((d) => line(TT(arc(d)), 'ghost')),
      ...colShapes('cut'),
      line(TT(sec), 'note'),
      text(T(P(st(2), -6.9)), 'A', { size: 'l' }), text(T(P(st(2), 6.9)), 'A', { size: 'l' }),
      ...stations.map((s, k) => dot(pos(s, 0), '', 'accent')),
      text(pos((st(3) + st(4)) / 2, 0.75), `s ${r2(STEP)}`, { role: 'accent', size: 's' }),
      text(pos((st(3) + st(4)) / 2, rows[1] + 0.9), `${rowSpacing[1].chord}`, { size: 's' }),
      text(pos((st(3) + st(4)) / 2, rows[0] - 0.9), `${rowSpacing[0].chord}`, { size: 's' }),
      dim(T(P(STEP / 2, 0)), T(P(STEP / 2, rows[0])), 0.9, 'd −3'),
      dim(T(P(STEP / 2, 0)), T(P(STEP / 2, rows[1])), -0.9, 'd +1'),
      dot(pos(0, 0), 's0'),
      text(pos(L, 0.0).map((v, i) => v + (i ? 0 : 1.6)), `s ${r2(L)}`, { size: 's' }),
    ],
  };
}
// 단면 좌표: 가로 = d, 세로 = z
const SX = 6.5, SZ = 1;
const S = (d, z) => [r3(d + SX), r3(z + SZ)];
const rect = (d0, z0, d1, z1) => [S(d0, z0), S(d1, z0), S(d1, z1), S(d0, z1)];
function sectionShapes({ tip = SL2.dout, inner = SL2.din, labels = true, extra = [] } = {}) {
  const t2 = slabTop('SL2'), b2 = slabBottom('SL2');
  const sh = [
    poly(rect(M.rin - R, 0, M.rout - R, M.h), 'ghost'),
    line([S(-6.3, elev('GL')), S(6.3, elev('GL'))], 'beyond'),
    poly(rect(SL1.din, slabBottom('SL1'), SL1.dout, slabTop('SL1')), 'cut'),
    ...rows.map((d) => poly(rect(d - 0.3, colBase, d + 0.3, colTop), 'cut')),
    poly(rect(inner, b2, tip, t2), 'cut'),
    line([S(0, -0.5), S(0, 4.7)], 'axis'),
    ...rows.map((d) => line([S(d, -0.5), S(d, 4.7)], 'axis')),
    ...extra,
  ];
  if (labels) sh.push(text(S(0, -0.42).map((v, i) => v + (i ? 0 : 0.35)), 'P1', { size: 's', anchor: 'start' }));
  return sh;
}
function figSection() {
  const t2 = slabTop('SL2');
  return {
    id: 'F4', view: 'section', units: 'm', width: 13, height: 6.2,
    shapes: [
      ...sectionShapes(),
      poly(rect(rows[0] + 0.3, 0, rows[1] - 0.3, colTop), 'space', 'S1', S((rows[0] + rows[1]) / 2, 1.2)),
      dim(S(support, t2), S(SL2.dout, t2), 0.55, `캔틸레버 ${cantilever.toFixed(2)}`),
      dim(S(0, t2), S(SL2.dout, t2), 1.05, `P1 → 판 끝 d +${SL2.dout}`),
      dim(S(rows[0] + 0.3, colBase), S(rows[0] + 0.3, colTop), -0.6, colTop.toFixed(2)),
      text(S(-6.1, elev('L2') + 0.25), 'L2 +4.00', { size: 's', anchor: 'start' }),
      text(S(-6.1, 0.25), 'L1 ±0', { size: 's', anchor: 'start' }),
      text(S(-6.1, elev('GL') - 0.3), 'GL', { size: 's', anchor: 'start' }),
      text(S(M.rout - R + 0.2, M.h - 0.2), 'M1', { size: 's', anchor: 'start' }),
      text(S(rows[0], -0.42).map((v, i) => v + (i ? 0 : 0.35)), 'd−3', { size: 's', anchor: 'start' }),
      text(S(rows[1], -0.42).map((v, i) => v + (i ? 0 : 0.35)), 'd+1', { size: 's', anchor: 'start' }),
    ],
  };
}
// F5 판 가장자리 세 안 (같은 축척 단면 부분)
function figEdge() {
  const t2 = slabTop('SL2');
  const crop = (shapes) => ({ width: 8.2, height: 6.2, shapes: shapes.map((s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [r3(x - 5.2), y]) } : s.at ? { ...s, at: [r3(s.at[0] - 5.2), s.at[1]] } : s)) });
  const base = (tip, extra = []) => sectionShapes({ tip, labels: false, extra }).filter((s) => !(s.kind === 'polygon' && s.role === 'cut' && s.points[0][0] < S(-4, 0)[0] && s.points[1][0] < S(-2, 0)[0]));
  const k2 = M.rout - R;
  const p2 = support;
  return {
    id: 'F5', view: 'section', units: 'm', wide: true,
    panels: [
      { title: 'K2: 매스가 자른다', ...crop([...base(k2), line([S(k2, 4.3), S(k2, t2)], 'accent'), dim(S(support, t2), S(k2, t2), 0.6, r2(cantileverK2).toFixed(2))]) },
      { title: '경로: P1 @ d+4', ...crop([...base(SL2.dout), line([S(SL2.dout, 3.6), S(SL2.dout, 4.3)], 'accent'), dim(S(support, t2), S(SL2.dout, t2), 0.6, r2(cantilever).toFixed(2))]) },
      { title: '받침 경로: P2 @ d+3', ...crop([...base(p2 + 3), line([S(p2, -0.5), S(p2, 4.7)], 'accent'), text(S(p2, -0.42).map((v, i) => v + (i ? 0 : 0.3)), 'P2', { role: 'accent', size: 's', anchor: 'start' }), dim(S(p2, t2), S(p2 + 3, t2), 0.6, '3.00')]) },
    ],
  };
}
// F6 빈칸 표시
function figGaps() {
  const st = (k) => stations[k];
  const g = (at, id) => dot(at, id, 'accent');
  return {
    id: 'F6', view: 'plan', units: 'm', wide: true, width: PW, height: PH,
    shapes: [
      massShape('ghost'),
      poly(TT(SL2.pts), 'zone'),
      poly(TT(sOutline(N)), 'space'),
      p1(false),
      ...colShapes('cut'),
      line(TT([P(st(2), -6.2), P(st(2), 6.2)]), 'note'),
      g(pos(st(1), rows[1]), 'G20 위치'),
      g(pos(0, 0), 'G21 s·d'),
      g(pos(st(0), M.rin - R), 'G22 딴다'),
      g(pos(st(4), -1.3), 'G23 나눈다'),
      g(pos(st(5), rows[0]), 'G24 방향'),
      g(pos((st(3) + st(4)) / 2, rows[0]), 'G25 원호 변'),
      g(pos(st(3), SL2.dout), 'G26 가장자리'),
      g(pos(st(2) + 1.8, rows[1]), 'G27 받침'),
      g(pos(st(4) + 1.5, M.rout - R), 'G10 기본 윤곽'),
      g(pos(st(2), 6.2), 'G13 단면'),
      text([1.2, 1.2], 'G1 절단 높이', { size: 's', anchor: 'start', role: 'accent' }),
    ],
  };
}

const CAP = {
  F1: `그림 1. 질서를 놓는 순서(매스 → 질서). (a) 조건: 원호 띠 매스 M1 (중심 C, 안쪽 변 e_in 반지름 ${M.rin}, 바깥 변 e_out 반지름 ${M.rout}, ${M.t0}°에서 ${M.t1}°까지). 매스는 원자가 아니라 질서 액션의 조건이다 [C11]. (b) '경로를 딴다': 두 변의 중간을 이어 경로 P1(반지름 ${R}, 길이 ${r2(L)})을 만든다 [C7]. (c) '경로를 나눈다': step~${STEP_TARGET} 를 반올림 등분으로 읽어 ${N}등분(눈금 ${N + 1}개, 간격 ${r2(STEP)})했다. '~' 의 읽는 법은 빈칸 G23 이다 [C22]. 매스 치수는 입력값(예시)이다.`,
  F2: `그림 2. 실체를 놓는 순서(질서 → 실체). (a) 기둥 12개를 P1 의 눈금 s0~s${N} 와 d = −3, +1 두 열에 놓았다. 단면은 그 자리 경로 접선으로 돌렸다(G24). 기둥 정의서에는 이 자리를 적을 칸이 없어 모두 임시 값이다(G20) [C13]. (b) 판 SL2: 바깥 변(파란 선)만 P1 에서 잰 d = +4 이고, 안쪽 변과 두 끝 변은 매스가 자른다(K2) [C11, C3]. 한 판에 두 원본이 섞인다(G26). 평면 절단 위의 판이라 실제 평면(그림 3)에는 그리지 않는다. (c) 실 S1: 축 윤곽 = 두 기둥 열 중심선. 실 윤곽 칸이 직선 변뿐이라 눈금 사이를 현으로 이었다(G25) [C16].`,
  F3: `그림 3. 완성 평면(1층, 절단 높이 1.2 는 임시 값 G1). 기둥 12개가 곡선 경로 P1 위 같은 s 간격 ${r2(STEP)} 에 놓였다(파란 점 = 눈금, 검사 K1). 같은 s 간격이라도 기둥 사이 실제 거리(현)는 안쪽 열 ${rowSpacing[0].chord}, 바깥 열 ${rowSpacing[1].chord} 로 다르다(검사 K3) [C23]. 치수 d −3, d +1 은 P1 에서 반지름 방향으로 잰 거리다. 흐린 선 둘은 바닥판 SL1 의 가장자리(매스와 같음), A–A 는 그림 4 의 절단선(눈금 s2 에서 경로에 수직). 실 면적 ${r2(S1area)}㎡ 는 현 근사 값이고 기하 정답은 ${r2(S1exact)}㎡ 다(검사 K7) [C26].`,
  F4: `그림 4. 단면 A–A(눈금 s2 에서 경로에 수직으로 자르고 +s 쪽을 봄, 가로축 = d). 기둥 C03(d −3)·C09(d +1)는 L1 바닥판 윗면에서 SL2 아랫면 ${colTop.toFixed(2)} 까지 선다. 보가 없으므로 위끝 기준은 판이다(무량판, 검사 K6) [C17, C25]. 판 SL2 의 바깥 끝은 P1 에서 d +${SL2.dout}, 받침 열(d +1)에서 잰 캔틸레버는 ${cantilever.toFixed(2)} 이다(검사 K4) [C24]. 안쪽 끝은 매스 안쪽 변(d ${r2(M.rin - R)})에서 잘렸다. 흐린 사각은 매스 M1 의 단면, GL 은 지반선(작업 가설 H-31-7). 받침 열 d +1 은 그림에는 축처럼 보이지만 데이터에는 질서 요소가 아니다(G27).`,
  F5: `그림 5. 판 바깥 가장자리를 적는 세 방법(같은 단면, 같은 축척, 바깥쪽 부분). (a) K2: 매스 바깥 변이 판을 자른다. 끝은 d +${r2(M.rout - R)}, 캔틸레버 ${r2(cantileverK2).toFixed(2)}(검사 K5). (b) 경로: 판 끝을 P1 의 d +${SL2.dout} 로 적는다. 캔틸레버 ${r2(cantilever).toFixed(2)}. 이 시험이 쓴 값이다. (c) 받침 경로: 받침 열을 P1 을 d +1 띄운 경로 P2 로 세우고 판 끝을 P2 의 d +3 으로 적는다. 모양은 (b)와 같지만 받침 열을 옮기면 판 끝이 따라가 캔틸레버가 유지된다. (a)와 (b)는 같은 장면에서 판 끝이 1m 다르다. 어느 쪽이 원본인지가 빈칸 G26, 받침에서 잴지가 G27 이다 [C11, C12, C24].`,
  F6: `그림 6. 빈칸 자리 표시. 파란 점이 이번 시험에서 임시 값을 고른 자리다. 새 빈칸 여덟(G20~G27)과 다시 만난 셋(G1 평면 절단 높이, G13 단면 뷰, G10 판의 기본 윤곽은 #31 이 닫았다가 다시 열림). 모양을 바꾸는 빈칸(G10, G13, G20, G21, G23~G26)을 먼저 닫아야 한다. 푸른 칸은 판 SL2, 옅은 칸은 실 S1 이다. 번호와 선택지는 본문 표 2 [C5, C19].`,
};

const figures = [figOrders(), figBodies(), figPlan(), figSection(), figEdge(), figGaps()].map((f) => ({ id: f.id, caption: CAP[f.id], ...f }));
const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = figures;
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');
console.log(`도판 ${figures.length}장. L=${r3(L)} n(round/floor/ceil)=${nRule.round}/${nRule.floor}/${nRule.ceil} step=${r3(STEP)} 열 간격(현) ${chordMeasured.join('/')} 호 ${rowSpacing.map((r) => r.arc).join('/')}`);
console.log(`캔틸레버 경로 ${r2(cantilever)} K2 ${r2(cantileverK2)} 기둥 위끝 ${r2(colTop)} S1 ${r2(S1area)} 정답 ${r2(S1exact)} (${r2(s1err)}%) SL2 정답 ${r2(SL2exact)}`);
console.log('근사:', JSON.stringify(APPROX));
console.log('metrics:', JSON.stringify(metrics));
console.log('checks:', checks.map((c) => `${c.name.split(' ')[0]} ${c.pass ? 'pass' : 'FAIL'}`).join(', '));
