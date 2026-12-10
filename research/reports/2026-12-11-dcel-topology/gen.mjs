#!/usr/bin/env node
// #38 보고서 생성: models.json → dcel.mjs 계산 → dcel.json(결과) + data.json 의 도판·계산표. 본문 글은 article.json.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, samePolygon, OUT } from './dcel.mjs';
import { truthAdjacency, onShared, adjacency as adj32 } from '../2026-12-10-boundary-face-segment/adjacency.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const rd = (p) => JSON.parse(readFileSync(join(DIR, p), 'utf8'));
const models = rd('models.json').models;
const M = Object.fromEntries(models.map((m) => [m.id, m]));
const R = Object.fromEntries(models.map((m) => [m.id, build(m)]));
const r2 = (x) => Math.round(x * 100) / 100;
const fmt = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(r2(x)));

// ---------- 기하 정답과 대조 ----------
function check(id) {
  const m = M[id], r = R[id], V = r.vertices;
  const truth = truthAdjacency(m.truth);
  const facesOk = m.truth.map((t) => {
    const f = r.faces.find((x) => x.space === t.id);
    return { space: t.id, face: f?.id ?? null, ok: Boolean(f && samePolygon(f.outer.map((v) => V[v]), t.outline)) };
  });
  const key = (a, b) => `${a}|${b}`;
  const T = new Map(truth.map((t) => [key(t.a, t.b), t]));
  const pairs = r.adjacency.map((e) => {
    const t = T.get(key(e.a, e.b));
    const segOk = t && e.edges.every((pid) => { const p = r.edges.find((x) => x.id === pid); return onShared([V[p.a], V[p.b]], t.segs); });
    return { a: e.a, b: e.b, via: e.via, passable: e.passable, through: e.through, visible: e.visible, ok: Boolean(segOk) };
  });
  const missing = truth.filter((t) => !r.adjacency.some((e) => e.a === t.a && e.b === t.b)).map((t) => `${t.a}–${t.b}`);
  return { facesOk, pairs, missing, ok: facesOk.every((f) => f.ok) && pairs.every((p) => p.ok) && !missing.length };
}
const checks = Object.fromEntries(models.map((m) => [m.id, check(m.id)]));

// 계보(ADR-0012): 앞 상태의 face 가 뒤 상태에서 몇 개가 되었나
function lineage(a, b) {
  const ra = R[a], rb = R[b];
  const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
  return ra.faces.filter((f) => f.outer).map((f) => {
    const poly = f.outer.map((v) => ra.vertices[v]);
    const kids = M[b].spaces.filter((s) => inPoly(s.at, poly)).map((s) => s.id);
    const same = kids.length === 1 && samePolygon(poly, rb.faces.find((x) => x.space === kids[0]).outer.map((v) => rb.vertices[v]));
    return { from: f.space, to: kids, rule: same ? '바깥 경계 같음 → ID 유지' : `쪼개짐 → 새 ID ${kids.join('·')}, 부모 ${f.space}` };
  });
}
const lin = [lineage('E3a', 'E3b'), lineage('E3b', 'E3c')];

// #32 면 단위·구간 단위 결과(엇갈린 칸막이 변형)
const variant = JSON.parse(readFileSync(join(DIR, '../2026-12-10-boundary-face-segment/variant-segment.json'), 'utf8'));
const fills = { O2: { id: 'D2', kind: 'door' } };
const v32face = adj32(variant.rows, 'face', { fills });
const v32seg = adj32(variant.rows, 'segment', { fills });

writeFileSync(join(DIR, 'dcel.json'), JSON.stringify({ id: 'DCEL-2026-12-11-results', updated: '2026-12-11', issue: 38, note: 'gen.mjs 가 dcel.mjs 로 계산한 결과. checks 는 기하 정답(축 윤곽, #32 truthAdjacency)과의 대조, lineage 는 세 자리 예제의 ID 계보.', results: R, checks, lineage: lin }, null, 1) + '\n');

