#!/usr/bin/env node
// #54 계보 v2 번역 시험 I. 엔진 코드가 아니라 이 보고서의 그림과 비교표를 재현하는 최소 계산이다.
// 무엇을 하나
//   1. 뒤랑·팔라디오 문법·프레리 문법의 대표 규칙을 규칙 순서대로 우리 DSL 원본(꼭짓점, 벽·가상 경계, 개구부, 실 ID·기준점·라벨)에 적용한다.
//      단계마다 #38 dcel.mjs 의 build() 로 face 를 다시 계산하고, 국소 편집으로 옮겨지는 단계는 #47 edits.mjs 의 Local 로도 돌려 맞춘다.
//   2. 세 체계의 최종 평면을 #12 그림 1 의 좌표(../2026-12-08-formal-lineage/data.json)에서 뽑은 평면과 비교한다.
//      R0 = 3×3 칸 아홉(그림 1 (b) 의 홀 C 를 두 칸으로 되돌림), Ra = 그림 1 (a) 뒤랑, Rb = 그림 1 (b) 스티니.
//   3. 프레리: 벽난로 폭을 바꿨을 때 좌표 원본과 참조 원본(ref + d, D-030 꼴)이 어떻게 갈리는지 본다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .   → results.json, data.json
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, samePolygon } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local, innerPoint, inPoly, shoelace, r3 } from '../2026-12-12-dcel-local-edits/edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const clone = (x) => JSON.parse(JSON.stringify(x));
const B = 3.6, G = [0, 3.6, 7.2, 10.8]; // 3×3, 3.6m 간격(#12 그림 1 과 같은 평면)
const r2 = (x) => Math.round(x * 100) / 100;

// ---------- 읽기 ----------
function read(model) {
  if (!model.edges.length) return { faces: [], halfedges: 0 };
  const r = build({ ...model, columns: [] }); // 기둥은 face 를 바꾸지 않으므로 계산에서 뺀다(그림에는 그린다)
  const V = r.vertices;
  const faces = r.faces.filter((f) => f.outer).map((f) => {
    const s = model.spaces.find((x) => x.id === f.space);
    return { id: f.space, outer: f.outer.map((v) => V[v]), area: f.area, label: s?.label ?? null, name: s?.name ?? null, parent: s?.parent ?? null };
  });
  return { faces, halfedges: r.halfedges.length, adjacency: r.adjacency.map((e) => ({ a: e.a, b: e.b, passable: e.passable })) };
}
const sameSet = (A, Bs, tol = 1e-3) => A.length === Bs.length && A.every((a) => Bs.some((b) => samePolygon(a, b, tol)));
function coarsens(faces, cells) { // 각 face 가 R0 칸들의 합집합이고 모든 칸이 정확히 한 face 에 드는가
  const cen = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
  const hit = cells.map((c) => faces.filter((f) => inPoly(cen(c), f)).length);
  const areaOk = faces.every((f) => Math.abs(Math.abs(shoelace(f)) - cells.filter((c) => inPoly(cen(c), f)).reduce((s, c) => s + Math.abs(shoelace(c)), 0)) < 1e-3);
  return hit.every((n) => n === 1) && areaOk;
}
const localFaces = (L) => L.faces().map((f) => f.outer);

// ---------- #12 그림 1 에서 기준 평면 뽑기 ----------
const L12 = JSON.parse(readFileSync(join(DIR, '../2026-12-08-formal-lineage/data.json'), 'utf8'));
const P12 = L12.figures.find((f) => f.id === 'F1').panels;
const O12 = 1.1; // #12 그림의 축 원점
const toAxis = (poly) => { // 안목 다각형(벽 반두께 0.15 안쪽) → 축 윤곽, 원점 옮김
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.min(...xs) - 0.15 - O12, x1 = Math.max(...xs) + 0.15 - O12, y0 = Math.min(...ys) - 0.15 - O12, y1 = Math.max(...ys) + 0.15 - O12;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r3));
};
const Rb = P12[1].shapes.filter((s) => s.kind === 'polygon' && (s.role === 'space' || s.role === 'zone')).map((s) => toAxis(s.points));
const R0 = Rb.flatMap((p) => (p[2][1] - p[0][1] > B + 0.01 ? [[p[0], p[1], [p[1][0], p[0][1] + B], [p[0][0], p[0][1] + B]], [[p[0][0], p[0][1] + B], [p[1][0], p[0][1] + B], p[2], p[3]]] : [p])).map((p) => p.map((q) => q.map(r3)));
const cutA = P12[0].shapes.filter((s) => s.role === 'cut' && s.kind === 'polygon').flatMap((s) => s.points);
const Ra = {
  faces: [[[0, 0], [10.8, 0], [10.8, 10.8], [0, 10.8]]],
  outerFromCuts: [Math.min(...cutA.map((p) => p[0])) + 0.15 - O12, Math.max(...cutA.map((p) => p[0])) - 0.15 - O12].map(r3),
  columns: P12[0].shapes.filter((s) => s.kind === 'circle').map((s) => s.at.map((v) => r3(v - O12))),
  openingCenters: P12[0].shapes.filter((s) => s.role === 'opening').map((s) => [(s.points[0][0] + s.points[1][0]) / 2 - O12, (s.points[0][1] + s.points[1][1]) / 2 - O12].map(r3)),
};

// ---------- DSL 도우미 ----------
const gv = (i, j) => `g${i}${j}`;
const grid = () => Object.fromEntries(G.flatMap((x, i) => G.map((y, j) => [gv(i, j), [x, y]])));
const wall = (id, path, kind = 'wall') => ({ id, kind, path, ...(kind === 'wall' ? { thickness: 0.2 } : {}) });
const cellC = (i, j) => [G[i] + B / 2, G[j] + B / 2];
const ip = (poly) => innerPoint(poly, [], { m: 0.5 }).at.map(r3); // 기준점 규칙(ADR-0031 결정 2, m 0.5)
const perimeter = () => [wall('W1', [gv(0, 0), gv(3, 0)]), wall('W2', [gv(3, 0), gv(3, 3)]), wall('W3', [gv(3, 3), gv(0, 3)]), wall('W4', [gv(0, 3), gv(0, 0)])];
const usedVerts = (m) => { const u = new Set(m.edges.flatMap((e) => e.path)); for (const k of Object.keys(m.vertices)) if (!u.has(k)) delete m.vertices[k]; return m; };

