// #179 네모에서 시작하지 않는 매스: 열 채의 땅·축(흐름)·몸통을 데이터로 적는다.
// 좌표는 m, x 동쪽 y 북쪽 z 위. 땅의 남서 모서리가 원점이고 도로는 남쪽(y < 0)이다. 땅의 북쪽 경계는 늘 y = 땅 깊이의 곧은 선이다.
// 덩어리 하나 = { foot(윤곽), z0, z1 } (높이는 m). op: 큰 조작이 바꾼 조각, prop: 기둥·코어처럼 바닥 면적에 세지 않는 것(코어는 센다).
// 생성기가 뽑은 것이 아니라 이 카드가 하나씩 정한 열 채다. 12-30 회의의 근생 열 채(meetings/2026-12-30-mass10)의 그림체와 원칙을 잇는다.

export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const S = (foot, z0, z1, o = {}) => ({ foot, z0, z1, ...o });
const deg = Math.PI / 180;
// 반평면 a x + b y + c >= 0 으로 자른다(한 조각으로 남는 경우만 쓴다)
export function clip(p, [a, b, c]) {
  const out = [], f = ([x, y]) => a * x + b * y + c;
  for (let i = 0; i < p.length; i++) {
    const P = p[i], Q = p[(i + 1) % p.length], fp = f(P), fq = f(Q);
    if (fp >= -1e-9) out.push(P);
    if ((fp >= -1e-9) !== (fq >= -1e-9)) { const t = fp / (fp - fq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);
}
const xBand = (p, xa, xb) => clip(clip(p, [1, 0, -xa]), [-1, 0, xb]);
// 꺾인 곳 번호: 이웃 변과 20도 넘게 꺾이는 꼭짓점
export function corners(p) {
  const n = p.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    const t = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)))));
    if (t > 20 * deg) out.push(i);
  }
  return out.length ? out : [0];
}
const curved = (foot, z0, z1, o = {}) => S(foot, z0, z1, { corners: corners(foot), ...o });
// 중심선 path 를 따라 폭 w 의 띠(양쪽으로 w/2). 끝은 중심선에 직각
export function band(path, w) {
  const L = [], R = [], n = path.length;
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    L.push([path[i][0] + nx * w / 2, path[i][1] + ny * w / 2]); R.push([path[i][0] - nx * w / 2, path[i][1] - ny * w / 2]);
  }
  return [...R, ...L.reverse()].map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);
}
const arc = (cx, cy, r, t0, t1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return [+(cx + r * Math.cos(t)).toFixed(4), +(cy + r * Math.sin(t)).toFixed(4)]; });
const ell = (cx, cy, a, b, t0, t1, n = 32) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return [+(cx + a * Math.cos(t)).toFixed(4), +(cy + b * Math.sin(t)).toFixed(4)]; });
const cols = (pts, z1, s = 0.4) => pts.map(([x, y]) => S(rect(x, y, x + s, y + s), 0, z1, { prop: true, noTop: true }));
const lift = (list) => list.map((s) => ({ ...s, op: true }));

