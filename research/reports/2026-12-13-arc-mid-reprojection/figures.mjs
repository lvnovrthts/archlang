#!/usr/bin/env node
// #50 보고서 생성: reproj.mjs 계산 → results.json, 검사, 표·도판 → data.json(article.json 의 글 + 자리표시 치환).
// 사용법: node research/reports/2026-12-13-arc-mid-reprojection/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-13-arc-mid-reprojection
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { experiment, RULES, MOVES, arcPoints, arcAt, arcFrom, reproject, sub, add, mul, len, r2, r3, T2 } from './reproj.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'reproj.mjs')]); // results.json
const E = experiment();
const f2 = (x) => r2(x).toFixed(2);
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const sg = (x) => (x >= 0 ? '+' : '−') + f1(Math.abs(x));
const S = (mv, rule) => E.states.find((s) => s.move === mv && s.rule === rule);

// ---------- 검사 ----------
const checks = [];
function check(name, ok, got) { checks.push({ name, ok, got: String(got) }); if (!ok) throw new Error(`검사 실패: ${name} (${got})`); }
const exact0 = (84 * 80 * Math.PI) / 180; // (23² − 19²)/2 · θ
check('기준 상태 축 면적 = 원호 띠 공식 117.2861', Math.abs(E.area0 - exact0) < 1e-9, E.area0.toFixed(4));
for (const s of E.states.filter((x) => !x.fail)) check(`${s.move} ${s.rule} 정확 면적 ≈ 폴리라인 면적(0.1% 안)`, Math.abs(s.area - s.areaPoly) / s.area < 1e-3, `${f2(s.area)} / ${f2(s.areaPoly)}`);
for (const s of E.states.filter((x) => x.rule === 'R1')) check(`${s.move} R1 중앙각 80° 그대로`, Math.abs(s.thetaO - 80) < 1e-9, s.thetaO);
for (const s of E.states.filter((x) => x.rule === 'R1')) check(`${s.move} R1 처짐 비율 s/c 그대로`, Math.abs(s.Wo.s / s.Wo.c - E.base.Wo.s / E.base.Wo.c) < 1e-9, r3(s.Wo.s / s.Wo.c));
for (const s of E.states.filter((x) => x.rule === 'R2')) check(`${s.move} R2 반지름 23 그대로`, Math.abs(s.Ro - 23) < 1e-9, s.Ro);
for (const s of E.states.filter((x) => x.rule === 'R3')) check(`${s.move} R3 처짐 그대로`, Math.abs(s.sO - E.base.Wo.s) < 1e-9, r3(s.sO));
for (const s of E.states.filter((x) => x.rule === 'R0')) check(`${s.move} R0 새 호가 옛 mid 를 지남`, s.midShift < 0.01, r3(s.midShift));
check('기준점(ADR-0031 규칙) = 가운데 원 r 21 위 (0, 21)', Math.abs(E.ref0.at[0]) < 0.051 && Math.abs(E.ref0.at[1] - 21) < 0.051, E.ref0.at.map(r3));
check('기준 상태 무게중심 r 19.39, 안쪽 축에서 0.39(#46·#47 와 같음)', Math.abs(E.ref0.g[1] - 19.393) < 0.001, r3(E.ref0.g[1]));
const m9 = ['R1', 'R2', 'R3'].map((r) => S('M9', r));
check('M9 통째 평행 이동: R1·R2·R3 은 강체(R 23, θ 80)', m9.every((s) => Math.abs(s.Ro - 23) < 1e-9 && Math.abs(s.thetaO - 80) < 1e-9), m9.map((s) => r3(s.Ro)).join(','));
check('되돌리기: R1·R2·R3 과 R0(mid 그대로)는 처음 호로 돌아옴', E.trips.filter((t) => !(t.rule === 'R0' && t.place === 'Ph')).every((t) => t.dR < 1e-9 && t.dTheta < 1e-9), 'dR < 1e-9');
const tripR0h = E.trips.filter((t) => t.rule === 'R0' && t.place === 'Ph');
check('되돌리기: R0 + mid 를 가운데로 옮겨 적으면 돌아오지 않음', tripR0h.every((t) => t.dTheta > 0.1), tripR0h.map((t) => f2(t.dTheta)).join(','));
const Rstar = (1.2 ** 2 + 0.1 ** 2) / (2 * 0.1);
check('flat 판 처짐이 반두께 0.1 을 넘는 반지름 R* = 7.25', Math.abs(Rstar - 7.25) < 1e-9, Rstar);
check('T2 열 가지 이동에서 반원 넘김·뒤집힘·실패 없음', E.states.every((s) => !s.fail && !s.flipped && !s.major), 'none');
check('창 폭 차이 1cm 안(flat 호 길이, curved 현)', E.states.every((s) => Math.abs(s.win.flat.arc - 2.4) < 0.01 && Math.abs(s.win.curved.chord - 2.4) < 0.01), 'ok');
check('저장 기준점 이탈은 M10·R3 한 번', E.states.filter((s) => !s.refIn).map((s) => s.move + s.rule).join() === 'M10R3', E.states.filter((s) => !s.refIn).map((s) => s.move + s.rule).join());
check('모든 상태의 face 가 단순 다각형(벽이 서로 건너지 않음)', E.states.every((s) => s.fail || s.valid), 'valid');

