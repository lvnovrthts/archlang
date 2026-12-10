#!/usr/bin/env node
// #32 실 경계를 벽의 면·구간으로: 세 표기의 데이터 조각을 만들고, 인접·통행 가능을 표기마다 다시 계산해
// data.json 의 도판(figures)과 표 1·2 를 채운다. 엔진이 아니다(0단계, 보고서 도판 파이프라인).
// 사용법: node research/reports/2026-12-10-boundary-face-segment/gen.mjs  (그 뒤 scripts/report/build.mjs)
// 입력: #29 의 plan.json(같은 브랜치의 research/reports/2026-12-09-two-room-plan-section/plan.json). 고치지 않고 읽기만 한다.
// 출력: boundaries-segment.json(원본 표기: 면의 구간), boundaries-face.json·boundaries-wall.json(구간 표기에서 정보를 지운 투영),
//       variant-segment.json(엇갈린 칸막이 변형), adjacency.json(표기마다 계산한 인접·통행 가능과 기하에서 계산한 정답).
// 검사: 기하(축 윤곽, ADR-0016)에서 계산한 인접과 맞지 않는 표기를 표시하고, 구간 표기의 결과가 정답과 다르면 멈춘다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adjacency, truthAdjacency, depthFrom, onShared, OUT } from './adjacency.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const PLAN_PATH = join(DIR, '..', '2026-12-09-two-room-plan-section', 'plan.json');
const plan = JSON.parse(readFileSync(PLAN_PATH, 'utf8'));
const r3 = (v) => Math.round(v * 1000) / 1000;
const near = (a, b) => Math.abs(a - b) < 1e-6;
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);

// ---------- plan.json 읽기 (#29 figures.mjs 와 같은 방식) ----------
const EL = Object.fromEntries(plan.elements.map((e) => [e.id, e]));
function param(id, k) {
  let e = EL[id];
  while (e) {
    if (e.params && k in e.params) return e.params[k].v;
    e = e.same_as ? EL[e.same_as] : null;
  }
  return undefined;
}
const ofType = (t) => plan.elements.filter((e) => e.type === t).map((e) => e.id);
const rels = (rel) => plan.relations.filter((r) => r.rel === rel);
const U = Object.fromEntries(param('G1', 'u_axes').map((a) => [a.tag, a.at]));
const V = Object.fromEntries(param('G1', 'v_axes').map((a) => [a.tag, a.at]));
const kindOf = (id) => EL[id]?.type;
const fillOf = (oid) => rels('fills').find((r) => r.obj === oid)?.subj;

function mkWall(id, p0, p1, t, extra = {}) {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
  return { id, p0, p1, len, dir, left: [-dir[1], dir[0]], t, ...extra };
}
const walls = ofType('wall').map((id) => {
  const [p0, p1] = param(id, 'path');
  return mkWall(id, p0, p1, param(id, 'thickness'), { ext: param(id, 'is_external') });
});
const W = Object.fromEntries(walls.map((w) => [w.id, w]));
const columns = ofType('column').map((id) => {
  const [u, v] = param(id, 'at');
  return { id, c: [U[u], V[v]], b: param(id, 'b'), d: param(id, 'd') };
});
const openings = ofType('opening').map((id) => ({ id, host: param(id, 'host'), s: param(id, 's'), w: param(id, 'width'), sill: param(id, 'sill'), h: param(id, 'height'), fill: fillOf(id) }));
const OP = Object.fromEntries(openings.map((o) => [o.id, o]));
const at = (w, s, off = 0) => [r3(w.p0[0] + w.dir[0] * s + w.left[0] * off), r3(w.p0[1] + w.dir[1] * s + w.left[1] * off)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const spaces = ofType('space').map((id) => ({ id, outline: param(id, 'outline') }));

// ---------- 1. 원본 표기: 면의 구간 (#29 의 둘러쌈 행에서 계산) ----------
// #29 행의 (변, span) 은 실 윤곽의 변 방향으로 잰 값이다. 이것을 숙주 벽 경로의 s 와 면(경로 기준 왼쪽·오른쪽)으로 바꾼다.
function edgeOf(spaceId, tag) {
  const o = param(spaceId, 'outline');
  const onAxis = (p) => (tag in U ? near(p[0], U[tag]) : near(p[1], V[tag]));
  for (let i = 0; i < o.length; i++) {
    const a = o[i], b = o[(i + 1) % o.length];
    if (onAxis(a) && onAxis(b)) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      return { a, d, n: [-d[1], d[0]] }; // 윤곽이 반시계라 왼쪽 법선이 실 안쪽
    }
  }
  throw new Error(`${spaceId} 에 축 ${tag} 위의 변이 없다`);
}
const COMPASS = (n) => (n[1] > 0.5 ? '북' : n[1] < -0.5 ? '남' : n[0] > 0.5 ? '동' : '서');
const SIDE_KO = { left: '왼쪽', right: '오른쪽' };

function segmentRows() {
  const rows = [];
  for (const r of rels('bounded_by')) {
    if (!r.params?.edge) continue; // 바닥·천장(슬래브) 행은 이 시험 밖
    const e = edgeOf(r.subj, r.params.edge);
    const P = (t) => [e.a[0] + e.d[0] * t, e.a[1] + e.d[1] * t];
    const ext = r.params.opposite === '외부' ? 'EXTERNAL' : 'INTERNAL';
    const kind = kindOf(r.obj);
    const row = { space: r.subj, element: r.obj, kind, type: r.params.type, ext };
    if (kind === 'wall' || kind === 'opening') {
      const w = W[kind === 'wall' ? r.obj : OP[r.obj].host];
      const s = [dot([P(r.params.span[0])[0] - w.p0[0], P(r.params.span[0])[1] - w.p0[1]], w.dir), dot([P(r.params.span[1])[0] - w.p0[0], P(r.params.span[1])[1] - w.p0[1]], w.dir)].map(r3).sort((x, y) => x - y);
      row.host = w.id;
      row.face = dot(e.n, w.left) > 0 ? 'left' : 'right';
      row.s = s;
      if (r.params.wall_s && !(near(r.params.wall_s[0], s[0]) && near(r.params.wall_s[1], s[1]))) throw new Error(`${r.subj}–${r.obj}: #29 wall_s ${r.params.wall_s} 와 계산 ${s} 가 다르다`);
      if (r.params.face && SIDE_KO[row.face] !== r.params.face) throw new Error(`${r.subj}–${r.obj}: #29 face ${r.params.face} 와 계산 ${row.face} 가 다르다`);
    } else {
      row.host = r.obj;
      row.face = COMPASS(e.n); // 기둥: 실 쪽을 향한 면(방위). 경로가 없어 s 는 없다
      row.s = null;
    }
    rows.push(row);
  }
  return rows;
}

