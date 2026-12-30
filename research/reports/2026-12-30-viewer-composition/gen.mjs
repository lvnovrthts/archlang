#!/usr/bin/env node
// #173 보고서 자료 만들기: measure.json(compare.mjs 가 잰 구도 값)과 뷰어의 심는 자리·선 위계 값에서 도판을 만들고 data.json 을 쓴다.
// 사용법(저장소 뿌리에서): node research/reports/2026-12-30-viewer-composition/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-30-viewer-composition
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('./', import.meta.url), M = JSON.parse(readFileSync(new URL('measure.json', here), 'utf8')), main = readFileSync(new URL('viewer/main.js', here), 'utf8');
const pick = (name) => JSON.parse(main.match(new RegExp(name + ' = (\\[\\[.*?\\]\\]);'))[1]);
const FEW = pick('TREES_FEW'), T161 = pick('TREES161'), MORE = JSON.parse(main.match(/TREES_MANY = \[\.\.\.TREES_FEW, (.*?)\];/)[1].replace(/^/, '[') + ']'), R = +main.match(/SCENE_R = (\d+)/)[1];
const SP = [{ W: 10, n: '느티' }, { W: 5.8, n: '단풍' }, { W: 6.6, n: '소나무' }, { W: 3.8, n: '자작' }, { W: 4.8, n: '메타' }, { W: 5, n: '이팝' }]; // viewer/tree.js SPECIES 의 폭
const X0 = -0.6, X1 = 24.6, Y0 = -0.6, Y1 = 12.6, CX = 12, CY = 6;
const by = (tag) => M.filter((e) => e.tag === tag).sort((a, b) => a.dir - b.dir), m161 = by('161'), m173 = by('173'), mMany = by('173-many');
const r2 = (v) => Math.round(v * 100) / 100, min = (a, f) => Math.min(...a.map(f)), max = (a, f) => Math.max(...a.map(f));
const circle = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, k) => [r2(cx + Math.cos(k * 2 * Math.PI / n) * r), r2(cy + Math.sin(k * 2 * Math.PI / n) * r)]);

// F1 구도 규칙(평면). 좌표를 건물 남서 모서리 기준으로 옮겨 양수로 둔다
const mv = (p) => [r2(p[0] + 25 - CX), r2(p[1] + 25 - CY)]; // 장면 원의 중심을 (25, 25) 로
const planPanel = (title, trees, ghost, ring) => ({ title, width: 50, height: 50, shapes: [
  ...(ring ? [{ kind: 'polygon', points: circle(CX, CY, R).map(mv), role: 'zone', label: '장면 원 R ' + R + ' m', labelAt: mv([CX, CY - R + 2.2]) }] : []),
  { kind: 'polygon', points: [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]].map(mv), role: 'mass', label: '집' },
  { kind: 'polyline', points: [[X0, Y1], [X0, Y0], [X1, Y0]].map(mv), role: 'accent' },
  ...trees.map(([i, x, y, k, g]) => ({ kind: 'circle', at: mv([x, y]), r: r2(SP[i].W * k / 2), role: g < 0 ? 'accent' : 'beyond' })),
  ...(ghost || []).map(([i, x, y, k]) => ({ kind: 'circle', at: mv([x, y]), r: r2(SP[i].W * k / 2), role: 'ghost' })),
  { kind: 'arrow', points: [mv([-11, -11]), mv([-2.5, -2.5])], text: '처음 시점', textAt: [9, 2.5], role: 'note' },
] });
const F1 = { id: 'F1', view: 'plan', wide: true, units: 'm', caption: '나무의 수와 자리(평면, 같은 축척). 가운데 상자가 25.2 × 13.2 m 의 건물, 굵은 선은 처음 시점(남서에서 봄)의 앞 두 면, 원은 나무의 수관 폭이다(주인공 나무는 강조선). (a) #161 의 열 그루: 앞 두 면 앞과 모서리 바깥에 고루 퍼져 화면 틀을 넘는다. (b) #173 나무 적게: 세 그루를 처음 시점의 옆과 뒤, 모서리 대각선 바깥에 두고 모두 장면 원 안에 넣는다. (c) 나무 많게: 같은 원 안에 네 그루를 더한다(흐린 원은 적게의 세 그루). 화면은 장면 원을 잡으므로 돌려도 원 밖으로 나가는 것이 없다. 근거 [C3, C8, C9].',
  panels: [planPanel('#161 열 그루', T161, null, true), planPanel('#173 적게 세 그루', FEW, null, true), planPanel('#173 많게 일곱 그루', MORE, FEW, true)] };

