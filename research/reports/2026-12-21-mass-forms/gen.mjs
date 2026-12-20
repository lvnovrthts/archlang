#!/usr/bin/env node
// #98 매스 유형 심화: 시험 매스를 재고, 도판과 표를 만들어 article.json 의 {{자리}} 에 넣고 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { visible, keyhole, AXON, TOP, FH, box, prism } from './mass.mjs';
import { MASSES, MIXES, SCOPED, GFA } from './masses.mjs';
import { measure, formsIn, TESTS, T } from './measure.mjs';
import { ELL, SAME, same, vol, block } from './recipes.mjs';
import { TYPES, GROUPS, SENTENCES, FORMS, TOGETHER, BLOCKED, AXES } from './forms.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [], notes = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const r1 = (x) => Math.round(x * 10) / 10;

// ---- 1. 시험 매스 재기 ----
const all = MASSES.map((m) => ({ ...m, r: measure(m.s) })), by = Object.fromEntries(all.map((m) => [m.id, m]));
for (const m of all) check(`${m.id}: 바닥 면적 합 4,320 m² (2% 안)`, true, Math.abs(m.r.m.gfa - GFA) <= 0.02 * GFA);
for (const [n, s] of by.늘이기.alt) check(`${n}: 바닥 면적 합`, GFA, measure(s).m.gfa);
check('유형 이름: 매스, 뜻, 문장이 짝이 맞는다', true, JSON.stringify(MASSES.map((m) => m.id).sort()) === JSON.stringify(TYPES.map((t) => t[0]).sort()) && JSON.stringify(TYPES.map((t) => t[0])) === JSON.stringify(SENTENCES.map((s) => s[0])));
// #89 값으로 적히나: 한 동이고(위에서 본 윤곽이 있고) 단면 축에 값이 있으면 적힘
const st = (m) => (m.r.m.bodies > 1 ? '여러 동'  : m.r.v.section89 === '없음' ? '단면에 값이 없음' : m.r.v.change === '그대로' ? '윤곽으로 적힘' : '윤곽과 단면으로 적힘');
const stat = Object.fromEntries(all.map((m) => [m.id, st(m)])), inS = (k) => all.filter((m) => stat[m.id] === k).map((m) => m.id);
const outside = all.filter((m) => !/적힘/.test(stat[m.id])).map((m) => m.id);
// 값이 같은 묶음: 윤곽·층 사이 변화·배치가 모두 같은 유형끼리
const tup = (m) => `${m.r.v.outline} / ${m.r.v.change} / ${m.r.v.spot}`, G = new Map(); for (const m of all) G.set(tup(m), [...(G.get(tup(m)) ?? []), m.id]);
const shared = [...G].filter(([, v]) => v.length > 1), alone = [...G].filter(([, v]) => v.length === 1);
// 수 넷을 더 잰다: 채움(꽉 참 / 조금 빔 / 많이 빔), 뜰 수(없음 / 하나나 둘 / 셋 이상), 땅에서 갈린 칸, 좁은 틈
const fineOf = (m) => { const q = m.r.m; return [tup(m), q.solid >= 0.95 ? '꽉' : q.solid >= T.branch ? '조금' : '많이', q.holes >= 3 ? '여럿' : q.holes ? '뜰' : '', q.groundParts > 1 ? '갈림' : '', q.gapMin !== null && q.gapMin <= T.gap ? '틈' : ''].join('|'); };
const FG = new Map(); for (const m of all) FG.set(fineOf(m), [...(FG.get(fineOf(m)) ?? []), m.id]);
const fine = [...FG.values()].filter((v) => v.length > 1), still = fine.flat(), helped = shared.flatMap(([, v]) => v).filter((x) => !still.includes(x));
const nShared = shared.reduce((s, [, v]) => s + v.length, 0);
// 형식 검사 열셋이 자기 매스를 알아보나, 다른 매스까지 잡나
const own = { '중정 두르기': '중정 파기' }, selfOk = FORMS.filter((f) => TESTS[f](by[own[f] ?? f].r)), extra = Object.fromEntries(FORMS.map((f) => [f, all.filter((m) => m.id !== (own[f] ?? f) && TESTS[f](m.r)).map((m) => m.id)]));
check('형식 검사 열셋은 자기 시험 매스를 모두 알아본다', FORMS, selfOk);

// ---- 2. 같은 결과, 다른 기록 ----
const nWays = SAME.reduce((s, r) => s + Object.keys(r.ways).length, 0);
for (const r of SAME) { const w = Object.values(r.ways); check(`${r.id}: 기록 ${w.length}가지가 같은 칸을 낸다`, true, w.every((x) => same(x, w[0]))); }
const klass = (ed) => { const w = Object.entries(ELL).map(([k, v]) => [k, v.make(ed)]), out = []; for (const [k, s] of w) { const h = out.find((g) => same(g.s, s)); h ? h.who.push(k) : out.push({ s, who: [k] }); } return out; };
const ed0 = klass({}), ed1 = klass({ e: 2 }), ed2 = klass({ t: 2 });
const split = Object.keys(ELL).filter((a) => Object.keys(ELL).every((b) => a === b || ![ed1, ed2].every((c) => c.some((g) => g.who.includes(a) && g.who.includes(b)))));
check('ㄱ자 네 기록: 편집 전에는 한 모양', 1, ed0.length);

