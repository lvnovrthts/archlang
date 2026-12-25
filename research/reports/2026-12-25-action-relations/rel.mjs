#!/usr/bin/env node
// #120 순서 없는 액션 관계 v0 의 시험 계산. 엔진도 탐색 알고리즘도 아니다. 보고서의 표와 그림을 재현하는 최소 계산이다.
// #116 의 칸 목록(SLOTS)과 액션 24개(ACTS, 필요한 칸 need · 정하는 칸 fills · 상태 작용 apply)를 그대로 가져다 쓴다(#116 폴더는 고치지 않는다).
// 무엇을 하나
//   1. 관계표(staticRel): 액션 짝마다 칸에서 관계를 계산한다.
//      열어 준다 = A 가 정하는 칸이 B 의 필요한 칸(계획의 인과 고리, 흐름 의존)
//      겨룬다   = 둘이 같은 칸을 정한다(출력 의존, 같은 값을 두 번 씀)
//      흔든다   = A 를 B 뒤에 걸면 B 가 정했거나 기댄 칸이 다시 열리거나 바뀐다(위협, 반의존). #117 의 다시 검사 목록과 같은 뜻
//      상관없다 = 위 셋이 어느 쪽으로도 없다(번스타인 조건)
//   2. 교환 시험(commute): 실제로 두 순서로 펼쳐 끝 상태를 견준다. 문맥 상태는 피셔 하우스 기록과 선례 다섯을 펼친 모든 자리.
//   3. 손 판정(HAND)과 계산의 어긋남.
//   4. 피셔 하우스 세 순서(평면부터·매스부터·입면부터)를 두 카탈로그로 펼친다.
//      v0 = #116 그대로, v1 = "순서 버릇" 인 필요한 칸을 요구로 바꾼 것(창은 덩어리 면에 그리고 "이 창 뒤에는 실" 요구를 건다).
//   5. 앞뒤가 맞지 않을 때(입면부터의 두 층 높이 창 ↔ 침실동 두 층 나눔): 알림과 고칠 방법.
// 칸·액션·관계의 판정은 이 카드의 시험 판정(추정)이다. 스키마 제안이 아니다(schema/ 는 A등급).
// 실행: node rel.mjs → results.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOTS, ACTS, ACT, empty, slots, slotCands, PRECEDENTS, FISHER_ORDERS } from '../2026-12-24-next-form-methods/methods.mjs';

export { SLOTS, ACTS, ACT };
const clone = (x) => JSON.parse(JSON.stringify(x));
const uniq = (a) => [...new Set(a)];
const inter = (a, b) => uniq(a).filter((x) => b.includes(x));

// ---------- 1. 읽는 칸 · 쓰는 칸 ----------
// 고치기 둘은 #116 에서 정하는 칸이 없다. 이 카드는 무엇을 고치나를 적는다(R6 축 옮기기 → Q1, R12 직접 고침 → P1).
export const EDITS = { R6: ['Q1'], R12: ['P1'] };
// 새 대상을 만드는 액션: 대상이 하나 늘면 그 대상마다 열리는 칸(#116 SLOTS 의 per)이 다시 빈다.
export const MAKES = { A1: '질서', A2: '질서', R7: '질서', A3: '실', A11: '실', R2: '실', R3: '실', R4: '실', R9: '실', R10: '실', A9: '덩어리' };
export const PER = Object.fromEntries(['질서', '실', '덩어리'].map((k) => [k, SLOTS.filter((s) => s.per === k || (k === '덩어리' && s.per === '덩어리 둘 이상')).map((s) => s.id)]));
export const reads = (a) => uniq(a.need).filter((s) => !s.startsWith('I'));
export const writes = (a) => uniq([...a.fills, ...(EDITS[a.id] ?? [])]);

// 짝 (A, B) 의 관계. 순서 있는 것(열어 준다, 흔든다)은 A → B 방향으로 본다.
export function staticRel(A, B) {
  const opens = inter(A.fills, reads(B));
  const competes = inter(A.fills, B.fills);
  const why = [];
  const ed = inter(EDITS[A.id] ?? [], [...reads(B), ...B.fills]);
  if (ed.length) why.push(`고침 ${ed.join('·')}`);
  const mk = MAKES[A.id];
  if (mk) { const re = inter(PER[mk], writes(B)); if (re.length) why.push(`새 ${mk} → ${re.join('·')} 다시 빔`); }
  return { opens, competes, shakes: why };
}
export const PAIRS = [];
for (let i = 0; i < ACTS.length; i++) for (let j = i + 1; j < ACTS.length; j++) PAIRS.push([ACTS[i], ACTS[j]]);

