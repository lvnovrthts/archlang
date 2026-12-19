// #83 도판. 예제 그림은 example.mjs 의 계산 결과에서, 나머지는 결정 문장을 우리 폴리곤으로 그린 것이다.
import { SOURCE, compute, poche, moveAxis, splitOffice, mergeRooms, OUT, unionLoops } from './example.mjs';

const r2 = (x) => Math.round(x * 100) / 100;
const pg = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points, role });
const tx = (at, text, o = {}) => ({ kind: 'text', at, text, ...o });
const dot = (at, text, role) => ({ kind: 'dot', at, ...(text ? { text } : {}), ...(role ? { role } : {}) });
const ar = (points, role, o = {}) => ({ kind: 'arrow', points, role, ...o });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const box = (x, y, w, h, role, lines, o = {}) => {
  const n = lines.length, gap = o.gap ?? 0.62;
  return [pg(rect(x, y, x + w, y + h), role), ...lines.map((t, i) => tx([o.left ? x + 0.3 : x + w / 2, y + h / 2 + ((n - 1) / 2 - i) * gap], t, { size: o.size ?? (i && !o.flat ? 's' : undefined), ...(o.left ? { anchor: 'start' } : {}) }))];
};
const shift = (shapes, dx, dy) => shapes.map((s) => ({ ...s, ...(s.points ? { points: s.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]) } : {}), ...(s.at ? { at: [r2(s.at[0] + dx), r2(s.at[1] + dy)] } : {}), ...(s.labelAt ? { labelAt: [r2(s.labelAt[0] + dx), r2(s.labelAt[1] + dy)] } : {}), ...(s.textAt ? { textAt: [r2(s.textAt[0] + dx), r2(s.textAt[1] + dy)] } : {}) }));

