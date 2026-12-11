#!/usr/bin/env node
// #43 도판 생성: 가상 대지(site.json) 하나에서 필지 → 대지 파이프라인과 GL 기준별 수치를 계산해 data.json 의 figures 를 채운다.
// 엔진이 아니다. 보고서 도판 파이프라인(0단계)이다. 외부 의존성 없음. 실제 필지 자료를 읽지 않는다.
// 사용법: node research/reports/2026-12-11-site-datum/figures.mjs  (그 뒤 scripts/report/build.mjs)
// 좌표는 m, y 위쪽이 +. 대지는 지어낸 예다(site.json 의 _note).
// 검사(다르면 멈춘다): 본문 표의 GL 수치가 계산값과 같은지, 건축선이 대지 안에 있는지, 도형이 칸 밖으로 나가지 않는지.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const site = JSON.parse(readFileSync(join(DIR, 'site.json'), 'utf8'));
const f2 = (v) => v.toFixed(2);

// ---------- 기하 도구 ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => mul(a, 1 / len(a));
const r3 = (p) => [+p[0].toFixed(3), +p[1].toFixed(3)];
const area = (pts) => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// CCW 다각형의 변 a→b 바깥 법선
const outward = (a, b) => unit([b[1] - a[1], -(b[0] - a[0])]);
// 무한 직선(점 p, 방향 d)을 볼록 다각형으로 자른 구간
function clipLine(p, d, poly) {
  let t0 = -1e9, t1 = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], n = outward(a, b);
    const num = (a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1];
    const den = d[0] * n[0] + d[1] * n[1];
    if (Math.abs(den) < 1e-12) { if (num < 0) return null; continue; }
    const t = num / den;
    if (den > 0) t1 = Math.min(t1, t); else t0 = Math.max(t0, t);
  }
  return t0 < t1 ? [add(p, mul(d, t0)), add(p, mul(d, t1))] : null;
}
// 반평면(점 p, 안쪽 법선 n 쪽을 남김)으로 다각형 자르기
function clipHalf(poly, p, n) {
  const side = (q) => (q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa * sb < 0) out.push(add(a, mul(sub(b, a), sa / (sa - sb))));
  }
  return out;
}
const inside = (q, poly) => poly.every((a, i) => { const b = poly[(i + 1) % poly.length], n = outward(a, b); return (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1] <= 1e-9; });

// ---------- 지형과 대지 ----------
const { z0, gx, gy } = site.terrain;
const Z = (x, y) => z0 + gx * x + gy * y;
const P = site.parcel.outline;
const B = site.building.footprint;
const REQ = site.law.required_road_width;

const roads = site.roads.map((r) => {
  const a = P[r.edge[0]], b = P[r.edge[1]], d = unit(sub(b, a)), n = outward(a, b), E = 14;
  const a2 = add(a, mul(d, -E)), b2 = add(b, mul(d, E));
  const poly = [a2, b2, add(b2, mul(n, r.width)), add(a2, mul(n, r.width))].map(r3);
  const center = [add(a2, mul(n, r.width / 2)), add(b2, mul(n, r.width / 2))].map(r3);
  // 건축법 제46조 제1항: 소요 너비 이상이면 대지와 도로의 경계선, 못 미치면 중심선에서 소요 너비의 1/2 물러난 선
  const setback = r.width >= REQ ? 0 : REQ / 2 - r.width / 2; // 경계선에서 대지 안쪽으로
  const lineP = add(a, mul(n, -setback));
  const bl = clipLine(lineP, d, P);
  if (!bl) throw new Error(`${r.id}: 건축선이 대지 밖이다`);
  return { ...r, a, b, d, n, poly, center, setback, bl: bl.map(r3), lineP };
});
// 대지면적: 건축선과 도로 사이를 뺀다(시행령 제119조 제1항 제1호 가목)
let net = P;
for (const r of roads) if (r.setback > 0) net = clipHalf(net, r.lineP, mul(r.n, -1));
const A_parcel = area(P), A_net = area(net);

