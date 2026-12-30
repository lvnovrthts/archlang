// #170 이 #160(claude/research-160-ramp-core-search, research/reports/2026-12-29-ramp-core-search/calc.mjs)에서 그대로 복사한 계산. 바꾸지 않았다.
// #160 램프와 코어를 함께 움직여 주차가 가장 많이 나오는 안 찾기 v0: 계산. #155(research/reports/2026-12-28-ramp-basement/)의 대지·동·램프 꼴·칸 규칙을 그대로 쓴다.
// 바뀐 것: 코어 둘의 자리와 방향(형식 4.8 × 6.0 은 고정), 차로 띠의 기준 높이(16 m 주기 안에서 자유), 차로 방향(동서·남북).
// 엔진 코드가 아니다(0단계). 이름은 시험 표기이고 스키마가 아니다. 길이 m, 면적 ㎡.
import * as B from '../2026-12-28-ramp-basement/calc.mjs';

export const { SITE, BLOCK, B1, CORES, WALLS, MOD, PED, NEAR, H0, PASS_UNDER, KINDS, CODE, VEH, r1, r2 } = B;
const { local, place, polyHitsRect, clipArea, inRect } = B;

// ---------- 0. 고정 조건 ----------
export const CORE = { w: 4.8, d: 6.0 }; // #155 코어 형식(계단실 + 승강기 한 덩어리), 바꾸지 않는다
export const UNIT_MIN = 7.2; // 위층 조건(시험 규칙): 코어 양옆 세대 폭 7.2 m(1.5 벽 칸) 이상
export const TOUCH = 0.5; // 코어 한 면이 차로 띠에서 0.5 m 안이어야 사람이 지하에서 코어에 닿는다(시험 규칙)
export const RES = 0.25; // 빠른 셈의 칸 크기(최종 대수는 다각형으로 다시 센다)
const NX = Math.round((SITE[2] - SITE[0]) / RES), NY = Math.round((SITE[3] - SITE[1]) / RES);