// ---------- 예제 평면 그리기 ----------
const base = compute(SOURCE);
const arc = (c, r, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [r2(c[0] + r * Math.cos(a)), r2(c[1] + r * Math.sin(a))]; });
function door(c, h) { // 문짝 90도 열림과 궤적. 경첩은 개구부의 첫 잼
  const d = c.doors.find((x) => x.id === h.fill.id), [p, q] = h.axis, w = h.width;
  const u = [(q[0] - p[0]) / w, (q[1] - p[1]) / w];
  const room = c.rooms.find((r) => r.id === d.to);
  let n = [-u[1], u[0]];
  const mid = [(p[0] + q[0]) / 2 + n[0] * 0.3, (p[1] + q[1]) / 2 + n[1] * 0.3];
  const inP = (pt, poly) => { let k = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) k = !k; } return k; };
  const there = room ? inP(mid, room.outline) : !c.rooms.some((r) => inP(mid, r.outline));
  if (!there) n = [-n[0], -n[1]];
  const f = 0.1, P = [p[0] + n[0] * f, p[1] + n[1] * f];
  const a0 = Math.atan2(u[1], u[0]); let a1 = Math.atan2(n[1], n[0]);
  while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a1 - a0 < -Math.PI) a1 += 2 * Math.PI;
  return [pl([P, [P[0] + n[0] * w, P[1] + n[1] * w]].map((x) => x.map(r2)), 'opening'), pl(arc(P, w, a0, a1), 'opening')];
}
const LAB = { S1: [2.5, 4.25], S2: [7, 4.95], S3: [7, 1.3] }; // 방 이름을 놓는 자리(축 선과 겹치지 않게)
function planShapes(c, { label = true, rooms = [], grid = false, src = SOURCE } = {}) {
  const S = [];
  for (const r of c.rooms) S.push(pg(r.outline, rooms.includes(r.id) ? 'zone' : 'space'));
  for (const l of poche(c)) S.push(pg(l, 'cut'));
  for (const h of c.holes) {
    if (h.fill?.kind === 'window') {
      const [x0, y0, x1, y1] = h.rect, hor = x1 - x0 > y1 - y0;
      S.push(pg(rect(x0, y0, x1, y1), 'opening'));
      S.push(hor ? pl([[x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]].map((p) => p.map(r2)), 'opening') : pl([[(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]].map((p) => p.map(r2)), 'opening'));
    } else S.push(...door(c, h));
  }
  if (label) for (const r of c.rooms) { const s = src.spaces.find((x) => x.id === r.id), [lx, ly] = LAB[r.id] ?? s.at; S.push(tx([lx, r2(ly + 0.33)], s.name)); S.push(tx([lx, r2(ly - 0.33)], `${r.area.toFixed(1)}㎡`, { size: 's' })); }
  return S;
}
const axisBubble = (p, t) => [{ kind: 'circle', at: p, r: 0.38, role: 'note' }, tx(p, t, { size: 's' })];
function axes(src, { x0 = -1, x1 = 9.5, y0 = -1, y1 = 6.6, hot = null } = {}) {
  const S = [];
  for (const [k, v] of Object.entries(src.axes)) {
    const role = k === hot ? 'accent' : 'axis';
    if (/[A-Z]/.test(k)) S.push(pl([[v, y0], [v, y1]], role), ...axisBubble([v, y1 + 0.38], k));
    else S.push(pl([[x0, v], [x1, v]], role), ...axisBubble([x0 - 0.38, v], k));
  }
  return S;
}
const OX = 2, OY = 1.7; // 예제 칸의 원점 여백
const exPanel = (title, shapes, w = 11.9, h = 9.2) => ({ title, width: w, height: h, shapes: shift(shapes, OX, OY) });

// ---------- F 흐름 ----------
function flow() {
  const rows = [
    ['12.05~06', '건축을 무엇으로 적나', ['물리·공간·질서 세 부류', '질서가 실체를 이끈다']],
    ['12.07~08', '선례와 표준은 어떻게 적었나', ['요소 정의서 열 장', '요소 사이 관계 아홉']],
    ['12.09~10', '정의서만으로 도면이 나오나', ['방 하나, 방 둘, 곡선 판', '빈칸을 찾아 메운다']],
    ['12.11~12', '방과 이웃은 누가 아나', ['벽 선에서 계산한다', '원자 목록 열다섯']],
    ['12.13~15', '쓰임은 어디에 적나', ['요구 그래프와 깊이', '대지·구역·난간·뷰']],
    ['12.16~18', '모두 한 벌로 맞물리나', ['부분 형식과 변환 계약', '액션 문장(12-18 정함)']],
  ];
  const S = [], H = 2.5; const top = rows.length * H;
  rows.forEach(([d, q, a], i) => {
    const y = top - (i + 1) * H + 0.35, h = 1.75;
    S.push(tx([1.25, y + h / 2], d, { size: 's' }));
    S.push(...box(2.7, y, 5.9, h, 'mass', [q]));
    S.push(ar([[8.7, y + h / 2], [9.7, y + h / 2]], 'note'));
    S.push(...box(9.8, y, 5.9, h, 'zone', a, { flat: true }));
    if (i < rows.length - 1) S.push(ar([[12.75, y], [12.75, y - 0.36], [5.65, y - 0.36], [5.65, y - 0.72]], 'note'));
  });
  return { view: 'diagram', width: 16, height: top, shapes: S };
}

// ---------- F 원자 열다섯 ----------
function atoms() {
  const cell = (c, r, name, sh) => [...shift(sh, c * 3.2 + 0.2, (3 - r) * 2.5 + 0.2), tx([c * 3.2 + 1.6, (3 - r) * 2.5 + 0.3], name, { size: 's' })];
  const wall = pg(rect(0.3, 1.15, 2.5, 1.45), 'cut');
  const phys = [
    cell(0, 0, '벽', [wall]), cell(1, 0, '기둥', [pg(rect(1.15, 1.05, 1.65, 1.55), 'cut')]),
    cell(0, 1, '보', [pl([[0.3, 1.5], [2.5, 1.5]], 'beyond'), pl([[0.3, 1.15], [2.5, 1.15]], 'beyond'), pg(rect(0.3, 1.15, 0.65, 1.5), 'cut')]),
    cell(1, 1, '슬래브', [pg(rect(0.3, 1.2, 2.5, 1.45), 'cut')]),
    cell(0, 2, '난간', [pl([[0.3, 1.8], [2.5, 1.8]], 'beyond'), pl([[0.3, 0.8], [2.5, 0.8]], 'beyond'), ...[0.3, 0.74, 1.18, 1.62, 2.06, 2.5].map((x) => pl([[x, 0.8], [x, 1.8]], 'beyond'))]),
    cell(1, 2, '개구부', [pg(rect(0.3, 1.15, 0.9, 1.45), 'cut'), pg(rect(1.9, 1.15, 2.5, 1.45), 'cut')]),
    cell(0, 3, '창', [pg(rect(0.3, 1.15, 0.9, 1.45), 'cut'), pg(rect(1.9, 1.15, 2.5, 1.45), 'cut'), pg(rect(0.9, 1.15, 1.9, 1.45), 'opening'), pl([[0.9, 1.3], [1.9, 1.3]], 'opening')]),
    cell(1, 3, '문', [pg(rect(0.3, 0.75, 0.9, 1.05), 'cut'), pg(rect(1.9, 0.75, 2.5, 1.05), 'cut'), pl([[0.9, 1.05], [0.9, 2.05]], 'opening'), pl(arc([0.9, 1.05], 1, 0, Math.PI / 2), 'opening')]),
  ].flat();
  const wide = (r, name, sh) => [...shift(sh, 1.8, (3 - r) * 2.5 + 0.2), tx([3.2, (3 - r) * 2.5 + 0.3], name, { size: 's' })];
  const space = [
    wide(0, '실(방)', [pg(rect(0.4, 0.75, 2.4, 1.95), 'cut'), pg(rect(0.55, 0.9, 2.25, 1.8), 'space')]),
    wide(1, '구역(방 여럿)', [pg(rect(0.2, 0.75, 1.4, 1.95), 'space'), pg(rect(1.4, 0.75, 2.6, 1.95), 'space'), pl([[1.4, 0.75], [1.4, 1.95]], 'beyond'), pg(rect(0.1, 0.65, 2.7, 2.05), 'zone')]),
    wide(2, '대지', [pg([[0.1, 0.7], [2.5, 0.55], [2.8, 1.9], [0.5, 2.05]], 'space'), pl([[0.1, 0.7], [2.5, 0.55], [2.8, 1.9], [0.5, 2.05], [0.1, 0.7]], 'axis'), pg(rect(0.9, 0.95, 2, 1.6), 'mass')]),
  ].flat();
  const order = [
    wide(0, '축(곧은 축, 굽은 경로)', [pl([[0, 1.0], [2.8, 1.0]], 'axis'), pl(arc([1.4, -1.1], 2.9, 1.07, 2.07), 'axis')]),
    wide(1, '격자', [...[0.3, 1.4, 2.5].map((x) => pl([[x, 0.6], [x, 2.1]], 'axis')), ...[0.9, 1.8].map((y) => pl([[0, y], [2.8, y]], 'axis'))]),
    wide(2, '레벨(높이 기준)', [pl([[0, 0.8], [2.3, 0.8]], 'axis'), pl([[0, 1.8], [2.3, 1.8]], 'axis'), tx([2.65, 0.8], 'L1', { size: 's' }), tx([2.65, 1.8], 'L2', { size: 's' })]),
    wide(3, '점 질서', [dot([0.5, 1]), dot([1.3, 1.8]), dot([2.3, 1.2])]),
  ].flat();
  return { view: 'diagram', panels: [{ title: '물리 요소 여덟', width: 6.6, height: 10.2, shapes: phys }, { title: '공간 요소 셋', width: 6.6, height: 10.2, shapes: space }, { title: '질서 요소 넷', width: 6.6, height: 10.2, shapes: order }] };
}

// ---------- F 위끝 ----------
function tops() {
  const rc = [
    pg(rect(1.6, 0.5, 2.4, 3.7), 'cut'), pg(rect(0.3, 3.7, 5.7, 4.1), 'cut'), pg(rect(1.6, 4.1, 2.4, 6.6), 'cut'),
    pg(rect(0.3, 0.1, 5.7, 0.5), 'cut'), pl([[1.1, 3.7], [2.9, 3.7]], 'accent'), tx([4.1, 3.3], '판 아랫면에서 멈춤', { size: 's', role: 'accent' }), tx([4.2, 2], '기둥'), tx([4.2, 4.55], '판'),
  ];
  const st = [
    pg(rect(0.3, 0.1, 1.75, 0.5), 'cut'), pg(rect(2.25, 0.1, 5.7, 0.5), 'cut'), pg(rect(0.3, 3.7, 1.75, 4.1), 'cut'), pg(rect(2.25, 3.7, 5.7, 4.1), 'cut'),
    pg(rect(1.8, 0.1, 2.2, 6.6), 'cut'), pl([[1.75, 3.7], [1.75, 4.1]], 'accent'), pl([[2.25, 3.7], [2.25, 4.1]], 'accent'), tx([4.1, 3.3], '판에 구멍이 생김', { size: 's', role: 'accent' }), tx([4.2, 2], '기둥'), tx([4.2, 4.55], '판'),
  ];
  return { view: 'section', panels: [{ title: '콘크리트: 기둥이 판 밑에서 멈춘다', width: 6, height: 6.8, shapes: rc }, { title: '철골: 기둥이 판을 지나간다', width: 6, height: 6.8, shapes: st }] };
}

// ---------- F 질서가 이끈다 ----------
function follow() {
  const P = (bx, ghost) => {
    const X = [0, bx, 10], Y = [0, 5], S = [];
    const d = 0.25;
    S.push(pg(rect(X[0] - d, Y[0] - d, X[2] + d, Y[1] + d), 'space'), pl([...rect(X[0] - d, Y[0] - d, X[2] + d, Y[1] + d), [X[0] - d, Y[0] - d]], 'beyond'));
    X.forEach((x, i) => { S.push(pl([[x, -1], [x, 6]], i === 1 && ghost !== undefined ? 'accent' : 'axis'), ...axisBubble([x, 6.45], 'ABC'[i])); });
    Y.forEach((y, i) => S.push(pl([[-1, y], [11, y]], 'axis'), ...axisBubble([-1.45, y], '12'[i])));
    if (ghost !== undefined) for (const y of Y) S.push(pg(rect(ghost - d, y - d, ghost + d, y + d), 'ghost'));
    for (const x of X) for (const y of Y) S.push(pg(rect(x - d, y - d, x + d, y + d), 'cut'));
    S.push(pg(rect(bx - 0.1, d, bx + 0.1, 5 - d), 'cut'));
    S.push(tx([bx / 2, 2.5], `${bx * 5}㎡`), tx([(bx + 10) / 2, 2.5], `${(10 - bx) * 5}㎡`));
    if (ghost !== undefined) S.push(ar([[ghost, 5.6], [bx, 5.6]], 'accent'));
    return shift(S, 2.1, 1.2);
  };
  return { view: 'plan', flow: true, panels: [{ title: '축 B 는 5.0', width: 13.4, height: 8.3, shapes: P(5) }, { title: '축 B 를 6.0 으로 옮긴 뒤', width: 13.4, height: 8.3, shapes: P(6, 5) }] };
}

// ---------- F 판 = 기본 ∪ 덧붙임 − 뚫기 ----------
function slab() {
  const cols = [0.5, 4, 7.5].flatMap((x) => [2, 6.5].map((y) => pg(rect(x - 0.2, y - 0.2, x + 0.2, y + 0.2), 'cut')));
  const b = rect(0.3, 1.8, 7.7, 6.7), add = rect(1.9, 0.3, 6.1, 1.8), cut = rect(4.9, 4, 6.7, 5.9);
  const all = unionLoops([[0.3, 1.8, 7.7, 6.7], [1.9, 0.3, 6.1, 1.8]])[0];
  const W = 8, H = 7.2;
  return { view: 'plan', wide: true, flow: true, panels: [
    { title: '기본 윤곽: 받침 바깥 면', width: W, height: H, shapes: [pg(b, 'zone'), ...cols] },
    { title: '덧붙임: 발코니', width: W, height: H, shapes: [pg(b, 'space'), pg(add, 'zone'), ...cols, { kind: 'dim', points: [[6.1, 0.3], [6.1, 1.8]], offset: -0.5, text: '1.5' }] },
    { title: '뚫기: 계단 자리', width: W, height: H, shapes: [pg(b, 'space'), pg(add, 'space'), pg(cut, 'zone'), ...cols] },
    { title: '계산한 판', width: W, height: H, shapes: [pg(all, 'space'), pl([...all, all[0]], 'beyond'), pg(cut, 'beyond'), pl([cut[0], cut[2]], 'beyond'), pl([cut[1], cut[3]], 'beyond'), ...cols] },
  ] };
}

// ---------- F 방이 나뉘는가 ----------
function cases() {
  const outer = [pg(rect(0.3, 0.3, 7.7, 0.5), 'cut'), pg(rect(0.3, 4.5, 7.7, 4.7), 'cut'), pg(rect(0.3, 0.5, 0.5, 4.5), 'cut'), pg(rect(7.5, 0.5, 7.7, 4.5), 'cut')];
  const W = 8, H = 5;
  return { view: 'plan', panels: [
    { title: '끝까지 닿은 벽: 방 둘', width: W, height: H, shapes: [pg(rect(0.4, 0.4, 4, 4.6), 'space'), pg(rect(4, 0.4, 7.6, 4.6), 'zone'), ...outer, pg(rect(3.9, 0.5, 4.1, 4.5), 'cut'), tx([2.2, 2.5], '방 1'), tx([5.8, 2.5], '방 2')] },
    { title: '중간에 멈춘 벽: 방 하나', width: W, height: H, shapes: [pg(rect(0.4, 0.4, 7.6, 4.6), 'space'), ...outer, pg(rect(3.9, 2, 4.1, 4.5), 'cut'), tx([4, 1.2], '방 1')] },
    { title: '트인 경계를 그음: 방 둘', width: W, height: H, shapes: [pg(rect(0.4, 0.4, 4, 4.6), 'space'), pg(rect(4, 0.4, 7.6, 4.6), 'zone'), ...outer, pl([[4, 0.5], [4, 4.5]], 'accent'), tx([2.2, 2.5], '방 1'), tx([5.8, 2.5], '방 2')] },
  ] };
}

// ---------- F 이름과 계보 ----------
function names() {
  const P = (src, hot, title) => {
    const c = compute({ ...src, requirement: { nodes: [], edges: [] } });
    const S = planShapes(c, { label: false, rooms: hot });
    for (const r of c.rooms) { const s = src.spaces.find((x) => x.id === r.id); S.push(tx([s.at[0], s.at[1] + (s.parents ? 0.35 : 0)], r.id, { size: 'l' })); if (s.parents) S.push(tx([s.at[0], s.at[1] - 0.55], `← ${s.parents.join('·')}`, { size: 's' })); }
    return { title, width: 10, height: 8, shapes: shift(S, 0.5, 1.3) };
  };
  return { view: 'plan', wide: true, panels: [
    P(SOURCE, [], '처음'), P(moveAxis(SOURCE, 2, 3.4), ['S2', 'S3'], '벽을 옮김: 이름 그대로'),
    P(splitOffice(SOURCE), ['S4', 'S5'], '벽을 세워 쪼갬: 새 이름 둘'), P(mergeRooms(SOURCE), ['S6'], '벽을 지워 합침: 새 이름 하나'),
  ] };
}

// ---------- F 요구와 대조 ----------
function requirement() {
  const N = { 외부: [5, 0.7], 사무실: [2.6, 3.2], 회의실: [7, 5.8], 탕비실: [7.6, 2.6] };
  const trim = (a, b, ra, rb) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return [[r2(a[0] + u[0] * ra), r2(a[1] + u[1] * ra)], [r2(b[0] - u[0] * rb), r2(b[1] - u[1] * rb)]]; };
  const g = [
    pl(trim(N.외부, N.사무실, 0.15, 1.45), 'beyond'), pl(trim(N.사무실, N.회의실, 1.45, 1.15), 'beyond'), pl(trim(N.사무실, N.탕비실, 1.45, 1.05), 'beyond'), pl(trim(N.회의실, N.탕비실, 1.15, 1.05), 'axis'),
    { kind: 'circle', at: N.사무실, r: 1.45, role: 'mass' }, { kind: 'circle', at: N.회의실, r: 1.15, role: 'mass' }, { kind: 'circle', at: N.탕비실, r: 1.05, role: 'mass' },
    tx([2.6, 3.5], '사무실'), tx([2.6, 2.85], '25~40㎡', { size: 's' }), tx([7, 6.1], '회의실'), tx([7, 5.45], '12~20㎡', { size: 's' }), tx([7.6, 2.9], '탕비실'), tx([7.6, 2.25], '6~14㎡', { size: 's' }),
    dot(N.외부, '외부'), tx([4.1, 5.25], '통해야 함', { size: 's' }), tx([8.75, 4.2], '통하면 안 됨', { size: 's' }),
  ];
  const c = base, S = planShapes(c, { label: false });
  const at = Object.fromEntries(SOURCE.spaces.map((s) => [s.id, s.at])); at[OUT] = [2, -1.75];
  for (const e of c.net.adjacency.filter((x) => x.passable)) S.push(pl(trim(at[e.a], at[e.b], e.a === OUT ? 0.45 : 0.55, e.b === OUT ? 0.45 : 0.55), 'accent'));
  for (const s of SOURCE.spaces) S.push({ kind: 'circle', at: s.at, r: 0.55, role: 'zone' }, tx(s.at, String(c.depth[s.id]), { size: 'l', role: 'accent' }), tx([s.at[0], s.at[1] + 0.95], s.name, { size: 's' }));
  S.push({ kind: 'circle', at: at[OUT], r: 0.45, role: 'zone' }, tx(at[OUT], '0', { role: 'accent' }), tx([3.1, -1.75], '외부', { size: 's' }));
  return { view: 'diagram', panels: [{ title: '사람이 적은 요구', width: 10.2, height: 8.6, shapes: g.map((s) => s) }, { title: '평면에서 계산한 통행과 깊이', width: 10.2, height: 8.6, shapes: shift(S, 0.5, 2.3) }] };
}

