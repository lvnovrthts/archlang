// #200 그림. 등각 칸은 회의 종합의 render(보이는 면만, 그늘 빗금)를 쓰고, 이름(text)을 얹는다. 벽 단면은 2D 폴리곤.
import { render, to2, box } from '../../../meetings/2027-01-01-facade-synthesis/facade.mjs';
import { MASSES, ATT, KEYS, scheme, ground, baseLabels, mix, BLEND, FREQ, RARE, SECTIONS } from './schemes.mjs';

const r2 = (x) => +x.toFixed(2);
export const SITE = [[-0.5, -2.5], [15.5, -2.5], [15.5, 20], [-0.5, 20]];
// 여러 칸 등각 도판(모든 칸 같은 축척). steps = [[제목, 덩어리, 이름 [[3D 점, 글]]?], ...]
export function axonFig(id, caption, steps, opt = {}) {
  const all = steps.flatMap(([, s]) => s.flatMap((q) => [...q.faces.flatMap((f) => f.pts), ...(q.lines ?? []).flat()]).map(to2));
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1])), m = 0.6, W = x1 - x0;
  const panels = steps.map(([title, s, labels = []]) => ({ title, width: r2(W + 2 * m), height: r2(y1 - y0 + 2 * m),
    shapes: [...render(s, { hatch: 0.5, ...opt }).map((q) => ({ ...q, points: q.points.map(([x, y]) => [r2(x - x0 + m), r2(y - y0 + m)]) })),
      ...labels.map(([p, text]) => { const [u, v] = to2(p); return { kind: 'text', at: [r2(u - x0 + m), r2(v - y0 + m)], text, size: 's', role: 'note' }; })] }));
  return { id, view: 'axon', units: 'm', wide: true, flow: !!opt.flow, caption, panels };
}

// 그림 1: 매스 둘과 내놓은 자리
export function massFig(id, caption) {
  return axonFig(id, caption, MASSES.map((M) => {
    const up = [1, 2, 3].map((k) => box(M.x0, M.front[k], M.x1 - M.x0, M.yB - M.front[k], M.L[k], M.L[k + 1]));
    const lab = [[[M.x0 + 1.0, M.front[1], 5.4], '옆면(남)'], [[M.x0, M.yB - 2, 9], '옆면(서)'], [[M.x1, M.front[3], M.L[4]], '모서리*'], ...baseLabels(M)];
    if (M.front[2] > M.front[1]) lab.push([[M.x0 + 5, M.front[1] + 1.5, M.L[2]], '턱 면*'], [[M.x0 + 5, M.front[2] + 1.5, M.L[3]], '턱 면*']);
    else lab.push([[M.x0 + 5, M.yB - 5, M.L[4]], '지붕 면']);
    lab.push([[M.vr.a + 2.8, M.front[0] + 3, M.L[1] - 0.5], '몸 아래*']);
    return [M.n, [...ground(M), ...up], lab];
  }));
}
export const attFig = (id, att, caption) => axonFig(id, caption, MASSES.map((M) => [M.n, scheme(att, M).solids, baseLabels(M)]));
export const freqFig = (id, caption) => { const M = MASSES[0]; return axonFig(id, caption, FREQ.map(([a, b]) => [`${ATT[a].n} + ${ATT[b].n}`, BLEND[[a, b].sort().join('+')](M)])); };
export const rareFig = (id, [a, b], caption) => { const M = MASSES[0]; return axonFig(id, caption, [['이어받게 한 것', mix(a, b, M, 'take')], ['다투게 둔 것', mix(a, b, M, 'fight')]]); };

// 짝 빈도 막대(diagram). pairs = [{ a, b, n, shared, tag }]
export function pairFig(id, caption, pairs) {
  const H = 0.62, max = Math.max(...pairs.map((p) => p.n)), sx = 9 / max, X = 7.4, shapes = [];
  pairs.forEach((p, i) => {
    const y = (pairs.length - i) * H, w = Math.max(0.08, p.n * sx);
    shapes.push({ kind: 'polygon', points: [[X, y - 0.5], [X + w, y - 0.5], [X + w, y - 0.08], [X, y - 0.08]].map((q) => q.map(r2)), role: p.tag === 'freq' ? 'zone' : p.tag === 'rare' ? 'accent' : 'mass' });
    shapes.push({ kind: 'text', at: [X - 0.2, r2(y - 0.42)], text: `${p.a} + ${p.b}${p.shared ? ' ·' : ''}`, size: 's', anchor: 'end', role: 'note' });
    shapes.push({ kind: 'text', at: [r2(X + w + 0.2), r2(y - 0.42)], text: String(p.n), size: 's', role: 'note' });
  });
  return { id, view: 'diagram', width: 18, height: r2(pairs.length * H + 0.4), caption, shapes };
}

// 벽 단면 도판: 한 칸 = 한 태도. 바깥(길)이 왼쪽. x 는 바깥 선에서 안쪽 거리
export function sectionFig(id, atts, caption) {
  const panels = atts.map((att, i) => {
    const L = SECTIONS[att], ox = 1.2, oy = 2.0, sh = [];
    const P = (x, z) => [r2(ox + x), r2(oy + z)];
    const maxX = Math.max(...L.filter((l) => l[0] !== '바닥판' && l[2] < 1.5).map((l) => l[1] + l[2])), lx = Math.min(maxX + 0.5, 3.2);
    L.forEach(([name, x, t, kind, z0, z1], j) => {
      const pts = [P(x, z0), P(x + t, z0), P(x + t, z1), P(x, z1)];
      sh.push({ kind: 'polygon', points: pts, role: kind === 'glass' ? 'opening' : kind === 'frame' ? 'cut' : kind === 'layer' ? 'accent' : kind === 'beyond' ? 'beyond' : 'mass' });
      if (name === '바닥판') return;
      const lz = 3.5 - 0.72 * (j - 1), ax = t > 1.5 ? x + t * 0.8 : x + t / 2, az = Math.max(z0, Math.min(z1, lz));
      sh.push({ kind: 'polyline', points: [P(ax, az), P(lx - 0.05, lz)], role: 'note' });
      sh.push({ kind: 'text', at: P(lx, lz - 0.08), text: name, size: 's', role: 'note' });
    });
    const g = L.find((l) => l[3] === 'glass'), lay = L.find((l) => l[3] === 'layer'), out = Math.min(...L.map((l) => l[1]));
    sh.push({ kind: 'polyline', points: [P(out, -1.9), P(out, 3.55)], role: 'axis' });
    sh.push({ kind: 'text', at: P(out, 3.75), text: '바깥 선', size: 's', anchor: 'middle', role: 'note' });
    if (g[1] - out > 0.01) sh.push({ kind: 'dim', points: [P(out, -1.0), P(g[1], -1.0)], offset: 0, text: `유리 ${r2(g[1] - out)}` });
    if (lay && g[1] - lay[1] > 0.01 && lay[1] > out + 0.001) sh.push({ kind: 'dim', points: [P(lay[1], -1.7), P(g[1], -1.7)], offset: 0, text: `겹 ${r2(g[1] - lay[1])}` });
    return { title: ATT[att].n, width: 6.6, height: 6.2, shapes: sh };
  });
  return { id, view: 'section', units: 'm', wide: true, flow: false, caption, panels };
}
export { KEYS, ATT };
