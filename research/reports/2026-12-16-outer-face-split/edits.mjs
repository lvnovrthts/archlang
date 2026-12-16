#!/usr/bin/env node
// #69 국소 편집 여섯째: 바깥 face 쪼개기(덧붙이기). 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. #47 edits.mjs 의 Local(국소 DCEL)을 고치지 않고 이어받아(subclass) Local6 을 만든다.
//      여섯째 연산 splitOuter: 변 넣기가 닫은 순환 둘 가운데 하나가 넓이 0 이하(무한 face 의 바깥 경계, 또는 유계 face 의 구멍 둘레)이면
//      넓이가 양수인 순환에만 새 face 를 주고, 넓이 0 이하 순환은 옛 face 에 남긴다. 옛 face 의 다른 구멍(다른 연결 성분)이
//      새 순환 안이면 새 face 로 옮긴다. #47 insertEdge 는 이 경우에 오류를 냈다(#54 그림 3).
//      짝(역): 떼어내기. 변 지우기가 무한 face 나 구멍 둘레에 닿으면 옛 face(바깥 쪽)를 남기고 붙은 face 를 지운다(removeEdge 를 고쳐 씀).
//      덧붙여: setKind(벽 → 가상 경계, 위상 없음), adjacency(여러 마디 경로 위 문 자리를 경로를 따라 잰다. #47 은 첫·끝 꼭짓점의 직선으로 쟀다).
//   2. 같은 연산을 DSL 원본(꼭짓점, 벽·가상 경계, 개구부, 실 ID·기준점·부모)에도 적용하고 #38 build() 로 전체를 다시 계산해
//      face(바깥 경계와 구멍), 축 면적, 인접(실 쌍, 경유 요소, 통행), 실 ID 를 맞춘다.
//   3. ID 는 제안 규칙(가)로 매기고, 비교 읽기 두 가지(D-026 글자 그대로, 붙은 실을 부모로)를 함께 적는다.
//   4. 기준점: 새 face 는 ADR-0031 결정 2 의 근사(#47 innerPoint, m 0.5). ID 를 지킨 옛 face 는 기준점이 아직 자기 face 안인지 검사한다.
// 단독 실행: node edits.mjs → results.json
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, samePolygon, OUT } from '../2026-12-11-dcel-topology/dcel.mjs';
import { Local, innerPoint, inPoly, shoelace, r3 } from '../2026-12-12-dcel-local-edits/edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = (a) => Math.hypot(a[0], a[1]);
const clone = (x) => JSON.parse(JSON.stringify(x));
const inside = (p, outer, holes = []) => inPoly(p, outer) && !holes.some((h) => inPoly(p, h));
function segDist(p, a, b) { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return len(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t])); }

