#!/usr/bin/env node
// #96 건축물 유형 목록 v1. 대표 프로그램(programs2.mjs)에서 #90 아홉 축과 새 축 여섯·새 값 둘(axes2.mjs)을 계산하고,
// "그 축이 없으면 같아지는 두 유형" 짝을 찾아 확인한 뒤 표와 도판, data.json, results.json 을 만든다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 평면 좌표는 m, 도식 좌표는 임의 단위, y 위쪽 +. 길은 늘 위쪽이다.
// 사용법: node research/reports/2026-12-20-building-types/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-20-building-types
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROGRAMS as P90 } from '../2026-12-19-function-type-axes/programs.mjs';
import { PROGRAMS } from './programs2.mjs';
import { TYPES } from './types.mjs';
import { ADD, AXES, NEW, OLD, OUT, TH, depth, eval0, eval1, lint } from './axes2.mjs';

const DIR = dirname(fileURLToPath(import.meta.url)), ROOT = join(DIR, '..', '..', '..');
const r2 = (v) => Math.round(v * 100) / 100;
const checks = [];
function check(name, expected, got) {
  const pass = String(expected) === String(got);
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}
const article = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const by = Object.fromEntries(PROGRAMS.map((g) => [g.id, g]));
const AX = article.axes; // 새 축 여섯: { key, name, ask, values: [[값, 뜻, 근거]] }
const PLUS = article.plus; // 옛 축의 새 값 둘: { key, name, value, was, mean, src }
const nameOf = Object.fromEntries([...article.old.map((k) => k), ...AX.map((a) => [a.key, a.name])]);

// ---------- 1. 형식 검사와 값 ----------
check('새 축 이름이 계산 함수와 같다', ADD.slice().sort().join(), AX.map((a) => a.key).sort().join());
for (const g of PROGRAMS) check(`${g.id} 형식 검사`, '', lint(g).join('; '));
const V0 = Object.fromEntries(PROGRAMS.map((g) => [g.id, eval0(g)]));
const V = Object.fromEntries(PROGRAMS.map((g) => [g.id, eval1(g)]));
for (const a of AX) for (const g of PROGRAMS) check(`${g.id} ${a.name}: 목록에 있는 값`, true, a.values.some((x) => x[0] === V[g.id][a.key]));
// 계산 전에 손으로 적은 기대 값. 순서: 보기 물건 큰방 몰림 관문 주인
const EXPECT = {
  C1: '앞을 봄|없음|하나|한때 오고 감|열림|사람', T1: '앞을 봄|들이기만|하나|한때 오고 감|한 번 확인|사람', G1: '없음|머물다 나감|하나|흩어져 옴|열림|물건',
  F2: '없음|바뀌어 나감|하나|흩어져 옴|열림|기계', K3: '없음|없음|하나|흩어져 옴|갈아입고 듦|사람', L1: '없음|없음|없음|안에서 함께 옮김|열림|사람',
  M2: '지켜봄|없음|없음|흩어져 옴|열림|사람', D2: '없음|없음|하나|흩어져 옴|여러 번 확인|기계', E3: '지나며 봄|들이기만|없음|흩어져 옴|한 번 확인|사람',
};
for (const [id, e] of Object.entries(EXPECT)) check(`${id} 손 판정 = 계산`, e, ADD.map((k) => V[id][k]).join('|'));

// ---------- 2. 지금 아홉 축으로 무엇이 안 갈리나 ----------
const group = (f, L = PROGRAMS) => { const m = {}; for (const g of L) (m[f(g)] ||= []).push(g.id); return Object.values(m); };
const key0 = (g) => OLD.map((k) => V0[g.id][k]).join('|');
const G0 = group(key0).sort((a, b) => b.length - a.length);
const stuck0 = G0.filter((x) => x.length > 1);
const live0 = OLD.filter((k) => new Set(PROGRAMS.map((g) => V0[g.id][k])).size > 1);
const k90 = new Set(P90.map((g) => OLD.map((k) => eval0(g)[k]).join('|')));
const as90 = PROGRAMS.filter((g) => k90.has(key0(g)));
const key1 = (g, drop = []) => Object.keys(AXES).filter((k) => !drop.includes(k)).map((k) => V[g.id][k]).join('|');
const G1 = group((g) => key1(g));
const PLUSKEYS = PLUS.map((p) => p.key);
// 새 축 하나를 빼면 몇 유형이 다른 유형과 겹치나
const lose = Object.fromEntries(ADD.map((k) => [k, group((g) => key1(g, [k])).filter((x) => x.length > 1).reduce((s, x) => s + x.length, 0)]));

