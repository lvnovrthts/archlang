#!/usr/bin/env node
// #122 가구 깊이 조사 ①: 종류와 종류별 속성(치수, 쓰는 자리, 벽에 붙는 쪽).
// 가구마다 몸체와 쓰는 자리를 같은 축척으로 그리고, 쓰는 자리 겹침 규칙(첫 표)으로 침실·부엌·#114 세대를 검사한다.
// 엔진 코드가 아니다(0단계). 숫자의 출처는 아래 주장 번호(C). data.json 전체와 results.json 을 쓴다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dims } from '../2026-12-22-stairhall-slab-type-card/slab.mjs';
import { CASES } from '../2026-12-22-stairhall-slab-type-card/cases.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const IN = (v) => r2(v * 0.0254); // 인치 → m
const checks = [];
const check = (name, pass, got) => checks.push({ name, pass: !!pass, got });

// ---- 0. 값 (법규 팩·모듈 자리, ADR-0058). 괄호는 주장 번호 ----
const KBA = { // NKBA Kitchen Planning Guidelines (원문확인)
  aisle1: IN(42), aisleN: IN(48), // C14
  walk: IN(36), // C15
  seatNoTraffic: IN(32), seatEdgePast: IN(36), seatWalkPast: IN(44), seatWheel: IN(60), // C16
  diner: [IN(24), IN(18)], tableH: IN(30), // C17
  landSink: [IN(24), IN(18)], landCook: [IN(12), IN(15)], landFridge: IN(15), // C18
  leg: [IN(48), IN(108)], legSum: IN(312), // C19 (4 ft, 9 ft, 26 ft)
  dwToSink: IN(36), dwStand: IN(21), // C20
  clearFloor: [IN(30), IN(48)], // C21
};
const ACC = { stall: [1.4, 1.8], wcSide: 0.75, basinTop: 0.85, kneeH: 0.65, bedSide: 1.2, bedH: [0.4, 0.45], turn: 1.5, workTop: [0.7, 0.9], kneeD: 0.45 }; // C22~C25 (2차자료)
const EST = { // 추정(C42~C45)
  bed2: [1.5, 2.0], bed1: [1.0, 2.0], sofa: [2.2, 0.9], ctable: [1.0, 0.5], dtable: [1.4, 0.8], chair: 0.45, desk: [1.2, 0.6],
  ward: [1.8, 0.6], shelf: [0.9, 0.3], counterD: 0.6, counterH: 0.85, fridge: [0.9, 0.9], washer: [0.6, 0.65], bath: [1.5, 0.75], basin: [0.6, 0.45], wc: [0.4, 0.7], sink: 0.8, cooker: 0.6,
  bedSide: 0.6, bedFoot: 0.6, wardFront: 0.9, shelfFront: 0.75, washerFront: 0.9, basinFront: 0.75, wcFront: 0.6, bathFront: 0.6, sofaFront: 0.45, deskBack: 0.9, door: 0.9,
};

// ---- 1. 기하 도우미 ----
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2));
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: at.map(r2), text: t, size: 's', ...o });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [a.map(r2), b.map(r2)], offset, ...(t ? { text: t } : {}) });
const mv = (dx, dy) => (s) => {
  const m = (p) => [r2(p[0] + dx), r2(p[1] + dy)];
  const o = { ...s };
  if (s.points) o.points = s.points.map(m);
  if (s.at) o.at = m(s.at);
  if (s.labelAt) o.labelAt = m(s.labelAt);
  if (s.textAt) o.textAt = m(s.textAt);
  return o;
};
const bbox = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
const isect = (A, B) => { const a = bbox(A), b = bbox(B); const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]), x1 = Math.min(a[2], b[2]), y1 = Math.min(a[3], b[3]); return x1 - x0 > 1e-6 && y1 - y0 > 1e-6 ? rect(x0, y0, x1, y1) : null; };
const inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const rectIn = (R, P) => { const [x0, y0, x1, y1] = bbox(R); const e = 0.01; return [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e], [(x0 + x1) / 2, (y0 + y1) / 2]].every((p) => inside(p, P)); };
const arcPts = (c, R, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)]; });

// ---- 2. 쓰는 자리 겹침 규칙(표 3 의 기계 판) ----
// 자리 종류: rest(앉고 눕는 데 붙은 자리), reach(열고 꺼내는 자리), work(서서 일하는 자리), pass(지나는 길), turn(휠체어 회전), door(실 문 열림)
const ZT = { rest: '앉고 눕는 자리', reach: '열고 꺼내는 자리', work: '서서 일하는 자리', pass: '지나는 길', turn: '휠체어 회전', door: '문 열림' };
const DENY = new Set(['work|rest', 'pass|rest', 'pass|work']);
const zoneClash = (a, b) => DENY.has(`${a}|${b}`) || DENY.has(`${b}|${a}`);
// items: { id, room, body: rect|null, zones: [{ r, t }], group }
function judge(items, rooms) {
  const bad = [];
  for (const it of items) {
    if (it.body && rooms && !rectIn(it.body, rooms[it.room])) bad.push({ kind: '몸체가 실 밖', a: it.id, r: it.body });
    for (const z of it.zones) if (rooms && !rectIn(z.r, rooms[it.room])) bad.push({ kind: '쓰는 자리가 실 밖', a: it.id, r: z.r });
  }
  for (let i = 0; i < items.length; i++) for (let j = 0; j < items.length; j++) {
    if (i === j) continue;
    const A = items[i], B = items[j];
    const same = A.group && A.group === B.group;
    if (j > i && A.body && B.body && !same) { const x = isect(A.body, B.body); if (x) bad.push({ kind: '몸체 × 몸체', a: A.id, b: B.id, r: x }); }
    if (A.body && !same) for (const z of B.zones) { const x = isect(A.body, z.r); if (x) bad.push({ kind: `몸체 × ${ZT[z.t]}`, a: A.id, b: B.id, r: x }); }
    if (j > i && !same) for (const za of A.zones) for (const zb of B.zones) if (zoneClash(za.t, zb.t)) { const x = isect(za.r, zb.r); if (x) bad.push({ kind: `${ZT[za.t]} × ${ZT[zb.t]}`, a: A.id, b: B.id, r: x }); }
  }
  return bad;
}
const drawItems = (items, o = {}) => {
  const S = [];
  for (const it of items) for (const z of it.zones) S.push(poly(z.r, z.t === 'door' || z.t === 'turn' ? 'ghost' : 'zone'));
  for (const it of items) if (it.body) S.push(poly(it.body, 'mass', o.labels && it.label ? { label: it.label, ...(it.labelAt ? { labelAt: it.labelAt } : {}) } : {}));
  return S;
};

// ---- 3. 표 1 종류표 (주거 우선) ----
const KINDS = [
  // [행위, 종류, IFC, 몸체 w×d(m), 높이, 쓰는 자리, 벽에 붙는 쪽, 문·창·설비, 근거]
  ['눕기', '2인 침대', 'IfcFurniture BED', `${EST.bed2.join('×')}`, '0.40~0.45(휠체어)', `양옆 ${EST.bedSide}(최소 ${IN(24)}, 편히 ${IN(36)}) · 발치 ${EST.bedFoot}; 휠체어 쪽 ${ACC.bedSide} + 회전 ${ACC.turn}×${ACC.turn}`, '머리', '문 열림과 몸체 안 겹침', 'C4, C24, C27, C42, C45'],
  ['눕기', '1인 침대', 'IfcFurniture BED', `${EST.bed1.join('×')}`, '—', `한쪽 ${EST.bedSide} · 발치 ${EST.bedFoot}`, '머리 + 긴 변 하나', '—', 'C4, C27, C42'],
  ['앉기·쉬기', '소파', 'IfcFurniture SOFA', `${EST.sofa.join('×')}`, '—', `앞 ${EST.sofaFront}(거실 탁자까지 ${IN(16)}~${IN(18)}), 주 통로 ${IN(36)} 별도`, '등(또는 자유)', '마주 보는 자리까지 2.1~2.7 이내', 'C4, C28, C43'],
  ['앉기·쉬기', '의자', 'IfcFurniture CHAIR', `${EST.chair}×${EST.chair}`, '—', '식탁·책상의 쓰는 자리에 든다', '—', '—', 'C4, C43'],
  ['먹기·일하기', '4인 식탁', 'IfcFurniture TABLE', `${EST.dtable.join('×')}`, `${KBA.tableH}`, `의자 뒤(식탁 끝에서) ${KBA.seatNoTraffic} · 비껴 지남 ${KBA.seatEdgePast} · 걸어 지남 ${KBA.seatWalkPast} · 휠체어 ${KBA.seatWheel}; 1인 폭 ${KBA.diner[0]} × 무릎 ${KBA.diner[1]}`, '없음(짧은 변 하나 가능)', '—', 'C16, C17, C43'],
  ['먹기·일하기', '책상', 'IfcFurniture DESK', `${EST.desk.join('×')}`, `상판 ${ACC.workTop.join('~')}(휠체어)`, `의자 뒤 ${EST.deskBack}(집, ${IN(36)}) · 사무 ${IN(48)}; 휠체어 무릎 높이 ${ACC.kneeH} 깊이 ${ACC.kneeD}`, '앞(상판 뒤)', '창 옆이면 빛이 왼쪽에서(관행)', 'C25, C29, C43'],
  ['담기', '장(옷장·붙박이장)', 'IfcFurniture USERDEFINED(종류값 없음) · IsBuiltIn', `${EST.ward.join('×')}`, '~2.4', `앞 ${EST.wardFront}(문짝 0.45 + 서는 자리)`, '등', '붙박이면 벽과 연결 관계', 'C2, C3, C9, C45'],
  ['담기', '책장·TV 장', 'IfcFurniture SHELF', `${EST.shelf.join('×')}`, '—', `앞 ${EST.shelfFront}`, '등', '—', 'C3, C43, C45'],
  ['조리', '조리대(하부장)', 'IfcFurniture USERDEFINED(종류값 없음)', `길이 × ${EST.counterD}`, `${EST.counterH}`, `작업 통로 ${KBA.aisle1}(1인) · ${KBA.aisleN}(여럿)`, '등', '개수대·가열대를 품는다', 'C3, C14, C44'],
  ['조리', '개수대', 'IfcSanitaryTerminal SINK', `${EST.sink}×${EST.counterD}`, `${EST.counterH}`, `양옆 놓는 자리 ${KBA.landSink.join(' / ')}`, '등', '배수(+급수 꼭지 내포)', 'C11, C12, C18'],
  ['조리', '가열대', 'IfcElectricAppliance ELECTRICCOOKER', `${EST.cooker}×${EST.counterD}`, `${EST.counterH}`, `양옆 놓는 자리 ${KBA.landCook.join(' / ')}`, '등', '전기(가스는 별도)', 'C13, C18'],
  ['조리', '냉장고', 'IfcElectricAppliance FRIDGE_FREEZER', `${EST.fridge.join('×')}`, '~1.8', `앞 바닥 ${KBA.clearFloor.join('×')} · 옆 놓는 자리 ${KBA.landFridge}`, '등', '전기', 'C13, C18, C21, C44'],
  ['조리', '식기세척기', 'IfcElectricAppliance DISHWASHER', '0.6×0.6', `${EST.counterH}`, `개수대에서 ${KBA.dwToSink} 안 · 직각 가구와 ${KBA.dwStand} 띄움`, '등(조리대 안)', '급배수·전기', 'C13, C20'],
  ['씻기·용변', '세면기', 'IfcSanitaryTerminal WASHHANDBASIN', `${EST.basin.join('×')}`, `상단 ≤ ${ACC.basinTop}, 하단 ≥ ${ACC.kneeH}(휠체어)`, `앞 ${EST.basinFront}`, '등', '냉·온수 + 배수', 'C11, C23, C45'],
  ['씻기·용변', '변기', 'IfcSanitaryTerminal TOILETPAN', `${EST.wc.join('×')}`, '—', `앞 ${EST.wcFront}; 휠체어 칸 ${ACC.stall.join('×')} · 옆 ${ACC.wcSide}`, '등', '냉수 + 배수', 'C11, C22, C45'],
  ['씻기·용변', '욕조·샤워', 'IfcSanitaryTerminal BATH · SHOWER', `${EST.bath.join('×')}`, '—', `긴 변 앞 ${EST.bathFront}`, '등 + 짧은 변 둘', '배수(꼭지는 내포)', 'C11, C12, C44, C45'],
  ['세탁', '세탁기', 'IfcElectricAppliance WASHINGMACHINE', `${EST.washer.join('×')}`, '—', `앞 ${EST.washerFront}`, '등', '급수·배수·전기', 'C13, C44, C45'],
];
const OTHER = [
  ['업무', '칸막이 · 작업면 · 선반 틀', 'IfcSystemFurnitureElement PANEL · WORKSURFACE · SUBRACK (가구 안에 집합)', 'C5, C6'],
  ['업무', '서류장 · 기술 캐비닛', 'IfcFurniture FILECABINET · TECHNICALCABINET', 'C3'],
  ['상업', '진열대 · 계산대', 'IfcFurniture SHELF · USERDEFINED', 'C3'],
  ['상업', '자판기', 'IfcElectricAppliance VENDINGMACHINE', 'C13'],
];

