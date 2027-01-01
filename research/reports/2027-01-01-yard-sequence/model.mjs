// #146 마당 하나와 안 넷(A 본안, B 앞뜰, C 나무 아래, D 축 길)의 데이터와 계산.
// 좌표는 m, x 동 +, y 북 +. 대지 남서 모서리가 원점. 숫자의 출처는 gen.mjs 의 주장 번호(EST 는 어림).
import { DEC, sun, shadeFrac, segHitsRect, blockedBy, inCone, angDeg, r2 } from './geo.mjs';

export const SITE = { W: 22, D: 18 };
export const BLD = { x0: 9.5, x1: 21.5, y0: 7.5, y1: 17, H: 14 }; // 1층 카페, 위 3개 층 사무실(어림)
export const E1 = [12.5, 7.5]; // 현관(남쪽 면)
export const E2 = [9.5, 9.75]; // 마당문(서쪽 면, 카페에서 마당으로)
export const G2 = { y0: 9.0, y1: 10.5 }; // 골목문
export const EYE = { sit: 1.1, stand: 1.6 }; // 앉은 눈, 선 눈(어림)
export const WALL_H = 1.8; // 담(어림)
export const CONE = 30; // 시야 반각(앞 60°, 어림)

// 식재 크기: 심을 때(set) / 자란 뒤(grown, 약 20년). #123 의 어림을 잇는다(추정)
export const TREE = {
  그늘: { set: { H: 3.5, W: 1.5, clr: 1.8 }, grown: { H: 9, W: 7, clr: 2.8 }, name: '그늘나무(중교목, 낙엽)' },
  큰그늘: { set: { H: 3.5, W: 1.5, clr: 1.8 }, grown: { H: 12, W: 10, clr: 2.8 }, name: '큰 그늘나무(대교목, 낙엽)' },
  꽃: { set: { H: 2.5, W: 1.0, clr: 1.2 }, grown: { H: 5, W: 4, clr: 1.5 }, name: '꽃나무(소교목, 낙엽)' },
};
export const HEDGE = { set: { H: 0.8, W: 0.4 }, grown: { H: 1.5, W: 0.8 } };
export const PERGOLA_H = 2.6;

export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const circlePts = (c, r, n = 28) => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos((2 * Math.PI * i) / n), c[1] + r * Math.sin((2 * Math.PI * i) / n)]);
const box = (x0, y0, x1, y1, z1, z0 = 0) => ({ t: 'box', x0, x1, y0, y1, z0, z1 });

// 주변(가정): 길 건너 남쪽 3층, 골목 건너 서쪽 2층, 동쪽 4층, 북쪽 4층
export const CONTEXT = [box(-30, -22, 50, -10, 9), box(-14, -8, -4, 30, 7), box(22.5, -1, 35, 18, 12), box(-4, 19, 26, 30, 12)];
export const WALLS = [
  { id: '골목 담 남', r: { x0: 0, x1: 0.2, y0: 0, y1: G2.y0 } },
  { id: '골목 담 북', r: { x0: 0, x1: 0.2, y0: G2.y1, y1: 18 } },
  { id: '북쪽 담', r: { x0: 0, x1: 22, y0: 17.8, y1: 18 } },
];
export const STATIC = [box(BLD.x0, BLD.y0, BLD.x1, BLD.y1, BLD.H), ...CONTEXT, ...WALLS.map((w) => box(w.r.x0, w.r.y0, w.r.x1, w.r.y1, WALL_H))];

export function crownOf(tr, stage) {
  const s = TREE[tr.k][stage];
  return { t: 'crown', cx: tr.at[0], cy: tr.at[1], cz: s.clr + (s.H - s.clr) / 2, rx: s.W / 2, rz: (s.H - s.clr) / 2 };
}

// ---- 안 넷 ----
const PATH_COMMON = [
  { id: '앞뜰', poly: rect(9.5, 0, 17, 7.5) },
  { id: '곁길', poly: rect(0.2, G2.y0, 9.5, G2.y1) },
  { id: '이음길', poly: rect(8.0, 6.0, 9.5, G2.y0) },
];
const PARK = rect(17, 0, 22, 5);
const HEDGE_FULL = [{ x0: 0.3, x1: 9.3, y0: 0.3, y1: 1.1 }];
const HEDGE_SCREEN = { x0: 8.2, x1: 9.3, y0: 1.1, y1: 5.0 }; // 앞뜰 쪽으로 꺾어 올린 생울타리(가림)
const FOCAL = { k: '꽃', at: [4.0, 5.0], role: '볼 것' };
const GATE_TREE = { k: '꽃', at: [1.4, 7.6], role: '문 나무' };
const PAIR = [{ k: '그늘', at: [10.5, 2.2], role: '대식' }, { k: '그늘', at: [14.5, 2.2], role: '대식' }];

