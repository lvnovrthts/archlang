#!/usr/bin/env node
// #126 차양 깊이 조사 v0: 해 각도를 계산하고 도판·표·본문을 만들어 data.json 과 results.json 을 쓴다.
// 사용법: node research/reports/2026-12-27-shading-devices/gen.mjs  (그 뒤 node scripts/report/build.mjs <폴더>)
// 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음. 숫자는 시험값이고 계산은 추정 등급이다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAT, DEC, FACE, BAY, XMIN, sun, rel, r1, r2, rect, poly, line, text, dim, shift, TYPES, sectionShapes, litGlass, walls, finPlan, firstHit } from './geo.mjs';
import { ARTICLE } from './text.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = Math.PI / 180;
const pct = (v) => (v === null || v === undefined ? '-' : `${Math.round(v * 100)}%`);

// ---------- 1. 해 각도 ----------
const O = (season, face, hour) => { const x = rel(sun(DEC[season], hour), FACE[face]); return x; };
const noonS = O('하지', '남', 12).O, noonW = O('동지', '남', 12).O, noonE = O('춘추분', '남', 12).O;
// 남향 차양판 깊이: 하지 정오에 창대까지 그늘 → (판 밑 2.65 - 창대) / tan Ω - 유리 깊이, 0.05 단위로 올림
const Hs = 2.65 - BAY.sill;
const Draw = Hs / Math.tan(noonS * R) - BAY.g;
const D = Math.ceil(Draw * 20) / 20;
const need = (o) => (o === null ? null : r2(Math.max(0, Hs / Math.tan(o * R) - BAY.g))); // 수평판으로 창 전체를 가리는 깊이

// 향 × 시각 표
const HOURS = [6, 8, 9, 10, 12, 14, 15, 16, 18];
const grid = {};
for (const season of ['하지', '춘추분', '동지']) {
  grid[season] = {};
  for (const f of Object.keys(FACE)) grid[season][f] = HOURS.map((h) => { const x = O(season, f, h); return x ? { h, O: r1(x.O), g: r1(x.g), D: need(x.O) } : { h, O: null }; });
}
const sunTable = (season) => ({
  caption: `표 ${season === '하지' ? 2 : 3}. 서울(북위 ${LAT}°) ${season}의 향·시각(태양시)별 수직 그림자각 Ω / 수평 그림자각 γ, 그리고 높이 1.5 m 창을 수평 차양판 하나로 다 가리는 데 드는 깊이(판 밑이 창대 위 ${r2(Hs)} m, 유리 깊이 ${BAY.g} m). '-' 는 해가 그 면 뒤에 있다. 계산(추정 등급) [C30, C31].`,
  head: ['향', ...HOURS.map((h) => `${h}시`)],
  rows: Object.keys(FACE).map((f) => [f, ...grid[season][f].map((c) => (c.O === null ? '-' : `${c.O}° / ${c.g}° → ${c.D >= 3 ? '3 m 넘음' : c.D.toFixed(2)}`))]),
});

// ---------- 2. 종류 여덟의 단면(F1, F2) ----------
const types = TYPES(D);
const SEAS = [{ season: '하지', O: noonS }, { season: '동지', O: noonW }];
const typeRes = {};
function typePanel(t) {
  const { shapes, res } = sectionShapes(t, SEAS);
  const eq = litGlass(t, '춘추분', noonE).shade;
  typeRes[t.id] = { name: t.name, 하지: res['하지'], 춘추분: r2(eq), 동지: res['동지'] };
  const extra = [];
  extra.push(text([-0.85, 0.4], t.short, { anchor: 'middle' }));
  extra.push(text([-1.55, 1.0], '밖', { anchor: 'start', role: 'ghost' }), text([2.9, -0.3], '안', { anchor: 'end' }));
  if (t.id === 'T2') extra.push(dim([-D, 2.75], [0, 2.75], 0.25, `${D.toFixed(2)}`));
  if (t.id === 'T4') extra.push(dim([-1.5, 3.0], [0, 3.0], -0.55, '1.50'));
  return {
    title: `${t.name} · 그늘 하지 ${pct(res['하지'])}, 동지 ${pct(res['동지'])}`,
    width: 4.8, height: 3.95, shapes: [...shapes, ...extra].map((s) => shift(s, -XMIN + 0.05, 0.5)),
  };
}
const F1 = { id: 'F1', view: 'section', wide: true, panels: types.slice(0, 4).map(typePanel) };
const F2 = { id: 'F2', view: 'section', wide: true, panels: types.slice(4).map(typePanel) };
// 기준선: 차양 없이 유리 0.1 만 들인 창
const bare = { id: 'T0', obs: () => [], draw: () => [] };
const base = { 하지: r2(litGlass(bare, '하지', noonS).shade), 춘추분: r2(litGlass(bare, '춘추분', noonE).shade), 동지: r2(litGlass(bare, '동지', noonW).shade) };

