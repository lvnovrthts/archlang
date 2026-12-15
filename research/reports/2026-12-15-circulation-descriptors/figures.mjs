#!/usr/bin/env node
// #66 K2 동선·깊이 기술자 v0: 계산값과 도판을 만든다. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 1) 판상형 평면 둘을 #38 DCEL 입력 형식으로 적고 build() 로 실·인접·통행을 계산한다.
//    A = #56 그림 3 의 3베이 단위 평면(같은 입력, 평균 깊이 2.63 재현), B = 4베이 복도형(현관 팬트리 고리 하나, 예시 치수).
// 2) 통행 그래프(실 = 점, 문·열린 경계 = 변, 외부 제외)에서 동선 측정값을 모두 계산한다:
//    깊이(기준 실), 총·평균 깊이, RA·RRA·통합도(Hillier & Hanson), 통제값, 공간 유형 a·b·c·d(Hillier 1996),
//    기준 실에서의 단순 경로 수, 통과 부담(최단 경로 사이 중심성), 평면 고리 수 μ = E − V + 1.
// 3) #47 국소 편집 셋(꼭짓점 옮기기, 문 더하기, 실 쪼개기)을 #47 Local 로 DCEL 에 적용하고, 전체 재계산과 통행 그래프를 대조한다.
//    측정값마다 '다시 계산 규칙'(영향 범위)을 돌려 다시 계산한 실 수를 세고, 전체 재계산 값과 같은지 확인한다.
// 실행: node figures.mjs  → results.json, data.json(article.json + figures) 을 쓴다. 이어서 node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local } from '../2026-12-12-dcel-local-edits/edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
const f2 = (x) => r2(x).toFixed(2);
const clone = (x) => JSON.parse(JSON.stringify(x));
const checks = [];
const check = (name, pass, got) => checks.push({ name, pass: Boolean(pass), got });

// ---------- 1. 평면 입력 (DSL 원본에 해당: 꼭짓점, 벽·가상 경계, 개구부, 실 기준점) ----------
const v = (x, y) => `${x}_${y}`;
function makeModel(id, title, walls, doors, rooms) {
  const vertices = {};
  const edges = walls.map(([eid, a, b, kind = 'wall']) => {
    vertices[v(...a)] = a; vertices[v(...b)] = b;
    return { id: eid, kind, path: [v(...a), v(...b)], thickness: kind === 'virtual' ? 0 : 0.2, geom: { type: 'line' } };
  });
  const openings = doors.map(([did, host, from, s, width = 0.9]) => ({ id: `O_${did}`, host, from: v(...from), s, width, fill: { id: did, kind: 'door' } }));
  return { id, title, tol: 0.001, vertices, edges, openings, spaces: rooms.map(([name, at]) => ({ id: name, name, at })) };
}

// A: #56 gen.mjs 와 같은 입력(창은 통행에 영향이 없어 뺐다)
const planA = makeModel('A', '판상형 3베이(#56)', [
  ['W_S', [0, 0], [10.2, 0]], ['W_E', [10.2, 0], [10.2, 7.2]], ['W_N', [10.2, 7.2], [0, 7.2]], ['W_W', [0, 7.2], [0, 0]],
  ['W1', [3.0, 0], [3.0, 4.0]], ['V1', [3.0, 4.0], [3.0, 5.4], 'virtual'], ['W2', [3.0, 5.4], [3.0, 7.2]],
  ['W3', [7.2, 0], [7.2, 4.0]], ['W4', [7.2, 4.0], [7.2, 5.4]], ['W5', [7.2, 5.4], [7.2, 7.2]],
  ['W6', [0, 4.0], [3.0, 4.0]], ['V2', [3.0, 4.0], [7.2, 4.0], 'virtual'], ['W7', [7.2, 4.0], [10.2, 4.0]],
  ['W8', [0, 5.4], [3.0, 5.4]], ['W9', [7.2, 5.4], [10.2, 5.4]], ['W10', [8.4, 5.4], [8.4, 7.2]],
], [
  ['D현관', 'W_N', [10.2, 7.2], 2.1], ['D전실', 'W9', [7.2, 5.4], 0.15], ['D다용도', 'W9', [7.2, 5.4], 1.9, 0.8],
  ['D침실1', 'W7', [7.2, 4.0], 0.3], ['D주방', 'W4', [7.2, 4.0], 0.25], ['D침실2', 'W6', [0, 4.0], 1.05], ['D욕실', 'W8', [0, 5.4], 1.05, 0.8],
], [
  ['침실2', [1.5, 2.0]], ['거실', [5.1, 2.0]], ['침실1', [8.7, 2.0]], ['홀', [1.5, 4.7]], ['욕실', [1.5, 6.3]],
  ['주방·식당', [5.1, 5.6]], ['전실', [8.7, 4.7]], ['현관', [7.8, 6.3]], ['다용도', [9.3, 6.3]],
]);
// B: 4베이 복도형. 남측 침실3·침실2·거실·침실1, 가운데 복도, 북측 욕실1·현관·팬트리·주방·식당, 동측 드레스·욕실2.
//    현관 → 팬트리 → 주방 의 보조 동선이 고리 하나를 만든다(예시 치수, 특정 사례 아님).
const planB = makeModel('B', '판상형 4베이 복도형', [
  ['W_S', [0, 0], [13.2, 0]], ['W_E', [13.2, 0], [13.2, 7.8]], ['W_N', [13.2, 7.8], [0, 7.8]], ['W_W', [0, 7.8], [0, 0]],
  ['Wa', [3.0, 0], [3.0, 4.2]], ['Wb', [6.0, 0], [6.0, 4.2]], ['Wc', [10.2, 0], [10.2, 4.2]],
  ['Wd', [0, 4.2], [6.0, 4.2]], ['Vg', [6.0, 4.2], [10.2, 4.2], 'virtual'], ['We', [10.2, 4.2], [13.2, 4.2]],
  ['Vh', [6.0, 4.2], [6.0, 5.4], 'virtual'], ['Wf', [0, 5.4], [6.0, 5.4]], ['Wg', [10.2, 5.4], [13.2, 5.4]],
  ['Wh', [3.0, 5.4], [3.0, 7.8]], ['Wi', [4.5, 5.4], [4.5, 7.8]], ['Wj', [6.0, 5.4], [6.0, 7.8]], ['Wk', [10.2, 4.2], [10.2, 7.8]],
], [
  ['D현관', 'W_N', [0, 7.8], 3.3], ['D복도', 'Wf', [0, 5.4], 3.3], ['D침실3', 'Wd', [0, 4.2], 1.8], ['D침실2', 'Wd', [0, 4.2], 3.6],
  ['D욕실1', 'Wf', [0, 5.4], 1.8, 0.8], ['D팬트리1', 'Wi', [4.5, 5.4], 1.5, 0.8], ['D팬트리2', 'Wj', [6.0, 5.4], 1.5, 0.8],
  ['D침실1', 'Wc', [10.2, 0], 2.9], ['D드레스', 'We', [10.2, 4.2], 1.8, 0.8], ['D욕실2', 'Wg', [10.2, 5.4], 1.8, 0.8],
], [
  ['침실3', [1.5, 2.1]], ['침실2', [4.5, 2.1]], ['거실', [8.1, 2.1]], ['침실1', [11.7, 2.1]], ['복도', [3.0, 4.8]],
  ['욕실1', [1.5, 6.6]], ['현관', [3.75, 6.6]], ['팬트리', [5.25, 6.6]], ['주방·식당', [8.1, 6.0]], ['드레스', [11.7, 4.8]], ['욕실2', [11.7, 6.6]],
]);

