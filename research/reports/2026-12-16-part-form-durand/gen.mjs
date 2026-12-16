#!/usr/bin/env node
// #68 부분 형식 시험. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. 부분 정의(이름, 인자, 적용 조건, 액션 순서, 결과 불변식)를 데이터로 적고, 뒤랑의 홀·현관·포치 셋을 정의한다(시험용 표기, 결정 아님).
//   2. 액션 기록(격자 놓기 → 부분 놓기 ×3)을 펼쳐 원자(꼭짓점·벽·가상 경계·개구부·기둥·실)와 구성 기록(역할 → 원자 ID)을 만든다.
//      원자의 자리는 {ref, d} 꼴(D-061 초안)로 적고, 계산할 때 좌표로 푼다.
//   3. 고치기(인자 바꾸기 → 다시 펼치기)와 풀기(구성 기록을 계보로 옮김)를 차례로 돌리고, 상태마다
//      #38 dcel.mjs 의 build() 로 face·실 ID·통행을 다시 계산하고, #47 edits.mjs 의 Local.moveVertices 로 국소 편집과 맞춰 본다.
//   4. 부분 이름·구성원 ID·실 ID·통행 깊이·결과 불변식을 상태마다 검사해 results.json 에 쓰고, 그림·표를 data.json 에 넣는다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
// #69 담당 파일(edits.mjs)은 읽기만 한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, samePolygon, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local, r3 } from '../2026-12-12-dcel-local-edits/edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const clone = (x) => JSON.parse(JSON.stringify(x));

// ================= 1. 부분 정의 (시험용 표기) =================
// 좌표식 expr: 수 | {ref:'G.x3', d} (축) | {ref:'<벽 ID>', d} (벽 선: 수평 벽이면 y, 수직 벽이면 x) | {mid:'<벽 ID>', d} (벽 가운데) | {avg:[e1, e2], d}
const DEFS = {
  홀: {
    fr: 'salle',
    params: { x: '좌우 축 [i0, i1]', y: '앞뒤 축 [j0, j1]', roof: '평 | 볼트' },
    cond: '격자 G 가 있을 때',
    steps: [
      '벽 세우기 ×4: 네 축 위(앞 w.s, 오른 w.e, 뒤 w.n, 왼 w.w)',
      '기둥 놓기: (지붕이 평이고 폭이 4칸 이상일 때) 안쪽 축 교점마다 col.i.j',
      '실 놓기: 기준점 = 네 축의 가운데, 용도 홀',
    ],
    inv: ['벽은 축 위', '평지붕이고 4칸 이상이면 안쪽 교점에 기둥', '실 하나(face 하나)'],
  },
  현관: {
    fr: 'vestibule',
    params: { against: '기댈 벽(뒤)', x: '좌우 축 [i0, i1]', front: '앞 축', door: '문 폭' },
    cond: '기댈 벽이 있고, 그 벽이 좌우 축 구간을 덮을 때',
    steps: [
      '벽 세우기 ×3: 앞 w.s, 오른 w.e, 왼 w.w (뒤는 기댈 벽, 만들지 않음)',
      '개구부 뚫기 + 문: 앞 벽 가운데 door.front, 기댄 벽 가운데 door.back',
      '실 놓기: 기준점 = 가운데, 용도 현관',
    ],
    inv: ['폭 ≥ 깊이 (적합성이 요구하면 정사각형)', '문으로 닫힘: 앞 문과 뒤 문이 가운데 축 위', '실 하나'],
  },
  포치: {
    fr: 'porche',
    params: { host: '기댈 바깥 벽', n: '기둥 사이 수', bay: '기둥 사이 간격(m)', depth: '깊이(m)', roof: '평 | 볼트' },
    cond: '기댈 벽의 바깥이 외부일 때',
    steps: [
      '축 놓기(국소): 앞줄 = 기댈 벽 선 − 깊이, 세로 축 n+1 개 = 벽 가운데 ± k·간격',
      '기둥 놓기: 앞줄 교점마다 col.k (지붕이 볼트일 때 뒷줄 교점에도 col.b.k)',
      '가상 경계 긋기: 앞 e.front, 옆 e.l·e.r (열린 앞)',
      '실 놓기: 기준점 = 가운데, 용도 포치(덮인 외부)',
    ],
    inv: ['폭 ≥ 깊이', '뒷변 두 끝이 기댈 벽 구간 안', '앞은 열림(벽 없음)', '기둥은 앞줄 교점 위'],
  },
};

