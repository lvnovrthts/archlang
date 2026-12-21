// #98 결과만 보고 재는 값. 입력은 층마다의 바닥 격자뿐이고, 어떤 조작으로 만들었는지는 모른다.
// 문턱은 시험 매스를 보며 고른 시험값이다.
import { raster, count, gfa, STEP, FH } from './mass.mjs';
export const T = { branch: 0.75, bent: 0.85, slab: 2, lift: 0.5, drop: 0.6, shift: 3, same: 0.04, turn: 4, outN: 0.15, gap: 6, long: 1.6, low: 0.5 };
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function comps(g, W, H, want = 1) { // 이어진 덩어리
  const id = new Int32Array(W * H).fill(-1), out = [];
  for (let s = 0; s < W * H; s++) { if (g[s] !== want || id[s] >= 0) continue; const q = [s]; id[s] = out.length; let edge = false; for (let h = 0; h < q.length; h++) { const i = q[h] % W, j = (q[h] / W) | 0; if (!i || !j || i === W - 1 || j === H - 1) edge = true; for (const [a, b] of N4) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const k = y * W + x; if (g[k] === want && id[k] < 0) { id[k] = out.length; q.push(k); } } } out.push({ cells: q, edge }); }
  return out.filter((c) => c.cells.length * STEP * STEP > 2);
}
const pts = (cells, W) => cells.map((k) => [(k % W) * STEP, ((k / W) | 0) * STEP]);
function hullArea(cells, W) { const ps = []; for (const k of cells) { const x = (k % W) * STEP, y = ((k / W) | 0) * STEP; ps.push([x, y], [x + STEP, y], [x, y + STEP], [x + STEP, y + STEP]); } ps.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (q) => { const h = []; for (const p of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; }; const h = [...half(ps), ...half([...ps].reverse())]; return { hull: h, area: Math.abs(h.reduce((s, [x, y], i) => { const [u, v] = h[(i + 1) % h.length]; return s + (x * v - u * y) / 2; }, 0)) }; }
function depthOf(g, W, H, cells) { // 2 × 가장 깊은 자리(팔방 거리 변환, 근사)
  const d = new Float32Array(W * H).fill(0); for (const k of cells) d[k] = 1e6; const q = Math.SQRT2;
  const f = (k, o, c) => { if (d[o] + c < d[k]) d[k] = d[o] + c; };
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; if (d[k]) { f(k, k - 1, 1); f(k, k - W, 1); f(k, k - W - 1, q); f(k, k - W + 1, q); } }
  for (let j = H - 2; j > 0; j--) for (let i = W - 2; i > 0; i--) { const k = j * W + i; if (d[k]) { f(k, k + 1, 1); f(k, k + W, 1); f(k, k + W + 1, q); f(k, k + W - 1, q); } }
  let m = 0; for (const k of cells) if (d[k] > m) m = d[k]; return (2 * m - 1) * STEP;
}
// 가장 작은 둘레 상자: 긴 변, 짧은 변, 방향
function minRect(h) { let best = null; h.forEach((p, i) => { const q = h[(i + 1) % h.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) return; const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], a = h.map((v) => v[0] * u[0] + v[1] * u[1]), b = h.map((v) => -v[0] * u[1] + v[1] * u[0]), w = Math.max(...a) - Math.min(...a), d = Math.max(...b) - Math.min(...b); if (!best || w * d < best.a - 1e-6) { const t = (Math.atan2(u[1], u[0]) * 180) / Math.PI; best = { a: w * d, long: Math.max(w, d), short: Math.min(w, d), dir: ((w >= d ? t : t + 90) % 180 + 180) % 180 }; } }); return best; }
// 관성 주축: 격자로 그린 비스듬한 윤곽의 방향을 잰다
function axisOf(p) { const n = p.length, cx = p.reduce((s, q) => s + q[0], 0) / n, cy = p.reduce((s, q) => s + q[1], 0) / n; let a = 0, b = 0, c = 0; for (const [x, y] of p) { a += (x - cx) ** 2; b += (y - cy) ** 2; c += (x - cx) * (y - cy); } return { c: [cx, cy], dir: ((Math.atan2(2 * c, a - b) * 90) / Math.PI + 180) % 180, round: Math.hypot(a - b, 2 * c) / (a + b) }; }
// #89 의 윤곽 네 값(같은 식, 격자 근사)
export function outline89(cells, g, W, H) { const inv = comps(g, W, H, 0).filter((c) => !c.edge).length; if (inv) return '고리'; const h = hullArea(cells, W), A = cells.length * STEP * STEP; if (A / h.area < T.branch) return '가지'; return minRect(h.hull).long / depthOf(g, W, H, cells) >= T.slab ? '판' : '점'; }