// ---------- 300㎡ 근생 넷 (2종일반주거로 가정, 건폐 60%, 용적 200%) ----------
// K1 긴 막대: 30 × 10 m 의 얕고 넓은 땅
function K1() {
  const site = rect(0, 0, 30, 10), Z = 10, P = 3.6;
  const body = rect(1, 1.5, 28, 8);
  const fin = [S(rect(11.6, 1.5, 28, 8), 0, Z), ...lift([S(rect(1, 1.5, 11.6, 8), P, Z)]), ...cols([[1, 1.5], [1, 7.6]], P)];
  return {
    n: '긴 막대', fam: 'A', use: '근린생활시설', site, depth: 10, levels: [0, 3.6, 6.8, 10],
    idea: '땅 길이대로 폭 6.5m 의 막대 하나', why: '얕은 땅에서 모든 가게가 남쪽 길을 정면으로 본다',
    ops: ['길과 나란한 축을 긋는다', '폭 6.5m, 길이 27m 의 막대를 세 층으로', '서쪽 끝 1층을 비워 차를 넣는다'],
    axis: [[[0, 4.75], [30, 4.75]]], stages: [[], [S(body, 0, Z)], fin],
    cars: [[1.5, 2.1], [4, 2.1], [6.5, 2.1], [9, 2.1]],
  };
}
// K2 길 따라 굽은 몸: 반지름 40m 로 굽은 길에 면한 땅
function K2() {
  const C = [10, 40], R = 40;
  const front = arc(C[0], C[1], R, -90 * deg - 0.26, -90 * deg + 0.26, 24);
  const site = [...arc(C[0], C[1], R, -90 * deg - Math.asin(10 / R), -90 * deg + Math.asin(10 / R), 24), [20, 16], [0, 16]];
  const t = 13 * deg, Z = 17;
  const body = [...arc(C[0], C[1], R - 1.2, -90 * deg - t, -90 * deg + t, 32), ...arc(C[0], C[1], R - 8.2, -90 * deg + t, -90 * deg - t, 32)];
  const W = xBand(body, -1, 5), M = xBand(body, 5, 15), E = xBand(body, 15, 21);
  const fin = [curved(W, 0, Z, { grp: 'b' }), ...lift([curved(M, 3.8, Z, { grp: 'b' })]), curved(E, 0, Z, { grp: 'b' })];
  return {
    n: '길 따라 굽은 몸', fam: 'B', use: '근린생활시설', site, depth: 16, levels: [0, 3.8, 7.1, 10.4, 13.7, 17],
    idea: '굽은 길에서 1.2m 물러난 같은 굽이의 몸통', why: '길의 굽음을 따라 앞면이 끊기지 않고, 뒤에 마당이 남는다',
    ops: ['길의 굽이(반지름 40m)를 땅 안으로 옮긴다', '폭 7m 의 굽은 몸을 다섯 층으로', '가운데 1층을 비워 차를 넣는다'],
    axis: [arc(C[0], C[1], R - 4.7, -90 * deg - t - 0.05, -90 * deg + t + 0.05, 24)], stages: [[], [curved(body, 0, Z)], fin],
    cars: [[5, 1.65], [7.5, 1.65], [10, 1.65], [12.5, 1.65]], road: front,
  };
}
// K3 ㄷ자 안마당: 20 × 15 m, 마당을 길로 연다
function K3() {
  const site = rect(0, 0, 20, 15), Z = 10, P = 3.6;
  const U = [[0.5, 0.5], [5.5, 0.5], [5.5, 9], [14.5, 9], [14.5, 0.5], [19.5, 0.5], [19.5, 13.5], [0.5, 13.5]];
  const U2 = [[0.5, 5.5], [5.5, 5.5], [5.5, 9], [14.5, 9], [14.5, 5.5], [19.5, 5.5], [19.5, 13.5], [0.5, 13.5]];
  const fin = [S(U2, 0, Z), ...lift([S(rect(0.5, 0.5, 5.5, 5.5), P, Z), S(rect(14.5, 0.5, 19.5, 5.5), P, Z)])];
  return {
    n: 'ㄷ자 안마당', fam: 'C', use: '근린생활시설', site, depth: 15, levels: [0, 3.6, 6.8, 10],
    idea: '두 날개와 등 하나로 길에 열린 마당을 감싼다', why: '가게 셋이 폭 9m 의 마당 하나를 함께 앞마당으로 쓴다',
    ops: ['길에서 들어가 꺾어 나오는 ㄷ자 축', '폭 5m 날개 둘과 깊이 4.5m 의 등을 세 층으로', '두 날개 앞 1층을 비워 차를 넣는다'],
    axis: [[[3, 0], [3, 11.25], [17, 11.25], [17, 0]]], stages: [[], [S(U, 0, Z)], fin],
    cars: [[0.5, 0.6], [2.9, 0.6], [14.8, 0.6], [17.2, 0.6]],
  };
}
// K4 흩어 놓은 다섯 채: 15 × 20 m. 채 사이는 2m 이상
function K4() {
  const site = rect(0, 0, 15, 20);
  const A = rect(0.5, 0.5, 8.2, 6.5), B = rect(10.2, 0.5, 14.5, 5.5), Cc = rect(0.5, 8.5, 5.5, 15), D = rect(7.7, 7.5, 14.5, 13), E = rect(7.5, 15.2, 12, 18.5);
  const flat = [A, B, Cc, D, E].map((p) => S(p, 0, 3.4));
  const fin = [...lift([S(A, 3.4, 10)]), S(B, 0, 6.7), ...lift([S(Cc, 0, 13.3), S(D, 0, 10)]), S(E, 0, 6.7), ...cols([[0.5, 0.5], [7.8, 0.5], [0.5, 6.1], [7.8, 6.1]], 3.4)];
  return {
    n: '흩어 놓은 다섯 채', fam: 'D', use: '근린생활시설', site, depth: 20, levels: [0, 3.4, 6.7, 10, 13.3],
    idea: '작은 다섯 채를 2m 틈을 두고 흩는다', why: '한 덩어리 대신 틈마다 길과 볕과 작은 마당이 든다',
    ops: ['길에서 틈으로 드는 골목을 먼저 긋는다', '다섯 채를 한 층으로 흩어 놓는다', '쓰임대로 높이를 달리하고 길가 한 채는 들어 차를 넣는다'],
    axis: [[[9.2, 0], [9.2, 7], [6.6, 7], [6.6, 14], [13, 14.2]]], stages: [[], flat, fin],
    cars: [[0.9, 1.0], [3.3, 1.0], [5.7, 1.0]],
  };
}

