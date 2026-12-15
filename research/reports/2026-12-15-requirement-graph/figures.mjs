#!/usr/bin/env node
// #65 K1 요구 그래프 입력 v0: 실 = 점, 통행·인접·분리 요구 = 선 (D-039 A, ADR-0034 결정 2).
// 예제 둘(판상형 단위세대, 작은 사무소)의 요구 그래프를 시험용 표기로 적고, 같은 예제의 평면을 #38 DCEL 로 계산해
// 통행 그래프·인접 그래프와 대조한다. 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, y 위쪽 +.
// 평면은 축 위 직사각형 분할(시험 단순화). 요구 그래프 표기는 제안이 아니라 대조를 보이기 위한 시험용이다.
// 사용법: node research/reports/2026-12-15-requirement-graph/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-15-requirement-graph
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const f2 = (v) => r2(v).toFixed(2);

const checks = [];
function check(name, expected, got) {
  const pass = String(expected) === String(got);
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 1. 평면 모델: 직사각형 분할 → DCEL 입력 ----------
// rooms: [[이름, [x0,y0,x1,y1]]], open: 열린 경계(가상 변) 쌍, doors: 문 쌍(외부 포함)
const key = (p) => `${r2(p[0])}_${r2(p[1])}`;
const pairKey = (a, b) => [a, b].sort().join('|');
function planModel(id, rooms, open, doors) {
  const V = {};
  for (const [, [x0, y0, x1, y1]] of rooms) for (const p of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) V[key(p)] = p;
  const pts = Object.values(V);
  const segs = new Map();
  for (const [, [x0, y0, x1, y1]] of rooms) {
    const sides = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]];
    for (const [a, b] of sides) {
      const vert = a[0] === b[0];
      const on = pts.filter((p) => (vert ? p[0] === a[0] && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]) : p[1] === a[1] && p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0])));
      on.sort((p, q) => (vert ? p[1] - q[1] : p[0] - q[0]));
      for (let i = 1; i < on.length; i++) { const k = [key(on[i - 1]), key(on[i])].sort().join('|'); if (!segs.has(k)) segs.set(k, [on[i - 1], on[i]]); }
    }
  }
  // 조각마다 닿는 실(1개면 외부와 맞닿음)
  const touches = (r, p, q) => (p[0] === q[0]
    ? (p[0] === r[0] || p[0] === r[2]) && Math.min(p[1], q[1]) >= r[1] && Math.max(p[1], q[1]) <= r[3]
    : (p[1] === r[1] || p[1] === r[3]) && Math.min(p[0], q[0]) >= r[0] && Math.max(p[0], q[0]) <= r[2]);
  const openSet = new Set(open.map(([a, b]) => pairKey(a, b)));
  const E = [];
  let n = 0;
  for (const [, [p, q]] of segs) {
    const who = rooms.filter(([, r]) => touches(r, p, q)).map(([nm]) => nm);
    const pk = who.length === 2 ? pairKey(who[0], who[1]) : pairKey(who[0], OUT);
    const virtual = openSet.has(pk);
    E.push({ id: `E${++n}`, kind: virtual ? 'virtual' : 'wall', path: [key(p), key(q)], thickness: virtual ? 0 : 0.2, geom: { type: 'line' }, _pk: pk, _p: p, _q: q });
  }
  const openings = [];
  const doorGeo = [];
  for (const [a, b, w = 0.9, at] of doors) {
    const pk = pairKey(a, b);
    const cand = E.filter((e) => e._pk === pk && e.kind === 'wall');
    if (!cand.length) throw new Error(`${id}: ${a}–${b} 문을 둘 공유 변 없음`);
    const L = (e) => Math.hypot(e._q[0] - e._p[0], e._q[1] - e._p[1]);
    const best = cand.reduce((m, e) => (L(e) > L(m) ? e : m));
    const len = L(best);
    const s = at === undefined ? r2((len - w) / 2) : at;
    openings.push({ id: `O_${a}_${b}`, host: best.id, from: best.path[0], s, width: w, fill: { id: `D:${a}|${b}`, kind: 'door' } });
    const p = V[best.path[0]], q = V[best.path[1]];
    const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
    doorGeo.push({ edge: best.id, a: [p[0] + u[0] * s, p[1] + u[1] * s], b: [p[0] + u[0] * (s + w), p[1] + u[1] * (s + w)] });
  }
  const model = {
    id, tol: 0.001, vertices: V,
    edges: E.map(({ _pk, _p, _q, ...e }) => e),
    openings,
    spaces: rooms.map(([nm, [x0, y0, x1, y1]]) => ({ id: nm, name: nm, at: [(x0 + x1) / 2, (y0 + y1) / 2] })),
  };
  return { model, segs: E, doorGeo };
}

