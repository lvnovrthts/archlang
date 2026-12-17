#!/usr/bin/env node
// #78 왕복 시험: DSL → DCEL → DSL. 엔진이 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다. 외부 의존성 없음.
// 앞 카드의 스크립트를 고치지 않고 가져다 쓴다: #38 dcel.mjs(직선), #40 dcel-arc.mjs·calc.mjs(원호), #49 overlay.mjs 의 refPoint(D-027 규칙),
//   #51 adds.mjs 의 circle3(세 점 원).
// 두 가지로 다시 읽는다.
//   읽기 A(DCEL 저장본): DCEL 이 실어 나르는 것(꼭짓점 좌표·이름, 변 조각의 요소 ID·종류·두께, 개구부 구간, face 의 실 ID·이름)만으로 DSL 을 다시 쓴다.
//   읽기 B(도면 = 기하만): 이름 없이 선과 구멍만 본다. 가상 경계는 도면에 그려지지 않는다고 본다(역설계).
// 비교는 두 층이다. 글자 그대로(raw) 같은가, 정규형(normal form)으로 바꾼 뒤 같은가.
// 정규형(이 보고서의 제안): ① 벽 path = 끝 꼭짓점 + 꺾인 꼭짓점(한 직선·같은 호 위의 가운데 꼭짓점은 뺌) ② 개구부 from = 정규 path 의 첫 꼭짓점
//   ③ 실 기준점은 같은 face 안이면 같다고 본다 ④ 평면화가 만든 꼭짓점(X·T)은 원본이 아니므로 뺀다.
// 실행: node roundtrip.mjs → results.json
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../2026-12-11-dcel-topology/dcel.mjs';
import { refPoint } from '../2026-12-15-dcel-overlay/overlay.mjs';
import { circle3 } from '../2026-12-13-slab-adds-v05/adds.mjs';
import * as T2 from '../2026-12-11-curved-wall-room/calc.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const M38 = JSON.parse(readFileSync(join(DIR, '../2026-12-11-dcel-topology/models.json'), 'utf8')).models;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const len = (a) => Math.hypot(a[0], a[1]);
const r3 = (x) => Math.round(x * 1000) / 1000;
const clone = (x) => JSON.parse(JSON.stringify(x));
const TOL = 1e-3; // 맞춤 허용 오차(dcel.mjs 의 tol 과 같음)
const same = (p, q) => len(sub(p, q)) < TOL;
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// ---------- 정규형 ----------
function normPath(path, V) {
  const P = path.map((v) => V[v]);
  const keep = path.filter((v, i) => i === 0 || i === path.length - 1 || Math.abs(crs(sub(P[i], P[i - 1]), sub(P[i + 1], P[i]))) > TOL);
  // 방향에는 뜻이 없다(ADR-0020 결정 3): 이름 순으로 앞 끝을 정한다
  return keep[0] <= keep.at(-1) ? keep : [...keep].reverse();
}
function pathLen(path, V) { let s = 0; for (let i = 0; i + 1 < path.length; i++) s += len(sub(V[path[i + 1]], V[path[i]])); return s; }
function normOpening(o, wall, V) {
  const np = normPath(wall.path, V), L = pathLen(wall.path, V);
  const s = o.from === np[0] ? o.s : L - o.s - o.width;
  return { id: o.id, host: o.host, from: np[0], s: r3(s), width: o.width, fill: o.fill?.id ?? null };
}
export function normalize(dsl) {
  const V = dsl.vertices;
  const walls = dsl.edges.map((e) => ({ id: e.id, kind: e.kind ?? 'wall', thickness: e.kind === 'virtual' ? 0 : e.thickness ?? 0.2, path: normPath(e.path, V) }));
  const used = new Set(walls.flatMap((w) => w.path));
  return {
    vertices: Object.fromEntries(Object.entries(V).filter(([k]) => used.has(k)).map(([k, p]) => [k, p.map(r3)])),
    walls,
    openings: (dsl.openings ?? []).map((o) => normOpening(o, dsl.edges.find((e) => e.id === o.host), V)),
    spaces: (dsl.spaces ?? []).map((s) => ({ id: s.id, name: s.name ?? null, at: s.at.map(r3), parent: s.parent ?? null })),
    columns: (dsl.columns ?? []).map((c) => ({ id: c.id, at: c.at, half: c.half })),
  };
}