// 짝 하나의 관계 이름(여러 개일 수 있다)
export function pairRel(A, B) {
  const ab = staticRel(A, B), ba = staticRel(B, A), kinds = [];
  if (ab.opens.length || ba.opens.length) kinds.push('열어 준다');
  if (ab.competes.length) kinds.push('겨룬다');
  if (ab.shakes.length || ba.shakes.length) kinds.push('흔든다');
  if (!kinds.length) kinds.push('상관없다');
  return { a: A.id, b: B.id, kinds, ab, ba };
}
export function relTable() {
  const rows = PAIRS.map(([A, B]) => pairRel(A, B));
  const count = {};
  for (const k of ['열어 준다', '겨룬다', '흔든다', '상관없다']) count[k] = rows.filter((r) => r.kinds.includes(k)).length;
  const opensDirected = ACTS.flatMap((A) => ACTS.filter((B) => B !== A && staticRel(A, B).opens.length).map((B) => [A.id, B.id]));
  const shakesDirected = ACTS.flatMap((A) => ACTS.filter((B) => B !== A && staticRel(A, B).shakes.length).map((B) => [A.id, B.id]));
  // 주 관계(하나만 고를 때): 겨룬다 > 흔든다 > 열어 준다 > 상관없다
  const primary = (r) => ['겨룬다', '흔든다', '열어 준다', '상관없다'].find((k) => r.kinds.includes(k));
  const primaryCount = {};
  for (const r of rows) primaryCount[primary(r)] = (primaryCount[primary(r)] ?? 0) + 1;
  return { rows, count, primaryCount, opensDirected, shakesDirected, primary: Object.fromEntries(rows.map((r) => [`${r.a}|${r.b}`, primary(r)])) };
}
// 같은 필요한 칸을 여는 액션이 둘 이상인 것(대안 생산자): 갈음한다 후보
export function alternatives() {
  const out = [];
  for (const s of SLOTS.filter((s) => s.kind === '칸')) {
    const makers = ACTS.filter((a) => a.fills.includes(s.id)).map((a) => a.id);
    const users = ACTS.filter((a) => reads(a).includes(s.id)).map((a) => a.id);
    if (makers.length >= 2 && users.length) out.push({ slot: s.id, makers, users });
  }
  return out;
}

