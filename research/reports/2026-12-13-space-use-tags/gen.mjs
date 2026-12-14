#!/usr/bin/env node
// #52 보고서 생성: article.json(글·근거·출처) + 이 스크립트가 계산한 도판 → data.json.
// 평면 도판(F4·F5)은 scene.mjs 의 시험 장면과 tags.mjs 의 계산(#42 egress.mjs 위)에서 나온다. 손으로 좌표를 고치지 않는다.
// 사용법: node research/reports/2026-12-13-space-use-tags/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-13-space-use-tags
import { readFileSync, writeFileSync } from 'node:fs';
import { at, wallFrame } from '../2026-12-11-door-egress/egress.mjs';
import { swingWithTags } from './tags.mjs';
import { scene, TAGS } from './scene.mjs';

const here = (p) => new URL(p, import.meta.url);
const article = JSON.parse(readFileSync(here('./article.json'), 'utf8'));
const r3 = (x) => Math.round(x * 1000) / 1000;
const P = (p) => p.map(r3);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1]));

// ---- 평면 그리기 (#42 gen.mjs 의 함수와 같은 규칙) ----
function wallShapes(m, off) {
  const out = [];
  for (const w of m.walls) {
    const L = Math.hypot(...sub(w.path[1], w.path[0]));
    const e = w.ext === false ? 0 : w.t / 2;
    const gaps = m.openings.filter((o) => o.host === w.id).map((o) => [o.s, o.s + o.w]).sort((a, b) => a[0] - b[0]);
    let s0 = -e;
    for (const [g0, g1] of [...gaps, [L + e, L + e]]) {
      if (g0 - s0 > 1e-6) out.push({ kind: 'polygon', role: 'cut', points: [at(w, s0, -w.t / 2), at(w, g0, -w.t / 2), at(w, g0, w.t / 2), at(w, s0, w.t / 2)].map((p) => P(add(p, off))) });
      s0 = g1;
    }
  }
  return out;
}
function doorShapes(w, o, side, off, role = 'opening') {
  const { n } = wallFrame(w);
  const f = mul(n, side);
  const leftOfF = [-f[1], f[0]];
  const J0 = at(w, o.s), J1 = at(w, o.s + o.w), mid = at(w, o.s + o.w / 2);
  const [hj, kj] = dot(sub(J0, mid), leftOfF) > 0 ? [J0, J1] : [J1, J0];
  const H = add(hj, mul(f, w.t / 2)), K = add(kj, mul(f, w.t / 2));
  const Pt = add(H, mul(f, o.w));
  const e = unit(sub(K, H));
  const leaf = [H, Pt, add(Pt, mul(e, 0.05)), add(H, mul(e, 0.05))];
  const a0 = Math.atan2(f[1], f[0]), a1 = Math.atan2(e[1], e[0]);
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const arc = Array.from({ length: 13 }, (_, i) => add(H, mul([Math.cos(a0 + (da * i) / 12), Math.sin(a0 + (da * i) / 12)], o.w)));
  return [
    { kind: 'polygon', role, points: leaf.map((p) => P(add(p, off))) },
    { kind: 'polyline', role: role === 'accent' ? 'accent' : 'opening', points: arc.map((p) => P(add(p, off))) },
  ];
}
function treads(m, off) {
  const st = m.spaces.find((s) => s.id === '계단실');
  const x0 = st.outline[0][0], x1 = st.outline[1][0];
  return Array.from({ length: 9 }, (_, i) => ({ kind: 'polyline', role: 'beyond', points: [[x0 + 0.25, 3.3 + i * 0.28], [x1 - 0.25, 3.3 + i * 0.28]].map((p) => P(add(p, off))) }));
}
function planShapes(m, off, { sides = {}, roles = {}, names = {}, nameAt = {}, doors = true } = {}) {
  const sh = [];
  for (const s of m.spaces) sh.push({ kind: 'polygon', role: 'space', points: s.outline.map((p) => P(add(p, off))), label: names[s.id] ?? s.id, ...(nameAt[s.id] ? { labelAt: P(add(nameAt[s.id], off)) } : {}) });
  sh.push(...wallShapes(m, off), ...treads(m, off));
  if (doors) for (const o of m.openings) {
    const w = m.walls.find((x) => x.id === o.host);
    if (o.kind === 'door' && sides[o.door] != null) sh.push(...doorShapes(w, o, sides[o.door], off, roles[o.door] ?? 'opening'));
  }
  return sh;
}
// 피난 방향 화살표: 문 가운데에서 from → egressTo
function egressArrows(m, res, off, len = 1.0) {
  return res.filter((r) => r.egressTo !== null).map((r) => {
    const o = m.openings.find((x) => x.door === r.id), w = m.walls.find((x) => x.id === o.host);
    const { n } = wallFrame(w);
    const toSide = r.egressTo === r.left ? 1 : -1;
    const c = at(w, o.s + o.w / 2);
    return { kind: 'arrow', role: 'accent', points: [P(add(add(c, mul(n, -toSide * len)), off)), P(add(add(c, mul(n, toSide * 0.45)), off))] };
  });
}
const sidesOf = (res) => Object.fromEntries(res.map((r) => [r.id, r.side]));
const reqRoles = (res, other = 'opening') => Object.fromEntries(res.map((r) => [r.id, r.egress_required ? 'accent' : other]));

