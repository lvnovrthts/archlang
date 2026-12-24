#!/usr/bin/env node
// #111 IFC 내보내기 시험 v0: 액션 기록 → 요소 목록(#105 replay) → IFC 4.3(IFC4X3_ADD2) STEP 텍스트. 외부 의존성 없음(node: 내장 모듈만).
// 엔진이 아니라 이 보고서의 시험을 재현하는 최소 계산이다. 앞 카드 폴더는 고치지 않고 가져다 쓴다.
// 장면: #105 장면 1(E3c, 벽·문·실·가상 경계) + 판 하나(SL1). E3c 에는 판이 없어 기록 끝에 '판 놓기' 한 줄을 더했다.
// 실행: node export-ifc.mjs → scene-e3c.ifc
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay, toModel, faces, number, LOGS, r3 } from '../2026-12-21-action-log-contract/replay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
export const VERSION = 'archlang export-ifc v0 (#111)';

// ---------- 시험 장면 ----------
const strip = ({ n, ...a }) => a;
export const SLAB_LINE = { 동사: '판 놓기', 인자: { 판: 'SL1', x: ['1', '3'], y: ['A', 'B'], d: 0, h: 0.1 } };
export const SCENE_LOG = number([...LOGS.E3c.map(strip), SLAB_LINE]);
// 기록에 없어 내보내기가 가정하는 값(모두 이 시험의 가정, 정의서 기본값 또는 추정)
export const ASSUME = { storeyHeight: 3.0, slabThickness: 0.2, doorHeight: 2.1, sill: 0, elevation: 0 };

// ---------- STEP 값 꼴 ----------
export const DERIVED = { derived: true };
export const ref = (n) => ({ ref: n });
export const E = (v) => ({ enum: v });
export const T = (type, v) => ({ typed: type, v });
export const I = (n) => ({ int: n });
export function fmtReal(x) {
  const v = Math.round(x * 1e9) / 1e9 + 0; // -0 → 0
  if (Math.abs(v) > 0 && Math.abs(v) < 1e-4) {
    const [m, e] = v.toExponential().split('e');
    return `${m.includes('.') ? m : m + '.'}E${Number(e) < 0 ? '-' : ''}${String(Math.abs(Number(e))).padStart(2, '0')}`;
  }
  const s = String(v);
  return s.includes('.') ? s : `${s}.`;
}
// ISO 10303-21 문자열: 작은따옴표·역빗금은 두 번, ASCII 밖은 \X2\(UTF-16 16진)\X0\
export function encStr(s) {
  let out = '', buf = '';
  const flush = () => { if (buf) { out += `\\X2\\${buf}\\X0\\`; buf = ''; } };
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0x20 && c <= 0x7e) { flush(); out += s[i] === "'" ? "''" : s[i] === '\\' ? '\\\\' : s[i]; } else buf += c.toString(16).toUpperCase().padStart(4, '0');
  }
  flush();
  return `'${out}'`;
}
export function fmt(v) {
  if (v === null || v === undefined) return '$';
  if (v === DERIVED) return '*';
  if (Array.isArray(v)) return `(${v.map(fmt).join(',')})`;
  if (typeof v === 'number') return fmtReal(v);
  if (typeof v === 'string') return encStr(v);
  if (typeof v === 'boolean') return v ? '.T.' : '.F.';
  if ('ref' in v) return `#${v.ref}`;
  if ('enum' in v) return `.${v.enum}.`;
  if ('int' in v) return String(v.int);
  if ('typed' in v) return `${v.typed}(${fmt(v.v)})`;
  throw new Error(`모르는 값 ${JSON.stringify(v)}`);
}

// ---------- GlobalId: 22자, IFC base64(0-9A-Za-z_$). 같은 기록 → 같은 GUID(결정성) ----------
const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function guid(seed, key) {
  let n = BigInt(`0x${createHash('md5').update(`${seed}|${key}`).digest('hex')}`);
  let s = '';
  for (let i = 0; i < 21; i++) { s = B64[Number(n & 63n)] + s; n >>= 6n; }
  return B64[Number(n & 3n)] + s;
}

