// 상자 부재를 잘라 평면·단면 도형을 만든다. 도면은 3D 와 같은 부재에서 나온다(따로 그린 것이 없다).
import { LOG } from './house.mjs';
const LAST = LOG.at(-1).n, live = (p) => p.from <= LAST && (p.to === undefined || p.to >= LAST);
const poly = (role, x0, y0, x1, y1, more = {}) => ({ kind: 'polygon', role, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ...more });
const text = (x, y, t, size = 's') => ({ kind: 'text', role: 'note', at: [x, y], text: t, size, anchor: 'middle' });
const ext = (p) => { const xs = p.outline.map((q) => q[0]), ys = p.outline.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

// 평면: 서쪽·가운데·동쪽 칸을 저마다의 바닥 + 1.2 m 에서 자른다(반 층 어긋난 집의 평면)
export function plan(m, { west, east, title, core = [west, west + 1.1] }) {
  const sh = [poly('ghost', ...m.site)], X = m.X, zones = [[0, X['2'] + m.h, west, west + 1.2], [X['2'] + m.h, X['3'] - m.h, ...core], [X['3'] - m.h, 10, east, east + 1.2]];
  const clip = (e, z) => [Math.max(e[0], z[0]), e[1], Math.min(e[2], z[1]), e[3]];
  const P = m.parts.filter((p) => live(p) && !['L', 'RD'].includes(p.id));
  const seen = [], cut = [];
  for (const z of zones) for (const p of P) {
    const e = clip(ext(p), z); if (e[2] - e[0] < 0.005) continue; const [a, b] = p.z, f = z[2], c = z[3];
    if (p.id === 'CAR' && !(f === 0)) continue;
    if (a < c && b > c && !/^(T\d)/.test(p.id)) cut.push([/^N|^D|문$/.test(p.id) ? 'opening' : p.id === 'CAR' || p.id === 'ST.단' || (/\./.test(p.id) && !/^ST/.test(p.id)) ? 'beyond' : 'cut', e]);
    else if (b <= c && b > f - (p.id === 'ST.단' || p.id === 'ST.참' ? 1.5 : 0.02) && b > f + (p.id === 'ST.단' || /ST\.참/.test(p.id) ? -1.5 : 0.03)) seen.push([/^T/.test(p.id) ? 'grid' : 'beyond', e]);
  }
  for (const [r, e] of seen) sh.push(poly(r, ...e));
  for (const [r, e] of cut) sh.push(poly(r, ...e));
  const label = (r) => text(r.실 === 'S5' ? 2.6 : r.실 === 'S6' ? 7.4 : (r.x0 + r.x1) / 2 + (r.실 === 'S3' ? 0.15 : 0), r.실 === 'S2' ? 3.15 : r.실 === 'S3' ? 1.15 : r.실 === 'S4' ? 3.4 : r.실 === 'S5' ? 1.15 : r.실 === 'S1' ? 2.9 : 2.4, r.실 === 'S4' ? '옷방' : r.이름);
  for (const r of m.rooms) if (Math.abs(r.z - west) < 1e-6 && r.범위 === 'H1' || Math.abs(r.z - east) < 1e-6 && r.범위 === 'H2') sh.push(label(r));
  if (Math.abs(east - 4.05) < 1e-6) sh.push(text(7.1, 1.85, '욕실'));
  if (west === 0) sh.push(text(2.1, 2.4, '주차'), text(5, -0.35, '도로'));
  return { title, width: 10, height: 6, shapes: sh };
}
// 단면: y = c 에서 자르고 북쪽을 본다. 잘린 것은 채우고, 너머의 것은 멀리서부터 겹쳐 그린다
export function section(m, c = 2.5) {
  const P = m.parts.filter((p) => live(p) && !['RD', 'M1'].includes(p.id) && !/^T/.test(p.id)), beyond = [], cut = [];
  for (const p of P) { const e = ext(p); if (e[1] < c && e[3] > c) cut.push(poly(p.id === 'CAR' ? 'beyond' : /^N|^D|문$/.test(p.id) ? 'opening' : /^S\d\./.test(p.id) ? 'beyond' : 'cut', e[0], p.z[0], e[2], p.z[1])); else if (e[1] >= c && !/^W|^L$|^C\d|^P1/.test(p.id)) beyond.push([e[1], poly('beyond', e[0], p.z[0], e[2], p.z[1])]); }
  beyond.sort((a, b) => b[0] - a[0]);
  const sh = [...beyond.map((b) => b[1]), ...cut];
  for (const r of m.rooms) sh.push(text(r.실 === 'S3' ? 2.7 : r.실 === 'S2' ? 6.75 : r.실 === 'S5' ? 2.2 : (r.x0 + r.x1) / 2, r.z + (r.실 === 'S5' ? 1.5 : r.실 === 'S3' ? 2.12 : 1.75), r.이름, 's'));
  sh.push(text(2.25, 1.9, '주차'));
  return { width: 10, height: 11.2, shapes: sh.map((s) => ({ ...s, ...(s.points ? { points: s.points.map(([x, y]) => [x, y + 1.7]) } : { at: [s.at[0], s.at[1] + 1.7] }) })) };
}
