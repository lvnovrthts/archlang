#!/usr/bin/env node
// cases.mjs(27채) + models.mjs(단계 그림) + details.mjs(한 칸 크게) + article.mjs(본문) → data.json
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './table.mjs';
import { CASES } from './cases.mjs';
import { STEPS } from './models.mjs'; // [도판, ...] stepFigure 의 결과
import { DETAILS } from './details.mjs'; // [도판, ...]
import { ARTICLE } from './article.mjs';
check(CASES);
const art = structuredClone(ARTICLE), n = (g) => art.claims.filter((c) => c.grade === g).length;
art.summary = art.summary.map((l) => l.replace('{{counts}}', `주장 ${art.claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`));
art.figures = [...STEPS, ...DETAILS, ...(ARTICLE.figures ?? [])];
const FIG = art.figures; delete art.figures;
const head = JSON.stringify(art, null, 1).slice(0, -2);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'data.json'), `${head},\n "figures": [\n${FIG.map((f) => JSON.stringify(f)).join(',\n')}\n ]\n}\n`);
console.log(`data.json: 도판 ${FIG.length}, 도형 ${FIG.reduce((s, f) => s + (f.panels ?? [f]).reduce((t, p) => t + p.shapes.length, 0), 0)}, 주장 ${art.claims.length}`);