// ---------- 국소 DCEL, 여섯째 연산 ----------
export class Local6 extends Local {
  // 변 넣기: #47 insertEdge 와 같은 연결 고침. 같은 순환의 두 꼭짓점을 이었을 때 두 순환의 넓이 부호로 갈래를 나눈다.
  insertEdge(u, v, elem, kind = 'wall', pv) {
    const isNew = !this.V[v];
    if (isNew) this.V[v] = pv;
    const A = this.V[u], B = this.V[v];
    const th = Math.atan2(B[1] - A[1], B[0] - A[0]);
    const pu = this.wedge(u, th), pvw = isNew ? null : this.wedge(v, th + Math.PI);
    if (!pu) throw new Error(`${elem}: ${u} 에 닿은 변이 없다(혼자 선 변은 이 스크립트 범위 밖)`);
    const f = this.H[pu].face;
    if (pvw && this.H[pvw].face !== f) throw new Error(`${elem}: 두 끝이 다른 face 에 있다(교차)`);
    const sameCycle = pvw ? this.cycle(pu).includes(pvw) : false;
    const a = this.newH({ origin: u, face: f, elem, kind });
    const b = this.newH({ origin: v, face: f, elem, kind });
    this.H[a].twin = b; this.H[b].twin = a;
    this.H[b].next = this.H[pu].next; this.H[this.H[pu].next].prev = b;
    this.H[pu].next = a; this.H[a].prev = pu;
    if (isNew) { this.H[a].next = b; this.H[b].prev = a; } else {
      this.H[a].next = this.H[pvw].next; this.H[this.H[pvw].next].prev = a;
      this.H[pvw].next = b; this.H[b].prev = pvw;
    }
    this.mark(pu, this.H[b].next, ...(pvw ? [pvw, this.H[a].next] : []));
    if (!sameCycle) { this.touch?.events.push({ type: isNew ? 'antenna' : 'connect', elem, f }); return null; }
    const ca = this.cycle(a), cb = this.cycle(b);
    const sa = shoelace(this.poly(ca)), sb = shoelace(this.poly(cb));
    if (sa > 1e-9 && sb > 1e-9) return this.splitBounded(f, ca, cb, elem);
    if (sa > 1e-9 || sb > 1e-9) return this.splitOuter(f, sa > 1e-9 ? ca : cb, sa > 1e-9 ? cb : ca, elem);
    throw new Error(`${elem}: 넓이가 양수인 순환이 없다`);
  }
  // #47 의 face 쪼개기(유계 face → 유계 face 둘). b 쪽 순환에 새 face. 구멍은 점 하나로 옮김
  splitBounded(f, ca, cb, elem) {
    const nf = `F${this.nF++}`;
    this.F[nf] = { id: nf, space: null };
    for (const i of cb) { this.H[i].face = nf; this.markFace(i); }
    const poly = this.poly(cb);
    for (const hc of this.innerCycles(f)) if (inPoly(this.V[this.H[hc[0]].origin], poly)) for (const i of hc) { this.H[i].face = nf; this.markFace(i); }
    this.markF(f, nf);
    this.touch?.events.push({ type: 'splitFace', elem, f, nf });
    return nf;
  }
  // 여섯째: 바깥 face 쪼개기. pos = 넓이 양수 순환(새 유계 face), neg = 넓이 0 이하 순환(무한 face 의 바깥 경계 또는 f 의 구멍 둘레, f 에 남음).
  // 옛 face f 의 바깥 경계는 그대로이고 f 의 구멍(또는 무한 face 가 감싼 성분) 하나가 바뀔 뿐이다.
  splitOuter(f, pos, neg, elem) {
    const nf = `F${this.nF++}`;
    this.F[nf] = { id: nf, space: null };
    for (const i of pos) { this.H[i].face = nf; this.markFace(i); }
    const poly = this.poly(pos);
    const others = this.innerCycles(f).filter((hc) => !hc.includes(neg[0]));
    const moved = [];
    for (const hc of others) if (inPoly(this.V[this.H[hc[0]].origin], poly)) { for (const i of hc) { this.H[i].face = nf; this.markFace(i); } moved.push(hc.length); }
    this.markF(f, nf);
    this.touch?.events.push({ type: 'splitOuter', elem, f, nf, read: { pos: pos.length, neg: neg.length, holesTested: others.length, holesMoved: moved.length } });
    return nf;
  }
  // 변 지우기: 두 face 가 다르면 합친다. 지우는 변이 넓이 0 이하 순환(무한 face 의 바깥 경계 또는 구멍 둘레)에 있으면
  // 그 쪽 face 를 남긴다(떼어내기). #47 removeEdge 는 늘 h 의 face 를 남겨, h 가 붙은 실 쪽이면 무한 face F0 를 지웠다.
  removeEdge(elem) {
    const hs = Object.values(this.H).filter((x) => x.elem === elem);
    const evs = [];
    for (const h0 of hs) {
      if (!this.H[h0.id]) continue;
      const h = this.H[h0.id], t = this.H[h.twin];
      const fh = h.face, ft = t.face;
      let keep = fh, gone = ft, outer = false;
      if (fh !== ft) {
        const neg = (x) => x.face === 'F0' || shoelace(this.poly(this.cycle(x.id))) <= 1e-9;
        if (neg(t) && !neg(h)) { keep = ft; gone = fh; outer = true; } else if (neg(h)) outer = true;
      }
      const tipV = h.next === t.id, tipU = t.next === h.id;
      const link = (a, b) => { this.H[a].next = b; this.H[b].prev = a; };
      if (tipV && tipU) { /* 혼자 선 변 */ } else if (tipV) link(h.prev, t.next); else if (tipU) link(t.prev, h.next);
      else { link(h.prev, t.next); link(t.prev, h.next); }
      this.mark(h.id, t.id, h.prev, h.next, t.prev, t.next);
      delete this.H[h.id]; delete this.H[t.id];
      if (fh !== ft) {
        for (const x of Object.values(this.H)) if (x.face === gone) { x.face = keep; this.markFace(x.id); }
        delete this.F[gone];
        this.markF(keep, gone);
        evs.push({ type: outer ? 'mergeOuter' : 'mergeFace', elem, keep, gone });
      } else evs.push({ type: 'removeAntenna', elem, f: fh });
    }
    for (const v of Object.keys(this.V)) if (!this.outgoing(v).length) { delete this.V[v]; evs.push({ type: 'removeVertex', v }); }
    this.touch?.events.push(...evs);
    return evs;
  }
  // 벽 ↔ 가상 경계: 위상은 그대로, 조각의 kind 만 바꾼다(프레리 '트임')
  setKind(elem, kind) {
    for (const h of Object.values(this.H)) if (h.elem === elem) { h.kind = kind; this.markFace(h.id); }
    this.touch?.events.push({ type: 'setKind', elem, kind });
  }
  // 인접: #47 과 같되 문 자리를 경로를 따라 잰다(여러 마디 경로의 문)
  adjacency(model) {
    const sp = (f) => (f === 'F0' ? OUT : this.F[f].space);
    const g = new Map();
    const doors = doorPoints(model);
    for (const h of Object.values(this.H)) {
      const t = this.H[h.twin];
      if (h.id > t.id) continue;
      let a = sp(h.face), b = sp(t.face);
      if (a === b) continue;
      if (b !== OUT && (a === OUT || a > b)) [a, b] = [b, a];
      const k = `${a}|${b}`; const e = g.get(k) || { a, b, via: new Set(), passable: false };
      e.via.add(h.elem);
      if (h.kind === 'virtual') e.passable = true;
      const A = this.V[h.origin], B = this.V[t.origin];
      for (const o of doors) if (o.host === h.elem && segDist(o.p, A, B) < 1e-6) e.passable = true;
      g.set(k, e);
    }
    return [...g.values()].map((e) => ({ ...e, via: [...e.via].sort() })).sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));
  }
}
// 문 가운데 점: 숙주 경로를 from 끝에서 s + 폭/2 만큼 따라간 자리
export function doorPoints(model) {
  return (model.openings ?? []).filter((o) => o.fill?.kind === 'door').map((o) => {
    const e = model.edges.find((x) => x.id === o.host), V = model.vertices;
    const path = o.from === e.path[0] ? e.path : [...e.path].reverse();
    let s = o.s + o.width / 2;
    for (let i = 0; i + 1 < path.length; i++) {
      const A = V[path[i]], B = V[path[i + 1]], L = len(sub(B, A));
      if (s <= L + 1e-9) return { host: o.host, p: [A[0] + ((B[0] - A[0]) * s) / L, A[1] + ((B[1] - A[1]) * s) / L] };
      s -= L;
    }
    throw new Error(`${o.id}: 경로 밖`);
  });
}