// ---------- 그리기 도구 ----------
const OX = 1.3, OY = 1.2;
const T = ([x, y], ox = OX, oy = OY) => [r2(x + ox), r2(y + oy)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1])), left = (u) => [-u[1], u[0]];
function rect(A, B, h) { const u = unit(sub(B, A)), n = mul(left(u), h); return [add(A, n), add(B, n), sub(B, n), sub(A, n)]; }

function walls(id, o = {}) {
  const m = M[id], r = R[id], V = r.vertices, S = [];
  const ox = o.ox ?? OX, oy = o.oy ?? OY;
  const tr = (p) => T(p, ox, oy);
  for (const e of m.edges) {
    const A = V[e.path[0]], B = V[e.path[e.path.length - 1]], u = unit(sub(B, A));
    const at = (s) => add(A, mul(u, s));
    const L = Math.hypot(...sub(B, A));
    if (e.kind === 'virtual') { S.push({ kind: 'polyline', points: [tr(A), tr(B)], role: o.accentVirtual ? 'accent' : 'note' }); continue; }
    const ops = r.edges.filter((p) => p.elem === e.id).flatMap((p) => p.openings).sort((a, b) => a.s[0] - b.s[0]);
    let t = 0;
    const h = (e.thickness ?? 0.2) / 2;
    const ext = 0; // 축 교점까지만 그린다(접합 정리는 그리지 않음)
    for (const op of ops) { if (op.s[0] - t > 1e-6) S.push({ kind: 'polygon', points: rect(at(t - ext), at(op.s[0]), h).map(tr), role: o.accent?.includes(e.id) ? 'zone' : 'cut' }); t = op.s[1]; }
    if (L - t > 1e-6) S.push({ kind: 'polygon', points: rect(at(t), at(L), h).map(tr), role: o.accent?.includes(e.id) ? 'zone' : 'cut' });
    for (const op of ops) S.push({ kind: 'polyline', points: [tr(at(op.s[0])), tr(at(op.s[1]))], role: 'opening' });
  }
  for (const c of m.columns ?? []) { const [x, y] = V[c.at], k = c.half; S.push({ kind: 'polygon', points: [[x - k, y - k], [x + k, y - k], [x + k, y + k], [x - k, y + k]].map(tr), role: 'cut' }); }
  return S;
}
function facesShapes(id, { role = 'space', labels = true, ox = OX, oy = OY, only } = {}) {
  const r = R[id], V = r.vertices;
  return r.faces.filter((f) => f.outer && (!only || only.includes(f.space))).map((f) => {
    const s = M[id].spaces.find((x) => x.id === f.space);
    return { kind: 'polygon', points: f.outer.map((v) => T(V[v], ox, oy)), role, ...(labels ? { label: f.space + (s?.name ? ` ${s.name}` : ''), labelAt: T(s.at, ox, oy) } : {}) };
  });
}
function halfArrows(id, { inset = 0.32, trim = 0.55, ox = OX, oy = OY, role = 'note', filter } = {}) {
  const r = R[id], V = r.vertices, S = [];
  for (const h of r.halfedges) {
    if (filter && !filter(h)) continue;
    const A = V[h.origin], B = V[h.dest], u = unit(sub(B, A)), n = mul(left(u), inset), L = Math.hypot(...sub(B, A));
    const tt = Math.min(trim, L / 4);
    S.push({ kind: 'arrow', points: [T(add(add(A, mul(u, tt)), n), ox, oy), T(add(sub(B, mul(u, tt)), n), ox, oy)], role });
  }
  return S;
}
function vertexDots(id, { names, ox = OX, oy = OY } = {}) {
  const V = R[id].vertices;
  return Object.entries(V).filter(([k]) => !names || names.includes(k)).map(([k, p]) => ({ kind: 'dot', at: T(p, ox, oy), text: k }));
}
function graph(id, pairs, { ox = OX, oy = OY, out = [5, -0.9], wrong = [], at = {} } = {}) {
  const m = M[id], S = [];
  const pos = Object.fromEntries(m.spaces.map((s) => [s.id, at[s.id] || s.at]));
  pos[OUT] = out;
  for (const e of pairs) {
    const isWrong = wrong.includes(`${e.a}|${e.b}`);
    S.push({ kind: 'polyline', points: [T(pos[e.a], ox, oy), T(pos[e.b], ox, oy)], role: isWrong ? 'accent' : 'beyond' });
    const mid = mul(add(pos[e.a], pos[e.b]), 0.5);
    const tag = e.passable ? `통행 ${e.door || e.through}` : e.visible || e.win ? `보임 ${e.visible || e.win}` : isWrong ? '잘못' : '';
    if (tag) S.push({ kind: 'text', at: T(add(mid, [0.35, 0.4]), ox, oy), text: tag, size: 's', role: isWrong ? 'accent' : undefined });
  }
  for (const [k, p] of Object.entries(pos)) if (k !== OUT || pairs.some((e) => e.b === OUT)) S.push({ kind: 'dot', at: T(p, ox, oy), text: k });
  return S;
}
const axisBubbles = (xs, ys, w, h) => [
  ...xs.map(([tag, x]) => ({ kind: 'polyline', points: [T([x, -0.7]), T([x, h + 0.5])], role: 'axis' })),
  ...ys.map(([tag, y]) => ({ kind: 'polyline', points: [T([-0.8, y]), T([w + 0.7, y])], role: 'axis' })),
];