// ---------- 2. 교환 시험: 실제로 두 순서로 펼친다 ----------
// 집의 꼴: 대상 이름(S1, G2)은 걸린 순서로 붙으므로 빼고, 실은 (어느 질서 위, 높이, 창)의 묶음으로 견준다.
export function houseOf(st) {
  const rooms = st.rooms.map((r) => `${r.on}|${r.span ? 1 : 0}|${r.open ? 1 : 0}`).sort();
  const free = (st.massList ?? []).filter((m) => !m.room).length;
  const masses = st.massList ? free : st.masses;
  return JSON.stringify({ orders: st.orders.length, rooms, masses, levels: st.levels, overlap: st.overlap, entry: st.entry, depth: st.depth, sized: st.sized, stair: st.stair, eorder: st.eorder });
}
const applyTo = (st, a) => { const ts = a.targets(st); if (!ts.length) return false; a.apply(st, ts[0]); return true; };
// 문맥 상태: 피셔 하우스 기록 순서의 모든 자리 + 선례 다섯을 펼친 모든 자리
export function contexts() {
  const out = [];
  const run = (name, seq) => { const st = empty(); out.push({ name, at: 0, st: clone(st) }); seq.forEach((id, i) => { applyTo(st, ACT[id]); out.push({ name, at: i + 1, st: clone(st) }); }); };
  run('피셔', Object.values(FISHER_ORDERS)[0].map((r) => r[0]));
  for (const p of PRECEDENTS) run(p.id, p.seq);
  return out;
}
// 흔들림을 실제로 본다: 앞 액션이 정한 칸 종류가 다 찼다가(완료), 뒤 액션을 건 뒤 하나라도 비면(완료가 깨짐) 흔들린 것이다.
const complete = (sl, t) => { const ks = Object.keys(sl).filter((k) => k.split('@')[0] === t); return ks.length > 0 && ks.every((k) => sl[k]); };
export const broke = (mid, end, first) => writes(first).some((t) => complete(slots(mid), t) && !complete(slots(end), t));
export function commute(A, B, ctxs = contexts()) {
  let tested = 0, same = 0, differ = 0, oneWay = 0, candFlip = 0, reopen = 0;
  const ex = [];
  for (const c of ctxs) {
    if (!A.targets(c.st).length || !B.targets(c.st).length) continue;
    tested++;
    const s1 = clone(c.st), s2 = clone(c.st);
    applyTo(s1, A); const sc1 = slotCands(s1).includes(B.id) || B.edit; const m1 = clone(s1); const ok1 = applyTo(s1, B);
    applyTo(s2, B); const sc2 = slotCands(s2).includes(A.id) || A.edit; const m2 = clone(s2); const ok2 = applyTo(s2, A);
    if ((ok1 && broke(m1, s1, A)) || (ok2 && broke(m2, s2, B))) reopen++;
    // 앞의 액션이 뒤의 액션을 빈칸 후보에서 빼면(정할 칸을 이미 정함) 표시한다
    const cs = slotCands(c.st), bothCand = (cs.includes(A.id) || A.edit) && (cs.includes(B.id) || B.edit);
    if (bothCand && (!sc1 || !sc2)) candFlip++;
    if (!ok1 || !ok2) { oneWay++; if (ex.length < 1) ex.push({ ctx: `${c.name}@${c.at}`, kind: '한쪽만', blocked: !ok1 ? `${A.id} 뒤 ${B.id}` : `${B.id} 뒤 ${A.id}` }); continue; }
    if (houseOf(s1) === houseOf(s2)) same++;
    else { differ++; if (ex.length < 1) ex.push({ ctx: `${c.name}@${c.at}`, kind: '다름', ab: houseOf(s1), ba: houseOf(s2) }); }
  }
  const verdict = !tested ? '시험 못 함' : A.edit || B.edit ? '고치기(빈 작용)' : differ ? '끝이 다름' : oneWay ? '한쪽 순서만 됨' : candFlip ? '같은 끝, 후보가 빠짐' : '같은 끝';
  return { a: A.id, b: B.id, tested, same, differ, oneWay, candFlip, reopen, verdict, ex };
}
export function commuteAll() {
  const ctxs = contexts();
  const rows = PAIRS.map(([A, B]) => commute(A, B, ctxs));
  const count = {};
  for (const r of rows) count[r.verdict] = (count[r.verdict] ?? 0) + 1;
  return { contexts: ctxs.length, rows, count };
}