// ---------- 전체 재계산과 대조 ----------
export function fullRead(model) {
  const r = build(model), V = r.vertices;
  const faces = r.faces.filter((f) => f.outer).map((f) => ({ id: f.id, space: f.space, outer: f.outer.map((v) => V[v]), holes: f.holes.map((h) => h.map((v) => V[v])), area: f.area }));
  const adjacency = r.adjacency.map((e) => ({ a: e.a, b: e.b, via: [...new Set(e.via.filter((x) => model.edges.some((m) => m.id === x)))].sort(), passable: e.passable }));
  return { faces, adjacency, halfedges: r.halfedges.length };
}
const sameHoles = (A, B) => A.length === B.length && A.every((a) => B.some((b) => samePolygon(a, b)));
export function compare(L, F) {
  const lf = L.faces, ff = F.faces;
  const rows = lf.map((f) => {
    const g = ff.find((x) => samePolygon(x.outer, f.outer));
    return { local: f.space, full: g?.space ?? null, polygon: Boolean(g) && sameHoles(f.holes, g.holes), area: [f.area, g?.area ?? null], idSame: g?.space === f.space };
  });
  const adjKey = (e) => `${e.a}|${e.b}|${e.via.join('·')}|${e.passable}`;
  const la = L.adjacency.map(adjKey).sort(), fa = F.adjacency.map(adjKey).sort();
  const out = { faces: rows.every((r) => r.polygon) && lf.length === ff.length, areas: rows.every((r) => r.area[0] === r.area[1]), ids: rows.every((r) => r.idSame), adjacency: la.join(';') === fa.join(';'), rows };
  out.all = out.faces && out.areas && out.ids && out.adjacency;
  return out;
}

