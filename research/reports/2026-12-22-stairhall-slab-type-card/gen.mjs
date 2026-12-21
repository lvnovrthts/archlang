#!/usr/bin/env node
// #93 첫 유형 카드: 사례 다섯을 다시 그리고 두 번 매기고 문턱 숫자를 시험해 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { read } from '../2026-12-19-form-type-axes/form.mjs';
import { CASES, DROPPED } from './cases.mjs';
import { dims, slabPlan, rateB, T, r1, r2 } from './slab.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });

// ---- 1. 둘째 매김: 사례 순서를 섞어(고정 씨앗) 첫째 매김을 읽지 않고 계산한다 ----
const order = [3, 0, 4, 2, 1];
const B = {};
for (const i of order) { const c = CASES[i]; B[c.id] = rateB(c); }
const FORM = ['outline', 'body', 'height', 'access', 'core', 'join', 'stack'];
const FORM_KO = { outline: '윤곽', body: '몸통 깊이', height: '높이 비', access: '접근', core: '코어', join: '단위 잇기', stack: '단위 쌓기' };
const FN = ['섞임', '운영', '시간대', '설비나눔', '손님접면', '자리', '방구성', '길목', '공용겹'];
const AX = [...FORM, ...FN];
const cell = (c, k) => ({ a: c.A[k] ?? null, b: B[c.id].v[k] ?? null });
const stat = { same: 0, diff: 0, blocked: 0 };
const diffAxes = {};
for (const c of CASES) for (const k of AX) {
  const { a, b } = cell(c, k);
  if (a === null || b === null) stat.blocked++; else if (a === b) stat.same++; else { stat.diff++; (diffAxes[k] ||= []).push(c.id); }
}
const nCells = CASES.length * AX.length;
check('사례 다섯', 5, CASES.length);
check('평면 검사(face 수·넓이·계단실 닿음·외기) 모두 통과', true, CASES.every((c) => Object.values(B[c.id].f.ok).every(Boolean)));

// ---- 2. 문턱 숫자 시험 ----
const N = [1, 2, 3, 4, 5, 6];
const sweep = Object.fromEntries(CASES.map((c) => [c.id, N.map((n) => { const f = read(slabPlan(c, n)); return { n, slender: f.m.slender, hRatio: f.m.hRatio, outline: f.v.outline, height: f.v.height, long: f.m.long, H: f.m.H }; })]));
const proj = Object.fromEntries(CASES.map((c) => {
  const d = dims(c), land = d.lift ? 1.5 : 1.4, mx = d.ds - land;
  return [c.id, [0, mx / 2, mx].map((o) => { const f = read(slabPlan(c, c.est.n, o)); return { out: r2(o), solid: f.m.solid, outline: f.v.outline, depth: f.m.depth, slender: f.m.slender }; })];
}));
const proj1 = Object.fromEntries(CASES.map((c) => {
  const d = dims(c), land = d.lift ? 1.5 : 1.4, mx = d.ds - land;
  return [c.id, [0, mx].map((o) => { const f = read(slabPlan(c, 1, o)); return { solid: f.m.solid, outline: f.v.outline, slender: f.m.slender }; })];
}));
const n1 = CASES.map((c) => sweep[c.id][0]);
const n2min = Math.min(...CASES.map((c) => sweep[c.id][1].slender));
const solidMin = Math.min(...CASES.map((c) => proj[c.id][2].solid)), solidMax = Math.max(...CASES.map((c) => proj[c.id][2].solid));
const ratio = Math.max(...CASES.flatMap((c) => B[c.id].f.m.groups.map((g) => g.ratio)));
const depthR = [Math.min(...CASES.map((c) => B[c.id].f.m.depth)), Math.max(...CASES.map((c) => B[c.id].f.m.depth))];
const hOld = CASES.filter((c) => !c.est.lift).map((c) => sweep[c.id]);
const hCross = CASES.map((c) => ({ id: c.id, last: Math.max(0, ...sweep[c.id].filter((x) => x.hRatio >= T.low).map((x) => x.n)) }));
const h85 = sweep.hall85;
const ends = (() => { const f = B.hall85.f; return r2(f.m.long ? dims(CASES[4]).pitch / f.m.long : 0); })();
check('n ≥ 2 이면 다섯 모두 판', true, CASES.every((c) => sweep[c.id].slice(1).every((x) => x.outline === '판')));
check('계단실을 뒤로 내밀어도 n=3(85㎡ 는 2)에서 다섯 모두 판으로 남는다', true, CASES.every((c) => proj[c.id].every((x) => x.outline === '판')));
check('문 사이 거리 대 폭이 다섯 모두 3 보다 한참 작다', true, ratio < 1.5);
check('양끝 비 = 0.5 (계단실 조각 둘인 판에서 늘 반)', 0.5, ends);
check('계단실만 있는 넷은 둘째 매김의 코어가 없음', 4, CASES.filter((c) => B[c.id].v.core === '없음').length);