// ---------- 3. 손 판정 ----------
// 사람(이 카드의 작성자)이 건축의 뜻으로 본 판정. 계산과 다른 줄이 "어긋나는 짝" 이다. 판정은 추정.
export const HAND = [
  { a: 'A3', b: 'A8', hand: '상관없다(요구로)', why: '창은 칸 P1(실)이 아니라 면만 있으면 그린다. 실은 "창 뒤에 실" 요구로 뒤에서 와도 된다' },
  { a: 'A5', b: 'A7', hand: '상관없다(요구로)', why: '퀸 앤 선례는 레벨보다 계단을 먼저 놓았다(#116 추천 밖 A7|S1). 계단은 "잇는 레벨 둘" 요구로 걸어 둘 수 있다' },
  { a: 'A3', b: 'A9', hand: '다듬는다', why: '같은 M1 을 정하지만 겨루지 않는다. 실이 먼저 놓인 덩어리를 받아 그 자리를 다듬는다(매스부터 순서의 줄 6)' },
  { a: 'A4', b: 'R8', hand: '다듬는다', why: '둘 다 겹침(M2)을 정하지만 R8 뒤의 A4 는 같은 겹침에 현관 라벨을 더할 뿐이다. 값이 같으면 겨룸이 아니다' },
  { a: 'R10', b: 'R11', hand: '되돌린다', why: '쪼개기와 합치기는 같은 칸(P2)을 겨루는 것을 넘어 서로의 역이다. 둘 다 걸면 처음으로 돌아갈 수 있다' },
  { a: 'A6', b: 'A7', hand: '열어 준다', why: '계단 자리는 어느 실이 두 층으로 나뉘었나(S2)에서 나온다. 칸 표에는 계단의 필요한 칸에 S2 가 없다' },
  { a: 'A6', b: 'A8', hand: '흔든다', why: '두 층 높이로 그린 창 뒤의 실을 나중에 두 층으로 나누면 바닥이 창을 가로지른다. 칸은 다르지만(S2, E1) 같은 벽에서 만난다' },
  { a: 'A3', b: 'R6', hand: '흔든다', why: '축을 옮기면 그 질서 칸에 놓인 실이 따라가거나 어긋난다' },
  { a: 'A3', b: 'A6', hand: '흔든다', why: '실을 하나 더 놓으면 "실마다 높이" 칸이 다시 빈다(#117 다시 검사)' },
  { a: 'A8', b: 'R5', hand: '겨룬다', why: '뒤랑의 축 창과 실마다 뚫은 창은 같은 벽의 창 자리를 두고 다툰다' },
  { a: 'A4', b: 'A10', hand: '겨룬다', why: '겹친 칸의 현관과 따로 낸 앞문은 진입 자리 하나(P3)를 두고 다툰다' },
  { a: 'A1', b: 'A5', hand: '상관없다', why: '격자와 레벨은 서로의 칸을 읽지도 쓰지도 않는다(#116 단면 먼저)' },
  { a: 'A2', b: 'A5', hand: '상관없다', why: '둘째 격자의 각은 레벨과 무관하다' },
  { a: 'R2', b: 'R13', hand: '겨룬다', why: '현관 전이와 포치는 같은 진입 깊이(P4)를 다르게 정한다' },
];
const handKind = (h) => (h.hand.startsWith('상관없다') ? '상관없다' : h.hand);
export function handCompare(T = relTable()) {
  return HAND.map((h) => {
    const r = T.rows.find((x) => (x.a === h.a && x.b === h.b) || (x.a === h.b && x.b === h.a));
    const agree = r.kinds.includes(handKind(h)) && (handKind(h) !== '상관없다' || r.kinds.length === 1);
    return { ...h, computed: r.kinds, agree };
  });
}

// ---------- 4. 필요한 칸: 진짜인가 순서 버릇인가 ----------
// 진짜 = 그 칸의 대상이 없으면 액션의 결과를 적을 수 없다(인자가 그 대상을 가리킴).
// 버릇 = 다른 칸(대개 덩어리 면 M1)만 있으면 적을 수 있고, 빠진 대상은 요구로 걸어 두었다가 뒤에서 채운다.
export const NEED_JUDGE = {
  A2: { Q1: ['진짜', '둘째 질서의 자리·각을 첫째 질서에 기대어 적는다'] },
  A3: { Q1: ['진짜', '실의 윤곽이 질서 칸이다'] },
  A4: { P1: ['진짜', '겹친 두 실의 교차가 결과다'] },
  A6: { S1: ['진짜', '걸칠 레벨이 인자다'], P1: ['진짜', '걸칠 실이 인자다'] },
  A7: { S1: ['버릇', '"잇는 레벨 둘" 요구로 걸 수 있다(퀸 앤 선례)'], P1: ['버릇', '덩어리 안 자리로 놓고 "계단이 지나는 실" 요구를 건다'] },
  A8: { P1: ['버릇', '창은 면(덩어리 M1)에 뚫는다. "이 창 뒤에는 실" 요구를 건다'] },
  A10: { P1: ['버릇', '앞문은 덩어리 면에 낸다. "문 안쪽에 실" 요구를 건다'] },
  R1: { P1: ['진짜', '실 크기 다듬기(P2)가 결과에 든다. 창 부분만 떼면 버릇이다'] },
  R2: { P1: ['진짜', '현관 옆에 실을 하나 더한다'], P3: ['진짜', '전이는 진입 자리에서 시작한다'] },
  R3: { Q1: ['진짜', '방 배치가 질서 칸의 대칭이다'], P1: ['진짜', '방의 크기·자리가 결과다. 입면 질서(E2)는 그 결과다'] },
  R4: { Q1: ['진짜', '칸마다 라벨을 붙인다'] },
  R5: { Q1: ['진짜', '이등분 축은 질서의 칸 간격이다'], P1: ['버릇', '축 위 창은 면에 뚫는다. 뒤의 실은 요구로'] },
  R6: { Q1: ['진짜', '옮길 축이 인자다'] },
  R7: { Q1: ['진짜', '돌릴 기준 질서가 인자다'] },
  R8: { M1: ['진짜', '올리고 덮을 덩어리 둘이 인자다'] },
  R9: { P1: ['진짜', '덧붙일 실이 인자다'] },
  R10: { P1: ['진짜', '쪼갤 실이 인자다'] },
  R11: { P1: ['진짜', '합칠 실이 인자다'] },
  R12: { P1: ['진짜', '고칠 실의 벽이 인자다'] },
  R13: { P3: ['진짜', '포치는 진입 자리에서 편다'] },
};
export function needTable() {
  const rows = [];
  for (const a of ACTS) for (const s of reads(a)) {
    const j = NEED_JUDGE[a.id]?.[s];
    if (!j) throw new Error(`판정 없음 ${a.id} ${s}`);
    rows.push({ act: a.id, name: a.name, slot: s, judge: j[0], why: j[1], elevation: ['A8', 'R1', 'R3', 'R5'].includes(a.id) });
  }
  return rows;
}

