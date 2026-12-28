#!/usr/bin/env node
// #152 반쯤 사실적인 색 v0: results.json(measure.mjs 가 잰 값)과 viewer/materials.js 의 규칙으로 data.json 을 만든다.
// 사용법: node research/reports/2026-12-28-semi-real-color/measure.mjs   (playwright 필요, 값이 바뀔 때만)
//         node research/reports/2026-12-28-semi-real-color/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-28-semi-real-color
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = JSON.parse(readFileSync(join(DIR, 'results.json'), 'utf8'));
const MATS = R.materials, LV = R.levels, NAME = Object.fromEntries(MATS.map((m) => [m.id, m.name]));
const f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3), k1000 = (x) => Math.round(x * 1000);

// ---------- 도판 ----------
// F1 규칙: 밝기(세로) × 채도(가로). 종이 P 에서 재료 R 쪽으로, 정도마다 한 점
const X = (c) => 0.9 + c * 55, Y = (L) => 0.5 + (L - 0.45) * 8; // 채도 0.1 → 6.3, 밝기 0.45~1.0 → 0.3~4.7
const paperL = 0.957; // 연못 벽 #f7efe9 의 OKLCH 밝기
const F1 = {
  id: 'F1', view: 'diagram', wide: true,
  caption: '색을 뽑는 규칙. 칸마다 세로가 밝기(OKLCH L, 0.45~1.0), 가로가 채도(C, 0~0.10)다. 왼쪽 위의 점 P 는 연못의 벽(종이) 색이고, 아래의 큰 점 R 은 재료의 실제 색(추정)이다. 정도 0·1·2 의 화면 색은 P 와 R 사이에 놓이되 밝기는 R 쪽으로 20·40·65%, 채도는 6·35·65% 만 옮긴다. 세로 점선은 채도 상한 0.065, 회색 띠는 연못의 볕 드는 면(밝기 0.92~0.96)이다. 정도 3 은 2 와 같은 색에 줄눈을 더한 것이라 점이 같다. 근거 [C1, C9~C13].',
  panels: MATS.map((m, i) => {
    const sc = R.screen[i], real = sc[0].real, pts = sc.slice(0, 3).map((s) => [X(s.lch[1]), Y(s.lch[0])]);
    return { title: m.name, width: 6.8, height: 5, shapes: [
      { kind: 'polygon', points: [[X(0), Y(0.92)], [X(0.1), Y(0.92)], [X(0.1), Y(0.96)], [X(0), Y(0.96)]], role: 'space' },
      { kind: 'polyline', points: [[X(0), Y(0.45)], [X(0), Y(1.0)]], role: 'grid' },
      { kind: 'polyline', points: [[X(0), Y(0.45)], [X(0.1), Y(0.45)]], role: 'grid' },
      { kind: 'polyline', points: [[X(0.065), Y(0.45)], [X(0.065), Y(1.0)]], role: 'axis' },
      { kind: 'text', at: [X(0.065) + 0.1, Y(0.99)], text: '상한', size: 's', anchor: 'start', role: 'note' },
      { kind: 'arrow', points: [[X(0.012), Y(paperL)], [X(real[1]), Y(real[0])]], role: 'ghost' },
      { kind: 'dot', at: [X(0.012), Y(paperL)], text: 'P', role: 'note' },
      { kind: 'circle', at: [X(real[1]), Y(real[0])], r: 0.14, role: 'mass' },
      { kind: 'text', at: [X(real[1]), Y(real[0]) - 0.42], text: 'R', size: 'l', role: 'note' },
      { kind: 'polyline', points: pts, role: 'accent' },
      ...pts.map((p, k) => ({ kind: 'dot', at: p, text: String(k), role: 'accent' })),
      { kind: 'text', at: [0.8, Y(0.75)], text: '밝기', size: 's', anchor: 'end', role: 'note' },
      { kind: 'text', at: [X(0.1), Y(0.45) - 0.25], text: '채도 →', size: 's', anchor: 'end', role: 'note' },
    ] };
  }),
};

