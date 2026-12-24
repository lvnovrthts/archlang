#!/usr/bin/env node
// #116 다음에 쓸 형식 고르기 v0 의 시험 계산. 엔진도 탐색 알고리즘도 아니다. 보고서의 표와 그림을 재현하는 최소 계산이다.
// 무엇을 하나
//   1. "정해지는 칸" 목록 v0(SLOTS)을 두고, 장면 상태에서 칸마다 채워졌나를 계산한다(slots).
//      칸은 대상별로 열린다: 격자가 하나 생기면 "그 격자의 실" 칸이, 실이 하나 생기면 "그 실의 높이"·"그 실의 개구부" 칸이 열린다.
//   2. 액션 카탈로그(ACTS): #81 표 1 의 액션 13행(R1~R13, #94 의 단계·유형·대지·요구 꼬리표 그대로) + 이 카드가 기록에서 뽑은 형식 문장 A1~A10.
//      액션마다 필요한 칸(need)과 정하는 칸(fills)을 적는다.
//   3. 세 방식이 다음 후보를 낸다.
//      ① 꼬리표(tagCands): #94 의 메타데이터 넷. 단계 꼬리표는 사람이 계획 순서(질서 → 매스 → 평면 → 단면 → 개구부)대로 앞으로만 옮긴다고 둔다.
//      ② 빈칸 읽기(slotCands): 필요한 칸이 모두 찼고, 정하는 칸 가운데 빈 것이 하나라도 있는 액션.
//      ③ 선례 읽기(precCands): 선례 기록(PRECEDENTS)의 각 자리 상태와 지금 상태의 칸 닮음(자카드)으로 "그 다음에 쓴 액션" 에 점수를 매긴다. 위 3개.
//      ②+③(comboCands): ② 로 추리고 ③ 점수로 순서를 매긴다. 위 3개.
//   4. 피셔 하우스 기록(#106 F1~F7 을 줄로 나누고 계단·창 넷째 묶음을 더함)을 세 순서로 펼치며 단계마다 실제로 쓴 액션이 후보에 들었나 본다.
//   5. 추천 밖 사용 기록(offRecord): 빈칸 방식의 후보에 없던 액션을 사람이 건 줄을 그때의 칸 상태와 함께 남기고, 같은 모양이 쌓이면 규칙 후보로 올린다.
// 칸·액션·선례의 매핑은 이 카드의 시험 판정(추정)이다. 스키마 제안이 아니다(schema/ 는 A등급).
// 실행: node methods.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------- 1. 칸 목록 v0 ----------
// kind: 입력(사람이 주는 명사) | 칸(액션이 정함). need: 필수 | 선택. per: 대상별로 열리면 그 대상 종류
export const SLOTS = [
  { id: 'I1', ko: '대지', axis: '대지(#60)', kind: '입력', need: '필수', per: null },
  { id: 'I2', ko: '요구 그래프', axis: '기능(#90 #96, #65)', kind: '입력', need: '필수', per: null },
  { id: 'Q1', ko: '주 질서(격자·축·경로)', axis: '질서(#106, #27)', kind: '칸', need: '필수', per: null },
  { id: 'Q2', ko: '둘째 질서와 사이 각', axis: '질서(#106)', kind: '칸', need: '선택', per: null },
  { id: 'M1', ko: '덩어리(윤곽)', axis: '매스(#98)', kind: '칸', need: '필수', per: null },
  { id: 'M2', ko: '덩어리 사이 관계(겹침·맞댐)', axis: '매스(#98)', kind: '칸', need: '선택', per: '덩어리 둘 이상' },
  { id: 'P1', ko: '질서마다 실', axis: '평면(#99)', kind: '칸', need: '필수', per: '질서' },
  { id: 'P2', ko: '실 크기 다듬기(쪼개기·합치기)', axis: '평면(#99)', kind: '칸', need: '선택', per: null },
  { id: 'P3', ko: '진입 자리(앞문·현관)', axis: '평면(#99)·기능(#90)', kind: '칸', need: '필수', per: null },
  { id: 'P4', ko: '전이 깊이·진입 부분', axis: '평면(#99)·기능(#90)', kind: '칸', need: '선택', per: null },
  { id: 'S1', ko: '레벨 목록', axis: '단면(#101)', kind: '칸', need: '필수', per: null },
  { id: 'S2', ko: '실마다 높이 걸침', axis: '단면(#101)', kind: '칸', need: '필수', per: '실' },
  { id: 'C1', ko: '수직 동선 자리', axis: '코어(#100)', kind: '칸', need: '필수', per: '레벨 둘 이상' },
  { id: 'E1', ko: '실마다 개구부', axis: '입면(#97)', kind: '칸', need: '필수', per: '실' },
  { id: 'E2', ko: '입면 질서(대칭·이등분)', axis: '입면(#97)', kind: '칸', need: '선택', per: null },
];
export const SLOT = Object.fromEntries(SLOTS.map((s) => [s.id, s]));

