#!/usr/bin/env node
// #70 보고서 생성: notch.mjs 계산 → results.json + data.json(본문·도판·표). 보고서 도판 파이프라인(0단계), 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { all, SCENES, EPS, W_MIN, rect } from './notch.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'notch.mjs')]); // results.json
const A = all();
const r3 = (v) => Math.round(v * 1000) / 1000;
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const R3 = (pts) => pts.map((p) => [r3(p[0]), r3(p[1])]);

// ---------- 그리기 도우미 ----------
// 창(직사각형)으로 다각형 자르기(Sutherland–Hodgman)
function clip(P, [x0, y0, x1, y1]) {
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]]];
  let out = P;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[(i - 1 + inp.length) % inp.length], b = inp[i];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b));
    }
    if (!out.length) break;
  }
  return out;
}
const bboxOf = (polys) => { const q = polys.flat(); return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))]; };
const inter = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const ok = (r) => r[2] - r[0] > 1e-9 && r[3] - r[1] > 1e-9;
const tx = (at, text, extra = {}) => ({ kind: 'text', at: R3([at])[0], text, size: 's', role: 'note', ...extra });
const box = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', role, points: rect(x0, y0, x1, y1) });
const arrow = (points, role = 'note', extra = {}) => ({ kind: 'arrow', points: R3(points), role, ...extra });

// 판 결과 한 칸: 바깥 윤곽 = 매스, 구멍 = 공간 + 너머선, 홈·쪼갬 자리 = 강조 영역, 판 밖 빼기 = 흔적
function slab(key, win, { pre = true, cols = false, srcAccent = false } = {}) {
  const S = SCENES[key] || SCENES[key.replace('raw', '')], R = A[key], sh = [];
  const P = (pts, role, extra = {}) => { const c = clip(pts, win); if (c.length >= 3) sh.push({ kind: 'polygon', role, points: R3(c), ...extra }); };
  if (pre) for (const b of [...S.base, ...(S.adds || []).map((a) => a.poly)]) P(b, 'ghost');
  for (const o of R.outer) P(o.points, 'mass');
  for (const h of [...R.holes.flatMap((h) => h.loops), ...R.touch.map((t) => t.points)]) { P(h, 'space'); P(h, 'beyond'); }
  const gb = bboxOf([...S.base, ...(S.adds || []).map((a) => a.poly)]);
  for (const s of R.subs) {
    const c = R.cls[s.id].cls, r = bboxOf([s.poly]);
    if (['홈', '홈(점)', '쪼갬'].includes(c)) { const z = inter(r, gb); if (ok(z)) P(rect(...z), 'zone'); }
    if (c === '밖') P(s.poly, 'ghost');
    if (srcAccent && s.kind === 'cut') P(s.src, 'accent');
    if (cols && s.kind === 'join') P(s.src, 'beyond');
  }
  return sh;
}
const panel = (title, win, shapes) => ({ title, width: r3(win[2] - win[0]), height: r3(win[3] - win[1]), shapes: shapes.map((s) => {
  const o = { ...s }, d = (p) => [r3(p[0] - win[0]), r3(p[1] - win[1])];
  if (o.points) o.points = o.points.map(d);
  if (o.at) o.at = d(o.at);
  if (o.textAt) o.textAt = d(o.textAt);
  return o;
}) });
const axes = (win) => [0, 6, 12].map((x) => ({ kind: 'polyline', role: 'axis', points: [[x, win[1] + 0.2], [x, win[3] - 0.2]] }))
  .concat([0, 4.5, 9].map((y) => ({ kind: 'polyline', role: 'axis', points: [[win[0] + 0.2, y], [win[2] - 0.2, y]] })));

// =====================================================================
// F1 계산 순서와 분류 (개념도)
// =====================================================================
const STEPS = [
  ['1 원본', 'base · adds', 'cuts · joins'],
  ['2 전처리', 'cuts: 판 끝 ref', 'joins: ε · 띠 정리'],
  ['3 불리언', 'base ∪ adds', '− cuts − joins'],
  ['4 순환 읽기', '조각 · 바깥 · 안쪽', '점 닿음 묶기'],
  ['5 분류', '구멍 · 홈 · 홈(점)', '쪼갬 · 밖'],
  ['6 파생 칸', 'outline · holes', 'notches · pieces'],
];
const F1s = [];
STEPS.forEach(([h, t1, t2], i) => {
  const col = i % 3, row = Math.floor(i / 3), x0 = 0.3 + col * 5.6, y1 = 7.3 - row * 4.2, y0 = y1 - 2.8;
  const hi = i === 1 || i === 4;
  F1s.push(box(x0, y0, x0 + 4.8, y1, hi ? 'zone' : 'mass'), tx([x0 + 2.4, y0 + 2.05], h, { size: 'l', role: hi ? 'accent' : 'note' }), tx([x0 + 2.4, y0 + 1.1], t1), tx([x0 + 2.4, y0 + 0.5], t2));
  if (col < 2) F1s.push(arrow([[x0 + 4.9, y0 + 1.4], [x0 + 5.5, y0 + 1.4]]));
});
F1s.push(arrow([[13.5, 4.4], [13.5, 3.8], [2.7, 3.8], [2.7, 3.2]]));
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 17.0, height: 7.6,
  caption: '그림 1. 이 보고서가 제안하는 판 계산 순서. 사용자가 적는 것은 1(원본)뿐이고 2~6 은 모두 엔진의 계산이다. 파란 두 칸이 이 카드에서 새로 정하는 자리다. 2 전처리: 판 끝을 ref 로 둔 뚫기는 base ∪ adds 의 끝까지 늘리고(결정 요청 D-083), joins 와 판 끝 사이의 ε 이하 틈은 맞추고 최소 폭 미만 띠는 joins 를 늘려 없앤다(D-041, 결정 요청 D-085). 5 분류: 결과의 순환을 보고 빼는 꼴마다 다섯 갈래로 나눈다(결정 요청 D-082). 구멍과 홈은 원본이 아니라 분류 결과다 [C1, C5, C7]. 개념도.',
  shapes: F1s,
};