// ---------- 규칙별 집계 ----------
const extendMoves = ['M1', 'M2', 'M10'], shortenMoves = ['M3'];
const summary = RULES.map((r) => {
  const ss = E.states.filter((s) => s.rule === r.id && !s.fail);
  const dirOk = [...extendMoves.map((m) => S(m, r.id).area > E.area0), ...shortenMoves.map((m) => S(m, r.id).area < E.area0)].filter(Boolean).length;
  const bandOk = ss.filter((s) => Math.abs(s.band - 4) <= 0.3).length;
  return {
    id: r.id, n: ss.length, exits: ss.filter((s) => !s.refIn).length, lowClear: ss.filter((s) => s.refIn && s.refClear < 0.5).length,
    gOut: ss.filter((s) => !s.rp.gInside).length, dirOk, bandOk, rigid: Math.abs(S('M9', r.id).Ro - 23) < 1e-9 && Math.abs(S('M9', r.id).thetaO - 80) < 1e-9,
    maxShift: Math.max(...ss.map((s) => s.midShift)), winMax: Math.max(...ss.map((s) => s.win.flat.sag)),
    minClear: Math.min(...ss.map((s) => s.refClear)),
  };
});
const SM = Object.fromEntries(summary.map((s) => [s.id, s]));

// ---------- 그리기 도구 ----------
const P = (p) => [r2(p[0]), r2(p[1])];
const pl = (pts, role, extra = {}) => ({ kind: 'polyline', points: pts.map(P), role, ...extra });
const pg = (pts, role, extra = {}) => ({ kind: 'polygon', points: pts.map(P), role, ...extra });
const tx = (at, text, o = {}) => ({ kind: 'text', at: P(at), text, size: 's', ...o });
const dot = (at, text, role) => ({ kind: 'dot', at: P(at), text, ...(role ? { role } : {}) });
const arrow = (a, b, role = 'accent', text) => ({ kind: 'arrow', points: [P(a), P(b)], role, ...(text ? { text } : {}) });
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};
const ROLE = { R0: 'accent', R1: 'axis', R2: 'beyond', R3: 'note' };
const B = E.base;
// 화면 틀: x −17 ~ +27, y 13 ~ 29 (축 좌표). 칸 안에서 (−17, 13) 이 (0, 0) 이 되게 옮긴다
const OX = 16.5, OY = -12.5;
const stack = (a, b, ta, tb) => ({ width: 39, height: 35, shapes: [...a.map((x) => shift(x, 0, 17.6)), tx([0.6, 34.4], `(a) ${ta}`, { anchor: 'start' }), ...b, tx([0.6, 16.8], `(b) ${tb}`, { anchor: 'start' })] });
const wallsGhost = () => [pl(arcPoints(B.Wo, 80), 'ghost'), pl(arcPoints(B.Wi, 80), 'ghost'), pl([B.VwO, B.VwI], 'ghost'), pl([B.VeO, B.VeI], 'ghost')];
// 규칙 이름표 자리: 바깥 벽 호 위 t 자리에서 바깥쪽(중심 반대)으로 띄운다
function tag(a, t, text, out = 0.9, dx = 0) {
  const p = arcAt(a, t), q = arcAt(a, Math.min(1, t + 0.01));
  const u = sub(q, p), n = mul([u[1], -u[0]], 1 / len(u)); // A→B 진행 오른쪽 = sigma +1 호에서 바깥
  return tx(add(add(p, mul(n, out * (a.sigma || 1))), [dx, 0]), text, { role: 'note' });
}
function overlay(mvId, { tags = {}, inner = false } = {}) {
  const sh = [...wallsGhost()];
  const mv = MOVES.find((m) => m.id === mvId);
  const s0 = S(mvId, 'R0');
  for (const r of ['R3', 'R2', 'R1', 'R0']) {
    const s = S(mvId, r);
    if (s.fail) continue;
    sh.push(pl(arcPoints(s.Wo, 120), ROLE[r]));
    if (inner) sh.push(pl(arcPoints(s.Wi, 120), ROLE[r]));
  }
  // 이름표: 규칙마다 다른 t 자리에서, 모든 호 묶음 바깥(원점에서 먼 쪽)으로 띄우고 지시선을 긋는다
  const arcsAll = ['R0', 'R1', 'R2', 'R3'].map((r) => S(mvId, r)).filter((x) => !x.fail).map((x) => arcPoints(x.Wo, 360));
  const radAt = (pts, phi) => { let best = null; for (const q of pts) { const d = Math.abs(Math.atan2(q[1], q[0]) - phi); if (!best || d < best[0]) best = [d, len(q)]; } return best[1]; };
  for (const [r, t] of Object.entries(tags)) {
    const s = S(mvId, r);
    if (s.fail) continue;
    const p = arcAt(s.Wo, t), phi = Math.atan2(p[1], p[0]), top = Math.max(...arcsAll.map((a) => radAt(a, phi)));
    const u = [Math.cos(phi), Math.sin(phi)], at = mul(u, top + 1.3);
    sh.push(pl([p, mul(u, top + 0.75)], 'note'), tx(at, r, { role: 'note' }));
  }
  if (!inner) sh.push(pl(arcPoints(B.Wi, 80), 'beyond'));
  sh.push(pl([s0.VeO2, s0.VeI2], 'note'), pl([s0.VwO2, B.VwI], 'note'));
  sh.push(dot(B.Wo.M, 'M', 'note'));
  if (mv.who === 'outer') sh.push(arrow(B.Wo.M, add(B.Wo.M, mul(mv.v, 0.98))), arrow(B.VeO, add(B.VeO, mul(mv.v, 0.98))));
  else sh.push(arrow(B.VeO, add(B.VeO, mul(mv.v, len(mv.v) > 1.6 ? 0.96 : 0.9))));
  if (mv.who === 'both') sh.push(arrow(B.VeI, add(B.VeI, mul(mv.v, 0.96))));
  sh.push(dot(s0.VeO2, "B'", 'accent'));
  return sh.map((x) => shift(x, OX, OY));
}

