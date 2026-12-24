#!/usr/bin/env node
// #116 보고서 생성: methods.mjs 를 돌려 표와 도판을 만들고 data.json 과 results.json 을 쓴다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, SLOTS, ACT, ACTS, PRECEDENTS, FISHER_ORDERS, STAGES, PROMOTE, TOP } from './methods.mjs';
import { FISHER, replay } from '../2026-12-21-axis-order-forms/log.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
const ORD = Object.keys(FISHER_ORDERS);
const W = Object.fromEntries(ORD.map((k) => [k, R.orders[k]]));
const H = (w, m) => w.rows.filter((r) => r.hit[m]).length;
const avg = (w, m) => (w.rows.reduce((s, r) => s + r.size[m], 0) / w.rows.length).toFixed(1);
const r2 = (x) => Math.round(x * 100) / 100;
const M = ['tag', 'slot', 'prec', 'combo'];
const MKO = { tag: '① 꼬리표', slot: '② 빈칸 읽기', prec: '③ 선례 읽기', combo: '②+③' };
const mark = (b) => (b ? '○' : '×');

// ---------- 도판 도구 ----------
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const line = (points, role = 'axis', o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const text = (at, t, size, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points, role, ...o });
const rect = (x, y, w, h, role, o = {}) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, o);
const circle = (at, r, role) => ({ kind: 'circle', at, r, role });

// ---------- F1 세 방식 개념도 ----------
function figConcept() {
  const S = [];
  // 왼쪽: 지금 상태(칸 판)
  S.push(rect(0.3, 1, 6.4, 10.5, 'note'));
  S.push(text([3.5, 10.8], '지금 상태', null));
  const cells = [['Q1', 1], ['M1', 1], ['P1', 1], ['P3', 0], ['S1', 0], ['S2', 0], ['C1', 0], ['E1', 0]];
  cells.forEach(([id, f], i) => { const x = 0.9 + (i % 2) * 2.9, y = 8.6 - Math.floor(i / 2) * 1.9; S.push(rect(x, y, 2.4, 1.3, f ? 'zone' : 'ghost')); S.push(text([x + 1.2, y + 0.65], id, 's')); });
  S.push(text([3.5, 1.6], '채움 3 · 빈칸 5', 's'));
  // 오른쪽: 세 방식
  const box = (y, title, l1, l2) => { S.push(rect(9, y, 14.6, 3.2, 'mass')); S.push(text([9.4, y + 2.45], title, null, { anchor: 'start' })); S.push(text([9.4, y + 1.45], l1, 's', { anchor: 'start' })); S.push(text([9.4, y + 0.55], l2, 's', { anchor: 'start' })); };
  box(8.4, '① 꼬리표', '사람이 적은 단계 = 매스', '→ 단계에 매스가 든 액션');
  box(4.7, '② 빈칸 읽기', '필요한 칸이 찼고 정할 칸이 빔', '→ A2 A3 A5 R9 …');
  box(1, '③ 선례 읽기', '닮은 상태의 선례가 다음에 쓴 것', '→ 점수 순 위 3개');
  for (const y of [10, 6.3, 2.6]) S.push(arrow([[6.9, 6.25], [8.8, y]], 'note'));
  return { id: 'F1', view: 'diagram', width: 24, height: 12, shapes: S,
    caption: '세 방식이 같은 상태에서 다음 후보를 내는 법. 왼쪽은 피셔 하우스를 둘째 줄까지 펼친 상태를 칸 판으로 줄인 것이다(파랑 = 채워진 칸, 옅은 선 = 아직 빈 칸). ① 꼬리표는 사람이 적은 단계 이름으로 액션의 단계 목록을 거른다. ② 빈칸 읽기는 액션마다 적은 "필요한 칸" 이 모두 찼고 "정하는 칸" 가운데 빈 것이 있는 액션만 남긴다. ③ 선례 읽기는 다른 건물의 기록에서 지금과 칸 모양이 가장 닮은 자리를 찾아 그다음에 쓴 액션에 점수를 준다. 칸 이름은 표 1 [C27, C28, C31].' };
}

// ---------- F2 피셔 하우스 펼침(평면) ----------
function figFisher() {
  const w = W[ORD[0]].rows;
  const OX = 2.2, OY = 1.6; const T = ([x, y]) => [x + OX, y + OY];
  const world = (g, s, t) => [g.o[0] + g.u[0] * s + g.n[0] * t, g.o[1] + g.u[1] * s + g.n[1] * t];
  const axes = (g, role = 'axis') => { const out = []; const v0 = Math.min(...g.vs) - 1, v1 = Math.max(...g.vs) + 1, u0 = Math.min(...g.us) - 1, u1 = Math.max(...g.us) + 1;
    for (const s of g.us) out.push(line([world(g, s, v0), world(g, s, v1)].map(T), role)); for (const t of g.vs) out.push(line([world(g, u0, t), world(g, u1, t)].map(T), role)); return out; };
  const upto = (ids) => replay(FISHER.filter((s) => ids.includes(s.id)));
  const sp = (st, id) => st.spaces[id].polys[0].map(T);
  const hits = (ns) => ns.map((n) => { const r = w[n - 1]; return `${r.n} ${r.act} ${M.map((m) => mark(r.hit[m])).join('')}`; }).join(' · ');
  const P = [];
  { const st = upto(['F1', 'F2']); const S = [...axes(st.grids.G1)]; S.push(poly(sp(st, 'S1'), 'zone', { label: 'S1' })); S.push(text(T([-1.3, 7.77 + 0.9]), 'G1', 's'));
    P.push({ title: `줄 1~2: ${hits([1, 2])}`, width: 15, height: 21, shapes: S }); }
  { const st = upto(['F1', 'F2', 'F3', 'F4']); const S = [...axes(st.grids.G1, 'ghost'), ...axes(st.grids.G2)]; S.push(poly(sp(st, 'S1'), 'mass', { label: 'S1' })); S.push(poly(sp(st, 'S2'), 'zone', { label: 'S2' }));
    S.push(text(T(world(st.grids.G2, st.grids.G2.us[1] + 1.4, -0.2)), 'G2', 's')); P.push({ title: `줄 3~4: ${hits([3, 4])}`, width: 15, height: 21, shapes: S }); }
  { const st = upto(['F1', 'F2', 'F3', 'F4', 'F5']); const S = [poly(sp(st, 'S1'), 'mass', { label: 'S1' }), poly(sp(st, 'S2'), 'mass', { label: 'S2', labelAt: T([5.2, 12.5]) })];
    S.push(poly(st.spaces['S2∩S1'].polys[0].map(T), 'accent')); S.push(text(T([4.6, 5.6]), '현관', 's')); P.push({ title: `줄 5: ${hits([5])}`, width: 15, height: 21, shapes: S }); }
  { const st = upto(['F1', 'F2', 'F3', 'F4', 'F5']); const s1 = sp(st, 'S1'), s2 = sp(st, 'S2'); const S = [poly(s1, 'mass', { label: 'S1', labelAt: T([2.2, 2.2]) }), poly(s2, 'mass', { label: 'S2', labelAt: T([5.2, 15]) })];
    S.push(rect(...T([5.2, 0.6]), 2.0, 3.6, 'zone')); S.push(text(T([6.2, 4.9]), '계단', 's'));
    S.push(line([s1[0], s1[1]], 'accent')); S.push(line([s2[1], s2[2]], 'accent')); S.push(line([s2[2], s2[3]], 'accent'));
    P.push({ title: `줄 6~11: ${hits([6, 7, 8, 9, 10, 11])}`, width: 15, height: 21, shapes: S }); }
  return { id: 'F2', view: 'plan', units: 'm', wide: true, flow: true, panels: P,
    caption: '피셔 하우스를 기록 순서(#106 F1~F7 + 계단·창)대로 펼치며, 줄마다 실제로 쓴 액션이 세 방식의 후보에 들었는지(○ 들었음, × 빠짐; 순서는 ① 꼬리표, ② 빈칸, ③ 선례 위 3, ②+③ 위 3)를 칸 제목에 적었다. (a) 격자 G1 과 침실동 S1. (b) G1 에 기대어 45° 돌린 G2 와 거실동 S2. (c) 겹친 칸을 현관으로. (d) 레벨·걸치기(평면에 안 보임), 침실동 계단, 두 동의 창(파란 굵은 선). 두 동의 변 길이와 45° 는 국가등록문서를 읽은 #106 의 기록이고, 계단·창의 자리는 추정이다. 원본 도면을 옮기지 않고 #106 의 기록을 다시 펼쳐 그렸다 [C20~C23, C29, C37].' };
}