// ---------- 2. 상태 ----------
// 기록을 펼친 결과를 칸 판정에 필요한 만큼만 줄인 것. 기하는 다루지 않는다(도판은 #106 log.mjs 의 replay 가 그린다).
export const empty = () => ({ orders: [], rooms: [], masses: 0, levels: 0, overlap: false, entry: false, depth: false, sized: false, stair: false, eorder: false });
const clone = (x) => JSON.parse(JSON.stringify(x));
const roomsOn = (st, o) => st.rooms.filter((r) => r.on === o);
const freeOrder = (st) => st.orders.find((o) => !roomsOn(st, o).length);
const nextId = (p, arr) => `${p}${arr.length + 1}`;

// 칸 판정: 열린 칸마다 채워졌나. 키는 '칸@대상'
export function slots(st) {
  const s = { I1: true, I2: true };
  s.Q1 = st.orders.length >= 1;
  s.Q2 = st.orders.length >= 2;
  s.M1 = st.masses + st.rooms.length >= 1;
  if (st.masses + st.rooms.length >= 2) s.M2 = st.overlap;
  if (!st.orders.length) s['P1@-'] = st.rooms.length > 0; // 질서 없이 놓는 실도 실이다(퀸 앤)
  for (const o of st.orders) s[`P1@${o}`] = roomsOn(st, o).length > 0;
  s.P2 = st.sized;
  s.P3 = st.entry;
  s.P4 = st.depth;
  s.S1 = st.levels >= 1;
  for (const r of st.rooms) s[`S2@${r.id}`] = !!r.span;
  if (st.levels >= 2) s.C1 = st.stair;
  for (const r of st.rooms) s[`E1@${r.id}`] = !!r.open;
  s.E2 = st.eorder;
  return s;
}
export const filledTypes = (st) => new Set(Object.entries(slots(st)).filter(([, v]) => v).map(([k]) => k.split('@')[0]));
export const openSlots = (st) => Object.entries(slots(st)).filter(([, v]) => !v).map(([k]) => k);

