#!/usr/bin/env node
// #89 형식 축 목록 v0: 도판, 판정 시험, 표를 만들어 article.json 의 {{자리}} 에 넣고 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { read, readSite, readSection, rect, area, r1, r2, T } from './form.mjs';
import { HOUSING, OFFICE, SITES, SECTIONS, stairSlab, point } from './plans.mjs';
import { AXES, PAIRS, NAMES } from './axes.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role) => ({ kind: 'polyline', points, role });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o });
const mv = (ps, x, y) => ps.map(([a, b]) => [a + x, b + y]);

// ---- 1. 판정 시험 ----
const H = HOUSING.map((p) => ({ p, r: read(p) }));
const WANT = {
  계단실형: ['판', '얕음', '눕힘', '코어 직접', '나눠 놓기', '한 줄', '단층 쌓기'],
  편복도: ['판', '보통', '눕힘', '편복도', '바깥', '한 줄', '단층 쌓기'],
  중복도: ['판', '깊음', '눕힘', '중복도', '가장자리', '두 줄', '단층 쌓기'],
  홀형: ['점', '깊음', '세움', '코어 직접', '가운데', '두 줄', '단층 쌓기'],
  중정형: ['고리', '보통', '눕힘', '둘레 복도', '나눠 놓기', '돌려 놓기', '단층 쌓기'],
  ㄱ자: ['가지', '보통', '눕힘', '편복도', '가장자리', '돌려 놓기', '단층 쌓기'],
  줄집: ['판', '얕음', '눕힘', '직접', '없음', '한 줄', '땅에 붙음'],
};
const KEYS = ['outline', 'body', 'height', 'access', 'core', 'join', 'stack'];
const O = OFFICE.map((p) => ({ p, r: read(p) }));
for (const { p, r } of H) {
  check(`${p.name}: 그릴 때 뜻한 축 값 = 계산한 값`, WANT[p.id], KEYS.map((k) => r.v[k]));
  check(`${p.name}: 세대 수 합 48`, 48, (r.m.units * p.floors * p.blocks) / p.unitFloors);
  check(`${p.name}: 세대마다 약 60 m² (±1)`, true, Math.abs((r.m.unitArea / r.m.units) * p.unitFloors - 60) <= 1);
}
for (const { p, r } of [...H, ...O]) check(`${p.name}: 겹침 없음·면적 합·통행(단위 → 계단실 또는 바깥)·채광 면`, { faces: true, area: true, reach: true, lit: true }, r.ok);
for (const { p, r } of O) {
  check(`${p.name}: 코어 자리`, { 중심: '가운데', 편심: '가장자리', 양단: '양끝', 외부: '바깥' }[p.id], r.v.core);
  check(`${p.name}: 기준층 1,000 m², 코어 200 m²`, [1000, 200], [r.m.foot, r.m.coreArea]);
}
const S = SITES.map((s) => ({ s, r: readSite(s) }));
for (const { s, r } of S) { check(`외부공간 ${s.name}`, s.name, r.value); check(`외부공간 ${s.name}: 발자국 720 m²`, true, Math.abs(r.area - 720) < 0.1); }
const C = SECTIONS.map((s) => ({ s, r: readSection(s.fl) }));
for (const { s, r } of C) { check(`단면 ${s.name}`, s.name, r.value); check(`단면 ${s.name}: 바닥 길이 합 120 m`, 120, r.total); }

// 이름 시험: 계단실 조각 1~4개와 홀형을 문헌 두 정의와 우리 축으로
const N = [...[1, 2, 3, 4].map((n) => stairSlab(n, 6)), point()].map((p) => {
  const r = read(p);
  const one = r.v.access === '코어 직접' && r.m.nMain === 1;
  return { p, r, a: r.m.boxRatio <= 4 && one ? '탑상' : '판상', b: r.m.boxRatio < 4 ? '탑상' : '판상', ours: r.v.outline };
});
const nSplit = N.filter((x) => x.a !== x.b).length;
// 문헌 정의 나(짧은 변:긴 변 1:4 미만)를 일곱 안에 그대로 대면
const byB = H.filter(({ r }) => r.m.boxRatio < 4).map(({ p }) => p.name);

// #66 의 동선 기술자만 본 지문
const sigOf = ({ r }) => `${r.m.sig.mu}|${r.m.sig.unitDeg}`;
const nSig = new Set(H.map(sigOf)).size;
const accs = [...new Set(H.map(({ r }) => r.v.access))];
const oneHall = H.filter(({ r }) => r.m.sig.perHall.length === 1 && r.m.sig.perHall[0] === 8).map(({ p }) => p.name);
check('#66 기술자(μ, 세대의 차수)는 공동주택 일곱 안을 가르지 못한다', 1, nSig);

