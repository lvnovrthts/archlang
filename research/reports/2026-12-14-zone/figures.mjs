#!/usr/bin/env node
// #61 구역 정의서 v0.1: 시험 장면(세 층 복도형 건물)에서 구역의 두 원본(실 목록 참조 / 자기 윤곽)을 계산해 보고,
// 실 용도 표지와 구역 종류가 어떻게 나뉘는지, 층을 넘는 구역을 어떻게 적는지 검사한다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, y 위쪽 +. 실 윤곽은 모두 축 위 직사각형(시험 단순화).
// 사용법: node research/reports/2026-12-14-zone/figures.mjs && node scripts/report/build.mjs research/reports/2026-12-14-zone
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const f2 = (v) => r2(v).toFixed(2);
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const checks = [];
function check(name, expected, got, pass) {
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const R = (b) => rect(b[0], b[1], b[2], b[3]);
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dim = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, ...(text !== undefined ? { text } : {}) });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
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
const scale = (s, k) => {
  const m = (p) => [r2(p[0] * k), r2(p[1] * k)];
  const o = { ...s };
  if (o.points) o.points = o.points.map(m);
  if (o.at) o.at = m(o.at);
  if (o.labelAt) o.labelAt = m(o.labelAt);
  if (o.textAt) o.textAt = m(o.textAt);
  return o;
};

// ---------- 직사각형 기하 ----------
// 상자 b = [x0, y0, x1, y1]
const areaB = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
const interB = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const interArea = (a, b) => { const i = interB(a, b); return i[2] > i[0] && i[3] > i[1] ? areaB(i) : 0; };
const polyArea = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// 직사각형 합집합의 바깥 윤곽(반시계 고리 목록). 좌표 압축 격자의 칸을 채우고, 채운 칸을 왼쪽에 둔 경계 변을 이어 붙인다.
function unionLoops(boxes) {
  const xs = [...new Set(boxes.flatMap((b) => [b[0], b[2]]))].sort((a, b) => a - b);
  const ys = [...new Set(boxes.flatMap((b) => [b[1], b[3]]))].sort((a, b) => a - b);
  const filled = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 &&
    boxes.some((b) => b[0] <= xs[i] + 1e-9 && b[2] >= xs[i + 1] - 1e-9 && b[1] <= ys[j] + 1e-9 && b[3] >= ys[j + 1] - 1e-9);
  const edges = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    if (!filled(i, j)) continue;
    if (!filled(i, j - 1)) edges.push([[xs[i], ys[j]], [xs[i + 1], ys[j]]]);
    if (!filled(i + 1, j)) edges.push([[xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]]]);
    if (!filled(i, j + 1)) edges.push([[xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]);
    if (!filled(i - 1, j)) edges.push([[xs[i], ys[j + 1]], [xs[i], ys[j]]]);
  }
  const key = (p) => `${p[0]},${p[1]}`;
  const loops = [];
  const used = new Set();
  edges.forEach((e0, k0) => {
    if (used.has(k0)) return;
    const loop = [];
    let k = k0;
    while (!used.has(k)) {
      used.add(k);
      loop.push(edges[k][0]);
      const end = key(edges[k][1]);
      k = edges.findIndex((e, kk) => !used.has(kk) && key(e[0]) === end);
      if (k < 0) break;
    }
    // 한 줄 위의 점(꺾이지 않는 점)을 지운다
    const n = loop.length;
    const simp = loop.filter((p, i) => {
      const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n];
      return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-9;
    });
    loops.push(simp);
  });
  return loops;
}

// ---------- 시험 장면 ----------
// 레벨 L1 0.00, L2 3.60, L3 7.20, 지붕 10.80. 세 층 모두 같은 평면(실 ID 는 층마다 따로: L1 의 R1 = R1@L1).
const LEVELS = [{ id: 'L1', z: 0 }, { id: 'L2', z: 3.6 }, { id: 'L3', z: 7.2 }];
const ROOF = 10.8;
const T = 0.2; // 벽 두께(그림용)
function plan(xWall = 15) {
  // xWall: R2 와 R3 사이 칸막이벽 축(편집 시험에서 15 → 16)
  return {
    R1: { box: [0, 0, 8, 5.2], use: '거실' },
    R2: { box: [8, 0, xWall, 5.2], use: '거실' },
    R3: { box: [xWall, 0, 22, 5.2], use: '거실' },
    C: { box: [0, 5.2, 22, 6.8], use: '복도' },
    R4: { box: [0, 6.8, 15, 12], use: '거실' },
    R5: { box: [15, 6.8, 22, 12], use: '비거실' },
    ST: { box: [22, 0, 26, 12], use: '계단실' },
  };
}
const spacesAt = (lv, xWall) => Object.entries(plan(xWall)).map(([id, s]) => ({ id: `${id}@${lv}`, short: id, level: lv, ...s }));
const allSpaces = (xWall) => LEVELS.flatMap((L) => spacesAt(L.id, xWall));
const sp = (id, xWall) => allSpaces(xWall).find((s) => s.id === id);

