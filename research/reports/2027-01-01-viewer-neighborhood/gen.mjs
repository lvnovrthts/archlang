#!/usr/bin/env node
// #185 보고서 자료 만들기: measure.json(shoot.mjs 로 잰 값)과 viewer/hood.js(동네, 흐림 범위)에서 도판을 만들고 text.json 과 합쳐 data.json 을 쓴다.
// 사용법(저장소 뿌리에서): node research/reports/2027-01-01-viewer-neighborhood/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-01-viewer-neighborhood
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('./', import.meta.url), M = JSON.parse(readFileSync(new URL('measure.json', here), 'utf8'));
const H = new Function('CX', 'CY', 'window', readFileSync(new URL('viewer/hood.js', here), 'utf8') + '; return { RANGES, HOOD, ROADS, LOTS, FLOOR_H, PARA, boxesOf };')(12, 6, {});
const r2 = (v) => Math.round(v * 100) / 100, CX = 12, CY = 6, X0 = -0.6, X1 = 24.6, Y0 = -0.6, Y1 = 12.6;
const ROAD = [-200, 200, -13.8, -9.6], WALK = [-200, 200, -9.6, -8], ALLROADS = [[...ROAD, 0], [...WALK, 1], ...H.ROADS];
const circle = (cx, cy, r, n = 64) => Array.from({ length: n }, (_, k) => [r2(cx + Math.cos(k * 2 * Math.PI / n) * r), r2(cy + Math.sin(k * 2 * Math.PI / n) * r)]);
const rows = (q) => M.rows.filter((r) => Object.entries(q).every(([k, v]) => r[k] === v)).sort((a, b) => a.dir - b.dir);
const near = (b) => Math.hypot(Math.max(b[0] - CX, 0, CX - b[1]), Math.max(b[2] - CY, 0, CY - b[3]));

// F1 가정한 동네(평면). 창 [-50, 76] × [-36, 50] 을 원점으로 옮긴다
const OX = 50, OY = 36, mv = ([x, y]) => [r2(x + OX), r2(y + OY)], clipR = ([a, b, c, d]) => [Math.max(a, -50), Math.min(b, 76), Math.max(c, -36), Math.min(d, 50)], rect = (q) => { const [a, b, c, d] = clipR(q); return [[a, c], [b, c], [b, d], [a, d]].map(mv); };
const house = (f = mv) => ({ kind: 'polygon', points: [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]].map(f), role: 'mass', label: '집 5층' });
const hoodShapes = (f, rect2, show = () => true) => H.HOOD.filter(show).flatMap((b) => H.boxesOf(b).filter((x) => x[4] === 0).map((x, k) => ({ kind: 'polygon', points: rect2([x[0], x[1], x[2], x[3]]), role: 'beyond', ...(k === 0 ? { label: b[4] + '층', labelAt: f([(b[0] + b[1]) / 2, (b[2] + b[3]) / 2]) } : {}) })));
const F1 = { id: 'F1', view: 'plan', wide: true, units: 'm', caption: '가정한 동네(평면, 실제 주소가 아니다). 가운데 굵은 상자가 우리 집(5층 근생, 25.2 × 13.2 m), 둘레의 상자가 이웃 열여덟 채(2 ~ 5층, 숫자는 층수)다. 남쪽은 보도 딸린 길(차도 4.2 m), 서·북·동은 4 m 골목, 점선은 필지 경계다. 꼴은 상자, 북쪽 끝 층을 3 m 물린 계단형(정북 일조 사선을 흉내 낸 것 [C9]), ㄱ자 셋이다. 이웃은 땅에 닿는 바닥만 그렸다. 근거 [C9, C21].',
  width: 126, height: 86, shapes: [...ALLROADS.filter((r) => !r[4]).map((r) => ({ kind: 'polygon', points: rect(r), role: 'space' })), ...H.LOTS.map((l) => ({ kind: 'polygon', points: rect(l), role: 'grid' })), ...hoodShapes(mv, rect), house(), { kind: 'text', at: mv([-46, -12.4]), text: '남쪽 길', size: 's', anchor: 'start', role: 'note' }, { kind: 'text', at: mv([60, 27.4]), text: '북쪽 골목', size: 's', anchor: 'start', role: 'note' }, { kind: 'arrow', points: [mv([70, 40]), mv([70, 47])], role: 'note', label: '북' }] };