// 펼치기: 정의 + 인자 → 원자(구성원) 목록. 원자 ID = 부분 ID + '.' + 역할
function expand(def, id, a, S) {
  const at = [], A = (o) => at.push({ ...o, id: `${id}.${o.role}`, owner: id });
  if (def === '홀') {
    const [i0, i1] = a.x, [j0, j1] = a.y;
    const X = (i) => ({ ref: `G.x${i}` }), Y = (j) => ({ ref: `G.y${j}` });
    A({ t: 'v', role: 'sw', x: X(i0), y: Y(j0) }); A({ t: 'v', role: 'se', x: X(i1), y: Y(j0) });
    A({ t: 'v', role: 'ne', x: X(i1), y: Y(j1) }); A({ t: 'v', role: 'nw', x: X(i0), y: Y(j1) });
    A({ t: 'e', role: 'w.s', path: [`${id}.sw`, `${id}.se`] }); A({ t: 'e', role: 'w.e', path: [`${id}.se`, `${id}.ne`] });
    A({ t: 'e', role: 'w.n', path: [`${id}.ne`, `${id}.nw`] }); A({ t: 'e', role: 'w.w', path: [`${id}.nw`, `${id}.sw`] });
    if (a.roof === '평' && i1 - i0 >= 4) for (let i = i0 + 1; i < i1; i++) for (let j = j0 + 1; j < j1; j++) A({ t: 'c', role: `col.${i - i0}.${j - j0}`, x: X(i), y: Y(j) });
    A({ t: 's', role: 'space', use: '홀', x: { avg: [X(i0), X(i1)] }, y: { avg: [Y(j0), Y(j1)] } });
  }
  if (def === '현관') {
    const [i0, i1] = a.x, X = (i) => ({ ref: `G.x${i}` }), F = { ref: `G.y${a.front}` }, Bk = { ref: a.against };
    A({ t: 'v', role: 'sw', x: X(i0), y: F }); A({ t: 'v', role: 'se', x: X(i1), y: F });
    A({ t: 'v', role: 'ne', x: X(i1), y: Bk }); A({ t: 'v', role: 'nw', x: X(i0), y: Bk });
    A({ t: 'e', role: 'w.s', path: [`${id}.sw`, `${id}.se`] }); A({ t: 'e', role: 'w.e', path: [`${id}.se`, `${id}.ne`] }); A({ t: 'e', role: 'w.w', path: [`${id}.nw`, `${id}.sw`] });
    A({ t: 'o', role: 'door.front', host: `${id}.w.s`, s: { mid: `${id}.w.s`, d: -a.door / 2 }, width: a.door, door: true });
    A({ t: 'o', role: 'door.back', host: a.against, s: { mid: a.against, d: -a.door / 2 }, width: a.door, door: true });
    A({ t: 's', role: 'space', use: '현관', x: { avg: [X(i0), X(i1)] }, y: { avg: [F, Bk] } });
  }
  if (def === '포치') {
    const H = a.host, half = (a.n * a.bay) / 2, Fy = { ref: H, d: -a.depth };
    A({ t: 'v', role: 'bl', x: { mid: H, d: -half }, y: { ref: H } }); A({ t: 'v', role: 'br', x: { mid: H, d: half }, y: { ref: H } });
    A({ t: 'v', role: 'fl', x: { mid: H, d: -half }, y: Fy }); A({ t: 'v', role: 'fr', x: { mid: H, d: half }, y: Fy });
    A({ t: 'e', role: 'e.front', kind: 'virtual', path: [`${id}.fl`, `${id}.fr`] });
    A({ t: 'e', role: 'e.l', kind: 'virtual', path: [`${id}.bl`, `${id}.fl`] }); A({ t: 'e', role: 'e.r', kind: 'virtual', path: [`${id}.fr`, `${id}.br`] });
    for (let k = 0; k <= a.n; k++) A({ t: 'c', role: `col.${k}`, x: { mid: H, d: -half + k * a.bay }, y: Fy });
    if (a.roof === '볼트') for (let k = 0; k <= a.n; k++) A({ t: 'c', role: `col.b.${k}`, x: { mid: H, d: -half + k * a.bay }, y: { ref: H } });
    A({ t: 's', role: 'space', use: '포치', x: { mid: H }, y: { ref: H, d: -a.depth / 2 } });
  }
  void S;
  return at;
}

// ================= 2. 상태(원본)와 풀기 =================
// 상태 = 격자 + 원자(주인 부분 또는 없음) + 구성 기록 + 계보 + 액션 기록
function newState() { return { grid: null, atoms: new Map(), parts: new Map(), lineage: [], log: [], alerts: [] }; }
const cloneState = (S) => ({ grid: clone(S.grid), atoms: new Map([...S.atoms].map(([k, v]) => [k, clone(v)])), parts: new Map([...S.parts].map(([k, v]) => [k, clone(v)])), lineage: clone(S.lineage), log: clone(S.log), alerts: [] });

function apply(S, act) {
  S.log.push(act);
  if (act.act === '격자 놓기' || act.act === '격자 고치기') { S.grid = { ...(S.grid || {}), ...act.args }; return { act, diff: { added: [], removed: [], kept: [], changed: [] } }; }
  if (act.act === '부분 놓기') {
    const atoms = expand(act.def, act.id, act.args, S);
    for (const x of atoms) S.atoms.set(x.id, x);
    S.parts.set(act.id, { id: act.id, def: `${act.def}@v0`, args: clone(act.args), members: Object.fromEntries(atoms.map((x) => [x.role, x.id])), leans: leansOf(act), step: S.log.length });
    return { act, diff: { added: atoms.map((x) => x.id), kept: [], removed: [], changed: [] } };
  }
  if (act.act === '부분 고치기') { // 인자 바꾸기 → 다시 펼치기 → 역할로 맞춤
    const P = S.parts.get(act.id); if (!P) throw new Error(`${act.id}: 구성 기록 없음(풀린 부분은 고칠 수 없다)`);
    const args = { ...P.args, ...act.args }, def = P.def.split('@')[0];
    const atoms = expand(def, act.id, args, S), ids = new Set(atoms.map((x) => x.id));
    const old = Object.values(P.members);
    const diff = { added: atoms.filter((x) => !S.atoms.has(x.id)).map((x) => x.id), removed: old.filter((i) => !ids.has(i)), kept: [], changed: [] };
    for (const x of atoms) if (S.atoms.has(x.id)) (JSON.stringify(S.atoms.get(x.id)) === JSON.stringify(x) ? diff.kept : diff.changed).push(x.id);
    for (const i of diff.removed) S.atoms.delete(i);
    for (const x of atoms) S.atoms.set(x.id, x);
    P.args = args; P.members = Object.fromEntries(atoms.map((x) => [x.role, x.id]));
    return { act, diff };
  }
  if (act.act === '부분 풀기') { // 구성 기록을 계보로. 원자는 ID 와 자리 참조를 지킨 채 남고 주인만 없어진다
    const P = S.parts.get(act.id);
    S.lineage.push({ ...clone(P), exploded: S.log.length, by: act.by || '부분 풀기' });
    for (const i of Object.values(P.members)) { const x = S.atoms.get(i); x.owner = null; }
    S.parts.delete(act.id);
    return { act, diff: { added: [], removed: [], kept: Object.values(P.members), changed: [] } };
  }
  if (act.act === '꼭짓점 옮기기') { // 사람이 직접 고침(ADR-0003 결정 7: 이것도 액션)
    const x = S.atoms.get(act.id);
    if (x.owner) { // 정책(결정 요청 2 추천안 C): 구성원을 직접 고치면 그 부분을 풀고 알린다
      S.alerts.push(`${act.id} 는 ${x.owner} 의 구성원이다 → ${x.owner} 를 풀고 고침`);
      apply(S, { act: '부분 풀기', id: x.owner, by: `직접 고치기(${act.id})` });
    }
    for (const ax of ['x', 'y']) if (act.d[ax]) x[ax] = { ...x[ax], d: r3((x[ax].d || 0) + act.d[ax]) };
    return { act, diff: { added: [], removed: [], kept: [], changed: [act.id] } };
  }
  throw new Error(act.act);
}
function leansOf(act) { return act.def === '현관' ? [act.args.against] : act.def === '포치' ? [act.args.host] : ['G']; }

