#!/usr/bin/env node
// #62 점 질서 정의서 v0.1: 시험 장면(직교 격자 G1 위 실 셋, 점 질서 둘)에서 점의 자리를 풀고,
// 편집(축 옮기기, 점 옮기기)에 무엇이 따라가는지, 실 기준점·축 교점과 무엇이 다른지, IFC 로 어떻게 내는지 계산한다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, y 위쪽 +. 실은 모두 축 위 직사각형(시험 단순화).
// 사용법: node research/reports/2026-12-14-point-order/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-14-point-order
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const f2 = (v) => r2(v).toFixed(2);
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const same = (p, q) => near(p[0], q[0]) && near(p[1], q[1]);
const P2 = (p) => `(${f2(p[0])}, ${f2(p[1])})`;

const checks = [];
function check(name, expected, got, pass) {
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: points.map((p) => [r2(p[0]), r2(p[1])]), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points: points.map((p) => [r2(p[0]), r2(p[1])]), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dot = (at, role, text) => ({ kind: 'dot', at: [r2(at[0]), r2(at[1])], ...(role ? { role } : {}), ...(text ? { text } : {}) });
const circ = (at, r, role) => ({ kind: 'circle', at: [r2(at[0]), r2(at[1])], r, role });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points: points.map((p) => [r2(p[0]), r2(p[1])]), role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const box = (x, y, w, h, label, role = 'mass') => poly(rect(x, y, x + w, y + h), role, label, [x + w / 2, y + h / 2]);
const shift = (s, dx, dy) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};
const rad = (deg) => (deg * Math.PI) / 180;
const rot = (v, deg) => [v[0] * Math.cos(rad(deg)) - v[1] * Math.sin(rad(deg)), v[0] * Math.sin(rad(deg)) + v[1] * Math.cos(rad(deg))];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];

// ---------- 시험 장면 ----------
// 격자 G1 (RECTANGULAR). u 축은 세로(방향 +y), v 축은 가로(방향 +x). 외곽 24 × 14.
const gridOf = (yB = 7) => ({
  id: 'G1',
  u: [{ tag: '1', x: 0 }, { tag: '2', x: 8 }, { tag: '3', x: 16 }, { tag: '4', x: 24 }],
  v: [{ tag: 'A', y: 0 }, { tag: 'B', y: yB }, { tag: 'C', y: 14 }],
});
// 교점 + 오프셋: IfcVirtualGridIntersection 규약. 양수 오프셋 = 축 접선에서 반시계 90도(왼쪽) [C6].
// u 축(방향 +y)의 왼쪽은 -x, v 축(방향 +x)의 왼쪽은 +y.
function intersection(G, u, v, off = [0, 0]) {
  const U = G.u.find((a) => a.tag === u), V = G.v.find((a) => a.tag === v);
  if (!U || !V) throw new Error(`없는 축 ${u}/${v}`);
  return [U.x - off[0], V.y + off[1]];
}
// 점 질서 레코드(원본만). 점의 자리 at 은 셋 중 하나: {point} | {grid, u, v, offset} | {path, s, d}(이 장면에는 경로가 없다)
const ORDERS0 = {
  PK: { name: 'PK', kind: '핵', points: [
    { name: 'K1', at: { point: [4, 10] }, dir: 0 },
    { name: 'K2', at: { grid: 'G1', u: '3', v: 'B', offset: [-2, 3.5] }, dir: 0 },
    { name: 'K3', at: { point: [20, 3.5] }, dir: 30 },
  ] },
  PS: { name: 'PS', kind: '중심', points: [{ name: 'C', at: { point: [4, 3.5] }, dir: 15 }] },
};
const clone = (o) => JSON.parse(JSON.stringify(o));
function resolve(at, G) {
  if (at.point) return at.point;
  if (at.grid) return intersection(G, at.u, at.v, at.offset || [0, 0]);
  throw new Error('이 장면은 point·grid 만 쓴다');
}
// 점 질서를 참조하는 실체(기둥). 다발 = 점마다 2×2(국소 방향으로 돎), 고리 = 중심에서 반지름 r 에 n 개.
const A = 0.8, RING_R = 2.2, RING_N = 6, COL = 0.4;
function columnsFrom(orders, G) {
  const cols = [];
  // 격자 교점마다 기둥(격자 통제)
  for (const U of G.u) for (const V of G.v) cols.push({ id: `c${U.tag}${V.tag}`, ref: `G1.${U.tag}/${V.tag}`, via: 'grid', at: intersection(G, U.tag, V.tag), dir: 0 });
  for (const P of orders.PK.points) {
    const c = resolve(P.at, G);
    [[-A, -A], [A, -A], [A, A], [-A, A]].forEach((v, i) => cols.push({ id: `b${P.name}${i + 1}`, ref: `PK.${P.name}`, via: 'point', local: v, at: add(c, rot(v, P.dir)), dir: P.dir }));
  }
  const C = orders.PS.points[0], cc = resolve(C.at, G);
  for (let i = 0; i < RING_N; i++) {
    const v = rot([RING_R, 0], C.dir + (360 / RING_N) * i);
    cols.push({ id: `r${i + 1}`, ref: 'PS.C', via: 'point', local: v, at: add(cc, v), dir: C.dir });
  }
  return cols;
}
// 실: 벽에서 계산되는 face(여기서는 직사각형). 기준점은 원본에 저장된 좌표(ADR-0031). 처음에는 D-027 규칙으로 놓는다.
const M = 0.5;
const roomsOf = (yB = 7) => ({ R1: [0, 0, 8, 14], R2: [8, 0, 24, yB], R3: [8, yB, 24, 14] });
const inBox = (p, b) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3];
const depth = (p, b) => Math.min(p[0] - b[0], b[2] - p[0], p[1] - b[1], b[3] - p[1]);
// 직사각형에서 D-027: 무게중심이 안이고 경계에서 m 이상이면 무게중심. 폭 < 2m 이면 가장 깊은 자리(= 무게중심).
const refRule = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const REF0 = Object.fromEntries(Object.entries(roomsOf()).map(([id, b]) => [id, refRule(b)]));
// 편집 뒤 기준점: face 를 따라온 실의 기준점이 그 face 안에 있으면 그대로, 넘어갔으면 다시 놓고 알린다(D-028 A).
function followRefs(refs, rooms) {
  const out = {}, alerts = [];
  for (const [id, p] of Object.entries(refs)) {
    const b = rooms[id];
    if (inBox(p, b) && depth(p, b) >= 0) out[id] = p;
    else { out[id] = refRule(b); alerts.push(id); }
  }
  return { refs: out, alerts };
}
const scene = (yB = 7, orders = ORDERS0, refs = REF0) => {
  const G = gridOf(yB);
  const rooms = roomsOf(yB);
  const f = followRefs(refs, rooms);
  const pts = Object.fromEntries(Object.values(orders).flatMap((o) => o.points.map((p) => [`${o.name}.${p.name}`, { ...p, order: o.name, xy: resolve(p.at, G) }])));
  return { yB, G, rooms, refs: f.refs, alerts: f.alerts, pts, cols: columnsFrom(orders, G), orders };
};
const S0 = scene();