// ---------- 읽기 A: DCEL 저장본 → DSL ----------
export function readA(r) {
  const V = r.vertices;
  const byElem = new Map();
  for (const p of r.edges) (byElem.get(p.elem) || byElem.set(p.elem, []).get(p.elem)).push(p);
  const edges = [], openings = [];
  for (const [id, ps] of byElem) {
    const path = [ps[0].a, ...ps.map((p) => p.b)]; // 조각은 원본 path 순서로 나온다
    edges.push({ id, kind: ps[0].kind, thickness: ps[0].thickness, path });
    for (const p of ps) for (const o of p.openings) openings.push({ id: o.id, host: id, from: path[0], s: o.s[0], width: r3(o.s[1] - o.s[0]), fill: o.fill });
  }
  const spaces = r.faces.filter((f) => f.outer && f.space && !/^충돌|^이름 없음/.test(f.space)).map((f) => {
    const outer = f.outer.map((v) => V[v]), holes = f.holes.map((h) => h.map((v) => V[v]));
    return { id: f.space, name: f.name ?? null, at: refPoint(outer, holes, { m: 0.5, h: 0.1 }).at, face: outer };
  });
  return { vertices: V, edges, openings, spaces };
}

// ---------- 읽기 B: 기하만 → DSL(이름 새로 매김, 가상 경계 안 보임) ----------
export function readB(r) {
  const V = r.vertices;
  const ps = r.edges.filter((p) => p.kind !== 'virtual');
  const used = new Set();
  const dir = (p, from) => { const a = V[from], b = V[from === p.a ? p.b : p.a]; const d = sub(b, a); return [d[0] / len(d), d[1] / len(d)]; };
  const other = (p, v) => (v === p.a ? p.b : p.a);
  const edges = [];
  // 최대선: 한 직선으로 이어지고 두께가 같은 조각을 잇는다. 시작은 이름 순으로 정해 결정적이게 한다
  const sorted = [...ps].sort((x, y) => (V[x.a][0] - V[y.a][0]) || (V[x.a][1] - V[y.a][1]) || x.id.localeCompare(y.id));
  for (const p0 of sorted) {
    if (used.has(p0.id)) continue;
    used.add(p0.id);
    let chain = [p0.a, p0.b];
    for (const end of [1, 0]) {
      let v = chain[end ? chain.length - 1 : 0], prev = p0, from = end ? p0.a : p0.b;
      for (;;) {
        const d0 = dir(prev, from);
        const nx = ps.filter((q) => !used.has(q.id) && (q.a === v || q.b === v) && q.thickness === p0.thickness).find((q) => { const d1 = dir(q, v); return Math.abs(crs(d0, d1)) < 1e-6 && d0[0] * d1[0] + d0[1] * d1[1] > 0; });
        if (!nx) break;
        used.add(nx.id); from = v; v = other(nx, v); prev = nx;
        if (end) chain.push(v); else chain.unshift(v);
      }
    }
    edges.push({ id: `w${edges.length + 1}`, kind: 'wall', thickness: p0.thickness, path: chain, src: ps.filter((q) => chain.includes(q.a) && chain.includes(q.b)).map((q) => q.elem) });
  }
  const model = { id: 'B', tol: TOL, vertices: V, edges: edges.map(({ src, ...e }) => e), openings: [], spaces: [] };
  const rb = build(model);
  const faces = rb.faces.filter((f) => f.outer).map((f) => ({ outer: f.outer.map((v) => V[v]), holes: f.holes.map((h) => h.map((v) => V[v])) }));
  const spaces = faces.map((f, i) => ({ id: `s${i + 1}`, name: null, at: refPoint(f.outer, f.holes, { m: 0.5, h: 0.1 }).at, face: f.outer }));
  return { vertices: V, edges, spaces, faces: rb.faces.length - 1 };
}

