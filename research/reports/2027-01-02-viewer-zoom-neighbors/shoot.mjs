#!/usr/bin/env node
// #198 견주기와 재기. 이 폴더의 viewer/ 를 찍고 잰다. #185 shoot.mjs 를 고쳐 썼다.
// 사용법(저장소 뿌리에서, 전역 playwright 면 NODE_PATH=$(npm root -g)):
//   node research/reports/2027-01-02-viewer-zoom-neighbors/shoot.mjs [--only sweep,dirs,gesture,shots,time]
// 쓰는 것: measure.json, shots/*.jpg(접촉 인화)
// 재기 조건은 #185 와 같다: 412 × 850, 배율 2.6, 축측(yaw -0.62, pitch 0.52), 벽돌, 질감 3, 그림자 켬, 해 124도, 씨앗 3, 나무 적게.
// 휴대폰 스크린샷은 390 × 844, 배율 3(카드의 예).
// 이 뷰어는 캔버스 2D 라 three.js 를 받지 않는다(#185 와 같음). 그래서 page.route 로 넣을 것이 없다.
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const here = (p) => fileURLToPath(new URL(p, import.meta.url)), only = (process.argv[process.argv.indexOf('--only') + 1] || 'sweep,dirs,gesture,shots,time').split(',');
const VIEWER = pathToFileURL(here('./viewer/index.html')).href, V185 = pathToFileURL(here('../2027-01-01-viewer-neighborhood/viewer/index.html')).href, V180 = pathToFileURL(here('../2026-12-31-viewer-ground-background/viewer/index.html')).href;
const browser = await chromium.launch(), errors = [];
const MEAS = { viewport: { width: 412, height: 850 }, deviceScaleFactor: 2.6 }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const open = async (url, ctxOpt = MEAS) => { const ctx = await browser.newContext(ctxOpt), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e))); await page.goto(url); await page.waitForFunction(() => window.__ready === true); return page; };
const M = existsSync(here('./measure.json')) ? JSON.parse(readFileSync(here('./measure.json'), 'utf8')) : {};
M.note = '재기는 412 × 850 화면(캔버스 412 × 459), 배율 2.6, 스크린샷은 390 × 844, 배율 3. zoom 0 = 집이 화면을 채움, 1 = 동네 전체, home = 처음 시점. s 는 화면 1 m 의 CSS px, frame 은 화면이 잡는 원의 반지름(m), fade 는 흐림 시작·끝(m), neighbors 는 그린 이웃 수(화면 밖·흐림 밖 제외), alphaSum 은 그린 이웃의 진하기 합, edgeStep 은 화면 끝 1 px 테두리의 가장 큰 색 차(0~255), lines 는 선 굵기(CSS px)와 무게. 프레임 시간은 헤드리스 Chromium(소프트웨어 그리기) 값이라 휴대폰의 절대값이 아니다.';

