// #201 아홉 채의 단면. 좌표는 m, x 는 단면 가로, z 위가 +. 지면(또는 가장 낮은 바깥 땅) GL = 0.
// 그리는 함수와 계단 검사는 #186 의 sec.mjs 를 그대로 쓴다(../2027-01-01-architect-section-1/sec.mjs).
// 원문에 수치가 있는 것은 src 에 근거 번호를 달고, 나머지 치수는 모두 어림(추정)이다. 원본 도면을 옮기지 않았다.
import { slab, roof, wall, glass, poly, ground, zone, ghost, label, dimv, person, stair, SLAB, r2 } from '../2027-01-01-architect-section-1/sec.mjs';
import { cut } from '../2027-01-01-architect-section-1/ops.mjs';

// 매스에서 받은 자리 하나: 파란 칸(zone) + 짧은 라벨. 층은 나중에 tierOf 로 센다.
// kind: 자리 이름(#196 의 이름을 따름). z: 자리의 대표 높이
function place(poly, name, z, at, o = {}) {
  const els = [zone(poly)];
  if (at) els.push(label(at, o.short || name));
  return { els, meta: { name, z, ...o } };
}
const earth = (p) => ({ t: 'earth', p });

/** 자리의 층: 건물의 가장 낮은 바닥 ~ 지붕 사이에서 어디인가 */
export function tierOf(z, lo, hi) {
  if (z <= lo + 1.5) return '맨 아래'; // 반 층(약 1.5 m) 안쪽이면 맨 아래·맨 위로 친다
  if (z >= hi - 1.5) return '맨 위';
  return '중간';
}

// ---------------------------------------------------------------------------
// 1. 뮐러 주택(로스, 프라하 1930) — 바닥 높이는 원문(C1) 표고에서 차고 306.26 을 0 으로 옮긴 값.
//    가로 배치, 천장, 지붕 높이는 어림. 계단 단 높이 0.17, 디딤판 0.30 / 0.28 은 원문(C2).
export const MULLER_LEVELS = [
  // [실, 원문 표고(m), Kasandr 값, 층(층 기준으로 적을 때 기대는 층)]
  ['차고', 306.26, null], ['보일러실', 306.34, 306.11], ['지하 복도', 306.94, 307.11], ['현관 홀', 307.96, null],
  ['거실(살롱)', 309.15, null], ['식당·부엌', 310.34, 310.50], ['뮐러 씨 서재', 310.85, 310.99], ['뒷계단 참', 311.53, 311.69],
  ['침실', 313.57, null], ['손님 구역', 313.91, null],
];
const Z0 = 306.26;
export const mz = (name) => r2(MULLER_LEVELS.find((l) => l[0] === name)[1] - Z0);