// ---- 4. F1 분류도 ----
const F1 = (() => {
  const S = [];
  const rows = [
    ['눕기', '2인 · 1인 침대', ['IfcFurniture', 'BED'], false],
    ['앉기·쉬기', '소파 · 의자 · 거실 탁자', ['IfcFurniture', 'SOFA · CHAIR · TABLE'], false],
    ['먹기·일하기', '식탁 · 책상', ['IfcFurniture', 'TABLE · DESK'], false],
    ['담기', '장 · 책장 · 서류장', ['IfcFurniture SHELF · FILECABINET', '장 = USERDEFINED'], true],
    ['조리·세탁', '조리대 · 개수대 · 가열대 · 냉장고', ['조리대 = Furniture USERDEFINED', 'SINK · ELECTRICCOOKER · FRIDGE'], true],
    ['씻기·용변', '세면기 · 변기 · 욕조', ['IfcSanitaryTerminal', 'WASHHANDBASIN · TOILETPAN · BATH'], false],
    ['업무(이름만)', '칸막이 · 작업면', ['IfcSystemFurnitureElement', 'PANEL · WORKSURFACE'], false],
  ];
  const H = rows.length * 1.3 + 0.7;
  S.push(text([1.2, H - 0.35], '행위'), text([5.6, H - 0.35], '종류(주거)'), text([12.6, H - 0.35], 'IFC 4.3'));
  rows.forEach(([a, b, [c1, c2], gap], i) => {
    const y1 = H - 0.8 - i * 1.3, y0 = y1 - 1.0;
    S.push(poly(rect(0, y0, 2.4, y1), 'mass'), text([1.2, (y0 + y1) / 2], a));
    S.push(poly(rect(3.0, y0, 8.2, y1), 'space'), text([5.6, (y0 + y1) / 2], b));
    S.push(poly(rect(8.8, y0, 16.4, y1), gap ? 'zone' : 'mass'), text([12.6, y0 + 0.68], c1), text([12.6, y0 + 0.3], c2));
    S.push(arrow([[2.45, (y0 + y1) / 2], [2.95, (y0 + y1) / 2]], 'note'), arrow([[8.25, (y0 + y1) / 2], [8.75, (y0 + y1) / 2]], 'note'));
  });
  return { id: 'F1', view: 'diagram', wide: true, width: 16.5, height: H, shapes: S };
})();

// ---- 5. F2 같은 축척 카탈로그 ----
// 가구 하나: 벽 띠(cut) + 몸체(mass) + 쓰는 자리(zone) + 이름. 지역 좌표의 원점은 벽 안쪽 선 왼쪽 끝, 가구는 y<0 쪽으로 놓인다.
const WALL = 0.12;
const wallStrip = (x0, x1) => poly(rect(x0, 0, x1, WALL), 'cut');
const wallStripV = (x, y0, y1) => poly(rect(x - WALL, y0, x, y1), 'cut');
const CAT = [];
const item = (name, w, shapes, h) => CAT.push({ name, w, h, shapes });
{ // 2인 침대
  const [bw, bl] = EST.bed2, s = EST.bedSide, f = EST.bedFoot, S = [];
  S.push(wallStrip(-0.1, bw + 2 * s + 0.1));
  S.push(poly(rect(0, -bl, s, 0), 'zone'), poly(rect(s + bw, -bl, 2 * s + bw, 0), 'zone'), poly(rect(0, -bl - f, 2 * s + bw, -bl), 'zone'));
  S.push(poly(rect(s, -bl, s + bw, 0), 'mass'), poly(rect(s + 0.1, -0.5, s + bw - 0.1, -0.1), 'beyond'));
  S.push(dim([0, -bl + 0.3], [s, -bl + 0.3], 0, String(s)));
  item('2인 침대', bw + 2 * s, S, bl + f);
}
{ // 1인 침대: 머리와 왼쪽 긴 변이 벽
  const [bw, bl] = EST.bed1, s = EST.bedSide, f = EST.bedFoot, S = [];
  S.push(wallStrip(-WALL, bw + s + 0.1), wallStripV(0, -bl - f, 0));
  S.push(poly(rect(bw, -bl, bw + s, 0), 'zone'), poly(rect(0, -bl - f, bw + s, -bl), 'zone'));
  S.push(poly(rect(0, -bl, bw, 0), 'mass'), poly(rect(0.1, -0.5, bw - 0.1, -0.1), 'beyond'));
  item('1인 침대', bw + s, S, bl + f);
}
{ // 장
  const [w, d] = EST.ward, S = [];
  S.push(wallStrip(-0.1, w + 0.1));
  S.push(poly(rect(0, -d - EST.wardFront, w, -d), 'zone'));
  S.push(poly(rect(0, -d, w, 0), 'mass'));
  for (let k = 0; k < 4; k++) { const x = k * 0.45; S.push(line([[x, -d], ...arcPts([x, -d], 0.45, 0, -Math.PI / 2, 6).slice(1)].map((p) => p), 'opening')); }
  S.push(dim([w, -d], [w, -d - EST.wardFront], 0.25, String(EST.wardFront)));
  item('장(붙박이)', w, S, d + EST.wardFront);
}
{ // 책상 + 의자
  const [w, d] = EST.desk, S = [];
  S.push(wallStrip(-0.1, w + 0.1));
  S.push(poly(rect(0, -d - EST.deskBack, w, -d), 'zone'));
  S.push(poly(rect(0, -d, w, 0), 'mass'), poly(rect(0.37, -d - 0.5, 0.83, -d + 0.05), 'mass'));
  S.push(dim([w, -d], [w, -d - EST.deskBack], 0.25, String(EST.deskBack)));
  item('책상', w, S, d + EST.deskBack);
}
{ // 식탁 세트: 벽 없음. 긴 변 양쪽에 의자 둘씩, 의자 뒤 쓰는 자리 = 식탁 끝에서 0.81
  const [w, d] = EST.dtable, z = KBA.seatNoTraffic, c = EST.chair, S = [];
  S.push(poly(rect(0, -z, w, 0), 'zone'), poly(rect(0, -z - d - z, w, -z - d), 'zone'));
  S.push(poly(rect(0, -z - d, w, -z), 'mass'));
  for (const cx of [w / 4, (3 * w) / 4]) { S.push(poly(rect(cx - c / 2, -z + 0.05, cx + c / 2, -z + 0.05 + c), 'mass')); S.push(poly(rect(cx - c / 2, -z - d - 0.05 - c, cx + c / 2, -z - d - 0.05), 'mass')); }
  item('4인 식탁', w, S, 2 * z + d);
}
{ // 소파 + 거실 탁자
  const [w, d] = EST.sofa, [tw, td] = EST.ctable, g = EST.sofaFront, S = [];
  S.push(wallStrip(-0.1, w + 0.1));
  S.push(poly(rect(0, -d - g, w, -d), 'zone'));
  S.push(poly(rect(0, -d, w, 0), 'mass'), poly(rect((w - tw) / 2, -d - g - td, (w + tw) / 2, -d - g), 'mass'));
  S.push(poly(rect(0, -d - g - td - KBA.walk, w, -d - g - td), 'ghost'));
  item('소파 · 거실 탁자', w, S, d + g + td + KBA.walk);
}
{ // 책장
  const [w, d] = EST.shelf, S = [];
  S.push(wallStrip(-0.1, w + 0.1));
  S.push(poly(rect(0, -d - EST.shelfFront, w, -d), 'zone'), poly(rect(0, -d, w, 0), 'mass'));
  item('책장', w, S, d + EST.shelfFront);
}
{ // 냉장고: 앞 바닥 0.76×1.22
  const [w, d] = EST.fridge, [cw, cd] = KBA.clearFloor, S = [];
  S.push(wallStrip(-0.1, w + 0.1));
  S.push(poly(rect((w - cw) / 2, -d - cd, (w + cw) / 2, -d), 'zone'), poly(rect(0, -d, w, 0), 'mass'));
  S.push(dim([w, -d], [w, -d - cd], 0.25, String(cd)));
  item('냉장고', w, S, d + cd);
}
// 부엌 일자: 냉장고 | 놓는 자리 0.46 | 개수대 | 0.61 | 가열대 | 0.38 + 작업 통로 1.07
const RUN = (() => {
  const segs = [['냉장고', EST.fridge[0], 'mass'], ['', KBA.landSink[1], 'land'], ['개수대', EST.sink, 'mass'], ['', KBA.landSink[0], 'land'], ['가열대', EST.cooker, 'mass'], ['', KBA.landCook[1], 'land']];
  let x = 0; const out = [];
  for (const [n, w, t] of segs) { out.push({ n, x0: x, x1: x + w, t }); x += w; }
  return { segs: out, len: r2(x) };
})();
{
  const S = [], d = EST.counterD, L = RUN.len;
  S.push(wallStrip(-0.1, L + 0.1));
  S.push(poly([[0, -EST.fridge[1]], [EST.fridge[0], -EST.fridge[1]], [EST.fridge[0], -d], [L, -d], [L, -d - KBA.aisle1], [0, -d - KBA.aisle1]], 'zone'));
  S.push(poly(rect(EST.fridge[0], -d, L, 0), 'beyond'));
  for (const s of RUN.segs) {
    if (s.n === '냉장고') S.push(poly(rect(s.x0, -EST.fridge[1], s.x1, 0), 'mass'));
    else if (s.t === 'mass') S.push(poly(rect(s.x0, -d + 0.05, s.x1, -0.05), 'mass'));
    else S.push(poly(rect(s.x0, -d + 0.05, s.x1, -0.05), 'zone'));
  }
  S.push(text([EST.fridge[0] / 2, -d - KBA.aisle1 - 0.3], '냉장고'));
  S.push(text([(RUN.segs[2].x0 + RUN.segs[2].x1) / 2, -0.3], '개수대'), text([(RUN.segs[4].x0 + RUN.segs[4].x1) / 2, -0.3], '가열대'));
  S.push(dim([L, -d], [L, -d - KBA.aisle1], 0.25, String(KBA.aisle1)));
  item(`부엌 일자 ${RUN.len}`, L, S, d + KBA.aisle1);
}
{ // 세면기 + 변기 (+ 휠체어 칸 윤곽)
  const S = [], [bw, bd] = EST.basin, [ww, wd] = EST.wc;
  S.push(wallStrip(-0.1, 2.3));
  S.push(poly(rect(0, -bd - EST.basinFront, bw, -bd), 'zone'), poly(rect(0, -bd, bw, 0), 'mass'));
  const x = 1.25;
  S.push(poly(rect(x, -wd - EST.wcFront, x + ww, -wd), 'zone'), poly(rect(x + ww, -wd, x + ww + ACC.wcSide, 0), 'zone'), poly(rect(x, -wd, x + ww, 0), 'mass'));
  S.push(poly(rect(x - 0.25, -ACC.stall[1], x - 0.25 + ACC.stall[0], 0), 'ghost'));
  S.push(text([bw / 2, -bd - EST.basinFront - 0.3], '세면기'), text([x + ww / 2 + 0.2, -ACC.stall[1] - 0.3], '변기'));
  item('세면기 · 변기', 2.2, S, ACC.stall[1]);
}
{ // 욕조(긴 변 앞)
  const S = [], [w, d] = EST.bath;
  S.push(wallStrip(-0.1, w + 0.1), wallStripV(0, -d - 0.1, 0));
  S.push(poly(rect(0, -d - EST.bathFront, w, -d), 'zone'), poly(rect(0, -d, w, 0), 'mass'), poly(rect(0.1, -d + 0.1, w - 0.1, -0.1), 'beyond'));
  item('욕조', w, S, d + EST.bathFront);
}
const F2 = (() => {
  const S = [], CW = 3.6, CH = 3.75, cols = 4;
  const order = ['2인 침대', '1인 침대', '장(붙박이)', '책상', '4인 식탁', '소파 · 거실 탁자', '책장', '냉장고', `부엌 일자 ${RUN.len}`, '세면기 · 변기', '욕조'];
  let ci = 0;
  const rowsN = 3, H = rowsN * CH;
  for (const n of order) {
    const it = CAT.find((c) => c.name === n);
    const span = it.w > CW - 0.3 ? 2 : 1;
    if ((ci % cols) + span > cols) ci += cols - (ci % cols);
    const col = ci % cols, row = Math.floor(ci / cols);
    const cx = col * CW + (span * CW - it.w) / 2, top = H - row * CH - 0.25;
    S.push(...it.shapes.map(mv(cx, top - WALL)));
    S.push(text([col * CW + (span * CW) / 2, top - CH + 0.42], n));
    ci += span;
  }
  return { id: 'F2', view: 'plan', wide: true, width: cols * CW, height: H, shapes: S };
})();

