#!/usr/bin/env node
// #105 다시 펼치기 시험: 액션 기록 → 요소 목록(파생값, 캐시). 엔진이 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다. 외부 의존성 없음.
// 앞 카드의 스크립트를 고치지 않고 가져다 쓴다: #78 roundtrip.mjs 의 normalize(정규형), #38 dcel.mjs 의 build(직선 DCEL),
//   #40 dcel-arc.mjs·calc.mjs(원호 DCEL, 경로 P1), #49 overlay.mjs 의 refPoint(D-027 기준점 규칙), #51 adds.mjs 의 circle3(세 점 원).
// 액션 표기는 #81 의 문장 꼴(동사 + 인자)을 시험용으로만 쓴다(#94 액션 객체 스키마 전). 한 줄 = { n, 동사, 인자, 결과? }.
//   인자 = 사람이 준 것. 결과 = 엔진이 처음 걸 때 채워 기록에 남긴 것(새 ID, 쪼갠 쪽). 다시 펼칠 때 인자는 다시 계산하고, 결과는 이름 맞춤에만 쓴다.
// 실행: node replay.mjs → results.json
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../2026-12-17-dsl-dcel-contract/roundtrip.mjs';
import { build } from '../2026-12-11-dcel-topology/dcel.mjs';
import { build as buildArc } from '../2026-12-11-curved-wall-room/dcel-arc.mjs';
import * as T2 from '../2026-12-11-curved-wall-room/calc.mjs';
import { refPoint } from '../2026-12-15-dcel-overlay/overlay.mjs';
import { circle3 } from '../2026-12-13-slab-adds-v05/adds.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const M38 = JSON.parse(readFileSync(join(DIR, '../2026-12-11-dcel-topology/models.json'), 'utf8')).models;
const RAD = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const len = (a) => Math.hypot(a[0], a[1]);
export const r3 = (x) => Math.round(x * 1000) / 1000;
const clone = (x) => JSON.parse(JSON.stringify(x));
const J = (x) => JSON.stringify(x);
const byId = (a, b) => a.id.localeCompare(b.id, 'en', { numeric: true });
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const inFace = (p, f) => inPoly(p, f.poly) && !f.holes.some((h) => inPoly(p, h));

// ---------- 상태와 질서 풀기(#78 계산 순서 1단계) ----------
function empty() {
  return { settings: {}, axes: {}, paths: {}, vdefs: {}, edges: [], openings: [], spaces: [], columns: [], slabs: [], alerts: [], held: [] };
}
function pathPoint(P, s, d) {
  const sweep = (P.to - P.from) * RAD, L = Math.abs(sweep) * P.r;
  const sv = s === 'end' ? L : s === 'mid' ? L / 2 : s;
  const th = P.from * RAD + Math.sign(sweep) * (sv / P.r), rr = P.r + (sweep < 0 ? d : -d);
  return [P.c[0] + rr * Math.cos(th), P.c[1] + rr * Math.sin(th)];
}
function coord(st, c, dir) { // 수 하나 또는 {ref: 축, d}
  if (typeof c === 'number') return c;
  const a = st.axes[c.ref];
  if (!a || a.dir !== dir) throw new Error(`축 ${c.ref} 없음`);
  return a.at + (c.d ?? 0);
}
export function resolve(st, sp) {
  if (Array.isArray(sp)) return sp;
  if (sp.path) return pathPoint(st.paths[sp.path], sp.s, sp.d);
  return [coord(st, sp.x, 'x'), coord(st, sp.y, 'y')];
}
function arcGeom(st, e) {
  const a = st.vdefs[e.path[0]], b = st.vdefs[e.path.at(-1)];
  if (a?.path && b?.path && a.path === b.path && a.d === b.d) { // 경로 위 벽: mid 파생(ADR-0033 결정 2)
    const P = st.paths[a.path], sweep = (P.to - P.from) * RAD, L = Math.abs(sweep) * P.r;
    const sv = (x) => (x === 'end' ? L : x === 'mid' ? L / 2 : x);
    return { type: 'arc', c: P.c, r: P.r + (sweep < 0 ? a.d : -a.d), mid: pathPoint(P, (sv(a.s) + sv(b.s)) / 2, a.d) };
  }
  if (e.mid) { // 경로 없는 곡선 벽: mid 는 인자(원본), mid_rule fixed
    const k = circle3(resolve(st, a), e.mid, resolve(st, b));
    return { type: 'arc', c: k.c, r: k.r, mid: e.mid };
  }
  return { type: 'line' };
}
// 요소 목록(#38 DSL 꼴)으로 내보낸다. 이것이 캐시다.
export function toModel(st) {
  const used = new Set(st.edges.flatMap((e) => e.path));
  const vertices = Object.fromEntries([...used].map((k) => [k, resolve(st, st.vdefs[k])]));
  return {
    tol: st.settings.tol, thickness: st.settings.thickness, level: st.settings.level,
    vertices,
    edges: st.edges.map((e) => ({ id: e.id, kind: e.kind, path: e.path, ...(e.kind === 'virtual' ? {} : { thickness: e.thickness }), geom: arcGeom(st, e) })),
    openings: st.openings.map((o) => ({ ...o })),
    spaces: st.spaces.map((s) => ({ id: s.id, ...(s.name ? { name: s.name } : {}), at: resolve(st, s.at).map(r3), ...(s.parent ? { parent: s.parent } : {}), ...(s.labels?.length ? { labels: [...s.labels] } : {}) })),
    columns: st.columns.map((c) => ({ id: c.id, at: c.at, half: c.half })),
    slabs: st.slabs.map((s) => slabRings(st, s)),
  };
}