function muller() {
  const vest = mz('현관 홀'), sal = mz('거실(살롱)'), din = mz('식당·부엌'), bed = mz('침실'), guest = mz('손님 구역');
  const bou = 4.76, bouW = 5.27, rf = 10.31; // 부인실(대화 자리·쓰는 자리)과 지붕: 추정
  const T = { rmax: 0.17 };
  const s0 = stair(-3.0, 0, vest, 1, { t: 0.3, ...T }); // 길 → 현관(바깥 계단, 추정)
  const sA = stair(3.2, vest, sal - vest, 1, { t: 0.3, ...T }); // 현관 → 거실
  const sB = stair(8.7, sal, din - sal, 1, { t: 0.3, ...T }); // 거실 → 식당
  const sC = stair(14.7, din, bed - din, -1, { t: 0.28, ...T }); // 식당 → 침실
  const sD = stair(1.5, bou, bouW - bou, 1, { t: 0.27, ...T }); // 부인실 대화 자리 → 쓰는 자리(세 단)
  const P = [
    place([[-3.4, 0], [3.2, 0], [3.2, 0.6], [-3.4, 0.6]], '1층 바닥*', 0, [-2.2, 1.5], { short: '땅', from: '길 쪽 땅(비탈 아래)' }),
    place([[15.0, 2.6], [18.2, 2.6], [18.2, 3.2], [15.0, 3.2]], '땅 높이 차*', 2.6, [16.8, 4.0], { short: '뜰 땅', from: '비탈 위 뜰(추정)' }),
    place([[0.1, rf], [8.0, rf], [8.0, rf + 1.0], [0.1, rf + 1.0]], '지붕 면', rf, [4.0, rf + 1.55], { short: '지붕', from: '몸의 윗면(옥상 테라스)' }),
  ];
  const els = [
    ground([[-5, 0], [-0.4, 0]]), ground([[15.0, 2.6], [19, 2.6]]),
    earth([[-0.4, 0], [3.3, 0], [3.3, vest - SLAB], [-0.4, vest - SLAB]]),
    ...P.flatMap((p) => p.els),
    wall(0.1, vest, rf), wall(14.9, 0.68, rf), wall(3.4, 0, vest - SLAB),
    slab(3.3, 15, 0), slab(-0.4, 3.6, vest), s0, sA, slab(sA.xTop, 11.0, sal, { inside: true }), sB, slab(sB.xTop, 15, din, { inside: true }), sC,
    slab(0.1, 1.9, bou), sD, slab(sD.xTop, 3.1, bouW), ...cut(3.1, 15, bed, [sC.open]), slab(0.1, 3.1, guest), roof(0.1, 15, rf),
    person(1.0, vest), person(6.4, sal), person(10.5, din), person(0.9, bou), person(6.0, bed),
  ];
  return { els, places: P.map((p) => p.meta), lo: 0, hi: rf };
}

// 2. 빌라 사보아(르 코르뷔지에, 1931) — 격자 4.75 m × 4 = 19 m(C6). 층 높이·경사로·옥상 벽은 어림.
function savoye() {
  const f1 = 3.5, rf = 6.6, W = 19;
  const P = [
    place([[0.2, 0], [4.3, 0], [4.3, f1 - SLAB], [0.2, f1 - SLAB]], '몸 아래*', 0, [2.25, 1.6], { short: '몸 아래', from: '필로티로 들린 몸의 밑' }),
    place([[12.2, f1], [W - 0.2, f1], [W - 0.2, rf], [12.2, rf]], '뜰', f1, [15.6, 5.3], { short: '파낸 마당', from: '몸을 파낸 2층 마당' }),
    place([[0.2, rf], [12.0, rf], [12.0, rf + 2.4], [0.2, rf + 2.4]], '지붕 면', rf, [4.0, rf + 3.0], { short: '지붕', from: '옥상 정원' }),
  ];
  const ramp1 = poly([[5.0, 0], [13.0, f1 / 2], [13.0, f1 / 2 - 0.25], [5.4, 0]]);
  const ramp2 = ghost([[13.0, f1 / 2], [5.0, f1]]); ramp2.closed = false; // 옆 줄의 둘째 경사로(너머, 옅게)
  const els = [
    ground([[-3, 0], [W + 3, 0]]), ...P.flatMap((p) => p.els),
    poly([[0.0, 0], [0.3, 0], [0.3, f1 - SLAB], [0.0, f1 - SLAB]]), poly([[W - 0.3, 0], [W, 0], [W, f1 - SLAB], [W - 0.3, f1 - SLAB]]),
    glass(4.4, 0, f1 - SLAB), wall(W - 2.4, 0, f1 - SLAB),
    slab(4.4, W - 2.4, 0, { inside: true }), ramp1, ramp2,
    slab(0, 5.0, f1, { inside: true }), slab(13.0, W, f1, { inside: true }),
    wall(0.1, f1, rf), wall(W - 0.1, f1, rf), glass(12.1, f1, rf - SLAB), roof(0, 12.2, rf),
    poly([[0.2, rf], [0.4, rf], [0.4, rf + 2.4], [0.2, rf + 2.4]]),
    person(8.6, 0), person(2.4, f1), person(15.8, f1), person(9.0, rf),
    dimv(-1.2, 0, f1, '3.5', 0), dimv(-1.2, f1, rf, '3.1', 0),
  ];
  return { els, places: P.map((p) => p.meta), lo: 0, hi: rf };
}

