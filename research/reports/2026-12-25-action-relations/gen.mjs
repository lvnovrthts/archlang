#!/usr/bin/env node
// #120 보고서 생성: rel.mjs 를 돌려 표와 도판을 만들고 data.json 과 results.json 을 쓴다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, SLOTS, ACTS, ACT, ORDERS3, HAND, FIXES, reads } from './rel.mjs';
import { FISHER, replay } from '../2026-12-21-axis-order-forms/log.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
writeFileSync(join(DIR, 'results.json'), JSON.stringify(JSON.parse(JSON.stringify(R, (k, v) => (k === 'st' ? undefined : v))), null, 1) + '\n');

const r2 = (x) => Math.round(x * 100) / 100;
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const line = (points, role = 'axis', o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const text = (at, t, size, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const rect = (x, y, w, h, role, o = {}) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, o);
const circle = (at, r, role) => ({ kind: 'circle', at: [r2(at[0]), r2(at[1])], r, role });

const T = R.table, C = R.commute, K = R.check, O = R.orders;
const SHORT = { A1: '격자', A2: '둘째 질서', A3: '질서 칸에 실', A4: '교차·현관', A5: '레벨', A6: '실을 레벨에', A7: '계단', A8: '창', A9: '덩어리', A10: '앞문', A11: '질서 없는 실', R1: '두 면 채광', R2: '현관 전이', R3: '팔라디오 방', R4: '칸 라벨', R5: '뒤랑 축 창', R6: '축 옮기기', R7: '회전', R8: '올리기·덮기', R9: '덧붙이기', R10: '쪼개기', R11: '합치기', R12: '직접 고침', R13: '포치' };
const SLOTKO = Object.fromEntries(SLOTS.map((s) => [s.id, s.ko.replace(/\(.*\)/, '')]));
const nonEdit = (r) => !ACT[r.a].edit && !ACT[r.b].edit;
const runOf = (r) => C.rows.find((c) => c.a === r.a && c.b === r.b);

// ---------- 수치 ----------
const N = {
  pairs: T.rows.length, ...T.count,
  tested: C.rows.filter((r) => r.tested).length,
  edits: C.count['고치기(빈 작용)'], same: C.count['같은 끝'], candDrop: C.count['같은 끝, 후보가 빠짐'], oneWay: C.count['한쪽 순서만 됨'], differ: C.count['끝이 다름'], untested: C.count['시험 못 함'],
  shakeNE: T.rows.filter((r) => r.kinds.includes('흔든다') && nonEdit(r) && runOf(r).tested).length,
  shakeNESeen: T.rows.filter((r) => r.kinds.includes('흔든다') && nonEdit(r) && runOf(r).reopen > 0).length,
  competeOneWay: T.rows.filter((r) => r.kinds.includes('겨룬다') && runOf(r).verdict === '한쪽 순서만 됨').length,
  competeDrop: T.rows.filter((r) => r.kinds.includes('겨룬다') && runOf(r).verdict === '같은 끝, 후보가 빠짐').length,
  depSame: K.depButSame.length,
  handBad: R.hand.filter((h) => !h.agree).length,
  habit: R.needs.filter((n) => n.judge === '버릇').length,
};
N.executed = N.tested - N.edits;
const cnt = (k, w) => O[k][w].rows.filter((r) => !r.cand).map((r) => r.n);

// ---------- F1 관계 그물: 정하는 액션 → 칸 → 필요로 하는 액션 ----------
function figNet() {
  const S = [], H = 21.6, top = H - 1.6;
  const left = ACTS.map((a) => a.id), right = ACTS.filter((a) => reads(a).length).map((a) => a.id);
  const slots = SLOTS.filter((s) => s.kind === '칸');
  const yL = (i) => top - i * ((top - 0.6) / (left.length - 1));
  const yR = (i) => top - i * ((top - 0.6) / (right.length - 1));
  const yS = (i) => top - 0.2 - i * ((top - 1.4) / (slots.length - 1));
  const XL = 5.6, XS0 = 9.0, XS1 = 16.0, XR = 19.4;
  S.push(text([3.2, H - 0.5], '정한다', 's'), text([12.5, H - 0.5], '칸', 's'), text([21.6, H - 0.5], '필요로 한다', 's'));
  const sy = Object.fromEntries(slots.map((s, i) => [s.id, yS(i)]));
  for (const s of slots) {
    const makers = ACTS.filter((a) => a.fills.includes(s.id));
    S.push(rect(XS0, sy[s.id] - 0.45, XS1 - XS0, 0.9, makers.length >= 2 ? 'zone' : 'mass'));
    S.push(text([12.5, sy[s.id]], `${s.id} ${SLOTKO[s.id]}${makers.length >= 2 ? ` ×${makers.length}` : ''}`, 's'));
  }
  left.forEach((id, i) => {
    const a = ACT[id], y = yL(i);
    S.push(text([XL - 0.2, y], `${id} ${SHORT[id]}`, 's', { anchor: 'end' }));
    for (const f of a.fills) S.push(line([[XL, y], [XS0, sy[f]]], 'beyond'));
    for (const f of ({ R6: ['Q1'], R12: ['P1'] }[id] ?? [])) S.push(line([[XL, y], [XS0, sy[f]]], 'accent'));
  });
  right.forEach((id, i) => {
    const y = yR(i);
    S.push(text([XR + 0.2, y], `${id} ${SHORT[id]}`, 's', { anchor: 'start' }));
    for (const s of reads(ACT[id])) if (sy[s] !== undefined) S.push(line([[XS1, sy[s]], [XR, y]], 'note'));
  });
  return { id: 'F1', view: 'diagram', width: 25, height: H, wide: true, shapes: S,
    caption: `액션 관계 그물. 왼쪽 액션이 가는 선으로 가운데 칸을 정하고, 그 칸을 오른쪽 액션이 필요로 한다. 왼쪽 A 에서 칸을 거쳐 오른쪽 B 에 닿는 길이 있으면 **A 가 B 를 열어 준다**(${N['열어 준다']} 짝). 파란 칸은 정하는 액션이 둘 이상인 칸이고, 칸 이름 뒤의 ×n 이 그 수다. 같은 파란 칸으로 들어가는 왼쪽 액션끼리는 **겨룬다**(${N['겨룬다']} 짝). 파란 굵은 선은 고치기 둘(R6 축 옮기기 → Q1, R12 직접 고침 → P1)로, 이미 정한 칸을 바꾸므로 그 칸을 읽는 액션을 모두 **흔든다**. 입면 액션(A8·R1·R3·R5)은 모두 P1(질서마다 실)에서 선을 받는다. 그래서 #116 의 칸 정의로는 입면부터 시작하지 못한다. 칸과 액션은 #116 표 1 그대로다 [C19, C20, C28].` };
}

// ---------- F2 세 순서 줄 지도 ----------
function figTimeline() {
  const S = [], keys = Object.keys(ORDERS3), X0 = 4.2, DX = 1.55, H = 15.2;
  for (let j = 0; j < 14; j++) S.push(text([X0 + j * DX, H - 0.5], String(j + 1), 's'));
  S.push(text([0.2, H - 0.5], '줄', 's', { anchor: 'start' }));
  keys.forEach((k, i) => {
    const base = H - 2.0 - i * 4.4, o = O[k];
    S.push(text([0.2, base], k, 's', { anchor: 'start' }), text([0.2, base - 0.9], '#116 칸', 's', { anchor: 'start' }), text([0.2, base - 1.8], '요구로', 's', { anchor: 'start' }));
    o.v0.rows.forEach((r, j) => {
      const x = X0 + j * DX;
      S.push(text([x, base], r.act, 's'));
      S.push(r.cand ? circle([x, base - 0.9], 0.26, 'zone') : text([x, base - 0.9], '×', 's', { role: 'accent' }));
      const v1 = o.v1.rows[j];
      S.push(v1.cand ? circle([x, base - 1.8], 0.26, 'zone') : text([x, base - 1.8], '×', 's', { role: 'accent' }));
    });
    o.v1.reqs.forEach((q, m) => {
      const y = base + 0.75 + m * 0.6, x1 = X0 + (q.at - 1) * DX, x2 = X0 + (q.resolvedAt - 1) * DX;
      S.push(arrow([[x1, y], [x2 - 0.25, y]], 'accent'), text([x1 - 0.55, y], q.id.replace('요구', '요'), 's', { role: 'accent', anchor: 'end' }));
    });
    for (const a of o.v1.alerts) S.push(text([X0 + (a.at - 1) * DX, base - 2.65], '알림', 's', { role: 'accent' }));
  });
  return { id: 'F4', view: 'diagram', width: 26, height: H, wide: true, shapes: S,
    caption: `피셔 하우스를 세 순서로 펼친 줄 지도. 줄마다 맨 위가 실제로 건 액션이고, 그 아래 두 줄이 그 액션이 빈칸 읽기의 후보였나다(파란 원 = 후보, × = 추천 밖). "#116 칸" 은 #116 의 필요한 칸 그대로, "요구로" 는 순서 버릇인 필요한 칸(표 5)을 요구로 바꾼 것이다. 평면부터는 11 줄 모두 후보다. 매스부터는 둘째 덩어리(줄 2)가 "이미 찬 칸에 하나 더" 라서 추천 밖이다(D-190 더하기). 입면부터는 #116 칸으로는 창 둘(줄 2·4)이 "실이 없다" 로 추천 밖이고, 요구로 바꾸면 더하기 하나만 남는다. 파란 화살표는 창이 건 요구(요1 "창 W1 뒤에는 실이 와야 한다", 요2)가 걸린 줄에서 풀린 줄까지다. 덩어리가 실을 받는 줄 8·10 에서 풀린다. 줄 13 의 "알림" 은 두 층 높이로 그린 창 W1 뒤의 침실동을 두 층으로 나눌 때 생긴 어긋남이다(그림 5). 세 순서 모두 끝 상태는 같은 집이다. 매스부터·입면부터의 순서는 가정이다 [C35, C36, C38].` };
}

// ---------- F3 세 순서의 처음과 끝(평면) ----------
function figPlans() {
  const OX = 2.2, OY = 1.6, Tt = ([x, y]) => [x + OX, y + OY];
  const world = (g, s, t) => [g.o[0] + g.u[0] * s + g.n[0] * t, g.o[1] + g.u[1] * s + g.n[1] * t];
  const axes = (g, role = 'axis') => { const out = [], v0 = Math.min(...g.vs) - 1, v1 = Math.max(...g.vs) + 1, u0 = Math.min(...g.us) - 1, u1 = Math.max(...g.us) + 1;
    for (const s of g.us) out.push(line([world(g, s, v0), world(g, s, v1)].map(Tt), role)); for (const t of g.vs) out.push(line([world(g, u0, t), world(g, u1, t)].map(Tt), role)); return out; };
  const st = replay(FISHER.filter((s) => ['F1', 'F2', 'F3', 'F4', 'F5'].includes(s.id)));
  const s1 = st.spaces.S1.polys[0].map(Tt), s2 = st.spaces.S2.polys[0].map(Tt), ov = st.spaces['S2∩S1'].polys[0].map(Tt);
  const P = [];
  { const S = [...axes(st.grids.G1), poly(s1, 'zone', { label: 'S1' }), text(Tt([-1.3, 8.7]), 'G1', 's')]; P.push({ title: '평면부터 줄 1~2: 격자 → 실', width: 15, height: 21, shapes: S }); }
  { const S = [poly(s1, 'mass', { label: '덩어리 1', labelAt: Tt([2.6, 2.6]) }), poly(s2, 'mass', { label: '덩어리 2', labelAt: Tt([4.4, 13.4]) }), poly(ov, 'accent')]; P.push({ title: '매스부터 줄 1~3: 덩어리 둘 → 올리기', width: 15, height: 21, shapes: S }); }
  { const S = [poly(s1, 'mass', { label: '덩어리 1', labelAt: Tt([3.9, 4.6]) }), poly(s2, 'mass', { label: '덩어리 2', labelAt: Tt([4.4, 13.4]) }), line([s1[0], s1[1]], 'accent'), line([s2[1], s2[2]], 'accent'),
      text([6.1, 0.7], 'W1 · 요구1', 's', { role: 'accent' }), text([12.4, 18.4], 'W2 · 요구2', 's', { role: 'accent' })];
    P.push({ title: '입면부터 줄 1~4: 덩어리 면에 창 → 요구', width: 15, height: 21, shapes: S }); }
  { const S = [poly(s1, 'mass', { label: 'S1', labelAt: Tt([2.2, 2.2]) }), poly(s2, 'mass', { label: 'S2', labelAt: Tt([5.2, 15]) }), poly(ov, 'accent'), text(Tt([3.4, 6.0]), '현관', 's'),
      rect(...Tt([5.2, 0.6]), 2.0, 3.6, 'zone'), text(Tt([6.2, 2.4]), '계단', 's'), line([s1[0], s1[1]], 'accent'), line([s2[1], s2[2]], 'accent'), line([s2[2], s2[3]], 'accent')];
    P.push({ title: '끝: 세 순서 모두 같은 집', width: 15, height: 21, shapes: S }); }
  return { id: 'F3', view: 'plan', units: 'm', wide: true, panels: P,
    caption: '같은 피셔 하우스를 세 곳에서 시작했을 때 처음 몇 줄이 정하는 것과 끝 상태. (a) 평면부터: 격자 G1 을 놓고 그 칸에 침실동 S1 을 놓는다(#106 기록 순서). (b) 매스부터: 질서 없이 덩어리 둘을 놓고 거실동 덩어리를 침실동에 걸쳐 올린다. 겹침(파란 굵은 선)은 이때 정해지고, 뒤에 놓는 실이 덩어리를 받는다. (c) 입면부터: 덩어리 면에 창 W1·W2 를 먼저 그린다. 뒤에 실이 없으므로 창마다 "이 창 뒤에는 실이 와야 한다" 는 요구를 건다. (d) 세 순서 모두 끝에서 같은 집(실 둘, 45° 두 격자, 겹친 칸의 현관, 침실동 계단, 창)에 닿는다. 칸 수준의 비교이며, 입면부터의 창 W1 은 기하에서 한 번 어긋난다(그림 5). 두 동의 치수와 45° 는 국가등록문서를 읽은 #106 의 기록이고, 계단·창의 자리와 매스부터·입면부터의 순서는 가정이다. 원본 도면을 옮기지 않고 #106 의 기록을 다시 펼쳐 그렸다 [C27, C35, C38].' };
}

// ---------- F4 관계 행렬: 위 = 칸에서 계산, 아래 = 실제로 순서를 바꿔 펼친 결과 ----------
function figMatrix() {
  const ids = ACTS.map((a) => a.id), n = ids.length, c = 0.6, X0 = 2.0, top = 16.4, S = [];
  const cx = (j) => X0 + j * c, cy = (i) => top - (i + 1) * c;
  ids.forEach((id, i) => { S.push(text([X0 - 0.15, cy(i) + c / 2], id, 's', { anchor: 'end' })); S.push(text([cx(i) + c / 2, top + (i % 2 ? 0.95 : 0.35)], id, 's')); });
  const ROLE_S = { '겨룬다': 'cut', '흔든다': 'mass', '열어 준다': 'zone' };
  const ROLE_R = { '끝이 다름': 'cut', '한쪽 순서만 됨': 'mass', '같은 끝, 후보가 빠짐': 'zone' };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j) { S.push(rect(cx(j) + 0.05, cy(i) + 0.05, c - 0.1, c - 0.1, 'ghost')); continue; }
    const a = ids[Math.min(i, j)], b = ids[Math.max(i, j)];
    if (j > i) { const p = T.primary[`${a}|${b}`]; if (ROLE_S[p]) S.push(rect(cx(j) + 0.06, cy(i) + 0.06, c - 0.12, c - 0.12, ROLE_S[p])); }
    else { const r = C.rows.find((x) => x.a === a && x.b === b); if (ROLE_R[r.verdict]) S.push(rect(cx(j) + 0.06, cy(i) + 0.06, c - 0.12, c - 0.12, ROLE_R[r.verdict])); else if (r.verdict === '같은 끝') S.push({ kind: 'dot', at: [r2(cx(j) + c / 2), r2(cy(i) + c / 2)], role: 'note' }); }
  }
  S.push(line([[X0, top], [X0 + n * c, top - n * c]], 'note'));
  return { id: 'F2', view: 'diagram', width: X0 + n * c + 0.4, height: top + 1.4, wide: true, shapes: S,
    caption: `액션 24개의 짝 ${N.pairs}개. 대각선 위는 칸에서 계산한 관계(하나만 고르면 겨룬다 > 흔든다 > 열어 준다 순): 진한 칸 = 겨룬다 ${T.primaryCount['겨룬다']}, 회색 = 흔든다 ${T.primaryCount['흔든다']}, 파랑 = 열어 준다 ${T.primaryCount['열어 준다']}, 빈 칸 = 상관없다 ${T.primaryCount['상관없다']}. 대각선 아래는 같은 짝을 실제로 두 순서로 펼친 교환 시험의 결과다(문맥 상태 ${C.contexts}개 가운데 둘 다 걸 수 있는 모든 자리): 진한 칸 = 끝이 다름 ${N.differ}, 회색 = 한쪽 순서만 됨 ${N.oneWay}, 파랑 = 끝은 같지만 앞 액션이 뒤 액션을 후보에서 뺌 ${N.candDrop}, 점 = 같은 끝 ${N.same}. 빈 칸은 고치기(상태 모형에서 빈 작용, ${N.edits}) 또는 둘 다 걸 수 있는 자리가 없어 시험하지 못한 짝(${N.untested})이다. 끝이 다른 짝은 모두 위에서 흔든다로 계산된 짝이고, 한쪽 순서만 되는 짝은 모두 겨루는 짝이다 [C29~C32].` };
}

