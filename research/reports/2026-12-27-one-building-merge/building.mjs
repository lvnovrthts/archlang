// #148 한 건물의 기록 한 벌 → 부재 상자 목록. 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음.
// 좌표는 m. 평면 x 동쪽 +, y 북쪽 +, z 위 +. 격자 x 0~24(8 m 셋), y 0~12(6 m 둘). 기둥 중심이 격자 위에 선다.
// 구조 치수는 #135 값 표의 어림(스팬/춤 비)이고 구조 계산이 아니다. 겹 두께·창 깊이는 #138 프리셋이다.
export const r3 = (v) => Math.round(v * 1000) / 1000;
const EPS = 1e-6;

// ---------- 지식 모듈 자리(시험값): #138 구법 프리셋, #135 값 표 ----------
export const PRESET = {
  M2: { id: 'M2', name: '치장 벽돌 공간쌓기 + RC', short: '치장 벽돌', layers: [['벽돌', 0.09, 'brick'], ['공기층', 0.05, 'gap'], ['단열', 0.10, 'ins'], ['RC 뒤판 벽', 0.2, 'back']], d: 0.19, unit: [0.2, 0.067], follows: '창이 격자를 따른다', shelf: true },
  M4: { id: 'M4', name: '금속 판(알루미늄 복합판) + RC', short: '금속 판', layers: [['금속 판', 0.004, 'brick'], ['하지·공기층', 0.06, 'gap'], ['단열', 0.10, 'ins'], ['RC 뒤판 벽', 0.2, 'back']], d: 0.12, unit: [null, null], panel: 1.2, follows: '판이 창을 따른다', shelf: false },
};
const up05 = (v) => r3(Math.ceil(v / 0.05 - 1e-9) * 0.05);
export const RATIO = { beam: 18.5, flat: 33 }; // #135 값 표: 한쪽 연속 보 l/18.5, 기둥머리 판 있는 무량판 ln/33
export const COL = 0.6;
export function structure(name) {
  if (name === '라멘') return { name, slab: 0.15, beamX: up05(8 / RATIO.beam), beamY: up05(6 / RATIO.beam), bw: 0.35, drop: 0, core: '계단실 벽(기록에는 몫이 없음)' };
  const slab = up05((8 - COL) / RATIO.flat); // 7.4 / 33 = 0.224 → 0.25
  return { name, slab, beamX: 0, beamY: 0, bw: 0, drop: 0.1, dropHalf: up05((8 - COL) / 6), core: '코어 벽이 옆힘을 받는다' };
}

// ---------- 기록 한 벌(바탕) ----------
// 줄 번호 n 은 3D 뷰어의 기록 막대와 같다. 하나만 바꾼 판은 이 표의 한 줄만 바꾼다.
export const BASE = {
  name: '바탕',
  lines: [
    { n: 1, 범위: '매스', text: '덩어리 놓기(상자) @ 건물 — 기둥 격자 24 × 12 m 를 감싼다. 형식 이름 없음' },
    { n: 2, 범위: '단면', text: '단면:쌓기 @ 건물 — 5층, 층높이 1층 4.02 · 2~5층 3.35, 난간 1.0' },
    { n: 3, 범위: '평면', text: '평면:섬기는 칸 모으기 @ 층 1~5 × 북쪽 가운데 칸 — 계단·승강기' },
    { n: 4, 범위: '평면', text: '평면:격자 @ 층 1~5 — 8 × 6 m. 1층 상점, 2~5층 사무' },
    { n: 5, 범위: '구조', text: '구조형식(라멘) @ 층 1~5 × 건물 — RC, 보 l/18.5, 판 0.15' },
    { n: 6, 범위: '입면', text: '입면유형(E1 구멍 벽: 구멍 / 뼈대가 벽 속 / 고름 / 홑) @ 남면 × 층 2~5 — 창 2.0 × 1.5, 칸마다 둘' },
    { n: 7, 범위: '입면', text: '입면유형(E1 구멍 벽: 구멍 / 뼈대가 벽 속 / 고름 / 홑) @ 남면 × 층 1 — 가게 앞 2.0 × 2.7, 창대 0' },
    { n: 8, 범위: '입면', text: '입면유형(E1 구멍 벽: 구멍 / 뼈대가 벽 속 / 고름 / 홑) @ 동·서·북면 × 층 1~5 — 창 2.0 × 1.5' },
    { n: 9, 범위: '재료·구법', text: '구법(M2 치장 벽돌 공간쌓기) @ 바깥 벽 전체' },
    { n: 10, 범위: '덮어쓰기', text: '단열 0.10 → 0.16 @ 바깥 벽 — 까닭: 겉면 길이를 벽돌 0.2 의 배수로(K3)' },
  ],
  struct: '라멘', south: 'E1', constr: 'M2', insOverride: 0.16,
};
export const VARIANTS = [
  { ...BASE },
  { ...BASE, name: '구조만 바꿈', struct: '무량판', changed: 5, line: '구조형식(무량판) @ 층 1~5 × 건물 — RC, 판 ln/33 + 기둥머리 판' },
  { ...BASE, name: '입면만 바꿈', south: 'E2', changed: 6, line: '입면유형(E2 띠창: 층 띠 / 뼈대가 뒤로 / 고름 / 홑) @ 남면 × 층 2~5' },
  { ...BASE, name: '구법만 바꿈', constr: 'M4', insOverride: null, changed: 9, line: '구법(M4 금속 판) @ 바깥 벽 전체 (10번 줄은 까닭을 잃어 지움)' },
];