// ---- 6. F3 겹침 예 ----
const F3 = (() => {
  const W = 3.2, Hh = 3.1;
  const dining = (gap, title, pass) => {
    const S = [], [w, d] = EST.dtable, c = EST.chair, x0 = (W - w) / 2, top = Hh - 0.3;
    S.push(poly(rect(0, top, W, top + WALL), 'cut'));
    const y1 = top - gap; // 식탁 윗변
    S.push(poly(rect(x0, y1 - KBA.seatNoTraffic, x0 + w, y1), 'zone'));
    S.push(poly(rect(x0, y1 - KBA.seatNoTraffic - d, x0 + w, y1 - KBA.seatNoTraffic), 'mass'));
    for (const cx of [x0 + w / 4, x0 + (3 * w) / 4]) S.push(poly(rect(cx - c / 2, y1 - KBA.seatNoTraffic + 0.05, cx + c / 2, y1 - KBA.seatNoTraffic + 0.05 + c), 'mass'));
    if (pass) { const y = y1 - (y1 - (y1 - KBA.seatNoTraffic) - 0) * 0 + (gap - KBA.seatNoTraffic) / 2; void y; }
    // 의자 쪽 쓰는 자리 = 식탁 끝에서 벽까지
    S.push(poly(rect(x0, y1 - KBA.seatNoTraffic, x0 + w, top), 'ghost'));
    if (pass) S.push(arrow([[0.15, top - 0.35], [W - 0.15, top - 0.35]], 'accent'));
    return { title, width: W, height: Hh, shapes: S };
  };
  // 실제 그림: 식탁 끝 ~ 벽 = 0.81 / 1.12
  const pA = dining(0, `식탁 끝 ~ 벽 ${KBA.seatNoTraffic}: 지나지 않음`, false);
  const pB = dining(r2(KBA.seatWalkPast - KBA.seatNoTraffic), `${KBA.seatWalkPast}: 뒤로 걸어 지남`, true);
  // (c) 침대 옆 × 장 앞: 허용
  const pC = (() => {
    const S = [], top = Hh - 0.3, [ww, wd] = EST.ward;
    S.push(poly(rect(-0.0, top, W, top + WALL), 'cut'), poly(rect(-WALL + 0.12, 0, 0.12, top), 'cut'));
    // 장: 왼쪽 벽에 등을 대고 오른쪽을 본다(세로)
    const wx = 0.12, wy0 = top - 0.1 - ww * 0.75; const wardH = ww * 0.75;
    S.push(poly(rect(wx, wy0, wx + wd, wy0 + wardH), 'mass'));
    const zW = rect(wx + wd, wy0, wx + wd + EST.wardFront, wy0 + wardH);
    const bx = wx + wd + EST.wardFront - 0.3; // 침대 옆 자리가 장 앞 자리와 0.3 겹치게
    const bed = rect(bx + EST.bedSide, top - EST.bed2[1], bx + EST.bedSide + EST.bed2[0] * 0.8, top);
    const zB = rect(bx, top - EST.bed2[1], bx + EST.bedSide, top);
    S.push(poly(zW, 'zone'), poly(zB, 'zone'), poly(bed, 'mass', { label: '침대' }), poly(isect(zW, zB), 'accent'));
    S.push(text([wx + wd / 2 + 0.05, wy0 - 0.3], '장'));
    return { title: '침대 옆 × 장 앞: 허용', width: W, height: Hh, shapes: S };
  })();
  // (d) 작업 통로 × 의자 뒤: 불가
  const pD = (() => {
    const S = [], top = Hh - 0.3, [w, d] = EST.dtable, c = EST.chair, x0 = (W - w) / 2;
    S.push(poly(rect(0, top, W, top + WALL), 'cut'), poly(rect(0, top - EST.counterD, W, top), 'mass', { label: '조리대' }));
    const zK = rect(0, top - EST.counterD - KBA.aisle1, W, top - EST.counterD);
    const y1 = top - EST.counterD - 1.2; // #114 처럼 조리대 앞 1.2 에 식탁
    const zC = rect(x0, y1, x0 + w, y1 + KBA.seatNoTraffic);
    S.push(poly(zK, 'zone'), poly(zC, 'zone'));
    S.push(poly(rect(x0, y1 - d, x0 + w, y1), 'mass', { label: '식탁' }));
    for (const cx of [x0 + w / 4, x0 + (3 * w) / 4]) S.push(poly(rect(cx - c / 2, y1 + 0.05, cx + c / 2, y1 + 0.05 + c), 'mass'));
    S.push(poly(isect(zK, zC), 'accent'));
    return { title: '작업 통로 × 의자 뒤: 불가', width: W, height: Hh, shapes: S };
  })();
  return { id: 'F3', view: 'plan', wide: true, panels: [pA, pB, pC, pD] };
})();

// ---- 7. F6 부엌: 프랑크푸르트 재구성 / 평행형 / ㄱ자 + 작업 삼각형 ----
const KIT = (() => {
  const d = EST.counterD, H = 3.6, W = 3.7;
  const sink = { x0: 0, x1: d, y0: 1.2, y1: 2.0 }; // 왼쪽 벽 줄
  const dw = { x0: 0, x1: d, y0: 0.6, y1: 1.2 };
  const cook = { x0: 1.4, x1: 1.4 + EST.cooker, y0: H - d, y1: H }; // 위 벽 줄
  const fr = { x0: 2.6, x1: 2.6 + EST.fridge[0], y0: H - EST.fridge[1], y1: H };
  const S = [sink.x1, (sink.y0 + sink.y1) / 2], C = [(cook.x0 + cook.x1) / 2, cook.y0], F = [(fr.x0 + fr.x1) / 2, fr.y0];
  const leg = (a, b) => r2(Math.hypot(a[0] - b[0], a[1] - b[1]));
  const legs = { SC: leg(S, C), CF: leg(C, F), FS: leg(F, S) };
  const sum = r2(legs.SC + legs.CF + legs.FS);
  const land = { sinkBelow: r2(sink.y0 - 0.6), sinkAbove: r2(H - d - sink.y1 + d), cookLeft: r2(cook.x0 - d), cookRight: r2(fr.x0 - cook.x1) };
  return { d, H, W, sink, dw, cook, fr, S, C, F, legs, sum, land };
})();
for (const [k, v] of Object.entries(KIT.legs)) check(`ㄱ자 부엌 삼각형 ${k} 가 ${KBA.leg[0]}~${KBA.leg[1]} 안`, v >= KBA.leg[0] && v <= KBA.leg[1], v);
check(`삼각형 합 ≤ ${KBA.legSum}`, KIT.sum <= KBA.legSum, KIT.sum);
check(`개수대 놓는 자리 한쪽 ≥ ${KBA.landSink[0]}, 다른 쪽 ≥ ${KBA.landSink[1]}`, Math.max(KIT.land.sinkBelow, KIT.land.sinkAbove) >= KBA.landSink[0] && Math.min(KIT.land.sinkBelow, KIT.land.sinkAbove) >= KBA.landSink[1], [KIT.land.sinkBelow, KIT.land.sinkAbove]);
check(`가열대 놓는 자리 ${KBA.landCook.join('/')} 이상`, Math.min(KIT.land.cookLeft, KIT.land.cookRight) >= KBA.landCook[0] && Math.max(KIT.land.cookLeft, KIT.land.cookRight) >= KBA.landCook[1], [KIT.land.cookLeft, KIT.land.cookRight]);
check(`식기세척기가 개수대에서 ${KBA.dwToSink} 안`, KIT.sink.y0 - KIT.dw.y1 <= KBA.dwToSink, r2(KIT.sink.y0 - KIT.dw.y1));
const FRANK = { w: 1.9, l: 3.4, aisle: r2(1.9 - 2 * EST.counterD) };
check('프랑크푸르트 부엌 폭에 양쪽 0.6 조리대면 통로가 1인 작업 통로보다 좁다', FRANK.aisle < KBA.aisle1, FRANK.aisle);
const F6 = (() => {
  const box = (x0, y0, x1, y1) => [poly(rect(x0 - WALL, y0 - WALL, x1 + WALL, y0), 'cut'), poly(rect(x0 - WALL, y1, x1 + WALL, y1 + WALL), 'cut'), poly(rect(x0 - WALL, y0, x0, y1), 'cut'), poly(rect(x1, y0, x1 + WALL, y1), 'cut')];
  const d = EST.counterD;
  const pA = (() => { // 1.9 × 3.4, 양쪽 조리대 가정
    const S = [], ox = 1.0, oy = 0.9, { w, l } = FRANK;
    S.push(...box(ox, oy, ox + w, oy + l).map((p, i) => (i === 1 ? poly(rect(ox + 0.3, oy + l, ox + w - 0.3, oy + l + WALL), 'opening') : p)));
    S.push(poly(rect(ox, oy + 0.6, ox + d, oy + l), 'mass'), poly(rect(ox + w - d, oy + 0.6, ox + w, oy + l), 'mass'));
    S.push(poly(rect(ox + d, oy, ox + w - d, oy + l), 'zone'));
    S.push(dim([ox + d, oy + 1.2], [ox + w - d, oy + 1.2], 0, String(FRANK.aisle)));
    S.push(dim([ox + w, oy], [ox, oy], 0.35, String(w)), dim([ox + w, oy + l], [ox + w, oy], 0.35, String(l)));
    S.push(text([ox + w / 2, oy + l - 0.3], '창'), text([ox + w / 2, oy + 0.3], '미닫이 문'));
    return { title: `1.9 × 3.4 에 양쪽 조리대: 통로 ${FRANK.aisle}`, width: 4.2, height: 4.8, shapes: S };
  })();
  const pB = (() => {
    const S = [], ox = 0.6, oy = 0.9, l = 3.4, w = r2(2 * d + KBA.aisle1);
    S.push(...box(ox, oy, ox + w, oy + l));
    S.push(poly(rect(ox, oy, ox + d, oy + l), 'mass'), poly(rect(ox + w - d, oy, ox + w, oy + l), 'mass'));
    S.push(poly(rect(ox + d, oy, ox + w - d, oy + l), 'zone'));
    S.push(dim([ox + d, oy + 1.7], [ox + w - d, oy + 1.7], 0, String(KBA.aisle1)));
    S.push(dim([ox + w, oy], [ox, oy], 0.35, String(w)));
    return { title: `평행형 1인: 폭 ${w}`, width: 4.2, height: 4.8, shapes: S };
  })();
  const pC = (() => {
    const S = [], ox = 0.3, oy = 0.9, { H, W, sink, dw, cook, fr } = KIT, R = (b) => rect(ox + b.x0, oy + b.y0, ox + b.x1, oy + b.y1);
    S.push(...box(ox, oy, ox + W, oy + H));
    S.push(poly(rect(ox, oy + 0.6, ox + d, oy + H), 'beyond'), poly(rect(ox + d, oy + H - d, ox + fr.x0, oy + H), 'beyond'));
    S.push(poly(rect(ox + d, oy + H - d - KBA.aisle1, ox + W, oy + H - d), 'zone'), poly(rect(ox + d, oy + 0.6, ox + d + KBA.aisle1, oy + H - d - KBA.aisle1), 'zone'));
    S.push(poly(R(sink), 'mass'), poly(R(dw), 'mass'), poly(R(cook), 'mass'), poly(R(fr), 'mass'));
    const P = (p) => [ox + p[0], oy + p[1]];
    S.push(line([P(KIT.S), P(KIT.C), P(KIT.F), P(KIT.S)], 'accent'));
    S.push({ kind: 'dot', at: P(KIT.S).map(r2), text: '개수대', role: 'accent' }, { kind: 'dot', at: P(KIT.C).map(r2), text: '가열대', role: 'accent' }, { kind: 'dot', at: P(KIT.F).map(r2), text: '냉장고', role: 'accent' });
    S.push(text([ox + d + 0.45, oy + (dw.y0 + dw.y1) / 2], '식세기'));
    return { title: `ㄱ자: 세 변 ${KIT.legs.SC} · ${KIT.legs.CF} · ${KIT.legs.FS}`, width: 4.2, height: 4.8, shapes: S };
  })();
  return { id: 'F6', view: 'plan', wide: true, panels: [pA, pB, pC] };
})();

// ---- 8. F4 침실: 일반 / 휠체어 ----
function bedroom(acc) {
  const [bw, bl] = EST.bed2, s = EST.bedSide, [ww, wd] = EST.ward;
  const sideR = acc ? ACC.turn : s; // 휠체어 쪽은 회전 1.5 가 들어갈 폭
  const W = r2(s + bw + sideR), bedY0 = r2(wd + EST.wardFront), L = r2(bedY0 + bl);
  const room = rect(0, 0, W, L);
  const items = [
    { id: '침대', room: 'r', body: rect(s, bedY0, s + bw, L), zones: [{ r: rect(0, bedY0, s, L), t: 'rest' }, { r: rect(s + bw, bedY0, W, L), t: 'rest' }, { r: rect(s, bedY0 - EST.bedFoot, s + bw, bedY0), t: 'rest' }], label: '침대' },
    { id: '장', room: 'r', body: rect(0, 0, ww, wd), zones: [{ r: rect(0, wd, ww, wd + EST.wardFront), t: 'reach' }], label: '장' },
  ];
  const doorY = acc ? r2(L - 1.2 - EST.door) : wd; // 문: 오른쪽 벽
  items.push({ id: '문', room: 'r', body: null, zones: [{ r: rect(W - EST.door, doorY, W, doorY + EST.door), t: 'door' }] });
  if (acc) items.push({ id: '회전', room: 'r', body: null, zones: [{ r: rect(W - ACC.turn, wd, W, wd + ACC.turn), t: 'turn' }] });
  const bad = judge(items, { r: room });
  return { W, L, area: r2(W * L), items, bad, doorY };
}
const BR = { plain: bedroom(false), acc: bedroom(true) };
check('일반 침실: 불가 겹침 0', BR.plain.bad.length === 0, BR.plain.bad);
check('휠체어 침실: 불가 겹침 0', BR.acc.bad.length === 0, BR.acc.bad);
check('두 침실 모두 #114 안방(4.15 × 4.2) 안에 든다', [BR.plain, BR.acc].every((b) => b.W <= 4.15 && b.L <= 4.2), [BR.plain.W, BR.plain.L, BR.acc.W, BR.acc.L]);
const F4 = (() => {
  const panel = (b, title) => {
    const S = [], o = 0.8;
    S.push(poly(rect(o - WALL, o - WALL, o + b.W + WALL, o), 'cut'), poly(rect(o - WALL, o + b.L, o + b.W + WALL, o + b.L + WALL), 'cut'), poly(rect(o - WALL, o, o, o + b.L), 'cut'));
    S.push(poly(rect(o + b.W, o, o + b.W + WALL, o + b.doorY), 'cut'), poly(rect(o + b.W, o + b.doorY + EST.door, o + b.W + WALL, o + b.L), 'cut'));
    S.push(...drawItems(b.items, { labels: true }).map(mv(o, o)));
    S.push(line([[o + b.W, o + b.doorY + EST.door], ...arcPts([o + b.W, o + b.doorY], EST.door, Math.PI / 2, Math.PI, 8).slice(1)], 'opening'));
    S.push(dim([o + b.W, o], [o, o], 0.3, String(b.W)), dim([o + b.W, o + b.L], [o + b.W, o], 0.5, String(b.L)));
    return { title, width: 4.9, height: 4.6, shapes: S };
  };
  return { id: 'F4', view: 'plan', wide: true, panels: [panel(BR.plain, `일반: ${BR.plain.W} × ${BR.plain.L} = ${BR.plain.area}㎡`), panel(BR.acc, `휠체어: ${BR.acc.W} × ${BR.acc.L} = ${BR.acc.area}㎡`)] };
})();