// ---------- F5 앞뒤가 맞지 않을 때: 알림과 고칠 방법 ----------
function figConflict() {
  const W = 7.77, L1 = 2.9, RT = 6.4, OX = 0.9, OY = 0.9, Tt = ([x, y]) => [x + OX, y + OY];
  const face = () => [poly([[0, 0], [W, 0], [W, RT], [0, RT]].map(Tt), 'beyond')];
  const win = (x0, x1, z0, z1, role = 'opening') => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(Tt), role);
  const slab = (x0, x1) => poly([[x0, L1 - 0.15], [x1, L1 - 0.15], [x1, L1 + 0.15], [x0, L1 + 0.15]].map(Tt), 'cut');
  const P = [];
  P.push({ title: '줄 2: 창 W1 · 요구1', width: 9.6, height: 9.8, shapes: [...face(), win(2.2, 5.6, 0.5, 5.9), text(Tt([3.9, 7.5]), '뒤에 실(두 층 높이)', 's', { role: 'accent' })] });
  P.push({ title: '줄 13: 바닥이 창을 가로지름', width: 9.6, height: 9.8, shapes: [...face(), win(2.2, 5.6, 0.5, 5.9), slab(0, W), poly([[2.2, L1 - 0.15], [5.6, L1 - 0.15], [5.6, L1 + 0.15], [2.2, L1 + 0.15]].map(Tt), 'accent'), text(Tt([3.9, 7.5]), '알림', 's', { role: 'accent' }), text(Tt([-0.45, L1]), 'L1', 's')] });
  P.push({ title: '가: 창을 층마다 둘로', width: 9.6, height: 9.8, shapes: [...face(), slab(0, W), win(2.2, 5.6, 0.6, 2.3, 'zone'), win(2.2, 5.6, 3.5, 5.9, 'zone'), poly([[2.2, 0.5], [5.6, 0.5], [5.6, 5.9], [2.2, 5.9]].map(Tt), 'ghost')] });
  P.push({ title: '나: 창 뒤만 두 층 높이', width: 9.6, height: 9.8, shapes: [...face(), slab(0, 1.6), slab(6.2, W), win(2.2, 5.6, 0.5, 5.9), poly([[1.6, 0], [6.2, 0], [6.2, RT], [1.6, RT]].map(Tt), 'zone')] });
  P.push({ title: '다: 창을 거실동으로', width: 9.6, height: 9.8, shapes: [...face(), slab(0, W), poly([[2.2, 0.5], [5.6, 0.5], [5.6, 5.9], [2.2, 5.9]].map(Tt), 'ghost'), arrow([[5.9, 3.6], [8.4, 3.6]].map(Tt).map(([x, y]) => [Math.min(x, 9.4), y]), 'accent'), text(Tt([3.9, 7.5]), 'E1@S1 다시 빔', 's')] });
  return { id: 'F5', view: 'elevation', units: 'm', wide: true, panels: P,
    caption: '앞뒤가 맞지 않을 때 무엇을 남기고 무엇을 보이나. 침실동 남쪽 면(폭 7.77 m, L0~R 6.4 m)의 도식 입면. (a) 입면부터 순서의 줄 2: 아직 실도 레벨도 없을 때 면 높이 가득 창 W1 을 그리고 "이 창 뒤에는 실이 와야 한다" 는 요구를 건다. (b) 줄 13: 침실동 S1 을 L1 에서 두 층으로 나누자 바닥(진한 띠)이 창을 가로지른다(파란 굵은 선). 엔진은 줄 2 를 몰래 고치지 않고 알림을 띄운다. (c)~(e) 함께 보이는 고칠 방법 셋: (가) 창을 층마다 둘로 나눈다(옅은 선은 고치기 전의 창). 평면부터 순서와 같은 집이 된다. (나) 창 뒤 한 칸만 두 층 높이로 남기고 L1 바닥을 물린다(파란 칸). (다) 창을 두 층 높이인 거실동 면으로 옮긴다. 그러면 침실동의 창 칸이 다시 빈다. 네 번째로 "이대로 두기" 가 늘 있다. 창의 크기와 바닥 두께는 예시이고, 입면부터 순서와 창을 두 층 높이로 그린 것은 가정이다 [C23, C26, C36, C41].' };
}