// ---------- F3 세 순서 × 네 방식의 맞힘 ----------
function figHits() {
  const P = ORD.map((k) => {
    const w = W[k], S = [], X = { tag: 4.4, slot: 6.2, prec: 8, combo: 9.9 }, top = 13.4;
    S.push(text([X.tag, top], '①', 's')); S.push(text([X.slot, top], '②', 's')); S.push(text([X.prec, top], '③', 's')); S.push(text([X.combo, top], '②③', 's'));
    w.rows.forEach((r, i) => { const y = top - 1.2 - i * 1.1; S.push(text([0.2, y], `${r.n} ${r.act}`, 's', { anchor: 'start' }));
      for (const m of M) S.push(r.hit[m] ? circle([X[m], y], 0.36, 'zone') : text([X[m], y], '×', 's')); });
    S.push(line([[0, 0.4], [11, 0.4]], 'note'));
    return { title: `${k}: ${M.map((m) => H(w, m)).join(' · ')} / 11`, width: 11, height: 14, shapes: S };
  });
  return { id: 'F3', view: 'diagram', panels: P, wide: true,
    caption: `같은 피셔 하우스를 세 순서로 펼쳤을 때 줄마다 실제로 쓴 액션이 후보에 들었나(파란 원 = 들었음, × = 빠짐). 열은 ① 꼬리표, ② 빈칸 읽기, ③ 선례 읽기(위 ${TOP}), ②+③(빈칸으로 추리고 선례로 순서, 위 ${TOP}). (a) 기록 순서에서는 꼬리표도 11 줄 모두 맞힌다. 사람이 다음 일 직전에 꼬리표를 옮겨 준다는 너그러운 가정 덕이다. (b) 단면을 먼저 하면 꼬리표가 "단면" 에서 되돌아가지 못해 격자·실·둘째 격자·교차를 놓친다. (c) 실마다 창까지 끝내고 넘어가면 꼬리표가 "개구부" 에 묶여 넷만 맞힌다. 빈칸 읽기는 세 순서 모두 11/11 이다 [C29~C31].` };
}

// ---------- F4 칸 판: 단계 = 채워진 칸의 모습 ----------
function figBoard() {
  const w = W[ORD[0]], rows = SLOTS.filter((s) => s.kind === '칸');
  const states = [...w.rows.map((r) => ({ open: new Set(r.open), before: r })), { end: w.end }];
  const S = [], x0 = 7.4, dx = 1.0, top = 12.2;
  w.rows.forEach((r, j) => S.push(text([x0 + j * dx + 0.45, top + 0.9], r.act, 's')));
  S.push(text([x0 + 11 * dx + 0.45, top + 0.9], '끝', 's'));
  rows.forEach((s, i) => {
    const y = top - 0.6 - i * 0.85;
    S.push(text([0.2, y + 0.3], `${s.id} ${s.ko.replace(/\(.*\)/, '')}`, 's', { anchor: 'start' }));
    for (let j = 0; j <= 11; j++) {
      // 줄 j+1 을 걸기 직전 상태(j = 11 은 끝 상태)
      const keysAll = j < 11 ? null : w.end.slots;
      let opened = [], filled = [];
      if (j < 11) { const r = w.rows[j]; const open = r.open.filter((k) => k.split('@')[0] === s.id); const fl = r.before.filter((k) => k === s.id);
        filled = fl; opened = open; if (fl.length && open.length) { opened = open; filled = fl; } }
      else { for (const [k, v] of Object.entries(keysAll)) if (k.split('@')[0] === s.id) (v ? filled : opened).push(k); }
      const x = x0 + j * dx;
      if (filled.length && !opened.length) S.push(rect(x + 0.1, y, 0.7, 0.62, 'zone'));
      else if (filled.length && opened.length) S.push(rect(x + 0.1, y, 0.7, 0.62, 'mass'));
      else if (opened.length) S.push(rect(x + 0.1, y, 0.7, 0.62, 'ghost'));
    }
  });
  const yb = top - 0.6 - rows.length * 0.85 - 0.2;
  S.push(text([0.2, yb + 0.3], '① 꼬리표', 's', { anchor: 'start' }));
  w.rows.forEach((r, j) => S.push(text([x0 + j * dx + 0.45, yb + 0.3], r.tag.slice(0, 1), 's')));
  return { id: 'F4', view: 'diagram', width: 19.4, height: 13.6, wide: true, shapes: S,
    caption: '피셔 하우스(기록 순서)의 칸 판. 열은 줄 1~11 을 걸기 직전의 상태와 끝 상태, 행은 정해지는 칸 13개다. 파랑 = 채워짐, 회색 = 대상 일부만 채워짐(실 둘 가운데 하나만 높이가 정해짐 등), 옅은 선 = 열렸지만 빔, 빈 자리 = 아직 열리지 않음(실이 없으면 "실마다 높이" 칸도 없다). 맨 아래 줄은 ① 꼬리표 방식의 단계 이름(질·매·단·개)이다. 단계를 이름 하나로 적으면 줄 3~5 가 모두 "매스" 지만, 칸 판에서는 실 칸·높이 칸·창 칸이 차례로 열리며 모습이 바뀐다. 끝에 빈 채 남은 셋(P2·P4·E2)은 모두 선택 칸이다 [C27, C36].' };
}

// ---------- F5 단면 먼저(단면) ----------
function figSection() {
  const OX = 3.2, OY = 5.4, T = ([x, y]) => [x + OX, y + OY];
  const LV = { B: -4.27, L0: 0, L1: 2.9, R: 6.4 };
  const lv = (S, role = 'axis') => { for (const [k, z] of Object.entries(LV)) { S.push(line([T([-1, z]), T([19, z])], role)); S.push(text(T([-2.2, z]), k, 's')); } };
  const s1 = [[0, 0], [7.77, 0], [7.77, 6.4], [0, 6.4]], s2 = [[9.2, 0], [17.89, 0], [17.89, 6.4], [9.2, 6.4]];
  const base = [[-0.3, -4.27], [18.2, -4.27], [18.2, 0], [-0.3, 0]];
  const a = []; lv(a); a.push(poly(base.map(T), 'ghost'));
  const b = []; lv(b, 'ghost'); b.push(poly(s1.map(T), 'zone', { label: 'S1', labelAt: T([2, 4.6]) })); b.push(line([T([0, 2.9]), T([7.77, 2.9])], 'cut')); b.push(rect(...T([5.4, 0]), 1.6, 6.4, 'mass')); b.push(text(T([6.2, 7.4]), '계단', 's'));
  const c = []; lv(c, 'ghost'); c.push(poly(s1.map(T), 'mass', { label: 'S1', labelAt: T([2, 4.6]) })); c.push(line([T([0, 2.9]), T([7.77, 2.9])], 'cut')); c.push(poly(s2.map(T), 'zone', { label: 'S2', labelAt: T([13.5, 3.2]) }));
  const w = W[ORD[1]].rows;
  const t = (ns) => ns.map((n) => `${n} ${w[n - 1].act} ${mark(w[n - 1].hit.tag)}${mark(w[n - 1].hit.slot)}`).join(' · ');
  return { id: 'F5', view: 'section', units: 'm', flow: true, wide: true, panels: [
    { title: `레벨 먼저: ${t([1])}`, width: 22, height: 13, shapes: a },
    { title: `침실동·계단: ${t([2, 3, 4, 5])}`, width: 22, height: 13, shapes: b },
    { title: `거실동: ${t([6, 7, 8, 9])}`, width: 22, height: 13, shapes: c }],
    caption: '같은 피셔 하우스를 단면부터 설계했다고 두고 펼친 도식 단면(두 동을 나란히 펼쳤다. 실제로는 45° 로 만난다). 칸 제목의 기호는 ① 꼬리표와 ② 빈칸 읽기의 맞힘이다. (a) 레벨 B·L0·L1·R 을 먼저 놓는다. 꼬리표는 이때 "단면" 이 된다. (b) 그다음 격자와 침실동을 놓으면 꼬리표는 앞 단계로 돌아갈 수 없어 격자(A1)와 실(A3)을 놓친다. 빈칸 읽기는 "격자가 비었다", "격자 칸에 실이 없다" 를 읽어 둘 다 후보에 둔다. (c) 거실동도 같다. 레벨 값은 #106 의 기록(F6), 거실동 18 ft 천장과 돌 기단은 국가등록문서를 읽은 #106 의 기록이며, 기단 높이와 계단 자리는 추정이다 [C22, C30, C37].' };
}