// ---------- 큰 땅 여섯 (1,000~3,000㎡, 2종일반주거로 가정) ----------
// L1 긴 판: 청년주택, 70 × 36 m
function L1() {
  const site = rect(0, 0, 70, 36), P = 4.5, Z = 22.5;
  const bar = rect(4, 12, 66, 23);
  const cores = [S(rect(18, 14, 24, 21), 0, P, { noTop: true }), S(rect(46, 14, 52, 21), 0, P, { noTop: true })];
  const cl = []; for (let x = 4; x <= 66; x += 7.75) for (const y of [12, 22.4]) cl.push([Math.min(x, 65.4), y]);
  return {
    n: '긴 판 하나', fam: 'A', use: '청년주택(공동주택)', site, depth: 36, levels: [0, 4.5, 7.5, 10.5, 13.5, 16.5, 19.5, 22.5],
    idea: '폭 11m, 길이 62m 의 판 하나를 들어 올린다', why: '모든 집이 남향이고, 1층은 동네가 지나가는 그늘 마당이 된다',
    ops: ['동서로 긴 축을 남쪽 마당 뒤에 긋는다', '폭 11m 의 판을 일곱 층 높이로', '1층을 비워 기둥과 코어 둘만 남긴다'],
    axis: [[[0, 17.5], [70, 17.5]]], stages: [[], [S(bar, 0, Z)], [...lift([S(bar, P, Z)]), ...cores, ...cols(cl, P, 0.6)]],
  };
}
// L2 물길 따라 굽이친 몸: 기숙사, 72 × 40 m, 남쪽에 개울
function L2() {
  const site = rect(0, 0, 72, 40), Z = 20;
  const cen = Array.from({ length: 49 }, (_, i) => { const x = 6 + (60 * i) / 48; return [x, 18 + 5 * Math.sin((Math.PI * (x - 6)) / 30)]; });
  const body = band(cen, 10);
  const Wp = xBand(body, 0, 18), Rp = xBand(body, 18, 72);
  const stream = [...Array.from({ length: 37 }, (_, i) => { const x = -10 + (92 * i) / 36; return [x, -2.5 + 1.6 * Math.sin((Math.PI * (x - 6)) / 30)]; })];
  return {
    n: '물길 따라 굽이친 몸', fam: 'B', use: '기숙사', site, depth: 40, levels: [0, 4, 7.2, 10.4, 13.6, 16.8, 20],
    idea: '개울의 굽이를 받아 S자로 휜 폭 10m 의 몸', why: '같은 땅 길이에 남쪽과 물을 보는 방이 더 많이 붙는다',
    ops: ['개울의 굽이를 땅 안으로 옮겨 중심선을 긋는다', '폭 10m 의 몸을 여섯 층으로', '물에 가까운 서쪽 끝을 두 층으로 낮춰 식당을 둔다'],
    axis: [cen], stages: [[], [curved(body, 0, Z)], [...lift([curved(Wp, 0, 7.2, { grp: 'w' })]), curved(Rp, 0, Z, { grp: 'r' })]], water: stream,
  };
}
// L3 등뼈와 빗살: 유치원, 68 × 40 m
function L3() {
  const site = rect(0, 0, 68, 40), Z = 7.6, P = 3.8;
  const T = [[4, 11.5], [21.5, 29], [39, 46.5], [56.5, 64]];
  const comb = (y0) => [...T.flatMap(([a, b], i) => [[a, y0], [b, y0], ...(i < 3 ? [[b, 27], [T[i + 1][0], 27]] : [])]), [64, 34], [4, 34]];
  const fin = [S(comb(16), 0, Z), ...lift(T.map(([a, b]) => S(rect(a, 10, b, 16), 0, P)))];
  return {
    n: '등뼈와 빗살', fam: 'C', use: '유치원', site, depth: 40, levels: [0, 3.8, 7.6],
    idea: '북쪽 복도 등뼈에서 교실 가지 넷을 남쪽으로 뻗는다', why: '교실마다 양쪽에 폭 10m 의 놀이 마당이 붙고 남쪽 끝이 볕을 받는다',
    ops: ['동서 등뼈와 남북 가지 넷을 긋는다', '폭 7m 등뼈와 폭 7.5m 가지를 두 층으로', '가지 끝 6m 를 한 층으로 낮춘다'],
    axis: [[[0, 30.5], [68, 30.5]], ...T.map(([a, b]) => [[(a + b) / 2, 30.5], [(a + b) / 2, 8]])], stages: [[], [S(comb(10), 0, Z)], fin],
  };
}
// L4 세 갈래(Y): 노인요양시설, 56 × 50 m
function L4() {
  const site = rect(0, 0, 56, 50), C = [28, 23], w = 6, L = 22, Z = 14.2, A = [90, 210, 330];
  const u = (a) => [Math.cos(a * deg), Math.sin(a * deg)], P = (d, a, s = 0) => { const [x, y] = u(a), [nx, ny] = u(a + 90); return [+(C[0] + d * x + s * nx).toFixed(4), +(C[1] + d * y + s * ny).toFixed(4)]; };
  const Y = (lens) => A.flatMap((a, k) => [P(w / Math.sin(60 * deg), a - 60), P(lens[k], a, -w), P(lens[k], a, w)]);
  const tip = (a) => [P(12, a, -w), P(L, a, -w), P(L, a, w), P(12, a, w)];
  return {
    n: '세 갈래', fam: 'C', use: '노인요양시설', site, depth: 50, levels: [0, 4, 7.4, 10.8, 14.2],
    idea: '가운데 마디에서 폭 12m 의 세 갈래를 120도로 뻗는다', why: '돌봄 자리 하나에서 세 갈래 복도가 다 보이고, 두 갈래가 남쪽 볕을 받는다',
    ops: ['한 점에서 120도로 세 축을 긋는다', '폭 12m, 길이 22m 의 갈래를 네 층으로', '남쪽 두 갈래 끝을 한 층 낮춰 지붕 마당을 둔다'],
    axis: A.map((a) => [[C[0], C[1]], P(L + 3, a)]),
    stages: [[], [S(Y([L, L, L]), 0, Z)], [S(Y([L, 12, 12]), 0, Z), ...lift([S(tip(210), 0, 10.8), S(tip(330), 0, 10.8)])]],
  };
}
// L5 흩어 놓은 일곱 채: 공방·전시 마을, 60 × 45 m
function L5() {
  const site = rect(0, 0, 60, 45);
  const B = [[4, 4, 14, 10, 7.4], [24, 3, 10, 8, 3.8], [40, 5, 16, 12, 11], [5, 20, 10, 14, 11], [21, 17, 13, 12, 7.4], [40, 23, 12, 10, 3.8], [22, 34, 9, 8, 7.4]];
  return {
    n: '흩어 놓은 일곱 채', fam: 'D', use: '공방·전시(문화시설)', site, depth: 45, levels: [0, 3.8, 7.4, 11],
    idea: '크기가 다른 일곱 채를 마당과 골목 사이에 흩는다', why: '공방마다 제 마당과 문을 갖고, 사이 골목이 전시 길이 된다',
    ops: ['땅을 가로지르는 골목 둘을 긋는다', '일곱 채를 한 층으로 흩어 놓는다', '쓰임대로 한 층~세 층으로 높이를 달리한다'],
    axis: [[[0, 15], [20, 15.5], [37, 14.5], [60, 20]], [[19, 0], [19, 30], [36, 32], [36, 45]]],
    stages: [[], B.map(([x, y, a, b]) => S(rect(x, y, x + a, y + b), 0, 3.8)), B.map(([x, y, a, b, h]) => S(rect(x, y, x + a, y + b), 0, h, h > 3.8 ? { op: true } : {}))],
  };
}
// L6 고리: 어린이 도서관, 55 × 45 m
function L6() {
  const site = rect(0, 0, 55, 45), c = [27.5, 22], A = 21, B = 15, a = 13, b = 7, Z = 7.6;
  const piece = (t0, t1, n) => [...ell(c[0], c[1], A, B, t0, t1, n), ...ell(c[0], c[1], a, b, t1, t0, n)];
  const g0 = 250 * deg, g1 = 290 * deg;
  const pieces = (gate) => [curved(piece(0, Math.PI, 48), 0, Z, { grp: 'n' }), curved(piece(Math.PI, g0, 16), 0, Z, { grp: 'n' }), curved(piece(g0, g1, 8), gate ? 4 : 0, Z, { grp: 'n', op: gate }), curved(piece(g1, 2 * Math.PI, 16), 0, Z, { grp: 'n' })];
  return {
    n: '고리', fam: 'E', use: '어린이 도서관', site, depth: 45, levels: [0, 4, 7.6],
    idea: '폭 8m 의 고리 하나로 가운데 마당을 감싼다', why: '책 읽는 자리가 모두 마당을 보고, 지붕은 끝없이 도는 길이 된다',
    ops: ['마당을 두르는 타원 길을 긋는다', '폭 8m 의 고리를 두 층으로', '남쪽 한 곳 1층을 비워 마당 문을 낸다'],
    axis: [ell(c[0], c[1], 17, 11, 0, 2 * Math.PI, 64)], stages: [[], pieces(false), pieces(true)],
  };
}
export const TEN = [K1(), K2(), K3(), K4(), L1(), L2(), L3(), L4(), L5(), L6()];
TEN.forEach((d, i) => { d.k = i < 4 ? 'k' : 'l'; d.setback = i < 4 ? 0.5 : 1; });

