#!/usr/bin/env node
// #198 보고서 자료 만들기: measure.json(shoot.mjs 로 잰 값)과 viewer/hood.js(동네, 확대·축소에 따른 흐림)에서 도판을 만들고 text.json 과 합쳐 data.json 을 쓴다.
// 사용법(저장소 뿌리에서): node research/reports/2027-01-02-viewer-zoom-neighbors/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-02-viewer-zoom-neighbors
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('./', import.meta.url), M = JSON.parse(readFileSync(new URL('measure.json', here), 'utf8'));
const S = { zoom: 0 }, H = new Function('CX', 'CY', 'S', 'window', readFileSync(new URL('viewer/hood.js', here), 'utf8') + '; return { HOOD, boxesOf, ZOOM, frameR, fadeOf };')(12, 6, S, {});
const r2 = (v) => Math.round(v * 100) / 100, CX = 12, CY = 6, X0 = -0.6, X1 = 24.6, Y0 = -0.6, Y1 = 12.6;
const circle = (cx, cy, r, n = 72) => Array.from({ length: n }, (_, k) => [r2(cx + Math.cos(k * 2 * Math.PI / n) * r), r2(cy + Math.sin(k * 2 * Math.PI / n) * r)]);
const near = (b) => Math.hypot(Math.max(b[0] - CX, 0, CX - b[1]), Math.max(b[2] - CY, 0, CY - b[3]));
const sw = (q) => M.sweep.filter((r) => Object.entries(q).every(([k, v]) => r[k] === v)).sort((a, b) => a.z - b.z);
const HOME = M.home, ZL = [['가까이', 0], ['처음', HOME], ['z 0.75', 0.75], ['멀리', 1]];

// F1 확대 네 단계의 평면(같은 축척): 화면이 잡는 원, 흐림 시작, 흐림 끝, 그려지는 이웃
const P1 = ([x, y]) => [r2(x - CX + 100), r2(y - CY + 100)], rect1 = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(P1);
const house = (f) => ({ kind: 'polygon', points: [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]].map(f), role: 'mass' });
const F1 = { id: 'F1', view: 'plan', wide: true, units: 'm',
  caption: `확대 네 단계의 평면(같은 축척, 건물 중심에서 잰 반지름). 강조 원은 화면 폭이 잡는 원, 안쪽 영역은 땅과 이웃이 온전히 보이는 곳(흐림 시작), 바깥 흐린 원은 흐림이 끝나는 곳이다. (a) 가까이: 화면 원 ${r2(H.frameR(0))} m, 흐림 ${H.fadeOf(H.frameR(0)).map(r2).join(' ~ ')} m. (b) 처음: ${r2(H.frameR(HOME))} m, ${H.fadeOf(H.frameR(HOME)).map((v) => Math.round(v)).join(' ~ ')} m(#185 의 중간과 같다). (c) z 0.75: ${r2(H.frameR(0.75))} m, ${H.fadeOf(H.frameR(0.75)).map((v) => Math.round(v)).join(' ~ ')} m. (d) 멀리: ${H.frameR(1)} m, ${H.fadeOf(H.frameR(1)).map((v) => Math.round(v)).join(' ~ ')} m. 흐림 끝 안에 드는 이웃만 그렸다. 근거 [C6, C7].`,
  panels: ZL.map(([name, z]) => { const R = H.frameR(z), [a, b] = H.fadeOf(R); return { title: `${name} · 화면 ${Math.round(R)} m`, width: 200, height: 200, shapes: [
    { kind: 'polygon', points: circle(CX, CY, Math.min(b, 99)).map(P1), role: 'ghost' }, { kind: 'polygon', points: circle(CX, CY, a).map(P1), role: 'zone' },
    ...H.HOOD.filter((h) => near(h) < b - 0.5).flatMap((h) => H.boxesOf(h).filter((x) => x[4] === 0).map((x) => ({ kind: 'polygon', points: rect1(x.slice(0, 4)), role: 'beyond' }))),
    { kind: 'polygon', points: circle(CX, CY, R).map(P1), role: 'accent' }, house(P1)] }; }) };