// 3. 보르도 주택(OMA, 1998) — 아래층은 언덕을 파냈고(C8, C10), 움직이는 판 3 × 3.5 m(C9). 높이는 어림.
function bordeaux() {
  const lo = 0, mid = 3.0, up = 5.9, rf = 9.0;
  const P = [
    place([[-3.2, 0], [1.2, 0], [1.2, 0.6], [-3.2, 0.6]], '뜰', 0, [-1.0, 1.3], { short: '마당', from: '언덕을 파낸 안마당' }),
    place([[1.2, 0], [12, 0], [12, 0.6], [1.2, 0.6]], '1층 바닥*', 0, [9.0, 1.3], { short: '땅 속 바닥', from: '언덕 속 바닥' }),
    place([[0.2, mid], [20.8, mid], [20.8, up - SLAB], [0.2, up - SLAB]], '덩어리 사이 틈*', mid, [14.0, 4.1], { short: '틈', from: '언덕과 뜬 몸 사이' }),
    place([[-1.5, rf], [22.5, rf], [22.5, rf + 0.5], [-1.5, rf + 0.5]], '지붕 면', rf, [10.5, rf + 1.1], { short: '지붕', from: '몸의 윗면' }),
  ];
  const els = [
    ground([[-3.3, 0], [1.2, 0]]), ground([[12, mid], [22.8, mid]]),
    earth([[12, 0 - SLAB], [21, 0 - SLAB], [21, mid - SLAB], [12, mid - SLAB]]),
    ...P.flatMap((p) => p.els),
    slab(1.2, 12, 0, { inside: true }), glass(1.3, 0, mid - SLAB), wall(12.0, 0, mid - SLAB),
    ...cut(0, 21, mid, [[5.0, 8.0]], { inside: true }), glass(0.3, mid, up - SLAB), glass(20.7, mid, up - SLAB),
    slab(-1.5, 22.5, up), wall(-1.4, up, rf), wall(22.4, up, rf), roof(-1.5, 22.5, rf),
    { t: 'solid', p: [[5.0, mid - 0.15], [8.0, mid - 0.15], [8.0, mid], [5.0, mid]].map(([x, z]) => [r2(x), r2(z)]) },
    ghost([[5.0, 0], [8.0, 0], [8.0, up], [5.0, up]]),
    person(3.2, 0), person(10.0, mid), person(16.0, up), person(6.5, mid),
    dimv(-2.6, up, rf, '3.1', 0),
  ];
  return { els, places: P.map((p) => p.meta), lo, hi: rf };
}

