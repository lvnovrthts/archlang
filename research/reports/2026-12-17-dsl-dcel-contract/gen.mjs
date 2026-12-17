#!/usr/bin/env node
// #78 보고서 생성: roundtrip.mjs 계산 → results.json + data.json(본문·표·도판). 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { RESULTS as R } from './roundtrip.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'roundtrip.mjs')]); // results.json
const r2 = (x) => Math.round(x * 100) / 100;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1])), left = (u) => [-u[1], u[0]];
const tr = (o) => (p) => [r2(p[0] + o[0]), r2(p[1] + o[1])];
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const wallRect = (P, Q, h) => { const u = unit(sub(Q, P)), n = mul(left(u), h); return [add(P, n), add(Q, n), sub(Q, n), sub(P, n)]; };

// ---------- 그리기 도우미 ----------
function drawWalls(model, { ghost = [], hide = [], accent = [] } = {}) {
  const V = model.vertices, out = [];
  for (const e of model.edges) {
    if (hide.includes(e.id)) continue;
    const pts = e.path.map((v) => V[v]);
    if (e.kind === 'virtual') { out.push({ kind: 'polyline', points: pts.map(tr([0, 0])), role: ghost.includes(e.id) ? 'ghost' : accent.includes(e.id) ? 'accent' : 'note' }); continue; }
    const role = ghost.includes(e.id) ? 'ghost' : accent.includes(e.id) ? 'accent' : 'cut';
    for (let i = 0; i + 1 < pts.length; i++) out.push({ kind: 'polygon', points: wallRect(pts[i], pts[i + 1], 0.1).map(tr([0, 0])), role });
  }
  return out;
}
const arcPts = (c, r, a0, a1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + ((a1 - a0) * i) / n) * Math.PI / 180; return [r2(c[0] + r * Math.cos(t)), r2(c[1] + r * Math.sin(t))]; });

// ---------- F1 계산 순서 (diagram) ----------
const STEPS = ['0 정규화', '1 질서 풀기', '2 꼭짓점 맞춤', '3 변 기하', '4 평면화', '5 face 짜기', '6 실 라벨', '7 경계·인접', '8 위끝·joins', '9 판 링', '10 기술자', '11 내보내기'];
function f1() {
  const s = [], W = 3.6, H = 1.3, gx = 0.9;
  STEPS.forEach((t, i) => {
    const row = Math.floor(i / 4), col = row % 2 ? 3 - (i % 4) : i % 4; // 지그재그
    const x = 0.3 + col * (W + gx), y = 7.4 - row * 2.9;
    const role = i === 4 || i === 5 || i === 6 ? 'zone' : i === 8 || i === 9 ? 'accent' : 'mass';
    s.push({ kind: 'polygon', points: box(x, y, x + W, y + H), role: role === 'accent' ? 'zone' : role, label: t });
    STEPS[i] = { t, x, y, row, col };
  });
  for (let i = 0; i + 1 < STEPS.length; i++) {
    const a = STEPS[i], b = STEPS[i + 1];
    if (a.row === b.row) {
      const dir = b.x > a.x ? 1 : -1;
      s.push({ kind: 'arrow', points: [[r2(dir > 0 ? a.x + W : a.x), a.y + H / 2], [r2(dir > 0 ? b.x : b.x + W), b.y + H / 2]], role: 'note' });
    } else s.push({ kind: 'arrow', points: [[r2(a.x + W / 2), a.y], [r2(b.x + W / 2), b.y + H]], role: 'note' });
  }
  s.push({ kind: 'text', at: [0.3, 9.4], text: 'DSL 원본', anchor: 'start', size: 's', role: 'note' });
  s.push({ kind: 'text', at: [17.4, 0.6], text: 'DCEL·판·IFC (파생)', anchor: 'end', size: 's', role: 'note' });
  return { id: 'F1', view: 'diagram', width: 17.7, height: 10, caption: '그림 1. 변환 계약 v0 의 계산 순서(제안). 왼쪽 위 0 단계에서 시작해 지그재그로 11 단계까지 간다. 파란 칸 넷이 위상을 정하는 단계다: 평면화(4), face 짜기(5), 실 라벨(6)은 같은 DSL 에서 늘 같은 DCEL 을 내야 하는 결정성 구간이고, 위끝·joins(8)와 판 링(9)은 관통 구멍 같은 파생 빼기가 생기는 곳이다. 단계마다 입력은 앞 단계 결과와 DSL 원본뿐이다. #38 dcel.mjs, #47·#69 edits.mjs, #53 figures.mjs 의 실제 순서를 모아 재구성했다 [C9, C12, C17, C21].', shapes: s };
}

// ---------- F2 장면 1 왕복 (plan, 세 칸) ----------
function f2() {
  const S = R.E3c, m = S.model;
  const seeds = (sp, role = 'accent') => sp.map((x) => ({ kind: 'dot', at: x.at.map(r2), text: x.id, role }));
  const pa = [...drawWalls(m), ...seeds(m.spaces), { kind: 'text', at: [5, 6.9], text: '부모 S0', size: 's', role: 'note' }];
  const pb = [...drawWalls(m), ...m.spaces.map((x) => ({ kind: 'dot', at: x.at.map(r2), text: '', role: 'ghost' })), ...seeds(S.A.spaces), { kind: 'text', at: [5, 6.9], text: '부모 빠짐', size: 's', role: 'accent' }];
  const pc = [{ kind: 'polygon', points: S.B.spaces[0].face.map(tr([0, 0])), role: 'zone' }, ...drawWalls(m, { ghost: ['VB1'] }), ...seeds(S.B.spaces), { kind: 'text', at: [5, 6.9], text: 'face 하나', size: 's', role: 'accent' }];
  return { id: 'F2', view: 'plan', panels: [
    { title: 'DSL 원본', width: 10.4, height: 7.4, shapes: pa },
    { title: '읽기 A: DCEL 저장본', width: 10.4, height: 7.4, shapes: pb },
    { title: '읽기 B: 기하만', width: 10.4, height: 7.4, shapes: pc },
  ], flow: true, caption: `그림 2. 장면 1(#38 세 자리 (다): 매달린 벽 W5, 혼자 선 벽 W8, 가상 경계 VB1)을 DSL → DCEL → DSL 로 돌렸다. (a) 원본의 기준점은 S1 (3, 2), S2 (8, 2) 이고 두 실의 부모는 S0 이다. (b) DCEL 저장본에서 다시 읽으면 벽·가상 경계·실 ID·이름은 돌아오지만, 기준점을 규칙(D-027)으로 다시 놓으면 S1 (3, 3), S2 (8, 3) 이 되어 좌표가 바뀐다(옅은 점이 원래 자리). 같은 face 안이므로 ID 는 같다. 부모 S0 는 DCEL 에 없어 빠진다. (c) 도면처럼 기하만 보면 가상 경계가 안 보여 거실과 주방이 face 하나로 읽힌다. roundtrip.mjs 계산 [C26, C27, C28].` };
}

// ---------- F3 결정성: 변 순서만 바꾼 두 DSL ----------
function f3() {
  const m = R.X.m1;
  const panel = (xs, title) => ({ title, width: 10.4, height: 6.8, shapes: [
    ...drawWalls(m, { accent: ['WA', 'WB'] }),
    ...xs.map((x) => ({ kind: 'dot', at: x.p, text: x.k, role: 'accent' })),
  ] });
  return { id: 'F3', view: 'plan', panels: [panel(R.X.x1, '변 순서 …W5, WA, WB'), panel(R.X.x2, '변 순서 …WB, WA, W5')], caption: `그림 3. 결정성 시험. 외벽 안에 세로 칸막이 W5 와 가로 칸막이 WA·WB 가 교차하는 같은 평면을, 변 목록의 순서만 바꿔 두 번 적었다. DCEL 의 face 여섯, 면적, 인접은 두 번 모두 같았다(${R.X.facesSame && R.X.adjSame ? '같음' : '다름'}). 그러나 평면화가 만든 교점 이름이 (a) 에서는 (6, 2) 가 X1 인데 (b) 에서는 X2 다. DSL 의 변 목록은 순서에 뜻이 없는 집합이므로, 같은 DSL 이 다른 이름을 낳은 셈이다. #38 dcel.mjs 로 계산 [C29].` };
}

