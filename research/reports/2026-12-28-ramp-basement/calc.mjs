// #155 램프와 지하를 함께 놓기 v0: 계산.
// 같은 대지·같은 동(#143 시험 대지)에 램프 꼴 넷 × 자리 셋을 놓고, 안마다 지하 1층(차로·기둥 줄·칸·코어)을 같이 편다.
// 거꾸로 시험: 동·코어·코어 기준 차로를 고정하고 램프가 놓일 수 있는 칸을 칠한다.
// 엔진 코드가 아니다(0단계). 동사·칸 이름은 시험 표기이고 스키마가 아니다. 길이 m, 면적 ㎡.
// 법령 값의 근거와 등급은 data.json 주장표(앞 보고서 주장 ID 인용)에 있다.
import { makeForm, footprint, at, VEH, EST, minFrontAxleR } from './ramp.mjs';

export const r2 = (v) => Math.round(v * 100) / 100;
export const r1 = (v) => Math.round(v * 10) / 10;

// ---------- 0. 고정 조건 (#143 시험 대지) ----------
export const SITE = [0, 0, 60, 50]; // 서쪽 도로
export const BLOCK = [6, 29, 54, 41]; // 동 M1 48 × 12, 판상 계단실형
export const B1 = [2, 2, 58, 45]; // 지하 1층 윤곽
export const CORES = [[15.6, 29, 20.4, 35], [39.6, 29, 44.4, 35]];
export const WALLS = Array.from({ length: 11 }, (_, k) => r2(BLOCK[0] + 4.8 * k)); // 위층 벽 줄(벽식 4.8)
export const MOD = { stall: 2.5, depth: 5.0, aisle: 6.0, col: 0.6, span: 8.1, module: 16.0 }; // #121 구획·차로, #143 8.1 격자
export const PED = { gate: [0, 27], y: 27 }; // 사람 문과 동 앞 길(동 남면에서 2 m)
export const NEAR = 4.5; // #143: 차 길 가운데선에서 4.5 m 안이면 '나란히 걷는다'
export const H0 = 3.3; // 흙 0, 전이 없음: 차로 2.7 + 천장 0.6(#143 depthOf)
export const H_TRANSFER = 4.05;
export const PASS_UNDER = 2.6; // 차로 맑은 높이 2.3(#142 C6) + 램프 판 0.3(어림) // 전이 판 1.35 + 2.7 (#143 C30)
export const KINDS = ['직선', 'L형', '호형', '원형'];
export const POS = ['가장자리', '마당', '동 아래'];
export const CODE = { 직선: '직', L형: 'L', 호형: '호', 원형: '원' };
export const PCODE = { 가장자리: '가', 마당: '마', '동 아래': '동' };