// DCEL 결과에서 사실(통행·인접·면적·깊이)을 뽑는다
function facts(dcel) {
  const pairs = dcel.adjacency.map((p) => ({ a: p.a, b: p.b, passable: p.passable, through: p.through }));
  const get = (a, b) => pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
  const area = Object.fromEntries(dcel.faces.filter((f) => f.space !== OUT).map((f) => [f.space, f.area]));
  const nb = (x) => pairs.filter((p) => p.passable && (p.a === x || p.b === x)).map((p) => (p.a === x ? p.b : p.a));
  const depth = { [OUT]: 0 };
  for (const q = [OUT]; q.length;) { const x = q.shift(); for (const y of nb(x)) if (!(y in depth)) { depth[y] = depth[x] + 1; q.push(y); } }
  return { pairs, get, area, depth };
}

// ---------- 2. 요구 그래프 v0 와 대조 규칙 ----------
// 노드 {id, use(D-032), area:[min,max]}, 변 {a, b, kind: 통행|인접, str: 필수|선호|금지}. 분리 = 인접·금지(설탕).
// 외부(OUT)는 예약 노드(뿌리). 노드 ↔ 실 대응은 이 시험에서 실 이름 = 노드 id.
const KINDS = ['통행', '인접'];
const STRS = ['필수', '선호', '금지'];
function lint(req) {
  const ids = new Set([OUT, ...req.nodes.map((n) => n.id)]);
  const issues = [];
  for (const e of req.edges) {
    if (!ids.has(e.a) || !ids.has(e.b)) issues.push(`없는 노드: ${e.a}–${e.b}`);
    if (!KINDS.includes(e.kind) || !STRS.includes(e.str)) issues.push(`칸 값: ${e.a}–${e.b}`);
  }
  // 모순: 통행 ⊂ 인접. 통행 필수 + 인접 금지, 같은 쌍 같은 종류에 두 강도
  const by = new Map();
  for (const e of req.edges) { const k = pairKey(e.a, e.b); by.set(k, [...(by.get(k) || []), e]); }
  for (const [k, es] of by) {
    const has = (kind, str) => es.some((e) => e.kind === kind && e.str === str);
    if (has('통행', '필수') && has('인접', '금지')) issues.push(`모순: ${k} 통행 필수 + 인접 금지`);
    for (const kind of KINDS) if (new Set(es.filter((e) => e.kind === kind).map((e) => e.str)).size > 1) issues.push(`모순: ${k} ${kind} 강도 둘`);
  }
  return issues;
}
function compare(req, F) {
  const edges = req.edges.map((e) => {
    const p = F.get(e.a, e.b);
    const holds = e.kind === '통행' ? Boolean(p?.passable) : Boolean(p);
    let verdict = '맞음';
    if (e.str === '필수' && !holds) verdict = '필수 없음';
    if (e.str === '선호' && !holds) verdict = '선호 없음';
    if (e.str === '금지' && holds) verdict = '금지 있음';
    const fact = !p ? '맞닿지 않음' : p.passable ? `통행(${String(p.through).startsWith('D:') ? '문' : '트임'})` : '벽만';
    return { ...e, fact, verdict };
  });
  const nodes = req.nodes.map((n) => {
    const a = F.area[n.id];
    const verdict = a === undefined ? '실 없음' : a < n.area[0] || a > n.area[1] ? '면적 밖' : '맞음';
    return { ...n, got: a === undefined ? null : r2(a), verdict };
  });
  const listed = new Set(req.edges.map((e) => pairKey(e.a, e.b)));
  const unlisted = F.pairs.filter((p) => p.passable && !listed.has(pairKey(p.a, p.b))).map((p) => ({ a: p.a, b: p.b, verdict: '적히지 않은 통행' }));
  const extraRooms = Object.keys(F.area).filter((s) => !req.nodes.some((n) => n.id === s));
  const count = (arr, v) => arr.filter((x) => x.verdict === v).length;
  return {
    edges, nodes, unlisted, extraRooms,
    tally: {
      맞음: count(edges, '맞음'), '필수 없음': count(edges, '필수 없음'), '금지 있음': count(edges, '금지 있음'), '선호 없음': count(edges, '선호 없음'),
      '면적 밖': count(nodes, '면적 밖'), '실 없음': count(nodes, '실 없음'), '적히지 않은 통행': unlisted.length,
    },
  };
}