// =====================================================================
// F2 모서리 기둥은 홈이 된다 (S1, S2)
// =====================================================================
const W2 = [-1.0, -2.3, 13.0, 10.1];
const F2a = [...slab('S1', W2, { pre: false }).filter(() => false), ...axes(W2)];
for (const b of SCENES.S1.base) F2a.push({ kind: 'polygon', role: 'beyond', points: R3(b) });
for (const j of SCENES.S1.joins) F2a.push({ kind: 'polygon', role: 'cut', points: R3(j.poly) });
F2a.push(tx([0.9, -0.85], 'JA1'), tx([6.9, -0.85], 'JA2'), tx([6.95, 5.1], 'JB2'), tx([6, 9.75], '0점 선 = 판 끝'));
const F2b = [...slab('S1', W2), tx([0, -0.85], '홈', { role: 'accent' }), tx([6, -0.85], '홈', { role: 'accent' }), tx([6.9, 5.1], '구멍')];
const F2c = [...slab('S2', W2), tx([-0.75, 1.0], '홈', { role: 'accent' }), tx([6.9, 0.55], '구멍'), tx([6.9, 5.1], '구멍'), tx([3, -1.1], 'adds A1 1.50')];
const F2 = {
  id: 'F2', view: 'plan', wide: true,
  caption: `그림 2. 모서리 기둥 자리는 구멍이 아니라 홈이 된다. 격자 x 0·6·12, y 0·4.5·9 에 0.60 각 철골 기둥 아홉이 판을 관통한다(joins). 같은 축척. (a) 입력: 판 base 는 받침 열의 0점 선, 곧 기둥 바깥 면이다(D-035). 그래서 바깥 기둥 여덟의 바깥 면이 판 끝과 한 선에 놓인다. (b) 판 = base − joins: 모서리 넷과 변 넷의 빼기가 바깥 윤곽을 바꾼다(파란 칸 = 홈). 바깥 윤곽은 하나, 꼭짓점 4 → 28 이고 가운데 JB2 만 안쪽 순환(구멍)이다. 판 ${f2(A.S1.gross)} → ${f2(A.S1.area)} m² [C17]. (c) 남쪽에 adds 1.50 을 덧붙이면 같은 joins 가운데 JA2 가 구멍으로 바뀐다. 모서리 JA1·JA3 은 남쪽은 덮였지만 서쪽·동쪽 판 끝에 닿아 여전히 홈이다. 판 ${f2(A.S2.area)} m² [C18]. 흐린 선은 빼기 전 base·adds. 계산 notch.mjs 장면 S1·S2, 시험 notch.test.mjs.`,
  panels: [panel('기둥 9 과 0점 판', W2, F2a), panel('판: 홈 8 · 구멍 1', W2, F2b), panel('남쪽 adds: 홈 7 · 구멍 2', W2, F2c)],
};

// =====================================================================
// F6 모서리 확대 (S1 JA1, S2 JA1, S2 JA2): 같은 축척
// =====================================================================
const W6a = [-1.0, -1.0, 1.2, 1.2], W6c = [4.9, -1.0, 7.1, 1.2];
const colOut = (key, ids) => A[key].subs.filter((s) => ids.includes(s.id)).map((s) => ({ kind: 'polygon', role: 'beyond', points: R3(s.src) }));
const F6 = {
  id: 'F6', view: 'plan', wide: true,
  caption: `그림 6. 그림 2 의 모서리를 확대했다(같은 축척, 창 2.2 × 2.2 m). 회색 = 판, 파란 칸 = 홈, 흰 칸 = 구멍, 흐린 선 = 빼기 전 판 끝, 가는 선 = 기둥 단면. (a) 0점 판의 모서리 JA1: 기둥 바깥 두 면이 판 끝과 한 선이라 빼기가 바깥 윤곽을 바꾸고, 판 모서리 꼭짓점 하나가 꼭짓점 셋(안으로 꺾인 홈)으로 바뀐다 [C17]. (b) 0점 판의 남쪽 가운데 JA2: 남쪽 면만 판 끝에 닿아 변 가운데 홈(꼭짓점 넷)이 된다. (c) 남쪽에 adds 1.50 을 붙인 뒤의 JA2: 사방이 판이라 안쪽 순환, 곧 구멍이다. (d) 같은 장면의 JA1: 남쪽은 덮였지만 서쪽 판 끝에 닿아 여전히 홈이다 [C18]. 계산 notch.mjs 장면 S1·S2.`,
  panels: [
    panel('0점 판 JA1: 홈', W6a, [...slab('S1', W6a), ...colOut('S1', ['JA1'])]),
    panel('0점 판 JA2: 홈', W6c, [...slab('S1', W6c), ...colOut('S1', ['JA2'])]),
    panel('adds 뒤 JA2: 구멍', W6c, [...slab('S2', W6c), ...colOut('S2', ['JA2'])]),
    panel('adds 뒤 JA1: 홈', W6a, [...slab('S2', W6a), ...colOut('S2', ['JA1'])]),
  ],
};

// =====================================================================
// F3 뚫기의 분류: 홈 · 구멍 · 한 구멍 · 밖 / 점 닿음 / 쪼갬 (S3, S5, S6)
// =====================================================================
const W3 = [-0.8, -1.0, 14.4, 10.3];
const F3a = [...slab('S3', W3, { srcAccent: true }), tx([9, 10.05], '홈', { role: 'accent' }), tx([3, 4.5], '구멍'), tx([8.8, 4.05], '한 구멍'), tx([13.5, 4.5], '밖')];
const F3b = [...slab('S5', W3, { srcAccent: true }), tx([7.4, 3.9], '홈(점)', { role: 'accent' }), tx([3.4, 1.0], '한 구멍'), tx([8.6, 6.7], '(8.3, 6.3)', { anchor: 'start' })];
const F3c = [...slab('S6', W3), tx([2.7, 4.5], '조각 1'), tx([9.3, 4.5], '조각 2'), tx([6, 10.0], '쪼갬', { role: 'accent' })];
const F3 = {
  id: 'F3', view: 'plan', wide: true,
  caption: `그림 3. 사용자가 그린 뚫기(파란 굵은 선)를 결과의 순환으로 분류한다. 같은 축척. (a) 다섯 뚫기: 북쪽 판 끝을 0.5 넘긴 계단 구멍 O1 은 바깥 윤곽을 바꾸므로 홈, 아트리움 O2 는 구멍, 겹친 O3·O4 는 안쪽 순환 하나라 한 구멍(holes 한 칸, 출처 둘), 판 밖 O5 는 뺀 면적이 0 이라 경고만 낸다 [C20]. (b) ㄱ자 판의 안쪽 모서리 (8.3, 6.3)에 꼭짓점만 닿는 O1 은 홈(점) + 경고, 꼭짓점에서 서로 닿는 O2·O3 은 한 구멍 + 경고다. 점에서 닿은 순환은 IFC 구멍 명제(만나지 않음)를 어기므로 따로 두지 않고 한 루프로 묶는다(결정 요청 D-082) [C10, C21]. (c) 판을 가로지르는 1.20 폭 뚫기는 판을 두 조각으로 쪼갠다(${f2(A.S6.area)} m²). 한 판에 조각 둘 + 경고로 둔다(결정 요청 D-084) [C22]. 계산 notch.mjs 장면 S3·S5·S6.`,
  panels: [panel('뚫기 다섯', W3, F3a), panel('점 닿음', W3, F3b), panel('쪼갬', W3, F3c)],
};