export const GRID = { xs: [0, 8, 16, 24], ys: [0, 6, 12], L: 24, W: 12 };
export const FLOORS = [4.02, 3.35, 3.35, 3.35, 3.35];
export const PARAPET = 1.005; // 15켜
export const CORE = { box: [9.2, 6.6, 14.8, 11.6], stair: [9.4, 6.8, 12.2, 11.4], shaft: [12.4, 9.2, 14.6, 11.4] };
export const PLAN_CUT = 1.2; // 바닥에서 위로
export const G = -0.134; // 기초 띠 윗면 = 1층 바닥 아래 벽돌 두 켜. 1층 외피는 여기서 선다

// 겹 두께와 겉면 위치
export function skinOf(v) {
  const p = PRESET[v.constr];
  const layers = p.layers.map(([nm, t, k]) => [nm, k === 'ins' && v.insOverride ? v.insOverride : t, k]);
  const total = r3(layers.reduce((s, l) => s + l[1], 0));
  let t = 0; const at = {};
  for (const [nm, th, k] of layers) { at[k] = [r3(t), r3(t + th)]; t += th; }
  // 뒤판 벽의 겉면 = 기둥 겉면(격자 + 0.3). 그래서 겉면은 격자에서 off 만큼 밖이다
  const off = r3(COL / 2 + total - 0.2);
  return { p, layers, total, at, off, d: p.d };
}

// 창 놓기: 기록의 의도 치수(공칭)를 구법 격자에 맞춘다(창이 격자를 따르는 구법만). 원점은 건물 모서리(겉면)와 층 바닥
const snap = (v, o, s) => (s ? r3(o + Math.round((v - o) / s) * s) : r3(v));
export function windowsOf(v, sk, nominal = false) {
  const u = nominal ? [null, null] : sk.p.unit, o = -sk.off;
  const levels = []; let z = 0; for (const h of FLOORS) { levels.push(r3(z)); z += h; }
  const W = [];
  const put = (face, f, a, b, s, h, tag) => W.push({ face, floor: f, u: [snap(a, o, u[0]), snap(b, o, u[0])], z: [snap(s, 0, u[1]), snap(h, 0, u[1])], nom: { u: [a, b], z: [s, h] }, tag });
  const pairs = (L, step) => { const o2 = []; for (let x = 0; x < L; x += step) o2.push([x + step / 4 - 1, x + step / 4 + 1], [x + 3 * step / 4 - 1, x + 3 * step / 4 + 1]); return o2; };
  const ones = (L, step) => { const o2 = []; for (let x = 0; x < L; x += step) o2.push([x + step / 2 - 1, x + step / 2 + 1]); return o2; };
  for (let f = 1; f <= 5; f++) {
    if (f === 1) for (const [a, b] of pairs(24, 8)) put('S', f, a, b, 0, 2.7, 7);
    else if (v.south === 'E2') put('S', f, -sk.off + 0.4, 24 + sk.off - 0.4, 0.9, 2.4, 6);
    else for (const [a, b] of pairs(24, 8)) put('S', f, a, b, 0.9, 2.4, 6);
    for (const [a, b] of pairs(24, 8)) put('N', f, a, b, 0.9, 2.4, 8);
    for (const face of ['W', 'E']) for (const [a, b] of ones(12, 6)) put(face, f, a, b, 0.9, 2.4, 8);
  }
  return { list: W, levels };
}