// IFC 2차 경계처럼, 반대편의 실이 바뀌는 곳에서 구간을 나눈다(#30 C7). 나눈 뒤 각 구간은 반대편 구간과 1:1 이 된다.
function splitAtOpposite(rows) {
  const out = [];
  for (const row of rows) {
    if (!row.s) { out.push(row); continue; }
    const cuts = rows
      .filter((q) => q !== row && q.host === row.host && q.s && q.face !== row.face)
      .flatMap((q) => q.s)
      .filter((x) => x > row.s[0] + 1e-9 && x < row.s[1] - 1e-9);
    const pts = [row.s[0], ...[...new Set(cuts.map(r3))].sort((a, b) => a - b), row.s[1]];
    for (let i = 0; i < pts.length - 1; i++) out.push({ ...row, s: [pts[i], pts[i + 1]] });
  }
  return out;
}
const dslSeg = (r) => `space ${r.space} bounded_by ${r.kind} ${r.element} (${r.s ? `${SIDE_KO[r.face]} 면, s ${f1(r.s[0])}~${f1(r.s[1])}` : `${r.face} 면`}${r.type === 'VIRTUAL' ? ', 가상' : ''}, ${r.ext === 'EXTERNAL' ? '외부' : '내부'})`;
function finishSeg(rows) {
  rows.forEach((r, i) => { r.id = `B${i + 1}`; });
  // 짝(IFC CorrespondingBoundary 에 해당): 같은 숙주, 반대 면, 같은 구간. 저장하지 않고 계산한다(파생)
  for (const r of rows) {
    const q = r.s && rows.find((x) => x !== r && x.host === r.host && x.element === r.element && x.face !== r.face && x.s && near(x.s[0], r.s[0]) && near(x.s[1], r.s[1]));
    r.pair = q ? q.id : null;
    r.dsl = dslSeg(r);
  }
  return rows;
}
const SEG = finishSeg(splitAtOpposite(segmentRows()));
if (SEG.length !== rels('bounded_by').filter((r) => r.params?.edge).length) throw new Error('#29 에서 반대편이 바뀌는데 나누지 않은 행이 있다(이 평면에서는 없어야 한다)');

// ---------- 2. 투영: 구간을 지우면 면 단위, 면을 지우면 벽 단위 ----------
function project(rows, keep) {
  const seen = new Map();
  for (const r of rows) {
    const k = keep.map((f) => r[f]).join('|');
    if (!seen.has(k)) seen.set(k, Object.fromEntries(keep.map((f) => [f, r[f]])));
  }
  return [...seen.values()].map((r, i) => ({ id: `B${i + 1}`, ...r }));
}
const FACE_KEYS = ['space', 'element', 'kind', 'host', 'face', 'type', 'ext'];
const WALL_KEYS = ['space', 'element', 'kind', 'host', 'type', 'ext'];
const toFace = (rows) => project(rows, FACE_KEYS).map((r) => ({ ...r, dsl: `space ${r.space} bounded_by ${r.kind} ${r.element} (${SIDE_KO[r.face] || r.face} 면${r.type === 'VIRTUAL' ? ', 가상' : ''}, ${r.ext === 'EXTERNAL' ? '외부' : '내부'})` }));
const toWall = (rows) => project(rows, WALL_KEYS).map((r) => ({ ...r, dsl: `space ${r.space} bounded_by ${r.kind} ${r.element}${[r.type === 'VIRTUAL' ? '가상' : '', r.ext === 'EXTERNAL' ? '외부' : ''].filter(Boolean).map((x) => ` (${x})`).join('').replace(') (', ', ')}` }));
const FACE = toFace(SEG);
const WALLN = toWall(SEG);