// ================= 3. 풀기(좌표 계산)와 DSL 모델 =================
function resolve(S) {
  const g = S.grid, ax = { x: (i) => g.x0 + i * g.bay, y: (j) => g.y0 + j * g.bay };
  const P = {};
  const vtx = (id) => { if (!P[id]) { const v = S.atoms.get(id); P[id] = [ev(v.x, 'x'), ev(v.y, 'y')].map(r3); } return P[id]; };
  const wall = (id) => { const e = S.atoms.get(id); return e.path.map(vtx); };
  function ev(e, k) {
    if (typeof e === 'number') return e;
    const d = e.d || 0;
    if (e.avg) return (ev(e.avg[0], k) + ev(e.avg[1], k)) / 2 + d;
    if (e.mid) { const [a, b] = wall(e.mid); return (k === 'x' ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2) + d; }
    const m = /^G\.([xy])(\d+)$/.exec(e.ref);
    if (m) return ax[m[1]](+m[2]) + d;
    const [a] = wall(e.ref); return (k === 'x' ? a[0] : a[1]) + d; // 벽 선
  }
  const model = { id: 'PART', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [], columns: [] };
  const cols = [];
  for (const x of S.atoms.values()) {
    if (x.t === 'v') model.vertices[x.id] = vtx(x.id);
    if (x.t === 'e') model.edges.push({ id: x.id, kind: x.kind || 'wall', path: x.path, ...(x.kind === 'virtual' ? {} : { thickness: 0.2 }) });
    if (x.t === 'c') cols.push({ id: x.id, at: [ev(x.x, 'x'), ev(x.y, 'y')].map(r3), owner: x.owner });
    if (x.t === 's') model.spaces.push({ id: x.id, name: x.use, at: [ev(x.x, 'x'), ev(x.y, 'y')].map(r3) });
  }
  for (const x of S.atoms.values()) if (x.t === 'o') {
    const host = S.atoms.get(x.host), [a] = wall(x.host), [, b] = wall(x.host), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const s = L / 2 + (x.s.d || 0);
    model.openings.push({ id: x.id, host: x.host, from: host.path[0], s: r3(s), width: x.width, fill: { kind: 'door', id: `${x.id}.fill` } });
  }
  return { model, cols };
}