// 국소 DCEL 이 성립하는가: 무한 face F0 가 있고, 유계 face 마다 넓이 양수 순환(바깥 경계)이 하나
export function validate(L) {
  if (!L.F.F0) return '무한 face F0 가 지워짐';
  for (const f of Object.keys(L.F)) {
    if (f === 'F0') continue;
    const seen = new Set(); let pos = 0;
    for (const h of Object.values(L.H)) { if (h.face !== f || seen.has(h.id)) continue; const c = L.cycle(h.id); c.forEach((i) => seen.add(i)); if (shoelace(L.poly(c)) > 1e-9) pos++; }
    if (pos !== 1) return `${f}: 바깥 경계 순환이 ${pos}개`;
  }
  return null;
}
// ---------- 연산을 이어 돌리기: 국소 편집 + DSL 원본 + ID·계보·기준점 ----------
// 제안 규칙(가): 바깥 face 쪼개기는 새 face 하나만 새 ID. 옛 face(무한 face 또는 구멍이 바뀐 유계 face)는 ID 유지.
//   부모: 옛 face 가 실이면 그 실을 영역 부모로(D-054 의 역할), 무한 face(외부)면 부모 없음(계보 뿌리). 이름·용도는 물려받지 않는다.
//   떼어내기(역): 붙은 face 의 ID 는 끝나고, 남는 face 는 ID 유지.
// 비교 읽기 B(D-026 글자 그대로): face 가 생기면 쪼개진 둘 다 새 ID. 옛 face 가 실이면 그 실도 새 ID(외부는 ID 가 없어 그대로).
// 비교 읽기 C: 새 face 의 부모 = 덧붙인 경로의 두 끝이 닿은 실(이웃). ID 는 (가)와 같고 부모만 다르다.
export function run(name, model0, ops, { m = 0.5, h = 0.05, Local: Cls = Local6 } = {}) {
  const loc = new Cls(model0);
  let model = clone(model0);
  const num = (id) => Number(String(id).replace(/^\D+/, '')) || 0;
  const ids = { n: Math.max(0, ...model0.spaces.map((s) => num(s.id))) };
  const nextId = (p = 'S') => `${p}${++ids.n}`;
  const lineage = [];
  const literal = { map: Object.fromEntries(loc.faces().map((f) => [f.id, f.space])), n: 0 };
  const snap = (title, op, extra = {}) => {
    const L = { faces: loc.faces(), adjacency: loc.adjacency(model) };
    let F, err = null;
    try { F = fullRead(model); } catch (e) { err = e.message; F = { faces: [], adjacency: [], halfedges: 0 }; }
    return { title, op, model: clone(model), local: L, full: F, fullError: err, cmp: compare(L, F), ...extra };
  };
  const states = [snap('처음', null)];
  for (const op of ops) {
    const prev = loc.faces();
    const sp0 = clone(model.spaces);
    loc.begin();
    let error = null;
    try { op.local(loc); } catch (e) { error = e.message; }
    op.dsl?.(model);
    const t = loc.end();
    if (!error) error = validate(loc);
    if (error) {
      let F = null, fe = null;
      try { F = fullRead(model); } catch (e) { fe = e.message; }
      states.push({ title: op.title, op: op.key, error, model: clone(model), local: { faces: [], adjacency: [] }, full: F ?? { faces: [], adjacency: [] }, fullError: fe, cmp: { all: false, faces: false, areas: false, ids: false, adjacency: false, rows: [] }, events: t.events.map((e) => e.type), touched: { he: t.he.size, fc: 0, f: 0, totalHe: Object.keys(loc.H).length }, notes: [], faceRecords: Object.keys(loc.F) });
      break;
    }
    const notes = [], readB = [], readC = [];
    const fp = (fid) => loc.faces().find((f) => f.id === fid);
    for (const ev of t.events) {
      if (ev.type === 'splitFace') {
        const old = loc.F[ev.f].space;
        const kids = [ev.f, ev.nf].map((fid) => { const f = fp(fid), ip = innerPoint(f.outer, f.holes, { m, h }), id = nextId(); loc.F[fid].space = id; return { id, name: op.names?.shift(), at: ip.at.map(r3), rule: ip.rule }; });
        model.spaces = model.spaces.filter((s) => s.id !== old).concat(kids.map(({ id, name, at }) => ({ id, ...(name ? { name } : {}), at, parent: [{ id: old, role: '주' }] })));
        lineage.push({ op: op.title, from: [old], to: kids.map((k) => k.id), why: 'face 쪼개기' });
      }
      if (ev.type === 'splitOuter') {
        const old = ev.f === 'F0' ? OUT : loc.F[ev.f].space;
        const f = fp(ev.nf), ip = innerPoint(f.outer, f.holes, { m, h }), id = nextId(op.prefix);
        const nm = op.names?.shift();
        loc.F[ev.nf].space = id;
        const parent = old === OUT ? [] : [{ id: old, role: '영역', area: r3(f.area) }];
        model.spaces.push({ id, ...(nm ? { name: nm } : {}), ...(op.label ? { label: op.label } : {}), at: ip.at.map(r3), ...(parent.length ? { parent } : {}) });
        lineage.push({ op: op.title, from: parent.map((p) => p.id), to: [id], why: old === OUT ? '바깥 face 쪼개기: 외부에서 떼어냄(부모 없음)' : `바깥 face 쪼개기: ${old} 의 구멍 둘레에서 떼어냄(영역 부모)` });
        notes.push(`${id}${nm ? ' ' + nm : ''}: 새 ID, 기준점 ${ip.rule} (${ip.at.map(r3).join(', ')})`);
        readB.push(old === OUT ? `${id} (외부 그대로)` : `${id} + ${old} → 새 ID`);
        readC.push(`${id} 부모 = ${op.touches?.join('·') ?? '-'}`);
        // 옛 face 가 실이면: ID 유지, 기준점이 아직 자기 face 안인지 검사(D-028 을 구멍이 바뀐 face 로 넓힘)
        if (old !== OUT) {
          const g = fp(ev.f), s = model.spaces.find((x) => x.id === old);
          if (s && !inside(s.at, g.outer, g.holes)) {
            notes.push(`알림: ${old} 의 기준점 (${s.at.join(', ')}) 이 새 face ${id} 안으로 들어감`);
            if (op.fixRefs !== false) { const q = innerPoint(g.outer, g.holes, { m, h: op.hFix ?? 0.1 }); s.at = q.at.map(r3); notes.push(`고침: ${old} 기준점을 ${q.rule} (${s.at.join(', ')}) 로 다시 놓음`); }
          }
        }
        notes.push(`읽은 순환: 새 ${ev.read.pos}, 바깥 ${ev.read.neg}, 검사한 다른 구멍 ${ev.read.holesTested}, 옮긴 구멍 ${ev.read.holesMoved}`);
      }
      if (ev.type === 'mergeOuter') {
        const goneSp = prev.find((f) => f.id === ev.gone)?.space ?? (ev.gone === 'F0' ? OUT : null);
        const keepSp = ev.keep === 'F0' ? OUT : loc.F[ev.keep].space;
        model.spaces = model.spaces.filter((s) => s.id !== goneSp);
        lineage.push({ op: op.title, from: [goneSp], to: keepSp === OUT ? [] : [keepSp], why: '떼어내기: ID 끝남, 남는 face 는 유지' });
        notes.push(`${goneSp}: ID 끝남(${keepSp} 에 흡수)`);
        readB.push(keepSp === OUT ? `${goneSp} 끝 (외부 그대로)` : `${goneSp} + ${keepSp} → 새 ID`);
      }
      if (ev.type === 'mergeFace') {
        const a = prev.find((f) => f.id === ev.keep)?.space, b = prev.find((f) => f.id === ev.gone)?.space;
        const f = fp(ev.keep), ip = innerPoint(f.outer, f.holes, { m, h }), id = nextId();
        loc.F[ev.keep].space = id;
        model.spaces = model.spaces.filter((s) => s.id !== a && s.id !== b).concat([{ id, at: ip.at.map(r3), parent: [{ id: a, role: '영역' }, { id: b, role: '영역' }] }]);
        lineage.push({ op: op.title, from: [a, b], to: [id], why: 'face 합치기' });
      }
    }
    states.push(snap(op.title, op.key, {
      touched: { he: t.he.size, fc: [...t.fc].filter((i) => !t.he.has(i)).length, f: [...t.f].filter((x) => x !== 'F0').length, totalHe: Object.keys(loc.H).length },
      segs: [...new Set([...t.he, ...t.fc])].filter((i) => loc.H[i]).map((i) => [loc.V[loc.H[i].origin], loc.V[loc.dest(i)]]),
      events: t.events.map((e) => e.type), notes, readings: { B: readB, C: readC },
    }));
  }
  return { name, states, lineage };
}