// ================= 1. 뒤랑 =================
// D1 축: 같은 간격의 평행 축을 직교로 교차(질서 놓기). D2 벽은 축 위, 기둥은 교점 위(실체 액션, 통제 = 축).
// D3 개구부는 축 간격을 이등분한 새 축 위(우리: s = 간격/2 − 폭/2 로 계산되는 값). D2' 부분: 안쪽 축 위에도 벽 → 칸.
function durand() {
  const steps = [];
  let m = { id: 'DUR', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [], axes: { x: G, y: G } };
  steps.push({ key: 'D1', title: '축 놓기', model: clone(m), op: '질서 놓기: 격자(3×3, 간격 3.6)' });
  m.vertices = grid(); m.edges = perimeter(); usedVerts(m);
  m.spaces = [{ id: 'S1', at: [5.4, 5.4] }];
  steps.push({ key: 'D2', title: '벽은 축 위', model: clone(m), op: '벽 세우기 ×4 (경로 = 바깥 축 교점)' });
  m.columns = [[1, 1], [2, 1], [1, 2], [2, 2]].map(([i, j], k) => ({ id: `C${k + 1}`, at: [G[i], G[j]] }));
  // 개구부: 각 칸 가운데(이등분 축) — 남쪽 가운데는 주출입(1.2), 나머지 창(1.0). #12 그림 1 (a) 와 같은 자리
  const ops = [];
  for (const w of ['W1', 'W2', 'W3', 'W4']) for (const c of [1.8, 5.4, 9.0]) {
    const door = w === 'W1' && c === 5.4, width = door ? 1.2 : 1.0;
    ops.push({ id: `O${ops.length + 1}`, host: w, from: m.edges.find((e) => e.id === w).path[0], s: r3(c - width / 2), width, fill: { kind: door ? 'door' : 'window' }, bisector: c });
  }
  m.openings = ops;
  steps.push({ key: 'D3', title: '기둥은 교점, 개구부는 이등분 축', model: clone(m), op: '기둥 놓기 ×4 (축 교점) + 개구부 뚫기 ×12 (s = 간격/2 − 폭/2)' });
  // 부분: 안쪽 축 위에 벽 → 칸 아홉. 문은 칸 가운데(이등분 축)
  const before = clone(m);
  m.vertices = grid();
  m.edges.push(wall('WX1', [gv(1, 0), gv(1, 3)]), wall('WX2', [gv(2, 0), gv(2, 3)]), wall('WY1', [gv(0, 1), gv(3, 1)]), wall('WY2', [gv(0, 2), gv(3, 2)]));
  usedVerts(m);
  for (const w of ['WX1', 'WX2', 'WY1', 'WY2']) for (const c of [1.8, 5.4, 9.0]) m.openings.push({ id: `O${m.openings.length + 1}`, host: w, from: m.edges.find((e) => e.id === w).path[0], s: r3(c - 0.45), width: 0.9, fill: { kind: 'door' }, bisector: c });
  let n = 1;
  m.spaces = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) m.spaces.push({ id: `S${++n}`, at: cellC(i, j), parent: 'S1' });
  // 국소 편집으로도: 바깥 벽을 나누고, 안벽을 조각마다 넣는다(face 쪼개기 8번)
  const L = new Local({ ...before, columns: [] });
  const sp = [['W1', 'a1', [3.6, 0]], ['W1', 'a2', [7.2, 0]], ['W3', 'b1', [3.6, 10.8]], ['W3', 'b2', [7.2, 10.8]], ['W4', 'c1', [0, 3.6]], ['W4', 'c2', [0, 7.2]], ['W2', 'd1', [10.8, 3.6]], ['W2', 'd2', [10.8, 7.2]]];
  L.begin();
  for (const [e, v, p] of sp) L.splitEdge(e, v, p);
  L.insertEdge('a1', 'b1', 'WX1'); L.insertEdge('a2', 'b2', 'WX2');
  L.splitEdge('WX1', 'x11', [3.6, 3.6]); L.splitEdge('WX1', 'x12', [3.6, 7.2]); L.splitEdge('WX2', 'x21', [7.2, 3.6]); L.splitEdge('WX2', 'x22', [7.2, 7.2]);
  L.insertEdge('c1', 'x11', 'WY1'); L.insertEdge('x11', 'x21', 'WY1'); L.insertEdge('x21', 'd1', 'WY1');
  L.insertEdge('c2', 'x12', 'WY2'); L.insertEdge('x12', 'x22', 'WY2'); L.insertEdge('x22', 'd2', 'WY2');
  const t = L.end();
  steps.push({ key: 'D4', title: '부분: 안쪽 축 위의 벽', model: clone(m), op: '벽 세우기 ×4 (안쪽 축) + 문 ×12 (이등분 축) → 쪼개기', local: { faces: localFaces(L), splits: t.events.filter((e) => e.type === 'splitFace').length, he: t.he.size } });
  return steps;
}

