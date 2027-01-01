// F13 아홉 곳의 벽을 같은 축척의 단면으로(왼쪽이 바깥), F14 조작의 차례
import { CASES } from './cases.mjs';
import { DCAP } from './captions.mjs';
const pg = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], role });
const ln = (pts, role) => ({ kind: 'polyline', points: pts, role });
const tx = (x, y, text, anchor = 'middle', size = 's') => ({ kind: 'text', at: [x, y], text, size, anchor });
const range = (n) => Array.from({ length: n }, (_, i) => i);
const A = 0.45, T = 2.0, FL = 0.25; // 칸 안의 아래·위, 바닥판 두께
const slab = (x, w = 3) => [pg(x, A - FL, w, A, 'cut'), pg(x, A, w, T, 'space')];
const gl = (x, a = A, b = T) => ln([[x, a], [x, b]], 'cut');
const gap = (a, b, t) => ({ kind: 'dim', points: [[a, T], [b, T]], offset: 0.1, text: t });
const wv = (x, d, n) => ln(range(41).map((i) => [x + d * Math.sin((i / 40) * Math.PI * 2 * n), A + ((T - A) * i) / 40]), 'accent');
// [이름, 도형, 겹 말]
const CELLS = [
  ['SANAA 디올', [...slab(0.56), gl(0.5, A - FL), pg(0.96, A, 1.02, T, 'zone'), gap(0.5, 0.99, '0.5 어림')], '유리 / 아크릴'],
  ['H&dM 시그널 박스', [pg(0.75, A - FL, 1.05, T, 'cut'), ...slab(1.05), pg(0.74, 1.2, 1.06, 1.75, 'space'), gl(0.98, 1.2, 1.75), ...range(9).map((i) => { const y = A - FL + i * 0.2 + 0.02, open = y > 1.15 && y < 1.7; return open ? { kind: 'polygon', points: [[0.68, y + 0.12], [0.5, y + 0.03], [0.5, y], [0.68, y + 0.09]], role: 'zone' } : pg(0.62, y, 0.66, y + 0.18, 'zone'); }), gap(0.64, 1.05, '껍질까지 붙음')], '구리 띠 0.2 / 콘크리트'],
  ['쿠마 GC 프로스토', [...slab(1.7), gl(1.7), ...[0.3, 0.8, 1.3].map((x) => pg(x, A - FL, x + 0.06, T, 'zone')), ...[0.7, 1.2, 1.7].map((y) => pg(0.15, y, 1.68, y + 0.06, 'zone')), gap(0.3, 1.7, '1.4 어림')], '6 cm 각재 격자 / 유리'],
  ['누벨 아랍세계연구소', [...slab(0.85), gl(0.5, A - FL), gl(0.8), pg(0.62, A, 0.68, 1.22 - 0.02, 'zone'), pg(0.62, 1.26, 0.68, T, 'zone'), gap(0.5, 0.8, '0.3 어림')], '유리 / 조리개 / 유리'],
  ['자우어브루흐 허턴 GSW', [...slab(1.5), gl(0.5, A - FL), pg(0.53, A - 0.08, 1.5, A - 0.03, 'beyond'), pg(1.28, A + 0.03, 1.33, T, 'zone'), gl(1.48), gap(0.5, 1.48, '1 m')], '유리 / 바람길 / 덧문 / 유리'],
  ['페로 국립도서관', [...slab(0.9), gl(0.5, A - FL), gl(0.86), pg(1.2, A, 1.26, T, 'zone'), gap(0.5, 1.23, '0.7 어림')], '유리 / 유리 / 나무 덧문'],
  ['아오키 오모테산도', [...slab(1.05), ln([[0.5, A - FL], [0.5, T]], 'accent'), pg(0.95, A - FL, 1.03, T, 'cut'), { kind: 'circle', at: [0.74, A - 0.1], r: 0.05, role: 'beyond' }, gap(0.5, 0.95, '0.5 어림')], '금속 망 / 조명 / 거울·유리'],
  ['아레츠 알리안츠', [...slab(0.8), gl(0.5, A - FL), gl(0.56, A - FL), wv(0.65, 0.025, 8), gl(0.78), gap(0.5, 0.78, '0.3 어림')], '무늬 둘(6 mm) / 커튼 / 유리'],
  ['반 커튼월 하우스', [pg(0.6, A - FL, 3, A, 'cut'), pg(1.9, A, 3, T, 'space'), wv(0.48, 0.05, 3), gl(1.9), gap(0.48, 1.9, '1.4 어림')], '커튼 / 갑판 / 유리문'],
];
const cw = 3.5, ch = 3.3, W = cw * 3 + 0.1, H = +(ch * 3).toFixed(2);
const shift = (s, dx, dy) => (s.points ? { ...s, points: s.points.map(([x, y]) => [+(x + dx).toFixed(3), +(y + dy).toFixed(3)]) } : { ...s, at: [s.at[0] + dx, s.at[1] + dy] });
const f12 = { id: 'F13', view: 'section', units: 'm', wide: true, caption: DCAP[2], width: W, height: H, shapes: CELLS.flatMap(([name, sh, note], i) => { const dx = (i % 3) * cw + 0.1, dy = H - ch * (Math.floor(i / 3) + 1) + 0.6; return [...sh, tx(0.15, -0.05, name, 'start', 'm'), tx(0.15, -0.36, note, 'start')].map((s) => shift(s, dx, dy)); }) };