// K1: 점 자리 풀기
check('K1 점 자리: K1·K3·C 는 좌표 그대로, K2 = G1 교점 3/B + 오프셋 (-2, 3.5)', 'K2 (18.00, 10.50)', `K2 ${P2(S0.pts['PK.K2'].xy)}`,
  same(S0.pts['PK.K2'].xy, [18, 10.5]) && same(S0.pts['PK.K1'].xy, [4, 10]) && same(S0.pts['PS.C'].xy, [4, 3.5]));

// K2: 이름 — 질서 안에서 유일, 질서 이름을 붙이면 장면 전체에서 유일
const qnames = Object.keys(S0.pts);
const localDup = Object.values(ORDERS0).some((o) => new Set(o.points.map((p) => p.name)).size !== o.points.length);
const allNames = [...qnames, ...S0.G.u.flatMap((U) => S0.G.v.map((V) => `G1.${U.tag}/${V.tag}`)), ...Object.keys(S0.rooms)];
check('K2 이름: 질서 안 중복 0, 한정 이름(질서.점) 전체 중복 0', '0 / 0', `${localDup ? 1 : 0} / ${allNames.length - new Set(allNames).size}`, !localDup && allNames.length === new Set(allNames).size);

// K3: 통제 팬아웃 — 점마다 그 점을 자리로 가리키는 실체 수
const fan = (ref) => S0.cols.filter((c) => c.ref === ref).length;
const fanRef = Object.keys(S0.refs).map(() => 0); // 실 기준점을 자리로 가리키는 실체는 없다(이름 닻)
check('K3 가리키는 실체 수: 교점 3/B 1, PK.K2 4, PS.C 6, 실 기준점 0', '1 / 4 / 6 / 0', `${fan('G1.3/B')} / ${fan('PK.K2')} / ${fan('PS.C')} / ${Math.max(...fanRef)}`,
  fan('G1.3/B') === 1 && fan('PK.K2') === 4 && fan('PS.C') === 6 && Math.max(...fanRef) === 0);