// F2 확대·축소에 따라 이어지는 값: (a) 화면 원·흐림 시작·끝(m) (b) 그린 이웃 수와 진하기 합
const zx = (z) => r2(1 + z * 22);
const axisZ = (ticks, unit) => [{ kind: 'polyline', points: [[1, 0], [23, 0]], role: 'grid' }, ...ticks.map(([v, t]) => ({ kind: 'polyline', points: [[1, v], [23, v]], role: 'grid' })), ...ticks.map(([v, t]) => ({ kind: 'text', at: [0.6, v], text: t, size: 's', anchor: 'end', role: 'note' })), ...[0, 0.5, 1].map((z) => ({ kind: 'text', at: [zx(z), -0.9], text: 'z ' + z, size: 's', anchor: 'middle', role: 'note' })), { kind: 'polyline', points: [[zx(HOME), 0], [zx(HOME), 9.6]], role: 'axis', label: '처음', labelAt: [zx(HOME), 10.2] }, { kind: 'text', at: [1, 10.2], text: unit, size: 's', anchor: 'start', role: 'note' }];
const curve = (rows, f, k, role, label, dy = 0) => ({ kind: 'polyline', points: rows.map((e) => [zx(e.z), r2(f(e) * k)]), role, label, labelAt: [zx(1) + 0.6, r2(f(rows[rows.length - 1]) * k + dy)] });
const mass0 = sw({ mono: 0, hood: 'mass' });
const F2 = { id: 'F2', view: 'diagram', wide: true,
  caption: `확대·축소(z, 0 가까이 ~ 1 멀리)에 따라 이어지는 값. 휴대폰 화면(412 × 459 CSS px), 처음 방향, 스물한 걸음으로 쟀다. (a) 화면 원(강조), 흐림 시작과 끝(m, ÷10). 흐림은 화면 원을 따라 밖으로 물러나되 정원 판(24 m) 안으로는 들어오지 않는다. (b) 그린 이웃 수(강조 선, ÷2)와 진하기 합(흐린 선, ÷2). 이웃은 ${mass0[0].neighbors}채에서 ${mass0[mass0.length - 1].neighbors}채로 늘고, 진하기 합은 ${mass0[0].alphaSum}에서 ${mass0[mass0.length - 1].alphaSum}로 계단 없이 오른다(수는 화면에 들어오는 순간 세지만 그때 진하기는 흐림 띠 안이라 옅다). 1 m 의 화소는 ${mass0[0].s}에서 ${mass0[mass0.length - 1].s} px 로 준다. 근거 [C7, C8].`,
  panels: [
    { title: '반지름 m(÷10)', width: 30, height: 11, shapes: [...axisZ([[2, '20'], [4, '40'], [6, '60'], [8, '80']], 'm'), curve(mass0, (e) => e.fade[1], 0.1, 'ghost', '흐림 끝'), curve(mass0, (e) => e.fade[0], 0.1, 'beyond', '흐림 시작'), curve(mass0, (e) => e.frame, 0.1, 'accent', '화면 원', -0.5)] },
    { title: '이웃(÷2)', width: 30, height: 11, shapes: [...axisZ([[2, '4'], [4, '8'], [6, '12'], [8, '16']], '채'), curve(mass0, (e) => e.neighbors, 0.5, 'accent', '그린 수', 0.9), curve(mass0, (e) => e.alphaSum, 0.5, 'ghost', '진하기 합', -1.1)] }] };

// F3 선 위계: 확대·축소 내내 집 외곽이 가장 굵은가(굵기 CSS px ×4)
const tint0 = sw({ mono: 0, hood: 'tint' }), ratio = Math.max(...M.sweep.map((r) => r.hoodMax / r.house1)), wRatio = Math.max(...M.sweep.map((r) => r.hoodW / r.houseW));
const F3 = { id: 'F3', view: 'diagram', wide: true,
  caption: `선 위계: 확대·축소 내내 집 외곽이 가장 굵은가. 선 굵기(CSS px, ×4)를 z 에 따라 그렸다. 집 외곽(1단)은 가까이 ${mass0[0].house1} px 에서 z 0.35 부터 ${mass0[mass0.length - 1].house1} px 바닥에 닿는다. 이웃의 가장 굵은 선은 색·창 ${tint0[0].hoodMax} → ${tint0[tint0.length - 1].hoodMax} px, 흰 덩어리 ${mass0[0].hoodMax} → ${mass0[mass0.length - 1].hoodMax} px 다. 84 걸음(흑백·컬러 × 그림 둘) 모두에서 이웃 선은 집 외곽의 ${Math.round(ratio * 100)} % 이하, 무게(굵기 × 진하기 × 알파)로는 ${Math.round(wRatio * 100)} % 이하다. 굵기는 모두 같은 배수표(선 위계 5단)에서 나오므로 어느 배율에서도 순서가 뒤집히지 않는다. 근거 [C9].`,
  width: 30, height: 11, shapes: [...axisZ([[2, '0.5'], [4, '1.0'], [6, '1.5'], [8, '2.0']], 'px'), curve(mass0, (e) => e.house1, 4, 'accent', '집 외곽'), curve(tint0, (e) => e.hoodMax, 4, 'beyond', '색·창', 0.3), curve(mass0, (e) => e.hoodMax, 4, 'ghost', '흰 덩어리', -0.3)] };