// 조작의 차례: 무엇을 먼저, 다음에. 수는 표에서 센다
export const count = (...names) => CASES.filter((c) => c.ops.some((o) => names.includes(o.name))).length;
const boxes = [
  ['1 바탕을 비운다', ['벽 걷기*', '층으로 켜기*'], '바닥판만 남긴다'],
  ['2 앞에 겹을 둔다', ['겹 세우기*', '감싸기'], '한 면에, 또는 통째로'],
  ['3 겹에 결을 준다', ['무늬 입히기*', '살로 풀기*', '겉 굽이기'], '찍고 쪼개고 주름'],
  ['4 겹을 움직인다', ['여닫이 달기*', '비틀어 벌리기*'], '덧문, 커튼, 비튼 띠'],
];
const f13 = { id: 'F14', view: 'diagram', wide: true, caption: DCAP[3], width: 21, height: 5.4, shapes: boxes.flatMap(([t, ns, d], i) => { const x = 0.2 + i * 5.2; return [pg(x, 0.4, x + 4.7, 5, i === 1 ? 'zone' : 'mass'), tx(x + 2.35, 4.45, t, 'middle', 'm'), tx(x + 2.35, 3.75, d), ...ns.map((n, k) => tx(x + 2.35, 2.9 - k * 0.65, `${n} ${count(n)}채`)), tx(x + 2.35, 0.8, `하나라도: ${count(...ns)}채`), ...(i < 3 ? [{ kind: 'arrow', points: [[x + 4.72, 2.7], [x + 5.18, 2.7]], role: 'note' }] : [])]; }) };

// F12 자료에 적힌 사이 거리만 같은 축척으로
const GAPS = [['알리안츠', 0.006, '6 mm', '무늬와 무늬'], ['뉴 뮤지엄', 0.038, '38 mm', '망과 바탕판'], ['브란트호르스트', 0.038, '38 mm', '도자기 막대와 접은 판'], ['GSW', 1, '1 m', '유리와 유리'], ['알비 대극장', 1, '몇 피트', '망과 콘크리트 벽'], ['메탈 셔터', 1.68, '1.7 m', '셔터와 유리문'], ['애스펀', 3.05, '3 m', '엮은 화면과 유리(계단 폭)'], ['베니시외', 3, '3 m', '겉과 안쪽 방(복도 폭)']];
const f14 = { id: 'F12', view: 'section', units: 'm', wide: true, caption: DCAP[4], width: 10.4, height: 7.3, shapes: GAPS.flatMap(([n, g, t, w], i) => { const y = 6.35 - i * 0.82, x = 2.6; return [tx(x - 0.25, y + 0.28, n, 'end', 'm'), pg(x + Math.max(g, 0.05), y, x + Math.max(g, 0.05) + 0.25, y + 0.56, 'cut'), ...(g > 0.1 ? [pg(x, y, x + g, y + 0.56, 'space')] : []), pg(x - 0.06, y, x, y + 0.56, 'zone'), tx(x + g + 0.45, y + 0.28, `${t}: ${w}`, 'start')]; }) };
export const MORE = [f12, f14, f13];