// ---------- 2. 통행 그래프와 측정값 ----------
// pairs: build().adjacency 또는 Local.adjacency() 의 {a, b, passable}
function graphOf(pairs, nodes) {
  const adj = Object.fromEntries(nodes.map((n) => [n, new Set()]));
  const edges = [], entries = [];
  for (const p of pairs) {
    if (!p.passable) continue;
    if (p.a === OUT || p.b === OUT) { entries.push(p.a === OUT ? p.b : p.a); continue; }
    adj[p.a].add(p.b); adj[p.b].add(p.a); edges.push([p.a, p.b].sort());
  }
  return { nodes: [...nodes], adj, edges: edges.sort((x, y) => x.join().localeCompare(y.join())), entries };
}
function bfs(G, s) {
  const d = { [s]: 0 };
  for (let q = [s]; q.length;) { const n = q.shift(); for (const m of G.adj[n]) if (!(m in d)) { d[m] = d[n] + 1; q.push(m); } }
  return d;
}
// Hillier & Hanson 의 다이아몬드 기준값 D_k (닫힌 꼴, 추정 등급: 표 값과 대조하지 못함)
const Dk = (k) => (2 * (k * (Math.log2((k + 2) / 3) - 1) + 1)) / ((k - 1) * (k - 2));
// 단순 순환을 모두 찾는다(작은 그래프 전용). 순환 = 정렬된 노드 목록
function cycles(G) {
  const idx = Object.fromEntries(G.nodes.map((n, i) => [n, i]));
  const out = new Map();
  const dfs = (start, cur, path, seen) => {
    for (const m of G.adj[cur]) {
      if (m === start && path.length >= 3) { const key = [...path].sort().join('|'); if (!out.has(key)) out.set(key, [...path]); continue; }
      if (seen.has(m) || idx[m] < idx[start]) continue;
      seen.add(m); path.push(m); dfs(start, m, path, seen); path.pop(); seen.delete(m);
    }
  };
  for (const s of G.nodes) dfs(s, s, [s], new Set([s]));
  return [...out.values()];
}
function simplePaths(G, s, t) {
  let n = 0;
  const go = (cur, seen) => { if (cur === t) { n++; return; } for (const m of G.adj[cur]) if (!seen.has(m)) { seen.add(m); go(m, seen); seen.delete(m); } };
  go(s, new Set([s]));
  return n;
}
// 통과 부담: 다른 두 실 사이 최단 경로가 이 실을 지나는 몫의 합(Brandes, 쌍은 방향 없이 한 번)
function betweenness(G) {
  const C = Object.fromEntries(G.nodes.map((n) => [n, 0]));
  for (const s of G.nodes) {
    const S = [], P = {}, sig = {}, d = {};
    for (const n of G.nodes) { P[n] = []; sig[n] = 0; d[n] = -1; }
    sig[s] = 1; d[s] = 0;
    for (const q = [s]; q.length;) {
      const x = q.shift(); S.push(x);
      for (const w of G.adj[x]) {
        if (d[w] < 0) { q.push(w); d[w] = d[x] + 1; }
        if (d[w] === d[x] + 1) { sig[w] += sig[x]; P[w].push(x); }
      }
    }
    const dl = Object.fromEntries(G.nodes.map((n) => [n, 0]));
    while (S.length) { const w = S.pop(); for (const x of P[w]) dl[x] += (sig[x] / sig[w]) * (1 + dl[w]); if (w !== s) C[w] += dl[w]; }
  }
  for (const n of G.nodes) C[n] = r3(C[n] / 2);
  return C;
}
function control(G, set = G.nodes) {
  return Object.fromEntries(set.map((n) => [n, r3([...G.adj[n]].reduce((s, m) => s + 1 / G.adj[m].size, 0))]));
}
function spaceTypes(G, cyc, set = G.nodes) {
  const ring = Object.fromEntries(G.nodes.map((n) => [n, 0]));
  for (const c of cyc) for (const n of c) ring[n]++;
  return Object.fromEntries(set.map((n) => [n, G.adj[n].size <= 1 ? 'a' : ring[n] === 0 ? 'b' : ring[n] === 1 ? 'c' : 'd']));
}
function measure(G, root) {
  const k = G.nodes.length, dk = Dk(k);
  const depth = bfs(G, root);
  const per = {};
  for (const n of G.nodes) {
    const d = bfs(G, n);
    const TD = G.nodes.reduce((s, m) => s + d[m], 0);
    const MD = TD / (k - 1), RA = (2 * (MD - 1)) / (k - 2), RRA = RA / dk;
    per[n] = { TD, MD: r3(MD), RA: r3(RA), RRA: r3(RRA), int: r3(1 / RRA) };
  }
  const cyc = cycles(G);
  const type = spaceTypes(G, cyc);
  const ctrl = control(G);
  const paths = Object.fromEntries(G.nodes.map((n) => [n, n === root ? 1 : simplePaths(G, root, n)]));
  const btw = betweenness(G);
  const E = G.edges.length, mu = E - k + 1;
  const TDr = G.nodes.reduce((s, m) => s + depth[m], 0);
  const rankInt = [...G.nodes].sort((a, b) => per[b].int - per[a].int || a.localeCompare(b));
  return {
    root, k, E, mu, kind: mu === 0 ? '나무형' : '고리형', Dk: r3(dk), entries: G.entries,
    TDroot: TDr, MDroot: r2(TDr / (k - 1)), maxDepth: Math.max(...Object.values(depth)),
    cycles: cyc, depth, type, ctrl, paths, btw, per, rankInt,
  };
}

