// #141 사례 뜯기 ②: 계단실형 아파트 전형. data.json 을 만든다.
// node gen.mjs && node scripts/report/build.mjs research/reports/2026-12-28-apartment-stairhall-case
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UNIT, ROOMS, DOORS, OPENINGS, FURN, doorSquare, checkPlan, countWays, SINGLE, DOUBLE } from './plan.mjs';
import { PLANS, sources, claims, FURN_TABLE } from './facts.mjs';
import { text as TXT } from './text.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (x) => Math.round(x * 100) / 100;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
const poly = (points, role, label, extra = {}) => ({ kind: 'polygon', points: P(points), role, ...(label ? { label } : {}), ...extra });
const line = (points, role) => ({ kind: 'polyline', points: P(points), role });
const segs = (points, role) => points.slice(1).map((q, i) => line([points[i], q], role)); // 절단 선은 두 점씩(채움 방지)
const text = (at, t, size, extra = {}) => ({ kind: 'text', at: P([at])[0], text: t, ...(size ? { size } : {}), ...extra });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: P([a, b]), offset, ...(t !== undefined ? { text: t } : {}) });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const mv = (shapes, dx, dy) => shapes.map((s) => {
  const o = { ...s };
  if (o.points) o.points = P(o.points.map(([x, y]) => [x + dx, y + dy]));
  if (o.at) o.at = P([[o.at[0] + dx, o.at[1] + dy]])[0];
  if (o.labelAt) o.labelAt = P([[o.labelAt[0] + dx, o.labelAt[1] + dy]])[0];
  return o;
});
const arc = (c, a0, a1, r, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
const doorShapes = (d) => {
  const [hx, hy] = d.h, closed = [hx + d.u[0] * d.w, hy + d.u[1] * d.w], open = [hx + d.n[0] * d.w, hy + d.n[1] * d.w];
  const a0 = Math.atan2(d.u[1], d.u[0]); let a1 = Math.atan2(d.n[1], d.n[0]);
  if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
  return [line([d.h, open], 'opening'), line(arc(d.h, a0, a1, d.w), 'ghost'), line([d.h, closed], 'ghost')];
};

// ---------- 벽(구조 선 = 벽 중심선) ----------
const W = UNIT.W;
const WALLS = [
  [[0, 0], [0, 7.2]], [[W, 0], [W, 7.2]], [[0, 7.2], [W, 7.2]],
  [[3, 0], [3, 3.8]], [[6, 0], [6, 3.8]], [[6, 5], [6, 8.7]], [[10.5, 0], [10.5, 4.4]], [[10.5, 7.2], [10.5, 8.7]],
  [[0, 3.8], [6, 3.8]], [[2, 3.8], [2, 7.2]], [[0, 5.5], [2, 5.5]], [[3.4, 5], [6, 5]], [[3.4, 5], [3.4, 7.2]],
  [[10.5, 4.4], [W, 4.4]], [[12, 4.4], [12, 7.2]], [[12, 5.9], [W, 5.9]],
];
const gaps = [...DOORS.map((d) => [d.h, [d.h[0] + d.u[0] * d.w, d.h[1] + d.u[1] * d.w]]), ...OPENINGS.map((o) => [o.a, o.b]),
  [[0.3, 0], [2.7, 0]], [[3.3, 0], [5.7, 0]], [[6.3, 0], [10.2, 0]], [[10.8, 0], [14.58, 0]]];
const WIN_REAR = [[[4.0, 7.2], [5.4, 7.2]], [[13.4, 7.2], [14.2, 7.2]], [[6.3, 8.7], [10.2, 8.7]]];
function cutWall([a, b]) {
  const horiz = Math.abs(a[1] - b[1]) < 1e-9, k = horiz ? 0 : 1, c = horiz ? a[1] : a[0];
  let segs = [[Math.min(a[k], b[k]), Math.max(a[k], b[k])]];
  for (const [p, q] of [...gaps, ...WIN_REAR]) {
    const ph = Math.abs(p[1] - q[1]) < 1e-9; if (ph !== horiz) continue;
    if (Math.abs((horiz ? p[1] : p[0]) - c) > 1e-9) continue;
    const g0 = Math.min(p[k], q[k]), g1 = Math.max(p[k], q[k]);
    segs = segs.flatMap(([s0, s1]) => (g1 <= s0 || g0 >= s1 ? [[s0, s1]] : [[s0, g0], [g1, s1]].filter(([u, v]) => v - u > 1e-6)));
  }
  return segs.map(([s0, s1]) => line(horiz ? [[s0, c], [s1, c]] : [[c, s0], [c, s1]], 'cut'));
}
const win = ([a, b]) => [poly(a[1] === b[1] ? rect(a[0], a[1] - 0.06, b[0], b[1] + 0.06) : rect(a[0] - 0.06, a[1], b[0] + 0.06, b[1]), 'opening')];

// ---------- 그림 2: 전형 평면 ----------
function planShapes() {
  const sh = [];
  // 방
  for (const r of ROOMS) sh.push(poly(r.poly, 'space'));
  // 원래 바깥벽 선(확장으로 지운 것)
  sh.push(line([[0, UNIT.front], [W, UNIT.front]], 'ghost'));
  // 벽과 창
  WALLS.forEach((w) => sh.push(...cutWall(w)));
  // 다용도실 바깥 줄
  sh.push(line([[6, 8.7], [6.3, 8.7]], 'cut'), line([[10.2, 8.7], [10.5, 8.7]], 'cut'));
  [[[0.3, 0], [2.7, 0]], [[3.3, 0], [5.7, 0]], [[6.3, 0], [10.2, 0]], [[10.8, 0], [14.58, 0]], ...WIN_REAR].forEach((g) => sh.push(...win(g)));
  sh.push(line([[0, 0], [0.3, 0]], 'cut'), line([[2.7, 0], [3.3, 0]], 'cut'), line([[5.7, 0], [6.3, 0]], 'cut'), line([[10.2, 0], [10.8, 0]], 'cut'), line([[14.58, 0], [W, 0]], 'cut'));
  // 문
  DOORS.forEach((d) => sh.push(...doorShapes(d)));
  // 기물(몸체)
  for (const f of FURN) sh.push(poly(rect(...f.body), 'beyond'));
  // 코어: 홀, 계단, 승강로
  sh.push(poly(rect(-2.6, 7.2, 2.6, 8.7), 'zone'), ...segs([[-2.6, 7.2], [-2.6, 13.3], [2.6, 13.3], [2.6, 7.2]], 'cut'));
  sh.push(line([[0.2, 8.7], [0.9, 8.7]], 'cut'), line([[1.8, 8.7], [2.6, 8.7]], 'cut'), ...segs([[0.2, 8.7], [0.2, 11.0], [2.6, 11.0]], 'cut'));
  sh.push(line([[0.4, 8.9], [2.4, 10.8]], 'beyond'), line([[0.4, 10.8], [2.4, 8.9]], 'beyond'));
  for (let i = 0; i <= 8; i++) { const y = 9.9 + i * 0.26; sh.push(line([[-2.5, y], [-1.35, y]], 'beyond'), line([[-1.25, y], [-0.1, y]], 'beyond')); }
  sh.push(line([[-1.3, 9.9], [-1.3, 12.1]], 'beyond'), line([[-1.9, 10.0], [-1.9, 11.9]], 'note'), line([[-0.7, 11.9], [-0.7, 10.0]], 'note'));
  // 옆 세대(거울) 흔적
  sh.push(line([[-5.2, 0], [0, 0]], 'ghost'), line([[-5.2, 7.2], [-2.6, 7.2]], 'ghost'), text([-3.4, 3.6], '옆 세대(거울)', 's', { role: 'note' }));
  // 이름
  const names = [['침실2', 1.5, 2.6], ['침실3', 4.5, 2.6], ['거실', 8.5, 3.4], ['주방·식당', 9.2, 6.0], ['침실1', 11.6, 2.5], ['욕실', 1.0, 4.5], ['현관', 1.3, 6.3], ['알파룸', 4.7, 6.3], ['드레스', 13.6, 4.8], ['부부욕실', 13.1, 6.25], ['다용도실', 7.6, 8.0], ['홀', 0, 8.0], ['계단', -1.3, 12.7], ['승강로', 1.4, 11.6]];
  names.forEach(([t, x, y]) => sh.push(text([x, y], t, 's')));
  // 치수(구조 선 사이)
  sh.push(dim([0, 0], [3, 0], -0.7), dim([3, 0], [6, 0], -0.7), dim([6, 0], [10.5, 0], -0.7), dim([10.5, 0], [W, 0], -0.7), dim([0, 0], [W, 0], -1.5));
  sh.push(dim([W, 0], [W, 1.5], -0.7), dim([W, 1.5], [W, 7.2], -0.7), dim([W, 0], [W, 7.2], -1.5));
  sh.push(dim([-2.6, 13.3], [2.6, 13.3], 0.6));
  return mv(sh, 5.6, 2.0);
}

// ---------- 그림 3: 단면(x = 8.0 에서 서쪽을 본다) ----------
const LV = [3.8, 6.7, 9.6, 12.5];
function sectionShapes() {
  const sh = [];
  sh.push(line([[-2.5, 0], [15.5, 0]], 'cut'));
  // 필로티 기둥(너머)과 전이판(어림)
  sh.push(poly(rect(0.2, 0, 0.6, 3.0), 'beyond'), poly(rect(7.0, 0, 7.4, 3.0), 'beyond'));
  sh.push(poly(rect(0, 3.0, 8.7, 3.69), 'cut', '전이(어림)'), poly(rect(0, 3.69, 8.7, 3.8), 'ghost'));
  // 코어(너머)
  sh.push(poly(rect(8.7, 0, 13.3, 13.4), 'beyond'), text([11.0, 1.5], '코어(너머)', 's'));
  LV.forEach((L, i) => {
    if (i > 0) sh.push(poly(rect(0, L - 0.32, 8.7, L - 0.11), 'cut'), poly(rect(0, L - 0.11, 8.7, L), 'ghost'));
    if (i === LV.length - 1) { sh.push(poly(rect(-0.1, L, 0.1, L + 0.9), 'cut'), poly(rect(8.6, L, 8.8, L + 0.9), 'cut')); return; }
    const top = LV[i + 1] - 0.32;
    // 앞: 창(바닥에서 0.1 ~ 2.3), 위는 벽
    sh.push(poly(rect(-0.06, L + 0.1, 0.06, L + 2.3), 'opening'), poly(rect(-0.1, L + 2.3, 0.1, top), 'cut'), poly(rect(-0.1, L, 0.1, L + 0.1), 'cut'));
    // 지운 옛 바깥벽 선
    sh.push(line([[1.5, L], [1.5, top]], 'ghost'));
    // 뒤 벽(y 7.2): 조리대 위 창
    sh.push(poly(rect(7.1, L, 7.3, L + 1.1), 'cut'), poly(rect(7.14, L + 1.1, 7.26, L + 2.2), 'opening'), poly(rect(7.1, L + 2.2, 7.3, top), 'cut'));
    // 다용도실 바깥(y 8.7): 난간벽 + 창
    sh.push(poly(rect(8.6, L, 8.8, L + 1.0), 'cut'), poly(rect(8.64, L + 1.0, 8.76, L + 2.3), 'opening'), poly(rect(8.6, L + 2.3, 8.8, top), 'cut'));
    // 반자
    sh.push(line([[0.1, L + 2.3], [7.1, L + 2.3]], 'ghost'));
    // 기물(너머): 소파, 탁자, 식탁, 조리대, 위 장
    sh.push(poly(rect(1.0, L, 3.2, L + 0.85), 'beyond'), poly(rect(1.6, L, 2.6, L + 0.4), 'beyond'), poly(rect(4.2, L, 5.0, L + 0.75), 'beyond'), poly(rect(6.6, L, 7.1, L + 0.85), 'beyond'), poly(rect(6.8, L + 1.4, 7.1, L + 2.2), 'beyond'));
  });
  const L = LV[1];
  sh.push(text([2.1, L + 1.15], '소파', 's'), text([4.6, L + 1.05], '식탁', 's'), text([5.9, L + 1.6], '조리대', 's'), text([4.3, LV[2] + 1.7], '거실·주방', 's'), text([4.3, 1.6], '필로티', 's'));
  sh.push(dim([-0.1, LV[1]], [-0.1, LV[2]], 1.6, '2.9'), dim([-0.1, LV[2]], [-0.1, LV[3]], 1.6, '2.9'), dim([-0.1, LV[2]], [-0.1, LV[2] + 2.3], 0.7, '2.3'));
  sh.push(dim([0, LV[3] + 0.9], [1.5, LV[3] + 0.9], 0.6), dim([1.5, LV[3] + 0.9], [7.2, LV[3] + 0.9], 0.6), dim([7.2, LV[3] + 0.9], [8.7, LV[3] + 0.9], 0.6));
  return mv(sh, 2.8, 0.6);
}

// ---------- 그림 4: 남쪽 입면(코어 하나에 두 세대) ----------
function elevationShapes() {
  const sh = [];
  const xs = [0, 3, 6, 10.5, W]; // 구조 선
  const wins = [[0.3, 2.7, 0.45], [3.3, 5.7, 0.45], [6.3, 10.2, 0.1], [10.8, 14.58, 0.45]]; // [x0, x1, 턱]
  sh.push(line([[-W - 1.5, 0], [W + 1.5, 0]], 'cut'));
  // 필로티: 벽기둥과 전이(어림), 석재(저층부)
  for (const s of [-1, 1]) for (const x of xs) { const c = s * x; sh.push(poly(rect(c - 0.25, 0, c + 0.25, 3.0), 'mass')); }
  sh.push(poly(rect(-W, 3.0, W, 3.8), 'mass'));
  sh.push(poly(rect(-2.6, 0, 2.6, 3.0), 'beyond'), text([0, 1.5], '코어 입구', 's'));
  LV.slice(0, 3).forEach((L, i) => {
    const top = LV[i + 1];
    for (const s of [-1, 1]) {
      for (const [x0, x1, sill] of wins) {
        const a = s * x0, b = s * x1, lo = Math.min(a, b), hi = Math.max(a, b);
        sh.push(poly(rect(lo, L + sill, hi, L + 2.3), 'space'), poly(rect(lo, L + sill, hi, L + 2.3), 'opening'));
        const n = Math.max(2, Math.round((hi - lo) / 1.3));
        for (let k = 1; k < n; k++) { const xm = lo + ((hi - lo) * k) / n; sh.push(line([[xm, L + sill], [xm, L + 2.3]], 'opening')); }
        if (sill > 0.2) sh.push(line([[lo, L + 1.1], [hi, L + 1.1]], 'beyond'));
      }
    }
    // 층 띠(창 위 벽 + 슬래브 끝)
    sh.push(poly(rect(-W, L + 2.3, W, top), 'mass'));
  });
  sh.push(poly(rect(-W, LV[3], W, LV[3] + 0.9), 'mass'));
  sh.push(poly(rect(-W, 0, W, 3.8), 'zone'));
  sh.push(text([-W + 3.2, 1.5], '석재(저층부)', 's'), text([W - 3.0, LV[2] + 2.6], '도장', 's'));
  sh.push(dim([-W, LV[3] + 0.9], [0, LV[3] + 0.9], 0.8), dim([0, LV[3] + 0.9], [W, LV[3] + 0.9], 0.8));
  sh.push(dim([W, 0], [W, LV[0]], -1.0), dim([W, LV[0]], [W, LV[1]], -1.0, '2.9'));
  return mv(sh, W + 1.8, 0.6);
}

// ---------- 그림 1: 방 넓이(확장 전) 와 기물 문턱 ----------
function areaShapes() {
  const sh = [], sy = 0.55, X0 = 3.2, cw = 2.5, y0 = 2.4;
  const Y = (a) => y0 + a * sy;
  for (const a of [0, 4, 8, 12, 16]) sh.push(line([[X0 - 0.4, Y(a)], [X0 + PLANS.length * cw, Y(a)]], 'grid'), text([X0 - 0.7, Y(a)], `${a}`, 's', { anchor: 'end' }));
  sh.push(text([0.2, Y(17.6)], '㎡', 's', { anchor: 'start' }));
  PLANS.forEach((p, i) => {
    const x = X0 + i * cw + 0.35;
    const bars = [p.r2, p.r3].filter((v) => v != null);
    bars.forEach((v, k) => {
      const bx = x + k * 0.75;
      sh.push(poly(rect(bx, Y(0), bx + 0.6, Y(v)), p.avg ? 'beyond' : p.expanded ? 'mass' : 'zone'));
      if (!p.expanded && p.addExp) sh.push(poly(rect(bx, Y(v), bx + 0.6, Y(v + p.addExp)), 'ghost'));
    });
    if (p.r1 != null) sh.push({ kind: 'circle', at: P([[x + 0.67, Y(p.r1)]])[0], r: 0.22, role: 'accent' });
    sh.push(text([x + 0.67, Y(0) - 0.7], p.short, 's'), text([x + 0.67, Y(0) - 1.6], p.site, 's'));
  });
  sh.push(line([[X0 - 0.4, Y(7.04)], [X0 + PLANS.length * cw, Y(7.04)]], 'accent'), text([X0 + PLANS.length * cw + 0.2, Y(7.04)], '1인 침실 7.04', 's', { anchor: 'start' }));
  sh.push(line([[X0 - 0.4, Y(9.8)], [X0 + PLANS.length * cw, Y(9.8)]], 'axis'), text([X0 + PLANS.length * cw + 0.2, Y(9.8)], '2인 침실 9.8', 's', { anchor: 'start' }));
  return { W: r2(X0 + PLANS.length * cw + 5.2), H: r2(Y(18.4)), sh };
}

// ---------- 그림 5: 확장 전과 후, 같은 1인 침실 묶음 ----------
const pre = countWays(3.0, 2.3, SINGLE), post = countWays(3.0, 3.8, SINGLE);
const dpre = countWays(4.38, 2.9, DOUBLE), dpost = countWays(4.38, 4.4, DOUBLE);
const minD = [2.4, 2.6, 2.7, 2.8, 3.0, 3.2].map((Wd) => { let a = null; for (let D = 1.8; D <= 4.6; D = +(D + 0.1).toFixed(1)) if (countWays(Wd, D, SINGLE).ways > 0) { a = D; break; } return [Wd, a]; });
function roomPanel(c, title, failNote) {
  const sh = [], { W: Wd, D } = c;
  sh.push(poly(rect(0, 0, Wd, D), 'space'));
  sh.push(...segs([[0, 0], [0, D], [Wd - 0.95, D]], 'cut'), ...segs([[Wd - 0.05, D], [Wd, D], [Wd, 0]], 'cut'), poly(rect(0.2, -0.06, Wd - 0.2, 0.06), 'opening'), line([[0, 0], [0.2, 0]], 'cut'), line([[Wd - 0.2, 0], [Wd, 0]], 'cut'));
  sh.push(...doorShapes(c.door));
  if (c.first) for (const f of c.first) { f.zones.forEach((z) => sh.push(poly(rect(...z), 'zone'))); sh.push(poly(rect(...f.body), 'beyond', f.name)); }
  else sh.push(text([Wd / 2, D / 2], failNote, 's'));
  sh.push(dim([0, 0], [Wd, 0], -0.45), dim([0, 0], [0, D], 0.45));
  return { title, width: 4.4, height: 4.9, shapes: mv(sh, 0.8, 0.7) };
}

// ---------- 그림 6: 유형 카드 고침 제안(대응도) ----------
function cardShapes() {
  const sh = [], box = (x, y, w, h, t, role = 'mass') => { sh.push(poly(rect(x, y, x + w, y + h), role), text([x + w / 2, y + h / 2], t, 's')); };
  box(0.3, 8.6, 6.6, 1.3, '0 기물 표(새로, 맨 앞)', 'zone');
  box(0.3, 6.8, 6.6, 1.3, '3 기능 프로그램(방 넓이 원문)', 'zone');
  box(0.3, 5.0, 6.6, 1.3, '7 파라미터(깊이·코어·층수)', 'zone');
  box(0.3, 3.2, 6.6, 1.3, '기술자: 입면·구조·구법', 'zone');
  box(0.3, 1.4, 6.6, 1.3, '하위 유형: 승강기 있음');
  box(9.6, 8.6, 6.2, 1.3, '#122 기물 · #125 문턱');
  box(9.6, 6.8, 6.2, 1.3, '공고문 방 넓이 9평면');
  box(9.6, 5.0, 6.2, 1.3, '전형 평면 · 법령(2차)');
  box(9.6, 3.2, 6.2, 1.3, '#134 · #135 · #138');
  box(9.6, 1.4, 6.2, 1.3, '15~28층, 6층 이상 승강기');
  [9.25, 7.45, 5.65, 3.85, 2.05].forEach((y) => sh.push({ kind: 'arrow', points: P([[9.5, y], [7.0, y]]), role: 'note' }));
  sh.push(text([3.6, 10.6], '유형 카드 TY-02a', 's'), text([12.7, 10.6], '근거', 's'));
  return { W: 16.2, H: 11.2, sh };
}

// ---------- 모으기 ----------
const plan = planShapes(), sec = sectionShapes(), ele = elevationShapes(), area = areaShapes(), card = cardShapes();
const chk = checkPlan();
const furnCount = chk.rooms.reduce((s, r) => s + r.n, 0), badCount = chk.rooms.reduce((s, r) => s + r.bad.length, 0), mehList = chk.rooms.flatMap((r) => r.meh);
const results = { check: chk, furnCount, badCount, meh: mehList, pre: pre.ways, preClean: pre.clean, post: post.ways, postClean: post.clean, dpre: dpre.ways, dpreClean: dpre.clean, dpost: dpost.ways, dpostClean: dpost.clean, minD };
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

const figures = [
  { id: 'F1', view: 'diagram', wide: true, width: area.W, height: area.H, shapes: area.sh, caption: TXT.cap.F1 },
  { id: 'F2', view: 'plan', wide: true, width: 23, height: 17.0, shapes: plan, caption: TXT.cap.F2(results) },
  { id: 'F3', view: 'section', width: 18.8, height: 15.2, shapes: sec, caption: TXT.cap.F3 },
  { id: 'F4', view: 'elevation', wide: true, width: r2(2 * W + 5.4), height: 15.4, shapes: ele, caption: TXT.cap.F4 },
  { id: 'F5', view: 'plan', panels: [roomPanel(pre, '확장 전 3.0 × 2.3', '놓을 수 없음'), roomPanel(post, '확장 후 3.0 × 3.8')], flow: true, caption: TXT.cap.F5(results) },
  { id: 'F6', view: 'diagram', width: card.W, height: card.H, shapes: card.sh, caption: TXT.cap.F6 },
];

const data = {
  id: 'R-2026-12-28-apartment-stairhall-case',
  title: '사례 뜯기 ②: 계단실형 아파트 전형 — 공고문의 방 넓이와 기물 표',
  date: '2026-12-28',
  dept: 'research',
  issue: 141,
  summary: TXT.summary(results),
  abstract: TXT.abstract(results),
  questions: TXT.questions,
  method: TXT.method,
  sources,
  claims,
  sections: TXT.sections(results, PLANS, FURN_TABLE),
  conclusion: TXT.conclusion(results),
  limitations: TXT.limitations,
  next: TXT.next,
  figures,
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(JSON.stringify({ furnCount, badCount, meh: mehList, pre: [pre.ways, pre.clean], post: [post.ways, post.clean], dpre: [dpre.ways, dpre.clean], dpost: [dpost.ways, dpost.clean], minD, gap: chk.faceGap }));