// ---- 9. F5 #114 세대 가구를 겹침 규칙으로 다시 보기 ----
const hall = CASES.find((c) => c.id === 'hall85');
const g = dims(hall);
const { W: UW, s: US, D: UD, yb: UYB } = g;
const FW = UW + US / 2;
const ROOMS = { // #114 gen.mjs 의 실(그대로)
  안방: rect(0, 0, 4.15, 4.2), 거실: rect(4.15, 0, 8.67, 4.2),
  방1: [[8.67, 0], [FW, 0], [FW, UYB], [UW, UYB], [UW, 4.2], [8.67, 4.2]].map((p) => p.map(r2)),
  방2: rect(0, 4.2, 3.2, UD), 욕실: rect(3.2, 4.2, 5.2, UD), 현관: rect(8.67, 4.2, UW, 5.6),
  '식당·주방': [[5.2, 4.2], [8.67, 4.2], [8.67, 5.6], [UW, 5.6], [UW, UD], [5.2, UD]].map((p) => p.map(r2)),
};
const z = (r, t) => ({ r, t });
function unitItems(fixed) {
  const I = [
    { id: '침대(2인)', room: '안방', body: rect(1.3, 2.2, 2.8, 4.2), zones: [z(rect(0.7, 2.2, 1.3, 4.2), 'rest'), z(rect(2.8, 2.2, 3.4, 4.2), 'rest'), z(rect(1.3, 1.6, 2.8, 2.2), 'rest')], label: '침대' },
    { id: '장', room: '안방', body: rect(0, 1.4, 0.6, 4.2), zones: [z(rect(0.6, 1.4, 0.6 + EST.wardFront, 4.2), 'reach')], label: '장' },
    { id: '소파', room: '거실', body: rect(7.7, 0.9, 8.6, 3.1), zones: [z(rect(7.7 - EST.sofaFront, 0.9, 7.7, 3.1), 'rest')], label: '소파' },
    { id: 'TV 장', room: '거실', body: rect(4.15, 1.2, 4.6, 3.0), zones: [z(rect(4.6, 1.2, 4.6 + EST.shelfFront, 3.0), 'reach')] },
    { id: '침대(1인) 방2', room: '방2', body: rect(0.05, 5.4, 1.05, 7.4), zones: [z(rect(1.05, 5.4, 1.65, 7.4), 'rest'), z(rect(0.05, 4.8, 1.05, 5.4), 'rest')], label: '침대' },
    { id: '책상 방2', room: '방2', body: rect(2.0, 7.0, 3.15, 7.55), zones: [z(rect(2.0, 7.0 - EST.deskBack, 3.15, 7.0), 'rest')], label: '책상' },
    { id: '조리대', room: '식당·주방', body: rect(5.25, 7.0, 8.6, 7.55), zones: [z(rect(5.25, 7.0 - KBA.aisle1, 8.6, 7.0), 'work')], label: '조리대' },
  ];
  if (!fixed) {
    I.push({ id: '식탁', room: '식당·주방', group: 'dt', body: rect(6.2, 5.0, 7.6, 5.8), zones: [z(rect(6.2, 5.0 - KBA.seatNoTraffic, 7.6, 5.0), 'rest'), z(rect(6.2, 5.8, 7.6, 5.8 + KBA.seatNoTraffic), 'rest')], label: '식탁' });
    for (const r of [rect(6.35, 4.5, 6.8, 4.95), rect(7.0, 4.5, 7.45, 4.95), rect(6.35, 5.85, 6.8, 6.3), rect(7.0, 5.85, 7.45, 6.3)]) I.push({ id: '의자', room: '식당·주방', group: 'dt', body: r, zones: [] });
  } else { // 식탁을 돌려 긴 변을 조리대와 직각으로, 의자는 긴 변 양쪽(x 방향)에
    const [tw, tl] = [EST.dtable[1], EST.dtable[0]], x0 = 6.53, y1 = r2(7.0 - KBA.aisle1), y0 = r2(y1 - tl);
    const zc = KBA.seatNoTraffic;
    I.push({ id: '식탁', room: '식당·주방', group: 'dt', body: rect(x0, y0, x0 + tw, y1), zones: [z(rect(x0 - zc, y0, x0, y1), 'rest'), z(rect(x0 + tw, y0, x0 + tw + zc, y1), 'rest')], label: '식탁' });
    for (const yy of [y0 + tl / 4, y0 + (3 * tl) / 4]) { I.push({ id: '의자', room: '식당·주방', group: 'dt', body: rect(x0 - 0.05 - EST.chair, yy - EST.chair / 2, x0 - 0.05, yy + EST.chair / 2), zones: [] }); I.push({ id: '의자', room: '식당·주방', group: 'dt', body: rect(x0 + tw + 0.05, yy - EST.chair / 2, x0 + tw + 0.05 + EST.chair, yy + EST.chair / 2), zones: [] }); }
    // 장: 깊이를 그대로 두고 침대를 오른쪽으로 0.3 옮긴다
    const bed = I[0]; bed.body = rect(1.6, 2.2, 3.1, 4.2); bed.zones = [z(rect(1.0, 2.2, 1.6, 4.2), 'rest'), z(rect(3.1, 2.2, 3.7, 4.2), 'rest'), z(rect(1.6, 1.6, 3.1, 2.2), 'rest')];
  }
  return I;
}
const U0 = unitItems(false), U1 = unitItems(true);
const BAD0 = judge(U0, ROOMS), BAD1 = judge(U1, ROOMS);
check('#114 세대 그대로: 불가 겹침이 있다(고칠 것)', BAD0.length > 0, BAD0.map((b) => `${b.kind}: ${b.a}${b.b ? ' / ' + b.b : ''}`));
check('#114 세대 고친 뒤: 불가 겹침 0', BAD1.length === 0, BAD1.map((b) => `${b.kind}: ${b.a}${b.b ? ' / ' + b.b : ''}`));
const DINE_DEPTH = r2(EST.counterD + KBA.aisle1 + KBA.seatNoTraffic * 2 + EST.dtable[1]);
check('식당·주방 깊이 3.4 에 조리대 + 작업 통로 + 식탁(조리대와 나란히, 양쪽 의자) 이 들지 않는다', DINE_DEPTH > UD - 4.2, DINE_DEPTH);
const F5 = (() => {
  const panel = (items, bad, title) => {
    const S = [];
    const cut = 8.67 + 0.12;
    for (const [n, P] of Object.entries(ROOMS)) { if (bbox(P)[0] >= 8.6) continue; const Q = P.map(([x, y]) => [Math.min(x, cut), y]); S.push(line([...Q, Q[0]], 'beyond')); }
    S.push(...drawItems(items.filter((it) => bbox(it.body)[0] < 8.6), { labels: true }));
    const seen = new Set();
    for (const b of bad) { const k = JSON.stringify(b.r); if (seen.has(k)) continue; seen.add(k); S.push(poly(b.r, 'accent')); }
    S.push(text([2.9, 0.6], '안방'), text([5.2, 0.4], '거실'), text([2.5, 5.0], '방2'), text([4.2, 5.9], '욕실'), text([5.85, 7.25], '주방'));
    return { title, width: 8.9, height: UD + 0.2, shapes: S.map(mv(0.1, 0.1)) };
  };
  return { id: 'F5', view: 'plan', wide: true, panels: [panel(U0, BAD0, `#114 그대로: 불가 ${BAD0.length}건`), panel(U1, BAD1, '고친 뒤: 0건')] };
})();