// ---------- 도판 ----------
// F1 세 점 호의 양과 두 축
const F1a = (() => {
  const a = B.Wo, H = mul(add(a.A, a.B), 0.5);
  return [
    pl(arcPoints(a, 90), 'accent'), pl([a.A, a.B], 'note'), pl([H, a.M], 'note'), pl([a.C, a.A], 'ghost'), pl([a.C, a.B], 'ghost'),
    dot(a.A, 'A', 'note'), dot(a.B, 'B', 'note'), dot(a.M, 'M (mid)', 'accent'), dot(a.C, 'C', 'note'),
    tx(add(H, [0.6, 2.2]), `처짐 s ${f2(a.s)}`, { anchor: 'start' }), tx(add(H, [0, -1.2]), `현 c ${f2(a.c)}`), tx(add(a.C, [0, 3.2]), `θ ${f1((a.theta * 180) / Math.PI)}°`), tx(add(a.C, [8.6, 6.5]), `R ${f1(a.R)}`),
  ].map((x) => shift(x, 23, 1.6));
})();
const F1b = (() => {
  const a = B.Wo, s = S('M2', 'R1');
  return [
    pl(arcPoints(a, 90), 'ghost'), pl([a.A, a.B], 'ghost'), pl(arcPoints(s.Wo, 90), 'accent'), pl([s.Wo.A, s.Wo.B], 'note'),
    pl([mul(add(s.Wo.A, s.Wo.B), 0.5), s.Wo.M], 'note'), dot(a.M, 'M', 'note'), dot(s.Wo.M, "M'", 'accent'), dot(s.Wo.B, "B'", 'accent'), dot(a.A, 'A', 'note'),
    arrow(a.B, add(a.B, mul(sub(s.Wo.B, a.B), 0.93))), tx([0, 11.5], `θ 80° 그대로`), tx([0, 9.7], `s/c ${f2(s.Wo.s / s.Wo.c)} 그대로`),
  ].map((x) => shift(x, 23, 1.6));
})();