// 건물 둘레 지반 높이와 법령 지표면(시행령 제119조 제2항: 둘레 수평거리 가중평균)
let perim = 0, wsum = 0;
const prof = []; // 둘레 전개: [s, z]
B.forEach((p, i) => {
  const q = B[(i + 1) % B.length], L = len(sub(q, p));
  prof.push([perim, Z(...p)]);
  wsum += L * (Z(...p) + Z(...q)) / 2; perim += L;
});
prof.push([perim, Z(...B[0])]);
const zs = B.map((p) => Z(...p));
const legal = wsum / perim, zMin = Math.min(...zs), zMax = Math.max(...zs), spread = zMax - zMin;

const { entrance, entrance_step, floor_height, top_above_fl, floors } = site.building;
const glMain = Z(...entrance);
const FL = glMain + entrance_step;
const TOP = FL + top_above_fl;
// 전면도로 중심선(시행령 제119조 제1항 제5호 가목): 노면 = 경계 지반 − surface_drop, 건물이 접하는 범위 가중평균
const south = roads.find((r) => r.id === 'R-남');
const xs = B.map((p) => p[0]), bx0 = Math.min(...xs), bx1 = Math.max(...xs);
const roadZ = (x) => Z(x, 0) - south.surface_drop;
const roadC = (roadZ(bx0) + roadZ(bx1)) / 2;
// 가목 2): 대지 지표면이 전면도로보다 높으면 고저차의 1/2 만큼 올라온 위치. 여기서 '대지 지표면'을 법령 지표면으로 읽었다(추정)
const roadRaised = legal > roadC ? roadC + (legal - roadC) / 2 : roadC;
const basementDepth = legal - FL; // 1층 바닥에서 지표면까지 평균 높이(단순화: 법령 지표면 − FL)
const isBasement = basementDepth >= floor_height / 2;

const RULES = [
  { key: 'main', name: '주출입 기준', z: glMain },
  { key: 'legal', name: '법령 지표면(둘레 가중평균)', z: legal },
  { key: 'road', name: '전면도로 중심선(가목 2) 보정)', z: roadRaised },
  { key: 'fl', name: '1층 바닥(설계 ±0)', z: FL },
  { key: 'min', name: '둘레 최저 지반', z: zMin },
];
RULES.forEach((r) => (r.h = TOP - r.z));

// ---------- 도형 도우미 ----------
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points: points.map(r3), role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points: points.map(r3), role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at: r3(at), text: t, size: 's', ...extra });
const dot = (at, t, extra = {}) => ({ kind: 'dot', at: r3(at), text: t, ...extra });
const arrow = (points, t = '', extra = {}) => ({ kind: 'arrow', points: points.map(r3), text: t, role: 'note', ...extra });
const tr = (dx, dy) => (s) => {
  const m = (p) => [p[0] + dx, p[1] + dy];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m).map(r3);
  if (o.at) o.at = r3(m(o.at));
  if (o.labelAt) o.labelAt = r3(m(o.labelAt));
  if (o.textAt) o.textAt = r3(m(o.textAt));
  return o;
};
function check(panel) {
  for (const s of panel.shapes) {
    for (const p of s.points || [s.at]) {
      if (p[0] < -1e-6 || p[1] < -1e-6 || p[0] > panel.width + 1e-6 || p[1] > panel.height + 1e-6) throw new Error(`${panel.title || 'F'}: 칸 밖 ${JSON.stringify(p)} (${s.kind} ${s.text || s.label || ''})`);
    }
  }
  return panel;
}

// ---------- 평면(대지) 칸 ----------
const PX = 6, PY = 10, PW = 38, PH = 46; // 평면 칸: x −6~32, y −10~36
const clipX = (pts) => pts.map((p) => [Math.max(-6, Math.min(32, p[0])), p[1]]);
const roadPoly = (r) => {
  // 칸 안으로 자른 도로 다각형(x 범위만 자름)
  const pts = r.poly.map((p) => [Math.max(-6, Math.min(32, p[0])), p[1]]);
  return pts;
};
function contours() {
  const out = [];
  for (let L = 33; L <= 37; L++) {
    // y = (L − z0 − gx·x)/gy
    const p = [0, (L - z0) / gy], d = unit([1, -gx / gy]);
    const seg = clipLine(p, d, P);
    if (seg) out.push(line(seg, 'grid'), text(add(seg[1], [1.6, 0]), `${L}`, { role: 'note' }));
  }
  return out;
}
const bldPoly = (role = 'mass', extra = {}) => poly(B, role, { label: '건물', ...extra });
function planBase({ neighbors = true, roadsOn = true, parcelRole = 'beyond' } = {}) {
  const s = [];
  if (neighbors) site.neighbors.forEach((nb) => s.push(poly(clipX(nb.outline), 'ghost')));
  if (roadsOn) roads.forEach((r) => {
    s.push(poly(roadPoly(r), 'space'));
    s.push(line(clipX(r.center), 'axis'));
  });
  s.push(poly(P, parcelRole));
  return s;
}
const roadLabels = () => [
  text([-4.5, -4.8], `도로 ${south.width}m`, { anchor: 'start', role: 'note' }),
  text([-4.5, 32.8], `골목 ${roads[1].width}m`, { anchor: 'start', role: 'note' }),
];