// ---------- 도판 ----------
const W = 12.6, H = 7.4;
const E1axes = axisBubbles([['1', 0], ['2', 6], ['3', 10]], [['A', 0], ['B', 5]], 10, 5);
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: '그림 1. #29 두 실 평면(E1)을 DCEL 로 만든 결과. (a) 원본: 꼭짓점 여섯(축 교점), 방향 없는 벽 다섯, 개구부 셋(숙주와 잰 꼭짓점), 실 ID 와 기준점(점)만 있다. 실 윤곽은 없다. (b) 계산: 벽 W1·W3 이 T 접합 2A·2B 에서 나뉘어 변 일곱, half-edge 열넷이 된다. 화살표 하나가 half-edge 하나이고, 화살표의 왼쪽이 그 half-edge 의 face 다. 반시계로 도는 순환 둘이 유계 face F1·F2, 시계로 도는 바깥 순환이 바깥 face F0(외부)다. 기준점이 든 face 에 실 ID 가 붙는다. (c) 확인 방법 1: 계산한 face(파란 영역)가 #29 plan.json 의 축 윤곽 S1·S2(ADR-0016)와 꼭짓점까지 같다. 근거 C1~C3, C9, C19, C20. 결과는 dcel.json 의 E1.',
  panels: [
    { title: '원본: 꼭짓점·벽·실 ID', width: W, height: H, shapes: [...E1axes, ...walls('E1'), ...vertexDots('E1'), ...M.E1.spaces.map((s) => ({ kind: 'dot', at: T(s.at), text: s.id }))] },
    { title: '계산: half-edge 와 face', width: W, height: H, shapes: [...facesShapes('E1'), ...walls('E1').filter((s) => s.role !== 'cut' || s.points.length !== 4 || true).map((s) => (s.role === 'cut' ? { ...s, role: 'ghost' } : s)), ...halfArrows('E1'), { kind: 'text', at: T([5, -0.75]), text: 'F0 외부(바깥 face)', size: 's' }, { kind: 'text', at: T([3, 1.6]), text: 'F1', size: 's' }, { kind: 'text', at: T([8, 1.6]), text: 'F2', size: 's' }] },
    { title: '대조: face = 축 윤곽', width: W, height: H, shapes: [...E1axes, ...facesShapes('E1', { role: 'zone' }), ...M.E1.truth.map((t) => ({ kind: 'polygon', points: t.outline.map((p) => T(p)), role: 'ghost' })), ...checks.E1.facesOk.map((f, i) => ({ kind: 'text', at: T([i ? 8 : 3, 1.2]), text: `${f.face} = ${f.space} ${f.ok ? '같음' : '다름'}`, size: 's' }))] },
  ],
};