const TG = { R0: 0.22, R1: 0.4, R2: 0.6, R3: 0.78 };
const F2 = { a: overlay('M2', { tags: TG }), b: overlay('M3', { tags: TG }) };
const F3 = { a: overlay('M5', { tags: TG }), b: overlay('M6', { tags: TG }) };
const F4 = { a: overlay('M7', { inner: true, tags: TG }), b: overlay('M9', { tags: { R0: 0.3, R1: 0.62 } }).map((x) => (x.kind === 'text' && x.text === 'R1' ? { ...x, text: 'R1·R2·R3' } : x)) };

// F5 경계 사례: (a) c'/c 에 따른 중앙각 그래프, (b) c'/c = 0.3 의 호
const GX = (k) => 2.4 + k * 6.0, GY = (t) => 1.0 + t / 36; // k 0~2 → 1.2~13.6, θ 0~360 → 0.9~10.9
const F5a = [
  pl([[GX(0), GY(0)], [GX(2), GY(0)]], 'note'), pl([[GX(0), GY(0)], [GX(0), GY(360)]], 'note'),
  pl([[GX(0), GY(180)], [GX(2), GY(180)]], 'grid'), tx([GX(0) - 0.15, GY(180)], '180°', { anchor: 'end' }), tx([GX(2), GY(180) + 0.35], '반원', { anchor: 'end' }),
  pl([[GX(1), GY(0)], [GX(1), GY(360)]], 'grid'), tx([GX(1), GY(0) - 0.45], "c'/c = 1"), tx([GX(0), GY(0) - 0.45], '0'), tx([GX(2), GY(0) - 0.45], '2'),
  tx([GX(0) - 0.15, GY(360)], '360°', { anchor: 'end' }), tx([GX(0) - 0.15, GY(80)], '80°', { anchor: 'end' }),
];
for (const r of RULES) {
  const pts = E.sweep.filter((w) => !w[r.id].fail).map((w) => [GX(w.k), GY(w[r.id].theta)]);
  F5a.push(pl(pts, ROLE[r.id]));
}
const lastOk = (id) => E.sweep.filter((w) => !w[id].fail).at(-1);
F5a.push(tx([GX(0.4) + 0.6, GY(300)], 'R0', { anchor: 'start', role: 'note' }));
F5a.push(tx([GX(0.25) - 0.6, GY(215)], 'R3', { anchor: 'end', role: 'note' }));
F5a.push(tx([GX(1.6), GY(80) + 0.4], 'R1', { role: 'note' }));
F5a.push(tx([GX(lastOk('R2').k) + 0.3, GY(lastOk('R2').R2.theta) - 0.5], 'R2 끝(현 = 지름)', { anchor: 'start', role: 'note' }), tx([GX(1.25), GY(lastOk('R2').R2.theta) - 2.3], 'R2', { role: 'note' }));
F5a.push(dot([GX(lastOk('R2').k), GY(lastOk('R2').R2.theta)], '', 'note'));
const k5 = 0.3;
const F5b = (() => {
  const A = B.VwO, u = sub(B.VeO, A), B2 = add(A, mul(u, k5)), sh = [];
  for (const r of ['R3', 'R2', 'R1', 'R0']) { const a = reproject(r, B.Wo, A, B2); sh.push(pl(arcPoints(a, 160), ROLE[r])); }
  sh.push(dot(A, 'A', 'note'), dot(B2, "B'", 'accent'), dot(B.Wo.M, 'M', 'note'), pl([A, B.VeO], 'ghost'), pl(arcPoints(B.Wo, 80), 'ghost'));
  const a0 = reproject('R0', B.Wo, A, B2), a3 = reproject('R3', B.Wo, A, B2);
  sh.push(tx(add(a0.C, [-a0.R - 0.9, 0]), 'R0', { role: 'note' }), tx(add(arcAt(a3, 0.5), [0, 0.8]), 'R3', { role: 'note' }), tx(add(mul(add(A, B2), 0.5), [0.2, 1.9]), 'R1', { role: 'note' }), tx(add(mul(add(A, B2), 0.5), [0.2, -0.9]), 'R2', { role: 'note' }));
  return sh;
})();
const bx = F5b.flatMap((s) => s.points ?? [s.at]);
const bminX = Math.min(...bx.map((p) => p[0])), bminY = Math.min(...bx.map((p) => p[1])), bmaxX = Math.max(...bx.map((p) => p[0])), bmaxY = Math.max(...bx.map((p) => p[1]));
const F5bS = F5b.map((s) => shift(s, -bminX + 1.2, -bminY + 0.8));