// F2 흐림의 범위 셋(평면, 같은 축척). 화면 폭이 잡는 원(강조), 흐림 시작(영역), 흐림 끝(흐린 원), 그려지는 이웃
const P2 = ([x, y]) => [r2(x - CX + 70), r2(y - CY + 70)], rect2 = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(P2);
const F2 = { id: 'F2', view: 'plan', wide: true, units: 'm', caption: '흐림의 범위 셋(평면, 같은 축척, 건물 중심에서 잰 반지름). 강조 원은 화면 폭이 잡는 원(#180 의 땅 판 20 m 자리), 안쪽 영역은 땅과 이웃이 온전히 보이는 곳, 바깥 흐린 원은 흐림이 끝나 배경만 남는 곳이다. 좁게는 24 m 에서 흐리기 시작해 38 m 에서 끝나고 화면이 22 m 를 잡는다. 중간은 28 ~ 50 m 에 25 m, 넓게는 34 ~ 68 m 에 29 m 다. 흐림 끝 안에 걸리는 이웃만 그린다(좁게 12채, 중간 17채, 넓게 18채). 근거 [C12, C13].',
  panels: H.RANGES.map((R) => ({ title: `${R.name} ${R.fade[0]}~${R.fade[1]} m`, width: 140, height: 140, shapes: [{ kind: 'polygon', points: circle(CX, CY, R.fade[1]).map(P2), role: 'ghost' }, { kind: 'polygon', points: circle(CX, CY, R.fade[0]).map(P2), role: 'zone' }, { kind: 'polygon', points: circle(CX, CY, R.frame).map(P2), role: 'accent', label: '화면 ' + R.frame + ' m', labelAt: P2([CX, CY - R.frame - 4]) }, ...hoodShapes(P2, rect2, (b) => near(b) < R.fade[1] - 0.5).map((s) => ({ ...s, label: undefined, labelAt: undefined })), house(P2)] })) };

// F3 이웃의 그림 셋(축측 모식). 같은 3층 상자를 세 방식으로
const ax = ([x, y, z]) => [r2(10 + x * 0.87 - y * 0.87), r2(4 + x * 0.5 + y * 0.5 + z)];
const boxFaces = (w, d, h) => ({ top: [[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]].map(ax), left: [[0, d, 0], [0, 0, 0], [0, 0, h], [0, d, h]].map(ax), right: [[0, 0, 0], [w, 0, 0], [w, 0, h], [0, 0, h]].map(ax) });
const BX = boxFaces(10, 8, 9), floors = (k) => [3, 6].map((z) => ({ kind: 'polyline', points: [[0, 0, z], [10, 0, z]].map(ax), role: k })).concat([3, 6].map((z) => ({ kind: 'polyline', points: [[0, 8, z], [0, 0, z]].map(ax), role: k })));
const wins = [0, 3, 6].flatMap((z) => [2, 5, 8].map((u) => ({ kind: 'polygon', points: [[u - 0.7, 0, z + 0.9], [u + 0.7, 0, z + 0.9], [u + 0.7, 0, z + 2.2], [u - 0.7, 0, z + 2.2]].map(ax), role: 'opening' })));
const F3 = { id: 'F3', view: 'axon', wide: true, caption: '이웃의 그림 셋(같은 3층 상자의 축측 모식). (a) 흰 덩어리: 면의 밝기 차이와 아주 옅은 모서리만. 지도의 회색 돌출 [C3]과 흰 맥락 모형 [C4, C8]의 말투다. (b) 윤곽과 층선: 흰 면에 선 위계 4단(나무 외곽과 같은 단)의 모서리와 5단의 층선. 맥락을 흰색에 가는 검은 모서리로 두는 방식이다 [C4]. (c) 옅은 색과 창: 이웃마다 옅은 색과 창 구멍을 둔다. 모서리와 층선은 (b) 와 같다. 근거 [C3, C4, C8, C16].',
  panels: [['흰 덩어리', []], ['윤곽·층선', floors('beyond')], ['색·창', [...floors('beyond'), ...wins]]].map(([title, extra], k) => ({ title, width: 22, height: 20, shapes: [{ kind: 'polygon', points: BX.top, role: k === 0 ? 'ghost' : 'beyond' }, { kind: 'polygon', points: BX.left, role: k === 2 ? 'zone' : k === 0 ? 'ghost' : 'beyond' }, { kind: 'polygon', points: BX.right, role: k === 2 ? 'zone' : k === 0 ? 'ghost' : 'beyond' }, ...extra] })) };