// ---------- 기하 도우미 ----------
export const rectsHit = (a, b, e = 0) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
const rectGap = (a, b) => Math.hypot(Math.max(0, b[0] - a[2], a[0] - b[2]), Math.max(0, b[1] - a[3], a[1] - b[3]));
const inPoly = (p, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const bbox = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
const areaPoly = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const pop32 = (v) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

// ---------- 1. 차로 방향(틀) ----------
// EW: 차로가 동서로 달린다(#155 와 같음). NS: x 와 y 를 바꾼 틀에서 같은 규칙을 편다.
const FR = {
  EW: { r: (r) => r, p: (p) => p },
  NS: { r: (r) => [r[1], r[0], r[3], r[2]], p: (p) => [p[1], p[0]] },
};
export const FRAMES = ['EW', 'NS'];

// 틀 F, 차로 가운데 기준 a(16 m 주기), 기둥 원점 gx 로 칸 후보를 편다
export function grid(F, a, gx) {
  const T = FR[F];
  const b1 = T.r(B1); // 틀 좌표의 지하 윤곽
  const A = MOD.aisle;
  const centers = [];
  for (let k = -6; k <= 6; k++) { const c = r2(a + MOD.module * k); if (c - A / 2 >= b1[1] - 1e-6 && c + A / 2 <= b1[3] + 1e-6) centers.push(c); }
  const ew = centers.map((c) => [b1[0], c - A / 2, b1[2], c + A / 2]);
  const strips = [];
  for (const c of centers) for (const sgn of [-1, 1]) {
    const y0 = sgn < 0 ? c - A / 2 - MOD.depth : c + A / 2, y1 = y0 + MOD.depth;
    if (y0 < b1[1] - 1e-6 || y1 > b1[3] + 1e-6) continue;
    if (ew.some((b) => rectsHit(b, [b1[0], y0, b1[2], y1], 0.01))) continue;
    strips.push({ c, y0, y1 });
  }
  const colX = [];
  for (let x = gx; x <= b1[2] + 1e-6; x += MOD.span) if (x >= b1[0] - 1e-6) colX.push(r2(x));
  const stalls = [];
  for (const st of strips) for (let x = gx - MOD.span; x <= b1[2]; x += MOD.span) for (let k = 0; k < 3; k++) {
    const x0 = x + MOD.col / 2 + k * MOD.stall, f = [x0, st.y0, x0 + MOD.stall, st.y1];
    if (f[0] < b1[0] - 1e-6 || f[2] > b1[2] + 1e-6) continue;
    const sh = [f[0] + 0.02, f[1] + 0.02, f[2] - 0.02, f[3] - 0.02];
    const front = [f[0] + 0.05, st.c - A / 2 + 0.05, f[2] - 0.05, st.c + A / 2 - 0.05];
    stalls.push({ f, sh, front, shW: T.r(sh), frontW: T.r(front), w: T.r(f) });
  }
  const NW = Math.ceil(stalls.length / 32);
  return { F, a: r2(a), gx: r2(gx), b1, centers, ew, ewW: ew.map(T.r), stalls, colX, NW, yLo: Math.min(...centers) - A / 2, yHi: Math.max(...centers) + A / 2 };
}

// ---------- 2. 램프: #155 의 꼴과 놓기를 그대로 ----------
const LOCAL = new Map();
export function localOf(kind, m) {
  const key = `${kind}${m}`;
  if (LOCAL.has(key)) return LOCAL.get(key);
  const L = local(kind, H0);
  const P0 = place(L, { ox: 0, oy: 0, m });
  // 빠른 셈용 칸: 칸 가운데가 다각형 안이거나 변이 지나는 칸(넉넉하게)
  const raster = (polys) => {
    const set = new Set();
    for (const P of polys) {
      const bb = bbox(P);
      for (let i = Math.floor(bb[0] / RES) - 1; i <= Math.ceil(bb[2] / RES); i++) for (let j = Math.floor(bb[1] / RES) - 1; j <= Math.ceil(bb[3] / RES); j++) {
        if (inPoly([(i + 0.5) * RES, (j + 0.5) * RES], P)) set.add(`${i},${j}`);
      }
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05));
        for (let t = 0; t <= n; t++) { const x = a[0] + ((b[0] - a[0]) * t) / n, y = a[1] + ((b[1] - a[1]) * t) / n; set.add(`${Math.floor(x / RES)},${Math.floor(y / RES)}`); }
      }
    }
    return [...set].map((k) => k.split(',').map(Number));
  };
  const full = raster(P0.polys.map((p) => p.pts).concat(P0.island ? [P0.island] : []));
  const low = raster(P0.low.map((p) => p.pts).concat(P0.island ? [P0.island] : []));
  const out = { L, full, low };
  LOCAL.set(key, out);
  return out;
}

export function placeAt(kind, m, ox, oy) {
  const { L } = localOf(kind, m);
  const P = place(L, { ox: r2(ox), oy: r2(oy), m });
  P.kind = kind;
  return P;
}

// #155 의 놓기 조건: 대지 안, 끝이 지하 1층 안(1 m 띄움), 땅 위 진입로가 동을 지나지 않음.
// 더한 것 하나: 램프 면이 지하 바닥에서 2.6 m 보다 낮은 조각(땅에서 0.7 m 넘게 내려간 곳)은 지하 1층 벽 안에 있어야 한다.
// #155 는 자리 셋을 손으로 정해 이 조건을 저절로 지켰고, 자유롭게 옮기면 램프가 지하 벽 밖 흙 속으로 나갈 수 있어서 넣었다.
export function validRamp(P) {
  const S = SITE;
  if (!P.low.every((pc) => pc.bb[0] >= B1[0] - 0.01 && pc.bb[1] >= B1[1] - 0.01 && pc.bb[2] <= B1[2] + 0.01 && pc.bb[3] <= B1[3] + 0.01)) return false;
  if (!P.all.every((p) => p[0] >= S[0] - 1e-6 && p[0] <= S[2] + 1e-6 && p[1] >= S[1] - 1e-6 && p[1] <= S[3] + 1e-6)) return false;
  if (!inRect(P.land, B1, 1)) return false;
  if (P.ox > 0 && rectsHit([0, P.yc - P.W / 2, P.ox, P.yc + P.W / 2], BLOCK)) return false;
  return true;
}