// ---------- 기하 도우미 ----------
const areaPoly = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const rectArea = (r) => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
export const inRect = (p, r, e = 0) => p[0] > r[0] + e && p[0] < r[2] - e && p[1] > r[1] + e && p[1] < r[3] - e;
const inPoly = (p, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const rectsHit = (a, b, e = 0) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
const segRect = (a, b, r) => { // Liang–Barsky
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - r[0]], [dx, r[2] - a[0]], [-dy, a[1] - r[1]], [dy, r[3] - a[1]]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-9;
};
const bbox = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
// 다각형(볼록 아니어도 됨)과 사각형이 겹치나
export function polyHitsRect(P, r, bb = bbox(P)) {
  if (!rectsHit(bb, r)) return false;
  if (P.some((p) => inRect(p, r))) return true;
  const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
  if ([[cx, cy], [r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].some((q) => inPoly(q, P))) return true;
  for (let i = 0; i < P.length; i++) if (segRect(P[i], P[(i + 1) % P.length], r)) return true;
  return false;
}
// 사각형으로 다각형을 자른 넓이(Sutherland–Hodgman)
export function clipArea(P, r) {
  let out = P;
  const edges = [[(p) => p[0] >= r[0], (a, b) => [r[0], a[1] + ((b[1] - a[1]) * (r[0] - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= r[2], (a, b) => [r[2], a[1] + ((b[1] - a[1]) * (r[2] - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= r[1], (a, b) => [a[0] + ((b[0] - a[0]) * (r[1] - a[1])) / (b[1] - a[1]), r[1]]],
    [(p) => p[1] <= r[3], (a, b) => [a[0] + ((b[0] - a[0]) * (r[3] - a[1])) / (b[1] - a[1]), r[3]]]];
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b));
    }
    if (!out.length) return 0;
  }
  return areaPoly(out);
}
const rectDist = (a, b) => Math.hypot(Math.max(0, b[0] - a[2], a[0] - b[2]), Math.max(0, b[1] - a[3], a[1] - b[3]));
const dSeg = (p, a, b) => {
  const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
};

// ---------- 1. 램프 놓기 ----------
// 지역 좌표: 시작점 (0,0), 동쪽(+x)으로 출발, 차로는 오른쪽(−y), 곡선은 왼쪽(북쪽)으로 돈다.
// 세계 좌표: p → [ox + x, oy + m·y]. m = −1 이면 거울(곡선이 남쪽으로 돈다).
export function local(kind, H) {
  const f = makeForm(kind, H);
  const fp = footprint(f, [0, 0], 0);
  const Wk = fp.Wk;
  const polys = fp.polys.filter((p) => !p.dup).map((p) => ({ pts: p.pts, role: p.role }));
  // 원형: 가운데 섬(안쪽 벽 안)도 지하에서는 쓸 수 없다
  let island = null;
  const arc = Wk.segs.find((s) => s.t === 'A');
  if (kind === '원형') {
    const R = f.r0 - EST.wall;
    island = Array.from({ length: 36 }, (_, i) => [arc.c[0] + R * Math.cos((i * Math.PI) / 18), arc.c[1] + R * Math.sin((i * Math.PI) / 18)]);
  }
  const land = at(Wk, Wk.total, f.W / 2).p; // 지하 1층에 닿는 차로 가운데
  const down = []; // 내려가는 차로(오른쪽 반) 가운데 선
  for (let s = 0; s <= Wk.total + 1e-9; s += 0.5) down.push(at(Wk, s, (3 * f.W) / 4).p);
  const center = [];
  for (let s = 0; s <= Wk.total + 1e-9; s += 0.5) center.push(at(Wk, s, f.W / 2).p);
  // 0.5 m 조각과 그 조각의 가장 낮은 램프 면 높이(지하 1층 바닥 기준). 차가 밑으로 지나갈 수 있는지 볼 때 쓴다.
  const pieces = [];
  let z = H;
  for (const sg of Wk.segs) {
    const k = sg.t === 'A' ? (f.r0 + f.W / 4) / f.r0 : 1; // 기준선 길이 → 다스리는 선 길이
    const n = Math.max(1, Math.ceil(sg.len / 0.5));
    for (let i = 0; i < n; i++) {
      const a = sg.s0 + (sg.len * i) / n, b = sg.s0 + (sg.len * (i + 1)) / n;
      z -= sg.g * k * (b - a);
      const pts = [];
      for (let t = 0; t <= 4; t++) pts.push(at(Wk, a + ((b - a) * t) / 4, -EST.wall).p);
      for (let t = 4; t >= 0; t--) pts.push(at(Wk, a + ((b - a) * t) / 4, f.W + EST.wall).p);
      pieces.push({ pts, z: Math.round(z * 100) / 100 });
    }
  }
  return { f, Wk, polys, island, land, thEnd: Wk.thEnd, down, center, area: fp.area, len: Wk.total, pieces };
}

const tf = (o) => (p) => [o.ox + p[0], o.oy + o.m * p[1]];
export function place(L, o) {
  const T = tf(o);
  const polys = L.polys.map((p) => ({ pts: p.pts.map(T), role: p.role }));
  const island = L.island ? L.island.map(T) : null;
  const th = o.m * L.thEnd;
  const dir = [Math.round(Math.cos(th)), Math.round(Math.sin(th))]; // 끝 방향(격자와 나란함)
  const land = T(L.land);
  const yc = o.oy - (o.m * L.f.W) / 2; // 출발 차로 가운데
  const all = polys.flatMap((p) => p.pts);
  const low = L.pieces.filter((pc) => pc.z < PASS_UNDER).map((pc) => { const pts = pc.pts.map(T); return { pts, bb: bbox(pts) }; });
  return { ...o, polys, island, land, dir, yc, bb: bbox(all), all, down: L.down.map(T), center: L.center.map(T), W: L.f.W, low };
}

function validPlace(P, pos) {
  const S = SITE;
  if (!P.all.every((p) => p[0] >= S[0] - 1e-6 && p[0] <= S[2] + 1e-6 && p[1] >= S[1] - 1e-6 && p[1] <= S[3] + 1e-6)) return false;
  if (!inRect(P.land, B1, 1)) return false;
  if (pos !== '동 아래') { const blk = [BLOCK[0] - 1, BLOCK[1] - 1, BLOCK[2] + 1, BLOCK[3] + 1]; if (P.polys.some((p) => polyHitsRect(p.pts, blk))) return false; }
  return true;
}

export function placeRamp(kind, pos, H = H0) {
  const L = local(kind, H);
  const W = L.f.W;
  if (pos === '가장자리') {
    const oy = B1[1] + EST.wall + W;
    for (let ox = 0; ox <= 40; ox += 0.1) { const P = place(L, { ox: r2(ox), oy, m: 1 }); if (validPlace(P, pos)) return { L, P }; }
  } else if (pos === '동 아래') {
    const m = -1, oy = (BLOCK[1] + BLOCK[3]) / 2 - W / 2; // 차로 띠를 동 가운데(35)에
    for (let ox = 0; ox <= 40; ox += 0.1) { const P = place(L, { ox: r2(ox), oy, m }); if (validPlace(P, pos)) return { L, P }; }
  } else { // 마당: 바닥 상자 가운데를 남쪽 마당 가운데에 두고, 안 되면 가까운 데로 민다
    const P0 = place(L, { ox: 0, oy: 0, m: 1 });
    const tx = (B1[0] + B1[2]) / 2, ty = (B1[1] + BLOCK[1]) / 2;
    const ox0 = tx - (P0.bb[0] + P0.bb[2]) / 2, oy0 = ty - (P0.bb[1] + P0.bb[3]) / 2;
    let best = null;
    for (let dx = -20; dx <= 20; dx += 0.5) for (let dy = -12; dy <= 12; dy += 0.5) {
      const d = Math.hypot(dx, dy);
      if (best && d >= best.d) continue;
      const P = place(L, { ox: r2(ox0 + dx), oy: r2(oy0 + dy), m: 1 });
      if (validPlace(P, pos)) best = { d, P };
    }
    if (best) return { L, P: best.P };
  }
  return { L, P: null };
}

// ---------- 2. 지하 1층 펴기 ----------
// anchor: 'ramp' = 동서 차로를 램프 끝에 맞춤, 'core' = 동서 차로를 코어 남면(y 29)에 맞춤.
// gx: 기둥 줄 원점(8.1 간격). 칸은 직각 양쪽(2.5 × 5.0), 기둥 사이 3칸.
function obstaclesOf(P) {
  const obs = P.polys.map((p) => ({ pts: p.pts, bb: bbox(p.pts) }));
  if (P.island) obs.push({ pts: P.island, bb: bbox(P.island) });
  return obs;
}
const hitObs = (obs, r) => obs.some((o) => polyHitsRect(o.pts, r, o.bb));

export function aisleCenters(anchorY) {
  const out = [];
  for (let k = -6; k <= 6; k++) { const c = anchorY + MOD.module * k; if (c - 3 >= B1[1] - 1e-6 && c + 3 <= B1[3] + 1e-6) out.push(r2(c)); }
  return out;
}

export function layout(P, anchor, gx, conn = 'ahead') {
  const obs = obstaclesOf(P);
  const A = MOD.aisle;
  const horiz = P.dir[1] === 0; // 램프 끝이 동서로 닿나
  let centers;
  let connector = null, junction = 'straight';
  if (anchor === 'ramp') {
    centers = horiz ? aisleCenters(P.land[1]) : aisleCenters(P.land[1] + P.dir[1] * (A / 2));
    if (!horiz) junction = 'turn';
  } else centers = aisleCenters(BLOCK[1] - A / 2);
  const ew = centers.map((c) => [B1[0], c - A / 2, B1[2], c + A / 2]);
  const yLo = Math.min(...centers) - A / 2, yHi = Math.max(...centers) + A / 2;
  // 남북 순환 차로: 동·서 끝. 램프와 겹치면 안쪽으로 민다
  const cross = [];
  for (const side of ['W', 'E']) {
    for (let k = 0; k <= 40; k++) {
      const x0 = side === 'W' ? B1[0] + 0.5 * k : B1[2] - A - 0.5 * k;
      const r = [x0, yLo, x0 + A, yHi];
      if (!hitObs(obs, r)) { cross.push(r); break; }
    }
  }
  // 램프 끝 → 차로 잇기
  const Lp = P.land;
  if (horiz) {
    const aligned = centers.some((c) => Math.abs(c - Lp[1]) < 0.3);
    if (!aligned && conn === 'side') {
      // 끝에서 바로 옆으로 꺾어 가장 가까운 동서 차로로 내려간다(두 번 돈다)
      junction = 'turn2';
      const goE = P.dir[0] > 0;
      const tgt = [...centers].sort((a, b) => Math.abs(a - Lp[1]) - Math.abs(b - Lp[1]))[0];
      const yA = Math.min(tgt, Lp[1] - A / 2), yB = Math.max(tgt, Lp[1] + A / 2);
      connector = goE ? [Lp[0], yA, Lp[0] + A, yB] : [Lp[0] - A, yA, Lp[0], yB];
    } else if (!aligned) {
      junction = 'turn';
      const goE = P.dir[0] > 0;
      const tgt = cross.filter((r) => (goE ? r[0] >= Lp[0] - 1e-6 : r[2] <= Lp[0] + 1e-6)).sort((a, b) => (goE ? a[0] - b[0] : b[2] - a[2]))[0];
      const xEnd = tgt ? (goE ? tgt[0] + A : tgt[2] - A) : goE ? B1[2] : B1[0];
      connector = goE ? [Lp[0], Lp[1] - A / 2, xEnd, Lp[1] + A / 2] : [xEnd, Lp[1] - A / 2, Lp[0], Lp[1] + A / 2];
    }
  } else if (anchor === 'core') {
    junction = 'turn';
    const goN = P.dir[1] > 0;
    const tgt = centers.filter((c) => (goN ? c + A / 2 >= Lp[1] : c - A / 2 <= Lp[1])).sort((a, b) => (goN ? a - b : b - a))[0];
    if (tgt !== undefined) {
      const yEnd = goN ? tgt - A / 2 : tgt + A / 2; // 차로의 가까운 변까지
      if (goN ? yEnd > Lp[1] : yEnd < Lp[1]) connector = goN ? [Lp[0] - A / 2, Lp[1], Lp[0] + A / 2, yEnd] : [Lp[0] - A / 2, yEnd, Lp[0] + A / 2, Lp[1]];
    } else junction = 'dead';
  }
  const bands = [...ew, ...cross, ...(connector ? [connector] : [])];
  // 잇는 띠가 램프 몸통 밑을 지나면, 램프 면이 지하 바닥에서 PASS_UNDER 이상 높은 곳만 된다(원형은 제 밑을 지난다)
  const body = P.low.concat(P.island ? [obs[obs.length - 1]] : []);
  const connHit = connector ? hitObs(body, [connector[0] + 0.05, connector[1] + 0.05, connector[2] - 0.05, connector[3] - 0.05]) : false;
  // 코어: 램프·차로와 겹치면 벽 줄 간격(4.8)의 배수로 동 안에서 민다
  const cores = [];
  const coreInfo = [];
  CORES.forEach((c0, i) => {
    const bad = (c) => hitObs(obs, [c[0] - 0.3, c[1] - 0.3, c[2] + 0.3, c[3] + 0.3]) || bands.some((b) => rectsHit(b, c, 0.01)) || cores.some((o) => rectsHit(o, [c[0] - 4.8, c[1], c[2] + 4.8, c[3]]));
    if (!bad(c0)) { cores.push(c0); coreInfo.push({ moved: 0, ok: true }); return; }
    let got = null;
    for (let k = 1; k <= 9 && !got; k++) for (const sgn of [1, -1]) {
      const dx = sgn * 4.8 * k, c = [c0[0] + dx, c0[1], c0[2] + dx, c0[3]];
      if (c[0] < BLOCK[0] || c[2] > BLOCK[2]) continue;
      if (!bad(c)) { got = { c, dx }; break; }
    }
    if (got) { cores.push(got.c); coreInfo.push({ moved: r2(Math.abs(got.dx)), ok: true }); } else { cores.push(c0); coreInfo.push({ moved: 0, ok: false }); }
  });
  // 칸
  const stalls = [];
  const strips = [];
  for (const c of centers) for (const sgn of [-1, 1]) {
    const y0 = sgn < 0 ? c - A / 2 - MOD.depth : c + A / 2, y1 = y0 + MOD.depth;
    if (y0 < B1[1] - 1e-6 || y1 > B1[3] + 1e-6) continue;
    if (ew.some((b) => rectsHit(b, [B1[0], y0, B1[2], y1], 0.01))) continue;
    strips.push({ c, y0, y1 });
  }
  const colX = [];
  for (let x = gx; x <= B1[2] + 1e-6; x += MOD.span) if (x >= B1[0] - 1e-6) colX.push(r2(x));
  const bays = [];
  for (let x = gx - MOD.span; x <= B1[2]; x += MOD.span) bays.push(x + MOD.col / 2);
  for (const st of strips) for (const b of bays) for (let k = 0; k < 3; k++) {
    const x0 = b + k * MOD.stall, r = [x0, st.y0, x0 + MOD.stall, st.y1];
    if (r[0] < B1[0] - 1e-6 || r[2] > B1[2] + 1e-6) continue;
    const sh = [r[0] + 0.02, r[1] + 0.02, r[2] - 0.02, r[3] - 0.02];
    if (bands.some((bd) => rectsHit(bd, sh))) continue;
    if (cores.some((cr) => rectsHit(cr, sh))) continue;
    if (hitObs(obs, sh)) continue;
    // 칸 앞 차로 조각이 램프·코어에 막히지 않아야 한다
    const front = [r[0] + 0.05, st.c - A / 2 + 0.05, r[2] - 0.05, st.c + A / 2 - 0.05];
    if (hitObs(obs, front) || cores.some((cr) => rectsHit(cr, front))) continue;
    stalls.push(r);
  }
  // 기둥 줄 ↔ 위층 벽 줄
  const off = WALLS.map((w) => Math.min(...colX.map((x) => Math.abs(x - w))));
  const on = off.filter((d) => d <= 0.45).length;
  // 코어 문 → 차로(가장 가까운 차로 띠까지)
  const coreGap = cores.map((cr) => r2(Math.min(...bands.map((b) => rectDist(cr, b)))));
  // 가장 먼 칸에서 코어까지(직각 거리)
  const walk = stalls.length ? r1(Math.max(...stalls.map((s) => {
    const p = [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2];
    return Math.min(...cores.map((cr) => Math.max(0, cr[0] - p[0], p[0] - cr[2]) + Math.max(0, cr[1] - p[1], p[1] - cr[3])));
  }))) : 0;
  const underBlock = stalls.filter((s) => inRect([(s[0] + s[2]) / 2, (s[1] + s[3]) / 2], BLOCK)).length;
  const coreConflict = coreInfo.some((c) => !c.ok) || connHit;
  return { anchor, gx: r2(gx), centers, ew, cross, connector, junction, cores, coreInfo, coreGap, stalls, cars: stalls.length, colX, on, walk, underBlock, coreConflict, strips: strips.length };
}

// 기둥 원점을 0.1 m 씩 밀어 보며 대수가 가장 많은 것(같으면 벽 줄 맞춤이 많은 것)과 맞춤이 가장 많은 것을 함께 낸다
export function bestLayout(P) {
  const all = [];
  for (const anchor of ['ramp', 'core']) for (const conn of ['ahead', 'side']) {
    if (conn === 'side' && P.dir[1] !== 0) continue;
    for (let g = 0; g < MOD.span - 1e-9; g += 0.1) all.push({ ...layout(P, anchor, r2(B1[0] + g), conn), conn });
  }
  const score = (l) => [l.coreConflict ? 0 : 1, l.cars, -(l.coreInfo.reduce((s, c) => s + c.moved, 0)), l.on];
  const cmp = (a, b) => { const A = score(a), B = score(b); for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return B[i] - A[i]; return 0; };
  all.sort(cmp);
  const best = all[0];
  const byAnchor = Object.fromEntries(['ramp', 'core'].map((a) => [a, all.filter((l) => l.anchor === a)[0]]));
  const align = all.filter((l) => l.anchor === best.anchor).sort((a, b) => b.on - a.on || b.cars - a.cars)[0];
  return { best, byAnchor, align };
}

// ---------- 3. 땅 위 값 ----------
export function groundKpi(P, cores) {
  const covered = P.polys.reduce((s, p) => s + clipArea(p.pts, BLOCK), 0);
  const area = P.polys.reduce((s, p) => s + areaPoly(p.pts), 0);
  const open = area - covered;
  const approach = Math.max(0, P.ox); // 도로 경계(x 0)에서 램프 머리까지 땅 위를 달리는 길이
  const blockA = rectArea(BLOCK);
  const free = rectArea(SITE) - blockA - open - approach * P.W;
  // 차 길: 땅 위 진입로 + 덮이지 않은 램프 가운데 선
  const car = [[0, P.yc], [P.ox, P.yc], ...P.center.filter((p) => !inRect(p, BLOCK))];
  // 사람 길: 사람 문 → 동 앞 길(y 27) → 현관(코어 남면 가운데)
  const doors = cores.map((c) => [r2((c[0] + c[2]) / 2), BLOCK[1]]);
  const ped = doors.map((d) => [PED.gate, [d[0], PED.y], d]);
  let near = 0;
  const seen = new Set();
  for (const pl of ped) for (let i = 1; i < pl.length; i++) {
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
  // 사람 길이 열린 램프 구멍을 지나면 '막힘'(다리나 돌아가는 길이 든다)
  const openPolys = P.polys.filter((p) => !p.pts.every((q) => inRect(q, BLOCK, -0.01)));
  let blocked = 0;
  for (const pl of ped) {
    let hit = false;
    for (let i = 1; i < pl.length && !hit; i++) {
      const a = pl[i - 1], b = pl[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s <= L && !hit; s += 0.25) {
        const p = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
        if (!inRect(p, BLOCK, -0.01) && openPolys.some((op) => inPoly(p, op.pts))) hit = true;
      }
    }
    if (hit) blocked++;
  }
  // 위층 벽 줄 가운데 덮인 램프를 가로지르는 줄(램프 위에서 받아야 하는 벽)
  const coveredRamp = P.polys.map((p) => bbox(p.pts)).filter((bb) => rectsHit(bb, BLOCK));
  const wallsOverRamp = WALLS.filter((w) => P.polys.some((p) => polyHitsRect(p.pts, [w - 0.05, BLOCK[1], w + 0.05, BLOCK[3]]))).length;
  const gateGap = r2(Math.max(0, Math.abs(P.yc - PED.gate[1]) - P.W / 2 - 1.5));
  return { area: r1(area), open: r1(open), covered: r1(covered), approach: r1(approach), free: Math.round(free), near: r1(near), blocked, wallsOverRamp, gateGap, car, ped, coveredRamp: coveredRamp.length };
}

// ---------- 4. 램프 끝 회전 궤적 ----------
// 들어오는 차로(오른쪽 반, 너비 3.0)에서 90° 돌아 6.0 차로로 드는 자리. 국소 좌표: 들어오는 차로 x∈[−3,3](북쪽으로 달림),
// 내려가는 차는 오른쪽 반 x∈[0,3]. 차로는 y∈[0,6] 동서. 칸·벽은 그 밖. 앞축 가운데가 직선–원호–직선 길잡이를 따라간다.
export const JUNCTION = { lane: 3.0, aisle: MOD.aisle };
const corridor = () => [[0, -40, JUNCTION.lane, JUNCTION.aisle], [-40, 0, 40, JUNCTION.aisle]];
const sdRect = (p, r) => {
  const dx = Math.min(p[0] - r[0], r[2] - p[0]), dy = Math.min(p[1] - r[1], r[3] - p[1]);
  if (dx >= 0 && dy >= 0) return Math.min(dx, dy);
  return -Math.hypot(Math.max(0, -dx), Math.max(0, -dy));
};
const sdUnion = (p, rs) => Math.max(...rs.map((r) => sdRect(p, r)));

function guidePath(side, gIn, gOut, R, ds) {
  // 들어오는 선 x = gIn (북쪽), 나가는 선 y = gOut (R: 동쪽, L: 서쪽), 반지름 R 의 원호로 잇는다
  const sx = side === 'R' ? 1 : -1;
  const pts = [];
  const yT = gOut - R; // 원호 시작
  for (let y = yT - 14; y < yT; y += ds) pts.push([gIn, y]);
  const c = [gIn + sx * R, yT];
  const n = Math.ceil(((Math.PI / 2) * R) / ds);
  for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); pts.push([c[0] - sx * R * Math.cos(a), c[1] + R * Math.sin(a)]); }
  for (let x = ds; x <= 14; x += ds) pts.push([gIn + sx * (R + x), gOut]);
  return pts;
}

export function junctionSweep(v, side, gIn, gOut, R, o = {}) {
  const ds = o.ds ?? 0.1;
  const rs = corridor(side);
  const path = guidePath(side, gIn, gOut, R, ds);
  const step = o.bodyStep ?? 0.25;
  const corners = [[-v.ro, v.w / 2], [v.wb + v.fo, v.w / 2], [v.wb + v.fo, -v.w / 2], [-v.ro, -v.w / 2]];
  const body = [];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % 4]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let k = 0; k < n; k++) body.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  let Rr = [path[0][0], path[0][1] - v.wb];
  let min = Infinity, worst = null;
  const poses = [], trace = { a: [], b: [] };
  path.forEach((F, i) => {
    const dir = [F[0] - Rr[0], F[1] - Rr[1]];
    const L = Math.hypot(dir[0], dir[1]);
    Rr = [F[0] - (dir[0] / L) * v.wb, F[1] - (dir[1] / L) * v.wb];
    const th = Math.atan2(F[1] - Rr[1], F[0] - Rr[0]);
    const loc = ([x, y]) => [Rr[0] + Math.cos(th) * x - Math.sin(th) * y, Rr[1] + Math.sin(th) * x + Math.cos(th) * y];
    for (const b of body) { const q = loc(b); const d = sdUnion(q, rs); if (d < min) { min = d; worst = q; } }
    if (o.keep && i % (o.keepEvery ?? 25) === 0) poses.push(corners.map(loc));
    if (o.keep && i % 3 === 0) {
      const inner = side === 'R' ? [0, -v.w / 2] : [0, v.w / 2];
      const outer = side === 'R' ? [v.wb + v.fo, v.w / 2] : [v.wb + v.fo, -v.w / 2];
      trace.a.push(loc(inner)); trace.b.push(loc(outer));
    }
  });
  return { min: r2(min), worst: worst && worst.map(r2), poses, trace, path };
}

