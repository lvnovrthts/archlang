// #82 요구 노드 ↔ 실 대응 키 시험. 엔진이 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다(0단계, 보고서 도판 파이프라인).
// 무엇을 하나
//   1. #65 예제 A(판상형 단위세대)의 평면을 같은 방(직사각형 분할 → DSL 모델)으로 다시 만들고, 요구 그래프는 #65 results.json 에서 그대로 읽는다.
//   2. 편집 셋을 건다: 쪼개기(침실1 → 침실1 + 드레스룸, #47 국소 편집), 합치기(거실 + 주방, #47 국소 편집), 올리기(서재 덮기, #49 overlay.raise).
//      ID·부모는 ADR-0031 결정 1(D-026)과 ADR-0036 결정 1·2(D-054·D-055)를 따른다. 넷째로 세 편집을 연달아 건다.
//   3. 대응 키 후보 다섯(req 칸, 이름, 라벨, 실 ID, 기준점)마다 편집 뒤 요구 노드 → 실 대응을 계산하고, 설계 의도(장면이 적는 정답)와 맞춰 본다.
//   4. 1:n·n:1 판정 규칙 변형(면적: 실마다 / 노드 합 / 묶음 합, 변: 어느 하나 / 모두, 묶음 안 통행)을 req 키 대응에 돌린다.
// 좌표는 m, y 위쪽 +. 단독 실행: node keys.mjs → results.json
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local, inPoly } from '../2026-12-12-dcel-local-edits/edits.mjs';
import { raise, refPoint } from '../2026-12-15-dcel-overlay/overlay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const clone = (x) => JSON.parse(JSON.stringify(x));
const r2 = (v) => Math.round(v * 100) / 100;
const pairKey = (a, b) => [a, b].sort().join('|');

// ---------- 1. 예제 A (#65 figures.mjs 3절과 같은 실·트임·문) ----------
export const REQ = JSON.parse(readFileSync(join(DIR, '../2026-12-15-requirement-graph/results.json'), 'utf8')).A.requirement_graph;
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
export const ROOMS = A_rooms;

// #65 planModel 과 같은 계산. 다른 점: 실 ID 는 S1… 이고 이름은 name 칸(#47·#49 스크립트가 ID 에 숫자 꼬리를 기대한다)
function planModel(rooms, open, doors) {
  const key = (p) => `${r2(p[0])}_${r2(p[1])}`;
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
    E.push({ id: `E${++n}`, kind: virtual ? 'virtual' : 'wall', path: [key(p), key(q)], ...(virtual ? {} : { thickness: 0.2 }), _pk: pk, _p: p, _q: q });
  }
  const openings = [];
  for (const [a, b, w = 0.9, at] of doors) {
    const pk = pairKey(a, b);
    const cand = E.filter((e) => e._pk === pk && e.kind === 'wall');
    const L = (e) => Math.hypot(e._q[0] - e._p[0], e._q[1] - e._p[1]);
    const best = cand.reduce((m, e) => (L(e) > L(m) ? e : m));
    const s = at === undefined ? r2((L(best) - w) / 2) : at;
    openings.push({ id: `O_${a}_${b}`, host: best.id, from: best.path[0], s, width: w, fill: { id: `D:${a}|${b}`, kind: 'door' } });
  }
  const ids = Object.fromEntries(rooms.map(([nm], i) => [nm, `S${i + 1}`]));
  return {
    id: 'A', tol: 0.001, vertices: V,
    edges: E.map(({ _pk, _p, _q, ...e }) => e),
    openings,
    spaces: rooms.map(([nm, [x0, y0, x1, y1]]) => ({ id: ids[nm], name: nm, at: [r2((x0 + x1) / 2), r2((y0 + y1) / 2)] })),
  };
}