// F2 줄눈: 같은 창 한 칸(폭 4, 층높이 3.35)을 재료마다 '질감 약간'의 줄눈으로
const BW = 4, BH = 3.35, win = { a: 1, b: 3, d: 0.871, e: 2.412 };
function bay(m) {
  const s = [], top = BH, inZ = (z) => z > win.d && z < win.e + (m.id === 'brick' ? 0.2 : 0), inU = (u) => u > win.a - 0.1 && u < win.b + 0.1;
  const H = (z) => (inZ(z) ? [[0, win.a - (m.id === 'brick' && z > win.e ? 0.1 : 0)], [win.b + (m.id === 'brick' && z > win.e ? 0.1 : 0), BW]] : [[0, BW]]).forEach(([a, b]) => s.push({ kind: 'polyline', points: [[a, z], [b, z]], role: 'grid' }));
  const V = (u) => (inU(u) ? [[0, win.d], [win.e, top]] : [[0, top]]).forEach(([a, b]) => s.push({ kind: 'polyline', points: [[u, a], [u, b]], role: 'grid' }));
  if (m.joint === 'brick') for (let z = 0.067; z < top; z += 0.067) H(z);
  if (m.joint === 'form') { for (let z = 0.9; z < top; z += 0.9) H(z); for (let u = 1.8; u < BW; u += 1.8) V(u); for (let z = 0.225; z < top; z += 0.45) for (let u = 0.3; u < BW; u += 0.6) if (!(u > win.a && u < win.b && z > win.d && z < win.e)) s.push({ kind: 'circle', at: [u, z], r: 0.03, role: 'beyond' }); }
  if (m.joint === 'panel') { for (let u = 1; u < BW; u += 1) V(u); H(1.67); }
  if (m.joint === 'board') for (let z = 0.15; z < top; z += 0.15) H(z);
  s.push({ kind: 'polygon', points: [[0, 0], [BW, 0], [BW, top], [0, top]], role: 'beyond' });
  s.push({ kind: 'polygon', points: [[win.a, win.d], [win.b, win.d], [win.b, win.e], [win.a, win.e]], role: 'opening' });
  s.push({ kind: 'polygon', points: [[win.a, win.e], [win.b, win.e], [win.b, win.e - Math.min(0.7, m.rec / 0.5)], [win.a, win.e - Math.min(0.7, m.rec / 0.5)]], role: 'zone', label: '그늘' , labelAt: [2, win.e - 0.2] });
  if (m.id === 'brick') s.push({ kind: 'polygon', points: [[win.a - 0.1, win.e], [win.b + 0.1, win.e], [win.b + 0.1, win.e + 0.2], [win.a - 0.1, win.e + 0.2]], role: 'mass' });
  s.push({ kind: 'polyline', points: [[(win.a + win.b) / 2, win.d], [(win.a + win.b) / 2, win.e]], role: 'opening' });
  s.push({ kind: 'polyline', points: [[-0.2, 0], [BW + 0.2, 0]], role: 'axis' });
  return s;
}
const F2 = {
  id: 'F2', view: 'elevation', wide: true,
  caption: '질감 약간 단계의 줄눈과 결. 같은 창 한 칸(폭 4, 층높이 3.35, 창 2.0 × 1.54)을 재료마다 그렸다. (a) 벽돌: 켜 0.067 과 창 머리 인방, (b) 콘크리트: 거푸집 판 0.9 × 1.8 의 이음과 폼타이 구멍, (c) 금속 판: 판 폭 1.0 의 세로 줄눈과 층 가운데 가로 이음, (d) 나무: 판 노출 0.15 의 겹친 판 선. 창 머리 아래의 칠한 띠는 해 높이 약 27도에서 창 깊이가 만드는 그늘이라 재료마다 폭이 다르다. 화면에서 줄 간격이 3 px 보다 촘촘해지면 몇 줄에 하나만 옅게 긋는다. 근거 [C2~C5, C14].',
  panels: MATS.map((m, i) => ({ title: `${m.name} · 창 깊이 ${f2(m.rec)}`, width: BW, height: BH, shapes: bay(m) })),
};

// F3 두께: 창 옆을 자른 평면 띠. 왼쪽이 밖. 겹은 #138 표 1
const LAYERS = { brick: [['벽돌', 0.09, 'cut'], ['공기층', 0.05, 'space'], ['단열', 0.1, 'space'], ['RC', 0.2, 'cut']], concrete: [['콘크리트', 0.2, 'cut'], ['단열', 0.1, 'space'], ['석고', 0.0125, 'cut']], metal: [['판', 0.004, 'cut'], ['하지', 0.06, 'space'], ['단열', 0.1, 'space'], ['RC', 0.2, 'cut']], timber: [['판', 0.02, 'cut'], ['통기', 0.02, 'space'], ['합판', 0.012, 'cut'], ['샛기둥·단열', 0.14, 'space'], ['석고', 0.0125, 'cut']] };
const F3 = {
  id: 'F3', view: 'plan', wide: true,
  caption: '벽 두께와 창 깊이. 창 옆을 자른 평면의 일부로, 왼쪽이 밖이다. 칠한 겹은 단단한 층(벽돌, 콘크리트, RC, 판), 옅은 겹은 공기층과 단열이다. 굵은 파란 선이 유리 자리로, 겉면에서 유리까지가 창 깊이다. 같은 건물이 재료만 바꿔도 벽 두께는 0.20~0.44 m, 창 깊이는 0.07~0.19 m 로 바뀌고, 그것이 뷰어의 난간 두께와 창 그늘 폭을 정한다. 근거 [C2~C5].',
  panels: MATS.map((m) => {
    const s = []; let x = 0; const y0 = 0.1, h = 0.45;
    for (const [n, t, role] of LAYERS[m.id]) { s.push({ kind: 'polygon', points: [[x, y0], [x + t, y0], [x + t, y0 + h], [x, y0 + h]], role }); x += t; }
    s.push({ kind: 'polyline', points: [[m.rec, y0 + h], [m.rec, y0 + h + 0.3]], role: 'accent' });
    s.push({ kind: 'polyline', points: [[0, y0 + h], [0, y0 + h + 0.3]], role: 'note' });
    s.push({ kind: 'text', at: [0, 1.02], text: `두께 ${f2(x)}`, size: 's', anchor: 'start', role: 'note' });
    s.push({ kind: 'text', at: [m.rec + 0.03, 0.8], text: `유리 ${f2(m.rec)}`, size: 's', anchor: 'start', role: 'note' });
    return { title: m.from, width: 0.6, height: 1.1, shapes: s };
  }),
};

