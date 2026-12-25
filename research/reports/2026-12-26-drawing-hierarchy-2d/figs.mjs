// #131 도판: geom.mjs 의 층을 보고서 빌더의 role 도형으로 바꾼다. 규칙 셋 셋(R1 선 위계, R2 먹 채움, R3 색면).
// 빌더는 role 로만 선과 칠을 정한다(cut 굵은 선, beyond 중간, grid 가는 선, space 옅은 칠·선 없음, zone 옅은 파랑, note 가는 회색).
// 그래서 칠은 이렇게 낸다: 자른 면 채움 = space 칠, 먹 채움 = 촘촘한 note 선, 그림자 = 45° grid 빗금(아래에 깔려 다른 선을 가리지 않는다).
import { FRAME, hatchRect, layers } from './geom.mjs';

const VIEWS = ['plan', 'section', 'elevation'];
let cache = null;
export const L = () => (cache ||= Object.fromEntries(VIEWS.map((v) => [v, layers(v)])));

const poly = (rect, role) => { const [a, b, c, e] = rect; return { kind: 'polygon', points: [[a, b], [c, b], [c, e], [a, e]], role }; };
const seg = ([a, b], role) => ({ kind: 'polyline', points: [a, b], role });
const shift = (F) => (sh) => {
  const mv = ([x, y]) => [+(x - F.u[0]).toFixed(3), +(y - F.v[0]).toFixed(3)];
  return sh.points ? { ...sh, points: sh.points.map(mv) } : { ...sh, at: mv(sh.at) };
};
// 먹 채움: 긴 변을 따라 간격 0.045 m 의 선(칸 폭 약 26 px/m 에서 거의 면으로 보인다)
function vlines([a, b, c, e], step) { const L = []; for (let x = Math.ceil(a / step) * step; x < c - 1e-6; x += step) if (x > a + 1e-6) L.push([[+x.toFixed(3), b], [+x.toFixed(3), e]]); return L; }

export const RULES = {
  R1: { name: '선 위계', tier: { 1: 'cut', 2: 'beyond', 3: 'grid' }, fill: 'light', fur: true, rooms: false, earth: 'hatch45' },
  R2: { name: '먹 채움', tier: { 1: 'cut', 2: 'beyond', 3: 'grid' }, fill: 'poche', fur: false, rooms: false, earth: 'hatch45n', glass: 'poche' },
  R3: { name: '색면', tier: { 1: 'beyond', 2: 'grid', 3: 'grid' }, fill: 'light', fur: true, rooms: true, earth: 'hlines', glass: 'zone' },
};

// 한 칸의 도형. rule: R1·R2·R3, shadow: 그림자 빗금
export function panel(view, rule, { shadow = false, title } = {}) {
  const Lv = L()[view], R = RULES[rule], F = FRAME[view], S = [];
  if (shadow) for (const l of Lv.shadowHatch) S.push(seg(l, 'grid'));
  if (R.rooms) for (const r of Lv.rooms) S.push(poly(r.rect, 'zone'));
  if (R.glass === 'zone') for (const g of Lv.glass) S.push(poly(g.rect, 'zone'));
  for (const c of Lv.cut) {
    if (c.earth) {
      if (R.earth === 'hatch45') S.push(...hatchRect(c.rect, 0.3, 1).map((l) => seg(l, 'grid')));
      else if (R.earth === 'hatch45n') S.push(...hatchRect(c.rect, 0.25, 1).map((l) => seg(l, 'note')));
      else S.push(...hatchRect(c.rect, 0.3, 0).map((l) => seg(l, 'grid')));
      continue;
    }
    S.push(poly(c.rect, 'space'));
    if (R.fill === 'poche') { const [a, b, cc, e] = c.rect; S.push(...(cc - a >= e - b ? hatchRect(c.rect, 0.045, 0) : vlines(c.rect, 0.045)).map((l) => seg(l, 'note'))); }
  }
  if (R.glass === 'poche') for (const g of Lv.glass) S.push(...hatchRect(g.rect, 0.05, 0).map((l) => seg(l, 'note')));
  for (const e of Lv.edges) {
    if (!R.fur && e.tier === 3 && (e.near === 'fur' || e.near === 'plant')) continue;
    S.push(seg([e.a, e.b], R.tier[e.tier]));
  }
  return { title: title || R.name, width: +(F.u[1] - F.u[0]).toFixed(2), height: +(F.v[1] - F.v[0]).toFixed(2), shapes: S.map(shift(F)) };
}

// 그림 1: 모은 도면 지도(사무소 × 도면 종류). rows: [{ who, n: { 평면, 단면, 입면, 기타 } }]
export function inventoryFigure(rows) {
  const cols = ['평면', '단면', '입면', '기타'], W = 100, rowH = 6, top = 8, left = 34, colW = 16;
  const S = [];
  cols.forEach((c, j) => S.push({ kind: 'text', at: [left + colW * j + colW / 2, rows.length * rowH + top + 3], text: c, size: 's' }));
  rows.forEach((r, i) => {
    const y = (rows.length - i - 1) * rowH + top + rowH / 2;
    S.push({ kind: 'text', at: [left - 2, y], text: r.who, anchor: 'end', size: 's' });
    S.push({ kind: 'polyline', points: [[left, y - rowH / 2], [left + colW * cols.length, y - rowH / 2]], role: 'grid' });
    cols.forEach((c, j) => {
      const n = r.n[c] || 0;
      for (let k = 0; k < n; k++) S.push({ kind: 'circle', at: [left + colW * j + 3 + k * 3, y], r: 1.1, role: r.old ? 'ghost' : 'cut' });
    });
  });
  for (let j = 0; j <= cols.length; j++) S.push({ kind: 'polyline', points: [[left + colW * j, top], [left + colW * j, rows.length * rowH + top]], role: 'grid' });
  return { width: W, height: rows.length * rowH + top + 6, shapes: S };
}

// 그림 8: 배색 역할이 쌓이는 차례(아래에서 위로 칠한다)
export function stackFigure(roles) {
  const S = [], W = 100, h = 6.2, gap = 1.6, x0 = 6, w = 40;
  roles.forEach((r, i) => {
    const y = i * (h + gap) + 3;
    S.push({ kind: 'polygon', points: [[x0, y], [x0 + w, y], [x0 + w, y + h], [x0, y + h]], role: r.role });
    S.push({ kind: 'text', at: [x0 + w / 2, y + h / 2], text: r.name, size: 's' });
    S.push({ kind: 'text', at: [x0 + w + 4, y + h / 2], text: r.note, anchor: 'start', size: 's' });
    if (i) S.push({ kind: 'arrow', points: [[x0 - 3, y - gap - h / 2 + 1], [x0 - 3, y + h / 2 - 1]], role: 'note' });
  });
  return { width: W, height: roles.length * (h + gap) + 4, shapes: S };
}
