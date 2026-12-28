// #163 도판. 좌표는 m 처럼 쓰는 개념 단위, y 위쪽 +. 개념 도판이라 치수는 없다(도면을 열지 않았다).
// 원본 도판을 옮기지 않았다. 원문 서술과 우리 형식에서 다시 그렸다.
import { NEW_FORMS, REWRITE, tally } from './forms.mjs';

const poly = (points, role, label, extra = {}) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points, role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at, text: t, size: 's', anchor: 'middle', role: 'note', ...extra });
const arrow = (points, t, role = 'note', extra = {}) => ({ kind: 'arrow', points, ...(t ? { text: t } : {}), role, ...extra });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- F1 넷의 자리
function fig1() {
  const s = [];
  s.push(text([20, 57], '지금 있는 형식·칸'));
  s.push(text([78, 57], '이 카드가 더하는 것'));
  const rows = [
    ['경사 바닥 · 이어진 경사', '판 따라 높이 (새 칸)'],
    ['필로티 · 들어올리기', '지나는 길 (새 형식)'],
    ['구법 @ 면 × 층 띠', '가로 구간 (새 칸)'],
    ['구조형식 @ 범위 + 전이 검사', '받는 방식 (겹침 + 새 칸)'],
  ];
  rows.forEach(([a, b], i) => {
    const y = 44 - i * 12;
    s.push(poly(rect(1, y - 4, 39, y + 4), 'mass', a));
    s.push(poly(rect(57, y - 4, 99, y + 4), 'zone', b));
    s.push(arrow([[40, y], [56, y]], '', 'accent'));
  });
  return {
    id: 'F1', view: 'diagram', width: 100, height: 60, wide: true, shapes: s,
    caption: '못 적은 넷이 지금 언어의 어디에 붙는가. 왼쪽은 형식 61(#156)과 ADR 에 이미 있는 것 [C3~C6], 오른쪽은 이 카드가 더하는 것이다. 셋은 있는 형식에 칸을 더하는 것이고, 지나는 길 하나만 새 형식이다. 지나는 길은 필로티를 특수한 경우로 품는다(3절). 분류는 우리 해석(추정)이다 [C10, C18, C24, C29].',
  };
}