// ================= 4. 읽기와 검사 =================
function read(S) {
  const { model, cols } = resolve(S);
  const r = build({ ...model, columns: [] }); // 기둥은 face 를 바꾸지 않는다(그림에는 그린다)
  const V = r.vertices;
  const faces = r.faces.filter((f) => f.outer).map((f) => ({ fid: f.id, space: f.space, outer: f.outer.map((v) => V[v]), area: f.area }));
  // 통행 깊이(외부 기준, D-068)
  const adj = r.adjacency.filter((e) => e.passable);
  const depth = { [OUT]: 0 }; const q = [OUT];
  while (q.length) { const u = q.shift(); for (const e of adj) { const w = e.a === u ? e.b : e.b === u ? e.a : null; if (w && depth[w] === undefined) { depth[w] = depth[u] + 1; q.push(w); } } }
  return { model, cols, faces, adjacency: r.adjacency.map((e) => ({ a: e.a, b: e.b, passable: e.passable, through: e.through })), depth };
}
const W = (m, id) => { const e = m.edges.find((x) => x.id === id); return e.path.map((v) => m.vertices[v]); };
function invariants(S, R) {
  const out = [];
  const m = R.model;
  for (const P of S.parts.values()) {
    const d = P.def.split('@')[0], id = P.id;
    const box = (ids) => { const ps = ids.map((v) => m.vertices[`${id}.${v}`]); const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]); return { w: r3(Math.max(...xs) - Math.min(...xs)), h: r3(Math.max(...ys) - Math.min(...ys)), cx: r3((Math.max(...xs) + Math.min(...xs)) / 2) }; };
    const oneFace = R.faces.filter((f) => f.space === `${id}.space`).length === 1;
    if (d === '홀') {
      const g = S.grid, onAxis = ['sw', 'ne'].every((v) => { const p = m.vertices[`${id}.${v}`]; return Number.isInteger(r3((p[0] - g.x0) / g.bay)) && Number.isInteger(r3((p[1] - g.y0) / g.bay)); });
      const b = box(['sw', 'se', 'ne', 'nw']), n = r3(b.w / g.bay), need = P.args.roof === '평' && n >= 4;
      const cols = R.cols.filter((c) => c.owner === id).length, want = need ? (P.args.x[1] - P.args.x[0] - 1) * (P.args.y[1] - P.args.y[0] - 1) : 0;
      out.push({ part: id, def: d, w: b.w, depth: b.h, checks: [['벽은 축 위', onAxis], ['안쪽 교점 기둥', cols === want], ['실 하나', oneFace]] });
    }
    if (d === '현관') {
      const b = box(['sw', 'se', 'ne', 'nw']);
      const doorMid = ['door.front', 'door.back'].every((r) => { const o = m.openings.find((x) => x.id === `${id}.${r}`); const [a, c] = W(m, o.host); const t = (o.s + o.width / 2) / Math.hypot(c[0] - a[0], c[1] - a[1]); return Math.abs(a[0] + (c[0] - a[0]) * t - b.cx) < 1e-6; });
      out.push({ part: id, def: d, w: b.w, depth: b.h, checks: [['폭 ≥ 깊이', b.w >= b.h - 1e-9], ['앞·뒤 문이 가운데 축 위', doorMid], ['실 하나', oneFace]] });
    }
    if (d === '포치') {
      const b = box(['bl', 'br', 'fl', 'fr']), [ha, hb] = W(m, P.args.host), lo = Math.min(ha[0], hb[0]), hi = Math.max(ha[0], hb[0]);
      const onHost = ['bl', 'br'].every((v) => { const p = m.vertices[`${id}.${v}`]; return p[0] > lo + 1e-6 && p[0] < hi - 1e-6; });
      const outside = R.adjacency.some((e) => (e.a === `${id}.space` || e.b === `${id}.space`) && (e.a === OUT || e.b === OUT) && e.passable);
      out.push({ part: id, def: d, w: b.w, depth: b.h, checks: [['폭 ≥ 깊이', b.w >= b.h - 1e-9], ['뒷변이 기댈 벽 안', onHost], ['앞이 외부로 열림', outside], ['실 하나', oneFace]] });
    }
  }
  return out;
}
// 두 상태 비교: 국소 편집(꼭짓점 옮기기) = 다시 계산인가, 이름·실 ID 가 지켜졌나
function compare(S0, R0, S1, R1) {
  const sameKeys = Object.keys(R0.model.vertices).sort().join() === Object.keys(R1.model.vertices).sort().join();
  const sameEdges = JSON.stringify(R0.model.edges.map((e) => [e.id, e.kind, e.path]).sort()) === JSON.stringify(R1.model.edges.map((e) => [e.id, e.kind, e.path]).sort());
  let local = null;
  if (sameKeys && sameEdges) {
    const L = new Local({ ...R0.model, columns: [] });
    const moves = Object.fromEntries(Object.entries(R1.model.vertices).filter(([k, p]) => p[0] !== R0.model.vertices[k][0] || p[1] !== R0.model.vertices[k][1]));
    L.begin(); const ok = L.moveVertices(moves); L.end();
    const lf = L.faces();
    const same = ok && lf.length === R1.faces.length && R1.faces.every((f) => lf.some((g) => samePolygonLoose(g.outer, f.outer)));
    local = { moved: Object.keys(moves).length, topologyKept: ok, sameAsRebuild: same };
  }
  const sp = (R) => Object.fromEntries(R.faces.map((f) => [f.space, r3(f.area)]));
  const a = sp(R0), b = sp(R1);
  return {
    parts: { before: [...S0.parts.keys()], after: [...S1.parts.keys()], kept: [...S0.parts.keys()].every((k) => S1.parts.has(k)) },
    spaceIds: { before: Object.keys(a).sort(), after: Object.keys(b).sort(), same: Object.keys(a).sort().join() === Object.keys(b).sort().join(), unnamed: R1.faces.filter((f) => !String(f.space).includes('.space')).map((f) => f.space) },
    areas: Object.fromEntries(Object.keys(b).map((k) => [k, [a[k] ?? null, b[k]]])),
    depth: { before: R0.depth, after: R1.depth },
    topoSame: sameKeys && sameEdges, local,
  };
}
// T 교점은 모두 원본의 이름 있는 꼭짓점(P1.bl 이 V1.w.s 위 등)이라 평면화가 새 꼭짓점을 만들지 않는다. face 는 좌표로 엄격히 비교한다
function samePolygonLoose(lOuter, rOuter) { return samePolygon(lOuter, rOuter, 1e-3); }

// ================= 5. 시나리오 =================
const PROGRAM = [
  { act: '격자 놓기', id: 'G', args: { bay: 3.0, x0: 1.5, y0: 0, nx: 6, ny: 6 } },
  { act: '부분 놓기', id: 'H1', def: '홀', args: { x: [0, 5], y: [2, 5], roof: '평' } },
  { act: '부분 놓기', id: 'V1', def: '현관', args: { against: 'H1.w.s', x: [1, 4], front: 1, door: 1.5 } },
  { act: '부분 놓기', id: 'P1', def: '포치', args: { host: 'V1.w.s', n: 3, bay: 2.4, depth: 3.0, roof: '평' } },
];
const GEN = []; // 생성 단계
let S = newState();
for (const act of PROGRAM) { const res = apply(S, act); const R = read(S); GEN.push({ act, diff: res.diff, S: cloneState(S), R, inv: invariants(S, R) }); }
const BASE = cloneState(S);
// 고치기
const EDITS = [
  { key: 'E1', title: '포치 기둥 간격 2.4 → 2.8', act: { act: '부분 고치기', id: 'P1', args: { bay: 2.8 } } },
  { key: 'E2', title: '포치 기둥 사이 3 → 5 (간격 1.6)', act: { act: '부분 고치기', id: 'P1', args: { n: 5, bay: 1.6 } } },
  { key: 'E3', title: '격자 간격 3.0 → 3.3', act: { act: '격자 고치기', id: 'G', args: { bay: 3.3 } } },
  { key: 'E4', title: '포치 기둥 사이 3 → 1', act: { act: '부분 고치기', id: 'P1', args: { n: 1 } } },
];
const ED = [];
for (const e of EDITS) {
  const S0 = cloneState(BASE), R0 = read(S0), S1 = cloneState(BASE);
  const res = apply(S1, e.act); const R1 = read(S1);
  ED.push({ ...e, diff: res.diff, S0, R0, S1, R1, inv: invariants(S1, R1), cmp: compare(S0, R0, S1, R1) });
}
// 풀기: X1 현관 풀기 → X2 풀린 벽 직접 고치기 → X3 격자 고치기(풀린 원자도 참조로 따라감) / Y: 풀지 않고 구성원을 직접 고치기
const XS = [];
{
  let s = cloneState(BASE); let prev = cloneState(s), Rp = read(prev);
  for (const [key, title, act] of [
    ['X1', '현관 V1 풀기', { act: '부분 풀기', id: 'V1' }],
    ['X2', '풀린 벽 V1.w.e 를 1.5 옮김', { act: '꼭짓점 옮기기', id: 'V1.se', d: { x: 1.5 } }],
    ['X3', '격자 간격 3.0 → 3.3', { act: '격자 고치기', id: 'G', args: { bay: 3.3 } }],
    ['X4', '포치 기둥 간격 2.4 → 2.8', { act: '부분 고치기', id: 'P1', args: { bay: 2.8 } }],
  ]) {
    if (key === 'X2') apply(s, { act: '꼭짓점 옮기기', id: 'V1.ne', d: { x: 1.5 } });
    const res = apply(s, act); const R = read(s);
    XS.push({ key, title, diff: res.diff, S: cloneState(s), R, inv: invariants(s, R), cmp: compare(prev, Rp, s, R), lineage: clone(s.lineage), parts: [...s.parts.keys()] });
    prev = cloneState(s); Rp = R;
  }
}
const Y = (() => { const s = cloneState(BASE); apply(s, { act: '꼭짓점 옮기기', id: 'V1.se', d: { x: 1.5 } }); const alerts = [...s.alerts]; apply(s, { act: '꼭짓점 옮기기', id: 'V1.ne', d: { x: 1.5 } }); const R = read(s); return { alerts, parts: [...s.parts.keys()], lineage: clone(s.lineage), R, inv: invariants(s, R) }; })();