// ---- 시험 장면 ----
const M = scene();
const MS = scene({ special: true });
const T = ['계단실'];
const R0 = swingWithTags(M, {}, T);
const R1 = swingWithTags(M, TAGS.base, T);
const RS = swingWithTags(MS, TAGS.special, T);
const RD = swingWithTags(M, TAGS.direct, T);
const by = (res) => Object.fromEntries(res.map((r) => [r.id, r]));
const rooms = ['D1', 'D2', 'D3', 'D4'];
{
  const a = by(R0), b = by(R1), s = by(RS), d = by(RD);
  const ok =
    rooms.every((k) => a[k].openTo === '복도' && !a[k].egress_required) && a.Ds.openTo === '계단실' && !a.Ds.egress_required &&
    rooms.every((k) => b[k].openTo === b[k].from && b[k].rule === 'T2') && b.Ds.openTo === '계단실' && b.Ds.egress_required &&
    rooms.every((k) => s[k].openTo === s[k].from) && s.Ds.openTo === '부속실' && s.Dv.openTo === '계단실' && s.Ds.egress_required && s.Dv.egress_required &&
    rooms.every((k) => d[k].openTo === d[k].from) && d.Ds.openTo === '계단실' && !d.Ds.egress_required;
  if (!ok) throw new Error('시험 장면 계산이 본문 서술(표지 없음: 실 문 → 복도 / 표지: 실 문 → 실, 계단실 문 → 계단실 + 법정)과 다르다');
}
const OFF = [0.4, 0.4];
const W = 16.4, H = 10.4;
const tagName = (tags) => Object.fromEntries(Object.entries(tags).map(([k, v]) => [k, k.startsWith('R') ? `${k} ${v.use}` : v.use === '계단실' ? `계단실·${v.grade}` : v.use]));
const NAMEAT = { 복도: [3.0, 4.8], 계단실: [13.5, 8.3], 부속실: [13.1, 6.6] };
const NAMEAT_S = { 복도: [3.0, 4.8], 계단실: [15.7, 8.3], 부속실: [13.1, 6.6] };