// ---------- 3. 액션 카탈로그 ----------
// need: 필요한 칸(유형 수준, 사람에게 보이는 표기). fills: 정하는 칸. stage·fit·site·req: #94 꼬리표(R 행은 #94 actions.mjs 값 그대로).
// targets(st): 걸 수 있는 대상 목록(필요한 칸이 찼는지를 대상 수준에서 본다). apply(st, t): 상태를 바꾼다.
// fillKeys(st, t): 이 대상에 걸면 채워질 '칸@대상' 키. 빈칸 방식은 이 가운데 빈 것이 하나라도 있으면 후보로 본다.
const all = (st) => ['*'];
export const ACTS = [
  // --- 이 카드가 기록(#106 피셔·유대인 박물관, 선례)에서 뽑은 형식 문장 ---
  { id: 'A1', name: '주 격자 놓기', src: '#106 F1', stage: ['질서'], need: ['I1'], fills: ['Q1'],
    targets: (st) => (st.orders.length ? [] : ['new']), fillKeys: () => ['Q1'], apply: (st) => { st.orders.push(nextId('G', st.orders)); } },
  { id: 'A2', name: '둘째 질서를 첫째에 기대어 놓기(돌림 각 포함)', src: '#106 F3·J4', stage: ['질서', '매스'], need: ['Q1'], fills: ['Q2'],
    targets: (st) => (st.orders.length ? ['new'] : []), fillKeys: (st) => (st.orders.length >= 2 ? [] : ['Q2']), apply: (st) => { st.orders.push(nextId('G', st.orders)); } },
  { id: 'A3', name: '질서 칸에 실 놓기', src: '#106 F2·F4·J2', stage: ['매스', '평면'], need: ['Q1'], fills: ['P1', 'M1'],
    targets: (st) => (freeOrder(st) ? [freeOrder(st)] : []), fillKeys: (st, o) => [`P1@${o}`, 'M1'], apply: (st, o) => { st.rooms.push({ id: nextId('S', st.rooms), on: o }); } },
  { id: 'A4', name: '겹친 실을 교차로 올리고 겹친 칸을 현관으로', src: '#106 F5·J6', stage: ['매스', '평면'], need: ['P1', 'P1'], fills: ['M2', 'P3'],
    targets: (st) => (st.rooms.length >= 2 && !st.overlap ? ['pair'] : []), fillKeys: () => ['M2', 'P3'], apply: (st) => { st.overlap = true; st.entry = true; } },
  { id: 'A5', name: '레벨 놓기', src: '#106 F6·J3', stage: ['단면'], need: [], fills: ['S1'],
    targets: (st) => (st.levels ? [] : ['new']), fillKeys: () => ['S1'], apply: (st) => { st.levels = 3; } },
  { id: 'A6', name: '실을 레벨에 걸치기(두 층 높이·층 나눔)', src: '#106 F7·J8', stage: ['단면'], need: ['S1', 'P1'], fills: ['S2'],
    targets: (st) => (st.levels ? st.rooms.filter((r) => !r.span).map((r) => r.id) : []), fillKeys: (st, r) => [`S2@${r}`], apply: (st, r) => { st.rooms.find((x) => x.id === r).span = true; } },
  { id: 'A7', name: '계단(수직 동선) 놓기', src: '이 카드(피셔 넷째 묶음)', stage: ['평면', '단면'], need: ['S1', 'P1'], fills: ['C1'],
    targets: (st) => (st.levels >= 2 && st.rooms.length && !st.stair ? ['core'] : []), fillKeys: () => ['C1'], apply: (st) => { st.stair = true; } },
  { id: 'A8', name: '실의 바깥 변에 창 뚫기', src: '이 카드(피셔 넷째 묶음)', stage: ['개구부'], need: ['P1'], fills: ['E1'],
    targets: (st) => st.rooms.filter((r) => !r.open).map((r) => r.id), fillKeys: (st, r) => [`E1@${r}`], apply: (st, r) => { st.rooms.find((x) => x.id === r).open = true; } },
  { id: 'A9', name: '덩어리 놓기', src: '#98 매스 문장', stage: ['매스'], need: ['I1'], fills: ['M1'],
    targets: () => ['new'], fillKeys: (st) => (st.masses + st.rooms.length ? [] : ['M1']), apply: (st) => { st.masses += 1; } },
  { id: 'A10', name: '앞문 내기(진입 정하기)', src: '#94 장면 A·퀸 앤 규칙 0', stage: ['평면', '개구부'], need: ['P1'], fills: ['P3'],
    targets: (st) => (st.rooms.length && !st.entry ? ['door'] : []), fillKeys: () => ['P3'], apply: (st) => { st.entry = true; } },
  { id: 'A11', name: '질서 없이 실 놓기(원점의 홀)', src: '퀸 앤 규칙 0(S6)', stage: ['평면'], need: [], fills: ['P1', 'M1'],
    targets: () => ['free'], fillKeys: (st) => (st.rooms.length ? [] : ['P1@-', 'M1']), apply: (st) => { st.rooms.push({ id: nextId('S', st.rooms), on: '-' }); } },
  // --- #81 표 1 의 액션 13행(#94 ACTIONS 의 단계·유형·대지·요구 그대로) ---
  { id: 'R1', name: '두 면 채광(패턴 159)', stage: ['평면', '개구부'], fit: { '몸통 깊이': ['보통', '깊음'] }, need: ['P1', 'P1'], fills: ['P2', 'E1'],
    targets: (st) => (st.rooms.length >= 2 ? ['pair'] : []), fillKeys: (st) => ['P2', ...st.rooms.map((r) => `E1@${r.id}`)], apply: (st) => { st.sized = true; st.rooms.forEach((r) => (r.open = true)); } },
  { id: 'R2', name: '현관 전이(패턴 112)', stage: ['평면', '개구부'], fit: { '설비 나눔': ['자족'] }, req: ['현관'], need: ['P1', 'P3'], fills: ['P4'],
    targets: (st) => (st.entry && st.rooms.length ? ['entry'] : []), fillKeys: () => ['P4'], apply: (st) => { st.depth = true; st.rooms.push({ id: nextId('S', st.rooms), on: st.rooms[0].on }); } },
  { id: 'R3', name: '팔라디오 방 배치', stage: ['평면'], fit: { 윤곽: ['점'] }, need: ['Q1', 'P1'], fills: ['P2', 'E2'],
    targets: (st) => (st.orders.length && st.rooms.length ? ['sym'] : []), fillKeys: () => ['P2', 'E2'], apply: (st) => { st.sized = true; st.eorder = true; st.rooms.push({ id: nextId('S', st.rooms), on: st.rooms[0].on }); } },
  { id: 'R4', name: '팔라디오 칸 라벨', stage: ['질서', '평면'], need: ['Q1'], fills: ['P1'],
    targets: (st) => (freeOrder(st) ? [freeOrder(st)] : []), fillKeys: (st, o) => [`P1@${o}`, 'M1'], apply: (st, o) => { for (let i = 0; i < 4; i++) st.rooms.push({ id: nextId('S', st.rooms), on: o }); } }, // 칸마다 라벨: 칸 수만큼 실(시험은 넷)
  { id: 'R5', name: '뒤랑 이등분 축의 창', stage: ['개구부'], need: ['Q1', 'P1'], fills: ['E1', 'E2'],
    targets: (st) => (st.orders.length && st.rooms.length ? ['bays'] : []), fillKeys: (st) => ['E2', ...st.rooms.map((r) => `E1@${r.id}`)], apply: (st) => { st.eorder = true; st.rooms.forEach((r) => (r.open = true)); } },
  { id: 'R6', name: '아이젠만 이동(축 옮기기)', stage: ['질서', '매스', '평면'], need: ['Q1'], fills: [], edit: true,
    targets: (st) => (st.orders.length ? ['axis'] : []), fillKeys: () => [], apply: () => {} },
  { id: 'R7', name: '아이젠만 회전', stage: ['질서', '매스'], site: [{ f: '대지 각', op: '!=', v: 0 }], need: ['Q1'], fills: ['Q2'],
    targets: (st) => (st.orders.length ? ['new'] : []), fillKeys: (st) => (st.orders.length >= 2 ? [] : ['Q2']), apply: (st) => { st.orders.push(nextId('G', st.orders)); } },
  { id: 'R8', name: '올리기·덮기', stage: ['매스', '평면'], fit: { '높이 비': ['눕힘', '중간'] }, need: ['M1', 'M1'], fills: ['M2'],
    targets: (st) => (st.masses + st.rooms.length >= 2 && !st.overlap ? ['pair'] : []), fillKeys: () => ['M2'], apply: (st) => { st.overlap = true; } },
  { id: 'R9', name: '덧붙이기', stage: ['매스', '평면'], site: [{ f: '경사', op: '<=', v: 10 }], need: ['P1'], fills: ['P2'],
    targets: (st) => (st.rooms.length ? ['edge'] : []), fillKeys: () => ['P2'], apply: (st) => { st.sized = true; st.rooms.push({ id: nextId('S', st.rooms), on: st.rooms[0].on }); } },
  { id: 'R10', name: '쪼개기', stage: ['평면'], need: ['P1'], fills: ['P2'],
    targets: (st) => (st.rooms.length ? ['big'] : []), fillKeys: () => ['P2'], apply: (st) => { st.sized = true; st.rooms.push({ id: nextId('S', st.rooms), on: st.rooms[0].on }); } },
  { id: 'R11', name: '작은 실 합치기', stage: ['평면'], need: ['P1', 'P1'], fills: ['P2'],
    targets: (st) => (st.rooms.length >= 2 ? ['small'] : []), fillKeys: () => ['P2'], apply: (st) => { st.sized = true; } },
  { id: 'R12', name: '직접 고침', stage: ['*'], need: ['P1'], fills: [], edit: true,
    targets: (st) => (st.rooms.length ? ['wall'] : []), fillKeys: () => [], apply: () => {} },
  { id: 'R13', name: '포치 부분 펼치기', stage: ['평면'], fit: { 접근: ['직접'] }, req: ['현관'], need: ['P3'], fills: ['P4'],
    targets: (st) => (st.entry ? ['entry'] : []), fillKeys: () => ['P4'], apply: (st) => { st.depth = true; } },
];
export const ACT = Object.fromEntries(ACTS.map((a) => [a.id, a]));