// ================= 2. 팔라디오 문법 =================
// P1 초기 형태(원점 라벨 A, 남북축) + 격자 규칙(좌우 대칭 격자). P2 외벽(격자를 둘러쌈)과 벽 패턴(칸 = 라벨 B).
// P3 방 배치 규칙 12·13: 라벨 B 공간을 이어 C 로(대칭 보존). 우리: 합치기(사이 벽 지우기) + 라벨 바꾸기.
function palladio() {
  const steps = [];
  let m = { id: 'PAL', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [], axes: { x: [], y: [] }, sym: 5.4, labelA: [5.4, 0] };
  steps.push({ key: 'P0', title: '초기 형태: 원점 A', model: clone(m), op: '점 질서 놓기(원점 A) + 축 놓기(남북축)' });
  m.axes = { x: G, y: G };
  steps.push({ key: 'P1', title: '격자 규칙', model: clone(m), op: '질서 놓기: 격자 3×3 (남북축에 대칭)' });
  m.vertices = grid();
  m.edges = [...perimeter()];
  for (const [i, nm] of [[1, 'V1'], [2, 'V2']]) for (let j = 0; j < 3; j++) m.edges.push(wall(`${nm}${'abc'[j]}`, [gv(i, j), gv(i, j + 1)]));
  for (const [j, nm] of [[1, 'H1'], [2, 'H2']]) for (let i = 0; i < 3; i++) m.edges.push(wall(`${nm}${'abc'[i]}`, [gv(i, j), gv(i + 1, j)]));
  let n = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) m.spaces.push({ id: `S${++n}`, at: cellC(i, j), label: 'B' });
  steps.push({ key: 'P2', title: '외벽과 벽 패턴: 칸 B', model: clone(m), op: '벽 세우기(외벽 4 + 칸 사이 12, 경로 끝 = 축 교점) → 실 9, 라벨 B' });
  const before = clone(m);
  // 규칙 12·13 에 해당: 가운데 칸 S5 와 북쪽 가운데 칸 S8 을 잇는다 → 홀 C
  const a = m.spaces.find((s) => s.id === 'S5'), b = m.spaces.find((s) => s.id === 'S8');
  const applicable = a.label === 'B' && b.label === 'B';
  m.edges = m.edges.filter((e) => e.id !== 'H2b');
  const merged = [[3.6, 3.6], [7.2, 3.6], [7.2, 10.8], [3.6, 10.8]];
  m.spaces = m.spaces.filter((s) => s !== a && s !== b).concat([{ id: 'S10', at: ip(merged), label: 'C', parent: ['S5', 'S8'] }]);
  const L = new Local({ ...before, columns: [] });
  L.begin(); L.removeEdge('H2b'); const t = L.end();
  steps.push({ key: 'P3', title: '방 배치: B + B → C', model: clone(m), op: '합치기(사이 벽 H2b 지우기) + 라벨 B → C', applicable, local: { faces: localFaces(L), merges: t.events.filter((e) => e.type === 'mergeFace').length, he: t.he.size } });
  return steps;
}
const reflectX = (poly, c) => poly.map(([x, y]) => [r3(2 * c - x), y]);
const symmetric = (faces, c) => sameSet(faces.map((f) => f.outer), faces.map((f) => reflectX(f.outer, c)));

// ================= 3. 프레리 문법 =================
// K1 벽난로(규칙 1~2). K2 거실 영역(규칙 3~6): 벽난로를 둘러싼 칸. K3 의무 확장(규칙 8~11): 벽난로 가운데 1/3 에 맞춘 네 팔.
// K4 서비스·기능 영역(규칙 7, 12~18): 모서리 칸. 원본 두 가지로 적는다:
//   좌표 원본 = 지금 DSL(꼭짓점 좌표), 참조 원본 = 꼭짓점 좌표를 벽난로 면에서 잰 ref + d 로(D-030 꼴을 빌림, 제안 아님·시험용)
const FP0 = { id: 'FP', c: [5.4, 5.4], w: 1.2 };
// 참조: 거실 벽 = 벽난로 면 + w (벽난로가 거실 변의 가운데 1/3), 팔 깊이 = 3.6 (상수 d)
function prairieCoords(fp, depth = 3.6) {
  const half = fp.w / 2, xs = [fp.c[0] - half - fp.w - depth, fp.c[0] - half - fp.w, fp.c[0] + half + fp.w, fp.c[0] + half + fp.w + depth];
  const ys = [fp.c[1] - half - fp.w - depth, fp.c[1] - half - fp.w, fp.c[1] + half + fp.w, fp.c[1] + half + fp.w + depth];
  return { xs: xs.map(r3), ys: ys.map(r3) };
}
function prairieModel(stage, fp, coords) {
  const { xs, ys } = coords;
  const V = Object.fromEntries(xs.flatMap((x, i) => ys.map((y, j) => [gv(i, j), [x, y]])));
  const m = { id: 'PRA', tol: 0.001, vertices: V, edges: [], openings: [], spaces: [], columns: [], fp: clone(fp), axes: { x: [], y: [] } };
  if (stage >= 1) {
    m.edges.push(wall('L1', [gv(1, 1), gv(2, 1)], stage >= 2 ? 'virtual' : 'wall'), wall('L2', [gv(2, 1), gv(2, 2)], stage >= 2 ? 'virtual' : 'wall'), wall('L3', [gv(2, 2), gv(1, 2)], stage >= 2 ? 'virtual' : 'wall'), wall('L4', [gv(1, 2), gv(1, 1)], stage >= 2 ? 'virtual' : 'wall'));
    m.spaces.push({ id: 'S1', name: '거실', at: [(xs[1] + xs[2]) / 2, (ys[1] + ys[2]) / 2 - 1.2].map(r3), label: '거실' });
  }
  if (stage >= 2) { // 네 팔: 남 북 서 동
    m.edges.push(wall('KS', [gv(1, 1), gv(1, 0), gv(2, 0), gv(2, 1)]), wall('KN', [gv(1, 2), gv(1, 3), gv(2, 3), gv(2, 2)]), wall('KW', [gv(1, 1), gv(0, 1), gv(0, 2), gv(1, 2)]), wall('KE', [gv(2, 1), gv(3, 1), gv(3, 2), gv(2, 2)]));
    [['S2', 1, 0, '확장 남'], ['S3', 1, 2, '확장 북'], ['S4', 0, 1, '확장 서'], ['S5', 2, 1, '확장 동']].forEach(([id, i, j, nm]) => m.spaces.push({ id, name: nm, at: [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2].map(r3), label: '확장' }));
    m.openings.push({ id: 'OD', host: 'KS', from: gv(1, 1), s: r3(ys[1] - ys[0] + (xs[2] - xs[1]) / 2 - 0.6), width: 1.2, fill: { kind: 'door' } });
  }
  if (stage >= 3) { // 모서리: 서비스(북서) + 기능 영역
    m.edges.push(wall('Q1', [gv(1, 0), gv(0, 0), gv(0, 1)]), wall('Q2', [gv(2, 0), gv(3, 0), gv(3, 1)]), wall('Q3', [gv(3, 2), gv(3, 3), gv(2, 3)]), wall('Q4', [gv(1, 3), gv(0, 3), gv(0, 2)]));
    [['S6', 0, 0, '기능'], ['S7', 2, 0, '기능'], ['S8', 2, 2, '기능'], ['S9', 0, 2, '서비스']].forEach(([id, i, j, lb]) => m.spaces.push({ id, at: [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2].map(r3), label: lb }));
    const kn = m.edges.find((e) => e.id === 'KW'); m.openings.push({ id: 'OS', host: 'KW', from: gv(1, 1), s: r3(xs[1] - xs[0] + (ys[2] - ys[1]) + 0.9), width: 0.9, fill: { kind: 'door' } }); void kn;
  }
  return usedVerts(m);
}
function prairie() {
  const steps = [];
  const C = prairieCoords(FP0);
  const m0 = prairieModel(0, FP0, C); m0.vertices = {};
  steps.push({ key: 'K1', title: '벽난로', model: m0, op: '벽난로 놓기(원자 목록 밖: 부분 또는 기둥꼴 덩어리) + 국소 질서(중심선·면)' });
  steps.push({ key: 'K2', title: '거실 영역', model: prairieModel(1, FP0, C), op: '벽 세우기 ×4 (벽난로 면 + 1.2, 가운데 1/3)' });
  // 확장은 바깥 face 에 방을 덧붙인다: #47 Local 은 유계 face 끼리만 쪼갠다 → 시도하고 오류를 남긴다
  let localErr = null;
  try {
    const L = new Local({ ...prairieModel(1, FP0, C), columns: [] });
    L.insertEdge(gv(1, 1), 'n10', 'KS', 'wall', C.xs.length && [C.xs[1], C.ys[0]]);
    L.insertEdge('n10', 'n20', 'KS', 'wall', [C.xs[2], C.ys[0]]);
    L.insertEdge('n20', gv(2, 1), 'KS');
  } catch (e) { localErr = e.message; }
  steps.push({ key: 'K3', title: '의무 확장: 네 팔', model: prairieModel(2, FP0, C), op: '벽 세우기(팔 4, 바깥 face 에 덧붙이기) + 거실 벽 → 가상 경계(트임)', localErr });
  steps.push({ key: 'K4', title: '서비스·기능 영역', model: prairieModel(3, FP0, C), op: '벽 세우기(모서리 4, 바깥 face 에 덧붙이기) + 라벨(서비스·기능)' });
  return steps;
}
// 벽난로 폭 1.2 → 1.8: 좌표 원본은 벽난로만, 참조 원본은 거실·팔이 따라간다
function prairieMove() {
  const fp1 = { ...FP0, w: 1.8 };
  const C0 = prairieCoords(FP0), C1 = prairieCoords(fp1);
  const abs = prairieModel(3, fp1, C0); // 좌표 원본: 꼭짓점 좌표가 그대로
  const ref = prairieModel(3, fp1, C1); // 참조 원본: 꼭짓점 좌표를 다시 계산
  const midThird = (m) => { const L = m.vertices[gv(1, 1)], R = m.vertices[gv(2, 1)], side = R[0] - L[0]; return Math.abs(m.fp.w - side / 3) < 1e-6 && Math.abs(m.fp.c[0] - (L[0] + R[0]) / 2) < 1e-6; };
  // 참조 원본의 변화는 꼭짓점 옮기기 한 번(국소 편집)인가
  const L = new Local({ ...prairieModel(3, FP0, C0), columns: [] });
  const moves = {};
  for (const [k, p] of Object.entries(ref.vertices)) moves[k] = p;
  L.begin(); const kept = L.moveVertices(moves); const t = L.end();
  const full = read(ref);
  return {
    before: prairieModel(3, FP0, C0), abs, ref,
    absMidThird: midThird(abs), refMidThird: midThird(ref), beforeMidThird: midThird(prairieModel(3, FP0, C0)),
    topologyKept: kept, localSame: sameSet(localFaces(L), full.faces.map((f) => f.outer)), movedVertices: Object.keys(moves).length, he: t.he.size,
    side: [r3(C0.xs[2] - C0.xs[1]), r3(C1.xs[2] - C1.xs[1])], outer: [r3(C0.xs[3] - C0.xs[0]), r3(C1.xs[3] - C1.xs[0])],
  };
}

