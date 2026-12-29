// [#162 복사] 출처: 브랜치 claude/research-159-outline-mass-v1 커밋 4077e5b 의 research/reports/2026-12-29-outline-mass-v1/draw.mjs. 아래는 그대로 옮긴 것이다(#162 에서 고친 줄은 '#162:' 주석을 단다).
// #159 등각 축측 그리기. 남서쪽 위에서 본다(보이는 면: 남·서·위). import 가 없어 펼친 화면(variants/)에 그대로 심는다.
// 화면 좌표 u = (x − y)·cos30, v = (x + y)·sin30 + z (v 가 위쪽 +). 먼 것부터: 층 차례대로, 층 안에서는 벽을 먼 것부터, 그다음 윗면.
export const C30 = Math.cos(Math.PI / 6);
export const proj = (x, y, z) => [(x - y) * C30, (x + y) * 0.5 + z];
const rd = (v) => Math.round(v * 100) / 100;
function walls(bot, top, z0, z1, tag) {
  const out = [], n = bot.length;
  for (let i = 0; i < n; i++) {
    const a = bot[i], b = bot[(i + 1) % n], c = top[(i + 1) % n], d = top[i];
    const ex = b[0] - a[0], ey = b[1] - a[1], nx = ey, ny = -ex; // 반시계 다각형의 바깥 법선
    if (nx + ny >= -1e-9) continue; // 남·서를 보지 않는 벽은 안 보인다
    const face = nx < ny ? 'W' : 'S';
    out.push({ face, tag, depth: (a[0] + a[1] + b[0] + b[1]) / 2, pts: [proj(a[0], a[1], z0), proj(b[0], b[1], z0), proj(c[0], c[1], z1), proj(d[0], d[1], z1)] });
  }
  return out;
}
// floors: [{ z0, z1, parts: [{ bot, top, tag? }] }] → [{ face: 'S'|'W'|'T', pts, tag }]
export function facesOfFloors(floors) {
  const out = [];
  for (const f of floors) {
    const ws = [], ts = [];
    for (const p of f.parts) {
      const bot = p.bot.length === p.top.length ? p.bot : p.top;
      ws.push(...walls(bot, p.top, f.z0, f.z1, p.tag));
      ts.push({ face: 'T', tag: p.tag, pts: p.top.map(([x, y]) => proj(x, y, f.z1)) });
    }
    ws.sort((a, b) => b.depth - a.depth);
    out.push(...ws, ...ts);
  }
  return out.map((o) => ({ face: o.face, tag: o.tag, pts: o.pts.map(([u, v]) => [rd(u), rd(v)]) }));
}
// #153 의 칸 모음("x,y,z", 3 m × 3 m × 3.6 m)을 같은 그림으로
export function facesOfCells(cells, CELL = 3, FLOOR = 3.6) {
  const S = new Set(cells), P = cells.map((c) => c.split(',').map(Number));
  P.sort((a, b) => a[2] - b[2] || b[0] + b[1] - (a[0] + a[1]));
  const out = [];
  let z = -1, tops = [];
  for (const [x, y, k] of P) {
    if (k !== z) { out.push(...tops); tops = []; z = k; }
    const X = x * CELL, Y = y * CELL, Z0 = k * FLOOR, Z1 = Z0 + FLOOR, has = (dx, dy, dz) => S.has(`${x + dx},${y + dy},${k + dz}`);
    if (!has(0, -1, 0)) out.push({ face: 'S', pts: [proj(X, Y, Z0), proj(X + CELL, Y, Z0), proj(X + CELL, Y, Z1), proj(X, Y, Z1)] });
    if (!has(-1, 0, 0)) out.push({ face: 'W', pts: [proj(X, Y + CELL, Z0), proj(X, Y, Z0), proj(X, Y, Z1), proj(X, Y + CELL, Z1)] });
    if (!has(0, 0, 1)) tops.push({ face: 'T', pts: [proj(X, Y, Z1), proj(X + CELL, Y, Z1), proj(X + CELL, Y + CELL, Z1), proj(X, Y + CELL, Z1)] });
  }
  out.push(...tops);
  return out.map((o) => ({ face: o.face, pts: o.pts.map(([u, v]) => [rd(u), rd(v)]) }));
}
export const siteFace = (W, D) => [proj(0, 0, 0), proj(W, 0, 0), proj(W, D, 0), proj(0, D, 0)].map(([u, v]) => [rd(u), rd(v)]);
// 그림 한 칸의 둘레(대지 W × D, 높이 Hmax)
export function frame(W, D, Hmax) { const xs = [proj(0, D, 0)[0], proj(W, 0, 0)[0]], vs = [0, proj(W, D, 0)[1] + Hmax]; return { u0: xs[0], u1: xs[1], v0: vs[0], v1: vs[1] }; }