// ---------- 3. 역사 줄기(F3) ----------
function F3() {
  const ev = [
    [0, '한옥 처마', '여름 막고 겨울 들임', 'C19'],
    [1, '카르타고 빌라(1928 추정)', '뼈대와 차양을 뗌', 'C12'],
    [2, '알제(1930년대 추정)', '브리즈솔레이유 + 구법', 'C14'],
    [3, '1936~43 리우 교육부', '북면 격자', 'C11, C16'],
    [4, '1939 부다페스트', '벽 밖에 단 장치', 'C14'],
    [5, '1945~52 위니테', '로지아 + 브리즈솔레이유', 'C17'],
    [6, '1954 · 1957 올지아이', '그늘 각도기, 그늘 마스크', 'C9, C10'],
    [7, '1963 Design with Climate', '기후로 설계', 'C15'],
    [8, '2013~ 국내 EPI', '남·서향 차양 비율 점수', 'C24'],
    [9, '녹색건축법 14조의2', '공공 3,000㎡ 의무', 'C21'],
  ];
  const sh = [line([[0.6, 1], [0.6, 10.6]], 'axis')];
  ev.forEach(([i, a, b]) => {
    const y = 10.2 - i * 1.0;
    sh.push({ kind: 'dot', at: [0.6, y], role: i >= 8 ? 'accent' : 'note' });
    sh.push(text([1.0, y + 0.18], a, { anchor: 'start', role: 'note' }));
    sh.push(text([1.0, y - 0.25], b, { anchor: 'start', role: i >= 8 ? 'accent' : 'ghost' }));
  });
  sh.push(text([7.6, 10.0], '깊이가 벽에 딸림', { anchor: 'middle' }), text([7.6, 7.0], '장치가 벽에서 떨어짐', { anchor: 'middle' }), text([7.6, 3.7], '셈(각도)이 꼴을 정함', { anchor: 'middle' }), text([7.6, 1.5], '법규가 비율을 셈', { anchor: 'middle', role: 'accent' }));
  for (const [y0, y1] of [[10.4, 9.6], [8.6, 5.4], [4.4, 3.0], [2.4, 0.6]]) sh.push(poly(rect(6.0, y0 - 0.0, 9.2, y1), 'ghost'));
  return { id: 'F3', view: 'diagram', width: 9.6, height: 10.8, shapes: sh };
}

// ---------- 4. 해 길(F4) ----------
function F4() {
  const X = (az) => (az + 135) / 20, Y = (alt) => alt / 10 + 0.6;
  const sh = [];
  for (let a = 0; a <= 80; a += 10) { sh.push(line([[X(-130), Y(a)], [X(130), Y(a)]], 'grid')); sh.push(text([X(-133), Y(a)], `${a}°`, { anchor: 'end' })); }
  for (const [n, az] of [['동', -90], ['남', 0], ['서', 90]]) { sh.push(line([[X(az), Y(0)], [X(az), Y(82)]], 'axis')); sh.push(text([X(az), Y(0) - 0.35], `${n}(${az > 0 ? '+' : ''}${az}°)`, { anchor: 'middle' })); }
  sh.push(text([X(-128), Y(0) - 0.35], '북동', { anchor: 'start' }), text([X(128), Y(0) - 0.35], '북서', { anchor: 'end' }));
  for (const [season, role] of [['하지', 'accent'], ['춘추분', 'beyond'], ['동지', 'note']]) {
    const pts = [];
    for (let h = 4; h <= 20; h += 0.25) { const s = sun(DEC[season], h); if (s.alt > 0 && Math.abs(s.az) <= 130) pts.push([X(s.az), Y(s.alt)]); }
    sh.push(line(pts, role));
    for (const h of [6, 8, 10, 12, 14, 16, 18]) { const s = sun(DEC[season], h); if (s.alt > 1) sh.push({ kind: 'dot', at: [r2(X(s.az)), r2(Y(s.alt))], role: role === 'accent' ? 'accent' : 'note' }); }
    const n = sun(DEC[season], 12);
    sh.push(text([X(0) + 0.25, Y(n.alt) + 0.32], `${season} 정오 ${r1(n.alt)}°`, { anchor: 'start', role: role === 'accent' ? 'accent' : 'note' }));
  }
  for (const h of [6, 8, 10, 14, 16, 18]) { const s = sun(DEC['하지'], h); sh.push(text([X(s.az), Y(s.alt) + 0.32], `${h}시`, { anchor: 'middle', role: 'ghost' })); }
  return { id: 'F4', view: 'diagram', width: 14.2, height: 9.4, shapes: sh };
}