// ---------- 3. 짝: 그 축만 다르고 나머지 열넷은 같은 두 유형 ----------
const only = (p, q) => { const d = Object.keys(AXES).filter((k) => V[p][k] !== V[q][k]); return d.length === 1 ? d[0] : null; };
const PAIRS = article.pairs.map(([axis, p, q, why]) => {
  check(`짝 ${by[p].name} / ${by[q].name}: ${nameOf[axis]} 만 다르다`, axis, only(p, q));
  check(`짝 ${by[p].name} / ${by[q].name}: #90 아홉 축으로는 같다`, key0(by[p]), key0(by[q]));
  if (ADD.includes(axis)) check(`짝 ${by[p].name} / ${by[q].name}: 축을 빼면 묶음이 같다`, key1(by[p], [axis]), key1(by[q], [axis]));
  else check(`짝 ${by[p].name} / ${by[q].name}: 새 값이 없으면 옛 값이 같다`, V0[p][axis], V0[q][axis]);
  return { axis, p, q, why, vp: V[p][axis], vq: V[q][axis] };
});
for (const a of AX) for (const [v] of a.values) check(`${a.name} '${v}' 를 필요로 하는 짝이 있다`, true, PAIRS.some((x) => x.axis === a.key && [x.vp, x.vq].includes(v)));
for (const p of PLUS) check(`${p.name} 새 값 '${p.value}' 의 짝이 있다`, true, PAIRS.some((x) => x.axis === p.key && [x.vp, x.vq].includes(p.value)));

// 시험 문턱을 흔들면 값이 바뀌는 프로그램
const shake = [['면적 240㎡', { ...TH, area: 240 }], ['면적 360㎡', { ...TH, area: 360 }], ['높이 4m', { ...TH, h: 4 }], ['높이 6m', { ...TH, h: 6 }], ['틈 0.25시간', { ...TH, gap: 0.25 }], ['틈 0.75시간', { ...TH, gap: 0.75 }]]
  .map(([nm, th]) => [nm, PROGRAMS.filter((g) => NEW.큰방(g, th) !== V[g.id].큰방 || NEW.몰림(g, th) !== V[g.id].몰림).map((g) => g.id)]);
const shaken = [...new Set(shake.flatMap((x) => x[1]))];