// =====================================================================
// F4 판 끝까지 가는 뚫기를 적는 법 (S4a~S4e)
// =====================================================================
const W4 = [6.7, 7.3, 11.3, 10.6];
const lab = (key) => (A[key].cls.O1.cls === '홈' ? tx([9, 8.3], '홈', { role: 'accent', size: 'l' }) : tx([9, 8.3], '구멍', { size: 'l' }));
const dimV = (y0, y1, text) => ({ kind: 'dim', points: [[10.5, y0], [10.5, y1]], offset: 0.35, text });
const F4p = [
  ['맞닿게', 'S4a', []],
  ['맞닿게 + adds 0.30', 'S4b', [dimV(9.3, 9.6, '0.30')]],
  ['0.5 넘김 + adds 0.30', 'S4c', []],
  ['0.5 넘김 + adds 1.00', 'S4d', [dimV(9.8, 10.3, '0.50')]],
  ['ref 판 끝 + adds 1.00', 'S4e', [tx([9, 9.8], '늘림 1.00', { role: 'accent' })]],
].map(([t, k, extra]) => panel(t, W4, [...slab(k, W4, { srcAccent: true }), lab(k), ...extra]));
const F4 = {
  id: 'F4', view: 'plan', wide: true,
  caption: '그림 4. 북쪽 판 끝의 계단 뚫기 3.00 × 1.50 을 세 가지로 적고 북쪽에 adds 를 덧붙였다(창 x 6.7~11.3). 파란 굵은 선은 사용자가 적은 뚫기, 파란 칸은 홈, 회색 칸은 구멍. (a) 판 끝에 맞닿게 그리면 홈이다. (b) 같은 뚫기에 adds 0.30 을 붙이면 판 띠 0.30 이 남아 구멍으로 뒤집힌다. (c) 판 끝을 0.5 넘겨 그리면 adds 0.30 까지는 홈으로 남지만 (d) adds 1.00 이면 0.50 띠가 남아 구멍이 된다. (e) 뚫기의 북쪽 변 ref 를 판 끝(base ∪ adds 의 끝)으로 두면 전처리가 그 변을 판 끝까지 1.00 늘려 홈이 유지된다 [C23]. 넘김 길이로 의도를 적는 방법은 덧붙이는 길이가 넘김보다 커지는 순간 깨진다. 결정 요청 D-083. 계산 notch.mjs 장면 S4a~S4e.',
  panels: F4p,
};

// =====================================================================
// F5 가는 띠와 문턱값 (S7raw, S7)
// =====================================================================
const W5 = [-0.45, 5.6, 0.45, 6.35];
const col3 = { kind: 'polygon', role: 'beyond', points: rect(-0.15, 5.85, 0.15, 6.15) };
const F5a = [...slab('S7raw', W5, { pre: false }), col3, { kind: 'polygon', role: 'accent', points: rect(-0.2, 5.85, -0.15, 6.15) }, { kind: 'dim', points: [[-0.2, 5.85], [-0.15, 5.85]], offset: -0.12, text: '0.05' }, tx([0.02, 5.75], 'J3 (H-300)')];
const F5b = [...slab('S7', W5, { pre: false }), col3, tx([0.02, 5.75], 'J3 늘림 0.05', { role: 'accent' })];
const F5 = {
  id: 'F5', view: 'plan',
  caption: `그림 5. #58 이 찾은 가는 띠를 D-041 로 정리한다(모서리 1B 확대). 축 1 열에 H-400(0.40 각)과 H-300(0.30 각)이 섞여 0점 선이 열 최대 반폭 0.20 에 놓이므로, H-300 기둥 J3 의 왼쪽에 폭 0.05 의 판 띠(파란 굵은 칸)가 남는다 [C14, C24]. (a) 정리 없음: 판 ${f2(A.S7raw.area)} m². (b) 띠 폭 0.05 < 최소 폭 ${W_MIN.toFixed(2)} 이므로 전처리가 J3 를 판 끝까지 0.05 늘려 홈으로 합친다. J4 도 같다. 판 ${f2(A.S7.area)} m², 빠진 띠 둘 = 0.030 m² 로 #58 계산과 같다. 문턱값은 결정 요청 D-085. 계산 notch.mjs 장면 S7.`,
  panels: [panel('띠 그대로', W5, F5a), panel('D-041 정리', W5, F5b)],
};

// =====================================================================
// 표
// =====================================================================
const order = ['R53', 'R53d', 'S1', 'S2', 'S3', 'S4a', 'S4b', 'S4c', 'S4d', 'S4e', 'S5', 'S6', 'S7raw', 'S7', 'S8', 'S9'];
const clsStr = (R) => Object.entries(R.cls).map(([id, v]) => `${id} ${v.cls}`).join(', ');
const tableScenes = {
  caption: `표 2. 시험 장면 ${order.length}개의 계산 결과(notch.mjs → results.json, 시험 notch.test.mjs 10개). 면적은 m², 칸 넓이의 합이라 직교 다각형에서 정확하다. 판 끝 base ∪ adds 의 넓이 → 결과. ε = ${EPS}, 최소 폭 = ${W_MIN.toFixed(2)}(제안)`,
  head: ['장면', '내용', '면적', '조각', '분류', '경고 · 전처리'],
  rows: order.map((k) => { const R = A[k]; return [k, R.title, `${f2(R.gross)} → ${f2(R.area)}`, String(R.pieces), clsStr(R), [...R.warn, ...R.notes.filter((n) => !n.kind.includes('경고')).map((n) => `${n.id} ${n.kind} ${n.dir} ${n.g}`)].join(' / ') || '-']; }),
};
const tableCls = {
  caption: '표 1. 빼는 꼴(cuts·joins 한 항목)의 분류. 위에서부터 묻고 처음 맞는 칸에서 멈춘다. 분류는 저장하지 않는 계산값이다(제안, 결정 요청 D-082)',
  head: ['분류', '판정', '판의 칸에서', '엔진 동작'],
  rows: [
    ['밖', 'base ∪ adds 에서 뺀 넓이 0', '어디에도 들지 않음', '경고(뚫기가 판 밖)'],
    ['쪼갬', '이 꼴을 빼면 조각 수가 는다', '바깥 윤곽이 둘 이상(pieces)', '경고. 판은 하나로 둔다(결정 요청 D-084)'],
    ['홈', '이 꼴의 경계가 바깥 순환에 길이 > ε 로 놓인다', 'outline.points(바깥 윤곽)에 든다. notches 에 출처로 적힌다', '없음'],
    ['홈(점)', '안쪽 순환이 바깥 순환과 꼭짓점만 나눈다', '바깥 윤곽에 합친다(한 루프)', '경고(점 닿음)'],
    ['구멍', '이 꼴의 경계가 안쪽 순환에만 놓인다', 'holes 의 한 칸. 출처 목록(from)을 단다. 닿은 구멍끼리는 한 칸', '구멍끼리 점 닿음이면 경고'],
    ['가려짐', '다른 꼴에 덮여 경계를 만들지 않는다', '어디에도 들지 않음', '없음'],
  ],
};
const tableDef = {
  caption: '표 3. 슬래브 정의서 칸 제안(v0.5 → v0.6 후보). 모두 결정 전이다. 원본 칸은 cuts(개구부)와 joins 의 원본(기둥 위치)뿐이고 나머지는 파생이다',
  head: ['칸', 'v0.5', '제안', '근거'],
  rows: [
    ['holes', '빼기 뒤 결과의 내부 루프. 바깥 윤곽에 닿는 빼기는 홈', '파생 출력 {loops, from}. 바깥 순환과 닿지 않고 서로 닿지 않음(점 닿음은 묶음)이 계산으로 보장된다. 사용자가 적지 않는다', 'C1, C10, C21, 결정 요청 D-082'],
    ['notches (새 파생 칸)', '없음(홈은 outline.points 에 섞임)', '홈이 된 빼기 목록 {from, cls: 홈 | 홈(점)}. 자연어·도면 주석이 읽는다', 'C17, C20, 결정 요청 D-082'],
    ['pieces (새 파생 칸)', '없음', '결과 조각 수. 1 이 아니면 경고. outline.points 는 조각마다 바깥 윤곽 하나', 'C22, 결정 요청 D-084'],
    ['cuts', 'host 가 이 판인 개구부 목록', '그대로(원본). 판 끝에 닿거나 넘어도 된다. 개구부 변의 ref 로 판 끝(base ∪ adds 의 끝)을 둘 수 있다', 'C8, C23, 결정 요청 D-083'],
    ['joins 전처리', 'D-041 B, 문턱값 미정', 'ε 0.005 이하 틈은 맞춤, ε < 띠 < 0.10 은 joins 를 늘려 홈으로. cuts 의 띠는 경고만', 'C7, C24, C25, 결정 요청 D-085'],
  ],
};