// ---------- 2. 상태: DSL 모델 + 실 기록(키 후보 칸) ----------
// meta[id] = { name, tag, req: [노드 id], labels: [...], parents: [{id, role}] }
//   name: 이름 키가 읽는 칸. 쪼개기는 액션이 준 이름(#47 runChain 의 names), 합치기는 이름 없음(#47 mergeFace), 올리기는 주 부모 이름(#49 raise, D-054).
//   tag: 그림과 설계 의도에만 쓰는 사람 쪽 이름(키 후보가 아니다).
//   req: 제안 칸. 물림 규칙 = 쪼개기 1→n 복사, 합치기 합집합, 올리기 주 부모만(D-054 의 이름 물림과 같은 길).
//   labels: ADR-0012 5항 라벨. 액션만 붙이고 지우며 물림 규칙이 없으므로 새 ID 의 실에는 없다.
export function baseState() {
  const model = planModel(A_rooms, A_open, A_doors);
  const meta = {};
  for (const s of model.spaces) meta[s.id] = { name: s.name, tag: s.name, req: [s.name], labels: [`req:${s.name}`], parents: [] };
  return { model, meta, n: model.spaces.length, log: [] };
}
const nextId = (st) => `S${++st.n}`;
const polyOf = (r, f) => f.outer.map((v) => r.vertices[v]);

export function facts(model) {
  const r = build(model);
  const rooms = r.faces.filter((f) => f.space !== OUT).map((f) => ({ id: f.space, poly: polyOf(r, f), area: f.area }));
  const pairs = new Map(r.adjacency.map((p) => [pairKey(p.a, p.b), p]));
  return { rooms, pairs, area: Object.fromEntries(rooms.map((x) => [x.id, x.area])), adjacency: r.adjacency };
}

// 점 p 가 선분 위(끝점 제외)에 있는 DSL 변
function hostEdge(model, p) {
  const V = model.vertices;
  return model.edges.find((e) => {
    const a = V[e.path[0]], b = V[e.path[e.path.length - 1]];
    const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
    return Math.abs(cr) < 1e-9 && t > 1e-9 && t < 1 - 1e-9;
  });
}
const adjSig = (list) => list.map((e) => `${pairKey(e.a, e.b)}:${e.passable}`).sort().join(';');
const findTag = (st, tag) => Object.keys(st.meta).find((id) => st.meta[id].tag === tag && st.model.spaces.some((s) => s.id === id));

// 쪼개기: 실 하나를 벽 하나(문 선택)로 둘로. kids: [[tag, 안쪽 점, 이름], …]
export function split(st0, { target, cut, kids, door, wall = 'WD' }) {
  const st = clone(st0);
  const m = st.model;
  const loc = new Local(m);
  const [p, q] = cut;
  const e1 = hostEdge(m, p), e2 = hostEdge(m, q);
  loc.splitEdge(e1.id, 'D1', p);
  loc.splitEdge(e2.id, 'D2', q);
  loc.begin();
  loc.insertEdge('D1', 'D2', wall, 'wall');
  const t = loc.end();
  const ev = t.events.find((x) => x.type === 'splitFace');
  const old = loc.F[ev.f].space;
  if (old !== findTag(st0, target)) throw new Error(`쪼개기 대상이 ${target} 가 아니다`);
  m.vertices.D1 = p; m.vertices.D2 = q;
  m.edges.push({ id: wall, kind: 'wall', path: ['D1', 'D2'], thickness: 0.2 });
  if (door) m.openings.push({ id: `O_${wall}`, host: wall, from: 'D1', s: door.s, width: door.width, fill: { id: `D:${wall}`, kind: 'door' } });
  const faces = loc.faces();
  const out = [];
  for (const fid of [ev.f, ev.nf]) {
    const f = faces.find((x) => x.id === fid);
    const [tag, , name] = kids.find(([, pt]) => inPoly(pt, f.outer));
    const id = nextId(st);
    loc.F[fid].space = id;
    st.meta[id] = { name, tag, req: [...st.meta[old].req], labels: [], parents: [{ id: old, role: '주' }] };
    out.push({ id, at: refPoint(f.outer, f.holes, { m: 0.5 }).at, name, tag });
  }
  m.spaces = m.spaces.filter((s) => s.id !== old).concat(out.map((k) => ({ id: k.id, ...(k.name ? { name: k.name } : {}), at: k.at, parent: [old] })));
  const localEqFull = adjSig(loc.adjacency(m)) === adjSig(build(m).adjacency);
  st.log.push({ op: '쪼개기', from: [old], to: out.map((k) => k.id), events: t.events.map((x) => x.type), localEqFull });
  return st;
}

