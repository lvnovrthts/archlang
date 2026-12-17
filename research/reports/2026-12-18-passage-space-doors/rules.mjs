#!/usr/bin/env node
// #75 규칙 T2′(통행 공간 쪽 문)과 복도 유효너비 검사의 최소 계산. 엔진 코드가 아니라 이 보고서의 그림과 표를 재현하는 계산이다.
// 위상(문 변의 양쪽 face, 통행 깊이, 피난 방향)은 #42 egress.mjs, 법정 대상(T1)은 #52 tags.mjs 를 그대로 쓴다.
//   T2′: egress_required 가 거짓이고, 피난 방향의 건너편 face 의 use 가 '통행 공간'(PASSAGE: 복도 · 홀)이며,
//        이쪽 face 가 거실 · 비거실이면 문은 이쪽 실 쪽으로 연다. PASSAGE = {복도} 이면 #52 의 T2 와 같다.
//   너비 검사: 피난방화규칙 제15조의2 제1항 표. use = 복도 인 실에만 건다(홀은 걸지 않는다).
import { egress, inPoly, wallFrame, at, OUT } from '../2026-12-11-door-egress/egress.mjs';
import { requiredByTag } from '../2026-12-13-space-use-tags/tags.mjs';

export { OUT };
export const PASSAGE = new Set(['복도', '홀']);
const ROOMS = new Set(['거실', '비거실']);

export function swingT2p(model, tags, targets = [OUT], { passage = PASSAGE, userRequired = {} } = {}) {
  return egress(model, targets).map((e) => {
    const auto = e.openTo === null ? { req: false, why: null } : requiredByTag(e.openTo, tags);
    const required = auto.req || !!userRequired[e.id];
    let openTo = e.openTo, rule = e.openTo === null ? '미정' : required ? 'T1' : 'E';
    if (!required && e.openTo !== null && passage.has(tags[e.openTo]?.use) && ROOMS.has(tags[e.from]?.use)) {
      openTo = e.from;
      rule = tags[e.openTo].use === '복도' ? 'T2' : "T2′";
    }
    const side = openTo === null ? null : openTo === e.left ? 1 : -1;
    return { id: e.id, opening: e.opening, host: e.host, left: e.left, right: e.right, from: e.from, egressTo: e.openTo, openTo, side, rule, egress_required: required, why: auto.why };
  });
}

// ---- 복도 유효너비 ----
// 제15조의2 제1항 표(규칙 제1631호, law.go.kr 조문 링크 페이지·2018 인쇄본에서 읽음). 단위 m, '이상'.
export const WIDTH_TABLE = [
  { row: '유치원·초등학교·중학교·고등학교', both: 2.4, other: 1.8 },
  { row: '공동주택·오피스텔', both: 1.8, other: 1.2 },
  { row: '당해 층 거실 바닥면적 합계 200㎡ 이상', both: 1.5, bothMedical: 1.8, other: 1.2 },
];

const area = (poly) => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export const floorHabitableArea = (model, tags) => model.spaces.filter((s) => tags[s.id]?.use === '거실').reduce((s, x) => s + area(x.outline), 0);
export const floorArea = (model) => model.size[0] * model.size[1];

// 직사각형 실만: 긴 변 둘을 '옆'으로, 유효너비 = 짧은 변(중심선) − 벽 두께(양쪽 반씩). 일반 윤곽은 medial axis 로 미룬다.
export function corridorGeom(sp, t = 0.2) {
  const xs = sp.outline.map((p) => p[0]), ys = sp.outline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const horiz = x1 - x0 >= y1 - y0;
  const sides = horiz
    ? [{ name: '남', a: [x0, y0], b: [x1, y0], out: [0, -1] }, { name: '북', a: [x0, y1], b: [x1, y1], out: [0, 1] }]
    : [{ name: '서', a: [x0, y0], b: [x0, y1], out: [-1, 0] }, { name: '동', a: [x1, y0], b: [x1, y1], out: [1, 0] }];
  const clear = Math.min(x1 - x0, y1 - y0) - t;
  return { clear: Math.round(clear * 1000) / 1000, sides, box: [x0, y0, x1, y1] };
}

const faceAt = (model, p) => model.spaces.find((s) => inPoly(p, s.outline))?.id ?? OUT;