// ---------- F6 추천 밖 사용의 기록과 올리기 ----------
function figOff() {
  const rec = R.offRecords.find((o) => o.act === 'A7');
  const S = [];
  const box = (x, title, lines, role = 'mass') => { S.push(rect(x, 0.6, 7.2, 10.6, role)); S.push(text([x + 3.6, 10.3], title, null)); lines.forEach((l, i) => l && S.push(text([x + 0.35, 8.9 - i * 1.15], l, 's', { anchor: 'start' }))); };
  box(0.2, '(1) 그때 상태', ['채움: P1 P2 P3 M1', '빔: S1 레벨', '엔진 후보 8개', `(${rec.engineCands.slice(0, 4).join(' ')} …)`, '', '사람이 건 것:', 'A7 계단 놓기'], 'note');
  box(8.4, '(2) 남기는 메모', [`줄 ${rec.line} · ${rec.act}`, '건 자리: 홀 옆', '빈 필요 칸: S1', `서명: ${rec.signature}`, '막지 않음(D-149)', '줄은 기록에 그대로'], 'zone');
  box(16.6, '(3) 쌓이면 묻기', [`같은 서명 ${PROMOTE.min}회 이상`, `+ 건물 ${PROMOTE.projects}개 이상`, '→ 엔진이 묻는다', '사람이 정하는 것:', '규칙인가 한 번인가', '무엇을 고치나·범위'], 'mass');
  S.push(arrow([[7.5, 5.9], [8.3, 5.9]], 'accent')); S.push(arrow([[15.7, 5.9], [16.5, 5.9]], 'accent'));
  return { id: 'F6', view: 'diagram', width: 24, height: 12, shapes: S,
    caption: `추천 밖 사용을 남기는 꼴. 예는 퀸 앤 주택 선례를 빈칸 읽기로 펼쳤을 때 나온 줄이다. 플레밍의 문법은 홀 둘레에 방을 붙인 뒤 계단을 더하고, 2층으로 올리는 압출은 그 뒤에 한다 [C13, C14]. 우리 표 1 은 계단(A7)에 레벨(S1)을 필요한 칸으로 적었으므로, 레벨이 없을 때 계단을 건 이 줄은 엔진 후보 밖이다. (1) 그때 채워진 칸과 엔진 후보, (2) 줄 옆에 붙는 메모(줄 번호, 액션, 건 자리, 빈 필요 칸, 서명), (3) 같은 서명이 문턱(${PROMOTE.min}회, 건물 ${PROMOTE.projects}개)을 넘으면 엔진이 "A7 의 필요한 칸에서 S1 을 뺄까" 를 묻고 사람이 정한다. 이번 시험에서 문턱을 넘은 서명은 없다 [C16, C35, C40].` };
}

// ---------- 표 ----------
const tNeed = {
  caption: '표 1. 액션의 필요한 칸과 정하는 칸(시험 판정, 스키마 아님). R1~R13 은 #81 표 1 의 액션 13행, A1~A11 은 #106 피셔·유대인 박물관 기록과 선례에서 뽑은 형식 문장이다. "단계(꼬리표)" 는 #94 의 값 그대로다. R6·R12 는 이미 찬 칸을 고치는 액션이라 정하는 칸이 없다(늘 열린 고치기 묶음) [C19, C28, C41]',
  head: ['액션', '출처', '단계(꼬리표)', '필요한 칸', '정하는 칸'],
  rows: R.table.map((a) => [`${a.id} ${a.name}`, a.src, a.stage, a.need.join(', ') || '없음', a.edit ? '(고침)' : a.fills.join(', ')]),
};
const tSlots = {
  caption: '표 2. 정해지는 칸 목록 v0. 입력 둘(사람이 준다)과 칸 13(액션이 정한다, 필수 8 · 선택 5). "열리는 때" 가 있는 칸은 대상마다 하나씩 생긴다. 마지막 열은 표 1 에서 그 칸을 정하는 액션 [C27, C28]',
  head: ['칸', '이름', '어느 축에서', '필수', '열리는 때', '정하는 액션'],
  rows: SLOTS.map((s) => [s.id, s.ko, s.axis, s.kind === '입력' ? '입력' : s.need, s.per ?? '처음부터', (R.fillers[s.id] ?? []).join(' ') || '사람'])
};
const tCompare = {
  caption: `표 3. 피셔 하우스 세 순서에서 실제로 쓴 액션이 후보에 든 줄 수(11 줄 중)와 줄마다 후보 수의 평균. ③ 과 ②+③ 은 위 ${TOP}개만 후보로 본다 [C29~C32]`,
  head: ['순서', '① 꼬리표', '② 빈칸', '③ 선례 위 3', '②+③ 위 3', '후보 수 평균 ① / ②'],
  rows: ORD.map((k) => [k, ...M.map((m) => `${H(W[k], m)}`), `${avg(W[k], 'tag')} / ${avg(W[k], 'slot')}`]),
};
const tSteps = {
  caption: '표 4. 기록 순서(가)의 줄마다 세 방식의 후보. ① 은 꼬리표 단계와 그 후보, ② 는 빈칸 읽기 후보(고치기 R6·R12 는 뺌), ③ 은 선례 점수 위 3 [C29, C33]',
  head: ['줄', '실제 액션', '① 단계 → 후보', '② 빈칸 후보', '③ 선례 위 3', '①②③'],
  rows: W[ORD[0]].rows.map((r) => [String(r.n), `${r.act} ${r.what}`, `${r.tag}: ${r.T.join(' ')}`, r.S.join(' '), r.P.join(' '), `${mark(r.hit.tag)}${mark(r.hit.slot)}${mark(r.hit.prec)}`]),
};
const tPrec = {
  caption: '표 5. 선례 기록 다섯과, 하나씩 빼고(자기 자신을 모르는 채로) 그 건물을 펼쳤을 때 맞힌 줄 수. 원문의 순서를 우리 액션으로 옮긴 것은 추정이다 [C9, C11~C14, C24, C34, C38]',
  head: ['선례', '액션 순서', '줄', '①', '②', '③', '②+③'],
  rows: R.loo.map((l) => { const p = PRECEDENTS.find((q) => q.id === l.id); return [`${p.id} ${p.name}`, p.seq.join(' '), String(l.n), ...M.map((m) => String(l.hit[m]))]; }),
};
const tOff = {
  caption: '표 6. 빈칸 읽기의 후보 밖에서 걸린 줄(선례 다섯과 피셔 세 순서를 펼친 모든 줄). 넷 가운데 셋은 이미 찬 칸에 같은 것을 하나 더 놓은 "더하기" 였다 [C35]',
  head: ['건물', '줄', '건 액션', '왜 밖인가', '서명'],
  rows: R.offRecords.map((o) => [o.project, String(o.line), `${o.act} ${o.name}`, o.why, o.signature]),
};
const tRecord = {
  caption: '표 7. 추천 밖 사용 메모의 칸(제안). 줄 자체는 액션 기록에 그대로 남고(D-115, D-149), 메모는 그 줄 옆에 붙는다. 엔진이 채우는 칸이 대부분이고, 사람에게 묻는 칸은 마지막 하나다 [C15, C16, C25]',
  head: ['칸', '뜻', '누가 채우나', '예(퀸 앤 줄 5)'],
  rows: [
    ['줄', '액션 기록의 줄 번호', '엔진', '5'],
    ['건 액션', '액션 이름과 판', '엔진', 'A7 계단 놓기'],
    ['건 자리', '대상 ID(위상 단서)', '엔진', '홀 옆 방'],
    ['그때 상태', '채워진 칸 목록(칸@대상)', '엔진', 'M1 P1 P2 P3'],
    ['빈 필요 칸', '필요한 칸 가운데 빈 것. 없으면 "더하기" 또는 "다시 정함"', '엔진', 'S1'],
    ['엔진 후보', '그때 빈칸 읽기가 낸 후보', '엔진', 'A1 A4 A5 A8 …'],
    ['서명', '액션 + 빈 필요 칸. 쌓기의 열쇠', '엔진', 'A7|S1'],
    ['사람 메모', '왜 걸었나(선택). 비워도 된다', '사람', '(빈칸)'],
  ],
};

