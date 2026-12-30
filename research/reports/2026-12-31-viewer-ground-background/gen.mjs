#!/usr/bin/env node
// #180 보고서 자료 만들기: measure.json(compare.mjs·grid.mjs 로 잰 값)과 뷰어의 땅 값(viewer/ground.js GROUND)에서 도판을 만들고 data.json 을 쓴다.
// 사용법(저장소 뿌리에서): node research/reports/2026-12-31-viewer-ground-background/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-31-viewer-ground-background
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('./', import.meta.url), M = JSON.parse(readFileSync(new URL('measure.json', here), 'utf8')), G = readFileSync(new URL('viewer/ground.js', here), 'utf8');
const R = +G.match(/R: (\d+)/)[1], SQ = JSON.parse(G.match(/SQ: (\[.*?\])/)[1]), TH = +G.match(/TH: ([\d.]+)/)[1];
const r2 = (v) => Math.round(v * 100) / 100, CX = 12, CY = 6, X0 = -0.6, X1 = 24.6, Y0 = -0.6, Y1 = 12.6;
const circle = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, k) => [r2(cx + Math.cos(k * 2 * Math.PI / n) * r), r2(cy + Math.sin(k * 2 * Math.PI / n) * r)]);
const by = (arr, tag) => arr.filter((e) => e.tag === tag).sort((a, b) => a.dir - b.dir), c173 = by(M.color, '173'), c180 = by(M.color, '180'), cm180 = by(M.mono, '180');

// F1 땅을 끝내는 네 방법(옆에서 본 단면 그림, 같은 축척). 판의 반지름 20 m, 두께 판 1 m
const sideBase = (title, body) => ({ title, width: 50, height: 16, shapes: [{ kind: 'polygon', points: [[20, 5], [32, 5], [32, 13], [20, 13]], role: 'mass', label: '집' }, ...body] });
const F1 = { id: 'F1', view: 'diagram', wide: true, caption: '땅을 끝내는 네 방법(옆에서 본 모식, 같은 축척). 가운데 상자가 집, 가로선이 땅이다. (a) 반듯한 판: 대지 경계를 직사각형으로 긋는다. 우리 장면을 다 담으면 가로 42 m, 세로 31 m 가 되어, 돌려도 화면에 들어오게 하려면 화면이 반지름 26 m 의 원을 잡아야 한다. (b) 둥근 판: 반지름 20 m 의 원판, 끝에 땅 선(선 위계 5단) 하나. (c) 흐려짐: 판의 바깥 20 % 에서 땅이 배경으로 옅어진다(지도의 페더링·비네트 [C7, C8]). (d) 두께 판: 둥근 판에 1 m 두께의 옆면(단면)을 붙여 모형 받침처럼 끝낸다 [C10]. 근거 [C1~C12].',
  panels: [
    sideBase('반듯한 판', [{ kind: 'polyline', points: [[2, 5], [48, 5]], role: 'cut' }, { kind: 'polyline', points: [[2, 4], [2, 6]], role: 'note' }, { kind: 'polyline', points: [[48, 4], [48, 6]], role: 'note' }, { kind: 'dim', points: [[2, 2], [48, 2]], text: '42 m' }]),
    sideBase('둥근 판', [{ kind: 'polyline', points: [[6, 5], [46, 5]], role: 'cut' }, { kind: 'dim', points: [[6, 2], [46, 2]], text: '40 m' }]),
    sideBase('흐려짐', [{ kind: 'polyline', points: [[14, 5], [38, 5]], role: 'cut' }, { kind: 'polyline', points: [[6, 5], [14, 5]], role: 'ghost' }, { kind: 'polyline', points: [[38, 5], [46, 5]], role: 'ghost' }, { kind: 'text', at: [7, 6.5], text: '옅어짐', size: 's', anchor: 'start', role: 'note' }]),
    sideBase('두께 판', [{ kind: 'polygon', points: [[6, 5], [46, 5], [46, 3], [6, 3]], role: 'accent', label: '단면 1 m', labelAt: [26, 1] }]),
  ] };