// ---------- results.json ----------
const recOf = (S, id) => S.parts.get(id);
const results = {
  defs: DEFS,
  program: PROGRAM,
  generation: GEN.map((g) => ({ act: g.act, added: g.diff?.added ?? [], faces: g.R.faces.map((f) => ({ space: f.space, area: f.area })), depth: g.R.depth, inv: g.inv })),
  records: Object.fromEntries([...BASE.parts].map(([k, v]) => [k, v])),
  edits: ED.map((e) => ({ key: e.key, title: e.title, act: e.act, diff: e.diff, inv: e.inv, cmp: e.cmp, record: recOf(e.S1, e.act.id) ?? null })),
  explode: XS.map((x) => ({ key: x.key, title: x.title, diff: x.diff, parts: x.parts, lineage: x.lineage, inv: x.inv, cmp: x.cmp })),
  directEditInsidePart: { alerts: Y.alerts, parts: Y.parts, lineage: Y.lineage, inv: Y.inv },
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

// ================= 6. 그림 =================
const rect = (a, b, t) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * t / 2, ny = (dx / L) * t / 2; return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map((p) => p.map(r3)); };
const T = (p, o = [0, 0]) => [r3(p[0] + o[0]), r3(p[1] + o[1])];
function planShapes(R, { o = [0, 0], zone = [], ghostOf = null, labels = true, showGrid = null, accentEdges = [], labelTop = Infinity } = {}) {
  const m = R.model, out = [];
  if (showGrid) {
    const g = showGrid; for (let i = 0; i < g.nx; i++) out.push({ kind: 'polyline', role: 'grid', points: [T([g.x0 + i * g.bay, g.y0 - 0.6], o), T([g.x0 + i * g.bay, g.y0 + (g.ny - 1) * g.bay + 0.6], o)] });
    for (let j = 0; j < g.ny; j++) out.push({ kind: 'polyline', role: 'grid', points: [T([g.x0 - 0.6, g.y0 + j * g.bay], o), T([g.x0 + (g.nx - 1) * g.bay + 0.6, g.y0 + j * g.bay], o)] });
  }
  if (ghostOf) for (const f of ghostOf.faces) out.push({ kind: 'polygon', role: 'ghost', points: f.outer.map((p) => T(p, o)) });
  for (const f of R.faces) {
    const part = String(f.space).split('.')[0];
    const nm = m.spaces.find((s) => s.id === f.space)?.name ?? '';
    out.push({ kind: 'polygon', role: zone.includes(part) ? 'zone' : 'space', points: f.outer.map((p) => T(p, o)), ...(labels ? { label: `${part} ${nm}`, labelAt: ((p) => [p[0], Math.min(p[1], labelTop)])(T(m.spaces.find((s) => s.id === f.space)?.at ?? f.outer[0], o)) } : {}) });
  }
  for (const e of m.edges) {
    const pts = e.path.map((v) => m.vertices[v]);
    if (e.kind === 'virtual') { out.push({ kind: 'polyline', role: accentEdges.includes(e.id) ? 'accent' : 'note', points: pts.map((p) => T(p, o)) }); continue; }
    // 문 자리를 비우고 벽을 그린다
    const [a, b] = pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const gaps = m.openings.filter((x) => x.host === e.id).map((x) => [x.s, x.s + x.width]).sort((p, q) => p[0] - q[0]);
    let s0 = 0; const segs = [];
    for (const [g0, g1] of gaps) { segs.push([s0, g0]); s0 = g1; } segs.push([s0, L]);
    const at = (s) => [a[0] + u[0] * s, a[1] + u[1] * s];
    for (const [p, q] of segs) if (q - p > 1e-6) out.push({ kind: 'polygon', role: accentEdges.includes(e.id) ? 'accent' : 'cut', points: rect(at(p), at(q), 0.2).map((x) => T(x, o)) });
    for (const [g0, g1] of gaps) out.push({ kind: 'polyline', role: 'opening', points: [T(at(g0), o), T(at(g1), o)] });
  }
  for (const c of R.cols) out.push({ kind: 'circle', role: 'cut', at: T(c.at, o), r: 0.2 });
  return out;
}
const O = [1.0, 1.6];
const PW = 19.5, PH = 18.6;
const cap = (t, x = PW / 2, y = PH - 0.5) => ({ kind: 'text', at: [x, y], text: t, size: 's' });