// ---------- 표 ----------
const tNames = { caption: '표 1. 회의에서 낸 네 이름과 바깥의 이름. 셋째~다섯째 열이 같은 뜻을 가리키는 이미 있는 이름이고, 마지막 열은 이 카드가 칸에서 계산한 짝 수다(276 짝, 한 짝이 둘 이상에 들 수 있다) [C1~C18, C28]', head: ['우리 이름', '칸에서 계산', '부분 순서 계획', '그래프 변환', '병렬 처리', '짝'], rows: [
  ['열어 준다', 'A 의 정하는 칸 ∩ B 의 필요한 칸', '인과 고리(causal link)', '순차 의존(sequential independence 가 깨짐)', '흐름 의존(쓰고 읽기)', String(N['열어 준다'])],
  ['겨룬다', 'A 의 정하는 칸 ∩ B 의 정하는 칸', '(SNLP 는 같은 명제를 더하는 단계도 위협으로 셈, 추정)', '병렬 독립이 깨짐(충돌)', '출력 의존(쓰고 쓰기)', String(N['겨룬다'])],
  ['흔든다', 'B 뒤에 A 를 걸면 B 가 정했거나 기댄 칸이 다시 빔', '위협(threat)', '병렬 독립이 깨짐(지우고 쓰기)', '반의존(읽고 쓰기)', String(N['흔든다'])],
  ['상관없다', '위 셋이 어느 쪽으로도 없음', '순서 제약 없음(최소 결정)', '병렬 독립 → 처치–로서(어느 순서든 같은 그래프)', '번스타인 조건(세 교집합이 빔)', String(N['상관없다'])],
] };
const tCommute = { caption: `표 2. 교환 시험. 짝마다 피셔 하우스 기록과 선례 다섯을 펼친 문맥 상태 ${C.contexts}개에서 둘 다 걸 수 있는 자리를 모두 찾아, A → B 와 B → A 로 펼친 끝 상태를 견주었다(대상 이름은 빼고 실의 질서·높이·창으로 견줌) [C29~C32]`, head: ['결과', '짝 수', '칸에서 계산한 관계와의 관계'], rows: [
  ['같은 끝', String(N.same), `칸에서 상관없다로 본 짝은 시험한 ${K.indepTested} 짝 가운데 ${K.indepSame} 짝이 여기다`],
  ['같은 끝, 앞 액션이 뒤를 후보에서 뺌', String(N.candDrop), `겨루는 짝 ${N.competeDrop}. 나머지 하나(A9–R4)는 #116 표 1 에서 R4 의 정하는 칸에 M1 이 빠진 것`],
  ['한쪽 순서만 됨', String(N.oneWay), `모두 겨루는 짝(${N.competeOneWay}). 먼저 건 쪽이 칸을 정하면 뒤는 걸 대상이 없다`],
  ['끝이 다름', String(N.differ), '모두 흔드는 짝. 창을 모든 실에 한꺼번에 내는 액션(R1·R5) 뒤에 실을 더하면 새 실에는 창이 없다'],
  ['고치기(빈 작용)', String(N.edits), 'R6·R12 는 #116 상태 모형에서 아무것도 바꾸지 않아 시험이 뜻이 없다'],
  ['시험 못 함', String(N.untested), '둘 다 걸 수 있는 자리가 문맥에 없음(대개 A 가 B 를 열어 주는 짝: B 는 A 뒤에만 걸린다)'],
] };
const tHand = { caption: `표 3. 손으로 본 판정과 칸에서 계산한 관계. 14 짝 가운데 ${N.handBad} 짝이 어긋난다. 어긋남은 세 갈래다: 필요한 칸이 순서 버릇이라 열어 준다가 지나친 짝(A3–A8, A5–A7), 같은 칸을 정하지만 다투지 않는 짝(다듬는다, 되돌린다), 칸 표에 없는 기하의 맞물림(A6–A7, A6–A8). 손 판정은 작성자의 추정이다 [C33, C40]`, head: ['짝', '손 판정', '칸에서 계산', '맞나', '까닭'],
  rows: R.hand.map((h) => [`${h.a}–${h.b}`, h.hand, h.computed.join(' + '), h.agree ? '○' : '×', h.why]) };
const tNeeds = { caption: `표 5. 필요한 칸 ${R.needs.length}개(입력 대지·요구 그래프 제외)를 진짜와 순서 버릇으로 가른 것. 진짜 = 그 대상이 없으면 결과를 적을 수 없다(인자가 그 대상을 가리킴). 버릇 = 덩어리 면 같은 다른 칸만 있으면 적을 수 있고, 빠진 대상은 요구로 걸었다가 뒤에서 채운다. 버릇은 ${N.habit}개이고, 입면 액션 넷 가운데 A8 과 R5 의 실(P1)은 버릇, R1 과 R3 의 실은 진짜다(실 크기 다듬기가 결과에 들기 때문). 판정은 작성자의 추정이다 [C19, C34, C39]`, head: ['액션', '필요한 칸', '판정', '까닭(버릇이면 대신 걸 요구)'],
  rows: [...R.needs].sort((a, b) => (b.elevation - a.elevation) || (a.judge === b.judge ? 0 : a.judge === '버릇' ? -1 : 1)).map((n) => [`${n.act} ${SHORT[n.act]}${n.elevation ? ' (입면)' : ''}`, `${n.slot} ${SLOTKO[n.slot]}`, n.judge, n.why]) };