// ---------- 3. 변형: 엇갈린 칸막이 (축 2 둘레만) ----------
// S1 을 W7(y=1.5)로 S1a·S1b, S2 를 W6(y=3.5)로 S2a·S2b 로 나눈다. 두 칸막이는 W5 에 T 로 끝난다(ATPATH/ATSTART).
const VAR = {
  walls: [mkWall('W5', [6, 0], [6, 5], 0.2), mkWall('W6', [6, 3.5], [10, 3.5], 0.2), mkWall('W7', [6, 1.5], [0, 1.5], 0.2)],
  spaces: [
    { id: 'S1a', outline: [[0, 0], [6, 0], [6, 1.5], [0, 1.5]] },
    { id: 'S1b', outline: [[0, 1.5], [6, 1.5], [6, 5], [0, 5]] },
    { id: 'S2a', outline: [[6, 0], [10, 0], [10, 3.5], [6, 3.5]] },
    { id: 'S2b', outline: [[6, 3.5], [10, 3.5], [10, 5], [6, 5]] },
  ],
  openings: [{ id: 'O2', host: 'W5', s: 2, w: 0.9, fill: 'D2' }],
};
function variantRows() {
  // 실 윤곽(축 윤곽, ADR-0016)과 벽 경로가 겹치는 구간을 실마다 찾는다. 개구부 자리는 가상 경계로 뗀다.
  const rows = [];
  for (const sp of VAR.spaces) {
    const o = sp.outline;
    for (let i = 0; i < o.length; i++) {
      const a = o[i], b = o[(i + 1) % o.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const n = [-d[1], d[0]];
      for (const w of VAR.walls) {
        const off = (p) => dot([p[0] - w.p0[0], p[1] - w.p0[1]], w.left);
        if (!near(off(a), 0) || !near(off(b), 0)) continue;
        const sA = dot([a[0] - w.p0[0], a[1] - w.p0[1]], w.dir), sB = dot([b[0] - w.p0[0], b[1] - w.p0[1]], w.dir);
        const s0 = Math.max(Math.min(sA, sB), 0), s1 = Math.min(Math.max(sA, sB), w.len);
        if (s1 - s0 < 1e-9) continue;
        const face = dot(n, w.left) > 0 ? 'left' : 'right';
        let pieces = [[s0, s1, w.id, 'wall', 'PHYSICAL']];
        for (const op of VAR.openings.filter((x) => x.host === w.id)) {
          pieces = pieces.flatMap(([p0, p1, el, k, t]) => {
            if (k !== 'wall' || op.s >= p1 || op.s + op.w <= p0) return [[p0, p1, el, k, t]];
            return [[p0, op.s, el, k, t], [op.s, op.s + op.w, op.id, 'opening', 'VIRTUAL'], [op.s + op.w, p1, el, k, t]].filter((p) => p[1] - p[0] > 1e-9);
          });
        }
        for (const [p0, p1, el, k, t] of pieces) rows.push({ space: sp.id, element: el, kind: k, host: w.id, face, s: [r3(p0), r3(p1)], type: t, ext: 'INTERNAL' });
      }
    }
  }
  return rows;
}
const VSEG = finishSeg(splitAtOpposite(variantRows()));
const VFACE = toFace(VSEG);
const VWALL = toWall(VSEG);

// ---------- 4. 다시 계산: 표기마다 인접·통행 가능 ----------
const fills = Object.fromEntries([...openings.map((o) => [o.id, o.fill ? { id: o.fill, kind: kindOf(o.fill) } : null])]);
const ctx = { fills };
const RES = {
  wall: adjacency(WALLN, 'wall', ctx),
  face: adjacency(FACE, 'face', ctx),
  segment: adjacency(SEG, 'segment', ctx),
};
const VRES = { wall: adjacency(VWALL, 'wall', ctx), face: adjacency(VFACE, 'face', ctx), segment: adjacency(VSEG, 'segment', ctx) };
// 정답: 기하(축 윤곽)에서 계산. 두 실의 변이 양의 길이로 겹치면 인접, 어느 실과도 겹치지 않는 변은 외부와 인접
const TRUTH = truthAdjacency(spaces.map((s) => ({ id: s.id, outline: s.outline })));
const VTRUTH = truthAdjacency(VAR.spaces, { exterior: false });
const keyOf = (e) => [e.a, e.b].join('–');
// 경유 요소의 기하: 벽은 경로, 개구부는 숙주 경로 위 [s, s+w], 기둥은 판정하지 않음(null)
function geomOf(id, wallMap, opMap) {
  if (wallMap[id]) return [wallMap[id].p0, wallMap[id].p1];
  const o = opMap[id];
  if (o) { const w = wallMap[o.host]; return [at(w, o.s), at(w, o.s + o.w)]; }
  return null;
}
function judge(res, truth, wallMap, opMap) {
  return res.map((e) => {
    const t = truth.find((x) => keyOf(x) === keyOf(e));
    const badVia = t ? e.via.filter((v) => { const g = geomOf(v, wallMap, opMap); return g && !onShared(g, t.segs); }) : [];
    return { ...e, ok: Boolean(t) && !badVia.length, badVia };
  });
}
const VW_ = Object.fromEntries(VAR.walls.map((w) => [w.id, w]));
const VOP_ = Object.fromEntries(VAR.openings.map((o) => [o.id, o]));
for (const k of Object.keys(RES)) RES[k] = judge(RES[k], TRUTH, W, OP);
for (const k of Object.keys(VRES)) VRES[k] = judge(VRES[k], VTRUTH, VW_, VOP_);
const sameSet = (res, truth) => res.length === truth.length && res.every((e) => e.ok);
if (!sameSet(RES.segment, TRUTH)) throw new Error('구간 표기의 인접이 기하에서 계산한 정답과 다르다');
if (!sameSet(VRES.segment, VTRUTH)) throw new Error('변형: 구간 표기의 인접이 정답과 다르다');
if (RES.wall.every((e) => e.ok)) throw new Error('벽 단위에서 #29 그림 4(a) 의 잘못된 인접이 재현되지 않았다(시험 전제와 다름)');
// #29 plan.json 의 adjoins(임시 표기)와도 맞춰 본다
for (const row of rels('adjoins')) {
  const got = RES.segment.find((e) => [e.a, e.b].sort().join() === [row.subj, row.obj].sort().join());
  if (!got) throw new Error(`#29 adjoins ${row.subj}–${row.obj} 가 구간 표기 계산에 없다`);
  if (got.passable !== row.params.passable) throw new Error(`#29 adjoins ${row.subj}–${row.obj} 통행 가능이 다르다`);
  if ([...got.via].sort().join() !== [...row.params.via].sort().join()) throw new Error(`#29 adjoins ${row.subj}–${row.obj} via 가 다르다`);
}
const DEPTH = depthFrom(RES.segment, OUT);
if (DEPTH.S1 !== 1 || DEPTH.S2 !== 2) throw new Error('통행 깊이가 #29 와 다르다');

// ---------- 5. 파일 쓰기 ----------
const meta = (id, title, note) => ({ id, version: '0.1.0', status: 'draft', owner: 'research', updated: '2026-12-10', issue: 32, title, based_on: 'research/reports/2026-12-09-two-room-plan-section/plan.json (#29) 의 bounded_by 행', note });
const strip = (rows) => rows.map(({ id, dsl, ...rest }) => ({ id, ...rest, dsl }));
const SEG_NOTE = 'host 는 숙주 벽(개구부면 그 벽, 기둥이면 기둥), face 는 숙주 벽 경로 진행 방향 기준 왼쪽·오른쪽(기둥은 실 쪽을 향한 면의 방위), s 는 숙주 벽 경로 위 구간(축 윤곽 기준, ADR-0016. 안목 구간은 맞댐에서 계산), type 은 PHYSICAL·VIRTUAL, ext 는 INTERNAL·EXTERNAL(IFC InternalOrExternalBoundary 에 해당). pair 는 원본 칸이 아니라 계산해 함께 적은 파생 값으로, 같은 숙주·반대 면·같은 구간의 행(IFC CorrespondingBoundary 에 해당). 반대편 실이 바뀌는 곳에서 구간을 나눈다(IFC 2차 경계, #30 C7).';
writeFileSync(join(DIR, 'boundaries-segment.json'), JSON.stringify({ ...meta('BND-2026-12-10-segment', '표기 C: 면의 구간 단위 (원본)', SEG_NOTE), rows: strip(SEG) }, null, 1) + '\n');
writeFileSync(join(DIR, 'boundaries-face.json'), JSON.stringify({ ...meta('BND-2026-12-10-face', '표기 B: 면 단위 (구간 표기에서 s 를 지운 투영)', '같은 (실, 요소, 면) 은 한 행. 실 정의서 boundaries 의 "반대편 실" 칸 대신 ext 만 둔다.'), rows: FACE }, null, 1) + '\n');
writeFileSync(join(DIR, 'boundaries-wall.json'), JSON.stringify({ ...meta('BND-2026-12-10-wall', '표기 A: 벽 단위 (관계표 v0 예제의 꼴)', '같은 (실, 요소) 는 한 행. 관계표 v0 예제 `space S1 bounded_by wall W1` 의 꼴에 ext 만 더했다.'), rows: WALLN }, null, 1) + '\n');
writeFileSync(join(DIR, 'variant-segment.json'), JSON.stringify({ ...meta('BND-2026-12-10-variant', '변형: 엇갈린 칸막이(축 2 둘레만), 표기 C', '#29 평면의 S1 을 W7(y=1.5), S2 를 W6(y=3.5)로 나눈 가상의 변형. 축 2 둘레의 벽 W5·W6·W7 행만 적는다. 외벽 행은 뺐다.'), walls: VAR.walls.map((w) => ({ id: w.id, path: [w.p0, w.p1], thickness: w.t })), spaces: VAR.spaces, rows: strip(VSEG) }, null, 1) + '\n');
const pub = (res) => res.map(({ a, b, via, passable, door, win, ok, badVia }) => ({ a, b, via, passable, by: door || null, visible_by: win || null, ok, wrong_via: badVia }));
const pubT = (t) => t.map(({ a, b, segs }) => ({ a, b, shared: segs.map((sg) => sg.map((p) => p.map(r3))) }));
writeFileSync(join(DIR, 'adjacency.json'), JSON.stringify({
  id: 'ADJ-2026-12-10', updated: '2026-12-10', issue: 32,
  note: 'gen.mjs 가 adjacency.mjs 로 계산한 결과. ok 는 기하(축 윤곽)에서 계산한 정답(truth)과 같은지. 외부는 ext = EXTERNAL 인 행에서 계산되는 노드(예약 ID "외부").',
  plan29: { truth: pubT(TRUTH), wall: pub(RES.wall), face: pub(RES.face), segment: pub(RES.segment), depth: DEPTH },
  variant: { truth: pubT(VTRUTH), wall: pub(VRES.wall), face: pub(VRES.face), segment: pub(VRES.segment) },
}, null, 1) + '\n');

// ---------- 6. 도판 ----------
const shift = (dx, dy) => (p) => [r3(p[0] + dx), r3(p[1] + dy)];
function place(shapes, dx, dy) {
  const T = shift(dx, dy);
  return shapes.map((s) => {
    const o = { ...s };
    if (o.points) o.points = o.points.map(T);
    if (o.at) o.at = T(o.at);
    if (o.labelAt) o.labelAt = T(o.labelAt);
    if (o.textAt) o.textAt = T(o.textAt);
    return o;
  });
}
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points, role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points, role, ...extra });
const text = (at_, t, extra = {}) => ({ kind: 'text', at: at_, text: t, size: 's', ...extra });
const rectPts = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const clip = (r, win) => [Math.max(r[0], win[0]), Math.max(r[1], win[1]), Math.min(r[2], win[2]), Math.min(r[3], win[3])];
const valid = (r) => r[2] - r[0] > 1e-9 && r[3] - r[1] > 1e-9;
const arc = (c, rad, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [r3(c[0] + rad * Math.cos(a)), r3(c[1] + rad * Math.sin(a))];
});