// ---------- 계산 ----------
const SYS = { durand: durand(), palladio: palladio(), prairie: prairie() };
for (const steps of Object.values(SYS)) for (const s of steps) {
  s.read = read(s.model);
  if (s.local) s.local.same = sameSet(s.local.faces, s.read.faces.map((f) => f.outer));
}
const fin = (k) => SYS[k][SYS[k].length - 1].read.faces.map((f) => f.outer);
const D = SYS.durand, P = SYS.palladio, K = SYS.prairie;
const d3 = D[2].model;
const results = {
  note: 'gen.mjs 가 쓴다. 좌표는 m, 축 원점 (0,0). #12 그림 1 좌표는 원점을 1.1 옮기고 안목(벽 반두께 0.15)을 축 윤곽으로 넓혀 읽었다.',
  references: { R0: R0, Ra, Rb },
  steps: Object.fromEntries(Object.entries(SYS).map(([k, st]) => [k, st.map((s) => ({
    key: s.key, title: s.title, op: s.op, faces: s.read.faces.map((f) => ({ id: f.id, label: f.label, name: f.name, parent: f.parent, area: f.area, outer: f.outer })),
    halfedges: s.read.halfedges, ...(s.local ? { local: { same: s.local.same, he: s.local.he, splits: s.local.splits, merges: s.local.merges } } : {}), ...(s.localErr !== undefined ? { localError: s.localErr } : {}), ...(s.applicable !== undefined ? { ruleApplicable: s.applicable } : {}),
  }))])),
  compare: {
    durand: {
      atD3_vs_Ra: { faces: sameSet(D[2].read.faces.map((f) => f.outer), Ra.faces), columns: sameSet(d3.columns.map((c) => [c.at]), Ra.columns.map((c) => [c])), openingsOnBisectors: d3.openings.every((o) => [1.8, 5.4, 9.0].includes(o.bisector)), ra11OpeningsOnBisectors: Ra.openingCenters.every(([x, y]) => [1.8, 5.4, 9].some((c) => Math.abs(x - c) < 1e-6 || Math.abs(y - c) < 1e-6)), raOuter: Ra.outerFromCuts },
      final_vs_R0: { sameFaces: sameSet(fin('durand'), R0), coarsensR0: coarsens(fin('durand'), R0) },
      final_vs_Rb: { sameFaces: sameSet(fin('durand'), Rb) },
    },
    palladio: {
      final_vs_Rb: { sameFaces: sameSet(fin('palladio'), Rb), coarsensR0: coarsens(fin('palladio'), R0) },
      P2_vs_R0: { sameFaces: sameSet(P[2].read.faces.map((f) => f.outer), R0) },
      symmetry: { P2: symmetric(P[2].read.faces, 5.4), P3: symmetric(P[3].read.faces, 5.4) },
    },
    prairie: {
      final_vs_R0: { sameFaces: sameSet(fin('prairie'), R0), coarsensR0: coarsens(fin('prairie'), R0) },
      K3_cross: { faces: K[2].read.faces.length, coarsensR0Subset: K[2].read.faces.every((f) => R0.some((c) => samePolygon(c, f.outer, 1e-3))) },
    },
  },
  prairieMove: null,
};
const PM = prairieMove();
results.prairieMove = { absMidThird: PM.absMidThird, refMidThird: PM.refMidThird, beforeMidThird: PM.beforeMidThird, topologyKept: PM.topologyKept, localSame: PM.localSame, movedVertices: PM.movedVertices, halfedgesTouched: PM.he, livingSide: PM.side, outerSide: PM.outer };
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