// 구역 레코드(원본만). by = members(실 ID 목록) | outline(자기 윤곽 + 레벨 범위)
const ZONES = {
  Z1: { kind: 'FIRESAFETY', by: 'outline', outline: [0, 0, 15, 12], levels: ['L1', 'L1'], name: '방화구획 1' },
  Z2: { kind: 'FIRESAFETY', by: 'outline', outline: [15, 0, 22, 12], levels: ['L1', 'L1'], name: '방화구획 2' },
  Z3: { kind: 'FIRESAFETY', by: 'members', members: ['ST@L1', 'ST@L2', 'ST@L3'], vertical: true, name: '계단실 구획' },
  Z4: { kind: 'OCCUPANCY', by: 'members', members: ['R1@L1', 'R2@L1'], name: '임대 단위 A' },
  Z5: { kind: 'OCCUPANCY', by: 'members', members: ['R1@L2', 'R1@L3'], name: '복층 세대' },
};

// 파생: 층별 발자국(footprint), 레벨 범위, 걸친 실(coverage), 가로지름(crossings)
const lvIdx = (id) => LEVELS.findIndex((L) => L.id === id);
function derive(z, xWall = 15) {
  const spaces = allSpaces(xWall);
  if (z.by === 'members') {
    const ms = z.members.map((id) => spaces.find((s) => s.id === id));
    if (ms.some((m) => !m)) return { state: 'held', reason: '실 참조 끊김' };
    const lvs = [...new Set(ms.map((m) => m.level))].sort((a, b) => lvIdx(a) - lvIdx(b));
    const foot = {};
    for (const lv of lvs) foot[lv] = unionLoops(ms.filter((m) => m.level === lv).map((m) => m.box));
    return { levels: [lvs[0], lvs.at(-1)], foot, full: ms.map((m) => m.id), partial: [], crossings: [] };
  }
  const [a, b] = z.levels.map(lvIdx);
  const lvs = LEVELS.slice(a, b + 1).map((L) => L.id);
  const foot = {};
  const full = [], partial = [];
  for (const lv of lvs) {
    foot[lv] = [R(z.outline)];
    for (const s of spaces.filter((s) => s.level === lv)) {
      const ov = interArea(s.box, z.outline);
      if (ov <= 1e-9) continue;
      const cov = ov / areaB(s.box);
      if (cov >= 1 - 1e-9) full.push(s.id); else partial.push({ id: s.id, cov });
    }
  }
  return { levels: [lvs[0], lvs.at(-1)], foot, full, partial, crossings: partial.map((p) => p.id) };
}
const footArea = (d) => Object.values(d.foot).reduce((s, loops) => s + loops.reduce((t, l) => t + polyArea(l), 0), 0);
const perLevelArea = (d) => Object.fromEntries(Object.entries(d.foot).map(([lv, loops]) => [lv, loops.reduce((t, l) => t + polyArea(l), 0)]));

const D = Object.fromEntries(Object.entries(ZONES).map(([id, z]) => [id, derive(z)]));

// K1~K3: 자기 윤곽 구역이 실을 덮는 꼴
const covC1 = D.Z1.partial.find((p) => p.id === 'C@L1')?.cov ?? 0;
const covC2 = D.Z2.partial.find((p) => p.id === 'C@L1')?.cov ?? 0;
check('K1 Z1(자기 윤곽 0~15) 파생: 온전히 든 실 R1·R2·R4, 걸친 실 복도', 'R1 R2 R4 / C 0.68', `${D.Z1.full.map((s) => s.split('@')[0]).join(' ')} / ${D.Z1.partial.map((p) => p.id.split('@')[0] + ' ' + f2(p.cov)).join(' ')}`,
  D.Z1.full.join() === 'R1@L1,R2@L1,R4@L1' && D.Z1.partial.length === 1 && near(covC1, 15 / 22));
check('K2 Z2(자기 윤곽 15~22) 파생: R3·R5, 걸친 실 복도', 'R3 R5 / C 0.32', `${D.Z2.full.map((s) => s.split('@')[0]).join(' ')} / C ${f2(covC2)}`,
  D.Z2.full.join() === 'R3@L1,R5@L1' && near(covC2, 7 / 22));