// ---------- 3. 두 평면 계산 ----------
const roomNames = (m) => m.spaces.map((s) => s.id);
const B_A = build(planA), B_B = build(planB);
const GA = graphOf(B_A.adjacency, roomNames(planA));
const GB = graphOf(B_B.adjacency, roomNames(planB));
const MA = measure(GA, '현관'), MB = measure(GB, '현관');
const areaOf = (b) => Object.fromEntries(b.faces.filter((f) => f.space !== OUT).map((f) => [f.space, f.area]));
const AA = areaOf(B_A), AB = areaOf(B_B);
check('A 평균 깊이(현관) = #56 의 2.63', MA.MDroot === 2.63, MA.MDroot);
check('A 깊이 = #56 results.json', JSON.stringify(Object.fromEntries(Object.entries(MA.depth).sort())) === JSON.stringify(Object.fromEntries(Object.entries({ 현관: 0, 전실: 1, 다용도: 2, '주방·식당': 2, 침실1: 2, 거실: 3, 홀: 3, 욕실: 4, 침실2: 4 }).sort())), MA.depth);
check('A·B 모두 출입 실은 현관 하나(외부 기준 깊이 = 현관 기준 + 1)', GA.entries.join() === '현관' && GB.entries.join() === '현관', [GA.entries, GB.entries]);
// 외부를 노드로 넣은 그래프(H&H 의 carrier 포함)에서도 통합도 순위가 같은지 본다
function withOut(G) { const H = { nodes: [...G.nodes, OUT], adj: Object.fromEntries(Object.entries(G.adj).map(([k, s]) => [k, new Set(s)])), edges: [...G.edges], entries: [] }; H.adj[OUT] = new Set(G.entries); for (const e of G.entries) { H.adj[e].add(OUT); H.edges.push([OUT, e]); } return H; }
const MAo = measure(withOut(GA), OUT), MBo = measure(withOut(GB), OUT);
const sameRank = (M, Mo) => M.rankInt.join() === Mo.rankInt.filter((n) => n !== OUT).join();
check('외부 포함 그래프에서 A 의 깊이 = 현관 기준 + 1', GA.nodes.every((n) => MAo.depth[n] === MA.depth[n] + 1), true);
const rankSameA = sameRank(MA, MAo), rankSameB = sameRank(MB, MBo);