const tOrders = { caption: '표 4. 세 순서 비교. "추천 밖" 은 빈칸 읽기의 후보에 없던 줄이다(막지 않는다, ADR-0053). 끝 상태는 대상 이름을 뺀 칸 상태로 견주었다 [C35, C36]', head: ['순서', '줄', '추천 밖(#116 칸)', '추천 밖(요구로)', '요구 걸림 → 풀림', '알림', '끝 상태'],
  rows: Object.keys(ORDERS3).map((k) => { const o = O[k]; const note = (w) => o[w].rows.filter((r) => !r.cand).map((r) => `${r.n} ${r.act}(${r.note.startsWith('더하기') ? '더하기' : r.note.replace('필요한 칸이 빔: ', '빔 ')})`).join(', ') || '없음';
    return [k, String(o.v0.rows.length), note('v0'), note('v1'), o.v1.reqs.map((q) => `${q.id} 줄 ${q.at} → ${q.resolvedAt}(${q.by})`).join(', ') || '없음', o.v1.alerts.map((a) => `줄 ${a.at} ${a.win}`).join(', ') || '없음', o.sameHouse ? '같은 집' : '다름']; }) };
const tReq = { caption: '표 6. 걸어 둔 요구를 이미 있는 칸으로 적어 보기. 요구 하나 = 요구 걸기 줄 하나 + 평가 층의 값 하나다. 새로 필요한 것은 아직 없는 대상을 가리키는 자리표 하나다 [C24, C25]', head: ['칸', '요구1 의 값', '이미 있는 것'], rows: [
  ['건 줄', '줄 2 (A8 창 W1 을 덩어리 1 면에)', '액션 기록 줄(ADR-0053 D-148 의 기록 칸)'],
  ['요구 내용', '"창 W1 뒤에는 실이 와야 한다" = W1 의 안쪽 면에 닿는 실이 하나 이상', '요구 걸기 손잡이(ADR-0059 D-168: 바라는 값을 요구로 건다). 지금은 KPI 값만 받는다'],
  ['가리키는 대상', '아직 없는 실(자리표 ?실)', '없음. 이 카드의 제안: 자리표는 덩어리 1 이 실을 받을 때 그 실로 묶인다'],
  ['평가 층의 값', '줄 2~7: 미정, 줄 8 부터: 통과', '평가 층(ADR-0054 D-150·D-151): 미정은 표시를 달고 남는다. 요구 어긋남은 알림 + 점수'],
  ['풀린 때', '줄 8 (A3 이 덩어리 1 을 받아 S1 이 됨)', '기록에서 계산한다(새 칸 아님)'],
] };
const tFix = { caption: '표 7. 줄 13 의 알림과 함께 보이는 고칠 방법. 먼저 건 줄(줄 2)은 사람이 고르기 전까지 그대로다 [C26, C36]', head: ['', '고칠 방법', '기록에서 바뀌는 것', '결과'], rows: FIXES.map((f) => [f.id, f.text, f.touches, f.result]) };

