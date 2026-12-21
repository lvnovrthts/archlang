#!/usr/bin/env node
// #97 입면 형식 v0: 판정 시험, 도판, 표를 만들어 article.json 의 {{자리}} 에 넣고 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BODY, BODIES, TESTS, FOUR, MIXED, blank, punched, ribbon, vline, hline, crop, oneBuilding } from './faces.mjs';
import { judge, four, T } from './judge.mjs';
import { FORMS, formsOf, TOGETHER, BLOCKED, SENTENCES, AXES, GROUPS, INDEP, AX89 } from './forms.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [], check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const r2 = (x) => Math.round(x * 100) / 100, NUM = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const AXN = Object.fromEntries(AXES.map((a, i) => [a[0], i]));

// ---- 1. 판정 시험: 시험 몸통 + 다른 몸통 셋 ----
const runBody = (B) => { const out = []; for (const a of AXES) { const k = a[0]; if (k === 'kin') for (const [w, fn] of FOUR) { const r = four(fn(B)); out.push({ axis: k, want: w, got: r.value, above: r.above }); } else for (const [w, fn] of TESTS[k]) { const r = judge(fn(B)); out.push({ axis: k, want: w, got: r.v[k], m: r.m }); } } return out; };
const base = runBody(BODY), others = BODIES.map((B) => ({ name: B.name, rows: runBody(B) }));
for (const r of base) check(`시험 몸통 ${r.axis}: ${r.want}`, r.want, r.got);
for (const a of AXES) check(`축 ${a[2]}: 표의 값 = 시험 입면의 값`, a[4].map((v) => v[0]), base.filter((r) => r.axis === a[0]).map((r) => r.want));
const flips = others.flatMap((o) => o.rows.filter((r) => r.want !== r.got).map((r) => ({ body: o.name, ...r }))), nBody = others.reduce((s, o) => s + o.rows.length, 0);

// ---- 2. 겹침 ----
const key = (a, b) => [a, b].sort((x, y) => FORMS.indexOf(x) - FORMS.indexOf(y)).join('|');
const tog = new Map(TOGETHER.map((x) => [key(x[0], x[1]), x])), blk = new Map(BLOCKED.map((x) => [key(x[0], x[1]), x])), seen = new Map();
const addSeen = (fs, id) => { for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) { const k = key(fs[i], fs[j]); seen.set(k, [...(seen.get(k) ?? []), id]); } };
for (const [ax, vs] of Object.entries(TESTS)) for (const [w, fn] of vs) addSeen(formsOf(judge(fn(BODY)).v), `${ax}/${w}`);
const mixed = MIXED.map(([n, fn]) => { const f = fn(BODY), r = judge(f); return { n, f, r, forms: formsOf(r.v) }; });
for (const x of mixed) addSeen(x.forms, x.n);
for (const [w, fn] of FOUR) { const b = fn(BODY), fs = formsOf(judge(b.앞).v); if (four(b).value === '앞만 다름') fs.push('장식된 헛간'); addSeen(fs, `kin/${w}`); }
check('겹침 표: 같은 짝이 두 번 나오지 않음', [TOGETHER.length, BLOCKED.length, 0], [tog.size, blk.size, [...tog.keys()].filter((k) => blk.has(k)).length]);
check('시험 입면에서 함께 나온 짝 가운데 막음으로 적은 것', [], [...seen.keys()].filter((k) => blk.has(k)));
check('시험 입면에서 함께 나온 짝은 모두 함께로 적었다', [], [...seen.keys()].filter((k) => !tog.has(k)));
check('근거 C73 = 시험에서 함께 나온 짝', [...seen.keys()].sort(), TOGETHER.filter((x) => x[4].includes('C73')).map((x) => key(x[0], x[1])).sort());
const nPairs = (FORMS.length * (FORMS.length - 1)) / 2, cause = (k) => BLOCKED.filter((x) => x[2] === k).length;
// 한 건물, 네 면
const ob = oneBuilding(), parts = { '앞면 1~2층': judge(crop(ob.앞, 0, 2)), '앞면 3~6층': judge(crop(ob.앞, 2, 6)), 옆면: judge(ob.옆), 뒷면: judge(ob.뒤), '건너 옆면': judge(ob.건너) };
check('한 건물: 범위마다 구멍의 꼴', ['온 유리', '낱창', '띠창', '격자 틀', '세로띠'], Object.values(parts).map((p) => p.v.open));
check('한 건물: 앞면 3~6층은 흩음', '흩음', parts['앞면 3~6층'].v.align);
const shade = (w, h, d) => 1 - (Math.max(0, w - d) * Math.max(0, h - d)) / (w * h), pct = (x) => Math.round(x * 100);
check('그늘 계산 = 판정의 그늘(깊음)', r2(shade(1.5, 1.6, 0.6)), judge(TESTS.depth[2][1]({ ...BODY })).m.shade);