// ---------- 기록 줄 → 그 줄이 쓰는 요소 ID ----------
export function writesOf(a) {
  const x = a.인자 ?? {};
  switch (a.동사) {
    case '격자 놓기': return [...Object.keys(x.x ?? {}), ...Object.keys(x.y ?? {})].map((k) => `axis:${k}`);
    case '벽 그리기': case '경계 긋기': return [x.벽, ...(a.결과?.쪼갬 ? [a.결과.쪼갬.from, ...a.결과.쪼갬.to.map((t) => t.id)] : [])];
    case '실 놓기': return [x.실];
    case '뚫기': return [x.개구부, ...(x.채움 ? [x.채움.id] : [])];
    case '정하기': return [x.대상];
    case '판 놓기': return [x.판];
    case '기둥 놓기': return [x.기둥];
    default: return [];
  }
}
export function provenance(log) {
  const P = {};
  for (const a of log) for (const id of writesOf(a)) (P[id] ??= []).push(a.n);
  return P;
}

// ---------- 면적 도우미(축 정렬 사각형만: 이 장면의 벽은 모두 축 정렬) ----------
const shoelace = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function wallRect(A, B, t) { // 중심선 A→B, 두께 t 의 몸체(끝 늘림 없음, 접합 정리 전)
  if (A[0] !== B[0] && A[1] !== B[1]) return null;
  const h = t / 2;
  return A[1] === B[1] ? [Math.min(A[0], B[0]), A[1] - h, Math.max(A[0], B[0]), A[1] + h] : [A[0] - h, Math.min(A[1], B[1]), A[0] + h, Math.max(A[1], B[1])];
}
// face(축 윤곽)에서 사각형들을 뺀 넓이(좌표 압축)
export function areaMinus(poly, rects) {
  if (rects.some((r) => r === null)) return null;
  const xs = [...new Set([...poly.map((p) => p[0]), ...rects.flatMap((r) => [r[0], r[2]])])].sort((a, b) => a - b);
  const ys = [...new Set([...poly.map((p) => p[1]), ...rects.flatMap((r) => [r[1], r[3]])])].sort((a, b) => a - b);
  let s = 0;
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const c = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
    if (!inPoly(c, poly)) continue;
    if (rects.some((r) => c[0] > r[0] && c[0] < r[2] && c[1] > r[1] && c[1] < r[3])) continue;
    s += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
  }
  return r3(s);
}

// ---------- 장면 계산(요소 목록 = 파생값) ----------
export function sceneOf(log = SCENE_LOG) {
  const st = replay(log), model = toModel(st), F = faces(model);
  const V = model.vertices;
  const faceOfSpace = (s) => F.find((f) => inPoly(s.at, f.poly) && !f.holes.some((h) => h.length > 2 && inPoly(s.at, h)));
  const walls = model.edges.filter((e) => e.kind !== 'virtual');
  const bodies = Object.fromEntries(walls.map((e) => [e.id, wallRect(V[e.path[0]], V[e.path.at(-1)], e.thickness)]));
  const spaces = model.spaces.map((s) => {
    const f = faceOfSpace(s), bound = f.elems.split(',').filter(Boolean);
    const gross = areaMinus(f.poly, bound.filter((id) => bodies[id]).map((id) => bodies[id]));
    const net = areaMinus(f.poly, Object.values(bodies));
    return { ...s, poly: f.poly, holes: f.holes, axisArea: r3(f.area), gross, net, bound };
  });
  // 실 경계 하나(실, 요소)가 바깥(EXTERNAL)인가: 그 요소 위에 놓인 face 변의 가운데에서 바깥쪽으로 0.05 m 간 점이 어느 face 에도 없으면 바깥
  const onSeg = (p, A, B) => Math.abs((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])) < 1e-9 && Math.min(A[0], B[0]) - 1e-9 <= p[0] && p[0] <= Math.max(A[0], B[0]) + 1e-9 && Math.min(A[1], B[1]) - 1e-9 <= p[1] && p[1] <= Math.max(A[1], B[1]) + 1e-9;
  const external = {};
  for (const s of spaces) for (const id of s.bound) {
    const e = model.edges.find((x) => x.id === id), A = V[e.path[0]], B = V[e.path.at(-1)];
    const P = s.poly, k = P.findIndex((p, i) => { const q = P[(i + 1) % P.length]; return onSeg(p, A, B) && onSeg(q, A, B); });
    const p = P[k], q = P[(k + 1) % P.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const nn = [-(q[1] - p[1]) / L * 0.05, (q[0] - p[0]) / L * 0.05];
    const sides = [[m[0] + nn[0], m[1] + nn[1]], [m[0] - nn[0], m[1] - nn[1]]];
    const outer = sides.find((x) => !inPoly(x, P));
    external[`${s.id}:${id}`] = !F.some((f) => inPoly(outer, f.poly));
  }
  return { st, model, faces: F, spaces, bodies, external, vdefs: st.vdefs, axes: st.axes, slabsRaw: st.slabs };
}