// ---------- 4. 유형 목록과 별표 1 ----------
const INDEX = readFileSync(join(ROOT, 'research', 'types', 'INDEX.md'), 'utf8').split('\n').filter((l) => /^\| \d/.test(l)).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
const nm = Object.fromEntries(INDEX.map((r) => [r[0], r[4].replace(/ \(.*/, '').replace(/^.*> /, '')]));
const grade = Object.fromEntries(article.claims.map((c) => [c.id, c.grade]));
for (const t of TYPES) {
  for (const c of t[3].split(', ')) if (!nm[c]) throw new Error(`${t[1]}: INDEX.md 에 없는 용도코드 ${c}`);
  for (const r of [t[4], t[5]]) if (r !== '추정' && !grade[r]) throw new Error(`${t[1]}: 없는 주장 ${r}`);
}
for (const g of PROGRAMS) for (const c of g.codes) if (!nm[c]) throw new Error(`${g.id}: 없는 용도코드 ${c}`);
check('유형 30개 이상', true, TYPES.length >= 30);
check('요구 그래프마다 유형 목록에 자리가 있다', PROGRAMS.map((g) => g.id).sort().join(), TYPES.map((t) => t[6]).filter(Boolean).sort().join());
const gr = (r) => (r === '추정' ? '추정' : `${grade[r]} [${r}]`);
const tally = (i) => Object.fromEntries(['원문확인', '2차자료', '추정'].map((k) => [k, TYPES.filter((t) => (t[i] === '추정' ? '추정' : grade[t[i]]) === k).length]));
const [tn, tl] = [tally(4), tally(5)];
const hos = [...new Set(TYPES.flatMap((t) => t[3].split(', ')).map((c) => INDEX.find((r) => r[0] === c)[1]))];

// ---------- 5. 도형 ----------
const poly = (points, role, label) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...(label ? { label } : {}) });
const pl = (points, role) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role });
const txt = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, ...(o.size === null ? {} : { size: o.size || 's' }), anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const arr = (points, role, text, textAt) => ({ kind: 'arrow', points: points.map((p) => p.map(r2)), role, ...(text ? { text, textAt } : {}) });
const circ = (at, r, role) => ({ kind: 'circle', at: at.map(r2), r: r2(r), role });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// 요구 그래프. 검은 선 = 문으로 이어짐, 가는 선에 × = 맞닿되 문 없음, 파란 화살표 = 물건, 회색 화살표 = 봄
function graph(id, LAY, H = 7.2, title) {
  const g = by[id], W = 7, PIT = 1.9, d = depth(g), lay = LAY[id] || {};
  const pos = { [OUT]: [lay.out ?? 3.5, H - 0.5] };
  const rows = {}; for (const n of g.nodes) (rows[lay[n.id]?.[1] ?? d[n.id]] ||= []).push(n);
  for (const [k, L] of Object.entries(rows)) L.forEach((n, i) => { pos[n.id] = [lay[n.id]?.[0] ?? (W * (i + 1)) / (L.length + 1), H - 0.5 - k * PIT]; });
  const tw = (s) => [...s].reduce((w, c) => w + (/[가-힣]/.test(c) ? 0.5 : 0.3), 0);
  const B = { [OUT]: [0.4, 0.4], ...Object.fromEntries(g.nodes.map((n) => [n.id, [tw(n.id) / 2 + 0.14, 0.38]])) };
  const trim = (a, b, off = 0) => {
    let [p, q] = [pos[a], pos[b]]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const sh = [-u[1] * off, u[0] * off]; p = [p[0] + sh[0], p[1] + sh[1]]; q = [q[0] + sh[0], q[1] + sh[1]];
    // 상자 테두리와 만나는 자리
    const hit = (c, [w, h], o, v) => { const ts = []; for (const [i, s] of [[0, w], [1, h]]) if (Math.abs(v[i]) > 1e-9) ts.push(((v[i] > 0 ? 1 : -1) * s + c[i] - o[i]) / v[i]); return Math.max(0, Math.min(...ts)); };
    const s = hit(pos[a], B[a], p, u), t = hit(pos[b], B[b], q, [-u[0], -u[1]]);
    return [[p[0] + u[0] * s, p[1] + u[1] * s], [q[0] - u[0] * t, q[1] - u[1] * t]];
  };
  const S = [], pass = g.edges.filter((e) => e.kind === '통행' && e.str === '필수');
  for (const e of pass) {
    const [p, q] = trim(e.a, e.b); S.push(pl([p, q], 'cut'));
    if (e.gate) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const diag = Math.abs(q[0] - p[0]) > 0.6, side = [(diag && m[0] < 3.5 ? -1 : 1) * (tw(e.gate) / 2 + 0.5), diag ? 0.08 : 0]; S.push(pl([[m[0] - 0.35, m[1]], [m[0] + 0.35, m[1]]], 'accent')); S.push(txt([m[0] + side[0], m[1] + side[1]], e.gate, { role: 'zone' })); }
  }
  for (const e of g.edges.filter((x) => x.kind === '인접')) { const [p, q] = trim(e.a, e.b); S.push(pl([p, q], 'beyond')); S.push(txt([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], '×', { size: 'l', role: 'note' })); }
  for (const e of g.edges.filter((x) => x.kind === '물건')) S.push(arr(trim(e.a, e.b, pass.some((x) => [x.a, x.b].sort().join() === [e.a, e.b].sort().join()) ? 0.2 : 0), 'accent'));
  for (const e of g.edges.filter((x) => x.kind === '시선' && x.a !== x.b)) S.push(arr(trim(e.a, e.b, 0.22), 'note'));
  for (const n of g.nodes) {
    const [x, y] = pos[n.id], [w, h] = B[n.id], c = n.who.includes('손님');
    S.push(poly(box(x - w, y - h, x + w, y + h), n.who.length > 1 ? 'zone' : c ? 'beyond' : 'mass')); S.push(txt([x, y], n.id));
  }
  S.push(circ(pos[OUT], 0.4, 'note')); S.push(txt(pos[OUT], '길', { role: 'note' }));
  return { title: title || g.name, width: W, height: H, shapes: S };
}
const LAY = {
  C1: { 나르텍스: [2.3, 1], 회중석: [2.3, 2], 제단: [2.3, 3], 제의실: [5.4, 2.5], out: 3.5 },
  T1: { 로비: [1.2, 1], 객석: [1.2, 2.5], 무대: [4.4, 2.5], 분장실: [3.6, 1], 하역장: [6.0, 1], out: 3.4 },
  G1: { 입하장: [1.0, 1], 사무실: [3.5, 1], 출하장: [6.0, 1], 보관고: [3.5, 2.5] },
  F2: { 자재장: [0.85, 1], 사무실: [2.65, 1.75], 탈의실: [4.4, 1.75], 출하장: [6.15, 1], 가공장: [1.7, 2.7], 조립장: [5.3, 2.7] },
  S1: { 입구: [1.5, 1], 하역장: [5.5, 1], 매장: [3.5, 2.5] },
  G2: { 입하문: [1.2, 1], 출하문: [5.8, 1], 분류장: [3.5, 2.5] },
  F1: { 원목장: [1.0, 1], 사무실: [3.5, 1], 제품장: [6.0, 1], 가공장: [3.5, 2.5] },
  J1: { 방청홀: [1.0, 1], 판사복도: [3.5, 1], 대기실: [6.0, 1], 법정: [3.5, 2.5] },
  J2: { 방청홀: [1.5, 1], 의원복도: [5.3, 1], 회의장: [3.5, 2.5] },
  M2: { 로비: [2.2, 1], 돌봄자리: [5.6, 1.35], 식당: [0.7, 2], 복도: [2.4, 2], 방1: [3.1, 3], 방2: [4.5, 3], 방3: [5.9, 3], 공용욕실: [1.2, 3], out: 2.2 },
  M3: { 로비: [2.2, 1], 안내대: [5.6, 1.35], 식당: [0.7, 2], 복도: [2.4, 2], 방1: [3.1, 3], 방2: [4.5, 3], 방3: [5.9, 3], 공용욕실: [1.2, 3], out: 2.2 },
};