// ---- 3. 도판 도구 ----
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o }), line = (points, role) => ({ kind: 'polyline', points, role });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o }), arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points, role, ...o });
const circ = (x, y, r, role) => ({ kind: 'circle', at: [x, y], r, role });
const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [r2(a + x), r2(b + y)]) } : {}), ...(o.at ? { at: [r2(o.at[0] + x), r2(o.at[1] + y)] } : {}) }));
const cut = (R, S) => { const [a, b, c, d] = R, [e, f, g, h] = S; if (e >= c || g <= a || f >= d || h <= b) return [R]; return [[a, b, c, Math.max(b, f)], [a, Math.min(d, h), c, d], [a, Math.max(b, f), Math.max(a, e), Math.min(d, h)], [Math.min(c, g), Math.max(b, f), c, Math.min(d, h)]].filter(([p, q, r, s]) => r - p > 0.01 && s - q > 0.01); };
const lineBox = (l) => (l.dir === 'h' ? [l.a, l.at - l.w / 2, l.b, l.at + l.w / 2] : [l.at - l.w / 2, l.a, l.at + l.w / 2, l.b]);
// 입면 하나를 그린다
function elev(f, { over = 'accent', void: vd = 'zone', grd = true } = {}) {
  const out = [poly(f.outline, 'mass')], slabs = f.over.filter((o) => o.made.includes('판')).flatMap((o) => o.z.map((z) => [0.15, z - 0.25, f.W - 0.15, z])), front = [...f.lines.map(lineBox), ...slabs];
  for (const h of f.holes) {
    let ps = [[h.x0, h.z0, h.x1, h.z1]]; for (const s of front) ps = ps.flatMap((p) => cut(p, s));
    for (const [a, b, c, d] of ps) { if (h.fill === '빈 칸') out.push(poly(rect(a, b, c, d), vd)); else out.push(poly(rect(a, b, c, d), 'space'), poly(rect(a, b, c, d), 'opening')); }
    if (h.fill === '문') out.push(line([[(h.x0 + h.x1) / 2, h.z0], [(h.x0 + h.x1) / 2, h.z1]], 'opening'));
    if (h.set >= 0.3 && h.fill === '창' && h.x1 - h.x0 > h.set && ps.length === 1) out.push(line([[h.x0 + h.set / 2, h.z0], [h.x0 + h.set / 2, h.z1 - h.set / 2], [h.x1, h.z1 - h.set / 2]], 'opening'));
  }
  for (const l of f.lines) { const [a, b, c, d] = lineBox(l); out.push(poly(rect(a, b, c, d), l.kind === '처마' ? 'mass' : 'beyond'), poly(rect(a, b, c, d), 'beyond')); }
  for (const o of f.over) {
    if (o.made.includes('판')) for (const z of o.z) out.push(poly(rect(0.15, z - 0.25, f.W - 0.15, z), over), line([[0.15, z], [0.15, z + 1.1], [f.W - 0.15, z + 1.1], [f.W - 0.15, z]], over));
    else if (o.made.includes('유리면')) { out.push(poly(rect(-0.4, o.z0, f.W + 0.4, o.z1 + 0.3), over)); for (let b = 1; b < f.B.nb; b++) out.push(line([[b * f.B.bw, o.z0], [b * f.B.bw, o.z1 + 0.3]], 'beyond')); for (const z of f.levels.slice(2, -1)) out.push(line([[-0.4, z], [f.W + 0.4, z]], 'beyond')); } else for (let z = o.z0 + 0.4; z < o.z1; z += 0.8) out.push(line([[-0.2, z], [f.W + 0.2, z]], over));
  }
  if (grd) out.push(line([[-1, 0], [f.W + 1, 0]], 'beyond'));
  return out;
}
const figures = [], fig = (id, view, width, height, shapes, caption, o = {}) => figures.push({ id, view, width: r2(width), height: r2(height), units: view === 'diagram' ? '' : 'm', caption, shapes, ...o });
const LET = '(a) (b) (c) (d) (e) (f)'.split(' ');
// 칸 여러 개를 같은 축척으로 놓는다. cells: [이름, 도형들, 폭?]
function sheet(cells, { cols = 2, w = 21, h = 16.8, gx = 4, gy = 5.4, top = 0, lift = 0 } = {}) {
  const rows = Math.ceil(cells.length / cols), W = cols * w + (cols - 1) * gx + 4, Hh = rows * (h + gy) + 1 + top, sh = [];
  cells.forEach(([n, s], i) => { const x = 2 + (i % cols) * (w + gx), y = 1 + (rows - 1 - Math.floor(i / cols)) * (h + gy); sh.push(...mv(s, x, y), text([x, y + h + 2.6 + lift], `${LET[i]} ${n}`, 'l', { anchor: 'start' })); });
  return { W, H: Hh, sh };
}
const axisCells = (k, deco = () => [], opt = {}) => TESTS[k].map(([n, fn]) => { const f = fn(BODY), r = judge(f); return [n, [...elev(f, opt), ...deco(f, r, n)]]; });
const put = (id, cells, caption, o = {}) => { const s = sheet(cells, o); fig(id, 'elevation', s.W, s.H, s.sh, caption); };

