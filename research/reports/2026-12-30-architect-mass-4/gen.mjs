#!/usr/bin/env node
// #169 도판 생성 (#165 의 gen.mjs 를 그대로 옮김): models.mjs 의 네 칸 매스를 남서쪽 위 등각으로 투영해 보이는 면만 폴리곤으로 만들고,
// article.mjs 에 figures 와 등급 수를 더해 data.json 을 쓴다. 가려진 선은 그리지 않는다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { visible, keyhole, AXON } from './mass.mjs';
import { MODELS } from './models.mjs';
import { ARTICLE } from './article.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const poly = (points, role) => ({ kind: 'polygon', points: points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]), role });
function render(solids) {
  const out = [];
  for (const r of visible(solids, AXON)) {
    const t = r.f.tone, up = r.f.n[2] > 0.3;
    const role = t === 'zone' ? 'zone' : t === 'ghost' ? 'ghost' : up ? 'space' : 'mass';
    out.push(poly(r.holes.length ? keyhole(r.pts, r.holes) : r.pts, role));
    // 윗면은 테두리와 구멍 둘레를 선으로 따로 긋는다(#166 과 같음)
    if (role === 'space') for (const ring of [r.pts, ...r.holes]) out.push({ kind: 'polyline', points: [...ring, ring[0]].map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]), role: 'beyond' });
  }
  return out;
}
const bbox = (sh) => { const p = sh.flatMap((s) => s.points); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
const shift = (sh, dx, dy) => sh.map((s) => ({ ...s, points: s.points.map(([x, y]) => [+(x + dx).toFixed(2), +(y + dy).toFixed(2)]) }));

export function figureOf(id, key, caption) {
  const steps = MODELS[key]();
  // 유령(이전 상태)은 뒤에 깔고 그 위에 지금 매스를 그린다. 유령은 지금 매스에 가리지 않는 부분만 남긴다
  const drawn = steps.map(([title, solids, ghost]) => ({ title, sh: [...(ghost ? render([...ghost, ...solids]).filter((s) => s.role === 'ghost') : []), ...render(solids)] }));
  const boxes = drawn.map((d) => bbox(d.sh)), W = Math.max(...boxes.map((b) => b[2] - b[0])), H = Math.max(...boxes.map((b) => b[3] - b[1])), m = 0.04 * Math.max(W, H);
  const panels = drawn.map((d, i) => { const b = boxes[i]; return { title: d.title, width: +(W + 2 * m).toFixed(2), height: +(H + 2 * m).toFixed(2), shapes: shift(d.sh, m + (W - (b[2] - b[0])) / 2 - b[0], m - b[1]) }; });
  return { id, view: 'axon', units: 'm', wide: true, flow: true, panels, caption };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const art = structuredClone(ARTICLE);
  const n = (g) => art.claims.filter((c) => c.grade === g).length;
  art.summary = art.summary.map((l) => l.replace('{{counts}}', `주장 ${art.claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`));
  art.figures = art.figureList.map(([id, key, cap]) => figureOf(id, key, cap));
  delete art.figureList;
  writeFileSync(join(DIR, 'data.json'), JSON.stringify(art, null, 1) + '\n');
  console.log(`data.json: 도판 ${art.figures.length}, 칸 ${art.figures.reduce((s, f) => s + f.panels.length, 0)}, 도형 ${art.figures.reduce((s, f) => s + f.panels.reduce((t, p) => t + p.shapes.length, 0), 0)}`);
}
