// #196 셈. actions.json(액션 카드 40장)에서 관계 그래프, 빈 자리, 닮은 정도, #182 고리와의 맞대기를 계산한다.
// 외부 의존성 없음. 손으로 적은 관계는 없다: 모든 관계는 받는 자리 / 내놓는 자리에서 나온다(ADR-0066 D-202, ADR-0081 D-278).
//   이어받음 A → B : A 가 내놓는 자리를 B 가 받는다
//   다툼 {A, B}    : 둘이 같은 자리 꼴을 "바꿈"으로 받는다(같은 자리에 놓이면 한쪽이 다른 쪽을 지우거나 덮는다)
//   상관없음       : 위 둘이 어느 쪽으로도 없다
// 자리는 꼴(이름) 단위로 본다. 실제 건물에서는 같은 이름의 자리가 여럿이므로, 다툼은 "같은 자리에 놓이면"의 조건부다.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases } from '../2026-12-31-mass-operation-dictionary/cases.mjs';
import { LINKS } from '../2027-01-01-mass-operation-combos/links.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
export const D = JSON.parse(readFileSync(join(DIR, 'actions.json'), 'utf8'));
export const A = D.actions;
export const BY = Object.fromEntries(A.map((a) => [a.id, a]));
export const LAYERS = ['대지', '매스', '구조', '평면', '단면', '입면', '기물'];
const uniq = (x) => [...new Set(x)];
export const takePlaces = (a) => uniq(a.takes.flatMap(([p]) => (Array.isArray(p) ? p : [p])));
export const changed = (a) => uniq(a.takes.filter(([, u]) => u === '바꿈').flatMap(([p]) => (Array.isArray(p) ? p : [p])));

export function check() {
  const P = D.places, bad = [];
  for (const a of A) for (const p of [...takePlaces(a), ...a.gives]) if (!P[p]) bad.push(`${a.id}:${p}`);
  if (bad.length) throw new Error('자리 목록에 없는 이름: ' + bad.join(', '));
}

// ---------- 1. 관계 그래프 ----------
// pass = true 이면 변형 B: "바꿈으로 받은 자리는 바뀐 채 다시 내놓는다"(되내놓기). 몸·층 켜를 바꾸면 거기 딸린 옆면·지붕 면도 다시 내놓는다.
export const DERIVED = { 몸: ['옆면', '지붕 면'], '층 켜*': ['옆면', '지붕 면'] };
export const givesOf = (a, pass = false) => (pass ? uniq([...a.gives, ...changed(a), ...changed(a).flatMap((p) => DERIVED[p] ?? [])]) : a.gives);
export function graph({ pass = false } = {}) {
  check();
  const edges = [];
  for (const x of A) for (const y of A) {
    if (x === y) continue;
    const via = givesOf(x, pass).filter((p) => takePlaces(y).includes(p));
    if (via.length) edges.push({ from: x.id, to: y.id, via });
  }
  const has = (x, y) => edges.some((e) => e.from === x && e.to === y);
  const pairs = [];
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const x = A[i], y = A[j];
    const inh = has(x.id, y.id) || has(y.id, x.id);
    const comp = changed(x).filter((p) => changed(y).includes(p));
    const rel = inh && comp.length ? '둘 다' : inh ? '이어받음' : comp.length ? '다툼' : '상관없음';
    pairs.push({ a: x.id, b: y.id, rel, comp });
  }
  const count = { 이어받음: 0, 다툼: 0, '둘 다': 0, 상관없음: 0 };
  pairs.forEach((p) => count[p.rel]++);
  // 층위 사이 이어받음 수
  const lay = Object.fromEntries(LAYERS.map((l) => [l, Object.fromEntries(LAYERS.map((m) => [m, 0]))]));
  edges.forEach((e) => lay[BY[e.from].layer][BY[e.to].layer]++);
  return { edges, pairs, count, lay };
}

