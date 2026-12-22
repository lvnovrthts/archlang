#!/usr/bin/env node
// #94 액션 객체 스키마 v0 의 시험 계산. 엔진이 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. 액션 객체 칸 목록 v0(FIELDS)을 두고, #81 표 1 의 액션 13행을 그 칸으로 적는다(ACTIONS).
//      액션이 아닌 3행(R14~R16)은 같은 칸에 넣어 보고 무엇이 빠져 액션이 아닌지 판정한다(classify).
//   2. 장면 셋(단계·유형·대지·요구가 다름)에 같은 13개를 대고, 메타데이터 넷(단계 → 유형 → 대지 → 요구) →
//      조건구(전제 포함) 순서로 걸러 몇 개가 남는지 센다(funnel).
//   3. 같은 조건을 메타데이터와 조건구 양쪽에 적어 보고 후보 목록이 갈리는지 본다(sameCondition).
//   4. 형식 축 값(윤곽)이 액션 하나로 바뀌는 예를 계산한다(wobble).
// 칸 이름과 값은 시험 표기다. 스키마 제안이 아니다(schema/ 는 A등급).
// 평면 모델과 기술자는 #81 sentence.mjs 의 것을 그대로 빌린다(3.6 m 격자 칸의 합집합 = 실).
// 실행: node actions.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { grid, holds, outerDirs, area, room, apply, SENTENCES, B } from '../2026-12-18-action-sentence/sentence.mjs';

const clone = (x) => JSON.parse(JSON.stringify(x));
const k = (c) => `${c[0]},${c[1]}`;
const DIRS = { 북: [0, 1], 동: [1, 0], 남: [0, -1], 서: [-1, 0] };