// 그림 2: 2A 둘레의 칸
const z = (p) => [r2((p[0] - 3.6) * 1.6), r2((p[1] + 1.9) * 1.6)];
const E1 = R.E1, V1 = E1.vertices;
const hOf = (o, d) => E1.halfedges.find((h) => h.origin === o && h.dest === d);
function zArrow(o, d, inset, label, role = 'note', tAt) {
  const A = V1[o], B = V1[d], u = unit(sub(B, A)), n = mul(left(u), inset);
  const P0 = add(add(A, mul(u, o === '2A' ? 0.25 : 0)), n);
  const B2 = d === '2A' ? sub(B, mul(u, 0.25)) : B;
  const P1 = add(B2, n);
  const clip = (p) => [Math.min(Math.max(p[0], 3.7), 8.4), Math.min(Math.max(p[1], -1.8), 2.6)];
  return { kind: 'arrow', points: [z(clip(P0)), z(clip(P1))], role, text: label, textAt: tAt ? z(tAt) : undefined };
}
const h1 = hOf('1A', '2A'), h2 = hOf('2A', '2B'), h3 = hOf('2A', '1A'), h4 = hOf('2B', '2A'), h5 = hOf('2A', '3A');
const F2 = {
  id: 'F2', view: 'diagram', wide: true,
  caption: `그림 2. DCEL 의 칸을 T 접합 2A 둘레에서 본 것(E1 의 실제 계산값). 꼭짓점 2A 에서 나가는 half-edge 셋(2A→1A, 2A→2B, 2A→3A)을 각도 순으로 세우면, 들어오는 half-edge h 의 다음(next)은 h 의 짝(twin)에서 시계 방향으로 바로 옆의 나가는 half-edge 다. 그래서 S1 쪽에서 W1 을 따라 2A 에 온 ${h1.id}(1A→2A)의 next 는 W5 를 따라 북으로 가는 ${h2.id}(2A→2B)이고, 둘 다 face ${h1.face}(S1)를 왼쪽에 둔다. ${h1.id} 의 twin ${h1.twin}(2A→1A)은 바깥 face F0 를 왼쪽에 둔다. 굵은 파란 화살표가 S1 의 순환, 가는 화살표가 나머지다. 근거 C19, C24, 그림은 dcel.json 의 halfedges 에서 그렸다.`,
  width: 8, height: 7.2,
  shapes: [
    { kind: 'polygon', points: [[3.6, -0.1], [8.6, -0.1], [8.6, 0.1], [3.6, 0.1]].map(z), role: 'ghost' },
    { kind: 'polygon', points: [[5.9, 0.1], [6.1, 0.1], [6.1, 2.6], [5.9, 2.6]].map(z), role: 'ghost' },
    { kind: 'polyline', points: [z([3.6, 0]), z([8.6, 0])], role: 'axis' },
    { kind: 'polyline', points: [z([6, 0]), z([6, 2.7])], role: 'axis' },
    zArrow('1A', '2A', 0.3, `${h1.id} (1A→2A)`, 'accent', [4.6, 0.55]),
    zArrow('2A', '2B', 0.3, `${h2.id} = next(${h1.id})`, 'accent', [4.75, 1.8]),
    zArrow('2A', '1A', 0.3, `${h3.id} = twin(${h1.id})`, 'note', [4.6, -0.6]),
    zArrow('2B', '2A', 0.3, `${h4.id}`, 'note', [6.75, 2.2]),
    zArrow('2A', '3A', 0.3, `${h5.id} = next(${h4.id})`, 'note', [7.4, 0.55]),
    zArrow('3A', '2A', 0.3, `${E1.halfedges.find((h) => h.origin === '3A' && h.dest === '2A').id}`, 'note', [7.6, -0.6]),
    { kind: 'dot', at: z([6, 0]), text: '2A' },
    { kind: 'text', at: z([4.6, 1.2]), text: 'face F1 (S1)', size: 's' },
    { kind: 'text', at: z([7.3, 1.2]), text: 'face F2 (S2)', size: 's' },
    { kind: 'text', at: z([6, -1.35]), text: 'face F0 (외부)', size: 's' },
  ],
};