export const SCHEMES = {
  A: {
    name: 'A 본안 — 북쪽 담을 등진 카페 마당', short: 'A 본안',
    paths: PATH_COMMON, stay: rect(2.5, 11.5, 9.5, 17.8),
    seat: { p: [5.0, 17.25], dir: -95 },
    pergola: { x0: 3.0, x1: 7.0, y0: 14.6, y1: 17.6 },
    benches: [rect(3.6, 17.0, 6.4, 17.55)], tables: [[4.2, 12.9], [7.6, 12.9]],
    trees: [FOCAL, GATE_TREE, ...PAIR], hedges: [...HEDGE_FULL, HEDGE_SCREEN],
    shadeSearch: [rect(1.6, 11.0, 2.4, 17.2), rect(1.6, 1.8, 7.6, 8.2)], shadeK: '그늘',
    routeSeat: [[0, -0.9], [-1.25, -0.9], [-1.25, 9.75], [5.0, 9.75], [5.0, 16.9]],
  },
  B: {
    name: 'B 앞뜰 — 건물 남쪽 면을 등진 자리', short: 'B 앞뜰',
    paths: PATH_COMMON, stay: rect(13.4, 3.6, 17, 7.5),
    seat: { p: [15.5, 7.15], dir: -90 },
    pergola: null, benches: [rect(14.3, 6.9, 16.7, 7.45)], tables: [[15.2, 4.8]],
    trees: [FOCAL, GATE_TREE, ...PAIR], hedges: HEDGE_FULL,
    shadeSearch: [rect(13.8, 0.8, 16.9, 5.6)], shadeK: '그늘',
    routeSeat: [[0, -0.9], [15.5, -0.9], [15.5, 6.8]],
  },
  C: {
    name: 'C 나무 아래 — 큰 나무 하나와 둥근 자리', short: 'C 나무 아래',
    paths: [...PATH_COMMON, { id: '샛길', poly: rect(4.05, 8.0, 5.55, G2.y0) }], stay: null, stayCircle: { c: [4.8, 5.0], r: 3.2 },
    seat: null, ring: { c: [4.8, 5.0], r: 1.35 },
    pergola: null, benches: [], tables: [],
    trees: [{ k: '큰그늘', at: [4.8, 5.0], role: '그늘·볼 것' }, GATE_TREE, ...PAIR], hedges: HEDGE_FULL,
    shadeSearch: null,
    routeSeat: null,
  },
  D: {
    name: 'D 축 길 — 길 끝의 파고라와 열식', short: 'D 축 길',
    paths: [...PATH_COMMON, { id: '축 길', poly: rect(4.0, 0, 5.5, 14.6) }], stay: rect(2.5, 11.5, 7.0, 17.8),
    seat: { p: [4.75, 17.25], dir: -90 },
    pergola: { x0: 3.0, x1: 6.5, y0: 14.6, y1: 17.6 },
    benches: [rect(3.35, 17.0, 6.15, 17.55)], tables: [],
    trees: [{ k: '그늘', at: [2.4, 3.0], role: '열식' }, { k: '그늘', at: [7.1, 3.0], role: '열식' }, { k: '그늘', at: [2.4, 7.0], role: '열식' }, { k: '그늘', at: [7.1, 7.0], role: '열식' }, ...PAIR],
    hedges: [{ x0: 0.3, x1: 3.8, y0: 0.3, y1: 1.1 }, { x0: 5.7, x1: 9.3, y0: 0.3, y1: 1.1 }],
    shadeSearch: null,
    routeSeat: [[0, -0.9], [4.75, -0.9], [4.75, 16.9]],
  },
};

export function obstacles(S, stage, season = '대서', { pergola = true, trees = true } = {}) {
  const o = [...STATIC];
  // 낙엽수는 겨울에 잎이 없어 볕을 막지 않는다고 본다. 덩굴 파고라도 같다(추정)
  if (season === '대서') {
    if (trees) for (const t of S.trees) o.push(crownOf(t, stage));
    if (pergola && S.pergola) o.push({ t: 'roof', ...S.pergola, z: PERGOLA_H });
  }
  for (const h of S.hedges) o.push(box(h.x0, h.y0, h.x1, h.y1, HEDGE[stage].H));
  return o;
}
const at3 = (p, z = EYE.sit) => [p[0], p[1], z];
export const summerShade = (S, p, stage, opt) => shadeFrac(at3(p), DEC.대서, 13, 17, obstacles(S, stage, '대서', opt));
export const winterSun = (S, p, stage) => 1 - shadeFrac(at3(p), DEC.동지, 11, 13, obstacles(S, stage, '동지'));