// F4 집의 크기: 여덟 방향 집 가로 몫, #180 두께 판과 범위 셋(윤곽·층선, 컬러)
const sx = (d) => 2 + d * 3;
const axis = (top, ticks, unit) => [{ kind: 'polyline', points: [[1, 0], [24, 0]], role: 'grid' }, ...ticks.map((t) => ({ kind: 'polyline', points: [[1, t[0]], [24, t[0]]], role: 'grid' })), ...ticks.map((t) => ({ kind: 'text', at: [0.6, t[0]], text: t[1], size: 's', anchor: 'end', role: 'note' })), ...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => ({ kind: 'text', at: [sx(d), -0.9], text: 'd' + d, size: 's', anchor: 'middle', role: 'note' })), { kind: 'text', at: [1, top], text: unit, size: 's', anchor: 'start', role: 'note' }];
const line = (arr, f, k, role, label, dy = 0) => ({ kind: 'polyline', points: arr.map((e) => [sx(e.dir), r2(f(e) * k)]), role, label, labelAt: [sx(7) + 0.5, r2(f(arr[7]) * k + dy)] });
const slab = rows({ mono: 0, edge: 'slab' }), byR = (rng) => rows({ mono: 0, rng, hood: 'line', occ: 'ghost' });
const pct = (a, b) => Math.round((1 - a / b) * 100);
const F4 = { id: 'F4', view: 'diagram', wide: true, caption: `집이 얼마나 작아지나. 휴대폰 화면(412 × 459 CSS px)에서 여덟 방향(d0 ~ d7)의 집 실루엣 가로 몫(왼쪽)과 화면 1 m 의 화소(오른쪽). 흐린 선이 #180 의 두께 판(1 m = ${slab[0].s} px)이다. 좁게 ${byR('near')[0].s} px(${pct(byR('near')[0].s, slab[0].s)} % 작아짐), 중간 ${byR('mid')[0].s} px(${pct(byR('mid')[0].s, slab[0].s)} %), 넓게 ${byR('far')[0].s} px(${pct(byR('far')[0].s, slab[0].s)} %). 화면이 원을 잡으므로 돌려도 크기가 같다. 근거 [C13].`,
  panels: [
    { title: '집 가로 몫(×10)', width: 29, height: 9, shapes: [...axis(8.4, [[2, '0.2'], [4, '0.4'], [6, '0.6'], [8, '0.8']], '몫'), line(slab, (e) => e.w, 10, 'ghost', '#180'), line(byR('near'), (e) => e.w, 10, 'beyond', '좁게', 0.3), line(byR('mid'), (e) => e.w, 10, 'accent', '중간'), line(byR('far'), (e) => e.w, 10, 'beyond', '넓게', -0.3)] },
    { title: '1 m 의 화소', width: 29, height: 9, shapes: [...axis(8.4, [[2, '2'], [4, '4'], [6, '6'], [8, '8']], 'px/m'), line(slab, (e) => e.s, 0.8, 'ghost', '#180'), line(byR('near'), (e) => e.s, 0.8, 'beyond', '좁게'), line(byR('mid'), (e) => e.s, 0.8, 'accent', '중간'), line(byR('far'), (e) => e.s, 0.8, 'beyond', '넓게')] },
  ] };