// ---------- 5. 향별 단면(F5): 남향에 맞춘 같은 차양판을 네 향에 ----------
const plate = types.find((t) => t.id === 'T2');
const ORI = [['남', 12], ['동', 9], ['서', 16], ['북', 18]];
const oriRes = {};
function F5() {
  const panels = ORI.map(([f, h]) => {
    const s = O('하지', f, h), w = O('동지', f, h);
    const { shapes, res } = sectionShapes(plate, [{ season: '하지', O: s ? s.O : null }, { season: '동지', O: w ? w.O : null }]);
    oriRes[f] = { hour: h, 하지: s && { O: r1(s.O), g: r1(s.g), shade: res['하지'], need: need(s.O) }, 동지: w && { O: r1(w.O), g: r1(w.g), shade: res['동지'], need: need(w.O) } };
    const ex = [text([-1.55, 1.0], '밖', { anchor: 'start', role: 'ghost' }), text([2.9, -0.3], '안', { anchor: 'end' })];
    if (s) ex.push(text([0.2, 3.62], `하지 Ω ${r1(s.O)}°`, { anchor: 'start', role: 'accent' }));
    ex.push(text([0.2, 3.25], w ? `동지 Ω ${r1(w.O)}°` : '동지: 해 없음', { anchor: 'start', role: 'note' }));
    return {
      title: `${f}향 ${h}시 · 하지 그늘 ${pct(res['하지'])}${s && need(s.O) > D + 0.01 ? ` (가리려면 ${need(s.O).toFixed(2)} m)` : ''} · 동지 ${w ? pct(res['동지']) : '해 없음'}`,
      width: 4.8, height: 4.35, shapes: [...shapes, ...ex].map((q) => shift(q, -XMIN + 0.05, 0.5)),
    };
  });
  return { id: 'F5', view: 'section', wide: true, panels };
}

// ---------- 6. 세로 핀 평면(F6) ----------
const finRes = {};
function F6() {
  const S = 0.6, DF = 0.3;
  const cases = [['서', 16, '하지'], ['서', 14, '하지'], ['북', 18, '하지']];
  const panels = cases.map(([f, h, season]) => {
    const x = O(season, f, h);
    const P = finPlan(S, DF, x.g);
    const needDf = r2(S / Math.tan(Math.abs(x.g) * R));
    finRes[`${f}${h}${season}`] = { g: r1(x.g), O: r1(x.O), shade: r2(P.shade), needDepth: needDf };
    const sh = [];
    for (const w of P.walls) sh.push(poly(w, 'cut'));
    for (const fn of P.fins) sh.push(poly(fn, 'cut'));
    sh.push(line([[0, 0.1], [2.4, 0.1]], 'opening'));
    // 광선 셋
    for (const x0 of [0.3, 1.2, 2.1]) {
      const tt = firstHit([x0, 0.1], P.d, P.obs), L = 1.6;
      const far = [x0 + P.d[0] * L, 0.1 + P.d[1] * L];
      if (tt === null) sh.push(line([far, [x0, 0.1]], 'accent'));
      else if (tt < L) sh.push(line([far, [x0 + P.d[0] * (tt + 0.0), 0.1 + P.d[1] * tt]].reverse().reverse(), 'note'));
    }
    sh.push(text([1.2, -1.5], `γ ${r1(x.g)}°`, { anchor: 'middle', role: 'accent' }));
    sh.push(text([1.2, 0.55], '안', { anchor: 'middle' }));
    sh.push(dim([2.4, -DF], [2.4, 0], -0.25, `${DF}`));
    return { title: `${f}향 ${season} ${h}시 · 핀 간격 ${S}, 깊이 ${DF} → 그늘 ${pct(P.shade)} (다 가리려면 ${needDf > 5 ? '5 m 넘음' : needDf.toFixed(2) + ' m'})`, width: 3.8, height: 2.6, shapes: sh.map((q) => shift(q, 0.7, 1.85)) };
  });
  return { id: 'F6', view: 'plan', wide: true, panels };
}

