// #55 계보 v2 번역 시험 II 의 계산부. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   A. 알렉산더 패턴 둘(두 면 채광, 현관 전이)을 이름 붙은 복합 액션으로 적고 DSL 원본(꼭짓점, 벽, 개구부, 실 ID·기준점)에 단계별로 적용한다.
//      단계마다 #38 dcel.mjs 의 build() 로 face·인접을 다시 계산하고, 쪼개기·합치기는 #47 edits.mjs 의 Local 로도 돌려 맞춘다.
//   E. 아이젠만 변형 둘(이동, 회전·겹침)을 축 교점 참조·{ref, d}·격자 회전·겹치기로 적고 같은 방식으로 계산한다.
//   H. 힐리어의 깊이·통합도를 DCEL 인접 그래프(통행 = 문·트임, 인접 = 벽을 나눔)에서 계산한다.
// gen.mjs 가 이 파일을 가져와 그림과 data.json 을 만든다.
import { build, samePolygon } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local, innerPoint, inPoly, shoelace, r3 } from '../2026-12-12-dcel-local-edits/edits.mjs';

export const clone = (x) => JSON.parse(JSON.stringify(x));
export const OUT = '외부';
const B = 3.6;
export const G = [0, 3.6, 7.2, 10.8];

// ---------- 읽기 ----------
export function read(model) {
  const r = build({ ...model, columns: [] });
  const V = r.vertices;
  const faces = r.faces.filter((f) => f.outer).map((f) => {
    const s = (model.spaces ?? []).find((x) => x.id === f.space);
    return { id: f.space, outer: f.outer.map((v) => V[v]), area: f.area, label: s?.label ?? null, name: s?.name ?? null, parent: s?.parent ?? null, at: s?.at ?? null };
  });
  return { faces, halfedges: r.halfedges.length, adjacency: r.adjacency.map((e) => ({ a: e.a, b: e.b, passable: e.passable, through: e.through, via: e.via })) };
}
export const sameSet = (A, Bs, tol = 1e-3) => A.length === Bs.length && A.every((a) => Bs.some((b) => samePolygon(a, b, tol)));
const localFaces = (L) => L.faces().map((f) => f.outer);
export const ip = (poly) => innerPoint(poly, [], { m: 0.5 }).at.map(r3); // 기준점 규칙(ADR-0031 결정 2, m 0.5)
const wall = (id, path, kind = 'wall') => ({ id, kind, path, ...(kind === 'wall' ? { thickness: 0.2 } : {}) });
const v = (i, j) => `x${i}y${j}`;
// 실 이름 붙이기: 기준점 없는 모델을 한 번 읽어 face 마다 기준점을 놓는다(새 face 에 새 ID, ADR-0031 결정 1)
function nameFaces(m, prefix, parentOf = () => null) {
  const r = read({ ...m, spaces: [] });
  m.spaces = r.faces.map((f, k) => ({ id: `${prefix}${k + 1}`, at: ip(f.outer), parent: parentOf(f.outer) }));
  return m;
}
// 개구부: 숙주 경로 위 중심 좌표 c(경로 첫 꼭짓점에서 잰 거리)
const hostLen = (m, host, p) => { const e = m.edges.find((x) => x.id === host), A = m.vertices[e.path[0]]; return Math.hypot(p[0] - A[0], p[1] - A[1]); };
function opening(m, id, host, center, width, kind) {
  const e = m.edges.find((x) => x.id === host);
  return { id, host, from: e.path[0], s: r3(hostLen(m, host, center) - width / 2), width, fill: { kind, id: `${kind === 'door' ? 'D' : 'N'}${id}` }, center };
}
export function openingCenter(m, o) {
  const e = m.edges.find((x) => x.id === o.host), A = m.vertices[e.path[0]], Bv = m.vertices[e.path[1]];
  const L = Math.hypot(Bv[0] - A[0], Bv[1] - A[1]), t = (o.s + o.width / 2) / L;
  return [A[0] + (Bv[0] - A[0]) * t, A[1] + (Bv[1] - A[1]) * t];
}