// 축끼리: 시험 평면(공동주택 7 + 계단실 1~3)에서 서로 정하지 않음이 보이는 쌍
const pool = [...H.map((x) => x.r), ...N.slice(0, 3).map((x) => x.r)];
const loose = (a, b) => { const f = (i, j) => pool.some((x) => pool.some((y) => x.v[i] === y.v[i] && x.v[j] !== y.v[j])); return f(a, b) && f(b, a); };
const nPairs = (AXES.length * (AXES.length - 1)) / 2;
check('축 쌍 수 = n(n-1)/2, 빠짐·겹침 없음', [nPairs, nPairs], [PAIRS.length, new Set(PAIRS.map(([a, b]) => [a, b].sort().join())).size]);
const tested = PAIRS.filter(([a, b]) => KEYS.includes(a) && KEYS.includes(b));
const nLoose = tested.filter(([a, b]) => loose(a, b)).length;
const tight = tested.filter(([a, b]) => !loose(a, b)).map(([a, b]) => `${AXES.find((x) => x.id === a).name}–${AXES.find((x) => x.id === b).name}`).join(', ');
const rules = [
  ['중복도면 얕지 않다', (v) => v.access !== '중복도' || v.body !== '얕음'],
  ['중복도면 한 줄이 아니다', (v) => v.access !== '중복도' || v.join !== '한 줄'],
  ['세우면 직접 들어가지 않는다', (v) => v.height !== '세움' || v.access !== '직접'],
  ['세우면 땅에 붙지 않는다', (v) => v.height !== '세움' || v.stack !== '땅에 붙음'],
  ['직접이면 코어가 없다', (v) => v.access !== '직접' || v.core === '없음'],
  ['단층 쌓기면 직접이 아니다', (v) => v.stack !== '단층 쌓기' || v.access !== '직접'],
  ['땅에 붙으면 코어가 없다', (v) => v.stack !== '땅에 붙음' || v.core === '없음'],
];
for (const [n, f] of rules) check(`묶임 규칙 '${n}' 을 어기는 시험 평면`, 0, pool.filter((r) => !f(r.v)).length);
const st = Object.fromEntries(['묶임', '흔한 짝', '풀림'].map((k) => [k, PAIRS.filter((p) => p[2] === k).length]));
check('묶임 쌍 수 = 묶임 규칙 수 + 고리-품기', st.묶임, rules.length + 1);
const deg = Object.fromEntries(AXES.map((a) => [a.id, PAIRS.filter((p) => p[2] !== '풀림' && (p[0] === a.id || p[1] === a.id)).length]));
const hub = AXES.map((a) => a.id).sort((a, b) => deg[b] - deg[a]);
// 중복도의 최소 몸통 깊이: 단위 깊이 d 두 켜 + 복도 1.8 m
const dMax = r1((T.shallow - 1.8) / 2);

// 표 1 통계
const vals = AXES.flatMap((a) => a.values.map((v) => ({ ...v, axis: a.id })));
for (const a of AXES) check(`축 ${a.name}: 값 3개 이상`, true, a.values.length >= 3);
const seen = new Set([...pool, ...O.map((x) => x.r)].flatMap((r) => KEYS.map((k) => `${k}|${r.v[k]}`)));
for (const { r } of S) seen.add(`open|${r.value}`);
for (const { r } of C) seen.add(`section|${r.value}`);
const isTested = (v) => seen.has(`${v.axis}|${v.v}`);
const J = Object.fromEntries(['됨', '추가', '아직'].map((k) => [k, vals.filter((v) => v.j === k).length]));
const gv = Object.fromEntries(['원문', '2차', '추정'].map((k) => [k, 0]));
const nTested = vals.filter(isTested).length;
const untested = vals.filter((v) => !isTested(v)).map((v) => v.v);

// 사무실 코어 자리 비교
const offM = O.map(({ p, r }) => {
  const f = Object.values(r.F).find((x) => x.space === '사무');
  const win = r.E.filter((e) => e.faces.includes(f.id) && e.faces.some((g) => r.F[g].space === '외부'));
  const V = r.d.vertices, o = f.outer.map((k) => V[k]), hs = f.holes.map((h) => h.map((k) => V[k]));
  const sd = (q, e) => { const L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]); const t = Math.max(0, Math.min(1, ((q[0] - e.p[0]) * (e.q[0] - e.p[0]) + (q[1] - e.p[1]) * (e.q[1] - e.p[1])) / L ** 2)); return Math.hypot(q[0] - e.p[0] - t * (e.q[0] - e.p[0]), q[1] - e.p[1] - t * (e.q[1] - e.p[1])); };
  const inP = (q, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) if (pl[i][1] > q[1] !== pl[j][1] > q[1] && q[0] < ((pl[j][0] - pl[i][0]) * (q[1] - pl[i][1])) / (pl[j][1] - pl[i][1]) + pl[i][0]) c = !c; return c; };
  let far = 0, n = 0, near = 0;
  for (let x = 0.25; x < 40; x += 0.5) for (let y = 0.25; y < 25; y += 0.5) if (inP([x, y], o) && !hs.some((h) => inP([x, y], h))) { const d = Math.min(...win.map((e) => sd([x, y], e))); far = Math.max(far, d); n++; if (d <= 7.5) near++; }
  return { name: p.name, far: r1(far), near: Math.round((near / n) * 100), win: r1(win.reduce((s, e) => s + Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), 0)) };
});