// 몸체: 같은 재료군(작업 가설 H-A)이라 연장 합집합. 사각형 합집합 → 윤곽
function wallRect(w, ext = w.t / 2) {
  const a = at(w, -ext, -w.t / 2), b = at(w, w.len + ext, w.t / 2);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}
const colRect = (c) => [c.c[0] - c.b / 2, c.c[1] - c.d / 2, c.c[0] + c.b / 2, c.c[1] + c.d / 2];
function openingRect(o, hostMap = W) {
  const w = hostMap[o.host];
  const a = at(w, o.s, -w.t / 2), b = at(w, o.s + o.w, w.t / 2);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}
function union(adds, subs = []) {
  const xs = [...new Set([...adds, ...subs].flatMap((r) => [r[0], r[2]]).map(r3))].sort((a, b) => a - b);
  const ys = [...new Set([...adds, ...subs].flatMap((r) => [r[1], r[3]]).map(r3))].sort((a, b) => a - b);
  const inside = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
  const f = xs.slice(0, -1).map((x0, i) => ys.slice(0, -1).map((y0, j) => {
    const cx = (x0 + xs[i + 1]) / 2, cy = (y0 + ys[j + 1]) / 2;
    return adds.some((r) => inside(r, cx, cy)) && !subs.some((r) => inside(r, cx, cy));
  }));
  const F = (i, j) => i >= 0 && j >= 0 && i < f.length && j < f[0].length && f[i][j];
  const edges = [];
  f.forEach((col, i) => col.forEach((v, j) => {
    if (!v) return;
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
    if (!F(i, j - 1)) edges.push([[x0, y0], [x1, y0]]);
    if (!F(i + 1, j)) edges.push([[x1, y0], [x1, y1]]);
    if (!F(i, j + 1)) edges.push([[x1, y1], [x0, y1]]);
    if (!F(i - 1, j)) edges.push([[x0, y1], [x0, y0]]);
  }));
  const key = (p) => `${r3(p[0])},${r3(p[1])}`;
  const from = new Map();
  edges.forEach((e, k) => from.set(key(e[0]), [...(from.get(key(e[0])) || []), k]));
  const used = new Set();
  const loops = [];
  for (let k0 = 0; k0 < edges.length; k0++) {
    if (used.has(k0)) continue;
    const loop = [];
    let k = k0;
    while (k !== undefined && !used.has(k)) {
      used.add(k);
      loop.push(edges[k][0]);
      k = (from.get(key(edges[k][1])) || []).find((n) => !used.has(n));
    }
    const s = loop.filter((p, i) => {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
      return !(near(a[0], p[0]) && near(p[0], b[0])) && !(near(a[1], p[1]) && near(p[1], b[1]));
    });
    loops.push(s.map((p) => [r3(p[0]), r3(p[1])]));
  }
  return loops;
}
const CUT_H = plan.views.find((v) => v.kind === 'plan').cut_height.v;
const cutOpenings = openings.filter((o) => o.sill < CUT_H && CUT_H < o.sill + o.h);
function planCut(win = null, role = 'cut') {
  let adds = [...walls.map((w) => wallRect(w)), ...columns.map(colRect)];
  if (win) adds = adds.map((r) => clip(r, win)).filter(valid);
  return union(adds, cutOpenings.map((o) => openingRect(o))).map((p) => poly(p, role));
}
// 문짝(#29 doorPlan 과 같은 규칙을 줄여 씀): facing 쪽으로 90° 열림, 손 왼쪽
function doorLeaf(did) {
  const o = openings.find((x) => x.fill === did);
  const w = W[o.host];
  const fs = String(param(did, 'facing')).includes('오른쪽') ? -1 : 1;
  const fvec = [w.left[0] * fs, w.left[1] * fs];
  const lf = [-fvec[1], fvec[0]];
  const jA = at(w, o.s, fs * w.t / 2), jB = at(w, o.s + o.w, fs * w.t / 2);
  const mid = [(jA[0] + jB[0]) / 2, (jA[1] + jB[1]) / 2];
  const [hinge, other] = dot([jA[0] - mid[0], jA[1] - mid[1]], lf) > 0 ? [jA, jB] : [jB, jA];
  const u = [(other[0] - hinge[0]) / o.w, (other[1] - hinge[1]) / o.w];
  const tip = [hinge[0] + fvec[0] * o.w, hinge[1] + fvec[1] * o.w];
  const lt = 0.04;
  const leaf = [hinge, tip, [tip[0] + u[0] * lt, tip[1] + u[1] * lt], [hinge[0] + u[0] * lt, hinge[1] + u[1] * lt]].map((p) => [r3(p[0]), r3(p[1])]);
  const a0 = Math.atan2(fvec[1], fvec[0]), a1 = Math.atan2(u[1], u[0]);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return [poly(leaf, 'opening'), line(arc(hinge, o.w, a0, a0 + d), 'opening')];
}
function windowLines(wid) {
  const o = openings.find((x) => x.fill === wid);
  const w = W[o.host];
  const fd = param(wid, 'frame_depth');
  return [poly([at(w, o.s, -fd / 2), at(w, o.s + o.w, -fd / 2), at(w, o.s + o.w, fd / 2), at(w, o.s, fd / 2)], 'opening'), line([at(w, o.s, 0), at(w, o.s + o.w, 0)], 'opening')];
}
const fillsPlan = () => [...ofType('door').flatMap(doorLeaf), ...ofType('window').flatMap(windowLines)];

