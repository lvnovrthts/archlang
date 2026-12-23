#!/usr/bin/env node
// #111 보고서 생성: export-ifc.mjs → scene-e3c.ifc, read-ifc.mjs 로 다시 읽어 대조 → results.json + data.json. 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportIfc, SCENE_LOG, ASSUME } from './export-ifc.mjs';
import { roundTrip } from './read-ifc.mjs';
import { MAPPING, MISSING, CATS, coverage } from './mapping.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const { text, scene, logHash, entityCount } = exportIfc();
writeFileSync(join(DIR, 'scene-e3c.ifc'), text);
const RT = roundTrip(text, scene, SCENE_LOG);
const COV = coverage();
const missing = MAPPING.filter((r) => MISSING.has(r.how));
const byHow = Object.fromEntries(CATS.map((c) => [c, MAPPING.filter((r) => r.how === c).length]));
const IOS = existsSync(join(DIR, 'ifcopenshell-check.json')) ? JSON.parse(readFileSync(join(DIR, 'ifcopenshell-check.json'), 'utf8')) : null;
const results = {
  entities: entityCount, bytes: text.length, logLines: SCENE_LOG.length, logSha256: logHash, assume: ASSUME,
  check: RT.check, rows: RT.rows, allSame: RT.allSame, replay: RT.replay, geomOnly: RT.geomOnly,
  spaces: scene.spaces.map((s) => ({ id: s.id, name: s.name, axisArea: s.axisArea, gross: s.gross, net: s.net, bound: s.bound })),
  bounds: RT.read.bounds, mapping: { rows: MAPPING.length, byHow, missing: missing.length, out: MAPPING.filter((r) => r.out).length, coverage: COV },
  ifcopenshell: IOS,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

const S1 = results.spaces.find((s) => s.id === 'S1'), S2 = results.spaces.find((s) => s.id === 'S2');
const fit = (c) => c.속성 + c.형상 + c.표준집합 + c.관계;
const nFit = MAPPING.length - missing.length;
const R2 = (x) => Math.round(x * 100) / 100;

// ---------- 도판 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const wallR = { W1: rect(0, -0.1, 10, 0.1), W2: rect(9.9, 0, 10.1, 6), W3: rect(0, 5.9, 10, 6.1), W4: rect(-0.1, 0, 0.1, 6), W5: rect(5.9, 0, 6.1, 3.5), W8: rect(1.5, 4.1, 3.5, 4.3) };
const arc = (c, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * Math.PI / 180; return [R2(c[0] + r * Math.cos(a)), R2(c[1] + r * Math.sin(a))]; });
const shift = (sh, [dx, dy]) => ({ ...sh, ...(sh.points ? { points: sh.points.map(([x, y]) => [R2(x + dx), R2(y + dy)]) } : {}), ...(sh.at ? { at: [R2(sh.at[0] + dx), R2(sh.at[1] + dy)] } : {}), ...(sh.textAt ? { textAt: [R2(sh.textAt[0] + dx), R2(sh.textAt[1] + dy)] } : {}) });
const F1 = {
  id: 'F1', view: 'plan', width: 14.6, height: 10.2,
  caption: `시험 장면. #105 장면 1(E3c)의 액션 기록 13줄에 판 SL1 한 줄을 더한 14줄을 펼친 요소 목록이다. 10 × 6 m 한 실 S0 을 축 2 위의 벽 W5(길이 3.5 m)와 가상 경계 VB1 이 S1 거실과 S2 주방으로 쪼갰고, S1 안에 혼자 선 벽 W8, 바깥벽 W1 에 개구부 O1 과 문 D1(폭 0.9 m)이 있다. 판 SL1 은 E3c 에 없어 이 카드가 더했다(축 사각형 1–3 × A–B 를 벽 반두께 0.1 m 만큼 키운 윤곽). 면적은 축(중심선) 면적이다. 문은 바깥으로 연다(여는 쪽 파생). [C3, C4]`,
  shapes: [
    ...[['1', 0], ['2', 6], ['3', 10]].flatMap(([t, x]) => [{ kind: 'polyline', points: [[x, -1.6], [x, 7.2]], role: 'axis' }, { kind: 'dot', at: [x, 7.6], text: t, role: 'note' }]),
    ...[['A', 0], ['B', 6]].flatMap(([t, y]) => [{ kind: 'polyline', points: [[-1.2, y], [11.2, y]], role: 'axis' }, { kind: 'dot', at: [11.6, y], text: t, role: 'note' }]),
    { kind: 'polygon', points: rect(0.1, 0.1, 5.9, 5.9), role: 'space' },
    { kind: 'polygon', points: rect(6.1, 0.1, 9.9, 5.9), role: 'space' },
    { kind: 'text', at: [3, 2.4], text: 'S1 거실', role: 'note' }, { kind: 'text', at: [3, 1.8], text: '36 ㎡', size: 's', role: 'note' },
    { kind: 'text', at: [8, 2.4], text: 'S2 주방', role: 'note' }, { kind: 'text', at: [8, 1.8], text: '24 ㎡', size: 's', role: 'note' },
    { kind: 'polygon', points: rect(-0.1, -0.1, 10.1, 6.1), role: 'beyond' },
    { kind: 'text', at: [10.5, -0.75], text: 'SL1', size: 's', anchor: 'start', role: 'note' },
    ...Object.entries(wallR).map(([id, p]) => ({ kind: 'polygon', points: id === 'W1' ? rect(1.9, -0.1, 10, 0.1) : p, role: 'cut' })),
    { kind: 'polygon', points: rect(0, -0.1, 1, 0.1), role: 'cut' },
    { kind: 'polyline', points: [[6, 3.5], [6, 6]], role: 'accent' },
    { kind: 'text', at: [6.25, 4.75], text: 'VB1', size: 's', anchor: 'start', role: 'note' },
    { kind: 'text', at: [6.25, 2.6], text: 'W5', size: 's', anchor: 'start', role: 'note' },
    { kind: 'text', at: [2.5, 4.65], text: 'W8', size: 's', role: 'note' },
    { kind: 'text', at: [5, 6.45], text: 'W3', size: 's', role: 'note' },
    { kind: 'text', at: [-0.45, 3], text: 'W4', size: 's', anchor: 'end', role: 'note' },
    { kind: 'text', at: [10.45, 3], text: 'W2', size: 's', anchor: 'start', role: 'note' },
    { kind: 'text', at: [5, -0.45], text: 'W1', size: 's', role: 'note' },
    { kind: 'polygon', points: rect(1, -0.1, 1.9, 0.1), role: 'opening' },
    { kind: 'polyline', points: [[1, -0.1], [1, -1.0]], role: 'opening' },
    { kind: 'polyline', points: arc([1, -0.1], 0.9, -90, 0), role: 'opening' },
    { kind: 'text', at: [2.15, -0.75], text: 'D1', size: 's', anchor: 'start', role: 'note' },
  ].map((sh) => shift(sh, [1.7, 1.9])),
};