// ---------- IFC 쓰기 ----------
export function exportIfc(log = SCENE_LOG, { file = 'scene-e3c.ifc', timeStamp = '2026-12-24T00:00:00', seed = 'archlang#111' } = {}) {
  const S = sceneOf(log), { model } = S, V = model.vertices, H = ASSUME.storeyHeight;
  const P = provenance(log);
  const lines = []; let n = 0;
  const add = (type, ...args) => { lines.push(`#${++n}=${type}(${args.map(fmt).join(',')});`); return ref(n); };
  const G = (key) => guid(seed, key);
  const pt = (c) => add('IFCCARTESIANPOINT', c.map((x) => x));
  const dir = (c) => add('IFCDIRECTION', c);
  // Axis 와 RefDirection 은 둘 다 있거나 둘 다 없어야 한다(규칙 AxisAndRefDirProvision, IfcOpenShell 검사로 확인)
  const pl3 = (loc, axis = null, refd = null) => add('IFCAXIS2PLACEMENT3D', pt(loc), axis || refd ? dir(axis ?? [0, 0, 1]) : null, refd ? dir(refd) : null);
  const local = (rel, loc, axis, refd) => add('IFCLOCALPLACEMENT', rel, pl3(loc, axis, refd));
  const poly2 = (P2, close = false) => add('IFCPOLYLINE', (close ? [...P2, P2[0]] : P2).map((p) => pt(p.map(r3))));
  const extrude = (profilePts, depth, pos = null, voids = []) => {
    const outer = poly2(profilePts, true);
    const prof = voids.length ? add('IFCARBITRARYPROFILEDEFWITHVOIDS', E('AREA'), null, outer, voids.map((h) => poly2(h, true))) : add('IFCARBITRARYCLOSEDPROFILEDEF', E('AREA'), null, outer);
    return add('IFCEXTRUDEDAREASOLID', prof, pos ?? pl3([0, 0, 0]), dir([0, 0, 1]), depth);
  };
  const idx = { byId: {} };
  const psets = []; // [대상 ref, 이름, [[칸, 꼴, 값]]]
  const qtos = []; // [대상 ref, 이름, [[칸, 꼴, 값]]]

  // 단위·좌표계·문맥
  const units = add('IFCUNITASSIGNMENT', [
    add('IFCSIUNIT', DERIVED, E('LENGTHUNIT'), null, E('METRE')),
    add('IFCSIUNIT', DERIVED, E('AREAUNIT'), null, E('SQUARE_METRE')),
    add('IFCSIUNIT', DERIVED, E('VOLUMEUNIT'), null, E('CUBIC_METRE')),
    add('IFCSIUNIT', DERIVED, E('PLANEANGLEUNIT'), null, E('RADIAN')),
  ]);
  const ctx = add('IFCGEOMETRICREPRESENTATIONCONTEXT', null, 'Model', I(3), 1e-5, pl3([0, 0, 0]), null);
  const sub = (id, type, view) => add('IFCGEOMETRICREPRESENTATIONSUBCONTEXT', id, type, DERIVED, DERIVED, DERIVED, DERIVED, ctx, null, E(view), null);
  const cBody = sub('Body', 'Model', 'MODEL_VIEW'), cAxis = sub('Axis', 'Model', 'GRAPH_VIEW'), cFoot = sub('FootPrint', 'Model', 'PLAN_VIEW');
  const shape = (reps) => add('IFCPRODUCTDEFINITIONSHAPE', null, null, reps);
  const rep = (c, id, type, items) => add('IFCSHAPEREPRESENTATION', c, id, type, items);

  // 공간 구조: 프로젝트 → 대지 → 건물 → 층(레벨 L1)
  const project = add('IFCPROJECT', G('project'), null, 'archlang #111 E3c', '#105 장면 1 + 판 SL1', null, null, null, [ctx], units);
  const plSite = local(null, [0, 0, 0]);
  const site = add('IFCSITE', G('site'), null, '대지', null, null, plSite, null, null, E('ELEMENT'), null, null, null, null, null);
  const plBldg = local(plSite, [0, 0, 0]);
  const bldg = add('IFCBUILDING', G('building'), null, '건물', null, null, plBldg, null, null, E('ELEMENT'), null, null, null);
  const level = model.level ?? 'L1';
  const plSto = local(plBldg, [0, 0, ASSUME.elevation]);
  const storey = add('IFCBUILDINGSTOREY', G(`storey:${level}`), null, level, null, null, plSto, null, null, E('ELEMENT'), ASSUME.elevation);
  const contained = [];

  // 격자(질서 요소): IfcGrid + IfcGridAxis. 축은 IfcRoot 가 아니라 GlobalId 가 없다
  const ax = Object.entries(S.axes);
  const xs = ax.filter(([, a]) => a.dir === 'x'), ys = ax.filter(([, a]) => a.dir === 'y');
  const xr = [Math.min(...xs.map(([, a]) => a.at)) - 1, Math.max(...xs.map(([, a]) => a.at)) + 1];
  const yr = [Math.min(...ys.map(([, a]) => a.at)) - 1, Math.max(...ys.map(([, a]) => a.at)) + 1];
  const axisCurves = [];
  const gAxis = (tag, P2) => { const c = poly2(P2); axisCurves.push(c); return add('IFCGRIDAXIS', tag, c, true); };
  const U = xs.map(([k, a]) => gAxis(k, [[a.at, yr[0]], [a.at, yr[1]]]));
  const Vx = ys.map(([k, a]) => gAxis(k, [[xr[0], a.at], [xr[1], a.at]]));
  const plGrid = local(plSto, [0, 0, 0]);
  const grid = add('IFCGRID', G('grid:G1'), null, 'G1', null, null, plGrid, shape([rep(cFoot, 'FootPrint', 'GeometricCurveSet', [add('IFCGEOMETRICCURVESET', axisCurves)])]), U, Vx, null, E('RECTANGULAR'));
  contained.push(grid); idx.byId.G1 = grid;
  const axisLines = (ids) => [...new Set(ids.flatMap((id) => P[`axis:${id}`] ?? []))];
  psets.push([grid, 'Archlang_Element', [['ArchlangId', 'IFCIDENTIFIER', 'G1'], ['CreatedBy', 'IFCINTEGER', axisLines(ax.map(([k]) => k))[0]], ['Axes', 'IFCTEXT', JSON.stringify(S.axes)]]]);

  // 벽과 가상 경계
  const wallPl = {};
  for (const e of model.edges) {
    if (e.geom?.type === 'arc' || e.path.length !== 2) throw new Error(`${e.id}: v0 은 두 점 직선 벽만 낸다`);
    const A = V[e.path[0]], B = V[e.path[1]], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L, 0];
    const pl = local(plSto, [A[0], A[1], 0], null, d);
    wallPl[e.id] = { pl, A, B, L, d, t: e.thickness ?? 0 };
    const axisRep = rep(cAxis, 'Axis', 'Curve2D', [poly2([[0, 0], [L, 0]])]);
    const ends = { [e.path[0]]: S.vdefs[e.path[0]], [e.path[1]]: S.vdefs[e.path[1]] };
    const prov = [['ArchlangId', 'IFCIDENTIFIER', e.id], ['CreatedBy', 'IFCINTEGER', P[e.id][0]], ['TouchedBy', 'IFCLABEL', P[e.id].join(',')], ['Ends', 'IFCLABEL', e.path.join('|')], ['EndsSpec', 'IFCTEXT', JSON.stringify(ends)]];
    let el;
    if (e.kind === 'virtual') {
      el = add('IFCVIRTUALELEMENT', G(`el:${e.id}`), null, e.id, '가상 경계', null, pl, shape([axisRep]), e.id, E('BOUNDARY'));
    } else {
      const t = e.thickness, body = extrude([[0, -t / 2], [L, -t / 2], [L, t / 2], [0, t / 2]], H);
      el = add('IFCWALL', G(`el:${e.id}`), null, e.id, null, null, pl, shape([axisRep, rep(cBody, 'Body', 'SweptSolid', [body])]), e.id, E('STANDARD'));
      qtos.push([el, 'Qto_WallBaseQuantities', [['Length', 'IFCQUANTITYLENGTH', r3(L)], ['Width', 'IFCQUANTITYLENGTH', t], ['Height', 'IFCQUANTITYLENGTH', H]]]);
    }
    psets.push([el, 'Archlang_Element', prov]);
    contained.push(el); idx.byId[e.id] = el;
  }

  // 개구부 + 문: 뚫기(IfcRelVoidsElement)와 채우기(IfcRelFillsElement) 두 관계
  const rels = [];
  for (const o of model.openings) {
    const w = wallPl[o.host], t = w.t;
    const x = o.from === model.edges.find((e) => e.id === o.host).path[0] ? o.s : w.L - o.s - o.width;
    const h = o.fill?.kind === 'door' ? ASSUME.doorHeight : 1.2;
    const pl = local(w.pl, [x, 0, ASSUME.sill]);
    // 개구부 몸체: 벽 면(+t/2)에서 벽 두께만큼 -y 로 돌출. 국소 z = (0,-1,0), 국소 x = (1,0,0) → 국소 y = 위
    const solid = extrude([[0, 0], [o.width, 0], [o.width, h], [0, h]], t, pl3([0, t / 2, 0], [0, -1, 0], [1, 0, 0]));
    const op = add('IFCOPENINGELEMENT', G(`el:${o.id}`), null, o.id, null, null, pl, shape([rep(cBody, 'Body', 'SweptSolid', [solid])]), o.id, E('OPENING'));
    qtos.push([op, 'Qto_OpeningElementBaseQuantities', [['Width', 'IFCQUANTITYLENGTH', o.width], ['Height', 'IFCQUANTITYLENGTH', h], ['Depth', 'IFCQUANTITYLENGTH', t]]]);
    psets.push([op, 'Archlang_Element', [['ArchlangId', 'IFCIDENTIFIER', o.id], ['CreatedBy', 'IFCINTEGER', P[o.id][0]], ['Host', 'IFCIDENTIFIER', o.host], ['SFrom', 'IFCIDENTIFIER', o.from], ['S', 'IFCLENGTHMEASURE', o.s]]]);
    idx.byId[o.id] = op;
    rels.push(['IFCRELVOIDSELEMENT', G(`voids:${o.id}`), idx.byId[o.host], op]);
    if (o.fill?.kind === 'door') {
      // 여는 쪽(+Y) = 바깥: 문 가운데에서 벽 법선 양쪽 0.3 m 의 점이 어느 face 에도 없으면 그쪽이 바깥(파생 swing 의 v0 판정)
      const mid = [w.A[0] + w.d[0] * (x + o.width / 2), w.A[1] + w.d[1] * (x + o.width / 2)], nL = [-w.d[1], w.d[0]];
      const inside = (p) => S.faces.some((f) => inPoly(p, f.poly));
      const leftOut = !inside([mid[0] + nL[0] * 0.3, mid[1] + nL[1] * 0.3]);
      const dpl = leftOut ? local(pl, [0, 0, 0]) : local(pl, [o.width, 0, 0], null, [-1, 0, 0]); // 오른쪽이 바깥이면 180° 돌려 +Y 를 오른쪽으로
      const leaf = extrude([[0, -0.025], [o.width, -0.025], [o.width, 0.025], [0, 0.025]], h);
      const door = add('IFCDOOR', G(`el:${o.fill.id}`), null, o.fill.id, null, null, dpl, shape([rep(cBody, 'Body', 'SweptSolid', [leaf])]), o.fill.id, h, o.width, E('DOOR'), E('SINGLE_SWING_LEFT'), null);
      qtos.push([door, 'Qto_DoorBaseQuantities', [['Width', 'IFCQUANTITYLENGTH', o.width], ['Height', 'IFCQUANTITYLENGTH', h]]]);
      psets.push([door, 'Archlang_Element', [['ArchlangId', 'IFCIDENTIFIER', o.fill.id], ['CreatedBy', 'IFCINTEGER', P[o.fill.id][0]], ['HostOpening', 'IFCIDENTIFIER', o.id], ['Swing', 'IFCLABEL', '바깥(파생)']]]);
      contained.push(door); idx.byId[o.fill.id] = door;
      rels.push(['IFCRELFILLSELEMENT', G(`fills:${o.id}`), op, door]);
    }
  }

  // 실: 축 윤곽(face)을 층 높이만큼 돌출. 이름은 LongName, ID 는 Name
  const spaceRefs = [];
  for (const s of S.spaces) {
    const holes = s.holes.filter((h) => h.length > 2 && shoelace(h) > 1e-9);
    const body = extrude(s.poly, H, null, holes);
    const pl = local(plSto, [0, 0, 0]);
    const sp = add('IFCSPACE', G(`el:${s.id}`), null, s.id, null, null, pl, shape([rep(cBody, 'Body', 'SweptSolid', [body])]), s.name ?? null, E('ELEMENT'), E('SPACE'), null);
    spaceRefs.push(sp); idx.byId[s.id] = sp;
    qtos.push([sp, 'Qto_SpaceBaseQuantities', [['GrossFloorArea', 'IFCQUANTITYAREA', s.gross], ['NetFloorArea', 'IFCQUANTITYAREA', s.net], ['Height', 'IFCQUANTITYLENGTH', H]]]);
    psets.push([sp, 'Archlang_Element', [['ArchlangId', 'IFCIDENTIFIER', s.id], ['CreatedBy', 'IFCINTEGER', P[s.id][0]], ['TouchedBy', 'IFCLABEL', P[s.id].join(',')], ['RefPoint', 'IFCTEXT', JSON.stringify(s.at)], ['Parents', 'IFCLABEL', [s.parent].flat().filter(Boolean).join(',')], ['Level', 'IFCIDENTIFIER', level], ['Labels', 'IFCLABEL', (s.labels ?? []).join(',')], ['AxisArea', 'IFCAREAMEASURE', s.axisArea]]]);
    for (const id of s.bound) {
      const isV = model.edges.find((e) => e.id === id)?.kind === 'virtual';
      rels.push(['IFCRELSPACEBOUNDARY', G(`sb:${s.id}:${id}`), sp, idx.byId[id], null, E(isV ? 'VIRTUAL' : 'PHYSICAL'), E(S.external[`${s.id}:${id}`] ? 'EXTERNAL' : 'INTERNAL')]);
    }
  }

  // 판: 윤곽 = 축 사각형 ± (h + d), 윗면 = 레벨
  for (const sl of model.slabs) {
    const [x0, y0, x1, y1] = sl.outer, t = ASSUME.slabThickness;
    const pl = local(plSto, [0, 0, -t]);
    const body = extrude([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], t);
    const el = add('IFCSLAB', G(`el:${sl.id}`), null, sl.id, null, null, pl, shape([rep(cBody, 'Body', 'SweptSolid', [body])]), sl.id, E('FLOOR'));
    const raw = S.slabsRaw.find((x) => x.id === sl.id);
    qtos.push([el, 'Qto_SlabBaseQuantities', [['Width', 'IFCQUANTITYLENGTH', t], ['GrossArea', 'IFCQUANTITYAREA', r3((x1 - x0) * (y1 - y0))]]]);
    psets.push([el, 'Archlang_Element', [['ArchlangId', 'IFCIDENTIFIER', sl.id], ['CreatedBy', 'IFCINTEGER', P[sl.id][0]], ['OutlineBase', 'IFCTEXT', JSON.stringify({ x: raw.x, y: raw.y, d: raw.d, h: raw.h })], ['Level', 'IFCIDENTIFIER', level]]]);
    contained.push(el); idx.byId[sl.id] = el;
  }

  // 관계
  add('IFCRELAGGREGATES', G('agg:project'), null, null, null, project, [site]);
  add('IFCRELAGGREGATES', G('agg:site'), null, null, null, site, [bldg]);
  add('IFCRELAGGREGATES', G('agg:building'), null, null, null, bldg, [storey]);
  add('IFCRELAGGREGATES', G('agg:storey'), null, null, null, storey, spaceRefs);
  add('IFCRELCONTAINEDINSPATIALSTRUCTURE', G('contain:storey'), null, null, null, contained, storey);
  for (const [type, g, a, b, ...rest] of rels) add(type, g, null, null, null, a, b, ...rest);

  // 액션 기록(원본)과 내보내기 지문: 프로젝트에 붙는 우리 속성 집합. 한 줄 = IfcText 하나(JSON)
  const logJson = JSON.stringify(log);
  const logHash = createHash('sha256').update(logJson).digest('hex');
  psets.push([project, 'Archlang_ActionLog', log.map((a) => [`L${String(a.n).padStart(4, '0')}`, 'IFCTEXT', JSON.stringify(a)])]);
  psets.push([project, 'Archlang_Export', [['Exporter', 'IFCLABEL', VERSION], ['LogLines', 'IFCINTEGER', log.length], ['LogSha256', 'IFCLABEL', logHash], ['Assumptions', 'IFCTEXT', JSON.stringify(ASSUME)]]]);

  const valueOf = (type, v) => (type === 'IFCINTEGER' ? T(type, I(v)) : T(type, v));
  for (const [obj, name, props] of psets) {
    const pv = props.filter(([, , v]) => v !== undefined && v !== null && v !== '').map(([k, type, v]) => add('IFCPROPERTYSINGLEVALUE', k, null, valueOf(type, v), null));
    const ps = add('IFCPROPERTYSET', G(`pset:${obj.ref}:${name}`), null, name, null, pv);
    add('IFCRELDEFINESBYPROPERTIES', G(`defp:${obj.ref}:${name}`), null, null, null, [obj], ps);
  }
  for (const [obj, name, qs] of qtos) {
    const qv = qs.filter(([, , v]) => v !== null).map(([k, type, v]) => add(type, k, null, null, v, null));
    const eq = add('IFCELEMENTQUANTITY', G(`qto:${obj.ref}:${name}`), null, name, null, null, qv);
    add('IFCRELDEFINESBYPROPERTIES', G(`defq:${obj.ref}:${name}`), null, null, null, [obj], eq);
  }

  const header = [
    'ISO-10303-21;',
    'HEADER;',
    `FILE_DESCRIPTION((${encStr('archlang research export v0')}),'2;1');`,
    `FILE_NAME(${encStr(file)},${encStr(timeStamp)},(''),(''),${encStr(VERSION)},'archlang','');`,
    "FILE_SCHEMA(('IFC4X3_ADD2'));",
    'ENDSEC;',
    'DATA;',
  ];
  const text = [...header, ...lines, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
  return { text, scene: S, logHash, entityCount: n };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { text, entityCount } = exportIfc();
  writeFileSync(join(DIR, 'scene-e3c.ifc'), text);
  console.log(`scene-e3c.ifc: 엔터티 ${entityCount}개, ${text.length} 바이트`);
}