// ---------- 4. 국소 편집 뒤 다시 계산 ----------
// 다시 계산 규칙(측정값마다). 결과는 전체 재계산과 대조한다.
// 깊이: 옛 최단 경로 DAG 에서 지워진 실의 후손을 '더러움'으로 두고, 깨끗한 이웃과 새 변의 끝에서 줄이기 완화(BFS)만 돈다.
function depthUpdate(Gold, dOld, Gnew, root, removed, newEdges) {
  const dirty = new Set(Gnew.nodes.filter((n) => !(n in dOld)));
  const stack = [...removed];
  const seenR = new Set(stack);
  while (stack.length) { const x = stack.pop(); for (const m of Gold.adj[x] ?? []) if (dOld[m] === dOld[x] + 1 && !seenR.has(m)) { seenR.add(m); if (Gnew.adj[m]) dirty.add(m); stack.push(m); } }
  const d = {};
  for (const n of Gnew.nodes) if (!dirty.has(n)) d[n] = dOld[n];
  // 깨끗한 실 중 더러운 실·새 변에 닿는 것에서 완화 시작
  const seeds = new Set();
  for (const n of dirty) for (const m of Gnew.adj[n]) if (m in d) seeds.add(m);
  for (const [a, b] of newEdges) { if (a in d) seeds.add(a); if (b in d) seeds.add(b); }
  const visited = new Set(dirty);
  const q = [...seeds].sort((x, y) => d[x] - d[y]);
  while (q.length) {
    q.sort((x, y) => d[x] - d[y]);
    const x = q.shift();
    for (const m of Gnew.adj[x]) if (!(m in d) || d[m] > d[x] + 1) { d[m] = d[x] + 1; visited.add(m); q.push(m); }
  }
  return { depth: d, visited };
}
function nbrKey(G, n) { return [...(G.adj[n] ?? [])].sort().join('|'); }
function runEdit(E, plan, Gold, Mold) {
  const L = new Local(plan);
  const model = clone(plan);
  const ev = E.apply(L, model); // 국소 편집(L)과 DSL 원본(model)에 같은 연산
  const full = build(model);
  const nodes = model.spaces.map((s) => s.id);
  const Gfull = graphOf(full.adjacency, nodes);
  const Gloc = graphOf(L.adjacency(model), nodes);
  const sameGraph = JSON.stringify(Gfull.edges) === JSON.stringify(Gloc.edges) && Gfull.entries.join() === Gloc.entries.join();
  const Mnew = measure(Gfull, Mold.root);
  const removed = Gold.nodes.filter((n) => !Gfull.adj[n]);
  const added = Gfull.nodes.filter((n) => !Gold.adj[n]);
  const oldE = new Set(Gold.edges.map((e) => e.join('|')));
  const newEdges = Gfull.edges.filter((e) => !oldE.has(e.join('|')));
  // 이웃 목록이 바뀐 실(편집이 닿은 실)
  const touched = Gfull.nodes.filter((n) => !Gold.adj[n] || nbrKey(Gold, n) !== nbrKey(Gfull, n));
  const all = Gfull.nodes.length;
  const changed = (f) => Gfull.nodes.filter((n) => !Gold.adj[n] || f(n));
  const rows = {};
  // 깊이
  const du = depthUpdate(Gold, Mold.depth, Gfull, Mold.root, removed, newEdges);
  rows.depth = { rule: '편집 아래쪽(옛 최단 경로의 후손 + 줄어드는 쪽)', recomputed: du.visited.size, changed: changed((n) => Mold.depth[n] !== Mnew.depth[n]).length, same: Gfull.nodes.every((n) => du.depth[n] === Mnew.depth[n]) };
  // 통제값: 차수가 바뀐 실과 그 이웃
  const ctrlSet = new Set(touched); for (const n of touched) for (const m of Gfull.adj[n]) ctrlSet.add(m);
  const cu = control(Gfull, [...ctrlSet]);
  rows.ctrl = { rule: '이웃 목록이 바뀐 실 + 그 이웃(1단계)', recomputed: ctrlSet.size, changed: changed((n) => Mold.ctrl[n] !== Mnew.ctrl[n]).length, same: Gfull.nodes.every((n) => (ctrlSet.has(n) ? cu[n] : Mold.ctrl[n]) === Mnew.ctrl[n]) };
  // 공간 유형: 편집이 닿은 실 + 그 실을 지나는 옛·새 순환의 실
  const tySet = new Set(touched);
  for (const c of [...Mold.cycles.filter((c) => c.some((n) => removed.includes(n) || touched.includes(n))), ...Mnew.cycles.filter((c) => c.some((n) => touched.includes(n)))]) for (const n of c) if (Gfull.adj[n]) tySet.add(n);
  const tu = spaceTypes(Gfull, Mnew.cycles.filter((c) => c.some((n) => tySet.has(n))), [...tySet]);
  rows.type = { rule: '닿은 실 + 그 실을 지나는 옛·새 고리', recomputed: tySet.size, changed: changed((n) => Mold.type[n] !== Mnew.type[n]).length, same: Gfull.nodes.every((n) => (tySet.has(n) ? tu[n] : Mold.type[n]) === Mnew.type[n]) };
  // 경로 수(기준 실에서): 닿은 실을 지나는 경로가 있는 실 = 닿은 실과 같은 연결 부분의 아래쪽. 보수적으로 깊이 아래쪽 ∪ 고리 위
  // 경로 수(기준 실에서): 단순 경로는 깊이 들어갔다 돌아 나올 수 있어 영향 범위를 깊이로 자를 수 없다. 통행 그래프가 바뀌면 기준 실 밖 모든 실을 다시 센다.
  const pSet = touched.length ? Gfull.nodes.filter((n) => n !== Mold.root) : [];
  const pu = Object.fromEntries(pSet.map((n) => [n, simplePaths(Gfull, Mold.root, n)]));
  rows.paths = { rule: '전체(기준 실 밖 모든 실)', recomputed: pSet.length, changed: changed((n) => Mold.paths[n] !== Mnew.paths[n]).length, same: Gfull.nodes.every((n) => (n in pu ? pu[n] : Mold.paths[n]) === Mnew.paths[n]) };
  // 통합도·통과 부담: 전역(통행 그래프가 바뀌었으면 모든 실)
  const graphChanged = touched.length > 0;
  rows.int = { rule: '전체(모든 실의 총 깊이, k 가 바뀌면 D_k 도)', recomputed: graphChanged ? all : 0, changed: changed((n) => Mold.per[n].RRA !== Mnew.per[n].RRA).length, same: true };
  rows.btw = { rule: '전체(모든 실 쌍의 최단 경로)', recomputed: graphChanged ? all : 0, changed: changed((n) => Mold.btw[n] !== Mnew.btw[n]).length, same: true };
  rows.plan = { rule: '상수 시간: μ += 새 변 − 지운 변 − (새 실 − 지운 실)', recomputed: 0, changed: Mold.mu !== Mnew.mu || Mold.MDroot !== Mnew.MDroot ? 1 : 0, same: Mold.mu + newEdges.length - Gold.edges.filter((e) => !new Set(Gfull.edges.map((x) => x.join('|'))).has(e.join('|'))).length - (added.length - removed.length) === Mnew.mu };
  return { id: E.id, title: E.title, events: ev, touchedHe: L.touch ? null : ev?.he ?? null, sameGraph, Gfull, Mnew, removed, added, newEdges, touched, rows, all, area: areaOf(full), model };
}
const edits = [
  { id: 'E0', title: '벽 옮기기(W10 8.4 → 8.7)', apply(L, m) {
    L.begin(); const ok = L.moveVertices({ '8.4_5.4': [8.7, 5.4], '8.4_7.2': [8.7, 7.2] }); const t = L.end();
    m.vertices['8.4_5.4'] = [8.7, 5.4]; m.vertices['8.4_7.2'] = [8.7, 7.2];
    m.spaces.find((s) => s.id === '다용도').at = [9.45, 6.3]; m.spaces.find((s) => s.id === '현관').at = [7.95, 6.3];
    return { op: 'moveVertices', topologyKept: ok, he: t.he.size, faces: t.f.size };
  } },
  { id: 'E1', title: '문 더하기(현관–주방·식당, W5)', apply(L, m) {
    m.openings.push({ id: 'O_D현관주방', host: 'W5', from: '7.2_5.4', s: 0.6, width: 0.9, fill: { id: 'D현관주방', kind: 'door' } });
    return { op: '개구부 더하기(DCEL 위상 그대로)', he: 0, faces: 0 };
  } },
  { id: 'E2', title: '실 쪼개기(주방·식당 → 식당 | 주방, 열린 경계 V3)', apply(L, m) {
    L.begin();
    L.splitEdge('V2', '5.1_4', [5.1, 4.0]);
    L.splitEdge('W_N', '5.1_7.2', [5.1, 7.2]);
    const nf = L.insertEdge('5.1_4', '5.1_7.2', 'V3', 'virtual');
    const t = L.end();
    // 쪼개진 두 face 에 새 ID 둘(ADR-0031 결정 1): 서쪽 = 식당, 동쪽 = 주방
    for (const f of L.faces()) if (f.space === '주방·식당' || f.id === nf) {
      const cx = f.outer.reduce((s, p) => s + p[0], 0) / f.outer.length;
      L.F[f.id].space = cx < 5.1 ? '식당' : '주방';
    }
    m.vertices['5.1_4'] = [5.1, 4.0]; m.vertices['5.1_7.2'] = [5.1, 7.2];
    m.edges.push({ id: 'V3', kind: 'virtual', path: ['5.1_4', '5.1_7.2'], thickness: 0, geom: { type: 'line' } });
    m.spaces = m.spaces.filter((s) => s.id !== '주방·식당').concat([{ id: '식당', name: '식당', at: [4.05, 5.6] }, { id: '주방', name: '주방', at: [6.15, 5.6] }]);
    return { op: 'splitEdge ×2 + insertEdge(face 쪼개기)', he: t.he.size, faces: t.f.size, totalHe: Object.keys(L.H).length };
  } },
];
const ER = edits.map((E) => runEdit(E, planA, GA, MA));
for (const R of ER) {
  check(`${R.id} 국소 편집의 통행 그래프 = 전체 재계산`, R.sameGraph, R.Gfull.edges.length);
  for (const [k, row] of Object.entries(R.rows)) check(`${R.id} ${k} 규칙 결과 = 전체 재계산`, row.same, `${row.recomputed}/${R.all}`);
}
check('E0 위상 그대로(꼭짓점 옮기기)', ER[0].events.topologyKept, ER[0].events);
check('E0 깊이·통합도 변화 없음', ER[0].rows.depth.changed === 0 && ER[0].rows.int.changed === 0, [ER[0].rows.depth.changed, ER[0].rows.int.changed]);
check('E1 은 고리 하나를 만든다(μ 0 → 1)', MA.mu === 0 && ER[1].Mnew.mu === 1, ER[1].Mnew.mu);