// ---- 2. 도판 ----
const figures = [];
const ROLE = { 세대: 'mass', 사무: 'mass', 복도: 'space', 공용실: 'space', 계단실: 'zone', 승강로: 'zone', 홀: 'space', 화장실: 'zone', 샤프트: 'zone' };
// 평면 그리기: 방 채움 + 벽(문 자리에서 끊김) + 단위 문
function drawPlan({ p, r }, ox, oy, { wall = 0.2 } = {}) {
  const out = [];
  for (const rm of p.rooms) if (!(p.holeArea && (rm.use === '복도' || rm.use === '사무'))) out.push(poly(mv(rm.poly, ox, oy), ROLE[rm.use]));
  if (p.id === '중심') out.push(poly(mv(rect(0, 0, 40, 25), ox, oy), 'space'));
  if (p.holeArea && p.id === '중정형') for (const q of [[7, 7, 32, 8.8], [7, 22.4, 32, 24.2], [7, 8.8, 8.8, 22.4], [30.2, 8.8, 32, 22.4]]) out.push(poly(mv(rect(...q), ox, oy), 'space'));
  for (const e of r.E) {
    if (e.kind === 'virtual') continue;
    const L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), u = [(e.q[0] - e.p[0]) / L, (e.q[1] - e.p[1]) / L], n = [-u[1] * wall / 2, u[0] * wall / 2];
    let t = 0;
    const seg = (a, b) => { if (b - a < 0.01) return; const A = [e.p[0] + u[0] * a, e.p[1] + u[1] * a], B = [e.p[0] + u[0] * b, e.p[1] + u[1] * b]; out.push(line(mv([A, B], ox, oy), e.faces.some((f) => ['외부', '이름 없음'].includes(r.F[f].space)) ? 'ext' : 'in')); };
    for (const o of [...e.openings].sort((a, b) => a.s[0] - b.s[0])) { seg(t, o.s[0] - e.s[0]); t = o.s[1] - e.s[0]; }
    seg(t, L);
  }
  for (const d of r.unitDoors) { const e = d.e, L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), u = [(e.q[0] - e.p[0]) / L, (e.q[1] - e.p[1]) / L]; out.push(line(mv([[d.at[0] - u[0] * 0.45, d.at[1] - u[1] * 0.45], [d.at[0] + u[0] * 0.45, d.at[1] + u[1] * 0.45]], ox, oy), 'accent')); }
  for (const rm of p.rooms) {
    const xs = rm.poly.map((q) => q[0]), ys = rm.poly.map((q) => q[1]), [a, b, c, d] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (rm.use === '승강로' && c - a < 5) out.push(line(mv([[a, b], [c, d]], ox, oy), 'note'), line(mv([[a, d], [c, b]], ox, oy), 'note'));
    if (rm.use === '계단실') { const tall = d - b > c - a; const k = Math.floor(((tall ? d - b : c - a) - 1.6) / 0.6); for (let i = 0; i <= k; i++) { const s = 0.9 + i * 0.6; out.push(line(mv(tall ? [[a, b + s], [c, b + s]] : [[a + s, b], [a + s, d]], ox, oy), 'note')); } }
  }
  return out.map((s) => (s.role === 'ext' ? { ...s, role: 'wallx' } : s.role === 'in' ? { ...s, role: 'walli' } : s));
}
// 빌더의 선 종류로: 외벽은 굵게(cut 채움 없는 다각형은 없으므로 얇은 다각형), 안벽은 가는 실선(beyond)
const fin = (shapes) => shapes.map((s) => {
  if (s.role === 'walli') return { ...s, role: 'beyond' };
  if (s.role !== 'wallx') return s;
  const [a, b] = s.points, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(-(b[1] - a[1]) / L) * 0.1, ((b[0] - a[0]) / L) * 0.1];
  return poly([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], 'cut');
});
const by = Object.fromEntries(H.map((x) => [x.p.id, x]));
const tag = ({ p, r }) => `${p.blocks > 1 ? `${p.blocks}동 × ` : ''}${p.floors}층 · 접근 ${r.v.access} · 코어 ${r.v.core === '나눠 놓기' ? `${r.m.nMain}개 나눔` : r.v.core}`;