// ---------------------------------------------------------------- F2 판 따라 높이 (단면)
function fig2() {
  const W = 24, H = 12;
  const plate = (x0, y0, x1, y1, t = 0.45) => [[x0, y0], [x1, y1], [x1, y1 - t], [x0, y0 - t]];
  const yAt = (x) => r2(3 + ((x - 2) / 20) * 5); // 판 윗면 높이: x=2 에서 3, x=22 에서 8
  const base = () => [line([[0, 0], [W, 0]], 'cut'), poly(plate(2, yAt(2), 22, yAt(22)), 'cut')];

  // (a) 지금: 레벨에 건 높이
  const a = base();
  a.push(line([[0, 5.5], [W, 5.5]], 'axis'));
  a.push(text([2.6, 6.3], '레벨', { anchor: 'start' }));
  a.push(poly(rect(16.2, 5.5, 17.2, 8.6), 'opening'));
  a.push(poly([[16.2, yAt(16.2)], [17.2, yAt(17.2)], [17.2, 5.5], [16.2, 5.5]], 'accent'));
  a.push(text([16.7, 10.6], '문턱이 판에 묻힘', { role: 'accent' }));
  a.push(line([[2, 2.0], [22, 2.0]], 'ghost'));
  a.push(poly([[6, 2.0], [22, 2.0], [22, yAt(22) - 0.45], [6, yAt(6) - 0.45]], 'ghost'));
  a.push(text([15, 1.0], '평평한 천장 → 빈 쐐기', { role: 'ghost' }));

  // (b) 새 칸: 판에 건 높이
  const b = base();
  const xs = 16.2, xe = 17.8, yl = yAt(xs);
  b.push(poly([[xs - 1.2, yl], [xe, yl], [xe, yl - 0.25], [xs - 1.2, yl - 0.25]], 'accent'));
  b.push(poly(rect(xs, yl, xs + 1, yl + 3.1), 'opening'));
  b.push(text([16.7, 11.3], '문턱 = 판 윗면 + 참', { role: 'accent' }));
  b.push(poly([[6, 0], [22, 0], [22, yAt(22) - 0.45], [6, yAt(6) - 0.45]], 'zone'));
  b.push(text([15.5, 2.2], '천장 = 판 아랫면', { role: 'accent' }));

  // (c) 사례 꼴: 경사 바닥이 접혀 지붕이 된다
  const c = [line([[0, 0], [W, 0]], 'cut')];
  c.push(poly([[2, 1.5], [17, 7.5], [17, 9.5], [22, 9.5], [22, 9.05], [17.45, 9.05], [17.45, 7.2], [2, 1.05]], 'cut'));
  c.push(poly([[6, 0], [17, 0], [17, 7.05], [6, 2.65]], 'zone'));
  c.push(text([13.2, 1.3], '천장이 판을 따름', { role: 'accent' }));
  c.push(text([8.2, 6.4], '위: 기운 객석', { role: 'note' }));
  c.push(text([19.7, 10.8], '접혀 지붕', { role: 'note' }));

  return {
    id: 'F2', view: 'section', wide: true,
    panels: [
      { title: '지금: 레벨에 건 높이', width: W, height: H, shapes: a },
      { title: '판 따라 높이', width: W, height: H, shapes: b },
      { title: '접혀 올라가는 바닥', width: W, height: H, shapes: c },
    ],
    caption: '판 따라 높이. (a) 지금 기록은 문과 천장의 높이를 수평 레벨에만 건다. 기운 판 위의 문은 문턱이 판에 묻히거나 뜨고, 판 아래 방은 평평한 천장과 판 사이에 빈 쐐기가 남는다. (b) 높이 기준 칸에 "판 윗면/아랫면" 값을 두면 문턱은 판 윗면(앞에 수평 참), 천장은 판 아랫면을 따른다. 쿤스트할의 입구(F6)와 식당 천장(F9)이 이것이다 [C34]. (c) 에듀카토리움처럼 강의실의 기운 바닥이 위끝에서 접혀 지붕이 되는 꼴 [C7]. 위 방은 객석, 아래 방은 천장이 판을 따른다. 개념도이며 치수는 없다.',
  };
}

// ---------------------------------------------------------------- F3 지나는 길
function fig3() {
  const W = 26, H = 20;
  // (a) 필로티 = 1층 지나는 길
  const a = [line([[0, 0], [W, 0]], 'cut')];
  a.push(poly(rect(4, 4, 22, 16), 'mass', '몸통'));
  for (const x of [4, 13, 21.4]) a.push(poly(rect(x, 0, x + 0.6, 4), 'cut'));
  a.push(poly(rect(4.6, 0, 21.4, 4), 'zone'));
  a.push(text([13, 2.3], '지나는 길 @ 1층', { role: 'accent' }));
  a.push(arrow([[0.5, 1.2], [25.5, 1.2]], '', 'accent'));

  // (b) 가운데 층을 지나는 길(게이트 타워 꼴)
  const b = [line([[0, 0], [W, 0]], 'cut')];
  b.push(poly(rect(4, 0, 22, 8), 'mass', '1~4층'));
  b.push(poly(rect(4, 15, 22, 19.8), 'mass', '8층~'));
  b.push(poly(rect(4, 8, 22, 15), 'zone'));
  b.push(poly(rect(10.5, 8, 15.5, 15), 'beyond'));
  b.push(text([13, 13.8], '코어(너머)', { role: 'note' }));
  b.push(text([13, 12.4], '서지 않음', { role: 'note' }));
  b.push(poly(rect(0, 9.2, W, 9.7), 'accent'));
  b.push(line([[1.5, 0], [1.5, 9.2]], 'beyond'));
  b.push(line([[24.5, 0], [24.5, 9.2]], 'beyond'));
  b.push(text([7.2, 13.2], '5~7층', { role: 'accent' }));
  b.push(text([19, 13.4], '도로', { role: 'accent' }));
  b.push(text([19, 12.1], '닿지 않음', { role: 'accent' }));

  // (c) 평면: 구멍과 바깥 셈
  const c = [];
  c.push(poly([[4, 2], [22, 2], [22, 8], [4, 8]], 'mass'));
  c.push(poly([[4, 12], [22, 12], [22, 18], [4, 18]], 'mass'));
  c.push(poly(rect(4, 8, 22, 12), 'zone'));
  c.push(arrow([[0.5, 10], [25.5, 10]], '', 'accent'));
  c.push(text([13, 15], '안(면적에 셈)'));
  c.push(text([13, 5], '안(면적에 셈)'));
  c.push(text([13, 10.9], '구멍: 바깥으로 셈', { role: 'accent' }));
  c.push({ kind: 'dot', at: [4, 10], role: 'accent' });
  c.push({ kind: 'dot', at: [22, 10], role: 'accent' });
  c.push(text([2.4, 8.7], '끝', { role: 'accent' }));
  c.push(text([23.6, 8.7], '끝', { role: 'accent' }));

  return {
    id: 'F3', view: 'section', wide: true,
    panels: [
      { title: '필로티: 1층을 지나는 길', width: W, height: H, shapes: a },
      { title: '가운데 층을 지나는 길', width: W, height: H, shapes: b },
      { view: 'plan', title: '평면: 구멍은 바깥', width: W, height: H, shapes: c },
    ],
    caption: '지나는 길. (a) 필로티(위니테, MASP)는 높이 범위가 땅에서 시작하는 지나는 길의 한 경우다 [C14, C17]. (b) 게이트 타워 빌딩은 고속도로가 5~7층을 지나고 건물에 닿지 않으며, 승강기는 그 층에 서지 않는다 [C12, C13]. 지금의 필로티 형식(1층과 땅, s_ground)으로는 이 꼴을 적을 수 없다. 층수는 원문에서, 비례는 개념이다. (c) 평면에서 지나는 길은 두 끝이 건물 밖 길에 닿는 범위 구멍이고, 구멍 안은 면적·외피에서 바깥으로 센다(#140-다) [C2, C19].',
  };
}