// F1 부분 형식 v0: 정의 → 구성 기록 → 원자 (diagram)
const box = (x, y, w, h, role = 'mass') => ({ kind: 'polygon', role, points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
const lines = (x, y0, arr, dy = 0.78) => arr.map((t, k) => ({ kind: 'text', at: [x, y0 - k * dy], text: t, size: 's', anchor: 'start' }));
const F1 = {
  id: 'F1', view: 'diagram', units: 'm', width: 16, height: 23.2,
  caption: '그림 1. 부분 형식 v0 의 세 층(위에서 아래로). 맨 위 부분 정의(유형 쪽)는 이름, 인자, 적용 조건, 액션 순서, 결과 불변식을 갖는다. 가운데 구성 기록(인스턴스 쪽)은 부분 ID, 정의 이름과 판, 인자 값, 역할 → 원자 ID 표, 기댄 것을 갖는다. 맨 아래 원자는 지금 정의서의 원자 그대로이고, 원자 ID 는 부분 ID + 역할(P1.col.0)이다. 아래로 가는 화살표는 펼치기(생성), 오른쪽 위로 가는 화살표는 결과 불변식 검사(읽기)다. 맨 아래 흐린 상자: 풀면 구성 기록은 계보로 가고 원자는 남는다. 시험용 표기이며 결정이 아니다. 근거 C9~C14.',
  shapes: [
    box(0.4, 16.4, 12.4, 6.4), { kind: 'text', at: [6.6, 22.2], text: '부분 정의  포치@v0', size: 'l' },
    ...lines(0.8, 21.1, ['이름: 포치 (porche)', '인자: host, n, bay, depth, roof', '적용 조건: host 바깥이 외부일 때', '순서: 국소 축 → 기둥 → 가상 경계 → 실', '결과 불변식: 폭 ≥ 깊이, 뒷변이 host 안, 앞 열림']),
    { kind: 'arrow', role: 'accent', points: [[6.6, 16.3], [6.6, 15.3]], text: '부분 놓기 + 인자 값', textAt: [9.6, 15.8] },
    box(0.4, 8.6, 12.4, 6.6, 'zone'), { kind: 'text', at: [6.6, 14.6], text: '구성 기록  P1', size: 'l' },
    ...lines(0.8, 13.5, ['정의: 포치@v0', '인자: host V1.w.s, n 3, bay 2.4, depth 3.0', '역할 → 원자: col.0 → P1.col.0, …', 'e.front → P1.e.front, space → P1.space', '기댄 것: V1.w.s (만들지 않음)', '액션 기록: 4 번째 줄']),
    { kind: 'arrow', role: 'accent', points: [[6.6, 8.5], [6.6, 7.5]], text: '펼침', textAt: [8.0, 8.0] },
    box(0.4, 2.0, 12.4, 5.4), { kind: 'text', at: [6.6, 6.8], text: '원자', size: 'l' },
    ...lines(0.8, 5.7, ['꼭짓점 P1.bl·br·fl·fr  {ref: V1.w.s, d: −3.0}', '기둥 P1.col.0 ~ P1.col.3', '가상 경계 P1.e.front·e.l·e.r', '실 P1.space (기준점)']),
    { kind: 'arrow', role: 'note', points: [[12.9, 4.6], [14.4, 4.6], [14.4, 19.6], [12.9, 19.6]] },
    { kind: 'text', at: [14.5, 12.8], text: '불변식', size: 's' }, { kind: 'text', at: [14.5, 12.0], text: '검사', size: 's' },
    box(0.4, 0.2, 12.4, 1.4, 'ghost'), { kind: 'text', at: [6.6, 0.9], text: '풀기 → 계보 { P1, 정의, 인자, 역할표 } · 원자는 남음', size: 's' },
  ],
};
// F2 생성: 격자 → 홀 → 현관 → 포치
const gridRead = (() => { const s = newState(); apply(s, PROGRAM[0]); return { model: { vertices: {}, edges: [], openings: [], spaces: [] }, faces: [], cols: [], depth: {} }; })();
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true,
  caption: `그림 2. 액션 기록 네 줄로 세 부분을 놓는다(results.json 의 generation). (a) 격자 놓기 G(간격 3.0). (b) 부분 놓기 H1 = 홀(축 x0~x5, y2~y5, 평지붕): 벽 넷, 폭이 4칸 이상이라 안쪽 교점 여덟에 기둥, 실 하나. (c) 부분 놓기 V1 = 현관(H1.w.s 에 기댐, 축 x1~x4, 앞 축 y1): 벽 셋, 앞 문과 H1 벽 위 뒤 문(둘 다 가운데), 실 하나. (d) 부분 놓기 P1 = 포치(V1.w.s 에 기댐, 기둥 사이 3 × 2.4, 깊이 3.0): 앞줄 기둥 넷, 가상 경계 셋(가는 선), 실 하나. 파란 영역이 그 단계에서 놓은 부분이다. 통행 깊이(외부 기준)는 포치 ${GEN[3].R.depth['P1.space']}, 현관 ${GEN[3].R.depth['V1.space']}, 홀 ${GEN[3].R.depth['H1.space']}. 원본 도판을 옮기지 않았고, 뒤랑의 부분 서술에서 재구성했다. 근거 C1~C5, C17.`,
  panels: [
    { title: '격자 G', shapes: [...planShapes(gridRead, { o: O, showGrid: PROGRAM[0].args }), cap('격자 놓기: 간격 3.0')] },
    { title: '홀 H1', shapes: [...planShapes(GEN[1].R, { o: O, zone: ['H1'], showGrid: PROGRAM[0].args }), cap('벽 4 + 기둥 8 + 실')] },
    { title: '현관 V1', shapes: [...planShapes(GEN[2].R, { o: O, zone: ['V1'], showGrid: PROGRAM[0].args }), cap('벽 3 + 문 2 + 실 (H1.w.s 에 기댐)')] },
    { title: '포치 P1', shapes: [...planShapes(GEN[3].R, { o: O, zone: ['P1'], showGrid: PROGRAM[0].args }), cap('기둥 4 + 가상 경계 3 + 실')] },
  ].map((p) => ({ ...p, width: PW, height: PH })),
};
// F3 고치기: 폭 바꾸기 넷
const invTxt = (e) => { const bad = e.inv.flatMap((p) => p.checks.filter((c) => !c[1]).map((c) => `${p.part} ${c[0]}`)); return bad.length ? `불변식 어긋남: ${bad.join(', ')}` : '불변식 모두 지킴'; };
const ZO = [-0.5, 1.4], ZW = 18.5, ZH = 12.6; // 앞쪽(포치·현관·홀 앞부분)만 확대한 창: 세계 x 0.5~19, y −1.4~11.2
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true,
  caption: `그림 3. 부분 고치기: 인자를 바꾸고 다시 펼친다(results.json 의 edits). 흐린 선이 고치기 전 face 다. (a) E1 포치 기둥 간격 2.4 → 2.8: 폭 ${ED[0].inv.find((p) => p.part === 'P1').w}, 꼭짓점 ${ED[0].cmp.local?.moved}개 옮기기로 끝나고(위상 그대로, 국소 편집 = 다시 계산 ${ED[0].cmp.local?.sameAsRebuild ? '같음' : '다름'}). (b) E2 기둥 사이 3 → 5(간격 1.6): 기둥 ${ED[1].diff.added.length}개가 새 ID 로 더해지고 나머지 역할은 ID 를 지킨다. (c) E3 격자 간격 3.0 → 3.3: 부분 인자는 그대로인데 세 부분이 모두 참조를 따라 커진다(꼭짓점 ${ED[2].cmp.local?.moved}개). (d) E4 기둥 사이 3 → 1: 기둥 ${ED[3].diff.removed.length}개가 지워지고, 포치 폭 ${ED[3].inv.find((p) => p.part === 'P1').w} < 깊이 3.0 이라 결과 불변식 '폭 ≥ 깊이' 가 어긋나 알림이 난다. 넷 모두 부분 이름 H1·V1·P1 과 실 ID 셋이 그대로다. 근거 C17~C21.`,
  panels: ED.map((e) => ({
    title: `${e.title} · ${e.inv.some((p) => p.checks.some((c) => !c[1])) ? '알림: 폭 < 깊이' : '이름·실 ID 유지'}`, width: ZW, height: ZH,
    shapes: planShapes(e.R1, { o: ZO, zone: e.key === 'E3' ? ['H1', 'V1', 'P1'] : ['P1'], ghostOf: e.R0, labelTop: ZH - 0.8 }),
  })),
};
// F4 풀기
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true,
  caption: `그림 4. 부분 풀기(미분)와 그 뒤(results.json 의 explode). (a) X1 현관 V1 풀기: 구성 기록 V1 이 계보로 가고(계보 ${XS[0].lineage.length}건), 원자 ${XS[0].diff.kept.length}개는 ID(V1.w.s 등)와 자리 참조를 지킨 채 남는다. 그림은 바뀌지 않는다. 파란 테두리가 주인 없는 원자다. (b) X2 풀린 벽 V1.w.e 를 1.5 옮김: 검사할 불변식이 없으므로 현관이 축에서 비켜도 알림이 없다. 문은 원자 참조(벽 가운데)를 따라 함께 옮겨져 이제 홀의 가운데 축에서 벗어난다. (c) X3 격자 간격 3.0 → 3.3: 풀린 원자도 축 참조를 지켜 따라간다. (d) X4 포치 기둥 간격 2.4 → 2.8: 포치는 풀린 벽 V1.w.s 에 그대로 기대 있어 고치기가 된다. 근거 C22~C24.`,
  panels: XS.map((x, i) => ({
    title: `${x.title} · 부분 ${x.parts.join('·')}`, width: ZW, height: ZH,
    shapes: planShapes(x.R, { o: ZO, zone: i === 3 ? ['P1'] : [], ghostOf: i === 0 ? null : XS[i - 1].R, accentEdges: ['V1.w.s', 'V1.w.e', 'V1.w.w'], labelTop: ZH - 0.8 }),
  })),
};
// F5 D-038 대응: 부분 · 유형 · 패턴
const F5 = {
  id: 'F5', view: 'diagram', units: 'm', wide: true, width: 24, height: 11,
  caption: '그림 5. 부분, 유형, 패턴은 같은 꼴(복합 액션 + 불변식)이고, 차이는 원본에 인스턴스 기록을 남기느냐다. 왼쪽 부분(ADR-0030)은 복합 액션 + 결과 불변식 + 구성 기록(원본에 남음). 가운데 유형(D-038, ADR-0034)은 유형 불변식 + 생성 복합 액션이고, 유형 카드는 문서다. 오른쪽 패턴(D-062, ADR-0036 초안)은 생성 복합 액션 + 결과 불변식이다. 셋의 공통 칸(파란 띠)이 부분 정의다. 근거 C9~C11.',
  shapes: [
    box(0.4, 1.2, 7.2, 8.4), { kind: 'text', at: [4, 8.9], text: '부분 (ADR-0030)', size: 'l' },
    box(8.4, 1.2, 7.2, 8.4), { kind: 'text', at: [12, 8.9], text: '유형 (D-038)', size: 'l' },
    box(16.4, 1.2, 7.2, 8.4), { kind: 'text', at: [20, 8.9], text: '패턴 (D-062)', size: 'l' },
    box(0.6, 5.2, 22.8, 2.6, 'zone'),
    { kind: 'text', at: [4, 7.1], text: '복합 액션(순서)', size: 's' }, { kind: 'text', at: [4, 6.0], text: '결과 불변식', size: 's' },
    { kind: 'text', at: [12, 7.1], text: '생성 복합 액션', size: 's' }, { kind: 'text', at: [12, 6.0], text: '유형 불변식', size: 's' },
    { kind: 'text', at: [20, 7.1], text: '해법 = 액션 순서', size: 's' }, { kind: 'text', at: [20, 6.0], text: '결과 불변식', size: 's' },
    { kind: 'text', at: [4, 3.9], text: '+ 구성 기록', size: 's' }, { kind: 'text', at: [4, 2.9], text: '(원본에 남음)', size: 's' },
    { kind: 'text', at: [12, 3.9], text: '+ 유형 카드', size: 's' }, { kind: 'text', at: [12, 2.9], text: '(문서, 원본 아님)', size: 's' },
    { kind: 'text', at: [20, 3.9], text: '+ 적용 조건(맥락)', size: 's' }, { kind: 'text', at: [20, 2.9], text: '(D-058 술어)', size: 's' },
    { kind: 'text', at: [12, 0.5], text: '공통 칸 = 부분 정의: 이름 · 인자 · 적용 조건 · 순서 · 결과 불변식', size: 's' },
  ],
};

