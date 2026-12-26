// #133 도판 데이터. gen.mjs 가 부른다.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { METHODS, makeTree, triangles } from './trees.mjs';
import { STYLES, VIEWS, houseShapes, planted, SKETCH_TREES, HOUSE } from './draw.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
export const growTree = new Function(readFileSync(join(DIR, '../../cases/viewer-sketch/tree.js'), 'utf8') + '\nreturn growTree;')();
export const PLATE = { H: 8, W: 6, B: 2 }; // 대안 도판의 같은 크기
export const SEED = 3;
// 고른 여섯(번호로 고른다). 방식은 한 번씩, 그리는 법은 두 번씩
export const PICKS = [
  { n: 1, m: 'A', s: 2 }, { n: 2, m: 'B', s: 1 }, { n: 3, m: 'C', s: 3 },
  { n: 4, m: 'D', s: 2 }, { n: 5, m: 'E', s: 1 }, { n: 6, m: 'F', s: 3 },
];

const r2 = (v) => Math.round(v * 100) / 100;
const move = (shapes, dx, dy) => shapes.map((s) => {
  const o = { ...s };
  if (s.points) o.points = s.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
  if (s.at) o.at = [r2(s.at[0] + dx), r2(s.at[1] + dy)];
  if (s.labelAt) o.labelAt = [r2(s.labelAt[0] + dx), r2(s.labelAt[1] + dy)];
  return o;
});

// 대안 도판 한 칸: 위 입면, 아래 평면. 줄기 자리 (3.5, ·)
export function plateCell(mId, sId, { dims = false } = {}) {
  const t = makeTree(mId, PLATE, SEED, growTree), st = STYLES.find((s) => s.id === sId);
  const el = move(st.draw(t, [3.5, 0], 'elev', [], PLATE), 0, 8.2);
  const pl = move(st.draw(t, [3.5, 3.5], 'plan', [], PLATE), 0, 0);
  const sh = [{ kind: 'polyline', points: [[0.2, 8.2], [6.8, 8.2]], role: 'cut' }, ...el, ...pl];
  if (dims) sh.push({ kind: 'dim', points: [[0.3, 8.2], [0.3, 16.2]], offset: 0.2, text: 'H 8' }, { kind: 'dim', points: [[0.5, 16.4], [6.5, 16.4]], offset: 0.1, text: 'W 6' });
  return { width: 7, height: 17.3, shapes: sh };
}

export function plateFigure(sId, id, caption) {
  const st = STYLES.find((s) => s.id === sId);
  return { id, view: 'elevation', wide: true, units: 'm', caption, panels: METHODS.map((m, i) => ({ title: `${m.id} ${m.short}${m.id === 'A' ? ' · 기준' : ''}`, ...plateCell(m.id, sId, { dims: i === 0 && sId === 1 }) })) };
}

// 고른 여섯을 집 옆에 심은 그림. view: elev / plan / axon
export function pickTrees(pick, seed = SEED) {
  return SKETCH_TREES.map((T, i) => makeTree(pick.m, { H: T.H, W: T.W, B: T.B }, seed + i * 7, growTree));
}
const PLAN_CLIP = [-0.8, -2.2, 11.4, 8.6];
export function pickPanel(pick, view) {
  const trees = pickTrees(pick), st = STYLES.find((s) => s.id === pick.s), m = METHODS.find((x) => x.id === pick.m);
  const title = `번호 ${pick.n} · ${m.short} × ${st.name}`;
  if (view === 'elev') {
    const sh = [...houseShapes('elev'), ...planted(trees, pick.s, 'elev')];
    return { title, width: 11.6, height: 10, shapes: move(sh, 0.8, 0.3) };
  }
  if (view === 'plan') {
    const sh = [...houseShapes('plan', PLAN_CLIP), ...planted(trees, pick.s, 'plan', PLAN_CLIP), { kind: 'text', at: [5, -1.6], text: '도로', size: 's', role: 'note' }];
    return { title, width: 12.2, height: 10.8, shapes: move(sh, 0.8, 2.2) };
  }
  const sh = [...houseShapes('axon', PLAN_CLIP), ...planted(trees, pick.s, 'axon', PLAN_CLIP)];
  // 축측은 좌표를 그림 안으로 옮긴다
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of sh) for (const p of s.points || (s.at ? [[s.at[0] - (s.r || 0), s.at[1] - (s.r || 0)], [s.at[0] + (s.r || 0), s.at[1] + (s.r || 0)]] : [])) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return { title, width: r2(x1 - x0 + 0.6), height: r2(y1 - y0 + 0.6), shapes: move(sh, -x0 + 0.3, -y0 + 0.3) };
}