// ---------- 상자 만들기 ----------
// 상자: { id, label, info, kind, tone, group, floor, from, to, x:[a,b], y:[a,b], z:[a,b], face }
export function build(v, opt = {}) {
  const S = structure(v.struct), sk = skinOf(v), { L, W: WD, xs, ys } = GRID;
  const { list: wins0, levels } = windowsOf(v, sk);
  const roof = r3(levels[4] + FLOORS[4]);
  const boxes = []; const notes = [];
  const add = (b) => boxes.push({ ...b, x: b.x.map(r3), y: b.y.map(r3), z: b.z.map(r3) });
  const half = COL / 2;
  const [cx0, cy0, cx1, cy1] = CORE.box;
  // 코어 앞 창: 창 뒤 1 m 안에 코어 벽이 서면 창을 뺀다(부딪친 자리)
  const wins = wins0.filter((w) => {
    const hit = w.face === 'N' && w.u[0] < cx1 && w.u[1] > cx0 && WD + 0.3 - cy1 < 1.0;
    if (hit) notes.push({ kind: 'core-window', w }); return !hit;
  });
  const top = (k) => (k < 5 ? levels[k] : roof); // k층 위 바닥 높이(k = 1..5)
  const beamD = (face) => (S.name === '라멘' ? (face === 'S' || face === 'N' ? S.beamX : S.beamY) : S.slab);

  // 기초, 기둥, 보, 판
  for (const x of xs) for (const y of ys) {
    add({ id: `기초 ${x},${y}`, label: '기초', info: '독립 기초 2.0 × 2.0 × 0.6 (어림)', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: [x - 1, x + 1], y: [y - 1, y + 1], z: [-1.5, -0.9] });
    add({ id: `기둥 ${x},${y}`, label: `기둥 (${x}, ${y})`, info: '0.6 × 0.6 RC', kind: 'column', tone: 'column', floor: 1, from: 5, x: [x - half, x + half], y: [y - half, y + half], z: [-0.9, G] });
    for (let k = 1; k <= 5; k++) {
      const z1 = top(k) - S.slab - S.drop, zc = top(k) - S.slab; // 기둥은 판 밑까지, 기둥머리 판은 기둥 둘레
      add({ id: `기둥 ${x},${y}`, label: `기둥 (${x}, ${y})`, info: '0.6 × 0.6 RC. 층마다 판 밑에서 끊어 그림', kind: 'column', tone: 'column', floor: k, from: 5, x: [x - half, x + half], y: [y - half, y + half], z: [levels[k - 1], zc] });
      if (S.drop) { // 기둥머리 판: 바깥 쪽은 뒤판 벽 안쪽 면에서 자른다(벽과 부딪치지 않게)
        // 바깥 줄 기둥의 판은 뒤판 벽 안쪽 면(격자에서 0.1 밖)에서 자른다. 기둥 겉면(0.3)까지 내밀면 뒤판 벽과 부딪친다
        const lim = opt.rawDrop ? 0.3 : 0.1; // rawDrop: 처음 그린 판(판 끝까지 내밀고 코어도 안 피함). 겹침 검사가 잡는지 보려고 남긴다
        const PX = [Math.max(x - S.dropHalf, -lim), Math.min(x + S.dropHalf, L + lim)];
        const PY = [Math.max(y - S.dropHalf, -lim), Math.min(y + S.dropHalf, WD + lim)];
        // 코어 벽과 부딪치면 코어 쪽 변을 코어 겉면에서 자른다(부딪친 자리로 적는다)
        if (!opt.rawDrop && PX[1] > cx0 && PX[0] < cx1 && PY[1] > cy0 && PY[0] < cy1) { if (x < cx0) PX[1] = cx0; else PX[0] = cx1; if (k === 1) notes.push({ kind: 'drop-core', at: [x, y] }); }
        const [ca, cb, cc, cd] = [x - half, y - half, x + half, y + half];
        for (const [a, b, c, d] of [[PX[0], PY[0], ca, PY[1]], [cc, PY[0], PX[1], PY[1]], [Math.max(ca, PX[0]), PY[0], Math.min(cc, PX[1]), cb], [Math.max(ca, PX[0]), cd, Math.min(cc, PX[1]), PY[1]]]) if (c - a > EPS && d - b > EPS)
          add({ id: `기둥머리 판 ${x},${y}`, label: '기둥머리 판', info: `두께 +${S.drop}, 기둥 중심에서 ${S.dropHalf} 씩(ln/6). 바깥 쪽은 뒤판 벽 안쪽 면에서 자름`, kind: 'drop', tone: 'slab', floor: k, from: 5, x: [a, c], y: [b, d], z: [z1, z1 + S.drop] });
      }
    }
  }
  const plate = [-half, -half, L + half, WD + half];
  const slabPieces = (k) => {
    const [a, b, c, d] = plate, [s0, s1, s2, s3] = CORE.stair, [h0, h1, h2, h3] = CORE.shaft;
    if (k === 6) return [[a, b, c, d]];
    return [[a, b, c, s1], [a, s3, c, d], [a, s1, s0, s3], [s2, s1, c, h1], [h2, h1, c, s3], [s2, h1, h0, s3]];
  };
  for (let k = 2; k <= 6; k++) { // k층 바닥 판(6 = 지붕)
    const zt = k <= 5 ? levels[k - 1] : roof;
    for (const [a, b, c, d] of slabPieces(k)) add({ id: k <= 5 ? `${k}층 판` : '지붕 판', label: k <= 5 ? `${k}층 바닥 판` : '지붕 판', info: `두께 ${S.slab}${S.name === '무량판' ? ' (ln/33 어림)' : ' (#135 라멘 판)'}`, kind: 'slab', tone: 'slab', floor: Math.min(k, 5), from: 5, x: [a, c], y: [b, d], z: [zt - S.slab, zt] });
    if (S.name === '라멘') {
      const zb = [zt - S.beamX, zt - S.slab], zy = [zt - S.beamY, zt - S.slab];
      for (const y of ys) { const yy = y === 0 ? [-half, -half + S.bw] : y === WD ? [WD + half - S.bw, WD + half] : [y - S.bw / 2, y + S.bw / 2];
        for (let i = 0; i < 3; i++) add({ id: `보 x ${y} ${i}`, label: '큰 보(8 m)', info: `춤 ${S.beamX} = 8 / ${RATIO.beam} 올림, 폭 ${S.bw}. 바깥 보는 기둥 겉면에 맞춤`, kind: 'beam', tone: 'slab', floor: Math.min(k, 5), from: 5, x: [xs[i] + half, xs[i + 1] - half], y: yy, z: zb }); }
      for (const x of xs) { const xx = x === 0 ? [-half, -half + S.bw] : x === L ? [L + half - S.bw, L + half] : [x - S.bw / 2, x + S.bw / 2];
        for (let i = 0; i < 2; i++) add({ id: `보 y ${x} ${i}`, label: '작은 보(6 m)', info: `춤 ${S.beamY} = 6 / ${RATIO.beam} 올림`, kind: 'beam', tone: 'slab', floor: Math.min(k, 5), from: 5, x: xx, y: [ys[i] + half, ys[i + 1] - half], z: zy }); }
    }
  }
  // 바닥(땅 위 판)과 기초 띠
  add({ id: '1층 판', label: '1층 바닥(땅 위 판)', info: '0.134 (벽돌 두 켜에 맞춘 시험값)', kind: 'slab', tone: 'slab', floor: 1, from: 5, x: [-0.1, L + 0.1], y: [-0.1, WD + 0.1], z: [G, 0] });
  const o = sk.off;
  add({ id: '기초 띠', label: '기초 띠', info: '바깥 벽과 벽돌 받침. 겉면까지 넓힘', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: [-o, L + o], y: [-o, -half], z: [-0.75, G] });
  add({ id: '기초 띠', label: '기초 띠', info: '바깥 벽과 벽돌 받침', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: [-o, L + o], y: [WD + half, WD + o], z: [-0.75, G] });
  add({ id: '기초 띠', label: '기초 띠', info: '바깥 벽과 벽돌 받침', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: [-o, -half], y: [-half, WD + half], z: [-0.75, G] });
  add({ id: '기초 띠', label: '기초 띠', info: '바깥 벽과 벽돌 받침', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: [L + half, L + o], y: [-half, WD + half], z: [-0.75, G] });
  for (const y of [0, WD]) for (let i = 0; i < 3; i++) add({ id: '기초 보', label: '기초 보', info: '0.35 × 0.6', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: [xs[i] + half, xs[i + 1] - half], y: y === 0 ? [-half, -half + 0.35] : [WD + half - 0.35, WD + half], z: [-0.75, G] });
  for (const x of [0, L]) for (let i = 0; i < 2; i++) add({ id: '기초 보', label: '기초 보', info: '0.35 × 0.6', kind: 'footing', tone: 'ground', floor: 1, from: 5, x: x === 0 ? [-half, -half + 0.35] : [L + half - 0.35, L + half], y: [ys[i] + half, ys[i + 1] - half], z: [-0.75, G] });

  // 코어 벽(0.2): 바깥 셋, 남쪽 벽(로비 입구), 가운데 벽(계단 문), 승강로 남쪽 벽(승강기 문)
  const coreWalls = [
    [cx0, cy0, cx0 + 0.2, cy1], [cx1 - 0.2, cy0, cx1, cy1], [cx0 + 0.2, cy1 - 0.2, cx1 - 0.2, cy1],
    [cx0 + 0.2, cy0, 12.6, cy0 + 0.2], [12.2, cy0 + 0.2, 12.4, 7.2], [12.2, 8.2, 12.4, cy1 - 0.2], [12.4, 9.0, 13.0, 9.2], [14.0, 9.0, cx1 - 0.2, 9.2],
  ];
  for (let k = 1; k <= 5; k++) for (const [a, b, c, d] of coreWalls) add({ id: '코어 벽', label: S.name === '무량판' ? '코어 벽(옆힘)' : '계단실 벽', info: `RC 0.2. ${S.core}`, kind: 'core', tone: 'core', floor: k, from: 3, x: [a, c], y: [b, d], z: [k === 1 ? 0 : levels[k - 1], top(k) - S.slab] });

  // ---------- 외피 ----------
  // 면 좌표: u 는 면을 따라(S·N 은 x, W·E 는 y), t 는 겉면에서 안으로
  const faceBox = (face, u0, u1, t0, t1) => {
    if (face === 'S') return { x: [u0, u1], y: [-o + t0, -o + t1] };
    if (face === 'N') return { x: [u0, u1], y: [WD + o - t1, WD + o - t0] };
    if (face === 'W') return { y: [u0, u1], x: [-o + t0, -o + t1] };
    return { y: [u0, u1], x: [L + o - t1, L + o - t0] };
  };
  const len = (face) => (face === 'S' || face === 'N' ? L : WD);
  const uRange = (face, t0, t1) => (face === 'S' || face === 'N' ? [-o + t0, len(face) + o - t0] : [-o + t1, len(face) + o - t1]);
  const colsOn = (face) => (face === 'S' || face === 'N' ? xs : ys);
  const minus = (iv, cuts) => cuts.reduce((acc, [a, b]) => acc.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([m, n]) => n - m > EPS)), [iv]);
  const layerKinds = [['brick', sk.p.id === 'M2' ? 'a' : 'b', sk.p.id === 'M2' ? '벽돌' : '금속 판'], ['ins', 'd', '단열'], ['back', 'wall', 'RC 뒤판 벽']];
  for (const face of ['S', 'N', 'W', 'E']) {
    for (let k = 1; k <= 6; k++) {
      const para = k === 6, z0 = para ? roof : k === 1 ? G : levels[k - 1];
      const fw = para ? [] : wins.filter((w) => w.face === face && w.floor === k);
      for (const [kind, tone, nm] of layerKinds) {
        const [t0, t1] = sk.at[kind];
        let z1 = para ? roof + PARAPET : top(k);
        if (kind === 'back' && !para) z1 = top(k) - beamD(face); // 뒤판 벽은 보(또는 판) 밑까지
        let ivs = [uRange(face, t0, t1)];
        if (kind === 'back') { if (para) ivs = [face === 'S' || face === 'N' ? [-0.3, L + 0.3] : [-0.1, WD + 0.1]]; else ivs = minus(ivs[0], colsOn(face).map((c) => [c - half, c + half])); }
        const zw = fw.map((w) => [w.z[0] + z0 + (k === 1 ? -G : 0), w.z[1] + z0 + (k === 1 ? -G : 0)]); // 창 높이는 층 바닥에서. 1층 바닥 = 0
        const sill = fw.length ? Math.min(...zw.map((q) => q[0])) : null, head = fw.length ? Math.max(...zw.map((q) => q[1])) : null;
        for (const [a, b] of ivs) {
          const holes = fw.map((w) => w.u).filter(([p, q]) => q > a + EPS && p < b - EPS);
          const lab = `${nm} (${face}면${para ? ' 난간' : ` ${k}층`})`, info = `${sk.p.short}: 겉면에서 ${t0}~${t1} m`;
          const put = (u0, u1, za, zb) => { if (u1 - u0 > EPS && zb - za > EPS) add({ id: `${nm} ${face}`, label: lab, info, kind, tone, group: 'skin', face, floor: Math.min(k, 5), from: 9, ...faceBox(face, u0, u1, t0, t1), z: [za, zb] }); };
          if (!holes.length || sill === null) { put(a, b, z0, z1); continue; }
          put(a, b, z0, sill); put(a, b, Math.min(head, z1), z1);
          for (const [p, q] of minus([a, b], holes)) put(p, q, sill, Math.min(head, z1));
        }
      }
      for (const w of fw) {
        const zz = [w.z[0] + z0 + (k === 1 ? -G : 0), w.z[1] + z0 + (k === 1 ? -G : 0)];
        add({ id: `창 ${face}${k}`, label: `창 (${face}면 ${k}층)`, info: `${r3(w.u[1] - w.u[0])} × ${r3(w.z[1] - w.z[0])}, 창대 ${w.z[0]}, 창 깊이 ${sk.d}`, kind: 'glass', tone: 'glass', group: 'skin', face, floor: k, from: 9, ...faceBox(face, w.u[0], w.u[1], sk.d, sk.d + 0.03), z: zz });
        if (opt.nominal) { const n = w.nom, zn = [n.z[0] + z0 + (k === 1 ? -G : 0), n.z[1] + z0 + (k === 1 ? -G : 0)];
          add({ id: `창 ${face}${k}`, label: `창 (${face}면 ${k}층, 의도 치수)`, info: `기록의 의도 ${r3(n.u[1] - n.u[0])} × ${r3(n.z[1] - n.z[0])}. 9번 줄에서 구법 격자에 맞춘다`, kind: 'glass0', tone: 'glass', group: 'skin', face, floor: k, from: w.tag, to: 8, ...faceBox(face, n.u[0], n.u[1], o - 0.3, o - 0.27), z: zn }); }
      }
    }
  }
  return { v, S, sk, levels, roof, wins, boxes, notes };
}
