#!/usr/bin/env node
// #161 보고서 data.json 을 만든다. 도판은 모두 아래 값에서 계산한 SVG 폴리곤이다.
// 사용법: node research/reports/2026-12-29-color-viewer-quality/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-29-color-viewer-quality
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), r3 = (v) => Math.round(v * 1000) / 1000;
const T = (at, text, o = {}) => ({ kind: 'text', at, text, size: 's', anchor: 'start', role: 'note', ...o });
const box = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], role });
const line = (pts, role) => ({ kind: 'polyline', points: pts.map((p) => p.map(r3)), role });

// ---- 모형 값 (viewer/model.js) ----
const LEV = [4.02, 7.37, 10.72, 14.07, 17.42], TOP = 18.425, ROOF = 17.42;

// F1: 금속 판 벽 꼭대기 6 m 를 입면으로. 높이 14 m 를 0 으로 둔다
function f1(after) {
  const z0 = 14, S = [box(0, 0, 6, TOP - z0, 'beyond')];
  for (let u = 1; u < 6; u++) S.push(line([[u, 0], [u, TOP - z0]], 'grid'));
  for (const z of LEV) if (z > z0) S.push(line([[0, z - z0], [6, z - z0]], 'beyond'));
  const floors = [0, ...LEV];
  if (!after) for (const z of floors) { const m = z + 1.67; if (m > z0) S.push(line([[m > TOP ? -0.4 : 0, m - z0], [m > TOP ? 6.4 : 6, m - z0]], m > TOP ? 'accent' : 'grid')); }
  else floors.forEach((z, i) => { const z1 = i + 1 < floors.length ? floors[i + 1] : TOP; if (z1 <= ROOF + 0.01 && (z + z1) / 2 > z0) S.push(line([[0, (z + z1) / 2 - z0], [6, (z + z1) / 2 - z0]], 'grid')); });
  S.push(T([0.1, TOP - z0 + 0.12], '벽 꼭대기 18.425'));
  S.push(T([0.1, LEV[4] - z0 + 0.12], '5층 바닥 17.42'));
  if (!after) { S.push(T([0.1, 19.09 - z0 + 0.14], '층 가운데 이음 17.42 + 1.67 = 19.09', { role: 'accent' })); S.push({ kind: 'dim', points: [[6.2, TOP - z0], [6.2, 19.09 - z0]], text: '0.665' }); }
  else S.push(T([0.1, (14.07 + ROOF) / 2 - z0 + 0.12], '4층 가운데 15.75'));
  return { title: after ? '고친 뒤: 지붕 아래 층에만, 벽 안으로 자름' : '고치기 전: 층마다 + 1.67, 자르지 않음', width: 6.8, height: 5.6, shapes: S };
}

// F2: 벽돌 줄눈이 벽에 더하는 평균 진하기(덮는 몫 × 진하기)를 화면 1 m 당 CSS 화소 s 에 따라
const before = (s) => { const n = Math.max(1, Math.ceil(3 / (0.067 * s))), w = Math.max(0.5, 0.01 * s); return (0.9 / Math.sqrt(n)) * Math.min(1, w / (n * 0.067 * s)); };
const after = (s, dpr = 2.6) => { const dev = s * dpr, px = 0.067 * dev, t = Math.max(0, Math.min(1, (px - 3) / 3)), wd = 0.012 * dev, thin = wd < 1, cover = (0.012 / 0.067) * 0.9; const lc = thin ? 0.9 * t * Math.max(0.5, wd) / px : 0.9 * t * 0.012 / 0.067; return cover * (1 - t) + lc; };
function f2() {
  const X = (s) => 1 + (s - 4) / 4, Y = (m) => 0.6 + m * 24, S = [];
  S.push(box(X(8), 0.6, X(12.6), 5.6, 'space'), box(X(24.8), 0.6, X(40.5), 5.6, 'space'));
  S.push(line([[X(4), 0.6], [X(46), 0.6]], 'grid'), line([[X(4), 0.6], [X(4), 5.6]], 'grid'));
  for (const s of [10, 20, 30, 40]) S.push(T([X(s) - 0.15, 0.2], String(s)));
  for (const m of [0.05, 0.1, 0.15, 0.2]) { S.push(line([[X(4), Y(m)], [X(46), Y(m)]], 'grid')); S.push(T([0.05, Y(m) - 0.08], (m * 100).toFixed(0) + '%')); }
  const pts = (f) => { const o = []; for (let s = 4; s <= 46.01; s += 0.25) o.push([X(s), Y(f(s))]); return o; };
  S.push(line(pts(before), 'ghost'), line(pts(after), 'accent'));
  S.push(T([X(8), 5.3], '전체 8~12.6'), T([X(24.8), 5.3], '가까이 24.8~40.5'));
  S.push(T([X(14), Y(0.04)], '고치기 전: 몇 줄에 하나', { role: 'ghost' }), T([X(14), Y(0.185)], '고친 뒤: 평균색 ↔ 줄', { role: 'accent' }));
  S.push(T([X(33), 0.2], '화면 1 m 당 CSS px'));
  return { id: 'F2', view: 'diagram', wide: true, width: 12.4, height: 5.8, shapes: S,
    caption: '벽돌 줄눈이 벽 색에 더하는 평균 진하기(덮는 몫 × 진하기)를 화면 배율에 따라 계산했다. 가로는 화면에서 1 m 가 몇 CSS 화소인가, 세로는 줄눈 색이 벽을 덮는 몫이다. 옅은 선은 고치기 전 규칙(3 px 보다 촘촘하면 n 줄에 하나만, 진하기 ÷ √n, 굵기 최소 0.5 px)으로, n 이 바뀔 때마다 톱니처럼 뛴다. 진한 선은 고친 규칙(장치 화소 3 px 아래는 고르게 깐 평균색, 6 px 위는 줄 전부, 사이는 섞음)으로 16% 근처에서 거의 평평하다. 회색 띠는 휴대폰(412 × 850, 배율 2.6)에서 잰 전체·가까이 시점의 배율 범위다. 근거 [C3, C5, C9].' };
}