const VERDICT = [
  ['길이 대 깊이 2 (판/점)', T.slab, '유지', `계단실 조각 둘 이상이면 다섯 모두 ${r1(n2min)} 이상으로 멀리 판이다. 조각 하나(두 세대 한 동)는 ${n1.map((x) => r2(x.slender)).join('·')} 로 문턱 위아래에 갈린다. 조각 하나짜리 동은 판도 점도 아닌 경계라서 숫자보다 조각 수로 적는 편이 낫다`, 'C16'],
  ['발자국 대 볼록 껍질 0.75 (가지)', T.branch, '고침', `계단실이 뒷면과 나란하면 1.0 이지만, 층계참만 남기고 계단을 뒤로 내밀면 ${r2(solidMin)}~${r2(solidMax)} 로 떨어져 마포는 문턱에 닿는다. 코어를 뺀 세대 발자국으로 재거나 문턱을 0.65 로 내리기를 제안한다`, 'C17'],
  ['외부공간 0.8 (= 0.75 + 0.05, 반쯤 품기)', T.branch + 0.05, '사례로는 알 수 없음', '다섯 모두 대지·배치 자료가 없어 외부공간 축을 매기지 못했다', 'C26'],
  ['높이 비 0.5 (눕힘/중간)', T.low, '고침', `5·6층 넷은 조각 ${hCross.filter((x) => x.id !== 'hall85').map((x) => x.last).join('·')} 개까지 중간, 그 뒤로 눕힘이다. 15층 85㎡ 는 조각 둘 ${r2(h85[1].hRatio)}, 셋 ${r2(h85[2].hRatio)} 이다. 같은 유형 안에서 조각 수만으로 값이 바뀌므로 유형 불변식에는 쓰지 않고 파라미터(층수·조각 수)로 적기를 제안한다`, 'C18'],
  ['높이 비 2 (세움)', T.high, '근거 없음', '다섯 가운데 가장 큰 값도 조각 하나에서 1.7 아래이고, 판에서는 세움이 나오지 않는다. 숫자를 지지하거나 반박할 사례가 이 유형에는 없다', 'C18'],
  ['문 사이 거리 대 폭 3 (코어 직접/복도)', T.corridor, '유지', `다섯 모두 ${r1(ratio)} 이다. 두 세대 문이 층계참을 사이에 두고 마주 보므로 비는 치수와 상관없이 1 근처다. 복도형 사례가 없어 3 이 복도 쪽에서 맞는지는 이 카드로 알 수 없다`, 'C19'],
  ['양끝 0.7 (코어 둘)', T.ends, '근거 없음', `조각 둘인 판에서 두 코어 사이 거리 ÷ 길이는 치수와 무관하게 ${ends} 이라 늘 나눠 놓기로 간다. ADR-0045 가 코어를 자리·수 두 칸으로 나눴으므로 이 숫자는 수 칸(둘)으로 대신하고 지우기를 제안한다`, 'C22'],
  ['얕음 10 m / 깊음 15 m (몸통 깊이, 문헌)', `${T.shallow}·${T.deep}`, '유지(약함)', `다시 그린 몸통 깊이는 ${depthR[0]}~${depthR[1]} m 로 모두 얕음이다. 세대 깊이가 어림이라 원문 확인은 아니지만, 어림을 2 m 늘려도 10 m 를 넘지 않는다`, 'C25'],
  ['몇이/여럿이 6 (#90 공용겹)', 6, '고침', `둘째 매김은 계단실 하나를 ${CASES.map((c) => 2 * dims(c).floors).join('·')} 세대가 함께 쓴다고 세어 다섯 모두 여럿이 한 겹이 됐고, 첫째 매김(층마다 두 세대)과 갈렸다. 나눔 수를 층 단위로 셀지 계단실 전체로 셀지 정하지 않으면 계단실형이 다세대와 같은 값을 받는다`, 'C21'],
];

// ---- 3. 도판 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [a, b], offset, ...(t ? { text: t } : {}) });
const sh = (x, y) => (p) => [r2(p[0] + x), r2(p[1] + y)];
function drawPlan(pl, ox = 0, oy = 0, o = {}) {
  const S = [], m = sh(ox, oy);
  for (const r of pl.rooms) {
    const role = r.use === '세대' ? 'space' : r.use === '홀' ? 'zone' : 'mass';
    S.push(poly(r.poly.map(m), role));
    S.push({ kind: 'polygon', points: r.poly.map(m), role: 'cut' === role ? 'cut' : 'beyond' });
  }
  if (o.labels) {
    for (const r of pl.rooms) {
      const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]);
      const c = r.use === '세대' ? [(Math.min(...xs) + Math.max(...xs)) / 2, Math.min(...ys) + 1.4] : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      const t = r.use === '세대' ? '세대' : r.use === '계단실' ? '계단' : r.use === '승강로' ? '' : '';
      if (t) S.push(text(m(c), t, 's', { anchor: 'middle' }));
    }
  }
  for (const d of pl.doors) S.push({ kind: 'dot', at: m(d.at), role: d.unit ? 'accent' : 'note' });
  return S;
}
function hull(ps) {
  const s = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q) => { const h = []; for (const p of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(s), ...half([...s].reverse())];
}
const short = { mapo: '마포 16평(1964)', hwagok: '화곡 13평(1969)', banpo: '반포 22평 S(1973)', gaepo: '개포 22평 N(1981)', hall85: '85㎡ 홀형 3베이(2000년대)' };

// F1 계단실 조각 하나씩, 같은 축척
const F1 = { id: 'F1', view: 'plan', units: 'm', wide: true, panels: CASES.map((c) => {
  const pl = slabPlan(c, 1), d = dims(c);
  return { title: short[c.id], width: 27, height: 12.5, shapes: [...drawPlan(pl, 1, 2.2, { labels: true }), dim([1, 2.2], [1 + d.pitch, 2.2], -1.2), dim([1 + d.pitch, 2.2], [1 + d.pitch, 2.2 + d.D], 1.2)] };
}), caption: `계단실 조각 하나(계단실 하나에 두 세대)를 같은 축척으로 다시 그렸다. 회색은 계단(85㎡ 는 계단과 승강로), 파란 칸은 층계참, 파란 점은 세대 현관이다. 가로 치수는 조각 폭, 세로 치수는 세대 깊이다. 세대 넓이와 계단실 넓이는 서울기록원 카탈로그와 논문의 원문 수치이고[C3~C6, C8], 세대 깊이·계단실 폭·두 세대가 계단실 앞에서 맞닿는 ㄱ자 꼴은 어림이다[C14, C15]. 원본 도면을 옮기지 않고 수치에서 다시 그렸다.` };

// F2 동 전체(조각 n 개), 같은 축척
const F2 = { id: 'F2', view: 'plan', units: 'm', wide: true, panels: CASES.map((c) => {
  const pl = slabPlan(c), f = B[c.id].f;
  return { title: `${short[c.id]} · 조각 ${c.est.n} · 길이/깊이 ${f.m.slender} · 높이 비 ${f.m.hRatio}`, width: 56, height: 12, shapes: [...drawPlan(pl, 2, 2), dim([2, 2], [2 + f.m.long, 2], -1.2, `${f.m.long} m`), dim([2 + f.m.long, 2], [2 + f.m.long, 2 + f.m.depth], 1.2, `${f.m.depth}`)] };
}), caption: `다섯을 한 동으로 이었다. 옛 넷은 조각 셋, 85㎡ 는 조각 둘이다(조각 수는 어림[C15]). 같은 축척으로 놓으면 공통으로 남는 꼴이 보인다: 두 세대가 층계참을 사이에 두고 마주 보고, 이 조각이 한 줄로 거울 대칭으로 이어지며, 앞면(아래)은 세대가 끊김 없이 덮고 계단은 뒷면에 붙는다. 길이 대 깊이와 높이 비는 #89 form.mjs 로 잰 값이다[C16, C18].` };

