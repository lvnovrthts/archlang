#!/usr/bin/env node
// #152 재기: viewer/plate.html 을 헤드리스 Chromium 에서 열어 window.MEASURE() 를 부르고 results.json 에 쓴다.
// 저장소 의존성이 아닌 playwright 가 필요하다(클라우드 세션에는 깔려 있다). 사용법: node research/reports/2026-12-28-semi-real-color/measure.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const DIR = dirname(fileURLToPath(import.meta.url));
const req = createRequire(join(execSync('npm root -g').toString().trim(), 'x.js'));
const { chromium } = req('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1 });
await p.goto('file://' + join(DIR, 'viewer/plate.html') + '#measure'); await p.waitForFunction(() => typeof window.MEASURE === 'function');
const r = await p.evaluate(() => window.MEASURE());
const env = await p.evaluate(() => ({ materials: MATERIALS, levels: LEVELS, rule: RULE, screen: MATERIALS.map((m) => LEVELS.map((l) => { const c = paint(m, l); return { wall: c.wall, accent: c.accent, joint: c.joint, lch: toLch(c.wall), real: toLch(m.real) }; })) }));
await b.close();
const round = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v)));
writeFileSync(join(DIR, 'results.json'), JSON.stringify(round({ ...r, ...env, canvas: [560, 470], sampling: '화소 셋에 하나, OKLab' }), null, 1));
console.log('results.json', JSON.stringify(round(r.pairs)), JSON.stringify(round(r.levelPairs)));