const box = (x, y, w, h, role = 'mass') => ({ kind: 'polygon', points: rect(x, y, x + w, y + h), role });
const tx = (x, y, t, size = 's', anchor = 'middle') => ({ kind: 'text', at: [x, y], text: t, size, anchor, role: 'note' });
const F2 = {
  id: 'F2', view: 'diagram', width: 21, height: 12.4, wide: true,
  caption: `내보낸 파일의 뼈대. 왼쪽 열은 공간 구조(IfcRelAggregates 로 프로젝트 → 대지 → 건물 → 층), 가운데는 층에 포함된 요소(IfcRelContainedInSpatialStructure), 오른쪽은 뚫기·채우기와 실 경계다. 실은 요소가 아니라 공간 구조 요소라서 층에 포함되지 않고 층을 나눈다(Aggregates). 파란 상자는 표준에 칸이 없어 우리 이름으로 붙인 속성 집합이다. 수는 다시 읽은 엔터티 수다. [C5, C17~C21]`,
  shapes: [
    box(0.2, 10.4, 4.8, 1.4), tx(2.6, 11.1, 'IfcProject'),
    box(0.2, 7.9, 4.8, 1.4), tx(2.6, 8.6, 'IfcSite'),
    box(0.2, 5.4, 4.8, 1.4), tx(2.6, 6.1, 'IfcBuilding'),
    box(0.2, 2.9, 4.8, 1.4), tx(2.6, 3.6, 'IfcBuildingStorey L1'),
    box(0.2, 0.2, 4.8, 1.4), tx(2.6, 0.9, 'IfcSpace ×2 (S1·S2)'),
    { kind: 'arrow', points: [[2.6, 10.4], [2.6, 9.3]], role: 'note' }, { kind: 'arrow', points: [[2.6, 7.9], [2.6, 6.8]], role: 'note' },
    { kind: 'arrow', points: [[2.6, 5.4], [2.6, 4.3]], role: 'note' }, { kind: 'arrow', points: [[2.6, 2.9], [2.6, 1.6]], role: 'note' },
    tx(2.9, 2.25, '나눔(Aggregates)', 's', 'start'),
    box(6.6, 8.6, 5.0, 1.1), tx(9.1, 9.15, 'IfcWall ×6'),
    box(6.6, 7.1, 5.0, 1.1), tx(9.1, 7.65, 'IfcVirtualElement VB1'),
    box(6.6, 5.6, 5.0, 1.1), tx(9.1, 6.15, 'IfcDoor D1'),
    box(6.6, 4.1, 5.0, 1.1), tx(9.1, 4.65, 'IfcSlab SL1'),
    box(6.6, 2.6, 5.0, 1.1), tx(9.1, 3.15, 'IfcGrid G1 (축 5)'),
    { kind: 'polyline', points: [[5.0, 3.6], [5.8, 3.6], [5.8, 9.15], [6.6, 9.15]], role: 'note' },
    ...[7.65, 6.15, 4.65, 3.15].map((y) => ({ kind: 'polyline', points: [[5.8, y], [6.6, y]], role: 'note' })),
    tx(5.8, 9.75, '포함', 's', 'middle'),
    box(13.6, 8.6, 5.4, 1.1), tx(16.3, 9.15, 'IfcOpeningElement O1'),
    { kind: 'arrow', points: [[11.6, 9.15], [13.6, 9.15]], text: '뚫기', textAt: [12.6, 9.55], role: 'accent' },
    { kind: 'arrow', points: [[16.3, 8.6], [11.6, 6.4]], text: '채우기', textAt: [14.8, 7.15], role: 'accent' },
    box(13.6, 1.6, 5.4, 1.5), tx(16.3, 2.6, 'IfcRelSpaceBoundary'), tx(16.3, 2.0, '×10 (가상 2)'),
    { kind: 'polyline', points: [[5.0, 0.9], [12.6, 0.9], [12.6, 2.35], [13.6, 2.35]], role: 'note' },
    { kind: 'polyline', points: [[11.6, 8.8], [12.6, 8.8], [12.6, 2.35]], role: 'note' },
    box(13.6, 10.4, 7.2, 1.4, 'zone'), tx(17.2, 11.1, 'Archlang_ActionLog (기록 14줄)'),
    { kind: 'polyline', points: [[5.0, 11.1], [13.6, 11.1]], role: 'accent' },
    box(13.6, 4.4, 7.2, 1.5, 'zone'), tx(17.2, 5.4, 'Archlang_Element'), tx(17.2, 4.8, '요소마다 15개 집합'),
    { kind: 'polyline', points: [[11.6, 5.0], [13.6, 5.0]], role: 'accent' },
  ],
};

const F3 = {
  id: 'F3', view: 'plan', wide: true,
  caption: `기하 표현 셋. (a) 벽 W1 의 국소 좌표: 배치 원점은 꼭짓점 1A, x 축은 1A → 3A. Axis 표현(Curve2D)은 축선 두 점, Body 표현(SweptSolid)은 두께 0.2 m 사각 윤곽을 높이 ${ASSUME.storeyHeight} m 로 돌출한 IfcExtrudedAreaSolid 다. 개구부 O1 은 벽 배치에 상대로 놓이고, 윤곽(0.9 × 2.1 m)을 벽 면에서 두께만큼 벽을 가로질러 돌출한다. 문 D1 의 국소 +Y(여는 쪽)는 바깥을 향한다. (b) W1 입면: 뚫기 관계(IfcRelVoidsElement)가 벽 몸체에서 개구부 몸체를 빼므로, IfcOpenShell 이 계산한 W1 부피는 6.000 − 0.378 = 5.622 ㎥ 다. (c) 실 S1 의 몸체 윤곽: v0 은 축 윤곽(파란 선, 36 ㎡)을 냈다. 옅은 면이 둘러싼 벽 면 안쪽 윤곽이다. IFC 수량의 GrossFloorArea 는 둘러싼 벽 면 안쪽이라 ${S1.gross} ㎡, NetFloorArea 는 안의 벽 W8 까지 빼 ${S1.net} ㎡ 다. [C9~C11, C16, C22, C23]`,
  panels: [
    { title: '벽 W1 평면, 국소 좌표', width: 11, height: 4.2, shapes: [
      { kind: 'polygon', points: rect(0, 1.9, 10, 2.1), role: 'cut' },
      { kind: 'polyline', points: [[-0.4, 2], [10.4, 2]], role: 'axis' },
      { kind: 'polygon', points: rect(1, 1.9, 1.9, 2.1), role: 'opening' },
      { kind: 'arrow', points: [[3.2, 2.0], [5.4, 2.0]], role: 'accent', text: '국소 x', textAt: [4.3, 2.45] },
      { kind: 'dot', at: [0, 2], text: '1A', role: 'note' },
      { kind: 'dot', at: [10, 2], text: '3A', role: 'note' },
      { kind: 'arrow', points: [[1.45, 1.8], [1.45, 0.7]], role: 'accent', text: '문 +Y', textAt: [2.45, 1.0] },
      tx(2.3, 2.55, 'O1', 's', 'start'),
      tx(7.6, 3.5, 'S1 쪽'), tx(7.6, 1.2, '바깥'),
      tx(6.4, 0.4, 'Axis 두 점 · Body 사각 윤곽 돌출'),
    ] },
    { title: 'W1 입면, 몸체 − 개구부', width: 11, height: 4.2, shapes: [
      { kind: 'polygon', points: rect(0, 0.4, 1, 3.4), role: 'beyond' },
      { kind: 'polygon', points: [[1.9, 0.4], [10, 0.4], [10, 3.4], [0, 3.4], [0, 2.5], [1.9, 2.5]], role: 'beyond' },
      { kind: 'polygon', points: rect(1, 0.4, 1.9, 2.5), role: 'opening' },
      { kind: 'polyline', points: [[-0.4, 0.4], [10.4, 0.4]], role: 'note' },
      { kind: 'dim', points: [[1, 0.4], [1.9, 0.4]], offset: -0.35, text: '0.9' },
      { kind: 'dim', points: [[1.9, 0.4], [1.9, 2.5]], offset: 0.3, text: '2.1' },
      { kind: 'dim', points: [[10, 0.4], [10, 3.4]], offset: 0.35, text: String(ASSUME.storeyHeight) },
      tx(6, 1.9, 'W1 5.622 ㎥'),
    ] },
    { title: '실 S1 윤곽: 축 대 안목', width: 11, height: 7.2, shapes: [
      { kind: 'polygon', points: [[0.1, 0.1], [5.9, 0.1], [5.9, 3.5], [6, 3.5], [6, 5.9], [0.1, 5.9]].map(([x, y]) => [x + 2.4, y + 0.6]), role: 'space' },
      { kind: 'polyline', points: [[0, 0], [6, 0], [6, 6], [0, 6], [0, 0]].map(([x, y]) => [x + 2.4, y + 0.6]), role: 'accent' },
      { kind: 'polygon', points: rect(3.9, 4.7, 5.9, 4.9), role: 'cut' },
      tx(5.4, 3.3, `축 ${S1.axisArea}`), tx(5.4, 2.6, `Gross ${S1.gross}`), tx(5.4, 1.9, `Net ${S1.net}`),
      tx(4.9, 5.25, 'W8', 's'),
      tx(8.6, 2.35, 'W5', 's', 'start'), tx(8.6, 5.1, 'VB1', 's', 'start'),
      tx(2.1, 3.6, 'W4', 's', 'end'),
    ] },
  ],
};