// ---------- F4 #40 원호 mid 의 왕복 ----------
function f4() {
  const T = R.T2, c = [0, 0], deg = Math.PI / 180;
  const P = (th, r = 23) => [r2(r * Math.cos(th * deg)), r2(r * Math.sin(th * deg))];
  const o = [16, -14.2];
  const T0 = tr(o);
  const wallsT2 = (mid) => [
    { kind: 'polyline', points: arcPts(c, 23, 130, 50).map(T0), role: 'cut' },
    { kind: 'polyline', points: arcPts(c, 19, 130, 50).map(T0), role: 'cut' },
    { kind: 'polyline', points: [P(130, 19), P(130, 23)].map(T0), role: 'cut' },
    { kind: 'polyline', points: [P(50, 19), P(50, 23)].map(T0), role: 'cut' },
    { kind: 'dot', at: T0(mid), text: 'mid', role: 'accent' },
  ];
  // (c) 동쪽 끝을 바깥으로 1.0 옮긴 뒤, mid 고정으로 다시 그린 두 호
  const A0 = P(130), B1 = P(50, 24);
  const arc3 = (p0, pm, p1) => {
    const ax = p0[0], ay = p0[1], bx = pm[0], by = pm[1], cx = p1[0], cy = p1[1];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / D;
    const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / D;
    const r = Math.hypot(ax - ux, ay - uy), a0 = Math.atan2(ay - uy, ax - ux) / deg, a1 = Math.atan2(cy - uy, cx - ux) / deg;
    return arcPts([ux, uy], r, a0, a1);
  };
  return { id: 'F4', view: 'plan', panels: [
    { title: '원본 mid = 1/4 점', width: 32, height: 12, shapes: wallsT2(P(110)) },
    { title: '다시 읽은 mid = 호 가운데', width: 32, height: 12, shapes: wallsT2(P(90)) },
    { title: '동쪽 끝 1.0 밖으로, mid 고정', width: 32, height: 12, shapes: [
      { kind: 'polyline', points: arcPts(c, 23, 130, 50).map(T0), role: 'ghost' },
      { kind: 'polyline', points: arc3(A0, P(110), B1).map(T0), role: 'cut', label: '원본', labelAt: T0([-10, 26.4]) },
      { kind: 'polyline', points: arc3(A0, P(90), B1).map(T0), role: 'accent', label: '다시 읽음', labelAt: T0([8, 20.6]) },
    ] },
  ], caption: `그림 4. 장면 4(#40 곡선 벽 실)의 원호. 경로 P1 위 벽은 mid 가 파생이라 왕복 뒤에도 호 가운데 점 (0, 23) 그대로였다(꼭짓점 여섯도 P1 에 투영하면 {s, d} 가 모두 돌아옴). 여기서는 경로 없는 곡선 벽(mid 입력, mid_rule = fixed)이라고 가정해 바깥 벽을 다시 돌렸다. (a) 원본 mid 가 호의 1/4 점이면 (b) DCEL·IFC 는 호만 실어 나르므로 다시 읽은 mid 는 호 가운데 점이 된다. 지금은 같은 호다. (c) 그러나 동쪽 끝을 바깥으로 1.0 옮기고 mid 고정으로 다시 그리면 반지름이 ${T.midRule.origR} 와 ${T.midRule.backR} 로 ${T.midRule.dR} m 갈린다. 왕복이 지금 기하는 지키지만 다음 편집의 결과를 바꾼다. roundtrip.mjs 계산 [C30, C31].` };
}

// ---------- F5 #53 관통 구멍의 왕복 ----------
function f5() {
  const BAY = 6, h = 0.15;
  const cols = (dx = 0) => [[0, 0], [BAY + dx, 0], [BAY + dx, BAY], [0, BAY]];
  const colShapes = (cs, role = 'cut') => cs.map(([x, y]) => ({ kind: 'polygon', points: box(x - h, y - h, x + h, y + h), role }));
  const e = h + 1.0, slab = { kind: 'polygon', points: box(-e, -e, BAY + e, BAY + e), role: 'beyond' };
  const holes = (cs, role) => cs.map(([x, y]) => ({ kind: 'polygon', points: box(x - h - 0.05, y - h - 0.05, x + h + 0.05, y + h + 0.05), role }));
  const axes = (dx = 0) => [{ kind: 'polyline', points: [[0, -1.6], [0, 7.6]], role: 'axis' }, { kind: 'polyline', points: [[BAY + dx, -1.6], [BAY + dx, 7.6]], role: 'axis', label: dx ? '축 2 +0.5' : '축 2', labelAt: [BAY + dx, -1.9] }];
  const mv = (shs) => shs.map((x) => { const T = tr([1.5, 2.3]); const y = { ...x }; if (y.points) y.points = y.points.map(T); if (y.at) y.at = T(y.at); if (y.labelAt) y.labelAt = T(y.labelAt); return y; });
  return { id: 'F5', view: 'plan', panels: [
    { title: '원본: 기둥 넷, joins 는 파생', width: 9.4, height: 10.4, shapes: mv([slab, ...axes(), ...holes(cols(), 'zone'), ...colShapes(cols()), { kind: 'text', at: [3, 3], text: 'joins 4', size: 's', role: 'note' }]) },
    { title: '기하만 읽고 축 2 이동: cuts 로 굳음', width: 9.4, height: 10.4, shapes: mv([slab, ...axes(0.5), ...holes(cols(), 'ghost'), ...colShapes(cols(0.5), 'accent'), { kind: 'text', at: [3, 3], text: '구멍 제자리', size: 's', role: 'accent' }]) },
    { title: 'joins 로 알아보면 따라감', width: 9.4, height: 10.4, shapes: mv([slab, ...axes(0.5), ...holes(cols(0.5), 'zone'), ...colShapes(cols(0.5)), { kind: 'text', at: [3, 3], text: 'joins 4', size: 's', role: 'note' }]) },
  ], flow: true, caption: `그림 5. 장면 5(#53 철골 라멘 한 칸, 판 둘레 d 1.0)의 관통 구멍. (a) 원본에는 기둥 위치만 있고 판 구멍 넷은 위끝 판정이 만든 파생 joins 다(ADR-0033 결정 4). (b) 판 링만 보고 다시 읽으면 구멍 넷이 슬래브 숙주 개구부(cuts)로 읽혀 원본이 둘이 된다. 그 뒤 축 2 를 +0.5 옮기면 기둥은 따라가고 구멍은 제자리에 남아 기둥 단면과 어긋난 면적이 ${R.F53.d1.afterMove.cutsClash} m² 다(옅은 사각형). (c) '관통 판정이 참인 기둥 단면과 같은 구멍은 joins' 규칙으로 알아보면 원본이 하나로 돌아오고 구멍이 따라간다. d 0 판에서는 같은 기둥이 구멍 대신 홈 넷이 되어 바깥 윤곽이 ${R.F53.d0.readB.outlineVerts} 각형으로 읽힌다. roundtrip.mjs 계산 [C32, C33].` };
}

// ---------- F6 오차 사다리 ----------
function f6() {
  const items = [
    { v: 2 ** -32, t: 'Rhino 0 허용 2⁻³²', c: 'C36' },
    { v: 1e-6, t: '시험 비교 1e-6', c: 'C24' },
    { v: 1e-3, t: '맞춤·저장 1 mm', c: 'C22' },
    { v: 5e-3, t: '곡선 근사 ε 5 mm', c: 'C23' },
    { v: 0.1, t: '기준점 격자 h', c: 'C25' },
    { v: 0.3, t: '축 읽기 띠', c: 'C25' },
    { v: 0.5, t: '기준점 여유 m', c: 'C25' },
  ];
  const X = (v) => r2((Math.log10(v) + 10) * 1.7);
  const s = [{ kind: 'polyline', points: [[0, 1], [17.2, 1]], role: 'note' }];
  for (let k = -10; k <= 0; k += 2) { s.push({ kind: 'polyline', points: [[X(10 ** k), 0.8], [X(10 ** k), 1.2]], role: 'note' }); s.push({ kind: 'text', at: [X(10 ** k), 0.3], text: `1e${k}`, size: 's', role: 'note' }); }
  items.forEach((it, i) => {
    const y = 1.8 + (i % 4) * 1.1 + (i >= 4 ? 0.55 : 0);
    s.push({ kind: 'polyline', points: [[X(it.v), 1], [X(it.v), y - 0.2]], role: i === 2 || i === 3 ? 'accent' : 'grid' });
    s.push({ kind: 'dot', at: [X(it.v), 1], text: '', role: i === 2 || i === 3 ? 'accent' : 'note' });
    s.push({ kind: 'text', at: [X(it.v) + (i >= 4 ? -0.15 : 0.15), y], text: it.t, anchor: i >= 4 ? 'end' : 'start', size: 's', role: i === 2 || i === 3 ? 'accent' : 'note' });
  });
  return { id: 'F6', view: 'diagram', width: 17.6, height: 6.6, caption: '그림 6. 지금 저장소에 흩어진 허용 오차를 한 눈금(m, 로그)에 놓았다. 위상을 정하는 값은 맞춤·저장 1 mm 하나이고(파란 선), 곡선 근사 ε 5 mm 는 그보다 다섯 배 커서 근사 폴리라인의 이웃 꼭짓점이 맞춤에서 붙지 않는다. 1e-6 은 시험 비교용, 0.1~0.5 m 는 길이 허용이 아니라 설계 규칙(기준점 여유, 역설계 띠)이다. Rhino 의 0 허용 2⁻³² 은 좌표 비교용 상수다. 오른쪽 셋은 글자가 왼쪽으로 붙는다 [C22~C25, C36].', shapes: s };
}