// ---------- face (DCEL 5~7단계, 앞 카드 build 를 그대로 씀) ----------
export function faces(model) {
  const arc = model.edges.some((e) => e.geom?.type === 'arc');
  if (arc) {
    const r = buildArc({ ...model, spaces: model.spaces ?? [] });
    return r.FF.F.map((f) => ({ poly: f.outer.poly, holes: (f.holes ?? []).map((h) => h.poly ?? []).filter((h) => h.length), area: r3(f.outer.area), elems: '' }));
  }
  const r = build({ ...model, id: 'R', spaces: [] });
  const V = r.vertices;
  const pieceElem = new Map(r.edges.map((p) => [[p.a, p.b].sort().join('|'), p.elem]));
  return r.faces.filter((f) => f.outer).map((f) => {
    const ring = f.outer;
    const elems = [...new Set(ring.map((v, i) => pieceElem.get([v, ring[(i + 1) % ring.length]].sort().join('|'))))].filter(Boolean).sort().join(',');
    return { poly: ring.map((v) => V[v]), holes: f.holes.map((h) => h.map((v) => V[v])), area: f.area, elems };
  });
}
const faceOf = (F, p) => F.find((f) => inFace(p, f));
const place = (f) => refPoint(f.poly, f.holes, { m: 0.5, h: 0.1 }).at;

// 위상 따라가기(D-026 옮기기는 ID 유지, D-028 이탈하면 다시 놓고 알림): 실마다 경계 요소 묶음이 같은 face 를 따라간다
function follow(st, before, n) {
  const F = faces(toModel(st));
  for (const s of st.spaces) {
    const key = before.get(s.id);
    const f = F.find((x) => x.elems && x.elems === key) ?? faceOf(F, resolve(st, s.at));
    if (f && !inFace(resolve(st, s.at), f)) { s.at = place(f); st.alerts.push({ n, kind: '알림', what: `${s.id} 기준점 다시 놓음(D-028)` }); }
  }
}
function faceKeys(st) {
  const F = faces(toModel(st));
  return new Map(st.spaces.map((s) => [s.id, faceOf(F, resolve(st, s.at))?.elems]));
}

// ---------- 판(#53·#70 꼴 최소판): 축 사각형 + d, 기둥 단면 = joins(파생) ----------
function slabRings(st, s) {
  const [x0, x1] = s.x.map((a) => st.axes[a].at), [y0, y1] = s.y.map((a) => st.axes[a].at), e = s.h + s.d;
  const outer = [x0 - e, y0 - e, x1 + e, y1 + e];
  const joins = st.columns.map((c) => { const p = resolve(st, c.at); return { id: c.id, box: [p[0] - c.half, p[1] - c.half, p[0] + c.half, p[1] + c.half] }; });
  const touches = (j) => j[0] <= outer[0] + 1e-9 || j[1] <= outer[1] + 1e-9 || j[2] >= outer[2] - 1e-9 || j[3] >= outer[3] - 1e-9;
  return { id: s.id, outer: outer.map(r3), cuts: 0, joins: joins.length, notches: joins.filter((j) => touches(j.box)).length, holes: joins.filter((j) => !touches(j.box)).length, joinBoxes: joins.map((j) => ({ id: j.id, box: j.box.map(r3) })) };
}