export function measure(solids) {
  const R = raster(solids), { W, H, L } = R, n = L.length;
  const a = L.map((g) => count(g) * STEP * STEP), U = new Uint8Array(W * H);
  for (const g of L) g.forEach((v, i) => { if (v) U[i] = 1; });
  const cs = L.map((g) => comps(g, W, H)), holes = L.map((g) => comps(g, W, H, 0).filter((c) => !c.edge).length);
  // 층을 잇는 덩어리(동): 위아래 층이 겹치면 한 동
  const ids = cs.flatMap((c, k) => c.map((_, i) => `${k}.${i}`)), par = Object.fromEntries(ids.map((i) => [i, i])), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let k = 1; k < n; k++) { const low = new Map(); cs[k - 1].forEach((c, i) => c.cells.forEach((q) => low.set(q, i))); cs[k].forEach((c, i) => { for (const q of c.cells) if (low.has(q)) par[find(`${k}.${i}`)] = find(`${k - 1}.${low.get(q)}`); }); }
  const bodies = new Set(ids.map(find)).size, ground = cs[0].length;
  const outl = L.map((g, k) => (!cs[k].length ? '빔' : cs[k].length > 1 ? '여러 칸' : outline89(cs[k][0].cells, g, W, H)));
  const ax = L.map((g) => axisOf(pts([...g.keys()].filter((i) => g[i]), W)));
  // 층 사이
  const dA = a.slice(1).map((x, k) => (a[k] ? x / a[k] : 1)), drops = dA.filter((x) => x < 1 - T.same).length, ups = dA.filter((x) => x > 1 + T.same).length;
  const over = L.slice(1).map((g, k) => { let o = 0; if (!a[k] || !a[k + 1]) return 0; g.forEach((v, i) => { if (v && !L[k][i]) o++; }); return (o * STEP * STEP) / a[k + 1]; });
  const move = ax.slice(1).map((x, k) => !a[k] ? 0 : Math.hypot(x.c[0] - ax[k].c[0], x.c[1] - ax[k].c[1]));
  const turn = ax.slice(1).map((x, k) => { const d = Math.abs(x.dir - ax[k].dir); return x.round > 0.05 && ax[k].round > 0.05 ? Math.min(d, 180 - d) : 0; });
  const steady = (k) => Math.abs(dA[k] - 1) <= T.same, turns = turn.filter((t, k) => steady(k) && t >= T.turn && t < 45).length, quarter = turn.filter((t) => t >= 75).length;
  const shifts = move.filter((m, k) => steady(k) && m >= T.shift && turn[k] < T.turn).length, creep = move.filter((m, k) => steady(k) && m >= 0.5 && m < T.shift).length;
  const nested = over.every((o) => o < 0.02);
  const change = a[0] === 0 ? '1층이 빔' : turns >= 4 ? '돌아감' : quarter >= 2 ? '직각으로 돌아감' : shifts >= 2 ? '자리를 옮김' : creep >= 4 && !drops ? '조금씩 밀림' : !drops && !ups && over.every((o) => o < 0.02) ? '그대로' : nested && drops === 1 ? '한 번 줄어듦' : nested && drops >= 0.6 * (n - 1) ? '층마다 줄어듦' : nested && drops >= 2 ? '여러 번 줄어듦' : !drops && ups ? '커짐' : '섞임';
  // #89 단면의 값으로 적히나
  const section89 = a[0] === 0 ? '들어 올림' : change === '그대로' ? '그대로 쌓기' : change === '한 번 줄어듦' ? '기단과 탑' : /줄어듦/.test(change) ? '물러남' : change === '커짐' && ground === 1 ? '내밈' : '없음';
  // 여러 동이면 배치
  const B = {}; cs.forEach((c, k) => c.forEach((x, i) => (B[find(`${k}.${i}`)] ||= new Set(), x.cells.forEach((q) => B[find(`${k}.${i}`)].add(q)))));
  const rects = Object.values(B).map((s) => minRect(hullArea([...s], W).hull)), slim = rects.filter((r) => r.long / r.short >= T.long), hor = slim.filter((r) => Math.min(r.dir, 180 - r.dir) < 20).length, ver = slim.length - hor;
  const closed = (() => { const m = Math.ceil(4.5 / 2 / STEP), G = new Uint8Array(W * H); U.forEach((v, i) => { if (!v) return; const x = i % W, y = (i / W) | 0; for (let p = -m; p <= m; p++) for (let q = -m; q <= m; q++) { const u = x + p, w = y + q; if (u >= 0 && w >= 0 && u < W && w < H) G[w * W + u] = 1; } }); return comps(G, W, H, 0).some((c) => !c.edge && c.cells.length * STEP * STEP > 60); })();
  const spot = bodies === 1 ? '한 동' : closed && bodies >= 3 && slim.length === bodies ? '둘러 놓임' : slim.length === bodies && (!hor || !ver) ? '나란함' : slim.length === bodies ? '직각이 섞임' : '흩어짐';
  const ref = L[a.indexOf(Math.max(...a))], rc = comps(ref, W, H).flatMap((c) => c.cells), hh = hullArea(rc, W), mr = minRect(hh.hull);
  const gapMin = minGap(L, cs, W), top = n * FH;
  const overMax = over.length ? Math.max(...over) : 0;
  const m = { floors: n, H: r1(top), gfa: Math.round(gfa(R)), ground: Math.round(a[0]), big: Math.round(Math.max(...a)), bodies, groundParts: ground, holes: Math.max(...holes), solid: r2((rc.length * STEP * STEP) / hh.area), long: r1(mr.long), depth: r1(Math.max(...comps(ref, W, H).map((c) => depthOf(ref, W, H, c.cells)))), hRatio: r2(top / mr.long), drops, ups, over: r2(overMax), shifts, creep, turns, quarter, gapMin, slim: slim.length, hor, ver, closed };
  return { m, v: { outline: bodies > 1 ? '여러 동' : outline89([...U.keys()].filter((i) => U[i]), U, W, H), change, spot, section89 }, outl, R, a };
}
// 같은 층에서 떨어진 칸 사이의 가장 좁은 틈
function minGap(L, cs, W) { let best = Infinity; const seen = new Set(); L.forEach((g, k) => { const c = cs[k]; if (c.length < 2) return; const key = c.map((x) => x.cells.length).join(); if (seen.has(key)) return; seen.add(key); const rim = c.map((x) => { const s = new Set(x.cells); return pts(x.cells.filter((q) => !s.has(q + 1) || !s.has(q - 1) || !s.has(q + W) || !s.has(q - W)), W); }); for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) for (const p of rim[i]) for (const q of rim[j]) { const d = Math.hypot(Math.max(0, Math.abs(p[0] - q[0]) - STEP), Math.max(0, Math.abs(p[1] - q[1]) - STEP)); if (d < best) best = d; } }); return best === Infinity ? null : r1(best); }