// ---------- 7. 관계도(F7) ----------
function F7() {
  const sh = [];
  const box = (x, y, w, h, t, role = 'mass') => { sh.push(poly(rect(x, y, x + w, y + h), role)); sh.push(text([x + w / 2, y + h / 2], t)); };
  sh.push(text([1.9, 9.6], '차양 꼴', { size: 'l' }), text([8.6, 9.6], '적히는 자리', { size: 'l' }));
  const L = ['처마', '발코니', '깊은 창', '차양판', '가로 루버', '세로 핀', '어닝 · 셔터', '격자'];
  const Rt = [['지붕의 내밀기(기술자)', 'mass'], ['바닥판의 내밀기(기술자)', 'mass'], ['창의 깊이(기술자)', 'mass'], ['차양(종속 원자)', 'zone'], ['차양 배열(부분, 면 범위)', 'zone']];
  L.forEach((t, i) => box(0.2, 8.4 - i * 1.05, 3.4, 0.75, t, i < 3 ? 'mass' : 'zone'));
  const ry = [8.4, 7.35, 6.3, 4.725, 1.05];
  Rt.forEach(([t, role], i) => box(6.4, ry[i], 4.6, 0.75, t, role));
  const map = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 3], [5, 3], [6, 3], [7, 4]];
  for (const [a, b] of map) sh.push({ kind: 'arrow', points: [[3.6, 8.775 - a * 1.05], [6.4, ry[b] + 0.375]], role: a < 3 ? 'note' : 'accent' });
  sh.push(line([[0.1, 6.15], [11.2, 6.15]], 'ghost'));
  sh.push(text([5.0, 0.35], '그늘 검사는 둘을 같이 본다: 역할 = 그늘', { anchor: 'middle', role: 'accent' }));
  return { id: 'F7', view: 'diagram', width: 11.4, height: 10.2, shapes: sh };
}