// F5 선 위계: 집 실루엣과 이웃 선의 굵기·무게(중간, d0)
const L = (mono, hood) => rows({ mono, rng: 'mid', hood, occ: 'ghost' })[0].lines, barH = (x, h, role, label) => ({ kind: 'polygon', points: [[x, 0], [x + 2, 0], [x + 2, r2(Math.max(0.05, h))], [x, r2(Math.max(0.05, h))]], role, label, labelAt: [x + 1, r2(Math.max(0.05, h) + 0.5)] });
const F5 = { id: 'F5', view: 'diagram', wide: true, caption: '선 위계: 집이 가장 굵은가. 중간 범위, 처음 시점(d0), 휴대폰 화면에서 잰 값. 왼쪽은 선 굵기(CSS px, ×4), 오른쪽은 선의 무게(굵기 × 진하기 × 알파, ×4). 집 외곽(1단) 1.5 px 에 견주어 이웃의 가장 굵은 선은 0.31 px(흰 덩어리) ~ 0.54 px(윤곽·층선, 색·창)이고, 무게로는 집의 4 ~ 21 % 다. 흑백(오른쪽 막대 쌍의 뒤)도 같은 순서다. 근거 [C14, C15].',
  panels: [0, 1].map((m) => ({ title: m ? '선 무게(×4)' : '선 굵기 px(×4)', width: 24, height: 8, shapes: [{ kind: 'polyline', points: [[0, 0], [24, 0]], role: 'grid' }, ...[['집 외곽', 'house1', 'houseW', 'accent'], ['집 모서리', 'house2', null, 'mass'], ['흰 덩어리', 'mass'], ['윤곽·층선', 'line'], ['색·창', 'tint']].flatMap(([name, a, b, role], i) => { const x = 1 + i * 4.6; if (i < 2) { const v = m ? (b ? L(0, 'line')[b] : L(0, 'line').houseW * L(0, 'line')[a] / L(0, 'line').house1) : L(0, 'line')[a]; return [barH(x, v * 4, role, name)]; } const c = L(0, a), mm = L(1, a); return [barH(x, (m ? c.hoodW : c.hoodMax) * 4, 'beyond', name), barH(x + 2.1, (m ? mm.hoodW : mm.hoodMax) * 4, 'ghost')]; })] })) };

// F6 가리는 방향: 앞 이웃이 집 실루엣을 가린 몫, 여덟 방향, 처리 셋
const occ = (o) => rows({ mono: 0, rng: 'mid', hood: 'line', occ: o }), bar = (d, j, h, role) => { const x = sx(d) - 1.2 + j * 0.85, y = r2(Math.max(0.06, h)); return { kind: 'polygon', points: [[r2(x), 0], [r2(x + 0.75), 0], [r2(x + 0.75), y], [r2(x), y]], role }; };
const F6 = { id: 'F6', view: 'diagram', wide: true, caption: `앞 이웃이 집을 얼마나 가리나(중간 범위, 윤곽·층선, 컬러). 막대는 집 실루엣 가운데 집보다 앞에 선 이웃에 덮인 몫(그린 진하기로 무게, % ÷ 2)이다. 흐린 막대는 그대로 그릴 때, 가운데 막대는 앞 이웃을 옅게(진하기 30 %), 강조 막대는 바닥 윤곽만 남길 때다. 집을 가리는 이웃은 여덟 방향 중 다섯에서 1 ~ 3채이고, 가장 많이 가리는 d3 에서 그대로 ${Math.round(occ('solid')[3].hoodCov * 100)} % → 옅게 ${(occ('ghost')[3].hoodCov * 100).toFixed(1)} % → 바닥만 0 % 다. 근거 [C17, C18].`,
  width: 27, height: 7, shapes: [...axis(6.4, [[1, '2'], [2.5, '5'], [5, '10']], '%'), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((d) => [bar(d, 0, occ('solid')[d].hoodCov * 50, 'ghost'), bar(d, 1, occ('ghost')[d].hoodCov * 50, 'beyond'), bar(d, 2, occ('foot')[d].hoodCov * 50, 'accent')])] };