// ---------- 액션 적용 ----------
const NAMING = { mode: 'side' }; // 'side' = 쪼갠 변의 왼쪽/오른쪽(위상), 'at' = 기록된 기준점(기하)
function hold(st, a, why) { st.held.push({ n: a.n, 동사: a.동사, why }); st.alerts.push({ n: a.n, kind: '보류', what: why }); }
function findEl(st, id) {
  return st.spaces.find((x) => x.id === id) ?? st.edges.find((x) => x.id === id) ?? st.openings.find((x) => x.id === id) ?? st.columns.find((x) => x.id === id);
}
function hostLen(st, o) {
  const e = st.edges.find((x) => x.id === o.host); if (!e) return 0;
  const P = e.path.map((k) => resolve(st, st.vdefs[k]));
  let s = 0; for (let i = 0; i + 1 < P.length; i++) s += len(sub(P[i + 1], P[i])); return s;
}
const VERBS = {
  설정(st, a) { st.settings = { ...st.settings, ...a.인자 }; },
  '격자 놓기'(st, a) { for (const [k, v] of Object.entries(a.인자.x ?? {})) st.axes[k] = { dir: 'x', at: v }; for (const [k, v] of Object.entries(a.인자.y ?? {})) st.axes[k] = { dir: 'y', at: v }; },
  '경로 놓기'(st, a) { st.paths[a.인자.경로] = { c: a.인자.중심, r: a.인자.반지름, from: a.인자.시작각, to: a.인자.끝각 }; },
  '벽 그리기'(st, a) { draw(st, a, 'wall'); },
  '경계 긋기'(st, a) { draw(st, a, 'virtual'); },
  뚫기(st, a) {
    const { 개구부, 숙주, from, s, 폭, 채움 } = a.인자;
    if (!st.edges.find((e) => e.id === 숙주)) return hold(st, a, `${개구부}: 숙주 ${숙주} 없음`);
    st.openings.push({ id: 개구부, host: 숙주, from, s, width: 폭, fill: 채움 ?? null });
  },
  '실 놓기'(st, a) { st.spaces.push({ id: a.인자.실, name: a.인자.이름 ?? null, at: a.인자.at, parent: null, labels: [] }); },
  정하기(st, a) {
    const el = findEl(st, a.인자.대상);
    if (!el) return hold(st, a, `${a.인자.대상} 없음(이름 지목, D-111 보류)`);
    el[a.인자.칸] = a.인자.값;
  },
  '기둥 놓기'(st, a) { st.columns.push({ id: a.인자.기둥, at: a.인자.at, half: a.인자.half }); },
  '판 놓기'(st, a) { st.slabs.push({ id: a.인자.판, x: a.인자.x, y: a.인자.y, d: a.인자.d, h: a.인자.h }); },
  '라벨 걸기'(st, a) { // "면적이 v ㎡ 이상인 실마다, 라벨 L 을 붙인다" — 거는 순간 한 번, ID 오름차순 스냅숏(D-108, D-110)
    const F = faces(toModel(st));
    const hits = [...st.spaces].sort(byId).filter((s) => (faceOf(F, resolve(st, s.at))?.area ?? 0) >= a.인자.면적이상);
    if (!hits.length) st.alerts.push({ n: a.n, kind: '알림', what: '맞는 실 0, 건너뜀(D-111)' });
    for (const s of hits) s.labels = [...new Set([...(s.labels ?? []), a.인자.라벨])];
  },
  끌기(st, a) { // 벽 끌기: 경로 꼭짓점의 자리 {ref, d} 의 d 에 Δ 를 더한다(좌표로 굳히지 않음, D-076)
    const e = st.edges.find((x) => x.id === a.인자.벽);
    if (!e) return hold(st, a, `${a.인자.벽} 없음`);
    const before = faceKeys(st), [dx, dy] = a.인자.Δ;
    for (const k of e.path) {
      const sp = st.vdefs[k];
      st.vdefs[k] = Array.isArray(sp) ? [sp[0] + dx, sp[1] + dy] : { x: typeof sp.x === 'number' ? sp.x + dx : { ...sp.x, d: r3((sp.x.d ?? 0) + dx) }, y: typeof sp.y === 'number' ? sp.y + dy : { ...sp.y, d: r3((sp.y.d ?? 0) + dy) } };
    }
    follow(st, before, a.n);
  },
  '점 옮기기'(st, a) { const sp = st.vdefs[a.인자.점]; st.vdefs[a.인자.점] = [resolve(st, sp)[0] + a.인자.Δ[0], resolve(st, sp)[1] + a.인자.Δ[1]]; },
  옮기기(st, a) {
    const t = a.인자.대상;
    if (st.axes[t]) {
      const before = faceKeys(st); st.axes[t].at = r3(st.axes[t].at + a.인자.Δ); follow(st, before, a.n);
      for (const o of st.openings) if (o.s + o.width > hostLen(st, o) + 1e-9) st.alerts.push({ n: a.n, kind: '보류', what: `${o.id} 가 숙주 밖(D-101)` });
      return;
    }
    const o = st.openings.find((x) => x.id === t);
    if (!o) return hold(st, a, `${t} 없음`);
    o.s = r3(o.s + a.인자.Δ);
  },
  지우기(st, a) {
    const id = a.인자.대상, e = st.edges.find((x) => x.id === id);
    if (!e) return hold(st, a, `${id} 없음`);
    const F0 = faces(toModel(st)), before = new Map(st.spaces.map((s) => [s.id, faceOf(F0, resolve(st, s.at))]));
    st.edges = st.edges.filter((x) => x !== e);
    const gone = st.openings.filter((o) => o.host === id).map((o) => o.id);
    st.openings = st.openings.filter((o) => o.host !== id);
    if (gone.length) st.alerts.push({ n: a.n, kind: '알림', what: `숙주와 함께 지움: ${gone.join('·')}` });
    const F = faces(toModel(st)), groups = new Map();
    for (const s of st.spaces) { const f = faceOf(F, resolve(st, s.at)); if (!groups.has(f)) groups.set(f, []); groups.get(f).push(s); }
    for (const [f, ss] of groups) if (f && ss.length > 1) { // face 합치기 = 새 ID(D-026), 부모 = 합친 실들
      const nid = a.결과?.합침?.to ?? `S${Math.max(0, ...st.spaces.map((s) => Number(s.id.replace(/\D/g, '')) || 0)) + 1}`;
      st.spaces = st.spaces.filter((s) => !ss.includes(s)).concat([{ id: nid, name: null, at: place(f), parent: ss.map((s) => s.id), labels: [] }]);
      st.alerts.push({ n: a.n, kind: '알림', what: `${ss.map((s) => s.id).join('+')} → ${nid}` });
    }
    void before;
  },
  들여오기(st, a) { // 외부 요소 목록을 그대로 받는다. 질서 참조는 없고 좌표만 있다
    const m = a.인자.요소;
    st.settings = { tol: m.tol ?? 0.001, thickness: 0.2, level: a.인자.레벨 ?? 'L1' };
    for (const [k, p] of Object.entries(m.vertices)) st.vdefs[k] = [...p];
    st.edges = m.edges.map((e) => ({ id: e.id, kind: e.kind ?? 'wall', path: [...e.path], thickness: e.thickness ?? 0.2 }));
    st.openings = clone(m.openings ?? []);
    st.spaces = (m.spaces ?? []).map((s) => ({ id: s.id, name: s.name ?? null, at: [...s.at], parent: s.parent ?? null, labels: [] }));
    st.columns = clone(m.columns ?? []);
  },
};
function draw(st, a, kind) {
  const { 벽, 점, 두께, mid } = a.인자;
  for (const [k, sp] of 점) if (sp !== null) st.vdefs[k] = sp; // null = 이미 있는 꼭짓점
  const e = { id: 벽, kind, path: 점.map(([k]) => k), thickness: kind === 'virtual' ? 0 : 두께 ?? st.settings.thickness ?? 0.2, ...(mid ? { mid } : {}) };
  st.edges.push(e);
  const cut = a.결과?.쪼갬;
  if (!cut) return;
  const parent = st.spaces.find((s) => s.id === cut.from);
  if (!parent) return hold(st, a, `쪼갤 실 ${cut.from} 없음`);
  const F = faces(toModel(st));
  const A = resolve(st, st.vdefs[e.path[0]]), B = resolve(st, st.vdefs[e.path[1]]);
  const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], d = sub(B, A), L = len(d), nL = [-d[1] / L * 0.05, d[0] / L * 0.05];
  const side = { 왼쪽: faceOf(F, [m[0] + nL[0], m[1] + nL[1]]), 오른쪽: faceOf(F, [m[0] - nL[0], m[1] - nL[1]]) };
  if (!side.왼쪽 || side.왼쪽 === side.오른쪽) { st.alerts.push({ n: a.n, kind: '알림', what: `${cut.from} 를 쪼개지 못함` }); return; }
  const kids = cut.to.map((c) => {
    const at = c.at ? resolve(st, c.at) : null;
    let f = NAMING.mode === 'side' ? side[c.side] : at ? faceOf(F, at) : side[c.side];
    let p = at;
    if (!p || !inFace(p, f)) { p = place(f); if (at) st.alerts.push({ n: a.n, kind: '알림', what: `${c.id} 기준점 다시 놓음(D-028)` }); }
    return { id: c.id, name: null, at: c.atSpec && inFace(at, f) ? c.at : p, parent: cut.from, labels: [], face: f };
  });
  if (NAMING.mode === 'at' && kids[0].face === kids[1].face) st.alerts.push({ n: a.n, kind: '오류', what: `${kids.map((k) => k.id).join('·')} 가 한 face(충돌), 다른 face 는 이름 없음` });
  st.spaces = st.spaces.filter((s) => s !== parent).concat(kids.map(({ face, ...k }) => k));
}