// F3: 품질 확인표. 눈으로 본 판정. P 통과, U 고르지 않음(띠·얼룩·물결), B 깨짐(벽 밖의 선), M 약간(희미한 물결)
const MATS = [['brick', '벽돌'], ['concrete', '콘크리트'], ['metal', '금속 판'], ['timber', '나무']];
const ALL = (c) => Array(8).fill(c), ODD = (a, b) => [0, 1, 2, 3, 4, 5, 6, 7].map((d) => (d % 2 ? a : b));
const JUDGE = {
  before: { brick: { whole: ALL('U'), close: ALL('U') }, concrete: { whole: ALL('U'), close: [0, 1, 2, 3, 4, 5, 6, 7].map((d) => (d === 1 || d === 5 ? 'U' : 'P')) }, metal: { whole: ALL('B'), close: ALL('B') }, timber: { whole: ALL('U'), close: ODD('U', 'P') } },
  after: { brick: { whole: ALL('P'), close: ALL('P') }, concrete: { whole: ALL('P'), close: ALL('P') }, metal: { whole: ALL('P'), close: ALL('P') }, timber: { whole: ALL('P'), close: [0, 1, 2, 3, 4, 5, 6, 7].map((d) => (d === 4 || d === 7 ? 'M' : 'P')) } },
};
const ROLE = { P: 'space', U: 'zone', B: 'accent', M: 'ghost' };
function f3panel(tag) {
  const S = [], left = 2.2, cw = 0.62;
  ['전체', '가까이'].forEach((t, k) => S.push(T([left + k * (8 * cw + 0.3), 5.0], t)));
  MATS.forEach(([id, name], i) => {
    const y = 3.6 - i * 1.05; S.push(T([0.05, y + 0.25], name));
    ['whole', 'close'].forEach((dist, k) => JUDGE[tag][id][dist].forEach((c, d) => { const x = left + k * (8 * cw + 0.3) + d * cw; S.push(box(x, y, x + cw - 0.1, y + 0.8, ROLE[c])); if (c !== 'P') S.push(T([x + 0.12, y + 0.25], c === 'U' ? '띠' : c === 'B' ? '뜸' : '약')); }));
  });
  for (let d = 0; d < 8; d += 2) S.push(T([left + d * cw + 0.08, 4.45], 'd' + d), T([left + 8 * cw + 0.3 + d * cw + 0.08, 4.45], 'd' + d));
  return { title: tag === 'before' ? '고치기 전 (#152 뷰어)' : '고친 뒤 (이 카드의 뷰어)', width: 12.6, height: 5.3, shapes: S };
}
const count = (tag) => { const o = { P: 0, U: 0, B: 0, M: 0 }; for (const [id] of MATS) for (const dist of ['whole', 'close']) for (const c of JUDGE[tag][id][dist]) o[c]++; return o; };
const CB = count('before'), CA = count('after');

// F5: 볕 드는 면의 밝기·채도. 색 값은 viewer/palettes.js, viewer/materials.js
const lin = (c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
function toLch(h) { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b), A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B)]; }
const PTS = [['땅', toLch('#e9e4dc')], ['앞마당', toLch('#f5f1ea')], ['벽(종이)', toLch('#f7efe9')], ['지붕 전', [0.9, 0.008]], ['지붕 뒤', [0.935, 0.011]]];
function f5() {
  const X = (c) => 1 + c * 400, Y = (L) => 0.5 + (L - 0.86) * 40, S = [box(X(0.010), Y(0.92), X(0.012), Y(0.96), 'zone')];
  S.push(line([[X(0), Y(0.86)], [X(0.016), Y(0.86)]], 'grid'), line([[X(0), Y(0.86)], [X(0), Y(0.98)]], 'grid'));
  for (const L of [0.88, 0.9, 0.92, 0.94, 0.96]) { S.push(line([[X(0), Y(L)], [X(0.016), Y(L)]], 'grid')); S.push(T([0.05, Y(L) - 0.06], L.toFixed(2))); }
  for (const c of [0.004, 0.008, 0.012]) S.push(T([X(c) - 0.2, 0.15], c.toFixed(3)));
  PTS.forEach(([n, [L, C]], i) => { const p = [X(C), Y(L)]; S.push({ kind: 'circle', at: p.map(r3), r: 0.09, role: n === '지붕 전' ? 'ghost' : n === '지붕 뒤' ? 'accent' : 'mass' }); S.push(T([p[0] + (i === 1 ? -1.05 : 0.15), p[1] - 0.06], n, n === '지붕 뒤' ? { role: 'accent' } : {})); });
  S.push({ kind: 'arrow', points: [[X(0.008), Y(0.9)].map(r3), [X(0.011), Y(0.935)].map(r3)], role: 'accent' });
  S.push(T([X(0.0098), Y(0.906)], '↑ 연못의 볕 드는 면'), T([X(0.0005), Y(0.975)], '밝기 L'), T([X(0.0135), 0.15], '채도 C'));
  return { id: 'F5', view: 'diagram', width: 8.2, height: 5.6, shapes: S,
    caption: `컬러 다듬기 하나: 지붕. 세로는 밝기(OKLCH L), 가로는 채도(C)다. 칠한 띠는 연못 팔레트가 볕 드는 면에 고정한 범위(밝기 0.92~0.96, 채도 0.010~0.012)다. 예전 지붕(빈 원, L 0.90 · C 0.008)은 땅(L ${PTS[0][1][0].toFixed(3)})보다 어두워 볕을 가장 많이 받는 면이 그늘처럼 읽혔다. 고친 지붕(L 0.935 · C 0.011, 색상 74)은 띠 안에서 땅보다 조금 밝다. 재료와 상관없이 같은 값이다. 근거 [C10~C12].` };
}