// ---------- 5. 결과 ----------
const pack = (M, G, A) => ({
  root: M.root, k: M.k, E: M.E, mu: M.mu, kind: M.kind, Dk: M.Dk, entries: M.entries, TDroot: M.TDroot, MDroot: M.MDroot, maxDepth: M.maxDepth,
  passEdges: G.edges, cycles: M.cycles,
  rooms: Object.fromEntries(G.nodes.map((n) => [n, { area: A?.[n], depth: M.depth[n], paths: M.paths[n], type: M.type[n], ctrl: M.ctrl[n], btw: M.btw[n], ...M.per[n] }])),
  rankInt: M.rankInt,
});
const results = {
  id: 'R-2026-12-15-circulation-descriptors-results', issue: 66,
  formulas: { MD: 'TD/(k−1)', RA: '2(MD−1)/(k−2)', RRA: 'RA/D_k', D_k: '2{k[log2((k+2)/3)−1]+1}/((k−1)(k−2))', int: '1/RRA', ctrl: 'Σ_{j∈N(i)} 1/deg(j)', mu: 'E − V + 1' },
  A: pack(MA, GA, AA), B: pack(MB, GB, AB),
  carrier: { A: { rankSame: rankSameA, rank: MAo.rankInt, outRRA: MAo.per[OUT].RRA }, B: { rankSame: rankSameB, rank: MBo.rankInt, outRRA: MBo.per[OUT].RRA } },
  edits: ER.map((R) => ({ id: R.id, title: R.title, events: R.events, sameGraph: R.sameGraph, removed: R.removed, added: R.added, newEdges: R.newEdges, touched: R.touched, rows: R.rows, after: pack(R.Mnew, R.Gfull, R.area) })),
  checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

// ---------- 6. 도판 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const SHORT = { '주방·식당': '주방' };
const sn = (n) => SHORT[n] ?? n;
// 깊이 색: 옅은 파란 칸(zone, 투명도 10%)을 깊이마다 겹쳐 칠한다. 겹친 수 = 2 × 깊이 라 깊을수록 진하다.
const layers = (d) => 2 * d;
const roomPolys = (b) => Object.fromEntries(b.faces.filter((f) => f.space !== OUT).map((f) => [f.space, f.outer.map((k) => b.vertices[k])]));
const doorPts = (m) => m.openings.map((o) => {
  const e = m.edges.find((x) => x.id === o.host); const a = m.vertices[e.path[0]], b = m.vertices[e.path[1]];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const s0 = o.from === e.path[0] ? o.s : L - o.s - o.width; const t = (s0 + o.width / 2) / L;
  return { id: o.fill.id, at: [r2(a[0] + (b[0] - a[0]) * t), r2(a[1] + (b[1] - a[1]) * t)] };
});
function depthPlan(m, b, depth, { dx = 0, dy = 0, mark = [], newDoor = null } = {}) {
  const P = roomPolys(b), sh = (p) => [p[0] + dx, p[1] + dy];
  const out = [];
  for (const [n, pts] of Object.entries(P)) {
    out.push({ kind: 'polygon', role: 'space', points: pts.map(sh) });
    for (let i = 0; i < layers(depth[n]); i++) out.push({ kind: 'polygon', role: 'zone', points: pts.map(sh) });
  }
  for (const e of m.edges) out.push({ kind: 'polyline', role: e.kind === 'virtual' ? 'ghost' : 'beyond', points: e.path.map((k) => sh(m.vertices[k])) });
  for (const n of mark) out.push({ kind: 'polygon', role: 'accent', points: P[n].map(sh) });
  for (const d of doorPts(m)) out.push({ kind: 'dot', at: sh(d.at), role: d.id === newDoor ? 'accent' : 'note' });
  for (const s of m.spaces) out.push({ kind: 'text', at: sh([s.at[0], s.at[1] + 0.25]), text: sn(s.id), size: 's' }, { kind: 'text', at: sh([s.at[0], s.at[1] - 0.3]), text: String(depth[s.id]), size: 's' });
  return out;
}
const legend = (x, y, max, w = 0.9) => {
  const out = [{ kind: 'text', at: [x, y + 1.0], text: '현관에서 깊이', size: 's', anchor: 'start', role: 'note' }];
  for (let d = 0; d <= max; d++) {
    const pts = rect(x + d * w, y, x + (d + 1) * w - 0.1, y + 0.6);
    out.push({ kind: 'polygon', role: 'space', points: pts });
    for (let i = 0; i < layers(d); i++) out.push({ kind: 'polygon', role: 'zone', points: pts });
    out.push({ kind: 'text', at: [x + d * w + (w - 0.1) / 2, y + 0.3], text: String(d), size: 's' });
  }
  return out;
};
const box = (x, y, w, h, label, role = 'mass') => ({ kind: 'polygon', role, points: rect(x, y, x + w, y + h), label });

// F1 기술자와 계산값의 자리(diagram)
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 24, height: 11,
  caption: '동선 측정값이 언어에 들어오는 자리. 원본(왼쪽)은 벽·문·실 기준점뿐이다. DCEL 이 통행 그래프를 계산하고(#38), 그 위의 측정값은 모두 파생이다. 이름 붙은 형용사로 쓰는 것은 기술자 셋(파란 상자), 보고·비교에만 쓰는 것은 계산값 넷(회색 상자)이다. 원본으로 되돌아가는 것은 값이 아니라 기술자를 쓴 술어(요구 그래프·유형 불변식·적용 조건)뿐이다(아래 화살표) [C1, C2, C3, C5].',
  shapes: [
    box(0.2, 6.6, 4.6, 3.0, 'DSL 원본'), { kind: 'text', at: [2.5, 7.3], text: '벽 · 문 · 실 기준점', size: 's' },
    box(6.0, 6.6, 4.2, 3.0, 'DCEL'), { kind: 'text', at: [8.1, 7.3], text: '실 · 인접 · 통행', size: 's' },
    box(11.4, 6.6, 4.4, 3.0, '통행 그래프'), { kind: 'text', at: [13.6, 7.3], text: '실 = 점, 문 = 변', size: 's' },
    { kind: 'arrow', role: 'note', points: [[4.8, 8.1], [6.0, 8.1]] }, { kind: 'arrow', role: 'note', points: [[10.2, 8.1], [11.4, 8.1]] },
    box(17.2, 8.6, 6.6, 1.2, '깊이 (기준 실)', 'zone'), box(17.2, 7.2, 6.6, 1.2, '고리 유형 a·b·c·d', 'zone'), box(17.2, 5.8, 6.6, 1.2, '평면 고리 수 μ', 'zone'),
    box(17.2, 3.9, 6.6, 1.0, '평균 깊이 · 총 깊이'), box(17.2, 2.7, 6.6, 1.0, 'RA · RRA · 통합도'), box(17.2, 1.5, 6.6, 1.0, '통제값'), box(17.2, 0.3, 6.6, 1.0, '통과 부담 · 경로 수'),
    { kind: 'text', at: [20.5, 10.4], text: '기술자 (형용사)', size: 's', role: 'accent' },
    { kind: 'text', at: [20.5, 5.25], text: '계산값', size: 's', role: 'note' },
    { kind: 'arrow', role: 'accent', points: [[15.8, 8.6], [17.2, 9.2]] }, { kind: 'arrow', role: 'accent', points: [[15.8, 7.9], [17.2, 7.8]] }, { kind: 'arrow', role: 'accent', points: [[15.8, 7.2], [17.2, 6.4]] },
    { kind: 'arrow', role: 'note', points: [[13.6, 6.6], [17.2, 2.4]] },
    box(5.2, 1.2, 8.4, 2.4, '술어: depth(침실1, 현관) ≥ 2', 'zone'),
    { kind: 'arrow', role: 'accent', points: [[17.2, 7.6], [13.6, 3.2]] },
    { kind: 'arrow', role: 'accent', points: [[5.2, 2.4], [2.5, 6.6]], text: '원본에 남는 것', textAt: [2.2, 4.4] },
  ],
};