// 대응 칸 막대: 표준에 맞음 / 우리 집합·기록 / 안 냄
const rowsCov = COV;
const F4shapes = [];
rowsCov.forEach((c, i) => {
  const y = (rowsCov.length - 1 - i) * 1.1 + 0.3, h = 0.75;
  const a = fit(c), b = c.우리집합 + c.기록만, d = c.안냄;
  const x0 = 3.2;
  F4shapes.push(tx(2.9, y + h / 2, c.el, 's', 'end'));
  if (a) { F4shapes.push(box(x0, y, a, h, 'mass')); F4shapes.push(tx(x0 + a / 2, y + h / 2, String(a))); }
  if (b) { F4shapes.push(box(x0 + a, y, b, h, 'zone')); F4shapes.push(tx(x0 + a + b / 2, y + h / 2, String(b))); }
  if (d) { F4shapes.push(box(x0 + a + b, y, d, h, 'ghost')); F4shapes.push(tx(x0 + a + b + d / 2, y + h / 2, String(d))); }
});
const top = rowsCov.length * 1.1 + 0.4;
F4shapes.push(box(3.2, top, 0.8, 0.6, 'mass'), tx(4.2, top + 0.3, '표준 칸(속성·형상·Pset·Qto·관계)', 's', 'start'));
F4shapes.push(box(3.2, top + 0.9, 0.8, 0.6, 'zone'), tx(4.2, top + 1.2, '우리 속성 집합 또는 기록으로만', 's', 'start'));
F4shapes.push(box(14.2, top + 0.9, 0.8, 0.6, 'ghost'), tx(15.2, top + 1.2, '내지 않음', 's', 'start'));
const F4 = {
  id: 'F4', view: 'diagram', width: 22, height: top + 1.8,
  caption: `정의서 칸 ↔ IFC 대응표 v0 의 갈래. 정의서 8개와 기록의 칸 ${MAPPING.length}개 중 ${nFit}개는 IFC 표준 칸(직접 속성 ${byHow.속성}, 형상 ${byHow.형상}, 표준 Pset·Qto ${byHow.표준집합}, 관계 ${byHow.관계})에 들어가고, ${missing.length}개는 빠진다: 우리 속성 집합(Archlang_Element 등) ${byHow.우리집합}, 액션 기록으로만 ${byHow.기록만}, 내지 않음 ${byHow.안냄}. 막대 길이가 칸 수다. 빠진 칸은 모두 까닭이 있다(부록 표). [C33]`,
  shapes: F4shapes,
};

const F5 = {
  id: 'F5', view: 'diagram', width: 21, height: 8.6, wide: true,
  caption: `되읽기 시험. 기록 14줄을 펼쳐 IFC 파일(엔터티 ${entityCount}개)을 쓰고, 우리 파서로 끝까지 읽은 뒤 두 길로 대조했다. (가) 형상과 관계만 읽으면 요소 수·벽 길이·실 면적·판 면적·문 폭·뚫기 짝이 모두 원래 장면과 같다. 그러나 벽 끝이 어느 축 교점인지, 실의 부모, 개구부를 어느 끝에서 쟀는지는 좌표만 남아 알 수 없다. (나) 프로젝트의 Archlang_ActionLog 에서 기록을 꺼내 다시 펼치면 요소 목록이 글자까지 같다. IfcOpenShell 은 같은 파일을 스키마 오류 0, 규칙 오류 0 으로 열었다. [C4~C8, C17]`,
  shapes: [
    box(0.2, 3.6, 4, 1.6, 'zone'), tx(2.2, 4.65, '액션 기록 14줄'), tx(2.2, 4.0, '원본'),
    { kind: 'arrow', points: [[4.2, 4.4], [5.8, 4.4]], role: 'note', text: '펼침', textAt: [5.0, 4.85] },
    box(5.8, 3.6, 4, 1.6), tx(7.8, 4.65, '요소 목록'), tx(7.8, 4.0, '파생값'),
    { kind: 'arrow', points: [[9.8, 4.4], [11.4, 4.4]], role: 'note', text: '내보냄', textAt: [10.6, 4.85] },
    box(11.4, 3.6, 4, 1.6), tx(13.4, 4.65, 'scene-e3c.ifc'), tx(13.4, 4.0, `엔터티 ${entityCount}`),
    { kind: 'arrow', points: [[15.4, 4.9], [16.6, 6.6]], role: 'note' },
    { kind: 'arrow', points: [[15.4, 3.9], [16.6, 2.2]], role: 'note' },
    box(16.6, 6.2, 4.2, 2.0), tx(18.7, 7.65, '(가) 형상·관계'), tx(18.7, 7.05, '수·면적 같음'), tx(18.7, 6.5, '축 참조·부모 없음'),
    box(16.6, 0.4, 4.2, 2.0, 'zone'), tx(18.7, 1.85, '(나) 기록 꺼내기'), tx(18.7, 1.25, '다시 펼침'), tx(18.7, 0.7, '글자까지 같음'),
    { kind: 'arrow', points: [[16.6, 1.0], [2.2, 1.0], [2.2, 3.6]], role: 'accent' },
  ],
};

// ---------- 본문 ----------
const T1 = { caption: `표 1. 원래 장면과 내보낸 IFC 를 다시 읽은 값(read-ifc.mjs, results.json rows). 모두 같다. [C5~C7]`, head: ['항목', '원래 장면', 'IFC 에서 읽음', '같음'], rows: RT.rows.filter((r) => !/^벽 W[2-4]/.test(r.item)).map((r) => [r.item + (r.note ? ` (${r.note})` : ''), JSON.stringify(r.orig).replace(/"/g, ''), JSON.stringify(r.back).replace(/"/g, ''), r.same ? '예' : '아니오']) };
const T2 = { caption: `표 2. 빠진 칸 ${missing.length}개와 까닭(mapping.mjs). 갈래 "우리집합" 은 Archlang_Element 같은 우리 속성 집합에 싣는 칸, "기록만" 은 액션 기록으로만 가는 칸, "안냄" 은 내보내지 않는 칸이다. v0 파일에 실제로 쓴 칸은 "냄" 이다. [C33]`, head: ['정의서', '칸', '갈래', '자리', 'v0', '까닭'], rows: missing.map((r) => [r.el, r.field, r.how, r.ifc, r.out ? '냄' : '-', r.why]) };
const T3 = { caption: `표 3. 표준 칸에 들어가는 대응(시험 장면이 쓰는 칸 위주, 전체 ${nFit}행은 mapping.mjs). [C10~C15, C18~C23]`, head: ['정의서', '칸', '갈래', 'IFC 자리', 'v0'], rows: MAPPING.filter((r) => !MISSING.has(r.how) && r.out).map((r) => [r.el, r.field, r.how, r.ifc, '냄']) };