// 빠른 셈의 부딪힘(칸 누적합)
function prefix(cells, di, dj) {
  const occ = new Uint8Array(NX * NY);
  for (const [i, j] of cells) { const a = i + di, b = j + dj; if (a >= 0 && a < NX && b >= 0 && b < NY) occ[b * NX + a] = 1; }
  const S = new Int32Array((NX + 1) * (NY + 1));
  for (let j = 0; j < NY; j++) { let row = 0; for (let i = 0; i < NX; i++) { row += occ[j * NX + i]; S[(j + 1) * (NX + 1) + i + 1] = S[j * (NX + 1) + i + 1] + row; } }
  // 넉넉하게 칠한 칸(변이 지나는 칸까지)을 0.1 m 안으로 들여 물어 정확한 셈과 가깝게 한다
  return (q) => {
    const r = [q[0] + 0.1, q[1] + 0.1, q[2] - 0.1, q[3] - 0.1];
    const i0 = Math.max(0, Math.floor(r[0] / RES)), i1 = Math.min(NX, Math.ceil(r[2] / RES)), j0 = Math.max(0, Math.floor(r[1] / RES)), j1 = Math.min(NY, Math.ceil(r[3] / RES));
    if (i0 >= i1 || j0 >= j1) return false;
    return S[j1 * (NX + 1) + i1] - S[j0 * (NX + 1) + i1] - S[j1 * (NX + 1) + i0] + S[j0 * (NX + 1) + i0] > 0;
  };
}
export function fastHits(P) {
  const { full, low } = localOf(P.kind, P.m);
  const di = Math.round(P.ox / RES), dj = Math.round(P.oy / RES);
  return { full: prefix(full, di, dj), low: prefix(low, di, dj), eps: 0.3 }; // 잇는 띠는 램프 끝에 맞닿으므로 칸 하나만큼 더 들여 본다
}
// 정확한 부딪힘(다각형)
export function exactHits(P) {
  const obs = P.polys.map((p) => ({ pts: p.pts, bb: bbox(p.pts) }));
  if (P.island) obs.push({ pts: P.island, bb: bbox(P.island) });
  const body = P.low.concat(P.island ? [obs[obs.length - 1]] : []);
  return { full: (r) => obs.some((o) => polyHitsRect(o.pts, r, o.bb)), low: (r) => body.some((o) => polyHitsRect(o.pts, r, o.bb)), eps: 0.05 };
}

// ---------- 3. 램프 끝 → 차로 잇기, 순환 차로, 램프가 지우는 칸 ----------
export function rampSide(P, G, hit, conn) {
  const T = FR[G.F];
  const A = MOD.aisle;
  const b1 = G.b1;
  const Lp = T.p(P.land), dir = T.p(P.dir);
  const horiz = dir[1] === 0;
  if (horiz !== (conn !== 'perp')) return null; // 잇는 방법이 끝 방향과 맞지 않음
  const cross = [];
  for (const side of ['W', 'E']) {
    for (let k = 0; k <= 40; k++) {
      const x0 = side === 'W' ? b1[0] + 0.5 * k : b1[2] - A - 0.5 * k;
      const r = [x0, G.yLo, x0 + A, G.yHi];
      if (!hit.full(T.r(r))) { cross.push(r); break; }
    }
  }
  let connector = null, junction = 'straight';
  if (horiz) {
    const aligned = G.centers.some((c) => Math.abs(c - Lp[1]) < 0.3);
    if (aligned && conn !== 'straight') return null;
    if (!aligned && conn === 'straight') return null;
    const goE = dir[0] > 0;
    if (conn === 'side') {
      junction = 'turn2';
      const tgt = [...G.centers].sort((a, b) => Math.abs(a - Lp[1]) - Math.abs(b - Lp[1]))[0];
      const yA = Math.min(tgt, Lp[1] - A / 2), yB = Math.max(tgt, Lp[1] + A / 2);
      connector = goE ? [Lp[0], yA, Lp[0] + A, yB] : [Lp[0] - A, yA, Lp[0], yB];
    } else if (conn === 'ahead') {
      junction = 'turn';
      const tgt = cross.filter((r) => (goE ? r[0] >= Lp[0] - 1e-6 : r[2] <= Lp[0] + 1e-6)).sort((a, b) => (goE ? a[0] - b[0] : b[2] - a[2]))[0];
      const xEnd = tgt ? (goE ? tgt[0] + A : tgt[2] - A) : goE ? b1[2] : b1[0];
      connector = goE ? [Lp[0], Lp[1] - A / 2, xEnd, Lp[1] + A / 2] : [xEnd, Lp[1] - A / 2, Lp[0], Lp[1] + A / 2];
    }
  } else {
    junction = 'turn';
    const goN = dir[1] > 0;
    const tgt = G.centers.filter((c) => (goN ? c + A / 2 >= Lp[1] : c - A / 2 <= Lp[1])).sort((a, b) => (goN ? a - b : b - a))[0];
    if (tgt === undefined) return null; // 막힘
    const yEnd = goN ? tgt - A / 2 : tgt + A / 2;
    if (goN ? yEnd > Lp[1] : yEnd < Lp[1]) connector = goN ? [Lp[0] - A / 2, Lp[1], Lp[0] + A / 2, yEnd] : [Lp[0] - A / 2, yEnd, Lp[0] + A / 2, Lp[1]];
  }
  const e = hit.eps;
  if (connector && hit.low(T.r([connector[0] + e, connector[1] + e, connector[2] - e, connector[3] - e]))) return null; // 낮은 램프 밑을 지남
  const bands = [...cross, ...(connector ? [connector] : [])];
  const bandsW = bands.map(T.r);
  const kill = new Int32Array(G.NW);
  G.stalls.forEach((s, i) => {
    if (bands.some((bd) => rectsHit(bd, s.sh)) || hit.full(s.shW) || hit.full(s.frontW)) kill[i >> 5] |= 1 << (i & 31);
  });
  return { conn, junction, cross, connector, bandsW, kill };
}

