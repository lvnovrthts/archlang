#!/usr/bin/env node
// #99 평면 형식과 공간 개념 v0: 판정 시험, 도판, 표를 만들어 article.json 의 {{자리}} 에 넣고 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rect } from '../2026-12-19-form-type-axes/form.mjs';
import { read as read89 } from '../2026-12-19-form-type-axes/form.mjs';
import { HOUSING } from '../2026-12-19-form-type-axes/plans.mjs';
import { judge, T } from './judge.mjs';
import { LINKS, LAYOUTS, SCOPES } from './plans.mjs';
import { CONCEPTS, FLAT } from './concepts.mjs';
import { FORMS, TOGETHER, BLOCKED, SENTENCES, AXES } from './forms.mjs';
import { hall, lobby, atrium, diff, count } from './parts.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const r1 = (x) => Math.round(x * 10) / 10;

// ---- 1. 판정 시험 ----
const run = (p) => ({ p, r: judge(p) });
const A = LINKS.map(run), B = LAYOUTS.map(run), S = SCOPES.map(run), all = [...A, ...B];
const WANT = { // 그릴 때 뜻한 값: 배열, 이음, 고리, 대칭, 입구와 축, 가운데, 크기
  앙필라드: [['선'], ['방 지나 방(한 줄)'], '나무', '거울 두 축', '축 위', '벽', '고름'],
  '한쪽 복도': [['선'], ['복도'], '나무', '거울 한 축', '축 밖', '벽', '고름'],
  '복도 + 앙필라드': [['선'], ['복도', '방 지나 방(한 줄)'], '그물', '거울 한 축', '축 밖', '벽', '고름'],
  '가운데 복도': [['선'], ['복도'], '나무', '거울 두 축', '축 위', '복도', '고름'],
  '방들의 그물': [['격자'], ['방 지나 방(그물)'], '그물', '거울 두 축', '축 밖', '벽', '고름'],
  '열린 한 칸': [['없음(방이 없다)'], ['열린 한 칸'], '나무', '거울 두 축', '축 위', '열린 바닥', '한 칸뿐'],
  '큰 홀': [['중심'], ['홀'], '나무', '거울 두 축', '축 위', '홀', '하나가 큼'],
  '중정 둘레': [['중심', '고리'], ['둘레 복도'], '고리 하나', '거울 두 축', '축 위', '빈 칸(중정)', '고름'],
  '아홉 칸': [['중심', '격자'], ['홀', '방 지나 방(그물)'], '그물', '거울 두 축', '축 위', '홀', '고름'],
  바람개비: [['중심', '방사'], ['복도'], '나무', '돌림만', '축 없음', '홀', '고름'],
  묶음: [['묶음'], ['홀'], '나무', '없음', '축 없음', '홀', '하나가 큼'],
  '본동 1층': [['중심'], ['홀', '방 지나 방(그물)'], '고리 하나', '없음', '축 없음', '홀', '하나가 큼'],
  '본동 위층': [['중심', '고리'], ['둘레 복도'], '고리 하나', '거울 한 축', '축 위', '빈 칸(중정)', '고름'],
  날개: [['선'], ['복도'], '나무', '거울 두 축', '축 위', '복도', '고름'],
};
const KEYS = ['arr', 'link', 'loop', 'sym', 'entry', 'at', 'size'];
for (const { p, r } of [...all, ...S]) {
  check(`${p.id}: 그릴 때 뜻한 값 = 계산한 값`, WANT[p.id], KEYS.map((k) => r.v[k]));
  check(`${p.id}: 겹침 없음·면적 합·모든 칸에 닿음`, { faces: true, area: true, reach: true }, r.ok);
}
for (const { p, r } of all) if (r.m.rooms) check(`${p.id}: 25 m² 방 여덟`, true, r.m.rooms === 8 && r1(r.m.total - r.m.pass) === 200);
const by = Object.fromEntries([...all, ...S].map((x) => [x.p.id, x]));

// #89 일곱 안을 이음 축으로 다시 읽는다(세대 = 방)
const U = { 세대: '방', 복도: '통행', 홀: '통행' };
const MAP89 = { '코어 직접': '홀', 편복도: '복도', 중복도: '복도', '둘레 복도': '둘레 복도', 직접: '(방마다 바깥 문)' };
const H89 = HOUSING.map((p) => { const r = judge({ ...p, rooms: p.rooms.map((x) => ({ ...x, use: U[x.use] ?? '코어' })) }); const a = read89(p).v.access; return { name: p.name, access: a, want: MAP89[a], got: r.v.link.join(' + ') || '(방마다 바깥 문)', ratio: Math.max(0, ...Object.entries(r.ratio).map(([, v]) => v)) }; });
const same89 = H89.filter((x) => x.want === x.got), diff89 = H89.filter((x) => x.want !== x.got);

// ---- 2. 겹침 ----
const key = (a, b) => [a, b].sort((x, y) => FORMS.indexOf(x) - FORMS.indexOf(y)).join('|');
const tog = new Map(TOGETHER.map((x) => [key(x[0], x[1]), x])), blk = new Map(BLOCKED.map((x) => [key(x[0], x[1]), x]));
check('겹침 표: 같은 짝이 두 번 나오지 않음', [TOGETHER.length, BLOCKED.length, 0], [tog.size, blk.size, [...tog.keys()].filter((k) => blk.has(k)).length]);
check('겹침 표: 모르는 형식 이름 없음', 0, [...TOGETHER, ...BLOCKED].filter((x) => !FORMS.includes(x[0]) || !FORMS.includes(x[1])).length);
const formsOf = ({ r }) => { const v = r.v, f = new Set(v.arr.filter((x) => FORMS.includes(x))); for (const l of v.link) f.add(l.startsWith('방 지나 방') ? '방 지나 방' : l === '둘레 복도' ? '복도' : l); if (Object.values(r.kind).includes('홀')) f.add('홀'); if (v.sym.startsWith('거울')) f.add('거울 대칭'); return [...f]; };
const seen = new Map();
for (const x of all) { const f = formsOf(x); for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) { const k = key(f[i], f[j]); seen.set(k, [...(seen.get(k) ?? []), x.p.id]); } }
check('시험 평면에서 함께 나온 짝 가운데 막음으로 적은 것', [], [...seen.keys()].filter((k) => blk.has(k)));
check('시험 평면에서 함께 나온 짝은 모두 함께로 적었다', [], [...seen.keys()].filter((k) => !tog.has(k)));
const nPairs = (FORMS.length * (FORMS.length - 1)) / 2, nTog = tog.size, nBlk = blk.size, nFree = nPairs - nTog - nBlk;
const citesText = (cs) => cs.split(', ').some((c) => Number(c.slice(1)) < 68);
const togText = TOGETHER.filter((x) => citesText(x[4])).length, togTest = TOGETHER.filter((x) => seen.has(key(x[0], x[1]))).length;
const togOurs = TOGETHER.filter((x) => x[4] === 'C75').length;
const cause = (k) => BLOCKED.filter((x) => x[2] === k).length;