// 그늘나무 자리 찾기: 후보 칸에서 자란 뒤 대서 13~17시 그늘 비율이 가장 큰 곳(파고라 빼고)
export function placeShadeTree(S) {
  if (!S.shadeSearch) return null;
  const k = S.shadeK, W = TREE[k].grown.W;
  let best = null;
  for (const R of S.shadeSearch) {
    const [x0, y0] = R[0], [x1, y1] = R[2];
    for (let x = x0; x <= x1 + 1e-9; x += 0.2) for (let y = y0; y <= y1 + 1e-9; y += 0.2) {
      const at = [r2(x), r2(y)];
      if (at[0] > BLD.x0 - W / 2 && at[1] > BLD.y0 - 1.0 && S !== SCHEMES.B) continue; // 수관이 건물 벽에 닿지 않게
      if (Math.hypot(at[0] - S.seat.p[0], at[1] - S.seat.p[1]) < 2.0) continue;
      if (S.trees.some((t) => Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < 3.0)) continue;
      const tr = { k, at, role: '그늘' };
      const f = summerShade({ ...S, trees: [...S.trees, tr] }, S.seat.p, 'grown', { pergola: false });
      if (!best || f > best.f + 1e-9) best = { tr, f };
    }
  }
  return best;
}

// 시선: 볼 것과 가릴 것
export function targets(S) {
  const T = [];
  for (const t of S.trees) if (/볼 것/.test(t.role)) T.push({ id: '꽃나무', kind: '볼 것', p: t.at, h: 3 });
  T.push({ id: '골목문(오는 사람)', kind: '볼 것', p: [0.6, 9.75], h: 1.7 });
  T.push({ id: '현관(오는 사람)', kind: '볼 것', p: [12.5, 6.5], h: 1.7 });
  T.push({ id: '잔디', kind: '볼 것', p: [6.5, 4.0], h: 0.1 });
  for (let x = -1; x <= 21; x += 2) T.push({ id: '찻길의 차', kind: '가릴 것', p: [x, -3.3], h: 1.5 });
  T.push({ id: '주차 칸의 차', kind: '가릴 것', p: [19.5, 2.5], h: 1.5 });
  return T;
}
export function seeTargets(S, seatP, dir, stage, eye = EYE.sit) {
  const out = [];
  for (const t of targets(S)) {
    if (!inCone(seatP, dir, CONE, t.p)) continue;
    let why = '';
    const bl = { x0: BLD.x0, x1: BLD.x1, y0: BLD.y0, y1: BLD.y1 };
    if (segHitsRect(seatP, t.p, bl)) why = '건물';
    if (!why) for (const w of WALLS) if (blockedBy(seatP, eye, t.p, t.h, w.r, WALL_H)) why = '담';
    if (!why) for (const h of S.hedges) if (blockedBy(seatP, eye, t.p, t.h, h, HEDGE[stage].H)) why = '생울타리';
    out.push({ ...t, seen: !why, why });
  }
  return out;
}
export function viewSummary(S, seatP, dir, stage, eye) {
  const v = seeTargets(S, seatP, dir, stage, eye);
  const see = [...new Set(v.filter((t) => t.kind === '볼 것' && t.seen).map((t) => t.id))];
  const bad = [...new Set(v.filter((t) => t.kind === '가릴 것' && t.seen).map((t) => t.id))];
  const hid = [...new Set(v.filter((t) => t.kind === '가릴 것' && !t.seen).map((t) => `${t.id}(${t.why})`))];
  return { see, bad, hid };
}
export const polyLen = (P) => P.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0);
export const dirTo = (a, b) => angDeg([b[0] - a[0], b[1] - a[1]]);

// 점이 다각형 안인가
export function inPoly(p, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < ((P[j][0] - P[i][0]) * (p[1] - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  }
  return c;
}
// 포장 넓이(길 + 머무는 면, 겹침 한 번만): 0.1 m 칸으로 센다
export function pavedArea(S) {
  const polys = [...S.paths.map((p) => p.poly), ...(S.stay ? [S.stay] : []), ...(S.stayCircle ? [circlePts(S.stayCircle.c, S.stayCircle.r, 48)] : [])];
  let n = 0;
  for (let x = 0.05; x < SITE.W; x += 0.1) for (let y = 0.05; y < SITE.D; y += 0.1) if (polys.some((P) => inPoly([x, y], P))) n++;
  return r2(n * 0.01);
}
