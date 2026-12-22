#!/usr/bin/env node
// #95 보고서 생성: kpi.mjs 계산 → results.json + data.json(본문·표·도판). 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, pareto, elites, KPI, WALK, CORRIDOR, WALL_T, r1, r2 } from './kpi.mjs';
import { HOUSING } from '../2026-12-19-form-type-axes/plans.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = evaluate();
const by = Object.fromEntries(R.map((r) => [r.id, r]));
const rows = R.map((r) => ({ id: r.id, ...r.kpi }));
const PA = pareto(rows, ['foot', 'height']);
const PAe = pareto(rows, ['foot', 'height'], 0.02);
const PB = pareto(rows, ['net', 'dual']);
const PAll = pareto(rows, ['net', 'dual', 'foot', 'height']);
const EL1 = elites(R, 'access', 'height', 'net');
const EL2 = elites(R, 'access', 'outline', 'net');
const front = (P) => P.filter((x) => x.front).map((x) => x.id);
const name = (id) => by[id].name;
const pct = (x) => `${Math.round(x * 1000) / 10}%`;
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ plans: R.map(({ walk, ...r }) => ({ ...r, walk: walk && { lo: walk.lo, hi: walk.hi, worst: walk.worst, plan: walk.plan, base: walk.base, fire: walk.fire } })), paretoFootHeight: PA, paretoFootHeightEps2: PAe, paretoNetDual: PB, paretoAll4: PAll, elitesAccessHeight: EL1, elitesAccessOutline: EL2 }, null, 1) + '\n');

// ---------- 그리기 도우미 ----------
const T = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size ?? 's', anchor: o.anchor ?? 'middle', role: o.role ?? 'note' });
const box = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2)), role });
const line = (pts, role = 'note') => ({ kind: 'polyline', points: pts.map((p) => p.map(r2)), role });
const arrow = (pts, role = 'accent', text) => ({ kind: 'arrow', points: pts.map((p) => p.map(r2)), role, ...(text ? { text } : {}) });
const dot = (at, role = 'accent', text) => ({ kind: 'dot', at: at.map(r2), role, ...(text ? { text } : {}) });

// 평면 하나: 세대 = space, 코어 = mass, 복도·홀 = zone. 왼쪽 아래를 (0.8, 0.8) 로 옮긴다
const USE_ROLE = { 세대: 'space', 계단실: 'mass', 승강로: 'mass', 샤프트: 'mass', 화장실: 'mass', 복도: 'zone', 홀: 'zone', 공용실: 'zone' };
function planShapes(plan, extra = () => []) {
  const pts = plan.rooms.flatMap((r) => r.poly);
  const x0 = Math.min(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1]));
  const x1 = Math.max(...pts.map((p) => p[0])), y1 = Math.max(...pts.map((p) => p[1]));
  const tf = (p) => [r2(p[0] - x0 + 0.8), r2(p[1] - y0 + 0.8)];
  const S = [];
  for (const r of plan.rooms) S.push({ kind: 'polygon', points: r.poly.map(tf), role: USE_ROLE[r.use] ?? 'space' });
  for (const r of plan.rooms) S.push({ kind: 'polyline', points: [...r.poly, r.poly[0]].map(tf), role: 'beyond' });
  S.push(...extra(tf));
  return { width: r2(x1 - x0 + 1.6), height: r2(y1 - y0 + 1.6), shapes: S };
}
const P = Object.fromEntries(HOUSING.map((p) => [p.id, p]));

// ---------- F1 평가 네 층 ----------
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 25, height: 9.6,
  caption: '평가 네 층의 흐름. 후보 안은 먼저 계약 검사(DCEL 무결성)를 지나고, 거르기에서 통과·미정·실패 세 값을 받는다. 실패만 빠지고 미정은 알림을 달고 남는다. 알림은 편집을 막지 않는다(D-108). 남은 안은 KPI 로 점수를 받아 파레토 전선으로, 기술자(다양성 축)로 칸을 받아 격자로 간다. 전선과 격자는 같은 안들을 두 가지로 보여 주는 판이고, 고르는 것은 사람이다 [C1, C2, C4, C8, C10]. 이 보고서가 재구성한 개념도다.',
  shapes: [
    box(0.2, 3.4, 4.0, 6.2, 'ghost'), T([2.1, 5.0], '후보 안'), T([2.1, 4.2], '기록 → 펼침'),
    box(4.8, 3.4, 8.6, 6.2, 'ghost'), T([6.7, 5.0], '0 계약 검사'), T([6.7, 4.2], '겹침·면적 합'),
    box(9.4, 3.4, 14.2, 6.2, 'zone'), T([11.8, 5.4], '1 거르기', { role: 'accent' }), T([11.8, 4.6], '통과·미정·실패'), T([11.8, 3.85], '확인된 법규만'),
    box(9.4, 0.4, 14.2, 2.6, 'ghost'), T([11.8, 1.7], '실패만 빠짐'), T([11.8, 0.95], '까닭을 남김'),
    box(15.0, 3.4, 18.8, 6.2, 'mass'), T([16.9, 5.4], '2 알림'), T([16.9, 4.6], '결과구 거짓'), T([16.9, 3.85], '막지 않음'),
    box(19.8, 6.4, 24.8, 9.2, 'mass'), T([22.3, 8.4], '3 점수(KPI)'), T([22.3, 7.6], '→ 파레토 전선'), T([22.3, 6.85], '무게 없음'),
    box(19.8, 0.4, 24.8, 3.2, 'mass'), T([22.3, 2.4], '4 다양성 축'), T([22.3, 1.6], '→ 칸마다 하나'), T([22.3, 0.85], 'MAP-Elites 격자'),
    arrow([[4.0, 4.8], [4.8, 4.8]]), arrow([[8.6, 4.8], [9.4, 4.8]]), arrow([[11.8, 3.4], [11.8, 2.6]], 'note'),
    arrow([[14.2, 4.8], [15.0, 4.8]]), arrow([[18.8, 5.4], [19.8, 7.4]]), arrow([[18.8, 4.2], [19.8, 2.2]]),
    T([13.6, 8.4], '사람이 고른다: 전선 위 안, 칸마다의 안', { role: 'accent' }),
  ],
};

// ---------- F2 복도 너비: 단계에 따라 바뀌는 판정 ----------
const cw = by['중복도'].corridor[0];
function corridorPanel(stage) {
  const S = [box(0, 0, 8, 3, 'space'), box(0, 4.8, 8, 7.8, 'space'), box(0, 3, 8, 4.8, 'zone')];
  if (stage === 0) {
    S.push(line([[0, 3], [8, 3]], 'axis'), line([[0, 4.8], [8, 4.8]], 'axis'));
    S.push({ kind: 'dim', points: [[6.6, 3], [6.6, 4.8]], offset: 0, text: `${cw.centre}` });
    S.push(T([3.2, 1.5], '세대'), T([3.2, 6.3], '세대'), T([3.0, 3.75], '복도'));
  } else {
    S.push(box(0, 2.9, 8, 3.1, 'cut'), box(0, 4.7, 8, 4.9, 'cut'));
    S.push({ kind: 'dim', points: [[6.6, 3.1], [6.6, 4.7]], offset: 0, text: `${cw.clear}` });
    if (stage === 1) S.push(T([3.2, 1.5], '세대(안 모름)'), T([3.2, 6.3], '세대(안 모름)'));
    if (stage >= 2) {
      S.push(box(4.2, 0, 4.3, 2.9, 'cut'), box(4.2, 4.9, 4.3, 7.8, 'cut'));
      S.push(T([2.1, 1.5], '거실', { role: 'accent' }), T([6.1, 1.5], '현관'));
      S.push(T([2.1, 6.3], stage === 2 ? '거실' : '욕실', { role: stage === 2 ? 'accent' : 'note' }), T([6.1, 6.3], stage === 2 ? '현관' : '드레스'));
    }
  }
  return S;
}
const F2 = {
  id: 'F2', view: 'plan', flow: true, wide: true,
  caption: `판정이 단계에 따라 바뀌는 값: 중복도형의 복도 너비. 공동주택 복도는 양옆에 거실이 있으면 유효너비 ${CORRIDOR.both} m, 기타 ${CORRIDOR.other} m 이상이다 [C21, C22]. (a) 실 윤곽만 있는 평면 단계에서 벽 중심선 간격은 ${cw.centre} m 라 어느 요구로도 통과다. (b) 벽 두께 ${WALL_T} m 를 달면 유효너비가 ${cw.clear} m 로 줄고, 세대 안을 모르므로 요구가 ${CORRIDOR.other}인지 ${CORRIDOR.both}인지 정해지지 않아 미정이다. (c) 양옆 세대가 거실을 복도 쪽에 두면 실패, (d) 한쪽이 비거실만 복도에 면하면 통과다(인접 읽기, #75 결정 보류 [C23]). 계산은 kpi.mjs corridor() [C37]. 평면 조각은 #89 중복도형에서 잘라 다시 그렸다.`,
  panels: [
    { title: '평면: 중심선 → 통과', width: 8, height: 7.8, shapes: corridorPanel(0) },
    { title: '벽 두께 → 미정', width: 8, height: 7.8, shapes: corridorPanel(1) },
    { title: '양옆 거실 → 실패', width: 8, height: 7.8, shapes: corridorPanel(2) },
    { title: '한쪽 비거실 → 통과', width: 8, height: 7.8, shapes: corridorPanel(3) },
  ],
};