export function replay(log, { naming = 'side' } = {}) {
  NAMING.mode = naming;
  const st = empty();
  for (const a of log) {
    const f = VERBS[a.동사];
    if (!f) throw new Error(`모르는 동사 ${a.동사}`);
    try { f(st, a); } catch (err) { hold(st, a, err.message); }
  }
  return st;
}
export const number = (log) => log.map((a, i) => ({ n: i + 1, ...a }));

// ---------- 정규형 비교(#78 normalize + 실 기준점은 같은 face 면 동치) ----------
const srt = (xs) => [...xs].sort(byId);
export function compare(orig, rep) {
  const no = normalize(orig), nr = normalize(rep);
  const rows = [];
  const eq = (f, a, b) => rows.push({ field: f, same: J(a) === J(b) });
  const vs = (o) => Object.entries(o).sort((a, b) => a[0].localeCompare(b[0]));
  eq('꼭짓점', vs(no.vertices), vs(nr.vertices));
  eq('벽·가상 경계', srt(no.walls), srt(nr.walls));
  eq('개구부', srt(no.openings), srt(nr.openings));
  const sp = (n) => srt(n.spaces.map(({ at, ...s }) => s));
  eq('실 ID·이름', sp(no).map(({ parent, ...s }) => s), sp(nr).map(({ parent, ...s }) => s));
  eq('실 부모', sp(no).map((s) => [s.id, s.parent]), sp(nr).map((s) => [s.id, s.parent]));
  const F = faces(rep);
  const atSame = orig.spaces.every((s) => { const r = rep.spaces.find((x) => x.id === s.id); return r && faceOf(F, s.at) === faceOf(F, r.at); });
  const atExact = orig.spaces.every((s) => { const r = rep.spaces.find((x) => x.id === s.id); return r && J(s.at.map(r3)) === J(r.at.map(r3)); });
  rows.push({ field: '실 기준점', same: atSame, exact: atExact });
  eq('기둥', srt(no.columns), srt(nr.columns));
  const extra = ['tol'].filter((k) => orig[k] !== undefined && rep[k] === undefined);
  rows.push({ field: '설정(tol)', same: orig.tol === rep.tol });
  return { rows, allSame: rows.every((r) => r.same), extra };
}