// 안목 구간: 축 구간에서 맞댄 벽 몸체가 덮는 자리를 뺀다(맞댐 관계에서 계산)
function blocked(wallId, face, wallMap = W, abuts = rels('abuts')) {
  const w = wallMap[wallId];
  const out = [];
  for (const r of abuts) {
    if (r.obj === wallId && r.params?.obj_at === 'path') {
      const sw = wallMap[r.subj];
      const far = r.params.subj_at === 'start' ? sw.p1 : sw.p0;
      const side = dot([far[0] - w.p0[0], far[1] - w.p0[1]], w.left) > 0 ? 'left' : 'right';
      if (side === face) out.push([r.params.obj_s - sw.t / 2, r.params.obj_s + sw.t / 2]);
    }
    if (r.subj === wallId && r.params?.subj_at === 'start') out.push([-9, wallMap[r.obj].t / 2]);
    if (r.subj === wallId && r.params?.subj_at === 'end') out.push([w.len - wallMap[r.obj].t / 2, w.len + 9]);
  }
  return out;
}
function netPieces(s, blocks) {
  let pieces = [s];
  for (const [b0, b1] of blocks) {
    pieces = pieces.flatMap(([p0, p1]) => [[p0, Math.min(p1, b0)], [Math.max(p0, b1), p1]].filter((p) => p[1] - p[0] > 1e-9));
  }
  return pieces.map((p) => p.map(r3));
}
// 경계 구간을 면에서 실 쪽으로 off 만큼 띄운 선
function segLine(row, off, wallMap = W, abuts = rels('abuts')) {
  const w = wallMap[row.host];
  const sg = row.face === 'left' ? 1 : -1;
  const pieces = row.kind === 'opening' ? [row.s] : netPieces(row.s, blocked(row.host, row.face, wallMap, abuts));
  return pieces.map(([a, b]) => [at(w, a, sg * (w.t / 2 + off)), at(w, b, sg * (w.t / 2 + off))]);
}
const NET = (row) => netPieces(row.s, blocked(row.host, row.face)).map((p) => `${f1(p[0])}~${f1(p[1])}`).join(', ');

// F1: 평면 전체, 표기 C 의 경계 구간
function figPlan() {
  const s = [];
  for (const [tag, x] of Object.entries(U)) s.push(line([[x, -0.9], [x, 5.9]], 'axis'), { kind: 'circle', at: [x, 6.25], r: 0.3, role: 'note', label: tag });
  for (const [tag, y] of Object.entries(V)) s.push(line([[-0.9, y], [10.9, y]], 'axis'), { kind: 'circle', at: [-1.25, y], r: 0.3, role: 'note', label: tag });
  for (const sp of spaces) s.push(poly(sp.outline, 'space'));
  s.push(...planCut(), ...fillsPlan());
  for (const r of SEG) {
    if (!r.s) continue;
    const focus = r.host === 'W1' && r.kind === 'wall';
    const role = r.kind === 'opening' ? 'note' : focus ? 'accent' : 'zone';
    for (const pts of segLine(r, 0.14)) s.push(line(pts, role));
  }
  s.push(text([1.0, 3.3], 'S1', { size: 'l' }), text([8.6, 3.3], 'S2', { size: 'l' }));
  s.push(text([4.0, 0.6], 'S1 · W1 왼쪽 면', { role: 'accent' }), text([8.0, 0.6], 'S2 · W1 왼쪽 면', { role: 'accent' }));
  s.push(text([4.0, -0.55], 'W1 (외벽, 이어짐)', { role: 'note' }), text([5.75, 3.8], 'W5', { role: 'note', anchor: 'end' }));
  s.push(text([6.0, -0.55], '2A', { role: 'accent' }));
  s.push(text([2.1, 1.3], 'D1', { role: 'note', anchor: 'start' }), text([7.15, 1.75], 'D2', { role: 'note', anchor: 'start' }), text([9.75, 1.45], 'Wi1', { role: 'note', anchor: 'end' }));
  return { id: 'F1', view: 'plan', units: 'm', wide: true, width: 13.4, height: 7.9, shapes: place(s, 1.6, 1.2) };
}