// ---------- F3 보행거리 세 값 ----------
const gw = by['편복도'].walk.worst;
const galleryPanel = planShapes(P['편복도'], (tf) => {
  const unit = P['편복도'].rooms.find((r) => r.id === gw.unit).poly;
  const far = unit.reduce((b, p) => (Math.abs(p[0] - gw.door[0]) + Math.abs(p[1] - gw.door[1]) > Math.abs(b[0] - gw.door[0]) + Math.abs(b[1] - gw.door[1]) ? p : b));
  return [
    line([far, [gw.door[0], far[1]], gw.door].map(tf), 'note'),
    { kind: 'arrow', points: [gw.door, [gw.stair[0], gw.door[1]], gw.stair].map(tf), role: 'accent' },
    dot(tf(gw.door), 'accent'), dot(tf(gw.stair), 'accent'),
    T(tf([gw.door[0] + 1.2, gw.door[1] - 3.5]), `세대 안 ${gw.inUnit}`, { anchor: 'start' }),
    T(tf([(gw.door[0] + gw.stair[0]) / 2, gw.door[1] + 2.6]), `복도 ${gw.corr}`, { role: 'accent' }),
  ];
});
const walkRows = R.filter((r) => r.walk);
const bar = { width: 52, height: 3 + walkRows.length * 3.4, shapes: [] };
{
  const sx = 0.8, x0 = 10, top = bar.height - 1.2;
  walkRows.forEach((r, i) => {
    const y = top - i * 3.4;
    bar.shapes.push(box(x0 + r.walk.lo * sx, y - 2.2, x0 + r.walk.hi * sx, y - 0.6, r.walk.base === '통과' ? 'space' : 'zone'));
    bar.shapes.push(T([x0 - 0.8, y - 1.8], r.name.replace('(탑상형)', ''), { anchor: 'end' }));
    bar.shapes.push(T([x0 + r.walk.hi * sx + 0.8, y - 1.8], `${r.walk.lo}~${r.walk.hi}`, { anchor: 'start' }));
  });
  bar.shapes.push(line([[x0 + WALK.base * sx, 1.6], [x0 + WALK.base * sx, top + 0.4]], 'accent'), T([x0 + WALK.base * sx, 0.3], '30 m', { role: 'accent' }));
  bar.shapes.push(line([[x0 + WALK.fireproof * sx, 1.6], [x0 + WALK.fireproof * sx, top + 0.4]], 'axis'), T([x0 + WALK.fireproof * sx, 0.3], '50 m(내화)'));
  bar.shapes.push(line([[x0, 1.6], [x0, top + 0.4]], 'note'), T([x0, 0.3], '0'));
}
const F3 = {
  id: 'F3', view: 'diagram', wide: true,
  caption: `보행거리 거르기의 세 값. 법은 거실 각 부분에서 직통계단까지 30 m, 주요구조부가 내화·불연이면 50 m 이하를 요구한다 [C17, C18]. (a) 편복도형에서 가장 불리한 ${gw.unit}: 문에서 계단실 문까지 복도 ${gw.corr} m(파란 화살표), 세대 안 가장 먼 구석에서 문까지 ${gw.inUnit} m(가는 선). 세대 안 실이 없는 평면 단계에서는 직선거리 ${by['편복도'].walk.lo} m 만 확실한 아래 한계다. (b) 여섯 안의 [아래 한계, 위 근사] 막대. 막대가 30 m 선을 넘지 않으면 통과(옅은 채움), 걸치면 미정(파란 채움)이다. 넷이 30 m 에서는 미정이고, 내화로 정해지면 모두 통과로 바뀐다 [C38]. 위 근사는 맨해튼 거리라 엄밀한 위 한계가 아니다 [C42].`,
  panels: [{ title: '편복도형: 가장 먼 세대', ...galleryPanel }, { title: '여섯 안의 보행거리 범위(m)', ...bar }],
};

// ---------- F4 파레토 두 판 ----------
const front1 = front(PA), front2 = front(PB);
function chart({ keys: [kx, ky], P: PP, xr, yr, ticksX, ticksY, fmtX, fmtY, labelAt = {} }) {
  const W = 12, H = 8, ox = 1.6, oy = 1.2;
  const X = (v) => ox + ((v - xr[0]) / (xr[1] - xr[0])) * W, Y = (v) => oy + ((v - yr[0]) / (yr[1] - yr[0])) * H;
  const S = [line([[ox, oy], [ox + W, oy]]), line([[ox, oy], [ox, oy + H]])];
  for (const t of ticksX) S.push(line([[X(t), oy], [X(t), oy - 0.15]]), T([X(t), oy - 0.7], fmtX(t)));
  for (const t of ticksY) S.push(line([[ox, Y(t)], [ox - 0.15, Y(t)]]), T([ox - 0.25, Y(t) - 0.15], fmtY(t), { anchor: 'end' }));
  S.push(T([ox + W / 2, oy - 1.25], `${KPI[kx].name}(${KPI[kx].unit}) ${KPI[kx].dir > 0 ? '→ 좋음' : '← 좋음'}`));
  S.push(T([ox + 0.2, oy + H + 0.35], `${KPI[ky].name}(${KPI[ky].unit}) ${KPI[ky].dir > 0 ? '↑ 좋음' : '↓ 좋음'}`, { anchor: 'start' }));
  // 전선 계단선
  const fr = PP.filter((x) => x.front).map((x) => rows.find((r) => r.id === x.id)).sort((a, b) => KPI[kx].dir * (b[kx] - a[kx]));
  if (fr.length > 1) {
    const pts = [];
    fr.forEach((r, i) => { if (i) pts.push([X(r[kx]), Y(fr[i - 1][ky])]); pts.push([X(r[kx]), Y(r[ky])]); });
    S.push(line(pts, 'accent'));
  }
  for (const p of PP) {
    const r = rows.find((x) => x.id === p.id), at = [X(r[kx]), Y(r[ky])];
    S.push({ kind: 'circle', at: at.map(r2), r: 0.22, role: p.front ? 'accent' : 'ghost' });
    if (labelAt[p.id]) S.push(T(labelAt[p.id](at), name(p.id).replace('(탑상형)', '').replace('(타운하우스)', ''), { role: p.front ? 'accent' : 'note', anchor: 'start' }));
  }
  return { width: W + 2.4, height: H + 2.4, shapes: S };
}
const right = (dx = 0.35, dy = 0.25) => (a) => [a[0] + dx, a[1] + dy];
const chartA = chart({
  keys: ['foot', 'height'], P: PA, xr: [0, 1600], yr: [0, 40], ticksX: [0, 400, 800, 1200, 1600], ticksY: [0, 10, 20, 30, 40], fmtX: (t) => `${t}`, fmtY: (t) => `${t}`,
  labelAt: { 계단실형: (a) => [a[0] - 2.6, a[1] - 0.75], 편복도: right(0.5, 1.4), 중복도: right(0.55, 0.75), ㄱ자: right(0.6, 0.1), 홀형: (a) => [a[0] - 0.6, a[1] + 0.55], 중정형: (a) => [a[0] - 0.4, a[1] - 0.85], 줄집: (a) => [a[0] - 1.4, a[1] + 0.5] },
});
const chartB = chart({
  keys: ['net', 'dual'], P: PB, xr: [0.7, 1.0], yr: [0, 1], ticksX: [0.7, 0.8, 0.9, 1.0], ticksY: [0, 0.25, 0.5, 0.75, 1], fmtX: (t) => `${Math.round(t * 100)}`, fmtY: (t) => `${Math.round(t * 100)}`,
  labelAt: { 계단실형: (a) => [a[0] - 2.4, a[1] - 0.75], 홀형: (a) => [a[0] - 0.4, a[1] - 0.75], 줄집: (a) => [a[0] - 1.6, a[1] + 0.45], 편복도: right(), 중복도: right(), 중정형: right(), ㄱ자: (a) => [a[0] - 1.3, a[1] + 0.35] },
});
const dominatedA = PA.filter((x) => !x.front);
const F4 = {
  id: 'F4', view: 'diagram', wide: true,
  caption: `같은 48세대 일곱 안에 KPI 둘을 매긴 파레토 전선. 파란 점과 계단선이 전선(어느 안에도 눌리지 않은 안), 옅은 점이 밀려난 안이다. (a) 건축면적 합과 높이(둘 다 작을수록 좋다고 둔 경우): 전선은 ${front1.map(name).join('·')} 넷, ${dominatedA.map((x) => name(x.id)).join('·')} 셋은 높이가 같은 17.4 m 이면서 건축면적이 더 큰 탓에 계단실형에 눌렸다 [C34]. (b) 전용률과 두 방향 열린 세대 비율(둘 다 클수록 좋음): 두 KPI 가 같은 쪽으로 움직여 줄집 하나만 남는다 [C36]. 어느 KPI 쌍을 고르느냐가 전선을 정한다. 계산은 kpi.mjs pareto().`,
  panels: [{ title: '건축면적 합 × 높이', ...chartA }, { title: '전용률 × 두 방향 세대', ...chartB }],
};