// ---------- 4. 세 방식 ----------
export const STAGES = ['질서', '매스', '평면', '단면', '개구부'];
const CMP = { '<=': (a, b) => a <= b, '!=': (a, b) => a !== b };
// ① 꼬리표: 단계 + 유형 + 대지 + 요구(#94 LAYERS 와 같은 판정, 값이 없으면 통과)
export function tagPass(a, tag, ctx) {
  const st = a.stage.includes('*') || a.stage.includes(tag);
  const fit = Object.entries(a.fit ?? {}).every(([ax, vals]) => ctx.type[ax] === undefined || vals.includes(ctx.type[ax]));
  const site = (a.site ?? []).every((c) => ctx.site[c.f] === undefined || CMP[c.op](ctx.site[c.f], c.v));
  const req = (a.req ?? []).every((u) => ctx.req.includes(u));
  return st && fit && site && req;
}
export const tagCands = (tag, ctx) => ACTS.filter((a) => tagPass(a, tag, ctx)).map((a) => a.id);
// 단계 꼬리표의 움직임: 사람이 계획 순서대로 앞으로만 옮긴다. 다음 줄의 액션에 지금 이후의 단계가 있으면 그 가운데 가장 이른 단계로 옮겨 준다(꼬리표에 너그러운 가정).
// 지금보다 앞 단계에만 속한 액션이면 꼬리표는 되돌아가지 않는다.
export function nextTag(tag, a) {
  if (a.stage.includes('*')) return tag;
  const i = STAGES.indexOf(tag), later = a.stage.map((s) => STAGES.indexOf(s)).filter((j) => j >= i);
  return later.length ? STAGES[Math.min(...later)] : tag;
}
// ② 빈칸 읽기: 걸 대상이 있고(필요한 칸이 대상 수준에서 참), 그 대상에 걸면 빈 칸이 하나라도 채워진다. 고치기(edit)는 늘 열린 별도 묶음.
export function slotCands(st) {
  const sl = slots(st), out = [];
  for (const a of ACTS) {
    if (a.edit) continue;
    const ts = a.targets(st);
    if (ts.some((t) => a.fillKeys(st, t).some((k) => sl[k] === false))) out.push(a.id);
  }
  return out;
}
export const editCands = (st) => ACTS.filter((a) => a.edit && a.targets(st).length).map((a) => a.id);
// ③ 선례 읽기: 선례의 자리 j 앞 상태와 지금 상태의 칸 닮음(채워진 칸 종류의 자카드). 닮음이 가장 큰 자리들의 다음 액션에 그 닮음을 더한다.
const jac = (A, B) => { const u = new Set([...A, ...B]); let i = 0; for (const x of A) if (B.has(x)) i++; return u.size ? i / u.size : 1; };
export function precScores(st, corpus) {
  const now = filledTypes(st), score = {};
  for (const p of corpus) {
    // 선례마다 가장 닮은 자리(들)만 본다: 한 건물이 점수를 독차지하지 않게
    let best = -1, nexts = [];
    for (const { before, act } of p.states) { const s = jac(now, before); if (s > best + 1e-9) { best = s; nexts = [act]; } else if (Math.abs(s - best) < 1e-9) nexts.push(act); }
    for (const a of new Set(nexts)) score[a] = (score[a] ?? 0) + best;
  }
  return Object.entries(score).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en', { numeric: true })).map(([id, s]) => ({ id, s: Math.round(s * 100) / 100 }));
}
export const TOP = 3;
export const precCands = (st, corpus) => precScores(st, corpus).slice(0, TOP).map((x) => x.id);
export function comboCands(st, corpus) {
  const allowed = new Set(slotCands(st)), sc = precScores(st, corpus).filter((x) => allowed.has(x.id));
  const ranked = sc.map((x) => x.id);
  for (const id of allowed) if (!ranked.includes(id)) ranked.push(id); // 선례에 없는 것은 뒤에
  return ranked.slice(0, TOP);
}