// F2 선 위계. 휴대폰(s 8.8 px/m, 배율 2.6)과 가까이(s 30)에서 단계별 굵기(CSS px). 막대 높이 = 굵기 × 1 m
const hl161 = (s) => Math.max(0.8, Math.min(1.5, s / 26)), hatch161 = (s) => Math.max(0.5, Math.min(0.8, s / 50));
const TIER = [0, 1, 0.7, 0.44, 0.36, 0.25], FLOOR = [0, 3, 2.2, 1.6, 1.3, 1], base = (s) => Math.max(1.5, Math.min(2.6, s / 6)), LW = (k, s, d = 2.6) => Math.max(TIER[k] * base(s), FLOOR[k] / d);
const rows161 = (s) => [['외곽', hl161(s)], ['모서리·창', hl161(s) * 0.6], ['층선', hl161(s) * 0.45], ['나무 외곽', hl161(s) * 0.6], ['해칭', hatch161(s)]];
const rows173 = (s) => [['외곽', LW(1, s)], ['모서리·창', LW(2, s)], ['층선', LW(3, s)], ['나무 외곽', LW(4, s)], ['해칭', LW(5, s)]];
const bars = (title, rows) => ({ title, width: 14, height: 12, shapes: rows.flatMap(([n, w], i) => { const y = 10.5 - i * 2.2, h = r2(w); return [{ kind: 'polygon', points: [[4.2, y], [13, y], [13, r2(y + h)], [4.2, r2(y + h)]], role: i === 0 ? 'accent' : 'cut' }, { kind: 'text', at: [0, r2(y + 0.2)], text: n + ' ' + w.toFixed(2), size: 's', anchor: 'start', role: 'note' }]; }) });
const F2 = { id: 'F3', view: 'diagram', wide: true, caption: '선 위계표. 막대의 두께가 선 굵기(CSS px)이고 위에서부터 위계 1 ~ 5 다. 기둥 사이·창 구멍은 #161 에서 houseLine × 0.6, 해칭은 따로 된 식이다. (a) #161, 휴대폰(화면 1 m = 8.8 px): 외곽과 모서리가 같은 굵기이고 해칭(0.50)이 층선(0.36)보다 굵어 위계가 뒤집힌다. (b) #173, 같은 화면: 집 외곽(실루엣) 1.50 > 모서리·창 1.05 > 층선 0.66 > 나무 외곽 0.54 > 해칭·속선 0.38. (c) #173, 가까이(1 m = 30 px): 모두 같은 비로 굵어진다. 근거 [C1, C4, C11].',
  panels: [bars('#161 휴대폰', rows161(8.82)), bars('#173 휴대폰', rows173(8.82)), bars('#173 가까이', rows173(30))] };

// F3 여덟 방향의 집 몫과 화면 배율
const sx = (d) => 2 + d * 3, line = (arr, f, k, role, label) => ({ kind: 'polyline', points: arr.map((e) => [sx(e.dir), r2(f(e) * k)]), role, label, labelAt: [sx(7) + 0.4, r2(f(arr[7]) * k)] });
const axis = (top, ticks, unit) => [{ kind: 'polyline', points: [[1, 0], [24, 0]], role: 'grid' }, ...ticks.map((t) => ({ kind: 'polyline', points: [[1, t[0]], [24, t[0]]], role: 'grid' })), ...ticks.map((t) => ({ kind: 'text', at: [0.6, t[0]], text: t[1], size: 's', anchor: 'end', role: 'note' })), ...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => ({ kind: 'text', at: [sx(d), -0.9], text: 'd' + d, size: 's', anchor: 'middle', role: 'note' })), { kind: 'text', at: [1, top], text: unit, size: 's', anchor: 'start', role: 'note' }];
const F3 = { id: 'F2', view: 'diagram', wide: true, caption: '돌려도 집의 몫이 지켜지나. 가로는 처음 시점에서 45도씩 돌린 여덟 방향(d0 ~ d7), 휴대폰 화면(412 × 459 CSS px). (a) 집 실루엣의 가로 폭이 화면 폭에서 차지하는 몫. #161 은 0.51 ~ 0.71 로 출렁이고 가로 여백이 한쪽 0.11 까지 줄어든다. #173 은 0.37 ~ 0.60 이고 좌우 여백이 언제나 같다(0.20 이상). (b) 화면 1 m 의 화소 수. #161 은 방향마다 8.0 ~ 12.6 으로 바뀌어 돌릴 때 집이 커졌다 작아진다. #173 은 장면 원을 잡아 8.82 로 같다. 근거 [C5, C8].',
  panels: [
    { title: '집 가로 몫(×10)', width: 27, height: 9, shapes: [...axis(8.4, [[2, '0.2'], [4, '0.4'], [6, '0.6'], [8, '0.8']], '몫'), line(m161, (e) => e.house.w, 10, 'ghost', '#161'), line(m173, (e) => e.house.w, 10, 'accent', '#173')] },
    { title: '1 m 의 화소(÷2)', width: 27, height: 9, shapes: [...axis(8.4, [[2, '4'], [4, '8'], [6, '12']], 'px/m'), line(m161, (e) => e.s, 0.5, 'ghost', '#161'), line(m173, (e) => e.s, 0.5, 'accent', '#173')] },
  ] };