// ---------- 표 ----------
const SRC_TABLE = {
  caption: '표 1. 원본/파생 표(제안). 계산 단계 번호는 그림 1 과 같다. "실어 나름"은 DCEL 이 계산하지 못하고 원본에서 그대로 옮겨 실어야 하는 칸이다',
  head: ['칸', '원본·파생', '계산 단계', '근거'],
  rows: [
    ['꼭짓점 좌표(축 교점·경로 좌표 {s, d}·점 질서)', '원본(질서 참조)', '1 질서 풀기 → 2 맞춤', 'ADR-0017, #40, ADR-0035'],
    ['평면화가 만든 꼭짓점(X·T 교점)', '파생(DSL 에 쓰지 않음)', '4 평면화', '#38 dcel.mjs [C9]'],
    ['벽 path·두께·kind, 가상 경계', '원본', '-', 'ADR-0020 결정 3·6 [C1]'],
    ['벽 geom arc 의 mid', '경로 위 벽: 파생 / 경로 없는 곡선 벽: 원본 + mid_rule', '3 변 기하', 'ADR-0033 결정 2 [C20]'],
    ['개구부 host·from·s·width·채움', '원본', '-(4 에서 조각에 붙임)', 'ADR-0011, ADR-0020 결정 3'],
    ['실 ID', '원본(이름표). 어느 face 인가는 파생', '6 실 라벨', 'ADR-0024 결정 1, ADR-0031 결정 1 [C3, C5]'],
    ['**기준점**', '원본(저장 좌표, 실어 나름). 값은 같은 face 안이면 동치. 새로 놓을 때만 D-027 규칙', '6 검사, 편집 뒤 다시 놓기', 'ADR-0031 결정 2·3 [C5, C6]'],
    ['실 이름·use·stair_grade', '원본(실어 나름)', '-', 'ADR-0033 결정 1'],
    ['실 부모(parents)와 역할', '원본(편집 사건이 씀, 실어 나름)', '편집 알림 지점', 'ADR-0036 결정 1, ADR-0037 결정 5 [C13, C15]'],
    ['**실 경계**(half-edge = 2차 공간 경계), 짝', '파생', '7 경계·인접', 'ADR-0020 결정 4 [C2]'],
    ['실 축 윤곽, 구멍', '파생', '5 face 짜기', 'ADR-0024 결정 4'],
    ['안목 윤곽, 면적', '파생', '7', '정의서 v0.5 실 [C18]'],
    ['인접, 통행 가능', '파생', '7', 'ADR-0020 결정 4'],
    ['기둥 위치·단면·재료군, pass_through', '원본(DCEL 밖)', '-', 'ADR-0032 결정 1'],
    ['기둥·벽 위끝(top_ref)', '파생', '8 위끝', 'ADR-0027, ADR-0032 결정 1'],
    ['판 base {from, d}, adds {ref, d, interp, span}', '원본', '9 판 링', 'ADR-0026, ADR-0032 결정 2 [C7]'],
    ['판 0점 선', '파생', '9', 'ADR-0033 결정 3'],
    ['판 cuts(뚫기)', '파생(원본은 슬래브 숙주 개구부)', '9', 'ADR-0026 결정 3 [C7]'],
    ['**관통 구멍**(판 joins)', '파생(원본은 기둥 위치 하나)', '8 위끝 판정 → 9 빼기', 'ADR-0033 결정 4 [C8, C19]'],
    ['판 outline·holes·홈', '파생', '9 (빼기 뒤 계산)', 'ADR-0033 결정 4, 정의서 v0.5 판 [C19]'],
    ['부분 구성 기록', '색인(액션 기록 + 정의로 다시 만듦)', '편집 사건', 'ADR-0037 결정 1 [C15]'],
    ['동선 기술자(깊이, 고리 유형, μ)', '파생(저장 안 함, 술어만 원본)', '10 기술자', 'ADR-0036 결정 13 [C14]'],
    ['IFC 2차 공간 경계 행, IfcArcIndex', '파생(내보내기)', '11 내보내기', '#38, #50 [C9, C20]'],
  ],
};
const ORDER_TABLE = {
  caption: '표 2. 계산 순서와 결정성 조건(제안). "같은 DSL → 같은 DCEL" 은 단계마다 아래 조건이 지켜질 때 성립한다',
  head: ['단계', '하는 일', '결정성 조건'],
  rows: [
    ['0 정규화', '단위 m, 벽 path = 끝 + 꺾인 꼭짓점, 개구부 from = 정규 path 첫 꼭짓점', '목록 순서에 기대지 않는다(이름 순 정렬)'],
    ['1 질서 풀기', '레벨·축·격자·경로·점 질서와 {ref, d} 를 좌표로', 'ref 순환 금지(D-061), 액션 기록 순서로 푼다'],
    ['2 꼭짓점 맞춤', '1 mm 안의 점을 하나로', '맞춤은 원본 좌표에만, 근사 폴리라인에는 하지 않는다'],
    ['3 변 기하', 'line / arc{mid}, 편집 뒤 mid_rule 재투영', '반원 넘김·한 직선은 알림(D-034)'],
    ['4 평면화', 'T·X 에서 변 나누기, 생성 꼭짓점', '생성 꼭짓점 이름은 두 요소 ID 로(결정 요청 3)'],
    ['5 face 짜기', 'half-edge·twin·next, 순환, face, 구멍 배정', '각도 정렬은 접선, 같으면 곡률(#40)'],
    ['6 실 라벨', '기준점 → face, 0개·2개 이상 판정', '한 face 에 기준점 하나'],
    ['7 경계·인접', '2차 공간 경계, 인접, 통행, 안목, 면적', '-'],
    ['8 위끝·joins', '보 → 판 → top_level, 재료군 쌍 표', '판 링(9)보다 먼저. 판의 존재만 본다'],
    ['9 판 링', 'base ∪ adds − cuts − joins → outline·holes·홈', '빼기 순서와 상관없게 한꺼번에 뺀다'],
    ['10 기술자', '깊이, 고리, μ, 요구 그래프 검사', '저장하지 않는다'],
    ['11 내보내기', 'IFC 행, IfcArcIndex(mid = 호 가운데)', '-'],
  ],
};
const FAIL_TABLE = {
  caption: '표 3. 실패 상태(제안). 두 질문으로 가른다: 원본이 스스로 일관한가, 그리고 파생을 계산했는가',
  head: ['상태', '기준', '원본', '파생', '지금 있는 예'],
  rows: [
    ['오류', '원본이 모순이라 어떤 결과도 하나로 정할 수 없다', '편집은 받지 않음, 불러오기는 그대로 둠', '직전 결과 유지', '숙주 없는 개구부, from 이 끝 꼭짓점 아님, 한 face 에 기준점 둘, 새로 만들 때 기준점이 face 밖, ref 순환(D-061)'],
    ['보류', '원본은 맞지만 기댄 대상이 사라져 그 요소의 파생만 못 만든다', '그대로 둠', '그 요소만 비움 + 경고', '받침이 사라진 덧붙이는 영역(#51, ADR-0033 결정 3)'],
    ['알림', '계산했고, 원본을 자동으로 고쳤거나 사람이 볼 것이 있다', '자동 수정 + 기록', '계산함', '기준점 다시 놓기(D-028, D-079), 덮기로 지운 개구부(D-056), 이름 없는 닫힌 face(D-080), 부분 자동 풀기(D-075), mid 반원 넘김(D-034), 요구에 없는 통행(D-065)'],
    ['미지원', '원본은 맞지만 엔진이 아직 그 계산을 못 한다', '그대로 둠', '그 요소만 비움 + 미지원 표시', '호–호·호–선 교점(#40), nurbs 변(ADR-0020 결정 2), 꼭짓점 걸친 개구부, 원호 겹치기(#49)'],
  ],
};
const TOL_TABLE = {
  caption: '표 4. 오차 규약(제안). 값은 지금 저장소에서 쓰는 값이고, 바꾸지 않았다',
  head: ['이름', '값', '쓰는 곳', '지키는 것'],
  rows: [
    ['맞춤 허용 tol', '0.001 m', '점 같음, 점이 변 위, 교점, 평면화(dcel.mjs model.tol)', '위상. 이 값만 위상을 정한다'],
    ['저장 정밀도', '0.001 m 반올림', 'DCEL 출력 좌표(r3)', '저장본 좌표 = 맞춤 격자'],
    ['넓이 문턱', 'tol² = 1e-6 m²', '순환이 유계 face 의 바깥 경계인가', '0 넓이 순환(매달린 변) 가르기'],
    ['곡선 근사 ε', '0.005 m', '도면·DCEL 용 폴리라인(#51)', '면적은 근사하지 않는다(곡선 적분). ε > 5·tol'],
    ['기준점 여유 m, 격자 h', '0.5 m, 0.05~0.1 m', '기준점 규칙(D-027)', '설계 규칙이지 길이 오차가 아니다'],
    ['역설계 띠', '±0.3 m(추정)', '기둥 열에서 축 읽기', '읽기 규칙. 원본에 들어가지 않는다'],
    ['시험 비교', '1e-6', 'samePolygon, 국소 = 전체 대조', '시험만'],
  ],
};
const RT = [];
for (const [k, label] of [['E3c', '1 #38 세 자리'], ['E2', '2 #32 엇갈린 칸막이']]) for (const r of R[k].rows) RT.push([label, r.field, r.orig, r.a, r.verdictA, r.verdictB]);
RT.push(['3 교차 칸막이', '생성 꼭짓점 이름', '(6, 2)', R.X.x2.find((x) => x.p[1] === 2).k + '(순서만 바꾼 판)', 'X1 → X2 바뀜', '이름 없음']);
RT.push(['3 교차 칸막이', 'face·면적·인접', '6 face', '같음', '같음', '기하 같음']);
RT.push(['4 #40 곡선 벽 실', '꼭짓점 {s, d}', '6개', 'xy 만, P1 투영으로 6/6 되찾음', '경로를 알 때만 같음', '빠짐(경로 안 보임)']);
RT.push(['4 #40 곡선 벽 실', '원호 mid(경로 위)', '(0, 23)', R.T2.arcs[0].mid.join(', '), '같음(파생)', '호 가운데로 같음']);
RT.push(['4 #40 곡선 벽 실', '원호 mid(입력, fixed 가정)', '1/4 점', '호 가운데', `지금 같은 호, 편집 뒤 r ${R.T2.midRule.dR} m 차`, '같음(A 와 같음)']);
RT.push(['5 #53 철골 판', '관통 구멍(d 1.0)', 'joins 4(파생)', 'joins 를 실으면 같음', '같음', `cuts ${R.F53.d1.readB.cuts}개로 읽힘(원본 둘)`]);
RT.push(['5 #53 철골 판', '관통 홈(d 0)', 'joins 4(파생)', '같음', '같음', `바깥 윤곽 ${R.F53.d0.readB.outlineVerts}각형, base d 잃음`]);
const RT_TABLE = { caption: '표 5. 왕복 시험 결과. "읽기 A" 는 DCEL 저장본에서, "읽기 B" 는 이름 없는 기하에서 다시 쓴 DSL 이다. 원래와 다른 줄이 확인할 곳이다(roundtrip.mjs, results.json)', head: ['장면', '칸', '원래', '읽기 A 결과', '판정 A', '판정 B'], rows: RT };
const VIOL_TABLE = {
  caption: '표 6. 계약 위반 목록. 지금 정의서·스크립트가 이 계약 v0(제안)이나 이미 정한 ADR 과 어긋나는 곳',
  head: ['#', '어디', '무엇이 어긋나나', '맞출 곳'],
  rows: [
    ['V1', 'EL-IfcSpace-space v0.5 §4 ref_point', '"기준점이 다른 face 로 넘어가면 오류" 와 "규칙은 #47" 이 남아 있다. ADR-0031 결정 2·3 은 D-027 규칙과 "다시 놓고 알림" 으로 정했다 [C5, C6, C16]', '#79 정의서 v0.6'],
    ['V2', '#38 dcel.mjs planarize', '생성 꼭짓점 이름(X1, X2)이 변 목록 순서에 기댄다. 같은 DSL 이 다른 이름을 낸다(그림 3) [C29]', '엔진 계약: 이름 = 두 요소 ID'],
    ['V3', '#38 dcel.mjs, #40 dcel-arc.mjs', '원본 모순과 미지원 계산을 모두 같은 예외(throw)로 낸다. 기준점 없는 face 는 "이름 없음", 둘이면 "충돌" 문자열로 조용히 남아 D-080 알림이 없다 [C10, C11]', '표 3 의 네 상태'],
    ['V4', '#38 dcel.mjs ↔ #40 dcel-arc.mjs', 'dcel.mjs 는 벽 path 에 꼭짓점 여럿을 받고 dcel-arc.mjs 는 둘만 받는다. ADR-0020 결정 3 은 "두 꼭짓점 사이의 변". 장면 2 의 W5 처럼 같은 벽이 두 글자로 적힌다 [C1, C11]', '정규형(결정 요청 1)'],
    ['V5', '정의서 개구부·벽', '개구부 from 이 두 끝 어느 쪽이든 된다. 같은 창이 두 글자(장면 2 O3: 3A 에서 1.9 = 3B 에서 1.9) [C27]', '정규형(결정 요청 1)'],
    ['V6', 'EL-IfcOpeningElement-opening v0.4 §9', '관통 기둥 자리 구멍을 아직 열린 질문으로 둔다. ADR-0033 결정 4 로 joins(파생)로 닫혔다 [C8, C17]', '#79 정의서 v0.6'],
    ['V7', 'ADR-0024 결정 3', '"기준점이 다른 face 로 넘어가면 오류로 알린다" 가 ADR-0031 결정 3 과 다르다. ADR 은 고치지 않으므로 대체 관계 표시가 필요하다 [C4, C6]', 'ADR 색인(사람)'],
    ['V8', '#38 build() 출력', '실 부모·기둥·기준점 좌표를 싣지 않는다. DCEL 저장본만으로 DSL 을 되찾을 수 없다(표 5 장면 1·2) [C26, C28]', '"실어 나르는 칸" 목록(표 1)'],
    ['V9', '여러 스크립트', '같은 이름 tol·h 가 다른 값(기준점 격자 0.05 / 0.1, 비교 1e-6 / 맞춤 1e-3)이고 한 표에 없다 [C22~C25]', '표 4 오차 규약'],
  ],
};