// 4. 하우스 NA(후지모토, 2011) — 판 21장, 땅 55 m² 안팎(C11, C12). 판의 높이·너비는 어림(반 층 이하 차이).
function houseNA() {
  const pl = [
    [0.2, 3.6, 0.0], [3.6, 6.6, 0.7], [6.6, 9.8, -0.35], [0.2, 2.6, 2.9], [2.6, 5.9, 3.6], [5.9, 9.8, 2.5],
    [0.2, 3.6, 5.5], [3.6, 7.9, 6.3], [7.9, 9.8, 5.2], [1.5, 5.0, 8.6], [5.0, 8.0, 9.3],
  ];
  const a = stair(2.75, 0, 0.7, 1, { t: 0.27 });
  const b = stair(7.6, 2.5, 1.1, -1, { t: 0.3 });
  const P = [
    place([[-2.5, 0], [3.6, 0], [3.6, 0.6], [-2.5, 0.6]], '1층 바닥*', 0, [-1.4, 1.4], { short: '땅', from: '길에 닿는 판(차 두는 곳·입구)' }),
    place([[9.8, 2.5], [11.4, 2.5], [11.4, 3.0], [9.8, 3.0]], '턱 면*', 2.5, [10.6, 3.6], { short: '턱', from: '유리 밖으로 난 남쪽 판(추정)' }),
    place([[5.0, 9.3], [8.0, 9.3], [8.0, 9.8], [5.0, 9.8]], '지붕 면', 9.3, [6.5, 10.4], { short: '지붕', from: '맨 위 판' }),
  ];
  const els = [
    ground([[-3, 0], [6.6, 0]]), ground([[6.6, -0.35], [9.8, -0.35]]), ground([[9.8, 0], [12, 0]]),
    ...P.flatMap((p) => p.els),
    ...pl.map(([x0, x1, z], i) => slab(x0, x1, z, { inside: true, thin: i })),
    slab(9.8, 11.4, 2.5), a, b, glass(0.1, 0, 9.3), glass(9.9, -0.35, 9.3),
    person(1.2, 0), person(5.0, 0.7), person(4.0, 3.6), person(5.4, 6.3),
  ];
  // 얇은 강판 바닥(약 5 cm)은 sec.mjs 의 판 두께(0.25)로 그렸다: 판이 실제보다 두껍다(한계)
  return { els, places: P.map((p) => p.meta), lo: -0.35, hi: 9.3 };
}

// 5. 가든 앤드 하우스(니시자와, 2013) — 너비 4 m 땅, 판만 쌓고 유리로 두름, 층마다 정원, 둥근 구멍에 나선 계단(C13).
//    층 높이·깊이는 어림. 나선 계단은 곧은 계단 검사의 대상이 아니라 구멍만 그렸다.
function gardenHouse() {
  const lv = [0, 3.0, 5.4, 8.2, 10.8], rf = 13.2, D = 9.0, hole = [5.2, 6.6];
  const P = [
    place([[-1.5, 0], [1.6, 0], [1.6, 0.6], [-1.5, 0.6]], '1층 바닥*', 0, [-1.6, 1.4], { short: '땅', from: '길에 닿는 바닥' }),
    ...lv.slice(1).map((z, i) => place([[0.0, z], [1.6, z], [1.6, z + 0.5], [0.0, z + 0.5]], '턱 면*', z, i === 1 ? [-1.6, z + 0.3] : null, { short: '정원 턱', from: '판이 유리 밖으로 남은 정원' })),
    place([[0.0, rf], [D, rf], [D, rf + 0.5], [0.0, rf + 0.5]], '지붕 면', rf, [3.0, rf + 1.1], { short: '지붕', from: '옥상 정원' }),
  ];
  const els = [
    ground([[-3, 0], [D + 2, 0]]), ...P.flatMap((p) => p.els),
    slab(0, D, 0, { inside: true }), ...lv.slice(1).map((z) => cut(0, D, z, [hole], { inside: true })).flat(), ...cut(0, D, rf, [hole]),
    ...[0, ...lv.slice(1)].map((z, i, a) => glass(1.7, z, (a[i + 1] ?? rf) - SLAB)), wall(D - 0.1, 0, rf),
    ...[0, ...lv.slice(1)].map((z, i, a) => ghost([[hole[0] + 0.1, z], [hole[0] + 0.1, (a[i + 1] ?? rf) - SLAB]])).map((g) => ({ ...g, closed: false })),
    person(0.8, lv[1]), person(3.6, 0), person(3.6, lv[2]), person(7.6, lv[3]),
    label([7.8, 14.6], '둥근 구멍'), dimv(D + 1.4, 0, lv[1], '3.0', 0), dimv(D + 1.4, lv[1], lv[2], '2.4', 0),
  ];
  return { els, places: P.map((p) => p.meta), lo: 0, hi: rf };
}