const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true,
  caption: '시험 장면(상층 복도형, 가상 예: 복도 1, 실 4, 계단실 1)에서 실 용도 표지를 붙이기 전과 뒤. 목표 face 는 계단실이고 통행 깊이는 계단실 0, 복도 1, 실 2 다. 파란 화살표는 피난 방향(규칙 E, 두 칸에서 같다)이고, 파란 문짝은 egress_required 가 참인 문이다. (a) 표지 없음: ADR-0028 결정 1 그대로 모든 문이 피난 방향으로 열려, 실 문 넷이 복도 쪽으로 열린다. 계단실 문 Ds 도 계단실 쪽으로 열리지만 법정 대상 표시는 사용자가 붙여야 한다. (b) 표지 있음: 계단실·피난 표지에서 Ds 의 egress_required 가 자동으로 참이 되고(규칙 T1, 제9조②1 바목), 복도로 열리던 실 문 넷은 실 쪽으로 돌아선다(규칙 T2, ADR-0028 결정 2). 피난 방향 화살표는 그대로이고 여는 쪽만 바뀐다. 두 칸 모두 scene.mjs 를 tags.mjs 로 계산해 그렸다 [C2, C25, C27, C28].',
  panels: [
    { title: '표지 없음: 규칙 E 만', width: W, height: H, shapes: [
      ...planShapes(M, OFF, { sides: sidesOf(R0), roles: reqRoles(R0), names: { 복도: '복도', 계단실: '계단실' }, nameAt: NAMEAT }),
      ...egressArrows(M, R0, OFF),
    ] },
    { title: '표지 + 규칙 T1·T2', width: W, height: H, shapes: [
      ...planShapes(M, OFF, { sides: sidesOf(R1), roles: reqRoles(R1), names: tagName(TAGS.base), nameAt: NAMEAT }),
      ...egressArrows(M, R1, OFF),
      { kind: 'text', at: P(add([13.5, 1.3], OFF)), text: 'Ds 법정', role: 'accent' },
    ] },
  ],
};

const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true,
  caption: '계단실 표지의 등급을 바꾸면 법정 대상 문이 바뀐다. 실 문 넷은 두 칸 모두 실 쪽으로 연다(규칙 T2). (a) 특별피난계단: 복도와 계단실 사이에 부속실을 두고(제9조②3 가목) 부속실·계단실·특별피난 표지를 붙이면, 복도 → 부속실 문 Ds 와 부속실 → 계단실 문 Dv 가 모두 egress_required 참이 되고 피난 방향으로 열린다(제9조②3 카목). (b) 직통계단: 4층 이하 건물처럼 계단이 피난계단이 아닌 경우(영 제35조① 의 대상 밖) 계단실·직통 표지에서는 Ds 가 법정 대상이 아니다. 여는 쪽은 규칙 E 의 기본값(계단실 쪽)으로 같고, 바꿔도 검사 경고가 없다(흐린 문짝 대신 보통 문짝). 계산은 tags.mjs [C3, C6, C12, C29].',
  panels: [
    { title: '계단실·특별피난 + 부속실', width: 18.6, height: H, shapes: [
      ...planShapes(MS, OFF, { sides: sidesOf(RS), roles: reqRoles(RS), names: tagName(TAGS.special), nameAt: NAMEAT_S }),
      ...egressArrows(MS, RS, OFF),
      { kind: 'text', at: P(add([13.1, 0.9], OFF)), text: 'Ds·Dv 법정', role: 'accent' },
    ] },
    { title: '계단실·직통', width: 18.6, height: H, shapes: [
      ...planShapes(M, OFF, { sides: sidesOf(RD), roles: reqRoles(RD), names: tagName(TAGS.direct), nameAt: NAMEAT }),
      ...egressArrows(M, RD, OFF),
      { kind: 'text', at: P(add([13.5, 1.3], OFF)), text: 'Ds 법정 아님', role: 'note' },
    ] },
  ],
};