// F1 축 지도
{
  const W = 100, cw = 20, rh = 19.5, sh = [];
  const g = {
    outline: { 점: [poly(rect(6.5, 1, 13.5, 8), 'mass')], 판: [poly(rect(2, 3, 18, 6.2), 'mass')], 가지: [poly([[5, 0.5], [15, 0.5], [15, 3.5], [8, 3.5], [8, 8.5], [5, 8.5]], 'mass')], 고리: [poly(rect(4, 0, 16, 9), 'mass'), poly(rect(7, 3, 13, 6), 'space'), line([...rect(7, 3, 13, 6), [7, 3]], 'beyond')] },
    body: { 얕음: [poly(rect(3, 3.5, 17, 6), 'mass')], 보통: [poly(rect(3, 2.5, 17, 6.5), 'mass'), poly(rect(5, 4, 15, 5), 'zone')], 깊음: [poly(rect(3, 0.5, 17, 8.5), 'mass'), poly(rect(5.5, 3, 14.5, 6), 'zone')] },
    height: { 눕힘: [poly(rect(2, 0, 18, 3), 'mass')], 중간: [poly(rect(6, 0, 14, 7), 'mass')], 세움: [poly(rect(8, 0, 12, 9.5), 'mass')] },
    access: {
      직접: [...[2, 6, 10, 14].map((x) => poly(rect(x, 3, x + 4, 8), 'mass')), ...[4, 8, 12, 16].map((x) => ({ kind: 'arrow', points: [[x, 0], [x, 3.2]], role: 'accent' }))],
      '코어 직접': [...[2, 8, 14].flatMap((x) => []), poly(rect(2, 2, 18, 7.5), 'mass'), poly(rect(8.5, 3.5, 11.5, 7.5), 'zone'), line([[8.5, 5], [6.8, 5]], 'accent'), line([[11.5, 5], [13.2, 5]], 'accent')],
      편복도: [...[2, 6, 10, 14].map((x) => poly(rect(x, 1, x + 4, 6), 'mass')), poly(rect(2, 6, 18, 7.6), 'zone')],
      중복도: [...[2, 6, 10, 14].flatMap((x) => [poly(rect(x, 0, x + 4, 3.8), 'mass'), poly(rect(x, 5.2, x + 4, 9), 'mass')]), poly(rect(2, 3.8, 18, 5.2), 'zone')],
      '둘레 복도': [poly(rect(3, 0, 17, 9), 'mass'), poly(rect(5.5, 2.2, 14.5, 6.8), 'zone'), poly(rect(6.8, 3.4, 13.2, 5.6), 'space')],
    },
    core: {
      가운데: [poly(rect(3, 1, 17, 8), 'mass'), poly(rect(7.5, 3, 12.5, 6), 'zone')], 가장자리: [poly(rect(3, 1, 17, 8), 'mass'), poly(rect(7.5, 5, 12.5, 8), 'zone')], 바깥: [poly(rect(3, 0, 17, 6), 'mass'), poly(rect(7.5, 6, 12.5, 9), 'zone')],
      양끝: [poly(rect(3, 1, 17, 8), 'mass'), poly(rect(3, 1, 5, 8), 'zone'), poly(rect(15, 1, 17, 8), 'zone')], '나눠 놓기': [poly(rect(1.5, 3, 18.5, 6.5), 'mass'), ...[3.2, 9.2, 15.2].map((x) => poly(rect(x, 4.5, x + 1.6, 6.5), 'zone'))],
    },
    join: {
      '한 줄': [2, 6, 10, 14].map((x) => poly(rect(x, 2.5, x + 4, 7), 'mass')), '두 줄': [2, 6, 10, 14].flatMap((x) => [poly(rect(x, 0.5, x + 4, 4), 'mass'), poly(rect(x, 5, x + 4, 8.5), 'mass')]),
      '돌려 놓기': [poly(rect(6, 4.5, 9, 9), 'mass'), poly(rect(9.5, 5.5, 14, 8.5), 'mass'), poly(rect(11, 0, 14, 4.5), 'mass'), poly(rect(6, 0.5, 10.5, 3.5), 'mass')], '판 잇기': [2, 6, 10, 14].flatMap((x) => [0, 3, 6].map((y) => poly(rect(x, y, x + 4, y + 3), 'mass'))),
    },
    stack: {
      '땅에 붙음': [2, 6, 10, 14].map((x) => poly(rect(x, 0, x + 4, 6), 'mass')), '단층 쌓기': [3, 10].flatMap((x) => [0, 2.2, 4.4, 6.6].map((y) => poly(rect(x, y, x + 7, y + 2.2), 'mass'))),
      '복층 쌓기': [3, 6.5, 10, 13.5].flatMap((x) => [0, 4.4].map((y) => poly(rect(x, y, x + 3.5, y + 4.4), 'mass'))),
    },
    open: {
      '떼어 놓기': [line([...rect(4, 0, 16, 9), [4, 0]], 'axis'), poly(rect(6.5, 2, 13.5, 7), 'mass')], 붙이기: [line([...rect(4, 0, 16, 9), [4, 0]], 'axis'), poly(rect(4, 0, 16, 3.6), 'mass')], 가르기: [line([...rect(4, 0, 16, 9), [4, 0]], 'axis'), poly(rect(4, 2.6, 16, 6.2), 'mass')],
      '반쯤 품기': [line([...rect(4, 0, 16, 9), [4, 0]], 'axis'), poly([[4, 0], [16, 0], [16, 6.8], [13.2, 6.8], [13.2, 2.4], [6.8, 2.4], [6.8, 6.8], [4, 6.8]], 'mass')], 품기: [line([...rect(4, 0, 16, 9), [4, 0]], 'axis'), poly(rect(4, 0, 16, 7.4), 'mass'), poly(rect(6.4, 2.2, 13.6, 5.2), 'space'), line([...rect(6.4, 2.2, 13.6, 5.2), [6.4, 2.2]], 'beyond')],
    },
    section: {
      '그대로 쌓기': [0, 2, 4, 6].map((y) => poly(rect(5, y, 15, y + 2), 'mass')), 물러남: [0, 1, 2, 3].map((i) => poly(rect(3, 2 * i, 17 - 3 * i, 2 * i + 2), 'mass')), '기단과 탑': [poly(rect(2, 0, 18, 2), 'mass'), ...[2, 4, 6].map((y) => poly(rect(6, y, 11, y + 2), 'mass'))],
      '들어 올림': [poly(rect(9, 0, 11, 2), 'mass'), ...[2, 4, 6].map((y) => poly(rect(4, y, 16, y + 2), 'mass'))], 비움: [0, 2, 4, 6].flatMap((y) => [poly(rect(3, y, 8, y + 2), 'mass'), poly(rect(12, y, 17, y + 2), 'mass')]),
    },
  };
  const ground = new Set(['height', 'stack', 'section']);
  AXES.forEach((a, i) => {
    const y = (AXES.length - 1 - i) * rh;
    sh.push(line([[0, y + rh - 0.6], [W, y + rh - 0.6]], 'grid'), text([0, y + rh - 3.2], `${'①②③④⑤⑥⑦⑧⑨'[i]} ${a.name}`, 'l', { anchor: 'start' }), text([30, y + rh - 3.2], a.what, null, { anchor: 'start', role: 'note' }));
    const names = Object.keys(g[a.id]).filter((n) => a.values.some((v) => v.v === n));
    check(`그림 1 ${a.name}: 도안 이름이 모두 표 1 값`, Object.keys(g[a.id]).length, names.length);
    names.forEach((n, k) => {
      for (const s of g[a.id][n]) sh.push(s.kind === 'text' ? s : { ...s, points: mv(s.points, k * cw, y + 4) });
      if (ground.has(a.id)) sh.push(line([[k * cw + 1, y + 4], [k * cw + 19, y + 4]], 'beyond'));
      sh.push(text([k * cw + 10, y + 1.7], n, 'l'));
    });
  });
  figures.push({ id: 'F1', view: 'diagram', width: W, height: AXES.length * rh, units: '', caption: `형식 축 아홉과 대표 값. 축마다 한 줄이다. 윤곽·몸통 깊이·접근·코어·단위 잇기·외부공간은 평면, 높이 비·단위 쌓기·단면은 옆모습이다. 파란 칸은 축의 초점(어두운 띠, 공용 동선, 코어)이고, 일점쇄선은 대지 경계다. 표 1 의 값 ${vals.length}개 가운데 ${Object.values(g).reduce((s, x) => s + Object.keys(x).length, 0)}개만 그렸다. 값의 정의와 판정은 표 1.`, shapes: sh });
}
// F2·F3 같은 48세대, 같은 축척
const PW = 68;
{
  const sh = []; let y = 0; const rows = ['줄집', '중복도', '편복도', '계단실형'];
  for (const id of rows) {
    const x = by[id]; sh.push(...fin(drawPlan(x, 0.5, y + 0.2)));
    const top = y + Math.max(...x.p.rooms.flatMap((r) => r.poly.map((q) => q[1])));
    sh.push(text([0.5, top + 4.8], x.p.name, 'l', { anchor: 'start' }), text([0.5, top + 1.9], tag(x), 'l', { anchor: 'start', role: 'note' }));
    y = top + 9.2;
  }
  figures.push({ id: 'F2', view: 'plan', width: PW, height: y - 1.5, units: 'm', caption: '같은 공동주택 48세대(세대마다 약 60 m²)를 판 윤곽으로 푼 기준층 넷. 다른 것은 접근이고, 깊이와 코어가 그에 따라 바뀐다. 위에서부터 계단실 넷이 두 세대씩 거느린 계단실형, 북쪽 바깥 복도의 편복도형, 가운데 복도의 중복도형, 땅에서 바로 들어가는 줄집(1층, 여섯 동 가운데 한 동). 회색 칸은 세대, 흰 칸은 복도·홀, 파란 칸은 계단실과 승강로, 파란 짧은 선은 세대 문이다. 세대 안은 나누지 않았다.', shapes: sh });
}
{
  const sh = [];
  const ring = by['중정형'], pt = by['홀형'], bent = by['ㄱ자'];
  sh.push(...fin(drawPlan(bent, 0.5, 0.2)), text([0.5, 49.2], bent.p.name, 'l', { anchor: 'start' }), text([0.5, 46.4], tag(bent), 'l', { anchor: 'start', role: 'note' }));
  const y2 = 54;
  sh.push(...fin(drawPlan(ring, 0.5, y2)), text([0.5, y2 + 36.2], ring.p.name, 'l', { anchor: 'start' }), text([0.5, y2 + 33.4], tag(ring), 'l', { anchor: 'start', role: 'note' }), text([20, y2 + 15.6], '중정', 'l', { role: 'note' }));
  sh.push(...fin(drawPlan(pt, 46, y2)), text([46, y2 + 25.2], pt.p.name, 'l', { anchor: 'start' }), text([46, y2 + 22.2], '12층 · 코어 직접', 'l', { anchor: 'start', role: 'note' }), text([46, y2 + 19.3], '코어 가운데', 'l', { anchor: 'start', role: 'note' }));
  figures.push({ id: 'F3', view: 'plan', width: PW, height: y2 + 38.5, units: 'm', caption: '같은 48세대를 점·고리·가지 윤곽으로 푼 기준층 셋. 그림 2 와 같은 축척이다. 중정형은 안쪽 둘레 복도, 홀형은 가운데 코어, ㄱ자형은 안쪽 모서리 쪽 편복도로 들어간다. 흰 칸은 복도·홀, 중정은 채우지 않았다.', shapes: sh });
}
// F4 매스: 같은 축척 액소노메트릭
{
  const k = Math.cos(Math.PI / 6), sh = [];
  const iso = ([x, y], z, ox, oy) => [ox + (x - y) * k, oy + (x + y) * 0.5 + z];
  const prism = (x, ox, oy, dx = 0, dy = 0) => {
    const { r, p } = x, hgt = p.floors * p.fh, faces = [];
    const ccw = (q) => { const o = q.filter((b, i) => { const a = q[(i - 1 + q.length) % q.length], c = q[(i + 1) % q.length]; return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-6; }); return area(o) > 0 ? o : o.reverse(); };
    const outs = r.outlines.map((o) => ccw(o)), holes = r.courts.map((o) => ccw(o).reverse());
    for (const o of [...holes, ...outs]) o.forEach((a, i) => {
      const b = o[(i + 1) % o.length], n = [b[1] - a[1], -(b[0] - a[0])];
      if (n[0] * -1 + n[1] * -1 <= 1e-9) return;
      const A = [a[0] + dx, a[1] + dy], B = [b[0] + dx, b[1] + dy];
      faces.push({ d: A[0] + A[1] + B[0] + B[1], s: Array.from({ length: p.floors }, (_, f) => poly([iso(A, f * p.fh, ox, oy), iso(B, f * p.fh, ox, oy), iso(B, (f + 1) * p.fh, ox, oy), iso(A, (f + 1) * p.fh, ox, oy)], 'mass')), hole: holes.includes(o) });
    });
    return { walls: faces.sort((a, b) => b.hole - a.hole || b.d - a.d), top: (holes.length ? [[0, 0, 39, 8.8], [0, 22.4, 39, 31.2], [0, 8.8, 8.8, 22.4], [30.2, 8.8, 39, 22.4]].map((q) => rect(...q)) : outs).map((o) => o.map(([a, b]) => iso([a + dx, b + dy], hgt, ox, oy))), edge: [...outs, ...holes].map((o) => [...o, o[0]].map(([a, b]) => iso([a + dx, b + dy], hgt, ox, oy))) };
  };
  // 빌더는 role 순서로 겹쳐 그리므로 mass(옆면) → space(윗면) → note(윗면 테두리)
  const put = (x, ox, oy, blocks = [[0, 0]]) => { for (const [dx, dy] of [...blocks].sort((a, b) => b[0] + b[1] - a[0] - a[1])) { const q = prism(x, ox, oy, dx, dy); for (const f of q.walls) sh.push(...f.s); for (const t of q.top) sh.push(poly(t, 'space')); for (const e of q.edge) sh.push(line(e, 'beyond')); } };
  const items = [['계단실형', 9.5, 136], ['편복도', 89, 136], ['중복도', 17, 72], ['홀형', 98, 72], ['중정형', 28, 7], ['ㄱ자', 105, 7]];
  for (const [id, ox, oy] of items) { put(by[id], ox, oy); sh.push(text([ox, oy - 3.6], `${by[id].p.name} ${by[id].p.floors}층`, 'l', id === '계단실형' ? { at: [16, oy - 3.6] } : {})); }
  figures.push({ id: 'F4', view: 'axon', width: 138, height: 192, units: 'm', caption: '그림 2·3 의 윤곽을 층수만큼 올린 매스. 여섯 안 모두 48세대이고 같은 축척이다(줄집 여섯 동은 뺐다). 옆면의 가로줄은 층이다. 홀형만 세움이고 나머지는 눕힘이다. 세대 수가 같아도 접근과 윤곽을 바꾸면 층수와 덩어리가 함께 바뀐다.', shapes: sh });
}
// F5 이름 시험
{
  const sh = []; let y = 0;
  const row = (list) => { let x = 0.5; let h = 0; for (const n of list) { sh.push(...fin(drawPlan(n, x, y + 0.2))); const t = y + n.r.m.short + 0.2; const nm = n.p.id === '홀형' ? '홀형' : `계단실 ${n.r.m.nMain}`; sh.push(text([x, t + 7.6], nm, 'l', { anchor: 'start' }), text([x, t + 4.8], `긴 변 ÷ 짧은 변 ${n.r.m.boxRatio}`, 'l', { anchor: 'start', role: 'note' }), text([x, t + 2], `가 ${n.a} · 나 ${n.b} · 우리 ${n.ours}`, 'l', { anchor: 'start', role: n.a !== n.b ? 'accent' : 'note' })); h = Math.max(h, t); x += n.r.m.long + (n.r.m.long < 20 ? 8 : 4); } y = h + 11; };
  row([N[3]]); row([N[2]]); row([N[1], N[4]]); row([N[0]]);
  figures.push({ id: 'F5', view: 'plan', width: PW, height: y - 1, units: 'm', caption: `같은 계단실 조각(두 세대 + 코어)을 하나에서 넷까지 이은 기준층과 홀형. 가 = 최두성·조균형(2010)의 탑상형 정의에서 층수 조건과 이차 기준(높이 ÷ 폭)을 뺀 것(긴 변이 짧은 변의 4배 이하이고 코어 하나에서 세대로 바로 들어감), 나 = 성윤복 외(2004)의 정의(짧은 변 대 긴 변 1:4 미만), 우리 = 윤곽 축의 점·판. 파란 줄은 가와 나가 갈리는 안이다. 계산은 gen.mjs.`, shapes: sh });
}
// F6 사무실 코어
{
  const sh = []; const pos = [[0.5, 46], [46, 46], [0.5, 0.2], [46, 0.2]];
  O.forEach((x, i) => { const [a, b] = pos[i]; sh.push(...fin(drawPlan(x, a, b))); const t = b + x.r.m.short; sh.push(text([a, t + 6.2], x.p.name, 'l', { anchor: 'start' }), text([a, t + 2.4], `창에서 가장 먼 자리 ${offM[i].far} m`, 'l', { anchor: 'start', role: 'note' })); });
  figures.push({ id: 'F6', view: 'plan', width: 87, height: 80, units: 'm', caption: '같은 사무실 기준층(바닥 1,000 m², 코어 200 m²)에서 코어 자리만 바꾼 넷. 회색은 코어, 흰 칸은 사무 공간과 승강기 홀이다. 창에서 가장 먼 자리는 사무 공간 안의 점에서 바깥 창벽까지 곧게 잰 거리의 최댓값이다.', shapes: sh.map((s) => (s.role === 'mass' ? { ...s, role: 'space' } : s)) });
  figures.at(-1).caption = figures.at(-1).caption.replace('회색은 코어', '파란 칸은 코어');
}
// F7 외부공간
{
  const sh = []; const pos = [[1, 64], [44, 64], [87, 64], [1, 1], [44, 1]];
  S.forEach(({ s, r }, i) => { const [a, b] = pos[i]; for (const q of s.bld) sh.push(poly(mv(q, a, b), 'mass')); for (const q of s.bld.holes ?? []) sh.push(poly(mv(q, a, b), 'hole'), line(mv([...q, q[0]], a, b), 'beyond')); sh.push(line(mv([...s.site, s.site[0]], a, b), 'axis'), text([a, b + 53.4], s.name, 'l', { anchor: 'start' }), text([a, b + 49], `빈 칸 ${r.voids}${r.inner ? ' (갇힌 칸 1)' : ''}`, 'l', { anchor: 'start', role: 'note' })); });
  figures.push({ id: 'F7', view: 'plan', width: 124, height: 121, units: 'm', caption: '같은 대지(36 × 46 m)에 같은 발자국(720 m²)을 놓는 다섯 방법. 아래쪽이 길이다. 일점쇄선은 대지 경계, 회색은 건물이다. 대지와 건물 윤곽을 한 DCEL 에 넣으면 건물이 아닌 face(빈 칸)의 수와 대지 경계에 닿는지로 다섯 값이 갈린다. 반쯤 품기만 볼록 껍질 대 발자국 비를 더 본다.', shapes: sh.map((s) => (s.role === 'hole' ? { ...s, role: 'space' } : s)) });
}
// F8 단면
{
  const sh = []; const fh = 3.3;
  C.forEach(({ s }, i) => { const a = (i % 3) * 43 + 1, b = i < 3 ? 34 : 1; s.fl.forEach((f, k) => { for (const [x0, x1] of f) sh.push(poly(mv(rect(x0, k * fh, x1, (k + 1) * fh), a, b), 'mass')); }); if (s.name === '비움') sh.push(poly(mv(rect(17, 0, 23, 6 * fh), a, b), 'zone')); sh.push(line([[a, b], [a + 40, b]], 'beyond'), text([a, b + 24.5], s.name, 'l', { anchor: 'start' })); });
  figures.push({ id: 'F8', view: 'section', width: 128, height: 62, units: 'm', caption: '바닥 길이 합이 같은(120 m) 여섯 층 단면 여섯. 층마다 바닥 구간만 적어 두면 줄어드는 단의 수, 커지는지, 1층이 비었는지, 여러 층이 함께 뚫렸는지로 값이 갈린다. 파란 칸은 여러 층을 뚫은 빈 곳이다. 어긋난 바닥(스킵 플로어)은 범위 밖이라 그리지 않았다.', shapes: sh });
}
// F9 독립성
{
  const n = AXES.length, u = 10, x0 = 24, sh = [];
  const idx = Object.fromEntries(AXES.map((a, i) => [a.id, i]));
  AXES.forEach((a, i) => { const y = (n - 1 - i) * u; sh.push(text([x0 - 2, y + u / 2], `${'①②③④⑤⑥⑦⑧⑨'[i]} ${a.name}`, 'l', { anchor: 'end' }), text([x0 + i * u + u / 2, y + u / 2], '①②③④⑤⑥⑦⑧⑨'[i], 'l', { role: 'note' })); });
  for (const [a, b, s] of PAIRS) { const [i, j] = [idx[a], idx[b]].sort((p, q) => p - q); const x = x0 + i * u, y = (n - 1 - j) * u; sh.push(poly(rect(x + 0.4, y + 0.4, x + u - 0.4, y + u - 0.4), s === '묶임' ? 'zone' : s === '흔한 짝' ? 'mass' : 'ghost')); if (s !== '풀림') sh.push(text([x + u / 2, y + u / 2], s === '흔한 짝' ? '짝' : s, null, { role: s === '묶임' ? 'accent' : 'note' })); }
  figures.push({ id: 'F9', view: 'diagram', width: x0 + n * u, height: n * u, units: '', caption: `축 ${n}개의 쌍 ${nPairs}개. 파란 칸(묶임 ${st.묶임})은 한쪽 값이 다른 쪽 값을 막거나 정하는 쌍, 회색 칸(짝, 흔한 짝 ${st['흔한 짝']})은 흔한 짝이 있으나 예외가 있는 쌍, 빈 칸(풀림 ${st.풀림})은 서로 정하지 않는 쌍이다. 근거는 표 3. ④ 접근은 나머지 축 모두와 엮인다.`, shapes: sh });
}