// ---- 3. 부분 ----
const P = { 홀: hall('H1'), 로비: lobby('L1'), 아트리움: atrium('A1') };
for (const [k, p] of Object.entries(P)) check(`부분 ${k}: 결과 불변식`, [], Object.entries(p.inv).filter(([, v]) => !v).map(([n]) => n));
const a5 = diff(atrium('A1'), atrium('A1', { to: 5 })), badHall = hall('H1', { w: 12, d: 3 });
check('아트리움 4층 → 5층: 지운 원자 없음', 0, a5.drop);
check('홀 폭을 3 m 로 줄이면 길이 비 불변식이 어긋난다', false, badHall.inv['긴 변 ÷ 짧은 변 < 3']);

// ---- 4. 도판 도구 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role) => ({ kind: 'polyline', points, role });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points, role, ...o });
const circ = (x, y, r, role = 'cut') => ({ kind: 'circle', at: [x, y], r, role });
const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [a + x, b + y]) } : {}), ...(o.at ? { at: [o.at[0] + x, o.at[1] + y] } : {}) }));
// 두께 있는 벽. gaps = 시작점에서 잰 [시작, 끝]
function wall([a, b], [c, d], gaps = [], t = 0.3, role = 'cut') {
  const L = Math.hypot(c - a, d - b), u = [(c - a) / L, (d - b) / L], n = [(-u[1] * t) / 2, (u[0] * t) / 2], out = [];
  let s = -t / 2;
  const seg = (p, q) => { if (q - p < 0.02) return; const A0 = [a + u[0] * p, b + u[1] * p], B0 = [a + u[0] * q, b + u[1] * q]; out.push(poly([[A0[0] - n[0], A0[1] - n[1]], [B0[0] - n[0], B0[1] - n[1]], [B0[0] + n[0], B0[1] + n[1]], [A0[0] + n[0], A0[1] + n[1]]], role)); };
  for (const [g0, g1] of [...gaps].sort((x, y) => x[0] - y[0])) { seg(s, g0); s = g1; }
  seg(s, L + t / 2);
  return out;
}
const box = (x0, y0, x1, y1, g = {}, t = 0.3) => [...wall([x0, y0], [x1, y0], g.s, t), ...wall([x1, y0], [x1, y1], g.e, t), ...wall([x0, y1], [x1, y1], g.n, t), ...wall([x0, y0], [x0, y1], g.w, t)];
const dash = (a, b) => line([a, b], 'axis');

// 시험 평면 그리기
function draw({ p, r }, ox, oy, { axis = true, label = true } = {}) {
  const out = [];
  for (const rm of p.rooms) {
    if (rm.use === '방') out.push(poly(rm.poly, 'mass'));
    else if (p.holeArea && p.voids && rm.at && rm.poly.length === 4) { const [a, b] = rm.poly[0], [c, d] = rm.poly[2], [e, f] = p.voids[0][0], [g, h] = p.voids[0][2]; for (const q of [[a, b, c, f], [a, h, c, d], [a, f, e, h], [g, f, c, h]]) out.push(poly(rect(...q), 'fillz')); }
    else out.push(poly(rm.poly, rm.use === '통행' ? 'fillz' : 'space'));
  }
  for (const e of r.E) {
    if (e.kind === 'virtual') continue;
    const ext = e.sp.some((s) => ['외부', '이름 없음'].includes(s));
    const g = e.openings.map((o) => [o.s[0] - e.s[0], o.s[1] - e.s[0]]);
    out.push(...wall(e.p, e.q, g, ext ? 0.34 : 0.16));
  }
  for (const [x, y] of p.cols ?? []) out.push(circ(x, y, 0.28));
  const xs = p.rooms.flatMap((q) => q.poly.map((k) => k[0])), ys = p.rooms.flatMap((q) => q.poly.map((k) => k[1])), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (axis && r.mx) out.push(dash([r.C[0], y0 - 1], [r.C[0], y1 + 1]));
  if (axis && r.my) out.push(dash([x0 - 1, r.C[1]], [x1 + 1, r.C[1]]));
  if (r.en) { const [x, y] = r.en.at, h = r.en.horiz, d = h ? (y < r.C[1] ? -1 : 1) : x < r.C[0] ? -1 : 1; out.push(arrow(h ? [[x, y + d * 2.6], [x, y + d * 0.3]] : [[x + d * 2.6, y], [x + d * 0.3, y]])); }
  // 이음을 선으로: 방 문을 잇는 길
  return mv(out.map((s) => (s.role === 'fillz' ? { ...s, role: 'zone' } : s)), ox - x0, oy - y0);
}
const figures = [];
const fig = (id, view, width, height, shapes, caption, o = {}) => figures.push({ id, view, width, height, units: view === 'diagram' ? '' : 'm', caption, shapes, ...o });