// ---------- 8. 같은 몸통 입면 넷(F8) ----------
function F8() {
  const W = 9.6, Hf = 3.0, N = 3;
  const panels = [];
  const body = () => [poly(rect(0, 0, W, N * Hf + 0.4), 'beyond'), line([[-0.3, 0], [W + 0.3, 0]], 'cut')];
  const bays = [0.6, 3.6, 6.6]; // 창 x 시작, 폭 2.4
  // (a) 구멍 벽 + 깊은 창: 45도 볕의 그늘 띠 폭 = 깊이 0.4
  {
    const s = body();
    for (let f = 0; f < N; f++) for (const x of bays) { const y0 = f * Hf + 0.9, y1 = f * Hf + 2.4; s.push(poly(rect(x, y0, x + 2.4, y1), 'opening')); s.push(poly([[x, y1], [x + 2.4, y1], [x + 2.4, y1 - 0.4], [x + 0.4, y1 - 0.4], [x + 0.4, y0], [x, y0]], 'space')); }
    panels.push({ title: '구멍 벽 + 깊은 창(0.5): 그늘이 창 안에', width: W, height: 10.4, shapes: s.map((q) => shift(q, 0, 0.6)) });
  }
  // (b) 띠창 + 연속 차양판
  {
    const s = body();
    for (let f = 0; f < N; f++) { const y0 = f * Hf + 0.9, y1 = f * Hf + 2.4; s.push(poly(rect(0.3, y0, W - 0.3, y1), 'opening')); for (const x of [2.4, 4.8, 7.2]) s.push(line([[x, y0], [x, y1]], 'opening')); s.push(poly(rect(-0.1, f * Hf + 2.65, W + 0.1, f * Hf + 2.75), 'mass')); s.push(poly(rect(0.3, y1 - Math.max(0, D - 0.25), W - 0.3, y1), 'space')); }
    panels.push({ title: `띠창 + 연속 차양판(${D.toFixed(2)}): 층마다 가로 줄`, width: W, height: 10.4, shapes: s.map((q) => shift(q, 0, 0.6)) });
  }
  // (c) 격자(브리즈솔레이유): 면 앞 0.5 켜
  {
    const s = body();
    for (let f = 0; f < N; f++) { s.push(poly(rect(0.3, f * Hf + 0.9, W - 0.3, f * Hf + 2.4), 'opening')); for (const yy of [f * Hf + 1.62, f * Hf + 2.65]) s.push(poly(rect(0, yy, W, yy + 0.1), 'mass')); }
    for (let x = 0; x <= W + 1e-9; x += 1.2) s.push(poly(rect(Math.min(x, W - 0.08), 0.6, Math.min(x, W - 0.08) + 0.08, N * Hf + 0.4), 'mass'));
    panels.push({ title: '격자 켜(0.5 앞): 면 전체가 차양', width: W, height: 10.4, shapes: s.map((q) => shift(q, 0, 0.6)) });
  }
  // (d) 발코니 띠 + 세로 핀
  {
    const s = body();
    for (let f = 0; f < N; f++) { const y0 = f * Hf + 0.9, y1 = f * Hf + 2.4; for (const x of bays) s.push(poly(rect(x, y0 - 0.9 + 0.05, x + 2.4, y1), 'opening')); if (f > 0) { s.push(poly(rect(-0.1, f * Hf - 0.25, W + 0.1, f * Hf), 'mass')); s.push(line([[-0.1, f * Hf + 1.1], [W + 0.1, f * Hf + 1.1]], 'beyond')); } for (const x of [0.3, 3.3, 6.3, 9.3]) s.push(poly(rect(x, f * Hf, x + 0.06, f * Hf + 2.75), 'mass')); }
    panels.push({ title: '발코니 띠(1.5) + 세로 핀: 한국 아파트 꼴', width: W, height: 10.4, shapes: s.map((q) => shift(q, 0, 0.6)) });
  }
  return { id: 'F8', view: 'elevation', wide: true, panels };
}