// ---------- 2. 빈 자리 ----------
export function gaps(G = graph()) {
  const P = D.places;
  const given = uniq(A.flatMap((a) => a.gives));
  const taken = uniq(A.flatMap(takePlaces));
  const givers = (p) => A.filter((a) => a.gives.includes(p)).map((a) => a.id);
  const takers = (p) => A.filter((a) => takePlaces(a).includes(p)).map((a) => a.id);
  const place = Object.entries(P).map(([name, v]) => ({ name, ...v, givers: givers(name), takers: takers(name) }));
  const unreceived = place.filter((p) => p.givers.length && !p.takers.length); // 아무도 받지 않는 자리
  const ungiven = place.filter((p) => p.takers.length && !p.givers.length && p.origin === '사전 밖'); // 내놓는 액션이 없는 자리
  const inputs = place.filter((p) => ['땅', '법', '이웃', '요구'].includes(p.origin));
  // 받을 자리가 없는 액션: 받는 자리 가운데 하나라도 아무도(입력 포함) 내놓지 않는 것
  const homeless = A.filter((a) => a.takes.some(([p]) => (Array.isArray(p) ? p : [p]).every((q) => !givers(q).length && P[q].origin === '사전 밖')));
  // 액션에게서는 아무것도 받지 않고 입력에서만 받는 액션(뿌리)
  const roots = A.filter((a) => !G.edges.some((e) => e.to === a.id));
  // 아무에게도 주지 않는 액션(잎)
  const leaves = A.filter((a) => !G.edges.some((e) => e.from === a.id));
  const shapeCount = Object.fromEntries(D.shapes.map((s) => [s, place.filter((p) => p.shape === s).length]));
  return { place, unreceived, ungiven, inputs, homeless, roots, leaves, shapeCount, given, taken };
}

// ---------- 3. 길: 매스 놓기에서 ----------
export function paths(G = graph(), from = 'M1') {
  const prev = { [from]: null }, q = [from];
  while (q.length) { const x = q.shift(); for (const e of G.edges.filter((e) => e.from === x)) if (!(e.to in prev)) { prev[e.to] = x; q.push(e.to); } }
  const route = (t) => { if (!(t in prev)) return null; const r = []; for (let x = t; x; x = prev[x]) r.unshift(x); return r; };
  const reach = Object.keys(prev);
  const to = Object.fromEntries(A.map((a) => [a.id, route(a.id)]));
  return { reach, to, unreached: A.filter((a) => !(a.id in prev)).map((a) => a.id) };
}

// ---------- 4. #182 고리와 맞대기 ----------
export function match182(G = graph()) {
  const M = D.map182, C = cases();
  const has = (x, y) => G.edges.some((e) => e.from === x && e.to === y);
  const rows = [];
  for (const c of C.filter((c) => c.ops.length >= 2)) {
    const [ord, ls] = LINKS[c.name];
    const ops = [...ord].map((d) => c.ops[+d]);
    ls.forEach((s, i) => {
      const m = s.match(/^(이|대|따)(\d)?(선)?(자)?\s+(.*)$/);
      const from = m[2] ? +m[2] - 1 : i, giver = ops[from].op, recv = ops[i + 1].op;
      const ga = M[giver], ra = M[recv];
      const row = { name: c.name, rel: m[1], line: !!m[3], place: !!m[4], note: m[5], giver, recv, ga, ra };
      if (!ga || !ra) { row.status = '적을 수 없음'; row.why = [!ga && giver, !ra && recv].filter(Boolean); }
      else if (ga === ra) { row.status = '같은 카드'; }
      else {
        const fwd = has(ga, ra), back = has(ra, ga);
        const expect = m[1] !== '따';
        row.fwd = fwd; row.back = back;
        row.status = expect ? (fwd ? '맞음' : back ? '거꾸로' : '놓침') : (fwd || back ? '헛이음' : '맞음');
      }
      rows.push(row);
    });
  }
  const by = (st) => rows.filter((r) => r.status === st);
  const comparable = rows.filter((r) => !['적을 수 없음', '같은 카드'].includes(r.status));
  const cnt = {}; rows.forEach((r) => { cnt[r.status] = (cnt[r.status] ?? 0) + 1; });
  const relCnt = (rel) => { const o = {}; comparable.filter((r) => r.rel === rel).forEach((r) => { o[r.status] = (o[r.status] ?? 0) + 1; }); return o; };
  const missPairs = {}; by('놓침').forEach((r) => { const k = `${BY[r.ga].name} → ${BY[r.ra].name}`; missPairs[k] = (missPairs[k] ?? 0) + 1; });
  const unwritable = {}; by('적을 수 없음').forEach((r) => r.why.forEach((w) => { unwritable[w] = (unwritable[w] ?? 0) + 1; }));
  return { rows, total: rows.length, comparable: comparable.length, cnt, rel: { 이: relCnt('이'), 대: relCnt('대'), 따: relCnt('따') }, missPairs, unwritable };
}