// ---- F1: 법령의 실 단위 구분 → 표지 값 (대응도) ----
const boxAt = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', role, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const F1rows = [
  ['거실', '건축법 제2조①6', '거실'],
  ['거실이 아닌 방', '(법령 정의 없음)', '비거실'],
  ['복도', '규칙 제15조의2', '복도'],
  ['직통계단', '영 제34조①', '계단실 · 직통'],
  ['피난계단', '영 제35조① · 규칙 제9조②1', '계단실 · 피난'],
  ['특별피난계단', '영 제35조② · 규칙 제9조②3', '계단실 · 특별피난'],
  ['부속실 · 노대', '규칙 제9조②3 가목', '부속실'],
  ['피난안전구역', '영 제34조③④ · 규칙 제8조의2', '보류: 층 · 구역'],
  ['관람실 · 집회실', '규칙 제10조①', '보류: 거실의 하위'],
];
const F1shapes = [];
const RH = 1.25, GAP = 0.3, TOP = 14.2;
F1rows.forEach(([nm, law, tag], i) => {
  const y1 = TOP - i * (RH + GAP), y0 = y1 - RH;
  const held = tag.startsWith('보류');
  F1shapes.push(boxAt(0.3, y0, 8.6, y1, held ? 'ghost' : 'mass'));
  F1shapes.push({ kind: 'text', at: [0.6, y0 + 0.85], text: nm, anchor: 'start', role: 'note' });
  F1shapes.push({ kind: 'text', at: [0.6, y0 + 0.36], text: law, anchor: 'start', size: 's', role: 'note' });
  F1shapes.push({ kind: 'arrow', role: held ? 'ghost' : 'accent', points: [[8.75, y0 + RH / 2], [10.15, y0 + RH / 2]] });
  F1shapes.push(boxAt(10.3, y0, 16.2, y1, held ? 'ghost' : 'zone'));
  F1shapes.push({ kind: 'text', at: [13.25, y0 + RH / 2], text: tag, role: held ? 'note' : 'accent' });
});
F1shapes.push({ kind: 'text', at: [4.45, 14.75], text: '법령이 실 단위로 구분하는 것', size: 's', role: 'note' });
F1shapes.push({ kind: 'text', at: [13.25, 14.75], text: '실 용도 표지 값(제안)', size: 's', role: 'note' });
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 16.5, height: 15.2,
  caption: '법령이 실 단위로 이름을 붙여 따로 요구하는 공간과, 그것을 받는 실 용도 표지 값 제안의 대응. 왼쪽은 구분과 조문, 오른쪽은 표지 값이다. 거실은 건축법의 정의 [C1], 계단 셋은 시행령이 설치 조건을, 규칙이 계단실·출입구의 구조를 정한다 [C2~C9, C12~C14]. 부속실은 특별피난계단에서 내부와 계단실을 잇고 따로 구획되는 실이다 [C6, C8]. 피난안전구역은 "1개층을 대피공간으로" 하는 층 단위라 실 표지가 아니라 층·구역의 값으로 미루고 [C10, C15], 관람실·집회실은 건물 용도 조건(#7)과 함께 다시 본다 [C17]. 흐린 상자가 보류다. 조문 서술에서 우리가 다시 그렸다.',
  shapes: F1shapes,
};

// ---- F2: 세 층위 — 건축물 용도, 실 용도, 구역 ----
const MS0 = MS;
const outline = { kind: 'polygon', role: 'mass', points: [[0, 0], [12, 0], [12, 2.0], [17.2, 2.0], [17.2, 7.6], [12, 7.6], [12, 9.6], [0, 9.6]].map((p) => P(add(p, OFF))) };
const zone = { kind: 'polygon', role: 'zone', points: [[11.75, 1.75], [17.45, 1.75], [17.45, 7.85], [11.75, 7.85]].map((p) => P(add(p, OFF))) };
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true,
  caption: '같은 층에 붙는 세 가지 분류. (a) 건축물 용도: 건물 전체에 값 하나를 붙인다(건축법 시행령 별표 1, #7 범위). 피난방화규칙 제10조·제11조처럼 "~용도 건물"에 거는 조항이 이 값을 읽는다 [C16, C17]. (b) 실 용도 표지: 실마다 값 하나. 이 보고서의 대상이고, IfcSpace 의 ObjectType 에 대응한다 [C18, C23]. (c) 구역: 실과 따로 자기 윤곽을 갖고 실들과 겹칠 수 있는 영역. 방화·피난 구획은 이쪽(IfcSpatialZone, FIRESAFETY)이며 원자 목록 v2 의 별도 원자다 [C24, C26]. 장면은 그림 5 (a) 의 특별피난계단 평면이다.',
  panels: [
    { title: '건축물 용도: 건물에 하나', width: 18.6, height: H, shapes: [outline, { kind: 'text', at: P(add([6, 4.8], OFF)), text: '예: 업무시설', size: 'l', role: 'accent' }] },
    { title: '실 용도 표지: 실마다 하나', width: 18.6, height: H, shapes: [...planShapes(MS0, OFF, { names: { ...tagName(TAGS.special), 계단실: '계단실' }, nameAt: { ...NAMEAT_S, 부속실: [13.1, 1.0] }, doors: false })] },
    { title: '구역: 실과 겹치는 자기 윤곽', width: 18.6, height: H, shapes: [
      ...planShapes(MS0, OFF, { names: { R1: '', R2: '', R3: '', R4: '', 복도: '', 계단실: '', 부속실: '' }, doors: false }),
      zone,
      { kind: 'text', at: P(add([17.4, 8.6], OFF)), anchor: 'end', text: 'FIRESAFETY', role: 'accent' },
    ] },
  ],
};