// ---------- 4. 코어 ----------
// 형식은 4.8 × 6.0 하나. 방향 둘(세움: 동서 4.8, 눕힘: 동서 6.0), 동의 남면 또는 북면에 붙인다(현관이 그 면에 난다).
export function coreRect(x0, face, rot) {
  const w = rot ? CORE.d : CORE.w, d = rot ? CORE.w : CORE.d;
  return face === 'S' ? [r2(x0), BLOCK[1], r2(x0 + w), BLOCK[1] + d] : [r2(x0), BLOCK[3] - d, r2(x0 + w), BLOCK[3]];
}
export function coreCands(step = 0.6) {
  const out = [];
  for (const rot of [0, 1]) for (const face of ['S', 'N']) {
    const w = rot ? CORE.d : CORE.w;
    for (let x0 = BLOCK[0]; x0 <= BLOCK[2] - w + 1e-9; x0 += step) out.push({ x0: r2(x0), face, rot, r: coreRect(x0, face, rot) });
  }
  return out;
}
export const ORIG = CORES.map((r) => ({ x0: r[0], face: 'S', rot: 0, r }));
export function coreGridState(c, G) {
  const bad = G.ewW.some((b) => rectsHit(b, c.r, 0.01));
  const touch = G.ewW.some((b) => rectGap(b, c.r) <= TOUCH);
  const kill = new Int32Array(G.NW);
  G.stalls.forEach((s, i) => { if (rectsHit(c.r, s.shW) || rectsHit(c.r, s.frontW)) kill[i >> 5] |= 1 << (i & 31); });
  return { bad, touch, kill };
}
export const coreOkRamp = (c, hit) => !hit.full([c.r[0] - 0.3, c.r[1] - 0.3, c.r[2] + 0.3, c.r[3] + 0.3]);
export function coreOkSide(c, st, rs) {
  if (st.bad) return false;
  if (rs.bandsW.some((b) => rectsHit(b, c.r, 0.01))) return false;
  return st.touch || rs.bandsW.some((b) => rectGap(b, c.r) <= TOUCH);
}
// 위층 조건: 'upper' = 세대 폭 7.2 이상(시험 규칙), 'free' = #155 의 띄움(4.8)만
export function pairOk(c1, c2, mode) {
  if (c1.r[0] > c2.r[0]) [c1, c2] = [c2, c1];
  const L = c1.r[0] - BLOCK[0], M = c2.r[0] - c1.r[2], R = BLOCK[2] - c2.r[2];
  if (mode === 'upper') return L >= UNIT_MIN - 1e-6 && R >= UNIT_MIN - 1e-6 && M >= 2 * UNIT_MIN - 1e-6;
  return M >= 4.8 - 1e-6;
}
export function units(c1, c2) {
  if (c1.r[0] > c2.r[0]) [c1, c2] = [c2, c1];
  return [r2(c1.r[0] - BLOCK[0]), r2(c2.r[0] - c1.r[2]), r2(BLOCK[2] - c2.r[2])];
}
const center = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
export function coreMoved(c1, c2) {
  if (c1.r[0] > c2.r[0]) [c1, c2] = [c2, c1];
  return [c1, c2].map((c, i) => { const a = center(c.r), b = center(CORES[i]); return r2(Math.hypot(a[0] - b[0], a[1] - b[1])); });
}