// F2: T 접합 2A 둘레에서 세 표기가 가리키는 것
function figNotations() {
  const win = [3.9, -0.7, 8.1, 2.5];
  const base = () => [
    poly(rectPts([3.9, 0.1, 5.9, 2.5]), 'space'), poly(rectPts([6.1, 0.1, 8.1, 2.5]), 'space'),
    line([[3.9, 0], [8.1, 0]], 'axis'), line([[6, -0.7], [6, 2.5]], 'axis'),
    ...planCut(win),
    text([4.6, 1.9], 'S1', { size: 'l' }), text([7.4, 1.9], 'S2', { size: 'l' }),
  ];
  const w1 = clip(wallRect(W.W1), win);
  const A = [
    poly(rectPts(w1), 'zone'),
    { kind: 'arrow', points: [[4.6, 1.45], [4.6, 0.2]], role: 'accent' }, { kind: 'arrow', points: [[7.4, 1.45], [7.4, 0.2]], role: 'accent' },
    text([5.85, -0.45], 'W1 하나', { role: 'accent', anchor: 'end' }),
  ];
  const B = [
    line([[3.9, 0.24], [8.1, 0.24]], 'accent'),
    { kind: 'arrow', points: [[4.6, 1.45], [4.6, 0.36]], role: 'accent' }, { kind: 'arrow', points: [[7.4, 1.45], [7.4, 0.36]], role: 'accent' },
    text([5.85, -0.45], 'W1 왼쪽 면 하나', { role: 'accent', anchor: 'end' }),
  ];
  const segOf = (sp, host, face) => SEG.filter((r) => r.space === sp && r.host === host && r.face === face && r.kind === 'wall' && r.s);
  const C = [];
  for (const r of [...segOf('S1', 'W1', 'left'), ...segOf('S2', 'W1', 'left'), ...segOf('S1', 'W5', 'left'), ...segOf('S2', 'W5', 'right')]) {
    for (const pts of segLine(r, 0.14)) {
      const cl = pts.map((p) => [Math.min(Math.max(p[0], win[0]), win[2]), Math.min(Math.max(p[1], win[1]), win[3])]);
      if (Math.hypot(cl[1][0] - cl[0][0], cl[1][1] - cl[0][1]) > 1e-6) C.push(line(cl, 'accent'));
    }
  }
  C.push(text([5.0, -0.45], '~5.9', { role: 'accent' }), text([7.0, -0.45], '6.1~', { role: 'accent' }));
  C.push(text([5.6, 1.0], 'W5 왼쪽', { role: 'note', anchor: 'end' }), text([6.4, 1.0], 'W5 오른쪽', { role: 'note', anchor: 'start' }));
  const P = (shapes, title) => ({ title, width: 4.2, height: 3.2, shapes: place([...base(), ...shapes], -3.9, 0.7) });
  return { id: 'F2', view: 'plan', units: 'm', wide: true, panels: [P(A, '벽 단위'), P(B, '면 단위'), P(C, '면의 구간 단위')] };
}

// 인접 그래프 칸
const NODE = { [OUT]: [2.5, 3.0], S1: [1.0, 0.8], S2: [4.0, 0.8] };
const shortVia = (v) => v.filter((x) => kindOf(x) !== 'column').join('·');
function graphPanel(res, title, { pass = false, depth = null } = {}) {
  const s = [];
  const lab = (a, b) => ([a, b].includes(OUT) ? ((a === OUT ? b : a) === 'S1' ? { at: [1.55, 2.05], anchor: 'end' } : { at: [3.45, 2.05], anchor: 'start' }) : { at: [2.5, 0.4], anchor: 'middle' });
  for (const e of res) {
    const role = pass ? (e.passable ? 'accent' : 'ghost') : e.ok ? 'note' : 'accent';
    s.push(line([NODE[e.a], NODE[e.b]], role));
    const L = lab(e.a, e.b);
    const t = pass ? (e.passable ? `${e.door} 통행` : `${e.win} 보임`) : [e.a, e.b].includes(OUT) ? '' : shortVia(e.via);
    if (t) s.push(text(L.at, t, { anchor: L.anchor, role: pass ? (e.passable ? 'accent' : 'ghost') : e.ok ? undefined : 'accent' }));
    if (!pass && !e.ok) s.push(text([2.5, 0.0], `${e.badVia.join('·')} 는 잘못`, { role: 'accent' }));
  }
  for (const [k, p] of Object.entries(NODE)) {
    s.push({ kind: 'dot', at: p, text: k });
    if (depth) s.push(k === OUT ? text([p[0] - 0.25, p[1]], `깊이 ${depth[k]}`, { role: 'note', anchor: 'end' }) : text([p[0], p[1] - 0.42], `깊이 ${depth[k]}`, { role: 'note' }));
  }
  return { title, width: 5.0, height: 3.6, shapes: place(s, 0, 0.3) };
}
function figAdj() {
  const label = (res) => (res.some((e) => !e.ok) ? '잘못 있음' : '정답과 같음');
  return {
    id: 'F3', view: 'diagram', wide: true,
    panels: [
      graphPanel(RES.wall, `벽 단위: ${label(RES.wall)}`),
      graphPanel(RES.face, `면 단위: ${label(RES.face)}`),
      graphPanel(RES.segment, `면의 구간: ${label(RES.segment)}`),
      graphPanel(RES.segment, '구간에서 통행 가능·깊이', { pass: true, depth: DEPTH }),
    ],
  };
}

// F5: 경계 구간 → 짝 → 인접 (축 2 둘레, #29)
function figFlow() {
  const win = [4.7, -0.4, 7.3, 5.4];
  const winC = [4.7, 1.5, 7.3, 3.5];
  const base = (role = 'cut') => [
    poly(rectPts([4.7, 0.1, 5.9, 4.9]), 'space'), poly(rectPts([6.1, 0.1, 7.3, 4.9]), 'space'),
    line([[6, -0.4], [6, 5.4]], 'axis'), ...planCut(win, role),
  ];
  const rowsW5 = SEG.filter((r) => r.host === 'W5');
  const segs = [];
  for (const r of rowsW5) {
    for (const pts of segLine(r, 0.16)) {
      segs.push(line(pts, r.kind === 'opening' ? 'note' : 'accent'));
      const m = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
      segs.push(text([m[0] + (r.face === 'left' ? -0.12 : 0.12), m[1]], r.id, { role: r.kind === 'opening' ? 'note' : 'accent', anchor: r.face === 'left' ? 'end' : 'start' }));
    }
  }
  const pairs = [];
  for (const r of rowsW5.filter((x) => x.face === 'left' && x.pair)) {
    const ym = (r.s[0] + r.s[1]) / 2;
    pairs.push({ kind: 'arrow', points: [[5.75, ym], [6.25, ym]], role: r.kind === 'opening' ? 'note' : 'accent' });
  }
  const lab = [text([5.25, 5.75], 'S1', { size: 'l' }), text([6.75, 5.75], 'S2', { size: 'l' })];
  const adj = RES.segment.find((e) => e.a === 'S1' && e.b === 'S2');
  const g = [
    { kind: 'dot', at: [5.3, 2.5], text: '' }, { kind: 'dot', at: [6.7, 2.5], text: '' },
    line([[5.3, 2.5], [6.7, 2.5]], adj.passable ? 'accent' : 'ghost'),
    text([6.0, 2.85], `${adj.door} 통행`, { role: 'accent' }), text([6.0, 2.1], shortVia(adj.via), { role: 'note' }),
  ];
  const P = (shapes, title, role) => ({ title, width: 2.6, height: 6.4, shapes: place([...base(role), ...shapes, ...lab], -4.7, 0.4) });
  const baseC = [poly(rectPts([4.7, 1.5, 5.9, 3.5]), 'space'), poly(rectPts([6.1, 1.5, 7.3, 3.5]), 'space'), line([[6, 1.5], [6, 3.5]], 'axis'), ...planCut(winC, 'ghost'), text([5.0, 3.2], 'S1', { size: 'l' }), text([7.0, 3.2], 'S2', { size: 'l' })];
  const PC = { title: '인접·통행 (계산)', width: 2.6, height: 2.0, shapes: place([...baseC, ...g], -4.7, -1.5) };
  return { id: 'F5', view: 'plan', units: 'm', flow: true, panels: [P(segs, '경계 구간 (입력)'), P([...segs.filter((x) => x.kind !== 'text'), ...pairs], '짝 (계산)', 'ghost'), PC] };
}