// ---------- 5. 닮은 정도 ----------
const F = D.change.fields;
const jd = (x, y) => { const u = uniq([...x, ...y]); return u.length ? 1 - x.filter((v) => y.includes(v)).length / u.length : 0; };
export const changeDist = (x, y) => F.filter((f) => x.change[f] !== y.change[f]).length / F.length;
export const structDist = (x, y) => 0.6 * changeDist(x, y) + 0.2 * jd(takePlaces(x), takePlaces(y)) + 0.2 * jd(x.gives, y.gives);
// 글: 이름 + 문장의 글자 2-gram 코사인. 자리표 글자(M, E, K …)와 빈칸은 뺀다
const grams = (s) => { const t = s.replace(/[A-Za-z0-9.,()·×\s]/g, ''); const m = new Map(); for (let i = 0; i < t.length - 1; i++) { const g = t.slice(i, i + 2); m.set(g, (m.get(g) ?? 0) + 1); } return m; };
const cos = (p, q) => { let d = 0, a = 0, b = 0; for (const [k, v] of p) { a += v * v; if (q.has(k)) d += v * q.get(k); } for (const v of q.values()) b += v * v; return a && b ? d / Math.sqrt(a * b) : 0; };
export const textDist = (x, y) => 1 - cos(grams(`${x.name} ${x.name} ${x.sentence}`), grams(`${y.name} ${y.name} ${y.sentence}`));
const rank = (v) => { const s = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = Array(v.length); let i = 0; while (i < s.length) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pearson = (x, y) => { const n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n; let c = 0, a = 0, b = 0; for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - my); a += (x[i] - mx) ** 2; b += (y[i] - my) ** 2; } return c / Math.sqrt(a * b); };
export function similarity() {
  const P = [];
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const x = A[i], y = A[j];
    P.push({ a: x.id, b: y.id, s: structDist(x, y), c: changeDist(x, y), t: textDist(x, y) });
  }
  const rs = rank(P.map((p) => p.s)), rt = rank(P.map((p) => p.t));
  P.forEach((p, i) => { p.rs = rs[i]; p.rt = rt[i]; });
  const rho = pearson(rs, rt);
  const topS = [...P].sort((a, b) => a.s - b.s || a.t - b.t).slice(0, 10);
  const topT = [...P].sort((a, b) => a.t - b.t || a.s - b.s).slice(0, 10);
  const get = (a, b) => P.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
  const probes = [['E2', 'E3'], ['E1', 'E3'], ['E1', 'E2'], ['M7', 'M11'], ['M8', 'M9'], ['M7', 'E4'], ['M6', 'E3'], ['F3', 'S4']].map(([a, b]) => ({ ...get(a, b), a, b }));
  // 층위를 건넌 닮은 짝(구조 거리 0.25 이하)
  const cross = P.filter((p) => BY[p.a].layer !== BY[p.b].layer && p.s <= 0.25).sort((a, b) => a.s - b.s);
  return { P, rho, topS, topT, probes, cross, n: P.length };
}

export function all() {
  const G = graph(), GB = graph({ pass: true });
  return { G, GB, gaps: gaps(G), paths: paths(G), m182: match182(G), m182B: match182(GB), sim: similarity() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const R = all();
  console.log('edges', R.G.edges.length, R.G.count, 'shapes', R.gaps.shapeCount);
  console.log('unreceived', R.gaps.unreceived.map((p) => p.name).join(', '));
  console.log('ungiven', R.gaps.ungiven.map((p) => p.name), 'homeless', R.gaps.homeless.map((a) => a.name));
  console.log('roots', R.gaps.roots.map((a) => a.name).join(', '), '| leaves', R.gaps.leaves.map((a) => a.name).join(', '));
  console.log('reach', R.paths.reach.length, 'unreached', R.paths.unreached.map((i) => BY[i].name).join(', '));
  for (const f of A.filter((a) => a.layer === '기물')) console.log('  path', f.name, (R.paths.to[f.id] || []).map((i) => BY[i].name).join(' → '));
  console.log('182', R.m182.total, R.m182.comparable, R.m182.cnt, R.m182.rel, R.m182.missPairs, R.m182.unwritable);
  console.log('B', R.GB.edges.length, R.GB.count, R.m182B.cnt, R.m182B.rel);
  console.log('rho', R.sim.rho.toFixed(3));
  for (const p of R.sim.topS) console.log('  S', BY[p.a].name, '-', BY[p.b].name, p.s.toFixed(2), 't', p.t.toFixed(2), 'rt', p.rt);
  for (const p of R.sim.topT) console.log('  T', BY[p.a].name, '-', BY[p.b].name, p.t.toFixed(2), 's', p.s.toFixed(2), 'rs', p.rs);
  for (const p of R.sim.probes) console.log('  P', BY[p.a].name, '-', BY[p.b].name, 's', p.s.toFixed(2), p.rs, 't', p.t.toFixed(2), p.rt);
  console.log('cross', R.sim.cross.map((p) => `${BY[p.a].name}-${BY[p.b].name}`).join(', '));
  console.log('lay', JSON.stringify(R.G.lay));
}