// 그림 3: 엇갈린 칸막이
const W2axes = axisBubbles([['1', 0], ['2', 6], ['3', 10]], [['A', 0], ['B', 5]], 10, 5);
const wrong32 = v32face.filter((e) => !v32seg.some((x) => x.a === e.a && x.b === e.b)).map((e) => `${e.a}|${e.b}`);
const inner = (p) => p.a !== OUT && p.b !== OUT && ['S1a', 'S1b', 'S2a', 'S2b'].includes(p.a) && ['S1a', 'S1b', 'S2a', 'S2b'].includes(p.b) && p.a.slice(0, 2) !== p.b.slice(0, 2);
const dcelWrong = checks.E2.pairs.filter((p) => !p.ok).map((p) => `${p.a}|${p.b}`);
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true,
  caption: `그림 3. 확인 방법 2: #32 의 엇갈린 칸막이 변형(E2, 이번에는 외벽까지 넣었다)에서 축 2 를 사이에 둔 인접. 선 하나가 인접 하나이고, 파란 선은 기하 정답(축 윤곽)에 없는 잘못된 인접이다. (a) #32 의 면 단위 표기로 계산하면 마주 보지 않는 S1a–S2b 가 인접으로 나온다(파란 선). (b) DCEL 은 칸막이 W7·W6 의 끝 J1·J2 에서 W5 를 변 셋으로 나누고, 각 변의 두 half-edge 가 가리키는 face 쌍만 인접으로 낸다. 파란 선이 없다. 통행 가능은 S1b–S2a(문 D2)뿐이다. 정답과 맞춰 본 전체 쌍(외부 포함 ${checks.E2.pairs.length}개)은 표 2 에 있다. 근거 C4, C21.`,
  panels: [
    { title: '#32 면 단위: S1a–S2b 잘못', width: W, height: H, shapes: [...W2axes, ...walls('E2', { accent: [] }).map((s) => (s.role === 'cut' ? { ...s, role: 'ghost' } : s)), ...graph('E2', v32face.filter(inner), { wrong: wrong32 })] },
    { title: 'DCEL: 잘못된 인접 없음', width: W, height: H, shapes: [...W2axes, ...facesShapes('E2', { labels: false }), ...walls('E2'), ...vertexDots('E2', { names: ['J1', 'J2'] }), ...graph('E2', R.E2.adjacency.filter(inner), { wrong: dcelWrong })] },
  ],
};

// 그림 4: 세 자리
const W3 = 12.6, H3 = 8.4;
const E3ax = axisBubbles([], [], 10, 6);
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true, flow: true,
  caption: '그림 4. 12-10 회의가 짚은 세 자리를 한 평면의 세 상태로 계산한 것(E3a→E3b→E3c). (a) 외벽만 있으면 face 하나, 실 S0. (b) 혼자 선 벽 둘: 외벽에서 뻗은 W5 는 끝 T 가 비어 있어 두 half-edge 가 같은 face 를 가리킨다(매달린 변). face 의 순환이 W5 를 한 바퀴 돌 뿐 face 는 나뉘지 않는다. 어디에도 닿지 않은 W8 은 S0 안의 구멍(안쪽 순환)이 된다. 바깥 경계가 그대로라 ID 는 S0 를 유지한다(제안 규칙). (c) T 에서 북쪽 외벽 M 까지 가상 경계 VB1(파란 선, 벽 없음)을 그으면 face 가 둘로 나뉜다. ADR-0012 대로 둘 다 새 ID(S1 거실, S2 주방)를 받고 S0 는 부모로 남는다. 이름은 쪼갠 액션이 정한다. (d) 계산된 인접: S1–S2 는 W5 와 VB1 을 사이에 두고 인접하고, VB1 이 가상 경계라 문 없이 통행 가능이다. 근거 C6~C8, C17, C20, C21.',
  panels: [
    { title: '외벽만: S0', width: W3, height: H3, shapes: [...facesShapes('E3a'), ...walls('E3a')] },
    { title: '매달린 벽 W5, 혼자 선 벽 W8', width: W3, height: H3, shapes: [...facesShapes('E3b'), ...walls('E3b', { accent: ['W5', 'W8'] }), ...halfArrows('E3b', { filter: (h) => ['W5', 'W8'].some((w) => h.edge.startsWith(w + '.')), inset: 0.3, trim: 0.2, role: 'accent' }), { kind: 'dot', at: T([6, 3.5]), text: 'T' }, { kind: 'text', at: T([2.5, 5.25]), text: '구멍', size: 's', role: 'accent' }] },
    { title: '가상 경계 VB1 → 새 ID 둘', width: W3, height: H3, shapes: [...facesShapes('E3c', { role: 'zone' }), ...walls('E3c', { accentVirtual: true }), { kind: 'text', at: T([6.6, 4.9]), text: 'VB1', size: 's', role: 'accent' }, { kind: 'text', at: T([5, -0.7]), text: '부모 S0', size: 's', role: 'ghost' }] },
    { title: '인접: S1–S2 통행(VB1)', width: W3, height: H3, shapes: [...walls('E3c').map((s) => (s.role === 'cut' ? { ...s, role: 'ghost' } : s)), ...graph('E3c', R.E3c.adjacency.map((e) => ({ ...e, door: e.through })), { out: [5.5, -0.8], at: { S1: [2.2, 1.8], S2: [8.8, 1.8] } })] },
  ],
};