// ---- 3. 겹침 ----
const key = (a, b) => [a, b].sort((x, y) => FORMS.indexOf(x) - FORMS.indexOf(y)).join('|');
const tog = new Map(TOGETHER.map((x) => [key(x[0], x[1]), x])), blk = new Map(BLOCKED.map((x) => [key(x[0], x[1]), x]));
check('겹침 표: 같은 짝이 두 번 나오지 않음', [TOGETHER.length, BLOCKED.length, 0], [tog.size, blk.size, [...tog.keys()].filter((k) => blk.has(k)).length]);
check('겹침 표: 모르는 이름 없음', 0, [...TOGETHER, ...BLOCKED].filter((x) => !FORMS.includes(x[0]) || !FORMS.includes(x[1])).length);
const mix = MIXES.map((m) => { const r = measure(m.s); return { ...m, r, got: formsIn(r) }; });
for (const m of mix) check(`겹친 매스 "${m.id}": 뜻한 형식 = 알아본 형식`, m.want, m.got);
const pairs = (f) => f.flatMap((a, i) => f.slice(i + 1).map((b) => key(a, b)));
const seen = new Map(); for (const m of [...mix.map((x) => [x.id, x.got]), ...all.map((x) => [x.id, formsIn(x.r)])]) for (const k of pairs(m[1])) seen.set(k, [...(seen.get(k) ?? []), m[0]]);
const clash = [...seen].filter(([k]) => blk.has(k)), unlisted = [...seen].filter(([k]) => !blk.has(k) && !tog.has(k));
const nPairs = (FORMS.length * (FORMS.length - 1)) / 2, nTog = tog.size, nBlk = blk.size, nFree = nPairs - nTog - nBlk, togTest = [...tog.keys()].filter((k) => seen.has(k)).length;
for (const x of TOGETHER) if (/C54|C48/.test(x[4])) check(`함께: ${x[0]} + ${x[1]} 근거가 시험이면 시험 매스에 나온다`, true, seen.has(key(x[0], x[1])));
const cause = (k) => BLOCKED.filter((x) => x[2] === k).length;
// 한 건물, 여러 범위: 범위의 바닥 높이를 0 으로 내려 따로 잰다
const down = (s) => { const z = Math.min(...s.map((q) => q.z0)); return s.map((q) => ({ ...q, z0: q.z0 - z, z1: q.z1 - z })); };
const scope = Object.entries(SCOPED).map(([id, s]) => { const r = measure(down(s)); return { id, r, got: formsIn(r) }; });
const whole = measure(Object.values(SCOPED).flat()), wholeGot = formsIn(whole);
check('범위마다 알아본 형식', [['중정 두르기', '매트'], ['비틀기'], ['물러나기']], scope.map((s) => s.got));
const scopePairs = scope.flatMap((a, i) => scope.slice(i + 1).flatMap((b) => a.got.flatMap((x) => b.got.map((y) => key(x, y))))).filter((k) => blk.has(k));