// 합치기: 두 실 사이 변 조각(가상 경계 또는 벽)을 지운다. 새 실은 이름 없음(#47 mergeFace 와 같음)
export function merge(st0, { a, b, tag }) {
  const st = clone(st0);
  const m = st.model;
  const ia = findTag(st0, a), ib = findTag(st0, b);
  const loc = new Local(m);
  const sp = (f) => (f === 'F0' ? OUT : loc.F[f].space);
  const elems = [...new Set(Object.values(loc.H).filter((h) => pairKey(sp(h.face), sp(loc.H[h.twin].face)) === pairKey(ia, ib)).map((h) => h.elem))];
  loc.begin();
  for (const e of elems) loc.removeEdge(e);
  const t = loc.end();
  const ev = t.events.find((x) => x.type === 'mergeFace');
  const id = nextId(st);
  loc.F[ev.keep].space = id;
  const f = loc.faces().find((x) => x.id === ev.keep);
  for (const e of elems) {
    m.edges = m.edges.filter((x) => x.id !== e);
    m.openings = m.openings.filter((o) => o.host !== e);
  }
  const used = new Set(m.edges.flatMap((e) => e.path));
  for (const v of Object.keys(m.vertices)) if (!used.has(v)) delete m.vertices[v];
  st.meta[id] = { name: undefined, tag, req: [...new Set([...st.meta[ia].req, ...st.meta[ib].req])], labels: [], parents: [{ id: ia, role: '영역' }, { id: ib, role: '영역' }] };
  m.spaces = m.spaces.filter((s) => s.id !== ia && s.id !== ib).concat([{ id, at: refPoint(f.outer, f.holes, { m: 0.5 }).at, parent: [ia, ib] }]);
  const localEqFull = adjSig(loc.adjacency(m)) === adjSig(build(m).adjacency);
  st.log.push({ op: '합치기', from: [ia, ib], to: [id], removed: elems, events: t.events.map((x) => x.type), localEqFull });
  return st;
}

// 올리기(덮기): #49 raise 를 그대로 부른다. req 물림 규칙은 variant: '주' (주 부모만, 제안) | '모두' (영역 부모까지)
export function lift(st0, { up, tag, variant = '주' }) {
  const st = clone(st0);
  const upId = `S${st.n + 1}`;
  const R = raise(st.model, { ...up, id: upId }, '덮기');
  st.n = Math.max(st.n, ...R.model.spaces.map((s) => Number(s.id.slice(1))));
  for (const k of R.kids) {
    if (k.holeOnly) continue;
    const main = k.parents.find((p) => p.role === '주')?.id;
    const reqFrom = variant === '주' ? (main && st.meta[main] ? [main] : []) : k.parents.map((p) => p.id).filter((p) => st.meta[p]);
    const ptag = main === upId ? tag : main ? st.meta[main].tag : '겹친 부분';
    st.meta[k.id] = {
      name: k.name ?? undefined, tag: ptag,
      req: [...new Set(reqFrom.flatMap((p) => st.meta[p].req))],
      labels: [], parents: k.parents.map((p) => ({ id: p.id, role: p.role })),
    };
  }
  st.model = R.model;
  st.log.push({ op: '올리기(덮기)', up: upId, kids: R.kids.map((k) => ({ id: k.id, kind: k.kind, parents: k.parents, holeOnly: k.holeOnly, name: k.name })), removed: R.removed, localEqFull: R.cmp.faces && R.cmp.areas && R.cmp.ids && R.cmp.adjacency });
  return st;
}

