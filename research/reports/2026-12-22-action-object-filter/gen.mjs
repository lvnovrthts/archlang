#!/usr/bin/env node
// #94 보고서 생성: actions.mjs 계산 → results.json + data.json(본문·표·도판). 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, ACTIONS, FIELDS, NON_ACTIONS } from './actions.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, null, 1) + '\n');
const SC = Object.fromEntries(R.scenes.map((s) => [s.id, s]));
const B = 3.6;
const r2 = (x) => Math.round(x * 100) / 100;
const rect = (x, y, w, h, role, extra = {}) => ({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((p) => p.map(r2)), role, ...extra });
const txt = (x, y, text, role = 'note', anchor = 'middle', size = 's') => ({ kind: 'text', at: [r2(x), r2(y)], text, size, anchor, role });

// 실(칸 합집합) 그리기: 칸 채움 + 실 경계선(다른 실·바깥과 닿는 칸 변)
function rooms(list, { ox = 0, oy = 0, zone = [], ids = true, sub = {} } = {}) {
  const S = [], own = new Map();
  for (const r of list) for (const c of r.cells) own.set(`${c[0]},${c[1]}`, r.id);
  for (const r of list) {
    const xs = r.cells.map((c) => c[0]), ys = r.cells.map((c) => c[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const role = zone.includes(r.id) ? 'zone' : 'space';
    if ((x1 - x0 + 1) * (y1 - y0 + 1) === r.cells.length) S.push(rect(ox + x0 * B, oy + y0 * B, (x1 - x0 + 1) * B, (y1 - y0 + 1) * B, role));
    else for (const [i, j] of r.cells) S.push(rect(ox + i * B, oy + j * B, B, B, role));
  }
  for (const r of list) for (const [i, j] of r.cells) {
    const segs = [[[0, 1], [[i, j + 1], [i + 1, j + 1]]], [[0, -1], [[i, j], [i + 1, j]]], [[1, 0], [[i + 1, j], [i + 1, j + 1]]], [[-1, 0], [[i, j], [i, j + 1]]]];
    for (const [v, seg] of segs) {
      const o = own.get(`${i + v[0]},${j + v[1]}`);
      if (o === r.id) continue;
      if (o && (v[0] < 0 || v[1] < 0)) continue; // 두 실 사이 변은 한 번만
      S.push({ kind: 'polyline', points: seg.map(([x, y]) => [r2(ox + x * B), r2(oy + y * B)]), role: 'cut' });
    }
  }
  if (ids) for (const r of list) {
    const cx = r.cells.reduce((s, c) => s + c[0] + 0.5, 0) / r.cells.length, cy = r.cells.reduce((s, c) => s + c[1] + 0.5, 0) / r.cells.length;
    S.push(txt(ox + cx * B, oy + cy * B + 0.2, r.id, 'note'));
    const extra = sub[r.id] ?? (r.labels?.length ? r.labels.join('·') : null);
    if (extra) S.push(txt(ox + cx * B, oy + cy * B - 0.7, extra, 'accent'));
  }
  return S;
}

// ---------- 도판 ----------
const F = [];
// F1 액션 객체와 두 층 거르기
{
  const S = [];
  const box = (x, y, w, h, t, role = 'mass', lines = []) => { S.push(rect(x, y, w, h, role)); S.push(txt(x + w / 2, y + h - 0.6, t, 'note')); lines.forEach((l, i) => S.push(txt(x + w / 2, y + h - 1.3 - i * 0.62, l, 'note'))); };
  box(0, 5.2, 6.4, 5.4, '유형 칸 (정의에 한 번)', 'mass', ['이름 · 꼴 · 인자 서명', '전제 · 펼침 · 결과 칸 꼴 · 판', '탐색 상한']);
  box(0.4, 5.5, 5.6, 1.9, '메타데이터', 'zone', ['단계 · 유형 · 대지 · 요구']);
  box(0, 0, 6.4, 4.6, '인스턴스 칸 (기록 한 줄)', 'mass', ['조건구 · 작용구 · 결과구', '범위 · 반복·예산 · 시드', '건 주체 · 부모 줄', '기록 번호 · 결과 칸(엔진)']);
  box(9.0, 6.2, 4.0, 2.6, '1층: 후보가 되나', 'zone', ['장면의 입력', '(단계·유형·대지·요구)']);
  box(9.0, 1.0, 4.0, 2.6, '2층: 무엇에 거나', 'space', ['장면의 상태', '(실·라벨·기술자)']);
  box(15.4, 3.6, 3.6, 2.6, '걸 수 있는 액션', 'mass', ['대상 n 개씩']);
  S.push({ kind: 'arrow', points: [[6.4, 6.45], [9.0, 7.5]], text: '메타데이터', textAt: [7.7, 7.55], role: 'accent' });
  S.push({ kind: 'arrow', points: [[6.4, 3.0], [9.0, 2.3]], text: '조건구 + 전제', textAt: [7.7, 3.25], role: 'note' });
  S.push({ kind: 'arrow', points: [[11.0, 6.2], [11.0, 3.6]], text: '남은 것만', textAt: [12.3, 4.9], role: 'accent' });
  S.push({ kind: 'arrow', points: [[13.0, 2.3], [15.4, 4.2]], role: 'note' });
  S.push({ kind: 'arrow', points: [[17.2, 6.2], [17.2, 9.0]], text: '탐색(범위 밖)', textAt: [17.2, 9.5], role: 'ghost' });
  F.push({ id: 'F1', view: 'diagram', width: 19.4, height: 11.0, shapes: S, caption: '액션 객체 v0 의 뼈대와 두 층 거르기(이 보고서의 제안 그림). 왼쪽 위는 동사나 복합 액션의 정의에 한 번 적는 유형 칸이고, 그 안의 파란 칸 넷이 메타데이터다. 왼쪽 아래는 기록 한 줄마다 적는 인스턴스 칸으로, #81 의 조건구·작용구·결과구가 여기에 든다. 메타데이터는 장면의 입력만 보고 "후보가 되나" 를 가르고, 조건구와 동사 전제는 장면의 상태를 보고 "무엇에 거나" 를 가른다. 남은 액션 가운데 무엇을 고를지는 탐색과 평가 층의 몫이다 [C1, C9, C10, C11, C27, C34].' });
}
// F2 칸 채움 행렬
{
  const cols = ['pre', 'body', 'stage', 'fit', 'site', 'req', 'when', 'do', 'then', 'repeat', 'scope', 'seed'];
  const KO = Object.fromEntries(FIELDS.map((f) => [f.key, f.ko]));
  const short = { pre: '전제', body: '펼침', stage: '단계', fit: '유형', site: '대지', req: '요구', when: '조건구', do: '작용구', then: '결과구', repeat: '반복', scope: '범위', seed: '시드' };
  const S = [], cw = 1.5, rh = 0.62, x0 = 3.4, rows = [...R.matrix, ...NON_ACTIONS.map((n) => ({ id: n.id, name: n.name, non: true }))];
  const top = rows.length * rh + 0.2;
  cols.forEach((c, j) => S.push(txt(x0 + j * cw + cw / 2, top + 0.35, short[c] ?? KO[c], ['stage', 'fit', 'site', 'req'].includes(c) ? 'accent' : 'note')));
  rows.forEach((r, i) => {
    const y = top - (i + 1) * rh;
    S.push(txt(0, y + 0.15, `${r.id} ${r.non ? '(액션 아님)' : ''}`.trim(), r.non ? 'ghost' : 'note', 'start'));
    cols.forEach((c, j) => {
      const fi = FIELDS.findIndex((f) => f.key === c);
      let on;
      if (r.non) { const n = NON_ACTIONS.find((x) => x.id === r.id); on = c === 'when' || (c === 'then' && n.then); }
      else on = r.cells[fi];
      const meta = ['stage', 'fit', 'site', 'req'].includes(c);
      S.push(rect(x0 + j * cw + 0.08, y + 0.05, cw - 0.16, rh - 0.1, r.non ? (on ? 'ghost' : 'grid') : on ? (meta ? 'zone' : 'mass') : 'grid'));
    });
  });
  S.push({ kind: 'polyline', points: [[x0 - 0.1, r2(top - 13 * rh)], [x0 + cols.length * cw, r2(top - 13 * rh)]], role: 'accent' });
  F.push({ id: 'F2', view: 'diagram', width: x0 + cols.length * cw + 0.4, height: top + 0.9, shapes: S, caption: `#81 표 1 의 16행을 액션 객체 칸에 적은 결과(actions.mjs, 칸이 차 있으면 채움). 늘 차는 칸(이름·꼴·인자 서명·결과 칸 꼴·판·기록 번호·건 주체·결과 칸)은 뺐다. 파란 칸은 메타데이터다. 단계는 13행이 모두 갖고, 적용 유형 ${R.coverage.fit.length}행·대지 ${R.coverage.site.length}행·요구 ${R.coverage.req.length}행이 값을 가졌다. 조건구는 ${R.coverage.when.length}행(나머지 넷은 생략 = 참, 전제는 동사에), 결과구는 ${R.coverage.then.length}행이다. 범위·시드는 13행 어느 것도 쓰지 않았다. 파란 선 아래 3행(R14~R16)은 조건구 자리만 차고 작용구와 건 주체가 비어 액션이 아니다 [C21, C36].` });
}
// F3 장면 셋 깔때기
{
  const layers = ['전체', '단계', '유형', '대지', '요구', '조건구'];
  const panels = R.scenes.map((s) => {
    const S = [], w = 1.0, gap = 0.25, h = 0.38;
    s.steps.forEach((st, i) => {
      const x = i * (w + gap), n = st.ids.length, prev = i ? s.steps[i - 1].ids.length : n;
      if (prev > n) S.push(rect(x, n * h, w, (prev - n) * h, 'ghost'));
      if (n) S.push(rect(x, 0, w, n * h, i === layers.length - 1 ? 'zone' : 'mass'));
      S.push(txt(x + w / 2, n * h + (prev > n ? (prev - n) * h : 0) + 0.25, String(n), i === layers.length - 1 ? 'accent' : 'note'));
      S.push(txt(x + w / 2, -0.55, st.layer, i === layers.length - 1 ? 'accent' : 'note'));
      if (prev > n && prev - n >= 2) S.push(txt(x + w / 2, n * h + ((prev - n) * h) / 2 - 0.15, `−${prev - n}`, 'note'));
    });
    S.push(txt(0, -1.35, `남음: ${s.steps.at(-1).ids.join(' ')}`, 'accent', 'start'));
    return { title: `${s.id}. ${s.name}`, width: 7.6, height: 7.6, shapes: S.map((x) => (x.points ? { ...x, points: x.points.map(([a, b]) => [a, b + 1.8]) } : x.at ? { ...x, at: [x.at[0], r2(x.at[1] + 1.8)] } : x)) };
  });
  F.push({ id: 'F3', view: 'diagram', wide: true, panels, caption: `같은 13개 액션을 장면 셋에 대고 메타데이터 넷 → 조건구 순서로 거른 수(actions.mjs). 막대 높이는 남은 액션 수, 옅은 칸은 그 층에서 빠진 수다. (a) 다세대 한 집·평면: 단계 −2, 유형 −3(얕은 몸통이라 R1, 점이 아니라 R3, 코어로 들어가 R13), 조건구 −3 → ${SC.A.steps.at(-1).ids.length}. (b) 경사지 탑상형·매스: 단계 −8, 유형 −1(세움이라 R8), 대지 −1(경사 18 % 라 R9), 조건구 −1(벽이 아직 없어 R12) → ${SC.B.steps.at(-1).ids.length}. (c) 마당 단독주택·개구부: 단계 −9, 요구 −1(요구에 현관이 없어 R2), 조건구 −1(모든 실이 두 면 이상 바깥이라 R1) → ${SC.C.steps.at(-1).ids.length}. 세 장면에서 남은 목록은 서로 겹치는 것이 R6·R12 뿐이다 [C37, C41].` });
}
// F4 장면 셋의 상태와 남은 액션의 대상
{
  const A = SC.A.plan, Bm = SC.B.plan, C = SC.C.plan;
  const pa = { title: 'A. 다세대 한 집 · 평면', width: 15.6, height: 14.4, shapes: [
    ...rooms(A.rooms, { ox: 0.6, oy: 4.4, zone: ['S6'], sub: { S6: 'R2 대상' } }),
    { kind: 'arrow', points: [[r2(0.6 + 1.5 * B), 3.0], [r2(0.6 + 1.5 * B), 4.4]], text: '앞문', textAt: [r2(0.6 + 1.5 * B + 1.1), 3.3], role: 'accent' },
    txt(0.6, 2.0, 'R11 실 8 · R4 칸 8 · R6 축 x2 · R12 벽 W3', 'note', 'start'),
  ] };
  const m1 = Bm.masses[0], m2 = Bm.masses[1];
  const pb = { title: 'B. 경사지 탑상형 · 매스', width: 15.6, height: 14.4, shapes: [
    rect(0.6, 2.6, 4 * B, 3 * B, 'mass'), rect(0.6 + B, 2.6 + B, 2 * B, 2 * B, 'zone'),
    txt(0.6 + 2 * B, 2.6 + 2 * B - 0.1, 'M2 탑 2~16층', 'accent'),
    txt(0.6 + 0.9 * B, 2.6 + 0.4 * B, 'M1 기단 1~2층', 'note', 'middle'),
    { kind: 'polyline', points: [[0.6, 14.0], [r2(0.6 + 4 * B), 14.0]], role: 'axis' },
    txt(0.6, 1.4, '실·벽 없음 → R12 전제 거짓', 'note', 'start'),
  ] };
  const pc = { title: 'C. 마당 단독주택 · 개구부', width: 15.6, height: 14.4, shapes: [
    ...rooms(C.rooms, { ox: 2.2, oy: 3.4 }),
    txt(2.2 + 1.5 * B, 3.4 + 1.5 * B - 0.1, '마당', 'note'),
    { kind: 'arrow', points: [[r2(2.2 + 1.5 * B), 2.0], [r2(2.2 + 1.5 * B), 3.4]], text: '대문', textAt: [r2(2.2 + 1.5 * B + 1.1), 2.3], role: 'accent' },
    txt(0.6, 1.0, 'R5 바깥 변 16(파란 선) · R12 벽 W3', 'accent', 'start'),
  ] };
  // 장면 C: 바깥 변(베이) 16개를 파란 선으로
  for (const r of C.rooms) for (const [i, j] of r.cells) {
    const own = new Set(C.rooms.flatMap((x) => x.cells.map((c) => `${c[0]},${c[1]}`)));
    const ox = 2.2, oy = 3.4;
    if (!own.has(`${i},${j + 1}`)) pc.shapes.push({ kind: 'polyline', points: [[r2(ox + i * B + 0.6), r2(oy + (j + 1) * B)], [r2(ox + (i + 1) * B - 0.6), r2(oy + (j + 1) * B)]], role: 'accent' });
    if (!own.has(`${i},${j - 1}`)) pc.shapes.push({ kind: 'polyline', points: [[r2(ox + i * B + 0.6), r2(oy + j * B)], [r2(ox + (i + 1) * B - 0.6), r2(oy + j * B)]], role: 'accent' });
    if (!own.has(`${i + 1},${j}`)) pc.shapes.push({ kind: 'polyline', points: [[r2(ox + (i + 1) * B), r2(oy + j * B + 0.6)], [r2(ox + (i + 1) * B), r2(oy + (j + 1) * B - 0.6)]], role: 'accent' });
    if (!own.has(`${i - 1},${j}`)) pc.shapes.push({ kind: 'polyline', points: [[r2(ox + i * B), r2(oy + j * B + 0.6)], [r2(ox + i * B), r2(oy + (j + 1) * B - 0.6)]], role: 'accent' });
  }
  F.push({ id: 'F4', view: 'plan', wide: true, panels: [pa, pb, pc], caption: '장면 셋의 상태와, 끝까지 남은 액션이 무엇에 걸리나(조건구가 묶은 대상). (a) 3.6 m 칸 8개짜리 한 집. 파란 실 S6 은 앞문이 바로 열려 R2(현관 전이)의 대상이고, 여덟 실 모두 30 ㎡ 아래라 R11(작은 실 합치기)이 걸린다. (b) 매스 단계라 실과 벽이 없다(위 일점쇄선 = 북쪽 도로). 기단 M1 위에 탑 M2 가 겹쳐 R8 의 전제는 참이지만 R8 은 이미 유형(세움)에서 빠졌다. (c) 가운데 칸을 비운 고리. 바깥 변 16개(마당 쪽 포함, 파란 선)가 R5(이등분 축의 창)의 대상이다. 모두 actions.mjs 의 계산이고 그림은 원문 도판이 아니라 시험 장면이다 [C37].' });
}
// F5 같은 조건을 양쪽에
{
  const b = R.same.before, a = R.same.after;
  const p1 = { title: '단계에 들어갈 때 (실 8개, 모두 12.96 ㎡)', width: 15.4, height: 12.4, shapes: [
    ...rooms(b.rooms, { ox: 0.5, oy: 4.8 }),
    txt(0.5, 3.6, 'R10(면적 > 30 인 실): 메타 빠짐 · 조건구 0', 'note', 'start'),
    txt(0.5, 2.7, 'R11(면적 < 30 인 실): 메타 남음 · 조건구 8', 'note', 'start'),
  ] };
  const p2 = { title: 'R11 을 건 뒤 (실 2개, 51.84 ㎡)', width: 15.4, height: 12.4, shapes: [
    ...rooms(a.rooms, { ox: 0.5, oy: 4.8, zone: a.rooms.map((r) => r.id) }),
    txt(0.5, 3.6, `R10: 메타 그대로 빠짐 · 조건구 ${a.R10.targets} → 갈림`, 'accent', 'start'),
    txt(0.5, 2.7, `R11: 메타 그대로 남음 · 조건구 ${a.R11.targets} → 갈림`, 'accent', 'start'),
    txt(0.5, 1.8, 'R9(대지 경사 ≤ 10 %): 양쪽 모두 참 → 같음', 'note', 'start'),
  ] };
  F.push({ id: 'F5', view: 'plan', flow: true, panels: [p1, p2], caption: `같은 조건을 메타데이터(단계에 들어갈 때 한 번 판정)와 조건구(걸 때마다 판정, D-108) 양쪽에 적어 본 시험. 장면 A 에서 R11 "면적 30 ㎡ 미만인 실마다 가장 작은 이웃과 합친다" 를 반복·예산 50 으로 걸면 실 여덟이 51.84 ㎡ 둘(${a.rooms.map((r) => r.id).join('·')})이 된다(#81 sentence.mjs). "면적 30 ㎡ 초과 실이 있다" 를 R10 의 메타데이터로 두면 R10 은 이 단계 내내 후보에 오르지 못하고, R11 은 대상이 없는데도 후보로 남는다. 조건구로 두면 둘 다 바로 뒤집힌다. 대지 경사처럼 액션이 바꾸지 못하는 조건은 어디에 두어도 같다 [C5, C39].` });
}
// F6 흔들린 예: 윤곽 값이 액션으로 바뀐다
{
  const W = R.wobble;
  const cellsPanel = (o, title, role, removed = []) => ({ title, width: 15.4, height: 14.4, shapes: [
    ...removed.map(([i, j]) => rect(0.6 + i * B, 3.4 + j * B, B, B, 'ghost')),
    ...rooms([{ id: '', cells: o.cells }], { ox: 0.6, oy: 3.4, ids: false, zone: role === 'zone' ? [''] : [] }),
    txt(0.6, 2.7, `윤곽 = ${o.value}`, role === 'zone' ? 'accent' : 'note', 'start'),
    txt(0.6, 1.2, `비 ${o.ratio} · 채움 ${o.fill}${o.holes ? ` · 빈 칸 ${o.holes}` : ''}`, 'note', 'start'),
  ] });
  F.push({ id: 'F6', view: 'plan', wide: true, panels: [
    cellsPanel(W.mass.before, '(매스) 처음: 10.8 m 정사각 덩어리', 'space'),
    cellsPanel(W.mass.after, '(매스) 빼기 한 번 뒤', 'zone', [[1, 1]]),
    cellsPanel(W.plan.before, '(평면) 처음: 7.2 m 정사각', 'space'),
    cellsPanel(W.plan.after, '(평면) 덧붙이기 두 번 뒤', 'zone'),
  ], caption: `경계 규칙이 흔들린 예: 형식 축 값 "윤곽" 이 액션 하나로 바뀐다. #89 표 1 의 판정(긴 변 ÷ 깊이 < 2 = 점, ≥ 2 = 판, 껍질 채움 < 0.75 = 가지, 빈 칸 = 고리)을 칸 집합에 대고 계산했다(actions.mjs). (a)→(b) 매스 단계에서 가운데를 빼면(D-122 빼기) 점이 고리가 된다. (c)→(d) 평면 단계에서도 R9 덧붙이기를 두 번 하면 점이 판이 된다. 그러니 "윤곽 = 점" 을 계산값으로 읽으면 액션이 바꾸는 상태이고, 사람이 형식 기록(D-117)에 적은 선언값으로 읽으면 입력이다. 메타데이터는 선언값만 읽고, 계산값과 선언값이 어긋나면 결과구처럼 알린다(추천, 결정 나) [C17, C18, C24, C40].` });
}

// ---------- 표 ----------
const T1 = { caption: `표 1. 액션 객체 칸 목록 v0(시험 표기, 스키마 아님). "적는 곳" 은 동사·복합 액션의 정의(유형)에 한 번 적나, 기록 한 줄(인스턴스)마다 적나. 굵은 칸이 조건구·작용구·결과구 밖에 더한 칸이고, 그 가운데 파란 글씨로 말하는 메타데이터는 단계·유형·대지·요구 넷이다. 마지막 열은 #81 표 1 의 액션 13행 가운데 그 칸을 채운 행 수(actions.mjs) [C1~C4, C13, C14, C17, C27, C34, C36]`,
  head: ['칸', '뜻', '적는 곳', '필수', '근거', '13행 중'],
  rows: FIELDS.map((f) => [['when', 'do', 'then'].includes(f.key) ? f.ko : `**${f.ko}**${f.meta ? ' (메타)' : ''}`, f.what, f.at, f.need, f.basis, String(R.coverage[f.key].length)]) };
const T2 = { caption: '표 2. #81 표 1 의 액션 13행을 객체로 적은 예(줄임). 적용 단계·유형·대지·요구 값은 이 카드의 시험 판정이고(추정), 유형 축 값은 #89-가·#90-가 가 정해지기 전이라 시험 표기다. 조건구 열은 양화만 적었다. 전체는 actions.mjs 의 ACTIONS [C21, C22, C23, C41, C42]',
  head: ['행', '꼴', '적용 단계', '적용 유형', '대지 · 요구', '조건구', '전제(유형 칸)', '결과구'],
  rows: ACTIONS.map((a) => [`${a.id} ${a.name}`, a.kind, a.stage.join('·'), Object.entries(a.fit).map(([k, v]) => `${k} ∈ {${v.join(', ')}}`).join('; ') || '-', [...a.site.map((c) => `${c.f} ${c.op === '!=' ? '≠' : c.op === '<=' ? '≤' : c.op} ${c.v}${c.f === '경사' ? ' %' : c.f === '대지 각' ? '°' : ''}`), ...a.req.map((c) => `요구에 ${c.use}`)].join('; ') || '-', { each: '마다', exists: '있으면', name: '이름 지목', none: '(생략)' }[a.when.quant], a.pre || '-', a.then ?? '-']) };
const T2b = { caption: '표 3. 액션이 아닌 3행을 같은 칸에 넣었을 때 빈 칸. 셋 모두 조건구 자리는 차지만 기록 한 줄로 남을 작용구와 그것을 건 주체가 없다(actions.mjs classify) [C21, C36]',
  head: ['행', '판정', '빈 칸과 까닭'], rows: R.nonActions.map((c) => [`${c.id} ${NON_ACTIONS.find((n) => n.id === c.id).name}`, c.verdict, c.why.join('; ')]) };
const T3 = { caption: '표 4. 시험 장면 셋의 입력. 유형 축 값은 사람이 형식 기록에 적은 선언값으로 두었다. 축 이름은 #89·#90, 대지 칸은 #60, 요구 노드는 #65 의 꼴을 줄여 썼다(값은 가상) [C22~C26]',
  head: ['장면', '단계', '선언된 유형 축 값', '대지', '요구 노드', '상태'],
  rows: R.scenes.map((s) => [`${s.id}. ${s.name}`, s.stage, Object.entries(s.type).map(([k, v]) => `${k} ${v}`).join(', '), `경사 ${s.site.경사} %, 대지 각 ${s.site['대지 각']}°, 도로 ${s.site.도로}`, s.req.join('·'), s.id === 'A' ? '실 8(3.6 m 칸), 앞문 1, 벽 W1~W5' : s.id === 'B' ? '덩어리 2(기단·탑 겹침), 실·벽 없음' : '실 8(가운데 마당), 대문 1, 벽 W1~W6']) };
const T4 = { caption: '표 5. 거르기 시험 결과(actions.mjs). "조건구만" 은 메타데이터 없이 조건구와 전제만 댄 대조군이다. 평가 횟수는 조건구 술어를 대상 하나에 대 본 횟수다. 메타데이터 넷의 순서를 24가지로 모두 바꿔도 마지막 목록은 같았다 [C37, C38]',
  head: ['장면', '전체 → 단계 → 유형 → 대지 → 요구 → 조건구', '남은 액션(대상 수)', '메타만', '조건구만', '조건구 평가 횟수(거른 뒤 / 조건구만)'],
  rows: R.scenes.map((s) => [s.id, s.steps.map((x) => x.ids.length).join(' → '), s.steps.at(-1).ids.map((id) => `${id}(${s.targets[id]})`).join(', '), String(s.metaOnly.length), `${s.clauseOnly.ids.length} (${s.clauseOnly.ids.filter((x) => !s.steps.at(-1).ids.includes(x)).join(', ')} 더)`, `${s.clauseEvals} / ${s.clauseOnly.clauseEvals}`]) };
const T5 = { caption: '표 6. 같은 조건을 메타데이터와 조건구에 각각 적었을 때(장면 A, R11 을 건 뒤). 상태를 보는 조건은 후보 목록이 갈리고, 입력만 보는 조건은 같다 [C39]',
  head: ['조건', '보는 것', '메타데이터에 두면', '조건구에 두면', '갈리나'],
  rows: [
    ['R10: 면적 30 ㎡ 초과 실이 있다', '상태(기술자)', '단계 내내 빠짐', `후보, 대상 ${R.same.after.R10.targets}`, '갈림'],
    ['R11: 면적 30 ㎡ 미만 실이 있다', '상태(기술자)', '단계 내내 남음(걸면 건너뜀 + 알림)', '빠짐(대상 0)', '갈림'],
    ['R9: 대지 경사 ≤ 10 %', '입력(대지 칸)', '남음', '남음', '같음'],
  ] };

// ---------- 근거 ----------
const GH = 'https://github.com/lvnovrthts/archlang/blob/main/';
const sources = [
  { id: 'S1', title: 'ADR-0003 언어 원칙(액션 = 작은 생성기, 유형·인스턴스, 일곱 칸)', url: GH + 'docs/adr/ADR-0003-language-principles.md', kind: '해설' },
  { id: 'S2', title: 'ADR-0039 액션 문장 꼴 v0(D-108~D-114)', url: GH + 'docs/adr/ADR-0039-action-sentence-req-key.md', kind: '해설' },
  { id: 'S3', title: 'ADR-0037 부분 형식(D-074~D-079)', url: GH + 'docs/adr/ADR-0037-part-form-outer-split.md', kind: '해설' },
  { id: 'S4', title: 'ADR-0040 원본은 액션 기록(D-115)', url: GH + 'docs/adr/ADR-0040-source-is-action-log.md', kind: '해설' },
  { id: 'S5', title: 'ADR-0047 액션 기록 계약 v0.1(D-128~D-132)', url: GH + 'docs/adr/ADR-0047-action-log-contract-v01.md', kind: '해설' },
  { id: 'S6', title: 'ADR-0042 형식 기록과 범위(D-117)', url: GH + 'docs/adr/ADR-0042-form-record-with-scope.md', kind: '해설' },
  { id: 'S7', title: 'ADR-0044 매스 문장은 기록에 남는다(D-121, D-122)', url: GH + 'docs/adr/ADR-0044-mass-sentence-in-log.md', kind: '해설' },
  { id: 'S8', title: 'ADR-0036 조건은 넷째 품사가 아니다 외(D-054~D-064)', url: GH + 'docs/adr/ADR-0036-overlay-condition-requirement-circulation.md', kind: '해설' },
  { id: 'S9', title: 'ADR-0034 유형과 요구 입력(D-038~D-040)', url: GH + 'docs/adr/ADR-0034-type-and-requirement-input.md', kind: '해설' },
  { id: 'S10', title: '책임자 의견 모음, "표준과 엔진"·"요소와 디자인" 절', url: GH + 'ops/owner-notes.md', kind: '해설' },
  { id: 'S11', title: '#81 액션 문장 꼴 v0 보고서(표 1, sentence.mjs)', url: GH + 'research/reports/2026-12-18-action-sentence/data.json', kind: '해설' },
  { id: 'S12', title: '#89 형식 유형 축 목록 v0 보고서(표 1, decisions.md)', url: GH + 'research/reports/2026-12-19-form-type-axes/data.json', kind: '해설' },
  { id: 'S13', title: '#90 기능 유형 축 목록 v0 보고서(표 1, decisions.md)', url: GH + 'research/reports/2026-12-19-function-type-axes/data.json', kind: '해설' },
  { id: 'S14', title: '#65 요구 그래프 입력 v0 보고서', url: GH + 'research/reports/2026-12-15-requirement-graph/data.json', kind: '해설' },
  { id: 'S15', title: '#60 대지 정의서 v0.1 보고서', url: GH + 'research/reports/2026-12-14-site/data.json', kind: '해설' },
  { id: 'S16', title: 'ADR-0041 요구 그래프 변 보완(#90-가 보류 기록)', url: GH + 'docs/adr/ADR-0041-req-graph-sight-goods-edges.md', kind: '해설' },
  { id: 'S17', title: 'McDermott 외, PDDL — The Planning Domain Definition Language (1998, v1.2 매뉴얼)', url: 'https://www.inf.ed.ac.uk/teaching/courses/propm/papers/pddl.html', kind: '원전' },
  { id: 'S18', title: 'Wikipedia, Planning Domain Definition Language', url: 'https://en.wikipedia.org/wiki/Planning_Domain_Definition_Language', kind: '해설' },
  { id: 'S19', title: 'ArcGIS CityEngine 도움말, Conditional rule (CGA)', url: 'https://doc.arcgis.com/en/cityengine/latest/help/help-conditional-rule.htm', kind: '표준' },
  { id: 'S20', title: 'ArcGIS CityEngine 도움말, CGA attributes', url: 'https://doc.arcgis.com/en/cityengine/latest/help/help-rules-attributes.htm', kind: '표준' },
  { id: 'S21', title: 'IFC2x3 Final, IfcTypeObject (ifckernel)', url: 'https://iaiweb.lbl.gov/Resources/IFC_Releases/R2x3_final/ifckernel/lexical/ifctypeobject.htm', kind: '표준' },
  { id: 'S22', title: 'IfcOpenShell 문서, Ifc4::IfcTypeObject (IFC4 정의 재수록)', url: 'https://ifcopenshell.github.io/docs/rst_files/class_ifc4_1_1_ifc_type_object.html', kind: '해설' },
  { id: 'S23', title: '이 보고서의 시험 계산 actions.mjs → results.json', url: GH + 'research/reports/2026-12-22-action-object-filter/actions.mjs', kind: '해설' },
];
const V = 'research #94';
const c = (id, claim, source, locator, quote, grade, verifier = V) => ({ id, claim, source, locator, quote, grade, verifier });
const claims = [
  c('C1', 'ADR-0003 결정 3 은 모든 액션을 자기 적용 조건과 국소 탐색을 갖는 작은 생성기로 보고, 유형(방식)과 인스턴스(대상, 개수, 조건)로 나뉘며 복합 액션으로 재귀적으로 묶인다고 정한다.', 'S1', '결정 3', '유형(방식)과 인스턴스(대상, 개수, 조건)로 나뉘고', '원문확인'),
  c('C2', 'ADR-0003 결정 4 는 액션의 정의를 적용 조건, 탐색할 공간, 국소 기준, 탐색 예산, 시드, 결과, 다음 액션에 남기는 조건의 일곱 칸으로 적는다.', 'S1', '결정 4', '', '원문확인'),
  c('C3', 'ADR-0003 결정 8 은 MAP-Elites류 대안 제시 단계에서 액션마다 파라미터 탐색 횟수에 상한을 둔다고 정한다.', 'S1', '결정 8', '', '원문확인'),
  c('C4', 'ADR-0039 D-109 는 문장 꼴을 "<조건구>일 때, <작용구>한다[. 그러면 <결과구>]" 로 정하고, 결과구는 선택, 조건구가 없으면 생략(= 참), 동사의 전제는 액션 유형 정의에 한 번만 쓴다고 정한다.', 'S2', '결정 2(D-109)', '동사의 전제(예: 이웃이어야 합칠 수 있다)는 액션 유형 정의에 한 번만 쓰고', '원문확인'),
  c('C5', 'ADR-0039 D-108 은 조건구를 액션을 거는 순간 한 번 평가하고(다시 펼칠 때는 기록 속 그 자리), 결과구는 편집마다 다시 검사해 거짓이면 알림만 낸다고 정한다.', 'S2', '결정 1(D-108)', '', '원문확인'),
  c('C6', 'ADR-0039 D-110 은 "~마다" 를 ID 오름차순으로 거는 순간의 상태(스냅숏)에 걸고, 반복은 명시하며 예산을 둔다고 정한다.', 'S2', '결정 3(D-110)', '', '원문확인'),
  c('C7', 'ADR-0039 D-111 은 양화 대상이 0 이면 건너뜀 + 알림, 이름 지목 대상이 처음부터 없으면 거부, 다시 펼침에서 사라지면 보류로 정한다.', 'S2', '결정 4(D-111)', '', '원문확인'),
  c('C8', 'ADR-0039 의 "해야 할 일" 첫 항목은 액션 객체 스키마 v0(조건구·작용구·결과구 + 적용 유형·단계·요구 조건 메타데이터)이다.', 'S2', '결과, 해야 할 일', '', '원문확인'),
  c('C9', '12-18 책임자는 액션을 조건구와 작용구를 속성으로 가진 객체로 표현하고, 적용 가능한 유형과 적용 단계 같은 메타데이터를 달자고 했다.', 'S10', '표준과 엔진, 12-18 첫째 항목', '그 액션이 적용 가능한 유형이라던지, 그 액션을 적용하는 단계라던지', '원문확인'),
  c('C10', '같은 날 책임자는 매스의 형태, 기능적 요구, 대지의 퀄리티에 따라 액션의 사용 가능 여부가 정해지고, 그것을 판단할 메타데이터 스키마를 만들자고 했다.', 'S10', '표준과 엔진, 12-18 첫째 항목', '매스의 형태나 기능적 요구, 대지의 퀄리티 등에 따라', '원문확인'),
  c('C11', '책임자는 스키마를 읽어 걸러 남은 잠재 선택들에 MAP-Elites 나 몬테카를로 트리 탐색이 들어와 여러 형식 모델을 만든다고 보았다.', 'S10', '표준과 엔진, 12-18 둘째 항목', '', '원문확인'),
  c('C12', '12-15 책임자는 문은 설계 마지막에 달 것 같다고 했고, 그에 따라 올리기·덮기·쪼개기는 문 없는 단계가 기본이 되었다.', 'S10', '요소와 디자인, 12-15 항목', '문은 마지막에 달 것 같은데', '원문확인'),
  c('C13', 'ADR-0037 D-074 는 부분을 다섯 칸 정의(이름, 인자, 적용 조건, 액션 순서, 결과 불변식)와 구성 기록(부분 ID, 정의@판, 인자, 역할 → 원자 ID, 기댄 것)으로 적는다.', 'S3', '결정 1(D-074)', '', '원문확인'),
  c('C14', 'ADR-0047 D-129 는 기록 한 줄을 인자 + 결과 칸으로 하고, 결과 칸에 엔진이 정한 새 ID 와 위상 단서를 적어 다시 펼칠 때 그 단서로 맞춘다고 정한다.', 'S5', '결정 2(D-129)', '', '원문확인'),
  c('C15', 'ADR-0047 D-128 은 직접 편집(끌기·옮기기·정하기·지우기)을 늘 기록 끝에 새 줄로 붙인다고 정한다.', 'S5', '결정 1(D-128)', '', '원문확인'),
  c('C16', 'ADR-0040 D-115 는 저장하는 원본을 액션 기록으로 정하고, 결정 2 는 사람이 직접 고치는 편집도 액션 하나로 기록에 남긴다고 정한다.', 'S4', '결정 1·2', '원본에 "액션 밖의 수정"은 없다', '원문확인'),
  c('C17', 'ADR-0042 D-117 은 형식 기록 한 줄을 형식 이름 + 걸리는 범위(건물·동·날개·층·구역) + 액션 문장으로 정하고, 결정 3 은 형식 이름 칸에 보류된 #89-가 의 축 값 묶음이 들어갈 수 있다고 적는다.', 'S6', '결정 1·3', '', '원문확인'),
  c('C18', 'ADR-0044 D-121 은 매스 문장을 원본 기록의 앞부분으로 남기고 동 수·윤곽·깊이 같은 값은 결과에서 계산해 검사와 검색에만 쓴다고 정하며, D-122 는 덩어리에 거는 동사 빼기를 더한다.', 'S7', '결정 1·2', '결과에서 계산해 검사와 검색에만 쓴다', '원문확인'),
  c('C19', 'ADR-0036 D-058 은 조건을 넷째 품사로 두지 않고, 입력 = 명사(요구 그래프, 대지), 상태 = 라벨, 계산값 = 기술자로 나눈 뒤 "언제 거는가" 를 적용 조건 칸에 기술자 술어로 적는다고 정한다.', 'S8', '결정 5(D-058)', '입력 = 명사(요구 그래프, 대지), 상태 = 라벨, 계산값 = 기술자', '원문확인'),
  c('C20', 'ADR-0034 D-038 은 유형을 새 품사가 아니라 유형 불변식 + 생성 복합 액션으로 정한다.', 'S9', '결정 1(D-038)', '', '원문확인'),
  c('C21', '#81 표 1 은 액션·패턴·규칙 16행을 다시 써 두 구 9, 조건구 생략 4, 꼴은 맞지만 액션이 아님 3(R14 파생 규칙, R15·R16 검사)으로 판정했다.', 'S11', 'data.json 질문 1 절, 표 1', '', '원문확인'),
  c('C22', '#89 는 형식 축 9개·값 41개(윤곽, 몸통 깊이, 높이 비, 접근, 코어, 단위 잇기, 단위 쌓기, 외부공간, 단면)를 제안했고, 형식 유형을 축 값의 묶음으로 적자는 결정 (가)는 12-19 회의 뒤 보류로 남아 있다.', 'S12', 'summary, 표 1, decisions.md (가); ADR-0042 결정 3', '', '원문확인'),
  c('C23', '#90 은 기능 축 9개·값 35개(프로그램 섞임, 운영 주체, 사용 시간대, 설비 나눔, 손님 접면, 공용 겹, 방 구성, 방 묶음, 자리 방식)를 제안했고, 요구 노드에 fn·share·who 를 두자는 (가)는 보류로 남아 있다.', 'S13', 'summary, 표 1; ADR-0041 결정 2', '', '원문확인'),
  c('C24', '#89 표 1 은 윤곽을 긴 변 ÷ 몸통 깊이 < 2 이면 점, ≥ 2 이면 판, 발자국 ÷ 볼록 껍질 < 0.75 이면 가지, 건물 안에 이름 없는 face 가 있으면 고리로 판정한다.', 'S12', '표 1 ① 윤곽', '', '원문확인'),
  c('C25', '#60 대지 정의서 v0.1 의 원본 칸은 필지 목록·도로 변·지정 건축선·표고점·datum·geo·용도지역이고, 경계·대지면적·지형 면·법령 지표면은 파생이다.', 'S15', 'summary 1행', '', '원문확인'),
  c('C26', '#65 요구 그래프 v0 의 노드는 {id, 용도 표지, 면적 범위}, 변은 {두 끝, 통행|인접, 필수|선호|금지} 이다(D-060).', 'S14', 'summary 1행; ADR-0036 결정 9', '', '원문확인'),
  c('C27', 'PDDL 1.2 매뉴얼은 행위를 :parameters(타입 붙은 변수 목록), :precondition, :effect 로 정의하고, 전제는 행위를 걸기 전에 만족되어야 하는 목표 서술이며 없으면 늘 걸 수 있다고 쓴다.', 'S17', '5절 Actions', 'an optional goal description (GD) that must be satisfied before the action is applied', '원문확인'),
  c('C28', 'PDDL 은 인자에 "?m ?l - location" 처럼 타입을 달고(타입이 없으면 object), 타입을 쓰는 도메인은 :typing 요구를 밝힌다.', 'S17', '2절, 4절', '', '원문확인'),
  c('C29', 'PDDL 은 문제 모델을 모든 문제에 공통인 도메인 서술(행위 스키마)과 특정 문제 서술로 나누고, 행위 스키마는 실행 때 대상으로 접지(ground)된다.', 'S18', 'PDDL 1.2 절, 개요', '', '2차자료'),
  c('C30', 'CityEngine CGA 의 조건 규칙은 case 조건 : 후속 ... else : 후속 의 꼴이고, 조건은 규칙 인자, 도형 속성, 기하 함수로 적으며 && 와 || 로 엮는다. 문서는 이것을 switch-case 와 비슷하다고 쓴다.', 'S19', 'Conditional rule 본문', 'Conditions can be expressed by rule parameters, shape attributes, or geometry functions', '원문확인'),
  c('C31', 'CGA 속성(attr)은 규칙 파일에 기본값과 함께 선언하는 전역 변수이고, 시작 도형마다 인스펙터에서 값을 따로 바꿀 수 있으며 @Range 같은 주석으로 범위를 단다.', 'S20', 'CGA attributes, Change attributes in the Inspector window', '', '원문확인'),
  c('C32', 'IFC2x3 의 IfcTypeObject 는 유형의 정보를 정의해 개별 인스턴스(occurrence)에 배정되고, HasPropertySets 의 속성 집합은 그 유형을 가리키는 모든 인스턴스에 공통이며, ApplicableOccurrence 는 이 유형이 어느 인스턴스 클래스에 쓰이는지 적는 선택 칸이다.', 'S21', 'IfcTypeObject, Definition·Attributes', 'common to all object occurrences referring to this object type', '원문확인'),
  c('C33', 'IFC4 의 IfcTypeObject 정의는 같은 이름의 속성이 유형과 인스턴스 양쪽에 있으면 인스턴스 속성이 유형 속성을 덮는다고 쓴다(IfcOpenShell 문서의 재수록으로 확인, buildingSMART IFC 4.3 페이지는 이번에 열리지 않음).', 'S22', 'Ifc4::IfcTypeObject 설명', 'the occurrence property overrides the type property', '2차자료'),
  c('C34', 'PDDL 의 도메인/문제, CGA 의 규칙/시작 도형 속성, IFC 의 유형/인스턴스는 모두 "한 번 정의하는 쪽" 과 "대상마다 값을 다는 쪽" 을 나누며, 셋 다 걸 수 있는지 여부(전제, case 조건, ApplicableOccurrence)를 정의 쪽에 둔다.', 'S23', 'C27~C33 을 나란히 읽은 우리 정리', '', '추정'),
  c('C36', `#81 표 1 의 액션 13행을 v0 칸으로 적으면 필수 칸은 13행 모두 차고, 적용 유형 ${R.coverage.fit.length}행·대지 ${R.coverage.site.length}행·요구 ${R.coverage.req.length}행·조건구 ${R.coverage.when.length}행·결과구 ${R.coverage.then.length}행·반복 ${R.coverage.repeat.length}행이 값을 갖고, 범위·시드·탐색 상한·부모 줄은 0행이다. R14~R16 은 작용구와 건 주체가 비어 액션에서 빠진다.`, 'S23', 'results.json coverage, nonActions', '', '원문확인', 'actions.mjs (node --test 6/6)'),
  c('C37', `장면 셋에 같은 13개를 대면 A ${SC.A.steps.map((x) => x.ids.length).join('→')}, B ${SC.B.steps.map((x) => x.ids.length).join('→')}, C ${SC.C.steps.map((x) => x.ids.length).join('→')} 로 남고(전체→단계→유형→대지→요구→조건구), 마지막 목록은 A ${SC.A.steps.at(-1).ids.join('·')}, B ${SC.B.steps.at(-1).ids.join('·')}, C ${SC.C.steps.at(-1).ids.join('·')} 이다.`, 'S23', 'results.json scenes[].steps', '', '원문확인', 'actions.mjs (node --test 6/6)'),
  c('C38', `메타데이터 넷은 24가지 순서 모두에서 같은 목록을 남겼고, 조건구만 대면 A ${SC.A.clauseOnly.ids.length}, B ${SC.B.clauseOnly.ids.length}, C ${SC.C.clauseOnly.ids.length} 개가 남아 두 층을 모두 댄 것보다 많았다. 조건구 평가 횟수는 거른 뒤 ${SC.A.clauseEvals}·${SC.B.clauseEvals}·${SC.C.clauseEvals}, 조건구만 ${SC.A.clauseOnly.clauseEvals}·${SC.B.clauseOnly.clauseEvals}·${SC.C.clauseOnly.clauseEvals} 이다.`, 'S23', 'results.json scenes[].orderFree, clauseOnly, clauseEvals', '', '원문확인', 'actions.mjs (node --test 6/6)'),
  c('C39', `장면 A 에서 R11 을 고정점·예산 50 으로 걸면 실 8개(12.96 ㎡)가 51.84 ㎡ 2개가 되고, 이때 "면적 30 ㎡ 초과 실이 있다" 를 메타데이터에 두면 R10 이 빠진 채로, 조건구에 두면 대상 ${R.same.after.R10.targets} 으로 후보가 된다. 대지 경사 조건은 어느 쪽에 두어도 같다.`, 'S23', 'results.json same', '', '원문확인', 'actions.mjs (node --test 6/6)'),
  c('C40', '#89 의 윤곽 판정을 칸 집합에 대면 10.8 m 정사각 덩어리는 점이고 가운데 칸을 빼면 고리가 되며, 7.2 m 정사각(점)에 동쪽으로 3.6 m 덧붙이기를 두 번 하면 14.4 × 7.2 m 로 판이 된다.', 'S23', 'results.json wobble', '', '원문확인', 'actions.mjs (node --test 6/6)'),
  c('C41', '표 2 의 적용 단계·유형·대지·요구 값(예: R3 팔라디오 = 윤곽 점, R8 올리기·덮기 = 높이 비 눕힘·중간, R13 포치 = 접근 직접)은 원전에서 읽은 것이 아니라 이 카드의 시험 판정이다.', 'S23', 'actions.mjs ACTIONS', '', '추정'),
  c('C42', 'R9 덧붙이기(프레리 평면)에 "대지 경사 ≤ 10 %" 를 단 것은 수평으로 길게 자라는 평면이 평지를 전제한다는 우리 판단이고, 문턱 10 % 는 시험값이다.', 'S23', 'actions.mjs ACTIONS R9', '', '추정'),
  c('C43', '장면에 값이 없는 메타데이터 칸(아직 정하지 않은 축)은 통과로 두었다. 이 열린 세계 처리는 이 시험의 선택이다.', 'S23', 'actions.mjs LAYERS', '', '추정'),
];
// 본문에서 C35 를 건너뛴 번호를 쓰지 않도록 다시 매긴다
claims.forEach((x, i) => { x.newId = `C${i + 1}`; });
const remap = Object.fromEntries(claims.map((x) => [x.id, x.newId]));
const fix = (s) => s.replace(/C(\d+)(~C(\d+))?/g, (m, a, _b, c2) => (c2 ? `${remap['C' + a] ?? 'C' + a}~${remap['C' + c2] ?? 'C' + c2}` : remap['C' + a] ?? m));
claims.forEach((x) => { x.id = x.newId; delete x.newId; });

// ---------- 본문 ----------
const nA = SC.A.steps.at(-1).ids.length, nB = SC.B.steps.at(-1).ids.length, nC = SC.C.steps.at(-1).ids.length;
const sections = [
  { title: '왜 액션을 객체로 보나', body: [
    '액션을 객체로 본다는 것은, 액션 하나를 칸이 정해진 기록으로 적고 엔진이 그 칸을 읽어 "지금 이 액션을 쓸 수 있나" 를 판단하게 한다는 뜻이다. 12-18 회의에서 책임자는 조건구와 작용구를 속성으로 갖는 객체에 적용 유형·적용 단계 같은 메타데이터를 달자고 했고, 매스의 형태·기능적 요구·대지의 퀄리티에 따라 사용 가능 여부가 정해진다고 보았다 [C9, C10]. 거르고 남은 여러 후보 위에 MAP-Elites 나 트리 탐색이 들어온다는 그림도 함께 말했다 [C11]. ADR-0039 는 이것을 해야 할 일의 첫 항목으로 남겼다 [C8].',
    '우리 언어에는 이미 이 객체의 절반이 있다. ADR-0003 은 액션을 **유형**(방식, 동사 정의)과 **인스턴스**(대상·개수·조건, 기록 한 줄)로 나누고, 정의에 일곱 칸(적용 조건, 탐색할 공간, 국소 기준, 탐색 예산, 시드, 결과, 다음 액션에 남기는 조건)을 두었다 [C1, C2]. #81 은 그 인스턴스를 "조건구일 때, 작용구한다. 그러면 결과구" 라는 문장 꼴로 적었다 [C4]. 비어 있던 것은 두 가지다. 일곱 칸과 세 구가 한 객체의 어느 칸인지를 모은 표, 그리고 메타데이터가 조건구와 어떻게 갈리는지다.',
    '바깥의 세 언어도 같은 나눔을 쓴다. PDDL 은 행위를 인자(타입 붙은 변수)·전제·효과로 정의하고, 정의는 도메인에 한 번 두며 문제마다 대상으로 접지한다 [C27, C28, C29]. CGA 는 규칙 안에 case 조건을 두되 그 조건이 규칙 인자·도형 속성·기하 함수를 읽고, 속성은 규칙 파일에 기본값으로 선언한 뒤 시작 도형마다 바꾼다 [C30, C31]. IFC 는 IfcTypeObject 에 모든 인스턴스가 함께 갖는 속성을 두고, 어느 인스턴스 클래스에 쓰이는지를 ApplicableOccurrence 로 적으며, 같은 이름이면 인스턴스 값이 유형 값을 덮는다 [C32, C33]. 우리 말로 바꾸면, 셋 모두 "걸 수 있나" 를 정의 쪽에 두고 "무엇에 거나" 를 대상 쪽에 둔다 [C34]. 그림 1 이 이 나눔을 우리 액션에 옮긴 제안이다 [F1].',
    { figure: 'F1' },
  ] },
  { title: '질문 1: 액션 객체는 어떤 칸을 갖나', body: [
    `칸 목록 v0 은 22칸이다(표 1). 유형 칸 12개는 동사나 복합 액션의 정의에 한 번 적고, 인스턴스 칸 10개는 기록 한 줄마다 적으며, 결과구는 양쪽에 올 수 있다. 조건구·작용구·결과구 밖에 더한 칸은 세 갈래다. 첫째, 정의를 받치는 칸(꼴, 인자 서명, 전제, 펼침, 결과 칸 꼴, 판)은 이미 정한 결정에서 왔다. 전제는 D-109 가 "유형 정의에 한 번" 이라고 한 자리이고, 결과 칸 꼴은 D-129 가 줄마다 남기라고 한 위상 단서의 꼴이며, 판은 D-074 의 "정의@판" 이다 [C4, C13, C14]. 둘째, 메타데이터 넷(단계, 유형, 대지, 요구)은 책임자가 말한 "적용 유형, 적용 단계, 매스·기능·대지" 를 우리 입력 명사에 맞춘 것이다 [C9, C10, C19]. 셋째, 기록 한 줄을 받치는 칸(건 주체, 부모 줄, 범위, 결과 칸)은 원본이 액션 기록이 된 뒤 필요해졌다 [C14, C16, C17].`,
    { table: T1 },
    'ADR-0003 의 일곱 칸은 모두 v0 의 칸에 들어가고 남는 것이 없다. 적용 조건은 셋으로 갈린다. 동사가 늘 갖는 조건은 **전제**, 장면의 입력을 보는 조건은 **메타데이터**, 장면의 상태를 보는 조건은 **조건구**다. 탐색할 공간은 조건구의 양화와 범위 명사, 국소 기준은 작용구 안의 고르기, 탐색 예산은 줄의 반복·예산과 유형의 탐색 상한, 결과는 엔진이 채우는 결과 칸과 사람이 적는 결과구, 다음 액션에 남기는 조건은 라벨 동사와 결과구다 [C2, C3, C6, C14].',
    { list: R.adr3.map(([a, b]) => `**${a}** → ${b}`) },
    `#81 표 1 의 액션 13행을 이 칸으로 적으면 필수 칸은 모두 찬다(그림 2, 표 2). 메타데이터는 단계가 13행 모두, 적용 유형이 ${R.coverage.fit.length}행, 대지와 요구가 각 ${R.coverage.req.length}행이다. 조건구가 있는 행은 ${R.coverage.when.length}개로 #81 의 판정(두 구 9, 생략 4)과 같다 [C21, C36]. 칸이 남는 쪽도 보였다. 범위·시드·탐색 상한·부모 줄은 13행 어느 것도 쓰지 않았다. 13행이 모두 건물 하나에 사람이 직접 건 결정적 액션이라서다. 이 넷은 형식 기록(D-117)과 탐색이 들어오면 차는 칸이므로 선택으로 둔다 [C3, C17]. 모자란 칸은 둘이었다. R12(직접 고침)를 적으려면 "누가 걸었나" 가 필요했고, R1·R2·R13 같은 복합 액션이 펼친 원자 줄을 적으려면 "어느 줄이 펼쳤나" 가 필요했다. 그래서 건 주체와 부모 줄을 더했다 [C13, C15].`,
    { figure: 'F2' },
    { table: T2 },
    '액션이 아닌 3행은 같은 칸에 넣으면 무엇이 비는지로 갈린다(표 3). R14(기둥이 판을 지나면 단면을 뺀다)는 작용구 자리에 동사가 아니라 늘 다시 계산하는 파생이 들어가고, R15·R16(피난 방향 문, 요구 그래프 변)은 작용구가 비어 결과구만 남는다. 셋 모두 건 주체가 없다. 상태가 바뀔 때마다 엔진이 도는 것이라 기록 한 줄로 남지 않는다 [C16, C21, C36]. 우리 분류에서는 이것이 액션과 규칙을 가르는 칸 기준이다. "작용구가 있고, 누군가가 건다" 면 액션이다.',
    { table: T2b },
  ] },
  { title: '질문 2-1: 메타데이터 → 조건구 순서로 거르면 몇 개가 남나', body: [
    '같은 13개를 단계·유형·대지가 다른 장면 셋에 댔다(표 4). A 는 평지의 다세대 한 집을 평면 단계에서, B 는 경사지의 탑상형을 매스 단계에서, C 는 마당을 낀 단독주택을 개구부 단계에서 본다. 장면마다 입력(단계, 사람이 선언한 유형 축 값, 대지 칸, 요구 노드)과 상태(#81 의 3.6 m 칸 모델로 적은 실·라벨·문, 덩어리)를 두었다. 유형 축 값은 #89-가·#90-가 가 보류이므로 시험 표기다 [C22, C23, C25, C26]. 장면에 값이 없는 칸은 통과로 두었다. 아직 정하지 않은 축 때문에 액션이 사라지지 않게 한 이 시험의 선택이다(결정 라) [C43].',
    { table: T3 },
    `남은 수는 A ${nA}, B ${nB}, C ${nC} 이고 목록이 장면마다 다르다(그림 3, 표 5). 세 장면이 함께 가진 것은 R6(축 옮기기)과 R12(직접 고침)뿐이고, 이 둘은 단계 제한이 넓은 일반 편집이다. 층마다 빠진 까닭도 갈린다. A 에서는 유형이 셋을 뺐다. 얕은 몸통이라 두 면 채광(R1)이, 점이 아니라 팔라디오 배치(R3)가, 코어로 들어가는 집이라 포치(R13)가 빠졌다. B 에서는 세움이라 올리기·덮기(R8)가 유형에서, 경사 18 % 라 덧붙이기(R9)가 대지에서 빠졌다. C 에서는 요구에 현관이 없어 현관 전이(R2)가 요구에서 빠졌다 [C37, C41, C42]. 단계 층이 가장 많이 거른다(−2, −8, −9). 문을 마지막에 단다는 책임자 의견처럼 단계가 이미 설계의 큰 순서를 담고 있기 때문이다 [C12].`,
    { figure: 'F3' },
    `조건구 층은 메타데이터가 남긴 것 가운데 지금 걸 대상이 없는 것을 뺀다. A 에서는 겹치는 덩어리가 없어 R8, 홀이라는 라벨이 없어 R9, 30 ㎡ 를 넘는 실이 없어 R10, 현관이라는 이름의 실이 없어 R13 이 빠졌다. B 에서는 벽이 아직 없어 R12 의 전제(벽 W3 이 있다)가 거짓이었다. C 에서는 마당을 두른 실이 모두 두 면 이상 바깥에 닿아 R1 의 대상이 0 이었다. 남은 액션은 대상 수를 갖는다. A 의 R11 은 실 8개, C 의 R5 는 바깥 변 16개에 걸린다(그림 4) [C7, C37].`,
    { figure: 'F4' },
    { table: T4 },
    `두 층은 서로를 대신하지 못한다. 조건구만 대면 A ${SC.A.clauseOnly.ids.length}, B ${SC.B.clauseOnly.ids.length}, C ${SC.C.clauseOnly.ids.length} 개가 남는다. C 에서는 현관 없는 마당집에 현관 전이(R2)가, 개구부 단계에 작은 실 합치기(R11)가 걸 수 있는 액션으로 올라온다. 상태만 보면 대상이 있기 때문이다. 거꾸로 메타데이터만으로는 A 의 R8·R9·R10 처럼 대상이 없는 후보가 남는다. 메타데이터 넷 사이의 순서는 결과를 바꾸지 않았고(24가지 모두 같음), 메타데이터를 먼저 대면 조건구 술어를 대 보는 횟수가 줄었다(A ${SC.A.clauseEvals} 대 ${SC.A.clauseOnly.clauseEvals}, C ${SC.C.clauseEvals} 대 ${SC.C.clauseOnly.clauseEvals}) [C38]. 우리 말로 바꾸면, 메타데이터가 먼저인 까닭은 결과가 아니라 비용이다. 결과는 두 층의 논리곱이라 순서와 무관하다.`,
  ] },
  { title: '질문 2-2: 메타데이터와 조건구는 무엇으로 가르나', body: [
    '경계 규칙은 한 줄이다. **그 단계 안의 어떤 액션도 바꿀 수 없는 것(단계, 선언된 유형 축 값, 대지 칸, 요구 그래프)만 보는 조건은 메타데이터에, 액션이 바꾸는 것(실, 라벨, 기술자)을 하나라도 보는 조건은 조건구에 적는다.** 이것은 D-058 의 나눔(입력 = 명사, 상태 = 라벨, 계산값 = 기술자)을 거르기 층에 그대로 옮긴 것이다 [C19]. 메타데이터는 입력만 보므로 단계에 들어갈 때 한 번 판정해도 단계 끝까지 참이고, 조건구는 상태를 보므로 D-108 대로 거는 순간 판정해야 한다 [C5].',
    `같은 조건을 양쪽에 적으면 상태를 보는 조건만 결과가 갈린다(그림 5, 표 6). 장면 A 에서 R11 을 반복해 걸면 실 여덟이 51.84 ㎡ 둘로 합쳐진다. "면적 30 ㎡ 초과 실이 있다" 를 R10 의 메타데이터에 두면 단계에 들어갈 때 거짓이었으므로 R10 은 이 단계 내내 후보에 오르지 못한다. 조건구에 두면 바로 대상 ${R.same.after.R10.targets} 개로 올라온다. R11 은 거꾸로 메타데이터로는 대상 없이 남아, 걸면 D-111 대로 건너뜀과 알림만 남긴다. 대지 경사처럼 입력만 보는 조건은 어느 쪽에 두어도 같았다 [C7, C39]. 그러니 "양쪽에 적어도 되나" 의 답은 "입력만 보는 조건이면 결과는 같고 비용만 다르다, 상태를 보면 메타데이터에 두는 순간 틀린다" 이다.`,
    { figure: 'F5' },
    { table: T5 },
    '규칙이 흔들린 자리는 형식 축 값이다. 윤곽·몸통 깊이·높이 비는 #89 에서 기술자로 계산하는 값이다 [C24]. 그런데 매스 단계에서는 빼기 한 번이 점을 고리로 바꾸고, 평면 단계에서도 덧붙이기 두 번이 점을 판으로 바꾼다(그림 6) [C18, C40]. 같은 "윤곽 = 점" 이 계산값으로는 상태이고, 사람이 형식 기록에 적은 선언값으로는 입력이다. D-121 은 매스의 윤곽 같은 값을 "결과에서 계산해 검사와 검색에만" 쓴다고 했고, D-117 은 형식 이름을 기록 한 줄로 적는다 [C17, C18]. 그래서 이 보고서는 적용 유형 메타데이터가 선언값(형식 기록)만 읽고, 계산값과 선언값이 어긋나면 결과구처럼 알림을 내자고 제안한다(결정 나). 계산값으로 거르고 싶으면 그 조건은 조건구에 적는다.',
    { figure: 'F6' },
    '흔들린 자리는 둘 더 있다. 첫째, 대지 조건 가운데 건물과 대지의 관계를 보는 것(예: 남쪽 바깥 변에서 대지 경계까지 3.6 m 이상 남았다)은 대지 칸을 읽지만 건물이 바뀌면 함께 바뀐다. 규칙대로라면 하나라도 상태를 보므로 조건구다. 둘째, 요구 그래프는 입력이지만 실에 붙은 req 대응(D-112)은 쪼개기·합치기가 바꾸는 상태다. "요구에 현관 노드가 있다" 는 메타데이터, "현관 노드에 대응한 실이 있다" 는 조건구다 [C19, C26]. 우리 분류에서는 두 경우 모두 규칙의 "하나라도" 가 판정을 지켰다.',
  ] },
  { title: '우리 형식 언어에 주는 것', body: [
    '액션 객체는 새 품사를 만들지 않는다. 메타데이터 넷은 입력 명사(대지, 요구 그래프, 형식 기록)와 단계를 읽는 술어이고, 조건구는 기술자와 라벨을 읽는 술어다. 둘 다 D-058 의 "기술자 + 비교 + 논리 연산" 꼴로 적힌다 [C19]. 유형 = 불변식 + 생성 복합 액션(D-038)에 비추면, 유형 카드의 생성 복합 액션도 이 객체이고, 유형 카드가 스스로 갖는 축 값은 그 복합 액션의 적용 유형 메타데이터가 된다 [C20].',
    '메타데이터는 탐색이 후보를 만들 때만 쓰고 사람이 직접 거는 것은 막지 않는 것이 맞다고 본다. ADR-0003 결정 7 과 D-108 은 사람의 편집을 막지 않고 알린다는 쪽이고, IFC 도 인스턴스가 유형 값을 덮는 길을 열어 둔다 [C5, C33]. 사람이 단계 밖의 액션을 걸면 기록에 그대로 남기고 "이 액션의 적용 단계가 아니다" 라는 알림을 낸다(결정 다). 평가와 점수는 #95 가 맡으므로 여기서는 다루지 않았다.',
  ] },
];

const conclusion = [
  '**액션 객체 v0 은 유형 칸 12 + 인스턴스 칸 10 이고, 세 구 밖에 더한 칸은 모두 이미 정한 결정이나 책임자 의견에서 왔다.** ADR-0003 의 일곱 칸은 남김없이 들어가고, #81 의 액션 13행은 필수 칸을 모두 채웠다. 새로 필요했던 것은 건 주체와 부모 줄 둘이다. 그래서 우리에게는 스키마를 쓸 때 칸을 새로 발명하기보다 이 표를 정의서 일괄에 옮기는 일이 남는다(결정 가).',
  `**거르기는 두 층이고, 경계는 "그 단계의 액션이 바꿀 수 있는 것을 보나" 다.** 같은 13개가 장면 셋에서 ${nA}·${nB}·${nC} 개로 서로 다르게 남았고, 두 층 가운데 하나만 대면 걸 수 없는 액션이 후보에 섞였다. 상태 조건을 메타데이터에 적으면 후보 목록이 틀린다. 그래서 메타데이터 칸에는 입력 명사와 단계만 쓰게 하는 검사가 정의서에 들어가야 한다.`,
  '**형식 축 값은 선언값과 계산값 두 얼굴을 갖는다.** 매스·평면 액션 하나가 윤곽 값을 바꾸므로, 적용 유형 메타데이터는 형식 기록의 선언값만 읽고 어긋남은 알림으로 둔다(결정 나). 이것은 #89-가(축 값 묶음)가 정해지면 바로 칸 값이 되고, 정해지지 않아도 칸의 자리는 그대로다.',
  '남은 일은 셋이다. 13개로는 탐색 상한·시드·범위가 빈 채로 남아, 탐색이 들어오는 카드에서 다시 채워 봐야 한다. 단계 이름(질서·매스·평면·개구부)은 시험 표기라 로드맵의 단계와 맞춰야 한다. 그리고 사람이 단계 밖 액션을 건 기록이 다시 펼칠 때 어떻게 보이는지는 시험하지 않았다.',
].map(fix);

const data = {
  id: 'R-2026-12-22-action-object-filter',
  title: '액션 객체 스키마 v0: 메타데이터는 "후보가 되나", 조건구는 "무엇에 거나"',
  date: '2026-12-22', dept: 'research', issue: 94,
  summary: [
    `액션 객체 칸 목록 v0 을 22칸(유형 12, 인스턴스 10)으로 적었다. 세 구 밖에 전제·펼침·결과 칸 꼴·판, 메타데이터 넷(단계·유형·대지·요구), 건 주체·부모 줄·범위·결과 칸을 더했다. ADR-0003 의 일곱 칸은 남김없이 들어간다.`,
    `#81 표 1 의 액션 13행은 필수 칸을 모두 채웠고, 범위·시드·탐색 상한·부모 줄은 0행이 썼다. 액션이 아닌 R14~R16 은 작용구와 건 주체가 비어 빠진다.`,
    `거르기 시험(actions.mjs, 6/6): 같은 13개가 장면 셋에서 메타데이터 → 조건구 순으로 ${SC.A.steps.map((x) => x.ids.length).join('→')} / ${SC.B.steps.map((x) => x.ids.length).join('→')} / ${SC.C.steps.map((x) => x.ids.length).join('→')} 로 남고 목록이 다르다. 조건구만 대면 ${SC.A.clauseOnly.ids.length}·${SC.B.clauseOnly.ids.length}·${SC.C.clauseOnly.ids.length} 개.`,
    '경계 규칙: 그 단계의 액션이 바꿀 수 없는 것(단계·선언된 유형·대지·요구)만 보면 메타데이터, 바꾸는 것을 하나라도 보면 조건구. 상태 조건을 메타데이터에 두면 후보가 틀린다(R10). 흔들린 곳은 형식 축 값(빼기·덧붙이기가 윤곽을 바꿈) → 선언값만 읽자.',
    `주장 ${claims.length}개: 원문확인 ${claims.filter((x) => x.grade === '원문확인').length} / 2차자료 ${claims.filter((x) => x.grade === '2차자료').length} / 추정 ${claims.filter((x) => x.grade === '추정').length}. 결정 요청 넷((가) 칸 목록 + 경계 규칙이 가장 중요, A등급 대기).`,
  ],
  abstract: fix(`이 보고서는 12-18 회의에서 책임자가 말한 "조건구와 작용구를 속성으로 갖고 메타데이터로 걸러지는 액션 객체" 를 칸 목록으로 적고, 그 칸으로 실제로 걸러 보았다. ADR-0003 의 유형·인스턴스 나눔과 일곱 칸, #81 의 문장 꼴, PDDL 의 행위 정의, CGA 의 조건 규칙과 속성, IFC 의 IfcTypeObject 를 나란히 읽어 22칸(유형 12, 인스턴스 10)을 제안했다. #81 표 1 의 액션 13행은 이 칸을 모두 채웠고, 액션이 아닌 3행은 작용구와 건 주체가 비어 빠졌다. 같은 13개를 단계·유형·대지가 다른 장면 셋에 대고 메타데이터 넷(단계 → 유형 → 대지 → 요구) → 조건구 순서로 거르자 ${nA}·${nB}·${nC} 개가 서로 다른 목록으로 남았다. 경계 규칙은 "그 단계의 액션이 바꿀 수 없는 입력만 보면 메타데이터, 바꾸는 상태를 하나라도 보면 조건구" 다. 같은 조건을 양쪽에 적으면 입력 조건은 결과가 같고 상태 조건은 후보 목록이 틀어졌다. 규칙이 흔들린 곳은 형식 축 값으로, 빼기·덧붙이기 한 번이 윤곽 값을 바꾸므로 메타데이터는 형식 기록의 선언값만 읽자고 제안한다 [C1, C9, C27, C33, C36~C40].`),
  questions: [
    '액션 객체는 어떤 칸을 갖나. #81 표 1 의 16행을 그 칸에 적으면 남거나 모자라는 칸은 무엇인가.',
    '메타데이터에 적을 것과 조건구에 적을 것을 무엇으로 가르나. 같은 조건을 양쪽에 적을 수 있을 때 후보 목록이나 결과가 달라지나.',
  ],
  sections: sections.map((s) => ({ ...s, body: s.body.map((b) => (typeof b === 'string' ? fix(b) : b.table ? { table: { ...b.table, caption: fix(b.table.caption) } } : b)) })),
  conclusion,
  method: '카드 #94 본문, 책임자 의견(ops/owner-notes.md 표준과 엔진·요소와 디자인), ADR-0003·0034·0036·0037·0039·0040·0041·0042·0044·0047, #81 보고서(표 1, sentence.mjs), #89·#90 보고서(표 1, decisions.md), #65·#60 보고서 요약을 읽었다. 바깥 자료는 PDDL 1.2 매뉴얼(에든버러 대학 사본), CityEngine 도움말 두 쪽, IFC2x3 IfcTypeObject(LBL 사본)를 직접 열었고, IFC4 의 덮어쓰기 문장은 IfcOpenShell 문서의 재수록으로 확인했다. actions.mjs 는 #81 sentence.mjs 의 3.6 m 칸 모델과 기술자를 빌려 13개 액션 객체, 장면 셋, 두 층 거르기, 같은 조건 양쪽 시험, 윤곽 판정을 계산하고 results.json 을 쓴다. actions.test.mjs 가 표와 그림의 수치를 지킨다(node --test 6/6). gen.mjs 가 data.json 을 만든다.',
  sources, claims: claims.map((x) => ({ ...x, claim: fix(x.claim) })),
  figures: F.map((f) => ({ ...f, caption: fix(f.caption) })),
  limitations: [
    '메타데이터 값(표 2)은 원전에서 읽은 것이 아니라 이 카드의 시험 판정이다. 유형 축 값은 #89-가·#90-가 가 보류여서 시험 표기다.',
    '장면 셋은 3.6 m 칸 모델의 가상 장면이다. 실제 평면에서 조건구 대상 수는 더 크고, 기술자(깊이, 어긋남)는 이 시험에서 줄여 계산했다.',
    '단계 이름(질서·매스·평면·개구부)은 시험 표기다. 로드맵(ADR-0049)의 단계와 맞추지 않았다.',
    'buildingSMART 의 IFC 4.3 IfcTypeObject 페이지는 이번 실행에서 열리지 않았다(접속 승인 시간 초과). 덮어쓰기 문장은 IfcOpenShell 재수록(2차자료)으로 확인했다.',
    'PDDL 1.2 매뉴얼은 에든버러 대학 강의 사본의 텍스트 변환을 읽었고 일부가 깨져 있었다. 위치는 절 번호로 적었다.',
    '탐색(MAP-Elites, 트리 탐색), 표면 문법, 평가 점수는 범위 밖이다. 남은 후보 중 무엇을 고르는지는 보지 않았다.',
  ],
  next: [
    '메타데이터·조건구 경계 검사기 v0: 정의서의 메타데이터 칸이 입력 명사와 단계만 읽는지 정적으로 검사하고, 선언값과 계산값의 어긋남 알림을 시험한다(형식 기록 D-117 과 함께).',
    '탐색이 들어온 기록에서 빈 칸 채우기: 시드·탐색 상한·범위·부모 줄을 실제로 쓰는 복합 액션(유형 카드의 생성 복합 액션) 하나를 객체로 펼쳐 기록과 다시 펼침을 본다.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', claims.length, 'claims', F.length, 'figures');