// ---------- F5·F6 평면을 나란히 ----------
const F5 = {
  id: 'F5', view: 'plan', wide: true,
  caption: `F4(a) 에서 남은 계단실형과 그것에 밀려난 셋을 같은 축척으로 나란히. 옅은 칸이 세대, 회색이 코어(계단실·승강로), 파란 칸이 복도다. 네 안 모두 6층 48세대로 높이가 같고, 건축면적 합은 계단실형 ${by['계단실형'].kpi.foot}㎡, 편복도형 ${by['편복도'].kpi.foot}㎡, 중복도형 ${by['중복도'].kpi.foot}㎡, ㄱ자형 ${by['ㄱ자'].kpi.foot}㎡ 다. 밀려난 까닭은 파란 복도 면적이 세대 면적에 더해지는 것이다(전용률 ${pct(by['계단실형'].kpi.net)} 대 ${pct(by['편복도'].kpi.net)}·${pct(by['중복도'].kpi.net)}·${pct(by['ㄱ자'].kpi.net)}) [C33, C34]. 편복도형과 계단실형의 차이는 ${r1(by['편복도'].kpi.foot - by['계단실형'].kpi.foot)}㎡ 뿐이다 [C35]. 평면은 #89 plans.mjs 를 다시 그렸다.`,
  panels: [
    { title: '계단실형 (남음)', ...planShapes(P['계단실형']) },
    { title: '편복도형 (밀림)', ...planShapes(P['편복도']) },
    { title: '중복도형 (밀림)', ...planShapes(P['중복도']) },
    { title: 'ㄱ자형 (밀림)', ...planShapes(P['ㄱ자']) },
  ],
};
const F6 = {
  id: 'F6', view: 'plan', wide: true,
  caption: `F4(a) 전선의 나머지 셋. 같은 축척. (a) 줄집은 한 동(8세대, 2층 세대)을 그렸고 같은 동이 여섯이라 건축면적 합 ${by['줄집'].kpi.foot}㎡, 높이 ${by['줄집'].kpi.height} m 다. (b) 중정형은 4층이라 ${by['중정형'].kpi.height} m, 건축면적 ${by['중정형'].kpi.foot}㎡. (c) 홀형은 12층이라 ${by['홀형'].kpi.height} m 지만 건축면적은 ${by['홀형'].kpi.foot}㎡ 로 가장 작다. 셋은 서로를 누르지 못한다: 하나를 낮추면 다른 하나가 커진다 [C34]. 평면은 #89 plans.mjs 를 다시 그렸다.`,
  panels: [
    { title: '줄집 한 동 ×6 (남음)', ...planShapes(P['줄집']) },
    { title: '중정형 (남음)', ...planShapes(P['중정형']) },
    { title: '홀형 (남음)', ...planShapes(P['홀형']) },
  ],
};

// ---------- F7 다양성 격자 ----------
function grid(xs, ys, axisY, EL) {
  const cw = 3.4, ch = 2.2, ox = 2.6, oy = 0.4;
  const S = [];
  xs.forEach((x, i) => S.push(T([ox + cw * (i + 0.5), oy + ch * ys.length + 0.55], x)));
  ys.forEach((y, j) => S.push(T([ox - 0.2, oy + ch * (j + 0.5) - 0.15], y, { anchor: 'end' })));
  xs.forEach((x, i) => ys.forEach((y, j) => {
    const id = EL.cells[`${x}|${y}`];
    const x0 = ox + cw * i, y0 = oy + ch * j;
    S.push(box(x0, y0, x0 + cw, y0 + ch, id ? 'zone' : 'grid'));
    if (id) S.push(T([x0 + cw / 2, y0 + ch / 2 - (EL.dropped.some((d) => d.cell === `${x}|${y}`) ? -0.35 : 0.15)], name(id).replace('(탑상형)', '').replace('(타운하우스)', ''), { role: 'accent' }));
    for (const d of EL.dropped.filter((d) => d.cell === `${x}|${y}`)) S.push(T([x0 + cw / 2, y0 + 0.4], `${name(d.id)} 밀림`));
  }));
  S.push(line([[ox, oy], [ox + cw * xs.length, oy], [ox + cw * xs.length, oy + ch * ys.length], [ox, oy + ch * ys.length], [ox, oy]], 'note'));
  return { width: ox + cw * xs.length + 0.4, height: oy + ch * ys.length + 1.1, shapes: S };
}
const ACC = ['코어 직접', '편복도', '중복도', '둘레 복도', '직접'];
const F7 = {
  id: 'F7', view: 'diagram', wide: true,
  caption: `다양성 축 격자(MAP-Elites 의 뼈대). 칸마다 전용률이 가장 높은 안 하나만 남긴다 [C8]. (a) 접근 축 × 높이 비: 편복도형과 ㄱ자형이 한 칸(편복도·눕힘)에 들어 ㄱ자형이 밀린다. (b) 접근 축 × 윤곽: ㄱ자형이 '가지' 칸으로 갈라져 일곱이 모두 남는다 [C40]. 어떤 다양성이 지켜지는지는 축을 고르는 사람이 정한다 [C7]. 축 값은 #89 형식 축 판정 그대로다.`,
  panels: [
    { title: '접근 × 높이 비', ...grid(ACC, ['눕힘', '중간', '세움'], 'height', EL1) },
    { title: '접근 × 윤곽', ...grid(ACC, ['판', '가지', '고리', '점'], 'outline', EL2) },
  ],
};

// ---------- 표 ----------
const g = (r) => r.filter;
const tablePlans = R.map((r) => [
  `${r.name.replace('(탑상형)', '').replace('(타운하우스)', '')} ${r.floors}층${r.blocks > 1 ? ` ×${r.blocks}동` : ''}`,
  `${g(r).mass}/${g(r).plan}/${g(r).rooms}`,
  r.alert.stairGrade,
  `${Math.round(r.kpi.net * 1000) / 10}`, `${Math.round(r.kpi.dual * 1000) / 10}`, `${r.kpi.foot}`, `${r.kpi.height}`,
  PA.find((x) => x.id === r.id).front ? '남음' : `밀림(${PA.find((x) => x.id === r.id).by.map((i) => name(i).replace('형', '')).join('·')})`,
  PB.find((x) => x.id === r.id).front ? '남음' : '밀림',
]);