// 겹침 표의 열세 형식을 결과에서 알아보는 검사(유형 불변식의 시험 표기)
export const TESTS = {
  꺾기: (r) => r.m.bodies === 1 && r.m.holes === 0 && r.m.solid < T.bent,
  비틀기: (r) => r.m.turns >= 4,
  물러나기: (r) => r.m.drops >= 2 && nestedTop(r),
  '기단과 탑': (r) => big1(r),
  들어올리기: (r) => r.a[0] === 0,
  내밀기: (r) => r.a.length > 1 && r.m.over >= T.outN,
  '엇갈려 쌓기': (r) => r.m.shifts >= 2,
  벌리기: (r) => r.m.gapMin !== null && r.m.gapMin <= T.gap,
  '다리로 잇기': (r) => linkFloors(r),
  '중정 두르기': (r) => r.m.holes >= 1 || (r.m.closed && r.m.bodies >= 3),
  '나란히 놓기': (r) => r.v.spot === '나란함' && r.m.bodies >= 3,
  '흩어 놓기': (r) => r.v.spot === '흩어짐' && r.m.bodies >= 3,
  매트: (r) => r.m.holes >= 3,
};
const pos = (r) => r.a.filter((x) => x > 0);
const nestedTop = (r) => { const a = pos(r); return a.slice(1).every((x, k) => x <= a[k] * 1.01) && r.m.over < 0.02 + (r.a[0] === 0 ? 1 : 0); };
const big1 = (r) => { const a = pos(r), d = a.slice(1).map((x, k) => x / a[k]), i = d.findIndex((x) => x < T.drop); return r.a[0] > 0 && i >= 0 && d.filter((x) => x < 1 - T.same).length - d.filter((x, k) => k > i && x < 1 - T.same).length === 1 && d.slice(i + 1).every((x) => x > 0.75) && a.length - i - 1 > i + 1; };
const linkFloors = (r) => { const { W, H, L } = r.R, n = L.map((g) => comps(g, W, H).length); for (let k = 1; k < L.length; k++) { if (n[k - 1] < 2 || r.a[k] >= 1.25 * r.a[k - 1]) continue; const low = comps(L[k - 1], W, H).map((c) => new Set(c.cells)); if (comps(L[k], W, H).some((c) => low.filter((s) => c.cells.some((q) => s.has(q))).length >= 2)) return true; } return false; };
export const formsIn = (r) => Object.entries(TESTS).filter(([, f]) => f(r)).map(([k]) => k);