// ---------- 장면 ----------
const wall = (id, path, kind = 'wall') => ({ id, kind, path, ...(kind === 'wall' ? { thickness: 0.2 } : {}) });
const dsl = {
  addV: (m, vs) => { for (const [k, p] of Object.entries(vs)) m.vertices[k] = p; },
  addE: (m, id, path, kind = 'wall') => m.edges.push(wall(id, path, kind)),
  kind: (m, id, kind) => { const e = m.edges.find((x) => x.id === id); e.kind = kind; if (kind === 'virtual') delete e.thickness; else e.thickness = 0.2; },
  removeE: (m, id) => { m.edges = m.edges.filter((e) => e.id !== id); const u = new Set(m.edges.flatMap((e) => e.path)); for (const k of Object.keys(m.vertices)) if (!u.has(k)) delete m.vertices[k]; },
};
// 덧붙이기 하나 = 경로(첫 끝과 끝 끝은 있는 꼭짓점, 가운데는 새 꼭짓점)를 안테나로 잇다가 마지막 변이 순환을 닫는다
const attach = (L, elem, path, V, kind = 'wall') => { for (let i = 0; i + 1 < path.length; i++) L.insertEdge(path[i], path[i + 1], elem, kind, V[path[i + 1]]); };

// 1. 프레리 덧붙이기: #54 gen.mjs prairieCoords·prairieModel 과 같은 좌표(벽난로 폭 1.2, 팔 깊이 3.6 → 3.6 격자)
export const G = [0, 3.6, 7.2, 10.8];
export const gv = (i, j) => `g${i}${j}`;
export const PV = Object.fromEntries(G.flatMap((x, i) => G.map((y, j) => [gv(i, j), [x, y]])));
export const FP = { c: [5.4, 5.4], w: 1.2 };
const cc = (i, j) => [r3((G[i] + G[i + 1]) / 2), r3((G[j] + G[j + 1]) / 2)];
export function prairieK2() {
  const V = Object.fromEntries([gv(1, 1), gv(2, 1), gv(2, 2), gv(1, 2)].map((k) => [k, PV[k]]));
  return { id: 'PRA', tol: 0.001, vertices: V, edges: [wall('L1', [gv(1, 1), gv(2, 1)]), wall('L2', [gv(2, 1), gv(2, 2)]), wall('L3', [gv(2, 2), gv(1, 2)]), wall('L4', [gv(1, 2), gv(1, 1)])], openings: [], spaces: [{ id: 'S1', name: '거실', label: '거실', at: [5.4, 4.2] }] };
}
// 팔과 모서리의 경로(#54 prairieModel 의 KS·KN·KW·KE·Q1~Q4 와 같은 경로)
export const ARMS = [
  ['KS', [gv(1, 1), gv(1, 0), gv(2, 0), gv(2, 1)], '확장 남', [1, 0]],
  ['KN', [gv(1, 2), gv(1, 3), gv(2, 3), gv(2, 2)], '확장 북', [1, 2]],
  ['KW', [gv(1, 1), gv(0, 1), gv(0, 2), gv(1, 2)], '확장 서', [0, 1]],
  ['KE', [gv(2, 1), gv(3, 1), gv(3, 2), gv(2, 2)], '확장 동', [2, 1]],
];
export const CORNERS = [
  ['Q1', [gv(1, 0), gv(0, 0), gv(0, 1)], '기능', [0, 0]],
  ['Q2', [gv(2, 0), gv(3, 0), gv(3, 1)], '기능', [2, 0]],
  ['Q3', [gv(3, 2), gv(3, 3), gv(2, 3)], '기능', [2, 2]],
  ['Q4', [gv(1, 3), gv(0, 3), gv(0, 2)], '서비스', [0, 2]],
];
const OD = { id: 'OD', host: 'KS', from: gv(1, 1), s: r3(3.6 + 1.8 - 0.6), width: 1.2, fill: { id: 'DD', kind: 'door' } };
const OS = { id: 'OS', host: 'KW', from: gv(1, 1), s: r3(3.6 + 3.6 + 0.9), width: 0.9, fill: { id: 'DS', kind: 'door' } };
const attachOp = ([elem, path, nm, cell], { label, touches } = {}) => ({
  key: elem, title: `${elem} 덧붙이기`, names: [nm], label, touches: touches ?? [path[0], path[path.length - 1]],
  local: (L) => attach(L, elem, path, PV),
  dsl: (m) => { dsl.addV(m, Object.fromEntries(path.map((k) => [k, PV[k]]))); dsl.addE(m, elem, path); },
  cell,
});
export function prairieOps() {
  const arms = ARMS.map((a) => attachOp(a, { label: '확장' }));
  const open = {
    key: 'open', title: '거실 벽 → 가상 경계(트임) + 문 OD',
    local: (L) => ['L1', 'L2', 'L3', 'L4'].forEach((e) => L.setKind(e, 'virtual')),
    dsl: (m) => { ['L1', 'L2', 'L3', 'L4'].forEach((e) => dsl.kind(m, e, 'virtual')); m.openings.push(clone(OD)); },
  };
  const corners = CORNERS.map((c) => attachOp(c, { label: c[2] }));
  const door = { key: 'OS', title: '문 OS (서 ↔ 서비스)', local: () => {}, dsl: (m) => m.openings.push(clone(OS)) };
  return [...arms, open, ...corners, door];
}
export function prairie() { return run('프레리 덧붙이기', prairieK2(), prairieOps()); }