const data = {
  id: 'R-2026-12-24-ifc-export',
  title: 'IFC 내보내기 시험 v0: 액션 기록 장면 하나를 IFC 4.3 파일로, 칸 대응표',
  date: '2026-12-24', dept: 'research', issue: 111,
  summary: [
    `#105 장면 1(E3c: 벽 6, 가상 경계 1, 문 1, 실 2)에 판 한 줄을 더한 기록 14줄을 의존성 없는 Node 스크립트로 IFC4X3_ADD2 STEP 파일(엔터티 ${entityCount}개)로 냈다. 우리 파서와 IfcOpenShell 0.9 모두 끝까지 읽었고 스키마·규칙 오류 0 이다.`,
    `다시 읽은 요소 수·벽 길이·실 면적(36, 24 ㎡)·판 면적(63.24 ㎡)·문 폭이 원래와 같다. 프로젝트 속성 집합에 실은 액션 기록을 꺼내 다시 펼치면 요소 목록이 글자까지 같다.`,
    `정의서 8개와 기록의 칸 ${MAPPING.length}개 중 ${nFit}개는 IFC 표준 칸에 들어가고 ${missing.length}개는 빠진다(우리 속성 집합 ${byHow.우리집합}, 기록으로만 ${byHow.기록만}, 내지 않음 ${byHow.안냄}). 빠지는 것은 주로 "무엇에 맞췄나"(축 교점, 받침 열, 실 부모)다.`,
    `IFC 실 면적 수량은 벽 안쪽 기준이라 우리 축 면적과 다르다(S1 축 36 / Gross ${S1.gross} / Net ${S1.net}). 실 몸체를 어느 윤곽으로 낼지가 가장 중요한 결정 요청이다(D-173).`,
    'PLACEHOLDER',
  ],
  abstract: '',
  questions: [
    '#105 의 장면 하나(벽·문·실·판)를 IFC 4.3 파일(STEP 텍스트)로 내면, 정의서(research/elements/EL-*.md)의 각 칸은 어느 IFC 엔터티·속성에 들어가고, 어느 칸이 맞지 않는가?',
    '기하는 어떻게 표현하는가(벽 = IfcExtrudedAreaSolid, 실 = 경계, 개구부 = IfcOpeningElement + IfcRelVoidsElement 등)?',
    '액션 기록과 형식 기록은 IFC 의 어디로 가는가(속성 집합, 파생되는 IfcOwnerHistory)?',
    '외부 의존성 없이 Node 로 쓸 수 있는가, 어떻게 검사하는가?',
  ],
  sections: [
    { title: '무엇을 내보냈나: 기록 14줄의 한 층 장면', body: [
      `원본은 액션 기록이고 벽·실 목록은 그 기록을 펼쳐 계산한 파생값이다 [C1]. 그러므로 IFC 내보내기는 기록을 펼친 뒤 그 결과를 IFC 로 옮기는 마지막 단계이고, 정의서는 IFC 4.3 에 최대한 맞춘다는 원칙 아래 있다 [C2]. 이 카드는 그 마지막 단계를 처음 실제로 돌려 본다.`,
      `시험 장면은 #105 의 장면 1(E3c)이다. 10 × 6 m 한 실 S0 을 축 2 위의 벽 W5 와 **가상 경계** VB1, 곧 벽 없이 실을 나누는 선이 거실 S1 과 주방 S2 로 쪼갰고, 바깥벽 W1 에 문 D1 이 있으며, 거실 안에 혼자 선 벽 W8 이 있다 [C3]. 다섯 장면 가운데 벽·문·실이 함께 있고 IFC 에서 따로 다뤄야 하는 가상 경계와 혼자 선 벽까지 든 장면이라 골랐다. E3c 에는 판이 없어서 기록 끝에 "판 놓기" 한 줄(축 1–3 × A–B, 벽 반두께 0.1 m 만큼 키움)을 더했다 [C4]. 그림 1 이 그 장면이다.`,
      { figure: 'F1' },
      `기록에 없어 내보내기가 가정한 값이 넷 있다: 층 높이 ${ASSUME.storeyHeight} m, 판 두께 ${ASSUME.slabThickness} m, 문 높이 ${ASSUME.doorHeight} m, 레벨 높이 0. 위 레벨이 없으니 벽 위끝(top_ref)을 계산할 수 없어 층 높이로 대신했다. 이 값들은 파일 안 Archlang_Export 집합의 Assumptions 칸에 그대로 적었다 [C4].`,
    ] },
    { title: '파일의 뼈대: 공간 구조, 포함, 뚫기와 채우기', body: [
      `IFC 파일은 프로젝트에서 시작하는 공간 구조 나무를 IfcRelAggregates 로 잇는다 [C22]. 우리 파일은 프로젝트 → 대지 → 건물 → 층(L1) 한 줄이다. 레벨 L1 은 독립 엔터티가 없으므로 층 하나와 그 Elevation 으로 낸다. 벽·가상 경계·문·판·격자는 IfcRelContainedInSpatialStructure 로 층에 포함된다 [C22]. 실은 요소가 아니라 공간 구조 요소이므로 층에 포함되지 않고 층을 나누는(Aggregates) 쪽이다. 그림 2 가 파일의 뼈대다.`,
      { figure: 'F2' },
      `벽에 문을 다는 일은 두 관계로 갈린다. **뚫기**(IfcRelVoidsElement)는 벽 하나와 개구부 하나를 잇고 벽 형상에서 개구부 형상을 뺀다 [C18]. **채우기**(IfcRelFillsElement)는 개구부와 문을 잇는다 [C19]. 개구부를 채운 문도 층에 따로 포함시켜야 한다 [C21]. 우리 정의서의 "숙주 → 개구부 → 채움" 사슬이 그대로 이 두 관계가 된다.`,
      `실 경계는 IfcRelSpaceBoundary 로 냈다. 경계 하나는 실 하나와 요소 하나를 잇고, 물리(PHYSICAL)·가상(VIRTUAL), 안(INTERNAL)·바깥(EXTERNAL)을 적는다. 가상 경계는 IfcVirtualElement 를 가리켜야 한다 [C20]. DCEL 의 face 가 이미 경계 요소 목록을 알고 있으므로, 실 둘의 경계 10개(가상 2)는 face 의 변에서 바로 나왔다 [C5]. 혼자 선 벽 W8 은 face 의 바깥 경계가 아니라서 경계 관계에 들지 않았다. 이것이 맞는지는 IFC 의 2차 경계 규약을 더 읽어야 한다.`,
      `IFC 의 격자 축(IfcGridAxis)은 GlobalId 가 없는 엔터티다. 속성이 AxisTag, AxisCurve, SameSense 셋뿐이다 [C14]. 우리 축 정의서도 IFC 축은 격자 밖에 홀로 서지 못한다고 적는다 [C26]. 그래서 축 ID 와 축 종류(대칭축·정렬축)는 격자에 붙인 우리 속성 집합으로 실었다.`,
    ] },
    { title: '기하 표현: 돌출 몸체, 축선, 상대 배치', body: [
      `벽은 두 표현을 갖는다. **Axis** 표현은 벽 국소 좌표의 두 점 폴리라인이고, **Body** 표현은 두께 사각 윤곽(IfcArbitraryClosedProfileDef)을 층 높이만큼 위로 돌출한 IfcExtrudedAreaSolid 다 [C23]. 배치 원점은 벽의 한 꼭짓점이고 x 축은 그 벽의 방향이다. 두께와 높이는 IfcWall 의 속성이 아니라 형상과 수량 집합(Qto_WallBaseQuantities 의 Length = 중심선 길이, Width = 두께)에만 있다 [C11]. 그림 3 (a) 가 벽 W1 의 국소 좌표다.`,
      { figure: 'F3' },
      `개구부는 벽 배치에 상대로 놓이고 윤곽을 벽을 가로질러 돌출한다 [C23]. 처음 내보낸 파일은 IfcOpenShell 의 규칙 검사에서 8곳이 걸렸다: 배치에 x 방향(RefDirection)만 주고 z 방향(Axis)을 비우면 안 된다는 규칙이다 [C16]. 둘을 함께 주도록 고친 뒤 규칙 오류는 0 이 되었고, IfcOpenShell 이 불리언 차집합까지 계산한 W1 부피는 5.622 ㎥(6.000 − 문 자리 0.378)였다 [C17]. 그림 3 (b) 가 그 입면이다.`,
      `문은 국소 +Y 쪽으로 열린다 [C24]. 정의서는 여는 쪽을 피난 방향으로 파생하라고 하지만, v0 는 "벽 한쪽이 어느 실에도 없으면 그쪽이 바깥"만 판정했다. D1 은 바깥벽에 있어 배치를 180° 돌려 +Y 를 바깥으로 놓았다 [C32]. 안쪽 문의 피난 깊이 계산은 하지 않았다.`,
      `실은 DCEL face 의 축 윤곽을 그대로 돌출했다. 문제는 면적이다. IFC 수량 GrossFloorArea 는 실 안의 기둥·벽은 포함하고 벽 마감은 빼는 넓이, NetFloorArea 는 실 안의 요소까지 뺀 넓이로 정의된다 [C10]. 우리 실 S1 의 축 면적은 36 ㎡ 지만, 둘러싼 벽 면 안쪽으로 재면 ${S1.gross} ㎡, 안의 벽 W8 까지 빼면 ${S1.net} ㎡ 다(S2 는 ${S2.axisArea} / ${S2.gross} / ${S2.net}) [C9]. 우리 말로 바꾸면, 축 면적은 IFC 수량 어디에도 없는 값이다. 그림 3 (c) 가 두 윤곽의 차이다. 저작 도구들은 대개 실 몸체를 벽 안쪽 면으로 둔다고 알려져 있으나 이번에 확인하지 않았다 [C31].`,
    ] },
    { title: '정의서 칸 ↔ IFC 대응표 v0', body: [
      `시험 장면이 쓰는 정의서 8개(벽, 개구부, 문, 실, 슬래브, 레벨, 격자, 축)와 기록의 칸을 한 행씩 IFC 자리에 맞췄다. ${MAPPING.length}행 가운데 ${nFit}행이 표준 칸에 들어가고 ${missing.length}행이 빠진다 [C33]. 그림 4 가 정의서별 갈래이고, 표 3 이 v0 파일이 실제로 쓴 표준 칸, 표 2 가 빠진 칸과 까닭이다.`,
      { figure: 'F4' },
      `빠지는 칸에는 공통점이 있다. IFC 는 결과(좌표, 윤곽, 높이)를 적고, 그 결과가 **무엇에 맞춰 정해졌는지**는 적지 않는다. 벽 끝이 축 교점 2A 에 묶였다는 사실, 개구부를 1A 쪽 끝에서 쟀다는 사실, 판 윤곽이 받침 열에서 d 만큼이라는 규칙, 실이 S0 을 쪼개 생겼다는 사실이 모두 그렇다. IfcGridPlacement 는 배치 원점 하나만 격자에 묶을 수 있고 IfcRelPositions 는 위치를 정하지 않는다 [C25]. 우리 말로 바꾸면, IFC 는 질서 요소 → 실체의 통제 관계를 거의 담지 못한다. 그래서 이 칸들은 Archlang_Element 집합에 싣거나 기록으로만 보낸다.`,
      `표준 쪽에서 새로 찾은 짝도 있다. 문 정의서의 egress_required(법령이 피난 방향 열림을 요구하는 문)는 Pset_DoorCommon.FireExit(국가 법규상 피난 출구인가)와 뜻이 가깝다 [C12]. 실 ID 는 Name, 실 이름은 LongName, 가상 경계는 PredefinedType BOUNDARY 인 IfcVirtualElement 로 간다 [C15].`,
      { table: T3 },
      { table: T2 },
    ] },
    { title: '액션 기록과 형식 기록은 어디로 가나', body: [
      `IFC 에는 액션이나 작업 이력을 담는 엔터티가 없다. 가장 가까운 IfcOwnerHistory 는 소유자·응용·변경 행위·날짜를 적는데, IFC4X3_ADD2 에서 IfcRoot 의 OwnerHistory 칸은 선택이다 [C13]. #105 가 정리했듯 이 값은 기록에서 파생할 수 있다. v0 는 비워 두었다.`,
      `기록은 프로젝트에 붙인 속성 집합 Archlang_ActionLog 에 한 줄 = IfcText 하나(JSON)로 실었다. 요소마다 붙인 Archlang_Element 에는 그 요소를 만든 기록 번호(CreatedBy)와 건드린 번호(TouchedBy)를 적었다. 집합 이름에 Pset_ 를 쓰지 않은 것은 그 머리말이 buildingSMART 표준 집합용이라고 알고 있기 때문이다 [C30]. 파일이 어느 기록에서 나온 캐시인지는 Archlang_Export 의 기록 지문(SHA-256)으로 적었다. 스냅숏은 판을 단 캐시라는 결정과 같은 꼴이다 [C36].`,
      `이렇게 실으면 IFC 파일이 원본을 들고 다닌다. 다시 읽어 기록을 꺼내 펼치면 요소 목록이 글자까지 같았다 [C7]. 반대로 기록 없이 형상만 읽으면 수와 넓이는 같지만 축 참조와 부모가 사라진다 [C8]. 그림 5 가 두 길이다.`,
      { figure: 'F5' },
      `**형식 기록**, 곧 형식 이름 + 걸리는 범위 + 액션 문장 한 줄은 액션 기록과 같은 꼴이므로 같은 집합에 실을 수 있고, 범위(동·날개)는 IfcZone 으로 가리킨다는 결정이 이미 있다 [C35]. 이 장면에는 형식 기록이 없어 시험하지 않았다.`,
    ] },
    { title: '의존성 없이 쓰고, 어떻게 검사하나', body: [
      `쓰기는 Node 내장 모듈만으로 충분했다. STEP 텍스트는 "#번호=엔터티(값,…);" 줄의 나열이고, 값은 문자열·실수·열거·참조·목록뿐이다. 한글 이름은 \\X2\\ 로 감싼 UTF-16 16진수로 썼고 [C29], IfcOpenShell 이 "거실"·"주방" 으로 되읽었다 [C17]. GlobalId 는 우리 요소 ID 에서 해시로 만들어 같은 기록이면 같은 GUID 가 나온다. 같은 기록을 두 번 내보내면 파일이 바이트까지 같다 [C4].`,
      `검사는 세 겹으로 했다. 첫째, 우리 파서(read-ifc.mjs)가 머리·꼬리·HEADER·DATA 절을 확인하고 모든 줄을 끝까지 읽으며, 없는 참조·속성 수·GlobalId 꼴과 중복을 본다. 속성 수 표는 IfcOpenShell 에 든 IFC4X3_ADD2 스키마에서 셌다 [C4]. 둘째, 다시 읽은 값을 원래 장면과 대조했다(표 1) [C5~C7]. 셋째, 저장소 밖 임시 폴더에 IfcOpenShell 0.9.0 을 깔아 스키마 검사와 규칙 검사, 형상 부피 계산을 돌렸다. 오류는 0 이다 [C17]. IfcOpenShell 은 저장소 의존성이 아니고 결과만 ifcopenshell-check.json 으로 남겼다.`,
      { table: T1 },
      `공개 검사 도구로는 buildingSMART 의 검증 서비스(validate.buildingsmart.org)가 있고, 원본과 규칙 정의가 공개되어 있다 [C27]. IFC 4.3 은 ISO 16739-1:2024 로 알려져 있다 [C28]. 이번에는 웹에 파일을 올리지 않았다. 공개 뷰어(IfcOpenShell 기반 도구, 브라우저 뷰어 등)로 여는 것은 사람이 할 수 있는 다음 확인이다 [C34].`,
    ] },
  ],
  conclusion: [
    `**IFC 파일은 의존성 없이 쓸 수 있고, 기록을 실으면 원본까지 되돌아온다.** 474개 엔터티의 STEP 파일이 우리 파서와 IfcOpenShell 모두에서 오류 없이 읽혔고, 수·길이·면적이 같았으며, 실린 기록을 다시 펼치면 요소 목록이 글자까지 같았다. 그래서 우리에게: 생성 엔진의 출력 단계(기하 → IFC)는 외부 라이브러리 없이 시작할 수 있고, "IFC = 캐시 + 원본 동봉" 꼴이면 IFC 를 주고받아도 원본이 사라지지 않는다.`,
    `**IFC 에서 빠지는 것은 "무엇에 맞췄나" 다.** ${MAPPING.length}칸 중 ${missing.length}칸이 빠지는데, 대부분 축 교점·받침 열·잰 끝·부모처럼 질서 요소 → 실체 통제를 적는 칸이다. 그래서 우리에게: 우리 형식 언어의 고유한 부분이 바로 IFC 가 담지 못하는 부분이고, 정의서를 IFC 에 맞출 때도 이 칸들은 우리 확장으로 남겨야 한다(ADR-0019 결정 2 의 "다르게 둘 이유"). 우리 속성 집합의 이름과 꼴은 결정 요청 D-172 로 올린다.`,
    `**실 면적과 실 몸체의 기준이 IFC 와 다르다.** 우리 축 면적(36 ㎡)은 IFC 의 Gross(${S1.gross})·Net(${S1.net}) 어디에도 없다. 그래서 우리에게: 실 몸체를 안목 윤곽으로 낼지(IFC 관행) 축 윤곽으로 낼지를 정해야 면적 표·법규 검사와 IFC 수량이 어긋나지 않는다. 이것이 이번 카드의 가장 중요한 결정 요청(D-173)이다.`,
    `남은 일: 벽 접합 정리(맞댐 관계와 윤곽 정리), 곡선 벽(IfcArcIndex), 안쪽 문의 피난 방향, 2차 실 경계, 여러 층, 재료, 공개 검증 서비스에 실제로 올려 보기. 다음 카드 후보는 부록에 둘 적었다.`,
  ],
  method: `#105 의 replay.mjs 를 고치지 않고 가져와 장면 E3c 의 기록(13줄 + 판 1줄)을 펼쳤다. export-ifc.mjs 가 요소 목록과 DCEL face 에서 IFC4X3_ADD2 STEP 텍스트를 쓰고(node: 내장 모듈만), read-ifc.mjs 가 의존성 없는 STEP 파서로 끝까지 읽어 참조·속성 수·GlobalId 를 검사한 뒤 원래 장면과 대조했다. 저장소 밖 임시 폴더에 IfcOpenShell 0.9.0.post1 을 설치해 스키마·규칙 검사와 부피 계산을 따로 돌렸다(ifcopenshell-check.py → ifcopenshell-check.json). IFC 엔터티의 속성 목록·선택 여부·열거값과 Pset·Qto 정의는 IfcOpenShell 에 든 IFC4X3_ADD2 스키마와 buildingSMART 속성 집합 정의 파일에서 읽었다(2차자료). IFC 4.3 공식 문서 페이지는 이번 실행에서 열지 못해, 앞 카드(#4, #13)가 원문 확인한 주장을 재인용했다(2차자료). 정의서 8개의 파라미터 표를 칸마다 대응표(mapping.mjs)로 옮겼다. 세션: https://claude.ai/code/session_012YfDuYnU2ndLxEL9Ft8yn3`,
  sources: [
    { id: 'S1', title: '이 보고서의 시험 스크립트와 결과(export-ifc.mjs, read-ifc.mjs, mapping.mjs, results.json, scene-e3c.ifc)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-111-ifc-export/research/reports/2026-12-24-ifc-export', kind: '해설' },
    { id: 'S2', title: 'R-2026-12-07-ifc-elements-relations (#4) IFC 4.3 요소·관계 원문 확인 보고서', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-07-ifc-elements-relations/data.json', kind: '해설' },
    { id: 'S3', title: 'R-2026-12-07-wall-opening-spec (#13) 벽·개구부 명세 보고서', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-07-wall-opening-spec/data.json', kind: '해설' },
    { id: 'S4', title: 'IfcOpenShell 0.9.0.post1 에 든 IFC4X3_ADD2 스키마와 buildingSMART Pset·Qto 정의(Pset_IFC4X3.ifc)', url: 'https://pypi.org/project/ifcopenshell/', kind: '표준' },
    { id: 'S5', title: 'IfcOpenShell 검사 결과(ifcopenshell-check.json, 이 보고서 폴더)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-111-ifc-export/research/reports/2026-12-24-ifc-export', kind: '해설' },
    { id: 'S6', title: 'buildingSMART Validation Service (validate.buildingsmart.org, GitHub buildingSMART/validate) — 검색 결과로만 확인', url: 'https://github.com/buildingSMART/validate', kind: '해설' },
    { id: 'S7', title: 'ADR-0040, ADR-0042, ADR-0047, ADR-0019 (저장소)', url: 'https://github.com/lvnovrthts/archlang/tree/main/docs/adr', kind: '해설' },
    { id: 'S8', title: '요소 정의서 EL-IfcDoor-door, EL-IfcSpace-space, EL-X-axis 외 (저장소 research/elements/)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/elements', kind: '해설' },
    { id: 'S9', title: 'R-2026-12-21-action-log-contract (#105) replay.mjs 장면 1(E3c)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-21-action-log-contract/replay.mjs', kind: '해설' },
    { id: 'S10', title: '기억과 작성자 판단', url: '', kind: '해설' },
  ],
  claims: [
    { id: 'C1', claim: 'ADR-0040 결정 1(D-115 A)은 저장하는 원본을 액션 기록으로, 요소 목록을 기록을 펼쳐 계산하는 파생값(저장해도 캐시)으로 정한다.', source: 'S7', locator: 'ADR-0040 결정 1', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C2', claim: 'ADR-0019 결정 1 은 요소·관계의 이름, 칸, 기본값, 방향 규약을 IFC 4.3 정의에 맞추는 안을 기본으로 놓고, 결정 2 는 다르게 둘 때 이유를 적게 한다.', source: 'S7', locator: 'ADR-0019 결정 1·2', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C3', claim: '#105 장면 1(E3c) 기록은 13줄이며, 벽 W1~W5·W8, 가상 경계 VB1(S0 을 S1·S2 로 쪼갬), W1 의 개구부 O1 과 문 D1, 실 이름 거실·주방을 적고 판은 없다.', source: 'S9', locator: 'replay.mjs LOGS.E3c', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C4', claim: `시험: E3c 기록에 판 놓기 한 줄을 더한 14줄을 내보내면 엔터티 ${entityCount}개, GlobalId ${RT.check.globalIds}개의 IFC4X3_ADD2 파일이 되고, 우리 파서의 구문·참조·속성 수·GlobalId 검사를 통과한다. 같은 기록을 두 번 내보내면 바이트까지 같다.`, source: 'S1', locator: 'results.json check, export-ifc.test.mjs', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C5', claim: '시험: 다시 읽은 요소 수는 벽 6, 가상 경계 1, 개구부 1, 문 1, 실 2, 판 1, 격자 축 5, 실 경계 10(가상 2)으로 원래 장면과 같다.', source: 'S1', locator: 'results.json rows, bounds', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C6', claim: '시험: 다시 읽은 벽 길이 합 37.5 m, 실 면적 36·24 ㎡(몸체 윤곽 넓이), 판 면적 63.24 ㎡, 개구부·문 폭 0.9 m, 실 이름(LongName)이 원래 장면과 같다.', source: 'S1', locator: 'results.json rows', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C7', claim: '시험: IFC 파일의 Archlang_ActionLog 에서 꺼낸 기록 14줄을 다시 펼치면 요소 목록이 원래와 JSON 글자까지 같고, #105 의 정규형 비교 8행도 모두 같다.', source: 'S1', locator: 'results.json replay', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C8', claim: '시험: 우리 속성 집합 없이 형상과 관계만 읽으면 벽 끝의 축 참조({ref, d}), 실 부모, 개구부의 잰 끝은 좌표만 남아 되살릴 수 없다.', source: 'S1', locator: 'results.json geomOnly, read-ifc.mjs readScene', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C9', claim: `시험: 실 S1 의 축 면적 36 ㎡ 는 둘러싼 벽 면 안쪽 기준 ${S1.gross} ㎡, 안의 벽까지 뺀 기준 ${S1.net} ㎡ 이고, S2 는 ${S2.axisArea} / ${S2.gross} / ${S2.net} ㎡ 다(접합 정리 전 벽 몸체 기준).`, source: 'S1', locator: 'results.json spaces', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C10', claim: 'Qto_SpaceBaseQuantities 의 GrossFloorArea 는 실 안의 기둥·안벽이 덮는 넓이를 포함하고 벽 마감이 덮는 넓이는 빼며, NetFloorArea 는 실 안의 요소가 덮는 넓이를 뺀다.', source: 'S4', locator: 'Pset_IFC4X3.ifc, Qto_SpaceBaseQuantities GrossFloorArea·NetFloorArea 설명', quote: 'Includes the area covered by elements inside the space (columns, inner walls, etc.) and excludes the area covered by wall claddings.', grade: '2차자료', verifier: 'research #111' },
    { id: 'C11', claim: 'Qto_WallBaseQuantities 의 Length 는 중심선을 따라 잰 길이이고, Width 는 벽 경로에 직각으로 잰 두께다.', source: 'S4', locator: 'Pset_IFC4X3.ifc, Qto_WallBaseQuantities Length·Width 설명', quote: 'Along center line (even if different to the wall path).', grade: '2차자료', verifier: 'research #111' },
    { id: 'C12', claim: 'Pset_DoorCommon.FireExit 는 그 문이 화재 때 출구로 설계되었는지를 적고, 국가 건축 법규에 따른 피난 출구 문을 뜻한다.', source: 'S4', locator: 'Pset_IFC4X3.ifc, Pset_DoorCommon FireExit 설명', quote: 'Here it defines an exit door in accordance to the national building code.', grade: '2차자료', verifier: 'research #111' },
    { id: 'C13', claim: 'IFC4X3_ADD2 스키마에서 IfcRoot.OwnerHistory 는 선택(OPTIONAL) 칸이고, IfcOwnerHistory 는 OwningUser, OwningApplication, State, ChangeAction, LastModifiedDate, LastModifyingUser, LastModifyingApplication, CreationDate 를 갖는다.', source: 'S4', locator: 'IFC4X3_ADD2 스키마 IfcRoot, IfcOwnerHistory 속성 목록', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C14', claim: 'IFC4X3_ADD2 스키마에서 IfcGridAxis 의 속성은 AxisTag(선택), AxisCurve, SameSense 셋이고 IfcRoot 하위형이 아니어서 GlobalId 가 없다.', source: 'S4', locator: 'IFC4X3_ADD2 스키마 IfcGridAxis', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C15', claim: 'IFC4X3_ADD2 스키마에서 IfcSpace 는 LongName 과 PredefinedType(SPACE 등)을, IfcVirtualElement 는 PredefinedType(BOUNDARY, CLEARANCE, PROVISIONFORVOID 등)을, IfcDoor 는 OverallHeight, OverallWidth, PredefinedType, OperationType 을 갖는다.', source: 'S4', locator: 'IFC4X3_ADD2 스키마 IfcSpace, IfcVirtualElement, IfcDoor, IfcVirtualElementTypeEnum', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C16', claim: '시험: 처음 내보낸 파일은 IfcOpenShell 규칙 검사에서 IfcAxis2Placement3D 8곳이 AxisAndRefDirProvision 규칙(Axis 와 RefDirection 은 함께 있거나 함께 없음)에 걸렸고, 둘을 함께 주도록 고친 뒤 0 이 되었다.', source: 'S5', locator: 'ifcopenshell-check.py 첫 실행 출력(파일로 남기지 않음), export-ifc.mjs pl3 주석', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C17', claim: `시험: IfcOpenShell 0.9.0.post1 은 내보낸 파일을 스키마 오류 0, 규칙 오류 0 으로 열고, 엔터티 ${IOS?.entities ?? '-'}개, 벽 6·실 2·문 1, 실 이름 거실·주방, 기록 14줄을 읽으며, 벽 W1 부피를 5.622 ㎥(개구부를 뺀 값), 판 부피를 12.648 ㎥ 로 계산한다.`, source: 'S5', locator: 'ifcopenshell-check.json', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C18', claim: 'IfcRelVoidsElement 는 요소 하나와 개구부 하나 사이의 1:1 관계이며, 요소 형상에서 개구부 형상을 빼는 불리언 차집합을 뜻한다.', source: 'S2', locator: '#4 C9·C10 (IFC 4.3.2 5.4.3.62.1)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C19', claim: 'IfcRelFillsElement 는 개구부와 그것을 채우는 요소(문·창) 사이의 1:1 관계다.', source: 'S2', locator: '#4 C12·C13 (IFC 4.3.2 5.4.3.53)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C20', claim: 'IfcRelSpaceBoundary 는 공간의 물리적 또는 가상 경계를 정의하는 요소-공간 1:1 관계이며, 가상 경계는 IfcVirtualElement 를 가리켜야 한다.', source: 'S2', locator: '#4 C56·C59 (IFC 4.3.2 5.4.3.59)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C21', claim: '문이 IfcRelFillsElement 로 개구부를 채울 때도 IfcRelContainedInSpatialStructure 로 공간 구조에 포함되어야 한다.', source: 'S2', locator: '#4 C16 (IFC 4.3.2 6.1.3.16.1)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C22', claim: '공간 구조는 프로젝트에 귀속되는 공간 요소의 계층 나무이고 IfcRelAggregates 로 이어지며, 벽 같은 요소는 IfcRelContainedInSpatialStructure 로 층에 포함된다.', source: 'S2', locator: '#4 C24·C31·C34·C35 (IFC 4.3.2 4.1.4.1.4, 5.4.3.10, 5.4.3.52, 5.1.3.20)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C23', claim: '벽 몸체(Body, SweptSolid)는 접합을 정리한 평면 윤곽(IfcArbitraryClosedProfileDef)을 수직 돌출한 것이고, 개구부 몸체는 윤곽을 뚫리는 요소에 직교로 돌출할 수 있다.', source: 'S3', locator: '#13 C3 (IfcWall 6.1.3.41 Body), C11 (IfcOpeningElement 5.4.3.40 Body)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C24', claim: '문 정의서는 여닫이 문짝이 국소 +Y 쪽으로 열리고, 여는 쪽(swing)을 피난 방향으로 파생하며, 손(hand)의 기본값을 왼쪽으로 둔다.', source: 'S8', locator: 'EL-IfcDoor-door 1절, 4절 파라미터 표 hand·swing', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C25', claim: '축 정의서와 앞 카드는 IfcGridPlacement 가 배치 원점을 두 축의 가상 교점 하나에 두고, IfcRelPositions 는 제품의 형상이나 배치에 영향을 주지 않는다고 적는다.', source: 'S2', locator: '#4 C44·C46, #14 C12 재인용', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C26', claim: '축 정의서는 IFC 축(IfcGridAxis)이 한 격자의 UAxes·VAxes·WAxes 중 하나에 속해야 하므로 격자 밖에 홀로 서지 못한다고 적는다.', source: 'S8', locator: 'EL-X-axis 1절', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C27', claim: 'buildingSMART 는 공개 IFC 검증 서비스(validate.buildingsmart.org)를 운영하고 원본(GitHub buildingSMART/validate)과 규칙 정의 문서를 공개한다.', source: 'S6', locator: '웹 검색 결과 제목·주소(페이지는 열지 않음)', quote: '', grade: '2차자료', verifier: 'research #111' },
    { id: 'C28', claim: 'IFC 4.3 은 ISO 16739-1:2024 로 국제 표준이 되었다.', source: 'S10', locator: '기억, 카드 본문', quote: '', grade: '추정', verifier: '' },
    { id: 'C29', claim: 'ISO 10303-21 문자열에서 ISO 8859-1 밖의 글자는 \\X2\\ 와 \\X0\\ 사이에 UTF-16 16진수로 쓴다.', source: 'S10', locator: '기억(규격 원문 확인 안 함). IfcOpenShell 이 이 꼴을 한글로 되읽은 것은 C17', quote: '', grade: '추정', verifier: '' },
    { id: 'C30', claim: '속성 집합 이름의 머리말 Pset_ 와 Qto_ 는 buildingSMART 가 정한 표준 집합용으로 남겨 두는 관례가 있다.', source: 'S10', locator: '기억', quote: '', grade: '추정', verifier: '' },
    { id: 'C31', claim: '상용 저작 도구들은 대개 실 몸체를 둘러싼 벽의 안쪽 면으로 만든다.', source: 'S10', locator: '기억, 제품 문서 확인 안 함', quote: '', grade: '추정', verifier: '' },
    { id: 'C32', claim: '시험: 문 D1 은 바깥벽 W1 의 바깥쪽이 어느 face 에도 없으므로 배치를 180° 돌려(국소 x = −1) 국소 +Y 가 바깥(−y)을 향하게 냈다.', source: 'S1', locator: 'results.json(읽은 문 배치), export-ifc.mjs 문 절', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C33', claim: `시험: 정의서 8개와 기록의 칸 ${MAPPING.length}개 중 ${nFit}개는 IFC 표준 칸(속성 ${byHow.속성}, 형상 ${byHow.형상}, Pset·Qto ${byHow.표준집합}, 관계 ${byHow.관계})에 들어가고, ${missing.length}개(우리 속성 집합 ${byHow.우리집합}, 기록만 ${byHow.기록만}, 내지 않음 ${byHow.안냄})는 빠지며, 빠진 칸은 모두 까닭이 있다.`, source: 'S1', locator: 'mapping.mjs, results.json mapping', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C34', claim: 'IfcOpenShell 기반 도구와 브라우저 IFC 뷰어 여럿이 IFC 4.3 파일을 열 수 있다.', source: 'S10', locator: '기억', quote: '', grade: '추정', verifier: '' },
    { id: 'C35', claim: 'ADR-0042 결정 1 은 형식 기록 한 줄을 형식 이름 + 걸리는 범위 + 액션 문장으로 적고, 결정 4 는 동·날개를 당분간 구역(IfcZone)으로 묶어 가리킨다.', source: 'S7', locator: 'ADR-0042 결정 1·4', quote: '', grade: '원문확인', verifier: 'research #111' },
    { id: 'C36', claim: 'ADR-0047 결정 4(D-131 A)는 스냅숏을 판(엔진·정의 판)을 단 캐시로 정한다.', source: 'S7', locator: 'ADR-0047 결정 4', quote: '', grade: '원문확인', verifier: 'research #111' },
  ],
  figures: [F1, F2, F3, F4, F5],
  limitations: [
    'IFC 4.3 공식 문서(ifc43-docs.standards.buildingsmart.org, standards.buildingsmart.org)는 이번 실행에서 페이지 열기 승인이 시간 초과되어 열지 못했다(접속 불가). IFC 쪽 사실은 앞 카드의 원문확인 재인용과 IfcOpenShell 에 든 스키마·속성 집합 정의로만 확인했다(2차자료).',
    'buildingSMART 검증 서비스와 공개 뷰어에는 파일을 올리지 않았다. IfcOpenShell 의 검사는 스키마와 EXPRESS 규칙까지이고, buildingSMART 의 정규 규칙(gherkin)과 MVD 검사는 하지 않았다.',
    '벽 몸체는 접합 정리 전 사각형이라 모서리에서 겹친다(벽 부피 합은 실제보다 크다). 곡선 벽, 여러 꼭짓점 벽, 슬래브 개구부, 기둥, 창, 여러 층은 이 장면에 없어 시험하지 않았다.',
    '층 높이 3.0 m, 판 두께 0.2 m, 문 높이 2.1 m 는 기록에 없는 가정값이다. 안쪽 문의 여는 쪽(피난 깊이)은 계산하지 않았다.',
    '안목 면적 계산(areaMinus)은 축에 나란한 직사각형 벽만 다룬다. 혼자 선 벽 W8 의 실 경계 관계와 2차 경계는 다루지 않았다.',
    'read-ifc.mjs 는 우리가 쓴 파일을 검사하는 파서이고 일반 IFC 들여오기가 아니다(범위 밖).',
  ],
  next: [
    '다음 카드 후보 1: IFC 내보내기 v0.1 — 벽 접합 정리(IfcRelConnectsPathElements + 정리된 윤곽), 실 몸체 안목 윤곽(D-173 결정 뒤), #105 장면 2(E2: 기둥·창·여러 꼭짓점 벽)로 넓히고 buildingSMART 검증 서비스 결과를 사람이 받아 붙이기.',
    '다음 카드 후보 2: IFC → 기록 들여오기 v0 — Archlang 집합이 없는 외부 IFC 를 "들여오기" 한 줄로 받고, 형상에서 축·격자를 읽어내 {ref, d} 를 되살리는 범위를 시험(ADR-0040 결과의 들여오기 액션).',
    'IfcOwnerHistory 를 기록에서 파생해 요소마다 붙일지, 붙이면 ChangeAction 을 어떻게 정할지(D-174).',
  ],
};
const g = data.claims.reduce((m, c) => ((m[c.grade] = (m[c.grade] ?? 0) + 1), m), {});
data.summary[4] = `주장 ${data.claims.length}개: 원문확인 ${g.원문확인 ?? 0} / 2차자료 ${g['2차자료'] ?? 0} / 추정 ${g.추정 ?? 0}. IFC 공식 문서는 이번에 열지 못해 앞 카드 재인용과 IfcOpenShell 스키마로 확인했다. 결정 요청 넷(D-172~D-175), 가장 중요한 것은 D-173.`;
data.abstract = `생성 엔진의 출력 끝인 IFC 를 처음 실제로 써 보았다. #105 의 장면 1(벽·문·실·가상 경계)에 판 한 줄을 더한 액션 기록 14줄을 펼치고, 그 요소 목록을 외부 의존성 없는 Node 스크립트로 IFC 4.3(IFC4X3_ADD2) STEP 파일로 냈다. 공간 구조는 프로젝트 → 대지 → 건물 → 층이고, 벽·개구부·문·판은 축선과 돌출 몸체로, 실은 축 윤곽 돌출과 경계 관계로 표현했다. 파일은 우리 파서와 IfcOpenShell 모두에서 오류 없이 읽혔고, 요소 수·길이·면적이 원래 장면과 같았으며, 파일에 실은 액션 기록을 꺼내 다시 펼치면 요소 목록이 글자까지 같았다. 정의서 칸 ${MAPPING.length}개를 IFC 자리에 맞춘 대응표 v0 에서 ${missing.length}개가 빠졌고, 빠지는 칸은 대부분 축 교점·받침 열·실 부모처럼 "무엇에 맞췄나" 를 적는 칸이었다. IFC 의 실 면적 수량이 벽 안쪽 기준이라 우리 축 면적과 다르다는 점이 가장 큰 쟁점이다.`;
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 주장 ${data.claims.length}, 도판 ${data.figures.length}, 등급 ${JSON.stringify(g)}, 되읽기 ${RT.allSame}, 다시 펼침 ${RT.replay.exact}`);