// F2 가상 대지 평면
function sitePlan() {
  const s = [...planBase(), ...contours(), ...roadLabels()];
  roads.filter((r) => r.setback > 0).forEach((r) => s.push(line(r.bl, 'accent')));
  s.push(text([13, 27], `건축선(${roads[1].setback}m 후퇴)`, { role: 'accent' }));
  s.push(bldPoly());
  s.push(arrow([[entrance[0], -2.5], entrance], ''));
  s.push(dot(entrance, '주출입'));
  P.forEach((p, i) => s.push(dot(p, f2(Z(...p)), {})));
  s.push(text([8, 23], '가상 대지 P-가상-1', { role: 'note' }));
  return check({ title: '가상 대지', width: PW, height: PH, shapes: s.map(tr(PX, PY)) });
}

// F3 파이프라인을 가상 대지에 적용한 네 칸
function pipelinePanels() {
  const a = [...site.neighbors.map((nb) => poly(clipX(nb.outline), 'beyond')), poly(P, 'accent', { label: '필지' })];
  const b = [...planBase({ neighbors: true }), ...roadLabels()];
  roads.forEach((r) => b.push(line([r.a, r.b], 'accent')));
  b.push(text([12.5, 2], '접한 변', { role: 'accent' }));
  const c = [...planBase({ neighbors: false })];
  roads.forEach((r) => c.push(line(r.bl, 'accent')));
  c.push(poly(net, 'zone'));
  c.push(text([12.5, 15], `대지면적 ${A_net.toFixed(1)}`, { role: 'note' }));
  const d = [...planBase({ neighbors: false }), ...contours()];
  roads.forEach((r) => d.push(line(r.bl, 'accent')));
  d.push(dot([0, 0], `원점 ${f2(Z(0, 0))}`));
  d.push(dot(entrance, `GL ${f2(glMain)}`));
  return [
    { title: '① 필지 고르기', shapes: a },
    { title: '② 접한 도로 변', shapes: b },
    { title: '③ 건축선과 대지면적', shapes: c },
    { title: '④ 고저와 데이텀', shapes: d },
  ].map((p) => check({ ...p, width: PW, height: PH, shapes: p.shapes.map(tr(PX, PY)) }));
}

// ---------- 단면 칸(x = section_x 에서 남북으로 자름, 가로 = y) ----------
const SX = site.section_x;
const by0 = Math.min(...B.map((p) => p[1])), by1 = Math.max(...B.map((p) => p[1]));
const northEdgeY = (x) => 29 + (x + 1) / 27; // 대지 북쪽 경계
function sectionShapes(y0, y1) {
  const s = [];
  const yN = northEdgeY(SX);
  // 도로 노면(남): 경계 지반 − surface_drop, 수평
  const rs = Z(SX, 0) - south.surface_drop;
  s.push(line([[Math.max(y0, -south.width), rs], [0, rs]], 'cut'));
  // 지반선: 대지 남쪽 경계 → 건물 남벽, 건물 북벽 → 북쪽 경계
  s.push(line([[0, rs], [0, Z(SX, 0)], [by0, Z(SX, by0)]], 'cut'));
  if (y1 > by1) s.push(line([[by1, Z(SX, by1)], [Math.min(yN, y1), Z(SX, Math.min(yN, y1))]], 'cut'));
  if (y1 > yN) s.push(line([[yN, Z(SX, yN)], [Math.min(y1, yN + roads[1].width), Z(SX, yN)]], 'cut'));
  // 건물: 바닥판 아랫면 FL−0.3 에서 꼭대기까지 외곽, 층 선
  s.push(poly([[by0, FL - 0.3], [by1, FL - 0.3], [by1, TOP], [by0, TOP]], 'mass'));
  for (let k = 1; k < floors; k++) s.push(line([[by0, FL + k * floor_height], [by1, FL + k * floor_height]], 'beyond'));
  s.push(line([[by0, FL], [by1, FL]], 'beyond'));
  return s;
}