// ================= 그림 =================
const O = 1.1, PW = 13, PH = 13.4;
const T = (p, o = O) => [r2(p[0] + o), r2(p[1] + o)];
const unit = (a) => { const l = Math.hypot(a[0], a[1]); return [a[0] / l, a[1] / l]; };
function rectAlong(A, Bp, h) { const u = unit([Bp[0] - A[0], Bp[1] - A[1]]), n = [-u[1] * h, u[0] * h]; return [[A[0] + n[0], A[1] + n[1]], [Bp[0] + n[0], Bp[1] + n[1]], [Bp[0] - n[0], Bp[1] - n[1]], [A[0] - n[0], A[1] - n[1]]]; }
function wallShapes(m, { accent = [], o = O } = {}) {
  const out = [], V = m.vertices;
  for (const e of m.edges) {
    const pts = e.path.map((v) => V[v]);
    if (e.kind === 'virtual') { out.push({ kind: 'polyline', points: pts.map((p) => T(p, o)), role: 'note' }); continue; }
    let acc = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const A = pts[i], Bp = pts[i + 1], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), u = unit([Bp[0] - A[0], Bp[1] - A[1]]), at = (s) => [A[0] + u[0] * s, A[1] + u[1] * s];
      const ops = (m.openings ?? []).filter((op) => op.host === e.id).map((op) => [op.s - acc, op.s - acc + op.width]).filter(([s0]) => s0 >= -1e-9 && s0 < L - 1e-9).sort((a, b) => a[0] - b[0]);
      let t0 = 0; const role = accent.includes(e.id) ? 'accent' : 'cut';
      for (const [s0, s1] of ops) { if (s0 > t0 + 1e-6) out.push({ kind: 'polygon', points: rectAlong(at(t0), at(s0), 0.1).map((p) => T(p, o)), role }); out.push({ kind: 'polyline', points: [T(at(s0), o), T(at(s1), o)], role: 'opening' }); t0 = s1; }
      if (L > t0 + 1e-6) out.push({ kind: 'polygon', points: rectAlong(at(t0), at(L), 0.1).map((p) => T(p, o)), role });
      acc += L;
    }
  }
  return out;
}
function axisShapes(xs, ys, { role = 'axis', o = O, lo = -0.8, hi = 11.6 } = {}) {
  return [...xs.map((x) => ({ kind: 'polyline', role, points: [T([x, lo], o), T([x, hi], o)] })), ...ys.map((y) => ({ kind: 'polyline', role, points: [T([lo, y], o), T([hi, y], o)] }))];
}
function faceShapes(st, { zone = [], o = O, text = true } = {}) {
  const out = [];
  for (const f of st.read.faces) {
    out.push({ kind: 'polygon', role: zone.includes(f.id) ? 'zone' : 'space', points: f.outer.map((p) => T(p, o)) });
    const s = st.model.spaces.find((x) => x.id === f.id);
    if (s && text) {
      out.push({ kind: 'dot', at: T(s.at, o) }, { kind: 'text', at: T([s.at[0], s.at[1] + 0.55], o), text: f.id, size: 's' });
      if (f.label) out.push({ kind: 'text', at: T([s.at[0], s.at[1] - 0.85], o), text: f.label, size: 's' });
    }
  }
  return out;
}
const colShapes = (m, o = O) => (m.columns ?? []).map((c) => ({ kind: 'circle', role: 'cut', at: T(c.at, o), r: 0.28 }));
const fpShapes = (fp, { o = O, order = true, ghostFp = null } = {}) => {
  const h = fp.w / 2, [cx, cy] = fp.c, out = [];
  if (ghostFp) { const g = ghostFp.w / 2; out.push({ kind: 'polygon', role: 'ghost', points: [[cx - g, cy - g], [cx + g, cy - g], [cx + g, cy + g], [cx - g, cy + g]].map((p) => T(p, o)) }); }
  out.push({ kind: 'polygon', role: order ? 'mass' : 'cut', points: [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]].map((p) => T(p, o)) });
  if (order) {
    out.push({ kind: 'polyline', role: 'axis', points: [T([cx, cy - 5.9], o), T([cx, cy + 5.9], o)] }, { kind: 'polyline', role: 'axis', points: [T([cx - 5.9, cy], o), T([cx + 5.9, cy], o)] });
    for (const x of [cx - h, cx + h]) out.push({ kind: 'polyline', role: 'accent', points: [T([x, cy - 5.9], o), T([x, cy - h - 0.2], o)] });
  }
  return out;
};
const cap = (t) => ({ kind: 'text', at: [6.5, 12.85], text: t, size: 's' });