// F2 두 판상형 평면을 깊이로 칠한다(확인 방법)
const W2 = 13.6, H2 = 10.0;
const F2 = {
  id: 'F2', view: 'plan', wide: true,
  caption: `판상형 평면 둘을 현관에서의 깊이로 칠했다. 실 이름 아래 숫자가 깊이이고, 현관에서 멀수록 파란색이 진하다(아래 범례). 점은 문이고 옅은 선은 열린 경계다. (a) #56 의 3베이 단위 평면(${f2(Object.values(AA).reduce((s, a) => s + a, 0))} m²)은 전실이 모든 실의 첫 갈림길이고 침실2·욕실이 깊이 ${MA.maxDepth}로 가장 깊다. 평균 깊이 ${f2(MA.MDroot)}(#56 과 같음). (b) 4베이 복도형(${f2(Object.values(AB).reduce((s, a) => s + a, 0))} m², 예시 치수)은 복도가 침실 둘·욕실·주방을 한 번에 받지만, 안방 영역(침실1 → 드레스 → 욕실2)이 거실 뒤에 줄지어 욕실2 가 깊이 ${MB.maxDepth}이다. 평균 깊이 ${f2(MB.MDroot)}. 두 평면 모두 #38 DCEL 로 통행을 계산했고 [C5], 깊이는 기준 실에서의 최단 단계 수다 [C8, C10, C28].`,
  panels: [
    { title: `A 3베이 · 평균 깊이 ${f2(MA.MDroot)}`, width: W2, height: H2, shapes: [...depthPlan(planA, B_A, MA.depth, { dx: 0.3, dy: 2.0 }), ...legend(0.3, 0.45, 6)] },
    { title: `B 4베이 복도형 · 평균 깊이 ${f2(MB.MDroot)}`, width: W2, height: H2, shapes: [...depthPlan(planB, B_B, MB.depth, { dx: 0.2, dy: 2.0 }), ...legend(0.2, 0.45, 6)] },
  ],
};

// F3 정당화 그래프(현관 뿌리) + 공간 유형
function justified(G, M, { w = 12 } = {}) {
  const byD = {};
  for (const n of G.nodes) (byD[M.depth[n]] ??= []).push(n);
  // 같은 깊이 안의 순서: 부모의 x 평균 순(겹침을 줄인다)
  const pos = {};
  const maxD = M.maxDepth;
  for (let d = 0; d <= maxD; d++) {
    const row = byD[d] ?? [];
    const px = (n) => { const ps = [...G.adj[n]].filter((m) => M.depth[m] === d - 1 && pos[m]); return ps.length ? ps.reduce((s, m) => s + pos[m][0], 0) / ps.length : 0; };
    row.sort((a, b) => px(a) - px(b) || a.localeCompare(b));
    row.forEach((n, i) => { pos[n] = [((i + 1) * w) / (row.length + 1), 0.6 + d * 1.45]; });
  }
  const out = [];
  for (let d = 0; d <= maxD; d++) out.push({ kind: 'polyline', role: 'grid', points: [[0.2, 0.6 + d * 1.45], [w - 0.2, 0.6 + d * 1.45]] }, { kind: 'text', at: [0.1, 0.6 + d * 1.45 + 0.35], text: `${d}`, size: 's', anchor: 'start', role: 'note' });
  const ring = new Set(M.cycles.flatMap((c) => { const out2 = []; for (let i = 0; i < c.length; i++) out2.push([c[i], c[(i + 1) % c.length]].sort().join('|')); return out2; }));
  for (const [a, b] of G.edges) out.push({ kind: 'polyline', role: ring.has([a, b].join('|')) ? 'accent' : 'beyond', points: [pos[a], pos[b]] });
  for (const n of G.nodes) out.push({ kind: 'dot', at: pos[n], text: `${sn(n)} ${M.type[n]}`, role: n === M.root ? 'accent' : undefined });
  return out;
}
const hJ = Math.max(MA.maxDepth, MB.maxDepth) * 1.45 + 1.4;
const cntType = (M) => ['a', 'b', 'c', 'd'].map((t) => `${t} ${Object.values(M.type).filter((x) => x === t).length}`).join(' · ');
const F3 = {
  id: 'F3', view: 'diagram', wide: true,
  caption: `현관을 뿌리로 세운 정당화 그래프. 줄 번호가 깊이이고, 점 옆 글자는 힐리어의 공간 유형이다: a 막다른 실(변 하나), b 고리에 들지 않고 지나가는 실, c 고리 하나 위, d 고리 둘 이상 위 [C23, C24]. 파란 선은 고리를 이루는 통행이다. (a) A 는 나무형(고리 수 μ = ${MA.mu}, ${cntType(MA)})이라 어느 실이든 현관에서 가는 길이 하나뿐이다. (b) B 는 현관–복도–주방–팬트리 고리 하나(μ = ${MB.mu}, ${cntType(MB)})가 있어 주방·식당까지 가는 길이 ${MB.paths['주방·식당']}개이고, 그 아래 거실·침실1·드레스·욕실2 도 경로 수 ${MB.paths['거실']}이다. 깊이가 같아도 막다른 실(a)과 지나가는 실(b)은 쓰임이 다르다 [C12, C24, C25].`,
  panels: [
    { title: `A · μ ${MA.mu} · ${MA.kind}`, width: 12, height: hJ, shapes: justified(GA, MA) },
    { title: `B · μ ${MB.mu} · ${MB.kind}`, width: 12, height: hJ, shapes: justified(GB, MB) },
  ],
};