// ---- 3. 표 ----
const A = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
// 값의 등급 = 근거 주장 가운데 가장 높은 등급(우리 계산 S20 은 빼고)
const gradeOf = (cs) => { const g = cs.split(', ').map((c) => A.claims.find((x) => x.id === c)).filter((c) => c && c.source !== 'S20').map((c) => c.grade); return g.includes('원문확인') ? '원문' : g.includes('2차자료') ? '2차' : '추정'; };
const jn = { 됨: '지금 됨', 추가: '기술자 추가', 아직: '아직 못 함' };
const TABLES = {
  axes: { caption: `표 1. 형식 축 목록 v0: 축 ${AXES.length}개, 값 ${vals.length}개. 등급은 그 값의 뜻을 받치는 근거 가운데 가장 높은 것이고, 문턱 숫자에는 걸리지 않는다. 판정의 '지금 됨'은 이미 있는 표지·통행·DCEL face 로, '기술자 추가'는 뒤의 식을 기술자로 더하면 판정된다는 뜻이다. 둘 다 세대와 코어를 가리는 표지가 달려 있다고 치고 매겼다(4절). ● 는 이 보고서의 도판 데이터로 실제 계산해 맞은 값, ○ 는 계산해 보지 않은 값이다. 문턱 숫자는 5 m·15 m 를 빼면 우리 제안이다.`,
    head: ['값', '정의', '판정', '근거·등급'], rows: AXES.flatMap((a, i) => [[`**${'①②③④⑤⑥⑦⑧⑨'[i]} ${a.name}**`, `**${a.what}**`, '', ''], ...a.values.map((v) => [v.v, v.d, `${isTested({ ...v, axis: a.id }) ? '●' : '○'} ${jn[v.j]}: ${v.how}`, `${gradeOf(v.c)} [${v.c}]`])]) },
  house: { caption: '표 2. 같은 48세대의 형식 축 값과 크기(모두 계산값, 벽 중심선 기준). 공용은 기준층에서 세대가 아닌 바닥의 비율, 외벽은 한 세대에 돌아가는 기준층 외벽 길이, 면은 단위 하나가 2 m 이상 바깥에 면한 방향 수(흔한 값)다.',
    head: ['안', '꼴', '들어가는 길', '공용', '외벽 · 면'],
    rows: H.map(({ p, r }) => { const cnt = {}; r.m.faceDirs.forEach((d) => (cnt[d] = (cnt[d] ?? 0) + 1)); const mode = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0]; return [`${p.name} (${p.floors}층 × ${p.blocks}동)`, `${r.v.outline}, 깊이 ${r.m.depth} m(${r.v.body}), 높이 비 ${r.m.hRatio}(${r.v.height})`, `${r.v.access}, 코어 ${r.v.core}, ${r.v.join}`, `${Math.round(r.m.common * 100)}%`, `${r1(r.m.env / r.m.units)} m · ${mode}면`]; }) },
  pairs: { caption: `표 3. 서로 엮인 축 쌍 ${st.묶임 + st['흔한 짝']}개와 까닭. 나머지 ${st.풀림}개 쌍은 풀림으로 두었다(우리 판단).`, head: ['쌍', '사이', '까닭', '근거'],
    rows: ['묶임', '흔한 짝'].flatMap((k) => PAIRS.filter((p) => p[2] === k).map(([a, b, s, w, c]) => [`${AXES.find((x) => x.id === a).name} – ${AXES.find((x) => x.id === b).name}`, s, w, `[${c}]`])) },
  names: { caption: '표 4. 흔히 쓰는 이름이 붙잡는 축. 못박는 축은 그 이름을 쓰면 값이 정해지는 축, 따라오는 축은 흔히 그렇지만 예외가 있는 축이다. 가르기는 우리 해석이고, 근거는 이름의 뜻을 읽은 자리다.', head: ['이름', '못박는 축 (수)', '흔히 따라오는 축', '근거'],
    rows: NAMES.map((x) => { const f = (o) => Object.entries(o).map(([k, v]) => `${AXES.find((a) => a.id === k).name} ${v}`).join(', ') || '없음'; return [x.n, `${f(x.fix)} (${Object.keys(x.fix).length})`, f(x.lean), `[${x.c}]`]; }) },
  office: { caption: '표 5. 코어 자리만 다른 사무실 기준층 넷(계산값). 창에서 7.5 m 안은 사무 공간 가운데 그 거리 안에 드는 비율이다(7.5 m 는 비교용 숫자).', head: ['안', '창에서 가장 먼 자리', '창에서 7.5 m 안', '사무 공간이 쓰는 창벽'], rows: offM.map((m) => [m.name, `${m.far} m`, `${m.near}%`, `${m.win} m`]) },
};