// F1 뒤랑
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 1. 뒤랑의 규칙 순서로 같은 3×3 평면(3.6m 간격)을 DCEL 스크립트로 생성한 네 단계(gen.mjs, results.json 의 steps.durand). (a) 축: 같은 간격의 축을 직교로 교차시킨다. 실체는 아직 없고 face 도 없다. (b) 벽은 축 위: 바깥 축 위에 벽 넷을 세우면 실 S1 하나(116.64㎡). (c) 기둥은 교점, 개구부는 간격을 이등분한 축(가는 선) 위: face 는 그대로다. 이 상태가 #12 그림 1 (a) 와 face·기둥 자리·개구부 중심이 같다. (d) 부분: 안쪽 축 위에도 벽을 세우면 실 아홉(각 12.96㎡)이 되고, 국소 편집(face 쪼개기 ${D[3].local.splits}번, half-edge ${D[3].local.he}개)의 결과가 원본에서 다시 계산한 결과와 같다. 근거 C1~C4, C25.`,
  panels: D.map((st, i) => ({
    title: ['축', '벽은 축 위', '기둥·개구부', '부분: 칸 아홉'][i], width: PW, height: PH,
    shapes: [...axisShapes(G, G), ...(i === 2 || i === 3 ? axisShapes([1.8, 5.4, 9.0], [1.8, 5.4, 9.0], { role: 'grid', lo: -0.5, hi: 11.3 }) : []), ...faceShapes(st, { zone: i === 3 ? st.read.faces.map((f) => f.id) : [], text: i !== 3 || true }), ...wallShapes(st.model, { accent: i === 3 ? ['WX1', 'WX2', 'WY1', 'WY2'] : [] }), ...colShapes(st.model), cap(['질서 놓기', '실체: 벽 → 실 S1', '기둥·개구부: face 그대로', '쪼개기 → 실 9'][i])],
  })),
};
// F2 팔라디오
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 2. 스티니·미첼 팔라디오 문법의 단계 순서로 같은 평면을 생성한 네 단계(steps.palladio). (a) 초기 형태: 원점의 라벨 A 와 그것을 지나는 남북축. 우리 말로 점 질서와 축 놓기. (b) 격자 규칙: 남북축에 대칭인 3×3 격자. 원 문법의 칸은 벽 두께만큼 떨어진 직사각형이고, 우리는 축 윤곽(ADR-0016)으로 읽는다. (c) 외벽과 벽 패턴: 칸마다 실이 생기고 라벨 B 가 붙는다(실 9). (d) 방 배치 규칙 12·13: 라벨 B 인 가운데 칸 S5 와 북쪽 칸 S8 을 이어 홀 C(S10, 부모 S5·S8, 파란 영역)를 만든다. 우리 말로 사이 벽 H2b(흐린 선 자리)를 지우는 합치기다. 국소 편집 결과(face 합치기 ${P[3].local.merges}번, half-edge ${P[3].local.he}개)가 다시 계산한 결과와 같고, 최종 평면은 #12 그림 1 (b) 와 face 여덟이 모두 같다. 남북축 대칭은 (c)(d) 모두 스크립트로 확인했지만 DSL 에는 그 조건을 적을 칸이 없다. 근거 C6~C10, C26.`,
  panels: P.map((st, i) => ({
    title: ['초기 형태: 원점 A', '격자 규칙', '외벽·벽 패턴: B', '방 배치: B + B → C'][i], width: PW, height: PH,
    shapes: [
      ...(i === 0 ? [{ kind: 'polyline', role: 'axis', points: [T([5.4, -0.8]), T([5.4, 11.6])] }] : axisShapes(G, G, { role: i === 1 ? 'axis' : 'grid' })),
      ...(i >= 1 ? [{ kind: 'polyline', role: 'axis', points: [T([5.4, -0.8]), T([5.4, 11.6])] }] : []),
      ...faceShapes(st, { zone: i === 3 ? ['S10'] : [] }), ...wallShapes(st.model),
      ...(i === 3 ? [{ kind: 'polyline', role: 'ghost', points: [T([3.6, 7.2]), T([7.2, 7.2])] }] : []),
      { kind: 'dot', at: T([5.4, 0]), text: 'A', role: 'accent' },
      cap(['점 질서 + 축', '대칭 격자', '실 9, 라벨 B', '합치기 → 홀 C'][i]),
    ],
  })),
};
// F3 프레리
const KC = prairieCoords(FP0);
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 3. 코닝·아이젠버그 프레리 문법의 규칙 순서로 같은 평면을 생성한 네 단계(steps.prairie). (a) 벽난로(규칙 1~2): 1.2m 덩어리와 그것이 데리고 다니는 중심선(일점쇄선)·면(파란 짧은 선). (b) 거실 영역(규칙 3~6): 벽난로 면에서 1.2 떨어진 벽 넷, 곧 벽난로가 거실 변의 가운데 1/3 에 놓인다. 거실 S1 하나. (c) 의무 확장(규칙 8~11): 가운데 1/3 에 맞춘 네 팔(십자). 거실과 팔 사이는 트인 경계(가는 선)다. 바깥 face 에 방을 덧붙이는 이 단계는 #47 국소 편집이 다루지 못해 원본에서 다시 계산했다. (d) 서비스·기능 영역(규칙 7, 12~18): 모서리 넷을 채워 실 아홉. 최종 face 아홉이 R0(#12 그림 1 의 3×3 칸)과 모두 같다. 기능 배정은 해설 자료 수준으로만 옮겼다. 근거 C11~C14, C27.`,
  panels: K.map((st, i) => ({
    title: ['벽난로', '거실 영역', '의무 확장: 십자', '서비스·기능 영역'][i], width: PW, height: PH,
    shapes: [...faceShapes(st, { zone: i === 2 ? ['S2', 'S3', 'S4', 'S5'] : i === 3 ? ['S6', 'S7', 'S8', 'S9'] : [] }), ...wallShapes(st.model), ...fpShapes(FP0, { order: true }), cap(['실체 + 국소 질서', '벽난로 면 + 1.2', '덧붙이기(다시 계산)', '실 9 = R0'][i])],
  })),
};
// F4 프레리: 벽난로 폭 바꾸기
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true,
  caption: `그림 4. 벽난로 폭을 1.2 에서 1.8 로 바꿨을 때(results.json 의 prairieMove). (a) 처음: 벽난로가 거실 변(${PM.side[0]})의 가운데 1/3 이다. (b) 지금 DSL(꼭짓점 좌표가 원본): 벽난로만 커지고 거실과 팔은 그대로다. 흐린 사각형이 이전 벽난로다. "가운데 1/3" 이 깨졌는데 알릴 칸이 없다. (c) 참조 원본(꼭짓점을 벽난로 면 + d 로 계산, D-030 꼴을 빌린 시험): 거실 변이 ${PM.side[1]}, 바깥이 ${PM.outer[1]} 로 따라가고 가운데 1/3 이 지켜진다. 이 변화는 꼭짓점 ${PM.movedVertices}개를 옮기는 국소 편집 한 번이고 위상이 그대로다(다시 계산한 결과와 같음). 근거 C13, C28, C31.`,
  panels: [
    { title: '처음: 폭 1.2', st: PM.before, fp: FP0 },
    { title: '좌표 원본: 벽난로만', st: PM.abs, fp: { ...FP0, w: 1.8 }, ghost: FP0 },
    { title: '참조 원본: 따라감', st: PM.ref, fp: { ...FP0, w: 1.8 }, ghost: FP0 },
  ].map((p, i) => ({
    title: p.title, width: 14, height: 14.8,
    shapes: [...read(p.st).faces.map((f) => ({ kind: 'polygon', role: i === 2 ? 'zone' : 'space', points: f.outer.map((q) => T(q, 1.6)) })), ...wallShapes(p.st, { o: 1.6 }), ...fpShapes(p.fp, { o: 1.6, order: false, ghostFp: p.ghost }), { kind: 'text', at: [7, 14.3], text: [`가운데 1/3: 예`, `가운데 1/3: ${PM.absMidThird ? '예' : '아니오'}`, `가운데 1/3: ${PM.refMidThird ? '예' : '아니오'}`][i], size: 's', role: i === 1 ? 'accent' : undefined }],
  })),
};
// F5 번역 판정 대응도 (diagram)
const verdict = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8')).verdicts;
const roleOf = { '그대로': 'mass', '우회': 'zone', '못 옮김': 'accent' };
const F5shapes = [];
const colX = { 뒤랑: 0.4, 팔라디오: 7.2, 프레리: 14.0 };
const byS = {};
for (const v of verdict) (byS[v.sys] ||= []).push(v);
for (const [sys, rows] of Object.entries(byS)) {
  F5shapes.push({ kind: 'text', at: [colX[sys] + 3.2, 13.4], text: sys, size: 'l' });
  rows.forEach((v, k) => {
    const y0 = 11.6 - k * 3.7, x0 = colX[sys];
    F5shapes.push({ kind: 'polygon', role: roleOf[v.v], points: [[x0, y0 - 2.3], [x0 + 6.4, y0 - 2.3], [x0 + 6.4, y0 + 0.9], [x0, y0 + 0.9]].map((p) => p.map(r2)) });
    F5shapes.push({ kind: 'text', at: [x0 + 3.2, y0 + 0.1], text: v.rule, size: 's' });
    F5shapes.push({ kind: 'text', at: [x0 + 3.2, y0 - 0.8], text: v.our, size: 's' });
    F5shapes.push({ kind: 'text', at: [x0 + 3.2, y0 - 1.7], text: `${v.v}${v.miss ? ': ' + v.miss : ''}`, size: 's' });
  });
}
F5shapes.push({ kind: 'polygon', role: 'mass', points: [[0.4, 0.6], [1.2, 0.6], [1.2, 1.2], [0.4, 1.2]] }, { kind: 'text', at: [1.5, 0.75], text: '그대로', size: 's', anchor: 'start' });
F5shapes.push({ kind: 'polygon', role: 'zone', points: [[5, 0.6], [5.8, 0.6], [5.8, 1.2], [5, 1.2]] }, { kind: 'text', at: [6.1, 0.75], text: '우회', size: 's', anchor: 'start' });
F5shapes.push({ kind: 'polygon', role: 'accent', points: [[9, 0.6], [9.8, 0.6], [9.8, 1.2], [9, 1.2]] }, { kind: 'text', at: [10.1, 0.75], text: '못 옮김', size: 's', anchor: 'start' });
const F5 = {
  id: 'F5', view: 'diagram', units: 'm', wide: true, width: 20.8, height: 14.2,
  caption: '그림 5. 번역 판정 한눈에 보기(표 1 을 그림으로). 상자 하나가 규칙 하나이고, 위에서 아래로 그 체계의 규칙 순서다. 상자 안은 원 규칙 → 우리 액션 → 판정과 빠진 것. 회색은 그대로 옮겨짐, 파란 채움은 우회해서 옮겨짐, 파란 테두리는 못 옮김이다. 뒤랑에서 프레리로 갈수록 통제가 질서 요소에서 실체로 옮겨 간다. 못 옮김은 세 체계에 고루 있고 빠진 것은 체계마다 다르다. 근거 C1~C14.',
  shapes: F5shapes,
};
// F6 실체가 데리고 다니는 국소 질서: 세 장치 비교
const F6 = {
  id: 'F6', view: 'plan', units: 'm', wide: true,
  caption: '그림 6. "실체가 데리고 다니는 국소 질서" 세 장치를 같은 축척으로 나란히 놓았다. (a) 판의 0점(D-030, ADR-0032 초안): 받침(기둥) 바깥 면에서 0점 선(파란 선)이 계산되고, 덧붙이는 영역(파란 영역)은 그 0점에서 잰 d 다. 받침을 옮기면 판이 따라간다. (b) 프레리 벽난로를 같은 꼴로 적은 것: 벽난로 면이 0점, 거실 벽은 그 면에서 잰 d = 1.2 다. #12 결정 1 A안(핵이 국소 질서를 데리고 다니고 방은 그 국소 질서를 따른다)과 구조가 같다. (c) 실의 기준점(D-016, ADR-0024·0031 초안): 점은 face 에 이름을 붙일 뿐 다른 요소의 자리를 정하지 않는다(화살표가 face 로만 간다). 그래서 (a)(b)는 같은 장치, (c)는 다른 장치다. 치수는 예시. 근거 C15~C18.',
  panels: [
    { title: '판의 0점 (D-030)', width: 9, height: 8, shapes: [
      ...[[2, 2], [6, 2], [2, 6], [6, 6]].map((c) => ({ kind: 'circle', role: 'cut', at: c, r: 0.25 })),
      { kind: 'polygon', role: 'space', points: [[1.75, 1.75], [6.25, 1.75], [6.25, 6.25], [1.75, 6.25]] },
      { kind: 'polyline', role: 'accent', points: [[6.25, 0.9], [6.25, 7.1]] },
      { kind: 'polygon', role: 'zone', points: [[6.25, 2.6], [7.85, 2.6], [7.85, 5.4], [6.25, 5.4]] },
      { kind: 'dim', points: [[6.25, 5.9], [7.85, 5.9]], offset: 0.3, text: 'd' },
      { kind: 'text', at: [6.25, 0.5], text: '0점 = 받침 면', size: 's' },
    ] },
    { title: '벽난로 면 + d', width: 9, height: 8, shapes: [
      { kind: 'polygon', role: 'mass', points: [[3.9, 3.4], [5.1, 3.4], [5.1, 4.6], [3.9, 4.6]] },
      { kind: 'polyline', role: 'accent', points: [[5.1, 0.9], [5.1, 7.1]] },
      { kind: 'polygon', role: 'cut', points: [[6.2, 1.9], [6.4, 1.9], [6.4, 6.1], [6.2, 6.1]] },
      { kind: 'polygon', role: 'cut', points: [[2.6, 1.9], [2.8, 1.9], [2.8, 6.1], [2.6, 6.1]] },
      { kind: 'dim', points: [[5.1, 2.4], [6.3, 2.4]], offset: -0.3, text: 'd 1.2' },
      { kind: 'arrow', points: [[5.2, 5.4], [6.1, 5.4]], role: 'accent' },
      { kind: 'text', at: [5.1, 0.5], text: '0점 = 벽난로 면', size: 's' },
    ] },
    { title: '실의 기준점 (D-016)', width: 9, height: 8, shapes: [
      { kind: 'polygon', role: 'space', points: [[1.5, 1.5], [7.5, 1.5], [7.5, 6.5], [1.5, 6.5]] },
      ...rectAlong([1.5, 1.5], [7.5, 1.5], 0.1).length ? [{ kind: 'polygon', role: 'cut', points: rectAlong([1.4, 1.5], [7.6, 1.5], 0.1) }, { kind: 'polygon', role: 'cut', points: rectAlong([1.4, 6.5], [7.6, 6.5], 0.1) }, { kind: 'polygon', role: 'cut', points: rectAlong([1.5, 1.4], [1.5, 6.6], 0.1) }, { kind: 'polygon', role: 'cut', points: rectAlong([7.5, 1.4], [7.5, 6.6], 0.1) }] : [],
      { kind: 'dot', at: [4.5, 4], text: 'S1 기준점' },
      { kind: 'arrow', points: [[4.5, 3.6], [4.5, 2.2]], role: 'note', text: '이름만', textAt: [5.6, 2.8] },
      { kind: 'text', at: [4.5, 0.5], text: '통제 없음, 이름 닻', size: 's' },
    ] },
  ],
};