// ---------- 기술자: 채광 면(패턴 159 의 결과 검사) ----------
// face 의 변 가운데 바깥에 닿는 변(변 중점에서 바깥쪽으로 0.05 옮긴 점이 어느 face 에도 없음)을 고르고,
// 그 변 위에 창이 있으면 그 변의 바깥 법선 방향을 '빛이 드는 면' 으로 센다.
export function litSides(m, faces) {
  const out = {};
  const ops = (m.openings ?? []).filter((o) => o.fill?.kind === 'window').map((o) => openingCenter(m, o));
  for (const f of faces) {
    const P = shoelace(f.outer) > 0 ? f.outer : [...f.outer].reverse();
    const ext = new Set(), lit = new Set();
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; // CCW 의 오른쪽 = 바깥
      const mid = [(a[0] + b[0]) / 2 + n[0] * 0.05, (a[1] + b[1]) / 2 + n[1] * 0.05];
      if (faces.some((g) => inPoly(mid, g.outer))) continue;
      const dir = `${Math.round(n[0])},${Math.round(n[1])}`;
      ext.add(dir);
      if (ops.some((c) => Math.abs((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1]) < 1e-6 && (c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1]) > 0 && (c[0] - b[0]) * (a[0] - b[0]) + (c[1] - b[1]) * (a[1] - b[1]) > 0)) lit.add(dir);
    }
    out[f.id] = { ext: ext.size, lit: lit.size };
  }
  return out;
}

// ================= A1. 패턴 159 두 면 채광 =================
// 시험 평면: 3×2 칸(3.6m), 실 여섯. 가운데 두 실은 바깥 면이 하나뿐이다.
export function pattern159() {
  const steps = [];
  const X = G, Y = [0, 3.6, 7.2];
  const m = { id: 'A159', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [] };
  X.forEach((x, i) => Y.forEach((y, j) => (m.vertices[v(i, j)] = [x, y])));
  m.edges.push(wall('WS', [v(0, 0), v(3, 0)]), wall('WE', [v(3, 0), v(3, 2)]), wall('WN', [v(0, 2), v(3, 2)]), wall('WW', [v(0, 0), v(0, 2)]));
  m.edges.push(wall('X1', [v(1, 0), v(1, 2)]), wall('X2', [v(2, 0), v(2, 2)]));
  m.edges.push(wall('Y1a', [v(0, 1), v(1, 1)]), wall('Y1b', [v(1, 1), v(2, 1)]), wall('Y1c', [v(2, 1), v(3, 1)]));
  const cells = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
  m.spaces = cells.map(([i, j], k) => ({ id: `S${k + 1}`, at: [X[i] + B / 2, Y[j] + B / 2] }));
  let r = read(m);
  steps.push({ key: 'a', model: clone(m), read: r, lit: litSides(m, r.faces), op: '시작: 실 6, 창 없음' });
  // 적용 조건(맥락): 바깥 면 < 2 인 실
  const ls = litSides(m, r.faces);
  const fail = Object.entries(ls).filter(([, x]) => x.ext < 2).map(([k]) => k);
  steps.push({ key: 'b', model: clone(m), read: r, lit: ls, fail, op: `적용 조건: 바깥 면 < 2 인 실 = ${fail.join('·')}` });
  // 해법 1: 바깥 면이 하나인 두 실을 합친다(사이 벽 Y1b 지우기) → 남북 두 면
  const before = clone(m);
  m.edges = m.edges.filter((e) => e.id !== 'Y1b');
  const merged = [[3.6, 0], [7.2, 0], [7.2, 7.2], [3.6, 7.2]];
  m.spaces = m.spaces.filter((s) => !fail.includes(s.id)).concat([{ id: 'S7', at: ip(merged), parent: fail }]);
  const L = new Local({ ...before, columns: [] }); L.begin(); L.removeEdge('Y1b'); const t = L.end();
  r = read(m);
  steps.push({ key: 'c', model: clone(m), read: r, lit: litSides(m, r.faces), op: `합치기(${fail.join('+')} → S7, 사이 벽 Y1b 지우기)`, local: { same: sameSet(localFaces(L), r.faces.map((f) => f.outer)), merges: t.events.filter((e) => e.type === 'mergeFace').length, he: t.he.size } });
  // 해법 2: 바깥 면마다 창 하나(폭 1.2, 칸 가운데)
  let n = 0;
  for (const c of [1.8, 5.4, 9.0]) { m.openings.push(opening(m, `W${++n}`, 'WS', [c, 0], 1.2, 'window')); m.openings.push(opening(m, `W${++n}`, 'WN', [c, 7.2], 1.2, 'window')); }
  for (const c of [1.8, 5.4]) { m.openings.push(opening(m, `W${++n}`, 'WW', [0, c], 1.2, 'window')); m.openings.push(opening(m, `W${++n}`, 'WE', [10.8, c], 1.2, 'window')); }
  r = read(m);
  const lit = litSides(m, r.faces);
  steps.push({ key: 'd', model: clone(m), read: r, lit, op: `뚫기(창 ×${n}, 바깥 면마다 하나)`, ok: Object.values(lit).every((x) => x.lit >= 2) });
  return steps;
}