// ---------- #78 다섯 장면을 액션 기록으로 ----------
const ax = (x, dx, y, dy) => ({ x: { ref: x, ...(dx ? { d: dx } : {}) }, y: { ref: y, ...(dy ? { d: dy } : {}) } });
const W = (id, a, b) => ({ 동사: '벽 그리기', 인자: { 벽: id, 점: [a, b] } });
const SET = { 동사: '설정', 인자: { tol: 0.001, thickness: 0.2, level: 'L1' } };
export const LOGS = {};
// 장면 1: #38 E3c 세 자리 (다)
LOGS.E3c = number([
  SET,
  { 동사: '격자 놓기', 인자: { x: { 1: 0, 2: 6, 3: 10 }, y: { A: 0, B: 6 } } },
  W('W1', ['1A', ax('1', 0, 'A')], ['3A', ax('3', 0, 'A')]), W('W2', ['3A', null], ['3B', ax('3', 0, 'B')]),
  W('W3', ['3B', null], ['1B', ax('1', 0, 'B')]), W('W4', ['1B', null], ['1A', null]),
  { 동사: '실 놓기', 인자: { 실: 'S0', at: [5, 3] } },
  { 동사: '뚫기', 인자: { 개구부: 'O1', 숙주: 'W1', from: '1A', s: 1, 폭: 0.9, 채움: { id: 'D1', kind: 'door' } } },
  W('W5', ['K', ax('2', 0, 'A')], ['T', ax('2', 0, 'A', 3.5)]),
  W('W8', ['P1', [1.5, 4.2]], ['P2', [3.5, 4.2]]),
  { 동사: '경계 긋기', 인자: { 벽: 'VB1', 점: [['T', null], ['M', ax('2', 0, 'B')]] }, 결과: { 쪼갬: { from: 'S0', to: [{ id: 'S1', side: '왼쪽', at: [3, 2] }, { id: 'S2', side: '오른쪽', at: [8, 2] }] } } },
  { 동사: '정하기', 인자: { 대상: 'S1', 칸: 'name', 값: '거실' } },
  { 동사: '정하기', 인자: { 대상: 'S2', 칸: 'name', 값: '주방' } },
]);
// 장면 2: #32·#38 E2(#78 판: W5 를 가운데 꼭짓점까지 적고, O3 를 반대 끝에서 잼)
function e2Log(order = null) {
  const g = { 동사: '격자 놓기', 인자: { x: { 1: 0, 2: 6, 3: 10 }, y: { A: 0, B: 5 } } };
  const walls = [
    W('W1', ['1A', ax('1', 0, 'A')], ['3A', ax('3', 0, 'A')]), W('W2', ['3A', null], ['3B', ax('3', 0, 'B')]),
    W('W3', ['3B', null], ['1B', ax('1', 0, 'B')]), W('W4', ['1B', null], ['1A', null]),
    { 동사: '벽 그리기', 인자: { 벽: 'W5', 점: [['2A', ax('2', 0, 'A')], ['J1', ax('2', 0, 'A', 1.5)], ['J2', ax('2', 0, 'A', 3.5)], ['2B', ax('2', 0, 'B')]] } },
    W('W6', ['J2', null], ['J4', ax('3', 0, 'A', 3.5)]), W('W7', ['J1', null], ['J3', ax('1', 0, 'A', 1.5)]),
  ];
  return number([
    SET, g,
    ...['1A', '3A', '3B', '1B'].map((v) => ({ 동사: '기둥 놓기', 인자: { 기둥: `C${v}`, at: v, half: 0.3 } })),
    ...(order ? order.map((i) => walls[i]) : walls),
    { 동사: '뚫기', 인자: { 개구부: 'O1', 숙주: 'W1', from: '1A', s: 1, 폭: 0.9, 채움: { id: 'D1', kind: 'door' } } },
    { 동사: '뚫기', 인자: { 개구부: 'O2', 숙주: 'W5', from: '2A', s: 2, 폭: 0.9, 채움: { id: 'D2', kind: 'door' } } },
    { 동사: '뚫기', 인자: { 개구부: 'O3', 숙주: 'W2', from: '3B', s: 1.9, 폭: 1.2, 채움: { id: 'Wi1', kind: 'window' } } },
    ...[['S1a', [3, 0.75]], ['S1b', [3, 3.25]], ['S2a', [8, 1.75]], ['S2b', [8, 4.25]]].map(([id, at]) => ({ 동사: '실 놓기', 인자: { 실: id, at } })),
  ]);
}
LOGS.E2 = e2Log();
// 장면 3: 교차 칸막이 둘(#78 장면 3) — 기록 순서만 바꾼 두 기록
function xLog(order) {
  const g = { 동사: '격자 놓기', 인자: { x: { 1: 0, 2: 6, 3: 10 }, y: { A: 0, B: 6 } } };
  const E = {
    W1: W('W1', ['1A', ax('1', 0, 'A')], ['3A', ax('3', 0, 'A')]), W2: W('W2', ['3A', null], ['3B', ax('3', 0, 'B')]),
    W3: W('W3', ['3B', null], ['1B', ax('1', 0, 'B')]), W4: W('W4', ['1B', null], ['1A', null]),
    W5: W('W5', ['K', ax('2', 0, 'A')], ['M', ax('2', 0, 'B')]),
    WA: W('WA', ['a0', ax('1', 0, 'A', 2)], ['a1', ax('3', 0, 'A', 2)]), WB: W('WB', ['b0', ax('1', 0, 'A', 4)], ['b1', ax('3', 0, 'A', 4)]),
  };
  return number([SET, g, ...order.map((k) => E[k]),
    ...[['S1', [3, 1]], ['S2', [8, 1]], ['S3', [3, 3]], ['S4', [8, 3]], ['S5', [3, 5]], ['S6', [8, 5]]].map(([id, at]) => ({ 동사: '실 놓기', 인자: { 실: id, at } }))]);
}
LOGS.X1 = xLog(['W1', 'W2', 'W3', 'W4', 'W5', 'WA', 'WB']);
LOGS.X2 = xLog(['W1', 'W2', 'W3', 'W4', 'WB', 'WA', 'W5']);
// 장면 4: #40 T2 곡선 벽 실(경로 좌표 {P1, s, d}, 원호 mid 파생). 칸막이 Wp 가 S1 을 쪼갠다
const pc = (s, d) => ({ path: 'P1', s, d });
LOGS.T2 = number([
  SET,
  { 동사: '경로 놓기', 인자: { 경로: 'P1', 중심: [0, 0], 반지름: 21, 시작각: 130, 끝각: 50 } },
  W('Wo', ['Vw_out', pc(0, 2)], ['Ve_out', pc('end', 2)]), W('Wi', ['Vw_in', pc(0, -2)], ['Ve_in', pc('end', -2)]),
  W('Ww', ['Vw_in', null], ['Vw_out', null]), W('We', ['Ve_in', null], ['Ve_out', null]),
  { 동사: '실 놓기', 인자: { 실: 'S1', at: pc('mid', 0) } },
  { 동사: '뚫기', 인자: { 개구부: 'O1', 숙주: 'Wo', from: 'Vw_out', s: 14.857, 폭: 2.4, 채움: { id: 'Wi1', kind: 'window' } } },
  { 동사: '뚫기', 인자: { 개구부: 'O2', 숙주: 'Ww', from: 'Vw_in', s: 1.55, 폭: 0.9, 채움: { id: 'D1', kind: 'door' } } },
  { 동사: '벽 그리기', 인자: { 벽: 'Wp', 점: [['Vp_in', pc(12, -2)], ['Vp_out', pc(12, 2)]] }, 결과: { 쪼갬: { from: 'S1', to: [{ id: 'S1a', side: '왼쪽', at: pc(6, 0), atSpec: true }, { id: 'S1b', side: '오른쪽', at: pc(20.66, 0), atSpec: true }] } } },
  { 동사: '정하기', 인자: { 대상: 'S1a', 칸: 'name', 값: '서쪽 실' } },
  { 동사: '정하기', 인자: { 대상: 'S1b', 칸: 'name', 값: '동쪽 실' } },
  { 동사: '뚫기', 인자: { 개구부: 'O3', 숙주: 'Wp', from: 'Vp_in', s: 1.55, 폭: 0.9, 채움: { id: 'D2', kind: 'door' } } },
]);
// 장면 5: #53 철골 라멘 한 칸의 판(관통 기둥 넷, joins 는 파생)
const f53Log = (d) => number([
  SET,
  { 동사: '격자 놓기', 인자: { x: { 1: 0, 2: 6 }, y: { A: 0, B: 6 } } },
  ...[['1', 'A'], ['2', 'A'], ['2', 'B'], ['1', 'B']].map(([x, y]) => ({ 동사: '기둥 놓기', 인자: { 기둥: `C${x}${y}`, at: ax(x, 0, y), half: 0.15 } })),
  { 동사: '판 놓기', 인자: { 판: 'SL1', x: ['1', '2'], y: ['A', 'B'], d, h: 0.15 } },
]);
LOGS.F53d0 = f53Log(0);
LOGS.F53d1 = f53Log(1.0);

// D-102 생성 꼭짓점 이름: 두 요소 ID 를 이름 순으로
function genNames(model) {
  const r = build({ ...model, id: 'X', spaces: [] });
  return Object.entries(r.vertices).filter(([k]) => /^X/.test(k)).map(([k, p]) => {
    const els = [...new Set(r.edges.filter((e) => e.a === k || e.b === k).map((e) => e.elem))].sort();
    return { build: k, d102: els.join('×'), at: p.map(r3) };
  }).sort((a, b) => a.d102.localeCompare(b.d102));
}