// ---- 4. 도판 도구 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role = 'beyond') => ({ kind: 'polyline', points, role });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points, role, ...o });
const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [+(a + x).toFixed(3), +(b + y).toFixed(3)]) } : {}), ...(o.at ? { at: [+(o.at[0] + x).toFixed(3), +(o.at[1] + y).toFixed(3)] } : {}) }));
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
let holeWarn = 0;
function render(solids, view, { ground = null, fill = null } = {}) {
  const out = [], R = visible(solids, view, { ground });
  for (const r of R) {
    if (r.f.tone === 'ground') continue;
    const up = r.f.n[2] > 0.3, role = fill ?? (r.f.tone === 'zone' ? 'zone' : up ? 'space' : 'mass');
    if (r.holes.length && role !== 'space') holeWarn++;
    if (role === 'space') { out.push(poly(keyhole(r.pts, r.holes), 'space'), line([...r.pts, r.pts[0]]), ...r.holes.map((h) => line([...h, h[0]]))); } else out.push(poly(r.holes.length ? keyhole(r.pts, r.holes) : r.pts, role));
  }
  return out;
}
const bb = (s) => { const p = s.flatMap((o) => o.points ?? [o.at]); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
const axon = (s) => render(s, AXON), flat = (s) => bb(s);
const thin = (s) => { const t = s.filter((q) => Math.abs(q.z1 - q.z0 - FH) < 1e-6 && !q.sep && q.foot.length === 4 && Math.abs(q.foot[0][1] - q.foot[1][1]) > 1e-6); return t.length < 8 ? s : s.filter((q) => !t.includes(q) || (t.length - 1 - t.indexOf(q)) % 4 === 0); }; // 비튼 층은 평면에서 네 층마다 하나만
const plan = (s, blue) => { const S = thin(s.filter((q) => !q.prop)); const R = visible(S, TOP), out = []; for (const r of R) { out.push(poly(keyhole(r.pts, r.holes), 'space')); if (blue) out.push(poly(keyhole(r.pts, r.holes), 'zonefill')); out.push(line([...r.pts, r.pts[0]]), ...r.holes.map((h) => line([...h, h[0]]))); } return out; };
const figures = [];
const fig = (id, view, width, height, shapes, caption, o = {}) => figures.push({ id, view, units: 'm', width, height, shapes: shapes.map(norm), caption, ...o });
const norm = (s) => (s.role === 'zonefill' ? { ...s, role: 'zone' } : s);
// 한 유형 = 한 칸: 위에 아이소, 아래에 위에서 본 평면
const PW = 78;
function cells(list, floor = 0) {
  const d = list.map(([t, s, blue]) => { const a = axon(s), p = plan(s, blue); return { t, a, p, A: bb(a), P: bb(p) }; });
  const ph = Math.max(...d.map((x) => x.P[3] - x.P[1])), ah = Math.max(floor, ...d.map((x) => x.A[3] - x.A[1]));
  return d.map((x) => { const cx = (b) => PW / 2 - (b[0] + b[2]) / 2; const lo = 8, H = lo + ph + 10 + ah + 1; return { title: x.t, width: PW, height: +H.toFixed(2), shapes: [...mv(x.p, cx(x.P), lo + (ph - (x.P[3] - x.P[1])) / 2 - x.P[1]), ...mv(x.a, cx(x.A), lo + ph + 10 - x.A[1])].map(norm) }; });
}
const blueOf = (id) => outside.includes(id);
const tfig = (id, ids, cap) => figures.push({ id, view: 'axon', units: 'm', wide: true, panels: cells(ids.map((n) => [n, by[n].s, blueOf(n)])), caption: cap });

// 칸 모음 → 덩어리(세로로 이어진 칸은 하나로)
const toBoxes = (set, tone = () => 'mass') => { const col = new Map(); for (const k of set) { const [x, y, z] = k.split(',').map(Number); const c = `${x},${y},${tone(x, y, z)}`; col.set(c, [...(col.get(c) ?? []), z]); } const out = []; for (const [c, zs] of col) { const [x, y, t] = c.split(','); zs.sort((a, b) => a - b); let s = zs[0], e = s; const put = () => out.push(box(+x * 3, +y * 3, 3, 3, s, e + 1, { tone: t })); for (const z of zs.slice(1)) { if (z === e + 1) e = z; else { put(); s = e = z; } } put(); } return out; };

// ---- 5. 도판 ----
// F1 같은 ㄱ자, 네 기록
{
  const base = ELL.덧붙이기.make(), W = 60, rowH = 54, ttl = ['처음 덩어리', '조작 뒤', 'A 를 6 m 늘이면'];
  const panels = Object.entries(ELL).map(([k, v], i) => {
    const s0 = v.steps()[0], s1 = v.make(), s2 = v.make({ e: 2 }), sh = [];
    const newer = (a, b) => (x, y, z) => (a.has(`${x},${y},${z}`) ? 'mass' : b ? 'zone' : 'mass');
    const shots = [toBoxes(s0), toBoxes(s1, newer(s0, k !== '파내기' && k !== '꺾기')), toBoxes(s2, newer(base, true))];
    shots.forEach((b, j) => { const a = axon(b), q = bb(a), y = (2 - j) * rowH; sh.push(...mv(a, W / 2 - (q[0] + q[2]) / 2, y - q[1] + (rowH - 12 - (q[3] - q[1])) / 2), text([W / 2, y + rowH - 6], ttl[j], 's', { role: j === 2 ? 'accent' : 'note' })); });
    return { title: k, width: W, height: 3 * rowH + 4, shapes: mv(sh, 0, 6) };
  });
  figures.push({ id: 'F1', view: 'axon', units: 'm', wide: true, panels, caption: `같은 ㄱ자를 내는 네 기록. 가운데 줄의 네 매스는 칸 하나까지 똑같다. 맨 아래는 네 기록에서 처음 덩어리 A 를 동서로 6 m 늘이고 다시 펼친 것이다. 파란 부분은 가운데 줄에서는 나중에 더한 덩어리, 맨 아래 줄에서는 원래 ㄱ자 밖으로 나온 자리다. 파내기는 서쪽 팔이 두꺼워지고, 꺾기는 북쪽 팔이 길어진다 [C51, C52].` });
}
// F2 늘이기
figures.push({ id: 'F2', view: 'axon', units: 'm', wide: true, panels: cells(by.늘이기.alt.map(([t, s]) => [t, s, false])), caption: '늘이기. 바닥 면적 합 4,320 m² 를 그대로 두고 치수만 바꾼 네 덩어리다. 위는 남서쪽 위에서 본 아이소, 아래는 위에서 본 평면이다. #89 의 윤곽·몸통 깊이·높이 비 세 축이 잡는 차이가 이것이다. 뒤 그림도 모두 같은 면적, 같은 방향으로 그렸다 [C3, C40, C48].' });
tfig('F3', ['꺾기', '휘기', '비틀기', '기울이기'], `한 덩어리를 바꾸기 1. 평면에서 꺾고 휘거나, 층마다 돌리고 밀어 올린다. 아래 평면이 파란 것은 #89 의 윤곽·단면 값으로 안 적히는 매스다. 비틀기는 한 층에 6도씩 돌렸고, 평면에는 네 층마다 하나만 그렸다. 꺾기와 휘기는 값으로는 적히지만 그냥 '판'으로 읽힌다 [C23, C25, C30, C49].`);
tfig('F4', ['좁히기', '접기', '끌어올리기', '깎기'], '한 덩어리를 바꾸기 2. 좁히기는 벽이 고르게 기울고, 접기는 띠가 올라갔다 건너고 내려온다. 끌어올리기는 중정을 둔 덩어리의 북동 모서리를 들고 남서 모서리를 눌렀다. 깎기는 서쪽 길에서 시작하는 사선 밖을 잘라 냈다 [C13, C24, C34, C58].');
tfig('F5', ['파내기', '뚫기', '벌리기', '중정 파기'], '덜어 내기. 파내기는 남서 모서리의 여섯 층을 비웠고, 뚫기는 아래 세 층을 꿰뚫었다. 벌리기는 4 m 틈으로 덩어리를 갈랐고, 중정 파기는 가운데를 하늘까지 비웠다 [C2, C10, C17, C58].');
tfig('F6', ['물러나기', '기단과 탑', '들어올리기', '내밀기'], '층마다 달리하기. 물러나기는 남쪽과 서쪽 벽을 두 번 물렸다. 기단과 탑은 한 번 크게 줄어든다. 들어올리기는 1층에 기둥만 남겼고, 내밀기는 위 다섯 층을 양쪽으로 9 m 내밀었다. 구조가 서는지는 따지지 않았다 [C10, C35, C36, C39].');
tfig('F7', ['덧붙이기', '맞물리기', '엇갈려 쌓기', '돌려 쌓기'], '더하기 1. 맞물리기의 두 덩어리는 4층부터 8층까지 가운데 자리를 나눠 쓴다. 엇갈려 쌓기와 돌려 쌓기는 층 넓이가 모두 같다. 바뀐 것은 자리와 방향뿐이다 [C1, C6, C20, C21].');
tfig('F8', ['다발 묶기', '작은 상자 모으기', '어긋나 잇기', '다리로 잇기'], '더하기 2. 다발은 8 × 9 m 관 아홉을 높이만 달리해 묶었다. 작은 상자 모으기는 6 m 상자 120개다. 다리로 잇기는 두 탑을 7층과 8층에서 이었다 [C7, C16, C18, C19].');
tfig('F9', ['갈래 뻗기', '빗살', '띠', '매트'], '한 동이 뻗기. 네 매스는 모두 한 동이고 층마다 같다. #89 의 윤곽으로 앞의 셋은 똑같이 가지이고, 매트는 중정 파기와 같은 고리다 [C5, C30, C37, C50].');
tfig('F10', ['나란히 놓기', '둘러 놓기', '직각 섞어 놓기', '흩어 놓기'], '여러 동을 놓기. 동 하나하나의 윤곽은 판이나 점이라 단순하다. 차이는 동과 동 사이에 있으므로 윤곽 넷으로는 안 적힌다 [C27, C28, C29, C49].');
// F11 높이 제한 면: 건축법 61조 1항
{
  const FT = 3.6, line0 = [[1.5, 0], [1.5, 10], [5, 10], [5, 17], [8.5, 17], [17, 34]];
  const set = (h) => (h <= 10 ? 1.5 : h <= 17 ? 5 : h / 2), N = 9, D = 24, sh1 = [], sh2 = [];
  const lim = (s) => s.push(line([[0, 0], [0, 35]], 'axis'), line(line0, 'accent'), line([[-2, 0], [D + 2, 0]], 'beyond'));
  for (let k = 0; k < N; k++) { const x = set((k + 1) * FT); sh1.push(poly(rect(x, k * FT, D, (k + 1) * FT), 'mass')); }
  lim(sh1);
  const t = [[1, 2, set(10)], [3, 4, set(17)], [5, 9, set(9 * FT)]];
  for (const [a, b, x] of t) for (let k = a; k <= b; k++) sh2.push(poly(rect(x, (k - 1) * FT, D, k * FT), 'mass'));
  lim(sh2);
  const lab = (s) => s.push(text([0, 36.8], '북쪽 대지경계선', null, { anchor: 'start', role: 'note' }));
  lab(sh1); lab(sh2);
  const wrap = (s) => ({ width: D + 5, height: 39, shapes: mv(s, 2.5, 0.8) });
  const fa = Array.from({ length: N }, (_, k) => D - set((k + 1) * FT)), fb = t.flatMap(([a, b, x]) => Array(b - a + 1).fill(D - x)), sum = (a) => r1(a.reduce((s, x) => s + x, 0));
  globalThis.env = { a: sum(fa), b: sum(fb), na: new Set(fa.map(r1)).size - 1, nb: new Set(fb.map(r1)).size - 1, lose: Math.round((1 - sum(fb) / sum(fa)) * 100) };
  figures.push({ id: 'F11', view: 'section', units: 'm', panels: [{ title: '층마다 면에 맞춘다', ...wrap(sh1) }, { title: '두 번만 물러난다', ...wrap(sh2) }], caption: `2026년 11월에 바뀐 정북 방향 높이 제한으로 깎은 단면. 굵은 파란 선이 넘을 수 없는 선이다. 높이 10 m 까지는 경계선에서 1.5 m, 17 m 까지는 5 m, 그 위는 그 높이의 절반을 띄운다(법이 정한 가장 작은 거리이고, 실제 거리는 조례가 정한다). (a) 층마다 선에 맞추면 바닥 길이 합이 ${env.a} m, (b) 두 번만 물러나면 ${env.b} m 다. 층 높이 3.6 m, 깊이 24 m 는 예시다 [C31, C32, C56].` });
}
// F12 겹침 표
{
  const n = FORMS.length, u = 7, x0 = 27, sh = [], num = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬';
  FORMS.forEach((f, i) => { const y = (n - 1 - i) * u; sh.push(text([x0 - 1.5, y + u / 2], `${f} ${num[i]}`, null, { anchor: 'end' }), text([x0 + i * u + u / 2, y + u / 2], num[i], null, { role: 'note' })); });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const k = `${FORMS[i]}|${FORMS[j]}`, x = x0 + i * u, y = (n - 1 - j) * u, s = tog.has(k) ? 'zone' : blk.has(k) ? 'cut' : 'ghost'; sh.push(poly(rect(x + 0.35, y + 0.35, x + u - 0.35, y + u - 0.35), s)); if (s === 'zone' && seen.has(k)) sh.push({ kind: 'circle', at: [x + u / 2, y + u / 2], r: 0.9, role: 'accent' }); if (s === 'cut') sh.push(line([[x + 2, y + 2], [x + u - 2, y + u - 2]], 'accent'), line([[x + 2, y + u - 2], [x + u - 2, y + 2]], 'accent')); }
  const lx = 74; sh.push(poly(rect(lx, 84, lx + 4, 88), 'zone'), text([lx + 6, 86], '함께 선다', 's', { anchor: 'start' }), { kind: 'circle', at: [lx + 2, 78.8], r: 0.9, role: 'accent' }, text([lx + 6, 78.8], '시험 매스에 나옴', 's', { anchor: 'start' }), poly(rect(lx, 69.6, lx + 4, 73.6), 'cut'), line([[lx + 1, 70.6], [lx + 3, 72.6]], 'accent'), line([[lx + 1, 72.6], [lx + 3, 70.6]], 'accent'), text([lx + 6, 71.6], '같은 범위에서 막음', 's', { anchor: 'start' }), poly(rect(lx, 62.4, lx + 4, 66.4), 'ghost'), text([lx + 6, 64.4], '서로 정하지 않음', 's', { anchor: 'start' }));
  fig('F12', 'diagram', 119, n * u, sh, `매스 형식 ${n}개의 짝 ${nPairs}개. 파란 칸 ${nTog}개는 같은 범위에 함께 서고, 동그라미 ${togTest}개는 시험 매스에서 실제로 함께 나왔다. × 칸 ${nBlk}개는 같은 범위에서는 막지만 범위를 나누면 함께 선다. 빈 칸 ${nFree}개는 서로 정하지 않는다 [C54, C57].`);
}
// F13, F14 겹친 매스
const mf = (id, a, b, cap) => figures.push({ id, view: 'axon', units: 'm', wide: true, panels: cells(mix.slice(a, b).map((m) => [m.id, m.s, false])), caption: cap });
mf('F13', 0, 4, '형식을 둘 이상 겹친 매스 1. (a) 꺾기와 들어올리기 (b) 기단과 탑, 벌리기, 다리로 잇기 (c) 기단과 탑, 비틀기 (d) 들어올리기, 엇갈려 쌓기, 내밀기. 결과만 보는 검사가 겹친 형식을 모두 알아보았다. 바닥 면적은 맞추지 않았다 [C54].');
mf('F14', 4, 8, '형식을 둘 이상 겹친 매스 2. (a) 꺾기와 물러나기 (b) 매트, 기단과 탑, 중정 두르기 (c) 나란히 놓기와 들어올리기 (d) 들어올리기, 중정 두르기, 물러나기 [C54].');
// F15 한 건물, 세 범위
{
  const s = Object.values(SCOPED), S = [...s[0], ...s[1], ...s[2]], a = axon(S), q = bb(a), dx = 34 - q[0], dy = 2 - q[1], sh = mv(a, dx, dy), P = (x, y, z) => { const [u, w] = AXON.to([x, y, z * FH]); return [u + dx, w + dy]; };
  const W = q[2] - q[0] + 72, tag = (x, y, t1, t2, to, an) => { sh.push(text([x, y + 3.2], t1, 'l', { anchor: an, role: 'accent' }), text([x, y - 3], t2, null, { anchor: an, role: 'note' }), arrow([[an === 'end' ? x + 1.5 : x - 1.5, y + 0.5], to], 'accent')); };
  tag(W - 33, 78, '탑: 비틀기', '4~17층', P(41, 31, 13), 'start');
  tag(31, 70, '판: 물러나기', '4~10층', P(0, 34, 8), 'end');
  tag(W - 33, 24, '기단: 매트', '1~3층', P(40, 0, 1.6), 'start');
  fig('F15', 'axon', +W.toFixed(1), +(q[3] - q[1] + 4).toFixed(1), sh, `한 건물, 세 범위. 낮은 매트 위에 비튼 탑과 물러나는 판이 선다. 매트와 비틀기는 한 범위에서 막는 짝이지만 기단과 탑으로 갈라져 함께 섰다. 세 범위를 따로 재면 저마다 제 형식이 나온다. 건물 전체를 한 번에 재면 물러나기가 사라지고 없던 내밀기가 잡힌다 [C55].`);
}
check('선 있는 면에 구멍이 없다(아이소 가림)', 0, holeWarn);