// K4~K5: 편집 1 — 축 B 를 y 7 → 8
const S1 = scene(8);
const moved = (a, b) => a.cols.filter((c) => { const d = b.cols.find((x) => x.id === c.id); return !same(c.at, d.at); }).map((c) => c.id);
const mv1 = moved(S0, S1);
const ptsMoved1 = qnames.filter((q) => !same(S0.pts[q].xy, S1.pts[q].xy));
check('K4 축 B 7 → 8: 움직인 점 PK.K2 하나, 움직인 기둥 8(교점 기둥 4 + K2 다발 4)', 'PK.K2 / 8', `${ptsMoved1.join(' ')} / ${mv1.length}`,
  ptsMoved1.join() === 'PK.K2' && mv1.length === 8 && mv1.filter((id) => id.startsWith('bK2')).length === 4);
const ref1Moved = Object.keys(REF0).filter((id) => !same(REF0[id], S1.refs[id]));
check('K5 축 B 7 → 8: R2·R3 face 가 바뀌어도 기준점은 저장 좌표 그대로(이탈 0, 다시 놓기 0)', '0 / 0', `${S1.alerts.length} / ${ref1Moved.length}`,
  S1.alerts.length === 0 && ref1Moved.length === 0 && same(S1.refs.R3, [16, 10.5]));

// K6: 편집 2 — 점 K1 을 (4, 10) → (5, 11)
const ORD2 = clone(ORDERS0); ORD2.PK.points[0].at = { point: [5, 11] };
const S2 = scene(7, ORD2);
const mv2 = moved(S0, S2);
check('K6 점 K1 옮기기: 움직인 기둥 4(K1 다발만), 실 face·기준점 변화 0', '4 / 0', `${mv2.length} / ${Object.keys(REF0).filter((id) => !same(REF0[id], S2.refs[id])).length}`,
  mv2.length === 4 && mv2.every((id) => id.startsWith('bK1')) && S2.alerts.length === 0);

// K7: 편집 3 — 축 B 를 y 12.5 로 크게 옮기면: 실 기준점은 이탈해 다시 놓이고, 점 질서 점은 건물 밖으로 나가도 다시 놓이지 않는다
const S3 = scene(12.5);
const outline = [0, 0, 24, 14];
const k2out = !inBox(S3.pts['PK.K2'].xy, outline);
check('K7 축 B 7 → 12.5: R3 기준점 이탈 → 다시 놓음(알림 1), PK.K2 는 (18, 16) 외곽 밖이어도 그대로(경고만)', 'R3 (16.00, 13.25) / K2 밖',
  `${S3.alerts.join(' ')} ${P2(S3.refs.R3)} / K2 ${k2out ? '밖' : '안'} ${P2(S3.pts['PK.K2'].xy)}`,
  S3.alerts.join() === 'R3' && same(S3.refs.R3, [16, 13.25]) && k2out && same(S3.pts['PK.K2'].xy, [18, 16]));

// K8~K9: IFC 내보내기 A — 점마다 IfcAnnotation(점 하나), 기둥 배치는 점의 at 에 따라
function exportA(S) {
  const ann = Object.entries(S.pts).map(([q, p]) => ({ entity: 'IfcAnnotation', Name: q, PredefinedType: 'USERDEFINED', ObjectType: 'POINTORDER',
    Representation: { RepresentationIdentifier: 'Annotation', RepresentationType: 'Point', Items: [{ IfcCartesianPoint: p.xy.map(r2) }] }, ObjectPlacement: 'IfcLocalPlacement(층)' }));
  const nests = Object.values(S.orders).map((o) => ({ rel: 'IfcRelNests', RelatingObject: `IfcAnnotation ${o.name}`, RelatedObjects: o.points.map((p) => `${o.name}.${p.name}`) }));
  const place = S.cols.map((c) => {
    const p = c.via === 'point' ? S.pts[c.ref] : null;
    const onGrid = c.via === 'grid' || (p && p.at.grid);
    if (onGrid) {
      const base = c.via === 'grid' ? { u: c.ref.split('.')[1].split('/')[0], v: c.ref.split('/')[1] } : { u: p.at.u, v: p.at.v };
      const X = intersection(S.G, base.u, base.v);
      const off = [X[0] - c.at[0], c.at[1] - X[1]]; // u 축 왼쪽 = -x, v 축 왼쪽 = +y
      return { id: c.id, entity: 'IfcGridPlacement', PlacementLocation: { IntersectingAxes: [base.u, base.v], OffsetDistances: off.map(r2) },
        PlacementRefDirection: c.dir ? { IfcDirection: [r2(Math.cos(rad(c.dir))), r2(Math.sin(rad(c.dir)))] } : null, keeps: true, back: intersection(S.G, base.u, base.v, off) };
    }
    return { id: c.id, entity: 'IfcLocalPlacement', RelativePlacement: c.at.map(r2), keeps: false, back: c.at };
  });
  return { ann, nests, place };
}
const EA = exportA(S0);
const pointCols = S0.cols.filter((c) => c.via === 'point');
const keptA = EA.place.filter((p) => p.keeps && p.id[0] !== 'c').length;
check('K8 내보내기 A: IfcAnnotation 4, IfcRelNests 2, 기둥 배치 IfcGridPlacement 16 · IfcLocalPlacement 14', '4 / 2 / 16 / 14',
  `${EA.ann.length} / ${EA.nests.length} / ${EA.place.filter((p) => p.entity === 'IfcGridPlacement').length} / ${EA.place.filter((p) => p.entity === 'IfcLocalPlacement').length}`,
  EA.ann.length === 4 && EA.nests.length === 2 && EA.place.filter((p) => p.entity === 'IfcGridPlacement').length === 16);