// ---------- 출처·주장 ----------
const REPO = 'https://github.com/lvnovrthts/archlang/blob/main/';
const sources = [
  { id: 'S1', title: 'R. E. Fikes, N. J. Nilsson, "STRIPS: A New Approach to the Application of Theorem Proving to Problem Solving", SRI AI Group Technical Note 43 (1970). 학술지판은 Artificial Intelligence 2 (1971) — 이번에 연 것은 기술 보고서 사본', url: 'https://www.cs.uky.edu/~sgware/reading/papers/fikes1972strips.pdf', kind: '논문' },
  { id: 'S2', title: 'A. Aamodt, E. Plaza (1994), "Case-Based Reasoning: Foundational Issues, Methodological Variations, and System Approaches", AI Communications 7(1): 39–59', url: 'https://www.cs.auckland.ac.nz/~ian/CBR/AICom.pdf', kind: '논문' },
  { id: 'S3', title: 'G. Stiny, W. J. Mitchell (1978), "The Palladian grammar", Environment and Planning B 5: 5–18 (이번 실행에서 접속 허가를 받지 못해 열지 못함. 저장소 보고서 R-2026-12-07 의 원문 확인을 옮김)', url: 'https://www.andrew.cmu.edu/user/ramesh/teaching/course/48-747/subFrames/readings/Stiny&MItchell-1978-EPB5_5-18.ThePalladianGrammar.pdf', kind: '논문' },
  { id: 'S4', title: '저장소 보고서 R-2026-12-07-stiny-shape-grammar (C20, C25)', url: REPO + 'research/reports/2026-12-07-stiny-shape-grammar/data.json', kind: '해설' },
  { id: 'S5', title: 'U. Flemming (1987), "More than the sum of parts: the grammar of Queen Anne houses", Environment and Planning B 14: 323–350 (CMU 공개 사본)', url: 'https://www.andrew.cmu.edu/user/ramesh/teaching/course/48-747/subFrames/readings/Flemming-1987-EPB14_323-350.MoreThanTheSumOfParts-theGrammarOfQueenAnneHouses.pdf', kind: '논문' },
  { id: 'S6', title: '회의록 2026-12-22 저녁 회의 (2절 #94 와 꼬리표)', url: REPO + 'meetings/2026-12-22-evening.md', kind: '원전' },
  { id: 'S7', title: 'ADR-0053 액션 객체의 문장 칸과 기록 칸, 사람이 거는 액션은 막지 않는다 (D-148, D-149)', url: REPO + 'docs/adr/ADR-0053-action-object-fields.md', kind: '원전' },
  { id: 'S8', title: 'ADR-0040 원본은 액션 기록 (D-115)', url: REPO + 'docs/adr/ADR-0040-source-is-action-log.md', kind: '원전' },
  { id: 'S9', title: '#94 액션 객체 v0 보고서(표 5, actions.mjs, results.json)', url: REPO + 'research/reports/2026-12-22-action-object-filter/data.json', kind: '해설' },
  { id: 'S10', title: '#106 축·질서와 형식 보고서(log.mjs FISHER·JEWISH, 주장 C1~C7 은 피셔 하우스 국가등록문서를 읽은 것)', url: REPO + 'research/reports/2026-12-21-axis-order-forms/data.json', kind: '해설' },
  { id: 'S11', title: '#98 매스 형식 보고서(덩어리 둘의 겹침 문장)', url: REPO + 'research/reports/2026-12-21-mass-forms/data.json', kind: '해설' },
  { id: 'S12', title: 'ops/progress.md research 절(#97 #98 #99 #100 #101 #90 #96 의 한 줄 요약)', url: REPO + 'ops/progress.md', kind: '원전' },
  { id: 'S13', title: 'ADR-0058 지식 모듈 (D-164 코어와 모듈의 경계)', url: REPO + 'docs/adr/ADR-0058-knowledge-modules.md', kind: '원전' },
  { id: 'S14', title: '이 보고서의 시험 계산 methods.mjs → results.json', url: REPO + 'research/reports/2026-12-24-next-form-methods/methods.mjs', kind: '해설' },
  { id: 'S15', title: '작성자의 판단과 추론(검증 필요)', kind: '해설' },
];
const w0 = W[ORD[0]], w1 = W[ORD[1]], w2 = W[ORD[2]];
const looSum = (m) => R.loo.reduce((s, l) => s + l.hit[m], 0), looN = R.loo.reduce((s, l) => s + l.n, 0);
const precMiss = w0.rows.filter((r) => !r.hit.prec).map((r) => `${r.n} ${r.act}`);
const C = (id, claim, source, locator, grade, quote = '', verifier = '') => ({ id, claim, source, locator, quote, grade, verifier });
const claims = [
  C('C1', 'STRIPS 는 연산자(operator) 기술을 세 부분으로 두고, 그 하나가 연산자를 걸 수 있는 조건을 적은 1차 논리식(전제)이다.', 'S1', 'p. 7', '원문확인', 'The descriptions used by STRIPS consist of three major components', 'WebFetch'),
  C('C2', 'STRIPS 의 연산자 기술은 걸면 더해지는 절의 목록(더하기 목록)과 지워지는 원자의 목록(지우기 목록)을 갖는다.', 'S1', 'p. 9', '원문확인', 'Each operator description contains a list of atoms, called the delete list', 'WebFetch'),
  C('C3', 'STRIPS 는 연산자가 이름 붙이지 않은 관계는 새 세계 모형에서도 그대로 참이라고 가정한다.', 'S1', 'p. 5', '원문확인', 'assume that the unnamed relations remain valid in the new world model', 'WebFetch'),
  C('C4', 'STRIPS 는 목표와 지금 모형의 차이를 연산자의 더하기 목록과 견주어 관련 있는 연산자를 찾는다.', 'S1', 'p. 13', '원문확인', 'a simple comparison of the clauses in the difference set with the add lists', 'WebFetch'),
  C('C5', 'STRIPS 보고서는 풀이를 하나의 가상 연산자로 자동 생성해 다음 문제에 쓰는 일을 앞으로의 과제로 제안한다(구현하지 않음).', 'S1', 'p. 31', '원문확인', 'STRIPS could automatically generate a fictitious operator to represent the solution', 'WebFetch'),
  C('C6', '아모트·플라사는 이전에 겪어 포착하고 학습한 상황을 지난 사례(case)라고 부른다.', 'S2', 'p. 3', '원문확인', 'A previously experienced situation, which has been captured and learned', 'WebFetch'),
  C('C7', '사례 기반 추론의 순환은 가장 닮은 사례를 찾고(retrieve), 다시 쓰고(reuse), 고치고(revise), 앞으로 쓸모 있을 부분을 남기는(retain) 네 단계다.', 'S2', 'p. 8, 그림 1 설명', '원문확인', 'RETAIN the parts of this experience likely to be useful for future problem solving', 'WebFetch'),
  C('C8', '같은 글은 고치기(revise) 단계에서 나온 실패도 따로 실패 사례로 남길 수 있다고 쓴다.', 'S2', 'p. 18', '원문확인', 'Failures, i.e. information from the Revise task, may also be extracted and retained', 'WebFetch'),
  C('C9', '팔라디오 문법은 단축 평면을 격자 정의, 외벽, 방 배치, 내벽 재정렬, 주 출입구, 외부 장식, 창과 문, 종료의 8단계로 이 순서대로 생성한다.', 'S4', 'R-2026-12-07 C20 (원문 S3 p.6)', '2차자료', '', '저장소 보고서'),
  C('C10', '팔라디오 문법에서 격자는 한 번 생성되면 이후의 모든 규칙 적용을 제약한다.', 'S4', 'R-2026-12-07 C25 (원문 S3 p.8)', '2차자료', '', '저장소 보고서'),
  C('C11', '플레밍의 퀸 앤 문법은 원점의 라벨(H 를 R 로 바꾸는 규칙 0 등)로 덧그리기를 막고 단계를 통제된 방식으로 넘어간다.', 'S5', 'p. 330', '원문확인', '', 'WebFetch'),
  C('C12', '같은 문법에서 원점에 라벨 T 가 있는 배치는 3차원으로 전개할 만큼 완성된 것으로 본다.', 'S5', 'p. 337', '원문확인', '', 'WebFetch'),
  C('C13', '퀸 앤 문법은 현관홀 둘레에 방을 배치하는 것으로 시작하고 주 계단은 뒤 단계에서 더한다.', 'S5', 'p. 330', '원문확인', 'adds the main stairs in a later step', 'WebFetch'),
  C('C14', '퀸 앤 문법에서 지붕 규칙 16·17 은 차례대로 적용해야 하고, 밑면 윤곽 규칙 27·28 은 아무 순서로 적용해도 된다.', 'S5', 'p. 344, p. 349', '원문확인', '', 'WebFetch'),
  C('C15', '12-22 회의에서 책임자는 꼬리표 개념이 아직 연구가 덜 되었고, 궁극적으로 지금 단계와 정해진 것으로 다음에 쓸 형식을 판단하게 만드는 것이라고 했다. 사람이 쓰는 것은 막지 않겠다고 했다.', 'S6', '2절', '원문확인', '그 꼬리표 개념 자체가 아직 연구가 덜 된 것 같아', ''),
  C('C16', 'ADR-0053 D-149 는 엔진의 거르기를 탐색이 후보를 만들 때만 쓰고, 사람이 직접 거는 액션은 막지 않고 알리며 그때의 상태·건 자리·건 액션을 남긴다고 정하고, 무엇을 어떤 꼴로 남길지는 #116 에 넘긴다.', 'S7', '결정 3', '원문확인', '', ''),
  C('C17', 'ADR-0053 은 메타데이터 넷(단계, 적용 유형, 대지, 요구)과 경계 규칙을 시험 표기로만 쓰고 방식은 #116 에서 견준다고 보류했다.', 'S7', '결정 2', '원문확인', '', ''),
  C('C18', '#94 의 거르기 시험에서 단계 층이 가장 많이 걸렀다(장면 셋에서 −2, −8, −9).', 'S9', '질문 2-1 절, 표 5', '원문확인', '', ''),
  C('C19', '#94 는 액션 13행에 적용 단계(질서·매스·평면·개구부·*)를 시험 판정으로 달았다.', 'S9', 'actions.mjs ACTIONS, 표 2', '원문확인', '', ''),
  C('C20', '피셔 하우스의 침실동은 25 ft 6 in 정사각이고 길에 대해 45° 로 앉았다.', 'S10', '#106 C1 (국가등록문서 Section 7, p. 5)', '2차자료', '', '#106'),
  C('C21', '피셔 하우스의 거실동은 28 ft 6 in × 23 ft 6 in 이고, 두 입방체는 45° 로 이어지며 거실동 남쪽 모서리가 침실동 북쪽 면에 닿는다.', 'S10', '#106 C2·C3 (국가등록문서 Section 7, p. 5)', '2차자료', '', '#106'),
  C('C22', '피셔 하우스의 거실동 천장은 18 ft 이고, 집은 한 층 높이의 돌 기단 위에 있다.', 'S10', '#106 C4·C5 (국가등록문서 Section 7, pp. 5–6)', '2차자료', '', '#106'),
  C('C23', '#106 은 피셔 하우스를 문장 9개로 적었고 F1~F7 은 적힘, FB1·FB2(실 돌리기, 두 격자 사이 각 기술자)는 막힘이다.', 'S10', 'log.mjs FISHER', '원문확인', '', ''),
  C('C24', '#106 은 유대인 박물관을 경로 → 띠 벽 → 레벨 → 둘째 격자 → 빈칸 줄 → 교차 → 걸치기 → 탑 → 정원 격자 순서의 문장 J1~J10 으로 적었다.', 'S10', 'log.mjs JEWISH', '원문확인', '', ''),
  C('C25', 'ADR-0040 D-115 는 원본을 액션 기록으로 정하고, 요소 목록과 어긋나면 액션 기록이 이긴다고 정한다.', 'S8', '결정 1', '원문확인', '', ''),
  C('C26', 'ADR-0058 D-164 는 이름과 꼴은 코어, 값과 묶음은 모듈이 갖는다고 정한다.', 'S13', '결정 2', '원문확인', '', ''),
  C('C27', `정해지는 칸 목록 v0 은 입력 2(대지, 요구 그래프)와 칸 13(필수 8, 선택 5)이고, 칸은 질서 2·매스 2·평면 4·단면 2·코어 1·입면 2 로 여섯 축에서 왔다. 실마다 높이·실마다 개구부·질서마다 실은 대상이 생길 때마다 하나씩 열린다.`, 'S14', 'methods.mjs SLOTS, 표 2', '원문확인', '', ''),
  C('C28', `액션 24개(R1~R13, A1~A11)에 필요한 칸과 정하는 칸을 적으면, 고치기 2개(R6, R12)를 빼고 모두 정하는 칸이 하나 이상이고, 입력 둘을 뺀 칸 13개는 모두 정하는 액션이 하나 이상 있다.`, 'S14', 'results.json table, fillers', '원문확인', '', ''),
  C('C29', `피셔 하우스 기록 순서(11 줄)에서 실제로 쓴 액션이 후보에 든 줄은 ① 꼬리표 ${H(w0, 'tag')}, ② 빈칸 ${H(w0, 'slot')}, ③ 선례 위 3 ${H(w0, 'prec')}, ②+③ 위 3 ${H(w0, 'combo')} 이다.`, 'S14', 'results.json orders["가. 기록 순서(#106)"]', '원문확인', '', ''),
  C('C30', `단면을 먼저 한 순서에서는 ① ${H(w1, 'tag')}, ② ${H(w1, 'slot')}, ③ ${H(w1, 'prec')}, ②+③ ${H(w1, 'combo')} 이고, 꼬리표는 격자·실·둘째 격자·실·교차(줄 2·3·6·7·9)를 놓쳤다.`, 'S14', 'results.json orders["나. 단면 먼저"]', '원문확인', '', ''),
  C('C31', `실마다 창까지 끝내는 순서에서는 ① ${H(w2, 'tag')}, ② ${H(w2, 'slot')}, ③ ${H(w2, 'prec')}, ②+③ ${H(w2, 'combo')} 이다.`, 'S14', 'results.json orders["다. 창 먼저(실마다 끝내기)"]', '원문확인', '', ''),
  C('C32', `줄마다 후보 수의 평균은 ① 꼬리표 ${avg(w0, 'tag')}·${avg(w1, 'tag')}·${avg(w2, 'tag')}, ② 빈칸 ${avg(w0, 'slot')}·${avg(w1, 'slot')}·${avg(w2, 'slot')} 개(세 순서)로 빈칸 읽기가 더 많이 남긴다.`, 'S14', 'results.json rows[].size', '원문확인', '', ''),
  C('C33', `기록 순서에서 선례 위 3 이 놓친 줄은 ${precMiss.join(', ')} 이다(둘째 격자, 레벨, 계단).`, 'S14', 'results.json rows[].hit.prec', '원문확인', '', ''),
  C('C34', `선례 다섯을 하나씩 빼고 펼친 ${looN} 줄에서 맞힌 줄은 ① ${looSum('tag')}, ② ${looSum('slot')}, ③ ${looSum('prec')}, ②+③ ${looSum('combo')} 이다.`, 'S14', 'results.json loo', '원문확인', '', ''),
  C('C35', `빈칸 읽기의 후보 밖에서 걸린 줄은 ${R.offRecords.length} 개이고, 셋은 이미 찬 칸에 같은 것을 하나 더 놓은 줄(R9 둘째 덧붙이기, A11 탑, A9 둘째 덩어리), 하나는 레벨 없이 계단을 놓은 퀸 앤 줄(A7|S1)이다. 같은 서명이 둘 이상 나온 것은 없다.`, 'S14', 'results.json offRecords, promote', '원문확인', '', ''),
  C('C36', '피셔 하우스를 끝까지 펼치면 필수 칸은 모두 차고, 빈 채 남는 칸은 실 크기 다듬기·전이 깊이·입면 질서의 선택 칸 셋이다.', 'S14', 'results.json orders[].end.open', '원문확인', '', ''),
  C('C37', '피셔 하우스 기록에 더한 계단·창 넷째 묶음의 순서와 자리는 국가등록문서 서술에서 나온 것이 아니라 시험을 위해 둔 것이다.', 'S15', '', '추정', '', ''),
  C('C38', '선례 다섯의 순서를 우리 액션으로 옮긴 것(예: 팔라디오의 방 배치 = R3, 퀸 앤의 방 붙이기 = R9, #98 의 덩어리 둘 = A9 두 번)은 이 카드의 판정이다.', 'S15', '', '추정', '', ''),
  C('C39', '꼬리표 방식의 시험은 사람이 다음 일 직전에 단계 꼬리표를 계획 순서대로 앞으로 옮겨 준다고 가정했다. 실제 사용에서는 이보다 늦게 옮길 수 있어 맞힘은 이 값보다 낮을 수 있다.', 'S15', '', '추정', '', ''),
  C('C40', '기록의 순서는 칸이 설계 과정에서 실제로 정해진 순서(칸의 설계 역사)가 아니다. 칸의 실제 설계 순서는 이번에 확인하지 않았다.', 'S15', '', '추정', '', ''),
  C('C41', '액션마다 필요한 칸과 정하는 칸의 판정(예: 계단은 레벨과 실이 있어야 한다)은 #99·#101·#100 의 개념을 이 카드가 줄여 적은 것이다.', 'S12', 'research 절 #99 #100 #101 줄', '추정', '', ''),
];