export function scenes() {
  const out = {};
  // 1
  {
    const orig = M38.find((m) => m.id === 'E3c'), st = replay(LOGS.E3c), rep = toModel(st);
    out.E3c = { records: LOGS.E3c.length, ...compare(orig, rep), alerts: st.alerts, model: rep };
    // 설정 기록이 없으면: tol·기본 두께를 적는 액션이 없다
    const st2 = replay(LOGS.E3c.slice(1)); const rep2 = toModel(st2);
    out.E3c.withoutSettings = { tol: rep2.tol ?? null, thickness: rep2.edges.find((e) => e.id === 'W1').thickness };
  }
  // 2
  {
    const orig = clone(M38.find((m) => m.id === 'E2'));
    orig.edges.find((e) => e.id === 'W5').path = ['2A', 'J1', 'J2', '2B'];
    const O3 = orig.openings.find((o) => o.id === 'O3'); O3.from = '3B'; O3.s = 5 - 1.9 - 1.2;
    const st = replay(LOGS.E2), rep = toModel(st);
    out.E2 = { records: LOGS.E2.length, ...compare(orig, rep), alerts: st.alerts, model: rep };
  }
  // 3
  {
    const a = toModel(replay(LOGS.X1)), b = toModel(replay(LOGS.X2));
    const c = compare(a, b), ga = genNames(a), gb = genNames(b);
    out.X = { records: LOGS.X1.length, ...c, buildNamesSame: J(ga.map((x) => x.build)) === J(gb.map((x) => x.build)), d102Same: J(ga.map((x) => [x.d102, x.at])) === J(gb.map((x) => [x.d102, x.at])), names1: ga, names2: gb, model: a };
  }
  // 4
  {
    const st = replay(LOGS.T2), rep = toModel(st);
    const c = compare(T2.E2, rep);
    // 입력 mid(경로 없는 곡선 벽): 기록이 mid 를 인자로 들고 있으면 끝 옮기기 뒤에도 원래 원이 선다(#78 장면 4 의 0.707 m 흔들림)
    const r = 23, P = (th, rr = r) => [rr * Math.cos(th * RAD), rr * Math.sin(th * RAD)];
    const A0 = P(130), B0 = P(50), midQ = P(110), B1 = P(50, 24);
    const midLog = number([SET, W('Wc', ['A0', A0], ['B0', B0]), { 동사: '점 옮기기', 인자: { 점: 'B0', Δ: sub(B1, B0) } }]);
    midLog[1].인자.mid = midQ;
    const m2 = toModel(replay(midLog)), arc = m2.edges[0].geom;
    out.T2 = { records: LOGS.T2.length, ...c, alerts: st.alerts, model: rep, origParent: T2.plan.variants[0].spaces.map((s) => [s.id, s.parent]), mid: { r: r3(arc.r), ref78: 24.604, back78: 25.311, dR: r3(Math.abs(arc.r - 24.604)) } };
  }
  // 5
  {
    const res = {};
    for (const [k, d] of [['d0', 0], ['d1', 1]]) {
      const log = k === 'd0' ? LOGS.F53d0 : LOGS.F53d1;
      const s0 = toModel(replay(log)).slabs[0];
      const moved = toModel(replay(number([...log, { 동사: '옮기기', 인자: { 대상: '2', Δ: 0.5 } }]))).slabs[0];
      // 옮긴 뒤 기둥 단면이 joins 밖으로 나온 넓이(관통 구멍이 기둥을 따라가면 0)
      const st = replay(number([...log, { 동사: '옮기기', 인자: { 대상: '2', Δ: 0.5 } }]));
      const clash = st.columns.reduce((s, c) => { const p = resolve(st, c.at), j = moved.joinBoxes.find((x) => x.id === c.id).box; const ox = Math.max(0, Math.min(p[0] + c.half, j[2]) - Math.max(p[0] - c.half, j[0])), oy = Math.max(0, Math.min(p[1] + c.half, j[3]) - Math.max(p[1] - c.half, j[1])); return s + (4 * c.half * c.half - ox * oy); }, 0);
      res[k] = { d, records: log.length, cuts: s0.cuts, joins: s0.joins, holes: s0.holes, notches: s0.notches, afterMove: { holes: moved.holes, notches: moved.notches, clash: r3(clash) + 0 } };
    }
    out.F53 = res;
  }
  return out;
}