// ---------- 만들어 봤지만 뺀 것(300㎡, 15 × 20 m) ----------
function D1() { // 빗: 북쪽 등뼈 + 남쪽 가지 셋
  const T = [[0.5, 4.5], [7.5, 11.5]], P = [...T.flatMap(([a, b], i) => [[a, 0.5], [b, 0.5], ...(i < 1 ? [[b, 12], [T[i + 1][0], 12]] : [])]), [14.5, 0.5], [14.5, 18.5], [0.5, 18.5]];
  const fix = [[0.5, 0.5], [4.5, 0.5], [4.5, 12], [7.5, 12], [7.5, 0.5], [11.5, 0.5], [11.5, 12], [14.5, 12], [14.5, 18.5], [0.5, 18.5]];
  return { n: '빗(300㎡)', site: rect(0, 0, 15, 20), depth: 20, levels: [0, 3.4, 6.7, 10], setback: 0.5, stages: [[], [], [S(fix, 0, 10)]], gap: 3, h: 10 };
}
function D2() { // 고리: 바깥 13 × 17, 폭 5
  const site = rect(0, 0, 15, 20), o = rect(1, 1, 14, 18), i = rect(6, 6, 9, 13);
  const pieces = [S([[1, 1], [14, 1], [14, 6], [1, 6]], 0, 10), S([[1, 13], [14, 13], [14, 18], [1, 18]], 0, 10), S([[1, 6], [6, 6], [6, 13], [1, 13]], 0, 10), S([[9, 6], [14, 6], [14, 13], [9, 13]], 0, 10)];
  return { n: '고리(300㎡)', site, depth: 20, levels: [0, 3.4, 6.7, 10], setback: 0.5, stages: [[], [], pieces], court: [3, 7], o, i };
}
export const DROPPED = [D1(), D2()];