// F4 흰 덩어리 ↔ 색·창 섞기(같은 3층 상자의 축측 모식): t = 0, 0.5, 1
const ax = ([x, y, z]) => [r2(10 + x * 0.87 - y * 0.87), r2(4 + x * 0.5 + y * 0.5 + z)];
const faces = (w, d, h) => ({ top: [[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]].map(ax), left: [[0, d, 0], [0, 0, 0], [0, 0, h], [0, d, h]].map(ax), right: [[0, 0, 0], [w, 0, 0], [w, 0, h], [0, 0, h]].map(ax) });
const BX = faces(10, 8, 9), wins = (role) => [0, 3, 6].flatMap((z) => [2, 5, 8].map((u) => ({ kind: 'polygon', points: [[u - 0.7, 0, z + 0.9], [u + 0.7, 0, z + 0.9], [u + 0.7, 0, z + 2.2], [u - 0.7, 0, z + 2.2]].map(ax), role })));
const F4 = { id: 'F4', view: 'axon', wide: true,
  caption: '흰 덩어리와 색·창 사이를 섞는 법(같은 3층 상자의 축측 모식). 단추를 누르면 0.45 초 동안 값 t 가 0 에서 1 로(또는 거꾸로) 옮겨 간다. (a) t = 0 흰 덩어리: 흰 면과 그늘, 아주 옅은 모서리. (b) t = 0.33, (c) t = 0.67: 바탕색이 이웃마다의 옅은 색 쪽으로 옮겨 가고, 모서리가 진해지고, 창이 t 만큼의 진하기로 나타난다. (d) t = 1 색·창. 층선은 어느 쪽에도 긋지 않는다(D-284). 흑백에서는 흰색과 옅은 회색 사이를 같은 식으로 옮긴다. 실제 화면은 shots/mix.jpg. 근거 [C2, C10, C11].',
  panels: [['흰 덩어리 t=0', 'ghost', 'ghost', null], ['섞는 중 t=0.33', 'beyond', 'ghost', 'ghost'], ['섞는 중 t=0.67', 'beyond', 'zone', 'ghost'], ['색·창 t=1', 'beyond', 'zone', 'opening']].map(([title, r1, r2_, w]) => ({ title, width: 22, height: 24, shapes: [{ kind: 'polygon', points: BX.top, role: r1 }, { kind: 'polygon', points: BX.left, role: r2_ }, { kind: 'polygon', points: BX.right, role: r2_ }, ...(w ? wins(w) : [])] })) };

// F5 겹의 수: #185 와 #198 의 그리는 차례(상자와 화살표)
const boxD = (x, y, w, t, role = 'beyond') => [{ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + 1.6], [x, y + 1.6]], role }, { kind: 'text', at: [r2(x + w / 2), r2(y + 0.55)], text: t, size: 's', anchor: 'middle', role: 'note' }];
const chain = (y, items) => { let x = 0.4; const out = []; items.forEach(([t, w, role], i) => { out.push(...boxD(x, y, w, t, role)); if (i < items.length - 1) out.push({ kind: 'arrow', points: [[r2(x + w + 0.05), y + 0.8], [r2(x + w + 0.55), y + 0.8]], role: 'note' }); x += w + 0.6; }); return out; };
const F5 = { id: 'F5', view: 'diagram', wide: true,
  caption: '그리는 차례와 겹(화면 밖 캔버스에 따로 그린 뒤 화면 끝 띠로 녹여 합치는 것). 강조 상자가 따로 만드는 겹이다. (a) #185: 땅 겹(매 프레임 새 캔버스) → 뒤 이웃 겹 → 나무·집 → 앞 이웃 겹, 겹 셋과 화면 끝 띠 세 번. (b) #198: 땅 겹을 돌려 쓰고 뒤 이웃을 그 안에 그려 겹 둘과 띠 두 번. 앞 이웃은 화면 끝 띠에 걸릴 때만 겹을 쓰는데, 잰 96 장면 모두에서 걸려 겹은 늘 둘이었다. 화면 밖 이웃은 그리지 않는다. 근거 [C12, C13].',
  width: 30, height: 6.4, shapes: [{ kind: 'text', at: [0.4, 5.9], text: '(a) #185', size: 's', anchor: 'start', role: 'note' }, ...chain(3.8, [['땅 겹', 4.2, 'accent'], ['뒤 이웃 겹', 5.4, 'accent'], ['나무·집', 4.6], ['앞 이웃 겹', 5.4, 'accent'], ['끝', 2.4]]),
    { kind: 'text', at: [0.4, 2.5], text: '(b) #198', size: 's', anchor: 'start', role: 'note' }, ...chain(0.4, [['땅 + 뒤 이웃 겹', 8.2, 'accent'], ['나무·집', 4.6], ['앞 이웃 겹', 5.4, 'accent'], ['끝', 2.4]])] };