// 한 옆에 '거실이 있는가'의 두 읽기.
//   adj(인접): 그 옆 변에 맞닿은 실 가운데 거실이 하나라도 있으면 참.
//   door(문 연결): 그 옆 변의 문으로 이 복도와 이어진 거실이 하나라도 있으면 참.
export function sideHasRoom(model, tags, spId, side, reading) {
  if (reading === 'adj') {
    const L = Math.hypot(side.b[0] - side.a[0], side.b[1] - side.a[1]);
    for (let s = 0.25; s < L; s += 0.5) {
      const p = [side.a[0] + ((side.b[0] - side.a[0]) * s) / L + side.out[0] * 0.3, side.a[1] + ((side.b[1] - side.a[1]) * s) / L + side.out[1] * 0.3];
      if (tags[faceAt(model, p)]?.use === '거실') return true;
    }
    return false;
  }
  for (const o of model.openings.filter((x) => x.kind === 'door')) {
    const w = model.walls.find((x) => x.id === o.host);
    const c = at(w, o.s + o.w / 2);
    const onSide = Math.abs((c[0] - side.a[0]) * (side.b[1] - side.a[1]) - (c[1] - side.a[1]) * (side.b[0] - side.a[0])) < 1e-6;
    if (!onSide) continue;
    const other = faceAt(model, [c[0] + side.out[0] * 0.3, c[1] + side.out[1] * 0.3]);
    const inner = faceAt(model, [c[0] - side.out[0] * 0.3, c[1] - side.out[1] * 0.3]);
    if (inner === spId && tags[other]?.use === '거실') return true;
  }
  return false;
}

// 검사: 영 제48조① 연면적 200㎡ 초과 건물의 복도만, 표의 줄은 건물 용도와 층 거실 바닥면적 합계로 고른다.
export function widthCheck(model, tags, { buildingUse = '업무시설', grossArea, reading = 'adj', checkUses = ['복도'], medical = false } = {}) {
  const gross = grossArea ?? floorArea(model);
  const hab = floorHabitableArea(model, tags);
  const row = /유치원|초등|중학|고등/.test(buildingUse) ? WIDTH_TABLE[0] : /공동주택|오피스텔/.test(buildingUse) ? WIDTH_TABLE[1] : hab >= 200 ? WIDTH_TABLE[2] : null;
  return model.spaces.filter((s) => checkUses.includes(tags[s.id]?.use)).map((s) => {
    const g = corridorGeom(s);
    const has = g.sides.map((sd) => sideHasRoom(model, tags, s.id, sd, reading));
    const both = has.every(Boolean);
    if (gross <= 200 || !row) return { id: s.id, clear: g.clear, both, required: null, ok: null, why: gross <= 200 ? '연면적 200㎡ 이하(영 제48조①)' : '표의 줄 없음', hab, gross };
    const required = both ? (medical && row.bothMedical ? row.bothMedical : row.both) : row.other;
    return { id: s.id, clear: g.clear, both, sides: g.sides.map((sd, i) => `${sd.name}:${has[i] ? '거실' : '-'}`).join(' '), required, ok: g.clear + 1e-9 >= required, row: row.row, hab, gross };
  });
}

// 통행 공간 판정의 위상 단서(알림용): 비거실인데 피난 경로가 지나가는 실(다른 실의 egressTo 이면서 자기도 from).
export function passThrough(model, tags, targets = [OUT]) {
  const res = egress(model, targets);
  const into = new Set(res.map((r) => r.openTo).filter(Boolean));
  const outof = new Set(res.map((r) => r.from).filter(Boolean));
  return model.spaces.map((s) => s.id).filter((id) => into.has(id) && outof.has(id) && tags[id]?.use === '비거실');
}

export { wallFrame, at };

if (import.meta.url === `file://${process.argv[1]}`) {
  const { lobbyScene, hallScene, LOBBY_TAGS, HALL_TAGS } = await import('./scene.mjs');
  const L = lobbyScene();
  for (const k of ['t52', 'A', 'B']) console.table(swingT2p(L, LOBBY_TAGS[k]).map(({ id, from, egressTo, openTo, rule }) => ({ k, id, from, egressTo, openTo, rule })));
  console.table(swingT2p(hallScene(), HALL_TAGS.B, ['계단실']));
  for (const r of ['adj', 'door']) console.log(r, widthCheck(L, LOBBY_TAGS.B, { reading: r }));
  console.log('A 로비=복도', widthCheck(L, LOBBY_TAGS.A, { reading: 'adj' }));
  console.log('passThrough(t52)', passThrough(L, LOBBY_TAGS.t52), passThrough(hallScene(), HALL_TAGS.t52, ['계단실']));
}