// ---------- 3. 예제 A: 판상형 단위세대(가상 예, 4베이, 축 윤곽 13.3 × 6.4 = 85.12㎡ + 발코니) ----------
const A_rooms = [
  ['침실3', [0, 0, 2.7, 3.8]], ['침실2', [2.7, 0, 5.6, 3.8]], ['거실', [5.6, 0, 9.7, 3.8]], ['침실1', [9.7, 0, 13.3, 3.8]],
  ['복도', [0, 3.8, 5.6, 5.0]], ['욕실1', [0, 5.0, 2.2, 6.4]], ['현관', [2.2, 5.0, 5.6, 6.4]], ['주방', [5.6, 3.8, 9.7, 6.4]],
  ['다용도', [9.7, 3.8, 11.3, 6.4]], ['욕실2', [11.3, 3.8, 13.3, 6.4]], ['발코니', [5.6, -1.4, 13.3, 0]],
];
const A_open = [['주방', '거실'], ['복도', '주방']];
const A_doors = [
  ['현관', OUT, 1.0], ['현관', '복도'], ['복도', '침실3', 0.9, 0.9], ['복도', '침실2'], ['복도', '욕실1', 0.8],
  ['주방', '다용도', 0.8], ['거실', '침실1', 0.9, 2.4], ['침실1', '욕실2', 0.8], ['거실', '발코니', 1.8],
];
const A = planModel('A', A_rooms, A_open, A_doors);
const A_dcel = build(A.model);
const AF = facts(A_dcel);

const A_req = {
  id: 'RG-A', title: '판상형 단위세대 요구 그래프(가상 예)',
  nodes: [
    { id: '현관', use: '비거실', area: [3, 6] }, { id: '복도', use: '복도', area: [4, 9] },
    { id: '거실', use: '거실', area: [15, 24] }, { id: '주방', use: '거실', area: [9, 14] },
    { id: '침실1', use: '거실', area: [12, 18] }, { id: '침실2', use: '거실', area: [9, 13] }, { id: '침실3', use: '거실', area: [7, 11] },
    { id: '욕실1', use: '비거실', area: [3.5, 6] }, { id: '욕실2', use: '비거실', area: [3, 5.5] },
    { id: '다용도', use: '비거실', area: [3, 6] }, { id: '발코니', use: '비거실', area: [5, 12] },
  ],
  edges: [
    { a: OUT, b: '현관', kind: '통행', str: '필수' }, { a: '현관', b: '복도', kind: '통행', str: '필수' },
    { a: '복도', b: '거실', kind: '통행', str: '필수' }, { a: '거실', b: '주방', kind: '통행', str: '필수' },
    { a: '주방', b: '다용도', kind: '통행', str: '필수' }, { a: '복도', b: '침실2', kind: '통행', str: '필수' },
    { a: '복도', b: '침실3', kind: '통행', str: '필수' }, { a: '복도', b: '욕실1', kind: '통행', str: '필수' },
    { a: '거실', b: '침실1', kind: '통행', str: '필수' }, { a: '침실1', b: '욕실2', kind: '통행', str: '필수' },
    { a: '거실', b: '발코니', kind: '통행', str: '필수' }, { a: '침실1', b: '발코니', kind: '통행', str: '선호' },
    { a: '침실1', b: '다용도', kind: '인접', str: '금지' }, { a: '주방', b: '욕실1', kind: '통행', str: '금지' },
    { a: '침실1', b: OUT, kind: '인접', str: '필수' }, { a: '침실2', b: OUT, kind: '인접', str: '필수' }, { a: '침실3', b: OUT, kind: '인접', str: '필수' },
  ],
};

// ---------- 4. 예제 B: 작은 사무소 1층(가상 예, 축 윤곽 16.0 × 8.6 = 137.6㎡) ----------
const B_rooms = [
  ['회의실', [0, 0, 5.4, 4.4]], ['탕비', [5.4, 0, 8.0, 4.4]], ['로비', [0, 4.4, 8.0, 6.0]],
  ['계단실', [0, 6.0, 2.8, 8.6]], ['화장실', [2.8, 6.0, 8.0, 8.6]], ['사무실', [8.0, 0, 16.0, 8.6]],
];
const B_doors = [
  ['로비', OUT, 1.2], ['로비', '계단실'], ['로비', '화장실', 0.9, 1.0], ['로비', '회의실', 0.9, 3.6], ['로비', '탕비'],
  ['로비', '사무실'], ['사무실', '탕비', 0.9, 1.0],
];
const B = planModel('B', B_rooms, [], B_doors);
const B_dcel = build(B.model);
const BF = facts(B_dcel);
const B_req = {
  id: 'RG-B', title: '작은 사무소 1층 요구 그래프(가상 예)',
  nodes: [
    { id: '로비', use: '복도', area: [10, 20] }, { id: '사무실', use: '거실', area: [60, 80] }, { id: '회의실', use: '거실', area: [20, 30] },
    { id: '탕비', use: '비거실', area: [6, 10] }, { id: '화장실', use: '비거실', area: [10, 16] }, { id: '계단실', use: '계단실', grade: '직통', area: [6, 10] },
  ],
  edges: [
    { a: OUT, b: '로비', kind: '통행', str: '필수' }, { a: '로비', b: '계단실', kind: '통행', str: '필수' },
    { a: '로비', b: '사무실', kind: '통행', str: '필수' }, { a: '로비', b: '회의실', kind: '통행', str: '필수' },
    { a: '로비', b: '화장실', kind: '통행', str: '필수' }, { a: '사무실', b: '회의실', kind: '통행', str: '필수' },
    { a: '사무실', b: '탕비', kind: '통행', str: '선호' }, { a: '로비', b: '탕비', kind: '통행', str: '금지' },
    { a: '화장실', b: '탕비', kind: '인접', str: '금지' },
    { a: '사무실', b: OUT, kind: '인접', str: '필수' }, { a: '회의실', b: OUT, kind: '인접', str: '필수' },
  ],
};

