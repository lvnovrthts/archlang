// #153 도판: 칸 모음을 등각 축측으로 펼친 폴리곤과, 결과 표를 그린 개념도. 보고서 data.json 을 만드는 text.mjs 가 부른다.
import { CELL, FLOOR, SITE, AXES } from './axes.mjs';
import { run } from './gen.mjs';

const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
// 북서쪽 위에서 본 등각: 보이는 면은 서(x−), 북(y+), 위
const pr = ([x, y, z]) => [-(x + y) * C30, (x - y) * S30 + z];
const r2 = (v) => Math.round(v * 100) / 100;
// 칸 모음 → 보이는 면 폴리곤(뒤에서 앞으로). 북서쪽 위에서 본다
export function axon(cells, [ox, oy] = [0, 0], { site = true, k = 1 } = {}) {
  const S = new Set(cells), out = [];
  if (site) { const g = [[0, 0, 0], [SITE.nx * CELL, 0, 0], [SITE.nx * CELL, SITE.ny * CELL, 0], [0, SITE.ny * CELL, 0]].map((p) => pr(p.map((v) => v * k))).map(([u, v]) => [r2(u + ox), r2(v + oy)]); out.push({ kind: 'polygon', points: g, role: 'ghost' }); }
  const vox = [...S].map((s) => s.split(',').map(Number)).sort((a, b) => (b[0] - b[1]) * CELL - b[2] * FLOOR - ((a[0] - a[1]) * CELL - a[2] * FLOOR));
  for (const [x, y, z] of vox) {
    const X = x * CELL * k, Y = y * CELL * k, Z = z * FLOOR * k, W = CELL * k, H = FLOOR * k, has = (dx, dy, dz) => S.has(`${x + dx},${y + dy},${z + dz}`);
    const face = (pts) => out.push({ kind: 'polygon', points: pts.map((p) => pr(p)).map(([u, v]) => [r2(u + ox), r2(v + oy)]), role: 'mass' });
    if (!has(0, 1, 0)) face([[X, Y + W, Z], [X + W, Y + W, Z], [X + W, Y + W, Z + H], [X, Y + W, Z + H]]);
    if (!has(-1, 0, 0)) face([[X, Y, Z], [X, Y + W, Z], [X, Y + W, Z + H], [X, Y, Z + H]]);
    if (!has(0, 0, 1)) face([[X, Y, Z + H], [X + W, Y, Z + H], [X + W, Y + W, Z + H], [X, Y + W, Z + H]]);
  }
  return out;
}
// 축측 한 칸의 크기(대지 36×30, 높이 12층)
const AX_W = (SITE.nx + SITE.ny) * CELL * C30 + 2, AX_H = (SITE.nx + SITE.ny) * CELL * S30 + 9 * FLOOR + 2, OX = (SITE.nx + SITE.ny) * CELL * C30 + 1, OY = SITE.ny * CELL * S30 + 1;
export const panelOf = (title, cells, extra = []) => ({ title, width: r2(AX_W), height: r2(AX_H), shapes: [...axon(cells, [OX, OY]), ...extra] });

// 5×5 칸 그림: g[y][x] 개수
export function gridShapes(g, [ox, oy], size = 2, { label = true } = {}) {
  const sh = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    const x = ox + i * size, y = oy + j * size, n = g[j][i], p = [[x, y], [x + size, y], [x + size, y + size], [x, y + size]].map((q) => q.map(r2));
    sh.push({ kind: 'polygon', points: p, role: n ? 'zone' : 'grid' });
    if (n && label) sh.push({ kind: 'text', at: [r2(x + size / 2), r2(y + size / 2)], text: String(n) });
  }
  return sh;
}
export const recordCells = (rec) => [...run(rec)];