// ---------- 5. 피셔 하우스 세 순서 ----------
// 상태는 #116 의 상태에 덩어리 목록(massList), 덩어리 면의 창(wins), 걸어 둔 요구(reqs)를 더한 것.
// A9: 덩어리를 목록에 더한다. A3: 실을 놓을 때 아직 실이 없는 덩어리가 있으면 그 덩어리를 받는다(덩어리 → 실). 덩어리의 창은 실의 창이 되고 요구가 풀린다.
// A8(v1): 창 없는 실이 있으면 #116 그대로. 없으면 실을 아직 받지 않은 덩어리 면에 창을 그리고 요구를 건다.
const xEmpty = () => ({ ...empty(), massList: [], wins: [], reqs: [] });
function xApply(st, id, what, n, catalog) {
  const a = ACT[id], ts = a.targets(st), out = { cand: true, note: '', posted: [], resolved: [] };
  // 빈칸 후보였나: v0 은 #116 의 빈칸 읽기, v1 은 버릇 칸을 요구로 바꾼 것
  const S = slotCands(st);
  out.cand = S.includes(id);
  const freeMass = st.massList.find((m) => !m.room && !m.win);
  if (catalog === 'v1' && id === 'A8' && !ts.length && freeMass) out.cand = true;
  if (!out.cand) {
    const have = new Set(Object.entries(slots(st)).filter(([, v]) => v).map(([k]) => k.split('@')[0]));
    const miss = reads(a).filter((s) => !have.has(s));
    out.note = miss.length ? `필요한 칸이 빔: ${miss.join(', ')}` : '더하기(이미 찬 칸, D-190)';
  }
  if (id === 'A9') { a.apply(st); st.massList.push({ id: `M${st.massList.length + 1}`, name: what, room: null, win: null }); return out; }
  if (id === 'A8' && !ts.length && freeMass) {
    // 실이 없다: 덩어리 면에 창을 그린다. v0 에서는 추천 밖이지만 막지 않는다(ADR-0053), 요구는 v0·v1 모두 남긴다
    const w = { id: `W${st.wins.length + 1}`, on: freeMass.id, tall: true };
    st.wins.push(w); freeMass.win = w.id;
    const rq = { id: `요구${st.reqs.length + 1}`, text: `창 ${w.id} 뒤에는 실이 와야 한다`, on: w.id, mass: freeMass.id, at: n, resolvedAt: null, by: null };
    st.reqs.push(rq); out.posted.push(rq.id);
    return out;
  }
  if (id === 'A3') {
    const o = ts.find((t) => what.includes(t)) ?? ts[0];
    a.apply(st, o);
    const room = st.rooms[st.rooms.length - 1];
    const m = st.massList.find((x) => !x.room);
    if (m) {
      m.room = room.id; room.mass = m.id;
      if (m.win) { room.open = true; room.win = m.win; for (const rq of st.reqs.filter((r) => r.mass === m.id && !r.resolvedAt)) { rq.resolvedAt = n; rq.by = `${id} ${room.id}`; out.resolved.push(rq.id); } }
    }
    return out;
  }
  if (id === 'A8') { const t = ts.find((x) => what.includes(x)) ?? ts[0]; a.apply(st, t); return out; }
  a.apply(st, ts.find((t) => what.includes(t)) ?? ts[0] ?? null);
  return out;
}
export const ORDERS3 = {
  '평면부터': Object.values(FISHER_ORDERS)[0].map(([id, what, from]) => [id, what, from]),
  '매스부터': [['A9', '침실동 덩어리', '가정'], ['A9', '거실동 덩어리', '가정'], ['R8', '거실동을 침실동에 걸쳐 올림', '가정'], ['A5', '레벨', 'F6'], ['A1', '격자 G1', 'F1'], ['A3', '침실동 S1 ← 덩어리 1', 'F2'], ['A2', '격자 G2 45°', 'F3'], ['A3', '거실동 S2 ← 덩어리 2', 'F4'], ['A10', '겹친 칸에 현관', 'F5'], ['A6', 'S2 두 층 높이', 'F7'], ['A6', 'S1 두 층', 'F7'], ['A7', '침실동 계단', '추가'], ['A8', '거실동 S2 창', '추가'], ['A8', '침실동 S1 창', '추가']],
  '입면부터': [['A9', '침실동 덩어리(입면 면)', '가정'], ['A8', '침실동 면 창 W1', '가정'], ['A9', '거실동 덩어리(입면 면)', '가정'], ['A8', '거실동 면 창 W2', '가정'], ['R8', '거실동을 침실동에 걸쳐 올림', '가정'], ['A5', '레벨', 'F6'], ['A1', '격자 G1', 'F1'], ['A3', '침실동 S1 ← 덩어리 1', 'F2'], ['A2', '격자 G2 45°', 'F3'], ['A3', '거실동 S2 ← 덩어리 2', 'F4'], ['A10', '겹친 칸에 현관', 'F5'], ['A6', 'S2 두 층 높이', 'F7'], ['A6', 'S1 두 층', 'F7'], ['A7', '침실동 계단', '추가']],
};
// 기하 쪽 충돌 검사: 두 층 높이로 그린 창(tall) 뒤의 실이 두 층으로 나뉘면 바닥이 창을 가로지른다
function geoConflicts(st, n) {
  const out = [];
  for (const r of st.rooms) {
    if (!r.win || !r.span) continue;
    const w = st.wins.find((x) => x.id === r.win);
    const storeys = r.on === 'G1'; // 기록에서 S1(침실동)은 두 층으로 나뉜다(F7), S2 는 한 칸 두 층 높이
    if (w?.tall && storeys && !w.flagged) { w.flagged = n; out.push({ at: n, win: w.id, room: r.id, text: `창 ${w.id}(두 층 높이)의 뒤 실 ${r.id} 가 L1 에서 두 층으로 나뉘어 바닥이 창을 가로지른다` }); }
  }
  return out;
}
export function unfold(seq, catalog = 'v0') {
  const st = xEmpty(), rows = [], alerts = [];
  seq.forEach(([id, what, from], i) => {
    const n = i + 1, o = xApply(st, id, what, n, catalog);
    const al = geoConflicts(st, n); alerts.push(...al);
    rows.push({ n, act: id, what, from, cand: o.cand, note: o.note, posted: o.posted, resolved: o.resolved, alert: al.map((x) => x.text), openReqs: st.reqs.filter((r) => !r.resolvedAt).map((r) => r.id) });
  });
  return { rows, reqs: st.reqs, alerts, house: houseOf(st), open: Object.entries(slots(st)).filter(([, v]) => !v).map(([k]) => k), st };
}
export function threeOrders() {
  const out = {};
  for (const [k, seq] of Object.entries(ORDERS3)) out[k] = { v0: unfold(seq, 'v0'), v1: unfold(seq, 'v1') };
  const ref = out['평면부터'].v1.house;
  for (const k of Object.keys(out)) out[k].sameHouse = out[k].v1.house === ref && out[k].v0.house === ref;
  return out;
}