// F4: 엇갈린 칸막이 변형
function figVariant() {
  const VW = Object.fromEntries(VAR.walls.map((w) => [w.id, w]));
  const vAbuts = [
    { subj: 'W6', obj: 'W5', params: { subj_at: 'start', obj_at: 'path', obj_s: 3.5 } },
    { subj: 'W7', obj: 'W5', params: { subj_at: 'start', obj_at: 'path', obj_s: 1.5 } },
  ];
  const win = [4.0, -0.3, 8.0, 5.3];
  const outer = [[-0.1, -0.1, 10.1, 0.1], [-0.1, 4.9, 10.1, 5.1]].map((r) => clip(r, win)).filter(valid);
  const bodies = [...VAR.walls.map((w) => clip(wallRect(w), win)), ...outer].filter(valid);
  const cut = union(bodies, [openingRect(VAR.openings[0], VW)]).map((p) => poly(p, 'cut'));
  const sp = VAR.spaces.map((x) => poly(rectPts(clip([x.outline[0][0], x.outline[0][1], x.outline[2][0], x.outline[2][1]], win)), 'space'));
  const names = [text([4.9, 0.8], 'S1a', { size: 'l' }), text([4.9, 3.3], 'S1b', { size: 'l' }), text([7.1, 1.4], 'S2a', { size: 'l' }), text([7.1, 4.25], 'S2b', { size: 'l' })];
  const C = (sx) => ({ S1a: [5.1, 0.75], S1b: [5.1, 3.25], S2a: [6.9, 1.75], S2b: [6.9, 4.2] }[sx]);
  const across = (res) => res.filter((e) => e.via.includes('W5') || e.via.includes('O2')).map((e) => line([C(e.a), C(e.b)], e.ok ? 'note' : 'accent'));
  const faceShapes = [];
  for (const r of VFACE.filter((x) => x.host === 'W5' && x.kind === 'wall')) {
    const w = VW.W5;
    const sg = r.face === 'left' ? 1 : -1;
    faceShapes.push(line([at(w, 0.1, sg * 0.24), at(w, 4.9, sg * 0.24)], 'zone'));
  }
  const segShapes = [];
  for (const r of VSEG.filter((x) => x.host === 'W5')) for (const pts of segLine(r, 0.14, VW, vAbuts)) segShapes.push(line(pts, r.kind === 'opening' ? 'note' : 'accent'));
  const wrong = VRES.face.filter((e) => !e.ok).map((e) => `${e.a}–${e.b}`).join(', ');
  const P = (shapes, title) => ({ title, width: 4.0, height: 5.6, shapes: place([...sp, ...cut, line([[6, -0.3], [6, 5.3]], 'axis'), ...shapes, ...names], -4.0, 0.3) });
  return {
    id: 'F4', view: 'plan', units: 'm',
    panels: [
      P([...faceShapes, ...across(VRES.face), text([6.4, 2.65], `${wrong} 잘못`, { role: 'accent', anchor: 'start' })], '면 단위'),
      P([...segShapes, ...across(VRES.segment)], '면의 구간 단위'),
    ],
  };
}

