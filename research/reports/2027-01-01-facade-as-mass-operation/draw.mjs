// #183: #171 의 draw.mjs 를 복사하고 한 곳만 고쳤다: 구멍 난 매스 면은 바깥 둘레만 그린다(구멍에 다리를 놓으면 창 사이에 빗금이 생긴다).
// 면은 넓이 순으로 오므로 구멍 속 면(창, 안쪽 벽)이 뒤에 그려져 구멍을 덮는다.
// #171 그림 도구: #168 gen.mjs 의 render/figureOf 를 옮기고, 땅(ground)과 축(axis) 선을 더했다.
// 남서쪽 위 등각, 보이는 면만 폴리곤, 층선 없음, 바뀐 것만 파랑(zone), 이전 상태는 ghost.
import { visible, keyhole, AXON } from './mass.mjs';

const r2 = (v) => +v.toFixed(2);
const poly = (points, role) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role });
export function render(solids, { ground = null } = {}) {
  const out = [];
  for (const r of visible(solids, AXON, { ground })) {
    const t = r.f.tone, up = r.f.n[2] > 0.3 && !r.f.key.endsWith('|side');
    if (t === 'ground') { out.push({ kind: 'polyline', points: [...r.pts, r.pts[0]].map(([x, y]) => [r2(x), r2(y)]), role: 'ghost' }); continue; }
    const role = t === 'zone' ? 'zone' : t === 'ghost' ? 'ghost' : up ? 'space' : 'mass';
    out.push(poly(r.holes.length && role !== 'mass' ? keyhole(r.pts, r.holes) : r.pts, role));
    if (role === 'space') out.push({ kind: 'polyline', points: [...r.pts, r.pts[0]].map(([x, y]) => [r2(x), r2(y)]), role: 'beyond' });
  }
  return out;
}
// 축: 높이 z 의 선을 등각으로. 보이는 자리에만 쓴다(땅 위 첫 칸, 한 층 띠의 윗면)
export const axisLine = (pts, z = 0) => ({ kind: 'polyline', points: pts.map(([x, y]) => AXON.to([x, y, z])).map(([u, w]) => [r2(u), r2(w)]), role: 'axis' });
export function drawStep({ solids = [], ghost = null, ground = null, axes = [] }) {
  const sh = [];
  if (ghost) sh.push(...render([...ghost, ...solids], {}).filter((s) => s.role === 'ghost'));
  sh.push(...(solids.length || ground ? render(solids, { ground }) : []));
  sh.push(...axes);
  return sh;
}
const bbox = (sh) => { const p = sh.flatMap((s) => s.points); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
const shift = (sh, dx, dy) => sh.map((s) => ({ ...s, points: s.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]) }));
// 칸 여럿을 같은 축척으로. steps: [{ title, shapes }]
export function panelsFigure(id, steps, caption, { flow = false, wide = true } = {}) {
  const boxes = steps.map((d) => bbox(d.shapes)), W = Math.max(...boxes.map((b) => b[2] - b[0])), H = Math.max(...boxes.map((b) => b[3] - b[1])), m = 0.05 * Math.max(W, H);
  const panels = steps.map((d, i) => { const b = boxes[i]; return { title: d.title, width: r2(W + 2 * m), height: r2(H + 2 * m), shapes: shift(d.shapes, m + (W - (b[2] - b[0])) / 2 - b[0], m - b[1]) }; });
  return { id, view: 'axon', units: 'm', wide, flow, panels, caption };
}