// ---------- 칸별 비교 ----------
const J = (x) => JSON.stringify(x);
function compareRows(orig, A, B) {
  const no = normalize(orig), na = normalize({ ...A, spaces: A.spaces.map(({ face, ...s }) => s) });
  const rows = [];
  const push = (field, o, a, verdictA, b, verdictB) => rows.push({ field, orig: o, a, verdictA, b, verdictB });
  // 꼭짓점
  const extra = Object.keys(A.vertices).filter((k) => !(k in orig.vertices));
  push('꼭짓점 이름', Object.keys(orig.vertices).length + '개', Object.keys(A.vertices).length + '개' + (extra.length ? ` (+${extra.join('·')})` : ''), extra.length ? '정규형 같음(생성 꼭짓점 뺌)' : '같음', '이름 없음', '빠짐');
  // 벽 path
  const rawDiff = orig.edges.filter((e) => { const a = A.edges.find((x) => x.id === e.id); return !a || J(a.path) !== J(e.path); }).map((e) => e.id);
  const normDiff = no.walls.filter((w) => J(w) !== J(na.walls.find((x) => x.id === w.id))).map((w) => w.id);
  push('벽 path', `${orig.edges.length}개`, rawDiff.length ? `글자 다름 ${rawDiff.join('·')}` : '글자 같음', normDiff.length ? `다름 ${normDiff.join('·')}` : rawDiff.length ? '정규형 같음' : '같음', `${B.edges.length}개(이름 새로)`, B.edges.length === orig.edges.filter((e) => e.kind !== 'virtual').length ? '기하 같음, ID 빠짐' : '개수 다름');
  // 가상 경계
  const virt = orig.edges.filter((e) => e.kind === 'virtual').map((e) => e.id);
  if (virt.length) push('가상 경계', virt.join('·'), virt.join('·'), '같음', '안 보임', `빠짐(face ${B.faces}개로 읽힘)`);
  // 개구부
  if ((orig.openings ?? []).length) {
    const rawO = orig.openings.filter((o) => { const a = A.openings.find((x) => x.id === o.id); return !a || a.from !== o.from || Math.abs(a.s - o.s) > TOL; }).map((o) => o.id);
    const normO = no.openings.filter((o) => J(o) !== J(na.openings.find((x) => x.id === o.id))).map((o) => o.id);
    push('개구부 from·s', `${orig.openings.length}개`, rawO.length ? `글자 다름 ${rawO.join('·')}` : '글자 같음', normO.length ? `다름 ${normO.join('·')}` : rawO.length ? '정규형 같음' : '같음', '구간만', 'ID·채움 빠짐');
  }
  // 실 ID·이름·기준점·부모
  const ids = orig.spaces.map((s) => s.id);
  push('실 ID', ids.join('·'), A.spaces.map((s) => s.id).join('·'), J(ids.slice().sort()) === J(A.spaces.map((s) => s.id).sort()) ? '같음' : '다름', B.spaces.map((s) => s.id).join('·'), '빠짐(새로 매김)');
  const named = orig.spaces.filter((s) => s.name);
  if (named.length) push('실 이름', named.map((s) => s.name).join('·'), A.spaces.filter((s) => s.name).map((s) => s.name).join('·'), named.every((s) => A.spaces.find((x) => x.id === s.id)?.name === s.name) ? '같음' : '다름', '없음', '빠짐');
  const refRows = orig.spaces.map((s) => { const a = A.spaces.find((x) => x.id === s.id); return { id: s.id, orig: s.at.map(r3), back: a?.at, sameXY: a && same(s.at, a.at), sameFace: a && inPoly(s.at, a.face) }; });
  push('실 기준점', refRows.map((x) => `${x.id}(${x.orig.join(', ')})`).join(' '), refRows.map((x) => `${x.id}(${x.back.join(', ')})`).join(' '), refRows.every((x) => x.sameXY) ? '같음' : refRows.every((x) => x.sameFace) ? '좌표 다름, 같은 face(동치)' : '다른 face', B.spaces.map((s) => `${s.id}(${s.at.join(', ')})`).join(' '), '규칙으로 새로 놓음');
  const par = orig.spaces.filter((s) => s.parent);
  if (par.length) push('실 부모', par.map((s) => `${s.id}←${s.parent}`).join(' '), '없음', '빠짐', '없음', '빠짐');
  if ((orig.columns ?? []).length) push('기둥', orig.columns.map((c) => c.id).join('·'), '없음(DCEL 밖)', '빠짐', '도면에는 보임', '빠짐(DCEL 밖)');
  return { rows, refRows };
}