// F7 프레임 시간(헤드리스 Chromium, 가운데값 ms)
const T = (what, mono = 0) => M.time.find((t) => t.what === what && t.mono === mono), TW = [['#180 두께 판', '#180'], ['slab none mid', '두께 판'], ['wide none mid', '흐림만'], ['wide mass mid', '흰 덩어리'], ['wide line mid', '윤곽·층선'], ['wide tint mid', '색·창'], ['wide tint far', '색·창 넓게']];
const F7 = { id: 'F7', view: 'diagram', wide: true, caption: `돌리는 동안의 프레임 시간(ms, 헤드리스 Chromium 의 소프트웨어 그리기, 휴대폰 화면 412 × 459, 가운데값). 왼쪽 막대가 컬러, 오른쪽이 흑백이다(÷20). 이웃이 없을 때 컬러 ${T('wide none mid').fast} ms 에서 이웃을 넣으면 ${Math.min(...TW.slice(3).map(([w]) => T(w).fast))} ~ ${Math.max(...TW.slice(3).map(([w]) => T(w).fast))} ms 로 늘었다(흑백 포함 17 ~ 38 %). 이 컨테이너는 그래픽 가속이 없어 #180 도 ${T('#180 두께 판').fast} ms 로 느리므로 절대값이 아니라 늘어난 비만 본다. 근거 [C19].`,
  width: 30, height: 10, shapes: [{ kind: 'polyline', points: [[0, 0], [30, 0]], role: 'grid' }, ...[50, 100, 150].map((v) => ({ kind: 'polyline', points: [[0, v / 20], [30, v / 20]], role: 'grid' })), ...[50, 100, 150].map((v) => ({ kind: 'text', at: [-0.3, v / 20], text: String(v), size: 's', anchor: 'end', role: 'note' })), ...TW.flatMap(([w, n], i) => { const x = 0.6 + i * 4.2; return [{ kind: 'polygon', points: [[x, 0], [x + 1.6, 0], [x + 1.6, r2(T(w).fast / 20)], [x, r2(T(w).fast / 20)]], role: i >= 3 ? 'accent' : 'ghost' }, { kind: 'polygon', points: [[x + 1.8, 0], [x + 3.4, 0], [x + 3.4, r2(T(w, 1).fast / 20)], [x + 1.8, r2(T(w, 1).fast / 20)]], role: 'beyond' }, { kind: 'text', at: [x + 1.7, -0.8], text: n, size: 's', anchor: 'middle', role: 'note' }]; })] };

const data = JSON.parse(readFileSync(new URL('text.json', here), 'utf8'));
data.figures = [F1, F2, F3, F4, F5, F6, F7];
const place = { '동네와 흐림의 범위': ['F1', 'F2'], '주변을 그리는 열한 가지': ['F3'], '견주기: 범위 셋 × 그림 셋': ['F4', 'F5'], '앞을 가리는 이웃과 돌리는 속도': ['F6', 'F7'] };
for (const sec of data.sections) { const f = place[sec.title]; if (!f) continue; for (const id of [].concat(f)) { const at = sec.body.findIndex((p) => typeof p === 'string' && p.includes(id)); sec.body.splice(at < 0 ? sec.body.length : at + 1, 0, { figure: id }); } }
writeFileSync(new URL('data.json', here), JSON.stringify(data, null, 1) + '\n');
console.log('data.json 씀', { s: [slab[0].s, byR('near')[0].s, byR('mid')[0].s, byR('far')[0].s], cov: occ('solid').map((r) => r.hoodCov) });