const S = [
  { id: 'S1', title: '#89 형식 유형 축 목록 v0 (research/reports/2026-12-19-form-type-axes/, plans.mjs·form.mjs·results.json)', kind: '저장소' },
  { id: 'S2', title: '#74 계단실 등급과 법정 문 (research/reports/2026-12-17-stair-grade-building/, grade.mjs)', kind: '저장소' },
  { id: 'S3', title: '#75 복도가 아닌 통행 공간의 문 (research/reports/2026-12-18-passage-space-doors/, rules.mjs)', kind: '저장소' },
  { id: 'S4', title: '#65 요구 그래프 입력 v0 (research/reports/2026-12-15-requirement-graph/)', kind: '저장소' },
  { id: 'S5', title: '#66 동선·깊이 기술자 v0 (research/reports/2026-12-15-circulation-descriptors/)', kind: '저장소' },
  { id: 'S6', title: 'ADR-0039 액션 문장 꼴과 요구 노드 대응 키 (docs/adr/ADR-0039-action-sentence-req-key.md)', kind: '저장소' },
  { id: 'S7', title: 'ADR-0003 언어 원칙 (docs/adr/ADR-0003-language-principles.md)', kind: '저장소' },
  { id: 'S8', title: '책임자 의견 모음 ops/owner-notes.md "표준과 엔진" 절', kind: '저장소' },
  { id: 'S9', title: 'ADR-0022 와 체크리스트 v0 (research/reports/2026-12-10-basic-design-requirements/checklist-v0.md)', kind: '저장소' },
  { id: 'S10', title: 'Mouret, J.-B. & Clune, J. (2015) Illuminating search spaces by mapping elites. arXiv:1504.04909', url: 'https://arxiv.org/abs/1504.04909', kind: '논문' },
  { id: 'S11', title: 'Deb, K. An efficient constraint handling method for genetic algorithms (프리프린트 1998-12-03, Comput. Methods Appl. Mech. Engrg. 2000 게재)', url: 'https://core.ac.uk/download/291502404.pdf', kind: '논문' },
  { id: 'S12', title: 'Merrell, P., Schkufza, E. & Koltun, V. (2010) Computer-generated residential building layouts. ACM TOG 29(6)', url: 'https://www.cs.princeton.edu/courses/archive/spring11/cos598A/pdfs/Merrell10a.pdf', kind: '논문' },
  { id: 'S13', title: 'Rodrigues, E., Gaspar, A. R. & Gomes, Á. (2013) An evolutionary strategy enhanced with a local search technique for the space allocation problem in architecture. Computer-Aided Design 45', url: 'https://estudogeral.uc.pt/bitstream/10316/27167/1/Evolutionary%20strategy%20enhanced%20with%20a%20local%20search%20technique.pdf', kind: '논문' },
  { id: 'S14', title: 'Galanos, T., Liapis, A., Yannakakis, G. N. & Koenig, R. (2021) ARCH-Elites: Quality-Diversity for Urban Design. arXiv:2104.08774', url: 'https://arxiv.org/abs/2104.08774', kind: '논문' },
  { id: 'S15', title: '이 보고서의 계산 (kpi.mjs, kpi.test.mjs, results.json)', kind: '계산' },
  { id: 'S16', title: '#82 요구 노드 ↔ 실 대응 키 (research/reports/2026-12-18-req-room-key/)', kind: '저장소' },
  { id: 'S17', title: '#90 기능 유형 축 목록 v0 (research/reports/2026-12-19-function-type-axes/)', kind: '저장소' },
  { id: 'S18', title: '#100 코어 자리의 엄밀화 (research/reports/2026-12-21-core-placement/)', kind: '저장소' },
];
const C = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research(#95)' });
const claims = [
  C('C1', '책임자는 12-18 에 법규를 어기는 안은 다 거르고 남은 안을 KPI 로 파레토 전선을 그리면 되겠다고 했다.', 'S8', '"표준과 엔진" 절 12-18 셋째 줄', '원문확인', '법규 어기는 건 다 거르고 남은 애들은 kpi 가지고 파레토 전선 그리면 되지 싶네'),
  C('C2', '같은 의견에서 책임자는 평가가 다목적 최적화로 KPI 점수를 사람이나 LLM 이 보게 되고, 결국 사람이 선택할 수 있게 하고 싶다고 했다. 결정이 아니라 의견이다.', 'S8', '"표준과 엔진" 절 12-18 셋째 줄', '원문확인', '결국은 사람이 선택할 수 있게 만들고 싶어서'),
  C('C3', '책임자는 12-21 에 액션을 정하기 위한 다이어그램과 KPI 를 보여 주기 위한 다이어그램은 다르게 생각해야 한다고 했다.', 'S8', '"제품 방향" 절 12-21 다이어그램 줄', '원문확인'),
  C('C4', 'D-108 은 결과구를 편집마다 다시 검사하고 거짓이면 알림만 내며 편집 거부나 자동 수정은 하지 않게 했다.', 'S6', '결정 1 (D-108 A)', '원문확인'),
  C('C5', 'ADR-0039 는 법령을 나중에 최적화·파라미터 범위 설정 때 제한 조건이나 평가 조건으로 꺼내 쓴다고 적고, 해야 할 일에 "평가 층과 KPI 목록 v0" 을 두었다.', 'S6', '맥락 셋째 문단, 결과 "해야 할 일"', '원문확인'),
  C('C6', 'ADR-0003 결정 8 은 MAP-Elites 류 대안 제시 단계에서 액션마다 파라미터 탐색 횟수에 상한을 둔다.', 'S7', '결정 8', '원문확인'),
  C('C7', 'Mouret·Clune 은 MAP-Elites 의 특징 공간 차원(변이의 차원)을 사용자가 고른다고 쓴다.', 'S10', '§1 그림 1 캡션, 초록', '원문확인', 'dimensions of variation that a user gets to choose'),
  C('C8', 'MAP-Elites 는 특징 공간의 각 점(칸)에서 성능이 가장 높은 해를 돌려주도록 설계되었다.', 'S10', '§2', '원문확인', 'return the highest-performing solution at each point in the feature space'),
  C('C9', '각 특징 차원은 사용자 선호나 계산 자원에 따라 구간으로 나뉜다. 성능 척도는 특징과 따로 정의된다(예: 로봇이 얼마나 빠른가).', 'S10', '§3', '원문확인', 'Each dimension of variation is discretized based on user preference or available computational resources.'),
  C('C10', 'Deb 의 제약 처리 규칙은 셋이다: 실행 가능한 해는 실행 불가능한 해보다 늘 낫고, 실행 가능한 둘은 목적값으로, 실행 불가능한 둘은 위반이 작은 쪽으로 고른다.', 'S11', '§3 (프리프린트 7~8쪽)', '원문확인', 'Any feasible solution is preferred to any infeasible solution'),
  C('C11', 'Deb 의 규칙은 목적값과 제약 위반을 한꺼번에 비교하지 않으므로 벌점 계수가 필요 없다.', 'S11', '§3', '원문확인'),
  C('C12', 'Merrell 등은 평면 배치의 질을 접근성·치수·층 지지·형태 네 항의 가중합 비용 C(x) 로 매기고 이를 최소화한다.', 'S12', '§5.2', '원문확인', 'attempts to minimize a cost function C(x) that evaluates the quality of the layout'),
  C('C13', 'Merrell 등의 비용에서는 프로그램(요구 연결) 위반도 금지가 아니라 벌점 항이어서, 최적화가 끝나도 위반이 남을 수 있다.', 'S12', '§5.2, 그림 13 실패 사례', '추정'),
  C('C14', 'Rodrigues 등은 연결·인접, 실 겹침, 개구부 겹침, 개구부 방향, 실 치수, 조밀함, 경계 넘침 일곱 평가를 한 목적 함수로 모아 최소화한다.', 'S13', '§3.2 식 (1)', '원문확인', 'aggregated in a single objective function subject to minimization'),
  C('C15', 'Rodrigues 등은 평가마다 무게를 사용자가 정하게 하고, 꼭 지켜야 할 항(연결, 겹침, 넘침)도 단단한 제약이 아니라 큰 무게로 다룬다.', 'S13', '§3.2', '원문확인'),
  C('C16', 'ARCH-Elites 는 품질을 용적 지표(FSI) 하나로 두고, 기술자 두 축을 바람 해석에서 나온 쾌적 외부공간 비율과 위험 외부공간 면적으로 둔다.', 'S14', '§1', '원문확인', 'The quality dimension in ARCH-Elites is the Floor Space Index (FSI).'),
  C('C17', '시행령 제34조①은 거실 각 부분에서 직통계단까지 보행거리를 30 m 이하로 하게 한다(#74 원문확인).', 'S2', '#74 C2, 제34조 제1항', '원문확인'),
  C('C18', '제34조① 단서는 주요구조부가 내화·불연이면 50 m(16층 이상 공동주택의 16층 이상 층은 40 m)까지 허용한다(#74 원문확인).', 'S2', '#74 C3, 제34조 제1항 단서', '원문확인'),
  C('C19', '시행령 제35조①은 5층 이상 또는 지하 2층 이하 층의 직통계단을 피난계단 또는 특별피난계단으로 하게 한다(#74 원문확인).', 'S2', '#74 C7', '원문확인'),
  C('C20', '제35조②는 갓복도식 공동주택을 빼고 공동주택 16층 이상(바닥면적 400㎡ 이상) 층의 직통계단을 특별피난계단으로 하게 한다(#74 원문확인).', 'S2', '#74 C10·C11', '원문확인'),
  C('C21', '규칙 제15조의2① 표의 공동주택·오피스텔 줄은 양옆에 거실이 있는 복도 1.8 m, 기타 복도 1.2 m 이상이다(#75 원문확인).', 'S3', '#75 C3, rules.mjs WIDTH_TABLE', '원문확인'),
  C('C22', '시행령 제48조①은 연면적 200㎡ 를 넘는 건축물의 복도를 그 기준에 맞게 한다(#75 원문확인).', 'S3', '#75 C8', '원문확인'),
  C('C23', '"양옆에 거실" 을 인접으로 읽을지 문 연결로 읽을지는 #75 결정 요청으로 남았고, 12-18 회의는 #75 결정을 보류했다.', 'S6', 'ADR-0039 맥락 셋째 문단', '원문확인'),
  C('C24', '#65 판정은 필수 없음·금지 있음·면적 밖을 오류, 선호 없음을 경고, 요구에 없는 통행을 정보로 낸다.', 'S4', 'summary 둘째 줄', '원문확인'),
  C('C25', '#66 은 동선 측정값 일곱 가운데 깊이·고리 유형·평면 고리 수 셋만 기술자로 두고, 통합도는 실 수에 따라 눈금이 바뀌어 순위로만 쓰자고 했다.', 'S5', 'summary 첫째·둘째 줄', '원문확인'),
  C('C26', 'D-113 은 대응 묶음 안 실들이 통행으로 이어지지 않으면 "묶음 끊김" 오류로, D-114 는 부속 실로만 채운 외기 요구를 정보 알림으로 둔다.', 'S6', '결정 6·7', '원문확인'),
  C('C27', '#89 는 형식 축 9개·값 41개를 프로그램을 몰라도 값을 줄 수 있는 것만으로 정했다.', 'S1', 'summary 첫째 줄', '원문확인'),
  C('C28', '#89 의 일곱 안은 같은 공동주택 48세대(세대마다 약 60㎡, 벽 중심선)를 일곱 꼴로 그린 것이다.', 'S1', 'plans.mjs HOUSING 주석, results checks', '원문확인'),
  C('C29', '#89 는 일곱 안에 겹침 없음·면적 합·통행(세대 → 계단실 또는 밖)·채광 면 검사를 돌려 모두 통과했다.', 'S1', 'results.json checks "겹침 없음·면적 합·통행·채광 면"', '원문확인'),
  C('C30', '#74 는 피난·특별피난 계단실로 들어가는 문을 법정 대상(egress_required)으로 켜고 피난 방향으로 열게 한다(규칙 제9조②1 바목·②3 카목).', 'S2', 'grade.mjs doorTable, summary', '원문확인'),
  C('C31', '#74 의 직통계단 2개소 계산은 제34조② 제4·5호만 보고, 공동주택이 걸리는 호는 저장소에서 원문확인하지 않았다.', 'S2', 'grade.mjs needsTwoStairs 주석, #74 C14(추정)', '원문확인'),
  C('C32', 'ADR-0022 체크리스트는 법정 값을 잴 수 있는지만 묻고 통과 여부는 묻지 않는다.', 'S9', 'ADR-0022 결정 2', '원문확인'),
  C('C33', `계산: 일곱 안의 KPI 는 전용률 ${R.map((r) => pct(r.kpi.net)).join('·')}, 두 방향 열린 세대 ${R.map((r) => pct(r.kpi.dual)).join('·')}, 건축면적 합 ${R.map((r) => r.kpi.foot).join('·')}㎡, 높이 ${R.map((r) => r.kpi.height).join('·')} m 다(${R.map((r) => r.name).join('·')} 순).`, 'S15', 'results.json plans[].kpi', '원문확인'),
  C('C34', `계산: 건축면적 합 × 높이의 전선은 ${front1.map(name).join('·')} 이고, ${dominatedA.map((x) => name(x.id)).join('·')} 은 계단실형에 눌린다.`, 'S15', 'results.json paretoFootHeight', '원문확인'),
  C('C35', `계산: 같다고 볼 허용 오차를 2% 로 두면 편복도형(${by['편복도'].kpi.foot}㎡)이 계단실형(${by['계단실형'].kpi.foot}㎡)과 같아져 전선으로 돌아오고, 중복도형·ㄱ자형은 그대로 밀린다.`, 'S15', 'results.json paretoFootHeightEps2', '원문확인'),
  C('C36', `계산: 전용률 × 두 방향 열린 세대 비율의 전선은 줄집 하나다. 줄집을 빼면 홀형 하나가 나머지 다섯을 누른다.`, 'S15', 'results.json paretoNetDual', '원문확인'),
  C('C37', `계산: 중복도형 복도는 중심선 ${cw.centre} m 로 통과, 벽 두께 ${WALL_T} m 를 단 유효너비 ${cw.clear} m 로 미정, 옆 실이 거실이면 실패·비거실이면 통과다. 편복도형·ㄱ자형·중정형 복도는 한쪽이 바깥이라 요구 1.2 m 로 모든 단계에서 통과다.`, 'S15', 'results.json plans[].corridor', '원문확인'),
  C('C38', `계산: 보행거리 [아래 한계, 위 근사]는 계단실형 [${by['계단실형'].walk.lo}, ${by['계단실형'].walk.hi}], 편복도형 [${by['편복도'].walk.lo}, ${by['편복도'].walk.hi}], 중복도형 [${by['중복도'].walk.lo}, ${by['중복도'].walk.hi}], 홀형 [${by['홀형'].walk.lo}, ${by['홀형'].walk.hi}], 중정형 [${by['중정형'].walk.lo}, ${by['중정형'].walk.hi}], ㄱ자형 [${by['ㄱ자'].walk.lo}, ${by['ㄱ자'].walk.hi}] m 다. 30 m 로는 넷이 미정, 50 m 로는 모두 통과다.`, 'S15', 'results.json plans[].walk', '원문확인'),
  C('C39', '계산: #74 floorGrade 로 6층·12층 안의 최상층 직통계단은 피난계단, 4층 중정형과 2층 줄집은 직통이다. 특별피난에 닿는 안은 없다(공동주택 16층 미만).', 'S15', 'results.json plans[].alert', '원문확인'),
  C('C40', '계산: 접근 × 높이 비 격자에서는 ㄱ자형이 편복도형과 한 칸에 들어 전용률로 밀리고, 접근 × 윤곽 격자에서는 일곱이 모두 다른 칸에 남는다.', 'S15', 'results.json elitesAccessHeight, elitesAccessOutline', '원문확인'),
  C('C41', '벽 두께 0.2 m 는 #75 corridorGeom 의 시험값이다. 실제 두께는 구법과 재료가 정한다.', 'S3', 'rules.mjs corridorGeom(t = 0.2)', '추정'),
  C('C42', '보행거리 위 근사(복도 맨해튼 거리 + 세대 안 가장 먼 꼭짓점까지 맨해튼 거리)는 세대 안 벽이 돌아가게 하면 넘어설 수 있어 엄밀한 위 한계가 아니다.', 'S15', 'kpi.mjs walking()', '추정'),
  C('C43', 'KPI 의 방향(높이와 건축면적은 작을수록, 전용률은 클수록 좋음)은 이 보고서가 둔 기본값이다. 사업에 따라 높이는 클수록 좋을 수도 있다.', 'S15', 'kpi.mjs KPI', '추정'),
  C('C44', '#100 은 축 접합부에 코어를 두면 최대 보행거리가 끝 코어의 61% 로 준다고 계산했다. 최대 보행거리는 이미 점수로도 쓰이고 있다.', 'S18', 'summary 셋째 줄', '원문확인'),
  C('C45', '#90 은 요구 노드에 fn·share·who 세 칸을 더하면 기능 축 다섯이 도면 없이 읽힌다고 했다.', 'S17', 'summary 넷째 줄', '원문확인'),
  C('C46', 'MAP-Elites 의 성능 척도와 특징 차원은 같은 양을 쓰지 않는 것이 보통이다. 같은 양이면 칸 안의 차이가 칸 너비로 줄어 점수 구실이 약해진다.', 'S10', '§3 의 정의에서 우리가 추론', '추정'),
];

// ---------- 평가 층 표 ----------
const layerRows = [
  ['DCEL 무결성(겹침 없음, 면적 합)', '층 밖: 계약 검사', 'dcel build(), #89 ok.faces·area', '매 편집', '[C29]'],
  ['통행 닿음(세대 → 계단실·밖)', '거르기', '#89 ok.reach', '문(그 전엔 미정)', '[C29]'],
  ['보행거리 ≤ 30 m (내화 50 m, 16층+ 공동주택 40 m)', '거르기 + 점수', 'kpi.mjs walking()', '평면: 아래 한계만 / 실 배치: 근사 / 구조 정한 뒤 문턱 확정', '[C17, C18, C44]'],
  ['복도 유효너비 ≥ 1.8 · 1.2 m', '거르기', 'kpi.mjs corridor(), #75 widthCheck', '평면(중심선) → 벽 두께 → 실 배치', '[C21~C23]'],
  ['직통계단 2개소(영34② 4·5호)', '거르기', '#74 needsTwoStairs', '실 배치(층 거실 면적). 공동주택 호는 미확인', '[C31]'],
  ['법정 문의 여는 쪽(egress_required)', '거르기(사람이 뒤집으면 실패)', '#74 doorTable, #42 규칙 E·T1', '문', '[C30]'],
  ['계단실 등급(피난·특별피난)', '알림(그러면 계단실 문은 피난 방향, 특별피난이면 부속실)', '#74 floorGrade', '매스(층수·층 바닥면적). 내화 단서는 구조 뒤', '[C19, C20]'],
  ['요구 변: 필수 없음 · 금지 있음', '알림 + 점수(어긋난 수)', '#65 판정', '평면(인접) · 문(통행)', '[C24]'],
  ['요구 변: 선호 없음', '점수(선호 충족률)', '#65 판정', '평면 · 문', '[C24]'],
  ['요구 노드: 면적 밖', '알림 + 점수(이탈 합)', '#65 판정, D-113 묶음 합', '평면', '[C24, C26]'],
  ['묶음 끊김, 부속 실만의 외기', '알림', 'D-113, D-114', '문 · 평면', '[C26]'],
  ['깊이·고리 유형·평면 고리 수 μ', '다양성 축(술어로 쓰면 알림)', '#66 descriptors', '문', '[C25]'],
  ['평균 깊이·통합도', '다양성 축(방향 없음, 순위로만)', '#66', '문', '[C25]'],
  ['형식 축 9개(윤곽, 몸통 깊이, 높이 비, 접근, 코어, 잇기, 쌓기, 외부공간, 단면)', '다양성 축', '#89 read()', '매스(윤곽·높이 비·외부공간·단면) · 평면(깊이·코어·잇기·쌓기) · 문(접근)', '[C27]'],
  ['기능 축(fn·share·who 로 읽는 다섯)', '다양성 축', '#90 axes.mjs', '요구 그래프(도면 전)', '[C45]'],
  ['전용률', '점수', 'unitArea ÷ foot', '평면', '[C33]'],
  ['두 방향 열린 세대 비율', '점수', 'faceDirs ≥ 2 인 세대 ÷ 세대', '평면', '[C33]'],
  ['건축면적 합', '점수', 'foot × 동 수', '매스', '[C33]'],
  ['높이', '점수 + 다양성 축(높이 비)', '층수 × 층고', '매스', '[C33, C46]'],
];
const kpiRows = [
  ['K1 전용률', '%', '클수록', '지금 계산됨', '#89 read(): 세대 면적 ÷ 층 바닥'],
  ['K2 두 방향 열린 세대 비율', '%', '클수록', '지금 계산됨', '#89 faceDirs ≥ 2'],
  ['K3 건축면적 합', '㎡', '작을수록(땅을 덜 씀)', '지금 계산됨', '층 바닥 × 동 수'],
  ['K4 높이', 'm', '작을수록(기본값, 뒤집을 수 있음)', '지금 계산됨', '층수 × 층고'],
  ['K5 선호 요구 충족률', '%', '클수록', '지금 계산됨', '#65 선호 변 맞음 ÷ 선호 변'],
  ['K6 면적 이탈 합', '㎡', '작을수록', '지금 계산됨', '#65·D-113 범위 밖 면적의 합'],
  ['K7 최대 보행거리', 'm', '작을수록', '기술자 추가', '실 배치 뒤 거실 각 부분 → 계단 경로 길이(지금은 근사, #100 칸 최단거리)'],
  ['K8 맞통풍 세대 비율', '%', '클수록', '기술자 추가', 'faceDirs 를 "마주 보는 두 면" 으로 가르는 칸'],
  ['K9 남향 세대 비율', '%', '클수록', '기술자 추가', '대지 방위 칸(#43) + 세대 외기 면 방향'],
  ['K10 대지 안 빈 땅 면적', '㎡', '클수록', '기술자 추가', '#89 readSite 에 대지 윤곽을 넣어 빈 face 면적'],
  ['K11 승강기 1대당 세대 수', '세대', '정하지 못함(편의 대 비용)', '아직 못 함', '방향을 사람이 정해야 KPI 가 된다'],
  ['K12 일조·에너지·공사비', '시간·kWh·원', '해석마다 다름', '아직 못 함', '범위 밖 해석(이 카드에서 하지 않음)'],
];
const crossRows = [
  ['보행거리', '거르기(30·50 m 문턱) + 점수(짧을수록)', '평면에서 미정 → 실 배치 근사 → 내화가 정해지면 문턱이 50 m 로 바뀌어 넷이 통과', '[C17, C18, C38, C44]'],
  ['복도 유효너비', '거르기', '중심선 통과 → 벽 두께 미정 → 옆 실이 거실이면 실패', '[C21, C37]'],
  ['요구 변 어긋남', '알림(하나하나) + 점수(어긋난 수)', '인접은 평면에서, 통행은 문 단계에서 판정', '[C24]'],
  ['높이', '점수 + 다양성 축(높이 비 눕힘·중간·세움)', '매스에서 확정, 이후 바뀌지 않음', '[C33, C46]'],
  ['계단실 등급', '알림(요구를 만든다)', '매스에서 피난, 구조가 내화·5층 이상 합계 200㎡ 이하로 정해지면 직통으로 내려갈 수 있음', '[C19, C39]'],
  ['통행 닿음', '거르기', '문을 달기 전에는 판정할 수 없어 미정', '[C29]'],
];

const sections = [
  {
    title: '문제: 계산하는 값은 많은데, 무엇이 거르고 무엇이 매기나',
    body: [
      '책임자는 12-18 에 평가의 모양을 한 문장으로 말했다. 법규를 어기는 안은 거르고, 남은 안을 KPI 로 파레토 전선 위에 놓고, 고르는 것은 사람이라는 것이다 [C1, C2]. 결정이 아니라 의견이고, ADR-0039 는 이것을 "평가 층과 KPI 목록 v0" 이라는 해야 할 일로 남겼다 [C5]. 같은 ADR 의 D-108 은 결과구가 거짓이면 알림만 내고 편집을 막지 않게 정했다 [C4]. 그래서 저장소에는 이미 "막지 않는 판정" 이 하나 있다.',
      '저장소는 이미 많은 값을 계산한다. 요구 그래프 판정은 오류·경고·정보를 내고 [C24], 동선 기술자는 깊이와 고리를 재고 [C25], 법규 스크립트는 계단실 등급·보행거리·복도 너비를 잰다 [C17~C22], 형식 축은 건물의 꼴을 아홉 축 값으로 가른다 [C27]. 그러나 어느 값이 안을 빼는 값이고 어느 값이 점수이며 어느 값이 그냥 "어떤 안인가" 를 말하는 값인지는 나눈 적이 없다. 이 보고서는 그것을 나누고, #89 의 같은 48세대 일곱 안 [C28] 으로 시험한다.',
      '**평가 층**, 곧 값이 안을 다루는 방식을 이 보고서는 넷으로 쓴다. **거르기**는 안을 빼는 판정이다. **알림**은 안을 빼지 않고 이름을 붙여 두는 판정이다. **점수(KPI)** 는 클수록 또는 작을수록 좋은 방향이 있는 수다. **다양성 축(기술자)** 은 방향이 없고 안이 어떤 종류인지만 말하는 값이다. 우리 분류에서 이 넷 앞에는 DCEL 무결성 같은 **계약 검사**가 있는데, 이것은 평가가 아니라 펼친 결과가 모형으로 성립하는지 보는 검사다.',
    ],
  },
  {
    title: '바깥의 나눔: 제약, 목적, 기술자',
    body: [
      '진화 계산은 제약과 목적을 섞지 않는 규칙을 오래 써 왔다. Deb 의 규칙은 실행 가능한 해가 실행 불가능한 해보다 늘 낫고, 실행 가능한 해끼리만 목적값으로 비교한다 [C10]. 그래서 벌점 계수를 고를 필요가 없다 [C11]. 우리 말로 바꾸면 거르기는 점수보다 먼저이고, 점수와 한 저울에 오르지 않는다. 책임자의 "다 거르고 남은 애들은 KPI" 와 같은 순서다 [C1].',
      '평면 생성 연구는 반대로 많은 요구를 한 목적 함수에 벌점으로 넣는다. Merrell 등은 접근성·치수·층 지지·형태를 가중합 비용으로 묶고 [C12], 그래서 요구 연결이 끊긴 채로 끝나는 배치도 생긴다 [C13]. Rodrigues 등은 연결·겹침·넘침을 포함한 일곱 평가를 한 함수로 모으고 무게는 사용자가 정하며, 꼭 지켜야 하는 항도 큰 무게로만 다룬다 [C14, C15]. 이 꼴에서는 법규 위반이 큰 벌점이 되어 점수 속에 숨는다. 책임자가 원하는 "사람이 고른다" 와는 맞지 않는다고 우리는 본다. 무게를 정하는 순간 고르는 일의 일부가 기계로 넘어가기 때문이다.',
      'MAP-Elites 는 셋째 꼴을 더한다. 성능 척도 하나와, 사용자가 고르는 **특징 차원**을 따로 두고 [C7, C9], 특징 공간의 칸마다 성능이 가장 높은 해 하나를 남긴다 [C8]. 건축에 쓴 ARCH-Elites 는 품질을 용적 지표 하나로, 기술자를 바람 쾌적·위험 외부공간 두 축으로 두었다 [C16]. 우리 분류에서 MAP-Elites 의 특징 차원이 다양성 축이고, 성능 척도가 KPI 다. ADR-0003 결정 8 이 이 단계에 탐색 횟수 상한을 둔 것도 같은 그림을 전제한다 [C6].',
      { figure: 'F1' },
      '그림 1 이 이 보고서가 제안하는 흐름이다. 바깥의 두 꼴과 다른 점은 둘이다. 첫째, 거르기는 세 값(통과·미정·실패)을 낸다. 문은 마지막에 단다는 12-15 의견 때문에 앞 단계에서는 판정할 재료가 없는 값이 많고, 미정을 실패로 치면 나중에 통과할 안을 버린다. 둘째, 알림은 D-108 대로 안을 빼지 않는다 [C4]. 점수와 다양성 축은 서로 다른 판으로 사람에게 보인다. 책임자가 12-21 에 말한 "KPI 를 보여 주기 위한 다이어그램" 이 이 두 판이다 [C3].',
    ],
  },
  {
    title: '평가 층 표: 지금 계산하는 값을 네 층에 놓기',
    body: [
      '표 1 은 저장소가 지금 계산하는 값을 네 층에 놓은 것이다. 놓는 규칙은 셋이다. 확인된 법령 문턱이 있으면 거르기다. 법령이 안을 빼지 않고 다른 요구(계단실 등급, 문 방향)를 만들면 알림이다. 방향이 있으면 점수, 방향이 없으면 다양성 축이다. 법규 값은 저장소에서 원문확인한 조항만 썼다 [C17~C22, C30]. 공동주택이 걸리는 직통계단 2개소 호는 원문확인이 없어 쓰지 않았다 [C31].',
      { table: { caption: '표 1. 평가 층 표 v0 (제안). "판정 단계" 는 매스 → 평면 → 문 가운데 그 값이 처음 정해지는 때. 근거 번호는 부록 A.', head: ['값', '층', '계산(식·스크립트)', '판정 단계', '근거'], rows: layerRows } },
      '확인 방법 1 에 답하면, 책임자가 점수로 보고 싶어 할 값(전용률, 향, 보행거리의 길이, 요구 충족)은 거르기에 들어가지 않았다. 거르기에 든 것은 법령 문턱 셋(보행거리, 복도 너비, 직통계단 수)과 법정 문의 방향, 통행 닿음뿐이다. 요구 그래프의 "오류" 는 이름이 오류여도 거르기가 아니라 알림으로 두었다 [C24]. 필수 연결 하나가 빠진 안도 사람이 보고 고칠 수 있어야 하기 때문이다. 이것은 #65 의 이름(오류)과 이 표의 층(알림)이 어긋나는 곳이라 결정 요청 (나)로 올린다.',
      'ADR-0022 체크리스트는 이 표의 앞 단계다. 체크리스트는 법정 값을 잴 수 있는지만 묻고 통과 여부는 묻지 않는다 [C32]. 표 1 은 잴 수 있게 된 값에 통과 여부와 층을 붙인다.',
    ],
  },
  {
    title: '단계마다 판정하기: 거르기는 세 값이다',
    body: [
      '복도 너비는 판정이 단계마다 바뀌는 가장 분명한 예다(그림 2). 공동주택 복도는 양옆에 거실이 있으면 1.8 m, 기타 1.2 m 이상이고, 연면적 200㎡ 를 넘는 건물에 걸린다 [C21, C22]. 중복도형의 복도는 실 윤곽(벽 중심선)만 있는 평면 단계에서 1.8 m 라 통과다. 벽 두께를 달면 1.6 m 로 줄고 [C41], 세대 안이 정해지지 않아 그 옆이 거실인지 모르므로 미정이다. 세대 안을 배치해 양옆에 거실이 오면 실패, 한쪽이 현관·욕실만 복도에 면하면 통과다 [C37].',
      { figure: 'F2' },
      '보행거리는 문턱 자체가 단계에 따라 바뀐다(그림 3). 거실 각 부분에서 계단까지 30 m 가 기본이고, 주요구조부가 내화·불연이면 50 m 다 [C17, C18]. 평면 단계에서는 세대 문에서 계단실 문까지의 직선거리만 확실한 아래 한계다. 세대 안 가장 먼 구석까지 더한 근사로 보면 편복도형·중복도형·중정형·ㄱ자형이 30 m 에 걸쳐 미정이고, 구조가 내화로 정해지면 넷 모두 통과로 바뀐다 [C38]. 우리 근사는 엄밀한 위 한계가 아니다 [C42].',
      { figure: 'F3' },
      { table: { caption: '표 2. 같은 값의 판정이 단계마다 어떻게 정해지나. 미정 = 그 단계의 재료로는 통과도 실패도 확정되지 않음.', head: ['값', '층', '단계에 따른 판정', '근거'], rows: crossRows } },
      '계단실 등급은 거르기가 아니라 알림이다. 6층과 12층 안의 직통계단은 피난계단이어야 하고 [C19, C39], 그러면 문 단계에서 계단실 문이 피난 방향으로 열려야 한다 [C30]. 법은 안을 빼지 않고 다음 단계의 요구를 만든다. 우리 말로 바꾸면 이것은 "5층 이상일 때, 계단실 등급을 피난으로 한다. 그러면 계단실 문은 피난 방향으로 연다" 꼴의 결과구이고, 문 단계에서 그 결과구가 거짓이면 알림이 뜬다 [C4]. 이 꼴의 칸 이름은 함께 진행 중인 액션 객체 카드가 정한다.',
    ],
  },
  {
    title: 'KPI 후보 목록 v0',
    body: [
      '표 3 은 KPI 후보 열둘이다. 지금 계산되는 것 여섯, 기술자를 더하면 되는 것 넷, 아직 못 하는 것 둘이다. 방향(클수록 좋은가)은 이 보고서가 둔 기본값이고 사업마다 뒤집을 수 있다 [C43]. 무게와 순위는 두지 않았다. 방향을 정할 수 없는 값(승강기 1대당 세대 수)은 KPI 가 아니라 다양성 축 후보로 내려 두었다. 최대 보행거리는 #100 이 이미 점수처럼 썼고 [C44], 거르기와 점수에 걸친다.',
      { table: { caption: '표 3. KPI 후보 목록 v0. 무게·순위 없음. "기술자 추가" 는 새 칸 하나를 더하면 계산되는 것.', head: ['이름', '단위', '좋은 방향', '상태', '계산·필요한 것'], rows: kpiRows } },
    ],
  },
  {
    title: '시험: 같은 48세대 일곱 안의 파레토 전선',
    body: [
      `#89 의 일곱 안은 모두 무결성 검사를 통과한다 [C29]. 거르기는 매스 단계에서 일곱 안 모두 통과, 평면 단계에서 줄집 말고 모두 미정이다. 미정의 까닭은 보행거리(세대 안을 모름)와 중복도형의 복도 너비다 [C37, C38]. 실 배치 단계 근사에서는 중복도형이 양옆 거실로 읽으면 실패한다. 이 시험은 평면 단계의 결과로 전선을 그렸으므로 실패로 빠진 안은 없다. 표 4 가 일곱 안의 층별 결과다.`,
      { table: { caption: '표 4. 일곱 안의 평가. 거르기는 매스/평면/실 배치(근사) 단계, 계단은 알림(요구되는 계단실 등급). K1 전용률, K2 두 방향 열린 세대, K3 건축면적 합, K4 높이. 전선 A = 건축면적 합 × 높이, 전선 B = 전용률 × 두 방향 열린 세대.', head: ['안', '거르기', '계단', 'K1(%)', 'K2(%)', 'K3(㎡)', 'K4(m)', '전선 A', '전선 B'], rows: tablePlans } },
      `건축면적 합과 높이로 그리면 전선에는 ${front1.map(name).join('·')} 넷이 남는다(그림 4 a). 이 넷은 땅을 덜 쓰려면 높아지고 낮추려면 땅을 더 쓰는 관계에 있다. 밀려난 셋(편복도형·중복도형·ㄱ자형)은 계단실형과 같은 6층이면서 건축면적이 더 크다 [C34]. 까닭은 평면을 나란히 놓으면 보인다(그림 5): 세 안의 복도가 세대 면적에 더해진다.`,
      { figure: 'F4' },
      { figure: 'F5' },
      { figure: 'F6' },
      `KPI 를 바꾸면 전선이 무너진다. 전용률과 두 방향 열린 세대 비율로 그리면 줄집 하나가 나머지를 모두 누르고, 줄집을 빼도 홀형 하나가 남는다 [C36]. 두 KPI 가 같은 쪽으로 움직이는 쌍(공용 면적이 작은 안이 모서리 세대도 많다)이라 고를 거리가 없다. 우리 해석은 이렇다. 어떤 KPI 를 판에 올릴지가 이미 큰 선택이고, 이것은 사람이 한다. 네 KPI 를 모두 쓰면 전선 A 와 같은 넷이 남는다 [C33].`,
      `밀림 판정은 작은 차이에 민감하다. 편복도형은 계단실형보다 건축면적이 ${r1(by['편복도'].kpi.foot - by['계단실형'].kpi.foot)}㎡(1.5%) 커서 밀렸다. 같다고 볼 허용 오차를 2% 로 두면 편복도형은 전선으로 돌아온다 [C35]. 우리 일곱 안의 면적은 벽 중심선 기준이고 벽 두께도 시험값이라 [C41], 1~2% 차이로 안을 뺄 근거는 약하다. 결정 요청 (다)로 올린다.`,
    ],
  },
  {
    title: '다양성 축: 칸마다 하나를 남기는 판',
    body: [
      '파레토 전선은 "무엇을 더 잘하나" 를, 다양성 격자는 "어떤 종류인가" 를 보여 준다. MAP-Elites 꼴로 #89 형식 축 두 개를 판의 두 축으로 두고 칸마다 전용률이 가장 높은 안 하나를 남겼다(그림 7) [C8]. 접근 × 높이 비로 두면 ㄱ자형이 편복도형과 한 칸에 들어 밀린다. 접근 × 윤곽으로 두면 ㄱ자형이 "가지" 칸으로 갈라져 일곱이 모두 남는다 [C40]. 어느 축을 판에 올리느냐가 어떤 다양성을 지킬지 정한다. Mouret·Clune 도 이 차원을 사용자가 고른다고 쓴다 [C7].',
      { figure: 'F7' },
      '높이는 두 층에 걸친다. 점수로는 작을수록 좋다고 둘 수 있고, 다양성 축으로는 높이 비(눕힘·중간·세움)의 재료다. 같은 양을 판의 축과 점수에 함께 쓰면 칸 안의 차이가 칸 너비로 줄어 점수 구실이 약해진다고 우리는 본다 [C46]. 그래서 한 판에서는 한 값을 한 층에만 두자고 제안한다(결정 요청 (나)). 기능 축(#90)도 같은 판에 올릴 수 있다. 요구 노드에 세 칸을 더하면 도면 없이 값이 나오므로 [C45], 매스 이전의 판이 된다.',
    ],
  },
];

const data = {
  id: 'R-2026-12-22-evaluation-layers-kpi',
  title: '평가 층과 KPI 목록 v0: 거르기는 세 값, 알림은 막지 않고, 점수와 다양성 축은 다른 판에',
  date: '2026-12-22',
  dept: 'research',
  issue: 95,
  summary: [
    `저장소가 계산하는 값 19가지를 거르기 / 알림 / 점수(KPI) / 다양성 축 네 층에 놓았다(표 1). 거르기는 확인된 법령 문턱(보행거리, 복도 너비, 직통계단 수)과 법정 문 방향, 통행 닿음뿐이고, 요구 그래프 "오류" 는 알림 + 점수로 두었다.`,
    `거르기는 세 값(통과·미정·실패)이어야 한다. 중복도형 복도는 중심선 통과 → 벽 두께 미정 → 양옆 거실이면 실패, 보행거리는 30 m 로 넷이 미정이다가 내화로 정해지면 50 m 로 통과한다.`,
    `KPI 후보 12개: 지금 계산됨 6, 기술자 추가 4, 아직 못 함 2. 무게·순위는 두지 않았다. #89 일곱 안 시험: 건축면적 합 × 높이 전선은 계단실형·홀형·중정형·줄집, 편복도형·중복도형·ㄱ자형은 계단실형에 밀린다(복도 면적). 편복도형은 1.5% 차이라 허용 오차 2% 면 돌아온다. 전용률 × 두 방향 세대로 그리면 줄집 하나만 남는다.`,
    `다양성 격자(접근 × 높이 비)에서는 ㄱ자형이 밀리고, 접근 × 윤곽이면 일곱이 다 남는다. 어느 KPI·축을 판에 올리느냐가 사람의 선택이다.`,
    `주장 ${claims.length}개: 원문확인 ${claims.filter((c) => c.grade === '원문확인').length}(그중 우리 계산 8) / 2차자료 ${claims.filter((c) => c.grade === '2차자료').length} / 추정 ${claims.filter((c) => c.grade === '추정').length}. 결정 요청 넷, 가장 중요한 것은 (가) 평가 네 층 + 세 값 거르기.`,
  ],
  abstract: `책임자는 법규를 어기는 안은 거르고 남은 안을 KPI 파레토 전선에 놓아 사람이 고르게 하자고 했다. 저장소는 이미 요구 그래프 판정, 동선 기술자, 계단·복도·보행거리 법규, 형식 축 값을 계산하지만 어느 것이 안을 빼고 어느 것이 점수인지 나눈 적이 없다. 이 보고서는 Deb 의 제약 처리 규칙과 MAP-Elites 의 품질·기술자 나눔, 평면 생성 연구 두 편의 목적 함수를 읽고, 값을 거르기·알림·점수·다양성 축 네 층으로 나눈 표를 만들었다. 거르기는 저장소에서 원문확인한 법령 문턱만 썼고, 단계(매스 → 평면 → 문)마다 재료가 모자라는 값이 많아 통과·미정·실패 세 값으로 판정해야 한다는 것을 복도 너비와 보행거리로 보였다. KPI 후보 열둘을 단위와 방향, 계산 가능 여부로 정리했다. #89 의 같은 48세대 일곱 안에 KPI 둘을 매기자 건축면적 합 × 높이에서는 넷이 남고 복도가 있는 셋이 밀렸지만, 전용률 × 두 방향 세대에서는 한 안만 남았다. 어떤 KPI 와 어떤 축을 판에 올릴지가 이미 선택이라는 것, 그리고 1~2% 차이로 안을 빼지 않을 허용 오차가 필요하다는 것이 결론이다. 무게·순위·스키마는 정하지 않았다.`,
  questions: [
    '지금 계산할 수 있는 값을 거르기(통과/실패), 알림, 점수(KPI), 다양성 축(기술자)으로 나누면 어떻게 되나. 두 층에 걸치는 값은 무엇인가.',
    '설계 단계(매스 → 평면 → 문)마다 무엇을 판정할 수 있고 무엇을 미뤄야 하나.',
  ],
  sections,
  conclusion: [
    '첫째, 평가는 네 층이고 거르기는 세 값이다. 거르기는 확인된 법령 문턱과 법정 문 방향처럼 "어기면 그 안은 성립하지 않는" 값만 맡고, 재료가 없는 단계에서는 미정을 낸다. 그래서 우리에게는: 엔진이 안을 빼는 일은 드물고, 대부분의 판정은 알림과 점수로 사람 앞에 남는다. 이것이 "사람이 고른다" 를 지키는 구조다.',
    '둘째, 파레토 전선의 모양은 KPI 고르기가 정한다. 같은 일곱 안이 건축면적 × 높이에서는 넷을, 전용률 × 두 방향에서는 하나를 남겼다. 그래서 우리에게는: KPI 목록은 고정된 점수표가 아니라 사람이 판에 올릴 후보 목록이어야 하고, 판에 올리는 일과 방향 뒤집기를 사람에게 맡겨야 한다. 작은 차이로 안을 빼지 않으려면 허용 오차가 필요하다.',
    '셋째, 다양성 축은 점수와 다른 판이다. 형식 축 두 개로 만든 격자는 축을 바꾸면 남는 안이 바뀐다. 그래서 우리에게는: #89·#90 의 축 값이 그대로 MAP-Elites 의 기술자가 되고, 한 판에서 한 값은 한 층에만 두는 규칙이 필요하다.',
    '남은 일은 셋이다. 보행거리를 실 배치 뒤 경로 길이로 재는 기술자, 대지 방위·대지 윤곽 칸(K9·K10), 그리고 평가 층을 액션 객체의 결과구·단계 메타데이터와 잇는 일이다. 마지막 것은 함께 진행 중인 액션 객체 카드의 칸이 정해진 뒤에 본다.',
  ],
  method: '저장소 보고서 #42·#52·#65·#66·#74·#75·#82·#89·#90·#100 과 ADR-0003·0022·0039, ops/owner-notes.md 를 읽고 값마다 층을 정했다. 바깥 자료는 Mouret·Clune 2015(arXiv ar5iv 판), Deb(프리프린트 PDF), Merrell 등 2010(PDF), Rodrigues 등 2013(저장소 PDF), Galanos 등 2021(ar5iv 판)을 웹에서 열어 읽었다. 읽기는 페이지를 요약해 주는 도구를 거쳤고, 인용은 그 도구가 돌려준 원문 문장이다. 시험은 #89 plans.mjs·form.mjs 의 read() 와 #74 grade.mjs 의 floorGrade() 를 그대로 불러 kpi.mjs 에서 계산했고, kpi.test.mjs 10개 검사가 통과한다. 새 법규 조사는 하지 않았다.',
  sources: S,
  claims,
  figures: [F1, F2, F3, F4, F5, F6, F7],
  limitations: [
    '일곱 안은 세대 안을 나누지 않은 #89 의 시험 평면이라 보행거리·복도 너비의 실 배치 단계는 근사다. 벽 두께 0.2 m 는 시험값이다.',
    '공동주택의 직통계단 2개소 조항(영34② 해당 호)은 저장소에서 원문확인하지 않아 거르기에 넣지 못했다. #7·#75 결정이 보류 중이라 새 법규 조사는 하지 않았다.',
    'KPI 방향은 기본값이고 무게·순위는 두지 않았다. 일조·에너지·공사비는 범위 밖이다.',
    '바깥 자료는 요약 도구를 거쳐 읽었다. Merrell 등에서 "위반이 벌점으로만 다뤄진다" 는 것은 우리 읽기라 추정으로 두었다. Deb 의 게재 연도는 프리프린트 표지(1998)와 다르게 알려져 있어(2000) 둘 다 적었다.',
    '평가 층과 액션 객체 칸(조건구·결과구·단계 메타데이터)의 연결은 함께 진행 중인 카드의 몫이라 다루지 않았다.',
  ],
  next: [
    '실 배치 뒤 보행거리 기술자: 거실 각 부분 → 계단 경로 길이(#100 칸 최단거리를 세대 안까지)',
    '평가 판 v0: 평가 층 표를 데이터로 두고, 사람이 KPI 둘과 축 둘을 골라 전선·격자를 보는 화면 시험(B등급 후보)',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json, results.json 생성', claims.length, '주장');