// #47 Local 로 같은 첫 덧붙이기를 돌리면 오류(#54 그림 3 의 장면)
export function prairieWithLocal47() {
  const L = new Local(prairieK2());
  try { attach(L, 'KS', ARMS[0][1], PV); return null; } catch (e) { return e.message; }
}

// 2. 대지 안 덧붙이기: 대지 경계(가상 경계로 적음) 안에 건물 B1. 대지 나머지 face 의 기록 Y0.
//    남쪽에 방을 덧붙이면 Y0 의 구멍 둘레가 쪼개진다. Y0 기준점이 새 방 자리에 있으면 넘어간다.
export function siteModel(yAt = [15, 4]) {
  return {
    id: 'SITE', tol: 0.001,
    vertices: { p0: [0, 0], p1: [30, 0], p2: [30, 20], p3: [0, 20], b0: [10, 6], b1: [20, 6], b2: [20, 12], b3: [10, 12] },
    edges: [wall('YB', ['p0', 'p1', 'p2', 'p3', 'p0'], 'virtual'), wall('B1', ['b0', 'b1']), wall('B2', ['b1', 'b2']), wall('B3', ['b2', 'b3']), wall('B4', ['b3', 'b0'])],
    openings: [{ id: 'OB', host: 'B3', from: 'b2', s: 4.5, width: 1.0, fill: { id: 'DB', kind: 'door' } }],
    spaces: [{ id: 'S1', name: '홀', at: [15, 9] }, { id: 'Y0', name: '대지 나머지', at: yAt }],
  };
}
const SV = { k0: [12, 6], k1: [12, 2], k2: [18, 2], k3: [18, 6] };
export function siteOps(fixRefs) {
  return [{
    key: 'siteAttach', title: fixRefs ? '남쪽 방 덧붙이기 + Y0 기준점 고침' : '남쪽 방 덧붙이기(알림만)', names: ['남쪽 방'], fixRefs, touches: ['S1'],
    local: (L) => { L.splitEdge('B1', 'k0', SV.k0); L.splitEdge('B1', 'k3', SV.k3); attach(L, 'WS', ['k0', 'k1', 'k2', 'k3'], SV); },
    dsl: (m) => { dsl.addV(m, SV); dsl.addE(m, 'WS', ['k0', 'k1', 'k2', 'k3']); },
  }];
}
export function site(fixRefs) { return run(fixRefs ? '대지 덧붙이기 + 고침' : '대지 덧붙이기', siteModel(), siteOps(fixRefs)); }