// ---- 6. 표 ----
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8')), gr = (id) => art.claims.find((c) => c.id === id)?.grade ?? '?', gs = { 원문확인: '원문', '2차자료': '2차', 추정: '추정' };
const best = (cs) => { const g = cs.split(', ').map(gr); return g.includes('원문확인') ? '원문확인' : g.includes('2차자료') ? '2차자료' : '추정'; };
const grp = Object.fromEntries(MASSES.map((m) => [m.id, m.g])), sub = (t) => `**${t}**`, figOf = (id) => figures.find((f) => f.panels?.some((p) => p.title === id))?.id ?? 'F2';
const valued = { '윤곽으로 적힘': '윤곽', '윤곽과 단면으로 적힘': '윤곽 + 단면', '단면에 값이 없음': '**밖**: 단면 값 없음', '여러 동': '**밖**: 여러 동' };
const WHY = { '판 / 그대로 / 한 동': '꺾였는지 휘었는지 어긋났는지 값에 안 남는다', '가지 / 그대로 / 한 동': '팔이 몇이고 어디서 갈라지는지 안 남는다', '고리 / 그대로 / 한 동': '뜰이 하나인지 여럿인지는 수를 세면 갈린다', '점 / 층마다 줄어듦 / 한 동': '고르게 좁혔는지 한쪽만 깎았는지 안 남는다', '점 / 여러 번 줄어듦 / 한 동': '벽을 물렸는지 탑을 묶었는지 안 남는다', '판 / 커짐 / 한 동': '위가 넓어진 까닭이 접음인지 뚫음인지 내밈인지 안 남는다. 앞의 둘은 땅에서 동이 갈리는지로 내밀기와 갈린다', '점 / 섞임 / 한 동': '어디를 빼고 어디를 겹쳤는지 안 남는다', '여러 동 / 그대로 / 흩어짐': '틈의 너비를 재면 갈린다' };
const byC = (c) => c.split(', ').map((x) => `${x}`).join(', ');
const TABLES = {
  types: { caption: `표 1. 매스 유형·조작 목록 v0: ${TYPES.length}개. 뜻은 근거를 줄여 옮긴 것이고, 원문·2차·추정은 근거 가운데 가장 높은 등급이다. 추정은 실무 말이나 우리가 붙인 이름이다.`, head: ['유형', '뜻', '#89 값으로 적히나'], rows: Object.entries(GROUPS).flatMap(([g, t]) => [[sub(t), '', ''], ...TYPES.filter((x) => grp[x[0]] === g).map(([n, d, c]) => [`${n} [${figOf(n)}]`, `${d}. [${byC(c)}] (${gs[best(c)]})`, valued[stat[n]]])]) },
  split: { caption: `표 2. 윤곽·층 사이 변화·배치 값이 똑같이 나온 유형 묶음. ${TYPES.length}개 가운데 ${nShared}개가 ${shared.length}묶음에 들었다. 값은 결과에서 계산했고 까닭은 우리 판단이다.`, head: ['잰 값', '이 값이 나온 유형', '무엇이 안 남나'], rows: shared.map(([k, v]) => [k, v.join(', '), WHY[k] ?? '(까닭 없음)']) },
  same: { caption: `표 3. 같은 결과, 다른 기록. 결과 ${SAME.length}개를 기록 ${nWays}가지로 만들었고, 묶음마다 3 m 칸의 모음이 완전히 같았다.`, head: ['결과', '칸 수', '이렇게 만들 수 있다'], rows: SAME.map((r) => [r.id, `${vol(Object.values(r.ways)[0])}`, Object.keys(r.ways).join(' / ')]) },
  where: { caption: '표 4. 값으로 적을 것과 기록으로 적을 것. 값은 결과에서 언제든 다시 잴 수 있고, 기록은 만들 때 남기지 않으면 사라진다. 가른 것은 우리 판단이고 근거는 표 2와 표 3이다. 값을 더 만들면 칸이 옮겨 갈 수 있지만, 결과가 똑같은 표 3 의 묶음은 어떤 값으로도 갈리지 않는다.', head: ['어디에', '무엇을', '왜'], rows: [
    [sub('값으로'), '동 수, 배치, 층 사이 변화, 채움, 틈, 몸통 깊이, 높이 비, 1층이 빈 정도', '결과만 있으면 같은 값이 나온다. 검사와 검색에 쓴다'],
    [sub('값으로 알아보고 기록으로 만든다'), alone.flatMap(([, v]) => v).join(', '), '시험에서 값 셋만으로 저마다 달랐다. 그래도 얼마나, 어디를 기준으로 했는지는 기록에만 있다'],
    [sub('수를 더 재야 알아본다'), helped.join(', '), '채움, 뜰 수, 땅에서 갈린 칸, 틈까지 재야 다른 유형과 갈렸다'],
    [sub('기록이 있어야 이름이 남는다'), fine.map((v) => v.join('·')).join(', '), '잰 값을 다 더해도 묶음 안에서 같았다. 이름을 남기려면 액션 문장이 있어야 한다']] },
  axes: { caption: '표 5. 매스 값 축의 시험 제안과 #89 축의 사이. 이름과 값은 스크립트 안 시험 표기이고 결정이 아니다.', head: ['값: 묻는 것', '나온 값', '#89 축과의 사이'], rows: AXES.map(([n, q, v, a, w]) => [`**${n}**: ${q}?`, v, a === '없음' ? w : `${a}. ${w}`]) },
  blocked: { caption: `표 6. 막는 짝 ${nBlk}개. 모두 범위를 나누거나 자리를 옮기면 한 대지에 함께 설 수 있다고 보았다.`, head: ['짝', '왜 막나', '이렇게 나누면 풀린다'], rows: BLOCKED.map(([a, b, k, w, s, c]) => [`${a} × ${b}`, `${k}: ${w} [${c}]`, s]) },
  together: { caption: `표 7. 함께 서는 짝 ${nTog}개. 근거가 C54 나 C48 이면 시험 매스, C57 이면 우리 판단, 나머지는 문헌이다.`, head: ['짝', '어떻게', '걸리는 범위'], rows: TOGETHER.map(([a, b, w, s, c]) => [`${a} + ${b}`, `${w} [${c}]`, s]) },
  sentences: { caption: `표 8. 유형마다 액션 문장 한 줄. 꼴은 "(조건구)일 때, (작용구)한다"이다. 숫자는 시험 매스의 값이거나 예시다.`, head: ['유형', '문장', '모자란 것'], rows: SENTENCES.map(([f, s, k, l]) => [f, s, k === '적힘' ? '없음' : `**${k}**: ${l}`]) },
};
check('값이 같은 묶음마다 까닭이 적혀 있다', [], shared.filter(([k]) => !WHY[k]).map(([k]) => k));
check('문장: "~때, ~다." 꼴', [], SENTENCES.filter((s) => !/때,/.test(s[1]) || !/다(\(.*\))?\.$/.test(s[1])).map((s) => s[0]));
check('유형의 근거 주장이 모두 있다', [], TYPES.flatMap((t) => t[2].split(', ')).filter((c) => gr(c) === '?'));