const backOk = EA.place.every((p) => same(p.back, S0.cols.find((c) => c.id === p.id).at));
check('K9 내보내기 A: 모든 기둥 위치 되읽기 일치, 점 질서 기둥 중 의존이 남는 것 4/18(K2 다발)', '일치 / 4/18', `${backOk ? '일치' : '불일치'} / ${keptA}/${pointCols.length}`,
  backOk && keptA === 4 && pointCols.length === 18);

// K10~K11: IFC 내보내기 B — 자유 점마다 짧은 십자 축 한 쌍을 가진 보조 격자(IRREGULAR)
const segX = (a, b) => {
  // 축에 나란한 두 선분(세로 a, 가로 b)의 교점
  const [vx, vy0, vy1] = a, [hy, hx0, hx1] = b;
  return vx >= hx0 - 1e-9 && vx <= hx1 + 1e-9 && hy >= vy0 - 1e-9 && hy <= vy1 + 1e-9 ? [vx, hy] : null;
};
function crossGrid(points, h) {
  const U = points.map((p) => [p[0], p[1] - h, p[1] + h]);
  const V = points.map((p) => [p[1], p[0] - h, p[0] + h]);
  const hits = [];
  U.forEach((u, i) => V.forEach((v, j) => { const x = segX(u, v); if (x) hits.push({ i, j, at: x, intended: i === j }); }));
  return { U, V, hits };
}
const cheb = (ps) => Math.min(...ps.flatMap((p, i) => ps.slice(i + 1).map((q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])))));
const freePts = Object.values(S0.pts).filter((p) => p.at.point).map((p) => p.xy);
const H = 0.5;
const CG = crossGrid(freePts, H);
const chebMin = cheb(freePts);
check('K10 내보내기 B(h 0.5): 자유 점 3 → 축 6, 교점 3, 의도 밖 교점 0. 안전 조건 h < 최소 체비쇼프 거리', `3 / 0, h < ${f2(chebMin)}`,
  `${CG.hits.length} / ${CG.hits.filter((x) => !x.intended).length}, h < ${f2(chebMin)}`,
  CG.U.length === 3 && CG.hits.length === 3 && CG.hits.every((x) => x.intended) && H < chebMin);
const BAD = [[0.3, 0.3], [0.7, 0.6]];
const CGbad = crossGrid(BAD, H);
check('K11 내보내기 B 실패: 두 점이 (0.4, 0.3) 떨어지면 h 0.5 에서 의도 밖 교점 2 → h < 0.40 이어야 함', '4 / 2, h < 0.40',
  `${CGbad.hits.length} / ${CGbad.hits.filter((x) => !x.intended).length}, h < ${f2(cheb(BAD))}`,
  CGbad.hits.length === 4 && CGbad.hits.filter((x) => !x.intended).length === 2 && near(cheb(BAD), 0.4));

// K12: 고리 기둥이 중심 하나를 따라간다(점 질서 '중심 하나')
const ORD3 = clone(ORDERS0); ORD3.PS.points[0].at = { point: [4.5, 3] }; ORD3.PS.points[0].dir = 45;
const S4 = scene(7, ORD3);
const mv4 = moved(S0, S4);
const ringR = S4.cols.filter((c) => c.ref === 'PS.C').map((c) => Math.hypot(c.at[0] - 4.5, c.at[1] - 3));
check('K12 중심 C 를 (4.5, 3) 으로 옮기고 15° → 45° 로 돌리면 고리 기둥 6 이 따라가고 반지름 2.20 유지', '6 / 2.20', `${mv4.length} / ${f2(Math.min(...ringR))}~${f2(Math.max(...ringR))}`,
  mv4.length === 6 && ringR.every((r) => near(r, RING_R)));