// F4 잘림과 가림
const barSet = (sets, f, k) => sets.flatMap(([arr, role], j) => arr.map((e) => { const x = sx(e.dir) - 1 + j * 0.7, h = r2(Math.max(0.05, f(e) * k)); return { kind: 'polygon', points: [[x, 0], [r2(x + 0.6), 0], [r2(x + 0.6), h], [x, h]], role }; }));
const legend = (y) => [['#161', 'ghost'], ['#173 적게', 'accent'], ['#173 많게', 'cut']].map(([t, role], j) => ({ kind: 'text', at: [3 + j * 7, y], text: t + (j === 0 ? ' (흐림)' : j === 1 ? ' (강조)' : ' (진함)'), size: 's', anchor: 'start', role: 'note' }));
const F4 = { id: 'F4', view: 'diagram', wide: true, caption: '화면 끝에서 잘린 나무와 집을 가린 몫. 방향마다 막대 셋: #161(흐림), #173 나무 적게(강조), 나무 많게(진함). (a) 수관이 화면 끝에 닿거나 넘는 나무 수. #161 은 여덟 방향 중 여섯에서 1 ~ 2 그루가 잘리고, 화초도 많게는 22 포기가 걸린다. #173 은 적게·많게 모두 0. (b) 집보다 앞에 그려지는 나무가 집 실루엣을 가린 몫(%). #161 은 최대 15.9 %, #173 적게 최대 8.3 %, 많게 최대 12.5 %. 근거 [C6, C7, C9, C10].',
  panels: [
    { title: '잘린 나무(그루)', width: 27, height: 9, shapes: [...axis(8.4, [[2, '1'], [4, '2'], [6, '3']], '그루'), ...barSet([[m161, 'ghost'], [m173, 'accent'], [mMany, 'cut']], (e) => e.treesCut, 2), ...legend(7.6)] },
    { title: '가린 몫(%)', width: 27, height: 9, shapes: [...axis(8.4, [[2, '5'], [4, '10'], [6, '15']], '%'), ...barSet([[m161, 'ghost'], [m173, 'accent'], [mMany, 'cut']], (e) => e.covered * 100, 0.4), ...legend(7.6)] },
  ] };

const cut161 = m161.filter((e) => e.treesCut > 0).length, cov = (a) => (max(a, (e) => e.covered) * 100).toFixed(1);
const facts = { s161: [min(m161, (e) => e.s), max(m161, (e) => e.s)], w161: [min(m161, (e) => e.house.w), max(m161, (e) => e.house.w)], side161: min(m161, (e) => Math.min(e.house.left, e.house.right)), w173: [min(m173, (e) => e.house.w), max(m173, (e) => e.house.w)], side173: min(m173, (e) => Math.min(e.house.left, e.house.right)), top173: min(m173, (e) => e.house.top), bot173: min(m173, (e) => e.house.bottom), pcut161: max(m161, (e) => e.plantsCut) };
console.log(JSON.stringify({ facts, cut161, cov161: cov(m161), cov173: cov(m173), covMany: cov(mMany), s173: [...new Set(m173.map((e) => e.s))] }));

const data = JSON.parse(readFileSync(new URL('text.json', here), 'utf8'));
data.figures = [F1, F3, F2, F4]; // 본문에 나오는 차례: 구도(F1, F2) → 선 위계(F3) → 잘림·가림(F4)
writeFileSync(new URL('data.json', here), JSON.stringify(data, null, 1) + '\n');
console.log('data.json 씀');