// F1 한 입면에 축이 걸리는 자리
{
  const f = MIXED[0][1](BODY), X = 17, Y = 3, sh = [...mv(elev(f), X, Y)], lab = (i, side, y, to) => { const t = `${NUM[i]} ${AXES[i][2]}`, x = side < 0 ? 12.5 : X + 21 + 4.5; sh.push(text([x, y], t, 'l', { anchor: side < 0 ? 'end' : 'start' }), arrow([[side < 0 ? 13.1 : X + 21 + 3.9, y], [X + to[0], Y + to[1]]], 'note')); };
  const L = [['crown', 21.6, [0.4, 16.4]], ['size', 18.9, [1.2, 14.2]], ['open', 16.2, [1.2, 11.3]], ['depth', 13.5, [1.2, 8]], ['dir', 10.8, [3, 6.9]], ['bone', 8.1, [3, 4]], ['split', 5.4, [0.4, 3.2]], ['foot', 2.7, [0.8, 0.3]]];
  const R = [['align', 19.5, [19.5, 14.3]], ['corner', 16.8, [20.8, 12.2]], ['storey', 14.1, [19.4, 9.6]], ['prop', 11.4, [19.8, 7.9]], ['ratio', 8.7, [16.8, 5.2]], ['rhythm', 6, [16.5, 1.2]]];
  for (const [k, y, to] of L) lab(AXN[k], -1, y, to); for (const [k, y, to] of R) lab(AXN[k], 1, y, to);
  sh.push(line([[X + 10.5, Y - 0.6], [X + 10.5, Y + 19.4]], 'axis'), text([X + 10.5, Y + 20.6], `${NUM[AXN.sym]} 대칭`, 'l'), text([X + 10.5, Y - 2], `${NUM[AXN.layer]} 켜, ${NUM[AXN.kin]} 면끼리는 이 면 바깥에 있다`, null, { role: 'note' }));
  fig('F1', 'elevation', 56, 25, sh, `입면 하나에 축 ${AXES.length}개가 걸리는 자리. 번호는 표 1~5 의 축 번호다. 켜는 이 면의 앞에, 면끼리는 옆면과 뒷면에 있어 화살표로 가리키지 못한다. 자리를 나눈 것은 우리 정리다 [C83].`);
}
// F2 위아래 나눔
put('F2', axisCells('split', (f, r) => r.m.bands.map(([a, b]) => line([[-0.9, f.levels[a] + 0.25], [-0.9, f.levels[b] - 0.25]], 'accent'))), '위아래 나눔. 왼쪽 파란 선 하나가 띠 하나다. (a) 다섯 층이 같다 (b) 아랫단만 다르다 (c) 기단·몸통·머리 (d) 층마다 창 폭이 달라 띠가 다섯이다. 띠는 그림에서 계산했다 [C70].');
put('F3', axisCells('foot'), '땅과 만남. (a) 벽이 땅까지 내려온다 (b) 1층 벽이 유리다 (c) 유리가 1.5 m 물러난다. 안쪽 가는 선이 물러난 깊이다 (d) 1층이 비고 기둥이 선다. 파란 칸이 빈 곳이다 [C70].');
put('F4', axisCells('crown'), '위끝. (a) 난간벽으로 곧게 끝난다 (b) 처마가 0.8 m 나온다 (c) 박공으로 기운다. 지금 원자에는 기운 지붕이 없다 (d) 맨 위층 두 베이가 물러난다 [C63, C70].', { gy: 8.8, lift: 2.2 });
// F5 모서리: 앞면 네 베이와 옆면 세 베이를 모서리에서 펼친다
{
  const A = { ...BODY, nb: 4 }, B = { ...BODY, nb: 3 }, mk = (n, fn) => { const a = fn(A, -1), b = fn(B, 1); return [n, [...elev(a), ...mv(elev(b), 12, 0), line([[12, -0.8], [12, 17.6]], 'accent')]]; };
  const pin = (f, s) => vline(f, [s < 0 ? f.W - 0.4 : 0.4], { w: 0.8, edge: 0.8, kind: '모서리 기둥' }), rb = (b, s) => { const f = ribbon(b, { corner: true }); return { ...f, holes: f.holes.map((h) => (s < 0 ? { ...h, x0: 0.4 } : { ...h, x1: f.W - 0.4 })) }; };
  put('F5', [mk('닫힘', (b) => punched(b, { door: false })), mk('굵힘', (b, s) => pin(punched(b, { w: 1.0, door: false }), s)), mk('열림', rb)], '모서리. 앞면 네 베이와 옆면 세 베이를 파란 선(모서리)에서 펼쳤다. (a) 모서리에 벽이 남는다 (b) 모서리에 폭 0.8 m 기둥을 두 면에 세운다 (c) 띠창이 모서리를 돌아간다. 열린 모서리는 두 면을 함께 보아야 보인다 [C9, C56].');
}
put('F6', axisCells('open'), '구멍의 꼴 여섯. (b)는 벽 속의 구멍, (c)는 가로로 이어진 창이다. (d)는 다섯 층을 잇는 좁은 창이고, (e)는 폭 0.5 m 뼈대만 남은 틀이며, (f)는 벽 대신 유리면이 걸린 것이다 [C25, C29, C30, C70].');
put('F7', axisCells('ratio', (f, r) => [text([f.W, f.H + 2.6], `${pct(r.m.ratio)}%`, 'l', { anchor: 'end', role: 'accent' })]), `열린 비율. 같은 낱창의 크기만 키웠다. 파란 숫자는 벽면에서 창이 차지하는 몫으로, 그림에서 계산했다. 우리 셈으로 (c)는 벽이 ${100 - pct(judge(TESTS.ratio[2][1](BODY)).m.ratio)}% 만 남아, 2008년 서울시 공동주택 심의기준의 40% 에 못 미친다 [C46, C70].`);
const near = (f, c0) => { const ps = []; let p = c0; for (let k = 0; k < f.levels.length - 1; k++) { const hs = f.holes.filter((h) => h.z0 >= f.levels[k] - 0.5 && h.z1 <= f.levels[k + 1] + 0.5 && (h.z0 + h.z1) / 2 > (ps.at(-1)?.[1] ?? 0) + 1); if (!hs.length) continue; const h = hs.sort((a, b) => Math.abs((a.x0 + a.x1) / 2 - p) - Math.abs((b.x0 + b.x1) / 2 - p))[0]; p = (h.x0 + h.x1) / 2; ps.push([p, (h.z0 + h.z1) / 2]); } return ps; };
put('F8', axisCells('align', (f) => [line(near(f, 4.5), 'accent')]), '줄맞춤. 파란 선은 아래층 창에서 바로 위의 가까운 창을 차례로 이은 것이다. (a) 곧게 선다 (b) 한 층 걸러 같은 자리로 온다 (c) 높이는 맞고 자리는 흔들린다 (d) 높이도 크기도 맞지 않는다 [C6, C37, C38, C70].');
put('F9', axisCells('size'), '창 크기의 차례. (a) 한 가지 크기다 (b) 위층으로 갈수록 높이가 준다 (c) 창 하나가 나머지를 이끈다 (d) 세 크기가 섞인다 [C3, C8, C70].');
const letters = (f, r) => { const ws = r.m.widths, u = [...new Set(ws.map((w) => r2(w)))].sort((a, b) => a - b), n = f.levels.length - 1, z = f.levels[Math.round(n / 2 - 0.01)]; const row = f.holes.filter((h) => h.z0 > f.levels[2] && h.z1 < f.levels[3]).sort((a, b) => a.x0 - b.x0); return row.map((h, i) => text([(h.x0 + h.x1) / 2, -1.5], 'ABCDEFG'[u.indexOf(ws[i])] ?? '?', 'l', { role: 'accent' })); };
put('F10', axisCells('rhythm', letters), '베이 리듬. 아래 글자는 창 폭이 좁은 것부터 A, B 로 적은 것이다. (a) 같은 박자 (b) A-B 가 번갈아 온다 (c) 가운데만 넓다 (d) 되풀이가 없다 [C10, C57, C70].', { gy: 7, top: 1.5 });
figures.at(-1).shapes = mv(figures.at(-1).shapes, 0, 1.5);
put('F11', axisCells('sym', (f, r, n) => [line([[f.W / 2, -0.8], [f.W / 2, f.H + 0.9]], 'axis'), ...(n === '없음' ? [poly(rect(0.3, 0.3, 5.7, 15.7), 'zone')] : n === '몸통만 거울' ? f.holes.filter((h) => h.fill === '문').map((h) => poly(rect(h.x0 - 0.4, 0, h.x1 + 0.4, h.z1 + 0.4), 'zone')) : [])]), '대칭. 일점쇄선이 축이다. (a) 일곱 베이라 축에 창과 문이 온다 (b) 여섯 베이라 축에 벽이 온다 (c) 파란 칸의 문만 치우쳤다 (d) 왼쪽 두 베이에 창이 없다 [C7, C70].');
put('F12', axisCells('dir'), '강조하는 방향. 창은 네 칸이 똑같다. (a) 벽뿐이다 (b) 바닥마다 띠를 내밀었다 (c) 베이마다 기둥을 내밀었다 (d) 둘 다 내밀었다 [C43, C70].');
put('F13', axisCells('storey', (f, r) => r.m.shownAt.map((s, i) => line([[-1.7, f.levels[i + 1]], [-0.4, f.levels[i + 1]]], s && r.v.storey !== '감춤' ? 'accent' : 'ghost'))), '층의 드러남. 왼쪽 파란 눈금은 밖에서 읽히는 바닥, 흐린 눈금은 숨은 바닥이다. (a) 네 바닥이 모두 보인다 (b) 기둥이 세 층을 한 칸으로 묶는다 (c) 창이 바닥을 넘나들어 층을 셀 수 없다 [C12, C70].');
put('F14', axisCells('prop', (f) => { const hs = f.holes.filter((h) => h.z0 > f.levels[3] && h.z1 < f.levels[4]).sort((a, b) => a.x0 - b.x0).slice(0, 7); return [line([[0, 0], [f.W, f.H]], 'ghost'), ...hs.map((h) => line([[h.x0, h.z0], [h.x1, h.z1]], 'accent'))]; }), '비례. 흐린 선은 면의 대각선, 파란 선은 4층 창의 대각선이다. (a) 두 대각선이 나란하다. 이것이 규준선이다 (b) 창끼리만 나란하다 (c) 저마다 기울기가 다르다 [C18, C70].');
// F15 창의 깊이: 크게 그린다
{
  const t = 0.3, cell = (d, n, i) => { const x0 = 0.75, z0 = 0.9, w = 1.5, h = 1.6, e = [poly(rect(0, 0, 3, 3.2), 'mass'), poly(rect(x0, z0, x0 + w, z0 + h), 'space'), poly(rect(x0, z0, x0 + w, z0 + h), 'opening')];
    if (d > 0) e.push(poly([[x0, z0], [x0, z0 + h], [x0 + w, z0 + h], [x0 + w, z0 + h - d], [x0 + d, z0 + h - d], [x0 + d, z0]], 'zone'));
    const X = 4.3, deep = Math.max(t, d + 0.1), s = [poly(rect(X, 0, X + t, z0), 'cut'), poly(rect(X, z0 + h, X + t, 3.2), 'cut'), line([[X + d + 0.03, z0], [X + d + 0.03, z0 + h]], 'accent')];
    if (d > t) s.push(poly(rect(X + t, z0 - 0.1, X + deep, z0), 'cut'), poly(rect(X + t, z0 + h, X + deep, z0 + h + 0.1), 'cut'));
    if (d > 0) s.push(arrow([[X - 0.75, z0 + h + 0.75], [X + d, z0 + h - d]], 'note'));
    return mv([...e, ...s, text([0, 3.55], `${LET[i]} ${n}`, 'l', { anchor: 'start' }), text([0, -0.35], `물림 ${d} m, 그늘 ${pct(shade(w, h, d))}%`, null, { anchor: 'start', role: 'accent' })], 0, 0); };
  const mix = [poly(rect(0, 0, 5.6, 3.2), 'mass'), ...[0, 0.3, 0.6].flatMap((d, i) => { const x0 = 0.35 + i * 1.75, z0 = 0.9, w = 1.4, h = 1.6; return [poly(rect(x0, z0, x0 + w, z0 + h), 'space'), poly(rect(x0, z0, x0 + w, z0 + h), 'opening'), ...(d ? [poly([[x0, z0], [x0, z0 + h], [x0 + w, z0 + h], [x0 + w, z0 + h - d], [x0 + d, z0 + h - d], [x0 + d, z0]], 'zone')] : [])]; }), text([0, 3.55], '(d) 섞임', 'l', { anchor: 'start' }), text([0, -0.35], '물림 0, 0.3, 0.6 m', null, { anchor: 'start', role: 'accent' })];
  fig('F15', 'elevation', 12.4, 10, [...mv(cell(0, '면 맞춤', 0), 0.2, 5.9), ...mv(cell(0.15, '얕음', 1), 6.6, 5.9), ...mv(cell(0.6, '깊음', 2), 0.2, 0.8), ...mv(mix, 6.6, 0.8)], '창의 깊이. 왼쪽이 입면, 오른쪽이 벽을 자른 단면이고 바깥은 단면의 왼쪽이다. 파란 칸은 왼쪽 위에서 45도로 든 볕의 그늘이고, 파란 선은 유리다. (c)는 벽 두께 0.3 m 를 넘어 창 둘레에 상자를 덧대야 한다 [C64, C65, C72].');
}
// 단면 띠: 바깥이 오른쪽
function sect(f, bone = true) {
  const s = [], t = f.B.t, W = 3.2, n = f.levels.length - 1;
  f.levels.forEach((z, k) => { if (k) s.push(poly(rect(-W, z - 0.25, f.over.some((o) => o.made.includes('판') && o.z.includes(z)) ? 1.5 : f.struct.off < -0.3 ? 1 : -t, z), 'cut')); });
  const hs = f.holes.filter((h) => h.fill === '창' && h.x0 < 4.5 && h.x1 > 1.8), glassy = judge(f).v.open === '온 유리';
  if (glassy) s.push(line([[0, 0], [0, f.top]], 'beyond'), line([[-0.12, 0], [-0.12, f.top]], 'beyond')); else { let z = 0; for (const h of hs.sort((a, b) => a.z0 - b.z0)) { if (h.z0 - z > 0.05) s.push(poly(rect(-t, z, 0, h.z0), 'cut')); s.push(line([[-h.set, h.z0], [-h.set, h.z1]], 'beyond')); z = h.z1; } s.push(poly(rect(-t, z, 0, f.H), 'cut')); }
  if (bone && f.struct.by === '기둥') { const o = f.struct.off; s.push(poly(o < -0.3 ? rect(0.75, 0, 1.25, f.top) : o > 0.3 ? rect(-o - 0.4, 0, -o, f.top) : rect(-0.5, 0, 0, f.top), 'zone')); }
  for (const o of f.over) { if (o.made.includes('판')) for (const z of o.z) s.push(line([[1.45, z], [1.45, z + 1.1]], 'accent')); else if (o.made.includes('유리면')) s.push(line([[o.gap, o.z0], [o.gap, o.z1 + 0.3]], 'accent')); else for (let z = o.z0 + 0.4; z < o.z1; z += 0.8) s.push(line([[o.gap - 0.2, z], [o.gap + 0.2, z]], 'accent')); }
  s.push(line([[-W, 0], [2, 0]], 'beyond'));
  return s;
}
const withSect = (k) => TESTS[k].map(([n, fn]) => { const f = fn(BODY); return [n, [...elev(f), ...mv(sect(f, k === 'bone'), 26.3, 0)]]; });
put('F16', withSect('layer'), '켜. 칸마다 왼쪽은 입면, 오른쪽은 단면 띠이고 바깥은 단면의 오른쪽이다. 파란 선이 벽 앞에 선 것이다. (a) 벽 한 겹 (b) 1.5 m 내민 판과 난간 (c) 유리면 앞 0.6 m 의 가로 차양 (d) 창 난 벽 앞 0.8 m 의 둘째 유리면 [C33, C34, C35, C70].', { w: 28.3, gx: 3.5 });
put('F17', withSect('bone'), '뼈대의 자리. 단면 띠의 파란 칸이 기둥이다. (a) 기둥 없이 벽이 바닥을 받친다 (b) 기둥이 벽과 한 면이다 (c) 기둥이 1 m 안에 서서 띠창이 끊기지 않는다 (d) 기둥이 유리면 밖에 선다 [C17, C27, C42, C70].', { w: 28.3, gx: 3.5 });
// F18 면끼리
{
  const sh = [], rowH = 25.5; FOUR.forEach(([n, fn], i) => { const b = fn(BODY), y = 1.6 + (2 - i) * rowH; sh.push(...mv(elev(b.앞), 1, y), ...mv(elev(b.옆), 24.5, y), ...mv(elev(b.뒤), 39, y), text([1, y + 21.4], `${LET[i]} ${n}`, 'l', { anchor: 'start' })); if (i === 2) for (const [t, x] of [['앞', 11.5], ['옆', 30.5], ['뒤', 49.5]]) sh.push(text([x, y - 1.8], t, 'l', { role: 'note' })); });
  fig('F18', 'elevation', 61, 3 * rowH + 0.5 + 2, mv(sh, 0, 2), '면끼리. 한 건물의 앞면, 옆면, 뒷면을 나란히 폈다. (a) 세 면이 같은 창이다 (b) 앞면만 기둥과 큰 창을 두르고 지붕보다 높이 솟는다 (c) 앞은 유리, 옆은 낱창, 뒤는 발코니다. 맞은편 옆면은 그리지 않았다 [C22, C24, C70].');
}
// F19 몸통을 바꾸면 뒤집히는 값
{
  const P = BODIES[0], E = BODIES[2], a = TESTS.split[3][1](P), b = TESTS.storey[1][1](P), c = TESTS.sym[0][1](E), ax = line([[9, -0.8], [9, 18]], 'axis');
  const sh = [...mv(elev(a), 2, 43), text([2, 56], '(a) 세 층: 여러 띠 → 삼분으로 읽힘', 'l', { anchor: 'start' }), ...mv(elev(b), 2, 25.5), text([2, 38.5], '(b) 세 층: 묶음 → 층마다로 읽힘', 'l', { anchor: 'start' }), ...mv([...elev(c), ax, ...c.holes.filter((h) => h.fill === '문').map((h) => poly(rect(h.x0 - 0.4, 0, h.x1 + 0.4, 2.8), 'zone'))], 2, 2), text([2, 21.8], '(c) 짝수 베이: 축에서 밀린 문', 'l', { anchor: 'start' })];
  fig('F19', 'elevation', 43, 58, sh, `몸통을 바꾸자 뒤집힌 값 ${flips.length}개 가운데 셋. (a) 층마다 창 폭을 달리했지만 층이 셋뿐이라 기단·몸통·머리로 읽힌다 (b) 기둥이 2층 하나만 지나 묶을 층이 없다 (c) 여섯 베이라 문이 축 위에 서지 못한다 [C71].`);
}
// F20 독립성 표
const flat = AXES.flatMap((a) => [...INDEP[a[0]][0]]), cnt = (c) => flat.filter((x) => x === c).length;
check('독립성 표: 축마다 아홉 칸', true, AXES.every((a) => INDEP[a[0]][0].length === AX89.length));
{
  const u = 6, x0 = 24, n = AXES.length, sh = [];
  AX89.forEach((a, j) => { const w = a.split(' '); w.forEach((t, i) => sh.push(text([x0 + j * u + u / 2, n * u + 3 + (w.length - 1 - i) * 3.2 + (j % 2 ? 4.6 : 0)], t, null, { role: 'note' }))); });
  AXES.forEach((a, i) => { const y = (n - 1 - i) * u; sh.push(text([x0 - 1.2, y + u / 2], `${a[2]} ${NUM[i]}`, null, { anchor: 'end' })); [...INDEP[a[0]][0]].forEach((c, j) => { const x = x0 + j * u; sh.push(poly(rect(x + 0.3, y + 0.3, x + u - 0.3, y + u - 0.3), c === '.' ? 'ghost' : c === 'o' ? 'zone' : 'cut')); if (c === 'x') sh.push(line([[x + 1.8, y + 1.8], [x + u - 1.8, y + u - 1.8]], 'accent'), line([[x + 1.8, y + u - 1.8], [x + u - 1.8, y + 1.8]], 'accent')); }); });
  fig('F20', 'diagram', 79, n * u + 13, sh, `입면 축 ${n}개(세로)와 #89 의 형식 축 아홉(가로). 흐린 칸 ${cnt('.')}개는 풀려 있고, 파란 칸 ${cnt('o')}개는 한쪽이 다른 쪽을 끌며, × 칸 ${cnt('x')}개에는 서로 막는 값이 있다. 까닭은 표 7 에 적었다. 우리 판단이다 [C82].`);
}
// F21 겹침 표
{
  const n = FORMS.length, u = 5, x0 = 24, sh = [];
  FORMS.forEach((f, i) => { const y = (n - 1 - i) * u; sh.push(text([x0 - 1.2, y + u / 2], `${f} ${NUM[i]}`, null, { anchor: 'end' }), text([x0 + i * u + u / 2, y + u / 2], NUM[i], null, { role: 'note' })); });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const k = `${FORMS[i]}|${FORMS[j]}`, x = x0 + i * u, y = (n - 1 - j) * u, s = tog.has(k) ? 'zone' : blk.has(k) ? 'cut' : 'ghost'; sh.push(poly(rect(x + 0.25, y + 0.25, x + u - 0.25, y + u - 0.25), s)); if (seen.has(k)) sh.push(circ(x + u / 2, y + u / 2, 0.7, 'accent')); if (s === 'cut') sh.push(line([[x + 1.5, y + 1.5], [x + u - 1.5, y + u - 1.5]], 'accent'), line([[x + 1.5, y + u - 1.5], [x + u - 1.5, y + 1.5]], 'accent')); }
  const lx = 78, ly = (i) => 96 - i * 6.5, sq = (i, r) => poly(rect(lx, ly(i) - 2, lx + 4, ly(i) + 2), r);
  sh.push(sq(0, 'zone'), text([lx + 5.5, ly(0)], '함께 선다', null, { anchor: 'start' }), sq(1, 'zone'), circ(lx + 2, ly(1), 0.7, 'accent'), text([lx + 5.5, ly(1)], '시험 입면에 나옴', null, { anchor: 'start' }), sq(2, 'cut'), line([[lx + 1, ly(2) - 1], [lx + 3, ly(2) + 1]], 'accent'), line([[lx + 1, ly(2) + 1], [lx + 3, ly(2) - 1]], 'accent'), text([lx + 5.5, ly(2)], '한 면에서 막음', null, { anchor: 'start' }), sq(3, 'ghost'), text([lx + 5.5, ly(3)], '정하지 않음', null, { anchor: 'start' }));
  fig('F21', 'diagram', 125, n * u, sh, `형식 ${n}개의 짝 ${nPairs}개. 파란 칸 ${tog.size}개는 한 면에 함께 서는 짝이고, 동그라미 ${seen.size}개는 시험 입면에서 실제로 함께 계산되었다. × 칸 ${blk.size}개는 한 면에서는 막지만 면이나 층 범위나 깊이를 나누면 함께 선다. 흐린 칸 ${nPairs - tog.size - blk.size}개는 정하지 않았다 [C73, C81].`, { wide: true });
}
// F22 겹친 입면 여섯
{
  const cells = mixed.map((x) => [x.n, elev(x.f)]);
  put('F22', cells, `같은 몸통에 형식을 겹친 여섯 입면. 특정 건물을 옮긴 것이 아니다. 계산된 형식은 ${mixed.map((x, i) => `${LET[i]} ${x.forms.join(', ')}`).join(' / ')}. (b)(c)(d)의 파란 칸은 빈 1층, (c)(e)(f)의 파란 선은 앞에 선 켜다 [C73].`);
}
// F23 한 건물 네 면
{
  const Hh = 20, lab = (x, y, a, b) => [text([x, y], a, 'l', { anchor: 'start' }), text([x, y - 2.3], b, null, { anchor: 'start', role: 'accent' })];
  const sh = [...mv(elev(ob.앞), 2, 29), line([[0.9, 29.3], [0.9, 35.2]], 'accent'), line([[0.9, 35.6], [0.9, 48]], 'accent'), ...lab(2, 54.4, '앞면', '3~6층 흩은 창, 1~2층 온 유리'), ...mv(elev(ob.옆), 31, 29), ...lab(31, 54.4, '옆면', '띠창'), ...mv(elev(ob.뒤), 2, 1), ...lab(2, 26.4, '뒷면', '격자 틀 + 발코니 켜'), ...mv(elev(ob.건너), 31, 1), ...lab(31, 26.4, '건너 옆면', '세로띠')];
  fig('F23', 'elevation', 46, 56.5, sh, '한 건물의 네 면(여섯 층). 앞면은 왼쪽 파란 선 둘로 나뉜 층 범위마다, 나머지는 면마다 따로 판정했다. 한 범위에서 막는 짝인 온 유리와 흩은 창이 앞면의 아래와 위에 함께 섰다 [C74].');
}