const popU = (K, a, b, NW) => { let n = 0; for (let w = 0; w < NW; w++) n += pop32(K[w] | a[w] | (b ? b[w] : 0)); return n; };

// 한 (램프, 격자) 에서 가장 많은 코어 짝을 고른다. cands 는 [{c, st}] (격자 상태 포함), okR 은 램프와의 판정
export function bestPair(G, rs, cands, okR, mode, K = 10) {
  const NW = G.NW, base = popU(rs.kill, new Int32Array(NW), null, NW);
  const list = [];
  cands.forEach((x, i) => {
    if (!okR[i] || !coreOkSide(x.c, x.st, rs)) return;
    list.push({ i, c: x.c, st: x.st, m: popU(rs.kill, x.st.kill, null, NW) - base });
  });
  if (list.length < 2) return null;
  let best = null;
  const tryPairs = (A, Bs) => {
    for (const a of A) for (const b of Bs) {
      if (a === b || a.c.r[0] >= b.c.r[0]) continue;
      if (!pairOk(a.c, b.c, mode)) continue;
      const killed = popU(rs.kill, a.st.kill, b.st.kill, NW);
      const cars = G.stalls.length - killed;
      const mv = coreMoved(a.c, b.c);
      const mvs = mv[0] + mv[1];
      if (!best || cars > best.cars || (cars === best.cars && mvs < best.mvs)) best = { cars, c1: a.c, c2: b.c, mvs };
    }
  };
  if (mode === 'fixed') { tryPairs(list, list); return best; }
  // 왼쪽 코어(가운데가 동 가운데 x 30 보다 서쪽)와 오른쪽 코어로 나누어, 적게 지우는 것부터 3K 개씩 본다.
  // 위층 조건에서는 왼쪽 코어가 늘 서쪽 반, 오른쪽 코어가 동쪽 반에 있다(7.2 + 4.8 + 14.4 ≤ 30 − 6 + 4.8 이므로).
  const mid = (BLOCK[0] + BLOCK[2]) / 2;
  const cx = (x) => (x.c.r[0] + x.c.r[2]) / 2;
  const left = list.filter((x) => cx(x) < mid && (mode !== 'upper' || x.c.r[0] - BLOCK[0] >= UNIT_MIN - 1e-6)).sort((a, b) => a.m - b.m).slice(0, K * 3);
  const right = list.filter((x) => cx(x) >= mid && (mode !== 'upper' || BLOCK[2] - x.c.r[2] >= UNIT_MIN - 1e-6)).sort((a, b) => a.m - b.m).slice(0, K * 3);
  tryPairs(left, right);
  return best;
}

// ---------- 5. 한 안을 정확히 펴기(최종 대수, 그림) ----------
export function exact(s) {
  const P = placeAt(s.kind, s.m, s.ox, s.oy);
  const G = grid(s.F, s.a, s.gx);
  const hit = exactHits(P);
  const rs = rampSide(P, G, hit, s.conn);
  if (!rs) return { ok: false, why: '잇기 실패' };
  const cs = [s.c1, s.c2].map((c) => ({ c, st: coreGridState(c, G) }));
  const coreOk = cs.map((x) => coreOkRamp(x.c, hit) && coreOkSide(x.c, x.st, rs));
  const pair = pairOk(s.c1, s.c2, s.mode ?? 'upper');
  const K = new Int32Array(G.NW);
  for (let w = 0; w < G.NW; w++) K[w] = rs.kill[w] | cs[0].st.kill[w] | cs[1].st.kill[w];
  const stalls = G.stalls.filter((_, i) => !(K[i >> 5] & (1 << (i & 31)))).map((x) => x.w);
  const T = FR[G.F];
  return { ok: coreOk.every(Boolean) && pair, coreOk, pair, P, G, rs, stalls, cars: stalls.length, bandsW: [...G.ewW, ...rs.bandsW], connW: rs.connector ? T.r(rs.connector) : null, colX: G.colX };
}