// F4 단면: 기준 셋을 한 그림에
function sectionAll() {
  const Y0 = -9, Y1 = 33, Z0 = 30, H = 16;
  const s = sectionShapes(Y0, Y1);
  const lv = (z, label, role, tx) => [line([[Y0 + 0.2, z], [Y1 - 0.2, z]], role), text([tx, z + 0.45], `${label} ${f2(z)}`, { role: role === 'accent' ? 'accent' : 'note', anchor: 'start' })];
  s.push(...lv(glMain, '주출입 GL', 'accent', -8.6));
  s.push(...lv(legal, '법령 지표면', 'axis', 21));
  s.push(...lv(roadC, '도로 중심선', 'note', -8.6).map((x) => (x.kind === 'text' ? { ...x, at: [-8.6, roadC - 0.55] } : x)));
  s.push(text([12, TOP + 0.6], `꼭대기 ${f2(TOP)}`, { role: 'note' }));
  s.push(text([-4.5, 30.6], '도로', { role: 'note' }));
  s.push(text([31, Z(SX, 30) + 0.7], '골목', { role: 'note', anchor: 'end' }));
  s.push(text([12, FL + 1.6], `1층 FL ${f2(FL)}`, { role: 'note' }));
  return check({ width: Y1 - Y0, height: H, shapes: s.map(tr(-Y0, -Z0)) });
}

// F5 같은 건물, 기준별 높이(같은 축척 다섯 칸)
function ruleCompare() {
  const Y0 = -3, Y1 = 24, Z0 = 31, H = 15;
  return RULES.map((r) => {
    const s = sectionShapes(Y0, Y1);
    s.push(line([[Y0 + 0.2, r.z], [Y1 - 0.2, r.z]], 'accent'));
    s.push({ kind: 'dim', points: [r3([by1 + 3, r.z]), r3([by1 + 3, TOP])], offset: 0, text: f2(r.h) });
    s.push(text([Y0 + 0.4, r.z + 0.7], f2(r.z), { role: 'accent', anchor: 'start' }));
    return check({ title: r.name, width: Y1 - Y0, height: H, shapes: s.map(tr(-Y0, -Z0)) });
  });
}

// F6 둘레 전개: 법령 지표면 = 둘레 지반 높이의 수평거리 가중평균
function perimeterProfile() {
  const K = 4, Zb = 32, W = perim + 12, H = 19; // 세로 4배 과장
  const m = (s, z) => [s + 6, (z - Zb) * K + 1.5];
  const s = [];
  s.push(line([m(0, Zb), m(perim, Zb)], 'grid'));
  s.push(poly([m(0, Zb), ...prof.map(([a, z]) => m(a, z)), m(perim, Zb)], 'space'));
  s.push(line(prof.map(([a, z]) => m(a, z)), 'cut'));
  s.push(line([m(0, legal), m(perim, legal)], 'accent'));
  s.push(text(add(m(perim / 2, legal), [0, 0.8]), `가중평균 ${f2(legal)}`, { role: 'accent' }));
  s.push(line([m(0, glMain), m(perim, glMain)], 'axis'));
  s.push(text(add(m(2, glMain), [0, -0.8]), `주출입 GL ${f2(glMain)}`, { role: 'note', anchor: 'start' }));
  const names = ['남서', '남동', '북동', '북서', '남서'];
  prof.forEach(([a, z], i) => s.push(dot(m(a, z), `${names[i]} ${f2(z)}`)));
  s.push(text(m(perim / 2, Zb + 0.05 - 0.4), `건물 둘레 ${perim}m를 펼침`, { role: 'note' }));
  return check({ width: W, height: H, shapes: s });
}