// =====================================================================
// 본문
// =====================================================================
const art = {
  id: 'R-2026-12-17-slab-edge-notch',
  title: '판 가장자리에 닿는 빼기: 구멍과 홈을 어떻게 계산하고 적나',
  date: '2026-12-17',
  dept: 'research',
  issue: 70,
  summary: [
    `판 = base ∪ adds − cuts − joins 를 직교 다각형에서 정확히 계산하는 시험(notch.mjs, 장면 ${order.length}개, 시험 10개)으로 빼는 꼴마다 구멍·홈·홈(점)·쪼갬·밖을 갈랐다.`,
    `모서리·가장자리 기둥 여덟은 홈, 가운데 하나만 구멍(${f2(A.S1.gross)} → ${f2(A.S1.area)} m²). 남쪽에 adds 를 붙이면 남쪽 가운데만 구멍으로 바뀌고 모서리는 옆 변 때문에 홈으로 남는다. #58 의 #53 값(39.33·68.53)과 같다.`,
    'holes 칸 제안: 사용자가 적지 않는 파생 출력 {loops, from}. 원본은 cuts·joins 뿐이고 구멍·홈은 결과 순환으로 분류한다. 점 닿음은 한 루프로 묶어 IFC 구멍 명제를 지킨다.',
    '판 끝에 맞닿게 그린 뚫기는 adds 를 붙이면 구멍으로 뒤집힌다. 개구부 변의 ref 를 판 끝으로 두면 홈이 유지된다. 쪼개진 판은 한 판 + 경고.',
    'D-041 문턱값 제안: ε 0.005 맞춤, 최소 폭 0.10(#58 의 0.05 띠 둘이 정리되어 40.14 → 40.11). 결정 요청 4건(D-082~D-085).',
  ],
  abstract: `슬래브 정의서 v0.5 는 판을 base ∪ adds − cuts − joins 로 두고 holes 를 빼기 뒤의 내부 루프로 바꿨지만, 빼기가 판 끝에 닿을 때 결과를 어떻게 계산하고 적는지는 비워 두었다. 이 보고서는 그 계산을 직교 다각형에서 실제로 해 보았다. 모든 꼭짓점 좌표로 격자를 압축해 칸마다 안팎을 정하고, 칸 집합에서 면적·조각·경계 순환을 읽은 뒤, 빼는 꼴마다 결과의 어느 순환에 경계를 남겼는지로 구멍·홈·홈(점)·쪼갬·밖을 나눴다. 0점 판에서 모서리와 가장자리 기둥 여덟은 홈, 가운데 기둥 하나만 구멍이었고, #58 이 사각형 교차로 낸 #53 값과 같았다. 판 끝에 맞닿게 그린 뚫기는 덧붙이기 하나로 구멍으로 뒤집혔고, 개구부 변의 ref 를 판 끝으로 둘 때만 홈으로 남았다. 그래서 우리는 holes 를 사용자가 적지 않는 파생 출력으로 바꾸고, 원본은 cuts·joins 로 하나만 두며, 점에서 닿는 순환은 한 루프로 묶어 IFC 구멍 명제를 계산으로 지키자고 제안한다. D-041 의 문턱값은 닿음 ε 0.005, 최소 폭 0.10 m 를 추천한다.`,
  questions: [
    '빼기(cuts·joins)가 판의 바깥 윤곽에 닿을 때 결과를 어떻게 계산하고, 홈을 어떻게 적나.',
    '슬래브 정의서의 holes 칸 규약을 어떻게 고치나.',
  ],
  sections: [
    {
      title: 'holes 규약과 가장자리 빼기가 부딪히는 자리',
      body: [
        '정의서 v0.4 까지 holes 는 cuts 의 윤곽이었고, 바깥 윤곽 안에서 서로·바깥 윤곽과 만나지 않는 내부 루프였다 [C1, C8]. 이 규약은 IFC 의 **구멍 명제**, 곧 IfcArbitraryProfileDefWithVoids 의 안쪽 곡선은 바깥 곡선 안에 있고 서로·바깥 곡선과 만나지 않는다는 비공식 명제를 그대로 옮긴 것이다 [C10].',
        '그런데 지난 카드 둘이 판 끝에 닿는 빼기를 만들었다. #51 은 판 안으로 파고드는 모양을 음수 내밂이 아니라 뚫기(cuts)로 적게 했고 [C3], #53 은 0점 판에서 모서리 철골 기둥 넷의 빼기가 모두 바깥 윤곽에 닿아 구멍이 아니라 **홈**, 곧 바깥 윤곽이 안으로 패인 자리가 된다고 계산했다 [C4]. #51 은 가장자리에 닿는 뚫기의 바깥 경계 재계산을 하지 않았다고 한계에 적었다 [C30].',
        'D-036 은 판 = base ∪ adds − cuts − joins 로 두고 holes 와 바깥 윤곽을 빼기 뒤의 결과에서 계산한다고 정했다 [C5]. 같은 ADR 은 가장자리에 닿는 빼기와 holes 규약이 충돌한다는 것을 감수할 점으로 적었다 [C6]. 정의서 v0.5 의 열린 질문도 cuts 의 홈이 개구부 계약과 맞는지를 이 카드로 넘겼다 [C2]. 개구부 정의서는 여전히 슬래브 개구부가 바깥 윤곽과 만나지 않는다고 적고 있다 [C8].',
        '우리 말로 바꾸면 충돌은 하나다. 원본(사용자가 그린 뚫기, 기둥 위치)은 판 끝에 닿을 수 있는데, 결과 칸(holes)은 닿지 않는 것만 담는다. 그러면 닿는 빼기를 어디에 적고, 닿는지 아닌지를 누가 언제 판정하는지를 정해야 한다.',
        { figure: 'F1' },
      ],
    },
    {
      title: '계산: 격자 압축 불리언과 빼는 꼴의 분류',
      body: [
        '시험은 직교 다각형(변이 축에 나란한 다각형)만 다룬다. base·adds·cuts·joins 의 모든 x·y 좌표로 격자를 압축하면 칸마다 안팎이 한 값이라, 칸 가운데 점 하나로 판정하고 칸 넓이를 더하면 면적이 정확하다 [C17]. 판 칸들을 변으로 이어 **조각**(서로 이어진 판 덩어리)을 세고, 판이 왼쪽에 오도록 경계 변을 이어 순환을 만든다. 넓이가 양수인 순환이 바깥 윤곽, 음수가 안쪽 순환이다.',
        '분류는 결과에서 거꾸로 읽는다. 경계 변마다 바깥 쪽 칸을 덮은 빼는 꼴을 출처로 적어 두면, 어떤 뚫기가 바깥 순환에 경계를 남겼는지(홈), 안쪽 순환에만 남겼는지(구멍)가 바로 나온다 [C20]. 뺀 넓이가 0 이면 밖, 그 꼴을 빼면 조각 수가 늘어나면 쪼갬이다. 순서는 표 1 과 같다. 판정은 원본의 순서와 무관했다. 뚫기 순서를 뒤집어도 면적과 분류가 같았다 [C26].',
        { table: 'cls' },
        '꼭짓점 하나만 나누는 순환은 따로 다룬다. 경계를 이을 때 끼인 꼭짓점에서는 같은 조각에 머무는 변을, 그다음 오른쪽으로 꺾는 변을 고르게 해 순환을 따로 돌린 뒤, 꼭짓점을 나눈 순환을 한 무리로 묶는다. 바깥 순환과 묶인 안쪽 순환은 홈(점), 안쪽 순환끼리 묶이면 한 구멍이다 [C21]. 이렇게 하면 holes 에 남는 순환은 언제나 구멍 명제를 지킨다.',
        { table: 'scenes' },
      ],
    },
    {
      title: '모서리 기둥은 홈이 된다',
      body: [
        '0점 판에서는 바깥 기둥의 바깥 면이 판 끝과 한 선이다. D-035 가 0점 선을 받침 열의 최대 반폭에 놓기 때문이다. 그래서 기둥 아홉이 관통하는 판(그림 2 b)에서 모서리 넷과 변 넷은 홈, 가운데 JB2 하나만 구멍이다. 바깥 윤곽은 하나이고 꼭짓점이 4 에서 28 로 는다 [C17]. #53 한 칸을 같은 코드로 다시 계산하면 홈 4·39.33 m², 둘레 d 1.00 이면 구멍 4·68.53 m² 로 #58 의 사각형 계산과 같다 [C4, C19].',
        { figure: 'F2' },
        '확대하면 홈과 구멍이 바로 갈린다(그림 6). 모서리 기둥 JA1 자리에서는 판 모서리 꼭짓점 하나가 안으로 꺾인 꼭짓점 셋으로 바뀌고, 남쪽 가운데 JA2 자리에서는 판 끝 변 가운데가 안으로 패여 꼭짓점이 넷 는다. 둘 다 바깥 윤곽의 일부이지 holes 의 칸이 아니다 [C17].',
        { figure: 'F6' },
        '덧붙이기는 홈을 구멍으로 바꿀 수 있지만 한 방향만 덮는다. 남쪽에 adds 1.50 을 붙이면 남쪽 가운데 JA2 는 사방이 판이라 구멍이 되고, 모서리 JA1·JA3 은 남쪽이 덮여도 서쪽·동쪽 판 끝에 닿아 홈으로 남는다 [C18]. 우리 분류에서는 이것이 홈을 원본에 적으면 안 되는 이유다. 같은 기둥이 이웃 adds 하나로 홈이 되기도 구멍이 되기도 하므로, 분류는 결과에서 다시 읽어야 한다.',
      ],
    },
    {
      title: '가장자리 뚫기: 홈, 구멍, 점 닿음, 쪼갬',
      body: [
        '사용자가 그린 뚫기도 같은 규칙으로 나뉜다(그림 3 a). 북쪽 판 끝을 0.5 넘긴 계단 구멍 O1 은 홈, 안쪽 아트리움 O2 는 구멍, 겹친 O3·O4 는 안쪽 순환 하나라 holes 한 칸에 출처 둘, 판 밖 O5 는 뺀 넓이가 0 이라 경고만 낸다 [C20]. 개구부 정의서는 슬래브 가장자리 자체는 개구부가 아니라고 적었다 [C9]. 우리 해석으로는 이것과 충돌하지 않는다. 홈은 가장자리가 아니라 가장자리까지 닿은 개구부이고, 원본은 여전히 개구부 하나다.',
        { figure: 'F3' },
        '점에서 닿는 경우는 두 갈래 모두 경고를 낸다. ㄱ자 판의 안쪽 모서리에 꼭짓점만 닿는 뚫기는 홈(점), 서로 꼭짓점만 닿는 두 뚫기는 한 구멍이 된다 [C21]. 뜻 있는 판 조각이 점 하나로 이어지는 일은 실무에서 드물다고 본다(추정). 그래서 엔진은 결과를 지우지 않고 계산하되 사용자에게 알리고, holes 칸은 구멍 명제를 지키는 꼴로만 채운다.',
        '판을 가로지르는 뚫기는 판을 두 조각으로 쪼갠다(그림 3 c). 면적은 그대로 계산되고(109.44 m²) 조각마다 바깥 윤곽이 하나다 [C22]. #69 는 face 가 나뉠 때 새 face 만 새 ID 를 받게 했다 [C28]. 우리 분류에서 판은 face 가 아니라 원본이 있는 물리 요소라, 뚫기 하나가 판의 ID 를 둘로 만들면 뚫기를 지울 때 되돌릴 길이 없다. 그래서 한 판에 조각 둘 + 경고를 추천하고, 판을 둘로 나누는 것은 사용자 액션으로 남긴다. IFC 에서 한 IfcSlab 이 떨어진 솔리드 둘을 가질 수 있는지는 원문으로 확인하지 못했다(추정) [C29].',
      ],
    },
    {
      title: '판 끝까지 가는 뚫기를 적는 법',
      body: [
        '판 끝에 맞닿게 그린 뚫기는 덧붙이기 하나로 구멍으로 뒤집힌다(그림 4 a·b). adds 0.30 을 붙이면 판 띠 0.30 이 남기 때문이다. 판 끝을 0.5 넘겨 그리면 adds 0.30 까지는 홈으로 남지만, adds 1.00 이면 0.50 띠가 남아 다시 구멍이 된다 [C23]. 넘김 길이로 "판 끝까지"라는 뜻을 적는 방법은 덧붙이는 길이가 넘김보다 커지는 순간 깨진다.',
        { figure: 'F4' },
        '개구부 정의서는 슬래브 개구부의 윤곽을 변 목록 {edge, by, ref, d} 로 적는다 [C8]. 우리 제안은 이 ref 에 **판 끝**, 곧 빼기 전의 base ∪ adds 의 경계를 허용하는 것이다. 그러면 전처리가 그 변을 판 끝까지 늘리고(그림 4 e, 1.00 늘림), adds 를 붙이거나 받침 열을 옮겨도 홈이 따라간다 [C23]. 판 끝은 빼기 전 경계라 판 → 개구부 → 판으로 도는 순환 참조가 생기지 않는다. 자연어로는 "판 북쪽 끝에서 1.50 파고든 계단 홈"이 되고, 이 문장이 그대로 DSL 로 되돌아간다.',
        'IFC 로 낼 때도 원본 개구부를 그대로 낼 수 있다고 본다. IfcRelVoidsElement 는 요소 형상에서 개구부 형상을 빼는 차집합이고 [C11], 개구부 종류는 관통(OPENING)과 니치(RECESS)로만 나뉜다 [C12]. 차집합은 개구부가 요소 윤곽 안에 있으라고 요구하지 않으므로 판 끝을 넘는 개구부도 그대로 빼진다고 보지만, 원문으로 다시 확인하지 못했다(추정) [C13]. 판 윤곽을 구멍 있는 단면(IfcArbitraryProfileDefWithVoids)으로 낼 때만 holes 가 구멍 명제를 지켜야 하고, 2절의 묶기가 그것을 보장한다 [C10].',
      ],
    },
    {
      title: '가는 띠와 문턱값',
      body: [
        'D-041 은 관통 기둥과 판 끝 사이에 최소 폭보다 좁은 띠가 남으면 joins 를 판 끝까지 늘려 홈으로 합치기로 하고, 문턱값을 이 카드에 넘겼다 [C7]. #58 의 섞인 열 장면에서는 H-300 기둥 옆에 0.05 띠 둘이 남는다 [C14]. 같은 장면을 이 코드로 계산하면 띠 그대로 40.14 m², 최소 폭 0.10 으로 정리하면 40.11 m² 이고 빠진 띠 둘은 #58 과 같은 0.030 m² 다 [C24].',
        { figure: 'F5' },
        '문턱값은 둘로 나눠 추천한다. 첫째, **닿음 ε** 0.005 m 이하의 틈은 수치 오차로 보고 맞춘다. 정의서 v0.5 의 곡선 근사 허용 오차와 같은 값이라 엔진 기본값이 하나로 남는다 [C16]. #58 이 본 곡선 받침 열의 0.002 m 돌출도 이 안에 든다 [C15]. 모서리 기둥이 판 끝에서 0.003 안쪽에 있는 장면은 홈으로 맞춰졌다 [C25]. 둘째, **최소 폭** 0.10 m 미만의 띠는 joins 를 늘려 홈으로 합친다. 0.10 은 철근 피복과 타설을 생각할 때 그보다 좁은 판 띠가 뜻 있는 조각이 되기 어렵다는 실무 감각이고 원문 근거는 없다(추정) [C27].',
        '사용자가 그린 뚫기에는 같은 정리를 하지 않고 경고만 낸다. 판 끝에서 0.05 떨어진 계단 뚫기는 구멍으로 계산되고 "띠 경고"가 붙는다 [C25]. joins 는 엔진이 기둥에서 만든 파생값이라 고쳐도 원본이 바뀌지 않지만, cuts 는 사용자의 원본이라 엔진이 넓히면 DSL 과 결과가 어긋난다. 의도가 판 끝까지라면 5절의 판 끝 ref 로 적으면 된다.',
        { table: 'def' },
      ],
    },
  ],
  conclusion: [
    '홈은 원본이 아니라 분류 결과다. 같은 기둥이 이웃 adds 하나로 홈이 되기도 구멍이 되기도 하므로 [C17, C18], 엔진은 판 = base ∪ adds − cuts − joins 를 계산한 뒤 결과 순환에서 빼는 꼴마다 구멍·홈·홈(점)·쪼갬·밖을 다시 읽어야 한다. 그래서 우리에게는 원본 칸을 늘리지 않고 파생 칸(holes, notches, pieces)만 늘리는 길이 열린다(결정 요청 D-082).',
    'holes 는 사용자가 적지 않는 파생 출력 {loops, from} 이 된다. 점에서 닿는 순환을 한 루프로 묶으면 holes 는 계산만으로 IFC 구멍 명제를 지키고 [C10, C21], 개구부 정의서의 "바깥 윤곽과 만나지 않음"은 원본(개구부) 쪽에서 지울 수 있다. 그래서 우리에게는 판 끝에 닿거나 넘는 뚫기를 입력 오류로 막지 않아도 된다.',
    '"판 끝까지"라는 뜻은 개구부 변의 ref 로 적어야 편집에 살아남는다 [C23]. 넘김 길이나 맞닿음으로는 adds 하나에 뒤집힌다. 문턱값은 닿음 ε 0.005, 최소 폭 0.10 을 추천하고, 정리는 joins 에만 하고 cuts 에는 경고만 한다 [C24, C25]. 남은 일은 곡선 판 끝(원호·B-스플라인)에서 같은 분류를 DCEL 겹치기(#49)로 돌리는 것, joins 를 IFC 로 낼 때의 꼴, 개구부 정의서 edges 칸 개정(#79 정의서 v0.6)이다.',
  ],
  method: `저장소 안 문서를 직접 읽었다: 슬래브 정의서 v0.5, 개구부·기둥 정의서, ADR-0033·0035·0037 초안, #51 #53 #58 보고서의 주장표·계산 파일. IFC 원문(buildingSMART 문서)은 이번 실행에서 접속이 막혀(프록시 403) 열지 못했고, 이전 카드(#4, #39)의 원문확인 기록을 2차자료로 인용했다. 계산은 notch.mjs(외부 의존성 없음): 직교 다각형의 격자 압축 불리언, 경계 순환 잇기(끼인 꼭짓점은 같은 조각 → 오른쪽 꺾임 순), 꼭짓점 공유 묶기, 빼는 꼴마다 출처 변 길이·조각 수로 분류, cuts 의 판 끝 ref 와 joins 의 ε 맞춤·D-041 띠 정리 전처리. 시험 장면 ${order.length}개, notch.test.mjs 10개(npm test 가 집음). 도판은 gen.mjs 가 계산 결과에서 그린 SVG 폴리곤이다.`,
  sources: [
    { id: 'S1', title: 'ADR-0033 정의서 v0.5 칸 (초안)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0033-definitions-v05-fields.md', kind: '해설' },
    { id: 'S2', title: 'ADR-0035 새 원자: 대지·구역·점 질서·뷰 (초안)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0035-new-atoms-site-zone-point-view.md', kind: '해설' },
    { id: 'S3', title: '슬래브 정의서 EL-IfcSlab-slab v0.5', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/elements/EL-IfcSlab-slab.md', kind: '해설' },
    { id: 'S4', title: '개구부 정의서 EL-IfcOpeningElement-opening', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/elements/EL-IfcOpeningElement-opening.md', kind: '해설' },
    { id: 'S5', title: '#58 보고서 R-2026-12-14-definitions-v05 (calc.mjs, data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-14-definitions-v05', kind: '해설' },
    { id: 'S6', title: '#53 보고서 R-2026-12-13-top-penetration-frame (data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-13-top-penetration-frame', kind: '해설' },
    { id: 'S7', title: '#51 보고서 R-2026-12-13-slab-adds-v05 (data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-13-slab-adds-v05', kind: '해설' },
    { id: 'S8', title: '#39 보고서 R-2026-12-11-definitions-v03 주장 C21 (IFC IfcArbitraryProfileDefWithVoids 원문확인 기록)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-11-definitions-v03', kind: '해설' },
    { id: 'S9', title: '#4 보고서 R-2026-12-07-ifc-elements-relations 주장 C8~C10 (IFC 4.3.2 IfcRelVoidsElement·IfcOpeningElementTypeEnum 원문확인 기록)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-07-ifc-elements-relations', kind: '해설' },
    { id: 'S10', title: '이 보고서의 계산·시험·결과 (notch.mjs, notch.test.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-70-slab-edge-notch/research/reports/2026-12-17-slab-edge-notch', kind: '해설' },
    { id: 'S11', title: '기억(작성자의 IFC·실무 지식). 원문 확인 안 함', url: '', kind: '해설' },
    { id: 'S12', title: 'ADR-0037 부분 형식과 바깥 face 쪼개기 (초안)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0037-part-form-outer-split.md', kind: '해설' },
  ],
  claims: [
    ['C1', '슬래브 정의서 v0.5 는 holes 를 빼기 뒤 결과의 내부 루프로 두고, 바깥 윤곽에 닿는 빼기(cuts·joins)는 구멍이 아니라 홈으로 바깥 윤곽에 든다고 적었다. v0.4 까지는 holes = cuts 의 윤곽이었다.', 'S3', 'v0.5 변경표 holes 행, §4 holes 행, v0.4 변경표 cuts 행', '원문확인', 'research #70'],
    ['C2', '정의서 v0.5 열린 질문은 cuts 의 홈이 개구부 IFC 계약과 맞는지를 #70 으로, 최소 폭 미만 띠를 홈에 합칠지를 #70 과 함께 다룰 것으로 남겼다.', 'S3', '§9 열린 질문 넷째·첫째 (v0.5, #58)', '원문확인', 'research #70'],
    ['C3', '정의서 v0.5 는 adds 의 d 가 음수면 입력 오류이고 판 안으로 파고드는 모양은 cuts(뚫기)로 적는다고 했다.', 'S3', '§4 adds[].d 행, v0.5 변경표 adds.d 행', '원문확인', 'research #70'],
    ['C4', '#53 은 0점 판에서 모서리 철골 기둥 네 자리의 빼기가 모두 바깥 윤곽에 닿아 홈 4·구멍 0, 판 39.69 → 39.33 m² 가 되고, 둘레 d 1.00 이면 구멍 4, 68.89 → 68.53 m² 라고 계산했다.', 'S6', '주장표 C35·C36 (검사 K3·K4)', '원문확인', 'research #70'],
    ['C5', 'ADR-0033 초안 결정 4(D-036 B)는 판 = base ∪ adds − cuts − joins 로 두고 holes·바깥 윤곽을 빼기 뒤 결과에서 계산한다고 정했다.', 'S1', '결정 4', '원문확인', 'research #70'],
    ['C6', 'ADR-0033 초안은 감수할 점으로 가장자리에 닿는 빼기(홈)와 holes 규약이 충돌한다고 적고 해야 할 일에 #70 을 올렸다.', 'S1', '결과 "감수할 점"·"해야 할 일"', '원문확인', 'research #70'],
    ['C7', 'ADR-0035 초안 결정 1(D-041 B)은 최소 폭보다 좁은 띠가 남으면 joins 를 판 끝까지 늘려 홈으로 합치는 파생 단계 정리 규칙을 두고, 문턱값은 #70 이 홈과 함께 정한다고 했다.', 'S2', '결정 1', '원문확인', 'research #70'],
    ['C8', '개구부 정의서는 슬래브 개구부 윤곽을 변 목록 {edge, by, ref, d, geom} 으로 적고, 구멍은 바깥 윤곽 안에 있으며 다른 구멍·바깥 윤곽과 만나지 않는다고 적었다.', 'S4', '§4 edges 행, v0.3 변경표 host 행', '원문확인', 'research #70'],
    ['C9', '개구부 정의서는 벽의 끝, 두 벽 사이의 틈, 슬래브 가장자리는 개구부가 아니라고 적었다.', 'S4', '§2 정의 둘째 문단', '원문확인', 'research #70'],
    ['C10', 'IFC 의 IfcArbitraryProfileDefWithVoids 비공식 명제는 바깥 곡선이 모든 안쪽 곡선을 둘러싸고, 안쪽 곡선은 서로나 바깥 곡선과 만나지 않으며 서로 품지 않아야 한다고 정한다.', 'S8', 'Informal propositions (#39 C21 의 원문확인 기록, 이번에 다시 열지 못함)', '2차자료', ''],
    ['C11', 'IfcRelVoidsElement 는 요소 하나와 개구부 하나 사이의 1:1 관계이며 요소 형상에서 개구부 형상을 빼는 불리언 차집합을 뜻한다.', 'S9', 'IFC 4.3.2 §5.4.3.62.1 (#4 C9·C10 의 원문확인 기록)', '2차자료', ''],
    ['C12', 'IfcOpeningElementTypeEnum 값은 OPENING(관통), RECESS(관통하지 않는 니치), USERDEFINED, NOTDEFINED 다.', 'S9', 'IfcOpeningElementTypeEnum 항목표 (#4 C8 의 원문확인 기록)', '2차자료', ''],
    ['C13', 'IFC 의 차집합은 개구부가 요소 윤곽 안에 있으라고 요구하지 않으므로, 판 끝을 넘는 슬래브 개구부도 그대로 낼 수 있다.', 'S11', '', '추정', ''],
    ['C14', '#58 은 축 1 열에 H-400 과 H-300 이 섞이면 H-300 기둥의 홈 옆에 폭 0.05 m 판 띠 둘(합계 0.030 m²)이 남는다고 계산했다.', 'S5', '주장표 C30, calc.mjs 검사 C7', '원문확인', 'research #70'],
    ['C15', '#58 은 #34 joins 변형의 홈 판정을 기둥 단면이 판 끝에 닿는지로 했고, 곡선 받침 열에서 사각 기둥 모서리가 0점 원호 밖으로 나오는 0.002 m 는 ε 0.005 안이라 빼지 않았다고 적었다.', 'S5', 'data.json limitations', '원문확인', 'research #70'],
    ['C16', '정의서 v0.5 는 DCEL·도면용 폴리라인 허용 오차 ε 를 0.005 m(엔진 기본값)로 두었다.', 'S3', 'v0.5 변경표 면적·근사 행, §4 outline.points 행', '원문확인', 'research #70'],
    ['C17', '기둥 아홉이 관통하는 0점 판(12.60 × 9.60)에서 모서리 넷과 변 넷의 joins 는 홈, 가운데 하나는 구멍이고, 바깥 윤곽은 하나에 꼭짓점 28, 판 120.96 → 117.72 m² 다.', 'S10', 'results.json scenes.S1, notch.test.mjs 2번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C18', '같은 판 남쪽에 adds 1.50 을 붙이면 남쪽 가운데 기둥만 구멍으로 바뀌고 남쪽 모서리 기둥 둘은 서·동쪽 판 끝에 닿아 홈으로 남으며, 판은 136.62 m² 다.', 'S10', 'results.json scenes.S2, notch.test.mjs 3번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C19', '이 보고서의 계산으로 #53 한 칸을 다시 풀면 0점 판은 홈 4·39.33 m², 둘레 d 1.00 은 구멍 4·68.53 m² 로 #58 의 사각형 계산과 같다.', 'S10', 'results.json scenes.R53·R53d, notch.test.mjs 1번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C20', '판 끝을 0.5 넘긴 뚫기는 홈, 안쪽 뚫기는 구멍, 겹친 두 뚫기는 출처 둘인 한 구멍(3.50 m²), 판 밖 뚫기는 뺀 넓이 0 으로 밖(경고)이 되고, 판은 100.96 m² 다.', 'S10', 'results.json scenes.S3, notch.test.mjs 4번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C21', 'ㄱ자 판의 안쪽 모서리에 꼭짓점만 닿는 뚫기는 홈(점)으로, 서로 꼭짓점만 닿는 두 뚫기는 한 구멍으로 묶이고 둘 다 경고가 난다.', 'S10', 'results.json scenes.S5, notch.test.mjs 6번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C22', '판을 가로지르는 1.20 폭 뚫기는 판을 두 조각으로 쪼개고(쪼갬), 판은 109.44 m² 이며 조각마다 바깥 윤곽이 하나다.', 'S10', 'results.json scenes.S6, notch.test.mjs 7번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C23', '판 끝에 맞닿은 뚫기는 adds 0.30 을 붙이면 구멍으로 바뀌고, 0.5 넘긴 뚫기는 adds 0.30 에서 홈이지만 adds 1.00 에서 구멍이 되며, 변의 ref 를 판 끝으로 둔 뚫기는 1.00 늘어나 홈으로 남는다.', 'S10', 'results.json scenes.S4a~S4e, notch.test.mjs 5번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C24', '섞인 열 장면은 띠 정리 없이 40.14 m², 최소 폭 0.10 으로 joins 둘을 0.05 씩 늘리면 40.11 m² 로, 빠진 띠 0.030 m² 가 #58 과 같다.', 'S10', 'results.json scenes.S7·S7raw, notch.test.mjs 8번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C25', '판 끝에서 0.05 떨어진 뚫기는 구멍으로 남고 띠 경고가 붙으며, 판 끝에서 0.003 안쪽의 모서리 기둥은 ε 안이라 맞춰져 홈이 된다.', 'S10', 'results.json scenes.S8·S9, notch.test.mjs 8·9번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C26', '뚫기의 순서를 뒤집어도 면적과 분류가 같다.', 'S10', 'notch.test.mjs 10번 시험', '원문확인', 'research #70 (시험 통과)'],
    ['C27', '폭 0.10 m 보다 좁은 판 띠는 철근 피복과 타설을 생각하면 뜻 있는 판 조각이 되기 어렵다.', 'S11', '', '추정', ''],
    ['C28', 'ADR-0037 초안(D-078 A)은 바깥 face 쪼개기에서 새 face 만 새 ID 를 받고 옛 face 는 ID 를 유지한다고 정했다.', 'S12', '결정 5', '원문확인', 'research #70'],
    ['C29', '한 IfcSlab 이 떨어진 솔리드 여럿을 형상 표현으로 가질 수 있다.', 'S11', '', '추정', ''],
    ['C30', '#51 은 가장자리에 닿는 뚫기의 바깥 경계 재계산을 계산하지 않았다고 한계에 적었다.', 'S7', 'data.json limitations 첫째', '원문확인', 'research #70'],
  ].map(([id, claim, source, locator, grade, verifier]) => ({ id, claim, source, locator, quote: '', grade, verifier })),
  limitations: [
    '직교 다각형만 계산했다. 원호·B-스플라인 판 끝(#34·#51 곡선 발코니)에서의 분류는 DCEL 겹치기(#49)로 따로 시험해야 한다. 곡선 면적 근사는 카드 범위 밖이다.',
    'IFC 원문(buildingSMART 문서, GitHub 의 IFC4.3.x-development 저장소)은 이번 실행에서 접속이 막혔다. IFC 관련 주장은 이전 카드의 원문확인 기록(2차자료)이거나 추정이다. 특히 판 끝을 넘는 IfcOpeningElement 와 여러 솔리드를 가진 IfcSlab 은 원문 확인이 필요하다.',
    '띠 정리와 판 끝 ref 늘림은 직사각형 빼기의 네 변만 본다. 비스듬한 판 끝, 띠가 변의 일부에만 걸치는 경우(변 전체가 판 끝을 향하지 않음)는 늘리지 않는다.',
    '최소 폭 0.10 은 실무 감각에 기댄 추정값이다. 구조 기준(KDS 피복 두께)과 대조하지 않았다.',
    '이 시험은 엔진이 아니다. 격자 압축은 꼭짓점이 많아지면 칸 수가 제곱으로 늘어난다.',
  ],
  next: [
    '곡선 판 끝에서 같은 분류: #49 DCEL 겹치기 위에서 cuts 가 원호 판 끝을 넘을 때 홈 판정과 면적(정확한 적분).',
    '개구부 정의서 edges 칸 개정: ref 에 판 끝 허용, "바깥 윤곽과 만나지 않음" 삭제(#79 정의서 v0.6 에 넣을 후보).',
    'IFC 원문 재확인: 판 끝을 넘는 IfcOpeningElement, IfcSlab 의 여러 솔리드, joins 의 내보내기 꼴(간섭 관계 또는 개구부).',
  ],
  figures: [F1, F2, F6, F3, F4, F5],
};
const tables = { cls: tableCls, scenes: tableScenes, def: tableDef };
for (const s of art.sections) s.body = s.body.map((b) => (b && typeof b.table === 'string' ? { table: tables[b.table] } : b));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(art, null, 1) + '\n');
const g = art.claims.reduce((m, c) => ((m[c.grade] = (m[c.grade] || 0) + 1), m), {});
console.log('주장', art.claims.length, g);