// 기둥 자리(칸 줄의 기둥 사이 0.6 에 선다): 칸이 남은 줄의 기둥만 그린다
export function columnsOf(E) {
  const T = FR[E.G.F];
  const pts = new Set();
  const kept = new Set(E.stalls.map((r) => r.join(',')));
  for (const s of E.G.stalls) {
    if (!kept.has(s.w.join(','))) continue;
    for (const x of E.G.colX) if (Math.abs(s.f[0] - (x + 0.3)) < 0.05 || Math.abs(s.f[2] - (x - 0.3)) < 0.05) for (const y of [s.f[1], s.f[3]]) pts.add(T.p([x, r2(y)]).join(','));
  }
  return [...pts].map((k) => k.split(',').map(Number));
}

// ---------- 6. 찾기 ----------
export const CONNS = ['straight', 'ahead', 'side', 'perp'];
export function evalRampGrid(P, hit, G, cands, okR, mode) {
  let best = null;
  for (const conn of CONNS) {
    const rs = rampSide(P, G, hit, conn);
    if (!rs) continue;
    const bp = bestPair(G, rs, cands, okR, mode);
    if (bp && (!best || bp.cars > best.cars || (bp.cars === best.cars && bp.mvs < best.mvs))) best = { ...bp, conn, junction: rs.junction };
  }
  return best;
}

// 격자마다 코어 후보의 상태를 미리 센다
export function gridSet(Fs, aList, gList, cands) {
  const out = [];
  for (const F of Fs) for (const a of aList) for (const gx of gList) {
    const G = grid(F, a, gx);
    if (!G.centers.length) continue;
    out.push({ G, cs: cands.map((c) => ({ c, st: coreGridState(c, G) })) });
  }
  return out;
}

// 꼴(램프 꼴·자리·차로 방향·끝 이음·코어 짝)마다 앞선 것 perSig 개를 남긴다
export function search({ kinds = KINDS, mirrors = [1, -1], oxs, oys, grids, cands, mode = 'upper', keep = 4000, perSig = 12, onRamp }) {
  const top = [];
  const bySig = new Map();
  let nR = 0, nV = 0, nE = 0;
  for (const kind of kinds) for (const m of mirrors) for (const ox of oxs) for (const oy of oys) {
    nR++;
    const P = placeAt(kind, m, ox, oy);
    if (!validRamp(P)) continue;
    nV++;
    const zone = zoneOf(P);
    const hit = fastHits(P);
    const okR = cands.map((c) => coreOkRamp(c, hit));
    for (const { G, cs } of grids) {
      nE++;
      const r = evalRampGrid(P, hit, G, cs, okR, mode);
      if (!r) continue;
      const s = { kind, m, ox: r2(ox), oy: r2(oy), F: G.F, a: G.a, gx: G.gx, conn: r.conn, junction: r.junction, cars: r.cars, c1: r.c1, c2: r.c2, mvs: r2(r.mvs), mode, zone };
      top.push(s);
      const key = [kind, zone, G.F, r.junction, coreClass(s)].join('|');
      if (!bySig.has(key)) bySig.set(key, []);
      const l = bySig.get(key);
      if (l.length < perSig || cmp(s, l[l.length - 1]) < 0) { l.push(s); l.sort(cmp); if (l.length > perSig) l.length = perSig; }
    }
    if (top.length > keep * 3) { top.sort(cmp); top.length = keep; }
    if (onRamp) onRamp(nR);
  }
  top.sort(cmp);
  if (top.length > keep) top.length = keep;
  return { top, bySig, nR, nV, nE };
}
export const cmp = (a, b) => b.cars - a.cars || a.mvs - b.mvs;