// F4 구별: 정도마다 재료 둘씩 화면 전체를 견준 차이(평균과 가장 작은 짝)
const g4 = (v) => 0.4 + v * 1000 * 0.14; // ΔE ×1000 → m
const F4 = {
  id: 'F4', view: 'diagram',
  caption: '정도가 오르면 재료가 서로 얼마나 달라 보이나. 가로는 정도 0~3, 세로는 같은 시점의 두 그림(560 × 470 px)을 화소마다 견준 OKLab 차이의 평균(×1000)이다. 굵은 선은 재료 여섯 짝의 평균, 가는 선은 가장 덜 다른 짝이다. 땅·나무·하늘이 같아 숫자는 건물 몫만큼 작다. 정도 3 은 줄눈이 벽의 평균 색을 종이 쪽으로 당겨 2 보다 조금 내려간다. 근거 [C16, C17].',
  width: 7, height: 4.6,
  shapes: [
    { kind: 'polyline', points: [[0.4, 0.4], [6.6, 0.4]], role: 'grid' }, { kind: 'polyline', points: [[0.4, 0.4], [0.4, 4.4]], role: 'grid' },
    ...[10, 20].map((v) => ({ kind: 'polyline', points: [[0.4, g4(v / 1000)], [6.6, g4(v / 1000)]], role: 'grid' })),
    ...[10, 20].map((v) => ({ kind: 'text', at: [0.3, g4(v / 1000)], text: String(v), size: 's', anchor: 'end', role: 'note' })),
    { kind: 'polyline', points: R.levelPairs.map((p) => [1 + p.lvl * 1.7, g4(p.mean)]), role: 'accent' },
    { kind: 'polyline', points: R.levelPairs.map((p) => [1 + p.lvl * 1.7, g4(p.min)]), role: 'beyond' },
    ...R.levelPairs.map((p) => ({ kind: 'dot', at: [1 + p.lvl * 1.7, g4(p.mean)], text: String(k1000(p.mean)), role: 'accent' })),
    ...R.levelPairs.map((p) => ({ kind: 'dot', at: [1 + p.lvl * 1.7, g4(p.min)], text: `${k1000(p.min)} ${p.at.split('/').map((x) => NAME[x]).join('·')}`, role: 'note' })),
    ...LV.map((l) => ({ kind: 'text', at: [1 + l.id * 1.7, 0.15], text: `${l.id} ${l.name}`, size: 's', role: 'note' })),
  ],
};

// F5 무엇이 느낌을 내나: '셋 다'에서 하나씩 뺐을 때 그림이 바뀌는 양(재료마다)
const ab = Object.fromEntries(R.ablate.map((a) => [a.cond, a.fromAll])), bars = [['color', '재료색을 뺌'], ['shade', '볕과 그늘을 뺌'], ['noline', '선을 뺌']];
const remap = { color: ab.shade, shade: ab.color, noline: ab.noline }; // '선 + 볕과 그늘'이 곧 재료색을 뺀 그림이다
const F5 = {
  id: 'F5', view: 'diagram', wide: true,
  caption: '선, 볕과 그늘, 재료색 가운데 무엇이 그림을 가장 많이 바꾸나. 축측 전체 그림(셋 다 켠 것)에서 하나씩 뺀 그림과의 화소 차이(OKLab 평균, ×1000)를 재료마다 막대로 그렸다. 재료색을 빼면 23~49, 볕과 그늘을 빼면 25~27, 선을 빼면 6~7 이 바뀐다. 벽돌은 재료색이, 콘크리트는 볕과 그늘이 조금 더 크다. 큰 수가 곧 "실제 느낌"인지는 눈으로 보아야 하고, 비교 도판 3절에 그림이 있다. 근거 [C18~C20].',
  width: 9.6, height: 4.4,
  shapes: [
    { kind: 'polyline', points: [[0.3, 0.5], [9.4, 0.5]], role: 'grid' },
    ...MATS.flatMap((m, i) => [
      ...bars.map(([id], j) => { const x = 0.5 + i * 2.25 + j * 0.6, h = remap[id][i] * 1000 * 0.07; return { kind: 'polygon', points: [[x, 0.5], [x + 0.48, 0.5], [x + 0.48, 0.5 + h], [x, 0.5 + h]], role: j === 0 ? 'mass' : j === 1 ? 'zone' : 'ghost' }; }),
      ...bars.map(([id], j) => ({ kind: 'text', at: [0.74 + i * 2.25 + j * 0.6, 0.65 + remap[id][i] * 1000 * 0.07], text: String(k1000(remap[id][i])), size: 's', role: 'note' })),
      { kind: 'text', at: [1.1 + i * 2.25, 0.2], text: m.name, size: 's', role: 'note' },
    ]),
    ...bars.map(([, n], j) => ({ kind: 'text', at: [9.4, 4.2 - j * 0.35], text: `${['회색', '파랑', '빈 칸'][j]}: ${n}`, size: 's', anchor: 'end', role: 'note' })),
  ],
};

// F6 온도: 화면 전체의 평균 채도(가로)와 따뜻함 b(세로). 재료마다 정도 0→3
const xb = (c) => 0.5 + (c - 0.016) * 600, yb = (b) => 0.6 + (b + 0.002) * 230;
const F6 = {
  id: 'F6', view: 'diagram',
  caption: '재료를 바꿔도 화면의 온도는 한결같은가. 가로는 화면 전체의 평균 채도, 세로는 평균 b(노랑 쪽 +, 파랑 쪽 −)다. 재료마다 정도 0 에서 3 으로 선을 이었다. 정도 0 은 넷이 한 점에 모이고, 정도 2 에서 나무와 벽돌은 따뜻한 쪽, 금속은 0 아래로 조금 내려간다. 평균 채도는 0.018~0.029 로 연못 바탕(전체 평균 0.048 보다 낮은 띠) 안에 있다. 근거 [C21, C22].',
  width: 8.4, height: 4.4,
  shapes: [
    { kind: 'polyline', points: [[0.4, yb(0)], [8.2, yb(0)]], role: 'axis' }, { kind: 'polyline', points: [[0.4, 0.4], [0.4, 4.3]], role: 'grid' },
    { kind: 'text', at: [8.2, yb(0) + 0.2], text: 'b = 0', size: 's', anchor: 'end', role: 'note' },
    ...MATS.flatMap((m) => { const g = R.grid.filter((x) => x.mat === m.id), last = g[2]; return [{ kind: 'polyline', points: g.map((x) => [xb(x.C), yb(x.b)]), role: 'accent' }, { kind: 'dot', at: [xb(last.C), yb(last.b)], text: m.name, role: 'note' }]; }),
    { kind: 'text', at: [xb(R.grid[0].C) - 0.15, yb(R.grid[0].b) + 0.45], text: '정도 0 (넷이 모임)', size: 's', anchor: 'end', role: 'note' },
    { kind: 'text', at: [8.2, 0.2], text: '평균 채도 →', size: 's', anchor: 'end', role: 'note' },
  ],
};

