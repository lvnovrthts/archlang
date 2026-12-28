// results.json 의 칸마다 대표(엘리트)를 data.js 로 옮긴다. node variants/make.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { AXES } from '../axes.mjs';
const here = new URL('.', import.meta.url).pathname, R = JSON.parse(readFileSync(here + '../results.json', 'utf8'));
// 이름 가리기: 갑·을 중 어느 쪽이 (가)인지는 고정 씨앗으로 정하고 화면에서는 "이름 보기"를 누를 때만 보인다
const flip = (0x153 * 2654435761 >>> 0) % 2 === 1;
const pack = (list) => list.map((e) => ({ cell: e.cell, i: e.i, rec: e.record.map((s) => [s.act, s.at, +s.a.toFixed(2), +s.b.toFixed(2), +s.c.toFixed(2)]), v: e.cells.map((k) => k.split(',').map(Number)), m: { ...e.m, kpi: Object.fromEntries(Object.entries(e.m.kpi).map(([k, x]) => [k, +x.toFixed(3)])) } }));
const sets = { 가: { name: '(가) 치수만', items: pack(R.elites.가) }, 나다: { name: '(나)+(다) 꼬기', items: pack(R.elites.나다) } };
const out = { axes: AXES.A, 갑: flip ? sets.가 : sets.나다, 을: flip ? sets.나다 : sets.가 };
writeFileSync(here + 'data.js', `// 생성됨: variants/make.mjs\nconst DATA = ${JSON.stringify(out)};\n`);
console.log('갑 =', out.갑.name, out.갑.items.length, '/ 을 =', out.을.name, out.을.items.length);