// ---------- 출처·주장 ----------
const gh = (p) => `https://github.com/lvnovrthts/archlang/blob/main/${p}`;
const sources = [
  { id: 'S1', title: 'ADR-0020 엔진은 평면 위상에 DCEL 을 쓰고, 실 경계는 half-edge 로 계산한다 (초안)', url: gh('docs/adr/ADR-0020-dcel-topology-and-space-boundaries.md'), kind: '해설' },
  { id: 'S2', title: 'ADR-0024 실 ID 는 기준점으로 DCEL face 에 붙인다 (초안)', url: gh('docs/adr/ADR-0024-space-id-by-reference-point.md'), kind: '해설' },
  { id: 'S3', title: 'ADR-0026 판 = 질서선 오프셋 + 덧붙이는 영역 − 뚫기 (초안)', url: gh('docs/adr/ADR-0026-slab-offset-add-subtract.md'), kind: '해설' },
  { id: 'S4', title: 'ADR-0031 공간 ID 는 위상이 정하고, 기준점은 그 결과를 저장하는 좌표다 (초안)', url: gh('docs/adr/ADR-0031-space-id-topology-and-ref-point.md'), kind: '해설' },
  { id: 'S5', title: 'ADR-0032 칸 규약: 수직 관통·덧붙이는 영역·GL (초안)', url: gh('docs/adr/ADR-0032-slab-top-rule-gl-fields.md'), kind: '해설' },
  { id: 'S6', title: 'ADR-0033 정의서 v0.5 칸 (초안)', url: gh('docs/adr/ADR-0033-definitions-v05-fields.md'), kind: '해설' },
  { id: 'S7', title: 'ADR-0036 올리기 = DCEL 겹치기와 계보 역할 … (초안)', url: gh('docs/adr/ADR-0036-overlay-condition-requirement-circulation.md'), kind: '해설' },
  { id: 'S8', title: 'ADR-0037 부분 형식 v0 과 바깥 face 쪼개기의 ID·기준점 (초안)', url: gh('docs/adr/ADR-0037-part-form-outer-split.md'), kind: '해설' },
  { id: 'S9', title: '#38 DCEL 위상 모델 보고서와 dcel.mjs, models.json', url: gh('research/reports/2026-12-11-dcel-topology/dcel.mjs'), kind: '해설' },
  { id: 'S10', title: '#40 생성 시험 T2 곡선 벽 실, dcel-arc.mjs·calc.mjs', url: gh('research/reports/2026-12-11-curved-wall-room/dcel-arc.mjs'), kind: '해설' },
  { id: 'S11', title: '#47·#69 DCEL 국소 편집 edits.mjs', url: gh('research/reports/2026-12-16-outer-face-split/edits.mjs'), kind: '해설' },
  { id: 'S12', title: '#51 덧붙이는 영역 칸 v0.5 보고서(data.json)', url: gh('research/reports/2026-12-13-slab-adds-v05/data.json'), kind: '해설' },
  { id: 'S13', title: '#53 위끝 관통 시험 figures.mjs', url: gh('research/reports/2026-12-13-top-penetration-frame/figures.mjs'), kind: '해설' },
  { id: 'S14', title: '정의서 v0.5: EL-IfcSpace-space, EL-IfcSlab-slab, EL-IfcWall-wall', url: gh('research/elements/EL-IfcSpace-space.md'), kind: '해설' },
  { id: 'S15', title: '정의서 v0.4: EL-IfcOpeningElement-opening', url: gh('research/elements/EL-IfcOpeningElement-opening.md'), kind: '해설' },
  { id: 'S16', title: 'CGAL 5.1 Manual, 2D Arrangements', url: 'https://doc.cgal.org/5.1/Arrangement_on_surface_2/index.html', kind: '표준' },
  { id: 'S17', title: 'RhinoCommon API, RhinoMath.ZeroTolerance', url: 'https://developer.rhino3d.com/api/rhinocommon/rhino.rhinomath/zerotolerance', kind: '표준' },
  { id: 'S18', title: 'Rhino FAQ: Tolerances (접속 승인 시간 초과로 열지 못함)', url: 'https://www.rhino3d.com/kb/rhino-faqtolerances/', kind: '해설' },
  { id: 'S19', title: '이 보고서의 왕복 시험 roundtrip.mjs 와 results.json', url: gh('research/reports/2026-12-17-dsl-dcel-contract/roundtrip.mjs'), kind: '해설' },
  { id: 'S20', title: '12-13 계획 회의록', url: gh('meetings/2026-12-13-planning.md'), kind: '해설' },
];
const V = 'research #78';
const C = (id, claim, source, locator, quote, grade, verifier = V) => ({ id, claim, source, locator, quote, grade, verifier });
const claims = [
  C('C1', 'ADR-0020 결정 3 은 DSL 원본에서 벽을 두 꼭짓점 사이의 방향 없는 변으로 적고, 경로 방향에 뜻이 없다고 정한다.', 'S1', '결정 3', '경로 방향에는 뜻이 없고', '원문확인'),
  C('C2', 'ADR-0020 결정 4 는 실 경계를 저장하지 않고 계산하며, 원본에는 벽·가상 경계와 실 ID 만 둔다고 정한다.', 'S1', '결정 4', '실 경계는 저장하지 않고 계산한다', '원문확인'),
  C('C3', 'ADR-0024 결정 1 은 실마다 기준점 하나를 원본에 두고 기준점이 든 face 에 실 ID 를 붙인다.', 'S2', '결정 1', '기준점이 든 face 에 실 ID 가 붙는다', '원문확인'),
  C('C4', 'ADR-0024 결정 3 은 벽을 옮겨 기준점이 다른 face 로 넘어가면 오류로 알린다고 적었다.', 'S2', '결정 3', '오류로 알린다', '원문확인'),
  C('C5', 'ADR-0031 결정 2 는 기준점 규칙을 무게중심 → medial axis(여유 m 0.5) → 가장 깊은 자리 순으로 정했다.', 'S4', '결정 2', 'm = 0.5(제안값)', '원문확인'),
  C('C6', 'ADR-0031 결정 3 은 기준점이 넘어가면 따라간 face 안에 다시 놓고 알리며, 이름은 위상이 정하고 기준점은 저장본에서 이름을 되찾는 좌표라고 정했다.', 'S4', '결정 3', '기준점은 저장본에서 이름을 되찾는 좌표다', '원문확인'),
  C('C7', 'ADR-0026 은 판 = 기본 오프셋 ∪ 덧붙이는 영역 − 뚫기로 정하고 슬래브 holes 를 파생으로 둔다.', 'S3', '결정 3·4', '슬래브 holes 는 파생이다', '원문확인'),
  C('C8', 'ADR-0033 결정 4 는 관통 기둥 자리의 판 구멍을 원본 cuts 가 아니라 파생 칸 joins 로 두고 판 = base ∪ adds − cuts − joins 로 정했다.', 'S6', '결정 4', '판 = base ∪ adds − cuts − joins', '원문확인'),
  C('C9', '#38 dcel.mjs 는 평면화 → half-edge·twin → 각도 정렬로 next → 순환 → face → 기준점으로 실 ID → 인접 → IFC 2차 공간 경계 행 순으로 계산하고, 교점에 X1, X2 … 이름을 만들어 붙인다.', 'S9', '머리 주석, planarize()', '', '원문확인'),
  C('C10', '#38 dcel.mjs 는 기준점이 없는 face 에 "이름 없음", 둘 이상이면 "충돌(…)" 문자열을 실 칸에 넣고, 기준점이 어느 face 에도 없으면 예외를 던진다.', 'S9', 'faces()', '', '원문확인'),
  C('C11', '#40 dcel-arc.mjs 는 두 꼭짓점 변만 받고, nurbs 변과 꼭짓점을 걸친 개구부는 예외로 거절한다.', 'S10', 'planarize, 66·85·101 행', '', '원문확인'),
  C('C12', '#47 국소 편집은 face 가 생기거나 사라지는 지점(after_split_face·after_merge_face)에 알림을 두고 그곳에서 ID 를 준다.', 'S4', '결과', '', '원문확인'),
  C('C13', 'ADR-0036 결정 1 은 부모가 둘 이상인 자식에 주 부모·영역 부모 역할과 겹친 면적을 적는다.', 'S7', '결정 1', '', '원문확인'),
  C('C14', 'ADR-0036 결정 13 은 평균 깊이·통합도 등을 계산값으로 두고 DSL 에 저장하지 않으며, 원본에는 기술자를 쓴 술어만 남긴다고 정했다.', 'S7', '결정 13', 'DSL 에 저장하지 않는다', '원문확인'),
  C('C15', 'ADR-0037 은 구성 기록을 액션 기록 한 줄 + 정의로 다시 만들 수 있는 색인으로 두고, 바깥 face 쪼개기에서 새 face 만 새 ID 를 준다고 정했다.', 'S8', '결정 1·5', '원본은 여전히 DSL 이다', '원문확인'),
  C('C16', '정의서 v0.5 실의 ref_point 칸은 아직 "기준점이 다른 face 로 넘어가면 오류", 기본값 "규칙은 #47" 로 적혀 있다.', 'S14', 'EL-IfcSpace-space §4 ref_point 행', '기준점이 다른 face 로 넘어가면 오류', '원문확인'),
  C('C17', '정의서 v0.4 개구부의 열린 질문은 관통 철골 기둥 자리 구멍을 개구부로 적을지 파생으로 둘지를 아직 묻는다.', 'S15', '§9 열린 질문 첫 줄', '', '원문확인'),
  C('C18', '정의서 v0.5 실은 축 윤곽·경계 목록·안목 윤곽·면적·인접을 파생 칸으로, 부모를 ID 목록 칸으로 둔다.', 'S14', 'EL-IfcSpace-space §4', '', '원문확인'),
  C('C19', '정의서 v0.5 판은 holes 를 빼기 뒤 결과에서 계산하고, 바깥 윤곽에 닿는 빼기는 홈이 되어 바깥 윤곽에 든다고 적는다.', 'S14', 'EL-IfcSlab-slab §4 holes 행', '', '원문확인'),
  C('C20', 'ADR-0033 결정 2 는 경로 없는 세 점 호 벽의 mid 재투영 기본값을 auto 로 두고 mid_rule 칸을 더했다. 정의서 v0.5 벽은 IfcArcIndex 둘째 점이 원본 mid 가 아니라 같은 호의 가운데 점이라고 적는다.', 'S6', '결정 2, EL-IfcWall-wall §1 변경표', '', '원문확인'),
  C('C21', '#53 figures.mjs 는 위끝을 보 → 판 → top_level 순으로 찾고, 관통이면 그 판의 joins 에 기둥 단면을 넣으며 축 2 를 +0.5 옮기면 cuts 원본의 구멍은 제자리에 남는다고 계산했다(K5).', 'S13', 'columnTop(), slab(), K5', '', '원문확인'),
  C('C22', '#38 dcel.mjs 의 맞춤 허용 오차는 model.tol = 0.001 m 이고, 출력 좌표는 1 mm 로 반올림하며, 유계 face 판정 넓이 문턱은 tol² 이다.', 'S9', 'planarize(), faces(), r3', '', '원문확인'),
  C('C23', '#51 은 곡선의 면적을 곡선에서 바로 적분하고, DCEL·도면용 폴리라인에 ε 0.005 m 를 제안했다. 맞춤 허용 오차(1 mm)보다 다섯 배 커서 이웃 꼭짓점이 붙지 않는다는 이유다.', 'S12', '요약, 본문 표 2 뒤 문단', 'ε 0.005 m', '원문확인'),
  C('C24', '#38 samePolygon 과 #47 compare 는 비교 허용 오차 1e-6 을 쓴다.', 'S9', 'samePolygon()', '', '원문확인'),
  C('C25', '기준점 규칙의 격자 h 는 #49 overlay.mjs 에서 0.1, #47 edits.mjs innerPoint 에서 0.05 이고, 정의서의 축 읽기 띠 ±0.3 m 는 추정값으로 적혀 있다.', 'S11', 'refPoint(), innerPoint(), EL-X-axis §역설계', '', '원문확인'),
  C('C26', '왕복 시험 장면 1 에서 DCEL 저장본으로 다시 읽은 DSL 은 벽·가상 경계·실 ID·이름이 같고, 실 부모(S0)가 빠지며, 규칙으로 다시 놓은 기준점이 (3, 2)·(8, 2) 에서 (3, 3)·(8, 3) 으로 바뀐다(같은 face).', 'S19', 'results.json E3c', '', '원문확인', 'roundtrip.mjs'),
  C('C27', '왕복 시험 장면 2 에서 다시 읽은 벽 path 는 T 꼭짓점을 끼워 W1~W4 가 글자로 다르고, O3 의 from 이 3B 에서 3A 로 바뀌지만, 정규형으로는 모두 같다. 기둥 넷은 DCEL 에 없어 빠진다.', 'S19', 'results.json E2', '', '원문확인', 'roundtrip.mjs'),
  C('C28', '기하만 읽으면(읽기 B) 장면 1 의 가상 경계가 보이지 않아 거실·주방이 face 하나로 읽히고, 실 ID·이름·부모가 모두 새로 매겨진다.', 'S19', 'results.json E3c 읽기 B', '', '원문확인', 'roundtrip.mjs'),
  C('C29', '변 목록 순서만 바꾼 두 DSL 은 face·면적·인접이 같지만 교점 (6, 2) 의 이름이 X1 과 X2 로 갈린다.', 'S19', 'results.json X', '', '원문확인', 'roundtrip.mjs'),
  C('C30', '#40 장면의 꼭짓점 여섯은 DCEL 에 xy 로만 남지만 경로 P1 에 투영하면 {s, d} 가 1 mm 안에서 모두 돌아오고, 경로 위 원호 벽의 mid 는 왕복 뒤에도 같다.', 'S19', 'results.json T2.back, T2.arcs', '', '원문확인', 'roundtrip.mjs'),
  C('C31', `mid 입력 곡선 벽이라고 가정하면, 원본 mid(1/4 점)와 다시 읽은 mid(가운데 점)는 지금 같은 호를 그리지만 동쪽 끝을 1.0 옮긴 뒤 mid 고정으로 다시 그리면 반지름이 ${R.T2.midRule.origR} 와 ${R.T2.midRule.backR} 로 갈린다.`, 'S19', 'results.json T2.midRule', '', '원문확인', 'roundtrip.mjs'),
  C('C32', `#53 판(d 1.0)을 링만 보고 다시 읽으면 관통 구멍 넷이 cuts 넷으로 읽히고, 축 2 를 +0.5 옮기면 구멍과 기둥 단면이 ${R.F53.d1.afterMove.cutsClash} m² 어긋난다. joins 로 알아보면 0 이다.`, 'S19', 'results.json F53.d1', '', '원문확인', 'roundtrip.mjs'),
  C('C33', `같은 판을 d 0 으로 두면 관통 기둥이 홈 넷이 되어, 링만 읽은 바깥 윤곽은 ${R.F53.d0.readB.outlineVerts} 각형이고 base 오프셋 d 는 홈을 joins 로 알아본 뒤에야 되찾는다.`, 'S19', 'results.json F53.d0', '', '원문확인', 'roundtrip.mjs'),
  C('C34', 'CGAL 2D Arrangements 의 DCEL 은 꼭짓점·half-edge·face 세 묶음을 담고, 유계 face 는 바깥 경계 순환(outer CCB)과 구멍(inner CCB), 외딴 꼭짓점을 가지며, 유계 곡선의 배치에는 바깥 경계 없는 무한 face 가 하나 있다.', 'S16', 'Introduction, Traversing the Arrangement', '', '원문확인'),
  C('C35', 'CGAL 은 선분 배치의 기본 커널에서 끝점 좌표를 정확한 유리수로 표현하고, 관찰자(observer)가 구조 변경 직전·직후 알림(before_split_face, after_split_face 등)을 받으며, 겹치기(overlay) 결과 face 의 데이터를 두 입력 face 의 데이터에서 계산하는 함수를 받는다.', 'S16', 'Traits Classes for Line Segments; The Notification Mechanism; Overlaying Arrangements', 'just before a structural change occurs', '원문확인'),
  C('C36', 'RhinoCommon 의 ZeroTolerance 는 2⁻³² 이고 모델 공간 좌표 비교에 쓰는 절대 0 허용 오차이며 openNURBS ON_ZERO_TOLERANCE 와 같다.', 'S17', 'RhinoMath.ZeroTolerance 설명', '', '원문확인'),
  C('C37', 'Rhino 문서의 절대 허용 오차는 문서마다 저장되고 기본값이 0.001 단위이며, 곡선·교차 계산이 이 값 안에서 근사한다.', 'S18', '접속 불가, 기억', '', '추정', ''),
  C('C38', '#78 카드는 12-13 계획 회의 끝에 책임자가 "dsl과 dcel 사이에서 발생하는 변환에 있어서도 계약을 세심하게" 짜자고 제기해 만들어졌다.', 'S20', '논의 5', '계약을 세심하게 잘 짜야 할 것 같은', '원문확인'),
];