// F1 원자·관계·부분: 같은 자리를 세 가지로
{
  const a = [poly(rect(0, 0, 6, 7), 'mass'), poly(rect(6, 0, 18, 7), 'zone'), ...box(0, 0, 18, 7, { s: [[11, 13]] }), ...wall([6, 0], [6, 7], [[3, 4]], 0.2), text([12, 3.5], '실 하나', 'l', { role: 'accent' })];
  const b = [poly(rect(0, 0, 18, 7), 'mass'), ...box(0, 0, 18, 7, { w: [[3, 4]], e: [[3, 4]] }), ...wall([6, 0], [6, 7], [[3, 4]], 0.2), ...wall([12, 0], [12, 7], [[3, 4]], 0.2), arrow([[-1.5, 3.5], [19.5, 3.5]]), text([9, 5.3], '문 넷이 한 줄', 'l', { role: 'accent' })];
  const cols = [0, 3, 6, 9, 12, 15, 18];
  const c = [poly(rect(0, 3, 18, 7), 'mass'), poly(rect(0, 0, 18, 3), 'zone'), ...box(0, 3, 18, 7, { s: [[2.5, 3.5], [8.5, 9.5], [14.5, 15.5]] }), ...cols.map((x) => circ(x, 0, 0.3)), dash([0, 0], [18, 0]), text([9, 1.4], '기둥 줄 + 트인 변 + 실', 'l', { role: 'accent' })];
  const sh = [...mv(a, 3, 25), text([0, 33.8], '원자: 홀', 'l', { anchor: 'start' }), ...mv(b, 3, 13), text([0, 21.8], '관계: 앙필라드', 'l', { anchor: 'start' }), ...mv(c, 3, 1), text([0, 9.8], '부분: 아케이드', 'l', { anchor: 'start' })];
  fig('F1', 'plan', 25, 35, sh, '같은 크기 건물에서 이름이 서는 자리 셋. 위: 홀은 실 하나에 붙는 이름이다. 가운데: 앙필라드는 새로 놓는 것이 없고 문 넷이 한 축에 정렬한 관계다. 아래: 아케이드는 기둥 줄과 트인 변과 실이 한 번에 놓이는 부분이다. 우리 판단이다 [C77].');
}
// 개념 자리 통계 그림 대신 표로. F2 홀 유형
const lab = (x, y, t) => text([x, y], t, 'l');
{
  const c1 = [poly(rect(4.5, 0, 7.5, 10), 'zone'), ...box(0, 0, 12, 10, { s: [[5.3, 6.7]], n: [[5.5, 6.5]] }), ...wall([4.5, 0], [4.5, 10], [[2, 3], [7, 8]], 0.18), ...wall([7.5, 0], [7.5, 10], [[2, 3], [7, 8]], 0.18), ...wall([0, 5], [4.5, 5], [], 0.18), ...wall([7.5, 5], [12, 5], [], 0.18)];
  const c2 = [poly(rect(0, 2.5, 12, 10), 'zone'), ...box(0, 0, 12, 10, { s: [[5, 7]] }), ...wall([0, 2.5], [12, 2.5], [[2.5, 4], [8, 9.5]], 0.18)];
  const c3 = [poly(rect(3.5, 3, 8.5, 7), 'zone'), ...box(0, 0, 12, 10, { s: [[5.4, 6.6]] }), ...wall([3.5, 0], [3.5, 10], [[4.5, 5.5]], 0.18), ...wall([8.5, 0], [8.5, 10], [[4.5, 5.5]], 0.18), ...wall([3.5, 3], [8.5, 3], [[2, 3]], 0.18), ...wall([3.5, 7], [8.5, 7], [[2, 3]], 0.18), ...wall([0, 3.5], [3.5, 3.5], [], 0.18), ...wall([8.5, 6.5], [12, 6.5], [], 0.18)];
  const c4 = [poly(rect(0, 0, 12, 10), 'zone'), ...box(0, 0, 12, 10, { s: [[5, 7]] }), ...[1.5, 4.5, 7.5, 10.5].flatMap((x) => [2, 5, 8].map((y) => circ(x, y, 0.35)))];
  const ring = (r, n = 40) => Array.from({ length: n }, (_, i) => [6 + r * Math.cos((2 * Math.PI * i) / n), 5 + r * Math.sin((2 * Math.PI * i) / n)]);
  const c5 = [poly(rect(0, 0, 12, 10), 'mass'), poly(ring(3.4), 'zone'), ...box(0, 0, 12, 10, { s: [[5.3, 6.7]] }), ...wall([5.2, 0], [5.2, 1.7], [], 0.18), ...wall([6.8, 0], [6.8, 1.7], [], 0.18)];
  const st = Array.from({ length: 8 }, (_, i) => line([[3.4 + 0.5 * i, 7.2], [3.4 + 0.5 * i, 9]], 'note'));
  const c6 = [poly(rect(3, 0, 9, 10), 'zone'), ...box(0, 0, 12, 10, { s: [[5.3, 6.7]] }), ...wall([3, 0], [3, 10], [[3.5, 4.5], [6, 7]], 0.18), ...wall([9, 0], [9, 10], [[3.5, 4.5], [6, 7]], 0.18), ...st, line([[3.2, 7.2], [7.4, 7.2]], 'beyond'), arrow([[3.4, 8.1], [7.2, 8.1]], 'note')];
  const names = ['① 통로 홀', '② 모임 홀', '③ 분배 홀', '④ 기둥 홀', '⑤ 둥근 홀', '⑥ 계단 홀'];
  const sh = [c1, c2, c3, c4, c5, c6].flatMap((c, i) => { const x = (i % 3) * 15 + 1, y = i < 3 ? 15 : 1; return [...mv(c, x, y), lab(x + 6, y + 11.6, names[i])]; });
  fig('F2', 'plan', 44, 28, sh, '부분 유형: 홀 여섯. 파란 칸이 홀이다. ① 집을 가로질러 양옆 방을 잇는다 ② 사람이 모이는 큰 방이다 ③ 방들이 문으로 매달린다 ④ 기둥이 지붕을 받친다 ⑤ 윤곽이 원이다 ⑥ 계단이 들어 있다. ①②④⑤의 뜻은 문헌에 있고 [C8, C10, C11, C58], ③⑥과 여섯으로 묶은 것은 우리 정리다 [C76].');
}
// F3 로비 유형
{
  const lift = (x, y, n = 2) => Array.from({ length: n }, (_, i) => [poly(rect(x + 2 * i, y, x + 2 * i + 2, y + 2), 'mass'), line([[x + 2 * i, y], [x + 2 * i + 2, y + 2]], 'note'), line([[x + 2 * i, y + 2], [x + 2 * i + 2, y]], 'note')]).flat();
  const l1 = [poly(rect(0, 2.2, 12, 10), 'zone'), poly(rect(4, 0, 8, 2.2), 'space'), ...wall([0, 2.2], [4, 2.2]), ...wall([8, 2.2], [12, 2.2]), ...wall([4, 0], [8, 0], [[1.2, 2.8]]), ...wall([4, 0], [4, 2.2]), ...wall([8, 0], [8, 2.2]), ...wall([4, 2.2], [8, 2.2], [[1.2, 2.8]], 0.18), ...wall([0, 2.2], [0, 10]), ...wall([12, 2.2], [12, 10]), ...wall([0, 10], [12, 10], [[5.2, 6.8]])];
  const l2 = [poly(rect(3, 0, 9, 10), 'zone'), poly(rect(0, 0, 3, 10), 'mass'), poly(rect(9, 0, 12, 10), 'mass'), ...box(0, 0, 12, 10, { s: [[5, 7]], n: [[5, 7]] }), ...wall([3, 0], [3, 10], [[4.5, 5.5]], 0.18), ...wall([9, 0], [9, 10], [[4.5, 5.5]], 0.18), arrow([[6, 0.8], [6, 9.2]])];
  const l3 = [poly([[0, 0], [8, 0], [8, 5], [5, 5], [5, 8], [0, 8]], 'zone'), poly([[8, 0], [12, 0], [12, 10], [0, 10], [0, 8], [5, 8], [5, 5], [8, 5]], 'mass'), ...box(0, 0, 12, 10, { s: [[1, 2.4], [4, 5.4]], w: [[1, 2.4], [4, 5.4]] }), ...wall([8, 0], [8, 5], [[2, 3]], 0.18), ...wall([5, 5], [8, 5], [], 0.18), ...wall([5, 5], [5, 8], [[1, 2]], 0.18), ...wall([0, 8], [5, 8], [], 0.18)];
  const l4 = [poly(rect(0, 3.6, 12, 6.4), 'zone'), ...lift(2, 1.6, 4), ...lift(2, 6.4, 4), ...wall([0, 1.6], [0, 8.4], [[2, 4.8]]), ...wall([12, 1.6], [12, 8.4], [[2, 4.8]]), ...wall([0, 1.6], [12, 1.6]), ...wall([0, 8.4], [12, 8.4])];
  const seat = [1.2, 2.2, 3.2].map((k) => line([[2.5, 4 + k], [9.5, 4 + k]], 'note'));
  const l5 = [poly(rect(0, 0, 12, 3.4), 'zone'), poly(rect(1.2, 3.4, 10.8, 10), 'mass'), ...box(0, 0, 12, 3.4, { s: [[3, 4.4], [7.6, 9]], n: [[2.4, 3.6], [8.4, 9.6]] }), ...wall([1.2, 3.4], [1.2, 10]), ...wall([10.8, 3.4], [10.8, 10]), ...wall([1.2, 10], [10.8, 10]), ...seat];
  const l6 = [poly(rect(1, 2, 11, 8), 'zone'), ...[[0, 5, 1.6, 5], [12, 5, 10.4, 5], [3.5, 0.4, 3.5, 2.6], [8.5, 0.4, 8.5, 2.6], [3.5, 9.6, 3.5, 7.4], [8.5, 9.6, 8.5, 7.4]].map(([a, b, c, d]) => arrow([[a, b], [c, d]])), ...box(1, 2, 11, 8, { s: [[1.6, 3.4], [6.6, 8.4]], n: [[1.6, 3.4], [6.6, 8.4]], w: [[2, 4]], e: [[2, 4]] })];
  const names = ['① 전실 딸린 로비', '② 관통 로비', '③ 모서리 로비', '④ 승강기 로비', '⑤ 포이어', '⑥ 콩코스'];
  const sh = [l1, l2, l3, l4, l5, l6].flatMap((c, i) => { const x = (i % 3) * 15 + 1, y = i < 3 ? 15 : 1; return [...mv(c, x, y), lab(x + 6, y + 11.6, names[i])]; });
  fig('F3', 'plan', 44, 28, sh, '부분 유형: 로비 여섯. ① 바깥문과 안문 사이에 전실을 둔다 ② 앞뒤로 뚫려 지나간다 ③ 두 길에 면한 모서리에서 들어온다 ④ 승강기가 마주 본다 ⑤ 객석 앞에서 관객이 모인다 ⑥ 여러 길이 모인다. ①④⑤⑥의 뜻은 문헌에 있고 [C3, C6, C13, C59], ②③과 묶음은 우리 정리다 [C76].');
}
// F4 아트리움 평면과 단면
{
  const fh = 1.7, n = 4;
  const plan = (body, at) => [poly(rect(...body), 'mass'), poly(rect(...at), 'zone'), line([...rect(...body), [body[0], body[1]]], 'beyond')];
  const kinds = [
    ['① 네 면(가운데)', [0, 0, 11, 8], [3.5, 2.5, 7.5, 5.5], [[0, 3.5], [7.5, 11]], [3.5, 7.5]],
    ['② 세 면(반쯤)', [0, 0, 11, 8], [3.5, 0, 7.5, 5], [[0, 3.5], [7.5, 11]], [3.5, 7.5]],
    ['③ 두 면(길게)', [0, 0, 11, 8], [4, 0, 7, 8], [[0, 4], [7, 11]], [4, 7]],
    ['④ 한 면(붙은)', [0, 0, 11, 8], [7.5, 0, 11, 8], [[0, 7.5]], [7.5, 11]]];
  const sh = kinds.flatMap(([name, body, at, floors, gap], i) => {
    const x = i * 13.2 + 0.6, s = [];
    s.push(...mv([...plan(body, at), dash([-0.7, 3.6], [11.7, 3.6])], x, 12.4));
    for (let k = 0; k <= n; k++) for (const [a, b] of k ? floors : [[0, 11]]) s.push(...mv([poly(rect(a, k * fh, b, k * fh + 0.22), 'cut')], x, 1));
    for (const [a, b] of floors) for (const e of [a, b]) if (e === 0 || e === 11) s.push(...mv([poly(rect(e ? 10.8 : 0, 0, e ? 11 : 0.2, n * fh), 'cut')], x, 1));
    if (i === 3) s.push(...mv([poly(rect(10.85, 0, 11, n * fh), 'zone')], x, 1));
    s.push(...mv([poly(rect(gap[0], 0.22, gap[1], n * fh), 'zone'), line([[gap[0], n * fh + 0.22], [(gap[0] + gap[1]) / 2, n * fh + 1], [gap[1], n * fh + 0.22]], 'accent')], x, 1));
    for (let k = 1; k < n; k++) for (const e of gap) if (e < 11) s.push(...mv([line([[e, k * fh + 0.22], [e, k * fh + 0.8]], 'beyond')], x, 1));
    s.push(lab(x + 5.5, 22.4, name));
    return s;
  });
  fig('F4', 'plan', 53.4, 23.4, sh, '부분 유형: 아트리움 넷을 평면(위)과 단면(아래)으로. 건물 몸통과 맞닿는 면의 수로 가른다 [C54]. 파란 칸이 여러 층을 뚫은 빈 칸, 지붕의 파란 선이 천창이다. 일점쇄선은 자른 자리다. 평면만 보면 ①은 중정과 같다. 지붕이 덮이는지는 단면에서만 보인다.', { wide: true });
}
// F5 그 밖의 부분
{
  const cols = (xs, y) => xs.map((x) => circ(x, y, 0.28));
  const X = [0, 2.4, 4.8, 7.2, 9.6, 12];
  const g1 = [poly(rect(0, 5, 12, 10), 'mass'), poly(rect(2.4, 1.8, 9.6, 5), 'zone'), ...box(0, 5, 12, 10, { s: [[5.2, 6.8]] }), ...cols([2.4, 4.8, 7.2, 9.6], 1.8), dash([2.4, 1.8], [9.6, 1.8])];
  const g2 = [poly(rect(0, 2, 12, 10), 'mass'), poly(rect(2.4, 2, 9.6, 4.8), 'zone'), ...wall([0, 2], [2.4, 2]), ...wall([9.6, 2], [12, 2]), ...wall([0, 2], [0, 10]), ...wall([12, 2], [12, 10]), ...wall([0, 10], [12, 10]), ...wall([2.4, 2], [2.4, 4.8], [], 0.18), ...wall([9.6, 2], [9.6, 4.8], [], 0.18), ...wall([2.4, 4.8], [9.6, 4.8], [[3, 4.2]], 0.18), ...cols([4.8, 7.2], 2), dash([2.4, 2], [9.6, 2])];
  const g3 = [poly(rect(1, 0, 11, 10), 'zone'), poly(rect(3, 2, 9, 8), 'space'), ...box(1, 0, 11, 10, { s: [[4.4, 5.6]] }), ...[3, 5, 7, 9].flatMap((x) => [2, 8].map((y) => circ(x, y, 0.28))), ...[4, 6].flatMap((y) => [3, 9].map((x) => circ(x, y, 0.28))), line([...rect(3, 2, 9, 8), [3, 2]], 'axis')];
  const g4 = [poly(rect(4.6, 4, 7.4, 8), 'mass'), poly(rect(0, 5, 4.6, 7), 'zone'), poly(rect(7.4, 5, 12, 7), 'zone'), ...wall([0, 7], [4.6, 7]), ...wall([7.4, 7], [12, 7]), ...cols([0, 2.3], 5), ...cols([9.7, 12], 5), ...box(4.6, 4, 7.4, 8, { s: [[0.7, 2.1]], n: [[0.7, 2.1]] }), arrow([[6, 2], [6, 9.6]]), dash([0, 5], [4.6, 5]), dash([7.4, 5], [12, 5])];
  const g5 = [poly(rect(0, 2, 12, 8), 'mass'), poly(rect(4, 8, 8, 10), 'zone'), ...wall([0, 2], [12, 2], [[8.5, 9.5]]), ...wall([0, 2], [0, 8]), ...wall([12, 2], [12, 8]), ...wall([0, 8], [4, 8]), ...wall([8, 8], [12, 8]), ...wall([4, 8], [4, 10]), ...wall([8, 8], [8, 10]), ...wall([4, 10], [8, 10]), dash([4, 8], [8, 8])];
  const g6 = [poly(rect(0, 2, 12, 10), 'mass'), ...box(0, 2, 12, 10, {}), poly([[4.6, 2], [7.4, 2], [7.4, 7], [5.4, 7], [5.4, 9], [7.4, 9], [7.4, 10], [4.6, 10], [4.6, 5], [6.6, 5], [6.6, 3], [4.6, 3]], 'cut'), poly(rect(4.6, 3, 6.6, 5), 'zone'), poly(rect(5.4, 7, 7.4, 9), 'zone')];
  const names = ['① 포르티코', '② 로지아', '③ 클로이스터', '④ 회랑(행각)', '⑤ 알코브', '⑥ 포켓'];
  const sh = [g1, g2, g3, g4, g5, g6].flatMap((c, i) => { const x = (i % 3) * 15 + 1, y = i < 3 ? 15 : 1; return [...mv(c, x, y), lab(x + 6, y + 11.6, names[i])]; });
  fig('F5', 'plan', 44, 28, sh, '그 밖의 부분 여섯. 일점쇄선이 벽 없이 트인 변(가상 경계)이다. ① 벽 앞으로 나온 기둥 칸 ② 벽 안으로 들어간 기둥 칸 ③ 뜰과 둘레 통로 ④ 문 양옆으로 뻗은 한쪽 트인 길 ⑤ 큰 방에 트인 움푹한 자리 ⑥ 두꺼운 벽 속을 파낸 칸. 뜻은 [C1, C29, C20, C26, C32, C33], 그림은 뜻에서 새로 그렸다. ④의 트인 쪽과 기둥은 우리가 그려 넣었다.');
}
// F6, F7 시험 평면
{
  const put = (x, ox, oy, h, w, left = false) => [...draw(x, ox, oy), left ? text([ox, oy + h + 2], x.p.id, 'l', { anchor: 'start' }) : lab(ox + w / 2, oy + h + 2.4, x.p.id)];
  const g = Object.fromEntries(A.map((x) => [x.p.id, x]));
  const sh = [
    ...put(g['앙필라드'], 4, 38, 5, 40, true), ...put(g['방들의 그물'], 50, 37, 10, 20, true),
    ...put(g['한쪽 복도'], 4, 21, 7, 40, true), ...put(g['열린 한 칸'], 50, 19, 10, 20, true),
    ...put(g['복도 + 앙필라드'], 4, 4, 7, 40, true), ...put(g['가운데 복도'], 50, 0.6, 12, 20, true)];
  fig('F7', 'plan', 72, 50, sh, `같은 프로그램, 같은 축척, 이음만 다른 여섯. 25 m² 방이 여덟이고(열린 한 칸은 칸막이 없는 200 m²), 회색은 방, 파란색은 지나는 칸, 화살표는 입구, 일점쇄선은 계산으로 나온 대칭축이다. 앙필라드와 그물은 지나는 칸이 없는 대신 방을 지나야 한다. 왼쪽 아래는 복도와 앙필라드가 한 평면에 함께 선 것이다 [C68].`, { wide: true });
  const b = Object.fromEntries(B.map((x) => [x.p.id, x]));
  const sh2 = [
    ...put(b['큰 홀'], 2, 33, 22, 22), ...put(b['중정 둘레'], 27, 33, 22, 22), ...put(b['아홉 칸'], 53, 36, 15, 15),
    ...put(b['바람개비'], 7, 1, 27, 27), ...put(b['묶음'], 44, 3, 21, 23)];
  fig('F8', 'plan', 72, 58, sh2, '같은 프로그램, 같은 축척, 배열이 다른 다섯. 위 왼쪽 둘은 방 자리가 똑같고 가운데만 다르다: 하나는 큰 홀, 하나는 중정과 둘레 복도다. 아홉 칸은 중심형이면서 격자형이고, 바람개비는 중심형이면서 방사형이다. 바람개비는 돌리면 겹치지만 뒤집으면 겹치지 않아 대칭축이 없다 [C68].', { wide: true });
}
// F8 접근과 이음
{
  const L = ['직접', '코어 직접', '편복도', '중복도', '둘레 복도', '가지 동선'], RR = ['방마다 바깥 문', '홀', '복도', '둘레 복도', '방 지나 방', '열린 한 칸'];
  const m = [[0, 0], [1, 1], [2, 2], [3, 2], [4, 3], [5, 2]], sh = [];
  const y = (i) => 50 - i * 9;
  sh.push(text([14, 60], '#89 접근: 길에서 세대까지', null, { role: 'note' }), text([66, 60], '#99 이음: 방에서 방까지', null, { role: 'note' }));
  L.forEach((t, i) => sh.push(poly(rect(0, y(i), 28, y(i) + 6.4), 'mass'), text([14, y(i) + 3.2], t, 'l')));
  RR.forEach((t, i) => sh.push(poly(rect(52, y(i), 80, y(i) + 6.4), i > 3 ? 'zone' : 'mass'), text([66, y(i) + 3.2], t, 'l', i > 3 ? { role: 'accent' } : {})));
  for (const [a, b] of m) sh.push(arrow([[28.6, y(a) + 3.2], [51.4, y(b) + 3.2]], a === 5 ? 'ghost' : 'note'));
  fig('F9', 'diagram', 80, 63, sh, '#89 접근 축의 값과 이 보고서 이음 축의 값. 접근의 여섯 값은 모두 이음의 값으로 옮겨진다. 편복도와 중복도의 차이는 이음이 아니라 복도 양쪽에 방이 있는가이고, 가지 동선은 복도가 갈라진 꼴이다. 파란 둘은 세대끼리는 쓰지 않아 접근 축에 자리가 없던 값이다(우리 판단) [C65, C70].');
}
// F9 겹침 표
{
  const n = FORMS.length, u = 7, x0 = 25, sh = [], num = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬';
  FORMS.forEach((f, i) => { const y = (n - 1 - i) * u; sh.push(text([x0 - 1.5, y + u / 2], `${f} ${num[i]}`, null, { anchor: 'end' }), text([x0 + i * u + u / 2, y + u / 2], num[i], null, { role: 'note' })); });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const k = `${FORMS[i]}|${FORMS[j]}`, x = x0 + i * u, y = (n - 1 - j) * u, s = tog.has(k) ? 'zone' : blk.has(k) ? 'cut' : 'ghost';
    sh.push(poly(rect(x + 0.35, y + 0.35, x + u - 0.35, y + u - 0.35), s));
    if (s === 'zone' && seen.has(k)) sh.push(circ(x + u / 2, y + u / 2, 0.9, 'accent'));
    if (s === 'cut') sh.push(line([[x + 2, y + 2], [x + u - 2, y + u - 2]], 'accent'), line([[x + 2, y + u - 2], [x + u - 2, y + 2]], 'accent'));
  }
  sh.push(poly(rect(72, 84, 76, 88), 'zone'), text([78, 86], '함께 선다', 's', { anchor: 'start' }), circ(74, 78.8, 0.9, 'accent'), text([78, 78.8], '시험 평면에 나옴', 's', { anchor: 'start' }), poly(rect(72, 69.6, 76, 73.6), 'cut'), line([[73, 70.6], [75, 72.6]], 'accent'), line([[73, 72.6], [75, 70.6]], 'accent'), text([78, 71.6], '같은 범위에서 막음', 's', { anchor: 'start' }), poly(rect(72, 62.4, 76, 66.4), 'ghost'), text([78, 64.4], '서로 정하지 않음', 's', { anchor: 'start' }));
  fig('F10', 'diagram', 117, n * u, sh, `형식 ${n}개의 짝 ${nPairs}개. 파란 칸 ${nTog}개는 같은 범위에 함께 서는 짝이고, 동그라미 ${togTest}개는 시험 평면에서 실제로 함께 나왔다. × 칸 ${nBlk}개는 같은 범위에서는 막지만 층·동·날개를 나누면 함께 선다. 빈 칸 ${nFree}개는 서로 정하지 않는다. 열린 한 칸에는 배열할 방이 없어 배열 여섯과의 칸은 비웠다 [C71, C75].`);
}
// F10 한 건물, 세 범위
{
  const tagc = (x, y, t) => text([x, y], t, 'l', { role: 'accent' });
  const w = draw(S[2], 0, 0, { axis: false });
  const low = [...draw(S[0], 4, 4, { axis: false }), ...mv(w, 28, 10)], up = [...draw(S[1], 4, 34, { axis: false }), ...mv(w, 28, 40)];
  const clean = (arr) => arr.filter((s) => s.kind !== 'arrow' || s.role !== 'accent');
  const sh = [...clean(low), arrow([[20, 1], [20, 3.7]]), ...clean(up), text([4, 30], '1층', 'l', { anchor: 'start' }), text([4, 60], '위층', 'l', { anchor: 'start' }), tagc(20, 8, '로비'), tagc(16, 16, '아트리움'), text([16, 46], '빈 칸', 'l', { role: 'note' }), tagc(38.5, 25.2, '날개: 선 + 복도'), tagc(38.5, 30.2, '본동: 홀 + 방 지나 방'), arrow([[29.5, 30.2], [25, 25.5]], 'accent'), tagc(38.5, 55.2, '날개: 선 + 복도'), tagc(38.5, 60.2, '본동: 중심 + 고리'), arrow([[30, 60.2], [25, 55.5]], 'accent')];
  fig('F11', 'plan', 50, 62, sh, '한 건물 안에 겹친 형식. 1층 본동은 전시실 여섯이 로비에서 시작해 아트리움을 끼고 한 바퀴 돌아 로비로 온다(방 지나 방). 위층 본동은 같은 빈 칸을 둘레 복도가 두른다. 날개는 두 층 모두 가운데 복도다. 막는 짝인 중심과 선이 본동과 날개로 갈라져 한 건물에 함께 섰다 [C73].');
}
// F11 아트리움 펼치기
{
  const fh = 3.6, W = 18, fl = (hole) => Array.from({ length: 5 }, (_, k) => (hole && k > 0 ? [[0, 6], [12, 18]] : [[0, 18]]).map(([a, b]) => poly(rect(a, k * fh, b, k * fh + 0.35), 'cut'))).flat();
  const wl = [poly(rect(0, 0, 0.35, 4 * fh), 'cut'), poly(rect(W - 0.35, 0, W, 4 * fh), 'cut')];
  const p1 = [...fl(false), ...wl];
  const p2 = [...fl(true), ...wl, poly(rect(6, 0.35, 12, 4 * fh), 'zone')];
  const rail = [1, 2, 3].flatMap((k) => [6, 12].map((x) => line([[x, k * fh + 0.35], [x, k * fh + 1.45]], 'accent')));
  const p3 = [...fl(true), ...wl, poly(rect(6, 0.35, 12, 4 * fh), 'space'), ...rail, line([[6, 4 * fh + 0.35], [9, 4 * fh + 1.8], [12, 4 * fh + 0.35]], 'accent'), arrow([[9, 4 * fh + 1.2], [9, 1.6]], 'note')];
  const pn = (title, s) => ({ title, width: 18, height: 18.2, shapes: mv(s, 0, 1.4) });
  figures.push({ id: 'F6', view: 'section', units: 'm', flow: true, caption: `부분 "아트리움"을 펼치는 세 걸음(단면). (a) 네 층 바닥이 있다 (b) 1층에서 4층까지 걸친 실 하나를 놓으면 지나는 슬래브와 지붕에 같은 자리 개구부가 뚫린다 (c) 뚫린 변마다 난간을, 지붕 개구부에 천창을 놓는다. 시험에서 이 한 줄은 원자 ${P.아트리움.atoms.length}개로 펼쳐졌다 [C72].`, panels: [pn('층 바닥', p1), pn('걸친 실과 개구부', p2), pn('난간과 천창', p3)] });
}