// F2 평면: #173 의 장면 원(22 m)과 잔디 사각형, #180 의 땅 판(20 m)과 반듯한 판, 옮긴 나무
const mv = (p) => [r2(p[0] + 30 - CX), r2(p[1] + 30 - CY)], rect = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(mv);
const LAWN = [[-12.5, -1.6, 1.6, 23.5], [-1.6, 37, 14.2, 23.5], [26, 37, -1.2, 14.2]], house = { kind: 'polygon', points: rect([X0, X1, Y0, Y1]), role: 'mass', label: '집' };
const MOVED = [[[28.8, 3], [27.8, 3.5], 3.6], [[-3.5, 15], [-2.8, 14.2], 2.5], [[27.5, 15], [26.6, 14.4], 2.4], [[29.5, 10], [28.6, 9.4], 1.8]];
const F2 = { id: 'F2', view: 'plan', wide: true, units: 'm', caption: '땅의 범위(평면, 같은 축척). (a) #173: 화면이 잡는 장면 원(반지름 22 m) 밖으로 잔디 사각형(흐린 선)이 나가 있어, 화면 끝에서 잘린다. (b) #180: 땅을 반지름 20 m 의 판 하나로 끝내고(강조선), 잔디·포장·화단·길을 모두 그 안으로 자른다. 수관 끝이 20 m 를 넘던 나무 넷을 0.8 ~ 1.2 m 안으로 옮겼다(흐린 원이 옛 자리). (c) 반듯한 판: 같은 것을 담는 직사각형(42 × 31 m)은 대각선 반지름이 26 m 라, 돌려도 들어오게 하면 집이 14 % 작아진다. 근거 [C13, C16, C19].',
  panels: [
    { title: '#173 장면 원 22 m', width: 60, height: 60, shapes: [{ kind: 'polygon', points: circle(CX, CY, 22).map(mv), role: 'zone', label: '화면이 잡는 원', labelAt: mv([CX, CY - 19.5]) }, ...LAWN.map((q) => ({ kind: 'polygon', points: rect(q), role: 'ghost' })), house] },
    { title: '#180 땅 판 20 m', width: 60, height: 60, shapes: [{ kind: 'polygon', points: circle(CX, CY, R).map(mv), role: 'accent', label: '땅 판', labelAt: mv([CX, CY - 17.5]) }, house, ...MOVED.flatMap(([a, b, w]) => [{ kind: 'circle', at: mv(a), r: w, role: 'ghost' }, { kind: 'circle', at: mv(b), r: w, role: 'beyond' }])] },
    { title: '반듯한 판', width: 60, height: 60, shapes: [{ kind: 'polygon', points: circle(CX, CY, r2(Math.hypot(...SQ))).map(mv), role: 'zone', label: '원 26 m', labelAt: mv([CX, CY - 24]) }, { kind: 'polygon', points: rect([CX - SQ[0], CX + SQ[0], CY - SQ[1], CY + SQ[1]]), role: 'accent' }, house] },
  ] };

// F3 화면 끝에서 잘린 땅(CSS px): #173 잔디 / #180 땅 판, 여덟 방향
const sx = (d) => 2 + d * 3;
const axis = (top, ticks, unit) => [{ kind: 'polyline', points: [[1, 0], [24, 0]], role: 'grid' }, ...ticks.map((t) => ({ kind: 'polyline', points: [[1, t[0]], [24, t[0]]], role: 'grid' })), ...ticks.map((t) => ({ kind: 'text', at: [0.6, t[0]], text: t[1], size: 's', anchor: 'end', role: 'note' })), ...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => ({ kind: 'text', at: [sx(d), -0.9], text: 'd' + d, size: 's', anchor: 'middle', role: 'note' })), { kind: 'text', at: [1, top], text: unit, size: 's', anchor: 'start', role: 'note' }];
const bar = (d, j, h, role) => { const x = sx(d) - 0.8 + j * 0.9, y = r2(Math.max(0.06, h)); return { kind: 'polygon', points: [[r2(x), 0], [r2(x + 0.8), 0], [r2(x + 0.8), y], [r2(x), y]], role }; };
const F3 = { id: 'F3', view: 'diagram', wide: true, caption: '땅이 화면 끝에서 잘리나. 가로는 처음 시점에서 45도씩 돌린 여덟 방향(d0 ~ d7), 휴대폰 화면(412 × 459 CSS px). 막대는 땅이 화면 밖으로 나간 거리(CSS px). (a) 컬러, 흐린 막대 #173 의 잔디: 여덟 중 여섯 방향에서 37 ~ 60 px 넘친다. (b) 흑백, 흐린 막대 #173 의 화단 선: d0·d4 에서 6 px 넘친다(잔디 테두리는 #173 이 뺐다). 강조 막대 #180 의 땅 판: 흑백·컬러, 여덟 방향 모두 0 이고 판의 좌우 끝이 화면 끝에서 8 px 안쪽에 있다. 근거 [C13, C14].',
  panels: [['컬러: 잔디', M.lawn173, '#173 잔디(흐림)'], ['흑백: 화단 선', M.beds173, '#173 화단 선(흐림)']].map(([title, old, lab], k) => ({ title: title + '(px ÷ 10)', width: 27, height: 8, shapes: [...axis(7.4, [[2, '20'], [4, '40'], [6, '60']], 'px'), ...old.flatMap((v, d) => [bar(d, 0, v / 10, 'ghost'), bar(d, 1, ((k ? cm180 : c180)[d].ground?.over || 0) / 10, 'accent')]), { kind: 'text', at: [3, 7.2], text: lab, size: 's', anchor: 'start', role: 'note' }, { kind: 'text', at: [14, 7.2], text: '#180 땅 판(강조)', size: 's', anchor: 'start', role: 'note' }] })) };