// ================= A2. 패턴 112 현관 전이 + 힐리어 시험 평면 =================
// 3×3 칸 평면, 실 아홉. 문으로 나무 + 고리(S5-S4-S7-S8). 앞문 남쪽 S2, 뒷문 서쪽 S7.
export function basePlan() {
  const m = { id: 'H', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [] };
  G.forEach((x, i) => G.forEach((y, j) => (m.vertices[v(i, j)] = [x, y])));
  m.edges.push(wall('WS', [v(0, 0), v(3, 0)]), wall('WE', [v(3, 0), v(3, 3)]), wall('WN', [v(0, 3), v(3, 3)]), wall('WW', [v(0, 0), v(0, 3)]));
  for (const i of [1, 2]) for (const j of [0, 1, 2]) m.edges.push(wall(`X${i}${'abc'[j]}`, [v(i, j), v(i, j + 1)]));
  for (const j of [1, 2]) for (const i of [0, 1, 2]) m.edges.push(wall(`Y${j}${'abc'[i]}`, [v(i, j), v(i + 1, j)]));
  const names = ['방', '홀', '방', '식당', '거실', '서재', '부엌', '계단', '방'];
  let k = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { m.spaces.push({ id: `S${k + 1}`, at: [G[i] + B / 2, G[j] + B / 2], name: names[k] }); k++; }
  const doors = [['Y1b', [5.4, 3.6]], ['X1a', [3.6, 1.8]], ['X2a', [7.2, 1.8]], ['X1b', [3.6, 5.4]], ['X2b', [7.2, 5.4]], ['Y2b', [5.4, 7.2]], ['Y2a', [1.8, 7.2]], ['X1c', [3.6, 9.0]], ['X2c', [7.2, 9.0]]];
  doors.forEach(([h, c], i) => m.openings.push(opening(m, `I${i + 1}`, h, c, 0.9, 'door')));
  m.openings.push(opening(m, 'F1', 'WS', [5.4, 0], 1.0, 'door'), opening(m, 'F2', 'WW', [0, 9.0], 0.9, 'door'));
  return m;
}
export function pattern112() {
  const steps = [];
  const m = basePlan();
  let r = read(m);
  steps.push({ key: 'a', model: clone(m), read: r, op: '시작: 앞문 F1 이 홀 S2 로 바로 열린다' });
  // 쪼개기: S2 를 y = 1.5 의 벽 V 로 나눠 현관 S10(남) + 홀 S11(북). 국소 편집으로도
  const before = clone(m);
  m.vertices.v1 = [3.6, 1.5]; m.vertices.v2 = [7.2, 1.5];
  m.edges.push(wall('V', ['v1', 'v2']));
  m.spaces = m.spaces.filter((s) => s.id !== 'S2').concat([{ id: 'S10', at: [5.4, 0.75], name: '현관', parent: ['S2'] }, { id: 'S11', at: [5.4, 2.55], name: '홀', parent: ['S2'] }]);
  const L = new Local({ ...before, columns: [] });
  L.begin(); L.splitEdge('X1a', 'v1', [3.6, 1.5]); L.splitEdge('X2a', 'v2', [7.2, 1.5]); L.insertEdge('v1', 'v2', 'V'); const t = L.end();
  // 문 I2·I3 (S1·S3 쪽 문, 가운데 1.8) 은 이제 S11 쪽 조각 위에 있지 않다 → 홀 쪽으로 옮김(같은 숙주, s 만 바꿈)
  for (const id of ['I2', 'I3']) { const o = m.openings.find((x) => x.id === id); const c = [o.center[0], 2.55]; Object.assign(o, opening(m, id, o.host, c, 0.9, 'door')); }
  m.openings.push(opening(m, 'I10', 'V', [5.4, 1.5], 0.9, 'door'));
  r = read(m);
  steps.push({ key: 'b', model: clone(m), read: r, op: '쪼개기(벽 V, S2 → S10 현관 + S11 홀) + 뚫기(안문 I10, 앞문과 한 축), 옆방 문 I2·I3 을 홀 쪽으로', local: { same: sameSet(localFaces(L), r.faces.map((f) => f.outer)), splits: t.events.filter((e) => e.type === 'splitFace').length, he: t.he.size } });
  // 방향 바꾸기: 앞문을 서쪽 끝으로, 안문을 동쪽 끝으로 — 문 축이 어긋나 길이 꺾이고 시선이 막힌다
  const f1 = m.openings.find((x) => x.id === 'F1'); Object.assign(f1, opening(m, 'F1', 'WS', [4.3, 0], 1.0, 'door'));
  const i10 = m.openings.find((x) => x.id === 'I10'); Object.assign(i10, opening(m, 'I10', 'V', [6.5, 1.5], 0.9, 'door'));
  r = read(m);
  const offset = r3(Math.abs(openingCenter(m, m.openings.find((o) => o.id === 'I10'))[0] - openingCenter(m, f1)[0]));
  steps.push({ key: 'c', model: clone(m), read: r, op: `문 옮기기(F1·I10 의 s 만 바꿈), 문 축 어긋남 ${offset}m`, offset, offsetBefore: 0, sameGraph: JSON.stringify(steps[1].read.adjacency.map((e) => [e.a, e.b, e.passable])) === JSON.stringify(r.adjacency.map((e) => [e.a, e.b, e.passable])) });
  return steps;
}