// ---------- F 액션 문장 ----------
function sentence() {
  const row = (y, name, text, words, when, role) => [
    ...box(0.2, y, 2.6, 1.7, 'mass', [name]), ...box(2.8, y, 8.4, 1.7, role, [text]),
    tx([13.6, y + 1.18], words, { size: 's' }), tx([13.6, y + 0.52], when, { size: 's', role: 'accent' }),
  ];
  return { view: 'diagram', width: 16, height: 6.7, shapes: [
    ...row(4.8, '조건구', '넓이가 30㎡보다 큰 방마다,', '명사·라벨·기술자', '걸 때 한 번 본다', 'space'),
    ...row(2.5, '작용구', '긴 변 가운데에서 둘로 쪼갠다.', '동사·명사·값', '차례대로 건다', 'space'),
    ...row(0.2, '결과구', '그러면 모든 방은 30㎡ 이하다.', '기술자', '고칠 때마다 검사', 'space'),
    ar([[7, 4.75], [7, 4.3]], 'note'), ar([[7, 2.45], [7, 2.0]], 'note'),
  ] };
}
function sentenceRun() {
  // 방 1 은 5×8 = 40㎡. 긴 변(세로) 가운데에서 쪼갠 뒤, 북쪽 외벽을 2.5 밖으로 옮긴다
  const room = (y0, y1, t, role) => [pg(rect(0, y0, 5, y1), role), tx([2.5, (y0 + y1) / 2 + 0.4], t), tx([2.5, (y0 + y1) / 2 - 0.4], `${5 * (y1 - y0)}㎡`, { size: 's' })];
  const ext = (h) => [pg(rect(-0.1, -0.1, 5.1, 0.1), 'cut'), pg(rect(-0.1, h - 0.1, 5.1, h + 0.1), 'cut'), pg(rect(-0.1, 0.1, 0.1, h - 0.1), 'cut'), pg(rect(4.9, 0.1, 5.1, h - 0.1), 'cut')];
  const mid = pg(rect(0.1, 3.9, 4.9, 4.1), 'cut');
  const P = (title, s) => ({ title, width: 8, height: 11.6, shapes: shift(s, 1.5, 0.6) });
  return { view: 'plan', flow: true, panels: [
    P('걸기 전', [...room(0, 8, '방 1', 'space'), ...ext(8)]),
    P('건 뒤', [...room(0, 4, '방 2', 'zone'), ...room(4, 8, '방 3', 'zone'), ...ext(8), mid]),
    P('나중에 외벽을 옮김', [...room(0, 4, '방 2', 'space'), ...room(4, 10.5, '방 3', 'space'), ...ext(10.5), mid, pl([[0, 10.5], [5, 10.5]], 'accent'), ar([[5.7, 8], [5.7, 10.4]], 'accent'), tx([2.5, 5.7], '30㎡ 초과 알림', { size: 's', role: 'accent' })]),
  ] };
}