// ---- 4. 표 ----
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8')), Gd = (id) => art.claims.find((c) => c.id === id)?.grade ?? '?', gs = { 원문확인: '원문', '2차자료': '2차', 추정: '추정' }, ST = { 됨: '지금 됨', 기술자: '기술자 추가', 아직: '아직 못 함' };
const best = (cs) => { const g = cs.split(', ').map(Gd); return gs[['원문확인', '2차자료', '추정'].find((x) => g.includes(x))]; };
const axT = (gi) => { const as = AXES.filter((a) => a[1] === GROUPS[gi]); return { caption: `표 ${gi + 1}. ${GROUPS[gi]} 묶음의 축 ${as.length}개, 값 ${as.flatMap((a) => a[4]).length}개. 판정 칸은 지금 되는지와 식이고, 등급은 값의 뜻을 받치는 근거에만 걸린다. 문턱 숫자는 ${gi === 1 ? '0.6 을 빼면 ' : ''}시험값이다 [C80].`, head: ['값', '정의', '판정', '근거·등급'], rows: as.flatMap((a) => [[`**${NUM[AXN[a[0]]]} ${a[2]}**`, `**${a[3]}**`, '', ''], ...a[4].map(([n, d, f, s, c]) => [n, d, `${ST[s]}: ${f}`, `${best(c)} [${c}]`])]) }; };
const axName = (k) => AXES[AXN[k]][2];
const TABLES = {
  ...Object.fromEntries(GROUPS.map((_, i) => [`a${i}`, axT(i)])),
  flips: { caption: `표 6. 몸통을 바꾸었을 때 뒤집힌 값 ${flips.length}개. 나머지 ${nBody - flips.length}개는 그대로였다.`, head: ['몸통', '축', '뜻한 값 → 계산한 값'], rows: flips.map((f) => [f.body, axName(f.axis), `${f.want} → **${f.got}**`]) },
  indep: { caption: '표 7. 입면 축이 #89 의 축과 엮이거나 막는 까닭. 적지 않은 축과는 풀려 있다고 보았다(우리 판단).', head: ['입면 축', '엮인 #89 축과 까닭'], rows: AXES.map((a) => [`${NUM[AXN[a[0]]]} ${a[2]}`, INDEP[a[0]][1]]) },
  blocked: { caption: `표 8. 막는 짝 ${blk.size}개. 모두 면, 층 범위, 깊이를 나누면 한 건물에 함께 설 수 있다고 보았다.`, head: ['짝', '왜 막나', '이렇게 나누면 풀린다'], rows: BLOCKED.map(([a, b, k, w, s, c]) => [`${a} × ${b}`, `${k}: ${w} [${c}]`, s]) },
  together: { caption: `표 9. 함께 서는 짝 ${tog.size}개. C73 은 시험 입면에서 함께 계산된 것, C81 은 우리 판단, 나머지 번호는 문헌이다.`, head: ['짝', '어떻게', '걸리는 범위'], rows: TOGETHER.map(([a, b, w, s, c]) => [`${a} + ${b}`, `${w} [${c}]`, s]) },
  sentences: { caption: '표 10. 형식마다 액션 문장 한 줄. 동사는 이미 있는 것(놓기, 덧붙이기, 뚫기, 옮기기, 합치기)을 먼저 썼다. "면 F"는 아직 없는 이름이지만 모든 줄에 걸리므로 모자란 것으로 따로 세지 않았다.', head: ['형식', '문장', '모자란 것'], rows: SENTENCES.map(([f, s, k, l]) => [f, s, k === '적힘' ? '없음' : `**${k}**: ${l}`]) },
};
check('문장: 형식마다 한 줄', FORMS, SENTENCES.map((s) => s[0]));
check('문장: "~일 때, ~한다" 꼴', 0, SENTENCES.filter((s) => !/때,/.test(s[1]) || !/다(\(.*\))?\.$/.test(s[1])).length);
check('표의 근거 번호가 모두 있음', [], [...new Set([...AXES.flatMap((a) => a[4].map((v) => v[4])), ...TOGETHER.map((x) => x[4]), ...BLOCKED.map((x) => x[5])].flatMap((c) => c.split(', ')))].filter((c) => Gd(c) === '?'));