// F6 프레임 시간(같은 기계, 같은 브라우저, 가운데값 ms)
const TT = (what, mono = 0) => (M.time || []).find((t) => t.what === what && t.mono === mono) || { fast: 0, still: 0 };
const TW = [['#180 두께 판', '#180'], ['#185 중간 · 윤곽·층선', '#185 선'], ['#185 중간 · 흰 덩어리', '#185 흰'], ['#185 중간 · 색·창', '#185 색'], ['#198 처음 · 이웃 없음', '없음'], ['#198 처음 · 흰 덩어리', '흰'], ['#198 처음 · 색·창', '색·창'], ['#198 가까이 · 색·창', '가까이'], ['#198 멀리 · 색·창', '멀리']];
const top = Math.max(...TW.map(([w]) => Math.max(TT(w).fast, TT(w, 1).fast)), 1), K = 8.5 / top, step = [50, 100, 150, 200, 250].filter((v) => v <= top * 1.05);
const pctv = (a, b) => Math.round((a / b - 1) * 100);
const F6 = { id: 'F6', view: 'diagram', wide: true,
  caption: `돌리는 동안의 프레임 시간(ms, 가운데값). #180, #185, #198 세 뷰어를 같은 컨테이너의 헤드리스 Chromium(그래픽 가속 없음), 같은 화면(412 × 459 CSS px, 배율 2.6), 같은 각도에서 번갈아 두 바퀴 잰 값이다. 왼쪽 막대 컬러, 오른쪽 흑백. 흐린 막대가 #180·#185, 강조 막대가 #198 이다. 컬러에서 #180 ${TT('#180 두께 판').fast} ms, #185 추천(윤곽·층선) ${TT('#185 중간 · 윤곽·층선').fast} ms(${pctv(TT('#185 중간 · 윤곽·층선').fast, TT('#180 두께 판').fast)} %), #198 처음 흰 덩어리 ${TT('#198 처음 · 흰 덩어리').fast} ms(${pctv(TT('#198 처음 · 흰 덩어리').fast, TT('#180 두께 판').fast)} %), 색·창 ${TT('#198 처음 · 색·창').fast} ms(${pctv(TT('#198 처음 · 색·창').fast, TT('#180 두께 판').fast)} %). 절대값이 아니라 같은 기계에서의 비만 본다. 근거 [C14, C15].`,
  width: 40, height: 10.5, shapes: [{ kind: 'polyline', points: [[0, 0], [40, 0]], role: 'grid' }, ...step.map((v) => ({ kind: 'polyline', points: [[0, r2(v * K)], [40, r2(v * K)]], role: 'grid' })), ...step.map((v) => ({ kind: 'text', at: [-0.3, r2(v * K)], text: String(v), size: 's', anchor: 'end', role: 'note' })),
    ...TW.flatMap(([w, n], i) => { const x = 0.5 + i * 4.4, own = w.startsWith('#198'); return [{ kind: 'polygon', points: [[x, 0], [x + 1.7, 0], [x + 1.7, r2(TT(w).fast * K)], [x, r2(TT(w).fast * K)]], role: own ? 'accent' : 'ghost' }, { kind: 'polygon', points: [[x + 1.9, 0], [x + 3.6, 0], [x + 3.6, r2(TT(w, 1).fast * K)], [x + 1.9, r2(TT(w, 1).fast * K)]], role: 'beyond' }, { kind: 'text', at: [r2(x + 1.8), -0.8], text: n, size: 's', anchor: 'middle', role: 'note' }]; })] };

const data = JSON.parse(readFileSync(new URL('text.json', here), 'utf8'));
data.figures = [F1, F2, F3, F4, F5, F6];
const place = { '확대·축소로 집에서 동네로': ['F1', 'F2', 'F3'], '흰 덩어리와 색·창 사이': ['F4'], '겹을 줄여 가볍게': ['F5', 'F6'] };
for (const sec of data.sections) { const f = place[sec.title]; if (!f) continue; for (const id of f) { const at = sec.body.findIndex((p) => typeof p === 'string' && p.includes(id)); sec.body.splice(at < 0 ? sec.body.length : at + 1, 0, { figure: id }); } }
writeFileSync(new URL('data.json', here), JSON.stringify(data, null, 1) + '\n');
console.log('data.json 씀', { home: HOME, time: (M.time || []).length });