// 그림 5: 축 face → 벽 면의 IFC 2차 경계
function ifcLines(id, { ox = OX, oy = OY, spaces } = {}) {
  const r = R[id], V = r.vertices, m = M[id], S = [];
  for (const b of r.ifc) {
    if (spaces && !spaces.includes(b.space)) continue;
    const e = m.edges.find((x) => x.id === b.host);
    const A = V[e.path[0]], u = unit(sub(V[e.path[e.path.length - 1]], A));
    const d = unit(sub(V[b.to], V[b.from])), n = mul(left(d), (e.thickness ?? 0) / 2 + 0.09);
    const p = (s) => T(add(add(A, mul(u, s)), n), ox, oy);
    S.push({ kind: 'polyline', points: [p(b.s[0]), p(b.s[1])], role: b.type === 'VIRTUAL' ? 'note' : 'accent' });
  }
  return S;
}
const zz = (p) => [r2((p[0] - 4.4) * 2.2), r2((p[1] + 0.9) * 2.2)];
const Z = (shapes) => shapes.map((s) => {
  const back = (q) => zz([q[0] - OX, q[1] - OY]);
  if (s.points) return { ...s, points: s.points.map(back) };
  if (s.at) return { ...s, at: back(s.at) };
  return s;
});
// 확대 창(축에 나란한 사각형·선이라 꼭짓점을 창 안으로 눌러 넣으면 잘린다). 창 밖이거나 납작해지면 버린다
const WIN = [4.4, -0.6, 8.2, 1.9];
function clipWin(shapes) {
  const inside = (s) => { const xs = s.points.map((p) => p[0] - OX), ys = s.points.map((p) => p[1] - OY); return Math.max(...xs) > WIN[0] && Math.min(...xs) < WIN[2] && Math.max(...ys) > WIN[1] && Math.min(...ys) < WIN[3]; };
  return shapes.filter((s) => s.points && inside(s)).map((s) => ({ ...s, points: s.points.map(([x, y]) => [Math.min(Math.max(x, WIN[0] + OX), WIN[2] + OX), Math.min(Math.max(y, WIN[1] + OY), WIN[3] + OY)]) }))
    .filter((s) => { const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1]); const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); return s.kind === 'polygon' ? w > 1e-6 && h > 1e-6 : w + h > 1e-6; });
}
const b1 = R.E1.ifc.find((b) => b.space === 'S1' && b.element === 'W1' && b.s[1] > 5);
const b9 = R.E1.ifc.find((b) => b.space === 'S2' && b.element === 'W1');
const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true,
  caption: `그림 5. 축 위의 face 를 벽 면의 IFC 2차 공간 경계로 바꾸는 것(E1). half-edge 마다 자기 벽 두께의 반만큼 face 쪽으로 옮기고, 앞뒤 half-edge 의 옮긴 선이나 기둥 면에서 자른다. 개구부 자리는 따로 떼어 가상 경계(가는 선)로 둔다. (a) 전체: 행 ${R.E1.ifc.length}개. 파란 굵은 선이 물리 경계, 가는 선이 가상 경계다. (b) T 접합 2A 확대: S1 의 W1 경계는 W5 의 옮긴 선에서 s ${fmt(b1.s[1])} 에, S2 의 W1 경계는 s ${fmt(b9.s[0])} 에서 끝난다. 둘 사이 0.2 는 W5 몸체다. 이 값은 #32 가 손으로 적은 안목 구간과 같다. 근거 C11~C16, C9.`,
  panels: [
    { title: '벽 면의 2차 경계', width: W, height: H, shapes: [...E1axes, ...walls('E1').map((s) => (s.role === 'cut' ? { ...s, role: 'ghost' } : s)), ...facesShapes('E1', { labels: true }), ...ifcLines('E1')] },
    { title: '2A 확대', width: 8.6, height: 6.2, shapes: Z([
      { kind: 'polyline', points: [T([4.4, 0]), T([8.2, 0])], role: 'axis' },
      { kind: 'polyline', points: [T([6, 0]), T([6, 1.9])], role: 'axis' },
      ...clipWin(walls('E1')).map((s) => (s.role === 'cut' ? { ...s, role: 'ghost' } : s)),
      { kind: 'polygon', points: [[4.4, 0.1], [5.9, 0.1], [5.9, 1.9], [4.4, 1.9]].map((p) => T(p)), role: 'space' },
      ...clipWin(ifcLines('E1')),
      { kind: 'dim', points: [T([5.9, 0.19]), T([6.1, 0.19])], offset: 0.55, text: '0.2' },
      { kind: 'text', at: T([5.0, 0.5]), text: `S1: W1 …~${fmt(b1.s[1])}`, size: 's', role: 'accent' },
      { kind: 'text', at: T([7.1, 0.5]), text: `S2: W1 ${fmt(b9.s[0])}~…`, size: 's', role: 'accent' },
      { kind: 'text', at: T([6, -0.55]), text: '외부', size: 's' },
      { kind: 'dot', at: T([6, 0]), text: '2A' },
    ]) },
  ],
};