const n = (res) => res.length;
const CAP = {
  F1: `그림 1. #29 두 실 평면을 표기 C(면의 구간)로 다시 적은 경계. 실 안쪽으로 조금 띄운 선 하나가 경계 행 하나다(안목 구간으로 그림). 파란 굵은 선은 외벽 W1 의 왼쪽 면에서 S1 과 S2 가 각각 가진 구간으로, T 접합 2A 에서 칸막이 W5 의 몸체가 덮는 자리(s ${f1(6 - 0.1)}~${f1(6 + 0.1)})를 사이에 두고 끊긴다. S1 쪽은 문 D1 의 가상 경계(가는 선)로 한 번 더 나뉜다. 파란 가는 선은 나머지 벽 면의 구간, 가는 회색 선은 개구부의 가상 경계다. 기둥 면의 행(${SEG.filter((r) => !r.s).length}개)은 그리지 않았다. 경계 행은 모두 ${SEG.length}개이고 boundaries-segment.json 에 있다. 근거 C1, C14~C18.`,
  F2: '그림 2. T 접합 2A 둘레에서 세 표기의 경계 행이 가리키는 것. (a) 벽 단위: S1 과 S2 가 같은 대상 W1 을 가리킨다(파란 영역). 이 표기로는 두 실이 W1 을 나눠 가진다는 것과 W1 을 사이에 두고 마주 본다는 것이 구별되지 않는다. (b) 면 단위: 두 실이 W1 의 같은 면(왼쪽)을 가리킨다. 마주 보지 않는다는 것은 드러나지만, 면 위 어디인지는 없다. (c) 면의 구간 단위: S1 은 W1 왼쪽 면의 s ~5.9, S2 는 s 6.1~ 를 가지고, W5 의 두 면은 S1(왼쪽)과 S2(오른쪽)가 같은 구간으로 나눠 가진다. 근거 C3, C4, C15~C18.',
  F3: `그림 3. 세 표기의 데이터 조각에서 adjacency.mjs 로 다시 계산한 인접 그래프. 외부는 ext = EXTERNAL 인 행에서 계산되는 노드다. 파란 선은 기하(축 윤곽)에서 계산한 정답과 다른 연결이다. 외부와의 연결은 경유 요소 글자를 뺐다(표 2). (a) 벽 단위: "같은 요소를 가지면 인접" 규칙이라 S1–S2 가 W1·W3·W5·O2 로 인접한다고 나온다. #29 그림 4(a) 의 잘못이 그대로 재현된다. (b) 면 단위: "같은 요소의 반대 면" 규칙. 이 평면에서는 정답과 같다. (c) 면의 구간 단위: "같은 요소, 반대 면, 겹치는 구간" 규칙. 정답과 같다(연결 ${n(RES.segment)}개). (d) (c) 의 경유 요소에서 계산한 통행 가능: 비었거나 문이 채운 개구부가 있으면 통행(파란 선), 창만 있으면 보임(흐린 선). 외부에서 센 깊이는 S1 1, S2 2 로 #29 와 같다. 근거 C2, C5, C8, C13, C19, C20.`,
  F5: '그림 5. 축 2 둘레(칸막이 W5)에서 경계 구간으로부터 인접까지. (a) 입력: 실마다 W5 의 한 면의 구간을 적은 행 B 번호(boundaries-segment.json). 가는 선은 개구부 O2 의 가상 경계. (b) 계산: 같은 숙주, 반대 면, 같은 구간인 행끼리 짝을 짓는다(화살표). IFC 2차 경계의 CorrespondingBoundary 에 해당한다. 반대편 실이 바뀌는 곳에서 구간을 나누므로 짝은 1:1 이다. (c) 계산: 짝이 있는 두 실은 인접하고, 짝 가운데 문이 채운 개구부가 있으면 통행 가능이다. 인접과 통행 가능은 저장하지 않는다. 근거 C16~C21.',
  F4: `그림 4. 변형: 엇갈린 칸막이(축 2 둘레만, variant-segment.json). #29 의 S1 을 W7(y = 1.5), S2 를 W6(y = 3.5)로 나눠 W5 의 두 면에서 실이 바뀌는 자리를 엇갈리게 했다. 가운데 선은 다시 계산한 인접(파란 선은 정답에 없는 연결). (a) 면 단위: W5 의 왼쪽 면에 S1a·S1b, 오른쪽 면에 S2a·S2b 가 있다는 것만 알아서 네 쌍 모두 인접이 된다. ${VRES.face.filter((e) => !e.ok).map((e) => `${e.a}–${e.b}`).join(', ')} 는 구간이 겹치지 않는데도 인접으로 나온다. (b) 면의 구간 단위: 반대편 실이 바뀌는 s = 1.5, 3.5 에서 구간을 나누면 짝이 생기는 세 쌍만 인접이다. 근거 C17, C18.`,
};
const figures = [figPlan(), figNotations(), figAdj(), figVariant(), figFlow()].map((f) => ({ id: f.id, caption: CAP[f.id], ...f }));

// ---------- 7. 표 1·2 ----------
const pick = (rows, sp, host) => rows.filter((r) => r.space === sp && r.host === host);
const T1rows = [];
const shortRow = (r, mode) => `${r.element}${mode !== 'wall' ? ` ${SIDE_KO[r.face] || r.face}` : ''}${mode === 'segment' && r.s ? ` ${f1(r.s[0])}~${f1(r.s[1])}` : ''}${r.type === 'VIRTUAL' ? '(가상)' : ''}`;
const bySBy = (rows) => [...rows].sort((a, b) => (a.s && b.s ? a.s[0] - b.s[0] : 0));
for (const [sp, host] of [['S1', 'W1'], ['S2', 'W1'], ['S1', 'W5'], ['S2', 'W5']]) {
  T1rows.push([
    `${sp} · ${host}`,
    pick(WALLN, sp, host).map((r) => shortRow(r, 'wall')).join(' / '),
    pick(FACE, sp, host).map((r) => shortRow(r, 'face')).join(' / '),
    bySBy(pick(SEG, sp, host)).map((r) => shortRow(r, 'segment')).join(' / '),
  ]);
}
T1rows.push(['행 수(실 둘, 슬래브 행 제외)', `${WALLN.length}`, `${FACE.length}`, `${SEG.length}`]);
const rowFor = (label, res, truth, { variant = false } = {}) => {
  const all = new Map([...truth.map((e) => [keyOf(e), e]), ...res.map((e) => [keyOf(e), e])]);
  return [...all.keys()].sort().map((k) => {
    const e = res.find((x) => keyOf(x) === k);
    const t = truth.find((x) => keyOf(x) === k);
    const via = e ? shortVia(e.via) : '-';
    const pass = e ? (e.passable ? `통행(${e.door || '빈 개구부'})` : e.win ? `보임(${e.win})` : '막힘') : '-';
    const verdict = e && t && e.ok ? '맞음' : e && t ? `**잘못: ${e.badVia.join('·')} 는 두 실 사이에 없음**` : e ? '**잘못: 정답에 없는 쌍**' : '**빠짐**';
    return [label, k, via, variant ? '-' : pass, verdict];
  });
};
const T2rows = [
  ...rowFor('A 벽 단위', RES.wall, TRUTH), ...rowFor('B 면 단위', RES.face, TRUTH), ...rowFor('C 면의 구간', RES.segment, TRUTH),
  ...rowFor('변형 B 면 단위', VRES.face, VTRUTH, { variant: true }), ...rowFor('변형 C 면의 구간', VRES.segment, VTRUTH, { variant: true }),
];
const TABLES = {
  '표 1.': { head: ['실 · 숙주', 'A 벽 단위', 'B 면 단위', 'C 면의 구간 단위'], rows: T1rows },
  '표 2.': { head: ['표기', '쌍', '경유 요소(기둥 뺌)', '통행 가능(계산)', '기하 정답과'], rows: T2rows },
};

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = figures;
for (const sec of data.sections) for (const b of sec.body) {
  if (b && b.table) for (const [pre, t] of Object.entries(TABLES)) if (b.table.caption.startsWith(pre)) Object.assign(b.table, t);
}
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');
console.log(`경계 행: 구간 ${SEG.length} · 면 ${FACE.length} · 벽 ${WALLN.length}. 변형 구간 ${VSEG.length}.`);
for (const k of ['wall', 'face', 'segment']) console.log(`#29 ${k}: ${RES[k].map((e) => `${e.a}–${e.b}[${shortVia(e.via)}]${e.passable ? '통행' : ''}${e.ok ? '' : '✗'}`).join('  ')}`);
for (const k of ['wall', 'face', 'segment']) console.log(`변형 ${k}: ${VRES[k].map((e) => `${e.a}–${e.b}${e.ok ? '' : '✗'}`).join('  ')}`);
console.log(`깊이: ${JSON.stringify(DEPTH)}. 순 구간 S1·W1: ${pick(SEG, 'S1', 'W1').map(NET).join(' | ')}`);