// F4 집의 크기를 되찾다: 가로 몫과 1 m 의 화소
const line = (arr, f, k, role, label) => ({ kind: 'polyline', points: arr.map((e) => [sx(e.dir), r2(f(e) * k)]), role, label, labelAt: [sx(7) + 0.4, r2(f(arr[7]) * k)] });
const F4 = { id: 'F4', view: 'diagram', wide: true, caption: '집의 크기를 얼마나 되찾았나. (a) 집 실루엣의 가로 폭이 화면 폭에서 차지하는 몫. #173(흐림) 0.37 ~ 0.60 → #180(강조) 0.41 ~ 0.68. (b) 화면 1 m 의 화소. 8.82 → 9.90 으로 12 % 커졌고, 돌려도 같다(원을 잡기 때문). 늘어난 몫의 절반쯤은 땅의 반지름을 22 에서 20 m 로 줄인 데서(10 %), 나머지는 좌우 여백을 12 에서 8 px 로 줄인 데서(2 %) 왔다. 반듯한 판을 고르면 7.59 로 #173 보다도 14 % 작아진다. 근거 [C15, C16].',
  panels: [
    { title: '집 가로 몫(×10)', width: 27, height: 9, shapes: [...axis(8.4, [[2, '0.2'], [4, '0.4'], [6, '0.6'], [8, '0.8']], '몫'), line(c173, (e) => e.house.w, 10, 'ghost', '#173'), line(c180, (e) => e.house.w, 10, 'accent', '#180')] },
    { title: '1 m 의 화소(÷2)', width: 27, height: 9, shapes: [...axis(8.4, [[2, '4'], [4, '8'], [6, '12']], 'px/m'), line(c173, (e) => e.s, 0.5, 'ghost', '#173'), line(c180, (e) => e.s, 0.5, 'accent', '#180'), { kind: 'polyline', points: [[sx(0), r2(7.59 * 0.5)], [sx(7), r2(7.59 * 0.5)]], role: 'beyond', label: '반듯한 판', labelAt: [sx(7) + 0.4, r2(7.59 * 0.5)] }] },
  ] };

const data = JSON.parse(readFileSync(new URL('text.json', here), 'utf8'));
data.figures = [F1, F2, F3, F4];
const place = { '무엇이 잘렸나': 'F2', '땅과 배경을 끝내는 열두 가지': 'F1', '뷰어에 넣은 것과 집의 크기': ['F3', 'F4'] };
for (const sec of data.sections) { const f = place[sec.title]; if (!f) continue; for (const id of [].concat(f)) { const at = sec.body.findIndex((p) => typeof p === 'string' && p.includes(id)); sec.body.splice(at < 0 ? sec.body.length : at + 1, 0, { figure: id }); } }
writeFileSync(new URL('data.json', here), JSON.stringify(data, null, 1) + '\n');
console.log('data.json 씀', { R, SQ, TH, s173: c173[0].s, s180: c180[0].s, w173: c173.map((e) => e.house.w), w180: c180.map((e) => e.house.w), cov: Math.max(...c180.map((e) => e.covered)) });