export function bestJunction(v, side) {
  const Rmin = minFrontAxleR(v);
  let best = null;
  for (let gIn = v.w / 2; gIn <= JUNCTION.lane - v.w / 2 + 1e-9; gIn += 0.1) for (let gOut = 1.0; gOut <= 5.0 + 1e-9; gOut += 0.25) for (let R = Rmin; R <= Rmin + 6; R += 0.5) {
    const r = junctionSweep(v, side, gIn, gOut, R, { ds: 0.2, bodyStep: 0.4 });
    if (!best || r.min > best.min) best = { gIn: r2(gIn), gOut: r2(gOut), R: r2(R), min: r.min };
  }
  const fine = junctionSweep(v, side, best.gIn, best.gOut, best.R, { ds: 0.05, bodyStep: 0.1 });
  return { ...best, min: fine.min, Rmin: r2(Rmin), ok: fine.min >= 0 };
}

// 들어오는 차로가 너비 몇이면 지나나(가장 나은 길잡이로)
export function laneNeed(v, side) {
  const Rmin = minFrontAxleR(v);
  for (let lane = 3.0; lane <= 6.01; lane += 0.25) {
    let best = -Infinity;
    for (let gIn = v.w / 2; gIn <= lane - v.w / 2 + 1e-9; gIn += 0.2) for (let gOut = 1.0; gOut <= 5.0 + 1e-9; gOut += 0.5) for (let R = Rmin; R <= Rmin + 6; R += 0.5) best = Math.max(best, junctionSweepLane(v, side, gIn, gOut, R, lane));
    if (best >= 0) return { lane: r2(lane), min: r2(best) };
  }
  return null;
}
function junctionSweepLane(v, side, gIn, gOut, R, lane) {
  const rs = [[0, -40, lane, JUNCTION.aisle], [-40, 0, 40, JUNCTION.aisle]];
  const path = guidePath(side, gIn, gOut, R, 0.2);
  const corners = [[-v.ro, v.w / 2], [v.wb + v.fo, v.w / 2], [v.wb + v.fo, -v.w / 2], [-v.ro, -v.w / 2]];
  const body = [];
  for (let i = 0; i < 4; i++) { const [a, b] = [corners[i], corners[(i + 1) % 4]]; for (let k = 0; k < 10; k++) body.push([a[0] + ((b[0] - a[0]) * k) / 10, a[1] + ((b[1] - a[1]) * k) / 10]); }
  let Rr = [path[0][0], path[0][1] - v.wb], min = Infinity;
  for (const F of path) {
    const dir = [F[0] - Rr[0], F[1] - Rr[1]]; const L = Math.hypot(dir[0], dir[1]);
    Rr = [F[0] - (dir[0] / L) * v.wb, F[1] - (dir[1] / L) * v.wb];
    const th = Math.atan2(F[1] - Rr[1], F[0] - Rr[0]);
    for (const [x, y] of body) { const q = [Rr[0] + Math.cos(th) * x - Math.sin(th) * y, Rr[1] + Math.sin(th) * x + Math.cos(th) * y]; min = Math.min(min, sdUnion(q, rs)); }
  }
  return min;
}