const ovZ12 = interArea(ZONES.Z1.outline, ZONES.Z2.outline);
check('K3 같은 층 방화구획 Z1·Z2: 겹침 0, 복도 덮음 합 1.00', '겹침 0, 1.00', `겹침 ${f2(ovZ12)}, ${f2(covC1 + covC2)}`, near(ovZ12, 0) && near(covC1 + covC2, 1));

// K4: 실 목록 구역의 발자국 = 실 윤곽 합집합
const z4loops = D.Z4.foot.L1;
check('K4 Z4(실 목록 R1·R2) 발자국 = 합집합 고리 하나, 꼭짓점 4, 면적', '1 고리 4점 78.00', `${z4loops.length} 고리 ${z4loops[0].length}점 ${f2(polyArea(z4loops[0]))}`,
  z4loops.length === 1 && z4loops[0].length === 4 && near(polyArea(z4loops[0]), 78));

// K5~K7: 칸막이벽(R2|R3) 을 x 15 → 16 으로 옮기는 편집
const XW = 16;
const D4b = derive(ZONES.Z4, XW), D1b = derive(ZONES.Z1, XW), D2b = derive(ZONES.Z2, XW);
check('K5 벽 이동 뒤 Z4(실 목록): 레코드 그대로, 발자국이 따라가 83.20', '83.20', f2(footArea(D4b)), near(footArea(D4b), 83.2));
const r3cov = D1b.partial.find((p) => p.id === 'R2@L1'); // 벽이 16 으로 가면 R2(8~16)의 1/8 이 Z1(0~15) 밖으로 나간다
check('K6 벽 이동 뒤 Z1(자기 윤곽): 윤곽 그대로, R2 가 새로 걸침(가로지름 1 → 2)', '가로지름 2, R2 0.87', `가로지름 ${D1b.crossings.length}, R2 ${r3cov ? f2(r3cov.cov) : '-'}`,
  D.Z1.crossings.length === 1 && D1b.crossings.length === 2 && r3cov && near(r3cov.cov, 7 / 8));
// 서로 다른 종류의 구역이 일부만 겹치면 INTERFERENCE 구역을 파생한다(사용자가 적지 않는다)
const z4box = [0, 0, XW, 5.2];
const inter0 = interArea([0, 0, 15, 5.2], ZONES.Z2.outline), inter1 = interArea(z4box, ZONES.Z2.outline);
const interBox = interB(z4box, ZONES.Z2.outline);
check('K7 파생 INTERFERENCE: Z4 와 Z2 의 겹침 0 → 5.20', '0.00 → 5.20', `${f2(inter0)} → ${f2(inter1)}`, near(inter0, 0) && near(inter1, 5.2));

// K8~K9: 층을 넘는 구역
const pa3 = perLevelArea(D.Z3);
check('K8 Z3(계단실 구획, 실 목록 셋): 레벨 범위 L1~L3, 층마다 48.00', 'L1~L3, 48/48/48', `${D.Z3.levels.join('~')}, ${Object.values(pa3).map((a) => r2(a)).join('/')}`,
  D.Z3.levels.join() === 'L1,L3' && Object.values(pa3).every((a) => near(a, 48)) && Object.keys(pa3).length === 3);
check('K9 Z5(복층 세대 R1@L2·R1@L3): 레벨 범위 L2~L3, 면적 합 83.20', 'L2~L3, 83.20', `${D.Z5.levels.join('~')}, ${f2(footArea(D.Z5))}`,
  D.Z5.levels.join() === 'L2,L3' && near(footArea(D.Z5), 83.2));
// IFC 내보내기: 구역 하나 = IfcSpatialZone 하나. 층마다 IfcRelReferencedInSpatialStructure(층 → 구역), 구역 → 실도 같은 관계(원문 C5, C9)
function exportIfc(id) {
  const z = ZONES[id], d = D[id];
  const [a, b] = d.levels.map(lvIdx);
  const storeys = LEVELS.slice(a, b + 1).map((L) => L.id);
  return {
    entity: 'IfcSpatialZone', PredefinedType: z.kind, Name: id, LongName: z.name,
    refByStorey: storeys.map((s) => ({ rel: 'IfcRelReferencedInSpatialStructure', RelatingStructure: s, RelatedElements: [id] })),
    refSpaces: { rel: 'IfcRelReferencedInSpatialStructure', RelatingStructure: id, RelatedElements: d.full },
    footprintLevels: storeys.length,
  };
}
const ex3 = exportIfc('Z3');
check('K10 Z3 내보내기: IfcSpatialZone 1, 층 참조 3, 구역 → 실 참조 1(실 3)', '1 / 3 / 1(3)', `1 / ${ex3.refByStorey.length} / 1(${ex3.refSpaces.RelatedElements.length})`,
  ex3.refByStorey.length === 3 && ex3.refSpaces.RelatedElements.length === 3);