// 한 장면을 멈춘 상태로 그린다
function setScene({ dir = 0, mono = 0, zoom, hood = 'mass', mix, occ = 'ghost', fast = false }) {
  window.setHood({ edge: 'wide', rng: 'zoom', hood, occ, zoom: zoom ?? ZOOM.home, ...(mix !== undefined ? { mix } : {}) });
  S.yaw = -0.62 + dir * Math.PI / 4; S.pitch = 0.52; S.view = ''; S.shade = 1; S.skin = 1; S.seed = 3; S.sun = 124; setSun(); S.mat = 0; S.lvl = 3; S.near = 0; S.bg = 'radial'; window.setMono(!!mono); window.setTrees('few'); repaint(); draw(fast);
  const r = document.querySelector('#cv').getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
}
const metr = async (page, sc) => { await page.evaluate(setScene, sc); return { ...sc, ...(await page.evaluate(() => { const m = window.__metrics(), HS = window.__hoodSet, R = rangeOf(); return { s: m.s, w: m.house.w, edgeStep: m.edgeStep, hoodCov: m.hoodCov, lines: m.lines, neighbors: m.neighbors, over: m.over, frame: +R.frame.toFixed(2), fade: R.fade.map((v) => +v.toFixed(2)), alphaSum: +[...HS.back, ...HS.front].reduce((a, n) => a + n.alpha, 0).toFixed(2), layers: window.__layers }; })) }; };
const shot = async (page, sc) => { const clip = await page.evaluate(setScene, sc); return (await page.screenshot({ clip })).toString('base64'); };
// 접촉 인화: cells[행][열] = png base64
async function sheet(file, cells, rows, cols, cell = 230) {
  const p = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  const jpg = await p.evaluate(async ({ cells, rows, cols, cell }) => {
    const im0 = new Image(); im0.src = 'data:image/png;base64,' + cells[0][0]; await im0.decode(); const ch = Math.round(cell * im0.height / im0.width), head = 24, left = rows.some((r) => r) ? 26 : 0, k = document.createElement('canvas');
    k.width = left + cols.length * (cell + 6); k.height = head + rows.length * (ch + 6); const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.fillStyle = '#191a19'; c.font = '14px sans-serif';
    cols.forEach((n, i) => c.fillText(n, left + i * (cell + 6) + 4, 17));
    for (let j = 0; j < rows.length; j++) { c.save(); c.translate(17, head + j * (ch + 6) + ch / 2 + 30); c.rotate(-Math.PI / 2); c.fillText(rows[j], 0, 0); c.restore(); for (let i = 0; i < cols.length; i++) { if (!cells[j][i]) continue; const im = new Image(); im.src = 'data:image/png;base64,' + cells[j][i]; await im.decode(); c.imageSmoothingQuality = 'high'; c.drawImage(im, left + i * (cell + 6), head + j * (ch + 6), cell, ch); c.strokeStyle = '#d8d9d3'; c.strokeRect(left + i * (cell + 6) + 0.5, head + j * (ch + 6) + 0.5, cell - 1, ch - 1); } }
    return k.toDataURL('image/jpeg', 0.8);
  }, { cells, rows, cols, cell });
  writeFileSync(here('./shots/' + file), Buffer.from(jpg.split(',')[1], 'base64')); console.log('접촉 인화', file); await p.context().close();
}
const ZS = [['가까이', 0], ['처음', null], ['멀리', 1]], HS2 = [['흰 덩어리', 'mass'], ['색·창', 'tint']];