// 3. 중정 닫기: ㄷ자 건물(실 셋) 안마당에 따로 선 정자 P. 남쪽 문벽 WG 로 안마당을 닫으면 새 face(중정)가 생기고
//    무한 face 에 있던 정자의 바깥 둘레가 중정 face 의 구멍으로 옮겨 간다. 다시 열기(WG 지우기)는 떼어내기.
export function courtModel() {
  return {
    id: 'COURT', tol: 0.001,
    vertices: { c0: [0, 0], c1: [4, 0], c2: [4, 8], c3: [12, 8], c4: [12, 0], c5: [16, 0], c6: [16, 12], c7: [0, 12], c8: [4, 12], c9: [12, 12], q0: [7, 2], q1: [9, 2], q2: [9, 4], q3: [7, 4] },
    edges: [
      wall('U1', ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c9', 'c8', 'c7', 'c0']),
      wall('U2', ['c2', 'c8']), wall('U3', ['c3', 'c9']),
      wall('P1', ['q0', 'q1', 'q2', 'q3', 'q0']),
    ],
    openings: [],
    spaces: [{ id: 'S1', name: '서실', at: [2, 6] }, { id: 'S2', name: '북실', at: [8, 10] }, { id: 'S3', name: '동실', at: [14, 6] }, { id: 'S4', name: '정자', at: [8, 3] }],
  };
}
export function courtOps() {
  return [
    { key: 'close', title: '문벽 WG 로 안마당 닫기', names: ['중정'], touches: ['S1', 'S3'], local: (L) => L.insertEdge('c1', 'c4', 'WG'), dsl: (m) => dsl.addE(m, 'WG', ['c1', 'c4']) },
    { key: 'reopen', title: '문벽 WG 지우기(떼어내기)', local: (L) => L.removeEdge('WG'), dsl: (m) => dsl.removeE(m, 'WG') },
  ];
}
export function court(Cls = Local6) { return run('중정 닫기', courtModel(), courtOps(), { Local: Cls }); }
// #47 removeEdge 그대로(Local6 의 다른 고침은 쓰고 지우기만 #47 것)로 다시 열면 어떻게 되나
export class Local6with47Remove extends Local6 { removeEdge(elem) { return Local.prototype.removeEdge.call(this, elem); } }

// 4. 국소성: 4 × 3 격자 실 12(#47 chainD 와 같은 평면)의 동쪽에 방 하나 덧붙이기
export function gridModel() {
  const g = { id: 'G', tol: 0.001, vertices: {}, edges: [], openings: [], spaces: [] };
  const X = [0, 5, 10, 15, 20], Y = [0, 4, 8, 12];
  X.forEach((x, i) => Y.forEach((y, j) => (g.vertices[`g${i}${j}`] = [x, y])));
  Y.forEach((y, j) => g.edges.push(wall(`H${j}`, [`g0${j}`, `g4${j}`])));
  X.forEach((x, i) => g.edges.push(wall(`U${i}`, [`g${i}0`, `g${i}3`])));
  let k = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) g.spaces.push({ id: `S${++k}`, at: [X[i] + 2.5, Y[j] + 2] });
  return g;
}
const GVx = { e0: [20, 2], e1: [24, 2], e2: [24, 6], e3: [20, 6] };
export function gridOps() {
  return [{
    key: 'gridAttach', title: '동쪽에 방 덧붙이기', names: ['덧방'], touches: ['S4', 'S8'],
    local: (L) => { L.splitEdge('U4', 'e0', GVx.e0); L.splitEdge('U4', 'e3', GVx.e3); attach(L, 'WE', ['e0', 'e1', 'e2', 'e3'], GVx); },
    dsl: (m) => { dsl.addV(m, GVx); dsl.addE(m, 'WE', ['e0', 'e1', 'e2', 'e3']); },
  }];
}
export function grid() { return run('격자 12실 덧붙이기', gridModel(), gridOps()); }