// K11: 방화구획 검사 — 매층 구획(규칙 제14조①2, 2차자료). 수직 표지 없는 FIRESAFETY 가 두 층을 넘으면 경고
function fireChecks(z, d, floorNo, sprinkler = false, finishNonComb = false) {
  const warn = [];
  const nLv = lvIdx(d.levels[1]) - lvIdx(d.levels[0]) + 1;
  if (z.kind !== 'FIRESAFETY') return warn;
  if (nLv > 1 && !z.vertical) warn.push('매층 구획 위반(수직 표지 없음)');
  // 규칙 제14조①1·3 (2차자료): 10층 이하 1000(자동식 소화설비 3000), 11층 이상 200(600), 실내 마감 불연이면 500(1500)
  const limit = floorNo <= 10 ? (sprinkler ? 3000 : 1000) : finishNonComb ? (sprinkler ? 1500 : 500) : (sprinkler ? 600 : 200);
  if (!z.vertical) for (const [lv, a] of Object.entries(perLevelArea(d))) if (a > limit + 1e-9) warn.push(`${lv} 면적 ${f2(a)} > ${limit}`);
  for (const c of d.crossings) warn.push(`가로지름 ${c.split('@')[0]}`);
  return warn;
}
const Z6 = { kind: 'FIRESAFETY', by: 'outline', outline: [0, 0, 22, 12], levels: ['L2', 'L3'], name: '잘못 적은 구획' };
const d6 = derive(Z6);
const w6 = fireChecks(Z6, d6, 2);
check('K11 Z6(FIRESAFETY, 자기 윤곽, L2~L3, 수직 표지 없음): 매층 구획 경고', '경고', w6.includes('매층 구획 위반(수직 표지 없음)') ? '경고' : '없음', w6.includes('매층 구획 위반(수직 표지 없음)'));
check('K12 Z3(수직 표지): 매층 구획 경고 없음', '없음', fireChecks(ZONES.Z3, D.Z3, 2).filter((w) => w.startsWith('매층')).length ? '경고' : '없음', !fireChecks(ZONES.Z3, D.Z3, 2).some((w) => w.startsWith('매층')));

// K13: 바닥면적 검사 — 한 층 전체를 한 구획(0~22 × 0~12 = 264)으로 적으면
const Zall = { kind: 'FIRESAFETY', by: 'outline', outline: [0, 0, 22, 12], levels: ['L1', 'L1'] };
const dAll = derive(Zall);
const aAll = footArea(dAll);
const wLow = fireChecks(Zall, dAll, 3).filter((w) => w.includes('면적'));
const wHigh = fireChecks(Zall, dAll, 12).filter((w) => w.includes('면적'));
const wSplit = [fireChecks(ZONES.Z1, D.Z1, 12), fireChecks(ZONES.Z2, D.Z2, 12)].flat().filter((w) => w.includes('면적'));
check('K13 한 층 한 구획 264: 10층 이하 통과, 11층 이상(200) 경고, x 15 에서 나누면 180·84 통과', '통과 / 경고 / 통과',
  `${wLow.length ? '경고' : '통과'} / ${wHigh.length ? '경고' : '통과'} / ${wSplit.length ? '경고' : '통과'}`, near(aAll, 264) && !wLow.length && wHigh.length === 1 && !wSplit.length);

// K14: 실 하나 = 용도 표지 하나, 구역은 여럿
const zonesOf = (sid) => Object.entries(D).filter(([, d]) => d.full.includes(sid) || d.partial.some((p) => p.id === sid)).map(([id]) => id);
const zR1 = zonesOf('R1@L1'), zC = zonesOf('C@L1');
check('K14 R1@L1: 표지 1(거실), 구역 2(Z1 FIRESAFETY, Z4 OCCUPANCY). 복도 C@L1: 표지 1, 구역 2(Z1·Z2 걸침)', 'R1 2 / C 2', `R1 ${zR1.join('+')} / C ${zC.join('+')}`,
  zR1.join() === 'Z1,Z4' && zC.join() === 'Z1,Z2' && sp('R1@L1').use === '거실');