// ---------- 장면 ----------
const S = {};
// 장면 1: #38 E3c 세 자리(매달린 벽, 혼자 선 벽, 가상 경계, 부모)
{
  const m = M38.find((x) => x.id === 'E3c');
  const r = build(m), A = readA(r), B = readB(r);
  S.E3c = { title: '#38 세 자리 (다)', model: m, r, A, B, ...compareRows(m, A, B) };
}
// 장면 2: #32·#38 E2 엇갈린 칸막이(T 꼭짓점이 경로 가운데), 개구부 from 을 일부러 반대 끝에서 잰 판
{
  const m = clone(M38.find((x) => x.id === 'E2'));
  m.edges.find((e) => e.id === 'W5').path = ['2A', 'J1', 'J2', '2B']; // 같은 벽을 가운데 꼭짓점까지 적은 판(ADR-0020 결정 3 은 두 꼭짓점)
  m.openings.find((o) => o.id === 'O3').from = '3B'; m.openings.find((o) => o.id === 'O3').s = 5 - 1.9 - 1.2; // 같은 창을 반대 끝에서 잼
  m.columns = M38.find((x) => x.id === 'E2').columns;
  const r = build(m), A = readA(r), B = readB(r);
  S.E2 = { title: '#32·#38 엇갈린 칸막이', model: m, r, A, B, ...compareRows(m, A, B) };
}
// 장면 3: 교차(X) 칸막이 둘 — 변 목록 순서만 바꾼 두 DSL. 결정성 시험
function crossModel(order) {
  const base = { id: 'X', tol: TOL, vertices: { '1A': [0, 0], '3A': [10, 0], '3B': [10, 6], '1B': [0, 6], K: [6, 0], M: [6, 6], a0: [0, 2], a1: [10, 2], b0: [0, 4], b1: [10, 4] } };
  const E = {
    W1: { id: 'W1', kind: 'wall', path: ['1A', '3A'] }, W2: { id: 'W2', kind: 'wall', path: ['3A', '3B'] }, W3: { id: 'W3', kind: 'wall', path: ['3B', '1B'] }, W4: { id: 'W4', kind: 'wall', path: ['1B', '1A'] },
    W5: { id: 'W5', kind: 'wall', path: ['K', 'M'] }, WA: { id: 'WA', kind: 'wall', path: ['a0', 'a1'] }, WB: { id: 'WB', kind: 'wall', path: ['b0', 'b1'] },
  };
  return { ...base, edges: order.map((k) => ({ ...E[k], thickness: 0.2 })), openings: [], spaces: [
    { id: 'S1', at: [3, 1] }, { id: 'S2', at: [8, 1] }, { id: 'S3', at: [3, 3] }, { id: 'S4', at: [8, 3] }, { id: 'S5', at: [3, 5] }, { id: 'S6', at: [8, 5] }] };
}
{
  const o1 = ['W1', 'W2', 'W3', 'W4', 'W5', 'WA', 'WB'], o2 = ['W1', 'W2', 'W3', 'W4', 'WB', 'WA', 'W5'];
  const r1 = build(crossModel(o1)), r2 = build(crossModel(o2));
  const xs = (r) => Object.entries(r.vertices).filter(([k]) => /^X/.test(k)).map(([k, p]) => ({ k, p }));
  const faceKey = (r) => r.faces.filter((f) => f.outer).map((f) => `${f.space}:${r3(f.area)}`).sort().join(' ');
  const adjKey = (r) => r.adjacency.map((e) => `${e.a}|${e.b}`).sort().join(' ');
  const heIds = (r) => r.halfedges.slice(0, 4).map((h) => `${h.id}=${h.edge}`).join(' ');
  S.X = {
    title: '교차 칸막이(순서만 바꾼 두 DSL)', m1: crossModel(o1), r1, r2,
    x1: xs(r1), x2: xs(r2),
    facesSame: faceKey(r1) === faceKey(r2), adjSame: adjKey(r1) === adjKey(r2),
    he1: heIds(r1), he2: heIds(r2),
    xNamesSame: J(xs(r1)) === J(xs(r2)),
  };
}
// 장면 4: #40 T2 곡선 벽 실(원호 변). DSL 의 꼭짓점은 경로 좌표 {P1, s, d}
{
  const R = T2.R2, E = T2.E2, V = R.P.V;
  const plan = T2.plan;
  const vs = [...plan.vertices, ...plan.variants[0].add_vertices];
  // 읽기 A: 꼭짓점은 xy 만 남는다. 경로 P1 을 알면 투영으로 {s, d} 를 되찾을 수 있다
  const back = vs.map((x) => {
    const p = V[x.id], th = Math.atan2(p[1] - T2.path.c[1], p[0] - T2.path.c[0]), rr = len(sub(p, T2.path.c));
    const s = (T2.path.th0 - th) * T2.path.r, d = rr - T2.path.r; // 시계 진행: s = (θ0 − θ)·r, 왼쪽 = 바깥 +
    const so = x.at.v.s === 'end' ? T2.path.L : x.at.v.s;
    return { id: x.id, orig: { s: r3(so), d: x.at.v.d }, back: { s: r3(s), d: r3(d) }, same: Math.abs(s - so) < TOL && Math.abs(d - x.at.v.d) < TOL };
  });
  // 원호 벽: 조각을 합쳐 다시 읽으면 mid = 호 가운데 점. 원본 mid 와 비교
  const arcs = E.edges.filter((e) => e.geom.type === 'arc').map((e) => {
    const ps = R.P.pieces.filter((p) => p.elem === e.id);
    const a = V[ps[0].a], b = V[ps.at(-1).b], c = e.geom.c, r = e.geom.r;
    const t0 = Math.atan2(a[1] - c[1], a[0] - c[0]), t1 = Math.atan2(b[1] - c[1], b[0] - c[0]);
    const mid = [c[0] + r * Math.cos((t0 + t1) / 2), c[1] + r * Math.sin((t0 + t1) / 2)];
    return { id: e.id, pieces: ps.length, path: [ps[0].a, ...ps.map((p) => p.b)], mid: mid.map(r3), origMid: e.geom.mid.map(r3), same: same(mid, e.geom.mid) };
  });
  // 경로 없는 곡선 벽이라면(mid 입력, mid_rule fixed): 원본 mid 를 1/4 점에 두고, 다시 읽은 mid(가운데)와 한 끝 옮기기 뒤 결과를 비교
  const c = [0, 0], r = 23, deg = Math.PI / 180;
  const P = (th, rr = r) => [c[0] + rr * Math.cos(th * deg), c[1] + rr * Math.sin(th * deg)];
  const A0 = P(130), B0 = P(50), midQ = P(110), midH = P(90), B1 = P(50, 24); // 동쪽 끝을 바깥으로 1.0 옮김
  const k1 = circle3(A0, midQ, B1), k2 = circle3(A0, midH, B1);
  const sag = (k, p0, p1) => { const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; return k.r - len(sub(m, k.c)); };
  const midRule = { before: { r: r3(circle3(A0, midQ, B0).r), same: true }, origR: r3(k1.r), backR: r3(k2.r), dR: r3(Math.abs(k1.r - k2.r)), sagOrig: r3(sag(k1, A0, B1)), sagBack: r3(sag(k2, A0, B1)) };
  const spaces = R.FF.F.map((f) => ({ id: f.space, area: r3(f.outer.area) }));
  S.T2 = { title: '#40 곡선 벽 실', back, arcs, midRule, spaces, origSpaces: E.spaces.map((s) => ({ id: s.id, at: s.at.map(r3) })) };
}
// 장면 5: #53 철골 라멘 한 칸의 판(관통 기둥 넷). 판 = base ∪ adds − cuts − joins
{
  const BAY = 6, h = 0.15, COLS = [[0, 0], [BAY, 0], [BAY, BAY], [0, BAY]];
  const slab = (d, cols = COLS) => {
    const e = h + d, outer = [-e, -e, BAY + e, BAY + e];
    const joins = cols.map(([x, y]) => [x - h, y - h, x + h, y + h]);
    const touches = (j) => j[0] <= outer[0] + 1e-9 || j[1] <= outer[1] + 1e-9 || j[2] >= outer[2] - 1e-9 || j[3] >= outer[3] - 1e-9;
    return { outer, joins, notches: joins.filter(touches), holes: joins.filter((j) => !touches(j)) };
  };
  const run = (d) => {
    const s = slab(d);
    // 읽기 A: 판 결과에 joins 를 따로 실어 두면 그대로 돌아온다
    // 읽기 B: 링만 본다. 구멍 넷 → 슬래브 숙주 개구부(cuts) 넷으로 읽힘. 홈 넷 → 바깥 윤곽이 12각형으로 읽힘
    const readB = { cuts: s.holes.length, outlineVerts: 4 + s.notches.length * 2 };
    // 알아보기 규칙(제안): 관통 판정이 참인 기둥 단면과 같은 구멍·홈은 joins 로 돌린다
    const recog = { cuts: 0, joins: s.holes.length + s.notches.length, base: { d } };
    // 축 2 를 +0.50 옮긴다: 기둥이 따라간다. cuts 로 읽혔으면 구멍은 제자리
    const moved = COLS.map(([x, y]) => [x === BAY ? BAY + 0.5 : x, y]);
    const after = slab(d, moved);
    const w = 2 * h, ov = Math.max(0, w - 0.5) * w;
    return { d, holes: s.holes.length, notches: s.notches.length, readB, recog, afterMove: { cutsClash: r3((w * w - ov) * 2), joinsClash: 0, movedHoles: after.holes.length } };
  };
  S.F53 = { title: '#53 철골 라멘 판', d0: run(0), d1: run(1.0) };
}