// ---------- 1. 칸 목록 v0 ----------
// at: 유형(액션 정의에 한 번) | 인스턴스(기록 한 줄) | 둘 다. need: 필수 | 선택. meta: 메타데이터(후보 거르기)
export const FIELDS = [
  { key: 'name', ko: '이름', at: '유형', need: '필수', what: '동사 또는 복합 액션의 이름(품사 = 동사)', basis: 'ADR-0003 결정 2' },
  { key: 'kind', ko: '꼴', at: '유형', need: '필수', what: '원자 동사인가, 패턴·부분·유형처럼 이름 붙은 복합 액션인가', basis: 'ADR-0003 결정 3, D-038, D-062, D-074' },
  { key: 'params', ko: '인자 서명', at: '유형', need: '필수', what: '인자마다 이름과 받는 명사 종류(실, 축, 벽, 덩어리…)', basis: 'PDDL :parameters(타입 붙은 변수), ADR-0003 결정 3' },
  { key: 'pre', ko: '전제', at: '유형', need: '선택', what: '동사가 늘 갖는 조건(이웃이어야 합친다). 비면 참', basis: 'D-109, PDDL :precondition' },
  { key: 'body', ko: '펼침', at: '유형', need: '선택', what: '복합 액션의 액션 순서(원자 동사는 비움)', basis: 'D-074 다섯 칸, D-062' },
  { key: 'yields', ko: '결과 칸 꼴', at: '유형', need: '필수', what: '이 동사가 기록 결과 칸에 남기는 것(새 ID, 위상 단서)', basis: 'D-129' },
  { key: 'ver', ko: '판', at: '유형', need: '필수', what: '정의의 판(정의@판). 모듈·이름 공간 자리', basis: 'D-074 구성 기록, D-131, 12-19 책임자 의견' },
  { key: 'stage', ko: '적용 단계', at: '유형', need: '필수', meta: true, what: '이 액션이 후보가 되는 설계 단계. * = 모든 단계', basis: '12-18 책임자 의견(표준과 엔진)' },
  { key: 'fit', ko: '적용 유형', at: '유형', need: '선택', meta: true, what: '형식·기능 축 값의 허용 목록(시험 표기, #89-가·#90-가 보류)', basis: '12-18 책임자 의견, #89, #90' },
  { key: 'site', ko: '대지 조건', at: '유형', need: '선택', meta: true, what: '대지 칸(경사, 도로 방향, 대지 각, 면적)에 대한 술어', basis: '12-18 책임자 의견, #43, #60' },
  { key: 'req', ko: '요구 조건', at: '유형', need: '선택', meta: true, what: '요구 그래프에 대한 술어(이 용도의 노드가 있다)', basis: '12-18 책임자 의견, #65, D-060' },
  { key: 'budgetMax', ko: '탐색 상한', at: '유형', need: '선택', what: '대안 제시 단계에서 이 액션의 파라미터 탐색 횟수 상한', basis: 'ADR-0003 결정 8' },
  { key: 'n', ko: '기록 번호', at: '인스턴스', need: '필수', what: '액션 기록 안의 줄 번호(엔진이 매김)', basis: 'ADR-0040, D-128' },
  { key: 'by', ko: '건 주체', at: '인스턴스', need: '필수', what: '사람 | 탐색 | 펼침(복합 액션 안에서)', basis: '이 카드에서 더함(R12, D-128)' },
  { key: 'parent', ko: '부모 줄', at: '인스턴스', need: '선택', what: '복합 액션이 펼친 줄이면 그 복합 액션의 기록 번호', basis: '이 카드에서 더함(D-074 구성 기록)' },
  { key: 'scope', ko: '범위', at: '인스턴스', need: '선택', what: '걸리는 범위(건물·동·날개·층·구역). 비면 건물', basis: 'D-117' },
  { key: 'when', ko: '조건구', at: '인스턴스', need: '선택', what: '양화 + 범위 명사 + 술어. 비면 참', basis: 'D-109, D-110' },
  { key: 'do', ko: '작용구', at: '인스턴스', need: '필수', what: '동사 순서 + 조건구가 묶은 이름 + 값. 국소 기준(고르기)이 여기 든다', basis: 'D-109, ADR-0003 결정 4' },
  { key: 'then', ko: '결과구', at: '둘 다', need: '선택', what: '"그러면 ~이다". 패턴·부분은 정의에, 한 번 쓰는 문장은 줄에', basis: 'D-109, D-062, D-074' },
  { key: 'repeat', ko: '반복·예산', at: '인스턴스', need: '선택', what: '"~없어질 때까지" 와 그 예산', basis: 'D-110, ADR-0003 결정 4' },
  { key: 'seed', ko: '시드', at: '인스턴스', need: '선택', what: '고르기에 무작위가 들 때의 시드', basis: 'ADR-0003 결정 4' },
  { key: 'out', ko: '결과 칸', at: '인스턴스', need: '필수', what: '엔진이 채움: 새 ID, 위상 단서, 상태(적용·건너뜀·보류·거부)', basis: 'D-129, D-111' },
];
export const META = FIELDS.filter((f) => f.meta).map((f) => f.key);

// ADR-0003 결정 4 의 일곱 칸이 v0 의 어느 칸에 드나
export const ADR3 = [
  ['적용 조건', '전제(유형) + 조건구(인스턴스) + 메타데이터 넷(유형)'],
  ['탐색할 공간', '조건구의 양화와 범위 명사, 범위'],
  ['국소 기준', '작용구 안의 고르기(가장 작은 이웃, 첫째)'],
  ['탐색 예산', '반복·예산(줄), 탐색 상한(유형)'],
  ['시드', '시드'],
  ['결과', '결과 칸(엔진이 채움) + 결과구(불변식)'],
  ['다음 액션에 남기는 조건', '작용구의 라벨 동사 + 결과구'],
];