// ---------- 5. 대조와 검사 ----------
const AC = compare(A_req, AF);
const BC = compare(B_req, BF);
const vOf = (C, a, b) => C.edges.find((e) => pairKey(e.a, e.b) === pairKey(a, b)).verdict;

check('K1 A: DCEL face 수(외부 제외) = 실 11', 11, A_dcel.faces.filter((f) => f.space !== OUT).length);
check('K2 A: 축 면적 합(발코니 제외) = 85.12', '85.12', f2(Object.entries(AF.area).filter(([k]) => k !== '발코니').reduce((s, [, v]) => s + v, 0)));
check('K3 A: 요구 그래프 문법 검사(모순·없는 노드) 0건', 0, lint(A_req).length);
check('K4 A: 복도–거실 통행 필수 → 필수 없음(꼭짓점만 맞닿음)', '필수 없음', vOf(AC, '복도', '거실'));
check('K5 A: 침실1–다용도 인접 금지(분리) → 금지 있음(벽 공유)', '금지 있음', vOf(AC, '침실1', '다용도'));
check('K6 A: 침실1–발코니 통행 선호 → 선호 없음(벽만)', '선호 없음', vOf(AC, '침실1', '발코니'));
check('K7 A: 욕실1 면적 3.08 < 3.5 → 면적 밖', '면적 밖', AC.nodes.find((n) => n.id === '욕실1').verdict);
check('K8 A: 적히지 않은 통행 = 복도–주방(트임) 하나', '복도|주방', AC.unlisted.map((u) => pairKey(u.a, u.b)).join(','));
check('K9 A: 거실 깊이(외부에서) = 4 (외부→현관→복도→주방→거실)', 4, AF.depth['거실']);
check('K10 B: DCEL face 수 = 실 6', 6, B_dcel.faces.filter((f) => f.space !== OUT).length);
check('K11 B: 요구 그래프 문법 검사 0건', 0, lint(B_req).length);
check('K12 B: 사무실–회의실 통행 필수 → 필수 없음(맞닿지 않음)', '필수 없음', vOf(BC, '사무실', '회의실'));
check('K13 B: 로비–탕비 통행 금지 → 금지 있음(문)', '금지 있음', vOf(BC, '로비', '탕비'));
check('K14 B: 탕비 면적 11.44 > 10 → 면적 밖', '면적 밖', BC.nodes.find((n) => n.id === '탕비').verdict);
check('K15 B: 화장실–탕비 분리 → 맞음', '맞음', vOf(BC, '화장실', '탕비'));
// 문법 검사가 모순을 잡는가(인위 예)
const bad = { nodes: [{ id: 'X', use: '거실', area: [1, 2] }, { id: 'Y', use: '거실', area: [1, 2] }], edges: [{ a: 'X', b: 'Y', kind: '통행', str: '필수' }, { a: 'X', b: 'Y', kind: '인접', str: '금지' }] };
check('K16 모순 예: 통행 필수 + 인접 금지 → 문법 검사 1건', 1, lint(bad).length);
// 직접 통행만 본다: 복도–거실 필수는 깊이로 보면 경유(복도→주방→거실 2단계)로는 닿는다
check('K17 A: 복도에서 거실까지 통행 단계 = 2 (주방 경유)', 2, AF.depth['거실'] - AF.depth['복도']);

// ---------- 6. 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points, role });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dot = (at, role) => ({ kind: 'dot', at, ...(role ? { role } : {}) });
const circ = (at, r, role, label) => ({ kind: 'circle', at, r, role, ...(label ? { label } : {}) });
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};
const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const trim = (p, q, rp, rq) => {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  return [[r2(p[0] + u[0] * rp), r2(p[1] + u[1] * rp)], [r2(q[0] - u[0] * rq), r2(q[1] - u[1] * rq)]];
};