// 개념 평면: 실(직사각형)과 문. 벽 두께 0.5m(예시). 길은 위쪽
const PLANS = {
  C1: { rooms: { 나르텍스: [15, 38, 31, 44], 회중석: [15, 14, 31, 38], 제단: [15, 9, 31, 14], 제의실: [31, 7, 38, 12] }, doors: [[23, 44, 4], [23, 38, 4], [23, 14, 12], [31, 10.5, 1.6], [38, 9.5, 1.6]] },
  T1: { rooms: { 로비: [11, 36, 35, 44], 객석: [11, 17, 35, 36], 무대: [11, 7, 35, 17], 분장실: [35, 7, 44, 17], 하역장: [2, 8, 11, 17] }, doors: [[23, 44, 5], [17, 36, 2.4], [29, 36, 2.4], [35, 12, 1.6], [44, 12, 1.6], [11, 11, 3.6], [2, 11, 3.6]], open: [[23, 17, 13]] },
  G1: { rooms: { 입하장: [2, 36, 18, 44], 사무실: [18, 36, 28, 44], 출하장: [28, 36, 44, 44], 보관고: [2, 4, 44, 36] }, doors: [[7, 44, 3.5], [13, 44, 3.5], [10, 36, 5], [36, 36, 5], [33, 44, 3.5], [39, 44, 3.5], [23, 44, 1.6], [23, 36, 1.6]] },
  F2: { rooms: { 자재장: [2, 35, 14, 44], 사무실: [14, 35, 23, 44], 탈의실: [23, 35, 31, 44], 출하장: [31, 35, 44, 44], 가공장: [2, 2, 27, 35], 조립장: [27, 8, 44, 35] }, doors: [[5, 44, 4], [5, 35, 4], [27, 18, 5], [41.5, 35, 3.5], [41.5, 44, 3.5], [28, 44, 1.6], [25, 35, 1.6], [29.5, 35, 1.6], [18.5, 44, 1.6], [18.5, 35, 1.6]] },
};
const inR = (R, x, y) => Object.entries(R).find(([, [a, b, c, d]]) => x > a && x < c && y > b && y < d)?.[0] || OUT;
function plan(id, extra) {
  const { rooms, doors, open = [] } = PLANS[id], g = by[id], t = 0.25, S = [];
  const pairs = new Set();
  const onV = ([x, y]) => Object.values(rooms).some(([a, b, c, d]) => (x === a || x === c) && y > b && y < d);
  const gaps = [...doors, ...open].map(([x, y, w]) => ({ x, y, w, v: onV([x, y]) }));
  doors.forEach(([x, y], i) => { const v = gaps[i].v; pairs.add((v ? [inR(rooms, x - 0.4, y), inR(rooms, x + 0.4, y)] : [inR(rooms, x, y - 0.4), inR(rooms, x, y + 0.4)]).sort().join('–')); });
  const want = new Set(g.edges.filter((e) => e.kind === '통행' && e.str === '필수').map((e) => [e.a, e.b].sort().join('–')));
  check(`${id} 개념 평면: 문이 잇는 실 짝 = 통행 필수 변`, [...want].sort().join(', '), [...pairs].sort().join(', '));
  for (const n of g.nodes) { const [a, b, c, d] = rooms[n.id]; const s = (c - a) * (d - b); check(`${id} ${n.id} 면적 ${s}㎡ 이 요구 범위 안`, true, s >= n.area[0] && s <= n.area[1]); }
  for (const [k, [a, b, c, d]] of Object.entries(rooms)) S.push(poly(box(a, b, c, d), 'space'));
  const line = {};
  for (const [a, b, c, d] of Object.values(rooms)) { for (const y of [b, d]) (line[`h${y}`] ||= []).push([a, c]); for (const x of [a, c]) (line[`v${x}`] ||= []).push([b, d]); }
  for (const [k, L] of Object.entries(line)) {
    const v = k[0] === 'v', c = Number(k.slice(1)); const M = [];
    for (const [a, b] of L.sort((p, q) => p[0] - q[0])) { const z = M[M.length - 1]; if (z && a <= z[1]) z[1] = Math.max(z[1], b); else M.push([a, b]); }
    for (const [a, b] of M) {
      const G = gaps.filter((q) => q.v === v && (v ? q.x : q.y) === c && (v ? q.y : q.x) > a && (v ? q.y : q.x) < b).map((q) => { const m = v ? q.y : q.x; return [m - q.w / 2, m + q.w / 2]; }).sort((p, q) => p[0] - q[0]);
      let s = a - t; for (const [x, y] of [...G, [b + t, null]]) { S.push(poly(v ? box(c - t, s, c + t, x) : box(s, c - t, x, c + t), 'cut')); s = y; }
    }
  }
  S.push(pl([[0, 46.4], [46, 46.4]], 'grid'), txt([3, 47.6], '길', { role: 'note' }));
  return { title: g.name, width: 46, height: 48.5, shapes: [...S, ...extra] };
}
const rowsOf = (x0, x1, y0, y1, st) => { const o = []; for (let y = y0; y <= y1; y += st) o.push(pl([[x0, y], [x1, y]], 'beyond')); return o; };
const PX = {
  C1: [...rowsOf(16.5, 22, 16.5, 23, 1.6), ...rowsOf(24, 29.5, 16.5, 23, 1.6), ...rowsOf(16.5, 22, 29, 36, 1.6), ...rowsOf(24, 29.5, 29, 36, 1.6), poly(box(24.5, 10.6, 28, 12), 'zone'), txt([23, 41], '나르텍스'), txt([23, 26.4], '회중석'), txt([19.6, 11.6], '제단'), txt([34.5, 4], '제의실')],
  T1: [...rowsOf(13, 33, 19.5, 24, 1.5), ...rowsOf(13, 33, 29.5, 34, 1.5), poly(box(17, 9.5, 29, 16.2), 'zone'), pl([[16.5, 17], [29.5, 17]], 'beyond'), txt([23, 40], '로비'), txt([23, 26.8], '객석'), txt([23, 12.8], '무대'), txt([39.5, 13.8], '분장'), txt([6.6, 14.3], '하역'), arr([[0.2, 10.8], [14.6, 10.8]], 'accent')],
  G1: [...[6.5, 11, 19.5, 24].flatMap((y) => [poly(box(7, y, 21, y + 2), 'beyond'), poly(box(25, y, 39, y + 2), 'beyond')]), txt([10, 40], '입하장'), txt([23, 40], '사무'), txt([36, 40], '출하장'), txt([23, 30.5], '보관고'), arr([[10, 38], [10, 28], [4, 28], [4, 16.2], [42, 16.2], [42, 28], [36, 28], [36, 38]], 'accent')],
  F2: [...[[7.5, 21], [13.5, 21], [7.5, 14], [13.5, 14]].map(([x, y]) => poly(box(x, y, x + 4.5, y + 4), 'beyond')), ...[32, 36.5, 41].map((x) => poly(box(x - 1, 13, x + 1, 25), 'beyond')), txt([10.2, 40], '자재'), txt([18.5, 40], '사무'), txt([27, 40], '탈의'), txt([35.4, 40], '출하'), txt([16, 30], '가공장'), txt([35.5, 10.5], '조립장'), arr([[5, 46.2], [5, 10], [21.5, 10], [21.5, 18], [29.2, 18], [29.2, 29], [41.5, 29], [41.5, 46.2]], 'accent')],
};