// ---------- 표 ----------
const tblDefs = {
  caption: '표 1. 부분 정의 v0 세 개(gen.mjs 의 DEFS). 인자 칸은 바꿀 수 있는 손잡이, 결과 불변식은 펼친 뒤와 고친 뒤마다 검사하는 조건이다. 순서의 괄호 안 "~일 때" 는 그 액션 하나의 적용 조건이다(D-058 초안, 문장 꼴은 #81).',
  head: ['부분', '인자', '적용 조건', '액션 순서', '결과 불변식'],
  rows: Object.entries(DEFS).map(([k, d]) => [`${k} (${d.fr})`, Object.entries(d.params).map(([p, v]) => `${p}: ${v}`).join('; '), d.cond, d.steps.map((s, i) => `${i + 1}. ${s}`).join(' '), d.inv.join('; ')]),
};
const yn = (b) => (b ? '예' : '아니오');
const tblEdits = {
  caption: '표 2. 폭 바꾸기 시험(results.json 의 edits·explode). "국소 = 다시 계산" 은 꼭짓점 옮기기(#47 Local.moveVertices)로 고친 face 가 원본에서 다시 계산한 face 와 같은가. 깊이는 외부 기준 통행 깊이(포치/현관/홀)',
  head: ['상태', '바뀐 것', '부분 ID', '실 ID', '구성원 (유지·바뀜·더함·지움)', '국소 = 다시 계산', '깊이', '불변식'],
  rows: [...ED, ...XS].map((e) => {
    const c = e.cmp, d = e.diff, dep = c.depth.after;
    return [`${e.key} ${e.title}`, e.act?.act ?? (e.key === 'X1' ? '부분 풀기' : e.key === 'X2' ? '꼭짓점 옮기기 ×2' : e.key === 'X3' ? '격자 고치기' : '부분 고치기'), `${c.parts.after.join('·')}${c.parts.kept ? '' : ` (풀림: ${c.parts.before.filter((k) => !c.parts.after.includes(k)).join('·')})`}`, yn(c.spaceIds.same) + (c.spaceIds.unnamed.length ? ` 이름 없음 ${c.spaceIds.unnamed.length}` : ''), `${d.kept.length}·${d.changed.length}·${d.added.length}·${d.removed.length}`, c.local ? `${yn(c.local.sameAsRebuild)} (꼭짓점 ${c.local.moved})` : '해당 없음(위상 바뀜)', `${dep['P1.space']}/${dep['V1.space']}/${dep['H1.space']}`, invTxt(e)];
  }),
};
const recP1 = BASE.parts.get('P1');
const tblRecord = {
  caption: '표 3. 구성 기록 P1 (기본 상태, results.json 의 records.P1). 역할 열이 정의가 이름 붙인 자리, ID 열이 원본의 원자 ID 다. 기댄 것은 이 부분이 만들지 않고 참조만 하는 원자다',
  head: ['칸', '값'],
  rows: [['부분 ID', recP1.id], ['정의', recP1.def], ['인자', JSON.stringify(recP1.args)], ['역할 → 원자', Object.entries(recP1.members).map(([r, i]) => `${r} → ${i}`).join(', ')], ['기댄 것', recP1.leans.join(', ')], ['액션 기록 위치', `${recP1.step} 번째 줄`]],
};