// 벽: 두께 0.2 의 띠, 문 자리는 비운다. 가상 변(트임)은 ghost 선.
function wallShapes(P, role = 'cut') {
  const S = [];
  const t = 0.1;
  for (const e of P.segs) {
    const p = e._p, q = e._q;
    if (e.kind === 'virtual') { S.push(pl([p, q], 'ghost')); continue; }
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const nrm = [-u[1] * t, u[0] * t];
    const gaps = P.doorGeo.filter((d) => d.edge === e.id).map((d) => [Math.hypot(d.a[0] - p[0], d.a[1] - p[1]), Math.hypot(d.b[0] - p[0], d.b[1] - p[1])]).sort((x, y) => x[0] - y[0]);
    let s0 = 0;
    const pieces = [];
    for (const [g0, g1] of gaps) { pieces.push([s0, g0]); s0 = g1; }
    pieces.push([s0, L]);
    for (const [a, b] of pieces) {
      if (b - a < 1e-6) continue;
      // 끝을 반 두께만큼 늘려 모서리를 메운다(문 자리 쪽은 늘이지 않음)
      const ea = a === 0 ? -t : 0, eb = b === L ? t : 0;
      const A0 = [p[0] + u[0] * (a + ea), p[1] + u[1] * (a + ea)], B0 = [p[0] + u[0] * (b + eb), p[1] + u[1] * (b + eb)];
      const pts = [[A0[0] - nrm[0], A0[1] - nrm[1]], [B0[0] - nrm[0], B0[1] - nrm[1]], [B0[0] + nrm[0], B0[1] + nrm[1]], [A0[0] + nrm[0], A0[1] + nrm[1]]].map((x) => [r2(x[0]), r2(x[1])]);
      S.push(role === 'cut' ? poly(pts, 'cut') : pl([...pts, pts[0]], role));
    }
  }
  return S;
}

// ---------- 7. 그림 ----------
// 요구 그래프(버블) 그림: 노드 반지름 ∝ √(면적 범위 가운데), 변 모양 = 종류·강도
const STYLE_OF = (e) => (e.str === '금지' ? 'note' : e.kind === '통행' ? (e.str === '필수' ? 'cut' : 'beyond') : 'axis');
function bubbleFig(req, pos, extraR = {}) {
  const S = [];
  const rad = Object.fromEntries(req.nodes.map((n) => [n.id, r2(Math.max(0.72, 0.3 * Math.sqrt((n.area[0] + n.area[1]) / 2)) + (extraR[n.id] || 0))]));
  rad[OUT] = 0.62;
  for (const e of req.edges) {
    const [p, q] = trim(pos[e.a], pos[e.b], rad[e.a], rad[e.b]);
    S.push(pl([p, q], STYLE_OF(e)));
    if (e.str === '금지') S.push(txt(mid(p, q), '×', { size: 'l', role: 'note' }));
    if (e.str === '선호') S.push(txt([mid(p, q)[0] + 0.0, mid(p, q)[1] + 0.32], '선호', { role: 'note' }));
  }
  for (const n of req.nodes) S.push(circ(pos[n.id], rad[n.id], 'mass', n.id));
  S.push(circ(pos[OUT], rad[OUT], 'note', '외부'));
  return S;
}

// 평면 + DCEL 그래프 그림
function planGraphFig(P, F, rooms, npos, outPos, outLabel) {
  const S = [];
  for (const [, r] of rooms) S.push(poly(rect(...r), 'space'));
  S.push(...wallShapes(P, 'cut'));
  const at = (x) => (x === OUT ? outPos : npos[x]);
  for (const p of F.pairs) {
    if (p.a === OUT || p.b === OUT) { if (p.passable) S.push(pl([at(p.a === OUT ? p.b : p.a), outPos], 'accent')); continue; }
    S.push(pl([at(p.a), at(p.b)], p.passable ? 'accent' : 'axis'));
  }
  for (const [nm] of rooms) { S.push(dot(npos[nm], 'accent')); S.push(txt([npos[nm][0], npos[nm][1] + 0.42], nm)); }
  S.push(dot(outPos, 'accent'));
  if (outLabel) S.push(txt([outLabel[0], outLabel[1]], '외부', { anchor: 'start', role: 'note' }));
  return S;
}

// 대조 그림: 평면(흐리게) 위에 요구 변을 실 점 사이에 긋고 판정을 표시
function compareFig(P, C, rooms, npos, outPts, tagAt = {}, outLabels = []) {
  const S = [];
  for (const [, r] of rooms) S.push(poly(rect(...r), 'space'));
  S.push(...wallShapes(P, 'ghost'));
  const bad = new Set(C.nodes.filter((n) => n.verdict !== '맞음').map((n) => n.id));
  for (const [nm, r] of rooms) if (bad.has(nm)) S.push(poly(rect(r[0] + 0.15, r[1] + 0.15, r[2] - 0.15, r[3] - 0.15), 'zone'));
  const end = (e, x) => (x === OUT ? outPts[`${e.a === OUT ? e.b : e.a}`] : npos[x]);
  for (const e of C.edges) {
    const p = end(e, e.a), q = end(e, e.b);
    const ok = e.verdict === '맞음';
    S.push(pl([p, q], ok ? 'beyond' : 'accent'));
    if (e.str === '금지') S.push(txt(mid(p, q), '×', { size: 'l', role: ok ? 'note' : 'accent' }));
    if (!ok) { const k = pairKey(e.a, e.b); const m = tagAt[k] || [mid(p, q)[0], mid(p, q)[1] + 0.4]; S.push(txt(m, e.verdict, { role: 'accent' })); }
  }
  for (const u of C.unlisted) S.push(pl([npos[u.a], npos[u.b]], 'axis'));
  for (const n of C.nodes) if (n.verdict !== '맞음') { const p = npos[n.id]; S.push(txt(tagAt[`면적:${n.id}`] || [p[0], p[1] - 0.45], `면적 밖 ${f2(n.got)}`, { role: 'accent' })); }
  for (const [nm] of rooms) { S.push(dot(npos[nm])); S.push(txt([npos[nm][0], npos[nm][1] + 0.42], nm)); }
  for (const [x, y, anchor] of outLabels) S.push(txt([x, y], '외부', { anchor, role: 'note' }));
  return S;
}