// F3 길이/깊이 대 조각 수
const X = (n) => 4 + (n - 1) * 9, Y = (v) => 3 + v * 2.2;
const F3s = [
  { kind: 'polyline', points: [[X(1) - 1, Y(0)], [X(6) + 2, Y(0)]], role: 'note' },
  { kind: 'polyline', points: [[X(1) - 1, Y(0)], [X(1) - 1, Y(11)]], role: 'note' },
  { kind: 'polyline', points: [[X(1) - 1, Y(2)], [X(6) + 2, Y(2)]], role: 'accent' },
  text([X(6) + 2.5, Y(2)], '문턱 2', 's'),
  ...N.map((n) => text([X(n), Y(0) - 1.6], `${n}`, 's', { anchor: 'middle' })),
  text([X(3.5), Y(0) - 3.2], '계단실 조각 수', 's', { anchor: 'middle' }),
  ...[0, 4, 8].map((v) => text([X(1) - 1.6, Y(v)], `${v}`, 's', { anchor: 'end' })),
];
CASES.forEach((c, i) => {
  const pts = sweep[c.id].map((x) => [X(x.n), r2(Y(Math.min(x.slender, 11)))]);
  F3s.push({ kind: 'polyline', points: pts.filter((p, k) => sweep[c.id][k].slender <= 11), role: c.est.lift ? 'cut' : 'beyond' });
  for (const p of pts.slice(0, 2)) F3s.push({ kind: 'dot', at: p, role: 'note' });
});
F3s.push(text([X(4) + 1, Y(10.6)], '85㎡', 's'), text([X(6) + 0.8, Y(10.5)], '옛 넷', 's'));
const F3 = { id: 'F3', view: 'diagram', width: 56, height: 30, shapes: F3s, caption: `조각 수에 따른 길이 대 깊이. 굵은 선이 85㎡, 가는 선이 옛 넷이다. 파란 선이 #89 의 문턱 2 다[C1]. 조각 하나에서는 ${n1.map((x, i) => `${short[CASES[i].id].split('(')[0]} ${r2(x.slender)}`).join(', ')} 로 문턱 위아래에 흩어지고, 조각 둘부터는 모두 ${r1(n2min)} 이상이다[C16]. 문턱 2 는 '조각 하나냐 둘 이상이냐'를 가르는 숫자로 작동한다.` };

// F4 계단실 내밂과 발자국 비
const cb = CASES.find((c) => c.id === 'mapo');
const F4 = { id: 'F4', view: 'plan', units: 'm', flow: true, panels: proj.mapo.map((p, i) => {
  const pl = slabPlan(cb, cb.est.n, p.out);
  const pts = pl.rooms.flatMap((r) => r.poly);
  return { title: ['계단 나란함', '계단 반쯤 내밂', '층계참만 남기고 내밂'][i] + ` · ${p.solid}`, width: 45, height: 15.5, shapes: [poly(hull(pts).map(sh(1.5, 1.5)), 'ghost'), ...drawPlan(pl, 1.5, 1.5)] };
}), caption: `마포 16평을 조각 셋으로 이은 같은 동에서 계단만 뒤로 내밀었다. 옅은 선은 볼록 껍질이고 제목의 숫자가 발자국 ÷ 볼록 껍질이다. 계단이 나란하면 1.0, 반쯤 내밀면 ${proj.mapo[1].solid}, 층계참만 남기고 내밀면 ${proj.mapo[2].solid} 로 #89 의 가지 문턱 0.75 에 닿는다[C17]. 다섯 사례 모두에서 같은 내밂이 ${r2(solidMin)}~${r2(solidMax)} 를 만든다. 계단 내밂의 실제 길이는 원문에서 읽지 못했다(어림).` };

// F5 높이 비 대 조각 수
const Y5 = (v) => 3 + v * 14;
const F5s = [
  { kind: 'polyline', points: [[X(1) - 1, Y5(0)], [X(6) + 2, Y5(0)]], role: 'note' },
  { kind: 'polyline', points: [[X(1) - 1, Y5(0)], [X(1) - 1, Y5(1.75)]], role: 'note' },
  { kind: 'polyline', points: [[X(1) - 1, Y5(0.5)], [X(6) + 2, Y5(0.5)]], role: 'accent' },
  text([X(6) + 2.5, Y5(0.5)], '문턱 0.5', 's'),
  ...N.map((n) => text([X(n), Y5(0) - 1.6], `${n}`, 's', { anchor: 'middle' })),
  text([X(3.5), Y5(0) - 3.2], '계단실 조각 수', 's', { anchor: 'middle' }),
  ...[0, 0.5, 1, 1.5].map((v) => text([X(1) - 1.6, Y5(v)], `${v}`, 's', { anchor: 'end' })),
];
CASES.forEach((c) => F5s.push({ kind: 'polyline', points: sweep[c.id].map((x) => [X(x.n), r2(Y5(x.hRatio))]), role: c.est.lift ? 'cut' : 'beyond' }));
F5s.push(text([X(2) + 0.8, Y5(h85[1].hRatio) + 1], '85㎡ 15층', 's'), text([X(1) + 0.8, Y5(sweep.banpo[0].hRatio) - 1.2], '옛 넷 5·6층', 's'));
const F5 = { id: 'F5', view: 'diagram', width: 56, height: 30, shapes: F5s, caption: `조각 수에 따른 높이 비(높이 ÷ 긴 변). 파란 선이 #89 의 눕힘/중간 문턱 0.5 다[C1]. 같은 층수의 같은 유형이 조각 수만 바꿔도 문턱을 건넌다: 5·6층 넷은 조각 하나·둘에서 중간, 셋부터 눕힘이고, 15층 85㎡ 는 조각 셋에서 ${r2(h85[2].hRatio)} 로 걸친다[C18]. 높이 2(세움)는 그림 밖이다. 층고는 어림이다[C15].` };