// ---- F3: 표지의 IFC 대응 ----
const F3s = [];
const card = (x0, y0, x1, y1, title, lines, role = 'mass') => {
  F3s.push(boxAt(x0, y0, x1, y1, role));
  F3s.push({ kind: 'text', at: [x0 + 0.3, y1 - 0.5], text: title, anchor: 'start', role: role === 'zone' ? 'accent' : 'note' });
  lines.forEach((t, i) => F3s.push({ kind: 'text', at: [x0 + 0.3, y1 - 1.15 - i * 0.6], text: t, anchor: 'start', size: 's', role: 'note' }));
};
card(0.3, 4.6, 7.0, 9.6, '우리 실 (정의서 v0.5 초안)', ['kind = SPACE', 'use = 거실 | 비거실 | 복도', '        | 계단실 | 부속실', 'stair_grade = 직통 | 피난 | 특별피난', 'name = 사용자 실명'], 'zone');
card(9.4, 4.6, 16.2, 9.6, 'IfcSpace (내보내기)', ['PredefinedType = USERDEFINED', 'ObjectType = CORRIDOR 등 코드', 'LongName = 사용자 실명', 'Pset_SpaceCommon.IsExternal', 'Pset_SpaceFireSafetyRequirements']);
card(0.3, 0.3, 7.0, 3.6, '우리 구역 (별도 원자)', ['kind = FIRESAFETY 등', '자기 윤곽, 실과 겹침 허용'], 'zone');
card(9.4, 0.3, 16.2, 3.6, 'IfcSpatialZone', ['PredefinedType = FIRESAFETY 등', '(IfcSpatialZoneTypeEnum)']);
F3s.push({ kind: 'arrow', role: 'accent', points: [[7.15, 7.1], [9.25, 7.1]], text: '내보낸다', textAt: [8.2, 7.6] });
F3s.push({ kind: 'arrow', role: 'accent', points: [[7.15, 1.95], [9.25, 1.95]] });
const F3 = {
  id: 'F3', view: 'diagram', wide: true, width: 16.5, height: 10,
  caption: '실 용도 표지의 IFC 대응 제안. 위: 우리 실은 kind(지금은 SPACE 하나), use(표지 다섯 값), stair_grade(계단실일 때만)를 갖고, IFC 로 낼 때 PredefinedType 을 USERDEFINED 로, ObjectType 에 표지 코드를, LongName 에 사용자가 쓴 실명을 넣는다(USERDEFINED 일 때 ObjectType 이 필수라는 규칙은 기억 [C36]). IfcSpaceTypeEnum 에는 거실·복도·계단실에 맞는 값이 없고 [C19, C20], ObjectType 은 "보통 실의 기능 분류"를 담는 자리다 [C18]. 법정 피난 경로 여부는 Pset_SpaceFireSafetyRequirements 의 속성으로 보낼 수 있으나 속성 이름은 원문으로 확인하지 못했다 [C22, C35]. 아래: 구역은 실의 칸이 아니라 IfcSpatialZone 으로 따로 낸다 [C24]. 개념도.',
  shapes: F3s,
};

const data = { ...article, figures: [F1, F2, F3, F4, F5] };
writeFileSync(here('./data.json'), JSON.stringify(data, null, 2) + '\n');
const tally = data.claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
console.log('data.json 생성: 도판', data.figures.length, '· 주장', data.claims.length, '· 등급', JSON.stringify(tally));
const fmt = (res) => res.map((r) => `${r.id}: ${r.openTo}${r.egress_required ? '(법정)' : ''}`).join(', ');
console.log('표지 없음:', fmt(R0), '\n표지:', fmt(R1), '\n특별피난:', fmt(RS), '\n직통:', fmt(RD));