// ---------------------------------------------------------------- F4 가로 구간 (입면)
function fig4() {
  const W = 24, H = 12.6;
  const up = (sh) => ({ ...sh, ...(sh.points ? { points: sh.points.map(([x, y]) => [x, y + 1.5]) } : {}), ...(sh.at ? { at: [sh.at[0], sh.at[1] + 1.5] } : {}) });
  const axes = () => [0, 8, 16, 24].map((x) => line([[x, -0.6], [x, 9.4]], 'axis'));
  const a = [...axes()];
  a.push(poly(rect(0, 0, 24, 4), 'mass', '구법 A'));
  a.push(poly(rect(0, 4, 24, 8.4), 'space', '구법 B'));
  const b = [...axes()];
  b.push(poly(rect(0, 0, 8, 4), 'space', '유리'));
  b.push(poly(rect(8, 0, 16, 4), 'mass', '석재 판'));
  b.push(poly(rect(16, 0, 24, 4), 'zone', '골판'));
  b.push(poly(rect(0, 4, 16, 8.4), 'zone', '골판'));
  b.push(poly(rect(16, 4, 24, 8.4), 'space', '유리'));
  for (const [x, y] of [[8, 2], [16, 2], [16, 6.2]]) b.push({ kind: 'dot', at: [x, y], role: 'accent' });
  const c = [...axes()];
  const cells = [[0, 0, 5, 2.5], [5, 0, 11, 1.6], [11, 0, 16, 3], [16, 0, 24, 2], [0, 2.5, 3, 5.5], [3, 2.5, 11, 4.4], [11, 3, 19, 5], [19, 2, 24, 6],
    [0, 5.5, 7, 8.4], [7, 4.4, 13, 8.4], [13, 5, 19, 8.4], [19, 6, 24, 8.4], [5, 1.6, 11, 2.5], [3, 4.4, 7, 5.5]];
  cells.forEach(([x0, y0, x1, y1], i) => c.push(poly(rect(x0, y0, x1, y1), ['mass', 'space', 'zone'][i % 3])));
  c.push(text([12, 10.1], '구간 끝이 구조 선에 안 맞음', { role: 'accent' }));
  return {
    id: 'F4', view: 'elevation', wide: true,
    panels: [
      { title: '지금: 면 × 층 띠', width: W, height: H, shapes: a.map(up) },
      { title: '가로 구간', width: W, height: H, shapes: b.map(up) },
      { title: '조각 벽은 부분', width: W, height: H, shapes: c.map(up) },
    ],
    caption: '가로 구간. 점선은 구조 선(D-234) [C35]. (a) 지금 입면 줄은 면 × 층 띠마다 구법 하나다 [C6]. (b) 층 띠 안을 구조 선에서 끊어 구간마다 구법을 하나씩 건다. 빌라 달라바의 남면(투명 유리와 샌드블라스트 유리), 게리 자택(새 외피와 남긴 옛 외피)이 이 꼴이다 [C20~C22]. 파란 점이 구간 끝이다. (c) 무라찰로 실험 주택의 마당 벽처럼 벽돌 쌓기 무늬를 가로·세로로 조각낸 벽은 가로 구간만으로 적히지 않는다 [C23, C24]. 재료 이름은 예시다.',
  };
}