// ---------- 2. #81 표 1 의 13행을 객체로 ----------
// when: 조건구(시험 표기). quant: each | exists | name | none. dom: 범위 명사
// meta.fit: { 축: [허용 값] }. meta.site: [{f, op, v}]. meta.req: [{use}]
// 유형 축·값 표기는 #89 표 1, #90 표 1 의 이름이고, 어느 액션에 어떤 값을 다는지는 우리 시험 판정(추정)이다.
const V = (n = 0) => `${n}`;
export const ACTIONS = [
  { id: 'R1', name: '두 면 채광(패턴 159)', kind: '패턴', params: ['S: 실'], pre: '합칠 이웃이 있다(합치기)', body: ['합치기', '뚫기'], yields: '새 실 ID(부모 둘), 창 ID', ver: V(),
    stage: ['평면', '개구부'], fit: { '몸통 깊이': ['보통', '깊음'] }, site: [], req: [],
    by: '사람', when: { quant: 'each', dom: '실', var: 'S', pred: { op: '<', f: '바깥면', x: 'S', v: 2 } }, do: '합치기(S, T∈이웃 | 바깥면 ≥ 2) → 뚫기(창, U 의 바깥 변마다)', then: '빛면(U) ≥ 2' },
  { id: 'R2', name: '현관 전이(패턴 112)', kind: '패턴', params: ['S: 실', 'F: 문'], pre: '앞문 F 가 S 의 벽에 있다', body: ['쪼개기', '뚫기', '옮기기', '라벨'], yields: '쪼갠 변의 두 쪽 ID, 안문 ID', ver: V(),
    stage: ['평면', '개구부'], fit: { '설비 나눔': ['자족'] }, site: [], req: [{ use: '현관' }],
    by: '사람', when: { quant: 'exists', dom: '실', var: 'S', pred: { op: 'and', args: [{ op: 'depth', x: 'S', v: 1 }, { op: 'frontdoor', x: 'S' }] } }, do: '쪼개기(S → V + S′) → 뚫기(안문) → 옮기기(안문, 어긋남 ≥ 문 폭) → 라벨(V, 현관 방)', then: '깊이(S′) = 깊이(S) + 1' },
  { id: 'R3', name: '팔라디오 방 배치', kind: '패턴', params: ['S: 실'], pre: '북쪽 이웃이 있다(합치기)', body: ['합치기', '거울 합치기', '라벨'], yields: '새 실 ID 둘(부모 둘씩)', ver: V(),
    stage: ['평면'], fit: { 윤곽: ['점'] }, site: [], req: [],
    by: '사람', when: { quant: 'each', dom: '실', var: 'S', pred: { op: 'and', args: [{ op: 'label', x: 'S', v: 'B' }, { op: 'mirror-differs', x: 'S' }] } }, do: '합치기(S, 북쪽 이웃 T | 라벨 B) → 합치기(S*, T*) → 라벨 B → C', then: '반사 대칭(평면, 남북축)' },
  { id: 'R4', name: '팔라디오 칸 라벨', kind: '원자', params: ['c: 칸'], pre: '', body: [], yields: '없음(라벨만)', ver: V(),
    stage: ['질서', '평면'], fit: {}, site: [], req: [],
    by: '사람', when: { quant: 'each', dom: '칸', var: 'c', pred: { op: 'inside', x: 'c' } }, do: '라벨(c, B)', then: null },
  { id: 'R5', name: '뒤랑 이등분 축의 창', kind: '원자', params: ['b: 베이', 'W: 외벽'], pre: '베이가 외벽 위에 있다', body: [], yields: '창 ID, 자리 {ref, d}', ver: V(),
    stage: ['개구부'], fit: {}, site: [], req: [],
    by: '사람', when: { quant: 'each', dom: '베이', var: 'b', pred: null }, do: '뚫기(창, W, {ref: b 의 가운데, d: 0})', then: null },
  { id: 'R6', name: '아이젠만 이동', kind: '원자', params: ['A: 축', 'Δ: 길이'], pre: '축 x2 가 있다', body: [], yields: '없음(값만)', ver: V(),
    stage: ['질서', '매스', '평면'], fit: {}, site: [], req: [],
    by: '사람', when: { quant: 'none', named: { list: 'axes', id: 'x2' } }, do: '옮기기(축 x2, +1.2)', then: null },
  { id: 'R7', name: '아이젠만 회전', kind: '원자', params: ['G: 격자', 'o: 점', 'θ: 각'], pre: '', body: [], yields: '격자 ID', ver: V(),
    stage: ['질서', '매스'], fit: {}, site: [{ f: '대지 각', op: '!=', v: 0 }], req: [],
    by: '사람', when: { quant: 'none' }, do: '놓기(격자 G2, 원점 (5.4, 5.4), 45°)', then: null },
  { id: 'R8', name: '올리기·덮기', kind: '원자', params: ['R: 실 또는 덩어리'], pre: '겹치는 실(덩어리)이 있다', body: [], yields: '영역 부모, 겹친 면적(D-054)', ver: V(),
    stage: ['매스', '평면'], fit: { '높이 비': ['눕힘', '중간'] }, site: [], req: [],
    by: '사람', when: { quant: 'none', overlap: true }, do: '올리기(R, 덮기)', then: null },
  { id: 'R9', name: '덧붙이기', kind: '원자', params: ['R: 실', 'e: 바깥 변', 'd: 깊이'], pre: '', body: [], yields: '새 face ID, 옛 face 유지(D-078)', ver: V(),
    stage: ['매스', '평면'], fit: {}, site: [{ f: '경사', op: '<=', v: 10 }], req: [],
    by: '사람', when: { quant: 'exists', dom: '바깥변', of: '홀', var: 'e', pred: { op: 'dir', x: 'e', v: '남' } }, do: '덧붙이기(실 R, e, 깊이 3.6) → 라벨(R, 확장)', then: null },
  { id: 'R10', name: '쪼개기', kind: '원자', params: ['S: 실', 'w: 벽 자리'], pre: '', body: [], yields: '쪼갠 변의 두 쪽 ID(D-026)', ver: V(),
    stage: ['평면'], fit: {}, site: [], req: [],
    by: '사람', when: { quant: 'each', dom: '실', var: 'S', pred: { op: 'and', args: [{ op: '>', f: '면적', x: 'S', v: 30 }, { op: 'not', arg: { op: 'label', x: 'S', v: '나누지 않음' } }] } }, do: '쪼개기(S, 긴 변 가운데에 수직인 벽)', then: null },
  { id: 'R11', name: '작은 실 합치기', kind: '원자', params: ['S: 실', 'T: 실'], pre: '이웃이 있다', body: [], yields: '새 실 ID(부모 둘)', ver: V(),
    stage: ['평면'], fit: {}, site: [], req: [],
    by: '사람', when: { quant: 'each', dom: '실', var: 'S', pred: { op: '<', f: '면적', x: 'S', v: 30 } }, do: '합치기(S, 가장 작은 이웃 T)', then: null, repeat: '없어질 때까지, 예산 50' },
  { id: 'R12', name: '직접 고침', kind: '원자', params: ['W: 벽', 'Δ: 길이'], pre: '벽 W3 이 있다', body: [], yields: '없음(자리 값만)', ver: V(),
    stage: ['*'], fit: {}, site: [], req: [],
    by: '사람', when: { quant: 'none', named: { list: 'elements', id: 'W3' } }, do: '옮기기(벽 W3, 0.3)', then: null },
  { id: 'R13', name: '포치 부분 펼치기', kind: '부분', params: ['V: 실', '폭', '깊이'], pre: '', body: ['기둥 놓기 ×n', '판 놓기', '실 놓기'], yields: '부분 ID + 역할 → 원자 ID(D-074)', ver: V(),
    stage: ['평면'], fit: { 접근: ['직접'] }, site: [], req: [{ use: '현관' }],
    by: '사람', when: { quant: 'name', dom: '실', label: '현관', var: 'V', pred: { op: 'outer', x: 'V' } }, do: '놓기(부분 포치, V 의 바깥 변, 폭 3.6, 깊이 3.0)', then: '폭(포치) ≥ 깊이(포치)' },
];