// ---------- 3. 키 후보 ----------
// 처음 상태에서 노드마다 키를 묶는다. 실 ID 키는 처음 실 ID, 기준점 키는 처음 실 기준점(D-016 '기준점만' 읽기와 같은 꼴).
export function bindings(st) {
  const bind = {};
  for (const n of REQ.nodes) {
    const s = st.model.spaces.find((x) => x.name === n.id);
    bind[n.id] = { id: s.id, at: s.at };
  }
  return bind;
}
export const KEYS = [
  { key: 'req', title: 'req 칸', of: (st, F, b, node) => live(st).filter((id) => st.meta[id].req.includes(node)) },
  { key: 'name', title: '이름', of: (st, F, b, node) => live(st).filter((id) => st.meta[id].name === node) },
  { key: 'label', title: '라벨', of: (st, F, b, node) => live(st).filter((id) => st.meta[id].labels.includes(`req:${node}`)) },
  { key: 'id', title: '실 ID', of: (st, F, b, node) => live(st).filter((id) => id === b[node].id) },
  { key: 'point', title: '기준점', of: (st, F, b, node) => F.rooms.filter((r) => inPoly(b[node].at, r.poly)).map((r) => r.id) },
];
const live = (st) => st.model.spaces.map((s) => s.id);
export function mapping(st, F, b, K) {
  const M = { [OUT]: [OUT] };
  for (const n of REQ.nodes) M[n.id] = K.of(st, F, b, n.id);
  return M;
}
// 설계 의도: 노드 → 실 tag 목록(장면이 적는다). tag 로 실 ID 를 찾는다
export function intentMap(st, intent) {
  const M = { [OUT]: [OUT] };
  for (const n of REQ.nodes) M[n.id] = (intent[n.id] ?? [n.id]).map((t) => findTag(st, t)).filter(Boolean);
  return M;
}
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
export function keyStatus(M, I) {
  const nodes = {};
  for (const n of REQ.nodes) {
    const k = M[n.id], t = I[n.id];
    nodes[n.id] = sameSet(k, t) ? '이어짐' : !k.length ? '끊김' : k.every((x) => t.includes(x)) ? '일부' : '어긋남';
  }
  const broken = REQ.edges.filter((e) => [e.a, e.b].some((x) => x !== OUT && nodes[x] !== '이어짐'));
  return { nodes, broken: broken.map((e) => pairKey(e.a, e.b) + `:${e.kind}`) };
}