// ---------------------------------------------------------------- F5 받는 방식 (단면)
function fig5() {
  const W = 18, H = 16;
  const col = (x, y0, y1, w = 0.45) => poly(rect(x - w / 2, y0, x + w / 2, y1), 'cut');
  const slab = (x0, x1, y, t = 0.4) => poly(rect(x0, y - t, x1, y), 'cut');
  const ground = () => line([[0, 0], [W, 0]], 'cut');
  // (a) 전이 보
  const a = [ground()];
  for (const x of [3, 15]) a.push(col(x, 0, 5.2));
  a.push(poly(rect(2, 5.2, 16, 6.6), 'accent'));
  a.push(text([9, 4.2], '전이 보', { role: 'accent' }));
  for (const x of [6, 9, 12]) a.push(col(x, 6.6, 13.6));
  a.push(slab(2, 16, 10.2)); a.push(slab(2, 16, 14));
  // (b) 전이 판(인공 대지)
  const b = [ground()];
  for (const x of [3, 9, 15]) b.push(col(x, 0, 4.6, 0.9));
  b.push(poly(rect(1.5, 4.6, 16.5, 6.6), 'accent'));
  b.push(text([9, 3.2], '빈 땅', { role: 'note' }));
  b.push(text([9, 5.6], '전이 판', { role: 'accent' }));
  for (const x of [4.5, 7.5, 10.5, 13.5]) b.push(col(x, 6.6, 13.6, 0.3));
  b.push(slab(1.5, 16.5, 10.2)); b.push(slab(1.5, 16.5, 14));
  // (c) 매달기
  const c = [ground()];
  for (const x of [1.5, 16.5]) c.push(col(x, 0, 13.4, 0.9));
  c.push(poly(rect(0.8, 13.4, 17.2, 14.8), 'accent'));
  c.push(text([9, 15.5], '큰 보', { role: 'accent' }));
  c.push(poly(rect(3.5, 5.5, 14.5, 10.5), 'mass', '상자'));
  for (const x of [5, 13]) c.push(line([[x, 10.5], [x, 13.4]], 'accent'));
  c.push(poly(rect(2.4, 0, 15.6, 4.5), 'zone'));
  c.push(text([9, 2.2], '빈 땅(광장)', { role: 'accent' }));
  // (d) 대조: 고르지 않아도 이어진 세로 줄
  const d = [ground()];
  for (const x of [2.5, 7, 10.5, 15.5]) d.push(col(x, 0, 14, 0.7));
  for (const y of [4.6, 9.3, 14]) d.push(slab(1.2, 16.8, y));
  d.push(text([9, 15.3], '어긋남 없음', { role: 'note' }));
  return {
    id: 'F5', view: 'section', wide: true,
    panels: [
      { title: '전이 보', width: W, height: H, shapes: a },
      { title: '전이 판', width: W, height: H, shapes: b },
      { title: '매달기', width: W, height: H, shapes: c },
      { title: '대조: 이어진 줄', width: W, height: H, shapes: d },
    ],
    caption: '받는 방식. 위아래 기둥 줄이 어긋난 자리를 무엇이 받는가. (a) 전이 보: D-223 의 지금 기본값이다 [C6]. (b) 전이 판: 위니테는 기둥 36이 "인공 대지"를 받고 그 위에 골조를 세운다 [C26]. (c) 매달기: MASP 는 큰 보 둘이 상자를 매달고 땅을 비운다 [C15]. 보르도 주택도 한쪽은 얹고 다른 쪽은 매단다 [C25]. (d) 대조: 센다이 미디어테크처럼 세로 부재 자리가 고르지 않아도 위아래로 이어지면 어긋남이 아니다 [C28]. 개념도이며 기둥 수와 간격은 원문 값이 아니다.',
  };
}