// ---------- data.json ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const R = results.compare;
const fill = (x) => typeof x === 'string' ? x
  .replaceAll('{{dRa}}', R.durand.atD3_vs_Ra.faces && R.durand.atD3_vs_Ra.columns && R.durand.atD3_vs_Ra.openingsOnBisectors ? '같다' : '다르다')
  .replaceAll('{{dR0}}', R.durand.final_vs_R0.sameFaces ? '같다' : '다르다')
  .replaceAll('{{pRb}}', R.palladio.final_vs_Rb.sameFaces ? '같다' : '다르다')
  .replaceAll('{{kR0}}', R.prairie.final_vs_R0.sameFaces ? '같다' : '다르다')
  .replaceAll('{{kErr}}', K[2].localErr ? '오류' : '성공') : x;
const tableCmp = {
  caption: '표 2. 최종 평면 비교(results.json 의 compare). R0 = #12 그림 1 의 3×3 칸 아홉(그림 1 (b) 홀 C 를 두 칸으로 되돌림), Ra·Rb = #12 그림 1 (a)·(b). "R0 의 합" 은 각 face 가 R0 칸들의 합집합이고 모든 칸이 한 번씩 쓰였다는 뜻. 국소 편집 열은 #47 Local 결과가 원본에서 다시 계산한 face 와 같은가',
  head: ['체계', '단계', 'face 수', '국소 편집 = 다시 계산', '#12 그림 1 과', 'R0 의 합'],
  rows: [
    ['뒤랑', '(c) 기둥·개구부', String(D[2].read.faces.length), '해당 없음(face 그대로)', `Ra 와 ${R.durand.atD3_vs_Ra.faces && R.durand.atD3_vs_Ra.columns ? '같음' : '다름'}(face, 기둥 4, 개구부 중심이 이등분 축 위)`, '예(R0 아홉의 합 하나)'],
    ['뒤랑', '(d) 칸 아홉', String(D[3].read.faces.length), D[3].local.same ? '같음' : '다름', `R0 와 ${R.durand.final_vs_R0.sameFaces ? '같음' : '다름'}`, R.durand.final_vs_R0.coarsensR0 ? '예' : '아니오'],
    ['팔라디오', '(c) 칸 B', String(P[2].read.faces.length), '해당 없음', `R0 와 ${R.palladio.P2_vs_R0.sameFaces ? '같음' : '다름'}`, '예'],
    ['팔라디오', '(d) 홀 C', String(P[3].read.faces.length), P[3].local.same ? '같음' : '다름', `Rb 와 ${R.palladio.final_vs_Rb.sameFaces ? '같음' : '다름'}`, R.palladio.final_vs_Rb.coarsensR0 ? '예' : '아니오'],
    ['프레리', '(c) 십자', String(K[2].read.faces.length), `시도: 오류(${K[2].localErr ? '바깥 face 쪼개기 미지원' : '없음'})`, '해당 없음(R0 칸 다섯)', R.prairie.K3_cross.coarsensR0Subset ? '부분(칸 다섯)' : '아니오'],
    ['프레리', '(d) 칸 아홉', String(K[3].read.faces.length), '시도하지 않음(덧붙이기)', `R0 와 ${R.prairie.final_vs_R0.sameFaces ? '같음' : '다름'}`, R.prairie.final_vs_R0.coarsensR0 ? '예' : '아니오'],
  ],
};
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen === 'cmp' ? { table: tableCmp } : typeof b === 'string' ? fill(b) : b));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract); art.conclusion = art.conclusion.map(fill);
const { verdicts, ...rest } = art; void verdicts;
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...rest, figures: [F1, F2, F3, F4, F5, F6] }, null, 1) + '\n');
console.log(JSON.stringify(results.compare, null, 1), JSON.stringify(results.prairieMove), K[2].localErr);