// ---------- 계산표 ----------
const yes = (b) => (b ? '같음' : '다름');
const tableCheck = {
  caption: '표 2. 다섯 상태의 DCEL 계산과 기하 정답의 대조(dcel.mjs → dcel.json). face 는 바깥 경계(한 직선 위 꼭짓점은 지움)를 축 윤곽과, 인접은 축 윤곽에서 계산한 쌍(#32 truthAdjacency)과, 경유 변은 정답의 겹친 변 위에 놓이는지로 맞춰 봤다',
  head: ['상태', 'face(실)', 'face = 축 윤곽', '인접 쌍(경유 요소)', '통행 가능', '정답과'],
  rows: models.map((m) => {
    const r = R[m.id], c = checks[m.id];
    return [
      `${m.id} ${m.title}`,
      r.faces.filter((f) => f.outer).map((f) => `${f.id} ${f.space}`).join(', ') + (r.dangling.length ? `; 매달린 변 ${[...new Set(r.dangling.map((d) => d.elem))].join('·')}` : ''),
      c.facesOk.map((f) => `${f.space} ${yes(f.ok)}`).join(', '),
      r.adjacency.map((e) => `${e.a}–${e.b} (${e.via.join('·')})`).join('; '),
      r.adjacency.filter((e) => e.passable || e.visible).map((e) => `${e.a}–${e.b} ${e.passable ? '통행 ' + e.through : '보임 ' + e.visible}`).join('; ') || '없음',
      c.ok ? `모두 같음 (${c.pairs.length}쌍)` : `다름: ${c.pairs.filter((p) => !p.ok).map((p) => p.a + '–' + p.b).concat(c.missing).join(', ')}`,
    ];
  }),
};
const tableVariant = {
  caption: '표 3. 엇갈린 칸막이(E2)에서 축 2 를 사이에 둔 네 쌍. #32 의 두 표기 결과(variant-segment.json, 외벽 행 없음)와 DCEL 결과, 기하 정답',
  head: ['쌍', '#32 면 단위', '#32 면의 구간', 'DCEL', '기하 정답'],
  rows: [['S1a', 'S2a'], ['S1a', 'S2b'], ['S1b', 'S2a'], ['S1b', 'S2b']].map(([a, b]) => {
    const has = (L) => L.some((e) => e.a === a && e.b === b);
    const truth = truthAdjacency(M.E2.truth).some((e) => e.a === a && e.b === b);
    const d = R.E2.adjacency.find((e) => e.a === a && e.b === b);
    return [`${a}–${b}`, has(v32face) ? '인접' : '-', has(v32seg) ? '인접' : '-', d ? `인접 (${d.via.join('·')}${d.passable ? ', 통행 ' + d.through : ''})` : '-', truth ? '인접' : '-'];
  }),
};
// #32 표기 → 꼭짓점·실 이름
const vrows = variant.rows.filter((r) => r.host === 'W5' && ['S1b', 'S2a'].includes(r.space));
const tableRewrite = {
  caption: '표 5. #32 의 구간 표기(경로 방향에 기댄 "왼쪽 면", 경로 시작에서 잰 s)를 꼭짓점과 실 이름으로 다시 쓴 예(E2, 칸막이 W5 의 S1b·S2a 쪽). 새 표기는 원본에 적지 않고 DCEL 에서 읽어 낸다. 안목 s 는 벽 면까지 옮겨 자른 값(dcel.mjs)',
  head: ['#32 행(원본 표기)', '다시 쓴 표기(파생)', 'half-edge', '짝'],
  rows: vrows.map((v) => {
    const b = R.E2.ifc.find((x) => x.space === v.space && x.element === v.element && Math.min(x.s[1], v.s[1]) - Math.max(x.s[0], v.s[0]) > 1e-6);
    if (!b) return [v.dsl, '(없음)', '', ''];
    const what = b.kind === 'opening' ? `개구부 ${b.element} 자리(가상, W5 위 2A 에서 2.0~2.9)` : `벽 ${b.host} 의 ${b.space} 쪽 면`;
    return [v.dsl.replace(/^space /, ''), `${b.space} 는 ${b.from}–${b.to} 사이에서 ${what}에 닿는다. 반대편 ${b.opposite}. 안목 ${fmt(b.s[0])}~${fmt(b.s[1])}`, `${b.halfedges.join('·')} (${b.from}→${b.to})`, b.pair || '-'];
  }),
};
const tableIfcRows = {
  caption: '표 6. E1 의 IFC 2차 공간 경계 행(dcel.mjs 의 ifc). s 는 숙주 경로 시작에서 잰 거리(#32 와 비교하려고 경로 순서를 썼다), 축은 half-edge 구간, 안목은 벽 면까지 옮겨 자른 구간. 짝은 CorrespondingBoundary',
  head: ['행', '실(RelatingSpace)', '요소(RelatedBuildingElement)', '물리/가상', '내부/외부', '꼭짓점', '축 s', '안목 s', '짝'],
  rows: R.E1.ifc.map((b) => [b.id, b.space, b.element, b.type, b.ext, `${b.from}→${b.to}`, `${fmt(b.axis[0])}~${fmt(b.axis[1])}`, `${fmt(b.s[0])}~${fmt(b.s[1])}`, b.pair || '-']),
};
const tableLineage = {
  caption: '표 4. 세 자리 예제의 ID 계보(dcel.json 의 lineage). 앞 상태의 face 마다, 뒤 상태의 어느 실 기준점이 그 안에 드는지와 바깥 경계가 같은지를 봤다',
  head: ['단계', '앞 face', '뒤 실', '규칙'],
  rows: [...lin[0].map((l) => ['E3a → E3b (벽 W5·W8 세움)', l.from, l.to.join('·'), l.rule]), ...lin[1].map((l) => ['E3b → E3c (가상 경계 VB1)', l.from, l.to.join('·'), l.rule])],
};

// ---------- data.json ----------
const art = rd('article.json');
const tables = { check: tableCheck, variant: tableVariant, rewrite: tableRewrite, ifcrows: tableIfcRows, lineage: tableLineage };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : b));
const data = { ...art, figures: [F1, F2, F3, F4, F5] };
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('대조:', Object.entries(checks).map(([k, c]) => `${k} ${c.ok ? '같음' : '다름'}`).join(', '));
console.log('#32 면 단위 잘못:', wrong32.join(', '), '/ DCEL 잘못:', dcelWrong.join(', ') || '없음');
console.log('계보:', JSON.stringify(lin));