// F6 기준점: 기준 상태, M10 R0, M10 R3
function refPanel(s, title) {
  const ring = s ? s.ring : null, sh = [];
  const Wo = s ? s.Wo : B.Wo, Wi = s ? s.Wi : B.Wi;
  if (ring) sh.push(pg(ring, 'space'));
  else sh.push(pg([...arcPoints(B.Wi, 120), ...arcPoints(B.Wo, 120).reverse()], 'space'));
  sh.push(pl(arcPoints(Wo, 120), s ? ROLE[s.rule] : 'accent'), pl(arcPoints(Wi, 120), 'beyond'));
  const VeO = s ? s.VeO2 : B.VeO;
  sh.push(pl([VeO, B.VeI], 'note'), pl([B.VwO, B.VwI], 'note'));
  if (s) sh.push(pl(arcPoints(B.Wo, 80), 'ghost'));
  const ref0 = E.ref0.at, g = s ? s.rp.g : E.ref0.g;
  sh.push(dot(ref0, '', s && !s.refIn ? 'accent' : 'note'), tx(add(ref0, [-0.5, 0.9]), s ? (s.refIn ? '기준점(안)' : '기준점(밖)') : '기준점 (0, 21)', { anchor: 'end' }));
  sh.push({ kind: 'dot', at: P(g), text: '', role: 'ghost' }, tx(add(g, [-0.6, -0.1]), 'g', { anchor: 'end' }));
  if (s && !s.refIn) sh.push(dot(s.rp.at, '', 'accent'), tx(add(s.rp.at, [0.6, -0.9]), '새 기준점', { anchor: 'start', role: 'accent' }), arrow(ref0, add(ref0, mul(sub(s.rp.at, ref0), 0.8))));
  return sh.map((x) => shift(x, 8, -15));
}