// ---------- 4. 판정 ----------
// opts.edge: 'any'(어느 하나) | 'all'(모두). opts.area: 'each'(실마다) | 'node'(노드의 실 합) | 'comp'(대응 묶음 합). opts.inner: 묶음 안 통행 검사
export function judge(F, M, opts = { edge: 'any', area: 'comp', inner: true }) {
  const rel = (x, y) => {
    if (x === y) return { adj: true, pass: true, same: true };
    const p = F.pairs.get(pairKey(x, y));
    return { adj: Boolean(p), pass: Boolean(p?.passable), same: false };
  };
  const edges = REQ.edges.map((e) => {
    const Ga = M[e.a], Gb = M[e.b];
    if (!Ga.length || !Gb.length) return { ...e, verdict: '대응 없음', fact: '-' };
    const hs = Ga.flatMap((x) => Gb.map((y) => { const r = rel(x, y); return e.kind === '통행' ? r.pass : r.adj; }));
    const same = Ga.some((x) => Gb.includes(x));
    const holds = opts.edge === 'any' ? hs.some(Boolean) : hs.every(Boolean);
    let verdict = '맞음';
    if (e.str === '필수' && !holds) verdict = '필수 없음';
    if (e.str === '선호' && !holds) verdict = '선호 없음';
    if (e.str === '금지' && holds) verdict = '금지 있음';
    return { ...e, verdict, fact: same ? '같은 실' : `${hs.filter(Boolean).length}/${hs.length}` };
  });
  // 대응 묶음: 노드–실 이분 그래프의 연결 성분
  const comps = [];
  const seen = new Set();
  for (const n of REQ.nodes) {
    if (seen.has(n.id) || !M[n.id].length) continue;
    const ns = new Set([n.id]), rs = new Set(M[n.id]);
    for (let grew = true; grew;) {
      grew = false;
      for (const m of REQ.nodes) if (!ns.has(m.id) && M[m.id].some((r) => rs.has(r))) { ns.add(m.id); M[m.id].forEach((r) => rs.add(r)); grew = true; }
    }
    ns.forEach((x) => seen.add(x));
    comps.push({ nodes: [...ns], rooms: [...rs] });
  }
  const nodeVerdicts = REQ.nodes.map((n) => {
    const G = M[n.id];
    if (!G.length) return { id: n.id, verdict: '실 없음', got: null };
    let got, lo = n.area[0], hi = n.area[1], bad;
    if (opts.area === 'each') { got = G.map((r) => F.area[r]); bad = got.some((a) => a < lo - 1e-9 || a > hi + 1e-9); got = got.map(r2).join('·'); }
    else {
      const c = comps.find((x) => x.nodes.includes(n.id));
      const rooms = opts.area === 'comp' ? c.rooms : G;
      const nodes = opts.area === 'comp' ? c.nodes : [n.id];
      got = r2(rooms.reduce((s, r) => s + F.area[r], 0));
      lo = nodes.reduce((s, x) => s + REQ.nodes.find((y) => y.id === x).area[0], 0);
      hi = nodes.reduce((s, x) => s + REQ.nodes.find((y) => y.id === x).area[1], 0);
      bad = got < lo - 1e-9 || got > hi + 1e-9;
    }
    let verdict = bad ? '면적 밖' : '맞음';
    // 묶음 안 통행: 노드의 실이 둘 이상이면 그 실들끼리 통행으로 이어져야 한다
    if (opts.inner && G.length > 1) {
      const reach = new Set([G[0]]);
      for (let grew = true; grew;) { grew = false; for (const x of G) if (!reach.has(x) && [...reach].some((y) => F.pairs.get(pairKey(x, y))?.passable)) { reach.add(x); grew = true; } }
      if (reach.size < G.length) verdict = verdict === '맞음' ? '묶음 끊김' : `${verdict}·묶음 끊김`;
    }
    return { id: n.id, verdict, got, range: [r2(lo), r2(hi)], rooms: G };
  });
  const tally = {};
  for (const e of edges) tally[e.verdict] = (tally[e.verdict] || 0) + 1;
  for (const n of nodeVerdicts) if (n.verdict !== '맞음') tally[`노드 ${n.verdict}`] = (tally[`노드 ${n.verdict}`] || 0) + 1;
  return { edges, nodes: nodeVerdicts, comps, tally };
}