// ---------- 5. 기록 ----------
// 피셔 하우스(#106): F1~F7 을 줄로 나누고(F7 의 두 실 걸치기를 두 줄로), 넷째 묶음(계단·창)을 더했다.
// 넷째 묶음의 순서와 자리는 추정(국가등록문서 서술 C4·C5 와 #106 의 막힌 문장 밖)이다.
export const FISHER_ORDERS = {
  '가. 기록 순서(#106)': [['A1', '격자 G1', 'F1'], ['A3', '침실동 S1', 'F2'], ['A2', '격자 G2 45°', 'F3'], ['A3', '거실동 S2', 'F4'], ['A4', '교차·현관', 'F5'], ['A5', '레벨 B·L0·L1·R', 'F6'], ['A6', 'S2 두 층 높이', 'F7'], ['A6', 'S1 두 층', 'F7'], ['A7', '침실동 계단', '추가'], ['A8', '거실동 S2 창', '추가'], ['A8', '침실동 S1 창', '추가']],
  '나. 단면 먼저': [['A5', '레벨', 'F6'], ['A1', '격자 G1', 'F1'], ['A3', '침실동 S1', 'F2'], ['A6', 'S1 두 층', 'F7'], ['A7', '침실동 계단', '추가'], ['A2', '격자 G2 45°', 'F3'], ['A3', '거실동 S2', 'F4'], ['A6', 'S2 두 층 높이', 'F7'], ['A4', '교차·현관', 'F5'], ['A8', '거실동 S2 창', '추가'], ['A8', '침실동 S1 창', '추가']],
  '다. 창 먼저(실마다 끝내기)': [['A1', '격자 G1', 'F1'], ['A3', '침실동 S1', 'F2'], ['A8', '침실동 S1 창', '추가'], ['A5', '레벨', 'F6'], ['A6', 'S1 두 층', 'F7'], ['A7', '침실동 계단', '추가'], ['A2', '격자 G2 45°', 'F3'], ['A3', '거실동 S2', 'F4'], ['A8', '거실동 S2 창', '추가'], ['A6', 'S2 두 층 높이', 'F7'], ['A4', '교차·현관', 'F5']],
};
// 피셔 하우스의 입력(꼬리표 방식이 읽는 값). 대지 각 45° 는 C1(길에 대해 45°), 나머지는 시험 표기.
export const FISHER_CTX = { type: { 윤곽: '가지', '몸통 깊이': '얕음', '높이 비': '중간', 접근: '직접', '설비 나눔': '자족' }, site: { 경사: 6, '대지 각': 45 }, req: ['현관', '거실', '식당', '부엌', '침실', '욕실'] };