// ---------- 주장표 ----------
const g = (mi, li) => R.grid.find((x) => x.mat === MATS[mi].id && x.lvl === li);
const scr = (mi, li) => R.screen[mi][li];
const sources = [
  { id: 'S1', title: '#148 색 뷰어 README(연못 팔레트의 규칙과 잰 값), 브랜치 claude/research-148-one-building-merge', url: 'https://github.com/lvnovrthts/archlang/blob/claude/research-148-one-building-merge/research/reports/2026-12-27-one-building-merge/color-viewer/README.md', kind: '원전' },
  { id: 'S2', title: '#138 재료·구법 v0 보고서 표 1(재료·구법 짝 아홉)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-26-facade-constructions/data.json', kind: '원전' },
  { id: 'S3', title: '이 카드의 계산: viewer/materials.js(규칙), measure.mjs → results.json(잰 값)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-152-semi-real-color/research/reports/2026-12-28-semi-real-color', kind: '원전' },
  { id: 'S4', title: '12-27 계획 회의록(#152 배경, D-249)', url: 'https://github.com/lvnovrthts/archlang/blob/claude/secretary-meeting-20261227/meetings/2026-12-27-planning.md', kind: '원전' },
  { id: 'S5', title: 'Metropolis, "The Postdigital Drawing Aesthetic"(#148 README 가 인용)', url: 'https://metropolismag.com/viewpoints/postdigital-drawing-aesthetic/', kind: '해설' },
  { id: 'S6', title: 'VMZINC, QUARTZ-ZINC 표면 마감(검색 결과로만 찾음, 열지 못함)', url: 'https://www.vmzinc.com/en-gb/surface-finishes/quartz-zinc', kind: '해설' },
  { id: 'S7', title: 'HunterLab, 벽돌 생산의 색 일관성과 분광 측색(검색 결과로만 찾음, 열지 못함)', url: 'https://hunterlab.com/blog/spectrophotometry-ensures-color-consistency-in-brick-production', kind: '해설' },
  { id: 'S8', title: 'Queensland 정부, 웨스턴 레드 시더 목재 성질(검색 결과로만 찾음, 열지 못함)', url: 'https://www.business.qld.gov.au/industries/farms-fishing-forestry/forests-wood/properties-timbers/western-red-cedar', kind: '해설' },
  { id: 'S9', title: 'PCI, Color and Texture Guide(건축 프리캐스트 콘크리트 색·질감 안내, 검색 결과로만 찾음, 열지 못함)', url: 'https://www.enterpriseprecast.com/uploads/Image/PCI-Color-and-Texture-Guide_web.pdf', kind: '해설' },
  { id: 'S10', title: '기억에 기댄 참고 그림(Atelier Bow-Wow 의 옅은 채색 축측, 포스트디지털 콜라주, 색지·색연필 계획안). 이번에 열지 못함', url: '', kind: '해설' },
];
const C = [];
const add = (claim, source, locator, grade, quote = '') => { C.push({ id: `C${C.length + 1}`, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research' }); };
add('연못 팔레트는 볕 드는 면을 밝기 0.92~0.96, 채도 0.010~0.012 의 따뜻한 쪽(색상 60~82)으로, 그늘·유리·선을 차가운 쪽(색상 274~277)으로 고정한다.', 'S1', '"기준은 연못의 온도감" 표', '원문확인');
add('#138 은 치장 벽돌 공간쌓기(M2)를 두께 0.44 m, 단위 0.2 × 0.067, 줄눈 0.01, 창 깊이 0.19 m 로 적었다.', 'S2', '표 1, M2 행', '원문확인');
add('#138 은 노출 콘크리트(M1)를 두께 0.31 m, 거푸집 판 0.6 × 1.2(유로폼) 또는 0.9 × 1.8(일본식), 판 이음 선과 폼타이 구멍 격자, 창 깊이 0.15 m 로 적었다.', 'S2', '표 1, M1 행', '원문확인');
add('#138 은 금속 판(M4)을 두께 0.36 m, 판 폭 1.0~2.0, 줄눈 0.008~0.01, 창 깊이 0.12 m 로 적었다.', 'S2', '표 1, M4 행', '원문확인');
add('#138 은 목재 사이딩(M8)을 두께 0.20 m, 판 노출 0.15, 겹친 판의 그늘 선, 창 깊이 0.07 m 로 적었다.', 'S2', '표 1, M8 행', '원문확인');
add('책임자는 흑백에 강조색이 아니라 "실제로 어떨지 간단하게만 느낄" 컨셉 색을 원했고, 시각을 예쁘게 만드는 것이 먼저라고 했다.', 'S4', '논의 1', '원문확인', '보이는 게 좋아야 돼');
add('나무와 초화류 그림체는 확정(D-249)이고 배색은 열려 있다.', 'S4', '결정 목록 D-249, 논의 1', '원문확인');
add('건축 도면의 배색이 채도를 누르고 파스텔로 가는 흐름이 있다는 글이 있다.', 'S5', '#148 README "연못의 출처" 절이 인용', '2차자료', 'suppressed or mute coloration');
add(`붉은 치장 벽돌의 대표 색으로 ${MATS[0].real}(OKLCH 밝기 ${f2(scr(0, 0).real[0])}, 채도 ${f3(scr(0, 0).real[1])}, 색상 ${Math.round(scr(0, 0).real[2])})을 골랐다.`, 'S7', '분광 측색 값은 열지 못함, 기억과 사진 인상', '추정');
add(`노출 콘크리트의 대표 색으로 ${MATS[1].real}(밝기 ${f2(scr(1, 0).real[0])}, 채도 ${f3(scr(1, 0).real[1])}, 약간 노란 회색)을 골랐다.`, 'S9', '열지 못함', '추정');
add(`금속 판의 대표 색으로 미리 풍화한 아연 판에 가까운 푸른 회색 ${MATS[2].real}(밝기 ${f2(scr(2, 0).real[0])}, 채도 ${f3(scr(2, 0).real[1])})을 골랐다.`, 'S6', '열지 못함', '추정');
add(`나무의 대표 색으로 새로 붙인 낙엽송·시더 사이딩에 가까운 꿀색 ${MATS[3].real}(밝기 ${f2(scr(3, 0).real[0])}, 채도 ${f3(scr(3, 0).real[1])}, 색상 ${Math.round(scr(3, 0).real[2])})을 골랐다.`, 'S8', '열지 못함', '추정');
add('규칙: 화면 밝기 = 종이 밝기 + (재료 밝기 − 종이 밝기) × kL, 화면 a·b = 재료 a·b × kC + 종이의 따뜻함 0.008(색상 70) × (1 − kC), 채도 상한 0.065. 정도 0~2 의 kL 은 0.20·0.40·0.65, kC 는 0.06·0.35·0.65 이고 정도 3 은 2 에 줄눈을 더한다.', 'S3', 'viewer/materials.js 의 RULE, LEVELS, screenColor', '원문확인');
add('질감 약간의 줄눈은 #138 의 단위로 긋는다: 벽돌 켜 0.067(모르타르는 벽보다 밝게), 거푸집 0.9 × 1.8 과 타이 구멍 0.6 × 0.45, 금속 판 폭 1.0, 나무 판 0.15.', 'S3', 'viewer/main.js 의 joints()', '원문확인');
add(`정도 2 의 화면 벽 색은 벽돌 ${scr(0, 2).wall}(밝기 ${f2(scr(0, 2).lch[0])}, 채도 ${f3(scr(0, 2).lch[1])}), 콘크리트 ${scr(1, 2).wall}(${f2(scr(1, 2).lch[0])}, ${f3(scr(1, 2).lch[1])}), 금속 ${scr(2, 2).wall}(${f2(scr(2, 2).lch[0])}, ${f3(scr(2, 2).lch[1])}), 나무 ${scr(3, 2).wall}(${f2(scr(3, 2).lch[0])}, ${f3(scr(3, 2).lch[1])})이다.`, 'S3', 'results.json screen', '원문확인');
add(`축측 전체 그림에서 재료 여섯 짝의 화소 차이 평균(×1000)은 정도 0·1·2·3 에서 ${R.levelPairs.map((p) => k1000(p.mean)).join('·')} 이다.`, 'S3', 'results.json levelPairs', '원문확인');
add(`가장 덜 다른 짝은 정도 0 에서 ${R.levelPairs[0].at.split('/').map((x) => NAME[x]).join('·')}(${k1000(R.levelPairs[0].min)}), 정도 1~3 에서 콘크리트·금속(${R.levelPairs.slice(1).map((p) => k1000(p.min)).join('·')})이다.`, 'S3', 'results.json levelPairs', '원문확인');
add(`셋 다 켠 그림에서 재료색을 빼면 그림이 ${ab.shade.map(k1000).join('·')}(벽돌·콘크리트·금속·나무), 볕과 그늘을 빼면 ${ab.color.map(k1000).join('·')}, 선을 빼면 ${ab.noline.map(k1000).join('·')} 바뀐다(×1000).`, 'S3', 'results.json ablate', '원문확인');
add(`선만 남긴 그림에서 재료 짝의 차이 평균은 ${k1000(R.pairs.lines)}, 볕과 그늘을 더하면 ${k1000(R.pairs.shade)}, 재료색만 더하면 ${k1000(R.pairs.color)}, 셋 다 ${k1000(R.pairs.all)} 이다(×1000).`, 'S3', 'results.json pairs', '원문확인');
add('선이 그림을 바꾸는 양은 작지만, 선이 없으면 창과 층이 색 덩어리로 뭉쳐 도면처럼 단정한 느낌이 사라진다.', 'S3', '비교 도판 3절을 보고 판단', '추정');
add(`화면 전체의 평균 채도는 ${f3(Math.min(...R.grid.map((x) => x.C)))}~${f3(Math.max(...R.grid.map((x) => x.C)))}, 평균 밝기는 ${f2(Math.min(...R.grid.map((x) => x.L)))}~${f2(Math.max(...R.grid.map((x) => x.L)))} 이다(재료 넷 × 정도 넷).`, 'S3', 'results.json grid', '원문확인');
add(`평균 b(따뜻함, ×1000)는 정도 0 에서 ${R.grid.filter((x) => x.lvl === 0).map((x) => k1000(x.b)).join('·')}, 정도 2 에서 ${R.grid.filter((x) => x.lvl === 2).map((x) => k1000(x.b)).join('·')}(벽돌·콘크리트·금속·나무)이다.`, 'S3', 'results.json grid', '원문확인');
add('색연필 계획안, 옅은 채색 축측, 색지 모형은 재료를 채도보다 밝기와 옅은 색 기미로 말하고, 그늘은 회색이 아닌 푸른 기운으로 칠하는 일이 많다.', 'S10', '기억, 이번에 열지 못함', '추정');

// ---------- 본문 ----------
const lv = (i) => LV[i].name, gp = R.levelPairs;
const data = {
  id: 'R-2026-12-28-semi-real-color',
  title: '반쯤 사실적인 색 v0: 재료 넷 × 사실적인 정도 넷을 같은 건물에서 견주기',
  date: '2026-12-28', dept: 'research', issue: 152,
  summary: [
    '#148 의 5층 건물을 벽돌·콘크리트·금속 판·나무 × 거의 흑백·옅은 재료색·또렷한 재료색·질감 약간으로 칠했다. 바탕(땅·하늘·그림자·선·나무·꽃)은 연못 그대로, 벽·인방·줄눈·벽 두께·창 깊이만 재료가 정한다.',
    '규칙: 밝기는 종이(연못 벽)에서 재료 쪽으로 20·40·65%, 채도는 6·35·65% 만 옮기고 상한 0.065. 종이의 따뜻함은 재료색이 진해질수록 물러난다.',
    `재료끼리의 차이(화면 전체, ×1000)는 정도 0·1·2·3 에서 ${gp.map((p) => k1000(p.mean)).join('·')}. 콘크리트와 금속이 가장 가깝고, 질감(줄눈)이 둘을 가른다. 화면 평균 채도는 0.018~0.029 로 한결같다.`,
    `셋 다 켠 그림에서 재료색을 빼면 ${Math.min(...ab.shade.map(k1000))}~${Math.max(...ab.shade.map(k1000))}, 볕과 그늘을 빼면 ${Math.min(...ab.color.map(k1000))}~${Math.max(...ab.color.map(k1000))}, 선을 빼면 ${Math.min(...ab.noline.map(k1000))}~${Math.max(...ab.noline.map(k1000))} 바뀐다. 추천: '질감 약간'(색은 또렷한 재료색의 세기). 뷰어와 비교 도판을 폴더에 붙였다.`,
    `도판 6장, 주장 ${C.length}개: 원문확인 ${C.filter((c) => c.grade === '원문확인').length} / 2차자료 ${C.filter((c) => c.grade === '2차자료').length} / 추정 ${C.filter((c) => c.grade === '추정').length}. 재료의 실제 색은 출처를 열지 못해 추정이다.`,
  ],
  abstract: `책임자가 원한 것은 흑백 도면에 강조색을 얹은 그림이 아니라 "지으면 대략 이런 느낌"을 주는 색이다. 이 보고서는 #148 의 5층 건물 한 채를 같은 시점에 두고 재료 넷(벽돌, 콘크리트, 금속 판, 나무)과 사실적인 정도 넷(거의 흑백, 옅은 재료색, 또렷한 재료색, 질감 약간)을 바꿔 칠했다. 땅·하늘·그림자·선·나무·꽃은 연못 팔레트 그대로 두고, 벽과 인방, 줄눈, 벽 두께와 창 깊이만 재료가 정하게 했다. 색은 한 줄의 규칙으로 뽑는다: 연못의 벽(종이)에서 재료의 실제 색 쪽으로 밝기를 더 많이, 채도를 더 적게 옮기고, 채도에 상한을 둔다. 같은 그림을 헤드리스 브라우저에서 재 보니 재료끼리의 차이는 정도와 함께 커지지만 콘크리트와 금속은 끝까지 가깝고, 둘을 가르는 것은 색보다 줄눈이었다. 하나씩 끄고 켜 보면 그림을 가장 많이 바꾸는 것은 재료색과 볕·그늘이고 선은 적게 바꾸지만, 선이 없으면 도면다움이 사라진다. 그래서 '질감 약간'을 추천한다. 재료의 실제 색은 이번에 출처를 열지 못해 추정이다.`,
  questions: ['재료의 색을 얼마나 덜어 내야 재료는 알아보이면서 도면처럼 단정한가.', '재료를 바꿔도 화면 전체의 온도가 한결같으려면 색을 어떻게 옮겨야 하나.', '선, 볕과 그늘, 재료색 가운데 무엇이 "실제 느낌"을 가장 많이 내나.'],
  sections: [
    { title: '출발점: 바탕은 연못, 바뀌는 것은 벽', body: [
      `책임자는 12-27 회의에서 흑백 위의 강조색이 아니라 "실제로 어떨지 간단하게만 느낄" 색을 원했고, 무엇보다 보이는 것이 좋아야 한다고 했다 [C6]. 나무와 초화류의 그림체는 이미 확정이고 배색만 열려 있다 [C7]. 그래서 이번 시험은 나무와 꽃, 땅과 하늘, 그림자와 선을 #148 의 **연못 팔레트**, 곧 볕 드는 면은 아주 옅고 따뜻하게, 그늘·유리·선은 차갑게 둔 배색 [C1] 그대로 두고 건물의 벽만 바꾼다.`,
      `벽이 바뀌면 색만 바뀌지 않는다. #138 은 같은 창을 재료마다 지으면 벽 두께가 0.20~0.44 m, 창 깊이가 0.07~0.19 m 로 달라진다고 적었다 [C2~C5]. 뷰어는 이 값을 받아 난간의 두께와 창 머리 그늘의 폭을 재료마다 바꾼다 [F3]. 벽돌의 그늘이 가장 깊고 나무 사이딩의 그늘이 가장 얕다.`,
      { figure: 'F3' },
      { note: '돌려 보는 뷰어와 비교 도판은 이 보고서 폴더의 viewer/index.html, viewer/plate.html 이다. 아티팩트로는 https://claude.ai/artifact/GhzzyZyWT9T6yHbknWB7sH (뷰어 아래 "비교 도판 →"). 재료와 정도를 바꾸고 옆으로 끌어 돌려 본다. 휴대폰에서도 된다.' },
      `재료마다 고른 실제 색은 대표값이다. 붉은 치장 벽돌, 약간 노란 회색의 노출 콘크리트, 푸른 회색의 미리 풍화한 아연 판, 꿀색의 새 낙엽송·시더 사이딩이다 [C9~C12]. 제조사 견본과 측색 자료를 찾았으나 이 세션에서는 열지 못해 모두 추정이다. 우리 말로 바꾸면, 이 값은 규칙을 시험하기 위한 자리표시이고 나중에 실제 값으로 갈아 끼운다.`,
    ] },
    { title: '색을 뽑는 규칙: 밝기는 많이, 채도는 적게', body: [
      `화면 색은 연못의 벽 색(종이)과 재료의 실제 색 사이에 놓는다 [C13]. **사실적인 정도**, 곧 종이에서 재료 쪽으로 얼마나 옮기나를 밝기와 채도에 따로 매긴다. 밝기는 20·40·65% 를, 채도는 6·35·65% 만 옮기고 채도는 0.065 에서 자른다 [F1]. 밝기를 더 많이 옮기는 까닭은 색연필 계획안이나 옅은 채색 축측이 재료를 채도보다 밝기와 옅은 기미로 말하는 일이 많고, 요즘 건축 도면의 배색이 채도를 누르는 흐름과도 맞아서다 [C23, C8]. 연못에서 가장 진한 색(꽃, 채도 0.094)보다 벽이 진하지 않게 하려는 것이 상한이다 [C1].`,
      { figure: 'F1' },
      `규칙의 결과로 정도 2 의 벽은 벽돌이 가장 어둡고 진하고, 나무가 따뜻하고 밝으며, 콘크리트와 금속은 거의 무채색으로 밝기와 색 기운만 조금 다르다 [C15]. 정도 0 은 넷이 거의 같은 종이 색이다. 이름 그대로 "거의 흑백"이고, 재료는 밝기의 기미로만 남는다.`,
      `**질감 약간**은 색을 더하지 않고 줄눈과 결의 기미만 긋는다 [C14, F2]. 벽돌은 켜마다 밝은 모르타르 선, 콘크리트는 거푸집 판 이음과 폼타이 구멍, 금속은 판 폭마다 세로 줄눈, 나무는 판마다 겹친 그늘 선이다. 건물 전체를 볼 때처럼 줄 간격이 화면에서 3 px 보다 촘촘해지면 몇 줄에 하나만 옅게 그어 면이 회색으로 뭉개지지 않게 했다. 사진 질감, 반사, 번짐은 쓰지 않았다.`,
      { figure: 'F2' },
    ] },
    { title: '얼마나 덜어 내야 알아보이나', body: [
      `같은 시점의 두 그림을 화소마다 견주면, 재료 여섯 짝의 평균 차이는 정도 0·1·2 에서 ${gp.slice(0, 3).map((p) => k1000(p.mean)).join('·')} 으로 정도와 함께 커진다 [C16, F4]. 바탕이 같아 차이는 건물 몫만큼만 나온다.`,
      `가장 늦게 갈라지는 짝은 콘크리트와 금속이다 [C17]. 둘 다 실제 색이 거의 무채색이라, 색을 아무리 옮겨도 밝기와 아주 옅은 온도 차이만 남는다. 정도 3 에서 평균 차이는 오히려 조금 줄지만(${k1000(gp[2].mean)} → ${k1000(gp[3].mean)}), 이름을 가리고 볼 때 둘을 가르는 것은 줄눈의 꼴이다: 거푸집 판의 네모와 타이 구멍, 판 줄눈의 세로선 [F2]. 우리 해석으로는 무채색 재료는 색이 아니라 단위의 꼴로 알아본다. 이 판단은 답을 알고 본 것이라 비교 도판 2절의 가린 그림으로 책임자가 다시 확인해야 한다.`,
      { figure: 'F4' },
      `그래서 첫 질문의 답은 둘로 나뉜다. 벽돌과 나무는 '옅은 재료색'에서 이미 알아보이고, '또렷한 재료색'에서 벽이 꽤 무거워진다. 콘크리트와 금속은 색만으로는 끝까지 애매하고 '질감 약간'이 있어야 갈린다.`,
    ] },
    { title: '온도를 한결같이: 종이의 따뜻함이 물러난다', body: [
      `화면 전체의 평균 채도는 재료 넷 × 정도 넷에서 0.018~0.029, 평균 밝기는 0.78~0.84 로 좁은 띠 안에 있다 [C21, F6]. 땅·하늘·나무가 화면의 대부분이고 벽의 채도에 상한을 둔 덕이다.`,
      `따뜻함(b)은 재료를 따라 갈린다 [C22]. 정도 0 에서 넷은 같은 따뜻한 종이이고, 정도 2 에서 나무와 벽돌은 더 따뜻해지고 금속은 0 아래로 조금 내려간다. 처음에는 볕의 따뜻함을 모든 재료에 같은 양 더했는데, 그러면 금속의 푸른 기운이 지워져 콘크리트와 구별되지 않았다. 그래서 종이의 따뜻함을 (1 − kC) 만큼만 더해 재료색이 진해질수록 물러나게 했다 [C13]. 우리 말로 바꾸면, 화면의 온도는 바탕이 지키고 벽은 자기 온도를 조금 가져도 된다.`,
      { figure: 'F6' },
      `지붕은 연못의 분홍빛 지붕 대신 옅은 중성 회색으로 바꿨다. 분홍 지붕은 콘크리트와 금속 위에서 따로 놀았다(비교 도판 첫 판). 이것은 눈으로 보고 버린 안이다.`,
    ] },
    { title: '무엇이 실제 느낌을 내나', body: [
      `축측 전체 그림에서 셋 다 켠 것과 하나씩 뺀 것을 견주면, 재료색을 뺄 때 ${Math.min(...ab.shade.map(k1000))}~${Math.max(...ab.shade.map(k1000))}, 볕과 그늘을 뺄 때 ${Math.min(...ab.color.map(k1000))}~${Math.max(...ab.color.map(k1000))}, 선을 뺄 때 ${Math.min(...ab.noline.map(k1000))}~${Math.max(...ab.noline.map(k1000))} 이 바뀐다 [C18, F5]. 벽돌처럼 진한 재료는 재료색이, 콘크리트처럼 옅은 재료는 볕과 그늘이 더 크다.`,
      `재료끼리의 차이로 보아도 같다. 선만 남기면 재료 짝의 차이가 ${k1000(R.pairs.lines)}, 볕과 그늘을 더해도 ${k1000(R.pairs.shade)} 이지만 재료색을 더하면 ${k1000(R.pairs.color)} 로 뛴다 [C19]. 재료를 알아보게 하는 것은 재료색이고, 볕과 그늘은 덩어리와 깊이를 준다.`,
      { figure: 'F5' },
      `선은 숫자로는 가장 작다. 그러나 선을 뺀 그림은 창과 층 줄이 색 덩어리로 뭉쳐 렌더처럼 보이고, 책임자가 말한 "도면처럼 단정한" 느낌이 사라진다 [C20]. 우리 해석으로는 실제 느낌은 재료색과 그늘이 내고, 단정함은 선이 지킨다. 셋 중 하나를 버리는 것이 아니라 역할이 다르다.`,
    ] },
  ],
  conclusion: [
    `추천은 '질감 약간'이다. 색의 세기는 '또렷한 재료색'과 같고 줄눈과 결의 기미를 더한다. 벽돌·나무는 색으로, 콘크리트·금속은 줄눈의 꼴로 갈리고, 넓게 볼 때는 줄눈이 저절로 옅어진다 [C16, C17]. 우리에게는 메인 뷰의 "컨셉 색" 기본값 후보다. 벽돌이 무겁게 느껴지면 '옅은 재료색'의 세기에 줄눈만 더하는 중간 안도 같은 규칙으로 바로 만들 수 있다.`,
    `색은 한 줄의 규칙(종이 → 재료, 밝기는 많이·채도는 적게·상한 0.065)으로 뽑을 수 있고, 재료를 바꾸면 색과 두께와 줄눈이 함께 바뀐다 [C13, C14]. 우리에게는 #138 의 외피 구법 모듈에 '대표 색' 칸 하나만 더하면 화면이 따라온다는 뜻이다.`,
    `실제 느낌은 재료색과 볕·그늘이 내고, 선은 단정함을 지킨다 [C18, C20]. 그래서 셋을 모두 켜 두되, 선은 가늘게 그대로 두는 것이 연못의 그림체와 맞다.`,
    `남은 일: 재료의 실제 색을 제조사 견본과 측색 값으로 갈아 끼우기, 이름을 가린 확인을 책임자가 하기, 지붕·바닥·유리와 섞인 재료, 날씨에 든 재료(은회색 나무, 아연 파티나).`,
  ],
  method: `카드 #152 의 질문 셋을 그대로 썼다. 출발 파일은 #148 브랜치(claude/research-148-one-building-merge)의 color-viewer 로, 건물 치수(model.js)와 나무·초화류(tree.js, plant.js), 그림자·선 따기(core.js, ink.js)는 고치지 않고 복사했다. 바꾼 것은 벽 두께와 창 깊이를 재료가 정하게 한 것(core.js 의 setThick), 재료와 정도를 고르는 화면(main.js), 색 규칙(materials.js), 줄눈(main.js 의 joints)이다. 재료의 겹과 단위는 #138 표 1 을 읽었다. 재료의 실제 색은 웹 검색으로 제조사·측색 자료를 찾았지만 이 세션에는 웹 열람 도구가 없어 열지 못했고, 기억과 사진 인상으로 고른 대표값을 썼다(추정). 비교 도판(viewer/plate.html)은 같은 그림 그리기 코드로 16장과 가린 8장, 끄고 켠 10장을 그린다. 같은 그림을 measure.mjs 가 헤드리스 Chromium 에서 560 × 470 px 로 그려 화소 셋에 하나씩 OKLab 로 바꾸고, 평균 밝기·채도·b 와 두 그림의 평균 차이를 results.json 에 적었다. gen.mjs 가 그 값으로 이 보고서의 data.json 과 도판을 만든다. 데스크톱 1300 px 와 휴대폰 390 × 844 에서 뷰어와 비교 도판을 스크린샷으로 확인했다.`,
  sources, claims: C,
  figures: [F1, F2, F3, F4, F5, F6],
  limitations: [
    '재료의 실제 색 넷은 출처를 열지 못한 추정이다(S6~S9 는 검색 결과로만 찾음). 규칙은 값과 따로 있어 값만 갈아 끼우면 된다.',
    '참고 그림(색연필 계획안, 색지 모형, 현상설계 이미지)을 이번에 열어 재지 못했다. 목록은 기억에 기댄 것이다(C23, 추정).',
    '화소 차이는 "실제 느낌"의 대용값이다. 느낌은 책임자가 비교 도판을 보고 정한다. 이름을 가린 확인도 답을 아는 우리가 본 것이라 시험이 아니다.',
    '창의 자리는 #148(벽돌 켜에 맞춘 창)을 모든 재료에 그대로 썼다. #138 은 콘크리트·금속에서 창이 격자에 맞춰 바뀐다고 했지만 이번에는 고치지 않았다.',
    '지붕·바닥·유리는 재료와 무관하게 한 값이다. 한 건물에 재료가 섞이는 경우는 다루지 않았다.',
    '화단의 풀과 꽃에는 건물 그림자가 덮이지 않는다(#148 그대로).',
  ],
  next: [
    'GUI 후보 ①: 재료 색을 견본 값으로 바꾸고 "날씨에 든" 상태 하나 더하기(은회색 나무, 아연 파티나, 때 탄 콘크리트) — 같은 규칙에 값만 더한다.',
    'GUI 후보 ②: 지붕·바닥·유리와 두 재료가 섞인 입면(기단 벽돌 + 위층 금속처럼)의 색 규칙과 경계 줄눈 — #148 기록의 재료 줄과 잇는다.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', C.length, 'claims', C.filter((c) => c.grade === '원문확인').length, C.filter((c) => c.grade === '2차자료').length, C.filter((c) => c.grade === '추정').length);