// ---------- 7. 꼴 나누기(서로 다른 안 고르기) ----------
export function zoneOf(P) {
  const area = P.polys.reduce((s, p) => s + areaPoly(p.pts), 0);
  const cov = P.polys.reduce((s, p) => s + clipArea(p.pts, BLOCK), 0);
  if (cov / area >= 0.3) return '동 아래';
  const bb = bbox(P.low.flatMap((pc) => pc.pts)); // 땅 밑으로 내려간 몸통이 지하 벽에 붙었나
  if (bb[0] <= B1[0] + 0.6 || bb[1] <= B1[1] + 0.6 || bb[2] >= B1[2] - 0.6 || bb[3] >= B1[3] - 0.6) return '가장자리';
  return '마당';
}
export const coreClass = (s) => { const [a, b] = [s.c1, s.c2].sort((p, q) => p.r[0] - q.r[0]); return `${a.face}${a.rot ? '눕' : ''}·${b.face}${b.rot ? '눕' : ''}`; };
export function signature(s) {
  const P = placeAt(s.kind, s.m, s.ox, s.oy);
  return { kind: s.kind, zone: zoneOf(P), F: s.F, junction: s.junction, core: coreClass(s) };
}
export function distinctSix(list, n = 6, need = 2) {
  const out = [];
  for (const s of list) {
    const g = s.sig;
    if (out.every((o) => ['kind', 'zone', 'F', 'junction', 'core'].filter((k) => o.sig[k] !== g[k]).length >= need)) out.push(s);
    if (out.length === n) break;
  }
  return out;
}

// ---------- 8. 땅 위: 차 길·사람 길·1층 ----------
const dSeg = (p, a, b) => {
  const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
};
const plen = (pl) => pl.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pl[i][0], p[1] - pl[i][1]), 0);
export const NORTH_PATH_Y = BLOCK[3] + 2; // 북쪽 현관이면 동 북면 2 m 앞 길
export function pedPath(c) {
  const x = r2((c.r[0] + c.r[2]) / 2);
  if (c.face === 'S') return [PED.gate, [x, PED.y], [x, BLOCK[1]]];
  return [PED.gate, [3, PED.y], [3, NORTH_PATH_Y], [x, NORTH_PATH_Y], [x, BLOCK[3]]]; // 동 서쪽 끝(x 3)으로 돌아 북쪽으로
}
export function ground(P, c1, c2) {
  const area = P.polys.reduce((s, p) => s + areaPoly(p.pts), 0);
  const covered = P.polys.reduce((s, p) => s + clipArea(p.pts, BLOCK), 0);
  const car = [[0, P.yc], [P.ox, P.yc], ...P.center.filter((p) => !inRect(p, BLOCK))];
  const peds = [c1, c2].map(pedPath);
  let near = 0;
  const seen = new Set();
  for (const pl of peds) for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], b = pl[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / 0.25));
    for (let s = 0; s < k; s++) {
      const p = [a[0] + ((b[0] - a[0]) * s) / k, a[1] + ((b[1] - a[1]) * s) / k];
      const key = `${r1(p[0])},${r1(p[1])}`;
      if (seen.has(key)) continue; seen.add(key);
      let d = Infinity;
      for (let j = 1; j < car.length; j++) d = Math.min(d, dSeg(p, car[j - 1], car[j]));
      if (d <= NEAR) near += L / k;
    }
  }
  // 사람 길이 열린 램프 구멍이나 땅 위 진입로를 지나면 '건넘'
  const openPolys = P.polys.filter((p) => !p.pts.every((q) => inRect(q, BLOCK, -0.01)));
  const appr = P.ox > 0 ? [0, P.yc - P.W / 2, P.ox, P.yc + P.W / 2] : null;
  let cross = 0;
  for (const pl of peds) {
    let hit = false;
    for (let i = 1; i < pl.length && !hit; i++) {
      const a = pl[i - 1], b = pl[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0.3; s <= L && !hit; s += 0.25) {
        const p = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
        if ((!inRect(p, BLOCK, -0.01) && openPolys.some((op) => inPoly(p, op.pts))) || (appr && inRect(p, appr))) hit = true;
      }
    }
    if (hit) cross++;
  }
  return { area: r1(area), covered: r1(covered), open: r1(area - covered), approach: r1(Math.max(0, P.ox)), near: r1(near), cross, car, peds, pedLen: peds.map((p) => r1(plen(p))), carLen: r1(Math.max(0, P.ox) + plen(P.center)) };
}

// ---------- 9. 램프 끝 회전 검사(#155 의 자전거 모형을 들어오는 차로 너비마다) ----------
const JCACHE = new Map();
export function junctionCheck(vn, lane) {
  const key = `${vn}${lane}`;
  if (JCACHE.has(key)) return JCACHE.get(key);
  const old = B.JUNCTION.lane;
  B.JUNCTION.lane = lane;
  const r = B.bestJunction(VEH[vn], 'R');
  B.JUNCTION.lane = old;
  JCACHE.set(key, r);
  return r;
}

export { B };