// 액션이 아닌 3행: 같은 칸에 넣어 본다
export const NON_ACTIONS = [
  { id: 'R14', name: '기둥 관통', when: '철골 기둥 K 가 판 P 를 지남', do: null, derived: 'P 에서 K 단면을 뺀다(joins)', then: null, by: null },
  { id: 'R15', name: '피난 방향 문', when: '피난계단실 S 의 출입구 D', do: null, then: '열림 방향(D) = 피난 방향', by: null },
  { id: 'R16', name: '요구 그래프 변', when: '요구 변 (a, b, 통행, 필수)', do: null, then: '통행(a, b)', by: null },
];
// 액션인가: 기록 한 줄로 남을 작용구가 있고, 누군가(사람·탐색·펼침)가 건다
export function classify(row) {
  const why = [];
  if (!row.do) why.push(row.derived ? '작용구 자리에 동사가 아니라 늘 다시 계산하는 파생이 있다' : '작용구가 비었다');
  if (!row.by) why.push('건 주체가 없다(상태가 바뀔 때마다 엔진이 돈다)');
  const verdict = !why.length ? '액션' : row.derived ? '파생 규칙' : '검사';
  return { id: row.id, verdict, why };
}
// 칸 채움: 13행이 칸마다 값을 가졌나
export function filled(a, key) {
  const v = a[key];
  if (key === 'n' || key === 'out') return true; // 엔진이 채움
  if (key === 'parent') return false; // 이 시험의 줄은 모두 사람이 직접 건 줄
  if (key === 'scope') return false; // 13행 모두 건물 전체(범위 비움)
  if (key === 'budgetMax' || key === 'seed') return false; // 13행 어느 것도 무작위 탐색을 쓰지 않는다
  if (key === 'when') return v && v.quant !== 'none';
  if (key === 'fit') return v && Object.keys(v).length > 0;
  if (Array.isArray(v)) return v.length > 0;
  return v !== null && v !== undefined && v !== '';
}