// F1 파이프라인 단계도
function pipelineDiagram() {
  const steps = [
    ['① 필지 받기', '연속지적도 SHP · API'],
    ['② 좌표 맞추기', '.prj → 한 평면 좌표계(m)'],
    ['③ 필지 고르기·합치기', 'PNU 로 고름, 링 방향 정리'],
    ['④ 접한 도로 변', '도로명주소 전자지도 실폭도로'],
    ['⑤ 건축선', '법 제46조로 계산 + 지정 건축선'],
    ['⑥ 고저·데이텀', '수치지형도·DEM, 해발(수준원점)'],
    ['⑦ 대지 객체', '윤곽·도로 변·건축선·데이텀·GL'],
  ];
  const W = 26, BH = 2.6, GAP = 1.6, H = steps.length * (BH + GAP) + 0.6;
  const s = [];
  steps.forEach(([t, src], i) => {
    const y1 = H - 0.6 - i * (BH + GAP), y0 = y1 - BH;
    s.push(poly([[0.4, y0], [10.6, y0], [10.6, y1], [0.4, y1]], i === steps.length - 1 ? 'zone' : 'mass', { label: t }));
    s.push(text([11.4, (y0 + y1) / 2], src, { role: 'note', anchor: 'start' }));
    if (i < steps.length - 1) s.push(arrow([[5.5, y0 - 0.1], [5.5, y0 - GAP + 0.1]]));
  });
  return check({ width: W, height: H, shapes: s });
}

// ---------- 캡션 ----------
const R = Object.fromEntries(RULES.map((r) => [r.key, r]));
const CAP = {
  F1: '그림 1. 필지에서 대지 객체까지의 일곱 단계(표 1 의 줄과 같은 번호). 왼쪽 상자가 단계, 오른쪽 글이 주된 자료원과 형식이다. ①~③ 은 지적 자료를 읽고 좌표를 맞추는 일, ④~⑤ 는 도로와 건축선이라는 규제선을 만드는 일, ⑥ 은 높이를 붙이는 일이다. ⑦ 의 대지 객체가 형식 언어의 원본이 되고, 그 앞의 단계는 가져오기 도구다. 근거 C1~C15.',
  F2: `그림 2. 가상 대지 P-가상-1(지어낸 예, 실제 필지가 아니다). 남쪽에 너비 ${south.width}m 도로, 북쪽에 너비 ${roads[1].width}m 골목이 접한다. 일점쇄선은 도로 중심선, 가는 선은 1m 간격 등고선(남에서 북으로 약 ${(gy * 100).toFixed(0)}% 오르막), 점은 필지 모서리의 지반 높이(가상 해발, m)다. 골목은 소요 너비 ${REQ}m 에 못 미치므로 건축선이 중심선에서 ${REQ / 2}m, 곧 대지 경계에서 ${roads[1].setback}m 안으로 물러난다(파란 선). 남쪽 도로는 ${REQ}m 이상이라 경계선이 곧 건축선이다. 주출입은 남쪽 도로에서 건물 남면 가운데로 든다. 근거 C16, C17, C20.`,
  F3: `그림 3. 그림 1 의 단계를 가상 대지에 차례로 적용한 것(같은 축척). (a) 연속지적도의 여러 필지 가운데 대상 필지를 고른다. 이웃 필지는 가는 선. (b) 도로 다각형과 맞닿은 필지 변을 찾는다(파란 선). (c) 골목 쪽 건축선을 계산하고, 건축선과 도로 사이를 뺀 대지면적을 구한다(필지 ${A_parcel.toFixed(1)}㎡ → ${A_net.toFixed(1)}㎡, 파란 영역). (d) 지형(등고선)과 원점 높이, 주출입 GL 을 붙인다. 근거 C9, C16~C18, C20.`,
  F4: `그림 4. 가상 대지를 x = ${SX} 에서 남북으로 자른 단면(왼쪽이 남). 굵은 선이 지반선이다. 같은 건물에 세 높이가 겹친다: 주출입 GL ${f2(glMain)}(파란 선), 법령 지표면 ${f2(legal)}(일점쇄선, 건물 둘레 지반의 가중평균), 전면도로 중심선 ${f2(roadC)}(가는 선). 1층 바닥 FL 은 주출입 GL 에 문턱 ${entrance_step}m 를 더한 ${f2(FL)} 이고, 건물 북쪽은 지반이 1층 바닥보다 ${f2(Z(SX, by1) - FL)}m 높다. 근거 C21~C24.`,
  F5: `그림 5. 같은 건물, 같은 꼭대기(${f2(TOP)})를 다섯 기준으로 잰 높이(같은 축척). (a) 주출입 기준 ${f2(R.main.h)}. (b) 법령 지표면(시행령 제119조 제2항) ${f2(R.legal.h)}. (c) 전면도로 중심선, 대지가 도로보다 높아 고저차의 1/2 만큼 올린 면(같은 조 제1항 제5호 가목 2), '대지 지표면'을 법령 지표면으로 읽었다) ${f2(R.road.h)}. (d) 1층 바닥(설계 ±0, IFC 관행) ${f2(R.fl.h)}. (e) 둘레 최저 지반(IFC 의 옛 ElevationOfTerrain) ${f2(R.min.h)}. 가장 큰 값과 작은 값의 차는 ${f2(Math.max(...RULES.map((r) => r.h)) - Math.min(...RULES.map((r) => r.h)))}m 다. 근거 C21~C27, C32.`,
  F6: `그림 6. 법령 지표면을 구하는 방법. 건물 둘레 ${perim}m 를 한 줄로 펼치고(가로), 둘레가 닿는 지반 높이를 세로로 4배 과장해 그렸다. 시행령 제119조 제2항은 각 지표면 부분의 높이를 그 수평거리로 가중평균한 수평면을 지표면으로 본다. 이 대지에서는 ${f2(legal)}(파란 선)이고, 주출입 GL ${f2(glMain)}(일점쇄선)보다 ${f2(legal - glMain)}m 높다. 둘레 고저차는 ${f2(spread)}m 로 3m 를 넘지 않아 지표면은 하나다. 근거 C21, C22.`,
};