// ---------- 본문 ----------
const sections = [
  { title: '왜 다음 후보를 다시 보나', body: [
    `**다음 후보**, 곧 엔진이 "지금 이 설계에 걸 만한 액션" 으로 내미는 목록을 무엇으로 고를지가 이 카드의 질문이다. #94 는 액션마다 단계·유형·대지·요구 네 꼬리표를 달고 장면에 맞춰 걸렀는데, 단계 꼬리표 하나가 거르기의 대부분을 했다 [C18, C19]. 12-22 회의에서 책임자는 꼬리표 개념이 아직 덜 연구되었고, 궁극적으로는 "지금 이 정도 단계까지 왔고 이런 것들이 정해져 있으니 다음에 쓸 형식은 이런 것" 을 판단하는 것이라고 했다 [C15]. 그래서 ADR-0053 은 꼬리표를 시험 표기로만 남기고 방식을 이 카드에 넘겼다 [C17].`,
    `견주는 방식은 셋이다(그림 1). **꼬리표**는 사람이 적은 단계 이름으로 거른다. **빈칸 읽기**는 액션마다 "정해져 있어야 하는 칸(필요한 칸)" 과 "쓰면 정해지는 칸(정하는 칸)" 을 적고, 지금 채워진 칸을 읽어 후보를 추린다. **선례 읽기**는 비슷한 상태의 다른 건물 기록이 그다음에 쓴 액션으로 순서를 매긴다. 셋 다 회의에서 나온 이름이고 장단도 추정이었다 [C15].`,
    { figure: 'F1' },
    `바깥에도 같은 생각이 있다. 계획 문제의 고전인 STRIPS 는 연산자마다 전제(걸 수 있는 조건)와 더하기·지우기 목록을 적고, 이름 붙이지 않은 관계는 그대로라고 가정하며, 목표와의 차이를 더하기 목록과 견주어 쓸 연산자를 찾는다 [C1~C4]. 우리 말로 바꾸면, 필요한 칸은 STRIPS 의 전제이고, 정하는 칸은 더하기 목록이며, "빈칸을 채울 액션을 찾는다" 는 차이를 줄이는 연산자를 찾는 것이다. 선례 읽기는 사례 기반 추론에 가깝다. 아모트·플라사는 지난 사례를 찾아(retrieve) 다시 쓰고(reuse) 고치고(revise) 남기는(retain) 네 단계를 두었다 [C6, C7].`,
    `설계 문법은 단계를 다른 방식으로 다룬다. 팔라디오 문법은 8단계를 정해진 순서로 돌리고, 한 번 만든 격자가 뒤의 모든 규칙을 제약한다 [C9, C10]. 플레밍의 퀸 앤 문법은 단계 이름 대신 원점에 놓인 라벨(H, R, T)로 다음 단계로 넘어가고, T 가 있으면 "3차원으로 전개할 만큼 완성됐다" 고 본다 [C11, C12]. 우리 분류에서는 팔라디오가 꼬리표 쪽이고, 퀸 앤의 라벨은 "무엇이 정해졌나" 를 그림 위에 남긴다는 점에서 빈칸 읽기 쪽이다. 같은 퀸 앤 문법도 지붕 규칙은 차례가 정해져 있고 밑면 윤곽 규칙은 아무 순서나 된다고 쓴다 [C14]. 순서가 정해진 곳과 열린 곳이 한 문법 안에 섞여 있다.`,
  ] },
  { title: '질문 2: 정해져야 할 칸의 목록', body: [
    `**칸**은 설계에서 "정해졌다/아직 아니다" 를 물을 수 있는 자리다. 입력 둘(대지, 요구 그래프)은 사람이 주고, 나머지 13칸은 액션이 정한다(표 2). 여섯 축에서 뽑았다. 질서(#106)에서 주 질서와 둘째 질서, 매스(#98)에서 덩어리와 덩어리 사이 관계, 평면(#99)과 기능(#90 #96)에서 실·실 크기·진입 자리·전이 깊이, 단면(#101)에서 레벨과 실마다 높이, 코어(#100)에서 수직 동선, 입면(#97)에서 실마다 개구부와 입면 질서다 [C27, C41].`,
    { table: tSlots },
    `칸 가운데 셋은 대상마다 열린다. 격자가 하나 생기면 "그 격자의 실" 칸이, 실이 하나 생기면 "그 실의 높이" 와 "그 실의 개구부" 칸이 생긴다. 레벨이 둘 이상이어야 수직 동선 칸이 열린다. 이렇게 해야 피셔 하우스의 둘째 실(거실동)이 "실 칸은 이미 찼다" 로 지워지지 않는다. 둘째 격자 G2 가 "G2 의 실" 이라는 새 빈칸을 열기 때문이다(그림 4). 우리 말로 바꾸면, 정해진 것이 다음 빈칸을 연다. STRIPS 의 더하기 목록이 새 사실을 더해 다음 연산자의 전제를 참으로 만드는 것과 같은 구조다 [C2].`,
    `액션 24개에 필요한 칸과 정하는 칸을 적었다(표 1). #81 의 13행과, #106 의 피셔·유대인 박물관 기록과 선례에서 뽑은 형식 문장 11개다. 고치기 둘(축 옮기기 R6, 직접 고침 R12)은 이미 찬 칸을 다시 정하므로 정하는 칸이 없다. 이 둘은 빈칸 읽기의 후보 목록 밖에 늘 열린 "고치기 묶음" 으로 둔다. 나머지 22개는 모두 정하는 칸이 있고, 13칸 모두 정하는 액션이 하나 이상 있다 [C28].`,
    { table: tNeed },
  ] },
  { title: '질문 1: 한 건물에서 세 방식 견주기', body: [
    `시험 건물은 #106 이 기록한 피셔 하우스다. 침실동은 25 ft 6 in 정사각으로 길에 대해 45° 로 앉았고, 거실동은 28 ft 6 in × 23 ft 6 in 로 침실동 북쪽 면에 모서리가 닿는다 [C20, C21]. #106 의 적힌 문장 F1~F7 을 줄로 나누고, 계단과 창 넷째 묶음을 더해 11 줄로 만들었다 [C23, C37]. 줄마다 그 앞 상태에서 세 방식이 후보를 내고, 실제로 그 줄에서 쓴 액션이 후보에 들었는지 보았다(그림 2, 표 4). 선례는 피셔 하우스 밖의 다섯 기록(팔라디오, 퀸 앤, 유대인 박물관, #94 장면 A, #98 덩어리 둘)이고 위 3개만 후보로 셌다 [C38].`,
    { figure: 'F2' },
    `기록 순서에서는 꼬리표와 빈칸 읽기가 모두 11 줄을 맞혔다(표 3). 다만 꼬리표의 11 은 사람이 다음 일 직전에 꼬리표를 옮겨 준다는 너그러운 가정의 값이다 [C29, C39]. 차이는 후보 수에 있다. 빈칸 읽기는 줄마다 평균 ${avg(w0, 'slot')} 개를, 꼬리표는 ${avg(w0, 'tag')} 개를 남겼다 [C32]. 빈칸 읽기는 "걸 수 있는 것" 을 말하지 "걸 만한 것" 을 말하지 않는다. 레벨이 정해진 뒤에도 쪼개기·합치기·두 면 채광이 줄곧 후보로 남는다(표 4).`,
    { table: tSteps },
    `선례 읽기는 위 3개만 내고도 8 줄을 맞혔고, 놓친 셋은 둘째 격자(줄 3), 레벨(줄 6), 계단(줄 9)이다 [C29, C33]. 셋 모두 선례에 같은 모양의 자리가 없는 곳이다. 특히 둘째 격자를 45° 돌려 기대는 수는 이 집을 이 집으로 만드는 수인데, 선례가 닮은 상태에서 그 수를 쓴 적이 없으니 순서를 매길 근거도 없다. 우리 말로 바꾸면 선례는 "흔한 다음" 은 잘 맞히고 "이 건물만의 다음" 은 놓친다.`,
    { figure: 'F4' },
    `그림 4 는 같은 기록을 칸 판으로 본 것이다. 단계를 이름 하나로 적으면 줄 3~5 는 모두 "매스" 지만, 칸 판에서는 둘째 질서, 둘째 실, 덩어리 관계와 진입 자리가 차례로 차며 모습이 다르다. 책임자가 말한 "이 정도 단계까지 왔다" 를 이름이 아니라 이 모습으로 읽자는 것이 빈칸 방식의 제안이다. 끝까지 펼치면 필수 칸은 모두 차고, 빈 채 남는 셋은 모두 선택 칸이다 [C36].`,
    { table: tCompare },
  ] },
  { title: '순서를 바꾸면: 꼬리표는 어긋나고 빈칸은 버틴다', body: [
    `같은 집을 단면부터 설계했다고 두었다(그림 5). 레벨을 먼저 놓으면 꼬리표는 "단면" 이 되고, 계획 순서(질서 → 매스 → 평면 → 단면 → 개구부)에서 되돌아갈 수 없으니 그다음의 격자·실·둘째 격자·교차를 모두 놓친다. 맞힘은 ${H(w1, 'tag')}/11 로 떨어졌다. 빈칸 읽기는 "격자가 비었다", "격자 칸에 실이 없다" 를 읽어 11/11 을 지켰다 [C30].`,
    { figure: 'F5' },
    `실마다 창까지 끝내고 넘어가는 순서(침실동을 다 짓고 거실동으로)에서는 꼬리표가 둘째 줄 뒤에 곧바로 "개구부" 에 묶여 ${H(w2, 'tag')}/11 만 맞혔다. 빈칸 읽기는 이번에도 11/11 이고, 선례 읽기는 세 순서 모두 8/11, 빈칸으로 추리고 선례로 순서를 매긴 ②+③ 은 ${H(w1, 'combo')}/11 이었다 [C31]. 그림 3 이 세 순서를 나란히 보인다.`,
    { figure: 'F3' },
    `꼬리표가 어긋나는 까닭은 단계 이름이 설계의 순서를 미리 가정하기 때문이다. 팔라디오 문법이 8단계를 정해진 순서로 돌리듯, 꼬리표 방식은 "단계가 하나의 줄로 앞으로 간다" 를 전제한다 [C9]. 빈칸 읽기는 순서를 가정하지 않는다. STRIPS 가 이름 붙지 않은 관계는 그대로 둔다고 가정하듯, 액션이 건드리지 않은 칸은 그대로 두고 지금 무엇이 찼는지만 본다 [C3]. 다만 선례 다섯을 하나씩 빼고 펼친 ${looN} 줄에서는 빈칸 읽기도 ${looN - looSum('slot')} 줄을 놓쳤다 [C34]. 다음 절의 "추천 밖" 줄들이다.`,
    { table: tPrec },
  ] },
  { title: '질문 3: 추천 밖 사용은 무엇을 남기나', body: [
    `빈칸 읽기의 후보 밖에서 걸린 줄은 넷이었다(표 6). 셋은 이미 찬 칸에 같은 것을 하나 더 놓은 **더하기**였다. 퀸 앤의 둘째 방 덧붙이기, 유대인 박물관의 따로 선 탑, #98 의 둘째 덩어리다. 하나는 레벨 없이 계단을 놓은 퀸 앤 줄이다. 플레밍의 문법은 홀 둘레에 방을 붙이고 계단을 더한 뒤 그다음에 2층으로 올린다 [C13, C35]. 우리 표 1 이 계단의 필요한 칸에 레벨을 적은 것이 이 선례와 어긋났다.`,
    { table: tOff },
    `넷 모두 막을 까닭이 없는 줄이다. ADR-0053 은 사람이 거는 액션을 막지 않고 알리며 그때의 상태·건 자리·건 액션을 남기라고 했고, 원본은 액션 기록이다 [C16, C25]. 그래서 이 보고서는 줄은 기록에 그대로 두고 그 옆에 메모를 붙이자고 제안한다(표 7, 그림 6). 메모의 칸은 엔진이 거의 다 채운다. 줄 번호, 건 액션, 건 자리, 그때 채워진 칸, 빈 필요 칸, 엔진 후보, 그리고 **서명**, 곧 "액션 + 빈 필요 칸" 이다(예: A7|S1). 서명은 메모를 쌓는 열쇠다.`,
    { table: tRecord },
    { figure: 'F6' },
    `규칙으로 올리는 절차는 사례 기반 추론의 남기기(retain)와, 풀이를 가상 연산자로 만들어 다시 쓰자는 STRIPS 보고서의 제안에서 꼴을 빌렸다 [C5, C7, C8]. 같은 서명이 ${PROMOTE.min}번 이상, 건물 ${PROMOTE.projects}개 이상에서 나오면 엔진이 묻는다. 예를 들어 A7|S1 이 쌓이면 "계단의 필요한 칸에서 레벨을 빼고, 레벨이 정해질 때 다시 검사할까" 를 묻는다. 더하기 서명이 쌓이면 "이 액션은 같은 칸에 여러 번 쓴다" 를 적을지 묻는다. 사람이 정하는 것은 넷이다. 규칙인가 한 번의 선택인가, 무엇을 고치나(필요한 칸을 줄이나, 선례로만 남기나, 새 액션인가), 어디에 두나(코어인가 모듈인가, D-164), 이름이다 [C26]. 이번 시험에서는 같은 서명이 둘 이상 나온 것이 없어 문턱을 넘은 것은 없다 [C35]. 문턱 값은 추정이다.`,
  ] },
];