// F6 유형 불변식: 조각 → 잇기 → 쌓기
const c3 = CASES.find((c) => c.id === 'banpo'), d3 = dims(c3);
const F6 = { id: 'F6', view: 'plan', units: 'm', flow: true, panels: [
  { title: '1 조각 만들기', width: 20, height: 12, shapes: [...drawPlan(slabPlan(c3, 1), 1.5, 2, { labels: true }), dim([1.5, 2], [1.5 + d3.pitch, 2], -1.2, 'p')] },
  { title: '2 거울로 n 번 잇기', width: 54, height: 12, shapes: [...drawPlan(slabPlan(c3, 3), 1.5, 2), ...[1, 2].map((k) => ({ kind: 'polyline', points: [[1.5 + k * d3.pitch, 0.6], [1.5 + k * d3.pitch, 11.4]], role: 'axis' })), dim([1.5, 2], [1.5 + 3 * d3.pitch, 2], -1.2, 'n × p')] },
  { title: '3 층마다 같게 쌓기', width: 60, height: 16, shapes: [...[0, 1, 2, 3, 4].map((k) => poly([[1.5, 1.5 + k * 2.6], [1.5 + 3 * d3.pitch, 1.5 + k * 2.6], [1.5 + 3 * d3.pitch, 1.5 + (k + 1) * 2.6], [1.5, 1.5 + (k + 1) * 2.6]], k === 0 ? 'mass' : 'beyond')), ...[0, 1, 2].map((k) => poly(rect2(1.5 + k * d3.pitch + d3.W, 1.5, 1.5 + k * d3.pitch + d3.W + d3.s, 1.5 + 5 * 2.6), 'zone')), dim([1.5 + 3 * d3.pitch, 1.5], [1.5 + 3 * d3.pitch, 1.5 + 13], 1.5, 'H')] },
], caption: `유형 카드의 생성 액션 초안. (1) 계단실 하나에 두 세대를 마주 붙인 조각을 만들고 (2) 조각을 거울 대칭으로 n 번 한 줄로 이으며 (3) 층마다 같은 평면을 쌓는다(정면, 파란 띠가 계단실, H = 층수 × 층고, p = 조각 폭). 다섯 사례에서 공통으로 남은 것은 이 세 단계와 '층마다 계단실 하나에 두 세대'뿐이고, 조각 폭·n·층수는 파라미터다. 반포 22평 S 의 어림 치수로 그렸다[C3~C8, C24].` };
function rect2(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

// ---- 4. 표 ----
const rateTable = {
  caption: `사례 × 축 두 번 매김. 칸마다 "첫째 / 둘째". 갈린 칸은 ⚑, 한쪽이라도 값이 없으면 — (막힘). 형식 축 7 은 #89, 기능 축 9 는 #90 이다. 외부공간·단면 축은 배치·단면 자료가 없어 뺐다[C26].`,
  head: ['축', ...CASES.map((c) => short[c.id].split('(')[0])],
  rows: AX.map((k) => [FORM_KO[k] ?? k, ...CASES.map((c) => { const { a, b } = cell(c, k); if (a === null || b === null) return `— (${a ?? '없음'} / ${b ?? '없음'})`; return a === b ? a : `⚑ ${a} / ${b}`; })]),
};
const caseTable = {
  caption: '사례 다섯. 원문에서 읽은 칸과 어림한 칸을 나눴다. 어림 칸은 모두 추정이다.',
  head: ['사례', '위치·연도', '원문에서 읽음', '어림함'],
  rows: CASES.map((c) => { const d = dims(c); return [c.name, `${c.where}, ${c.year}`, `전용 ${c.src.area}㎡${c.src.stairShare ? `, 계단실 몫 ${c.src.stairShare}㎡` : ''}${c.src.floors ? `, ${c.src.floors}층` : ''}${c.src.rooms3 ? `, 실 폭 ${c.src.rooms3.join('·')} m` : ''} (${c.src.locator}) [${c.src.claim}]`, `세대 깊이 ${d.D} m, 계단실 폭 ${d.s} m → 깊이 ${r1(d.ds)} m, 세대 폭 ${r1(d.W)}~${r1(d.W + d.s / 2)} m, 조각 ${c.est.n}${c.est.floors ? `, ${c.est.floors}층` : ''}, 층고 ${d.fh} m [C14, C15]`]; }),
};
const verdictTable = { caption: '문턱 숫자 판정. 유지 = 다섯 사례에서 판정이 숫자에 기대지 않고 멀리 떨어진다, 고침 = 어림의 작은 변화나 조각 수만으로 판정이 바뀐다, 근거 없음 = 이 유형의 사례가 숫자 근처에 오지 않는다.', head: ['숫자', '값', '판정', '까닭', '근거'], rows: VERDICT.map((v) => [v[0], String(v[1]), v[2], v[3], `[${v[4]}]`]) };

// ---- 5. 본문 ----
const nDiffAx = Object.keys(diffAxes).length;
const data = {
  id: 'R-2026-12-22-stairhall-slab-type-card',
  title: '첫 유형 카드: 계단실형 판 공동주택, 지어진 평면 다섯으로 축 값과 문턱 숫자 시험',
  date: '2026-12-22', dept: 'research', issue: 93,
  summary: [
    `서울기록원 카탈로그의 옛 주공·시영 계단실형 네 평면(1964~81)과 2000년대 85㎡ 홀형 3베이 평균 하나, 모두 다섯을 원문 넓이 + 어림 치수로 다시 그렸다.`,
    `두 번 매긴 ${nCells}칸 중 같음 ${stat.same}, 갈림 ${stat.diff}, 막힘 ${stat.blocked}. 갈린 축은 코어(계단만 있는 코어에 값이 없음)와 공용겹(층 단위냐 계단실 전체냐).`,
    `문턱 판정: 길이 대 깊이 2·문 사이 3 유지, 0.75·높이 0.5·공용 6 고침, 높이 2·양끝 0.7 근거 없음, 0.8 알 수 없음.`,
    `유형 카드 TY-02a-계단실형판 초안: 불변식 = 층마다 계단실 하나에 두 세대 + 조각을 거울로 한 줄 잇기. 치수 칸은 대부분 추정이다.`,
    `결정 요청 하나: 계단만 있는 코어에 자리 값을 주자(코어 축 v0.2).`,
  ],
  abstract: `계단실형 판 공동주택의 첫 유형 카드를 쓰기 위해 지어진 평면 다섯을 #89 형식 축과 #90 기능 축으로 두 번 매기고, #89 의 문턱 숫자를 시험했다. 치수가 텍스트로 적힌 공개 평면은 구하지 못했고, 대신 서울기록원 카탈로그가 실은 옛 평면 넷(마포 16평, 화곡 13평, 반포 22평 S, 개포 22평 N)의 전용·계단실 넓이와 층수, 그리고 2000~2007년 85㎡ 평면 229개의 실 치수 평균을 원문으로 읽었다. 세대 깊이와 계단실 폭, 조각 수는 어림해 같은 축척의 폴리곤으로 다시 그렸다. 두 번 매긴 ${nCells}칸 가운데 ${stat.same}칸이 같았고, 갈린 ${stat.diff}칸은 모두 두 축에 몰렸다. 승강기 없는 계단실은 #89 코어 판정에서 코어가 아니어서 값이 '없음'이 되고, 공용겹은 한 계단실을 함께 쓰는 세대를 층 단위로 세느냐 동 전체로 세느냐에 따라 갈린다. 문턱 숫자 가운데 길이 대 깊이 2 와 문 사이 대 폭 3 은 버텼고, 발자국 대 볼록 껍질 0.75 와 높이 비 0.5 는 계단 내밂이나 조각 수 같은 작은 변화에 흔들렸으며, 높이 비 2 와 양끝 0.7 은 이 유형으로는 근거를 줄 수 없었다. 다섯에서 공통으로 남는 것은 '층마다 계단실 하나에 두 세대'와 '조각을 거울로 한 줄 잇기'이고, 이 둘로 유형 카드의 불변식과 생성 액션은 채울 수 있지만 치수 범위는 대부분 추정으로 남는다.`,
  questions: [
    '지어진 계단실형 판 공동주택 다섯을 형식 축과 기능 축으로 매기면 어느 문턱 숫자가 버티고 어느 것이 흔들리나. 값이 없어 막히는 축이 있나.',
    '다섯에서 공통으로 남는 축 값·관계·치수 범위만으로 유형 카드 한 장(불변식, 프로그램, 파라미터 범위)을 채울 수 있나.',
  ],
  method: `웹 검색으로 공개 평면 자료를 찾고 쪽을 도구(WebFetch)로 열어 읽었다. 도구가 수치와 위치(쪽, 표 번호)를 함께 돌려준 것만 원문확인으로 매겼고, 사람이 원문 쪽을 눈으로 대조하지는 않았다. 평면 이미지의 치수는 읽지 못했으므로 세대 깊이·계단실 폭·조각 수·층고는 모두 어림(추정)이다. 세대 폭은 원문 전용면적이 맞도록 어림 깊이로 나눠 풀었고, 계단실 깊이는 원문 계단실 넓이(세대 몫 × 2)를 어림 폭 2.4 m 로 나눴다. 다시 그린 평면은 slab.mjs 가 만들고, 첫째 매김은 계산 전에 출처 수치와 글만 보고 cases.mjs 에 손으로 적었다. 둘째 매김은 이 보고서를 쓰는 에이전트가 하위 에이전트를 띄울 수 없어, 사례 순서를 섞고(4·1·5·3·2) 첫째 매김 칸을 읽지 않는 코드로 #89 form.mjs 의 read() 와 #90 axes.mjs 의 evaluate() 를 걸어 얻었다. 두 매김은 같은 사람이 그린 같은 폴리곤에 기대므로 서로 독립된 판정이 아니다. 문턱 시험은 조각 수 1~6, 계단 내밂 세 단계로 같은 계산을 다시 돌렸다. gen.mjs 의 검사 ${checks.length}개가 결과를 대조한다.`,
  sources: [
    { id: 'S1', title: '서울기록원, 「서울기록원 카탈로그북 부록 Vol.4: 주택」(2023.10)', url: 'https://archives.seoul.go.kr/upload/contents/2023/1128/173048109.pdf', kind: '도면' },
    { id: 'S2', title: '「아파트 평면의 실 크기와 치수 특성에 관한 연구 — 2000~2007년 건설된 아파트를 대상으로」, 대한건축학회 학술발표대회 논문집(2008)', url: 'https://koreascience.or.kr/article/CFKO200803657006373.pdf', kind: '논문' },
    { id: 'S3', title: '김홍배, 「1978-80년대 국민임대주택의 평면유형에 관한 연구 — 계단진입방식에 따른 R.C구조 평면을 중심으로」, 한국농촌건축학회논문집 17(4), 2015', url: 'https://koreascience.kr/article/JAKO201501255363462.pdf', kind: '논문' },
    { id: 'S4', title: '국가기록원, 주거 문화 이야기(마포아파트)', url: 'https://theme.archives.go.kr/next/education2010/house03.do', kind: '해설' },
    { id: 'S5', title: 'The Korea Times, "Century-51: Mapo apartment complex" (2010.12.26)', url: 'https://www.koreatimes.co.kr/southkorea/20101226/century-51-mapo-apartment-complex-change-in-dwelling-style', kind: '해설' },
    { id: 'S6', title: '보고서 R-2026-12-19-form-type-axes (#89) 와 form.mjs', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-19-form-type-axes/form.mjs', kind: '원전' },
    { id: 'S7', title: '보고서 R-2026-12-19-function-type-axes (#90) 와 axes.mjs', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-19-function-type-axes/axes.mjs', kind: '원전' },
    { id: 'S8', title: 'ADR-0045 코어 축은 자리와 수 두 칸 (docs/adr/ADR-0045-core-place-and-count.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0045-core-place-and-count.md', kind: '원전' },
    { id: 'S9', title: '이 보고서의 계산 (cases.mjs, slab.mjs, gen.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-22-stairhall-slab-type-card/results.json', kind: '원전' },
  ],
  claims: [
    { id: 'C1', claim: '#89 의 문턱 숫자 가운데 5 m·15 m 를 뺀 것(길이 대 깊이 2, 발자국 대 볼록 껍질 0.75·0.8, 높이 비 0.5·2, 문 사이 거리 대 폭 3, 양끝 0.7)은 도판 평면이 갈리도록 고른 제안이다.', source: 'S6', locator: '주장표 C34, form.mjs 의 T', quote: '', grade: '원문확인', verifier: 'research #93' },
    { id: 'C2', claim: '#90 의 공용겹 축은 한 단위 몫까지 가는 길에 놓인 나눔 수가 6 이하면 "몇이 한 겹", 넘으면 "여럿이 한 겹"이고, 6 은 뉴먼의 걸어 올라가는 집 예(3~6가구)에서 온 시험값이다.', source: 'S7', locator: 'axes.mjs FEW, 공용겹', quote: '', grade: '원문확인', verifier: 'research #93' },
    { id: 'C3', claim: '1964년 마포아파트 16평형(6층)은 전용 47.27㎡, 계단실 6.73㎡, 발코니 9.12㎡, 총 63.12㎡ 로 적혀 있다.', source: 'S1', locator: '24–25쪽 평면 표', quote: '1964년 마포아파트 16평형 평면도', grade: '원문확인', verifier: '도구 추출(WebFetch), 사람 대조 없음' },
    { id: 'C4', claim: '1969년 화곡동 아파트 13평형(5층)은 전용 37.68㎡, 계단실 4.92㎡ 로 적혀 있고, 발코니 칸 42.60㎡ 는 총면적과 맞지 않아 오기로 보인다.', source: 'S1', locator: '26–27쪽 평면 표', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch), 사람 대조 없음' },
    { id: 'C5', claim: '1973년 반포 1단지 22평 S형(5층)은 전용 66.03㎡, 계단실 5.59㎡, 발코니 5.18㎡, 총 76.80㎡ 로 적혀 있다.', source: 'S1', locator: '28–29쪽 평면 표', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch), 사람 대조 없음' },
    { id: 'C6', claim: '1981년 개포 2단지 22평 N형(5층)은 전용 65.34, 공용 6.42, 계 71.76, 발코니 11.73 의 요약 행만 있고 계단실 행과 단위 표기가 없다.', source: 'S1', locator: '잠실 1단지 표 다음 표(쪽 표기 없음, 34쪽 부근)', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch), 사람 대조 없음' },
    { id: 'C7', claim: '같은 카탈로그의 잠실 1단지 15평 N형은 실 면적 합이 82.69㎡(25.02평)로 평형 이름과 맞지 않고, 둔촌·도곡 25평 T형은 표를 읽지 못했으며, 마포 10평형(B)은 복도 면적이 있는 복도형이다.', source: 'S1', locator: '24–25쪽, 30–33쪽 평면 표', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch), 사람 대조 없음' },
    { id: 'C8', claim: '2000~2007년 수도권 아파트 312 평면 가운데 85㎡ 는 229개이고 그 가운데 홀형 3베이가 123개이며, 강남권 85㎡ 의 실 전면폭 평균은 거실 4.52 m, 안방 4.15 m, 방1 3.19 m 다.', source: 'S2', locator: '표 1(85㎡ A그룹), 표 3(동 형식·베이 수)', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch), 사람 대조 없음' },
    { id: 'C9', claim: '이 논문은 동 형식을 홀형·편복도형·타워형으로 나누고 계단실형이라는 말을 쓰지 않는다.', source: 'S2', locator: '표 3', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch)' },
    { id: 'C10', claim: '김홍배(2015)는 1978~80년대 대한주택공사 국민임대 평면을 계단 진입 방식으로 나눠 유형 코드(예 13RC-10)로 정리했고, 전용면적은 28.60~82.17㎡ 이며 단지명·치수는 적지 않았다.', source: 'S3', locator: 'Table 4, Table 5', quote: '', grade: '원문확인', verifier: '도구 추출(WebFetch)' },
    { id: 'C11', claim: '마포아파트는 1962년 준공, 6층, Y자형 6동과 ㅡ자형 4동, 642가구다.', source: 'S4', locator: '마포아파트 단락', quote: 'Y자형 6동, ㅡ자형 4동', grade: '원문확인', verifier: '도구 추출(WebFetch)' },
    { id: 'C12', claim: '마포아파트는 10층으로 계획됐으나 승강기가 필요해 6층으로 줄였다.', source: 'S5', locator: '본문 셋째 단락 부근', quote: 'the architects wanted to create 10-story structures', grade: '원문확인', verifier: '도구 추출(WebFetch)' },
    { id: 'C13', claim: 'ADR-0045 는 코어 축을 자리(없음·가운데·가장자리·바깥)와 수(하나·양끝·나눠 놓기) 두 칸으로 나눴다.', source: 'S8', locator: '결정 1', quote: '', grade: '원문확인', verifier: 'research #93' },
    { id: 'C14', claim: '세대 깊이는 옛 넷 7.2~8.4 m, 85㎡ 7.6 m 로 어림했다. 원문 평면 이미지의 치수를 읽지 못했다.', source: 'S9', locator: 'cases.mjs est.D', quote: '', grade: '추정', verifier: '' },
    { id: 'C15', claim: '계단실 폭 2.4 m(85㎡ 는 계단 2.6 + 승강로 2.0), 층고 2.6 m(85㎡ 2.8 m), 조각 수 3(85㎡ 2), 85㎡ 층수 15 는 어림이다.', source: 'S9', locator: 'cases.mjs est', quote: '', grade: '추정', verifier: '' },
    { id: 'C16', claim: `다시 그린 다섯에서 길이 대 깊이는 조각 하나일 때 ${n1.map((x) => r2(x.slender)).join('·')} 로 2 의 위아래에 갈리고, 조각 둘부터는 모두 ${r1(n2min)} 이상이다.`, source: 'S9', locator: 'results.json sweep', quote: '', grade: '추정', verifier: '' },
    { id: 'C17', claim: `층계참만 남기고 계단을 뒤로 내밀면 발자국 ÷ 볼록 껍질이 1.0 에서 ${r2(solidMin)}~${r2(solidMax)} 로 떨어지고, 마포는 0.75 에 닿는다. 그래도 n=3 에서 다섯 모두 판으로 남는다.`, source: 'S9', locator: 'results.json proj', quote: '', grade: '추정', verifier: '' },
    { id: 'C18', claim: `높이 비는 5·6층 넷이 조각 하나·둘에서 0.5 이상, 셋부터 0.5 아래이고, 15층 85㎡ 는 조각 둘 ${r2(h85[1].hRatio)}, 셋 ${r2(h85[2].hRatio)} 이다. 다섯 어디서도 2 에 닿지 않는다.`, source: 'S9', locator: 'results.json sweep', quote: '', grade: '추정', verifier: '' },
    { id: 'C19', claim: `다섯 모두 두 세대 문이 층계참 양옆에서 마주 보아 문 사이 거리 대 폭이 ${r1(ratio)} 이고, 접근 값은 두 매김 모두 코어 직접이다.`, source: 'S9', locator: 'results.json B.*.groups', quote: '', grade: '추정', verifier: '' },
    { id: 'C20', claim: '#89 form.mjs 는 승강로가 있는 코어 묶음만 주 코어로 세므로, 계단만 있는 옛 넷은 둘째 매김의 코어가 "없음"이 되어 첫째 매김의 "가장자리"와 갈린다.', source: 'S6', locator: 'form.mjs 의 main, core', quote: '', grade: '원문확인', verifier: 'research #93 계산' },
    { id: 'C21', claim: `#90 evaluate() 로 매기면 한 계단실을 ${CASES.map((c) => 2 * dims(c).floors).join('·')} 세대가 함께 써 다섯 모두 "여럿이 한 겹"이 되고, 층마다 두 세대로 본 첫째 매김 "몇이 한 겹"과 갈린다.`, source: 'S7', locator: 'results.json B.*.v.공용겹', quote: '', grade: '원문확인', verifier: 'research #93 계산' },
    { id: 'C22', claim: '계단실 조각 둘을 이은 판에서 두 코어 중심 사이 거리 ÷ 긴 변은 조각 폭과 상관없이 0.5 다(중심이 한 조각 폭 떨어지고 긴 변이 두 조각 폭).', source: 'S9', locator: 'gen.mjs 검사 "양끝 비"', quote: '', grade: '원문확인', verifier: 'research #93 계산' },
    { id: 'C23', claim: `두 번 매긴 ${nCells}칸 가운데 같음 ${stat.same}, 갈림 ${stat.diff}, 막힘(한쪽이 값 없음) ${stat.blocked} 이고, 갈린 축은 ${Object.keys(diffAxes).join('·')} ${nDiffAx}개다.`, source: 'S9', locator: 'results.json rating', quote: '', grade: '원문확인', verifier: 'research #93 계산' },
    { id: 'C24', claim: '홀형(2000년대)을 승강기가 더해진 계단실형으로 읽고 옛 계단실형과 한 유형에 넣은 것은 우리 해석이다.', source: 'S9', locator: '', quote: '', grade: '추정', verifier: '' },
    { id: 'C25', claim: `다시 그린 몸통 깊이는 ${depthR[0]}~${depthR[1]} m 로 다섯 모두 10 m 이하(얕음)다.`, source: 'S9', locator: 'results.json B.*.m.depth', quote: '', grade: '추정', verifier: '' },
    { id: 'C26', claim: '다섯 모두 배치도·단면 자료를 얻지 못해 외부공간 축과 단면 축은 매기지 않았다.', source: 'S9', locator: '부록 B 한계, cases.mjs', quote: '', grade: '원문확인', verifier: 'research #93' },
  ],
  sections: [
    { title: '어떤 다섯을 골랐나', body: [
      `치수가 적힌 공개 평면은 이번에 구하지 못했다. LH 분양 팸플릿과 입주자 모집 공고 PDF 는 서버가 열어 주지 않았고, 논문 넷은 단지 이름이나 동 치수 없이 유형 코드와 평균만 실었다[C8, C10]. 그래서 넓이가 원문으로 적힌 평면을 고르고 치수는 어림하는 쪽을 택했다.`,
      `**계단실형**, 곧 층마다 계단실 하나에 두 세대가 붙는 접근 방식의 옛 평면 넷은 서울기록원 카탈로그에서 읽었다. 마포 16평, 화곡 13평, 반포 22평 S, 개포 22평 N 이고 모두 5·6층이다[C3~C6]. 같은 카탈로그의 잠실 15평 N형은 넓이 합이 평형 이름과 맞지 않아 뺐다[C7]. 마포아파트는 10층으로 계획했다가 승강기 때문에 6층으로 줄였다는 기록이 있어[C11, C12], 옛 계단실형이 왜 5·6층에 머물렀는지 보여 준다.`,
      `다섯째는 한 동이 아니다. 2000~2007년 수도권 85㎡ 평면 229개 가운데 홀형 3베이 123개의 실 치수 평균이다[C8]. 이 논문은 계단실형이라는 말 대신 홀형을 쓰는데[C9], 우리 해석으로는 홀형이 계단실형에 승강기를 더한 것이다[C24]. 이 해석이 틀리면 사례는 넷이다.`,
      { table: caseTable },
      `다섯을 같은 축척의 폴리곤으로 다시 그렸다[F1]. 세대 넓이와 계단실 넓이는 원문이고, 세대 깊이·계단실 폭·두 세대가 계단실 앞에서 맞닿는 ㄱ자 꼴은 어림이다[C14, C15].`,
      { figure: 'F1' },
    ] },
    { title: '두 번 매기기: 갈린 칸은 두 축에 몰린다', body: [
      `두 번 매긴 ${nCells}칸 가운데 ${stat.same}칸이 같고 ${stat.diff}칸이 갈렸으며 ${stat.blocked}칸은 한쪽이 값을 내지 못했다[C23]. 첫째 매김은 계산 전에 출처 수치만 보고 손으로 적었고, 둘째 매김은 순서를 섞어 #89·#90 의 판정 코드에 걸었다. 같은 폴리곤에 기대므로 독립된 판정은 아니다.`,
      { table: rateTable },
      `**코어 축이 막힌다.** 승강기 없는 계단실은 #89 판정에서 주 코어가 아니라서 둘째 매김이 '없음'을 냈고, 사람은 '가장자리'로 읽었다[C20]. 우리 말로 바꾸면 '계단만 있는 코어'의 자리를 적을 값이 지금 축에 없다. ADR-0045 가 코어를 자리와 수로 나눴지만[C13], 무엇을 코어로 세는지는 정하지 않았다. 85㎡ 는 승강로가 있어 자리 대신 수(둘 → 나눠 놓기)로 갈렸다.`,
      `**공용겹이 갈린다.** 계단실 하나를 층마다 두 세대가 쓰지만 동 전체로는 10~30세대가 쓴다. 둘째 매김은 동 전체를 세어 '여럿이 한 겹'을 냈고 첫째 매김은 층 단위로 '몇이 한 겹'을 적었다[C2, C21]. 나눔 수를 어느 단위로 세는지가 정해지지 않은 것이 원인이다.`,
      `운영·시간대는 원문에 운영 주체와 시간 자료가 없어 계산이 값을 내지 못했고, 방구성·길목은 세대 안 실 목록이 없어 두 매김 모두 비었다. 외부공간·단면 축은 배치도와 단면을 얻지 못해 아예 매기지 않았다[C26].`,
    ] },
    { title: '문턱 숫자: 둘은 버티고, 셋은 흔들리고, 둘은 근거가 없다', body: [
      `다섯을 한 동으로 이어 보면 공통 꼴이 선명하다[F2]. 다시 그린 평면에서 #89 의 숫자를 하나씩 대 보았다[C1]. 조각 수와 계단 내밂은 원문이 말하지 않으므로 그 값을 바꿔 가며 판정이 버티는지 보았다.`,
      { figure: 'F2' },
      `**길이 대 깊이 2 는 버틴다.** 조각 둘부터는 다섯 모두 3 을 훌쩍 넘어 판이다[C16, F3]. 흔들리는 것은 조각 하나짜리 동뿐인데, 그것은 문턱의 잘못이 아니라 '두 세대 한 동'이 판과 점의 경계에 있다는 뜻이다.`,
      { figure: 'F3' },
      `**발자국 대 볼록 껍질 0.75 는 흔들린다.** 계단을 뒷면 밖으로 내밀기만 해도 값이 1.0 에서 0.75 근처까지 내려간다[C17, F4]. 판의 윤곽은 그대로인데 계단 혹 때문에 '가지'에 가까워지는 것이다. 우리 제안은 코어를 뺀 세대 발자국으로 재는 것이다.`,
      { figure: 'F4' },
      `**높이 비 0.5 는 같은 유형 안에서 오간다.** 5층 판이 조각 셋이면 눕힘, 둘이면 중간이 된다[C18, F5]. 높이 비는 유형의 불변식이 아니라 층수와 조각 수에서 나오는 파생값으로 두는 편이 맞다. 높이 비 2 는 이 유형에서 닿지 않아 근거를 줄 수 없다.`,
      { figure: 'F5' },
      `**문 사이 거리 대 폭 3 은 버티지만 한쪽만 보았다.** 다섯 모두 1 근처라서 코어 직접이 확실하다[C19]. 복도형 사례가 없으니 3 이 복도 쪽 경계로 맞는지는 이 카드로 알 수 없다. **양끝 0.7** 은 계단실형 판에서 늘 0.5 가 나와 쓸모가 없다[C22]. ADR-0045 의 수 칸이 이 일을 대신한다.`,
      { table: verdictTable },
    ] },
    { title: '유형 카드 한 장을 채울 수 있나', body: [
      `불변식과 생성 액션은 채울 수 있다. 다섯에서 공통으로 남는 것은 셋이다: 층마다 계단실 하나에 두 세대가 문을 마주 대고, 이 조각이 거울 대칭으로 한 줄 이어지며, 층마다 같은 평면이 쌓인다[F6]. 축 값으로는 윤곽 판, 접근 코어 직접, 단위 잇기 한 줄, 단위 쌓기 단층, 섞임 한 기능, 설비나눔 자족이 두 매김 모두 같았다[C23].`,
      { figure: 'F6' },
      `프로그램은 반쯤만 채운다. 세대 전용면적 범위(37.7~84.9㎡)와 계단실 몫(4.9~6.7㎡)은 원문이지만[C3~C8], 세대 안 실 구성은 다섯 가운데 85㎡ 의 실 폭 셋만 원문이다. 방구성·길목 축이 비는 까닭이다.`,
      `파라미터 범위는 대부분 추정이다. 세대 깊이, 조각 폭, 조각 수, 층고는 어림에서 나왔으므로[C14, C15] 카드 7절에서 숫자마다 등급을 달고, 원문 칸(넓이·층수)과 어림 칸을 나눠 적었다. 그래서 이 카드의 준비도는 1(카드 작성)이고, 2(사례 분석 5개 이상)로 올리려면 치수를 원문에서 읽은 사례가 필요하다.`,
    ] },
  ],
  conclusion: [
    `코어 축은 계단만 있는 코어를 셀 수 있어야 한다. 그렇지 않으면 승강기 없는 5층 이하 공동주택(옛 주공, 다세대, 연립)이 모두 '코어 없음'이 된다. 이것을 결정 요청으로 올린다.`,
    `문턱 숫자 가운데 유형을 가르는 데 믿을 만한 것은 길이 대 깊이 2 와 문 사이 대 폭 3 이다. 0.75 는 코어를 뺀 발자국으로 재고, 높이 비는 불변식에서 빼고 파라미터로 두며, 양끝 0.7 은 ADR-0045 의 수 칸에 맡기기를 제안한다.`,
    `첫 유형 카드 TY-02a-계단실형판 은 불변식(조각·잇기·쌓기)과 축 값까지는 사례로 받쳐지지만 치수는 대부분 추정이다. 다음 일은 치수가 적힌 원문 평면(공공 설계 공모 도서, 기록화 보고서)으로 7절 숫자를 원문확인으로 바꾸는 것이다.`,
  ],
  limitations: [
    '사례 다섯 가운데 한 동으로 지어진 개별 건물은 넷이다. 다섯째는 85㎡ 홀형 3베이 123 평면의 실 치수 평균이고, 홀형 = 계단실형 + 승강기 는 해석이다(C24). 엄밀하게 세면 사례가 하나 모자란다.',
    '접속 불가: LH 청약센터(apply.lh.or.kr) 입주자 모집 공고 PDF 와 공공분양 팸플릿(files-scs.pstatic.net) 은 서버가 열어 주지 않았다. 우회하지 않았다.',
    '원문확인은 모두 도구(WebFetch)가 돌려준 수치와 쪽 번호이고 사람이 원문 쪽을 눈으로 대조하지 않았다. 개포 2단지 표는 쪽 표기가 없어 순서로 위치를 어림했다. 화곡동 발코니 칸은 원문 오기로 보인다.',
    '세대 깊이·계단실 폭·조각 수·층고·층수(85㎡)·계단 내밂은 모두 어림이라, 문턱 판정은 "어림을 이만큼 바꿔도 버티나"의 형태로만 말할 수 있다. 실제 동의 조각 수와 계단 돌출을 확인하지 못했다.',
    '둘째 매김은 하위 에이전트를 띄울 수 없어 같은 에이전트가 순서를 섞고 코드로 했다. 두 매김이 같은 폴리곤에 기대므로 독립 판정이 아니다.',
    '배치·단면 자료가 없어 외부공간·단면 축과 0.8 문턱은 시험하지 못했다. 법규 검사는 범위 밖이다.',
  ],
  next: [
    '치수가 적힌 원문 평면으로 7절 숫자 원문확인: 공공기관 기록화 보고서(재건축 전 주공 단지)와 설계 공모 공개 도서에서 세대 깊이·조각 수·계단 돌출을 읽는다.',
    '코어로 세는 것(계단만 있는 묶음)과 공용겹을 세는 단위(층·동)를 정한 뒤 다섯을 다시 매긴다.',
  ],
  figures: [F1, F2, F3, F4, F5, F6],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
const results = {
  rating: { order: order.map((i) => CASES[i].id), stat, diffAxes, cells: Object.fromEntries(CASES.map((c) => [c.id, Object.fromEntries(AX.map((k) => [k, cell(c, k)]))])) },
  B: Object.fromEntries(CASES.map((c) => [c.id, { m: B[c.id].f.m, v: B[c.id].v, ok: B[c.id].f.ok, dims: Object.fromEntries(Object.entries(dims(c)).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])) }])),
  sweep, proj, proj1, verdict: VERDICT.map(([num, value, verdict, why, claim]) => ({ num, value, verdict, why, claim })), dropped: DROPPED, checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
for (const c of bad) console.log('실패:', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(JSON.stringify(stat), JSON.stringify(diffAxes));
if (bad.length) process.exit(1);