// ---------- F 데이터 흐름 ----------
function dataflow() {
  const L = [['질서', '축·격자·경로·레벨·점'], ['실체', '벽·기둥·보·개구부·창·문'], ['판의 규칙', '기본·덧붙임·뚫기'], ['방 이름표', '이름·용도·기준점·부모'], ['요구', '방과 방의 관계, 넓이'], ['뷰', '어디를 잘라 볼지']];
  const C = [['1 자리', '축 이름을 좌표로'], ['2 연결표', '벽 선이 나눈 면 찾기'], ['3 이름', '기준점으로 방 이름 붙이기'], ['4 방', '경계·이웃·통행·넓이'], ['5 높이와 관통', '벽·기둥이 어디서 멈추나'], ['6 판', '윤곽·구멍·홈'], ['7 검사', '깊이와 요구 대조']];
  const R = [['도면', '평면·단면·입면'], ['IFC 파일', '다른 프로그램으로'], ['설명', '사람 말'], ['알림', '어긋난 요구, 경고']];
  const S = [tx([2.6, 15.5], '저장한다', { size: 'l' }), tx([8.4, 15.5], '계산한다', { size: 'l', role: 'accent' }), tx([13.9, 15.5], '내보낸다', { size: 'l' })];
  L.forEach((b, i) => S.push(...box(0.2, 12.75 - i * 2.45, 4.8, 1.9, 'mass', b)));
  C.forEach((b, i) => { S.push(...box(5.9, 12.95 - i * 2.1, 5.2, 1.7, 'zone', b)); if (i < C.length - 1) S.push(ar([[8.5, 12.95 - i * 2.1], [8.5, 12.55 - i * 2.1]], 'accent')); });
  R.forEach((b, i) => S.push(...box(12, 11.55 - i * 3.1, 3.8, 1.9, 'space', b)));
  S.push(ar([[5.05, 7.5], [5.85, 7.5]], 'note'), ar([[11.15, 7.5], [11.95, 7.5]], 'note'));
  return { view: 'diagram', width: 16, height: 16, shapes: S };
}