// 6. 알렝케르 주택(아이레스 마테우스, 2002) — 옛 바깥벽만 남기고 안에 닿지 않는 새 상자(C14). 높이는 어림.
function alenquer() {
  const W = 16, wallH = 6.2, f1 = 3.0, rf = 5.6, bx = [3.0, 12.6];
  const s = stair(4.0, 0, f1, 1, { t: 0.27 });
  const P = [
    place([[0.5, 0], [bx[0], 0], [bx[0], 0.6], [0.5, 0.6]], '뜰', 0, [1.75, 2.6], { short: '마당', from: '옛 벽과 새 상자 사이 땅' }),
    place([[bx[1], 0], [W - 0.3, 0], [W - 0.3, wallH], [bx[1], wallH]], '덩어리 사이 틈*', f1, [14.3, 3.2], { short: '틈', from: '옛 벽과 새 상자 사이 빈 곳' }),
    place([[bx[0], rf], [bx[1], rf], [bx[1], rf + 0.5], [bx[0], rf + 0.5]], '지붕 면', rf, [7.8, rf + 1.1], { short: '지붕', from: '새 상자의 윗면' }),
  ];
  const els = [
    ground([[-2, 0], [W + 2, 0]]), ...P.flatMap((p) => p.els),
    poly([[0, 0], [0.5, 0], [0.5, wallH], [0, wallH]]), poly([[W - 0.5, 0], [W, 0], [W, wallH], [W - 0.5, wallH]]),
    slab(bx[0], bx[1], 0, { inside: true }), wall(bx[0] + 0.1, 0, rf), wall(bx[1] - 0.1, 0, rf), s, ...cut(bx[0], bx[1], f1, [s.open], { inside: true }), roof(bx[0], bx[1], rf),
    person(2.0, 0), person(10.6, 0), person(10.6, f1),
    label([1.8, 6.9], '옛 벽'), dimv(-1.0, 0, wallH, '6.2', 0), dimv(bx[1] - 1.0, f1, rf, '2.6', 0),
  ];
  return { els, places: P.map((p) => p.meta), lo: 0, hi: rf };
}

// 7. 하우스 앤드 아틀리에 바우와우(2005) — 땅 109 m², 건축 60 m², 연면적 211 m², 아래 둘 아틀리에·위 둘 집, 계단참 3~10 m²(C15~C17).
//    반지하 깊이, 층 높이, 기운 벽의 기울기는 어림. 앞(왼쪽)은 층, 뒤(오른쪽)는 반 층 자리의 계단참 방.
function bowwow() {
  const fr = [-1.3, 1.3, 3.9, 6.5], bk = [0.0, 2.6, 5.2], top = 9.1, D = 9.0;
  const T = { t: 0.3 };
  const st = fr.slice(0, 3).map((z) => stair(4.6, z, 1.3, 1, T));
  const P = [
    place([[-2.5, 0], [0.1, 0], [0.1, 0.6], [-2.5, 0.6]], '1층 바닥*', -1.3, [-1.4, 1.4], { short: '반지하', from: '땅을 파 내린 아틀리에 바닥' }),
    place([[D - 0.2, 5.2], [D - 0.2, top], [D - 2.0, top]], '옆면(사선)*', 5.2, [D + 0.6, 7.6], { short: '사선', from: '길·이웃 사선에 기운 뒷면' }),
    place([[0.1, top], [D - 2.0, top], [D - 2.0, top + 0.5], [0.1, top + 0.5]], '지붕 면', top, [3.4, top + 1.1], { short: '지붕', from: '기운 지붕' }),
  ];
  const els = [
    ground([[-3, 0], [0.1, 0]]), ground([[D - 0.1, 0], [D + 2, 0]]), ...P.flatMap((p) => p.els),
    wall(0.1, -1.3 - SLAB, top), poly([[D - 0.2, -1.3 - SLAB], [D, -1.3 - SLAB], [D, 5.2], [D - 1.8, top], [D - 2.0, top], [D - 0.2, 5.2]]),
    slab(0.1, D - 0.1, -1.3, { inside: true }), ...fr.slice(1).map((z) => slab(0.1, 4.75, z, { inside: true })),
    ...bk.map((z) => slab(6.6, D - 0.1, z, { inside: true })), ...st, slab(0.1, 6.6, top), slab(6.6, D - 2.0, top),
    person(2.0, -1.3), person(2.0, 1.3), person(7.9, 2.6), person(2.0, 3.9), person(2.0, 6.5),
    label([7.8, 1.0], '참'),
  ];
  return { els, places: P.map((p) => p.meta), lo: -1.3, hi: top };
}