// ---- 5. 글에 넣기 ----
const g = (k) => art.claims.filter((c) => c.grade === k).length, own = art.claims.filter((c) => c.source === 'S90').length, repo = art.claims.filter((c) => c.grade === '원문확인' && /^S8\d$/.test(c.source)).length, st = (k) => AXES.flatMap((a) => a[4]).filter((v) => v[3] === k).length, sk = (k) => SENTENCES.filter((s) => s[2] === k).length;
const vars = { nAx: AXES.length, nTest: base.length, okBase: base.filter((r) => r.want === r.got).length, nBody, okBody: nBody - flips.length, flip: flips.length, vOk: st('됨'), vDesc: st('기술자'), vNot: st('아직'), sh15: pct(shade(1.5, 1.6, 0.15)), sh60: pct(shade(1.5, 1.6, 0.6)), nForms: FORMS.length, nPairs, nTog: tog.size, nBlk: blk.size, nFree: nPairs - tog.size - blk.size, nSeen: seen.size, bMean: cause('뜻'), bSeat: cause('자리'), bHide: cause('가림'), bThick: cause('두께'), sOk: sk('적힘'), sD: sk('기술자'), sN: sk('명사'), sR: sk('관계'), sV: sk('동사'), cells: flat.length, cFree: cnt('.'), cTie: cnt('o'), cBlk: cnt('x'), above: base.find((r) => r.want === '앞만 다름').above, faceA: base[0].m.face, rLow: pct(base.find((r) => r.axis === 'ratio' && r.want === '닫힘').m.ratio), rHigh: pct(base.find((r) => r.axis === 'ratio' && r.want === '열림').m.ratio), nClaims: art.claims.length, g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'), own, repo, ext1: g('원문확인') - own - repo };
vars.nChecks = checks.length; vars.mixMin = Math.min(...mixed.map((x) => x.forms.length)); vars.mixMax = Math.max(...mixed.map((x) => x.forms.length));
const compact = (o, keys) => { const s = JSON.stringify({ ...o, ...Object.fromEntries(keys.map((k) => [k, `@@${k}`])) }, null, 1); return keys.reduce((t, k) => t.replace(`"@@${k}"`, () => `[\n${o[k].map((x) => JSON.stringify(x)).join(',\n')}\n]`), s) + '\n'; };
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: TABLES[x.tableFrom] } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
writeFileSync(join(DIR, 'data.json'), compact({ ...fill(art), figures }, ['figures']));
writeFileSync(join(DIR, 'results.json'), compact({ thresholds: T, checks, vars, bodies: [{ name: BODY.name, rows: base }, ...others], flips, shade: { 0: 0, 0.15: r2(shade(1.5, 1.6, 0.15)), 0.6: r2(shade(1.5, 1.6, 0.6)) }, mixed: mixed.map(({ n, r, forms }) => ({ name: n, forms, values: r.v, measures: r.m })), building: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, p.v])), overlap: { seen: Object.fromEntries(seen) } }, ['checks', 'bodies', 'mixed']));
const bad = checks.filter((c) => !c.pass);
for (const c of bad) console.log('실패', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
if (process.argv.includes('--vars')) console.log(JSON.stringify(vars));
if (bad.length) process.exitCode = 1;