const figures = [
  { id: 'F1', view: 'diagram', ...pipelineDiagram() },
  { id: 'F2', view: 'plan', ...sitePlan() },
  { id: 'F3', view: 'plan', flow: true, wide: true, panels: pipelinePanels() },
  { id: 'F4', view: 'section', wide: true, ...sectionAll() },
  { id: 'F5', view: 'section', wide: true, panels: ruleCompare() },
  { id: 'F6', view: 'diagram', wide: true, ...perimeterProfile() },
].map((f) => { const { title, ...rest } = f; return { id: f.id, caption: CAP[f.id], units: 'm', ...rest }; });

const dataPath = join(DIR, 'data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.figures = figures;

// 본문에 적은 수치가 계산과 같은지 검사
const body = JSON.stringify([data.sections, data.conclusion, data.abstract, data.summary, data.claims]);
const must = [f2(glMain), f2(legal), f2(roadC), f2(roadRaised), f2(FL), f2(TOP), f2(zMin), ...RULES.map((r) => f2(r.h)), A_net.toFixed(1), A_parcel.toFixed(1)];
const missing = must.filter((v) => !body.includes(v));
writeFileSync(dataPath, JSON.stringify(data, null, 1) + '\n');
const g = data.claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
console.log(`도판 ${figures.length}장. 필지 ${A_parcel.toFixed(1)}㎡, 대지면적 ${A_net.toFixed(1)}㎡, 골목 건축선 후퇴 ${roads[1].setback}m`);
console.log(`둘레 ${perim}m, 지반 ${f2(zMin)}~${f2(zMax)} (고저차 ${f2(spread)}), 법령 지표면 ${f2(legal)}, 주출입 GL ${f2(glMain)}, FL ${f2(FL)}, 꼭대기 ${f2(TOP)}`);
console.log(`도로 중심선 ${f2(roadC)}, 가목2) 보정 ${f2(roadRaised)}. 1층 지하층 판정: 깊이 ${f2(basementDepth)} / 층고 1/2 ${floor_height / 2} → ${isBasement ? '지하층' : '지하층 아님'}`);
console.log(RULES.map((r) => `${r.name}: 기준 ${f2(r.z)} 높이 ${f2(r.h)}`).join('\n'));
console.log(`주장 ${data.claims.length}: 원문확인 ${g['원문확인'] || 0} / 2차자료 ${g['2차자료'] || 0} / 추정 ${g['추정'] || 0}`);
if (missing.length) { console.error(`본문에 없는 계산값: ${missing.join(', ')}`); process.exitCode = 1; }