// F4 통합도(1/RRA) 막대: 실마다, 큰 값부터
function bars(M, { max = 3.0, top = 9.6 } = {}) {
  const out = [];
  const xs = 3.0, wmax = 8.4;
  M.rankInt.forEach((n, i) => {
    const y = top - 0.8 - i * 0.8;
    const val = M.per[n].int, wv = (val / max) * wmax;
    out.push({ kind: 'polygon', role: i < 3 ? 'zone' : 'mass', points: rect(xs, y, xs + wv, y + 0.55) });
    out.push({ kind: 'text', at: [xs - 0.2, y + 0.28], text: sn(n), size: 's', anchor: 'end' });
    out.push({ kind: 'text', at: [xs + wv + 0.2, y + 0.28], text: `${f2(val)} · d${M.depth[n]}`, size: 's', anchor: 'start', role: 'note' });
  });
  out.push({ kind: 'polyline', role: 'note', points: [[xs, top - 0.1 - M.rankInt.length * 0.8], [xs, top]] });
  return out;
}
const maxInt = Math.max(...Object.values(MA.per).map((p) => p.int), ...Object.values(MB.per).map((p) => p.int));
const top3 = (M) => M.rankInt.slice(0, 3).map(sn).join('·');
const F4 = {
  id: 'F4', view: 'diagram', wide: true,
  caption: `통합도(1/RRA, 클수록 다른 모든 실에서 가깝다)를 실마다 큰 값부터 그렸다. 막대 끝 글자는 값과 현관 기준 깊이(d)다. 파란 막대는 상위 셋이다. (a) A 의 상위 셋은 ${top3(MA)}이고, (b) B 는 ${top3(MB)}이다. 통합도는 '모든 실에서의 깊이'라 기준 실이 없다. 그래서 현관 기준 깊이가 같은 실끼리도 통합도가 다르다(A 의 다용도·주방·침실1 은 모두 깊이 2 이지만 통합도는 ${f2(MA.per['다용도'].int)} · ${f2(MA.per['주방·식당'].int)} · ${f2(MA.per['침실1'].int)}). 값의 눈금은 실 수 k 에 따라 D_k 로 맞춘 것이라(A k = ${MA.k}, B k = ${MB.k}) 평면 사이 비교는 순위로 하는 편이 안전하다 [C14, C16, C19, C22, C29].`,
  panels: [
    { title: 'A 통합도', width: 13, height: 0.8 * Math.max(MA.k, MB.k) + 0.8, shapes: bars(MA, { max: maxInt, top: 0.8 * Math.max(MA.k, MB.k) + 0.6 }) },
    { title: 'B 통합도', width: 13, height: 0.8 * Math.max(MA.k, MB.k) + 0.8, shapes: bars(MB, { max: maxInt, top: 0.8 * Math.max(MA.k, MB.k) + 0.6 }) },
  ],
};

// F5 E1 문 더하기: 앞 → 뒤, 바뀐 실 굵은 선
const E1 = ER[1], E2 = ER[2], E0 = ER[0];
const depthChanged = (R) => R.Gfull.nodes.filter((n) => MA.depth[n] !== R.Mnew.depth[n]);
const W5 = 10.8, H5 = 7.8;
const F5 = {
  id: 'F5', view: 'plan', wide: true, flow: true,
  caption: `국소 편집 E1: A 의 현관–주방·식당 벽(W5)에 문 하나를 더한다. DCEL 위상은 그대로이고 그 변의 통행 칸만 바뀐다. (a) 편집 전, 평균 깊이 ${f2(MA.MDroot)}. (b) 편집 뒤, 평균 깊이 ${f2(E1.Mnew.MDroot)}. 파란 굵은 테두리는 깊이가 바뀐 실(${depthChanged(E1).map(sn).join('·')}, ${depthChanged(E1).length}/${E1.all})이고 모두 새 문 '아래쪽'에 있다. 전실·침실1·다용도는 그대로다. 같은 편집으로 평면은 나무형에서 고리형(μ ${MA.mu} → ${E1.Mnew.mu})이 되고, 통합도는 ${E1.rows.int.changed}/${E1.all} 실에서 바뀐다 [C5, C6, C30].`,
  panels: [
    { title: '편집 전', width: W5, height: H5, shapes: depthPlan(planA, B_A, MA.depth, { dx: 0.3, dy: 0.3 }) },
    { title: '문 더한 뒤', width: W5, height: H5, shapes: depthPlan(E1.model, build(E1.model), E1.Mnew.depth, { dx: 0.3, dy: 0.3, mark: depthChanged(E1), newDoor: 'D현관주방' }) },
  ],
};
// F6 E2 실 쪼개기
const F6 = {
  id: 'F6', view: 'plan', wide: true, flow: true,
  caption: `국소 편집 E2: 주방·식당을 열린 경계(V3, x 5.1)로 식당과 주방으로 쪼갠다. #47 의 splitEdge 둘과 insertEdge 하나로 face 하나가 둘이 되고, 두 실은 새 ID 를 받는다(ADR-0031) [C6, C7]. (a) 편집 전. (b) 편집 뒤, 평균 깊이 ${f2(MA.MDroot)} → ${f2(E2.Mnew.MDroot)}. 거실은 식당·주방 둘 다와 맞닿아 고리(식당–거실–주방)가 생기고, 홀은 식당을 거쳐야 해서 깊이가 늘어난다. 파란 굵은 테두리는 깊이가 바뀐 실과 새 실(${depthChanged(E2).map(sn).join('·')})이다. 깊이 규칙은 ${E2.rows.depth.recomputed}개 실만 다시 계산했고 전체 재계산과 같다 [C30].`,
  panels: [
    { title: '편집 전', width: W5, height: H5, shapes: depthPlan(planA, B_A, MA.depth, { dx: 0.3, dy: 0.3 }) },
    { title: '쪼갠 뒤', width: W5, height: H5, shapes: depthPlan(E2.model, build(E2.model), E2.Mnew.depth, { dx: 0.3, dy: 0.3, mark: depthChanged(E2) }) },
  ],
};
// F7 다시 계산 범위: 측정값 × 편집, 칸 = 다시 계산한 실의 몫
const KEYS = [['plan', '평면 고리 수 μ'], ['ctrl', '통제값'], ['type', '고리 유형'], ['depth', '깊이'], ['paths', '경로 수'], ['int', '통합도(RRA)'], ['btw', '통과 부담']];
const F7 = {
  id: 'F7', view: 'diagram', wide: true, width: 24, height: 10.2,
  caption: `측정값마다 편집 뒤 다시 계산하는 범위. 칸의 채운 길이는 다시 계산 규칙이 건드린 실의 몫(전체 = 칸 폭), 숫자는 '다시 계산한 실 / 실제로 값이 바뀐 실'이다. 세 편집 모두 규칙의 결과는 전체 재계산과 같았다(검사 ${checks.filter((c) => c.pass).length}/${checks.length}). 위의 셋(μ, 통제값, 고리 유형)은 편집 지점 둘레만 보면 되는 국소 측정값이고, 깊이는 편집 '아래쪽'만, 경로 수·통합도·통과 부담은 언제나 전체다. E0(벽 옮기기)은 통행 그래프를 바꾸지 않아 아무것도 다시 계산하지 않는다 [C30].`,
  shapes: [
    ...KEYS.map(([, t], i) => ({ kind: 'text', at: [5.6, 8.4 - i * 1.15], text: t, size: 's', anchor: 'end' })),
    ...ER.map((R, j) => ({ kind: 'text', at: [6.2 + j * 6.0 + 2.6, 9.6], text: `${R.id} ${R.id === 'E0' ? '벽 옮기기' : R.id === 'E1' ? '문 더하기' : '실 쪼개기'}`, size: 's', role: 'accent' })),
    ...ER.flatMap((R, j) => KEYS.flatMap(([k], i) => {
      const x = 6.2 + j * 6.0, y = 8.0 - i * 1.15, row = R.rows[k];
      const n = R.id === 'E0' ? 0 : row.recomputed;
      const frac = k === 'plan' ? (R.id === 'E0' ? 0 : 0.04) : n / R.all;
      const shapes = [{ kind: 'polygon', role: 'ghost', points: rect(x, y, x + 5.2, y + 0.8) }];
      if (frac > 0) shapes.push({ kind: 'polygon', role: frac < 0.5 ? 'zone' : 'mass', points: rect(x, y, x + 5.2 * Math.max(frac, 0.04), y + 0.8) });
      shapes.push({ kind: 'text', at: [x + 5.0, y + 0.4], text: k === 'plan' ? (R.id === 'E0' ? '0' : '상수') : `${n} / ${row.changed}`, size: 's', anchor: 'end' });
      return shapes;
    })),
  ],
};