const RN = Object.fromEntries(RULES.map((r) => [r.id, r.name]));
const legend = 'R0 mid 고정 = 파란 굵은 선, R1 중앙각 = 일점쇄선, R2 반지름 = 가는 실선, R3 처짐 = 회색 가는 선, 흐린 선 = 옮기기 전';
const figures = [
  { id: 'F1', view: 'plan', wide: true, caption: `그림 1. 세 점 호의 양과 재투영의 뜻. (a) T2 바깥 벽 Wo 의 축 호: 두 끝 A(130°)·B(50°)와 호 위 점 M(mid). 현 c ${f2(B.Wo.c)}, 처짐 s ${f2(B.Wo.s)}, 중앙각 θ 80°, 반지름 R 23 가운데 둘이 정해지면 나머지가 정해진다. (b) 끝 B 를 B' 로 옮기고 중앙각을 지키면(R1) 새 호는 옛 호의 닮은꼴이고 s/c 도 그대로다. 그래서 "중앙각 유지"와 "처짐 비율 유지"는 같은 규칙이다(C9). 좌표는 경로 원호의 중심이 원점, m [C1, C9].`, panels: [
    { title: '세 점 호', width: 46, height: 26.4, shapes: F1a },
    { title: "B → B', 중앙각 유지 = 닮음", width: 46, height: 26.4, shapes: F1b },
  ] },
  { id: 'F2', view: 'plan', wide: true, caption: `그림 2. 동쪽 바깥 꼭짓점을 접선 방향으로 6m 옮길 때 규칙별 새 바깥 벽(축). 같은 축척으로 겹쳐 그렸다. ${legend}. (a) 바깥으로(호를 늘리는 쪽): 실 면적 R0 ${f1(S('M2', 'R0').area)}, R1 ${f1(S('M2', 'R1').area)}, R2 ${f1(S('M2', 'R2').area)}, R3 ${f1(S('M2', 'R3').area)}㎡(옮기기 전 ${f1(E.area0)}). R1·R3 은 벽을 늘였는데 실이 줄어든다. (b) 안으로(줄이는 쪽): R0 만 면적이 준다. M 은 설계자가 찍은 mid 로, R0 의 새 벽만 그 점을 지난다 [C10, C12].`, ...stack(F2.a, F2.b, '접선 바깥 6 (M2)', '접선 안 6 (M3)') },
  { id: 'F3', view: 'plan', wide: true, caption: `그림 3. 같은 꼭짓점을 반지름 방향으로 옮길 때. ${legend}. (a) 바깥으로 6m(M5): R0 는 M 을 지난 채 반지름 ${f1(S('M5', 'R0').Ro)} 로 펴진다. 서쪽 절반은 조금 안으로 들어오지만 호 가운데는 제자리라 띠 폭(호 가운데에서 안쪽 벽까지)이 ${f2(S('M5', 'R0').band)} 이다. R1·R2 는 호 전체가 부풀어 띠 폭이 ${f2(S('M5', 'R1').band)}·${f2(S('M5', 'R2').band)} 가 된다(옮기기 전 4.00). (b) 안으로 1.5m(M6): R1·R2·R3 은 호 전체가 내려앉아 띠 폭이 ${f2(S('M6', 'R2').band)}~${f2(S('M6', 'R3').band)} 로 준다. R0 는 ${f2(S('M6', 'R0').band)} [C10, C12].`, ...stack(F3.a, F3.b, '반지름 바깥 6 (M5)', '반지름 안 1.5 (M6)') },
  { id: 'F4', view: 'plan', wide: true, caption: `그림 4. 두 벽이나 두 끝이 함께 움직일 때. ${legend}. (a) 동쪽 끝벽을 통째 동쪽으로 3m(M7): 바깥 벽과 안쪽 벽의 동쪽 끝이 함께 움직이고, 두 벽에 같은 규칙을 따로 적용한다. 어느 규칙도 두 벽을 동심으로 지키지 않는다(R2 는 두 원의 중심이 갈린다). (b) 바깥 벽의 두 끝을 함께 북쪽으로 1m(M9): R1·R2·R3 은 벽을 그대로 평행 이동하지만(셋이 겹침), R0 는 mid 가 제자리에 남아 벽이 반지름 ${f1(S('M9', 'R0').Ro)}, 중앙각 ${f1(S('M9', 'R0').thetaO)}° 로 휜다 [C10, C13].`, ...stack(F4.a, F4.b, '동쪽 끝벽 동 3 (M7)', '바깥 벽 통째 북 1 (M9)') },
  { id: 'F5', view: 'diagram', width: 15.6, height: 11.8, caption: `그림 5. 경계 사례: 현 길이 비에 따른 새 중앙각. A 를 두고 B' 를 옛 현 방향 위에서 당기거나 밀어 c'/c 를 0.02~2 로 훑었다(가로 c'/c, 세로 새 중앙각 0~360°). R1(일점쇄선)은 늘 80°. R0(파란 선)는 c'/c ≈ ${f2(E.cross.R0)} 아래에서, R3(회색 선)은 ≈ ${f2(E.cross.R3)} 아래에서 반원을 넘어 큰 호가 된다. R2(가는 실선)는 현이 지름 46 을 넘는 c'/c ${f2((2 * 23) / B.Wo.c)} 에서 끊긴다(불가) [C11].`, shapes: F5a },
  { id: 'F6', view: 'plan', width: r2(bmaxX - bminX + 2.4), height: r2(bmaxY - bminY + 1.6), caption: `그림 6. 아주 짧은 현: c'/c = ${k5} 일 때의 네 호(같은 축척). R0(파란 선)는 B' 가 M 보다 A 쪽으로 오며 M 을 지나는 큰 고리가 되고, R3(회색 선)은 처짐 5.38 을 지키느라 반원을 넘는 작은 고리가 된다. R1·R2 는 작은 호로 남는다. 흐린 선은 옛 호와 옛 현 [C11].`, shapes: F5bS },
  { id: 'F7', view: 'plan', wide: true, caption: `그림 7. 기준점(ADR-0031 결정 2: 무게중심 g 가 안쪽 벽 축에서 ${f2(E.ref0.gClear)} 라 여유 0.5 미달 → 여유 0.5 이상인 medial axis 중 g 에 가장 가까운 점). (a) 옮기기 전: 기준점 (0, 21), 경계에서 ${f2(E.ref0.clear)}. (b) 접선 바깥 10m(M10) + R0: 기준점이 face 안에 남는다(여유 ${f2(S('M10', 'R0').refClear)}). (c) 같은 이동 + R3: 바깥 벽이 반지름 ${f1(S('M10', 'R3').Ro)} 로 펴지며 기준점 위를 지나가 기준점이 face 밖(${f2(-S('M10', 'R3').refClear)} 바깥)이 된다. D-028 대로 새 face 안에 다시 놓고 알린다(새 기준점 (${S('M10', 'R3').rp.at.map(f1).join(', ')})) [C5, C14].`, panels: [
    { title: '옮기기 전', width: 22, height: 10, shapes: refPanel(null) },
    { title: 'M10 · R0', width: 22, height: 10, shapes: refPanel(S('M10', 'R0')) },
    { title: 'M10 · R3', width: 22, height: 10, shapes: refPanel(S('M10', 'R3')) },
  ] },
];