// ---------- F 예제 3단계 ----------
function steps() {
  const S1 = [...axes(SOURCE)];
  for (const w of SOURCE.walls) S1.push(pl(w.path.map((k) => base.V[k]), 'beyond'));
  for (const v of SOURCE.virtual) S1.push(pl(v.path.map((k) => base.V[k]), 'ghost'));
  for (const h of base.holes) S1.push(pl(h.axis, 'accent'));
  for (const s of SOURCE.spaces) S1.push(dot(s.at), tx([s.at[0], s.at[1] + (s.id === 'S3' ? -0.65 : 0.7)], s.name, { size: 's' }));
  // 양쪽 화살표: 방마다 경계를 안쪽으로 0.35 띄워 돈다
  const S2 = [];
  for (const r of base.rooms) S2.push(pg(r.outline, r.id === 'S2' ? 'zone' : 'space'));
  for (const p of base.net.edges) S2.push(pl([base.V[p.a] ?? base.net.vertices[p.a], base.V[p.b] ?? base.net.vertices[p.b]], p.kind === 'virtual' ? 'ghost' : 'beyond'));
  for (const h of base.net.halfedges) {
    const a = base.net.vertices[h.origin], b = base.net.vertices[h.dest], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], o = 0.35, e = 0.55;
    S2.push(ar([[a[0] + u[0] * e + n[0] * o, a[1] + u[1] * e + n[1] * o], [b[0] - u[0] * e + n[0] * o, b[1] - u[1] * e + n[1] * o]].map((p) => p.map(r2)), base.net.faces.find((f) => f.id === h.face)?.space === 'S2' ? 'accent' : 'note'));
  }
  for (const k of Object.keys(base.net.vertices)) S2.push(dot(base.net.vertices[k]));
  const S3 = [];
  for (const r of base.rooms) { S3.push(pg(r.outline, 'zone')); const s = SOURCE.spaces.find((x) => x.id === r.id); S3.push(tx([s.at[0], s.at[1] + 0.45], s.name), tx([s.at[0], s.at[1] - 0.45], `${r.area.toFixed(1)}㎡`, { size: 's' })); }
  return { view: 'plan', wide: true, flow: true, panels: [exPanel('저장한 것', S1), exPanel('연결표(계산)', S2), exPanel('방과 이웃(계산)', S3)] };
}