// ---------------------------------------------------------------- F6 13개가 어디로 가나
function fig6() {
  const s = [];
  const cols = [
    { key: 'N1', name: '판 따라 높이' }, { key: 'N2', name: '지나는 길' }, { key: 'N3', name: '가로 구간' },
    { key: 'N4', name: '받는 방식' }, { key: '-', name: '남은 것' },
  ];
  const cw = 20;
  cols.forEach((c, i) => {
    const x0 = i * cw + 1;
    s.push(text([x0 + 9, 47], c.name, { role: c.key === '-' ? 'note' : 'accent' }));
    const items = c.key === '-' ? REWRITE.filter((r) => r.after !== '적힘') : REWRITE.filter((r) => r.by.includes(c.key));
    items.forEach((r, j) => {
      const y1 = 43 - j * 7;
      const role = c.key === '-' ? (r.after === '못 적음' ? 'ghost' : 'mass') : 'zone';
      s.push(poly(rect(x0, y1 - 5.5, x0 + 18, y1), role, `${r.id} ${SHORT[r.id]}`));
    });
  });
  return {
    id: 'F6', view: 'diagram', width: 100, height: 50, wide: true, shapes: s,
    caption: '쿤스트할의 못 적음·부분 13개를 새 칸 넷으로 다시 적으면. 파란 칸은 이제 적히는 것, 회색 칸은 여전히 부분, 빈 칸은 못 적음이다. 판 따라 높이 하나가 넷(F3·F6·F8·F9)을 움직인다. F3 은 지나는 길과 판 따라 높이 둘이 함께 적는다. 남은 다섯 부분은 땅·지붕 위·층 사이 고리처럼 높이 기준이 레벨이 아닌 자리와 "나란하다" 관계다 [C31, C32]. 판정은 우리 해석(추정)이다.',
  };
}
const SHORT = { F2: '도로', F3: '공공 경사로', F5: '땅 높이 차', F6: '경사로 입구', F7: '나란함', F8: '기운 강당', F9: '식당 천장', F13: '한 바퀴', F15: '강당 기둥', F16: '지붕 위 보', F18: '면 콜라주', F19: '골판 외피', F22: '옥상 마당' };

// ---------------------------------------------------------------- F7 22개 셈 전후
function fig7() {
  const T = tally();
  const s = [];
  const u = 4;
  const bar = (y, t, label) => {
    let x = 6;
    for (const [k, role] of [['적힘', 'zone'], ['부분', 'mass'], ['못 적음', 'ghost']]) {
      const n = t[k];
      if (!n) continue;
      s.push(poly(rect(x, y, x + n * u, y + 6), role, n >= 3 ? `${k} ${n}` : `${n}`));
      x += n * u;
    }
    s.push(text([6, y + 8.2], label, { anchor: 'start' }));
  };
  bar(17, T.before, `#140 지금: (적힘 + 부분/2) ÷ 22 = ${T.pctBefore}%`);
  bar(2, T.after, `#163 새 칸 넷: ${T.pctAfter}%`);
  return {
    id: 'F7', view: 'diagram', width: 100, height: 28, wide: true, shapes: s,
    caption: `쿤스트할 특징 22개의 셈. 위는 #140 의 셈(적힘 ${T.before.적힘}·부분 ${T.before.부분}·못 적음 ${T.before['못 적음']}) [C1], 아래는 새 칸 넷을 더해 다시 센 것(적힘 ${T.after.적힘}·부분 ${T.after.부분}·못 적음 ${T.after['못 적음']}) [C31]. 한 칸이 4 단위다. 남은 못 적음 하나(F19 골 폴리카보네이트)는 형식이 아니라 구법 목록의 한 줄이다.`,
  };
}

export const FIGURES = () => [fig1(), fig2(), fig3(), fig4(), fig5(), fig6(), fig7()];
export { SHORT };