// ---- 10. data.json ----
const T = (s) => s; // 읽기 편하게
const sources = [
  ...[
    ['S1', 'IfcFurniture', 'shared/IfcSharedFacilitiesElements/Entities/IfcFurniture'],
    ['S2', 'IfcFurnitureTypeEnum', 'shared/IfcSharedFacilitiesElements/Types/IfcFurnitureTypeEnum'],
    ['S3', 'IfcSystemFurnitureElement', 'shared/IfcSharedFacilitiesElements/Entities/IfcSystemFurnitureElement'],
    ['S4', 'IfcSystemFurnitureElementTypeEnum', 'shared/IfcSharedFacilitiesElements/Types/IfcSystemFurnitureElementTypeEnum'],
    ['S5', 'IfcFurnishingElement', 'core/IfcProductExtension/Entities/IfcFurnishingElement'],
    ['S6', 'IfcFurnitureType', 'shared/IfcSharedFacilitiesElements/Entities/IfcFurnitureType'],
    ['S7', 'IfcAssemblyPlaceEnum', 'core/IfcProductExtension/Types/IfcAssemblyPlaceEnum'],
    ['S8', 'Pset_FurnitureTypeCommon', 'shared/IfcSharedFacilitiesElements/PropertySets/Pset_FurnitureTypeCommon'],
    ['S9', 'IfcSanitaryTerminal', 'domain/IfcPlumbingFireProtectionDomain/Entities/IfcSanitaryTerminal'],
    ['S10', 'IfcSanitaryTerminalTypeEnum', 'domain/IfcPlumbingFireProtectionDomain/Types/IfcSanitaryTerminalTypeEnum'],
    ['S11', 'IfcElectricApplianceTypeEnum', 'domain/IfcElectricalDomain/Types/IfcElectricApplianceTypeEnum'],
  ].map(([id, n, p]) => ({ id, title: `buildingSMART, IFC 4.3 문서 원본 저장소(IFC4.3.x-development, master) ${n}.md`, url: `https://raw.githubusercontent.com/buildingSMART/IFC4.3.x-development/master/docs/schemas/${p}.md`, kind: '표준' })),
  { id: 'S12', title: '서울특별시·건국대학교, 「2016 장애인 편의시설 설치 매뉴얼」(장애인등편의법 기준을 의무/권장으로 풀어 쓴 해설), 2016', url: 'https://www.nld.go.kr/upload/contents02/seoul_menual(2016).pdf', kind: '해설' },
  { id: 'S13', title: 'National Kitchen & Bath Association, Kitchen Planning Guidelines with Access Standards (IRC 2015 · ICC A117.1-2009 기준)', url: 'https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf', kind: '표준' },
  { id: 'S14', title: 'Houzz, "How Much Space You Need (and What to Do if You Don’t Have It)", 2021-02-03', url: 'https://www.houzz.com/magazine/how-much-space-you-need-and-what-to-do-if-you-dont-have-it-stsetivw-vs~95713633', kind: '해설' },
  { id: 'S15', title: 'Wikipedia, "Frankfurt kitchen"', url: 'https://en.wikipedia.org/wiki/Frankfurt_kitchen', kind: '해설' },
  { id: 'S16', title: '국가기록원, 기록으로 보는 주거 문화 이야기(마포아파트)', url: 'https://theme.archives.go.kr/next/education2010/house03.do', kind: '해설' },
  { id: 'S17', title: '김태호, 「서구형 아파트에 정착한 온돌·장독대 문화」, 주간경향, 2019-01-07', url: 'https://weekly.khan.co.kr/article/201901071516251', kind: '해설' },
  { id: 'S18', title: '김혜숙·서정연, 「아파트 생활기사의 주거담론분석: 1960~80년대 일간지와 여성지 기사를 중심으로」, 한국실내디자인학회논문집 23(2), 2014', url: 'https://koreascience.kr/article/JAKO201414753679159.pdf', kind: '논문' },
  { id: 'S19', title: '산업통상자원부 보도자료, 「한국인 평균 키와 다리길이, 비만도 공개!」(제8차 한국인 인체치수조사), 2022-03-30', url: 'https://www.motir.go.kr/kor/article/ATCL8764a1224/155118041/view', kind: '원전' },
  { id: 'S20', title: '국가표준인증통합정보시스템, KS G 4215 사무용 의자 표준 정보', url: 'https://standard.go.kr/KSCI/standardIntro/getStandardSearchView.do?ksNo=KSG4215', kind: '표준' },
  { id: 'S21', title: '김정아 외, 「국내 교가구업체의 KS 규격에 대한 생산자 실태조사」, 2009 감성과학회 추계학술대회', url: 'https://koreascience.kr/article/CFKO200917337344002.pdf', kind: '논문' },
  { id: 'S22', title: '저장소: 문 정의서 EL-IfcDoor-door', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/elements/EL-IfcDoor-door.md', kind: '원전' },
  { id: 'S23', title: '기억·어림(국내 매트리스 이름, 노이페르트류 자료집의 통상 값)', kind: '해설' },
  { id: 'S24', title: '저장소: #114 필지 요소 1차 목록 v0 보고서(gen.mjs)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-24-site-elements', kind: '원전' },
  { id: 'S25', title: '「장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령」 [별표 2] 대상시설별 편의시설의 종류 및 설치기준(2024. 5. 7. 개정)', url: 'https://www.law.go.kr/LSW/flDownload.do?flSeq=140233133', kind: '원전' },
  { id: 'S26', title: '이 보고서의 gen.mjs(쓰는 자리 겹침 검사, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-furniture-types', kind: '원전' },
];
const V = 'research #122';
const C = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : V });
const claims = [
  C('C1', 'IfcFurniture 는 식탁·책상·의자·장 같은 완성된 가구이고, 건물 구조에 고정될 수도 있고 아닐 수도 있다.', 'S1', '짧은 정의', '원문확인', 'may or may not be permanently attached to a building structure'),
  C('C2', '붙박이 가구(Pset_FurnitureTypeCommon.IsBuiltIn = TRUE)는 건물 요소와의 연결을 IfcRelConnectsElements 로 적어야 한다.', 'S1', '짧은 정의 다음 첫 문단', '원문확인'),
  C('C3', 'IfcFurnitureTypeEnum 의 값은 CHAIR, TABLE, DESK, BED, FILECABINET, SHELF, SOFA, TECHNICALCABINET 과 USERDEFINED, NOTDEFINED 다. 옷장·조리대·거실 탁자에 해당하는 값은 따로 없다.', 'S2', 'Items 목록', '원문확인'),
  C('C4', 'CHAIR 는 한 사람이 앉는 가구, SOFA 는 여럿이 앉는 가구, TABLE 은 여럿이 쓰는 상판, DESK 는 한 사람이 쓰는 상판(서랍 선택)이다.', 'S2', 'Items: CHAIR, SOFA, TABLE, DESK', '원문확인'),
  C('C5', 'IfcSystemFurnitureElement 는 모듈 가구의 부품이며, 건물에 직접 놓이지 않고 가구 안에 집합된다. IfcFurniture 쪽에서도 모듈 가구를 이 부품으로 집합할 수 있다고 적는다.', 'S3', '짧은 정의; S1 Concepts > Aggregation', '원문확인'),
  C('C6', 'IfcSystemFurnitureElementTypeEnum 의 값은 PANEL(작업 자리를 나누는 세운 판), WORKSURFACE(작업대 상판), SUBRACK 이다.', 'S4', 'Items 목록', '원문확인'),
  C('C7', 'IfcFurnishingElement 는 공장에서 만들어 현장에서 조립하거나 현장에서 만드는(붙박이) 가구를 아우르며, 움직일 수도 아닐 수도 있다. IFC4 부터 직접 인스턴스로 쓰지 않는다.', 'S5', '짧은 정의와 IFC4 CHANGE', '원문확인'),
  C('C8', 'IfcFurnitureType 에는 조립 자리를 정하는 AssemblyPlace 칸이 있고, 값은 SITE(현장 조립) 또는 FACTORY(공장 조립)다.', 'S6', 'Attributes > AssemblyPlace; S7 Items', '원문확인'),
  C('C9', 'Pset_FurnitureTypeCommon 의 치수 값(NominalHeight 등)은 형상에 덧붙이는 정보이고, 형상 변수와 어긋나면 형상이 앞선다. IsBuiltIn 칸은 IFC 2x4 에서 더해졌다.', 'S8', 'Comments > NominalHeight; HISTORY', '원문확인'),
  C('C10', 'IfcSanitaryTerminal 은 대개 물이 공급되고 마시기·씻기·오수 처리에 쓰는 고정 기구다.', 'S9', '짧은 정의', '원문확인', 'a fixed appliance or terminal usually supplied with water'),
  C('C11', '위생기구는 종류마다 포트를 품는다: 세면기는 냉수·온수·배수, 변기는 냉수·배수, 욕조·샤워·개수대는 배수이고 꼭지는 따로 내포(nesting)한다.', 'S9', 'Port Nesting; Element Nesting', '원문확인'),
  C('C12', 'IfcSanitaryTerminalTypeEnum 에는 BATH, BIDET, CISTERN, SHOWER, SINK, SANITARYFOUNTAIN, TOILETPAN, URINAL, WASHHANDBASIN 이 있다.', 'S10', 'Items 목록', '원문확인'),
  C('C13', 'IfcElectricApplianceTypeEnum 에는 DISHWASHER, ELECTRICCOOKER, FREEZER, FRIDGE_FREEZER, REFRIGERATOR, MICROWAVE, WASHINGMACHINE, TUMBLEDRYER, VENDINGMACHINE 등이 있다.', 'S11', 'Items 목록', '원문확인'),
  C('C14', `NKBA 는 작업 통로를 1인 ${KBA.aisle1} m(42"), 여럿 ${KBA.aisleN} m(48") 이상으로 권하고, 조리대 앞면·키 큰 장·가전 사이에서 잰다.`, 'S13', 'Guideline 6 Work Aisle', '원문확인'),
  C('C15', `NKBA 는 부엌을 지나는 통로를 ${KBA.walk} m(36") 이상으로 권한다.`, 'S13', 'Guideline 8 Walkway', '원문확인'),
  C('C16', `NKBA 는 앉은 사람 뒤 여유를 식탁·카운터 끝에서 벽까지 재어, 뒤로 지나지 않으면 ${KBA.seatNoTraffic} m(32"), 비껴 지나면 ${KBA.seatEdgePast} m(36"), 걸어 지나면 ${KBA.seatWalkPast} m(44"), 휠체어가 지나면 ${KBA.seatWheel} m(60")로 권한다.`, 'S13', 'Guideline 8 Traffic Clearance at Seating(접근 기준 포함)', '원문확인'),
  C('C17', `NKBA 는 높이 ${KBA.tableH} m(30") 식탁에서 한 사람에 폭 ${KBA.diner[0]} m(24") × 무릎 깊이 ${KBA.diner[1]} m(18")를 권한다.`, 'S13', 'Guideline 9 Seating Space', '원문확인'),
  C('C18', `NKBA 는 놓는 자리(landing area)를 개수대 한쪽 ${KBA.landSink[0]}·다른 쪽 ${KBA.landSink[1]}, 가열대 한쪽 ${KBA.landCook[0]}·다른 쪽 ${KBA.landCook[1]}, 냉장고 옆 ${KBA.landFridge} m 로 권한다.`, 'S13', 'Guideline 11, 16, 21~23 Landing Area', '원문확인'),
  C('C19', `NKBA 는 작업 삼각형(개수대·가열대·냉장고)의 세 변을 각각 ${KBA.leg[0]}~${KBA.leg[1]} m(4~9 ft), 합 ${KBA.legSum} m(26 ft) 이하로 권한다.`, 'S13', 'Guideline 4 Distance Between Work Centers', '원문확인'),
  C('C20', `NKBA 는 식기세척기를 개수대에서 ${KBA.dwToSink} m(36") 안에 두고, 직각으로 만나는 가구와 ${KBA.dwStand} m(21") 의 서는 자리를 띄우라고 권한다.`, 'S13', 'Guideline 13 Dishwasher', '원문확인'),
  C('C21', `NKBA 의 접근 기준은 부엌 가전마다 앞에 ${KBA.clearFloor[0]} × ${KBA.clearFloor[1]} m(30" × 48")의 빈 바닥을 둔다(ICC A117.1).`, 'S13', 'Access Standard, Clear Floor Space', '원문확인'),
  C('C22', `장애인등편의법 기준으로 신축 장애인 대변기 칸은 유효 폭 ${ACC.stall[0]} × 깊이 ${ACC.stall[1]} m 이상이고, 대변기 옆 활동 공간은 ${ACC.wcSide} m 이상이다(의무).`, 'S12', '73쪽', '2차자료'),
  C('C23', `같은 기준으로 세면대 상단은 ${ACC.basinTop} m 이하, 하단은 ${ACC.kneeH} m 이상이다(의무).`, 'S12', '78쪽', '2차자료'),
  C('C24', `같은 기준으로 객실 침대 높이는 ${ACC.bedH.join('~')} m, 침대 옆 활동 공간은 ${ACC.bedSide} m 이상이고, 출입구·화장실·침대 주변에 ${ACC.turn} × ${ACC.turn} m 회전 공간을 둔다(의무).`, 'S12', '102쪽', '2차자료'),
  C('C25', `같은 기준으로 접수대·작업대 상단은 ${ACC.workTop.join('~')} m, 하부 무릎 공간은 높이 ${ACC.kneeH} · 깊이 ${ACC.kneeD} m 이상이다(의무).`, 'S12', '108쪽', '2차자료'),
  C('C26', '편의증진법 시행령 별표 2(2024. 5. 7. 개정)는 편의시설의 종류와 설치 대상을 정하고, 출입구·접근로·작업대는 "유효폭·형태 등을 고려하여" 설치하라고만 적어 치수 값을 두지 않는다.', 'S25', '별표 2 출입구·접근로·작업대 항목', '원문확인'),
  C('C27', `침대 옆은 정리하고 오르내리는 데 최소 ${IN(24)} m(24"), 편히 다니려면 ${IN(36)} m(36")를 둔다.`, 'S14', '침실 항목', '2차자료'),
  C('C28', `소파와 거실 탁자 사이는 ${IN(16)}~${IN(18)} m(16~18"), 거실을 지나는 길은 ${IN(36)} m(36"), 소파와 맞은편 자리는 2.1~2.7 m(7~9 ft) 이내가 흔한 규칙이다.`, 'S14', '거실 항목', '2차자료'),
  C('C29', `책상 뒤 의자 자리는 사무 설계에서 ${IN(48)} m(48"), 집에서는 최소 ${IN(36)} m(36")다.`, 'S14', '작업 공간 항목', '2차자료'),
  C('C30', `식탁 둘레는 ${IN(42)}~${IN(48)} m(42~48"), 통로로 쓰는 쪽은 ${IN(60)} m(60") 이상을 권한다.`, 'S14', '식당 항목', '2차자료'),
  C('C31', '프랑크푸르트 부엌은 1926년 마르가레테 쉬테-리호츠키가 에른스트 마이의 신프랑크푸르트 공공주택을 위해 설계했고, 크기는 1.9 × 3.4 m 다.', 'S15', '개요, Design', '2차자료'),
  C('C32', '프랑크푸르트 부엌은 1926~1932년 약 1만 세대에 가구와 가열대를 갖춘 채 설치되어 첫 붙박이 부엌(fitted kitchen)으로 불린다.', 'S15', '개요, History', '2차자료'),
  C('C33', '프랑크푸르트 부엌의 좁은 평면은 걸음 수를 줄이려는 테일러주의 시도였고, 성인 한 사람용이라 둘이 일하기에 좁았으며, 1970~80년대 페미니스트 비평은 주부를 집의 나머지에서 떼어 놓았다고 비판했다.', 'S15', 'Design, Criticism', '2차자료', 'a Taylorist attempt to reduce the number of steps'),
  C('C34', '1962년 준공된 마포아파트(6층 10동 642가구)는 처음으로 단지 형태로 지은 아파트이고, 서구식 생활양식인 거실과 발코니를 두었다.', 'S16', '마포아파트 절', '2차자료'),
  C('C35', '초기 아파트의 벽 라디에이터는 바닥이 차고 공기가 건조해 맞지 않았고, 1960년대 말부터 연탄보일러로 바닥 밑 관에 온수를 돌리는 방식이 퍼졌다.', 'S17', '본문 2~3 문단', '2차자료'),
  C('C36', '김치냉장고는 1990년대 중반 출시되어 10년 남짓 만에 필수 가전이 되었다.', 'S17', '본문 끝 문단', '2차자료'),
  C('C37', '재래 주택 부엌은 작업대와 급배수가 없고, 난방 열원과 조리 열원이 섞이고, 실 사이에 단차가 있어 가사노동을 낭비하는 곳으로 여겨졌다.', 'S18', '144쪽', '원문확인'),
  C('C38', '1960년대 신문은 아파트 부엌 구조가 시간과 노동을 덜어 준다는 입주자 평을 실었고, 1980년대 기사에서는 "입식"이 아파트의 긍정 항목으로, 작업대와 좁은 부엌은 부정 항목으로 나온다.', 'S18', '139쪽, 각주 8', '원문확인'),
  C('C39', '제8차 한국인 인체치수조사(2022. 3. 30. 발표)의 성인 평균 키는 남 172.5 cm, 여 159.6 cm 로 1979년 1차보다 6.4 cm, 5.3 cm 커졌다.', 'S19', '보도자료 본문', '원문확인'),
  C('C40', 'KS G 4215(사무용 의자)는 2009-11-05 제정되었고 2026-12-04 최종 개정 확인(5년 도래 확인)되었다. 표준 정보 쪽에는 치수 값이 없다.', 'S20', '표준 정보', '원문확인'),
  C('C41', 'KS G 2010(학생용 책상 및 걸상)은 1997년 국민인체측정조사를 바탕으로 하고, 가구 업체의 40%만 사이즈코리아 자료를 설계에 쓴다고 답했다.', 'S21', '136~138쪽', '원문확인'),
  C('C42', '국내 매트리스 이름으로 퀸은 1.5 × 2.0, 슈퍼싱글은 1.1 × 2.0, 싱글은 1.0 × 2.0 m 쯤이다.', 'S23', '기억', '추정'),
  C('C43', '소파 2.2 × 0.9, 거실 탁자 1.0 × 0.5, 4인 식탁 1.4 × 0.8, 의자 0.45, 책상 1.2 × 0.6, 장 깊이 0.6, 책장 깊이 0.3 m 로 잡았다(#114 C61 을 이어받음).', 'S23', '기억(노이페르트류 자료)', '추정'),
  C('C44', '조리대 깊이 0.6 · 높이 0.85, 양문형 냉장고 0.9 × 0.9, 세탁기 0.6 × 0.65, 욕조 1.5 × 0.75 m 로 잡았다.', 'S23', '기억', '추정'),
  C('C45', `장 앞 ${EST.wardFront}(문짝 0.45 + 서는 자리), 책장 앞 ${EST.shelfFront}, 세탁기 앞 ${EST.washerFront}, 세면기 앞 ${EST.basinFront}, 변기 앞 ${EST.wcFront}, 침대 발치 ${EST.bedFoot}, 욕조 앞 ${EST.bathFront} m 로 잡았다.`, 'S23', '어림', '추정'),
  C('C46', '문 정의서는 문짝 궤적(원호) 안을 가구를 두지 않는 영역으로 적는다.', 'S22', '관계 표 "점유" 행', '원문확인'),
  C('C47', '#114 는 가구를 새 원자 후보로 올리고 85㎡ 홀형 세대 안에 14점을 놓았으며, 가구 치수와 둘레 여유 0.6~0.9 는 추정이었다.', 'S24', 'gen.mjs FURN, 주장 C61·C62', '원문확인'),
  C('C48', `쓰는 자리 규칙으로 침실 최소 내법을 구하면 일반 ${BR.plain.W} × ${BR.plain.L} m(${BR.plain.area}㎡), 휠체어 ${BR.acc.W} × ${BR.acc.L} m(${BR.acc.area}㎡)로 휠체어 쪽이 ${Math.round((BR.acc.area / BR.plain.area - 1) * 100)}% 넓다. 둘 다 #114 안방(4.15 × 4.2)에 든다.`, 'S26', 'gen.mjs bedroom(), results.json bedroom', '추정'),
  C('C49', `#114 세대 가구에 겹침 규칙을 걸면 불가 겹침이 두 자리에서 ${BAD0.length}건이다: 장 앞 자리가 침대 몸체에 0.2 들어가고, 식탁 북쪽 의자 뒤 자리와 의자 둘의 몸체가 조리대 작업 통로와 겹친다. 식탁을 돌리고 침대를 0.3 옮기면 0건이 된다.`, 'S26', 'gen.mjs unitItems(), results.json unit', '추정'),
  C('C50', `ㄱ자 부엌(${KIT.W} × ${KIT.H})에서 작업 삼각형 세 변은 ${KIT.legs.SC} · ${KIT.legs.CF} · ${KIT.legs.FS} m, 합 ${KIT.sum} m 로 NKBA 범위 안이고, 놓는 자리와 식기세척기 거리도 만족한다.`, 'S26', 'gen.mjs KIT, results.json kitchen', '추정'),
  C('C51', '좌식 살림에서는 이부자리를 개어 장에 넣고 같은 방바닥을 낮에는 앉고 먹는 데 쓴다. 가구가 실의 용도를 고정하지 않고, 시간에 따라 쓰는 자리가 바뀐다.', 'S23', '기억', '추정'),
];
const grades = claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});

