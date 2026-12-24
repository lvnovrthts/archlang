#!/usr/bin/env node
// #111 IFC 다시 읽기와 검사. 의존성 없는 ISO 10303-21(STEP) 파서 + 우리 장면 읽기 + 원래 장면과 대조.
// 이 파서는 우리가 쓴 파일을 끝까지 읽는 검사용이다. 일반 IFC 들여오기(범위 밖)가 아니다.
// 실행: node read-ifc.mjs [파일] → 검사 결과 요약
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay, toModel, compare, r3 } from '../2026-12-21-action-log-contract/replay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));

// IFC4X3_ADD2 에서 이 파일이 쓰는 엔터티의 속성 수(상속 포함). IfcOpenShell 0.9.0 에 든 스키마에서 셌다(보고서 C 표 참조).
export const ARITY = {
  IFCARBITRARYCLOSEDPROFILEDEF: 3, IFCARBITRARYPROFILEDEFWITHVOIDS: 4, IFCAXIS2PLACEMENT3D: 3, IFCBUILDING: 12, IFCBUILDINGSTOREY: 10,
  IFCCARTESIANPOINT: 1, IFCDIRECTION: 1, IFCDOOR: 13, IFCELEMENTQUANTITY: 6, IFCEXTRUDEDAREASOLID: 4, IFCGEOMETRICCURVESET: 1,
  IFCGEOMETRICREPRESENTATIONCONTEXT: 6, IFCGEOMETRICREPRESENTATIONSUBCONTEXT: 10, IFCGRID: 11, IFCGRIDAXIS: 3, IFCLOCALPLACEMENT: 2,
  IFCOPENINGELEMENT: 9, IFCPOLYLINE: 1, IFCPRODUCTDEFINITIONSHAPE: 3, IFCPROJECT: 9, IFCPROPERTYSET: 5, IFCPROPERTYSINGLEVALUE: 4,
  IFCQUANTITYAREA: 5, IFCQUANTITYLENGTH: 5, IFCRELAGGREGATES: 6, IFCRELCONTAINEDINSPATIALSTRUCTURE: 6, IFCRELDEFINESBYPROPERTIES: 6,
  IFCRELFILLSELEMENT: 6, IFCRELSPACEBOUNDARY: 9, IFCRELVOIDSELEMENT: 6, IFCSHAPEREPRESENTATION: 4, IFCSITE: 14, IFCSIUNIT: 4,
  IFCSLAB: 9, IFCSPACE: 11, IFCUNITASSIGNMENT: 1, IFCVIRTUALELEMENT: 9, IFCWALL: 9,
};
// IfcRoot 하위형(첫 칸이 GlobalId)
const ROOTED = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|WALL|DOOR|OPENINGELEMENT|SPACE|SLAB|GRID|VIRTUALELEMENT|REL\w+|PROPERTYSET|ELEMENTQUANTITY)$/;