// 선례 기록: 원문이 말한 순서를 우리 액션으로 옮긴 것. 옮김은 추정이다(출처는 보고서 주장표).
export const PRECEDENTS = [
  { id: 'P1', name: '팔라디오 빌라(스티니·미첼 8단계)', src: 'S3 / R-2026-12-07 C20', seq: ['A1', 'R4', 'R3', 'A10', 'R13', 'R5'] },
  { id: 'P2', name: '퀸 앤 주택(플레밍 문법)', src: 'S6 pp.330–337', seq: ['A11', 'A10', 'R9', 'R9', 'A7', 'A5', 'A6', 'A6', 'A6', 'A8'] },
  { id: 'P3', name: '유대인 박물관(#106 J1~J10)', src: 'S10 log.mjs JEWISH', seq: ['A1', 'A3', 'A5', 'A2', 'A3', 'A4', 'A6', 'A11', 'A6', 'A8'] },
  { id: 'P4', name: '다세대 한 집(#94 장면 A 문장)', src: 'S9 actions.mjs scene1', seq: ['A1', 'R4', 'A10', 'R11', 'R2', 'A8'] },
  { id: 'P5', name: '두 덩어리 매스(#98 겹침 문장)', src: 'S11', seq: ['A9', 'A9', 'R8', 'A5', 'A1', 'A3', 'A6', 'A8'] },
];