// ---- 4. 글에 넣기 ----
const multi = NAMES.filter((x) => Object.keys(x.fix).length >= 2).length;
const deepest = (i) => offM[i].far;
const g = (k) => A.claims.filter((c) => c.grade === k).length;
const own = A.claims.filter((c) => c.source === 'S20').length;
for (const v of vals) gv[gradeOf(v.c)]++;
const vars = {
  gv1: gv.원문, gv2: gv['2차'], gv3: gv.추정,
  nAxes: AXES.length, nVals: vals.length, nOk: J.됨, nAdd: J.추가, nNot: J.아직, nTested, untested: untested.join(', '), nPairs, nFix: st.묶임, nLean: st['흔한 짝'], nFree: st.풀림,
  nTestedPairs: tested.length, nLoose, tight, hubDeg: deg.access, openDeg: deg.open, nNames: NAMES.length, nMulti: multi, towerAxes: Object.keys(NAMES[1].fix).length,
  nSplit, splitName: N.filter((x) => x.a !== x.b).map((x) => `계단실 ${x.r.m.nMain}`).join(', '), r1: N[0].r.m.boxRatio, r2: N[1].r.m.boxRatio, r3: N[2].r.m.boxRatio, r4: N[3].r.m.boxRatio,
  byB: byB.join(', '), nByB: byB.length, oneHall: oneHall.join('·'), nAcc: accs.length, dMax,
  dStair: by['계단실형'].r.m.depth, dGal: by['편복도'].r.m.depth, dCor: by['중복도'].r.m.depth, dPt: by['홀형'].r.m.depth, hPt: by['홀형'].r.m.hRatio, sCor: by['중복도'].r.m.slender,
  envCor: r1(by['중복도'].r.m.env / 8), envStair: r1(by['계단실형'].r.m.env / 8), comMin: Math.round(Math.min(...H.slice(0, 6).map((x) => x.r.m.common)) * 100), comMax: Math.round(Math.max(...H.map((x) => x.r.m.common)) * 100),
  offC: deepest(0), offS: deepest(1), offE: deepest(2), offX: deepest(3), nChecks: checks.length, nPass: checks.filter((c) => c.pass).length,
  g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'), nClaims: A.claims.length, own,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: TABLES[x.tableFrom] } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
const data = { ...fill(A), figures };
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ thresholds: T, checks, vars, housing: H.map(({ p, r }) => ({ id: p.id, values: r.v, measures: r.m })), office: O.map(({ p, r }, i) => ({ id: p.id, core: r.v.core, ...offM[i] })), naming: N.map((x) => ({ id: x.p.id, ratio: x.r.m.boxRatio, a: x.a, b: x.b, ours: x.ours })), sites: S.map(({ s, r }) => ({ id: s.id, ...r })), sections: C.map(({ s, r }) => ({ id: s.id, ...r })) }, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
for (const c of bad) console.log('실패', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
if (process.argv.includes('--vars')) console.log(JSON.stringify({ vars, deg, offM, house: TABLES.house.rows }, null, 1));
if (bad.length) process.exitCode = 1;