if (only.includes('sweep')) {
  // 확대·축소를 0 → 1 로 스무 걸음: 화면 원, 흐림, 이웃 수, 진하기 합, 집 크기, 선 굵기, 화면 끝 끊김
  const page = await open(VIEWER), out = [];
  for (const mono of [0, 1]) for (const hood of ['mass', 'tint']) for (let i = 0; i <= 20; i++) { const r = await metr(page, { dir: 0, mono, hood, zoom: i / 20 }); out.push({ z: i / 20, mono, hood, s: r.s, w: r.w, frame: r.frame, fade: r.fade, neighbors: r.neighbors, alphaSum: r.alphaSum, edgeStep: r.edgeStep, house1: r.lines.house1, hoodMax: r.lines.hoodMax, houseW: r.lines.houseW, hoodW: r.lines.hoodW }); }
  M.sweep = out; M.home = await page.evaluate(() => ZOOM.home); await page.context().close(); console.log('걸음', out.length);
}
if (only.includes('dirs')) {
  // 세 단계 × 여덟 방향 × 그림 둘 × 흑백·컬러: 끊김, 선 위계, 앞 이웃 가림
  const page = await open(VIEWER), out = [];
  for (const mono of [0, 1]) for (const [zn, zoom] of ZS) for (const [, hood] of HS2) for (const dir of [0, 1, 2, 3, 4, 5, 6, 7]) { const r = await metr(page, { dir, mono, hood, zoom: zoom ?? undefined }); out.push({ zoom: zn, dir, mono, hood, s: r.s, edgeStep: r.edgeStep, hoodCov: r.hoodCov, over: r.over, neighbors: r.neighbors, house1: r.lines.house1, hoodMax: r.lines.hoodMax, houseW: r.lines.houseW, hoodW: r.lines.hoodW, layers: r.layers }); }
  M.dirs = out; await page.context().close(); console.log('방향 행', out.length);
}
if (only.includes('gesture')) {
  // 손짓: 휠, 두 손가락(합성 포인터), 단추, 두 번 두드리기
  const page = await open(VIEWER, PHONE), g = {};
  const Z = () => page.evaluate(() => +S.zoom.toFixed(3)), box = await page.locator('#cv').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  g.start = await Z();
  const wheel = (dy) => page.evaluate((dy) => document.querySelector('#cv').dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: 0, bubbles: true, cancelable: true })), dy);
  for (let k = 0; k < 3; k++) await wheel(80); await page.waitForTimeout(300); g.wheelOut = await Z();
  for (let k = 0; k < 6; k++) await wheel(-80); await page.waitForTimeout(300); g.wheelIn = await Z();
  const pinch = (d0, d1) => page.evaluate(({ cx, cy, d0, d1 }) => { const cv = document.querySelector('#cv'), ev = (type, id, x) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: cy, pointerType: 'touch', bubbles: true, isPrimary: id === 11 })); ev('pointerdown', 11, cx - d0 / 2); ev('pointerdown', 12, cx + d0 / 2); for (let k = 1; k <= 6; k++) { const d = d0 + (d1 - d0) * k / 6; ev('pointermove', 11, cx - d / 2); ev('pointermove', 12, cx + d / 2); } ev('pointerup', 11, cx - d1 / 2); ev('pointerup', 12, cx + d1 / 2); }, { cx, cy, d0, d1 });
  await page.evaluate(() => window.setZoom(ZOOM.home)); await pinch(120, 180); await page.waitForTimeout(200); g.pinchOpen15 = await Z();
  await page.evaluate(() => window.setZoom(ZOOM.home)); await pinch(180, 120); await page.waitForTimeout(200); g.pinchClose15 = await Z();
  await page.evaluate(() => { window.setZoom(ZOOM.home); ui(); }); await page.click('#zoom [data-z=out]'); await page.waitForTimeout(500); g.buttonOut = await Z(); await page.click('#zoom [data-z=in]'); await page.click('#zoom [data-z=in]'); await page.waitForTimeout(500); g.buttonIn2 = await Z();
  const tap2 = () => page.evaluate(({ cx, cy }) => { const cv = document.querySelector('#cv'), ev = (type) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 21, clientX: cx, clientY: cy, pointerType: 'touch', bubbles: true, isPrimary: true })); ev('pointerdown'); ev('pointerup'); ev('pointerdown'); ev('pointerup'); }, { cx, cy });
  await page.evaluate(() => { S.yaw = 1.3; S.pitch = 0.9; }); await tap2(); await page.waitForTimeout(800); g.doubleTap = await page.evaluate(() => ({ zoom: +S.zoom.toFixed(3), yaw: +S.yaw.toFixed(3), pitch: +S.pitch.toFixed(3) }));
  await page.click('#hood [data-d=tint]'); await page.waitForTimeout(600); g.mixEnd = await page.evaluate(() => +S.mix.toFixed(2));
  // 화면 전체(단추 포함) 한 장
  await page.click('#hood [data-d=mass]'); await page.waitForTimeout(700); writeFileSync(here('./shots/phone-ui.jpg'), await page.screenshot({ type: 'jpeg', quality: 78, fullPage: false }));
  M.gesture = g; console.log(JSON.stringify(g)); await page.context().close();
}
if (only.includes('shots')) {
  // 휴대폰 크기 열두 장: 확대 세 단계 × 그림 둘 × 흑백·컬러(처음 방향 d0, 멈춘 그림)
  const page = await open(VIEWER, PHONE), twelve = [];
  for (const mono of [0, 1]) { const cells = []; for (const [, hood] of HS2) { const row = []; for (const [zn, zoom] of ZS) { row.push(await shot(page, { dir: 0, mono, hood, zoom: zoom ?? undefined })); twelve.push(`${mono ? 'mono' : 'color'}-${hood}-${zn}`); } cells.push(row); } await sheet(`zoom-${mono ? 'mono' : 'color'}.jpg`, cells, HS2.map((h) => h[0]), ZS.map((z) => z[0]), 240); }
  M.twelve = twelve;
  // 섞이는 동안: mix 0, .25, .5, .75, 1(처음 확대)
  { const cells = []; for (const mono of [0, 1]) { const row = []; for (const mix of [0, 0.25, 0.5, 0.75, 1]) row.push(await shot(page, { dir: 0, mono, hood: 'mass', mix })); cells.push(row); } await sheet('mix.jpg', cells, ['컬러', '흑백'], ['0 흰 덩어리', '0.25', '0.5', '0.75', '1 색·창'], 170); }
  // 확대·축소 다섯 걸음(끊김 없이 넓어지나)
  { const cells = []; for (const hood of ['mass', 'tint']) { const row = []; for (const zoom of [0, 0.25, 0.5, 0.75, 1]) row.push(await shot(page, { dir: 0, mono: 0, hood, zoom })); cells.push(row); } await sheet('sweep.jpg', cells, ['흰 덩어리', '색·창'], ['z 0', '0.25', '0.5', '0.75', '1'], 170); }
  // 가리는 방향 d3, 세 단계, 색·창
  { const cells = [[]]; for (const [, zoom] of ZS) cells[0].push(await shot(page, { dir: 3, mono: 0, hood: 'tint', zoom: zoom ?? undefined })); await sheet('occlude-d3.jpg', cells, [''], ZS.map((z) => 'd3 ' + z[0]), 220); }
  // 돌리는 동안(빠른 그림)
  { const cells = [[]]; for (const [, zoom] of ZS) cells[0].push(await shot(page, { dir: 1, mono: 0, hood: 'tint', zoom: zoom ?? undefined, fast: true })); await sheet('fast.jpg', cells, [''], ZS.map((z) => '돌리는 중 ' + z[0]), 220); }
  await page.context().close();
}
if (only.includes('time')) {
  // 프레임 시간: #180, #185, #198 을 같은 브라우저·같은 기계에서 차례로 두 번 돌아 잰다. 데우기 뒤 돌리기 12번(draw(true)), 멈춤 4번(draw(false)). 두 번의 값을 모아 가운데값(ms)
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const run = (page, sc) => page.evaluate(async (sc) => { const t = (f, n) => { const a = []; for (let i = 0; i < n; i++) { S.yaw += 0.02; const t0 = performance.now(); f(); a.push(performance.now() - t0); } return a; };
    if (sc.v === 180) window.setGround('slab', 'radial'); else window.setHood(sc); window.setMono(!!sc.mono); S.yaw = -0.62; S.pitch = 0.52; S.view = ''; repaint(); draw(true); draw(false); draw(true); return { fast: t(() => draw(true), 12), still: t(() => draw(false), 4) }; }, sc);
  const cases = [[V180, { v: 180 }, '#180 두께 판'], [V185, { v: 185, edge: 'wide', rng: 'mid', hood: 'line', occ: 'ghost' }, '#185 중간 · 윤곽·층선'], [V185, { v: 185, edge: 'wide', rng: 'mid', hood: 'mass', occ: 'ghost' }, '#185 중간 · 흰 덩어리'], [V185, { v: 185, edge: 'wide', rng: 'mid', hood: 'tint', occ: 'ghost' }, '#185 중간 · 색·창'],
    [VIEWER, { v: 198, edge: 'wide', rng: 'zoom', hood: 'none', zoom: 0.455 }, '#198 처음 · 이웃 없음'], [VIEWER, { v: 198, edge: 'wide', rng: 'zoom', hood: 'mass', zoom: 0.455 }, '#198 처음 · 흰 덩어리'], [VIEWER, { v: 198, edge: 'wide', rng: 'zoom', hood: 'tint', zoom: 0.455 }, '#198 처음 · 색·창'],
    [VIEWER, { v: 198, edge: 'wide', rng: 'zoom', hood: 'tint', zoom: 0 }, '#198 가까이 · 색·창'], [VIEWER, { v: 198, edge: 'wide', rng: 'zoom', hood: 'tint', zoom: 1 }, '#198 멀리 · 색·창']];
  const acc = {};
  for (let round = 0; round < 2; round++) for (const mono of [0, 1]) { const pages = {}; for (const [url, sc, name] of cases) { pages[url] ||= await open(url); const r = await run(pages[url], { ...sc, mono }); const k = name + '|' + mono; acc[k] ||= { fast: [], still: [] }; acc[k].fast.push(...r.fast); acc[k].still.push(...r.still); } for (const p of Object.values(pages)) await p.context().close(); }
  M.time = Object.entries(acc).map(([k, v]) => { const [what, mono] = k.split('|'); return { what, mono: +mono, fast: +med(v.fast).toFixed(1), still: +med(v.still).toFixed(1), n: v.fast.length }; });
  console.log(JSON.stringify(M.time));
}
writeFileSync(here('./measure.json'), JSON.stringify(M, null, 1) + '\n');
console.log(errors.length ? '오류 ' + [...new Set(errors)].join(' | ') : '오류 없음');
await browser.close();