// 실 점(노드 자리) — 평면 위
const A_np = {
  침실3: [1.35, 1.7], 침실2: [4.15, 1.7], 거실: [7.65, 1.5], 침실1: [11.5, 1.7], 복도: [1.0, 4.25],
  욕실1: [1.1, 5.5], 현관: [3.9, 5.5], 주방: [7.65, 5.1], 다용도: [10.5, 5.1], 욕실2: [12.3, 5.1], 발코니: [9.45, -0.85],
};
const A_out = [3.9, 7.3];
const A_outPts = { 현관: [3.9, 7.3], 침실3: [-0.9, 1.7], 침실2: [4.15, -1.0], 침실1: [14.2, 1.7] };
const B_np = {
  회의실: [2.7, 2.0], 탕비: [6.7, 2.0], 로비: [3.4, 5.0], 계단실: [1.4, 7.1], 화장실: [5.4, 7.1], 사무실: [10.0, 5.2],
};
const B_out = [-1.0, 5.0];
const B_outPts = { 로비: [-1.0, 5.0], 사무실: [16.9, 5.2], 회의실: [2.7, -0.9] };

// 요구 그래프 버블 배치(도식, 평면과 무관)
const A_bp = {
  [OUT]: [1.0, 8.4], 현관: [3.0, 8.4], 복도: [3.0, 5.9], 욕실1: [0.9, 5.9], 침실3: [0.9, 3.4], 침실2: [3.0, 3.2],
  거실: [6.8, 4.9], 주방: [6.8, 8.1], 다용도: [10.0, 8.1], 침실1: [10.3, 4.6], 욕실2: [13.0, 4.6], 발코니: [8.6, 1.5],
};
// 외부는 한 노드지만 침실 인접 요구 셋이 몰리므로, 버블 그림에서는 외부를 여러 번 그리지 않고 침실 쪽 외부 표시를 따로 둔다
function bubbleA() {
  const req = { ...A_req, edges: A_req.edges.filter((e) => !(e.kind === '인접' && (e.a === OUT || e.b === OUT))) };
  const S = bubbleFig(req, A_bp);
  // 침실–외부 인접 필수: 각 침실에서 아래쪽 '외부' 띠로
  const band = 0.35;
  S.push(pl([[-0.2, band], [14.2, band]], 'note'));
  S.push(txt([14.1, band - 0.35], '외부(외기면)', { anchor: 'end', role: 'note' }));
  const rad = (id) => r2(Math.max(0.72, 0.3 * Math.sqrt((A_req.nodes.find((n) => n.id === id).area.reduce((a, b) => a + b) / 2))));
  for (const id of ['침실3', '침실2', '침실1']) { const p = A_bp[id]; S.push(pl([[p[0], p[1] - rad(id)], [p[0], band]], 'axis')); }
  return S;
}
const B_bp = { [OUT]: [0.8, 5.4], 로비: [4.0, 5.4], 계단실: [2.6, 8.4], 화장실: [5.6, 8.4], 회의실: [4.0, 2.0], 탕비: [8.0, 5.6], 사무실: [11.4, 2.6] };
function bubbleB() {
  const req = { ...B_req, edges: B_req.edges.filter((e) => !(e.kind === '인접' && (e.a === OUT || e.b === OUT))) };
  const S = bubbleFig(req, B_bp);
  const band = -0.3;
  S.push(pl([[-0.2, band], [14.6, band]], 'note'));
  S.push(txt([14.5, band - 0.35], '외부(외기면)', { anchor: 'end', role: 'note' }));
  const rad = (id) => r2(Math.max(0.72, 0.3 * Math.sqrt((B_req.nodes.find((n) => n.id === id).area.reduce((a, b) => a + b) / 2))));
  for (const id of ['회의실', '사무실']) { const p = B_bp[id]; S.push(pl([[p[0], p[1] - rad(id)], [p[0], band]], 'axis')); }
  return S;
}