// 8. 가에 하우스(아틀리에 바우와우, 2003) — 반지하 침실·작업실, 돋운 1층, 2층 거실, 처마 밑이 유리인 큰 박공 지붕(C18). 높이는 어림.
function gaeHouse() {
  const b = -1.5, g = 1.0, f2 = 3.6, eave = 6.1, ridge = 8.0, W = 8.0;
  const s1 = stair(0.5, b, g - b, 1, { t: 0.27 });
  const s2 = stair(7.8, g, f2 - g, -1, { t: 0.27 });
  const P = [
    place([[-2.5, 0], [0.1, 0], [0.1, 0.6], [-2.5, 0.6]], '1층 바닥*', b, [-1.4, 1.4], { short: '반지하', from: '땅 아래로 낮춘 바닥' }),
    place([[-1.6, eave - 0.5], [0.1, eave - 0.5], [0.1, eave], [-1.6, eave]], '처마 선*', eave, [-2.4, eave + 0.9], { short: '처마', from: '큰 지붕의 처마 밑' }),
    place([[0.1, eave], [W / 2, ridge], [W - 0.1, eave]], '지붕 면', eave, [W / 2, ridge + 1.0], { short: '지붕', from: '큰 박공 지붕' }),
  ];
  const els = [
    ground([[-3, 0], [0.1, 0]]), ground([[W - 0.1, 0], [W + 3.0, 0]]), ...P.flatMap((p) => p.els),
    wall(0.1, b - SLAB, eave - 0.5), wall(W - 0.1, b - SLAB, eave - 0.5), glass(0.1, eave - 0.5, eave), glass(W - 0.1, eave - 0.5, eave),
    slab(0.1, W - 0.1, b, { inside: true }), s1, ...cut(0.1, W - 0.1, g, [[0.1, s1.xTop]], { inside: true }),
    s2, ...cut(0.1, W - 0.1, f2, [s2.open], { inside: true }),
    poly([[-1.6, eave - 0.5], [W / 2, ridge], [W + 1.6, eave - 0.5], [W + 1.6, eave - 0.25], [W / 2, ridge + 0.25], [-1.6, eave - 0.25]]),
    person(5.6, b), person(2.2, g), person(5.6, f2),
    dimv(W + 2.3, b, g, '2.5', 0), dimv(W + 2.3, g, f2, '2.6', 0),
  ];
  // 1층 바닥에서 s1 위쪽 구멍을 지나치게 넓히지 않게: s1 은 0.5 → 4.0 으로 오른다. 반지하 작업실 위는 트였다(원문: 위층으로 열림)
  return { els, places: P.map((p) => p.meta), lo: b, hi: eave };
}