// =====================================================================
// 도판
// =====================================================================
const wallsOf = (pl) => {
  // 축 위 벽 띠(두께 T): 외곽 + 칸막이. 그림용
  const W = [];
  const h = (x0, x1, y) => W.push(poly(rect(x0, y - T / 2, x1, y + T / 2), 'cut'));
  const v = (x, y0, y1) => W.push(poly(rect(x - T / 2, y0, x + T / 2, y1), 'cut'));
  h(0, 26, 0); h(0, 26, 12); v(0, 0, 12); v(26, 0, 12);
  h(0, 22, 5.2); h(0, 22, 6.8); v(22, 0, 12);
  v(8, 0, 5.2); v(pl.R2.box[2], 0, 5.2); v(15, 6.8, 12);
  return W;
};
const planBase = (xWall = 15, labels = true) => {
  const P = plan(xWall);
  const out = Object.entries(P).map(([id, s]) => poly(R(s.box), 'space'));
  out.push(...wallsOf(P));
  if (labels) for (const [id, s] of Object.entries(P)) out.push(txt([(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2], id, { size: 's' }));
  return out;
};

// F1 대응도: IFC 의 두 방식과 우리 구역
const F1 = [
  txt([3.6, 10.2], 'IFC: 실의 묶음', { size: 's' }),
  box(0.4, 7.4, 6.4, 1.4, 'IfcZone', 'mass'),
  txt([3.6, 9.4], '형상 없음 · 겹침 가능', { size: 's' }),
  box(0.4, 4.6, 2.8, 1.2, 'IfcSpace'),
  box(4.0, 4.6, 2.8, 1.2, 'IfcSpace'),
  arrow([[2.0, 5.8], [2.4, 7.4]], 'note'),
  arrow([[5.4, 5.8], [5.0, 7.4]], 'note'),
  txt([3.6, 3.9], 'RelAssignsToGroup', { size: 's' }),
  txt([14.4, 10.2], 'IFC: 공간 구역', { size: 's' }),
  box(11.2, 7.4, 6.4, 1.4, 'IfcSpatialZone', 'mass'),
  txt([14.4, 9.4], '자기 배치·형상 · 겹침 가능', { size: 's' }),
  box(11.2, 4.6, 2.8, 1.2, 'IfcSpace'),
  box(14.8, 4.6, 2.8, 1.2, '층(Storey)'),
  arrow([[12.6, 5.8], [13.0, 7.4]], 'note'),
  arrow([[16.2, 5.8], [15.8, 7.4]], 'note'),
  txt([14.4, 3.9], 'RelReferencedIn…', { size: 's' }),
  box(5.4, 0.4, 7.2, 1.6, '구역 (원자)', 'zone'),
  arrow([[3.6, 3.4], [6.6, 2.0]], 'ghost', 'members', [3.6, 2.6]),
  arrow([[14.4, 3.4], [11.4, 2.0]], 'accent', 'outline', [14.4, 2.6]),
];

// F2 시험 장면 L1 평면: 표지, 방화구획 Z1·Z2(자기 윤곽), 계단실 구획 Z3(실 목록)
const zoneEdge = (b, role = 'accent', label) => pl([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]].map((p) => [r2(p[0]), r2(p[1])]), role, label);
const inset = (b, d) => [b[0] + d, b[1] + d, b[2] - d, b[3] - d];
const F2 = [
  ...planBase(15, false),
  poly(R(inset([22, 0, 26, 12], 0.35)), 'zone'),
  zoneEdge(inset(ZONES.Z1.outline, 0.35)),
  zoneEdge(inset(ZONES.Z2.outline, 0.35)),
  ...Object.entries(plan()).map(([id, s]) => txt([(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2 + (id === 'C' ? 0 : 0.45)], id === 'C' ? `C 복도` : id, { size: 's' })),
  ...Object.entries(plan()).filter(([id]) => id !== 'C').map(([id, s]) => txt([(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2 - 0.45], s.use, { size: 's', role: 'note' })),
  dot15(),
  txt([7.5, 12.9], `Z1 FIRESAFETY ${f2(areaB(ZONES.Z1.outline))}`, { role: 'accent' }),
  txt([18.5, 12.9], `Z2 ${f2(areaB(ZONES.Z2.outline))}`, { role: 'accent' }),
  txt([24, 12.9], 'Z3 L1~L3', { role: 'accent' }),
  txt([15, -0.8], `가로지름: C (${f2(covC1)} | ${f2(covC2)})`, { role: 'note' }),
];
function dot15() { return { kind: 'dot', at: [15, 6.0], role: 'accent' }; }

// F3 편집: 칸막이벽 x 15 → 16
const half = (shapes) => shapes.map((s) => shift(s, 0.4, 0.6));
const z4edge = (loops, role = 'accent') => loops.map((l) => pl([...l, l[0]].map((p) => [r2(p[0]), r2(p[1])]), role));
const F3a = half([
  ...planBase(15),
  poly(R(inset([0, 0, 15, 5.2], 0.3)), 'zone'),
  zoneEdge(inset(ZONES.Z1.outline, 0.15)),
  txt([7.5, 13.4], 'Z1 윤곽 · Z4 = R1+R2', { role: 'accent' }),
]);
const F3b = half([
  ...planBase(XW),
  pl([[15, 0], [15, 5.2]], 'ghost'),
  poly(R(inset([0, 0, XW, 5.2], 0.3)), 'zone'),
  txt([8, 13.4], `Z4 따라감 ${f2(footArea(D4b))}`, { role: 'accent' }),
  arrow([[14.2, 2.6], [16.6, 2.6]], 'accent'),
]);
const F3c = half([
  ...planBase(XW),
  zoneEdge(inset(ZONES.Z1.outline, 0.15)),
  poly(R(interBox), 'zone'),
  { kind: 'dot', at: [15, 6.0], role: 'accent' },
  { kind: 'dot', at: [15, 2.6], role: 'accent' },
  pl([[15, 0], [15, 5.2]], 'accent'),
  txt([8, 13.4], `Z1 그대로 · R2 ${f2(r3cov.cov)} 걸침`, { role: 'accent' }),
  txt([20, -0.7], `INTERFERENCE ${f2(inter1)}`, { role: 'accent' }),
]);

// F4 표지와 구역: 같은 평면 세 겹
const F4a = half([
  ...planBase(15, false),
  ...Object.entries(plan()).map(([id, s]) => txt([(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2], id === 'ST' ? '계단실' : s.use, { size: 's' })),
  txt([13, 13.4], '실마다 값 하나', { role: 'note' }),
]);
const F4b = half([
  ...planBase(15),
  poly(R(inset(ZONES.Z1.outline, 0.3)), 'zone'),
  poly(R(inset(ZONES.Z2.outline, 0.3)), 'zone'),
  poly(R(inset([22, 0, 26, 12], 0.3)), 'zone'),
  txt([13, 13.4], 'FIRESAFETY: 층을 덮음', { role: 'accent' }),
]);
const F4c = half([
  ...planBase(15),
  poly(R(inset([0, 0, 15, 5.2], 0.3)), 'zone'),
  txt([13, 13.4], 'OCCUPANCY: 일부만', { role: 'accent' }),
  txt([19, -0.7], 'R1 → Z1 + Z4', { role: 'note' }),
]);

// F5 단면(y = 3 에서 자른 긴 단면, x 0~26): 층을 넘는 구역
const secBase = () => {
  const S = [];
  for (const L of [...LEVELS.map((l) => l.z), ROOF]) S.push(poly(rect(0, L - 0.2, 26, L), 'cut'));
  for (const L of LEVELS) for (const x of [0, 8, 15, 22, 26]) S.push(poly(rect(x - T / 2, L.z, x + T / 2, L.z + 3.4), 'cut'));
  for (const L of LEVELS) S.push(txt([-1.0, L.z + 1.7], L.id, { size: 's' }));
  return S;
};
const secZone = (x0, x1, z0, z1, role = 'zone') => poly(rect(x0 + 0.3, z0 + 0.15, x1 - 0.3, z1 - 0.35), role);
const F5a = [
  ...secBase(),
  ...LEVELS.flatMap((L) => [secZone(0, 15, L.z, L.z + 3.6), secZone(15, 22, L.z, L.z + 3.6)]),
  poly(rect(22.3, 0.15, 25.7, ROOF - 0.35), 'zone'),
  txt([24, 12.0], 'Z3 L1~L3', { role: 'accent' }),
  txt([11, 12.0], '층마다 구획', { role: 'accent' }),
];
const F5b = [
  ...secBase(),
  secZone(0, 15, 0, 3.6),
  poly(rect(0.3, 3.75, 7.7, 10.45), 'zone'),
  pl([[0.3, 7.0], [3.0, 7.0]], 'beyond'),
  txt([4, 12.0], 'Z5 L2~L3', { role: 'accent' }),
  txt([7.5, 1.7], 'Z4', { role: 'accent' }),
];
const F5c = [
  ...secBase(),
  poly(rect(0.3, 3.75, 21.7, 10.45), 'zone'),
  txt([11, 12.0], 'Z6 L2~L3 · 경고', { role: 'accent' }),
  txt([11, 5.4], '수직 표지 없음', { role: 'note' }),
];

// F6 바닥면적 검사(평면, 같은 축척)
const F6a = half([...planBase(15, false), poly(R(inset([0, 0, 22, 12], 0.3)), 'zone'), txt([11, 6.0], `${f2(aAll)} ≤ 1000`, { role: 'accent' }), txt([13, 13.4], '10층 이하', { role: 'note' })]);
const F6b = half([...planBase(15, false), poly(R(inset([0, 0, 22, 12], 0.3)), 'zone'), txt([11, 6.0], `${f2(aAll)} > 200`, { role: 'accent' }), txt([13, 13.4], '11층 이상 · 경고', { role: 'note' })]);
const F6c = half([...planBase(15, false), poly(R(inset(ZONES.Z1.outline, 0.3)), 'zone'), poly(R(inset(ZONES.Z2.outline, 0.3)), 'zone'), txt([7.5, 6.0], `${f2(areaB(ZONES.Z1.outline))}`, { role: 'accent' }), txt([18.5, 6.0], `${f2(areaB(ZONES.Z2.outline))}`, { role: 'accent' }), txt([13, 13.4], '11층 이상 · 나눔', { role: 'note' })]);

const figures = [
  { id: 'F1', view: 'diagram', width: 18, height: 11, caption: `그림 1. IFC 가 구역을 적는 두 방식과 우리 구역의 두 원본. 왼쪽 IfcZone 은 실(과 다른 구역)의 묶음이고 자기 형상이 없으며 IfcRelAssignsToGroup 으로 구성원을 받는다 [C6, C7, C9]. 오른쪽 IfcSpatialZone 은 자기 배치와 형상을 가질 수 있고, 실과 요소를 IfcRelReferencedInSpatialStructure 로 가리키며, 자신도 층 같은 공간 요소에게 같은 관계로 참조된다 [C1, C3, C12]. 우리 구역은 한 클래스(IfcSpatialZone)로 내보내되 원본을 둘 중 하나로 받는다: 실 목록(members, 흐린 화살표)이거나 자기 윤곽(outline). 원문 도판 없이 원문 서술에서 재구성했다.`, shapes: F1 },
  { id: 'F2', view: 'plan', wide: true, width: 27, height: 15, caption: `그림 2. 시험 장면 L1 평면(가상 예, 외곽 축 26×12, 세 층 같은 평면). 실 일곱(R1~R5, 복도 C, 계단실 ST)에 실 용도 표지(D-032)가 하나씩 붙는다. 방화구획 Z1·Z2 는 자기 윤곽으로 적은 구역(파란 선)이고, 계단실 구획 Z3 은 실 목록 [ST@L1, ST@L2, ST@L3] 으로 적은 구역(채움)이다. Z1 은 R1·R2·R4 를 온전히 덮고 복도를 ${f2(covC1)} 만큼, Z2 는 R3·R5 와 복도 ${f2(covC2)} 를 덮는다(검사 K1~K3). 복도 위의 점은 구획선이 실을 가로지르는 자리이고, 그 자리에 방화문·셔터 같은 경계 요소가 있어야 한다는 검사 항목이 생긴다(우리 해석).`, shapes: F2.map((s) => shift(s, 0.6, 1.4)) },
  { id: 'F3', view: 'plan', wide: true, flow: true, caption: `그림 3. 칸막이벽(R2|R3)을 x 15 → 16 으로 옮기면 두 원본이 다르게 움직인다. (a) 옮기기 전: Z1 은 자기 윤곽 0~15, Z4(임대 단위)는 실 목록 [R1, R2]. (b) 실 목록 구역 Z4 는 레코드가 그대로이고 발자국이 벽을 따라가 78.00 → ${f2(footArea(D4b))} 이 된다(K5). (c) 자기 윤곽 구역 Z1 은 그대로라 넓어진 R2 를 가로지르게 되고(R2 의 ${f2(r3cov.cov)} 만 Z1 안)(가로지름 1 → 2, K6), 종류가 다른 Z4 와 Z2 가 ${f2(inter1)} m² 겹쳐 INTERFERENCE 구역이 파생된다(K7, 채움). 우리 말로 바꾸면, 실 경계를 따라가는 구역은 실 목록이, 벽과 무관한 구역은 자기 윤곽이 원본으로 맞다 [C2, C4, C11].`, panels: [
    { title: '전', width: 27, height: 15.4, shapes: F3a },
    { title: 'Z4 실 목록', width: 27, height: 15.4, shapes: F3b },
    { title: 'Z1 자기 윤곽', width: 27, height: 15.4, shapes: F3c },
  ] },
  { id: 'F4', view: 'plan', wide: true, caption: `그림 4. 같은 평면의 세 겹. (a) 실 용도 표지: 실마다 값 하나(거실·비거실·복도·계단실), 실 경계를 넘지 않는다 [C17, C18]. (b) FIRESAFETY 구역: 층을 빈틈없이 나누고 복도를 가로지른다. (c) OCCUPANCY 구역(임대 단위 Z4): 일부 실만 묶는다. R1 은 표지 하나와 구역 둘(Z1, Z4)을 함께 갖는다(K14). 우리 분류에서는 '실 하나에 값 하나이고 실 경계를 넘지 않는 것'은 표지, '여러 실에 걸치거나 겹치거나 실 경계를 가로지르는 것'은 구역이다.`, panels: [
    { title: '표지', width: 27, height: 15.4, shapes: F4a },
    { title: 'FIRESAFETY', width: 27, height: 15.4, shapes: F4b },
    { title: 'OCCUPANCY', width: 27, height: 15.4, shapes: F4c },
  ] },
  { id: 'F5', view: 'section', wide: true, caption: `그림 5. 층을 넘는 구역(y 3 에서 자른 긴 단면, 레벨 L1 0.00 · L2 3.60 · L3 7.20). (a) 방화구획은 층마다 따로이고(매층 구획 [C21]), 계단실 구획 Z3 만 수직 표지(vertical)를 달고 L1~L3 을 하나로 넘는다(K8, K12). (b) 복층 세대 Z5 는 실 목록 [R1@L2, R1@L3] 에서 레벨 범위 L2~L3 이 파생된다(K9). IFC 로 낼 때 Z3 은 IfcSpatialZone 하나이고, 층 셋이 각각 IfcRelReferencedInSpatialStructure 로 참조한다(K10) [C3, C4, C5]. (c) 자기 윤곽으로 두 층을 덮은 FIRESAFETY 구역 Z6 은 수직 표지가 없어 매층 구획 경고를 받는다(K11).`, panels: [
    { title: '방화구획 · 계단실', width: 28, height: 13.2, shapes: F5a.map((s) => shift(s, 1.6, 0.4)) },
    { title: '복층 세대', width: 28, height: 13.2, shapes: F5b.map((s) => shift(s, 1.6, 0.4)) },
    { title: '잘못 적은 구획', width: 28, height: 13.2, shapes: F5c.map((s) => shift(s, 1.6, 0.4)) },
  ] },
  { id: 'F6', view: 'plan', wide: true, caption: `그림 6. 법령은 FIRESAFETY 구역의 칸이 아니라 검사다(수치는 모두 2차자료). 한 층 전체(복도·실 0~22 × 0~12 = ${f2(aAll)} m²)를 한 구획으로 적으면 (a) 10층 이하 층에서는 1,000 m² 이내라 통과하고 [C19], (b) 11층 이상 층에서는 200 m² 를 넘어 경고를 받는다 [C20]. (c) x 15 에서 나누면 ${f2(areaB(ZONES.Z1.outline))} · ${f2(areaB(ZONES.Z2.outline))} 로 통과한다(K13). 자동식 소화설비가 있으면 한도가 세 배다 [C19, C20].`, panels: [
    { title: '10층 이하', width: 27, height: 15.4, shapes: F6a },
    { title: '11층 이상', width: 27, height: 15.4, shapes: F6b },
    { title: '나눔', width: 27, height: 15.4, shapes: F6c },
  ] },
];

// ---------- data.json ----------
const article = load(join(DIR, 'article.json'));
const vars = {
  '{{covC1}}': f2(covC1), '{{covC2}}': f2(covC2), '{{z4b}}': f2(footArea(D4b)), '{{r2cov}}': f2(r3cov.cov), '{{inter1}}': f2(inter1),
  '{{aAll}}': f2(aAll), '{{nChecks}}': checks.length,
};
let text = JSON.stringify(article);
for (const [k, v] of Object.entries(vars)) text = text.split(k).join(String(v));
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
const data = JSON.parse(text);
data.figures = figures;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
const derivedOut = Object.fromEntries(Object.entries(D).map(([id, d]) => [id, { levels: d.levels, full: d.full, partial: d.partial.map((p) => ({ id: p.id, cov: r2(p.cov) })), area_by_level: Object.fromEntries(Object.entries(perLevelArea(d)).map(([k, v]) => [k, r2(v)])) }]));
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  checks, zones: ZONES, derived: derivedOut,
  edit_wall_x16: { Z4_area: r2(footArea(D4b)), Z1_crossings: D1b.crossings, Z2_full: D2b.full, interference: { box: interBox.map(r2), area: r2(inter1) } },
  ifc_export_Z3: ex3, fire_checks: { Z6: w6, whole_floor_264: { floor3: wLow, floor12: wHigh } },
}, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