// F1: 변 종류가 DCEL 에서 무엇을 뜻하나(네 칸)
function kindPanel(kind) {
  const S = [];
  const R1 = [0.4, 1.6, 2.8, 4.0], R2 = [2.8, 1.6, 5.2, 4.0], R3 = [5.2, 1.6, 7.6, 4.0];
  const roomsK = kind === '분리' ? [['a', R1], ['c', R2], ['b', R3]] : kind === '외부' ? [['a', R1]] : [['a', R1], ['b', R2]];
  const doorsK = kind === '통행' ? [['a', 'b']] : kind === '분리' ? [['a', 'c'], ['c', 'b']] : kind === '외부' ? [] : [];
  const P = planModel(`K-${kind}`, roomsK, [], doorsK);
  const D = build(P.model);
  for (const [, r] of roomsK) S.push(poly(rect(...r), 'space'));
  S.push(...wallShapes(P, 'cut'));
  const c = Object.fromEntries(roomsK.map(([n, r]) => [n, [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]]));
  // 아래: 그래프 기호
  const ga = [1.6, 0.5], gb = kind === '분리' ? [6.4, 0.5] : kind === '외부' ? [4.0, 0.5] : [4.0, 0.5];
  if (kind === '통행') { S.push(pl([ga, gb], 'cut')); }
  if (kind === '인접') { S.push(pl([ga, gb], 'axis')); }
  if (kind === '분리') { S.push(pl([ga, gb], 'note')); S.push(txt(mid(ga, gb), '×', { size: 'l', role: 'note' })); }
  if (kind === '외부') { S.push(pl([ga, gb], 'axis')); }
  S.push(dot(ga), dot(gb));
  S.push(txt([ga[0], 1.6 + 1.2], 'a'));
  if (kind !== '외부') S.push(txt([kind === '분리' ? 6.4 : 4.0, 1.6 + 1.2], 'b'));
  if (kind === '분리') S.push(txt([4.0, 2.8], 'c', { role: 'note' }));
  if (kind === '외부') S.push(txt([gb[0] + 0.05, gb[1] + 0.45], '외부', { role: 'note' }));
  const pr = D.adjacency.find((p) => (p.a === 'a' && p.b === 'b') || (p.a === 'b' && p.b === 'a'));
  if (kind === '외부') S.push(pl([[2.8, 1.6], [2.8, 4.0]], 'accent'));
  const prOut = D.adjacency.find((p) => (p.a === 'a' && p.b === OUT) || (p.a === OUT && p.b === 'a'));
  return { S, fact: kind === '외부' ? (prOut ? '외부와 맞닿음' : '-') : !pr ? '맞닿지 않음' : pr.passable ? '통행' : '벽만' };
}
const K = ['통행', '인접', '분리', '외부'].map((k) => [k, kindPanel(k)]);
check('K18 F1 칸: 통행 칸 = DCEL 통행, 인접 칸 = 벽만, 분리 칸 = 맞닿지 않음', '통행,벽만,맞닿지 않음,외부와 맞닿음', K.map(([, v]) => v.fact).join(','));
// 외부 칸은 실 b 를 지우고 a 만 남긴 꼴이 아니라 a·b 둘 다 있되 a 의 바깥 변이 외부다: 기호만 다르게
const F1 = {
  id: 'F1', view: 'diagram', wide: true,
  caption: '그림 1. 요구 그래프의 변 종류가 DCEL 에서 무엇을 뜻하는가. 위는 실 두세 개의 평면(벽 = 굵은 띠, 문 자리 = 빈틈), 아래는 같은 관계의 그래프 기호다. (a) 통행: 두 실이 공유한 변에 문이나 트임이 있다. DCEL 인접 쌍의 passable 이 참이다. (b) 인접: 변을 공유하지만 벽뿐이다. 쌍은 있고 passable 은 거짓이다. (c) 분리: 두 실 a·b 가 변을 공유하지 않는다(사이에 c). 쌍이 없다. 우리 v0 은 분리를 따로 두지 않고 "인접·금지"로 적는다. (d) 외부 인접: 실 a 의 변이 바깥 face(외부)와 맞닿는다. 외부를 예약 노드 하나로 두면 외기 요구도 변 하나다. 네 칸 모두 #38 dcel.mjs 로 다시 계산한 사실이다(K18) [C1, C2].',
  panels: K.map(([k, v], i) => ({ title: ['통행', '인접', '분리', '외부 인접'][i], width: 8.0, height: 4.6, shapes: v.S })),
};

const A_shift = (s) => shift(s, 1.2, 2.0);
const F2 = { id: 'F2', view: 'diagram', width: 14.6, height: 9.4, caption: '', shapes: bubbleA() };
const F3 = { id: 'F3', view: 'plan', width: 16.6, height: 10.2, caption: '', shapes: planGraphFig(A, AF, A_rooms, A_np, A_out, [4.2, 7.3]).map(A_shift) };
const A_tag = {
  [pairKey('복도', '거실')]: [5.6, 3.25], [pairKey('침실1', '다용도')]: [12.0, 3.35], [pairKey('침실1', '발코니')]: [11.3, 0.1],
  '면적:욕실1': [1.1, 6.85],
};
const F4 = { id: 'F4', view: 'plan', wide: true, width: 16.6, height: 10.2, caption: '', shapes: compareFig(A, AC, A_rooms, A_np, A_outPts, A_tag, [[3.9, 7.65, 'middle'], [-0.95, 2.05, 'start'], [4.15, -1.4, 'middle'], [14.2, 2.05, 'end']]).map(A_shift) };