// 9. 공간 사옥 구관(김수근, 1971~) — 지하 1층·지상 5층, 땅 40평, 남북 비탈 때문에 3층까지 스킵 플로어,
//    1층 입구에서 반 층 아래(커피 바)·반 층 위(행정실), 북쪽 땅과 같은 높이의 2층 입구, 1.5층 높이 회의실, 5층 옥상 정원(C19~C22).
//    반 층 높이 1.35 는 어림(층 2.7). 앞(남, 왼쪽) 묶음과 뒤(북, 오른쪽) 묶음.
function space() {
  const h = 1.35, D = 12.6;
  const fr = [0, 2 * h, 4 * h, 6 * h, 8 * h], bk = [-h, h, 3 * h], top = 10 * h;
  const st = [stair(5.6, 0, h, 1, { t: 0.28 }), stair(5.6, 2 * h, h, 1, { t: 0.28 })];
  const P = [
    place([[-3, 0], [0.1, 0], [0.1, 0.6], [-3, 0.6]], '1층 바닥*', 0, [-1.7, 1.4], { short: '남쪽 땅', from: '남쪽 길(비탈 아래)' }),
    place([[D, 2 * h], [D + 2.8, 2 * h], [D + 2.8, 2 * h + 0.6], [D, 2 * h + 0.6]], '1층 바닥*', 2 * h, [D + 1.9, 2 * h + 1.5], { short: '북쪽 땅', from: '북쪽 땅(비탈 위), 2층 입구' }),
    place([[6.2, 8 * h], [D - 0.1, 8 * h], [D - 0.1, 8 * h + 0.6], [6.2, 8 * h + 0.6]], '턱 면*', 8 * h, [9.6, 8 * h + 1.3], { short: '옥상 정원', from: '5층이 물러나 남은 윗면' }),
    place([[0.1, top], [6.2, top], [6.2, top + 0.5], [0.1, top + 0.5]], '지붕 면', top, [3.1, top + 1.1], { short: '지붕', from: '5층 지붕' }),
  ];
  const els = [
    ground([[-3, 0], [0.1, 0]]), ground([[D, 2 * h], [D + 3, 2 * h]]), earth([[D - 0.1, -h - SLAB], [D + 3, -h - SLAB], [D + 3, 2 * h - SLAB], [D - 0.1, 2 * h - SLAB]]),
    ...P.flatMap((p) => p.els),
    wall(0.1, -SLAB, top), wall(D - 0.1, -h - SLAB, 8 * h), wall(6.2, 8 * h, top),
    ...fr.slice(0, 3).map((z) => slab(0.1, 5.7, z, { inside: true })), slab(0.1, 6.2, 6 * h, { inside: true }), slab(0.1, D, 8 * h), roof(0.1, 6.2, top),
    ...bk.map((z) => slab(7.56, D - 0.1, z, { inside: true })), ...st, slab(5.7, 7.56, -h),
    person(2.6, 0), person(10.0, h), person(2.6, 2 * h), person(10.0, 3 * h), person(2.6, 8 * h),
    label([9.0, -0.3], '커피 바'), label([9.4, 6.9], '회의실'),
  ];
  return { els, places: P.map((p) => p.meta), lo: -h, hi: top };
}

export const HOUSES = [
  { key: 'muller', who: '아돌프 로스', name: '뮐러 주택', year: 1930, build: muller, src: 'C1, C2' },
  { key: 'savoye', who: '르 코르뷔지에', name: '빌라 사보아', year: 1931, build: savoye, src: 'C5, C6' },
  { key: 'bordeaux', who: 'OMA', name: '보르도 주택', year: 1998, build: bordeaux, src: 'C8~C10' },
  { key: 'na', who: '후지모토 소우', name: '하우스 NA', year: 2011, build: houseNA, src: 'C11, C12' },
  { key: 'garden', who: '니시자와 류에', name: '가든 앤드 하우스', year: 2013, build: gardenHouse, src: 'C13' },
  { key: 'alenquer', who: '아이레스 마테우스', name: '알렝케르 주택', year: 2002, build: alenquer, src: 'C14' },
  { key: 'bowwow', who: '아틀리에 바우와우', name: '하우스 앤드 아틀리에 바우와우', year: 2005, build: bowwow, src: 'C15~C17' },
  { key: 'gae', who: '아틀리에 바우와우', name: '가에 하우스', year: 2003, build: gaeHouse, src: 'C18' },
  { key: 'space', who: '김수근', name: '공간 사옥 구관', year: 1971, build: space, src: 'C19~C22' },
];