export const RESULTS = S;
if (import.meta.url === `file://${process.argv[1]}`) {
  const out = {
    E3c: { rows: S.E3c.rows, refRows: S.E3c.refRows },
    E2: { rows: S.E2.rows, refRows: S.E2.refRows },
    X: { x1: S.X.x1, x2: S.X.x2, facesSame: S.X.facesSame, adjSame: S.X.adjSame, xNamesSame: S.X.xNamesSame, he1: S.X.he1, he2: S.X.he2 },
    T2: { back: S.T2.back, arcs: S.T2.arcs, midRule: S.T2.midRule, spaces: S.T2.spaces },
    F53: S.F53,
  };
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(out, null, 1) + '\n');
  for (const k of ['E3c', 'E2']) { console.log(`\n# ${S[k].title}`); for (const r of S[k].rows) console.log(`  ${r.field} | ${r.orig} | A: ${r.a} → ${r.verdictA} | B: ${r.b} → ${r.verdictB}`); }
  console.log('\n# X', J(S.X.x1), J(S.X.x2), 'faces', S.X.facesSame, 'adj', S.X.adjSame, '\n  ', S.X.he1, '\n  ', S.X.he2);
  console.log('\n# T2', J(S.T2.back), '\n  ', J(S.T2.arcs), '\n  ', J(S.T2.midRule), J(S.T2.spaces));
  console.log('\n# F53', J(S.F53));
}