const table1 = { caption: '표 1. 가구 종류표(주거 우선). 몸체 치수는 폭 × 깊이(m), 쓰는 자리는 몸체 둘레에 비워야 하는 깊이(m). 인치 값은 m 로 바꿔 소수 둘째 자리에서 반올림했다. 업무·상업은 표 아래에 이름만.', head: ['행위', '종류', 'IFC 4.3', '몸체', '높이', '쓰는 자리', '벽에 붙는 쪽', '문·창·설비', '근거'], rows: KINDS };
const table1b = { caption: '표 1-2. 업무·상업 가구(이름과 IFC 대응만).', head: ['쓰임', '종류', 'IFC 4.3', '근거'], rows: OTHER };
const table2 = { caption: '표 2. 숫자의 근거 층위. 법규 팩(ADR-0058)에는 위 두 줄, 모듈 값에는 아래 세 줄이 들어간다.', head: ['층위', '무엇', '예', '시행일·판', '등급'], rows: [
  ['법령', '편의증진법 시행규칙 별표 1(시행령 별표 2 는 값 없음)', `휠체어 회전 ${ACC.turn}×${ACC.turn}, 침대 옆 ${ACC.bedSide}, 변기 칸 ${ACC.stall.join('×')}, 세면대 ≤ ${ACC.basinTop}`, '시행령 2024-05-07 개정. 시행규칙 원문은 못 열어 2016 매뉴얼로 읽음', '원문확인(시행령) / 2차자료(값)'],
  ['KS', 'KS G 계열 가구 표준(사무용 의자 4215, 학생용 책걸상 2010 등)', '본문 값은 못 읽음', 'KS G 4215 최종 확인 2026-12-04', '원문확인(존재) / 값 없음'],
  ['설계 지침', 'NKBA 부엌 계획 지침(접근 기준 포함)', `작업 통로 ${KBA.aisle1}/${KBA.aisleN}, 의자 뒤 ${KBA.seatNoTraffic}/${KBA.seatEdgePast}/${KBA.seatWalkPast}`, 'IRC 2015 · ICC A117.1-2009 기준 판', '원문확인'],
  ['인체 치수', '사이즈코리아(제8차)', '성인 평균 키 남 172.5, 여 159.6 cm', '2022-03-30 발표', '원문확인'],
  ['관행·어림', '매트리스 이름, 자료집 통상 값, 잡지 규칙', `퀸 1.5×2.0, 침대 옆 ${IN(24)}~${IN(36)}, 소파 앞 ${IN(16)}~${IN(18)}`, '—', '2차자료 / 추정'],
] };
const table3 = { caption: '표 3. 쓰는 자리끼리 겹쳐도 되는가(첫 표). gen.mjs 의 judge() 가 이 표 그대로 검사한다. 몸체는 무엇과도 겹치지 않는다(식탁 아래 의자처럼 한 세트 안은 예외). 배치 형식 본격 조사는 #125.', head: ['자리 A', '자리 B', '겹침', '까닭', '근거'], rows: [
  ['몸체', '다른 가구의 몸체·쓰는 자리', '불가', '쓰는 자리는 비어 있어야 쓴다', '정의'],
  ['몸체', '실 문 열림(문짝 궤적)', '불가', '문 정의서의 점유 규칙', 'C46'],
  ['식탁 의자 뒤(앉는 자리)', '지나는 길', `불가. 단 의자 뒤가 ${KBA.seatEdgePast} 이상이면 비껴, ${KBA.seatWalkPast} 이상이면 걸어 지나도 된다(그만큼은 통로를 겸함)`, '앉은 사람 뒤로 지나는 폭이 따로 정해져 있다', 'C16, C30'],
  ['부엌 작업 통로', '식탁 의자 뒤', '불가', '일하는 사람과 앉은 사람이 등을 맞댄다. NKBA 는 두 폭을 따로 잰다', 'C14, C16(해석)'],
  ['부엌 작업 통로', '지나는 길', '불가', '작업 통로와 통로를 따로 권한다', 'C14, C15(해석)'],
  ['부엌 작업 통로', '냉장고·식기세척기 앞(꺼내는 자리)', '허용', '작업 통로를 가전 앞면에서 잰다. 같은 사람이 쓴다', 'C14, C21'],
  ['식기세척기 문', '직각으로 만나는 가구 앞 서는 자리', `불가(${KBA.dwStand} 띄움)`, '문을 내리면 서는 자리를 막는다', 'C20'],
  ['침대 옆·발치', '장·책장 앞(꺼내는 자리)', '허용', '같은 사람이 번갈아 쓴다', 'C45(추정)'],
  ['소파 앞', '거실 지나는 길', '불가', `소파 앞 ${IN(16)}~${IN(18)} 과 통로 ${IN(36)} 를 따로 둔다`, 'C28'],
  ['꺼내는 자리', '꺼내는 자리 · 지나는 길', '허용', '잠깐 쓰고 비운다', '추정'],
  ['휠체어 회전 1.5 × 1.5', '다른 쓰는 자리', '허용', '빈 바닥이면 된다. 몸체와는 불가(무릎 공간 0.65 아래는 예외)', 'C24, C25'],
] };
const table4 = { caption: '표 4. 가구 액션 문장(ADR-0039 꼴: "<조건구>일 때, <작용구>한다[. 그러면 <결과구>]"). 숫자는 법규 팩·모듈 값의 예다.', head: ['#', '문장'], rows: [
  ['1', `침실 R 일 때, R 의 문에서 가장 먼 벽 e 에 2인 침대 B 의 머리를 붙이고 B 의 양옆과 발치에 쓰는 자리 ${EST.bedSide} 를 둔다. 그러면 B 의 쓰는 자리는 R 안에 있고 문 열림과 몸체가 겹치지 않는다.`],
  ['2', `식당 D 일 때, 식탁 T 를 놓고 의자를 긴 변마다 둘씩 넣는다. T 의 긴 변 끝에서 벽까지 ${KBA.seatNoTraffic} 이상, 그 뒤로 길이 지나면 ${KBA.seatWalkPast} 이상을 둔다.`],
  ['3', `부엌 K 의 벽 e 일 때, e 를 따라 조리대 줄을 놓고 개수대·가열대·냉장고를 순서대로 넣는다. 그러면 놓는 자리(개수대 ${KBA.landSink.join('/')}, 가열대 ${KBA.landCook.join('/')})가 줄 안에 생기고 앞에 작업 통로 ${KBA.aisle1} 가 생긴다.`],
  ['4', `세대 U 에서 휠체어 사용 침실 R 일 때, R 의 침대 한쪽 쓰는 자리를 ${ACC.bedSide} 이상으로 넓히고 ${ACC.turn} × ${ACC.turn} 회전 자리를 문과 장 앞에 함께 둔다. 그러면 R 의 폭은 ${BR.acc.W} 이상이다.`],
  ['5', '장 W 를 붙박이로 둘 때, W 의 등을 벽 e 에 연결한다(IsBuiltIn, 벽과 연결 관계). 그러면 e 를 옮기면 W 도 함께 옮겨진다.'],
  ['6', '가구 F 를 놓을 때, F 의 몸체가 다른 가구의 쓰는 자리와 겹치거나 F 의 쓰는 자리가 표 3 의 불가 짝과 겹치면 F 를 놓지 않고 알린다.'],
] };