// ---------- 본문 ----------
const data = {
  id: 'R-2026-12-17-dsl-dcel-contract',
  title: 'DSL↔DCEL 변환 계약 v0: 원본·파생, 계산 순서, 왕복 시험, 실패 상태와 오차',
  date: '2026-12-17',
  dept: 'research',
  issue: 78,
  summary: [
    '흩어진 조항(ADR-0020·0024·0026·0031·0033·0036·0037)을 원본/파생 표 23행, 계산 순서 12단계, 실패 상태 4갈래(오류·보류·알림·미지원), 오차 규약 7줄로 모았다.',
    '왕복 시험 5장면: DCEL 저장본에서 다시 읽으면 기하·ID 는 정규형으로 같지만 실 부모·기둥·기준점 좌표가 빠진다(DCEL 밖 칸). 기하만 읽으면 가상 경계·관통 구멍(joins)이 사라지거나 cuts 로 굳는다.',
    '결정성: 변 순서만 바꾼 같은 DSL 이 교점 이름 X1/X2 를 바꿔 낸다. 입력 mid 곡선 벽은 왕복 뒤 다음 편집에서 반지름 0.707 m 가 갈린다.',
    '계약 위반 9건(정의서 실 기준점 "오류", 개구부 joins 열린 질문, 예외 하나로 뭉친 실패 등). 결정 요청 4건, 가장 중요한 것은 "왕복은 정규형까지 보장"(추천 A).',
  ],
  abstract: `12-13 계획 회의에서 책임자는 DSL 과 DCEL 사이 변환의 계약을 세심하게 짜자고 했다 [C38]. 이 보고서는 지금까지 ADR 여섯과 정의서 v0.5, 시험 스크립트 넷에 흩어진 조항을 한 계약으로 모으고, 지난 시험 장면 다섯을 DSL → DCEL → DSL 로 돌려 그 계약이 지켜지는지 보았다. 원본은 벽·개구부·기준점·판의 세 연산·기둥처럼 사람이 쓰는 칸이고, 실 경계·윤곽·인접·관통 구멍·판 링은 열두 단계의 계산이 만든다. 왕복 시험에서 DCEL 저장본으로 다시 읽은 DSL 은 '정규형'(벽 path 는 끝과 꺾인 점만, 개구부는 정해진 끝에서, 기준점은 같은 face 면 같음)으로는 원래와 같았지만, 실 부모·기둥·기준점 좌표는 DCEL 이 계산하지 못해 원본에서 실어 날라야 했다. 기하만 보는 역설계에서는 가상 경계와 관통 구멍이 사라지거나 다른 원본으로 굳었다. 같은 DSL 이 교점 이름을 다르게 내는 결정성 위반도 하나 찾았다. 실패는 오류·보류·알림·미지원 넷으로 가르고, 위상은 맞춤 허용 오차 1 mm 하나로만 정하자고 제안한다. 모두 제안이고, 스키마는 바꾸지 않았다.`,
  questions: [
    'DSL 의 칸마다 원본인가 파생인가, 파생이면 어떤 계산이 어떤 순서로 만드나(결정성: 같은 DSL → 같은 DCEL).',
    'DCEL 에서 DSL 로 다시 읽으면(역설계) 같은 DSL 이 나오나. 어디서 정보가 빠지나.',
    '실패 상태(보류·경고·오류)를 나누는 기준과, 오차·곡선 근사를 어디서 하고 무엇을 정확히 지키나.',
  ],
  sections: [
    { title: '왜 계약인가: 조항이 카드마다 흩어져 있다', body: [
      '지금 DSL 과 DCEL 의 관계는 한 문서가 아니라 여러 결정의 조각으로 정해져 있다. ADR-0020 은 실 경계를 저장하지 않고 계산한다고 했고 [C2], ADR-0024 는 기준점이 든 face 에 실 ID 를 붙인다고 했으며 [C3], ADR-0033 은 관통 기둥 자리 구멍을 파생 칸 joins 로 두었다 [C8]. 실패는 #51 의 "받침이 사라지면 보류 + 경고" 와 ADR-0031 의 "기준점이 넘어가면 다시 놓고 알림" 처럼 카드마다 따로 생겼다 [C6, C23].',
      '**변환 계약**, 곧 DSL 을 DCEL 로 바꾸고 다시 DSL 로 읽을 때 무엇을 보장하고 무엇을 보장하지 않는지 적은 약속이 이 조각들을 묶는다. 계약에는 네 조항이 든다: 칸마다 원본인지 파생인지(다음 절), 파생을 만드는 계산 순서(셋째 절), 왕복 시험으로 확인한 보장의 범위(넷째 절), 실패와 오차의 규약(다섯째 절). 끝에 지금 정의서와 스크립트가 이 계약과 어긋나는 곳을 모았다(마지막 절).',
      '비교할 기준으로 CGAL 의 배치(arrangement) 패키지를 함께 읽었다. CGAL 의 DCEL 은 꼭짓점·half-edge·face 세 묶음이고, face 는 바깥 경계 순환과 구멍 순환을 가지며, 무한 face 가 하나 있다 [C34]. 이것은 우리 #38 dcel.mjs 의 구조와 같다 [C9]. CGAL 은 구조가 바뀌기 직전과 직후에 관찰자에게 알림을 보내고 [C35], 우리 #47 국소 편집도 face 가 생기거나 사라지는 지점에 알림과 ID 부여를 둔다 [C12]. 우리 말로 바꾸면 계약의 뼈대는 이미 표준적인 꼴이고, 빠진 것은 "어느 칸이 원본인가" 라는 건축 쪽 약속이다.',
    ] },
    { title: '원본과 파생: 사람이 쓰는 칸과 계산이 만드는 칸', body: [
      '원칙은 하나다. 같은 사실은 한 곳에만 원본으로 적고, 나머지는 계산한다. 그래서 실 경계·윤곽·인접은 파생이고 [C2], 판의 holes 와 관통 구멍도 파생이다 [C7, C8]. 표 1 은 지금 결정된 칸을 모두 이 기준으로 적은 것이다.',
      { table: SRC_TABLE },
      '확인 방법이 지목한 세 줄을 풀어 쓴다. **관통 구멍**(판 joins)은 파생이다. 원본은 기둥 위치 하나이고, 위끝 판정(8단계)이 이 판을 관통한다고 돌려준 기둥의 단면을 9단계에서 뺀다 [C8, C21]. **실 경계**도 파생이다. 벽·가상 경계가 원본이고, half-edge 가 곧 IFC 2차 공간 경계다 [C2].',
      '**기준점**은 세 줄 가운데 가장 미묘하다. ADR-0031 은 이름을 위상이 정하고 기준점은 저장본에서 이름을 되찾는 좌표라고 했다 [C6]. 우리 말로 바꾸면 기준점은 원본이지만 값 하나가 아니라 "같은 face 안의 아무 점" 이라는 동치류다. 그래서 왕복에서는 좌표가 아니라 같은 face 인지를 본다. 다만 규칙(D-027)으로 늘 다시 계산하면 사용자가 놓은 자리가 바뀌므로(왕복 시험 절, 그림 2), 계약은 기준점 좌표를 DCEL 이 실어 날라야 한다고 적는다.',
      '표 1 에는 DCEL 이 계산하지 못하는 원본, 곧 **실어 나르는 칸**이 있다. 실 이름·용도·부모, 기둥, 기준점 좌표다. 실 부모는 편집 사건이 쓰는 기록이라 face 모양에서 나오지 않는다 [C13, C15, C18]. 기술자는 반대로 계산만 하고 저장하지 않는다 [C14].',
    ] },
    { title: '계산 순서와 결정성', body: [
      '파생 칸은 정해진 순서로 계산해야 같은 DSL 이 늘 같은 DCEL 을 낸다. 그림 1 과 표 2 는 #38·#40·#47·#53 스크립트가 실제로 밟는 순서를 열두 단계로 모은 것이다 [F1]. 질서를 먼저 풀어 좌표를 얻고, 평면화와 face 짜기로 위상을 정한 뒤, 실 라벨과 판 링을 얹는다 [C9, C21].',
      { figure: 'F1' },
      { table: ORDER_TABLE },
      '순서에서 두 자리가 중요하다. 위끝 판정(8)은 판 링(9)보다 먼저 와야 한다. joins 가 판 빼기의 입력이기 때문이다 [C8]. 그리고 판 링은 빼기를 한꺼번에 해야 한다. cuts 와 joins 를 어느 순서로 빼도 같은 링이 나와야 하고, 홈인지 구멍인지는 다 뺀 뒤에 판정한다 [C19].',
      '**결정성**, 곧 같은 DSL 이 같은 결과를 낸다는 성질은 목록 순서에서 깨진다. 변 목록은 순서에 뜻이 없는데, #38 dcel.mjs 는 교점 이름을 변을 훑는 순서대로 X1, X2 로 붙인다 [C9]. 순서만 바꾼 두 DSL 은 face·면적·인접은 같지만 교점 (6, 2) 의 이름이 X1 과 X2 로 갈렸다(그림 3) [F3, C29]. 지금은 교점 이름이 DSL 로 돌아가지 않아 겉으로 드러나지 않지만, 국소 편집이 교점을 참조하거나(D-061 의 교점 ref) 저장본에 남기면 같은 설계가 다른 글자가 된다. 그래서 생성 꼭짓점의 이름을 두 요소 ID 로 짓자고 제안한다(결정 요청 3).',
      { figure: 'F3' },
    ] },
    { title: '왕복 시험: 다시 읽으면 무엇이 빠지나', body: [
      '지난 시험 장면 다섯을 DSL → DCEL → DSL 로 돌렸다. 장면 1 은 #38 세 자리 (다)(매달린 벽, 혼자 선 벽, 가상 경계, 부모), 장면 2 는 #32 엇갈린 칸막이에 같은 벽·같은 창을 다른 글자로 적은 판, 장면 3 은 교차 칸막이, 장면 4 는 #40 곡선 벽 실, 장면 5 는 #53 철골 라멘 한 칸의 판이다. 다시 읽기는 둘로 했다. 읽기 A 는 DCEL 저장본(좌표·이름, 변 조각의 요소 ID, 개구부 구간, face 의 실 ID)만 쓰고, 읽기 B 는 도면처럼 이름 없는 기하만 쓴다.',
      '결과를 두 층으로 판정했다. 글자 그대로 같은가, 그리고 **정규형**, 곧 같은 설계를 한 가지 글자로 적는 규칙(벽 path 는 끝과 꺾인 꼭짓점만, 개구부 from 은 정규 path 의 첫 꼭짓점, 기준점은 같은 face 면 같음, 생성 꼭짓점은 뺌)으로 바꾼 뒤 같은가. 표 5 가 결과다.',
      { table: RT_TABLE },
      '읽기 A 의 기하와 ID 는 정규형으로 모두 같았다. 다만 글자로는 달랐다. 장면 2 의 외벽 넷은 다시 읽으면 T 꼭짓점을 끼운 path 가 되고, 반대 끝에서 잰 창 O3 는 다른 끝에서 잰 값으로 돌아왔다 [C27]. 우리 해석으로는 이것이 오류가 아니라 정규형이 필요하다는 신호다. 같은 벽을 두 글자로 쓸 수 있는 한 "글자 그대로 왕복" 은 보장할 수 없다.',
      '읽기 A 에서 정말로 빠진 것은 DCEL 밖의 원본이다. 장면 1 의 실 부모 S0 와 장면 2 의 기둥 넷은 DCEL 저장본에 없어 사라졌다 [C26, C27]. 기준점은 규칙으로 다시 놓으면 S1 이 (3, 2) 에서 (3, 3) 으로 옮겨 갔다. 같은 face 라 ID 는 지켰지만 사용자가 놓은 자리는 잃었다(그림 2) [F2, C26].',
      { figure: 'F2' },
      '읽기 B, 곧 도면에서 DSL 을 되찾는 역설계는 훨씬 많이 잃는다. 가상 경계는 도면에 그려지지 않으므로 장면 1 의 거실과 주방이 face 하나로 읽혔고, 실 ID·이름·부모는 모두 새로 매겨졌다 [C28]. 이것은 계약이 지킬 수 있는 일이 아니라 역설계 단서(정의서의 역설계 칸)가 채울 일이다.',
      '곡선에서는 지금의 기하가 아니라 다음 편집이 흔들린다. 장면 4 의 꼭짓점 여섯은 DCEL 에 xy 로만 남지만 경로 P1 을 알면 {s, d} 가 모두 돌아왔고, 경로 위 벽의 mid 도 같았다 [C30]. 그러나 경로 없는 곡선 벽처럼 mid 가 입력이라면, DCEL 과 IFC 는 호만 실어 나르므로 다시 읽은 mid 는 호 가운데 점이 된다 [C20]. 지금은 같은 호지만, 한 끝을 1.0 옮기고 mid 고정으로 다시 그리면 반지름이 0.7 m 넘게 갈렸다(그림 4) [F4, C31]. 그래서 입력 mid 도 실어 나르는 칸이다.',
      { figure: 'F4' },
      '관통 구멍은 원본이 둘로 굳는 자리다. 장면 5 의 판 링만 보고 다시 읽으면 joins 구멍 넷이 슬래브 숙주 개구부(cuts)로 읽혔다. 그 뒤 축 2 를 옮기면 기둥은 따라가고 구멍은 제자리에 남아 어긋났다(그림 5) [F5, C32]. 판 끝을 0점에 두면 같은 기둥이 홈이 되어, 바깥 윤곽이 12각형으로 읽히고 base 오프셋 d 를 잃었다 [C33]. "관통 판정이 참인 기둥 단면과 같은 구멍·홈은 joins" 라는 알아보기 규칙을 두면 둘 다 원본 하나로 돌아왔다.',
      { figure: 'F5' },
    ] },
    { title: '실패 상태와 오차 규약', body: [
      '지금 실패는 네 가지가 섞여 있다. 원본이 모순인 경우(숙주 없는 개구부), 기댄 대상이 사라진 경우(받침 없는 덧붙이기), 계산은 했지만 자동으로 고친 경우(기준점 다시 놓기), 엔진이 아직 못 하는 경우(호–호 교점)다. #38·#40 스크립트는 첫째와 넷째를 같은 예외로 던지고, 기준점 없는 face 는 조용히 "이름 없음" 으로 둔다 [C10, C11]. 표 3 은 이 넷을 두 질문으로 가른다. 원본이 스스로 일관한가, 그리고 파생을 계산했는가.',
      { table: FAIL_TABLE },
      '**보류**와 **미지원**을 오류와 떼어 두는 까닭은 원본을 지키기 위해서다. 둘 다 원본은 옳으므로 저장과 편집을 막지 않고 그 요소의 파생만 비운다. #51 이 받침 삭제 때 오류(지우기를 막음)를 버리고 보류를 고른 것과 같은 판단이다 [C23]. 오류는 같은 원본이 두 뜻을 갖거나 아무 뜻도 없을 때만 쓴다.',
      '오차는 위상을 정하는 값을 하나로 좁히는 것이 핵심이다. 지금 저장소에는 1e-6, 1 mm, 5 mm, 0.05~0.5 m 가 서로 다른 이름 없이 흩어져 있다(그림 6) [F6, C22~C25]. 이 가운데 위상(점이 같은가, 점이 변 위인가, 교점이 있는가)을 정하는 것은 맞춤 허용 오차 1 mm 하나여야 하고, 맞춤은 원본 좌표에만 한다. 곡선 근사 ε 5 mm 는 도면과 medial axis 계산에만 쓰고 면적은 곡선에서 적분한다 [C23].',
      { figure: 'F6' },
      { table: TOL_TABLE },
      '비교하면 CGAL 은 선분 배치의 기본 커널에서 좌표를 정확한 유리수로 계산해 허용 오차 자체를 피한다 [C35]. Rhino 는 좌표 비교용 0 허용(2⁻³²)과 문서마다의 절대 허용 오차를 따로 둔다 [C36, C37]. 우리 해석으로는 0단계 시험에는 Rhino 식(문서 허용 오차 하나 + 원본 좌표 맞춤)이 맞고, 엔진 단계에서 정확 계산으로 갈지는 그때 정할 일이다. Rhino 허용 오차 문서는 이번에 열지 못해 기본값은 추정으로 남겼다.',
    ] },
    { title: '계약 위반 목록', body: [
      '이 계약(제안)과 이미 정한 ADR 에 비추어, 지금 정의서와 스크립트가 어긋나는 곳이 아홉이다. 정의서 둘은 결정이 칸에 아직 옮겨지지 않은 경우이고 [C16, C17], 스크립트는 결정성·실패 구분·정규형이 없는 경우다 [C10, C11, C29].',
      { table: VIOL_TABLE },
      'V1·V6 은 정의서 개정(#79)이 바로 고칠 수 있다. V2~V5·V8·V9 는 엔진 계약이고 결정 요청 1~4 로 올렸다. V7 은 ADR 을 고치지 않고 대체 관계만 표시하면 된다.',
    ] },
  ],
  conclusion: [
    '첫째, 왕복은 글자가 아니라 정규형까지만 보장할 수 있다. 같은 벽과 같은 창을 두 글자로 쓸 수 있는 한 글자 그대로의 왕복은 없다(장면 2). 그래서 우리에게는 정규형 규칙 넷(벽 path, 개구부 from, 기준점 동치, 생성 꼭짓점 뺌)이 DSL 문법의 일부로 필요하다(결정 요청 1).',
    '둘째, DCEL 은 DSL 의 저장본이 아니라 파생 색인이다. 실 부모, 기둥, 기준점 좌표, 입력 mid 처럼 DCEL 이 계산하지 못하는 원본은 실어 날라야 하고, 실어 나르지 않으면 지금 기하는 같아도 다음 편집이 달라진다(장면 1·4). 그래서 엔진은 DCEL 에서 DSL 을 다시 쓰는 대신 원본을 그대로 두고 파생만 다시 계산해야 한다.',
    '셋째, 실패는 오류·보류·알림·미지원 넷으로 가르고, 위상은 1 mm 하나로만 정한다. 이 구분은 원본을 지키는 쪽으로 기운다. 원본이 옳으면 저장을 막지 않는다.',
    '남은 일: 정규형과 왕복 시험을 npm test 에 넣어 정의서 개정마다 돌리는 것, 도면에서 가상 경계·관통 구멍·경로 좌표를 되찾는 역설계 단서를 정하는 것, 그리고 원호 겹치기와 nurbs 변이 들어올 때 오차 규약을 다시 보는 것이다.',
  ],
  method: '카드 #78 본문, 12-13·12-14·12-15·12-16 회의록, ADR-0020·0024·0026·0031·0032·0033·0036·0037, 정의서 v0.4~0.5(실·판·벽·개구부·기둥), #38 dcel.mjs·models.json, #40 dcel-arc.mjs·calc.mjs, #47·#69 edits.mjs, #49 overlay.mjs, #51 data.json, #53 figures.mjs 를 읽었다. 왕복 시험은 roundtrip.mjs 가 앞 카드 스크립트를 고치지 않고 가져와 다섯 장면을 돌렸다(장면 2·3 은 #32·#38 장면을 글자만 바꾸거나 칸막이를 더한 판, 장면 5 는 #53 치수를 옮긴 사각형 계산). CGAL 5.1 2D Arrangements 설명서와 RhinoCommon ZeroTolerance 쪽은 웹에서 직접 열었다. Rhino 허용 오차 FAQ 는 접속 승인 시간 초과로 열지 못했다.',
  sources,
  claims,
  limitations: [
    '왕복 시험의 읽기 A 는 #38 dcel.mjs 의 build() 출력이 저장본이라고 가정했다. 실제 엔진 저장본이 원본을 함께 싣는다면 빠지는 칸은 줄어든다.',
    '읽기 B(기하만)는 최대 직선 잇기만 한다. 두께가 다른 벽의 이음, 원호의 기하만 읽기, 문짝 기호 알아보기는 하지 않았다.',
    '장면 4 의 mid 시험은 경로 위 벽을 경로 없는 곡선 벽으로 가정해 돌렸다. 실제 #40 벽은 mid 가 파생이라 왕복에서 같았다.',
    '장면 5 는 사각형 판의 해석 계산이고 DCEL 링 연산은 쓰지 않았다(#53 과 같은 수준). 판 링과 실 DCEL 의 관계(같은 평면인가)는 다루지 않았다.',
    'CGAL 설명서는 긴 한 쪽을 나눠 읽었고, 관찰자·겹치기 부분은 요약 도구가 보여 준 문장으로 확인했다. Rhino 허용 오차 FAQ 는 접속 불가.',
    '부분 구성 기록(ADR-0037)과 요구 그래프 대응 키(#82)는 표 1 에 줄만 두고 왕복 시험은 하지 않았다.',
  ],
  next: [
    '정규형 v0 를 정의서 문법으로 적고, 왕복 시험 다섯 장면을 npm test 에 넣어 정의서 개정마다 돌릴 수 있나.',
    '도면(기하만)에서 가상 경계, 관통 구멍(joins), 경로 좌표, 입력 mid 를 되찾는 역설계 단서는 무엇인가.',
    '판 링과 실 DCEL 은 같은 평면 배치에 들어가나, 따로인가(겹치기로 묶을 때의 순서).',
  ],
  figures: [f1(), f2(), f3(), f4(), f5(), f6()],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', data.figures.length, 'figures', data.claims.length, 'claims');
