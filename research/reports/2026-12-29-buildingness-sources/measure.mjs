// [#162 복사] 출처: 브랜치 claude/research-159-outline-mass-v1 커밋 4077e5b 의 research/reports/2026-12-29-outline-mass-v1/measure.mjs. 아래는 그대로 옮긴 것이다(#162 에서 고친 줄은 '#162:' 주석을 단다).
// #159 재기. #153 의 칸 매스와 v1 의 윤곽선 매스를 같은 방법으로 재려고 둘 다 0.5 m 래스터로 바꾼다(재는 데만 쓰고 만드는 데는 쓰지 않는다).
// 축은 #153 이 돌리기 전에 적어 둔 두 벌(axes.mjs AXES)을 그대로 쓴다. 얇은 층 = 층 조각의 안에 그린 가장 큰 원의 지름 < THIN.
import { inside } from './geom.mjs';
export const RES = 0.5;

// v1 매스 → 층마다 래스터(위아래 윤곽의 가운데 높이 단면: 꼭짓점 수가 같으면 평균, 아니면 위 윤곽)
export function rasterOf(m) {
  const nx = Math.ceil(m.site.W / RES), ny = Math.ceil(m.site.D / RES);
  const layers = m.floors.map((f) => {
    const g = new Uint8Array(nx * ny);
    for (const p of f.parts) {
      const P = p.bot.length === p.top.length ? p.bot.map((q, i) => [(q[0] + p.top[i][0]) / 2, (q[1] + p.top[i][1]) / 2]) : p.top;
      const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
      const i0 = Math.max(0, Math.floor(Math.min(...xs) / RES)), i1 = Math.min(nx - 1, Math.ceil(Math.max(...xs) / RES)), j0 = Math.max(0, Math.floor(Math.min(...ys) / RES)), j1 = Math.min(ny - 1, Math.ceil(Math.max(...ys) / RES));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside([(i + 0.5) * RES, (j + 0.5) * RES], P)) g[j * nx + i] = 1;
    }
    return { g, h: f.z1 - f.z0 };
  });
  return { nx, ny, layers, siteArea: m.site.W * m.site.D };
}
// #153 칸 모음(문자열 "x,y,z", 3 m × 3 m × 3.6 m) → 같은 꼴
export function rasterOfCells(cells, { CELL = 3, FLOOR = 3.6, SITE = { nx: 12, ny: 10 } } = {}) {
  const k = Math.round(CELL / RES), nx = SITE.nx * k, ny = SITE.ny * k;
  const P = cells.map((c) => c.split(',').map(Number)), nz = Math.max(...P.map((p) => p[2])) + 1;
  const layers = Array.from({ length: nz }, () => ({ g: new Uint8Array(nx * ny), h: FLOOR }));
  for (const [x, y, z] of P) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) layers[z].g[(y * k + j) * nx + x * k + i] = 1;
  return { nx, ny, layers, siteArea: SITE.nx * SITE.ny * CELL * CELL };
}
// 4-이웃 조각 나누기
export function comps(g, nx, ny) { // #162: export 만 더함
  const lab = new Int32Array(nx * ny).fill(-1); let n = 0;
  for (let s = 0; s < g.length; s++) {
    if (!g[s] || lab[s] >= 0) continue;
    const q = [s]; lab[s] = n;
    while (q.length) { const c = q.pop(), i = c % nx, j = (c - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const t = b * nx + a; if (g[t] && lab[t] < 0) { lab[t] = n; q.push(t); } } }
    n++;
  }
  return { lab, n };
}
// 바깥까지의 거리(3-4 챔퍼, 칸 단위)
export function dist(g, nx, ny) { // #162: export 만 더함
  const INF = 1e9, d = new Float64Array(nx * ny);
  for (let s = 0; s < g.length; s++) d[s] = g[s] ? INF : 0;
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? 0 : d[j * nx + i]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const s = j * nx + i; if (!g[s]) continue; d[s] = Math.min(d[s], at(i - 1, j) + 3, at(i, j - 1) + 3, at(i - 1, j - 1) + 4, at(i + 1, j - 1) + 4); }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const s = j * nx + i; if (!g[s]) continue; d[s] = Math.min(d[s], at(i + 1, j) + 3, at(i, j + 1) + 3, at(i + 1, j + 1) + 4, at(i - 1, j + 1) + 4); }
  for (let s = 0; s < d.length; s++) d[s] /= 3;
  return d;
}
export function measure(R, THIN = 5.5) {
  const { nx, ny, layers } = R, A = RES * RES;
  let V = 0, skin = 0, H = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, pieces = 0, thin = 0, floating = false;
  const widths = [];
  let prev = null;
  layers.forEach((L, z) => {
    const { g, h } = L; let cnt = 0, edges = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const s = j * nx + i; if (!g[s]) continue; cnt++;
      x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j); y1 = Math.max(y1, j + 1);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny || !g[b * nx + a]) edges++; }
      const up = layers[z + 1]?.g[s]; if (!up) skin += A;
      if (z > 0 && !layers[z - 1].g[s]) skin += A;
    }
    V += cnt * A * h; skin += edges * RES * h; if (cnt) H += h; else H += h;
    const { lab, n } = comps(g, nx, ny), dd = dist(g, nx, ny), mx = new Float64Array(n);
    for (let s = 0; s < g.length; s++) if (lab[s] >= 0) mx[lab[s]] = Math.max(mx[lab[s]], dd[s]);
    for (let c = 0; c < n; c++) { const w = Math.max(RES, (2 * mx[c] - 0.5) * RES); widths.push(w); pieces++; if (w < THIN) thin++; }
    // 떠 있음: 이 층 조각이 아래층과 한 칸도 겹치지 않으면(1층은 땅)
    if (z > 0) for (let c = 0; c < n; c++) { let ok = false; for (let s = 0; s < g.length && !ok; s++) if (lab[s] === c && prev[s]) ok = true; if (!ok) floating = true; }
    prev = g;
  });
  const foot = layers[0] ? layers[0].g.reduce((s, v) => s + v, 0) * A : 0;
  const bw = (x1 - x0) * RES, bd = (y1 - y0) * RES;
  return {
    V, gfa: layers.reduce((s, L) => s + L.g.reduce((t, v) => t + v, 0) * A, 0), skin, H,
    scatter: skin / (5 * Math.pow(V, 2 / 3)), hollow: 1 - V / (bw * bd * H), slender: H / Math.sqrt(bw * bd), cover: foot / R.siteArea,
    pieces, thin, thinRatio: pieces ? thin / pieces : 0, minWidth: Math.min(...widths), floating,
  };
}