// ---------- 출처·주장 ----------
const GH = 'https://github.com/lvnovrthts/archlang/blob/main/';
const sources = [
  { id: 'S1', title: 'D. S. Weld (1994), "An Introduction to Least Commitment Planning", AI Magazine 15(4): 27–61', url: 'https://www.cs.uky.edu/~sgware/reading/papers/weld1994introduction.pdf', kind: '논문' },
  { id: 'S2', title: 'D. McAllester, D. Rosenblitt (1991), "Systematic Nonlinear Planning", MIT AI Memo 1339 / AAAI-91 (MIT DSpace 기록의 초록만 열었다. AAAI 쪽 페이지는 가져오기 한도로, PDF 는 내려받기 실패로 열지 못함)', url: 'https://dspace.mit.edu/handle/1721.1/6588', kind: '논문' },
  { id: 'S3', title: 'R. Söldner, D. Plump (2024), "Formalising the Double-Pushout Approach to Graph Transformation", Logical Methods in Computer Science 20(4) (arXiv 2312.15641)', url: 'https://arxiv.org/pdf/2312.15641', kind: '논문' },
  { id: 'S4', title: 'A. Corradini, R. Heckel (2014), "Canonical Derivations with Negative Application Conditions", ICGT 2014, LNCS 8571: 207–221', url: 'https://core.ac.uk/download/80256572.pdf', kind: '논문' },
  { id: 'S5', title: 'Temple University CIS 307 강의 노트 "Interleaving, Determinate Computations, Bernstein Conditions" (번스타인 1966 원문은 열지 못함)', url: 'https://cis.temple.edu/~giorgio/old/cis307s97/readings/interleave.html', kind: '해설' },
  { id: 'S6', title: 'H. W. Bingham, D. A. Fisher, W. L. Semon (1967), "Detection of Implicit Computational Parallelism from Input-Output Sets", Burroughs Corp. 보고서 ECOM-02463-2 (DTIC AD0650845)', url: 'https://apps.dtic.mil/sti/pdfs/AD0650845.pdf', kind: '논문' },
  { id: 'S7', title: 'R. Janicki, J. Kleijn, M. Koutny, Ł. Mikulski (2017), "Classifying invariant structures of step traces", Journal of Computer and System Sciences 104: 297–322', url: 'https://scholarlypublications.universiteitleiden.nl/access/item%3A2903850/view', kind: '논문' },
  { id: 'S8', title: '#116 다음에 쓸 형식 고르기 보고서(methods.mjs 의 SLOTS·ACTS, results.json)', url: `${GH}research/reports/2026-12-24-next-form-methods/methods.mjs`, kind: '해설' },
  { id: 'S9', title: 'ADR-0062 "쓰는" 칸과 레벨 범위, 어긋나면 고칠 방법을 보인다 (D-191~D-194, #117)', url: `${GH}docs/adr/ADR-0062-used-by-and-level-ranges.md`, kind: '원전' },
  { id: 'S10', title: 'ADR-0053 액션 객체의 문장 칸과 기록 칸, 사람이 거는 액션은 막지 않는다 (D-148, D-149)', url: `${GH}docs/adr/ADR-0053-action-object-fields.md`, kind: '원전' },
  { id: 'S11', title: 'ADR-0054 평가는 네 층, 거르기는 통과·미정·실패 (D-150~D-153)', url: `${GH}docs/adr/ADR-0054-evaluation-layers.md`, kind: '원전' },
  { id: 'S12', title: 'ADR-0059 다이어그램은 뷰의 한 종류 (D-166~D-169)', url: `${GH}docs/adr/ADR-0059-diagram-view.md`, kind: '원전' },
  { id: 'S13', title: 'ADR-0061 다음 후보는 빈칸으로 추리고 선례는 순서만 (D-187~D-190)', url: `${GH}docs/adr/ADR-0061-next-form-by-open-slots.md`, kind: '원전' },
  { id: 'S14', title: '#106 축·질서와 형식 보고서(log.mjs FISHER, 주장 C1~C7 은 피셔 하우스 국가등록문서를 읽은 것)', url: `${GH}research/reports/2026-12-21-axis-order-forms/data.json`, kind: '해설' },
  { id: 'S15', title: '이 보고서의 시험 계산 rel.mjs → results.json, rel.test.mjs', url: `${GH}research/reports/2026-12-25-action-relations/rel.mjs`, kind: '해설' },
  { id: 'S16', title: '작성자의 판단과 추론(검증 필요)', kind: '해설' },
];
const c = (id, claim, source, locator, quote, grade, verifier = '') => ({ id, claim, source, locator, quote, grade, verifier });
const W = 'WebFetch', RJ = 'results.json';
const claims = [
  c('C1', '부분 순서 계획에서 인과 고리는 세 칸(명제를 만드는 액션, 그 명제를 필요로 하는 액션, 명제)을 가진 구조다.', 'S1', 'p. 34 부근(인과 고리 정의; 쪽수는 추출 글에서 읽어 어긋날 수 있음)', 'A causal link is a structure with three fields.', '원문확인', W),
  c('C2', '액션 At 가 인과 고리 Ap →Q Ac 를 위협한다는 것은 At 가 Ap 와 Ac 사이에 올 수 있고 ¬Q 를 결과로 가진다는 뜻이다.', 'S1', 'pp. 34–35 부근(threat 정의)', '', '원문확인', W),
  c('C3', 'POP 의 의제(agenda)는 아직 고리로 받쳐지지 않은 목표, 곧 (명제 Q, 그것을 필요로 하는 액션) 쌍의 모음이다.', 'S1', 'p. 35 부근(agenda)', '', '원문확인', W),
  c('C4', '위협은 위협하는 액션을 만드는 액션 앞으로 보내거나(demotion) 쓰는 액션 뒤로 보내서(promotion) 풀고, 조건부 결과에는 맞섬(confrontation)을 더한다.', 'S1', 'pp. 35–36, p. 43', '', '원문확인', W),
  c('C5', 'POP 의 계획은 액션·순서 제약·인과 고리의 세 묶음 <A, O, L> 이고, 꼭 필요한 순서만 적고 전체 순서는 미룬다(최소 결정).', 'S1', 'p. 34 부근', '', '원문확인', W),
  c('C6', 'SNLP 는 테이트의 NONLIN 을 고쳐 같은 부분 계획을 두 번 보지 않는(체계적인) 비선형 계획법이다.', 'S2', 'MIT DSpace 기록의 초록', '', '원문확인', W),
  c('C7', 'SNLP 는 보호하는 명제를 지우는 단계뿐 아니라 같은 명제를 더하는 단계도 인과 고리의 위협으로 센다.', 'S2', '본문(열지 못함)', '', '추정', ''),
  c('C8', '그래프 변환(이중 푸시아웃)에서 같은 그래프에 건 두 직접 유도는, 각 규칙의 왼쪽이 다른 쪽의 남는 부분(D)에 들어가면 병렬 독립이다.', 'S3', '정의 4.1', '', '원문확인', W),
  c('C9', '잇따른 두 직접 유도는, 앞 규칙의 오른쪽과 뒤 규칙의 왼쪽이 서로의 남는 부분에 들어가면 순차 독립이다.', 'S3', '정의 4.2', '', '원문확인', W),
  c('C10', '병렬 독립인 두 유도는 어느 순서로 걸어도 같은 그래프에 닿도록 다시 배열할 수 있다(처치–로서 정리).', 'S3', '정리 4.3', 'can be rearranged to conclude in a common graph', '원문확인', W),
  c('C11', '병렬·순차 독립은 규칙이 아니라 규칙이 걸린 자리(매치)를 두고 정의된다.', 'S4', '3절 p. 210', '', '원문확인', W),
  c('C12', '부정 적용 조건(NAC)은 규칙 적용 사이에 새로운 종류의 의존을 만든다.', 'S4', '1절 p. 208', 'NACs introduce new kinds of dependencies among rule applications', '원문확인', W),
  c('C13', '번스타인 조건: 두 활동 P, Q 의 쓰기 집합끼리, 쓰기와 읽기 집합끼리의 교집합 셋이 모두 비면 둘을 병렬로 돌린 결과가 정해진다.', 'S5', '"These topics are not treated in Tanenbaum" 절', 'The parallel execution of P and Q is determinate.', '2차자료', W),
  c('C14', '번스타인 조건은 충분조건이지 필요조건이 아니다. 어겨도 결과가 정해질 수 있다.', 'S5', '같은 절', '', '2차자료', W),
  c('C15', '빙엄 등(1967)은 어느 쪽도 다른 쪽에 앞서야 하지 않는 두 과정은 어느 순서로도, 동시에도 돌릴 수 있다고 썼다(본질적 순서).', 'S6', 'p. 2(OCR, 쪽수는 대략)', 'processes Pi and Pk can be executed in either order or concurrently', '원문확인', W),
  c('C16', '그 본질적 순서는 앞 과정의 출력 집합이 뒤 과정의 입력 집합과 겹치는 관계의 추이 폐포다.', 'S6', 'p. 6(OCR, 쪽수는 대략)', '', '원문확인', W),
  c('C17', '트레이스는 하나의 동시 실행을 순서대로 관찰한 모든 줄의 동치류다.', 'S7', '1절 p. 1', 'a trace is an equivalence class of sequences', '원문확인', W),
  c('C18', '트레이스 이론에서 독립인 두 행동은 어느 순서로도 관찰될 수 있고, ab = ba 로 줄을 같게 본다.', 'S7', '1절 pp. 1–2', '', '원문확인', W),
  c('C19', '#116 의 액션 표에서 입면 칸(E1·E2)을 정하는 A8·R1·R3·R5 는 모두 필요한 칸에 P1(질서마다 실)을 둔다.', 'S8', 'methods.mjs ACTS', '', '원문확인', '저장소'),
  c('C20', '#116 의 액션은 24개이고 고치기 둘(R6, R12)은 정하는 칸이 없다. R4 는 정하는 칸이 P1 뿐이지만 상태 작용(fillKeys)은 M1 도 채운다.', 'S8', 'methods.mjs ACTS R4', '', '원문확인', '저장소'),
  c('C21', 'D-190 은 이미 찬 칸에 같은 것을 하나 더 놓는 "더하기" 를 칸으로 세지 않고 선례에 맡긴다.', 'S13', '결정 4', '', '원문확인', '저장소'),
  c('C22', 'ADR-0061 은 지금 칸 정의로는 입면 액션이 모두 실을 먼저 요구해 입면부터 시작하는 설계가 아직 안 된다고 적고 #120 에 넘겼다.', 'S13', '결과', '', '원문확인', '저장소'),
  c('C23', 'ADR-0053 D-149 는 사람이 직접 거는 액션을 막지 않고 알리며, 그때의 상태·건 자리·건 액션을 남긴다고 정한다.', 'S10', '결정 3', '', '원문확인', '저장소'),
  c('C24', 'ADR-0054 는 거르기를 통과·미정·실패 세 값으로 두고 미정은 표시를 달고 남기며, 요구 그래프의 어긋남은 알림 + 점수로 둔다.', 'S11', '결정 1·2', '', '원문확인', '저장소'),
  c('C25', 'ADR-0059 D-168 은 KPI 다이어그램에서 값을 끌어 바꾸는 것을 막고 바라는 값을 요구로 거는 손잡이를 준다.', 'S12', '결정 3', '', '원문확인', '저장소'),
  c('C26', 'ADR-0062 D-192 는 어긋남이 생기면 엔진이 알리고 고칠 방법 두세 개를 함께 보이며, 고르는 것은 사람이고 "이대로 두기" 도 늘 고를 수 있다고 정한다.', 'S9', '결정 2', '', '원문확인', '저장소'),
  c('C27', '피셔 하우스는 한 변 25.5 ft 의 침실동과 28.5 × 23.5 ft 의 거실동이 45° 로 만나고, 거실동은 두 층 높이다.', 'S14', 'log.mjs FISHER, #106 주장 C1~C5', '', '2차자료', ''),
  c('C28', `액션 24개의 짝 276개를 칸에서 계산하면 열어 준다 ${N['열어 준다']}, 겨룬다 ${N['겨룬다']}, 흔든다 ${N['흔든다']}, 상관없다 ${N['상관없다']} 짝이다(한 짝이 둘 이상에 들 수 있음).`, 'S15', `${RJ} table.count`, '', '원문확인', 'node rel.mjs'),
  c('C29', `문맥 상태 ${C.contexts}개에서 두 순서로 펼친 교환 시험은 같은 끝 ${N.same}, 같은 끝이지만 후보가 빠짐 ${N.candDrop}, 한쪽 순서만 됨 ${N.oneWay}, 끝이 다름 ${N.differ}, 고치기 ${N.edits}, 시험 못 함 ${N.untested} 짝이다.`, 'S15', `${RJ} commute.count`, '', '원문확인', 'node --test'),
  c('C30', `칸에서 상관없다로 본 짝 가운데 시험한 ${K.indepTested} 짝은 ${K.indepSame} 짝이 같은 끝에 닿았고, 하나(A9–R4)는 #116 표의 R4 칸 누락 때문에 후보가 빠졌다.`, 'S15', `${RJ} check.indepNotSame`, '', '원문확인', 'node --test'),
  c('C31', `끝이 다른 ${N.differ} 짝은 모두 칸에서 흔든다로 계산된 짝이고, 고치기를 뺀 흔든다 짝 ${N.shakeNE} 가운데 ${N.shakeNESeen} 짝에서 완료된 칸이 실제로 다시 비었다.`, 'S15', `${RJ} check.differAllShake, commute.rows[].reopen`, '', '원문확인', 'node --test'),
  c('C32', `칸에서 관계가 있다고 본 짝 가운데 ${N.depSame} 짝은 둘 다 걸 수 있는 자리에서는 순서를 바꿔도 같은 끝에 닿았다. 관계는 액션 종류보다 걸린 대상 수준에서 갈린다.`, 'S15', `${RJ} check.depButSame`, '', '원문확인', 'node rel.mjs'),
  c('C33', `손으로 본 14 짝 가운데 ${N.handBad} 짝이 계산과 어긋났다(A3–A8, A5–A7, A3–A9, A4–R8, R10–R11, A6–A7, A6–A8).`, 'S15', `${RJ} hand`, '', '원문확인', 'node --test'),
  c('C34', `필요한 칸 ${R.needs.length}개 가운데 순서 버릇으로 본 것은 ${N.habit}개(A7 의 S1·P1, A8·A10·R5 의 P1)다.`, 'S15', `${RJ} needs`, '', '원문확인', 'node --test'),
  c('C35', `피셔 하우스를 평면부터(11 줄)·매스부터(14 줄)·입면부터(14 줄) 펼치면 셋 다 같은 끝 상태에 닿는다. #116 칸으로 추천 밖은 0·1·3 줄, 요구로 바꾸면 0·1·1 줄이다.`, 'S15', `${RJ} orders`, '', '원문확인', 'node --test'),
  c('C36', '입면부터 순서에서 요구1(줄 2)은 줄 8, 요구2(줄 4)는 줄 10 에서 풀리고, 줄 13 에서 창 W1 에 알림이 하나 생긴다.', 'S15', `${RJ} orders.입면부터.v1`, '', '원문확인', 'node --test'),
  c('C37', '필요로 하는 액션이 있는 칸 가운데 정하는 액션이 둘 이상인 칸은 M1(3), P1(3), P3(2)이다.', 'S15', `${RJ} alternatives`, '', '원문확인', 'node rel.mjs'),
  c('C38', '매스부터·입면부터의 순서와 계단·창의 자리는 피셔 하우스의 설계 역사가 아니라 이 시험을 위해 둔 것이다.', 'S16', '', '', '추정', ''),
  c('C39', '필요한 칸을 진짜와 순서 버릇으로 가른 판정(표 5)은 작성자의 판단이다.', 'S16', '', '', '추정', ''),
  c('C40', '손 판정 14 짝(표 3)은 작성자가 건축의 뜻으로 본 것이고, 다른 사람이 보면 달라질 수 있다.', 'S16', '', '', '추정', ''),
  c('C41', '입면부터 순서에서 창 W1 을 면 높이 가득(두 층 높이) 그린 것은 충돌을 보이려고 둔 가정이다.', 'S16', '', '', '추정', ''),
  c('C42', '우리 이름 넷을 바깥 이름(인과 고리·위협·병렬 독립·흐름/출력/반의존)에 맞춘 것은 우리 해석이다.', 'S16', '', '', '추정', ''),
];
const grade = (g) => claims.filter((x) => x.grade === g).length;
const G = `원문확인 ${grade('원문확인')} / 2차자료 ${grade('2차자료')} / 추정 ${grade('추정')}`;