// 기록을 펼친다: 줄마다 그 앞 상태, 세 방식의 후보, 실제로 쓴 액션이 들었나
export function walk(seq, ctx = FISHER_CTX, corpus = PRECEDENTS) {
  let st = empty(), tag = STAGES[0];
  const rows = [], off = [];
  seq.forEach(([id, what, from], i) => {
    const a = ACT[id];
    tag = nextTag(tag, a);
    const T = tagCands(tag, ctx), S = slotCands(st), E = editCands(st), P = precCands(st, corpus), C = comboCands(st, corpus);
    const before = [...filledTypes(st)].filter((x) => !x.startsWith('I')).sort();
    const open = openSlots(st);
    rows.push({ n: i + 1, act: id, what, from, tag, before, open, hit: { tag: T.includes(id), slot: S.includes(id), prec: P.includes(id), combo: C.includes(id) }, size: { tag: T.length, slot: S.length, prec: P.length, combo: C.length }, T, S, E, P, C });
    if (!S.includes(id)) off.push(offRecord(st, a, i + 1, what, S));
    const ts = a.targets(st);
    a.apply(st, ts.find((t) => what.includes(t)) ?? ts[0] ?? null);
  });
  return { rows, off, end: { slots: slots(st), open: openSlots(st) } };
}

// ---------- 6. 추천 밖 사용 기록 ----------
// 빈칸 방식의 후보에 없던 액션을 사람이 걸면 남기는 것. 막지 않는다(D-149). 줄 자체는 액션 기록에 그대로 남고, 이것은 그 줄 옆에 붙는 메모다.
export function offRecord(st, a, n, what, S) {
  const sl = slots(st), have = new Set(filledTypes(st));
  const missing = [...new Set(a.need)].filter((k) => !have.has(k));
  const ts = a.targets(st);
  const why = missing.length ? `필요한 칸이 빔: ${missing.join(', ')}` : ts.length ? '정할 빈칸이 없음(이미 찬 칸을 다시 정함)' : '걸 대상이 없음';
  return { line: n, act: a.id, name: a.name, at: what, filled: Object.keys(sl).filter((k) => sl[k]).sort(), missing, why, engineCands: S, signature: `${a.id}|${missing.join('+') || '-'}` };
}
// 규칙으로 올리기: 같은 서명(액션 + 빈 필요 칸)이 문턱 이상, 그리고 둘 이상의 프로젝트(건물)에서 나오면 제안한다.
export const PROMOTE = { min: 3, projects: 2 };
export function promote(records) {
  const by = {};
  for (const r of records) (by[r.signature] ??= []).push(r);
  return Object.entries(by).map(([sig, rs]) => {
    const projects = new Set(rs.map((r) => r.project)).size;
    return { sig, n: rs.length, projects, ask: rs.length >= PROMOTE.min && projects >= PROMOTE.projects };
  });
}