// ================= H. 깊이·통합도 =================
// 그래프: 노드 = 실 + 외부(뿌리, carrier). 통행 = 문·트임이 있는 인접 쌍만, 인접 = 벽을 나누는 모든 쌍.
export function graph(rd, mode) {
  const nodes = [OUT, ...rd.faces.map((f) => f.id)];
  const E = rd.adjacency.filter((e) => (mode === 'adjacency' ? true : e.passable)).map((e) => [e.a, e.b]);
  return { nodes, E };
}
export function depths(g, root) {
  const d = Object.fromEntries(g.nodes.map((n) => [n, Infinity])); d[root] = 0;
  const q = [root];
  while (q.length) { const x = q.shift(); for (const [a, b] of g.E) for (const [p, s] of [[a, b], [b, a]]) if (p === x && d[s] === Infinity) { d[s] = d[x] + 1; q.push(s); } }
  return d;
}
// D_k: k 노드 다이아몬드 그래프 뿌리의 RA (Hillier & Hanson 1984 표의 닫힌 식으로 널리 쓰이는 꼴, 추정 C27)
export const Dk = (k) => (2 * (k * (Math.log2((k + 2) / 3) - 1) + 1)) / ((k - 1) * (k - 2));
export function syntax(rd, mode) {
  const g = graph(rd, mode), k = g.nodes.length;
  const rows = g.nodes.map((n) => {
    const d = depths(g, n), TD = Object.values(d).reduce((a, x) => a + x, 0), MD = TD / (k - 1), RA = (2 * (MD - 1)) / (k - 2), RRA = RA / Dk(k);
    return { id: n, depthFromOut: null, TD, MD: r3(MD), RA: r3(RA), RRA: r3(RRA), int: r3(1 / RRA) };
  });
  const d0 = depths(g, OUT);
  for (const r of rows) r.depthFromOut = d0[r.id];
  // 고리 수(독립 순환) = E − N + 1 (연결 그래프)
  return { mode, k, Dk: r3(Dk(k)), E: g.E.length, rings: g.E.length - k + 1, rows, edges: g.E };
}