// ---------- 본문 ----------
const data = {
  id: 'R-2026-12-25-action-relations',
  title: '순서 없는 액션 관계 v0: 열어 준다·겨룬다·흔든다·상관없다, 피셔 하우스를 평면·매스·입면부터 세 번',
  date: '2026-12-25', dept: 'research', issue: 120,
  summary: [
    `액션 24개의 짝 276개를 칸에서 계산: 열어 준다 ${N['열어 준다']} · 겨룬다 ${N['겨룬다']} · 흔든다 ${N['흔든다']} · 상관없다 ${N['상관없다']}. 넷은 계획의 인과 고리·위협, 그래프 변환의 병렬 독립, 번스타인 조건에 이미 이름이 있다.`,
    `교환 시험(실제로 순서를 바꿔 펼침): 상관없다 ${K.indepSame}/${K.indepTested} 가 같은 끝, 끝이 다른 ${N.differ} 짝은 모두 흔든다. 손 판정 14 짝 중 ${N.handBad} 짝이 어긋나 "다듬는다"·"되돌린다" 와 기하 맞물림을 더 볼 것으로 남겼다.`,
    `피셔 하우스를 평면·매스·입면부터 펼치면 셋 다 같은 집에 닿는다. 입면부터는 #116 칸으로는 창 둘이 추천 밖이고, 창의 실(P1)을 순서 버릇으로 보고 "이 창 뒤에는 실" 요구로 걸면 풀린다(줄 2→8, 4→10).`,
    '앞뒤가 어긋나면(두 층 높이 창 뒤를 두 층으로 나눔) 먼저 건 줄은 그대로 두고 알림과 고칠 방법 셋 + "이대로 두기" 를 보인다.',
    `주장 ${claims.length}개: ${G}. 결정 요청 셋((가) 필요한 칸을 진짜/요구 둘로 나누고 요구에 자리표를 두는 것이 가장 중요).`,
  ],
  abstract: `#116 은 액션마다 "필요한 칸" 과 "정하는 칸" 을 적어 단계 이름 없이 다음 후보를 추렸다. 그런데 입면 액션은 모두 실을 먼저 요구해, 단계 이름을 없애도 순서가 필요한 칸에 남아 있었다. 이 보고서는 단계 대신 액션끼리의 관계를 칸에서 계산할 수 있는지 본다. 액션 24개의 짝 276개에 회의에서 낸 네 관계(열어 준다·겨룬다·흔든다·상관없다)를 칸의 교집합으로 계산했고, 같은 짝을 실제로 두 순서로 펼쳐 끝 상태를 견주는 교환 시험을 코드로 돌렸다. 네 이름은 부분 순서 계획의 인과 고리와 위협, 그래프 변환의 병렬·순차 독립, 병렬 처리의 번스타인 조건에 이미 있는 개념과 맞는다. 칸에서 상관없다고 본 짝은 하나를 빼고 모두 같은 끝에 닿았고, 끝이 달라진 짝은 모두 흔든다로 계산된 짝이었다. 다음으로 피셔 하우스를 평면부터·매스부터·입면부터 세 번 펼쳤다. 입면 액션의 "실" 은 진짜 필요가 아니라 순서 버릇이었고, 창을 덩어리 면에 그리며 "이 창 뒤에는 실이 와야 한다" 는 요구를 걸면 입면부터도 같은 집에 닿는다. 요구는 실이 덩어리를 받는 줄에서 풀린다. 마지막으로 먼저 그린 두 층 높이 창과 나중에 나눈 층이 부딪히는 예에서, 먼저 건 줄을 몰래 바꾸지 않고 알림과 고칠 방법 셋을 보이는 꼴을 그렸다. 건물 하나와 가정한 순서 둘의 시험이다.`,
  questions: [
    '액션끼리의 관계를 "필요한 칸 / 정하는 칸" 에서 계산할 수 있나. 열어 준다·겨룬다·흔든다·상관없다 넷으로 모자라면 무엇이 더 있나.',
    '아직 없는 대상을 "요구" 로 걸어 두면(매스 면에 창을 먼저 그리면 "이 창 뒤에는 실이 와야 한다") 입면부터 시작할 수 있나. 요구는 이미 있는 req·평가 층(ADR-0054)·요구 걸기(ADR-0059 D-168)로 적히나.',
    '먼저 정한 것과 나중에 정한 것이 맞지 않으면 무엇을 남기고 무엇을 보여 주나.',
  ],
  sections: [
    { title: '왜 액션 사이의 관계를 보나', body: [
      '#116 은 단계 이름 대신 칸으로 다음 후보를 추렸지만, 순서는 필요한 칸 안에 남아 있었다. #116 의 액션 표에서 입면 칸을 정하는 A8·R1·R3·R5 는 모두 "질서마다 실"(P1)을 필요한 칸으로 둔다 [C19]. 그래서 평면(A11)이나 매스(A9)부터는 시작되지만 입면부터는 시작되지 않는다. ADR-0061 도 이것을 감수할 점으로 적고 이 카드에 넘겼다 [C22].',
      '단계가 사라지면 남는 것은 **액션 사이의 관계**, 곧 "이 액션을 저 액션보다 먼저 걸어야 하나, 바꿔 걸어도 되나" 다. 이 보고서는 그것을 사람이 정하지 않고 칸에서 계산할 수 있는지 본다. 칸과 액션은 #116 의 것(칸 13, 액션 24)을 고치지 않고 그대로 가져왔다 [C20].',
    ] },
    { title: '질문 1: 칸에서 계산한 네 관계와 그 이름', body: [
      '네 관계는 모두 칸의 교집합으로 계산되고, 바깥에 이미 이름이 있다. 부분 순서 계획(POP)은 "A 가 만든 명제 Q 를 B 가 필요로 한다" 를 **인과 고리**로 적는다 [C1]. 우리 말로 바꾸면 "A 가 B 를 열어 준다" 이고, A 의 정하는 칸과 B 의 필요한 칸이 겹치면 생긴다. 같은 계획법은 고리 사이에 끼어들어 Q 를 무너뜨릴 수 있는 액션을 **위협**이라 부른다 [C2]. 우리의 "흔든다" 다. 병렬 처리에서는 두 활동의 읽기·쓰기 집합이 서로 겹치지 않으면 어느 순서로 돌려도 결과가 같다(번스타인 조건) [C13]. 겹침의 세 꼴(쓰고 읽기, 쓰고 쓰기, 읽고 쓰기)이 각각 열어 준다·겨룬다·흔든다에, 셋이 모두 빈 것이 "상관없다" 에 맞는다 [C42].',
      { table: tNames },
      '그래프 변환 쪽 이름은 "상관없다" 가 무엇을 보장하는지 알려 준다. 같은 그래프에 건 두 규칙 적용이 서로의 왼쪽을 지우지 않으면 **병렬 독립**이고 [C8], 병렬 독립인 두 적용은 어느 순서로 걸어도 같은 그래프에 닿는다(처치–로서 정리) [C10]. 트레이스 이론은 이렇게 바꿔 걸어도 되는 줄들을 하나의 동치류로 본다 [C17, C18]. 우리 말로 바꾸면 액션 기록의 원본은 한 줄의 순서가 아니라 "상관없는 줄끼리는 바꿔 써도 같은 기록" 인 부분 순서다.',
      `액션 24개의 짝 276개를 계산하면 열어 준다 ${N['열어 준다']}, 겨룬다 ${N['겨룬다']}, 흔든다 ${N['흔든다']}, 상관없다 ${N['상관없다']} 짝이다 [C28]. 열어 주는 관계는 몇 개의 칸에 몰린다. 그림 1 에서 P1(질서마다 실)은 정하는 액션 셋(A3·A11·R4)과 필요로 하는 액션 열셋을 잇는다 [F1]. 겨루는 관계는 정하는 액션이 둘 이상인 칸(파란 칸)에서 생기고, 실 크기 다듬기(P2)를 다섯 액션이 정해 가장 많이 겨룬다.`,
      { figure: 'F1' },
      `흔든다는 칸 표만으로는 보이지 않아 두 규칙을 더했다. 하나는 고치기다. #116 에서 R6(축 옮기기)과 R12(직접 고침)는 정하는 칸이 없지만 [C20], 각각 Q1 과 P1 을 바꾸므로 그 칸을 읽는 액션을 흔든다. 다른 하나는 새 대상이다. 실을 하나 더 놓으면 "실마다 높이"·"실마다 개구부" 칸이 새로 열려 비므로, 이미 모든 실에 창을 낸 액션의 일이 다시 열린다. #117 의 "다시 검사할 목록" 이 이것이다.`,
      { h3: '교환 시험: 실제로 순서를 바꿔 펼쳐 보기' },
      `계산이 맞는지 보려고 같은 짝을 실제로 두 순서로 펼쳤다. 피셔 하우스 기록과 선례 다섯을 펼친 상태 ${C.contexts}개를 문맥으로 두고, 짝마다 둘 다 걸 수 있는 모든 자리에서 A → B 와 B → A 의 끝 상태를 견주었다(rel.test.mjs). 칸에서 상관없다로 본 짝은 시험한 ${K.indepTested} 짝 가운데 ${K.indepSame} 짝이 같은 끝에 닿았다 [C30]. 남은 하나(A9 덩어리–R4 칸 라벨)는 관계가 틀린 것이 아니라 #116 표에서 R4 의 정하는 칸에 M1 이 빠진 것이었다 [C20]. 시험이 표의 빈틈을 찾은 셈이다.`,
      { figure: 'F2' },
      `반대쪽도 맞았다. 순서를 바꾸면 끝이 달라진 ${N.differ} 짝은 모두 칸에서 흔든다로 계산된 짝이었고, 고치기를 뺀 흔든다 짝 ${N.shakeNE} 가운데 ${N.shakeNESeen} 짝에서 이미 찬 칸이 실제로 다시 비었다 [C31]. 예를 들어 뒤랑 축 창(R5)을 건 뒤 실(A3)을 하나 더 놓으면 새 실에는 창이 없고, 거꾸로 하면 두 실 모두 창이 있다 [F2]. 한쪽 순서만 되는 ${N.oneWay} 짝은 모두 겨루는 짝이었다. 먼저 건 쪽이 칸을 정하면 뒤의 액션은 걸 대상이 없다 [C29].`,
      { table: tCommute },
      `한 가지는 계산보다 실제가 너그러웠다. 칸에서 관계가 있다고 본 짝 가운데 ${N.depSame} 짝은 둘 다 걸 수 있는 자리에서는 순서를 바꿔도 같은 끝이었다 [C32]. 예를 들어 실(A3)은 계단(A7)을 열어 주지만, 이미 실이 하나 있으면 실을 하나 더 놓는 일과 계단을 놓는 일은 바꿔도 된다. 그래프 변환이 독립을 규칙이 아니라 규칙이 걸린 자리를 두고 정의하는 것과 같은 까닭이다 [C11]. 우리 말로 바꾸면 관계표는 액션 종류의 표이고, 실제 판정은 기록의 줄(어느 대상에 걸렸나) 수준에서 해야 한다.`,
      { h3: '손 판정과 어긋나는 짝, 그리고 더 필요한 이름' },
      `건축의 뜻으로 손으로 본 14 짝 가운데 ${N.handBad} 짝이 계산과 어긋났다 [C33, C40]. 어긋남은 세 갈래다(표 3). 첫째, 필요한 칸이 순서 버릇이면 "열어 준다" 가 지나치다. 창(A8)은 실이 아니라 면만 있으면 그릴 수 있다. 둘째, 같은 칸을 정해도 다투지 않는 짝이 있다. 매스부터 설계에서 실(A3)은 먼저 놓인 덩어리(A9)를 받아 다듬을 뿐이고, 쪼개기와 합치기(R10·R11)는 서로의 역이다. 셋째, 칸이 달라도 같은 벽에서 만나는 짝이 있다. 두 층 높이로 그린 창(A8) 뒤의 실을 나중에 두 층으로 나누면(A6) 바닥이 창을 가로지른다(그림 5).`,
      { table: tHand },
      `그래서 넷에 둘을 더해 볼 것을 제안한다. **다듬는다**, 곧 뒤의 액션이 앞의 액션이 정한 칸을 같은 값으로 받아 더 자세히 정하는 것(A9 → A3, R8 → A4)과 **되돌린다**, 곧 뒤의 액션이 앞의 일을 거꾸로 하는 것(R10 ↔ R11)이다. 계산으로는 둘 다 "겨룬다" 로 나오지만 사람에게 보일 알림은 다르다. 또 같은 필요한 칸을 여는 액션이 둘 이상인 칸(M1·P1·P3)이 있어 [C37], 열어 주는 관계는 "이것 아니면 저것" 의 고르기다. POP 가 열린 조건을 이미 있는 액션으로도 새 액션으로도 채우는 것과 같다 [C3]. 세 번째 갈래(기하의 맞물림)는 새 관계가 아니라 칸이 거칠어서 놓친 흔든다로 보고, 칸을 "벽면" 수준으로 나눌지는 다음 일로 남긴다.`,
    ] },
    { title: '피셔 하우스를 세 번: 평면부터, 매스부터, 입면부터', body: [
      '세 순서 모두 같은 집에 닿는다. 평면부터는 #106 의 기록 순서 그대로다(격자 → 실 → 둘째 격자 → 실 → 교차·현관 → 레벨 → 높이 → 계단 → 창, 11 줄). 매스부터는 덩어리 둘을 놓고 올린 뒤 질서와 실을 맞춰 넣는다. 입면부터는 덩어리 면에 창부터 그린다. 뒤의 두 순서는 이 시험을 위해 둔 가정이다 [C38]. 끝 상태를 대상 이름을 뺀 칸 상태로 견주면 셋이 같다 [C35].',
      { figure: 'F3' },
      '막히는 곳은 순서마다 다르다. #116 의 칸 그대로면 평면부터는 한 줄도 추천 밖이 아니고, 매스부터는 둘째 덩어리 하나가 "이미 찬 칸에 하나 더" 라서 추천 밖이다. 이 더하기는 D-190 이 선례에 맡긴 경우다 [C21]. 입면부터는 창 둘이 "실이 없다" 로 추천 밖이다(그림 4 의 × 줄). 어느 경우도 막지는 않는다. 사람이 거는 액션은 알리고 남길 뿐이다 [C23].',
      { figure: 'F4' },
      { table: tOrders },
      '매스부터 순서에서 겨루는 관계가 실제로 드러났다. 덩어리를 올린 R8 이 겹침(M2)을 먼저 정하자, 같은 칸을 정하는 A4(겹친 실을 교차로 올리고 현관으로)는 걸 대상이 없어졌다. 대신 앞문 내기(A10)가 현관을 정해 같은 집에 닿았다. 겨룸은 "먼저 정한 쪽이 이기고, 뒤의 일은 남은 칸만 다른 액션이 채운다" 는 꼴로 나타났다.',
    ] },
    { title: '질문 2: 요구로 걸어 두면 입면부터 시작할 수 있나', body: [
      '입면 액션의 "실" 은 대부분 진짜 필요가 아니라 순서 버릇이다. 필요한 칸 25개를 하나씩 보아, 그 대상이 없으면 결과를 적을 수 없는 것을 **진짜**, 다른 칸(대개 덩어리 면)만 있으면 적을 수 있고 빠진 대상은 나중에 채울 수 있는 것을 **순서 버릇**으로 갈랐다 [C34, C39]. 버릇은 다섯이다. 입면 넷 가운데 창(A8)과 뒤랑 축 창(R5)의 실은 버릇이고, 두 면 채광(R1)과 팔라디오 방(R3)의 실은 진짜다. 앞의 둘은 면에 구멍을 내는 일이고, 뒤의 둘은 실 크기를 다듬는 일이 결과에 들어 있기 때문이다.',
      { table: tNeeds },
      '버릇인 칸을 요구로 바꾸면 입면부터도 추천 안에서 돈다. 덩어리 면에 창 W1 을 그리면서 "창 W1 뒤에는 실이 와야 한다" 는 **요구**를 건다. 그러면 창 둘이 후보에 들고 추천 밖은 더하기 하나만 남는다 [C35]. 요구1 은 줄 2 에 걸려 줄 8 에서, 요구2 는 줄 4 에 걸려 줄 10 에서 풀린다. 두 줄 모두 질서 칸에 실을 놓으면서 그 자리의 덩어리를 받는 줄이고, 덩어리의 창이 실의 창이 된다 [C36]. POP 가 아직 받쳐지지 않은 필요를 의제에 올려 두었다가 나중에 액션을 더해 채우는 것과 같은 꼴이다 [C3, C5]. 결정을 더하는 순서와 집이 서는 순서가 달라도 된다.',
      '요구는 거의 이미 있는 칸으로 적힌다(표 6). 요구를 거는 일은 액션 기록의 줄이고 [C23], 바라는 것을 요구로 거는 손잡이는 D-168 에 있다 [C25]. 풀리기 전의 값은 평가 층의 "미정" 이고, 미정은 걸러지지 않고 표시를 단 채 남는다 [C24]. 새로 필요한 것은 하나다. 지금의 요구 걸기는 KPI 값만 받는데, 이 요구는 아직 없는 대상(창 뒤의 실)을 가리킨다. 그 대상을 가리킬 **자리표**와, 자리표가 언제 실제 대상으로 묶이나(덩어리가 실을 받을 때)를 정해야 한다. 결정 요청 (가)다.',
      { table: tReq },
    ] },
    { title: '질문 3: 먼저 정한 것과 나중에 정한 것이 맞지 않으면', body: [
      '먼저 건 줄은 그대로 두고, 알림 하나와 고칠 방법 셋, 그리고 "이대로 두기" 를 보인다. 이것은 #117 회의가 용도 바꾸기에 정한 꼴(D-192)을 액션 순서의 어긋남에 그대로 쓴 것이다 [C26]. 예는 입면부터 순서에서 나왔다. 줄 2 에서 아직 레벨이 없을 때 침실동 면에 면 높이 가득 창 W1 을 그렸고 [C41], 줄 13 에서 침실동을 L1 에서 두 층으로 나누자 바닥이 창을 가로질렀다(그림 5 (b)). 칸 수준에서는 같은 집이지만 기하에서는 어긋난 것이다 [C36].',
      { figure: 'F5' },
      { table: tFix },
      '고칠 방법을 만드는 규칙은 관계표에서 나온다. 이 어긋남은 "A6 이 A8 을 흔든다" 이고, POP 가 위협을 풀 때 위협하는 액션을 앞이나 뒤로 보내거나(promotion·demotion) 결과의 조건을 바꾸는 것처럼 [C4], 고칠 방법도 흔든 쪽을 고치거나(나), 흔들린 쪽을 고치거나(가), 흔들린 쪽의 대상을 바꾸는(다) 세 갈래로 나온다. 우리 말로 바꾸면 고칠 방법 셋은 매번 손으로 짓지 않고 관계의 두 끝에서 기계적으로 뽑을 수 있다. 어느 것을 고를지는 사람이다.',
    ] },
  ],
  conclusion: [
    `**관계는 칸에서 계산되고, 이름은 이미 있다.** 열어 준다·겨룬다·흔든다·상관없다는 인과 고리·출력 의존·위협·병렬 독립에 맞고, 교환 시험에서 상관없다 ${K.indepSame}/${K.indepTested} 가 같은 끝, 끝이 다른 짝은 모두 흔든다였다. 그래서 우리에게는 액션 기록을 한 줄의 순서가 아니라 부분 순서로 읽을 수 있다는 뜻이다. 다만 판정은 액션 종류가 아니라 기록의 줄(걸린 대상) 수준에서 해야 하고, 다듬는다·되돌린다 두 이름이 더 필요해 보인다.`,
    '**입면부터는 요구로 시작할 수 있다.** 입면 액션의 실은 순서 버릇이고, 덩어리 면에 창을 그리며 "이 창 뒤에는 실" 요구를 걸면 같은 집에 닿는다. 그래서 우리에게는 필요한 칸을 "진짜" 와 "요구로 걸 수 있는 것" 두 칸으로 나누고, 아직 없는 대상을 가리키는 자리표 하나만 더하면 된다는 뜻이다.',
    '**어긋남은 알리고 고칠 방법을 관계에서 뽑는다.** 먼저 건 줄은 몰래 바꾸지 않는다. 흔든 쪽·흔들린 쪽·대상 바꾸기 세 갈래와 "이대로 두기" 를 보인다. 그래서 우리에게는 #117 의 알림 꼴을 액션 순서 전체로 넓힐 수 있다는 뜻이다. 남은 일은 기하 수준의 맞물림(같은 벽의 창과 바닥)을 칸 표가 보게 하는 것과, 다른 건물·실제 설계 과정 기록으로 같은 시험을 하는 것이다.',
  ],
  method: `바깥 사례는 웰드(1994)의 최소 결정 계획 입문, 쇨트너·플럼프(2024)의 이중 푸시아웃 형식화, 코라디니·헤켈(2014), 빙엄 등(1967)의 입출력 집합 보고서, 야니츠키 등(2017)의 트레이스 논문을 WebFetch 로 열어 절·쪽을 확인했다. 맥알리스터·로젠블릿(1991) SNLP 는 MIT DSpace 기록의 초록만 열었다. 번스타인 조건은 강의 노트(2차자료)로 확인했다. 시험은 rel.mjs 한 파일이다. #116 의 칸 목록과 액션 24개(필요한 칸·정하는 칸·상태 작용)를 import 해 고치지 않고 쓰고, 짝마다 칸의 교집합으로 네 관계를 계산했다(고치기 둘에는 고치는 칸, 새 대상을 만드는 액션에는 다시 열리는 칸을 더함). 교환 시험은 피셔 하우스 기록과 #116 선례 다섯을 펼친 상태 ${C.contexts}개를 문맥으로 두고, 둘 다 걸 수 있는 모든 자리에서 두 순서의 끝 상태(대상 이름을 뺀 칸 상태)를 견주었다. 피셔 하우스 세 순서는 #116 상태에 덩어리 목록·덩어리 면의 창·요구를 더해 펼쳤고, #116 칸 그대로(v0)와 순서 버릇인 칸을 요구로 바꾼 것(v1) 둘로 돌렸다. 손 판정과 진짜/버릇 판정은 작성자가 했다. node gen.mjs 가 data.json 과 results.json 을, rel.test.mjs(node --test)가 수치를 지킨다. 평면도는 #106 log.mjs 의 replay 로 그렸다.`,
  sources, claims,
  figures: [figNet(), figTimeline(), figPlans(), figMatrix(), figConflict()],
  limitations: [
    '건물 하나(피셔 하우스)다. 세 순서 가운데 매스부터·입면부터는 실제 설계 과정이 아니라 가정한 순서이고, 계단·창의 자리도 가정이다 [C38].',
    '관계는 #116 의 칸 13개와 줄인 상태 모형(기하 없음)에서 계산했다. 같은 벽에서 만나는 창과 바닥처럼 칸이 거칠어 놓치는 관계가 있다(A6–A8, A6–A7) [C33].',
    `고치기 둘(R6, R12)은 #116 상태 모형에서 빈 작용이라 교환 시험이 뜻이 없다(${N.edits} 짝). 둘 다 걸 수 있는 자리가 문맥에 없어 시험하지 못한 짝이 ${N.untested} 있다.`,
    '손 판정 14 짝과 진짜/버릇 판정 25 개는 작성자 한 사람의 판단이다 [C39, C40].',
    'SNLP 원문은 AAAI 페이지가 가져오기 한도에 걸리고 MIT PDF 는 내려받기에 실패해 초록만 확인했다. 번스타인(1966) 원문과 위키백과 문서는 열지 못해 강의 노트로 대신했다. 웰드(1994)와 빙엄 등(1967)의 쪽수는 추출 글에서 읽어 어긋날 수 있다.',
    '3D 뷰어 도판(선택)은 시간 안에 넣지 못했다. 세 순서의 끝이 칸 수준에서 같은 집이라, 뷰어 셋을 나란히 두어도 끝 모습은 같고 차이는 줄 막대에서만 보인다.',
  ],
  next: [
    '다듬는다·되돌린다를 관계표에 넣고, 관계를 액션 종류가 아니라 기록의 줄(걸린 대상) 수준에서 계산하기.',
    '요구의 자리표와 묶임(덩어리 → 실)을 다른 요구(계단이 잇는 레벨, 문 안쪽 실)에도 써 보기.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('figures', data.figures.length, 'claims', claims.length, G);