// ---------- 9. 3D 뷰어(F9, 선택): 같은 창 하나에 차양 꼴 여섯 ----------
function F9() {
  const parts = [];
  const put = (id, label, info, outline, z, tone, group) => parts.push({ id, label, info, outline, z: z.map(r2), tone, ...(group ? { group } : {}) });
  // 남향 벽: y = 0 이 바깥 면, 안쪽 +y. 창 x 0.6~3.0 (폭 2.4), 높이 0.9~2.4
  const Wd = 3.6, T = 0.3;
  put('벽', '벽', '두께 0.3, 남향', rect(0, 0, Wd, T), [0, 0.9], 'wall');
  put('벽', '벽', '두께 0.3, 남향', rect(0, 0, Wd, T), [2.4, 2.75], 'wall');
  put('벽', '벽', '두께 0.3, 남향', rect(0, 0, 0.6, T), [0.9, 2.4], 'wall');
  put('벽', '벽', '두께 0.3, 남향', rect(3.0, 0, Wd, T), [0.9, 2.4], 'wall');
  put('창', '창', '유리는 겉면에서 0.1 안', rect(0.6, 0.08, 3.0, 0.12), [0.9, 2.4], 'glass');
  put('바닥', '바닥판', '두께 0.25', rect(0, 0, Wd, 3.0), [-0.25, 0], 'slab');
  put('바닥', '위층 바닥판', '두께 0.25', rect(0, 0, Wd, 3.0), [2.75, 3.0], 'slab');
  put('차양판', '수평 차양판', `깊이 ${D} m. 하지 정오에 창 전체 그늘, 동지 정오에 볕 ${pct(1 - typeRes.T2['동지'])}`, rect(0.3, -D, 3.3, 0), [2.65, 2.75], 'c', 'plate');
  for (let y = 2.75, i = 0; y > 0.95; y -= 0.25, i++) put('루버', '가로 루버', '날개 깊이 0.12, 간격 0.25, 벽에서 0.2 앞', rect(0.6, -0.32, 3.0, -0.2), [y - 0.02, y], 'c', 'louver');
  put('루버', '가로 루버', '위 틀', rect(0.6, -0.32, 3.0, 0), [2.73, 2.75], 'c', 'louver');
  for (const x of [0.6, 1.2, 1.8, 2.4, 3.0]) put('핀', '세로 핀', '간격 0.6, 깊이 0.3', rect(x - 0.025, -0.3, x + 0.025, 0), [0.8, 2.75], 'c', 'fin');
  for (const x of [0.6, 1.8, 3.0]) put('격자', '격자(브리즈솔레이유)', '깊이 0.5, 세로 1.2 간격 + 가로 둘', rect(x - 0.04, -0.5, x + 0.04, 0), [0, 2.75], 'c', 'crate');
  for (const yy of [1.62, 2.65]) put('격자', '격자(브리즈솔레이유)', '깊이 0.5', rect(0.56, -0.5, 3.04, 0), [yy, yy + 0.1], 'c', 'crate');
  put('발코니', '발코니(내민 바닥)', '1.5 m 내민 위층 바닥판. 건축법 시행령의 1.5 m 와 같은 값', rect(0, -1.5, Wd, 0), [2.75, 3.0], 'slab', 'balcony');
  put('발코니', '발코니 난간', '높이 1.1', rect(0, -1.5, Wd, -1.45), [3.0, 4.1], 'ghost', 'balcony');
  put('어닝', '어닝(펼침)', '여름에 펼치고 겨울에 접는다', [[0.5, -0.9], [3.1, -0.9], [3.1, 0], [0.5, 0]], [2.17, 2.2], 'accent', 'awning');
  return {
    id: 'F9', view: 'model', wide: true,
    model: {
      view: [0.55, 0.32],
      legend: [{ tone: 'c', label: '차양 장치' }, { tone: 'slab', label: '바닥판' }, { tone: 'glass', label: '유리' }],
      groups: [{ id: 'plate', label: '차양판', on: true }, { id: 'louver', label: '가로 루버', on: false }, { id: 'fin', label: '세로 핀', on: false }, { id: 'crate', label: '격자', on: false }, { id: 'balcony', label: '발코니', on: false }, { id: 'awning', label: '어닝', on: false }],
      parts,
    },
  };
}

// ---------- 실행 ----------
const figs = [{ ...F1 }, { ...F2 }, F3(), F4(), F5(), F6(), F7(), F8(), F9()];
const ctx = { LAT, D, Draw: r2(Draw), Hs: r2(Hs), noonS: r1(noonS), noonW: r1(noonW), noonE: r1(noonE), typeRes, base, oriRes, finRes, grid, pct, sunTable, types };
const data = ARTICLE(ctx);
for (const f of figs) f.caption = data.captions[f.id];
delete data.captions;
for (const sec of data.sections) sec.body = sec.body.map((b) => (b && b.gen ? { table: sunTable(b.gen.slice(3)) } : b));
data.figures = figs;

// 자체 검사: 남향 차양판은 하지 정오에 창 전체를 가리고 동지 정오에 90% 넘게 볕을 들여야 한다(카드의 확인 방법)
const fails = [];
if (typeRes.T2['하지'] < 0.99) fails.push(`남향 차양판 하지 그늘 ${typeRes.T2['하지']}`);
if (typeRes.T2['동지'] > 0.1) fails.push(`남향 차양판 동지 그늘 ${typeRes.T2['동지']}`);
if (!(oriRes['서']['하지'].shade < 0.5)) fails.push('서향 16시에 남향 차양판이 통한다(예상과 다름)');
const results = {
  note: '#126 gen.mjs 의 계산 결과. 태양시, 서울 북위 37.57, 적위 ±23.44. 치수는 시험값이다.',
  noon: { 하지: r1(noonS), 춘추분: r1(noonE), 동지: r1(noonW) }, plateDepth: { raw: r2(Draw), used: D },
  types: typeRes, bare: base, orientations: oriRes, fins: finRes, grid,
  checks: fails.length ? fails : ['통과'],
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify({ noon: results.noon, D, types: typeRes, base, oriRes, finRes, checks: results.checks }, null, 1));
if (fails.length) process.exitCode = 1;