// ================= E1. 아이젠만 이동 =================
// 9칸 격자 G1, 벽 끝 = 축 교점 이름(정의서 v0.5 벽 ends). 축을 옮기면 벽이 따라간다.
export function gridPlan(xs, ys, { y2 = null } = {}) {
  const m = { id: 'E', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [] };
  xs.forEach((x, i) => ys.forEach((y, j) => (m.vertices[v(i, j)] = [x, y])));
  m.edges.push(wall('WS', [v(0, 0), v(3, 0)]), wall('WE', [v(3, 0), v(3, 3)]), wall('WN', [v(0, 3), v(3, 3)]), wall('WW', [v(0, 0), v(0, 3)]));
  m.edges.push(wall('X1', [v(1, 0), v(1, 3)]), wall('X2', [v(2, 0), v(2, 3)]), wall('Y1', [v(0, 1), v(3, 1)]));
  if (y2 === null) m.edges.push(wall('Y2', [v(0, 2), v(3, 2)]));
  else { m.vertices.pL = [xs[0], y2]; m.vertices.pR = [xs[3], y2]; m.edges.push(wall('Y2', ['pL', 'pR'])); }
  let k = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) m.spaces.push({ id: `S${++k}`, at: [(xs[i] + xs[i + 1]) / 2, ((j === 2 && y2 !== null ? y2 : ys[j]) + (j === 1 && y2 !== null ? y2 : ys[j + 1])) / 2] });
  for (const s of m.spaces) s.at = s.at.map(r3);
  return m;
}
export function eisenmanShift() {
  const steps = [];
  const xs0 = [...G], ys0 = [...G];
  const m0 = gridPlan(xs0, ys0); const r0 = read(m0);
  steps.push({ key: 'a', model: m0, read: r0, axes: { x: xs0, y: ys0 }, op: '격자 놓기(9칸, 3.6) + 벽 세우기(끝 = 축 교점)' });
  // (b) 축 x2 를 +1.2 이동: 축 교점 x2y* 가 따라 움직인다 = 꼭짓점 옮기기
  const xs1 = [0, 3.6, 8.4, 10.8];
  const m1 = gridPlan(xs1, ys0); const r1 = read(m1);
  const L = new Local({ ...m0, columns: [] });
  const moves = Object.fromEntries([0, 1, 2, 3].map((j) => [v(2, j), [8.4, G[j]]]));
  // 축 x2 위의 교점 가운데 평면화가 만든 꼭짓점(벽이 끝나지 않는 X 교점)도 같은 자리에 있다 → 좌표로 찾는다
  for (const [k, p] of Object.entries(L.V)) if (Math.abs(p[0] - 7.2) < 1e-9 && !moves[k]) moves[k] = [8.4, p[1]];
  L.begin(); const kept = L.moveVertices(moves); const t = L.end();
  steps.push({ key: 'b', model: m1, read: r1, axes: { x: xs1, y: ys0 }, ghostX: [7.2], op: '축 옮기기(x2: 7.2 → 8.4), 벽은 축 교점을 따라감', local: { kept, same: sameSet(localFaces(L), r1.faces.map((f) => f.outer)), moved: Object.keys(moves).length, he: t.he.size } });
  // (c) 벽 Y2 만 축에서 0.6 벗어나게: 끝 = {ref: 축 y2, d: 0.6}
  const m2 = gridPlan(xs1, ys0, { y2: 7.8 }); const r2 = read(m2);
  steps.push({ key: 'c', model: m2, read: r2, axes: { x: xs1, y: ys0 }, ghostY: [7.2], op: '벽 Y2 이동: 끝 = {ref: 축 y2, d: 0.6}' });
  // (d) 축 y2 를 7.2 → 6.6 으로 다시 옮긴다: 참조 원본은 벽이 6.6 + 0.6 = 7.2 로 따라가고, 좌표 원본은 7.8 에 남는다
  const ys2 = [0, 3.6, 6.6, 10.8];
  const ref = gridPlan(xs1, ys2, { y2: 6.6 + 0.6 }), abs = gridPlan(xs1, ys2, { y2: 7.8 });
  const rr = read(ref), ra = read(abs);
  const gap = (m) => r3(m.vertices.pL[1] - 6.6);
  steps.push({ key: 'd', model: ref, read: rr, abs, absRead: ra, axes: { x: xs1, y: ys2 }, ghostY: [7.8], op: '축 옮기기(y2: 7.2 → 6.6): 참조 원본은 벽이 따라감', gapRef: gap(ref), gapAbs: gap(abs) });
  return steps;
}