// ---- 7. 글에 넣기 ----
const g = (k) => art.claims.filter((c) => c.grade === k).length, src = (id) => art.sources.find((s) => s.id === id), ownC = art.claims.filter((c) => c.source === 'S90').length, repo = art.claims.filter((c) => c.grade === '원문확인' && /^S8\d$/.test(c.source)).length;
const sk = (k) => SENTENCES.filter((s) => s[2] === k).length, tg = (k) => TYPES.filter((t) => best(t[2]) === k).length, verb = (w) => SENTENCES.filter((s) => s[2] === '동사' && s[3].startsWith(w)).length;
const list = (a) => a.join(', ');
const vars = { nT: TYPES.length, nFigT: 9, t1: tg('원문확인'), t2: tg('2차자료'), t3: tg('추정'), nOut: outside.length, outMulti: list(inS('여러 동')), nMulti: inS('여러 동').length, outSec: list(inS('단면에 값이 없음')), nSec: inS('단면에 값이 없음').length, nIn: all.length - outside.length, nIn1: inS('윤곽으로 적힘').length, nIn2: inS('윤곽과 단면으로 적힘').length, in2: list(inS('윤곽과 단면으로 적힘')),
  nShared, nGroups: shared.length, nAlone: alone.length, nFine: still.length, nFineG: fine.length, fineText: list(fine.map((v) => v.join('·'))), nHelped: helped.length, solidBend: by.꺾기.r.m.solid, solidArc: by.휘기.r.m.solid, shearSec: by.덧붙이기.r.v.section89, tBranch: T.branch, tBent: T.bent,
  nSame: SAME.length, nWays, nEd1: ed1.length, nEd2: ed2.length, ed1Same: ed1.filter((x) => x.who.length > 1).map((x) => x.who.join('와 ')).join(', '), ed2Same: ed2.filter((x) => x.who.length > 1).map((x) => x.who.join('와 ')).join(', '), nSplit: split.length, eL: vol(ed0[0].s),
  nForms: FORMS.length, nPairs, nTog, nBlk, nFree, togTest, nMix: mix.length, bMean: cause('뜻'), bSeat: cause('자리'), bSize: cause('크기'), nClash: clash.length, nUnl: unlisted.length, unl: list(unlisted.map(([k, v]) => `${k.replace('|', ' + ')}(${v.join(', ')})`)),
  exBend: list(extra.꺾기), nExBend: extra.꺾기.length, exOver: list(extra.내밀기), nExOver: extra.내밀기.length, exStep: list(extra.물러나기), nExStep: extra.물러나기.length, exNone: FORMS.filter((f) => !extra[f].length).length, exSome: FORMS.filter((f) => extra[f].length).length,
  sOk: sk('적힘'), sV: sk('동사'), sD: sk('기술자'), vCut: verb('빼기'), vBend: verb('꺾기'), vTurn: verb('돌리기'), vArc: verb('휘기'),
  envA: env.a, envB: env.b, envN: env.na, envM: env.nb, envL: env.lose, wholeGot: list(wholeGot), nMixd: all.filter((m) => outside.includes(m.id) && m.r.v.change === '섞임').length, mixd: list(all.filter((m) => outside.includes(m.id) && m.r.v.change === '섞임').map((m) => m.id)), maxOff: r1(Math.max(...all.map((m) => Math.abs(m.r.m.gfa / GFA - 1) * 100))),
  nChecks: checks.length + 1, nClaims: art.claims.length, g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'), own: ownC, repo, ext1: g('원문확인') - ownC - repo };
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: TABLES[x.tableFrom] } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
check('안 쓰인 주장 없음', [], (() => { const used = JSON.stringify([fill(art.sections), fill(art.conclusion), figures.map((f) => f.caption)]), ids = new Set(); for (const m of used.matchAll(/\[([CF\d, ~]+)\]/g)) for (const p of m[1].split(', ')) { const q = p.match(/^C(\d+)(?:~C(\d+))?$/); if (q) for (let i = +q[1]; i <= +(q[2] ?? q[1]); i++) ids.add(`C${i}`); } return art.claims.map((c) => c.id).filter((c) => !ids.has(c)); })());
figures.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...fill(art), figures }, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ thresholds: T, checks, vars, masses: all.map((m) => ({ id: m.id, status: stat[m.id], values: m.r.v, forms: formsIn(m.r), measures: m.r.m })), sameValues: Object.fromEntries(shared), sameValuesFine: fine, edits: { 'A 를 6 m 늘임': ed1.map((x) => x.who), '둘째 조작을 두 층 높임': ed2.map((x) => x.who) }, recipes: SAME.map((r) => ({ id: r.id, cells: vol(Object.values(r.ways)[0]), ways: Object.keys(r.ways) })), tests: { extra }, overlap: { seen: Object.fromEntries(seen), clash, unlisted }, mixes: mix.map((m) => ({ id: m.id, want: m.want, got: m.got })), scoped: { parts: scope.map((s) => ({ id: s.id, got: s.got })), whole: wholeGot, blockedAcross: scopePairs } }, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
for (const c of bad) console.log('실패', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
if (process.argv.includes('--vars')) console.log(JSON.stringify({ ...vars, shared, clash, scopePairs, whole: whole.v }, null, 1));
if (bad.length) process.exitCode = 1;