// ---------- 직접 편집 넷 × 두 방식 ----------
// 편집 장면: 10 × 6 m 한 실 S0 을 축 2 위의 칸막이 W5 가 쪼갠다(S1 왼쪽, S2 오른쪽), W5 에 문 D1, 면적 30 ㎡ 이상인 실마다 라벨 "큰 실".
export const QLOG = number([
  SET,
  { 동사: '격자 놓기', 인자: { x: { 1: 0, 2: 6, 3: 10 }, y: { A: 0, B: 6 } } },
  W('W1', ['1A', ax('1', 0, 'A')], ['3A', ax('3', 0, 'A')]), W('W2', ['3A', null], ['3B', ax('3', 0, 'B')]),
  W('W3', ['3B', null], ['1B', ax('1', 0, 'B')]), W('W4', ['1B', null], ['1A', null]),
  { 동사: '실 놓기', 인자: { 실: 'S0', at: [5, 3] } },
  { 동사: '뚫기', 인자: { 개구부: 'O2', 숙주: 'W1', from: '1A', s: 1, 폭: 0.9, 채움: { id: 'D2', kind: 'door' } } },
  { 동사: '벽 그리기', 인자: { 벽: 'W5', 점: [['2A', ax('2', 0, 'A')], ['2B', ax('2', 0, 'B')]] }, 결과: { 쪼갬: { from: 'S0', to: [{ id: 'S1', side: '왼쪽', at: [3, 3] }, { id: 'S2', side: '오른쪽', at: [8, 3] }] } } },
  { 동사: '뚫기', 인자: { 개구부: 'O1', 숙주: 'W5', from: '2A', s: 2, 폭: 0.9, 채움: { id: 'D1', kind: 'door' } } },
  { 동사: '정하기', 인자: { 대상: 'S1', 칸: 'name', 값: '거실' } },
  { 동사: '정하기', 인자: { 대상: 'S2', 칸: 'name', 값: '침실' } },
  { 동사: '라벨 걸기', 인자: { 마다: '실', 면적이상: 30, 라벨: '큰 실' } },
]);
const iOf = (log, pred) => log.findIndex(pred);
const iW5 = iOf(QLOG, (a) => a.인자.벽 === 'W5'), iO1 = iOf(QLOG, (a) => a.인자.개구부 === 'O1'), iS2 = iOf(QLOG, (a) => a.인자.대상 === 'S2');
const FOLLOW = { 동사: '옮기기', 인자: { 대상: '2', Δ: 1.2 } };
export const EDITS = {
  끌기: {
    label: '벽 끌기 (W5 를 3.6 m 서쪽으로)',
    append: () => [...QLOG, { 동사: '끌기', 인자: { 벽: 'W5', Δ: [-3.6, 0] } }],
    edit: () => { const L = clone(QLOG); L[iW5].인자.점 = [['2A', ax('2', -3.6, 'A')], ['2B', ax('2', -3.6, 'B')]]; return L; },
    editFixed: () => { const L = clone(QLOG); L[iW5].인자.점 = [['2A', [2.4, 0]], ['2B', [2.4, 6]]]; return L; },
  },
  '문 옮기기': {
    label: '문 옮기기 (D1 을 1.5 m)',
    append: () => [...QLOG, { 동사: '옮기기', 인자: { 대상: 'O1', Δ: 1.5 } }],
    edit: () => { const L = clone(QLOG); L[iO1].인자.s = 3.5; return L; },
  },
  '이름 바꾸기': {
    label: '실 이름 바꾸기 (S2 침실 → 서재)',
    append: () => [...QLOG, { 동사: '정하기', 인자: { 대상: 'S2', 칸: 'name', 값: '서재' } }],
    edit: () => { const L = clone(QLOG); L[iS2].인자.값 = '서재'; return L; },
  },
  지우기: {
    label: '지우기 (칸막이 W5)',
    append: () => [...QLOG, { 동사: '지우기', 인자: { 대상: 'W5' }, 결과: { 합침: { to: 'S3' } } }],
    edit: () => QLOG.filter((_, i) => i !== iW5),
  },
};
export function snap(st) { // 비교용 요약: 벽 W5 의 x, 실(ID·이름·라벨·면적·기준점), 개구부, 보류
  const m = toModel(st), F = faces(m);
  const w5 = m.edges.find((e) => e.id === 'W5');
  return {
    w5x: w5 ? r3(m.vertices[w5.path[0]][0]) : null,
    spaces: srt(m.spaces).map((s) => ({ id: s.id, name: s.name ?? null, labels: s.labels ?? [], area: r3(faceOf(F, s.at)?.area ?? 0), at: s.at, parent: s.parent ?? null })),
    openings: srt(m.openings).map((o) => ({ id: o.id, host: o.host, s: o.s })),
    held: st.held.map((h) => h.n), alerts: st.alerts.map((a) => `${a.n}:${a.kind}:${a.what}`),
    unnamedFaces: F.filter((f) => !m.spaces.some((s) => inFace(s.at, f))).length,
  };
}
const key = (s) => J({ w5x: s.w5x, spaces: s.spaces.map(({ at, ...x }) => x), openings: s.openings, held: s.held });
export function editTests(naming = 'side') {
  const out = {};
  for (const [k, E] of Object.entries(EDITS)) {
    const row = { label: E.label };
    for (const v of ['append', 'edit', 'editFixed']) {
      if (!E[v]) continue;
      const L = number(E[v]().map(({ n, ...a }) => a));
      const now = snap(replay(L, { naming })), next = snap(replay(number([...L.map(({ n, ...a }) => a), FOLLOW]), { naming }));
      row[v] = { records: L.length, now, next };
    }
    row.sameNow = key(row.append.now) === key(row.edit.now);
    row.sameNext = key(row.append.next) === key(row.edit.next);
    out[k] = row;
  }
  return out;
}