// ---------- F 평면과 단면 ----------
function planSection() {
  const plan = [...axes(SOURCE, { y0: -1.2 }), ...planShapes(base), pl([[7, -1.1], [7, -0.35]], 'accent'), pl([[7, 6.2], [7, 6.5]], 'accent'), tx([7.45, -0.95], 'X', { size: 's', role: 'accent' })];
  // 단면 x = 7, 서쪽을 본다. 가로 = y(오른쪽이 북쪽), 세로 = 높이
  const { t } = SOURCE.slab, L2 = SOURCE.levels.L2, top = base.top, S = [];
  const cutAt = 7, win = base.holes.filter((h) => h.rect[0] < cutAt && h.rect[2] > cutAt);
  S.push(pg(rect(-0.1, -t, 6.1, 0), 'cut'), pg(rect(-0.1, top, 6.1, L2), 'cut'));
  for (const b of base.bodies.filter((x) => x.rect[0] < cutAt && x.rect[2] > cutAt)) {
    const h = win.find((x) => x.host === b.id), [y0, y1] = [b.rect[1], b.rect[3]];
    if (!h) S.push(pg(rect(y0, 0, y1, top), 'cut'));
    else { S.push(pg(rect(y0, 0, y1, h.sill), 'cut'), pg(rect(y0, h.head, y1, top), 'cut'), pg(rect(y0, h.sill, y1, h.head), 'opening'), pl([[(y0 + y1) / 2, h.sill], [(y0 + y1) / 2, h.head]], 'opening')); }
  }
  const d2 = base.holes.find((h) => h.fill.id === 'D2'); S.push(pl([[d2.rect[1], 0], [d2.rect[1], d2.head], [d2.rect[3], d2.head], [d2.rect[3], 0]], 'opening'));
  for (const [k, z] of Object.entries(SOURCE.levels)) S.push(pl([[-1, z], [7.3, z]], 'axis'), tx([7.7, z], k, { size: 's' }));
  S.push(tx([1.2, 1.5], '탕비실', { size: 's' }), tx([3.4, 1.5], '회의실', { size: 's' }), { kind: 'dim', points: [[-0.1, 0], [-0.1, top]], offset: 0.7, text: base.height.toFixed(1) });
  return { view: 'plan', panels: [exPanel('평면', plan), { title: '단면 X (서쪽을 봄)', width: 11.9, height: 9.2, shapes: shift(S, 2, 2.6) }] };
}