// ---------- data.json ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const V = {
  e1moved: ED[0].cmp.local?.moved, e1same: ED[0].cmp.local?.sameAsRebuild ? '같다' : '다르다', e2added: ED[1].diff.added.length, e2kept: ED[1].diff.kept.length + ED[1].diff.changed.length,
  e3moved: ED[2].cmp.local?.moved, e4removed: ED[3].diff.removed.length, e4w: ED[3].inv.find((p) => p.part === 'P1').w,
  allKept: ED.every((e) => e.cmp.parts.kept && e.cmp.spaceIds.same) ? '모두 유지됐다' : '유지되지 않은 경우가 있다',
  localAll: ED.filter((e) => e.cmp.local?.sameAsRebuild).length, nEd: ED.length,
  x1atoms: XS[0].diff.kept.length, yAlert: Y.alerts[0] ?? '없음', yParts: Y.parts.join('·'),
  depthP: GEN[3].R.depth['P1.space'], depthV: GEN[3].R.depth['V1.space'], depthH: GEN[3].R.depth['H1.space'],
  atoms: BASE.atoms.size, members: [...BASE.parts.values()].map((p) => `${p.id} ${Object.keys(p.members).length}`).join(', '),
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => (V[k] === undefined ? `{{${k}}}` : String(V[k]))) : x);
const tables = { defs: tblDefs, edits: tblEdits, record: tblRecord };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : typeof b === 'string' ? fill(b) : b && b.list ? { list: b.list.map(fill) } : b && b.note ? { note: fill(b.note) } : b));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract); art.conclusion = art.conclusion.map(fill);
for (const c of art.claims) c.claim = fill(c.claim);
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: [F1, F2, F3, F4, F5] }, null, 1) + '\n');
console.log(JSON.stringify({ V, edits: ED.map((e) => ({ k: e.key, cmp: { parts: e.cmp.parts.kept, ids: e.cmp.spaceIds, local: e.cmp.local, depth: e.cmp.depth.after }, diff: { a: e.diff.added, r: e.diff.removed, c: e.diff.changed.length, k: e.diff.kept.length }, inv: invTxt(e) })), explode: XS.map((x) => ({ k: x.key, parts: x.parts, lin: x.lineage.map((l) => l.id + ':' + l.by), local: x.cmp.local, ids: x.cmp.spaceIds.same, inv: invTxt(x) })), Y: { alerts: Y.alerts, parts: Y.parts } }, null, 1));