const figures = [F1, F2, F3, F4, F5, F6, F7];

// ---------- data.json ----------
const article = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const vars = {
  '{{A_MD}}': f2(MA.MDroot), '{{B_MD}}': f2(MB.MDroot), '{{A_TD}}': MA.TDroot, '{{B_TD}}': MB.TDroot, '{{A_k}}': MA.k, '{{B_k}}': MB.k,
  '{{A_mu}}': MA.mu, '{{B_mu}}': MB.mu, '{{A_max}}': MA.maxDepth, '{{B_max}}': MB.maxDepth,
  '{{A_top}}': top3(MA), '{{B_top}}': top3(MB), '{{A_Dk}}': f2(MA.Dk), '{{B_Dk}}': f2(MB.Dk),
  '{{A_btwTop}}': sn([...GA.nodes].sort((a, b) => MA.btw[b] - MA.btw[a])[0]), '{{A_btwTopV}}': f2(Math.max(...Object.values(MA.btw))),
  '{{A_ctrlTop}}': sn([...GA.nodes].sort((a, b) => MA.ctrl[b] - MA.ctrl[a])[0]), '{{A_ctrlTopV}}': f2(Math.max(...Object.values(MA.ctrl))),
  '{{B_ctrlTop}}': sn([...GB.nodes].sort((a, b) => MB.ctrl[b] - MB.ctrl[a])[0]), '{{B_ctrlTopV}}': f2(Math.max(...Object.values(MB.ctrl))),
  '{{A_types}}': cntType(MA), '{{B_types}}': cntType(MB), '{{B_paths}}': MB.paths['주방·식당'],
  '{{E1_MD}}': f2(E1.Mnew.MDroot), '{{E2_MD}}': f2(E2.Mnew.MDroot), '{{E1_dch}}': depthChanged(E1).map(sn).join('·'), '{{E2_dch}}': depthChanged(E2).map(sn).join('·'),
  '{{E1_int}}': E1.rows.int.changed, '{{E2_int}}': E2.rows.int.changed, '{{E1_all}}': E1.all, '{{E2_all}}': E2.all,
  '{{E1_depthRe}}': E1.rows.depth.recomputed, '{{E2_depthRe}}': E2.rows.depth.recomputed, '{{E1_ctrlRe}}': E1.rows.ctrl.recomputed, '{{E2_ctrlRe}}': E2.rows.ctrl.recomputed,
  '{{E1_typeRe}}': E1.rows.type.recomputed, '{{E2_typeRe}}': E2.rows.type.recomputed, '{{E1_btw}}': E1.rows.btw.changed, '{{E2_btw}}': E2.rows.btw.changed,
  '{{E1_dchN}}': depthChanged(E1).length, '{{E2_he}}': E2.events.he, '{{E2_totalHe}}': E2.events.totalHe, '{{E0_he}}': E0.events.he,
  '{{nChecks}}': checks.length, '{{nPass}}': checks.filter((c) => c.pass).length,
  '{{rankSame}}': !rankSameA && !rankSameB ? '두 평면 모두 달라진다' : `A 에서 ${rankSameA ? '같고' : '달라지고'}, B 에서 ${rankSameB ? '같다' : '달라진다'}`,
  '{{A_area}}': f2(Object.values(AA).reduce((s, a) => s + a, 0)), '{{B_area}}': f2(Object.values(AB).reduce((s, a) => s + a, 0)),
  '{{A_ctrl_jeon}}': f2(MA.ctrl['전실']), '{{A_int_jeon}}': f2(MA.per['전실'].int), '{{A_btw_jeon}}': f2(MA.btw['전실']),
};
let text = JSON.stringify(article);
for (const [k, val] of Object.entries(vars)) text = text.split(k).join(String(val));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
// 계산 표: 본문의 { "tableFrom": ... } 블록을 결과에서 만든 표로 바꾼다
const roomTable = (P, M, G) => ({
  caption: `표 ${P === 'A' ? 2 : 3}. 평면 ${P} 의 실별 측정값(현관 기준, 외부 제외 통행 그래프, k = ${M.k}, D_k = ${f2(M.Dk)}). 통합도 큰 순. 기술자 열(깊이·유형)과 계산값 열을 나눴다. 계산: figures.mjs, results.json [C28].`,
  head: ['실', '깊이', '유형', '경로 수', '통제값', '통과 부담', 'MD', 'RRA', '통합도'],
  rows: M.rankInt.map((n) => [n, String(M.depth[n]), M.type[n], String(M.paths[n]), f2(M.ctrl[n]), f2(M.btw[n]), f2(M.per[n].MD), f2(M.per[n].RRA), f2(M.per[n].int)]),
});
const NAME = { depth: '깊이', type: '고리 유형', plan: '평면 고리 수 μ', ctrl: '통제값', paths: '경로 수', int: '통합도(RRA)', btw: '통과 부담' };
const editTable = {
  caption: `표 5. 편집 뒤 다시 계산 규칙과 시험 결과. 칸은 '규칙이 다시 계산한 실 / 실제로 값이 바뀐 실'(새로 생기거나 사라진 실 포함). 실 수는 E0·E1 ${ER[1].all}, E2 ${ER[2].all}. 모든 칸에서 규칙의 결과가 전체 재계산과 같았다(검사 ${checks.filter((c) => c.pass).length}/${checks.length}) [C30].`,
  head: ['측정값', '다시 계산 규칙', 'E0 벽 옮기기', 'E1 문 더하기', 'E2 실 쪼개기'],
  rows: ['plan', 'ctrl', 'type', 'depth', 'paths', 'int', 'btw'].map((k) => [NAME[k], ER[1].rows[k].rule, ...ER.map((R) => (k === 'plan' ? (R.rows.plan.changed ? `상수 / μ ${MA.mu}→${R.Mnew.mu}` : '0 / 0') : `${R.rows[k].recomputed} / ${R.rows[k].changed}`))]),
};
for (const sec of data.sections) sec.body = sec.body.map((b) => (b && b.tableFrom ? { table: b.tableFrom === 'A' ? roomTable('A', MA, GA) : b.tableFrom === 'B' ? roomTable('B', MB, GB) : editTable } : b));
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${JSON.stringify(c.got)}`).join('\n'));