// ---------- 표 ----------
const moveRows = MOVES.map((m) => {
  const row = [`${m.id} ${m.name}`];
  for (const r of RULES) {
    const s = S(m.id, r.id);
    row.push(s.fail ? `불가(${s.fail})` : `${f1(s.area)} (${sg(s.area - E.area0)}) · R ${f1(s.Ro)} · θ ${f1(s.thetaO)}° · 띠 ${f2(s.band)}`);
  }
  return row;
});
const refRows = MOVES.map((m) => {
  const row = [`${m.id} ${m.name}`];
  for (const r of RULES) {
    const s = S(m.id, r.id);
    row.push(`${s.refIn ? '안' : '**밖**'} ${f2(s.refClear)} · g ${s.rp.gInside ? '안' : '밖'} · 창 ${f2(s.win.flat.arc)}/${f2(s.win.curved.chord)}`);
  }
  return row;
});
const tableMoves = { table: { caption: `표 2. 꼭짓점 이동 10가지 × 규칙 4가지의 실 S1(축 면적 ㎡, 괄호는 옮기기 전 ${f2(E.area0)} 와의 차), 새 바깥 벽의 반지름 R 과 중앙각 θ, 띠 폭(바깥 벽 호의 가운데에서 안쪽 벽 축까지, 옮기기 전 4.00). 접선·반지름 방향은 50° 자리 기준. M7·M8 은 동쪽 끝벽의 두 꼭짓점을 함께, M9 는 바깥 벽 두 끝을 함께 옮긴다. reproj.mjs 계산, 면적은 호 그대로(활꼴 넓이) 정확 계산 [C10].`, head: ['이동', ...RULES.map((r) => `${r.id} ${r.name}`)], rows: moveRows } };
const tableRef = { table: { caption: `표 3. 같은 40개 상태의 기준점과 창. "안/밖 n" = 저장된 기준점 (0, 21) 이 새 face 안인가와 경계까지 거리(밖이면 음수). "g" = 새 face 의 무게중심이 face 안인가. "창 a/b" = 창 O1 을 flat(폭 = 현 2.40)으로 적었을 때 차지하는 축 호 길이 a 와, curved(폭 = 축 호 길이 ${f2(E.win0.flat.arc)})로 적었을 때의 현 b [C10, C14, C15].`, head: ['이동', ...RULES.map((r) => r.id)], rows: refRows } };
const tableSum = { table: { caption: '표 4. 규칙별 집계(10개 이동). "늘림·줄임 방향" = 호를 늘리는 이동(M1·M2·M10)에서 면적이 늘고 줄이는 이동(M3)에서 주는가(4개 중). "띠 폭 유지" = 띠 폭 4.00 ± 0.30(10개 중). "통째 이동 = 강체" = M9 에서 반지름·중앙각이 그대로인가. "옛 mid 에서 새 벽까지" = 설계자가 찍은 점에서 새 벽이 얼마나 멀어지나(최대) [C10, C12~C15].', head: ['규칙', '기준점 밖', '기준점 여유 < 0.5', '무게중심 밖', '늘림·줄임 방향', '띠 폭 유지', '통째 이동 = 강체', '옛 mid 에서 새 벽까지(최대)', 'flat 창 처짐(최대)'], rows: summary.map((s) => [`${s.id} ${RN[s.id]}`, `${s.exits}`, `${s.lowClear}`, `${s.gOut}`, `${s.dirOk}/4`, `${s.bandOk}/10`, s.rigid ? '예' : '아니오', f2(s.maxShift), f2(s.winMax)]) } };