// ---------- 5. 장면 ----------
export const EDITS = {
  split: { title: '쪼개기: 침실1 → 침실1 + 드레스룸', run: (s) => split(s, { target: '침실1', cut: [[11.8, 0], [11.8, 3.8]], kids: [['침실1', [10.5, 1.9], '침실1'], ['드레스룸', [12.5, 1.9], '드레스룸']], door: { s: 1.2, width: 0.8 } }), intent: { 침실1: ['침실1', '드레스룸'] } },
  merge: { title: '합치기: 거실 + 주방', run: (s) => merge(s, { a: '거실', b: '주방', tag: '거실·주방' }), intent: { 거실: ['거실·주방'], 주방: ['거실·주방'] } },
  lift: { title: '올리기: 서재 덮기(침실3·침실2 경계 위)', run: (s, variant) => lift(s, { up: { name: '서재', elem: 'U1', poly: [[1.9, 0.6], [3.5, 0.6], [3.5, 3.2], [1.9, 3.2]] }, tag: '서재', variant }), intent: {} },
  splitNoDoor: { title: '쪼개기(문 없음): 드레스룸이 욕실2 로만 열림', run: (s) => split(s, { target: '침실1', cut: [[11.8, 0], [11.8, 3.8]], kids: [['침실1', [10.5, 1.9], '침실1'], ['드레스룸', [12.5, 1.9], '드레스룸']], door: null }), intent: { 침실1: ['침실1', '드레스룸'] } },
};
export const RULES = [
  { key: 'rec', title: '제안: 묶음 합 · 어느 하나 · 묶음 안 통행', opts: { edge: 'any', area: 'comp', inner: true } },
  { key: 'any-node', title: '노드 합 · 어느 하나', opts: { edge: 'any', area: 'node', inner: false } },
  { key: 'any-each', title: '실마다 · 어느 하나', opts: { edge: 'any', area: 'each', inner: false } },
  { key: 'all-comp', title: '묶음 합 · 모두', opts: { edge: 'all', area: 'comp', inner: false } },
];

export function runAll() {
  const s0 = baseState();
  const B = bindings(s0);
  const scenes = [];
  const scene = (key, title, st, intent) => {
    const F = facts(st.model);
    const I = intentMap(st, intent);
    const keys = Object.fromEntries(KEYS.map((K) => { const M = mapping(st, F, B, K); return [K.key, { map: M, status: keyStatus(M, I), judge: judge(F, M) }]; }));
    const rules = Object.fromEntries(RULES.map((R) => [R.key, judge(F, keys.req.map, R.opts)]));
    scenes.push({ key, title, st, F, intent: I, keys, rules });
  };
  scene('base', '편집 전', s0, {});
  const sSplit = EDITS.split.run(s0);
  scene('split', EDITS.split.title, sSplit, EDITS.split.intent);
  const sMerge = EDITS.merge.run(s0);
  scene('merge', EDITS.merge.title, sMerge, EDITS.merge.intent);
  const sLift = EDITS.lift.run(s0, '주');
  scene('lift', EDITS.lift.title, sLift, EDITS.lift.intent);
  const sLiftAll = EDITS.lift.run(s0, '모두');
  scene('liftAll', '올리기(req 를 영역 부모까지 물림)', sLiftAll, EDITS.lift.intent);
  const sChain = EDITS.lift.run(EDITS.merge.run(EDITS.split.run(s0)), '주');
  scene('chain', '연달아: 쪼개기 → 합치기 → 올리기', sChain, { ...EDITS.split.intent, ...EDITS.merge.intent });
  const sNoDoor = EDITS.splitNoDoor.run(s0);
  scene('splitNoDoor', EDITS.splitNoDoor.title, sNoDoor, EDITS.splitNoDoor.intent);
  return { bindings: B, scenes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const R = runAll();
  for (const s of R.scenes) {
    console.log(`\n# ${s.key} ${s.title} | log ${JSON.stringify(s.st.log.map((l) => [l.op, l.from ?? l.up, l.to ?? l.kids?.map((k) => `${k.id}:${k.kind}:${k.parents.map((p) => p.id + p.role).join('+')}`), l.localEqFull]))}`);
    for (const [k, v] of Object.entries(s.keys)) console.log(`  ${k}: broken ${v.status.broken.length} nodes ${JSON.stringify(Object.entries(v.status.nodes).filter(([, x]) => x !== '이어짐'))} tally ${JSON.stringify(v.judge.tally)}`);
    for (const [k, v] of Object.entries(s.rules)) console.log(`  rule ${k}: ${JSON.stringify(v.tally)}`);
  }
}