// =====================================================================
// 도판
// =====================================================================
const T = 0.2;
const colSq = (c, role = 'cut') => {
  const h = COL / 2;
  return poly([[-h, -h], [h, -h], [h, h], [-h, h]].map((v) => add(c.at, rot(v, c.dir))), role);
};
function planShapes(S, o = {}) {
  const out = [];
  const { G } = S;
  for (const [id, b] of Object.entries(S.rooms)) out.push(poly(rect(...b), 'space'));
  // 축
  for (const U of G.u) out.push(pl([[U.x, -1.2], [U.x, 15.2]], 'axis'));
  for (const V of G.v) out.push(pl([[-1.2, V.y], [25.2, V.y]], 'axis'));
  if (o.tags !== false) {
    for (const U of G.u) out.push(txt([U.x, 15.9], U.tag, { role: 'note' }));
    for (const V of G.v) out.push(txt([-1.9, V.y], V.tag, { role: 'note' }));
  }
  // 벽(축 위)
  const h = (x0, x1, y) => out.push(poly(rect(x0, y - T / 2, x1, y + T / 2), 'cut'));
  const v = (x, y0, y1) => out.push(poly(rect(x - T / 2, y0, x + T / 2, y1), 'cut'));
  h(0, 24, 0); h(0, 24, 14); v(0, 0, 14); v(24, 0, 14); v(8, 0, 14); h(8, 24, S.yB);
  // 기둥
  for (const c of S.cols) out.push(colSq(c, o.dimCols && c.via === 'grid' ? 'beyond' : 'cut'));
  // 실 기준점(이름 닻): 회색 점 + 실 이름
  if (o.refs !== false) for (const [id, p] of Object.entries(S.refs)) {
    out.push(dot(p, 'note'));
    if (o.labels !== false) out.push(txt([p[0], p[1] - 0.75], id, { role: 'note' }));
  }
  // 점 질서 점: 파란 점 + 이름(아래), 국소 방향
  if (o.points !== false) for (const [q, p] of Object.entries(S.pts)) {
    out.push(dot(p.xy, 'accent'));
    if (o.labels !== false) out.push(txt([p.xy[0], p.xy[1] - (q === 'PS.C' ? 0.75 : q === 'PK.K3' ? 2.0 : 1.65)], p.name, { role: 'accent' }));
  }
  return out;
}
const SH = (shapes, dx = 2.4, dy = 1.6) => shapes.map((s) => shift(s, dx, dy));

// F1 원본 칸: 점 질서 레코드와 점의 자리 셋
const F1 = [
  box(0.4, 8.2, 7.6, 1.4, '점 질서 PK (핵)', 'zone'),
  box(0.4, 6.4, 7.6, 1.2, 'K1  at {point}  dir 0°'),
  box(0.4, 4.8, 7.6, 1.2, 'K2  at {grid, u, v}'),
  box(0.4, 3.2, 7.6, 1.2, 'K3  at {point}  dir 30°'),
  box(0.4, 0.6, 7.6, 1.4, '점 질서 PS: C 하나', 'zone'),
  box(12.6, 6.4, 6.6, 1.2, '좌표 (x, y)'),
  box(12.6, 4.8, 6.6, 1.2, '격자 교점 + 오프셋'),
  box(12.6, 3.2, 6.6, 1.2, '경로 (s, d)', 'ghost'),
  arrow([[8.0, 7.0], [12.6, 7.0]], 'note'),
  arrow([[8.0, 5.4], [12.6, 5.4]], 'accent'),
  arrow([[8.0, 3.8], [12.6, 6.6]], 'note'),
  arrow([[8.0, 1.3], [12.6, 6.6]], 'note'),
  txt([15.9, 9.0], '자리를 재는 곳', { role: 'note' }),
  txt([4.2, 10.4], '원본: 이름 붙은 점 목록', { role: 'note' }),
  txt([15.9, 2.4], '(이 장면에는 없음)', { role: 'note' }),
];

// F2 시험 장면
const F2 = SH(planShapes(S0));

// F3 편집 둘
const F3a = SH([...planShapes(S0, { labels: false }), txt([13.4, 10.5], 'K2', { role: 'accent', anchor: 'end' }), txt([0.5, 10], 'K1', { role: 'accent', anchor: 'start' })]);
const F3b = SH([
  ...planShapes(S1, { labels: false }),
  txt([13.4, 11.5], 'K2', { role: 'accent', anchor: 'end' }),
  pl([[8, 7], [24, 7]], 'ghost'),
  circ(S0.pts['PK.K2'].xy, 0.25, 'ghost'),
  arrow([[22.6, 7.2], [22.6, 7.85]], 'accent'),
  arrow([[19.0, 10.5], [19.0, 11.4]], 'accent'),
]);
const F3c = SH([
  ...planShapes(S2, { labels: false }),
  txt([0.5, 11], 'K1', { role: 'accent', anchor: 'start' }),
  circ(S0.pts['PK.K1'].xy, 0.25, 'ghost'),
  arrow([[4, 10], [4.85, 10.85]], 'accent'),
]);