// F4: 흑백과 컬러가 같이 쓰는 것과 다른 것
function f4() {
  const S = [box(3.4, 2.2, 8.6, 5.4, 'mass'), box(0.2, 0.05, 5.6, 1.95, 'space'), box(6.4, 0.05, 11.8, 1.95, 'space')];
  ['같이 쓰는 것 (한 벌)', '건물 상자·창·벽 두께·창 깊이', '시점과 돌리기, 해 방향', '그림자 모양(같은 던지기)', '줄눈 규칙(화소로 재고 멀면 접음)', '선 위계, 나무·초화류 모양'].forEach((t, i) => S.push(T([3.6, 5.05 - i * 0.5], t, i ? {} : { role: 'accent' })));
  ['컬러', '재료색 면 · 연못 바탕', '그림자는 푸른 색을 곱함', '멀면 줄눈 평균색을 깐다'].forEach((t, i) => S.push(T([0.4, 1.65 - i * 0.42], t, i ? {} : { role: 'accent' })));
  ['흑백', '흰 면 · 먹 선', '그림자는 사선 해칭', '멀면 줄눈을 긋지 않는다'].forEach((t, i) => S.push(T([6.6, 1.65 - i * 0.42], t, i ? {} : { role: 'accent' })));
  S.push({ kind: 'arrow', points: [[4.6, 2.2], [3.2, 1.9]], role: 'note' }, { kind: 'arrow', points: [[7.4, 2.2], [8.8, 1.9]], role: 'note' });
  return { id: 'F4', view: 'diagram', wide: true, width: 12, height: 5.6, shapes: S,
    caption: '같은 건물을 두 벌로 볼 때 같이 쓰는 것과 갈리는 것. 단추 하나(컬러 / 흑백)는 칠하는 값의 묶음만 바꾸고 기하와 시점과 그림자 모양은 건드리지 않는다. 흑백은 #148 의 "흑백 선" 팔레트와 해칭을 그대로 쓴다. 휴대폰 크기에서 같은 시점을 나란히 찍은 그림은 shots/mono-color-toggle.jpg 다. 근거 [C13, C15, C16].' };
}