// ---------- 3. 장면 셋 ----------
// 장면 = 입력(단계, 선언된 유형 축 값, 대지 칸, 요구 노드) + 상태(#81 격자 모델: 실·라벨·창 + 축·요소·덩어리·문)
// 유형 축 값은 형식 기록(D-117)에 사람이 적은 '선언값'이다. 상태에서 계산한 값은 wobble 에서 따로 본다.
function scene1() { // 다세대 한 집, 평면 단계, 평지
  const st = grid(4, 2);
  Object.assign(st, { axes: ['x1', 'x2', 'x3', 'x4', 'x5', 'y1', 'y2', 'y3'], elements: ['W1', 'W2', 'W3', 'W4', 'W5'], masses: [], doors: [{ a: '외부', b: 'S6' }], gridCells: 8 });
  return { id: 'A', name: '다세대 한 집 · 평면', stage: '평면',
    type: { 윤곽: '판', '몸통 깊이': '얕음', '높이 비': '눕힘', 접근: '코어 직접', '설비 나눔': '자족' },
    site: { 경사: 2, '대지 각': 0, 도로: '남', 면적: 660 }, req: ['현관', '거실', '부엌', '침실', '욕실'], st };
}
function scene2() { // 경사지 탑상형, 매스 단계
  const st = grid(1, 1); st.rooms = [];
  Object.assign(st, { axes: ['x1', 'x2', 'x3', 'x4', 'y1', 'y2', 'y3'], elements: [], doors: [], gridCells: 12,
    masses: [{ id: 'M1', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2]], lv: [0, 2] }, { id: 'M2', cells: [[1, 1], [2, 1], [1, 2], [2, 2]], lv: [2, 16] }] });
  return { id: 'B', name: '경사지 탑상형 · 매스', stage: '매스',
    type: { 윤곽: '점', '몸통 깊이': '깊음', '높이 비': '세움', 접근: '코어 직접', '설비 나눔': '자족' },
    site: { 경사: 18, '대지 각': 30, 도로: '북', 면적: 1450 }, req: ['현관', '거실', '부엌', '침실', '욕실', '로비'], st };
}
function scene3() { // 마당을 낀 단독주택, 개구부 단계, 평지
  const st = grid(3, 3);
  st.rooms = st.rooms.filter((r) => r.id !== 'S5'); // 가운데 칸 = 마당(바깥)
  room(st, 'S8').labels = ['대문간']; room(st, 'S2').labels = ['대청'];
  Object.assign(st, { axes: ['x1', 'x2', 'x3', 'x4', 'y1', 'y2', 'y3', 'y4'], elements: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'], masses: [], doors: [{ a: '외부', b: 'S8' }], gridCells: 9 });
  return { id: 'C', name: '마당 단독주택 · 개구부', stage: '개구부',
    type: { 윤곽: '고리', '몸통 깊이': '보통', '높이 비': '눕힘', 접근: '직접', '설비 나눔': '자족' },
    site: { 경사: 3, '대지 각': 0, 도로: '동', 면적: 420 }, req: ['대문간', '대청', '안방', '부엌', '욕실'], st };
}
export const SCENES = () => [scene1(), scene2(), scene3()];

// ---------- 4. 거르기 ----------
const CMP = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '=': (a, b) => a === b, '!=': (a, b) => a !== b, '>=': (a, b) => a >= b, '>': (a, b) => a > b };
// 메타데이터 넷. 값이 장면에 없으면(아직 정하지 않음) 통과로 둔다(모름 = 남김, 결정 다)
export const LAYERS = {
  stage: (a, sc) => a.stage.includes('*') || a.stage.includes(sc.stage),
  fit: (a, sc) => Object.entries(a.fit).every(([ax, vals]) => sc.type[ax] === undefined || vals.includes(sc.type[ax])),
  site: (a, sc) => a.site.every((c) => sc.site[c.f] === undefined || CMP[c.op](sc.site[c.f], c.v)),
  req: (a, sc) => a.req.every((c) => sc.req.includes(c.use)),
};
export const LAYER_ORDER = ['stage', 'fit', 'site', 'req'];
export const LAYER_KO = { stage: '단계', fit: '유형', site: '대지', req: '요구', when: '조건구' };

// 조건구 술어: #81 holds 에 없는 것만 여기서 더한다
function depth(st, id) { // 외부에서 문을 몇 번 지나 닿나(BFS)
  const adj = new Map(); for (const d of st.doors) { for (const [p, q] of [[d.a, d.b], [d.b, d.a]]) { if (!adj.has(p)) adj.set(p, []); adj.get(p).push(q); } }
  const seen = new Map([['외부', 0]]), Q = ['외부'];
  while (Q.length) { const u = Q.shift(); for (const v of adj.get(u) ?? []) if (!seen.has(v)) { seen.set(v, seen.get(u) + 1); Q.push(v); } }
  return seen.get(id) ?? Infinity;
}
const owned = (st) => new Set(st.rooms.flatMap((r) => r.cells.map(k)));
function outerEdges(st, ids = null) { // 바깥 변 = 실 칸의 변 가운데 이웃 칸이 어느 실도 아닌 것
  const own = owned(st), out = [];
  for (const r of st.rooms) if (!ids || ids.includes(r.id)) for (const c of r.cells) for (const [d, v] of Object.entries(DIRS)) if (!own.has(k([c[0] + v[0], c[1] + v[1]]))) out.push({ room: r.id, cell: c, dir: d });
  return out;
}
function holdsX(st, p, env) {
  if (!p) return true;
  switch (p.op) {
    case 'and': return p.args.every((q) => holdsX(st, q, env));
    case 'depth': return depth(st, env[p.x]) === p.v;
    case 'frontdoor': return st.doors.some((d) => d.a === '외부' && d.b === env[p.x]);
    case 'inside': return owned(st).has(k(env[p.x]));
    case 'dir': return env[p.x].dir === p.v;
    case 'outer': return outerDirs(st, room(st, env[p.x]).cells).length > 0;
    default: return holds(st, p, env);
  }
}
function domain(st, w) {
  if (w.dom === '실') return st.rooms.map((r) => r.id);
  if (w.dom === '칸') { const out = []; const nx = Math.max(1, ...st.rooms.flatMap((r) => r.cells.map((c) => c[0] + 1))), ny = Math.max(1, ...st.rooms.flatMap((r) => r.cells.map((c) => c[1] + 1))); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push([i, j]); return st.rooms.length ? out : []; }
  if (w.dom === '베이') return outerEdges(st);
  if (w.dom === '바깥변') return outerEdges(st, st.rooms.filter((r) => r.labels.includes(w.of)).map((r) => r.id));
  return [];
}
const overlap = (st) => st.masses.some((a, i) => st.masses.some((b, j) => j > i && a.cells.some((c) => b.cells.some((d) => k(c) === k(d)))));
// 조건구(전제 포함) 평가: 묶인 대상 수와 술어를 본 횟수
export function evalWhen(st, a) {
  const w = a.when;
  if (w.quant === 'none') {
    let ok = true;
    if (w.named) ok = st[w.named.list].includes(w.named.id); // 전제: 지목한 요소가 있다
    if (w.overlap) ok = overlap(st); // 전제: 겹치는 덩어리가 있다
    return { n: ok ? 1 : 0, evals: 1 };
  }
  if (w.quant === 'name') { // 이름 지목: 라벨로 찾은 실 하나
    const r = st.rooms.find((x) => x.labels.includes(w.label));
    return { n: r && holdsX(st, w.pred, { [w.var]: r.id }) ? 1 : 0, evals: 1 };
  }
  const D = domain(st, w), hit = D.filter((x) => holdsX(st, w.pred, { [w.var]: x }));
  if (w.quant === 'exists') return { n: hit.length ? 1 : 0, evals: D.length, targets: hit.slice(0, 1) };
  return { n: hit.length, evals: D.length, targets: hit };
}
export function funnel(sc, actions = ACTIONS, order = LAYER_ORDER) {
  let cur = actions; const steps = [{ layer: '전체', ids: cur.map((a) => a.id) }];
  let metaEvals = 0;
  for (const L of order) { metaEvals += cur.length; cur = cur.filter((a) => LAYERS[L](a, sc)); steps.push({ layer: LAYER_KO[L], ids: cur.map((a) => a.id) }); }
  let clauseEvals = 0; const targets = {};
  cur = cur.filter((a) => { const r = evalWhen(sc.st, a); clauseEvals += r.evals; targets[a.id] = r.n; return r.n > 0; });
  steps.push({ layer: '조건구', ids: cur.map((a) => a.id) });
  return { scene: sc.id, steps, targets, metaEvals, clauseEvals };
}
// 대조: 조건구만(메타데이터 없이), 메타데이터만(조건구 없이)
export function clauseOnly(sc) { let ev = 0; const ids = ACTIONS.filter((a) => { const r = evalWhen(sc.st, a); ev += r.evals; return r.n > 0; }).map((a) => a.id); return { ids, clauseEvals: ev }; }
export const metaOnly = (sc) => ACTIONS.filter((a) => LAYER_ORDER.every((L) => LAYERS[L](a, sc))).map((a) => a.id);

// ---------- 5. 같은 조건을 양쪽에 ----------
// 장면 A 에서 기록 한 줄(R11 작은 실 합치기, 고정점·예산 50)을 건 뒤 후보 목록을 본다.
// 상태 조건(면적 > 30 인 실이 있다)과 입력 조건(대지 경사 ≤ 10)을 각각 '메타데이터(단계에 들어갈 때 한 번)' 와 '조건구(걸 때마다)' 에 둔다.
export function sameCondition() {
  const sc = scene1(), st0 = clone(sc.st);
  const anyBig = (st) => st.rooms.some((r) => area(r.cells) > 30);
  const anySmall = (st) => st.rooms.some((r) => area(r.cells) < 30);
  const stEntry = clone(st0);
  const st1 = clone(st0); apply(st1, SENTENCES.M30, { mode: 'fixpoint', budget: 50 });
  st1.elements = st0.elements; // 벽 이름은 이 시험에서 따라가지 않는다
  const row = (label, st) => ({
    at: label, rooms: st.rooms.map((r) => ({ id: r.id, cells: r.cells, area: area(r.cells) })),
    R10: { asMeta: anyBig(stEntry), asClause: anyBig(st), targets: st.rooms.filter((r) => area(r.cells) > 30).length },
    R11: { asMeta: anySmall(stEntry), asClause: anySmall(st), targets: st.rooms.filter((r) => area(r.cells) < 30).length },
    R9site: { asMeta: sc.site.경사 <= 10, asClause: sc.site.경사 <= 10 },
  });
  return { before: row('단계에 들어갈 때', stEntry), after: row('R11 을 건 뒤', st1), log: st1.log.at(-1) };
}

// ---------- 6. 흔들린 예: 형식 축 값이 액션 하나로 바뀐다 ----------
// #89 표 1 의 윤곽 판정(점·판·가지·고리)을 칸 집합에 대고 계산한다. 볼록 껍질은 칸 모서리 점의 껍질.
function hull(P) {
  const pts = [...new Map(P.map((p) => [k(p), p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...pts].reverse()) { while (up.length >= 2 && cr(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
const polyArea = (P) => Math.abs(P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0)) / 2;
export function outline(cells) {
  const S = new Set(cells.map(k)), xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // 고리: 바깥과 이어지지 않은 빈 칸이 있다
  const seen = new Set(), Q = []; for (let i = x0 - 1; i <= x1 + 1; i++) for (let j = y0 - 1; j <= y1 + 1; j++) if ((i < x0 || i > x1 || j < y0 || j > y1)) { seen.add(k([i, j])); Q.push([i, j]); }
  while (Q.length) { const [i, j] = Q.shift(); for (const v of Object.values(DIRS)) { const n = [i + v[0], j + v[1]]; if (n[0] < x0 - 1 || n[0] > x1 + 1 || n[1] < y0 - 1 || n[1] > y1 + 1) continue; if (!S.has(k(n)) && !seen.has(k(n))) { seen.add(k(n)); Q.push(n); } } }
  let holes = 0; for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) if (!S.has(k([i, j])) && !seen.has(k([i, j]))) holes++;
  const corners = cells.flatMap(([i, j]) => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]);
  const fill = (cells.length) / polyArea(hull(corners));
  const L = Math.max(x1 - x0 + 1, y1 - y0 + 1), D = Math.min(x1 - x0 + 1, y1 - y0 + 1);
  const value = holes ? '고리' : fill < 0.75 ? '가지' : L / D >= 2 ? '판' : '점';
  return { value, holes, fill: Math.round(fill * 100) / 100, ratio: Math.round((L / D) * 100) / 100, size: [(x1 - x0 + 1) * B, (y1 - y0 + 1) * B] };
}
export function wobble() {
  const block = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) block.push([i, j]);
  const carved = block.filter((c) => !(c[0] === 1 && c[1] === 1)); // 매스 빼기(D-122): 가운데 칸을 뺀다
  const sq = [[0, 0], [1, 0], [0, 1], [1, 1]];
  const grown = [...sq, [2, 0], [3, 0], [2, 1], [3, 1]]; // 덧붙이기 두 번(동쪽으로 3.6 m 씩)
  return {
    mass: { before: { cells: block, ...outline(block) }, after: { cells: carved, ...outline(carved) }, by: '빼기(가운데 칸)', stage: '매스' },
    plan: { before: { cells: sq, ...outline(sq) }, after: { cells: grown, ...outline(grown) }, by: '덧붙이기(동쪽)', stage: '평면' },
  };
}

// ---------- 모두 ----------
export function runAll() {
  const scenes = SCENES();
  const out = { fields: FIELDS.map((f) => ({ ...f })), adr3: ADR3 };
  out.coverage = Object.fromEntries(FIELDS.map((f) => [f.key, ACTIONS.filter((a) => filled(a, f.key)).map((a) => a.id)]));
  out.matrix = ACTIONS.map((a) => ({ id: a.id, name: a.name, kind: a.kind, cells: FIELDS.map((f) => filled(a, f.key)) }));
  out.nonActions = NON_ACTIONS.map(classify);
  out.actionsCheck = ACTIONS.map(classify);
  out.scenes = scenes.map((sc) => {
    const f = funnel(sc), co = clauseOnly(sc);
    // 메타데이터 순서를 모두 바꿔 봐도 마지막 목록이 같은가(논리곱이라 같아야 한다)
    const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    const finals = new Set(perms(LAYER_ORDER).map((o) => funnel(sc, ACTIONS, o).steps.at(-1).ids.join(',')));
    return { id: sc.id, name: sc.name, stage: sc.stage, type: sc.type, site: sc.site, req: sc.req, ...f, clauseOnly: co, metaOnly: metaOnly(sc), orderFree: finals.size === 1,
      plan: { rooms: sc.st.rooms.map((r) => ({ id: r.id, cells: r.cells, labels: r.labels })), masses: sc.st.masses, doors: sc.st.doors } };
  });
  out.same = sameCondition();
  out.wobble = wobble();
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const R = runAll();
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, null, 1) + '\n');
  for (const s of R.scenes) console.log(s.id, s.steps.map((x) => `${x.layer}:${x.ids.length}`).join(' → '), s.steps.at(-1).ids.join(','), '| 조건구만', s.clauseOnly.ids.length, '| 순서무관', s.orderFree);
  console.log(R.nonActions); console.log(JSON.stringify(R.same.after.R10), JSON.stringify(R.same.after.R11), R.same.after.rooms.map((r) => r.area));
  console.log(JSON.stringify(R.wobble.mass.before.value), R.wobble.mass.after.value, R.wobble.plan.before.value, R.wobble.plan.after.value);
}