// ---------- F 편집 ----------
function edit() {
  const m = moveAxis(SOURCE, 2, 3.4), c = compute(m);
  const A = [...axes(SOURCE, { hot: '2' }), ...planShapes(base)];
  const B = [...axes(m, { hot: '2' }), ...planShapes(c, { rooms: ['S2', 'S3'], src: m }), tx([7, 3.95], '요구는 12 이상', { size: 's', role: 'accent' }), ar([[-0.55, 2.4], [-0.55, 3.4]], 'accent')];
  return { view: 'plan', flow: true, panels: [exPanel('축 2 = 2.4', A), exPanel('축 2 = 3.4', B)] };
}

// ---------- F 빈칸 ----------
function gaps() {
  const rows = [
    ['질서', 1, '축·격자·레벨·점'], ['요소', 1, '열다섯, 정의서 v0.6'], ['요소 사이 관계', 2, '위끝·접합 됨, 구조 원문 남음'], ['방 계산', 2, '한 층은 됨, 여러 층 남음'],
    ['요구와 기술자', 2, '깊이·통행 됨, 어휘 남음'], ['액션 문장', 2, '꼴 정함(12-18)'], ['부분', 2, '포치·현관·홀만 시험'], ['유형', 3, '꼴만 정함, 카드 없음'], ['매스', 3, '밑그림 역할만 정함'],
  ];
  const S = [], H = 1.55, n = rows.length;
  ['됨', '일부', '아직'].forEach((t, i) => S.push(tx([6.3 + i * 1.7, n * H + 0.45], t, { size: 's' })));
  rows.forEach(([a, k, t], i) => {
    const y = (n - 1 - i) * H + 0.15;
    S.push(...box(0.2, y, 4.8, 1.2, 'mass', [a]));
    for (let j = 1; j <= 3; j++) S.push({ kind: 'circle', at: [6.3 + (j - 1) * 1.7, y + 0.6], r: 0.36, role: j === k ? 'zone' : 'ghost' });
    S.push(dot([6.3 + (k - 1) * 1.7, y + 0.6], '', 'accent'), tx([10.7, y + 0.6], t, { size: 's', anchor: 'start' }));
    if (i < n - 1) S.push(ar([[2.6, y], [2.6, y - 0.36]], 'note'));
  });
  return { view: 'diagram', width: 17.2, height: n * H + 0.9, shapes: S };
}

export const FIGS = { flow: flow(), atoms: atoms(), tops: tops(), follow: follow(), slab: slab(), cases: cases(), names: names(), requirement: requirement(), sentence: sentence(), sentenceRun: sentenceRun(), dataflow: dataflow(), steps: steps(), planSection: planSection(), edit: edit(), gaps: gaps() };