// 보는 관계 넷(개념 평면, 24m 칸)
function sight() {
  const W = 24, H = 24, frame = () => poly(box(1, 1, 23, 23), 'beyond');
  const arc = (cx, cy, r, a0, a1) => { const o = []; for (let k = 0; k <= 24; k++) { const a = a0 + ((a1 - a0) * k) / 24; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
  const a = [frame(), poly(box(6, 2.5, 18, 6.5), 'zone'), txt([12, 4.5], '무대'), ...[9, 11, 13, 17.5, 19.5, 21.3].map((y) => pl([[3, y], [21, y]], 'beyond')), txt([12, 15.2], '객석'), arr([[5, 20], [7.2, 7.2]], 'accent'), arr([[19, 20], [16.8, 7.2]], 'accent')];
  const b = [frame(), circ([12, 12], 3, 'zone'), txt([12, 12], '무대'), ...[5, 6.6, 8.2].flatMap((r) => [0, 1, 2, 3].map((k) => pl(arc(12, 12, r, (k * Math.PI) / 2 + 0.28, ((k + 1) * Math.PI) / 2 - 0.28), 'beyond'))), ...[0, 1, 2, 3].map((k) => { const q = (k * Math.PI) / 2; return arr([[12 + 10.4 * Math.cos(q), 12 + 10.4 * Math.sin(q)], [12 + 3.5 * Math.cos(q), 12 + 3.5 * Math.sin(q)]], 'accent'); })];
  const c = [frame(), pl([[9, 1], [9, 15]], 'cut'), pl([[16, 9], [16, 23]], 'cut'), ...[[3, 5], [3, 12], [12, 4], [12, 12], [12, 19], [19, 12], [19.5, 4]].map(([x, y]) => poly(box(x - 0.8, y - 0.8, x + 0.8, y + 0.8), 'zone'))];
  c.push(arr([[5.8, 23.6], [5.8, 17], [14.2, 17], [14.2, 7.6], [21.6, 7.6], [21.6, 23.6]], 'accent'));
  c.push(txt([4.6, 8.6], '전시실1'), txt([12.3, 21.3], '전시실2'));
  const d = [frame(), ...[8.33, 15.66].map((x) => pl([[x, 15], [x, 23]], 'cut')), pl([[1, 15], [3, 15]], 'cut'), pl([[5.5, 15], [10.5, 15]], 'cut'), pl([[13, 15], [18, 15]], 'cut'), pl([[20.5, 15], [23, 15]], 'cut'), poly(box(8.5, 4, 15.5, 7), 'mass'), txt([12, 5.5], '간호대'), ...[4.4, 12, 19.4].map((x) => poly(box(x - 1.1, 17, x + 1.1, 20.2), 'zone')), ...[[9.5, 4.5], [12, 12], [14.5, 19.2]].map(([x, u]) => arr([[x, 7.3], [u, 16.6]], 'accent')), txt([4.65, 21.6], '병실1'), txt([12, 21.6], '병실2'), txt([19.4, 21.6], '병실3')];
  return [['앞을 봄: 극장', a], ['둘러봄: 원형극장', b], ['지나며 봄: 미술관', c], ['지켜봄: 병동', d]].map(([title, shapes]) => ({ title, width: W, height: H, shapes }));
}
// F1 아홉 축으로 갈리지 않는 묶음
const SH = { C1: '교회', C2: '예식장', C3: '강당', T1: '극장', T2: '원형극장', T3: '강연극장', E1: '박람회장', E2: '컨벤션', E3: '미술관', S1: '창고형매장', S2: '식당', S3: '구내식당', G1: '창고', G2: '분류장', G3: '포장센터', F1: '목재공장', F2: '부품공장', F3: '식품공장', V1: '버스차고', D1: '통신기계실', D2: '데이터센터', K1: '체육관', K2: '단련장', K3: '수영장', R1: '터미널', R2: '철도역', R3: '공항', M1: '병동', M2: '요양원', M3: '호스텔', L1: '학교', L2: '학원', J1: '법정', J2: '의회', U1: '장례식장' };
function stuckFig() {
  const W = 12.4, rh = 1.0, S = [], H = stuck0.length * rh + 0.1;
  stuck0.forEach((L, i) => { const y = H - 0.1 - i * rh; S.push(poly(box(0, y - 0.86, L.length * 2.04 + 0.12, y), 'zone')); L.forEach((id, k) => { S.push(poly(box(0.1 + k * 2.04, y - 0.76, 0.1 + k * 2.04 + 1.94, y - 0.1), 'mass')); S.push(txt([0.1 + k * 2.04 + 0.97, y - 0.43], SH[id], { size: null })); }); });
  return { width: W, height: r2(H), shapes: S };
}
// F8 몰림: 들어오고(▼ 대신 화살표) 나가는 시각
function timeFig() {
  const L = ['S2', 'S3', 'C1', 'C2', 'L2', 'L1'], W = 12.4, rh = 1.35, H = L.length * rh + 0.9, S = [], X = (h) => 3.2 + (h - 8) * 0.98, S1 = { S2: '식당', S3: '구내식당', C1: '교회', C2: '예식장', L2: '학원', L1: '학교' };
  for (const h of [9, 11, 13, 15]) { S.push(pl([[X(h), 0.05], [X(h), H - 0.7]], 'grid')); S.push(txt([X(h), H - 0.35], `${h}시`, { size: 'l', role: 'note' })); }
  L.forEach((id, i) => {
    const y = H - 1.0 - i * rh, g = by[id]; S.push(txt([0.05, y - 0.5], S1[id], { size: 'l', anchor: 'start' }));
    const n = g.nodes.find((q) => q.sync) || g.nodes.find((q) => q.time); const T = n.sync ? n.sync.at : Object.values(n.time)[0];
    for (const [a, b] of T) {
      S.push(poly(box(X(a), y - 0.75, X(b), y - 0.25), n.sync ? 'zone' : 'mass'));
      if (n.sync && !n.sync.stay) S.push(arr([[X(a) + 0.12, y + 0.16], [X(a) + 0.12, y - 0.22]], 'note'), arr([[X(b) - 0.12, y - 0.78], [X(b) - 0.12, y - 1.12]], 'note'));
    }
    if (!n.sync) for (let h = 11.15; h < 14.9; h += 0.42) S.push(arr([[X(h), y + 0.16], [X(h), y - 0.22]], 'note'));
    if (n.sync?.stay) T.slice(1).forEach(([a], k) => { const m = T[k][1]; S.push(arr([[X(m) - 0.18, y - 0.5], [X(a) + 0.2, y - 0.5]], 'accent')); });
    S.push(txt([X(15) + 0.2, y - 0.5], { S2: '흩어져', S3: '한때', C1: '한때', C2: '번갈아', L2: '번갈아', L1: '안에서' }[id], { size: 'l', anchor: 'start', role: 'zone' }));
  });
  return { width: W, height: r2(H), shapes: S };
}

const figures = [
  { id: 'F1', view: 'diagram', ...stuckFig() },
  { id: 'F2', view: 'diagram', wide: true, panels: ['C1', 'T1', 'G1', 'F2'].map((i) => graph(i, LAY)) },
  { id: 'F3', view: 'plan', wide: true, panels: ['C1', 'T1', 'G1', 'F2'].map((i) => plan(i, PX[i])) },
  { id: 'F4', view: 'plan', wide: true, panels: sight() },
  { id: 'F5', view: 'diagram', wide: true, panels: [['S1', '들이기만: 창고형 매장'], ['G1', '머물다 나감: 보관 창고'], ['G2', '바로 지나감: 택배 분류장'], ['F1', '바뀌어 나감: 목재 공장']].map(([i, t]) => graph(i, LAY, 6.2, t)) },
  { id: 'F6', view: 'diagram', wide: true, panels: [['R1', '열림: 버스터미널'], ['R2', '한 번 확인: 도시철도역'], ['D2', '여러 번 확인: 데이터센터'], ['K3', '갈아입고 듦: 수영장']].map(([i, t]) => graph(i, LAY, 6.9, t)) },
  { id: 'F7', view: 'diagram', wide: true, panels: ['J1', 'J2', 'M2', 'M3'].map((i) => graph(i, LAY, 7.2)) },
  { id: 'F8', view: 'diagram', ...timeFig() },
];

// ---------- 6. 표 ----------
const T = {
  types: { caption: `표 1. 기능 유형 목록 v1, ${TYPES.length}개. ● 는 요구 그래프로 적은 유형(${PROGRAMS.length}개). 별표 1 자리는 research/types/INDEX.md 의 용도코드이고 어느 자리에 놓을지는 우리 판단이다(추정 [C38])`, head: ['유형(묶음)', '대표 프로그램', '별표 1 자리와 근거'], rows: TYPES.map((t) => [`${t[6] ? '● ' : ''}${t[1]} (${t[0]})`, t[2], `${t[3]}. 이름 ${gr(t[4])}, 한 줄 ${gr(t[5])}`]) },
  axes: { caption: `표 2. 새 축 ${AX.length}개와 값 ${AX.reduce((s, a) => s + a.values.length, 0)}개, 옛 축에 더하는 값 ${PLUS.length}개. 판정 규칙과 숫자는 우리가 만든 시험값이다. 괄호는 새 프로그램 ${PROGRAMS.length}개 가운데 그 값이 나온 수`, head: ['축', '값', '뜻과 근거'], rows: [...AX.flatMap((a) => a.values.map(([v, m, s], i) => [i ? '' : a.name, `${v} (${PROGRAMS.filter((g) => V[g.id][a.key] === v).length})`, `${m}. ${s}`])), ...PLUS.map((p) => [`${p.name}(옛 축)`, `${p.value} (${PROGRAMS.filter((g) => V[g.id][p.key] === p.value).length})`, `${p.mean}. ${p.src}`])] },
  pairs: { caption: `표 3. 이 축이 없으면 갈리지 않는 두 유형. 짝 ${PAIRS.length}개 모두 나머지 열네 축의 값이 같다는 것을 gen.mjs 가 확인했다`, head: ['축', '두 유형과 값', '무엇이 다른가'], rows: PAIRS.map((x, i) => [i && PAIRS[i - 1].axis === x.axis ? '' : nameOf[x.axis], `${by[x.p].name} = ${x.vp} / ${by[x.q].name} = ${x.vq}`, x.why]) },
  values: { caption: `표 4. 새 프로그램 ${PROGRAMS.length}개의 값(모두 계산). 순서: 보는 관계, 물건의 흐름, 큰 방, 몰림, 확인, 바닥의 주인, 시간대, 손님 접면. "-"는 없음. 아홉 축 전체는 results.json 에 있다`, head: ['프로그램', '값'], rows: PROGRAMS.map((g) => [g.name, [...ADD, ...PLUSKEYS].map((k) => (V[g.id][k] === '없음' ? '-' : V[g.id][k])).join(' · ')]) },
};

// ---------- 7. data.json, results.json ----------
const cnt = (f) => article.claims.filter(f).length;
const ours = ['S20', 'S21'];
const vars = {
  nTypes: TYPES.length, nProg: PROGRAMS.length, nAx: AX.length, nVal: AX.reduce((s, a) => s + a.values.length, 0), nPlus: PLUS.length, nPairs: PAIRS.length,
  g0: G0.length, stuck: stuck0.length, stuckN: stuck0.reduce((s, x) => s + x.length, 0), big0: G0[0].length, live0: live0.length, live0names: live0.map((k) => nameOf[k]).join(', '), dead0: OLD.length - live0.length,
  g1: G1.length, as90: as90.length, n90: P90.length, lose: ADD.map((k) => `${nameOf[k]} ${lose[k]}`).join(', '),
  shaken: shaken.length, shakeBig: Math.max(...shake.filter((x) => /틈/.test(x[0])).map((x) => x[1].length)), shakeN: shake.length,
  tn1: tn.원문확인, tn2: tn['2차자료'], tn3: tn.추정, tl1: tl.원문확인, tl2: tl['2차자료'], tl3: tl.추정, hos: hos.length,
  nClaims: article.claims.length, gr1: cnt((c) => c.grade === '원문확인'), gr2: cnt((c) => c.grade === '2차자료'), gr3: cnt((c) => c.grade === '추정'), gr1o: cnt((c) => c.grade === '원문확인' && ours.includes(c.source)), gr1x: cnt((c) => c.grade === '원문확인' && !ours.includes(c.source)),
  nChecks: checks.length,
};
const fill = (o) => { let s = JSON.stringify(o); for (const [k, v] of Object.entries(vars)) s = s.split(`{{${k}}}`).join(String(v)); const m = s.match(/\{\{[^}]*\}\}/); if (m) throw new Error(`치환되지 않은 자리표시: ${m[0]}`); return JSON.parse(s); };
const { axes: _a, plus: _p, pairs: _q, old: _o, captions, ...rest } = article;
const data = fill(rest);
data.figures = fill(figures.map((f) => ({ ...f, caption: captions[f.id] })));
for (const s of data.sections) s.body = s.body.map((b) => (b && b.tableRef ? { table: T[b.tableRef] } : b));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  vars, thresholds: TH, checks, same_under_nine: stuck0.map((L) => L.map((i) => by[i].name)), shake, lose_if_dropped: lose,
  pairs: PAIRS.map((x) => ({ axis: nameOf[x.axis], a: by[x.p].name, va: x.vp, b: by[x.q].name, vb: x.vq })),
  programs: PROGRAMS.map((g) => ({ id: g.id, name: g.name, codes: g.codes, nine: V0[g.id], all: V[g.id], requirement_graph: { nodes: g.nodes, edges: g.edges } })),
  types: TYPES.map(([grp, name, program, codes, nameSrc, programSrc, graphId]) => ({ grp, name, program, codes: codes.split(', '), name_src: gr(nameSrc), program_src: gr(programSrc), graph: graphId || null })),
}, null, 1) + '\n');
console.log(`검사 ${checks.length}개 통과`); console.log(vars); console.log(shake);
