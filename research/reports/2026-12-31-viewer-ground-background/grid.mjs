#!/usr/bin/env node
// #180 땅 끝 넷 × 배경 셋을 같은 각도로 찍어 접촉 인화(JPEG)를 만든다. 행 = 땅 끝, 열 = 배경.
// 사용법(저장소 뿌리에서, 전역 playwright 면 NODE_PATH=$(npm root -g)):
//   node research/reports/2026-12-31-viewer-ground-background/grid.mjs --dir 0 --mono 0 --sheet <파일.jpg> [--cell 300] [--trees few|many]
// 화면 조건은 compare.mjs 와 같다(412 × 850, 배율 2.6, 벽돌, 질감 약간, 그림자 켬, 해 124도, 씨앗 3).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const args = process.argv.slice(2), opt = { dir: 0, mono: 0, sheet: null, cell: 300, trees: 'few', crop: 0 };
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '--dir') opt.dir = +args[++i]; else if (a === '--mono') opt.mono = +args[++i]; else if (a === '--sheet') opt.sheet = args[++i]; else if (a === '--cell') opt.cell = +args[++i]; else if (a === '--trees') opt.trees = args[++i]; }
const EDGES = [['fade', '흐려짐'], ['disc', '둥근 판'], ['slab', '두께 판'], ['square', '반듯한 판']], BGS = [['flat', '한 색'], ['radial', '번짐'], ['grain', '종이 결']];
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 412, height: 850 }, deviceScaleFactor: 2.6 }), page = await ctx.newPage(), errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(pathToFileURL(fileURLToPath(new URL('./viewer/index.html', import.meta.url))).href); await page.waitForFunction(() => window.__ready === true);
const shots = [];
for (const [e] of EDGES) for (const [b] of BGS) {
  const clip = await page.evaluate(({ dir, mono, trees, e, b }) => { S.yaw = -0.62 + dir * Math.PI / 4; S.pitch = 0.52; S.view = ''; S.shade = 1; S.skin = 1; S.seed = 3; S.sun = 124; setSun(); S.mat = 0; S.lvl = 3; S.near = 0; window.setMono(!!mono); window.setTrees(trees); window.setGround(e, b); repaint(); draw(false); const r = document.querySelector('#cv').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, { ...opt, e, b });
  const m = await page.evaluate(() => window.__metrics());
  shots.push({ e, b, m, png: (await page.screenshot({ clip })).toString('base64') });
}
console.log(errors.length ? '오류 ' + errors.join(' | ') : '오류 없음');
console.log(JSON.stringify(shots.map(({ e, b, m }) => ({ e, b, s: m.s, houseW: m.house.w, ground: m.ground, treesCut: m.treesCut, plantsCut: m.plantsCut }))));
if (opt.sheet) {
  const p2 = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  const jpg = await p2.evaluate(async ({ shots, cell, EDGES, BGS }) => {
    const im0 = new Image(); im0.src = 'data:image/png;base64,' + shots[0].png; await im0.decode(); const ch = Math.round(cell * im0.height / im0.width), head = 26, left = 30, k = document.createElement('canvas');
    k.width = left + BGS.length * (cell + 6); k.height = head + EDGES.length * (ch + 6); const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.fillStyle = '#191a19'; c.font = '15px sans-serif';
    BGS.forEach(([, n], i) => c.fillText(n, left + i * (cell + 6) + 4, 18));
    for (let j = 0; j < EDGES.length; j++) { c.save(); c.translate(18, head + j * (ch + 6) + ch / 2 + 24); c.rotate(-Math.PI / 2); c.fillText(EDGES[j][1], 0, 0); c.restore(); for (let i = 0; i < BGS.length; i++) { const sh = shots.find((s) => s.e === EDGES[j][0] && s.b === BGS[i][0]), im = new Image(); im.src = 'data:image/png;base64,' + sh.png; await im.decode(); c.imageSmoothingQuality = 'high'; c.drawImage(im, left + i * (cell + 6), head + j * (ch + 6), cell, ch); c.strokeStyle = '#d8d9d3'; c.strokeRect(left + i * (cell + 6) + 0.5, head + j * (ch + 6) + 0.5, cell - 1, ch - 1); } }
    return k.toDataURL('image/jpeg', 0.82);
  }, { shots: shots.map(({ e, b, png }) => ({ e, b, png })), cell: opt.cell, EDGES, BGS });
  writeFileSync(opt.sheet, Buffer.from(jpg.split(',')[1], 'base64')); console.log('접촉 인화', opt.sheet);
}
await browser.close();