// 5. 되풀이 시험: 유계 face 쪼개기(#47 E3 의 VB1)는 Local6 에서도 #47 과 같다
export function e3Model() {
  return {
    id: 'E3', tol: 0.001, vertices: { '1A': [0, 0], '3A': [10, 0], '3B': [10, 6], '1B': [0, 6] },
    edges: [wall('W1', ['1A', '3A']), wall('W2', ['3A', '3B']), wall('W3', ['3B', '1B']), wall('W4', ['1B', '1A'])],
    openings: [{ id: 'O1', host: 'W1', from: '1A', s: 1.0, width: 0.9, fill: { id: 'D1', kind: 'door' } }], spaces: [{ id: 'S0', at: [5, 3] }],
  };
}
export function e3() {
  return run('E3 쪼개기(되풀이)', e3Model(), [{
    key: 'vb', title: '가상 경계 VB1 긋기', names: ['거실', '주방'],
    local: (L) => { L.splitEdge('W1', 'K', [6, 0]); L.splitEdge('W3', 'M', [6, 6]); L.insertEdge('K', 'M', 'VB1', 'virtual'); },
    dsl: (m) => { dsl.addV(m, { K: [6, 0], M: [6, 6] }); dsl.addE(m, 'VB1', ['K', 'M'], 'virtual'); },
  }]);
}

// #54 results.json 의 프레리 마지막 단계(K4)와 같은가: face 다각형과 실 ID, 기준점
export function compare54(final) {
  const R = JSON.parse(readFileSync(join(DIR, '../2026-12-13-lineage-translation-1/results.json'), 'utf8'));
  const k4 = R.steps.prairie.find((s) => s.key === 'K4');
  const rows = k4.faces.map((f) => { const g = final.local.faces.find((x) => samePolygon(x.outer, f.outer)); return { id54: f.id, id69: g?.space ?? null, area: [f.area, g?.area ?? null] }; });
  return { n54: k4.faces.length, n69: final.local.faces.length, sameFaces: rows.every((r) => r.id69) && k4.faces.length === final.local.faces.length, sameIds: rows.every((r) => r.id54 === r.id69), rows };
}

export function all() {
  const P = prairie(), S0 = site(false), S1 = site(true), C = court(), C47 = court(Local6with47Remove), Gd = grid(), E = e3();
  return { prairie: P, site: S0, siteFix: S1, court: C, court47: C47, grid: Gd, e3: E, local47Error: prairieWithLocal47(), vs54: compare54(P.states[P.states.length - 1]) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const A = all();
  const strip = (c) => ({ name: c.name, lineage: c.lineage, states: c.states.map((s) => ({ title: s.title, op: s.op, error: s.error, fullError: s.fullError, touched: s.touched, events: s.events, notes: s.notes, readings: s.readings, cmp: { all: s.cmp.all, faces: s.cmp.faces, areas: s.cmp.areas, ids: s.cmp.ids, adjacency: s.cmp.adjacency, rows: s.cmp.rows }, spaces: s.model.spaces, faces: s.local.faces.map((f) => ({ space: f.space, area: f.area, holes: f.holes.length })), fullFaces: s.full.faces.map((f) => ({ space: f.space, area: f.area })), localAdj: s.local.adjacency, fullAdj: s.full.adjacency })) });
  const chains = Object.fromEntries(Object.entries(A).filter(([, c]) => c?.states).map(([k, c]) => [k, strip(c)]));
  writeFileSync(join(DIR, 'results.json'), JSON.stringify({ id: 'EDITS-2026-12-16-results', updated: '2026-12-16', issue: 69, note: 'edits.mjs 가 계산한 결과. 상태마다 국소 편집(local)과 전체 재계산(full)의 대조(cmp), 고친 half-edge 수(touched), 사건(events), 알림(notes), 비교 읽기(readings), 계보(lineage). local47Error 는 #47 Local 로 같은 덧붙이기를 돌린 오류, vs54 는 #54 프레리 K4 와의 대조.', local47Error: A.local47Error, vs54: A.vs54, chains }, null, 1) + '\n');
  console.log('#47 Local:', A.local47Error);
  for (const [k, c] of Object.entries(chains)) {
    console.log(`\n# ${k} ${c.name}`);
    for (const s of c.states) console.log(`  ${s.title}: 같음 ${s.cmp.all} (face ${s.cmp.faces} 면적 ${s.cmp.areas} 인접 ${s.cmp.adjacency} ID ${s.cmp.ids})${s.error ? ' 오류 ' + s.error : ''}${s.fullError ? ' 전체오류 ' + s.fullError : ''}${s.touched ? ` | 고침 ${s.touched.he} face칸 ${s.touched.fc} / ${s.touched.totalHe}` : ''} | ${s.faces.map((f) => `${f.space} ${f.area}${f.holes ? '(구멍 ' + f.holes + ')' : ''}`).join(', ')} | 전체 ${s.fullFaces.map((f) => f.space).join(',')} ${(s.notes || []).join(' / ')}`);
    console.log('  계보', JSON.stringify(c.lineage));
  }
  console.log('vs54', JSON.stringify(A.vs54));
}