// ================= E2. 아이젠만 회전·겹침 =================
// 9칸 G1 위에 45° 돌린 6×6 격자 G2(중심 5.4, 5.4)의 볼륨을 겹친다. 교차 = 두 벽 체계를 모두 남김, 덮기 = G2 안의 G1 벽을 지움.
const C0 = [5.4, 5.4], HALF = 3;
const rot = (p, deg) => { const a = (deg * Math.PI) / 180, x = p[0] - C0[0], y = p[1] - C0[1]; return [r3(C0[0] + x * Math.cos(a) - y * Math.sin(a)), r3(C0[1] + x * Math.sin(a) + y * Math.cos(a))]; };
export const G2 = (deg = 45) => [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]].map(([x, y]) => rot([C0[0] + x, C0[1] + y], deg));
// 선분을 볼록 다각형으로 자른 바깥 조각(덮기)
function outsideParts(a, b, poly) {
  const ts = [0, 1];
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i], d = poly[(i + 1) % poly.length];
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-12) continue;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    if (t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  const at = (t) => [r3(a[0] + (b[0] - a[0]) * t), r3(a[1] + (b[1] - a[1]) * t)];
  const parts = [];
  for (let i = 0; i + 1 < ts.length; i++) { const mid = at((ts[i] + ts[i + 1]) / 2); if (!inPoly(mid, poly)) parts.push([at(ts[i]), at(ts[i + 1])]); }
  return parts;
}
export function eisenmanRotate() {
  const steps = [];
  const g1 = gridPlan(G, G); const r0 = read(g1);
  steps.push({ key: 'a', model: g1, read: r0, op: '격자 G1(9칸) + 벽' });
  const sq = G2(45);
  steps.push({ key: 'b', model: g1, read: r0, g2: sq, op: '격자 G2 놓기(원점 5.4, 5.4, 회전 45°, 간격 6)' });
  // 교차: G2 의 네 변을 벽으로 더한다. 꼭짓점 = G2 의 축 교점
  const mx = clone(g1);
  sq.forEach((p, i) => (mx.vertices[`r${i}`] = p));
  mx.edges.push(wall('R', ['r0', 'r1', 'r2', 'r3', 'r0']));
  const inSq = (p) => inPoly(p, sq);
  const parentOf = (poly) => { const c = ip(poly); const g = r0.faces.find((f) => inPoly(c, f.outer)); return [g?.id, inSq(c) ? 'V(G2)' : null].filter(Boolean); };
  nameFaces(mx, 'T', parentOf);
  const rx = read(mx);
  // 국소 편집으로 시도: G2 의 첫 변을 넣는다(두 끝이 G1 의 face 안 → 교차)
  let localErr = null;
  // #47 Local 의 변 넣기는 두 끝이 같은 face 에 있어야 한다. 벽을 가로지르는 변(여기서는 x0y0 → x2y1)을 넣어 본다
  try { const L = new Local({ ...g1, columns: [] }); L.insertEdge('x0y0', 'x2y1', 'R'); } catch (e) { localErr = e.message; }
  steps.push({ key: 'c', model: mx, read: rx, g2: sq, op: `올리기(교차): G2 벽을 더함 → face ${rx.faces.length}`, localErr });
  // 덮기: G1 벽에서 G2 안쪽 조각을 지운다. 잘린 끝은 '변과 변의 교점' 이지만 지금은 좌표로만 적힌다
  const mo = { id: 'EO', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [] };
  let vn = 0; const vid = (p) => { const k = Object.entries(mo.vertices).find(([, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6)?.[0]; if (k) return k; const id = `p${++vn}`; mo.vertices[id] = p; return id; };
  let trimmed = 0;
  for (const e of g1.edges) {
    const a = g1.vertices[e.path[0]], b = g1.vertices[e.path[1]];
    const parts = outsideParts(a, b, sq);
    parts.forEach((pp, i) => mo.edges.push(wall(`${e.id}${parts.length > 1 ? '.' + (i + 1) : ''}`, [vid(pp[0]), vid(pp[1])])));
    trimmed += parts.flat().filter((p) => !G.includes(p[0]) || !G.includes(p[1])).length;
  }
  sq.forEach((p, i) => (mo.vertices[`r${i}`] = p));
  mo.edges.push(wall('R', ['r0', 'r1', 'r2', 'r3', 'r0']));
  nameFaces(mo, 'U', parentOf);
  const ro = read(mo);
  const vol = ro.faces.find((f) => samePolygon(f.outer, sq, 1e-3));
  steps.push({ key: 'd', model: mo, read: ro, g2: sq, op: `올리기(덮기): G2 안의 G1 벽을 지움 → face ${ro.faces.length}`, coordEnds: trimmed, volArea: vol?.area ?? null });
  return steps;
}