// ---------- 캐시 무효화: 앞 기록 하나를 고쳤을 때 다시 계산한 것과 그대로 둔 것 ----------
// 읽는 이름 = 인자 속 문자열 값과 ref 값. 쓰는 이름 = 그 기록이 만들거나 바꾸는 요소
const words = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(words) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (k === 'ref' ? [v] : words(v))) : []);
function writes(a) {
  const g = a.인자;
  return [g.벽, g.개구부, g.실, g.기둥, g.판, g.대상, ...(g.점 ?? []).map(([k]) => k), ...words(a.결과 ?? {})].filter(Boolean);
}
function elemsOf(m) { // 요소 하나 = 비교 단위
  const F = faces(m);
  return [
    ...Object.entries(m.vertices).map(([k, p]) => [`v:${k}`, p.map(r3)]),
    ...m.edges.map((e) => [`e:${e.id}`, e.path]),
    ...m.openings.map((o) => [`o:${o.id}`, [o.host, o.from, o.s, o.width]]),
    ...m.spaces.map((s) => [`s:${s.id}`, [s.name ?? null, s.labels ?? [], s.parent ?? null, r3(faceOf(F, s.at)?.area ?? 0)]]),
    ...m.columns.map((c) => [`c:${c.id}`, c.at]),
  ];
}
function faceSet(m) { return faces(m).map((f) => J(f.poly.map((p) => p.map(r3)))); }
export function invalidation(log, k, edited, naming = 'side') {
  // k = 고친 기록의 번호(1부터). edited = 고친 기록 전체
  const A = toModel(replay(log, { naming }));
  const L2 = log.map((a) => (a.n === k ? { ...edited, n: k } : a));
  const st2 = replay(L2, { naming }), B = toModel(st2);
  const ea = new Map(elemsOf(A).map(([i, v]) => [i, J(v)])), eb = new Map(elemsOf(B).map(([i, v]) => [i, J(v)]));
  const ids = new Set([...ea.keys(), ...eb.keys()]);
  const changed = [...ids].filter((i) => ea.get(i) !== eb.get(i));
  const fa = new Set(faceSet(A)), fb = faceSet(B);
  // 이름 의존 추적: 고친 기록이 쓰는 이름에서 시작해, 그 이름을 읽는 뒤 기록과 그 기록이 쓰는 이름을 차례로 더한다. 조건구 기록(라벨 걸기)은 모든 실을 읽는다
  const prev = log.find((a) => a.n === k);
  const dirty = new Set(edited.동사 === '격자 놓기' // 격자는 값이 바뀐 축만
    ? ['x', 'y'].flatMap((d) => Object.keys(edited.인자[d] ?? {}).filter((a) => edited.인자[d][a] !== prev.인자[d]?.[a]))
    : words(edited.인자).concat(words(edited.결과 ?? {})));
  const rerun = [];
  for (const a of L2.filter((x) => x.n >= k)) {
    const reads = words(a.인자);
    const global = a.동사 === '라벨 걸기';
    if (a.n === k || global || reads.some((w) => dirty.has(w))) { rerun.push(a.n); for (const w of writes(a)) dirty.add(w); if (global) for (const s of B.spaces) dirty.add(s.id); }
  }
  return {
    records: log.length, editedAt: k,
    prefix: { kept: k - 1, replayed: log.length - k + 1 },
    byName: { rerun: rerun.length, skipped: log.length - k + 1 - rerun.length, list: rerun },
    elements: { total: ids.size, changed: changed.length, same: ids.size - changed.length, list: changed },
    faces: { total: fb.length, recomputed: fb.filter((f) => !fa.has(f)).length, same: fb.filter((f) => fa.has(f)).length },
    names: B.spaces.map((s) => [s.id, s.name ?? null]), doors: B.openings.map((o) => o.id), held: st2.held.map((h) => h.n), alerts: st2.alerts.map((a) => `${a.n}:${a.kind}:${a.what}`),
  };
}
export function cacheTests() {
  const kW5 = iW5 + 1;
  const ed = clone(QLOG[iW5]); ed.인자.점 = [['2A', ax('2', -3.6, 'A')], ['2B', ax('2', -3.6, 'B')]];
  const e2O3 = LOGS.E2.find((a) => a.인자.개구부 === 'O3'), edO3 = clone(e2O3); edO3.인자.s = 0.2;
  const e2W7 = LOGS.E2.find((a) => a.인자.벽 === 'W7'), edW7 = clone(e2W7); edW7.인자.점 = [['J1', null], ['J3', ax('1', 0, 'A', 1.5)]];
  edW7.인자.점[0] = ['J1', null];
  const e2G = LOGS.E2[1], edG = clone(e2G); edG.인자.x['2'] = 6.6;
  return {
    q_w5_side: invalidation(QLOG, kW5, ed, 'side'),
    q_w5_at: invalidation(QLOG, kW5, ed, 'at'),
    e2_axis2: invalidation(LOGS.E2, e2G.n, edG),
    e2_o3: invalidation(LOGS.E2, e2O3.n, edO3),
  };
}

// ---------- 들여오기로 시작하는 기록 ----------
export function importTest() {
  const e2 = toModel(replay(LOGS.E2));
  const src = { tol: e2.tol, vertices: e2.vertices, edges: e2.edges.map(({ geom, ...e }) => e), openings: e2.openings, spaces: e2.spaces, columns: e2.columns.map((c) => ({ ...c, at: c.at })) };
  const log = number([
    { 동사: '들여오기', 인자: { 출처: 'E2.ifc (요소 목록만)', 레벨: 'L1', 요소: src } },
    { 동사: '정하기', 인자: { 대상: 'S1a', 칸: 'name', 값: '현관' } },
    { 동사: '끌기', 인자: { 벽: 'W7', Δ: [0, 0.5] } },
    { 동사: '옮기기', 인자: { 대상: '2', Δ: 1.2 } },
  ]);
  const only = toModel(replay(log.slice(0, 1)));
  const st = replay(log), m = toModel(st);
  return {
    records: log.length,
    sameAsSource: compare(e2, only).allSame,
    rows: compare(e2, only).rows,
    after: { w7: m.edges.find((e) => e.id === 'W7').path.map((k) => m.vertices[k].map(r3)), s1a: m.spaces.find((s) => s.id === 'S1a').name, held: st.held, alerts: st.alerts.map((a) => `${a.n}:${a.kind}:${a.what}`) },
    model: m, log: log.map(({ 인자, ...a }) => ({ ...a, 인자: a.동사 === '들여오기' ? { 출처: 인자.출처, 레벨: 인자.레벨, 요소: `벽 ${src.edges.length} · 개구부 ${src.openings.length} · 실 ${src.spaces.length} · 기둥 ${src.columns.length}` } : 인자 })),
  };
}

export function determinism() {
  const a = J(toModel(replay(QLOG))), b = J(toModel(replay(QLOG)));
  return { sameTwice: a === b };
}

export function runAll() {
  return { scenes: scenes(), edits: editTests('side'), editsAt: editTests('at'), cache: cacheTests(), imp: importTest(), det: determinism() };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const R = runAll();
  const lean = JSON.parse(J(R, (k, v) => (k === 'model' ? undefined : v)));
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(lean, null, 1) + '\n');
  for (const [k, s] of Object.entries(R.scenes)) console.log(k, J(s.rows ?? s), s.alerts ? J(s.alerts) : '');
  for (const [k, e] of Object.entries(R.edits)) console.log('\n#', k, 'sameNow', e.sameNow, 'sameNext', e.sameNext, '\n A', J(e.append.now), '\n E', J(e.edit.now), '\n A+', J(e.append.next), '\n E+', J(e.edit.next), e.editFixed ? '\n F+ ' + J(e.editFixed.next) : '');
  console.log('\n# at-naming 끌기 edit', J(R.editsAt.끌기.edit.now));
  for (const [k, c] of Object.entries(R.cache)) console.log('\n# cache', k, J({ ...c }));
  console.log('\n# import', J(R.imp.rows), J(R.imp.after));
  console.log(J(R.det));
}