const conclusion = [
  `첫째, 다음 후보는 빈칸 읽기로 추리고 선례 읽기로 순서를 매기는 조합이 가장 버텼다. 같은 피셔 하우스를 세 순서로 펼쳐도 빈칸 읽기는 11/11 을 지켰고, 꼬리표는 11 → ${H(w1, 'tag')} → ${H(w2, 'tag')} 으로 떨어졌다 [C29~C31]. 그래서 우리에게는, 단계 꼬리표를 사람이 적는 칸으로 두지 말고 "채워진 칸의 모습" 에서 계산하자는 것이 결론이다. 유형·대지·요구는 입력이므로 #94 의 경계 규칙대로 거르기 조건으로 남겨도 된다.`,
  `둘째, 칸 목록 v0 은 여섯 축에서 13칸이고, 정해진 것이 다음 빈칸을 연다 [C27]. 그래서 액션 유형 정의에는 "필요한 칸" 과 "정하는 칸" 두 칸이 더 필요하다. STRIPS 의 전제와 더하기 목록에 해당한다 [C1, C2]. 빈칸 읽기의 약점도 드러났다. 후보가 많고(평균 ${avg(w0, 'slot')}), 같은 칸에 하나 더 놓는 "더하기" 를 보지 못한다 [C32, C35]. 순서는 선례가 매기고, 더하기는 결정 요청 (라)로 남긴다.`,
  `셋째, 추천 밖 사용은 막지 않고, 줄 옆에 엔진이 채우는 메모(그때 칸, 빈 필요 칸, 서명)를 붙인다. 같은 서명이 쌓이면 엔진이 묻고, 규칙인지·무엇을 고칠지·어디 둘지·이름은 사람이 정한다 [C16, C35]. 그래서 우리에게는 책임자가 말한 "새 관계를 찾는 행위" 가 기록에 남고 쌓이는 길이 생긴다. 남은 일은 건물 하나 너머의 시험이다. 다른 순서로 설계된 실제 건물(설계 과정이 남은 것)로 같은 비교를 하고, 선례 기록을 다섯보다 늘려야 한다.`,
];