const SRC = 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/';
const ME = 'https://github.com/lvnovrthts/archlang/tree/claude/research-161-color-viewer-quality/research/reports/2026-12-29-color-viewer-quality';
const data = {
  id: 'R-2026-12-29-color-viewer-quality', title: '컬러 뷰어 품질 고치기: 줄눈은 벽 안에서, 멀면 평균색으로, 흑백·컬러 두 벌', date: '2026-12-29', dept: 'research', issue: 161,
  summary: [
    '#152 색 뷰어의 두 결함을 고쳤다. 금속 판의 층 가운데 이음이 5층 바닥(17.42)에도 + 1.67 m 를 그어 벽 꼭대기보다 0.665 m 위, 지붕 위에 떴다. 이제 지붕 아래 층에만 긋고 모든 줄눈을 벽 면 안으로 자른다.',
    '벽돌·콘크리트·나무의 띠와 얼룩은 "3 px 보다 촘촘하면 n 줄에 하나" 규칙 탓이었다. 배율이 바뀔 때 평균 진하기가 톱니처럼 뛰고, 비스듬한 면은 배율을 줄이지 않아 물결이 졌다. 2.6 배 화면을 2 배로 그려 늘린 것도 거들었다. 이제 줄 간격을 면마다 장치 화소로 재서 3 px 아래면 평균색, 6 px 위면 줄 전부로 그린다.',
    `확인표: 재료 4 × 방향 8 × 전체·가까이 = 64칸을 휴대폰 크기로 찍어 직접 보았다. 고치기 전 통과 ${CB.P}, 띠 ${CB.U}, 뜸 ${CB.B}. 고친 뒤 통과 ${CA.P}, 약간 ${CA.M}(나무 가까이 두 방향의 희미한 물결). 다시 돌리는 스크립트 quality.mjs 를 폴더에 두었다.`,
    '흑백 / 컬러 단추를 더했다. 기하·시점·그림자 모양·줄눈 규칙은 같이 쓰고 칠과 그늘 표현만 바꾼다. 컬러 다듬기 하나: 지붕을 연못의 볕 드는 면 범위(L 0.935, C 0.011)로 올렸다.',
    '도판 5장, 주장 20개: 원문확인 15 / 2차자료 1 / 추정 4.',
  ],
  abstract: '책임자는 #152 의 색 뷰어를 보고 그래픽이 자꾸 깨진다고 했고, 흑백을 없애자는 것이 아니라 두 벌을 가져가며 컬러를 진화시키자고 했다. 이 카드는 그 뷰어를 복사해 두 결함을 고치고, 고친 것을 휴대폰 크기의 멈춘 그림 128장(고치기 전·뒤 각 64장)으로 확인했다. 첫째 결함은 금속 판의 층 가운데 가로 이음이다. 층마다 바닥에서 1.67 m 위에 줄을 긋는데 지붕 높이인 5층 바닥에도 그어 줄 하나가 벽 꼭대기보다 0.665 m 위에 떴다. 둘째는 벽돌·콘크리트·나무 줄눈의 띠와 얼룩이다. 화면에서 3 px 보다 촘촘하면 몇 줄에 하나만 긋는 규칙이 배율에 따라 평균 진하기를 계단처럼 바꾸었고, 비스듬히 보이는 면에서는 촘촘한 줄이 화소와 맞물려 물결을 만들었다. 2.6 배 화면에서 그림을 2 배로 그려 늘린 것도 가는 줄을 뭉개는 데 거들었다. 고친 규칙은 면마다 줄 간격을 장치 화소로 재어, 3 px 아래면 줄 대신 줄눈이 덮는 몫만큼 평균색을 깔고 6 px 위면 줄을 모두 긋고 그 사이는 섞는다. 모든 줄눈은 벽 면 안으로 자른다. 같은 뷰어에 흑백 / 컬러 단추를 붙였고, 두 벌은 기하와 그림자 모양과 줄눈 규칙을 같이 쓰고 칠과 그늘 표현만 다르다. 컬러는 지붕 하나를 다듬었다: 땅보다 어둡던 지붕을 연못 팔레트의 볕 드는 면 범위로 올렸다. 판정은 기계로 센 값이 아니라 찍은 그림을 직접 본 결과이며, 나무의 비스듬한 면 가까이에 희미한 물결 두 칸이 남았다.',
  questions: ['재료의 줄눈을 어느 크기로 보아도 고르게 그리려면 어떻게 그려야 하나. 멀면 무엇으로 바꾸나.', '같은 건물을 흑백과 컬러 두 벌로 볼 때, 무엇을 같이 쓰고 무엇이 달라져야 하나.', '컬러를 한 걸음 더 보기 좋게 만드는 것은 무엇인가(지붕, 바닥, 유리, 섞인 재료 가운데).'],
  sections: [
    { title: '무엇이 깨졌나', body: [
      '12-28 회의에서 휴대폰 크기로 찍어 본 결함은 둘이었다. 금속 판의 가로 줄눈 하나가 지붕 위에 떠 있고, 벽돌과 콘크리트의 줄눈이 고르지 않은 띠와 얼룩으로 보였다 [C14]. 돌리는 동안 나무와 색이 거칠어지는 것은 책임자가 최적화 문제라며 넘겼다 [C13]. 그래서 이 카드는 멈춘 그림만 본다.',
      '떠 있는 줄은 코드 한 줄에서 나온다. 금속 판의 층 가운데 이음은 1층 바닥과 각 층 바닥에서 1.67 m 위에 긋는데 [C1], 층 목록의 마지막 값 17.42 는 지붕 높이라서 19.09 m 에 줄이 하나 더 생긴다. 벽 꼭대기는 18.425 m 이므로 그 줄은 0.665 m 위 허공, 축측에서는 지붕 면 위로 보인다 [C2]. 그림 F1 의 왼쪽 칸이 그 자리다. 고치기 전 뷰어는 줄눈을 벽 면으로 자르지도 않았다.',
      { figure: 'F1' },
      '띠와 얼룩은 줄을 솎는 규칙에서 나온다. 예전 규칙은 줄 간격이 화면에서 3 px 보다 좁으면 n 줄에 하나만 긋고 진하기를 √n 로 나눈다 [C3]. n 은 배율에 따라 1, 2, 3 … 으로 뛰므로 벽이 띠는 평균 진하기도 톱니처럼 뛴다(그림 F2 의 옅은 선). 같은 화면 안에서도 정면과 비스듬한 면은 줄의 화면 간격이 다른데 규칙은 면의 기울기를 보지 않고 같은 배율 s 를 썼다 [C3]. 그래서 비스듬한 면에서는 2 px 안팎의 줄이 화소와 맞물려 물결이 졌다 [C6]. 여기에 멈춘 그림을 배율 2 로 그려 2.6 배 화면에 늘려 붙였기 때문에 [C4] 한 줄이 어떤 곳에서는 한 화소, 어떤 곳에서는 두 화소로 번졌다. 우리 말로 바꾸면, 줄이 화소보다 촘촘해질 때 몇 줄을 버리는 방식이 문제였고, 버리지 말고 평균을 내야 했다 [C8, C9].',
    ] },
    { title: '고친 방법: 줄 간격을 화소로 재고, 멀면 평균색으로', body: [
      '고친 규칙의 핵심은 줄을 솎지 않고 섞는 것이다. 면마다 1 m 가 줄에 수직으로 몇 화소인지를 투영에서 직접 재고 [C7], 그 값에 장치 배율을 곱해 줄 간격을 장치 화소로 얻는다. 간격이 3 px 아래면 줄을 긋지 않고, 줄눈이 벽을 덮는 몫(벽돌이면 줄눈 폭 12 mm ÷ 켜 67 mm × 진하기)만큼 줄눈 색을 벽 전체에 고르게 깐다. 6 px 위면 줄을 모두 긋는다. 그 사이는 줄을 옅게 하고 옅어진 만큼 평균색을 더한다. 이렇게 하면 벽이 띠는 평균 진하기가 배율과 상관없이 거의 같다(그림 F2 의 진한 선) [C7].',
      { figure: 'F2' },
      '멀면 무엇으로 바꾸나에 대한 답은 평균색이다. 벽돌은 휴대폰 전체 시점에서 켜 간격이 1.6 장치 px 안팎이라 [C5] 줄이 사라지고 모르타르가 섞인 조금 밝은 벽돌색 한 면이 된다. 가까이 다가가면 줄이 서서히 나타난다. 콘크리트의 폼타이 구멍은 지름이 한 화소가 안 되면 아예 찍지 않는다. 예전에는 0.6 px 점이 전체 시점에서 얼룩으로 보였다 [C6].',
      '줄눈은 이제 모두 벽 면 안으로 자르고, 금속 판의 층 가운데 이음은 지붕 아래 층에만, 층 높이의 한가운데에 긋는다(그림 F1 오른쪽 칸) [C7]. 콘크리트의 거푸집 가로 줄은 예전에 땅에서부터 0.9 m 마다 그어 층 바닥선과 어긋났다 [C16]. 거푸집은 층마다 슬래브에서 다시 세운다고 보고 층 바닥에서 0.9 m 씩 다시 쌓게 했다 [C17]. 그래서 모든 층의 줄이 창과 같은 자리에 온다.',
      '멈춘 그림은 화면 배율 그대로(최대 3) 그린다. 2.6 배 화면이면 화소 수가 1.69 배가 되지만 돌리는 동안은 예전처럼 1.5 배로 그리므로 손에 느껴지는 속도는 바뀌지 않는다 [C4, C18].',
    ] },
    { title: '품질 확인표', body: [
      `확인은 재료 넷 × 방향 여덟 × (전체, 가까이)를 휴대폰 크기(412 × 850, 배율 2.6)에서 멈춰 찍고 직접 본 것이다 [C5]. 방향은 처음 여는 축측 시점에서 45도씩 돌린 여덟이다. 가까이는 같은 그리기 코드를 화면 3 배로 그린 뒤 카메라에 가장 가까운 모서리의 높이 14.4 m 자리를 한 화면만큼 잘라 냈다. 뷰어에 손가락 확대가 없어서다. 그림 F3 은 눈으로 본 판정이다. 고치기 전 64칸 가운데 통과 ${CB.P}, 띠·얼룩·물결 ${CB.U}, 벽 밖으로 뜬 선 ${CB.B} 이었고, 고친 뒤 통과 ${CA.P}, 희미한 물결 ${CA.M} 이다 [C6, C7].`,
      { figure: 'F3' },
      { table: { head: ['재료', '고치기 전에 본 것', '고친 뒤에 본 것'], rows: [
        ['벽돌', '전체에서 밝고 어두운 줄이 고르지 않은 띠. 가까이에서 비스듬한 면에 물결, 정면은 두 줄에 하나', '전체는 고른 벽돌색 한 면. 가까이에서 켜마다 줄, 비스듬한 면은 고른 색'],
        ['콘크리트', '전체에서 폼타이 점이 얼룩, 거푸집 줄과 층 바닥선이 겹쳐 두 줄. 가까이 d1·d5 의 비스듬한 면에 그물 물결', '전체는 층마다 같은 격자, 점 없음. 가까이는 점과 격자가 고르다'],
        ['금속 판', '여덟 방향 모두 지붕 위에 가로줄 하나(층 가운데 이음 19.09)', '지붕 위의 줄 없음. 세로 판 줄과 층 가운데 이음만'],
        ['나무', '전체에서 판 선의 진하기가 줄마다 다른 띠. 가까이의 홀수 방향 비스듬한 면에 물결', '전체는 고른 면. 가까이 d4·d7 의 비스듬한 면에 아주 희미한 물결이 남음'],
      ], caption: '눈으로 본 것의 요약. 원래 그림은 shots/sheet-<재료>.jpg 접촉 인화(칸마다 벽 한가운데를 원래 화소로 잘라 낸 것)와 quality.mjs 로 다시 찍을 수 있다.' } },
      { note: '다시 돌리기: 저장소 뿌리에서 `node research/reports/2026-12-29-color-viewer-quality/quality.mjs --viewer <뷰어 폴더> --tag <이름> [--mono] [--sheet]`. 원본 PNG(64장에 약 50 MB)는 저장소 밖 임시 폴더에 둔다. 이 뷰어는 캔버스 2D 라 CDN 이 필요 없고, viewer3d.mjs 를 쓰는 뷰어는 `--three <three.min.js>` 로 npm 의 three@0.158.0 을 page.route 로 넣는다.' },
      '스크립트가 사람의 눈을 대신하지는 않는다. 접촉 인화는 사람이 보기 좋게 만든 묶음이고, 통과 여부는 그림을 보고 정한다. 기계로 셀 값으로는 지붕 위의 줄 같은 결함을 일반적으로 잡기 어렵기 때문이다 [C6].',
    ] },
    { title: '흑백과 컬러 두 벌', body: [
      '두 벌은 칠하는 값의 묶음만 다르고 나머지는 한 벌이다. 흑백은 #148 이 만든 "흑백 선" 팔레트와 해칭 그림자를 그대로 쓴다 [C15]. 단추를 누르면 재료의 색 대신 흰 면과 먹 선으로 칠하고, 그림자는 푸른 색을 곱하는 대신 사선 해칭이 된다. 건물 상자, 벽 두께와 창 깊이, 시점, 그림자의 모양, 나무와 초화류의 모양은 바뀌지 않는다(그림 F4) [C13, C16].',
      { figure: 'F4' },
      '줄눈 규칙도 같이 쓴다. 흑백에서 줄눈은 옅은 회색 선이고, 3 px 아래로 촘촘해지면 평균색을 까는 대신 긋지 않는다. 선 그림에 회색 면이 끼면 해칭과 헷갈리기 때문이다. 우리 분류에서는 둘 다 같은 기술자(재료, 줄눈 단위)를 읽고 그리는 방식만 다른 두 표현이다 [C7, C15].',
    ] },
    { title: '컬러 다듬기 하나: 지붕', body: [
      '지붕을 고른 까닭은 볕을 가장 많이 받는 면이 가장 어둡게 보였기 때문이다. 연못 팔레트는 볕 드는 면을 밝기 0.92~0.96, 채도 0.010~0.012 의 따뜻한 쪽으로 고정한다 [C10]. #152 의 지붕은 재료와 상관없이 밝기 0.90, 채도 0.008 이었다 [C11]. 땅(밝기 약 0.92)보다 어두워 축측에서 지붕이 그늘진 구멍처럼 읽혔다.',
      '고친 지붕은 밝기 0.935, 채도 0.011, 색상 74 로 그 범위 안에 들어간다(그림 F5) [C12]. 땅보다 조금 밝아 위에서 볕을 받는 면으로 읽히고, 난간 안쪽 벽과 그림자가 지붕 둘레를 또렷하게 한다. 값 하나만 바꿨으므로 되돌리기 쉽다. 바닥·유리·섞인 재료는 이번에 건드리지 않았다.',
      { figure: 'F5' },
    ] },
  ],
  conclusion: [
    '줄눈은 솎지 말고 섞어야 한다. 면마다 줄 간격을 장치 화소로 재어 멀면 평균색, 가까우면 줄로 바꾸면 벽돌·콘크리트·금속·나무가 전체와 가까이에서 모두 고르게 보였다 [C7]. 우리에게는 재료 기술자(줄눈 단위와 폭)만 있으면 화면이 어느 배율에서도 같은 규칙으로 그린다는 뜻이고, 같은 규칙을 평면·입면 도판에도 쓸 수 있다.',
    '흑백과 컬러는 한 벌의 기하와 두 벌의 칠이다 [C15, C16]. 우리에게는 그림체 프리셋(ADR-0067)이 기하를 건드리지 않는 값의 묶음이라는 것을 화면으로 확인한 셈이고, 다음 프리셋도 같은 자리에 꽂으면 된다.',
    `확인은 스크립트로 찍고 사람이 본다 [C6]. 이번에 찍어 보니 고치기 전 64칸 중 통과는 ${CB.P}칸뿐이었다. 우리에게는 GUI 카드마다 같은 64칸 확인표를 붙이는 것이 품질 관리의 최소선이다. 남은 일은 나무 가까이의 희미한 물결 두 칸, 바닥·유리·섞인 재료의 색, 그리고 이 확인을 평면·입면 시점으로 넓히는 것이다.`,
  ],
  method: '카드 #161 의 질문 셋을 그대로 썼다. 출발 파일은 main 에 머지된 #152 의 viewer/ 로, 이 폴더의 viewer/ 에 복사해 main.js(줄눈, 배율, 단추), materials.js(지붕, 흑백 칠), index.html(단추)만 고쳤다. 나무·초화류(tree.js, plant.js), 그림자·선 따기(core.js, ink.js), 모형(model.js), 팔레트(palettes.js)는 그대로다. 확인은 quality.mjs 로 Playwright chromium 에서 412 × 850, 배율 2.6 으로 고치기 전·뒤 각 64장을 찍고, 접촉 인화와 원래 크기 그림을 Claude 가 직접 보아 판정했다. 평균 진하기 곡선(그림 F2)은 두 규칙의 식을 gen.mjs 에서 계산한 것이다. 사용한 뷰어는 캔버스 2D 라 three.js 와 CDN 을 쓰지 않는다.',
  sources: [
    { id: 'S1', title: '#152 뷰어 코드 viewer/main.js(joints, draw), viewer/materials.js, viewer/model.js', url: SRC + '2026-12-28-semi-real-color/viewer', kind: '원전' },
    { id: 'S2', title: '이 카드의 고친 뷰어 viewer/main.js(joints, draw, 단추), viewer/materials.js(RULE.roof, paintMono)', url: ME + '/viewer', kind: '원전' },
    { id: 'S3', title: '이 카드의 확인: quality.mjs 로 찍은 128장과 접촉 인화 shots/', url: ME + '/shots', kind: '원전' },
    { id: 'S4', title: '#148 색 뷰어 README(연못 팔레트의 규칙과 잰 값)와 palettes.js', url: SRC + '2026-12-27-one-building-merge/color-viewer/README.md', kind: '원전' },
    { id: 'S5', title: '12-28 저녁 회의록 1절(색 뷰어 #152)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-28-evening.md', kind: '원전' },
    { id: 'S6', title: '카드 #161 본문', url: 'https://github.com/lvnovrthts/archlang/issues/161', kind: '원전' },
    { id: 'S7', title: '#152 보고서 주장 C2(#138 표 1 의 M2 값)', url: SRC + '2026-12-28-semi-real-color/data.json', kind: '해설' },
    { id: 'S8', title: '일반 지식: 텍스처 밉맵(멀면 평균), 표본화 정리(화소보다 촘촘한 무늬의 겹침). 이번에 원문을 열지 않음', kind: '기억' },
  ],
  claims: [
    { id: 'C1', claim: '#152 뷰어는 금속 판의 층 가운데 이음을 [0, 4.02, 7.37, 10.72, 14.07, 17.42] 각각에 + 1.67 m 로 긋고 벽 면으로 자르지 않는다.', source: 'S1', locator: 'viewer/main.js joints(), panel 줄', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C2', claim: '모형의 벽 꼭대기는 18.425 m, 마지막 층 값 17.42 는 지붕 높이라 17.42 + 1.67 = 19.09 m 의 줄은 벽보다 0.665 m 위에 있다.', source: 'S1', locator: 'viewer/model.js env.top, levels', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C3', claim: '#152 뷰어는 줄 간격 d 에 대해 n = ceil(3 / (d · s)) 줄에 하나만 긋고 진하기를 √n 로 나누며, s 는 면의 기울기와 상관없는 화면 배율이다.', source: 'S1', locator: 'viewer/main.js joints() 의 every, rows', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C4', claim: '#152 뷰어는 멈춘 그림을 min(2, devicePixelRatio), 돌리는 동안 1.5 로 그린다.', source: 'S1', locator: 'viewer/main.js draw() 첫 줄', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C5', claim: '412 × 850, 배율 2.6 에서 전체 시점의 배율은 1 m 당 8~12.6 CSS px, 가까이(3 배) 시점은 24.8~40.5 CSS px 였다.', source: 'S3', locator: 'quality.mjs 가 쓴 shots.json 의 pxPerM', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C6', claim: '고치기 전 64칸을 직접 보니 금속은 지붕 위에 줄이 떴고, 벽돌·나무 전체는 띠, 콘크리트 전체는 점 얼룩과 두 줄, 비스듬한 면 가까이는 물결이었다. 통과한 칸은 콘크리트·나무 가까이의 일부뿐이었다.', source: 'S3', locator: 'shots/sheet-*.jpg, shots/metal-roof-joint.jpg, 그림 F3 왼쪽', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C7', claim: '고친 뷰어의 64칸을 직접 보니 지붕 위의 줄과 띠·얼룩은 없었고, 나무 가까이 d4·d7 의 비스듬한 면에 희미한 물결만 남았다.', source: 'S3', locator: 'shots/sheet-*.jpg, shots/brick-close-zoom.jpg, 그림 F3 오른쪽', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C8', claim: '멀리 있는 무늬는 화소마다 평균을 내어(밉맵처럼) 그려야 깨지지 않는다.', source: 'S8', locator: '', quote: '', grade: '추정', verifier: 'research' },
    { id: 'C9', claim: '무늬 한 주기가 두 화소보다 좁으면 화소 격자와 겹쳐 실제에 없는 굵은 띠(겹침 무늬)가 생긴다.', source: 'S8', locator: '', quote: '', grade: '추정', verifier: 'research' },
    { id: 'C10', claim: '연못 팔레트는 볕 드는 면(바닥, 앞마당, 벽)을 밝기 0.92~0.96, 채도 0.010~0.012, 따뜻한 쪽(색상 60~82)으로 고정한다.', source: 'S4', locator: 'README "기준은 연못의 온도감" 표', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C11', claim: '#152 의 지붕 색은 재료와 상관없이 OKLCH 밝기 0.90, 채도 0.008, 색상 80 이다.', source: 'S1', locator: 'viewer/materials.js RULE.roof', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C12', claim: '고친 지붕 색은 밝기 0.935, 채도 0.011, 색상 74 다.', source: 'S2', locator: 'viewer/materials.js RULE.roof', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C13', claim: '책임자는 흑백을 없애자고 한 적이 없고 둘 다 가져가며 컬러를 진화시키자고 했으며, 돌리는 동안의 거칠어짐은 최적화라 넘겼다.', source: 'S5', locator: '1. 색 뷰어 (#152)', quote: '둘 다 가져갈 건데 컬러 버전을 진화시켜야 한다', grade: '원문확인', verifier: 'research' },
    { id: 'C14', claim: '회의에서 휴대폰 크기로 찍어 본 결함은 금속 판 줄눈 하나가 지붕 위에 뜬 것과 벽돌·콘크리트 줄눈이 고르지 않은 것이다.', source: 'S6', locator: '배경', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C15', claim: '#148 색 뷰어의 팔레트에는 "흑백 선"(흰 면, 먹 선)이 있고, 그 칠에서 그림자는 사선 해칭으로 그린다.', source: 'S4', locator: 'palettes.js 의 mono, main.js dim() 의 C.mono 분기', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C16', claim: '#152 의 콘크리트 거푸집 가로 줄은 땅에서부터 0.9 m 마다 그어 층 바닥(4.02, 7.37 …)과 맞지 않는다.', source: 'S1', locator: 'viewer/main.js joints(), form 줄', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C17', claim: '노출 콘크리트의 거푸집은 층마다 슬래브 위에서 다시 세우므로 판 줄은 층마다 같은 자리에 온다.', source: 'S8', locator: '', quote: '', grade: '추정', verifier: 'research' },
    { id: 'C18', claim: '배율 2.6 으로 그리면 배율 2 보다 화소 수가 (2.6 / 2)² = 1.69 배다.', source: 'S2', locator: 'viewer/main.js draw() 의 dpr', quote: '', grade: '원문확인', verifier: 'research' },
    { id: 'C19', claim: '치장 벽돌 공간쌓기(M2)의 켜는 0.067 m, 줄눈은 0.01 m 다.', source: 'S7', locator: '주장 C2', quote: '', grade: '2차자료', verifier: 'research' },
    { id: 'C20', claim: '고친 뷰어가 쓰는 화면상의 줄눈 폭(벽돌·콘크리트·금속 12 mm, 나무 20 mm)은 줄눈과 그늘을 더한 어림이다.', source: 'S2', locator: 'viewer/main.js JW', quote: '', grade: '추정', verifier: 'research' },
  ],
  figures: [
    { id: 'F1', view: 'elevation', wide: true, caption: '떠 있던 줄. 금속 판 벽의 꼭대기 6 m 를 입면으로 다시 그렸다(높이 14 m 를 바닥으로). 세로 가는 선은 판 폭 1.0 m 의 줄눈, 가로 선은 층 바닥선과 층 가운데 이음이다. 왼쪽: 5층 바닥 17.42 에도 + 1.67 을 그어 19.09 m 에 줄이 생기고, 자르지 않아 벽 밖으로 나간다(강조선). 축측에서 이 줄이 지붕 위에 보였다. 오른쪽: 지붕 아래 층에만 층 높이의 가운데에 긋고 벽 면으로 자른다. 근거 [C1, C2, C7].', panels: [f1(false), f1(true)] },
    f2(),
    { id: 'F3', view: 'diagram', wide: true, caption: `품질 확인표. 줄은 재료, 칸은 방향 d0~d7(처음 시점에서 45도씩) × 전체·가까이다. 휴대폰 크기(412 × 850, 배율 2.6)에서 멈춰 찍은 그림을 직접 보고 칠했다. 빈 칸은 통과, 칠한 칸 "띠"는 띠·얼룩·물결, 굵은 테 "뜸"은 벽 밖으로 뜬 선, 옅은 테 "약"은 희미한 물결이다. 고치기 전 통과 ${CB.P} / 띠 ${CB.U} / 뜸 ${CB.B}, 고친 뒤 통과 ${CA.P} / 약 ${CA.M}. 금속의 "뜸"은 d0 을 원래 화소로, 나머지는 전체 그림을 줄여 보았고 코드상 모든 방향에 그려진다. 근거 [C1, C6, C7].`, panels: [f3panel('before'), f3panel('after')] },
    f4(),
    f5(),
  ],
  limitations: [
    '판정은 Claude 가 찍은 그림을 본 것이다. 책임자의 휴대폰(실제 배율, 화면 밝기)에서 다시 보아야 한다. 확인 방법 1·2 는 책임자 몫이다.',
    '가까이 시점은 화면을 3 배로 키워 잘라 낸 것이고 뷰어의 "화단 가까이" 단추와 같지 않다. 뷰어에는 손가락 확대가 없다.',
    '평면·입면 시점과 사실적인 정도 0~2 는 확인표에 넣지 않았다(줄눈은 정도 3 에서만 그린다).',
    '흑백에서 "사실적인 정도" 단추는 줄눈을 켜고 끄는 것 말고는 뜻이 없다. 흑백일 때 단추를 줄일지는 정하지 않았다.',
    '줄눈 폭과 3·6 px 문턱은 그려 보며 고른 값이다(C20, 추정). 나무 가까이 비스듬한 면의 희미한 물결은 문턱 사이에서 남는다.',
  ],
  next: [
    'GUI 후보 ①: 섞인 재료 입면(기단 벽돌 + 위층 금속)과 그 경계의 줄눈·색 — 같은 확인표(quality.mjs)로 64칸을 본다.',
    'GUI 후보 ②: 평면·입면 시점에도 같은 줄눈 규칙과 흑백·컬러 두 벌을 넓히고, 확인표에 평면·입면 방향을 더한다.',
  ],
};
writeFileSync(join(HERE, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', data.figures.length + ' figures', data.claims.length + ' claims', JSON.stringify({ CB, CA }));