// F4 점 셋: 같은 축척의 작은 평면 세 칸
const F4a = [
  pl([[5, 0.4], [5, 7.6]], 'axis'), pl([[0.4, 4], [9.6, 4]], 'axis'),
  txt([5, 8.1], '3', { role: 'note' }), txt([0.0, 4], 'B', { role: 'note' }),
  poly(rect(4.8, 3.8, 5.2, 4.2), 'cut'),
  dot([5, 4], 'note'),
  txt([7.2, 3.2], 'G1.3/B', { role: 'note' }),
  txt([5, 1.4], '두 축에서 계산', { role: 'note' }),
];
const F4b = [
  poly(rect(1, 1.4, 9, 6.6), 'space'),
  poly(rect(0.9, 1.3, 9.1, 1.5), 'cut'), poly(rect(0.9, 6.5, 9.1, 6.7), 'cut'), poly(rect(0.9, 1.3, 1.1, 6.7), 'cut'), poly(rect(8.9, 1.3, 9.1, 6.7), 'cut'),
  dot([5, 4], 'note'),
  txt([5, 3.2], 'R3', { role: 'note' }),
  txt([5, 7.5], '이 face 의 이름', { role: 'note' }),
  txt([5, 0.6], '자리를 정하지 않음', { role: 'note' }),
];
const F4c = (() => {
  const c = [5, 4];
  const sq = [[-A, -A], [A, -A], [A, A], [-A, A]].map((v) => poly(rect(c[0] + v[0] - 0.2, c[1] + v[1] - 0.2, c[0] + v[0] + 0.2, c[1] + v[1] + 0.2), 'cut'));
  return [
    ...sq,
    dot(c, 'accent'),
    arrow([[5.25, 4.25], [5.6, 4.6]], 'accent'), arrow([[4.75, 3.75], [4.4, 3.4]], 'accent'),
    arrow([[5.25, 3.75], [5.6, 3.4]], 'accent'), arrow([[4.75, 4.25], [4.4, 4.6]], 'accent'),
    txt([5, 2.2], 'PK.K2', { role: 'accent' }),
    txt([5, 7.5], '원본 · 실체를 놓음', { role: 'accent' }),
  ];
})();

// F5 IFC 대응도
const F5 = [
  txt([3.6, 12.4], '우리 모델', { role: 'note' }),
  txt([17.6, 12.4], 'IFC 4.3', { role: 'note' }),
  box(0.3, 9.6, 6.6, 1.6, '자유 점 K1 K3 C', 'zone'),
  box(0.3, 6.2, 6.6, 1.6, '격자 위 점 K2', 'zone'),
  box(0.3, 2.8, 6.6, 1.6, '질서 PK · PS', 'zone'),
  box(12.6, 10.0, 10.0, 1.4, 'IfcAnnotation · Point'),
  box(12.6, 7.4, 10.0, 1.4, 'IfcGridPlacement'),
  box(12.6, 5.0, 10.0, 1.4, 'IfcLocalPlacement'),
  box(12.6, 2.6, 10.0, 1.4, 'IfcRelNests (추정)'),
  arrow([[6.9, 10.6], [12.6, 10.7]], 'accent'),
  arrow([[6.9, 7.2], [12.6, 10.3]], 'accent'),
  arrow([[6.9, 6.8], [12.6, 8.1]], 'accent', '기둥', [10.4, 6.8]),
  arrow([[6.9, 9.9], [12.6, 5.7]], 'note', '기둥', [8.7, 9.6]),
  arrow([[6.9, 3.6], [12.6, 3.3]], 'note'),
  box(0.3, 0.2, 7.2, 1.2, 'IfcVirtualElement', 'ghost'),
  box(8.1, 0.2, 6.6, 1.2, 'IfcReferent', 'ghost'),
  box(15.3, 0.2, 7.3, 1.2, 'IfcRelPositions', 'ghost'),
  txt([11.5, 1.9], '맞지 않음', { role: 'note' }),
];

// F6 내보내기 A 와 B (장면)
const depLines = (S, keepOnly) => S.cols.filter((c) => c.via === 'point').map((c) => {
  const p = S.pts[c.ref];
  const keep = !!p.at.grid;
  return pl([p.xy, c.at], keep || !keepOnly ? 'accent' : 'ghost');
});
const F6a = SH([...planShapes(S0, { refs: false, dimCols: true }), ...depLines(S0, true)]);
const crossShapes = CG.U.map((u) => pl([[u[0], u[1]], [u[0], u[2]]], 'accent')).concat(CG.V.map((v) => pl([[v[1], v[0]], [v[2], v[0]]], 'accent')));
const F6b = SH([...planShapes(S0, { refs: false, dimCols: true }), ...depLines(S0, false), ...crossShapes]);