const data = {
  id: 'R-2026-12-25-furniture-types',
  title: '가구 깊이 조사 ①: 종류와 종류별 속성(치수, 쓰는 자리, 벽에 붙는 쪽)',
  date: '2026-12-25',
  dept: 'research',
  issue: 122,
  summary: [
    `주거 가구 17종(+업무·상업 이름 4줄)을 행위 여섯으로 나눠 IFC 4.3 에 맞췄다. 가구는 IFC 세 클래스(IfcFurniture · IfcSanitaryTerminal · IfcElectricAppliance)에 걸치고, 장·조리대는 종류값이 없어 USERDEFINED 다.`,
    `종류마다 몸체·높이·쓰는 자리·벽에 붙는 쪽·설비를 표로 적었다. 부엌·식탁은 NKBA 원문(작업 통로 ${KBA.aisle1}/${KBA.aisleN}, 의자 뒤 ${KBA.seatNoTraffic}/${KBA.seatEdgePast}/${KBA.seatWalkPast}), 휠체어 값은 편의법 해설(회전 1.5, 침대 옆 1.2)로 #114 의 추정 여유를 바꿨다.`,
    `쓰는 자리 겹침 첫 표(11행)를 검사기로 만들어 걸었다: 침실 최소 일반 ${BR.plain.W}×${BR.plain.L} · 휠체어 ${BR.acc.W}×${BR.acc.L}(+${Math.round((BR.acc.area / BR.plain.area - 1) * 100)}%), #114 세대는 불가 ${BAD0.length}건(두 자리: 장 앞↔침대, 의자 뒤·의자↔작업 통로) → 고친 뒤 0.`,
    `역사: 프랑크푸르트 부엌(1926, 1.9×3.4, 1인용)과 한국 재래 부엌 → 입식 부엌, 온돌 위 좌식. 액션 문장 6. 검사 ${checks.length}개.`,
    `주장 ${claims.length}: 원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}. 결정 요청 둘(가장 중요: (가) 가구 원자의 범위 — 위생기구·가전까지 한 원자로).`,
  ],
  abstract: T(`#114 가 새 원자 후보로 올린 가구를 종류와 종류별 속성으로 풀었다. IFC 4.3 원본에서 가구·모듈 가구·위생기구·전기 가전의 정의와 종류값 11개 문서를 읽었고, 부엌과 식탁의 여유 치수는 미국 부엌욕실협회(NKBA)의 부엌 계획 지침 원문에서, 휠체어 사용자 값은 편의증진법 기준을 풀어 쓴 2016년 서울시 매뉴얼에서, 거실·침실 여유는 잡지 규칙에서 읽었다. 가구를 행위(눕기, 앉기, 먹기·일하기, 담기, 조리·세탁, 씻기·용변)로 나누면 IFC 는 그것을 설비 연결 유무에 따라 세 클래스로 가른다: 물이 오는 것은 위생기구, 전기를 쓰는 것은 가전, 나머지가 가구다. 배치에는 세 클래스가 같은 속성 다섯(몸체, 높이, 쓰는 자리, 벽에 붙는 쪽, 설비)으로 충분했다. 쓰는 자리를 앉고 눕는 자리, 꺼내는 자리, 서서 일하는 자리, 지나는 길로 나누고 겹침 허용·불가 첫 표를 만들어 검사기로 걸었더니, 침실 최소 내법이 일반 ${BR.plain.W} × ${BR.plain.L} m, 휠체어 ${BR.acc.W} × ${BR.acc.L} m 로 나왔고, #114 세대 가구는 두 자리에서 규칙을 어겼다. 법령·KS 원문은 대부분 이 세션에서 열리지 않아 숫자는 출처 층위와 함께 법규 팩·모듈 값 자리에 두었다.`),
  questions: [
    '가구의 종류를 어떻게 나누나: 붙박이와 움직이는 것, 앉기·눕기·일하기·담기·씻기 등. IFC 4.3 IfcFurniture · IfcSystemFurnitureElement · 위생기구와의 경계는 어디인가.',
    '종류마다 배치에 필요한 속성은 무엇인가: 치수 범위, 쓰는 데 필요한 둘레 자리, 앞뒤와 벽에 붙는 쪽, 문·창과의 관계, 설비 연결.',
    '그 속성의 근거는 무엇인가(인체 치수, 설계 자료집, KS · 법령).',
  ],
  method: 'IFC 4.3 은 #114 와 같이 buildingSMART 원본 저장소(IFC4.3.x-development, master)의 마크다운 11개(IfcFurniture, IfcFurnitureTypeEnum, IfcFurnitureType, IfcAssemblyPlaceEnum, Pset_FurnitureTypeCommon, IfcSystemFurnitureElement 와 종류값, IfcFurnishingElement, IfcSanitaryTerminal 과 종류값, IfcElectricApplianceTypeEnum)를 내려받아 직접 읽었다. 그 밖의 자료는 웹 검색 결과의 쪽을 도구(WebFetch)로 열었다. NKBA 지침은 PDF 원문에서 지침 번호와 인치 값을 읽어 원문확인으로, 편의증진법 값은 시행규칙 별표 1 원문을 열지 못해 서울시 매뉴얼(2016)의 의무사항 쪽에서 읽어 2차자료로, 시행령 별표 2 는 원문을 열어 "값이 없음"을 확인했다. 거실·침실 여유는 잡지 글(2차자료), 매트리스·가구 몸체 치수는 기억(추정)이다. 인치 값은 0.0254 를 곱해 소수 둘째 자리로 반올림했다. 도판과 검사는 gen.mjs 가 만든다: 가구마다 몸체와 쓰는 자리를 사각형으로 두고, 표 3 의 겹침 규칙(judge)으로 침실 두 경우, ㄱ자 부엌, #114 세대(그 gen.mjs 의 실·가구 좌표를 그대로 옮김)를 검사한다. 쓰는 자리 종류와 겹침 판정은 우리 해석이며 본문에서 그렇게 밝혔다.',
  sources, claims,
  sections: [
    { title: '1. 종류: 행위로 나누고, IFC 는 설비로 가른다', body: [
      `가구를 나누는 첫 축은 몸이 하는 일이다. 우리 분류에서는 **행위**, 곧 가구가 몸에게 허락하는 동작을 여섯으로 둔다: 눕기, 앉기·쉬기, 먹기·일하기, 담기, 조리·세탁, 씻기·용변. 행위가 같으면 쓰는 자리의 꼴도 비슷하다. 침대는 몸체 둘레 세 변에, 장은 앞 한 변에 자리가 붙는다[F1].`,
      { figure: 'F1' },
      `IFC 4.3 은 같은 물건들을 설비 연결로 가른다. IfcFurniture 는 식탁·책상·의자·장 같은 완성된 가구이고 건물에 고정될 수도 아닐 수도 있다[C1]. 물이 오는 고정 기구는 IfcSanitaryTerminal 이고[C10], 세면기·변기·욕조·개수대가 그 종류값이다[C12]. 냉장고·가열대·식기세척기·세탁기는 IfcElectricAppliance 의 종류값이다[C13]. 그래서 부엌 한 줄은 IFC 에서 세 클래스로 나뉜다: 조리대는 가구, 개수대는 위생기구, 가열대와 냉장고는 가전이다.`,
      `가구의 종류값은 여덟뿐이다: CHAIR, TABLE, DESK, BED, FILECABINET, SHELF, SOFA, TECHNICALCABINET[C3]. 한 사람용과 여럿용으로 의자와 소파, 책상과 식탁을 가른다[C4]. 옷장(붙박이장)과 조리대는 값이 없어 USERDEFINED 로 적어야 한다[C3]. 한국 아파트에서 가장 흔한 두 붙박이가 IFC 에서는 이름 없는 가구라는 뜻이다.`,
      `붙박이와 움직이는 것은 종류가 아니라 칸이다. IFC 는 붙박이를 따로 클래스로 두지 않고 Pset_FurnitureTypeCommon 의 IsBuiltIn 칸으로 적으며, 붙박이면 건물 요소와의 연결 관계(IfcRelConnectsElements)를 둔다[C2, C9]. 조립 자리(현장·공장)도 유형의 칸(AssemblyPlace)이다[C8]. 상위 클래스 IfcFurnishingElement 는 현장에서 만드는 붙박이와 공장에서 만들어 오는 것을 모두 아우르지만 직접 쓰지 않는다[C7]. 우리 말로 바꾸면 "붙박이"는 기술자(형용사)이고, 그 결과는 벽과의 관계 하나다.`,
      `업무 가구의 칸막이와 작업면은 경계가 다르다. IfcSystemFurnitureElement 는 모듈 가구의 부품으로, 건물에 직접 놓이지 않고 가구 안에 집합된다[C5]. 종류값은 PANEL, WORKSURFACE, SUBRACK 이다[C6]. 우리 분류에서는 원자가 아니라 가구 원자의 부분으로 두는 쪽이 IFC 와 맞는다. 주거 밖 가구는 표 1-2 에 이름만 적었다.`,
      { table: table1 },
      { table: table1b },
    ] },
    { title: '2. 기준: 몸체 치수와 쓰는 자리의 근거', body: [
      `배치에 필요한 속성은 다섯이면 충분했다. **몸체**, 곧 가구가 바닥에 차지하는 사각형. **높이**, 곧 창대·무릎 공간과 맞물리는 값. **쓰는 자리**, 곧 가구를 쓰려면 몸체 둘레에 비워야 하는 바닥. **벽에 붙는 쪽**, 곧 등·머리처럼 벽을 대는 변. **설비**, 곧 물·전기 포트[C11]. 표 1 의 열이 이 다섯이다. 그림 2 는 열한 가지를 같은 축척으로 그렸다[F2].`,
      { figure: 'F2' },
      `부엌과 식탁의 숫자는 설계 지침 원문에 있다. NKBA 는 작업 통로를 1인 ${KBA.aisle1} m, 여럿 ${KBA.aisleN} m 로 권하고[C14], 앉은 사람 뒤는 식탁 끝에서 벽까지 ${KBA.seatNoTraffic} m, 뒤로 걸어 지나면 ${KBA.seatWalkPast} m 로 권한다[C16]. 한 사람의 식사 자리는 폭 ${KBA.diner[0]} m 다[C17]. 그래서 4인 식탁 1.4 m 는 긴 변 하나에 두 사람(${r2(KBA.diner[0] * 2)} m)이 들고 0.18 m 가 남는다. 놓는 자리, 작업 삼각형, 식기세척기 거리도 지침에 있다[C18~C21].`,
      `휠체어 사용자 값은 법령에서 오지만 원문을 열지 못했다. 편의증진법 시행령 별표 2 는 "유효폭·형태 등을 고려하여"라고만 적고 값을 두지 않는다[C26]. 값은 시행규칙 별표 1 에 있고, 이번에는 서울시 매뉴얼의 의무사항으로 읽었다: 회전 ${ACC.turn} × ${ACC.turn}, 침대 옆 ${ACC.bedSide}, 침대 높이 ${ACC.bedH.join('~')}, 변기 칸 ${ACC.stall.join(' × ')} 과 옆 ${ACC.wcSide}, 세면대 상단 ${ACC.basinTop} 이하, 작업대 무릎 공간 높이 ${ACC.kneeH} · 깊이 ${ACC.kneeD}[C22~C25].`,
      `거실과 침실의 여유는 관행이다. 침대 옆은 최소 ${IN(24)}, 편히 ${IN(36)} m[C27], 소파와 거실 탁자 사이는 ${IN(16)}~${IN(18)} m, 거실 통로는 ${IN(36)} m 다[C28]. 책상 뒤는 집에서 ${IN(36)}, 사무실에서 ${IN(48)} m 다[C29]. #114 가 추정으로 둔 둘레 여유 0.6~0.9[C47]는 이 범위와 맞지만, 식탁 둘레는 지나는지에 따라 ${KBA.seatNoTraffic}~${KBA.seatWalkPast} 로 갈라 적어야 한다.`,
      `몸체 치수는 KS 와 인체 치수가 근거여야 하지만 이번에는 값까지 닿지 못했다. KS G 계열에는 사무용 의자(KS G 4215, 2026-12-04 최종 확인)처럼 가구 표준이 있으나 표준 정보 쪽에는 치수가 없다[C40]. 학생용 책걸상 표준은 1997년 인체 측정에 기대고, 업체의 40%만 사이즈코리아 자료를 쓴다[C41]. 그 사이 성인 평균 키는 1979년보다 남 6.4 cm, 여 5.3 cm 커졌다[C39]. 그래서 몸체 치수(침대·소파·장)는 이번에도 추정으로 남겼다[C42~C44].`,
      { table: table2 },
    ] },
    { title: '3. 배치 형식(맛보기): 쓰는 자리끼리의 겹침', body: [
      `쓰는 자리는 모두 같지 않다. 우리 분류에서는 넷으로 나눈다. **앉고 눕는 자리**(침대 옆, 의자 뒤, 소파 앞), **꺼내는 자리**(장·냉장고 앞), **서서 일하는 자리**(부엌 작업 통로, 세면기 앞), **지나는 길**. 문 열림과 휠체어 회전은 실과 사람이 가져오는 자리다. 이 나눔은 우리 해석이다.`,
      `겹침의 첫 표는 "같은 사람이 번갈아 쓰면 허용, 다른 사람이 동시에 쓰면 불가"로 요약된다[F3]. 침대 옆과 장 앞은 같은 사람이 번갈아 쓰므로 겹쳐도 된다(추정)[C45]. 앉은 사람 뒤와 지나는 길은 NKBA 가 폭을 따로 정한 만큼만 겹친다[C16]. 부엌 작업 통로와 식탁 의자 뒤는 지침이 두 폭을 따로 재므로 겹치지 않게 두었다(해석)[C14, C16].`,
      { figure: 'F3' },
      { table: table3 },
      `이 표는 배치 형식의 입구일 뿐이다. 가구 묶음(식탁 세트, 침대 + 협탁), 마주 보기(소파 ↔ TV), 줄 세우기(조리대 줄)는 ② 카드(#125)에서 다룬다.`,
    ] },
    { title: '4. 다른 요소와의 관계: 벽, 문, 창, 설비, 실', body: [
      `가구는 벽에 등을 대고, 문 열림을 피하고, 설비 포트로 벽과 바닥에 묶인다. 문 정의서는 이미 문짝 궤적 안을 가구를 두지 않는 영역으로 적었다[C46]. 붙박이는 벽과의 연결 관계를 가진다[C2]. 위생기구와 가전은 포트를 통해 설비 벽(PS)에 묶이므로, 욕실과 부엌의 가구 자리는 실이 아니라 설비 벽이 먼저 정한다[C11]. 창과의 관계는 높이로 정해진다: 몸체 높이가 창대보다 낮으면 창 앞에 놓을 수 있다(추정).`,
      `쓰는 자리는 실의 최소 크기를 정한다. 침실 하나에 2인 침대와 장, 문을 넣고 표 3 으로 검사하면 일반 침실은 ${BR.plain.W} × ${BR.plain.L} m 가 최소다. 휠체어 사용 침실은 침대 한쪽에 회전 자리 1.5 를 두어 ${BR.acc.W} × ${BR.acc.L} m 가 되고 넓이가 ${Math.round((BR.acc.area / BR.plain.area - 1) * 100)}% 늘어난다[C48, F4]. 둘 다 #114 의 안방(4.15 × 4.2)에 든다.`,
      { figure: 'F4' },
      `같은 규칙을 #114 세대에 걸면 두 자리가 걸린다[F5, C49]. 안방 장의 앞 자리(0.9)가 침대 몸체에 0.2 들어가고, 식당 식탁의 북쪽 의자 뒤 자리와 의자 둘이 조리대 작업 통로 안에 있다. 식당·주방의 깊이 3.4 m 에는 조리대 + 작업 통로 + 조리대와 나란한 식탁(양쪽 의자) ${DINE_DEPTH} m 가 들지 않는다. 식탁을 돌려 긴 변을 조리대와 직각으로 두고, 침대를 0.3 옮기면 0곳이 된다. #114 의 "가구끼리 겹치지 않는다" 검사는 몸체만 봤기 때문에 이것을 놓쳤다.`,
      { figure: 'F5' },
    ] },
    { title: '5. 역사와 맥락: 붙박이 부엌, 좌식과 입식', body: [
      `붙박이 부엌은 동선을 줄이려는 설계에서 나왔다. 프랑크푸르트 부엌은 1926년 쉬테-리호츠키가 신프랑크푸르트 공공주택을 위해 설계한 1.9 × 3.4 m 의 방이다[C31]. 1932년까지 약 1만 세대에 가구와 가열대를 갖춘 채 설치되어 첫 붙박이 부엌으로 불린다[C32]. 좁은 평면은 걸음 수를 줄이려는 테일러주의 시도였고, 성인 한 사람용이라 둘이 일하기 어렵다는 비판을 받았다[C33].`,
      `우리 값으로 다시 그리면 그 비판이 숫자로 보인다. 1.9 m 폭에 양쪽 0.6 조리대를 둔다면 통로는 ${FRANK.aisle} m 로, NKBA 의 1인 작업 통로 ${KBA.aisle1} m 보다 좁다(조리대 깊이는 추정)[F6]. 같은 일을 지금 지침으로 하면 평행형 폭 ${r2(2 * EST.counterD + KBA.aisle1)} m, ㄱ자에서는 작업 삼각형 세 변이 ${KIT.legs.SC} · ${KIT.legs.CF} · ${KIT.legs.FS} m 로 범위 안에 든다[C19, C50].`,
      { figure: 'F6' },
      `한국에서 입식 부엌은 아파트와 함께 왔다. 재래 부엌은 작업대와 급배수가 없고 난방과 조리 열원이 섞여 있으며 방과 단차가 있었다[C37]. 1962년 마포아파트는 단지형 아파트의 시작으로 거실과 발코니를 들였고[C34], 1960년대 신문은 아파트 부엌이 노동을 덜어 준다고 썼으며 1980년대 기사에서 "입식"은 아파트의 장점으로 꼽혔다[C38]. 그래서 한국 아파트의 조리대 줄은 프랑크푸르트와 같은 계보의 붙박이다.`,
      `방은 끝까지 바닥 생활을 지켰다. 초기 아파트의 벽 라디에이터는 바닥이 차서 맞지 않았고, 1960년대 말부터 바닥 밑 온수관이 퍼졌다[C35]. 좌식 살림에서는 이부자리를 개어 장에 넣고 같은 바닥을 낮에 다른 일에 쓴다(추정)[C51]. 우리 말로 바꾸면 좌식 방의 가구는 "펼친 상태와 갠 상태"를 가진 가구이고, 쓰는 자리가 시간에 따라 바뀐다. 김치냉장고처럼 생활이 새 가구를 낳기도 한다[C36]. 이 둘은 종류표에 칸 하나(상태, 시간대)를 더 요구할 수 있다.`,
    ] },
    { title: '6. 액션 문장', body: [
      `가구를 놓는 문장은 "어디에 붙이고 무엇을 비우는가"를 함께 말해야 한다. 아래 여섯 문장은 모두 몸체 하나와 쓰는 자리를 함께 만들고, 결과구로 표 3 을 지킨다. 숫자는 법규 팩과 모듈 값의 예다[C14, C16, C24].`,
      { table: table4 },
    ] },
  ],
  conclusion: [
    `첫째, 배치에서 가구·위생기구·가전은 같은 속성 다섯(몸체, 높이, 쓰는 자리, 벽에 붙는 쪽, 설비)으로 적힌다. IFC 가 셋을 가르는 기준은 설비 연결뿐이다[C1, C10, C13]. 그래서 가구 원자 하나에 종류값으로 셋을 담고 내보낼 때 클래스를 고르는 안을 결정 요청 (가)에 올린다.`,
    `둘째, 쓰는 자리는 하나의 여유 값이 아니라 종류(앉고 눕기, 꺼내기, 서서 일하기, 지나기)를 가진 영역이고, 그 종류의 겹침 규칙이 실의 최소 크기와 배치 오류를 정한다. 첫 표만으로 #114 세대의 오류 두 자리를 찾았다[C49]. 그래서 가구 정의서의 핵심 칸은 치수보다 쓰는 자리와 겹침 규칙이다.`,
    `셋째, 숫자는 출처 층위가 다르다: 휠체어 값은 법령, 부엌·식탁 여유는 설계 지침, 몸체 치수는 KS·관행이다. 그래서 법규 팩(편의법)과 모듈 값(가구 몸체·여유)을 나눠 두면 된다(ADR-0058).`,
    `남은 일은 편의증진법 시행규칙 별표 1 과 KS 가구 표준의 원문 확인, 배치 형식(#125), 좌식 가구의 "갠 상태"를 칸으로 둘지의 판단이다.`,
  ],
  limitations: [
    '접속 불가: 국가법령정보센터(law.go.kr)는 이 세션의 네트워크 설정이 막아 내려받기가 안 됐다. 도구(WebFetch)로 연 시행령 별표 2 에는 값이 없었고, 시행규칙 별표 1 은 열지 못해 휠체어 값을 2016 서울시 매뉴얼로 읽었다(2차자료). 그 뒤 개정 여부는 확인하지 못했다.',
    'KS G 계열 가구 표준의 본문(치수 표)은 유료라 읽지 못했다. 표준 정보 쪽에서 존재와 개정일만 확인했다. 그래서 침대·소파·장·조리대 몸체 치수는 추정이다.',
    'NKBA 는 미국 지침이다. 한국 아파트 부엌 관행(조리대 높이 0.85, 깊이 0.6)과 다를 수 있다. 인치 값을 m 로 바꾸며 반올림했다.',
    '사이즈코리아 원자료(오금 높이, 앉은 엉덩이-무릎 길이)는 이번에 열지 못해 평균 키만 적었다. 의자·식탁 높이를 인체 치수에서 끌어내는 일은 남았다.',
    'IFC 4.3 문서 사이트 대신 원본 저장소 마크다운을 읽었다. Pset 의 속성 목록(높이 외)은 저장소 마크다운에 없어 확인하지 못했다.',
    'Panero·Zelnik, 노이페르트 같은 자료집은 이번에 열지 않았다. 해당 값은 잡지 규칙(2차자료)과 기억(추정)으로 대신했다.',
    '쓰는 자리를 사각형으로만 그렸다. 문짝 원호, 의자 빼는 궤적, 휠체어 회전 원은 사각형으로 어림했다.',
  ],
  next: [
    '가구 깊이 조사 ②(#125): 배치 형식 — 묶음(식탁 세트·침대 + 협탁), 마주 보기, 줄 세우기와 실 안 동선',
    '편의증진법 시행규칙 별표 1 원문과 KS 가구 표준 값으로 법규 팩·모듈 값 v0 표 만들기(가구·위생기구)',
  ],
  figures: [],
};
const FIG = {
  F1: { ...F1, caption: '가구의 행위 여섯 → 주거 종류 → IFC 4.3 대응. 파란 칸은 IFC 종류값이 없어 USERDEFINED 로 적어야 하는 것(장, 조리대)이 든 줄이다. 가구는 IfcFurniture 하나가 아니라 위생기구(IfcSanitaryTerminal)와 가전(IfcElectricAppliance)에 걸치고, 업무 칸막이·작업면은 가구 안에 집합되는 부품(IfcSystemFurnitureElement)이다. IFC 이름은 원본 문서에서 확인했다[C3, C5, C6, C12, C13].' },
  F2: { ...F2, caption: `열한 가지 가구를 같은 축척으로 그렸다. 검은 띠는 벽(벽에 붙는 쪽), 회색은 몸체, 파란 칸은 쓰는 자리, 옅은 칸은 함께 그린 참고 영역(소파 앞 거실 통로 ${KBA.walk}, 세면기·변기 뒤의 장애인 변기 칸 ${ACC.stall.join(' × ')})이다. 침대 옆·발치 ${EST.bedSide}, 장 앞 ${EST.wardFront}, 책상 뒤 ${EST.deskBack} 는 관행·어림[C27, C29, C45], 식탁 의자 쪽 ${KBA.seatNoTraffic}(식탁 끝에서), 냉장고 앞 ${KBA.clearFloor[1]}, 부엌 작업 통로 ${KBA.aisle1} 와 놓는 자리(조리대 위 파란 칸)는 NKBA 원문[C14, C16, C18, C21], 변기 옆 ${ACC.wcSide} 는 편의법 해설[C22]. 몸체 치수는 추정[C42~C44]. 자료집 도판을 옮기지 않고 원문 서술의 값으로 다시 그렸다.` },
  F3: { ...F3, caption: `쓰는 자리 겹침의 네 경우(같은 축척). (a) 식탁 끝에서 벽까지 ${KBA.seatNoTraffic}: 의자를 빼고 앉을 수 있지만 뒤로는 지나지 않는다 (b) ${KBA.seatWalkPast}: 앉은 사람 뒤로 걸어 지난다(파란 화살표). 비껴 지나기는 ${KBA.seatEdgePast}[C16] (c) 침대 옆 자리와 장 앞 자리가 겹친 곳(파란 굵은 칸)은 같은 사람이 번갈아 쓰므로 허용한다(추정) (d) #114 처럼 조리대 앞 1.2 에 식탁을 두면 작업 통로 ${KBA.aisle1} 와 의자 뒤 자리가 겹친다(파란 굵은 칸): 불가[C14, C16]. 규칙 전체는 표 3.` },
  F6: { ...F6, caption: `부엌 세 가지(같은 축척). (a) 프랑크푸르트 부엌의 방 크기 1.9 × 3.4[C31]에 양쪽 0.6 조리대를 둔다고 하면 통로는 ${FRANK.aisle}: 1인 작업 통로 ${KBA.aisle1} 보다 좁다. 실제 가구 배치는 원문 서술에서 확인하지 못해 조리대 깊이는 추정이다 (b) 지금 지침의 평행형: 0.6 + ${KBA.aisle1} + 0.6 = ${r2(2 * EST.counterD + KBA.aisle1)}, 여럿이면 ${r2(2 * EST.counterD + KBA.aisleN)}[C14] (c) ㄱ자 ${KIT.W} × ${KIT.H}: 개수대·가열대·냉장고 앞 가운데를 잇는 작업 삼각형(파란 선) ${KIT.legs.SC} · ${KIT.legs.CF} · ${KIT.legs.FS}, 합 ${KIT.sum} ≤ ${KBA.legSum}[C19]. 식기세척기는 개수대 바로 옆[C20], 놓는 자리는 개수대 ${KIT.land.sinkBelow}/${KIT.land.sinkAbove}, 가열대 ${KIT.land.cookLeft}/${KIT.land.cookRight}[C18].` },
  F4: { ...F4, caption: `같은 가구(2인 침대 1.5 × 2.0, 장 1.8 × 0.6, 문 0.9)로 침실 최소 내법을 구했다. 파란 칸은 쓰는 자리, 옅은 칸은 문 열림과 휠체어 회전 자리다. (a) 일반: 침대 양옆·발치 ${EST.bedSide}, 장 앞 ${EST.wardFront}. 침대 발치와 장 앞이 겹치는 것은 허용 (b) 휠체어: 침대 한쪽을 회전 자리 ${ACC.turn} 폭으로 넓혀(법정 침대 옆 ${ACC.bedSide} 이상) 회전 자리가 장 앞과 문 안쪽을 함께 덮는다[C24]. 넓이는 ${BR.plain.area} → ${BR.acc.area}㎡[C48]. 문은 열림 궤적이 몸체와 겹치지 않는 자리에 두었다[C46].` },
  F5: { ...F5, caption: `#114 의 85㎡ 홀형 세대(서쪽 절반: 안방·거실·방2·욕실·식당·주방)에 표 3 의 겹침 규칙을 걸었다. 실과 가구 좌표는 #114 gen.mjs 그대로다[C47]. 파란 칸은 쓰는 자리, 파란 굵은 칸은 불가 겹침이다. (a) 그대로: 안방 장 앞 자리(${EST.wardFront})가 침대 몸체에 들어가고, 식탁 북쪽 의자 뒤(${KBA.seatNoTraffic})가 조리대 작업 통로(${KBA.aisle1})와 겹친다 (b) 고친 뒤: 침대를 동쪽으로 0.3 옮기고, 식탁을 돌려 긴 변을 조리대와 직각으로 두어 의자를 동서 양쪽에 놓았다. 불가 0건[C49]. 동쪽 절반(방1·현관)은 불가 0건이라 그리지 않았다.` },
};
data.figures = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((k) => FIG[k]);
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');

const results = {
  values: { KBA, ACC, EST },
  catalog: CAT.map((c) => ({ name: c.name, w: r2(c.w), h: r2(c.h) })),
  kitchenRun: RUN, kitchen: { legs: KIT.legs, sum: KIT.sum, land: KIT.land }, frankfurt: FRANK,
  bedroom: { plain: { W: BR.plain.W, L: BR.plain.L, area: BR.plain.area }, acc: { W: BR.acc.W, L: BR.acc.L, area: BR.acc.area } },
  unit: { before: BAD0.map((b) => ({ kind: b.kind, a: b.a, b: b.b, r: b.r })), after: BAD1.length, dineDepthNeeded: DINE_DEPTH, dineDepthHave: r2(UD - 4.2) },
  grades, checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const fail = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - fail.length}/${checks.length} 통과`, JSON.stringify(grades));
for (const c of fail) console.log('실패:', c.name, JSON.stringify(c.got));
console.log(JSON.stringify({ bedroom: results.bedroom, unit: results.unit, kitchen: results.kitchen, run: RUN.len }, null, 0));
process.exitCode = fail.length ? 1 : 0;