const data = {
  id: 'R-2026-12-24-next-form-methods',
  title: '다음에 쓸 형식 고르기 v0: 꼬리표·빈칸 읽기·선례 읽기를 한 건물에서 견주기',
  date: '2026-12-24', dept: 'research', issue: 116,
  summary: [
    `정해지는 칸 v0 = 입력 2 + 칸 13(여섯 축). 액션 24개에 필요한 칸·정하는 칸을 적었다(고치기 2 는 정하는 칸 없음).`,
    `피셔 하우스 11 줄: 기록 순서에서 맞힘 ① 꼬리표 ${H(w0, 'tag')} · ② 빈칸 ${H(w0, 'slot')} · ③ 선례 위3 ${H(w0, 'prec')} · ②+③ ${H(w0, 'combo')}. 후보 수 평균 ① ${avg(w0, 'tag')} · ② ${avg(w0, 'slot')}.`,
    `순서를 바꾸면 꼬리표는 ${H(w1, 'tag')}(단면 먼저)·${H(w2, 'tag')}(창 먼저)로 떨어지고 빈칸은 11/11 을 지켰다. 선례는 둘째 격자·레벨·계단처럼 "이 건물만의 수" 를 놓친다.`,
    `추천 밖 줄 ${R.offRecords.length}(더하기 3, 레벨 없는 계단 1). 줄 옆 메모 = 그때 칸·빈 필요 칸·서명, 같은 서명 ${PROMOTE.min}회·건물 ${PROMOTE.projects}개면 엔진이 묻고 사람이 정한다.`,
    `주장 ${claims.length}개: 원문확인 ${claims.filter((c) => c.grade === '원문확인').length} / 2차자료 ${claims.filter((c) => c.grade === '2차자료').length} / 추정 ${claims.filter((c) => c.grade === '추정').length}. 결정 요청 넷((가) 빈칸으로 추리고 선례로 순서, 단계 꼬리표 없앰이 가장 중요).`,
  ],
  abstract: `이 보고서는 엔진이 "지금 이 설계에 걸 만한 다음 액션" 을 고르는 세 방식을 한 건물에서 견주었다. 사람이 단계 이름을 적어 거르는 꼬리표, 액션마다 필요한 칸과 정하는 칸을 적고 지금 채워진 칸을 읽는 빈칸 읽기, 다른 건물 기록에서 닮은 상태의 다음 액션을 세는 선례 읽기다. 칸 목록 v0 은 질서·매스·평면·단면·코어·입면 여섯 축에서 13칸이고, 정해진 것이 다음 빈칸을 연다. 피셔 하우스 기록을 11 줄로 펼치자 기록 순서에서는 꼬리표와 빈칸 읽기가 모두 11 줄을 맞혔지만, 같은 집을 단면부터 또는 실마다 끝내며 설계하면 꼬리표는 ${H(w1, 'tag')}·${H(w2, 'tag')} 줄로 떨어졌고 빈칸 읽기는 11 줄을 지켰다. 빈칸 읽기는 후보가 많고 같은 칸에 하나 더 놓는 수를 보지 못했으며, 선례 읽기는 위 3개로 8 줄을 맞혔으나 둘째 격자처럼 그 건물만의 수를 놓쳤다. 그래서 빈칸으로 추리고 선례로 순서를 매기며, 단계는 사람이 적지 않고 채워진 칸의 모습에서 계산하자고 제안한다. 추천 밖 사용은 막지 않고 줄 옆에 그때의 칸과 서명을 남겨, 같은 서명이 쌓이면 사람에게 규칙으로 올릴지 묻는다. 건물 하나와 선례 다섯의 시험이라 방식을 증명하지는 못한다 [C1, C7, C15, C29~C31, C35].`,
  questions: [
    '세 방식(꼬리표, 빈칸 읽기, 선례 읽기)을 같은 건물에서 견주면 다음 후보가 어떻게 달라지나.',
    '"정해져야 할 칸" 의 목록은 무엇인가. 평면·단면·입면·매스·코어·기능 축에서 뽑는다.',
    '엔진이 추천하지 않은 자리에서 사람이 액션을 쓰면 무엇을 남기고, 언제 규칙으로 올리자고 묻고, 무엇을 사람이 정하나.',
  ],
  sections, conclusion,
  method: `바깥 사례는 STRIPS 기술 보고서(1970)와 아모트·플라사(1994)를 WebFetch 로 열어 쪽을 확인했고, 플레밍(1987)의 퀸 앤 문법을 같은 방법으로 열었다. 스티니·미첼(1978) 팔라디오 문법은 이번 실행에서 접속 허가를 받지 못해 저장소 보고서 R-2026-12-07 의 원문 확인을 옮겼다(2차자료). 피셔 하우스의 사실은 국가등록문서를 읽은 #106 의 주장을 옮겼다(2차자료). 시험은 methods.mjs 한 파일이다. 칸 목록 v0(SLOTS)과 액션 24개의 필요한 칸·정하는 칸(ACTS)을 두고, 상태를 칸 판정에 필요한 만큼만 줄여(기하 없음) 피셔 하우스 기록을 세 순서로 펼치며 줄마다 세 방식과 조합의 후보를 낸다. 꼬리표는 #94 의 판정 함수를 그대로 쓰되 단계 꼬리표를 사람이 계획 순서대로 앞으로만 옮긴다고 가정했다. 선례 읽기는 선례 기록의 각 자리 앞 상태와 지금 상태의 채워진 칸 종류의 자카드 닮음으로 다음 액션에 점수를 주고(선례마다 가장 닮은 자리만), 위 ${TOP}개를 후보로 셌다. 선례마다 자신을 빼고 펼친 대조도 했다. 도판의 피셔 하우스 평면은 #106 log.mjs 의 replay 로 그렸다. node gen.mjs 가 data.json 을, methods.test.mjs 가 수치를 지킨다.`,
  sources, claims,
  figures: [figConcept(), figFisher(), figHits(), figBoard(), figSection(), figOff()],
  limitations: [
    '건물 하나(피셔 하우스)와 선례 다섯으로는 방식을 증명하지 못한다. 세 순서 가운데 둘은 실제 설계 과정이 아니라 가정한 순서다.',
    '피셔 하우스 기록의 순서는 #106 이 적은 순서이지 칸의 실제 설계 역사가 아니다. 넷째 묶음(계단·창)의 순서와 자리는 추정이다 [C37, C40].',
    '꼬리표 방식에 너그러운 가정(사람이 다음 일 직전에 꼬리표를 옮겨 줌)을 두었다. 덜 너그러우면 기록 순서에서도 꼬리표의 맞힘이 떨어진다 [C39].',
    '선례를 우리 액션으로 옮긴 것과, 액션마다 필요한 칸·정하는 칸 판정은 이 카드의 추정이다. 판정을 바꾸면 수가 바뀐다(예: 계단의 필요한 칸에서 레벨을 빼면 퀸 앤 줄이 후보에 든다) [C38, C41].',
    '상태는 칸 판정에 필요한 만큼만 줄였다. 기하(면적, 자리)를 보는 조건구는 이 시험에 넣지 않았다. #94 의 조건구 층은 빈칸 읽기 뒤에 그대로 붙는다고 본다.',
    '스티니·미첼(1978) 원문은 이번 실행에서 접속 허가를 받지 못해 열지 못했다(저장소 보고서의 원문 확인을 옮김). STRIPS 는 학술지판(1971)이 아니라 기술 보고서판을 열었다.',
    '추천 밖 메모를 올리는 문턱(3회, 건물 2개)은 근거 없는 시작값이다. 이번 시험에서는 문턱에 닿은 서명이 없어 절차를 끝까지 돌려 보지 못했다.',
  ],
  next: [
    '설계 과정 기록이 남은 실제 건물(스케치 순서가 공개된 사례)로 같은 비교를 하고, 선례 기록을 열 이상으로 늘리기.',
    '"더하기" 액션(같은 칸에 하나 더)의 빈칸 처리: 개수 칸을 둘지, 선례에만 맡길지(결정 요청 라).',
    '빈칸 읽기 뒤에 #94 의 조건구 층과 #95 평가 층을 붙였을 때 후보 수가 얼마나 주나.',
  ],
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
const ser = JSON.parse(JSON.stringify(R, (k, v) => (v instanceof Set ? [...v] : v)));
writeFileSync(join(DIR, 'results.json'), JSON.stringify(ser, null, 1) + '\n');
console.log('data.json', data.figures.length, 'figures', claims.length, 'claims', data.summary);