export function pickFigure(view, id, caption) {
  return { id, view: view === 'elev' ? 'elevation' : view === 'plan' ? 'plan' : 'axon', wide: true, units: 'm', caption, panels: PICKS.map((p) => pickPanel(p, view)) };
}

// 지도: 여덟 저장소 + 회의의 나무를 두 축에 놓는다(가로: 위에서 정한 규칙 ↔ 빈 곳 채우기, 세로: 가지 중심 ↔ 잎 덩어리 중심)
export function mapFigure(id, caption, codes) {
  const sh = [
    { kind: 'polyline', points: [[0.5, 0.6], [11.5, 0.6]], role: 'note' },
    { kind: 'polyline', points: [[0.6, 0.5], [0.6, 7.6]], role: 'note' },
    { kind: 'text', at: [0.8, 0.2], text: '규칙으로 가지를 낸다', anchor: 'start', size: 's', role: 'note' },
    { kind: 'text', at: [11.4, 0.2], text: '빈 곳을 향해 자란다', anchor: 'end', size: 's', role: 'note' },
    { kind: 'text', at: [0.8, 7.8], text: '↑ 잎 덩어리가 모양을 정한다', anchor: 'start', size: 's', role: 'note' },
    { kind: 'text', at: [0.8, 1.0], text: '가지가 모양을 정한다', anchor: 'start', size: 's', role: 'note' },
  ];
  for (const c of codes) sh.push({ kind: 'dot', at: c.at, text: c.label, role: c.base ? 'accent' : undefined });
  for (const g of [{ x: [1.0, 5.6], y: [1.4, 3.6], t: '재귀·L-시스템·꼴 비율' }, { x: [6.6, 11.3], y: [1.4, 3.6], t: '공간 채우기·지지 쓸기' }, { x: [1.0, 11.3], y: [5.0, 7.3], t: '잎 덩어리·구름' }]) sh.push({ kind: 'polygon', points: [[g.x[0], g.y[0]], [g.x[1], g.y[0]], [g.x[1], g.y[1]], [g.x[0], g.y[1]]], role: 'ghost', label: g.t, labelAt: [(g.x[0] + g.x[1]) / 2, g.y[1] - 0.3] });
  return { id, view: 'diagram', width: 12, height: 8.2, caption, shapes: sh };
}

// 비용 그림: 방식마다 한 그루 만드는 시간(ms, 가로 막대)과 삼각형 수(천 개)
export function costFigure(id, caption, rows) {
  const sh = [], maxT = Math.max(...rows.map((r) => r.ms)), maxN = Math.max(...rows.map((r) => r.triFull));
  rows.forEach((r, i) => {
    const y = 7.2 - i * 1.15;
    sh.push({ kind: 'text', at: [0.1, y], text: `${r.id} ${r.short}`, anchor: 'start', size: 's' });
    const a = 2.6 + 3.6 * r.ms / maxT; sh.push({ kind: 'polygon', points: [[2.6, y - 0.22], [a, y - 0.22], [a, y + 0.22], [2.6, y + 0.22]], role: r.id === 'A' ? 'zone' : 'mass' });
    sh.push({ kind: 'text', at: [a + 0.1, y], text: `${r.ms} ms`, anchor: 'start', size: 's' });
    const b = 8.0 + 3.0 * r.triFull / maxN; sh.push({ kind: 'polygon', points: [[8.0, y - 0.22], [b, y - 0.22], [b, y + 0.22], [8.0, y + 0.22]], role: r.id === 'A' ? 'zone' : 'mass' });
    sh.push({ kind: 'text', at: [b + 0.1, y], text: `${(r.triFull / 1000).toFixed(1)}k`, anchor: 'start', size: 's' });
  });
  sh.push({ kind: 'text', at: [2.6, 8.0], text: '한 그루 만드는 시간', anchor: 'start', size: 's', role: 'note' }, { kind: 'text', at: [8.0, 8.0], text: '삼각형 수(잎 판 포함)', anchor: 'start', size: 's', role: 'note' });
  return { id, view: 'diagram', width: 12.4, height: 8.5, caption, shapes: sh };
}

export { METHODS, STYLES, makeTree, triangles, VIEWS, HOUSE };