// ---------- 6. 앞뒤가 맞지 않을 때: 알림과 고칠 방법 ----------
// 먼저 건 줄(창 W1)을 몰래 바꾸지 않는다. 알림 하나와 고칠 방법 셋, 그리고 "이대로 두기".
export const FIXES = [
  { id: '가', text: '창 W1 을 층마다 둘로 나눈다(창을 고침)', touches: '줄 2(먼저 건 줄)를 새 줄로 고친다', result: '평면부터 순서의 끝과 같은 집' },
  { id: '나', text: '창 뒤 한 칸만 두 층 높이로 남기고 L1 바닥을 창에서 물린다(실을 고침)', touches: '줄 13(나중 줄)에 조건을 더한다', result: '침실동에 두 층 높이 틈이 생긴 다른 집' },
  { id: '다', text: '창 W1 을 두 층 높이인 거실동 면으로 옮긴다(창의 자리를 고침)', touches: '줄 2 의 대상을 바꾼다', result: '침실동 창이 빠진 다른 집(E1@S1 이 다시 빔)' },
  { id: '두기', text: '이대로 둔다', touches: '없음. 알림이 기록 옆에 남는다', result: '바닥이 창을 가로지른 채(알림 층 미정)' },
];

export function runAll() {
  const T = relTable();
  const C = commuteAll();
  // 계산(칸)과 실행(교환 시험)을 견준다: 칸에서 상관없다고 본 짝이 실제로 같은 끝에 닿나
  const join = T.rows.map((r) => ({ ...r, run: C.rows.find((c) => c.a === r.a && c.b === r.b) }));
  const indep = join.filter((r) => r.kinds[0] === '상관없다');
  const check = {
    staticIndep: indep.length,
    indepTested: indep.filter((r) => r.run.tested && r.run.verdict !== '고치기(빈 작용)').length,
    indepSame: indep.filter((r) => r.run.verdict === '같은 끝').length,
    indepNotSame: indep.filter((r) => r.run.tested && !['같은 끝', '고치기(빈 작용)'].includes(r.run.verdict)).map((r) => [r.a, r.b, r.run.verdict]),
    shakeStatic: join.filter((r) => r.kinds.includes('흔든다')).length,
    shakeSeen: join.filter((r) => r.run.reopen > 0).length,
    shakeSeenNotStatic: join.filter((r) => r.run.reopen > 0 && !r.kinds.includes('흔든다')).map((r) => [r.a, r.b, r.kinds.join('+')]),
    shakeStaticTested: join.filter((r) => r.kinds.includes('흔든다') && r.run.tested).length,
    shakeStaticMissed: join.filter((r) => r.kinds.includes('흔든다') && r.run.tested && !r.run.reopen).map((r) => [r.a, r.b]),
    shakeStaticSeen: join.filter((r) => r.kinds.includes('흔든다') && r.run.reopen > 0).length,
    differAllShake: join.filter((r) => r.run.verdict === '끝이 다름').every((r) => r.kinds.includes('흔든다')),
    depButSame: join.filter((r) => r.kinds[0] !== '상관없다' && r.run.verdict === '같은 끝').map((r) => [r.a, r.b, r.kinds.join('+')]),
  };
  return { table: T, alternatives: alternatives(), commute: C, check, hand: handCompare(T), needs: needTable(), orders: threeOrders(), fixes: FIXES };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const DIR = dirname(fileURLToPath(import.meta.url));
  const R = runAll();
  const ser = JSON.parse(JSON.stringify(R, (k, v) => (k === 'st' ? undefined : v)));
  writeFileSync(join(DIR, 'results.json'), JSON.stringify(ser, null, 1) + '\n');
  console.log('pairs', R.table.rows.length, 'count', R.table.count, 'primary', R.table.primaryCount, 'opens dir', R.table.opensDirected.length, 'shakes dir', R.table.shakesDirected.length);
  console.log('commute', R.commute.contexts, R.commute.count);
  console.log('check', JSON.stringify(R.check));
  console.log('hand', R.hand.map((h) => `${h.a}-${h.b} ${h.hand} / ${h.computed.join('+')} ${h.agree ? 'O' : 'X'}`).join('\n'));
  console.log('needs', R.needs.length, R.needs.filter((x) => x.judge === '버릇').map((x) => x.act + ':' + x.slot).join(' '));
  for (const [k, o] of Object.entries(R.orders)) {
    console.log('==', k, 'same', o.sameHouse);
    for (const v of ['v0', 'v1']) console.log(v, o[v].rows.map((r) => `${r.n}${r.act}${r.cand ? '' : '×'}${r.posted.length ? '+' + r.posted : ''}${r.resolved.length ? '✓' + r.resolved : ''}${r.alert.length ? '!' : ''}`).join(' '), '| open', o[v].open.join(','));
  }
  console.log('alts', JSON.stringify(R.alternatives));
}