// F7 실패 상세: 두 점이 가깝다(확대, 0~1.2 m)
const F7 = (() => {
  const out = [];
  CGbad.U.forEach((u) => out.push(pl([[u[0], u[1]], [u[0], u[2]]], 'accent')));
  CGbad.V.forEach((v) => out.push(pl([[v[1], v[0]], [v[2], v[0]]], 'accent')));
  BAD.forEach((p, i) => { out.push(dot(p, 'accent')); });
  out.push(txt([0.24, 0.2], 'Q1', { role: 'accent', anchor: 'end' }));
  out.push(txt([0.76, 0.7], 'Q2', { role: 'accent', anchor: 'start' }));
  CGbad.hits.filter((x) => !x.intended).forEach((x) => out.push(circ(x.at, 0.05, 'note')));
  out.push(txt([0.3, 1.0], '의도 밖 교점 2', { role: 'note' }));
  return out.map((s) => shift(s, 0.4, 0.2));
})();

const figures = [
  { id: 'F1', view: 'diagram', width: 20, height: 11, caption: `그림 1. 점 질서의 원본 칸. 점 질서 하나는 이름(PK)과 이름 붙은 점 목록이다. 점마다 이름, 자리(at), 국소 방향(dir)을 갖고, 자리는 셋 중 하나로 잰다: 좌표, 격자 교점 + 오프셋, 경로 위 (s, d). 기둥 정의서 v0.5 의 at 칸과 같은 꼴이다 [C38]. 중심 하나만 있는 질서(PS)도 같은 레코드다. 우리 해석이며, 결정 요청 D-045 의 추천안이다.`, shapes: F1 },
  { id: 'F2', view: 'plan', wide: true, width: 28, height: 18, caption: `그림 2. 시험 장면(가상 예, 외곽 24 × 14). 직교 격자 G1(축 1~4, A~C)의 교점에 기둥 12, 축 위 벽이 실 R1~R3 을 만든다. 점 질서 PK 의 세 점(K1 좌표, K2 = 교점 3/B + 오프셋 (−2, 3.5), K3 좌표·30°)에 2 × 2 기둥 다발이, 점 질서 PS 의 중심 C 에 반지름 2.2 의 기둥 고리 6 이 놓인다(파란 점과 이름). 회색 점은 실 기준점(D-027 규칙으로 놓은 저장 좌표)이다 [C34]. 같은 평면에 '점'이 세 종류 있다: 격자 교점, 실 기준점, 점 질서의 점. 검사 K1~K3.`, shapes: F2 },
  { id: 'F4', view: 'plan', wide: true, flow: true, caption: `그림 4. 편집에 무엇이 따라가는가. (a) 처음. (b) 축 B 를 y 7 → 8 로 옮기면 B 위의 벽과 교점 기둥 4, 그리고 B 에 기대어 자리를 잰 점 K2 와 그 다발 4 가 함께 올라간다(질서 → 질서 → 실체). K1·K3·C 는 좌표로 놓였으므로 그대로다. R2·R3 의 face 는 바뀌지만 실 기준점은 저장 좌표 그대로다(K4, K5) [C35]. (c) 점 K1 을 (4, 10) → (5, 11) 로 옮기면 K1 다발 4 만 움직이고 실과 기준점은 그대로다(K6). 흐린 선과 원이 옮기기 전 자리다.`, panels: [
    { title: '처음', width: 28, height: 18, shapes: F3a },
    { title: '축 B 옮김', width: 28, height: 18, shapes: F3b },
    { title: '점 K1 옮김', width: 28, height: 18, shapes: F3c },
  ] },
  { id: 'F3', view: 'plan', wide: true, caption: `그림 3. 같은 '점'처럼 보이는 셋. (a) 축 교점: 두 축에서 계산되는 파생값이고 저장하지 않는다. 이름은 격자와 두 축 이름에서 온다(G1.3/B) [C5, C40]. (b) 실 기준점: 저장되는 좌표지만 다른 요소의 자리를 정하지 않는다. 그것이 든 face 에 실 이름을 붙일 뿐이다(이름 닻) [C35, C36, C37]. (c) 점 질서의 점: 사람이 놓는 원본이고 실체(기둥 다발)가 이 점을 자리로 가리킨다(통제, K3). 축척은 세 칸이 같다.`, panels: [
    { title: '축 교점', width: 10, height: 8.6, shapes: F4a },
    { title: '실 기준점', width: 10, height: 8.6, shapes: F4b },
    { title: '점 질서', width: 10, height: 8.6, shapes: F4c },
  ] },
  { id: 'F5', view: 'diagram', wide: true, width: 23, height: 13, caption: `그림 5. IFC 로 낼 때의 대응(추천안 A). 점 하나는 IfcAnnotation 하나로 내고 형상은 'Annotation'/'Point' 의 IfcCartesianPoint 하나다 [C21, C24]. 여러 점을 한 주석에 담으면 점마다 이름을 붙일 수 없으므로 쓰지 않는다 [C25]. 격자 위 점(K2)에 놓인 기둥은 IfcGridPlacement 와 IfcVirtualGridIntersection 으로 격자 의존을 그대로 낸다 [C1, C2, C5]. 자유 점에 놓인 기둥은 좌표(IfcLocalPlacement)로만 나가 의존이 끊긴다 [C13]. 질서 묶음은 IfcRelNests 로 둔다(추정). IfcVirtualElement 는 면·부피·경계용이고 [C14, C15], IfcReferent 는 선형 위 위치이며 [C17], IfcRelPositions 는 위치 지정 요소에만 쓴다 [C20]. 원문 도판 없이 원문 서술에서 재구성했다.`, shapes: F5 },
  { id: 'F6', view: 'plan', wide: true, caption: `그림 6. 내보내기 두 안의 차이. 선은 기둥과 그 기둥이 가리키는 점 사이의 의존이다. (a) A안: 의존이 남는 것은 격자 위 점 K2 의 다발 4 뿐이고(파란 선), 자유 점의 기둥 14 는 좌표로만 나간다(흐린 선)(K8, K9). (b) B안: 자유 점마다 길이 1.0 의 십자 축 한 쌍을 가진 보조 격자(IRREGULAR)를 만들면 기둥 18 이 모두 IfcGridPlacement 로 나간다. 교점은 3 이고 의도 밖 교점은 0 이다(K10). IFC 격자의 비공식 명제(다른 목록의 축은 평행하지 않고, 두 축이 두 번 만나지 않는다)를 지킨다 [C10]. 교점 기둥은 흐리게 그렸다.`, panels: [
    { title: 'A안: 주석 + 좌표', width: 28, height: 18, shapes: F6a },
    { title: 'B안: 십자 축 격자', width: 28, height: 18, shapes: F6b },
  ] },
  { id: 'F7', view: 'plan', width: 1.6, height: 1.4, caption: `그림 7. B안이 깨지는 경우(확대). 두 점 Q1·Q2 가 가로 0.4, 세로 0.3 떨어져 있으면 반길이 h = 0.5 의 십자 축이 서로 엇갈려 의도 밖 교점 2 개가 생긴다(회색 원). 십자 축 u_i 와 v_j 는 두 점의 체비쇼프 거리(가로·세로 차의 큰 쪽)가 h 이하일 때 만난다. 그래서 h 는 점들 사이 최소 체비쇼프 거리보다 짧아야 하고, 이 장면에서는 ${f2(chebMin)} 이다(K10, K11). 계산은 figures.mjs 에 있다.`, shapes: F7 },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const g = { 원문확인: 0, '2차자료': 0, 추정: 0 };
for (const c of article.claims) g[c.grade]++;
const gradeLine = `원문확인 ${g['원문확인']} / 2차자료 ${g['2차자료']} / 추정 ${g['추정']}`;
const vars = { '{{nChecks}}': checks.length, '{{chebMin}}': f2(chebMin), '{{grades}}': gradeLine };
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  checks,
  orders: ORDERS0,
  resolved: Object.fromEntries(Object.entries(S0.pts).map(([q, p]) => [q, p.xy.map(r2)])),
  ref_points: Object.fromEntries(Object.entries(S0.refs).map(([k, v]) => [k, v.map(r2)])),
  edit_axisB_8: { points_moved: ptsMoved1, columns_moved: mv1, ref_alerts: S1.alerts },
  edit_K1: { columns_moved: mv2 },
  edit_axisB_12_5: { ref_alerts: S3.alerts, R3_ref: S3.refs.R3.map(r2), K2: S3.pts['PK.K2'].xy.map(r2), K2_outside: k2out },
  export_A: { annotations: EA.ann, nests: EA.nests, placements: EA.place.map(({ back, ...p }) => p) },
  export_B: { h: H, cheb_min: r2(chebMin), crosses: CG.U.length, hits: CG.hits, fail_case: { points: BAD, hits: CGbad.hits } },
  grades: g,
}, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
console.log(gradeLine);