// ---------- 7. 표 1: #81 13행 + 형식 문장의 필요한 칸 / 정하는 칸 ----------
export const needFillTable = () => ACTS.map((a) => ({ id: a.id, name: a.name, src: a.src ?? '#81 표 1', stage: a.stage.join('·'), need: [...new Set(a.need)], fills: a.fills, edit: !!a.edit }));
// 칸마다 어느 액션이 정하나
export const fillersOf = () => Object.fromEntries(SLOTS.map((s) => [s.id, ACTS.filter((a) => a.fills.includes(s.id)).map((a) => a.id)]));

// ---------- 모두 ----------
export function runAll() {
  const out = { slots: SLOTS, table: needFillTable(), fillers: fillersOf(), orders: {} };
  for (const [k, seq] of Object.entries(FISHER_ORDERS)) out.orders[k] = walk(seq);
  // 선례 하나를 빼고(그 건물을 모르는 채로) 그 건물을 펼친다: 선례 읽기의 자기 포함을 막은 대조
  out.loo = PRECEDENTS.map((p) => {
    const w = walk(p.seq.map((id) => [id, '', p.id]), { type: {}, site: {}, req: ['현관'] }, PRECEDENTS.filter((q) => q.id !== p.id));
    return { id: p.id, name: p.name, n: w.rows.length, hit: Object.fromEntries(['tag', 'slot', 'prec', 'combo'].map((m) => [m, w.rows.filter((r) => r.hit[m]).length])), off: w.off };
  });
  // 추천 밖 기록 모음: 피셔 세 순서 + 선례 펼침에서 나온 것
  const recs = [];
  for (const [k, w] of Object.entries(out.orders)) for (const r of w.off) recs.push({ ...r, project: `피셔 ${k}` });
  for (const l of out.loo) for (const r of l.off) recs.push({ ...r, project: l.name });
  out.offRecords = recs;
  out.promote = promote(recs);
  return out;
}
// 선례 기록에 상태를 붙인다(모듈을 읽을 때 한 번)
for (const p of PRECEDENTS) {
  const st = empty(); p.states = [];
  for (const id of p.seq) { const a = ACT[id]; p.states.push({ before: filledTypes(st), act: id }); const ts = a.targets(st); a.apply(st, ts[0] ?? null); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const R = runAll();
  const ser = JSON.parse(JSON.stringify(R, (k, v) => (v instanceof Set ? [...v] : v)));
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(ser, null, 1) + '\n');
  for (const [k, w] of Object.entries(R.orders)) {
    console.log('==', k);
    for (const r of w.rows) console.log(r.n, r.act, r.what.padEnd(10), 'tag', r.tag, r.hit.tag ? 'O' : 'x', r.size.tag, '| slot', r.hit.slot ? 'O' : 'x', r.size.slot, '| prec', r.hit.prec ? 'O' : 'x', r.P.join(','), '| combo', r.hit.combo ? 'O' : 'x', r.C.join(','));
    const H = (m) => w.rows.filter((r) => r.hit[m]).length;
    console.log('hits', H('tag'), H('slot'), H('prec'), H('combo'), '/', w.rows.length, 'open at end', w.end.open);
  }
  console.log('LOO', JSON.stringify(R.loo.map((l) => [l.id, l.n, l.hit, l.off.map((o) => o.act + ':' + o.why)])));
  console.log('promote', R.promote);
}