// ---------- 낱말 ----------
export function decodeStr(raw) { // 따옴표 안쪽(두 번 쓴 '' 는 이미 풀지 않은 상태)
  let s = raw.replace(/''/g, "'");
  s = s.replace(/\\X2\\((?:[0-9A-F]{4})+)\\X0\\/g, (_, h) => String.fromCharCode(...h.match(/.{4}/g).map((x) => parseInt(x, 16))));
  s = s.replace(/\\X\\([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  return s.replace(/\\\\/g, '\\');
}
function parseArgs(src, i0) { // src[i0] === '(' → [값 목록, 다음 위치]
  const out = []; let i = i0 + 1;
  const ws = () => { while (/\s/.test(src[i])) i++; };
  for (;;) {
    ws();
    if (src[i] === ')') return [out, i + 1];
    let v;
    const c = src[i];
    if (c === '$') { v = null; i++; }
    else if (c === '*') { v = { derived: true }; i++; }
    else if (c === '(') { [v, i] = parseArgs(src, i); }
    else if (c === "'") {
      let j = i + 1;
      for (;;) { if (j >= src.length) throw new Error(`문자열이 닫히지 않음 @${i}`); if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue; } break; } j++; }
      v = decodeStr(src.slice(i + 1, j)); i = j + 1;
    } else if (c === '#') { const m = /^#(\d+)/.exec(src.slice(i, i + 20)); v = { ref: Number(m[1]) }; i += m[0].length; }
    else if (c === '.') { const m = /^\.([A-Z0-9_]+)\./.exec(src.slice(i, i + 80)); if (!m) throw new Error(`열거값 꼴 오류 @${i}`); v = m[1] === 'T' ? true : m[1] === 'F' ? false : { enum: m[1] }; i += m[0].length; }
    else if (/[-+0-9]/.test(c)) { const m = /^[-+]?\d+(\.\d*)?(E[-+]?\d+)?/.exec(src.slice(i, i + 40)); v = Number(m[0]); i += m[0].length; }
    else if (/[A-Z]/.test(c)) { const m = /^[A-Z0-9_]+/.exec(src.slice(i, i + 80)); i += m[0].length; ws(); const [a, k] = parseArgs(src, i); v = { typed: m[0], v: a[0] }; i = k; }
    else throw new Error(`알 수 없는 글자 '${c}' @${i}`);
    out.push(v); ws();
    if (src[i] === ',') { i++; continue; }
    if (src[i] === ')') return [out, i + 1];
    throw new Error(`',' 또는 ')' 가 와야 함 @${i}`);
  }
}

// ---------- 파일 → 엔터티 표. 구문이 끝까지 읽히는지 본다 ----------
export function parseStep(text) {
  const t = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const need = (re, what) => { if (!re.test(t)) throw new Error(`${what} 없음`); };
  need(/^\s*ISO-10303-21;/, 'ISO-10303-21; 머리');
  need(/END-ISO-10303-21;\s*$/, 'END-ISO-10303-21; 꼬리');
  const h = /HEADER;([\s\S]*?)ENDSEC;/.exec(t); if (!h) throw new Error('HEADER 절 없음');
  const d = /DATA;([\s\S]*)ENDSEC;\s*END-ISO-10303-21;\s*$/.exec(t); if (!d) throw new Error('DATA 절 없음');
  const header = {};
  for (const m of h[1].matchAll(/(FILE_DESCRIPTION|FILE_NAME|FILE_SCHEMA)\s*/g)) header[m[1]] = parseArgs(h[1], m.index + m[0].length)[0];
  const body = d[1], ents = new Map(); let i = 0;
  for (;;) {
    while (i < body.length && /\s/.test(body[i])) i++;
    if (i >= body.length) break;
    const m = /^#(\d+)\s*=\s*([A-Z0-9_]+)\s*/.exec(body.slice(i, i + 120));
    if (!m) throw new Error(`엔터티 줄 꼴 오류 @DATA+${i}: ${body.slice(i, i + 40)}`);
    const id = Number(m[1]); i += m[0].length;
    const [args, k] = parseArgs(body, i); i = k;
    while (/\s/.test(body[i])) i++;
    if (body[i] !== ';') throw new Error(`#${id}: ';' 없음`);
    i++;
    if (ents.has(id)) throw new Error(`#${id} 이 두 번 나옴`);
    ents.set(id, { id, type: m[2], args });
  }
  return { header, ents };
}

const refsIn = (v) => (v && typeof v === 'object' ? ('ref' in v ? [v.ref] : Array.isArray(v) ? v.flatMap(refsIn) : 'typed' in v ? refsIn(v.v) : []) : []);
// 검사: 구문 + 참조가 모두 풀리나 + 속성 수 + GlobalId 꼴·중복 + 스키마 이름
export function checkStep(text) {
  const P = { ok: false, errors: [] };
  let parsed;
  try { parsed = parseStep(text); } catch (e) { P.errors.push(`구문: ${e.message}`); return P; }
  const { header, ents } = parsed;
  const schema = header.FILE_SCHEMA?.[0]?.[0];
  if (schema !== 'IFC4X3_ADD2') P.errors.push(`FILE_SCHEMA 가 IFC4X3_ADD2 가 아님: ${schema}`);
  const gids = new Map();
  for (const e of ents.values()) {
    for (const r of refsIn(e.args)) if (!ents.has(r)) P.errors.push(`#${e.id}: 없는 참조 #${r}`);
    if (!(e.type in ARITY)) P.errors.push(`#${e.id}: 속성 수를 모르는 엔터티 ${e.type}`);
    else if (e.args.length !== ARITY[e.type]) P.errors.push(`#${e.id} ${e.type}: 속성 ${e.args.length}개(스키마 ${ARITY[e.type]})`);
    if (ROOTED.test(e.type)) {
      const g = e.args[0];
      if (typeof g !== 'string' || !/^[0-3][0-9A-Za-z_$]{21}$/.test(g)) P.errors.push(`#${e.id}: GlobalId 꼴 오류 ${g}`);
      else if (gids.has(g)) P.errors.push(`#${e.id}: GlobalId 중복(#${gids.get(g)})`); else gids.set(g, e.id);
    }
  }
  const counts = {};
  for (const e of ents.values()) counts[e.type] = (counts[e.type] ?? 0) + 1;
  return { ...P, ok: P.errors.length === 0, schema, entities: ents.size, globalIds: gids.size, counts, parsed };
}

// ---------- 장면 읽기: 형상과 관계, 속성 집합 ----------
const shoelace = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export function readScene(parsed) {
  const { ents } = parsed;
  const g = (r) => ents.get(r.ref);
  const byType = (t) => [...ents.values()].filter((e) => e.type === t);
  const pts = (poly) => g(poly).args[0].map((r) => g(r).args[0]);
  const openRing = (P) => (P.length > 1 && P[0].join() === P.at(-1).join() ? P.slice(0, -1) : P);
  const reps = (el) => (el.args[6] ? g(el.args[6]).args[2].map(g) : []);
  const solidOf = (el) => { const r = reps(el).find((x) => x.args[1] === 'Body'); return r ? g(r.args[3][0]) : null; };
  const axisOf = (el) => { const r = reps(el).find((x) => x.args[1] === 'Axis'); return r ? pts(r.args[3][0]) : null; };
  const profile = (solid) => { const p = g(solid.args[0]); return { outer: openRing(pts(p.args[2])), voids: p.type === 'IFCARBITRARYPROFILEDEFWITHVOIDS' ? p.args[3].map((h) => openRing(pts(h))) : [] }; };
  const placeOf = (el) => { // 세계 좌표 원점(평면 xy + z), 국소 x 방향(평면)
    let o = [0, 0, 0], x = [1, 0]; let lp = el.args[5] ? g(el.args[5]) : null; const chain = [];
    while (lp) { chain.unshift(lp); lp = lp.args[0] ? g(lp.args[0]) : null; }
    for (const L of chain) {
      const a = g(L.args[1]), loc = g(a.args[0]).args[0], rd = a.args[2] ? g(a.args[2]).args[0] : [1, 0, 0];
      o = [o[0] + x[0] * loc[0] - x[1] * loc[1], o[1] + x[1] * loc[0] + x[0] * loc[1], o[2] + loc[2]];
      x = [x[0] * rd[0] - x[1] * rd[1], x[1] * rd[0] + x[0] * rd[1]];
    }
    return { o: o.map(r3), x: x.map(r3) };
  };
  // 속성 집합·수량
  const props = new Map(), qtos = new Map();
  for (const rel of byType('IFCRELDEFINESBYPROPERTIES')) {
    const def = g(rel.args[5]);
    for (const o of rel.args[4]) {
      if (def.type === 'IFCPROPERTYSET') {
        const m = props.get(o.ref) ?? {}; m[def.args[2]] = Object.fromEntries(def.args[4].map((r) => { const p = g(r); const v = p.args[2]; return [p.args[0], v?.typed === 'IFCINTEGER' ? v.v : v?.v]; }));
        props.set(o.ref, m);
      } else {
        const m = qtos.get(o.ref) ?? {}; m[def.args[2]] = Object.fromEntries(def.args[5].map((r) => { const q = g(r); return [q.args[0], q.args[3]]; }));
        qtos.set(o.ref, m);
      }
    }
  }
  const el = (e) => ({ id: e.args[2], gid: e.args[0], type: e.type, ref: e.id, archlang: props.get(e.id)?.Archlang_Element ?? null, qto: qtos.get(e.id) ?? {} });
  const walls = byType('IFCWALL').map((e) => {
    const ax = axisOf(e), sol = solidOf(e), pr = profile(sol), pl = placeOf(e);
    const ys = pr.outer.map((p) => p[1]);
    return { ...el(e), length: r3(Math.hypot(ax[1][0] - ax[0][0], ax[1][1] - ax[0][1])), thickness: r3(Math.max(...ys) - Math.min(...ys)), height: sol.args[3], start: pl.o.slice(0, 2), end: [r3(pl.o[0] + pl.x[0] * ax[1][0]), r3(pl.o[1] + pl.x[1] * ax[1][0])] };
  });
  const virtuals = byType('IFCVIRTUALELEMENT').map((e) => { const ax = axisOf(e), pl = placeOf(e); return { ...el(e), length: r3(Math.hypot(ax[1][0] - ax[0][0], ax[1][1] - ax[0][1])), start: pl.o.slice(0, 2) }; });
  const openings = byType('IFCOPENINGELEMENT').map((e) => {
    const pr = profile(solidOf(e)), xs = pr.outer.map((p) => p[0]), ys = pr.outer.map((p) => p[1]);
    return { ...el(e), width: r3(Math.max(...xs) - Math.min(...xs)), height: r3(Math.max(...ys) - Math.min(...ys)), depth: solidOf(e).args[3], along: placeOf(e) };
  });
  const doors = byType('IFCDOOR').map((e) => ({ ...el(e), width: e.args[9], height: e.args[8], operation: e.args[11]?.enum, place: placeOf(e) }));
  const spaces = byType('IFCSPACE').map((e) => { const pr = profile(solidOf(e)); return { ...el(e), longName: e.args[7], area: r3(shoelace(pr.outer) - pr.voids.reduce((s, h) => s + shoelace(h), 0)), outline: pr.outer, height: solidOf(e).args[3] }; });
  const slabs = byType('IFCSLAB').map((e) => { const pr = profile(solidOf(e)); return { ...el(e), area: r3(shoelace(pr.outer)), thickness: solidOf(e).args[3], top: r3(placeOf(e).o[2] + solidOf(e).args[3]) }; });
  const grids = byType('IFCGRID').map((e) => ({ ...el(e), u: e.args[7].map((r) => { const a = g(r); return { tag: a.args[0], at: pts(a.args[1])[0][0] }; }), v: e.args[8].map((r) => { const a = g(r); return { tag: a.args[0], at: pts(a.args[1])[0][1] }; }) }));
  const name = (r) => g(r).args[2];
  const voids = byType('IFCRELVOIDSELEMENT').map((r) => [name(r.args[4]), name(r.args[5])]);
  const fills = byType('IFCRELFILLSELEMENT').map((r) => [name(r.args[4]), name(r.args[5])]);
  const bounds = byType('IFCRELSPACEBOUNDARY').map((r) => [name(r.args[4]), name(r.args[5]), r.args[7].enum, r.args[8].enum]);
  const contained = byType('IFCRELCONTAINEDINSPATIALSTRUCTURE').flatMap((r) => r.args[4].map((x) => [name(r.args[5]), name(x)]));
  const aggregated = byType('IFCRELAGGREGATES').flatMap((r) => r.args[5].map((x) => [g(r.args[4]).type, g(x).type, name(x)]));
  const project = byType('IFCPROJECT')[0];
  const pp = props.get(project.id) ?? {};
  const log = Object.entries(pp.Archlang_ActionLog ?? {}).sort((a, b) => a[0].localeCompare(b[0])).map(([, v]) => JSON.parse(v));
  const storeys = byType('IFCBUILDINGSTOREY').map((e) => ({ name: e.args[2], elevation: e.args[9] }));
  return { walls, virtuals, openings, doors, spaces, slabs, grids, storeys, voids, fills, bounds, contained, aggregated, log, exportInfo: pp.Archlang_Export ?? null };
}

// ---------- 원래 장면과 대조 ----------
export function roundTrip(text, scene, log) {
  const chk = checkStep(text);
  const R = readScene(chk.parsed);
  const M = scene.model;
  const rows = [];
  const row = (item, orig, back, note = '') => rows.push({ item, orig, back, same: JSON.stringify(orig) === JSON.stringify(back), note });
  const walls = M.edges.filter((e) => e.kind !== 'virtual'), virt = M.edges.filter((e) => e.kind === 'virtual');
  const L = (e) => r3(Math.hypot(M.vertices[e.path[1]][0] - M.vertices[e.path[0]][0], M.vertices[e.path[1]][1] - M.vertices[e.path[0]][1]));
  row('벽 수', walls.length, R.walls.length);
  row('가상 경계 수', virt.length, R.virtuals.length);
  row('개구부 수', M.openings.length, R.openings.length);
  row('문 수', M.openings.filter((o) => o.fill?.kind === 'door').length, R.doors.length);
  row('실 수', M.spaces.length, R.spaces.length);
  row('판 수', M.slabs.length, R.slabs.length);
  row('격자 축 수', Object.keys(scene.axes).length, R.grids.reduce((s, g) => s + g.u.length + g.v.length, 0));
  row('벽 길이 합(m)', r3(walls.reduce((s, e) => s + L(e), 0)), r3(R.walls.reduce((s, w) => s + w.length, 0)), '축(중심선) 길이');
  for (const e of walls) row(`벽 ${e.id} 길이·두께`, [L(e), e.thickness], (({ length, thickness }) => [length, thickness])(R.walls.find((w) => w.id === e.id)));
  row('벽 끝 좌표(W5)', [M.vertices.K, M.vertices.T], (({ start, end }) => [start, end])(R.walls.find((w) => w.id === 'W5')));
  for (const s of scene.spaces) row(`실 ${s.id} 면적(㎡)`, s.axisArea, R.spaces.find((x) => x.id === s.id).area, 'IFC 몸체 윤곽의 넓이 = 축 면적');
  for (const s of scene.spaces) row(`실 ${s.id} 이름`, s.name, R.spaces.find((x) => x.id === s.id).longName, 'IfcSpace.LongName');
  for (const sl of M.slabs) row(`판 ${sl.id} 면적(㎡)`, r3((sl.outer[2] - sl.outer[0]) * (sl.outer[3] - sl.outer[1])), R.slabs.find((x) => x.id === sl.id).area);
  for (const o of M.openings) row(`개구부 ${o.id} 폭(m)`, o.width, R.openings.find((x) => x.id === o.id).width);
  for (const o of M.openings) if (o.fill) row(`문 ${o.fill.id} 폭(m)`, o.width, R.doors.find((x) => x.id === o.fill.id).width, 'IfcDoor.OverallWidth');
  row('뚫기·채우기 짝', M.openings.map((o) => [o.host, o.id]), R.voids);
  row('실 부모', scene.spaces.map((s) => [s.id, s.parent]), R.spaces.map((s) => [s.id, s.archlang?.Parents ?? null]), 'IFC 에 칸 없음 → Archlang_Element.Parents');
  // (가) 형상만 읽을 때: 꼭짓점의 축 참조({ref, d})는 남지 않는다
  const geomOnly = { vertexRefs: false, why: 'IFC 몸체·축 표현은 좌표만 든다. 벽 끝이 어느 축 교점인지는 Archlang_Element.EndsSpec 에만 있다' };
  // (나) 기록을 다시 펼친다: IFC 에 실린 액션 기록 → replay → 요소 목록이 원래와 같은가
  const back = toModel(replay(R.log));
  const cmp = compare(M, back);
  const exact = JSON.stringify(back) === JSON.stringify(M);
  row('액션 기록 줄 수', log.length, R.log.length, 'Archlang_ActionLog');
  row('기록을 다시 펼친 요소 목록', '원래 요소 목록', exact ? '원래 요소 목록' : '다름', '글자까지 같은가');
  return { check: { ok: chk.ok, errors: chk.errors, schema: chk.schema, entities: chk.entities, globalIds: chk.globalIds, counts: chk.counts }, read: R, rows, allSame: rows.every((r) => r.same), replay: { rows: cmp.rows, allSame: cmp.allSame, exact }, geomOnly };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2] ?? join(DIR, 'scene-e3c.ifc');
  const r = checkStep(readFileSync(file, 'utf8'));
  console.log(r.ok ? `통과: ${r.schema}, 엔터티 ${r.entities}, GlobalId ${r.globalIds}` : `실패:\n${r.errors.join('\n')}`);
  if (!r.ok) process.exitCode = 1;
}