// ---------- data.json ----------
const article = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const blocks = { '{{TABLE_MOVES}}': tableMoves, '{{TABLE_REF}}': tableRef, '{{TABLE_SUM}}': tableSum };
for (const sec of article.sections) sec.body = sec.body.map((b) => (typeof b === 'string' && blocks[b] ? blocks[b] : b));
const vars = {
  '{{area0}}': f2(E.area0), '{{nStates}}': E.states.length, '{{nChecks}}': checks.length,
  '{{m2a0}}': f1(S('M2', 'R0').area), '{{m2a1}}': f1(S('M2', 'R1').area), '{{m2a2}}': f1(S('M2', 'R2').area), '{{m2a3}}': f1(S('M2', 'R3').area),
  '{{m3a0}}': f1(S('M3', 'R0').area), '{{m3a1}}': f1(S('M3', 'R1').area), '{{m3a2}}': f1(S('M3', 'R2').area), '{{m3a3}}': f1(S('M3', 'R3').area),
  '{{m5R0}}': f1(S('M5', 'R0').Ro), '{{m5b1}}': f2(S('M5', 'R1').band), '{{m5b2}}': f2(S('M5', 'R2').band), '{{m5b0}}': f2(S('M5', 'R0').band),
  '{{m9R}}': f1(S('M9', 'R0').Ro), '{{m9t}}': f1(S('M9', 'R0').thetaO),
  '{{crossR0}}': f2(E.cross.R0), '{{crossR3}}': f2(E.cross.R3), '{{kR2}}': f2((2 * 23) / B.Wo.c),
  '{{ref0x}}': f1(E.ref0.at[0]), '{{ref0y}}': f1(E.ref0.at[1]), '{{gClear}}': f2(E.ref0.gClear),
  '{{m10c3}}': f2(-S('M10', 'R3').refClear), '{{m10R3}}': f1(S('M10', 'R3').Ro), '{{m10rp}}': S('M10', 'R3').rp.at.map(f1).join(', '),
  '{{flatMin}}': f2(Math.min(...E.states.map((s) => s.win.flat.arc))), '{{flatMax}}': f2(Math.max(...E.states.map((s) => s.win.flat.arc))),
  '{{curMin}}': f2(Math.min(...E.states.map((s) => s.win.curved.chord))), '{{curMax}}': f2(Math.max(...E.states.map((s) => s.win.curved.chord))),
  '{{sagMax}}': f2(Math.max(...E.states.map((s) => s.win.flat.sag))), '{{Rstar}}': f2(Rstar), '{{arcw}}': f2(E.win0.flat.arc),
  '{{tripR0}}': tripR0h.map((t) => f1(t.dTheta)).join('°·') + '°',
  '{{minc0}}': f2(SM.R0.minClear), '{{dir0}}': SM.R0.dirOk, '{{dir1}}': SM.R1.dirOk, '{{dir2}}': SM.R2.dirOk, '{{dir3}}': SM.R3.dirOk,
  '{{band0}}': SM.R0.bandOk, '{{band1}}': SM.R1.bandOk, '{{band2}}': SM.R2.bandOk, '{{band3}}': SM.R3.bandOk,
  '{{ex0}}': SM.R0.exits, '{{ex1}}': SM.R1.exits, '{{ex2}}': SM.R2.exits, '{{ex3}}': SM.R3.exits,
  '{{lc0}}': SM.R0.lowClear, '{{lc1}}': SM.R1.lowClear, '{{lc2}}': SM.R2.lowClear, '{{lc3}}': SM.R3.lowClear,
  '{{go0}}': SM.R0.gOut, '{{go1}}': SM.R1.gOut, '{{go2}}': SM.R2.gOut, '{{go3}}': SM.R3.gOut,
};
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`검사 ${checks.length}개 통과`);
console.log(JSON.stringify(summary.map((s) => ({ ...s, maxShift: r3(s.maxShift), winMax: r3(s.winMax), minClear: r3(s.minClear) }))));
console.log('cross', JSON.stringify(E.cross));