// ---------- 5. 거꾸로 시험 ----------
// 동·코어·코어 기준 차로(가운데 10·26·42)를 고정한다. 램프 머리를 1 m 격자로 옮기며(동쪽 출발, 곡선은 남·북 둘 다)
// 놓일 수 있는 안의 바닥을 1 m 칸에 칠한다. 조건: 대지 안, 코어와 안 겹침, 땅 위 진입로가 동·코어를 안 지남,
// 끝이 지하 1층 안, 끝에서 가장 가까운 차로까지 잇는 6 m 띠가 코어를 안 지남.
export function reverse(kind, H = H0) {
  const L = local(kind, H);
  const W = L.f.W;
  const centers = aisleCenters(BLOCK[1] - MOD.aisle / 2);
  const cells = new Map(); // "i,j" → 1 땅 위, 2 동 아래
  const heads = new Map(); // 램프 머리(땅 위에서 내려가기 시작하는 곳)의 칸: 1 땅 위, 2 동 아래
  let nOk = 0, nAll = 0;
  const masks = {};
  for (const m of [1, -1]) {
    // 지역 칸 표: 시작점 정수 이동에 맞춰 칸 가운데(+0.5)를 본다
    const P0 = place(L, { ox: 0, oy: 0, m });
    const bb = P0.bb;
    const list = [];
    for (let i = Math.floor(bb[0]) - 1; i <= Math.ceil(bb[2]); i++) for (let j = Math.floor(bb[1]) - 1; j <= Math.ceil(bb[3]); j++) {
      const q = [i + 0.5, j + 0.5];
      if (P0.polys.some((p) => inPoly(q, p.pts))) list.push([i, j]);
    }
    masks[m] = { list, P0 };
  }
  const coreX = CORES.map((c) => [c[0] - 0.3, c[1] - 0.3, c[2] + 0.3, c[3] + 0.3]);
  for (const m of [1, -1]) {
    const { list, P0 } = masks[m];
    for (let ox = 0; ox <= 50; ox++) for (let oy = 0; oy <= 50; oy++) {
      nAll++;
      const bbW = [P0.bb[0] + ox, oy + Math.min(m * P0.bb[1], m * P0.bb[3]), P0.bb[2] + ox, oy + Math.max(m * P0.bb[1], m * P0.bb[3])];
      if (bbW[0] < SITE[0] - 1e-6 || bbW[2] > SITE[2] + 1e-6 || bbW[1] < SITE[1] - 1e-6 || bbW[3] > SITE[3] + 1e-6) continue;
      const P = place(L, { ox, oy, m });
      if (!inRect(P.land, B1, 1)) continue;
      if (P.polys.some((p) => coreX.some((c) => polyHitsRect(p.pts, c)))) continue;
      if (P.island && coreX.some((c) => polyHitsRect(P.island, c))) continue;
      // 땅 위 진입로(도로 → 램프 머리)
      if (ox > 0) { const ap = [0, P.yc - W / 2, ox, P.yc + W / 2]; if (rectsHit(ap, BLOCK) || coreX.some((c) => rectsHit(ap, c))) continue; }
      // 끝 → 차로 잇는 띠
      const Lp = P.land;
      let con;
      if (P.dir[1] === 0) {
        if (centers.some((c) => Math.abs(c - Lp[1]) < 0.5)) con = null;
        else con = P.dir[0] > 0 ? [Lp[0], Lp[1] - 3, B1[2], Lp[1] + 3] : [B1[0], Lp[1] - 3, Lp[0], Lp[1] + 3];
      } else {
        const goN = P.dir[1] > 0;
        const tgt = centers.filter((c) => (goN ? c >= Lp[1] : c <= Lp[1])).sort((a, b) => (goN ? a - b : b - a))[0];
        if (tgt === undefined) continue;
        con = goN ? [Lp[0] - 3, Lp[1], Lp[0] + 3, tgt] : [Lp[0] - 3, tgt, Lp[0] + 3, Lp[1]];
      }
      if (con && coreX.some((c) => rectsHit(con, c))) continue;
      nOk++;
      const hk = `${ox},${Math.round(P.yc - 0.5)}`;
      heads.set(hk, inRect([ox + 0.5, P.yc], BLOCK) || rectsHit([ox, P.yc - W / 2, ox + 1, P.yc + W / 2], BLOCK) ? 2 : 1);
      for (const [i, j] of list) {
        const wi = i + ox, wj = m === 1 ? j + oy : -j - 1 + oy;
        const key = `${wi},${wj}`;
        const under = inRect([wi + 0.5, wj + 0.5], BLOCK);
        cells.set(key, under ? 2 : 1);
      }
    }
  }
  let a1 = 0, a2 = 0;
  for (const v of cells.values()) v === 1 ? a1++ : a2++;
  let h1 = 0, h2 = 0;
  for (const v of heads.values()) v === 1 ? h1++ : h2++;
  return { kind, nOk, nAll, open: a1, under: a2, cells, heads, headOpen: h1, headUnder: h2 };
}

// ---------- 6. 한 번에 ----------
export function scheme(kind, pos, H = H0) {
  const { L, P } = placeRamp(kind, pos, H);
  if (!P) return { kind, pos, H, ok: false };
  const { best, byAnchor, align } = bestLayout(P);
  const g = groundKpi(P, best.cores);
  return { kind, pos, H, ok: true, code: CODE[kind] + PCODE[pos], len: r2(L.len), W: L.f.W, P, L, lay: best, byAnchor, align, g };
}

export function runAll() {
  const schemes = [];
  for (const kind of KINDS) for (const pos of POS) schemes.push(scheme(kind, pos));
  const deep = {};
  for (const s of schemes) {
    const d = scheme(s.kind, s.pos, H_TRANSFER);
    deep[s.code] = d.ok ? { cars: d.lay.cars, baseLen: d.len, open: d.g.open, covered: d.g.covered, approach: d.g.approach } : null;
  }
  const junction = {};
  for (const vn of Object.keys(VEH)) for (const side of ['R', 'L']) junction[`${vn}${side}`] = bestJunction(VEH[vn], side);
  const rev = KINDS.map((k) => reverse(k));
  return { schemes, deep, junction, rev };
}

export { VEH, EST, makeForm, minFrontAxleR };