const B_shift = (s) => shift(s, 1.6, 1.4);
const F5 = { id: 'F5', view: 'diagram', width: 15.0, height: 9.6, caption: '', shapes: bubbleB().map((s) => shift(s, 0.2, 0.6)) };
const F6 = { id: 'F6', view: 'plan', width: 19.4, height: 11.0, caption: '', shapes: planGraphFig(B, BF, B_rooms, B_np, B_out, [-1.1, 5.4]).map(B_shift) };
const B_tag = { [pairKey('사무실', '회의실')]: [4.4, 1.95], [pairKey('로비', '탕비')]: [4.15, 3.3], '면적:탕비': [6.7, 1.35] };
const F7 = { id: 'F7', view: 'plan', wide: true, width: 19.4, height: 11.0, caption: '', shapes: compareFig(B, BC, B_rooms, B_np, B_outPts, B_tag, [[-1.05, 5.4, 'start'], [16.9, 5.55, 'end'], [2.85, -0.75, 'start']]).map(B_shift) };

const figures = [F1, F2, F3, F4, F5, F6, F7];

// ---------- 8. data.json, results.json ----------
const article = load(join(DIR, 'article.json'));
for (const f of figures) if (article.captions?.[f.id]) f.caption = article.captions[f.id];
const vars = {
  '{{nChecks}}': checks.length,
  '{{A_ok}}': AC.tally['맞음'], '{{A_n}}': A_req.edges.length, '{{B_ok}}': BC.tally['맞음'], '{{B_n}}': B_req.edges.length,
  '{{A_area}}': f2(Object.entries(AF.area).filter(([k]) => k !== '발코니').reduce((s, [, v]) => s + v, 0)),
  '{{B_area}}': f2(Object.values(BF.area).reduce((s, v) => s + v, 0)),
};
let text = JSON.stringify({ ...article, captions: undefined });
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
let ftext = JSON.stringify(figures);
for (const [k, v] of Object.entries(vars)) ftext = ftext.split(k).join(String(v));
data.figures = JSON.parse(ftext);
for (const f of data.figures) if (!f.caption) throw new Error(`캡션 없음: ${f.id}`);
// 본문의 {tableRef} 자리에 판정표를 넣는다
const verdictTable = (C, caption) => ({ caption, head: ['요구 변', '종류', '강도', 'DCEL 사실', '판정'], rows: [
  ...C.edges.map((e) => [`${e.a}–${e.b}`, e.kind, e.str, e.fact, e.verdict]),
  ...C.unlisted.map((u) => [`${u.a}–${u.b}`, '-', '-', '통행(트임)', u.verdict]),
  ...C.nodes.filter((n) => n.verdict !== '맞음').map((n) => [`노드 ${n.id}`, '면적', `${n.area[0]}~${n.area[1]}`, `${f2(n.got)} m²`, n.verdict]),
] });
const TABLES = {
  A: verdictTable(AC, `표 3. 예제 A 판정표(results.json). 요구 변 ${A_req.edges.length}개: 맞음 ${AC.tally['맞음']}, 필수 없음 ${AC.tally['필수 없음']}, 금지 있음 ${AC.tally['금지 있음']}, 선호 없음 ${AC.tally['선호 없음']}. 아래 두 행은 요구에 없는 통행과 면적 밖 노드`),
  B: verdictTable(BC, `표 4. 예제 B 판정표(results.json). 요구 변 ${B_req.edges.length}개: 맞음 ${BC.tally['맞음']}, 필수 없음 ${BC.tally['필수 없음']}, 금지 있음 ${BC.tally['금지 있음']}. 마지막 행은 면적 밖 노드`),
};
for (const sec of data.sections) sec.body = sec.body.map((b) => (b && b.tableRef ? { table: TABLES[b.tableRef] } : b));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
const out = (req, C, F) => ({
  requirement_graph: req,
  verdicts: { edges: C.edges.map(({ a, b, kind, str, fact, verdict }) => ({ a, b, kind, str, fact, verdict })), nodes: C.nodes.map(({ id, use, area, got, verdict }) => ({ id, use, area, got, verdict })), unlisted_passages: C.unlisted, rooms_without_node: C.extraRooms, tally: C.tally },
  dcel: { area: Object.fromEntries(Object.entries(F.area).map(([k, v]) => [k, r2(v)])), pairs: F.pairs, depth_from_outside: F.depth },
});
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, A: out(A_req, AC, AF), B: out(B_req, BC, BF) }, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
console.log('A', AC.tally, 'B', BC.tally);
console.log('A depth', AF.depth, 'B depth', BF.depth);
