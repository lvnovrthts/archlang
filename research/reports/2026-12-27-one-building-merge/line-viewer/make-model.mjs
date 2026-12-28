#!/usr/bin/env node
// 기록 한 벌(../building.mjs)에서 선 그림체 뷰어가 쓸 자료를 뽑는다: 겉모양, 창, 층 줄, 외피를 벗긴 뼈대 상자.
// 사용법: node make-model.mjs  → model.js
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, GRID, PARAPET, build, r3 } from '../building.mjs';

const B = build(BASE), o = B.sk.off, inner = r3(-o + B.sk.total);
const model = {
  env: { x: [-o, r3(GRID.L + o)], y: [-o, r3(GRID.W + o)], roof: B.roof, top: r3(B.roof + PARAPET), inner },
  levels: [...B.levels.slice(1), B.roof],
  depth: B.sk.d,
  wins: B.wins.map((w) => ({ face: w.face, u: w.u, z: w.z.map((z) => r3(z + B.levels[w.floor - 1])) })),
  frame: B.boxes.filter((b) => ['column', 'beam', 'slab', 'drop', 'core'].includes(b.kind) && b.z[1] > 0.01).map((b) => ({ id: b.kind === 'column' || b.kind === 'core' ? b.kind : b.id, b: [...b.x, ...b.y, Math.max(0, b.z[0]), b.z[1]] })),
};
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'model.js'), `// make-model.mjs 가 만든 파일. 손으로 고치지 않는다.\nconst MODEL = ${JSON.stringify(model)};\n`);
console.log('창', model.wins.length, '뼈대', model.frame.length, '겉', model.env);