// ---- 5. 표 ----
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const G = (id) => art.claims.find((c) => c.id === id)?.grade ?? '?';
const gs = { 원문확인: '원문', '2차자료': '2차', 추정: '추정' };
const seat = (k) => FLAT.filter((c) => c.seat === k).length;
const sub = (t) => `**${t}**`;
const defRows = (name, p, args, cond, seq) => [[sub(name), ''], ['인자', args], ['조건', cond], ['순서', seq], ['불변식', Object.keys(p.inv).join(', ')], ['펼침', `원자 ${p.atoms.length}개: ${count(p)}`]];
const TABLES = {
  concepts: { caption: `표 1. 공간 개념 목록 v0: ${FLAT.length}개. 뜻은 근거 문헌을 줄여 옮긴 것이고, "→" 뒤의 자리와 까닭은 우리 판단이다. 물음표는 애매한 것 ${FLAT.filter((c) => c.q).length}개, 원문·2차는 뜻의 등급이다.`, head: ['개념', '뜻 → 자리와 까닭'],
    rows: CONCEPTS.flatMap(([g]) => [[sub(g), ''], ...FLAT.filter((c) => c.g === g).map((c) => [c.n, `${c.d} [${c.c}] (${gs[G(c.c)]}) → **${c.seat}${c.q ? '?' : ''}**. ${c.why}`])]) },
  parts: { caption: '표 2. 부분 유형 목록 v0. 유형 이름은 문헌에 있는 것과 우리가 붙인 것이 섞여 있다(그림 설명에 나눠 적었다).', head: ['부분', '유형', '가르는 기준'], rows: [
    ['홀', '통로, 모임, 분배, 기둥, 둥근, 계단 (그림 2)', '무엇이 들어 있고 방이 어떻게 붙나'],
    ['로비', '전실 딸린, 관통, 모서리, 승강기, 포이어, 콩코스 (그림 3)', '바깥 문의 자리와 그다음 칸'],
    ['아트리움', '네 면, 세 면, 두 면, 한 면 (그림 4)', '건물 몸통과 맞닿는 면의 수'],
    ['트인 앞칸', '포르티코, 로지아 (그림 5), 포치', '벽 앞으로 나왔나, 안으로 들어갔나'],
    ['두른 칸', '클로이스터, 회랑 (그림 5), 페리스타일', '뜰을 다 두르나, 한 줄인가'],
    ['딸린 칸', '알코브, 포켓 (그림 5), 엑세드라', '벽 밖으로 밀었나, 벽 속을 팠나']] },
  defs: { caption: '표 3. 부분 정의 셋을 #68 의 다섯 칸(이름, 인자, 조건, 순서, 불변식)으로 적은 것과 펼친 결과. 시험용 표기다.', head: ['칸', '내용'], rows: [
    ...defRows('홀(분배)', P.홀, '윤곽 12 × 12 m, 방 문 수 8', '문을 낼 방이 셋 이상 있을 때', '실 놓기 → 벽 넷 놓기 → 방마다 문 뚫기'),
    ...defRows('로비(전실 딸린)', P.로비, '폭 12 m, 깊이 8 m, 전실 깊이 2.4 m, 승강기 2대', '앞변이 바깥에 닿고 뒤에 승강기가 있을 때', '전실과 로비 실 놓기 → 벽 놓기 → 바깥문과 안문 뚫기 → 승강장 쪽 트기'),
    ...defRows('아트리움(네 면)', P.아트리움, '레벨 1~4, 윤곽 8 × 8 m, 둘레 복도 폭 2 m', '슬래브가 두 장 이상 겹치고 그 자리에 기둥이 없을 때', '걸친 실 놓기 → 슬래브마다 개구부 뚫기 → 둘레 복도 놓기 → 난간 놓기 → 천창 내기')] },
  axes: { caption: `표 4. 평면 형식 축 제안 ${AXES.length}개와 #89 축과의 사이. 별표(*)는 이번에 값을 계산하지 못한 축이다. 이름과 값은 시험 표기다.`, head: ['축: 묻는 것과 값', '#89 축과의 사이'], rows: AXES.map(([n, q, v, j, a, w]) => [`**${n}**${j === '됨' ? '' : '*'}: ${q}? ${v}`, a === '없음' ? w : `${a}. ${w}`]) },
  tests: { caption: '표 5. 같은 프로그램 열한 평면의 값과 크기(모두 계산값). 지나는 칸은 바닥 가운데 홀과 복도의 비율, 깊이는 바깥에서 방까지 거치는 문 수의 평균, 막다른 방은 문이 하나뿐인 방의 수다.', head: ['안', '배열 / 이음', '바닥, 지나는 칸', '깊이, 막다른 방'], rows: all.map(({ p, r }) => [p.id, `${r.v.arr.join(' + ')} / ${r.v.link.join(' + ')}`, `${r.m.total} m², ${r.m.share}%`, r.m.rooms ? `${r.m.depth}, ${r.m.ends}개` : '-']) },
  t89: { caption: '표 6. #89 의 공동주택 일곱 안을 이음 축으로 다시 읽은 것(세대 = 방). 길이 비는 지나는 칸의 길이 ÷ 폭이고, 3 이상이면 복도로 읽었다.', head: ['안', '접근 → 옮긴 값', '꼴로 잰 값 (길이 비)'], rows: H89.map((x) => [x.name.replace(/\(.*/, ''), `${x.access} → ${x.want.replace(/[()]/g, '')}`, `${x.got.replace(/[()]/g, '')}${x.ratio ? ` (${x.ratio})` : ''}: ${x.want === x.got ? '맞음' : '**갈림**'}`]) },
  blocked: { caption: `표 7. 막는 짝 ${nBlk}개. 모두 범위를 나누거나 자리를 옮기면 한 건물에 함께 설 수 있다고 보았다.`, head: ['짝', '왜 막나', '이렇게 나누면 풀린다'], rows: BLOCKED.map(([a, b, k, w, s, c]) => [`${a} × ${b}`, `${k}: ${w} [${c}]`, s]) },
  together: { caption: `표 8. 함께 서는 짝 ${nTog}개. 근거가 C67 까지면 문헌과 저장소 문서, C68·C73 이면 우리 시험 평면, C75 면 우리 판단이다.`, head: ['짝', '어떻게', '걸리는 범위'], rows: TOGETHER.map(([a, b, w, s, c]) => [`${a} + ${b}`, `${w} [${c}]`, s]) },
  sentences: { caption: '표 9. 형식마다 액션 문장 한 줄. 문장 꼴은 #81 의 "(조건구)일 때, (작용구)한다"이고 동사는 이미 있는 것(놓기, 덧붙이기, 뚫기, 옮기기, 합치기)을 먼저 썼다.', head: ['형식', '문장', '모자란 것'], rows: SENTENCES.map(([f, s, k, l]) => [f, s, k === '적힘' ? '없음' : `**${k}**: ${l}`]) },
};
check('문장: 형식마다 한 줄', FORMS, SENTENCES.map((s) => s[0]));
check('문장: "~일 때, ~한다" 꼴', 0, SENTENCES.filter((s) => !/(때),/.test(s[1]) || !/다(\(.*\))?\.$/.test(s[1])).length);
check('개념 30개 이상, 번호 = 주장 번호', true, FLAT.length >= 30 && FLAT.every((c) => art.claims.find((x) => x.id === c.c)?.claim.includes(c.n.split('(')[0])));

// ---- 6. 글에 넣기 ----
const g = (k) => art.claims.filter((c) => c.grade === k).length;
const own = art.claims.filter((c) => c.source === 'S90').length, repo = art.claims.filter((c) => c.grade === '원문확인' && /^S8\d$/.test(c.source)).length;
const m = (id) => by[id].r.m, sk = (k) => SENTENCES.filter((s) => s[2] === k).length;
const vars = {
  nC: FLAT.length, nAtom: seat('원자'), nRel: seat('관계'), nPart: seat('부분'), nQ: FLAT.filter((c) => c.q).length, qNames: FLAT.filter((c) => c.q).map((c) => c.n).join(', '), nC2: FLAT.filter((c) => G(c.c) === '2차자료').length, nC1: FLAT.filter((c) => G(c.c) === '원문확인').length,
  nAxes: AXES.length, nAxOk: AXES.filter((a) => a[3] === '됨').length, nPlans: all.length, nScopes: S.length,
  nForms: FORMS.length, nPairs, nTog, nBlk, nFree, togText, togTest, togOurs, bMean: cause('뜻'), bSeat: cause('자리'), bSize: cause('크기'),
  nSen: SENTENCES.length, sOk: sk('적힘'), sD: sk('기술자'), sV: sk('동사'), sR: sk('관계'),
  eShare: m('앙필라드').share, eDepth: m('앙필라드').depth, eFar: m('앙필라드').far, gDepth: m('한쪽 복도').depth, gShare: m('한쪽 복도').share, dShare: m('가운데 복도').share, nDepth: m('방들의 그물').depth, hShare: m('큰 홀').share, cShare: m('중정 둘레').share, hArea: m('큰 홀').total, cArea: m('중정 둘레').total, nineShare: m('아홉 칸').share, nineDepth: m('아홉 칸').depth, gEnds: m('한쪽 복도').ends, bEnds: m('복도 + 앙필라드').ends, eEnds: m('앙필라드').ends, dArea: m('가운데 복도').total, gArea: m('한쪽 복도').total,
  n89: H89.length, same89: same89.length, diff89: diff89.length, diffNames: diff89.map((x) => x.name.replace(/\(.*/, '')).join(', '), diffRatio: diff89.map((x) => x.ratio).join(', '),
  pHall: P.홀.atoms.length, pLobby: P.로비.atoms.length, pAt: P.아트리움.atoms.length, keep5: a5.keep, add5: a5.add,
  tCor: T.corridor, nChecks: checks.length, nClaims: art.claims.length, g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'), own, repo, ext1: g('원문확인') - own - repo,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: TABLES[x.tableFrom] } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
figures.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...fill(art), figures }, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ thresholds: T, checks, vars, plans: [...all, ...S].map(({ p, r }) => ({ id: p.id, values: r.v, measures: r.m, ratio: r.ratio })), housing89: H89, overlap: { seen: Object.fromEntries(seen) }, parts: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, { atoms: count(p), inv: p.inv }])), atrium4to5: a5 }, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
for (const c of bad) console.log('실패', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
if (process.argv.includes('--vars')) console.log(JSON.stringify(vars, null, 0));
if (bad.length) process.exitCode = 1;
