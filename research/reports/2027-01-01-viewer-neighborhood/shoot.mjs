#!/usr/bin/env node
// #185 견주기와 재기. 이 폴더의 viewer/ 를 휴대폰 크기(412 × 850, 배율 2.6, #173·#180 과 같은 조건)에서 찍고 잰다.
// 사용법(저장소 뿌리에서, 전역 playwright 면 NODE_PATH=$(npm root -g)):
//   node research/reports/2027-01-01-viewer-neighborhood/shoot.mjs [--only measure,sheets,phone,time]
// 쓰는 것: measure.json(여덟 방향 값, 프레임 시간), shots/*.jpg(접촉 인화)
// 화면 조건은 #180 compare.mjs 와 같다: 축측(yaw -0.62, pitch 0.52)에서 45도씩 여덟 방향, 벽돌, 질감 3, 그림자 켬, 해 124도, 씨앗 3, 나무 적게.
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url), { chromium, devices } = require('playwright');
const here = (p) => fileURLToPath(new URL(p, import.meta.url)), only = (process.argv[process.argv.indexOf('--only') + 1] || 'measure,sheets,phone,time').split(',');
const VIEWER = pathToFileURL(here('./viewer/index.html')).href, OLD = pathToFileURL(here('../2026-12-31-viewer-ground-background/viewer/index.html')).href;
const RANGES = ['near', 'mid', 'far'], HOODS = ['mass', 'line', 'tint'], RN = { near: '좁게 24~38', mid: '중간 28~50', far: '넓게 34~68' }, HN = { mass: '흰 덩어리', line: '윤곽·층선', tint: '색·창', none: '이웃 없음' }, ON = { solid: '그대로', ghost: '옅게', foot: '바닥만' };
const browser = await chromium.launch(), errors = [];
const open = async (url, ctxOpt = { viewport: { width: 412, height: 850 }, deviceScaleFactor: 2.6 }) => { const ctx = await browser.newContext(ctxOpt), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e))); await page.goto(url); await page.waitForFunction(() => window.__ready === true); return page; };
// 한 장면을 멈춘 상태로 그린다
function setScene({ dir = 0, mono = 0, edge = 'wide', rng = 'mid', hood = 'line', occ = 'ghost', near = 0 }) {
  if (window.setHood) window.setHood({ edge, rng, hood, occ }); else window.setGround(edge === 'wide' ? 'slab' : edge, 'radial');
  S.yaw = -0.62 + dir * Math.PI / 4; S.pitch = 0.52; S.view = ''; S.shade = 1; S.skin = 1; S.seed = 3; S.sun = 124; setSun(); S.mat = 0; S.lvl = 3; S.near = near; S.bg = 'radial'; window.setMono(!!mono); window.setTrees('few'); repaint(); draw(false);
  const r = document.querySelector('#cv').getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
}
const shot = async (page, sc) => { const clip = await page.evaluate(setScene, sc); return (await page.screenshot({ clip })).toString('base64'); };
// 접촉 인화: cells[행][열] = png base64, 행·열 이름
async function sheet(file, cells, rows, cols, cell = 230) {
  const p = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  const jpg = await p.evaluate(async ({ cells, rows, cols, cell }) => {
    const im0 = new Image(); im0.src = 'data:image/png;base64,' + cells[0][0]; await im0.decode(); const ch = Math.round(cell * im0.height / im0.width), head = 24, left = rows.some((r) => r) ? 26 : 0, k = document.createElement('canvas');
    k.width = left + cols.length * (cell + 6); k.height = head + rows.length * (ch + 6); const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.fillStyle = '#191a19'; c.font = '14px sans-serif';
    cols.forEach((n, i) => c.fillText(n, left + i * (cell + 6) + 4, 17));
    for (let j = 0; j < rows.length; j++) { c.save(); c.translate(17, head + j * (ch + 6) + ch / 2 + 30); c.rotate(-Math.PI / 2); c.fillText(rows[j], 0, 0); c.restore(); for (let i = 0; i < cols.length; i++) { if (!cells[j][i]) continue; const im = new Image(); im.src = 'data:image/png;base64,' + cells[j][i]; await im.decode(); c.imageSmoothingQuality = 'high'; c.drawImage(im, left + i * (cell + 6), head + j * (ch + 6), cell, ch); c.strokeStyle = '#d8d9d3'; c.strokeRect(left + i * (cell + 6) + 0.5, head + j * (ch + 6) + 0.5, cell - 1, ch - 1); } }
    return k.toDataURL('image/jpeg', 0.78);
  }, { cells, rows, cols, cell });
  writeFileSync(here('./shots/' + file), Buffer.from(jpg.split(',')[1], 'base64')); console.log('접촉 인화', file); await p.context().close();
}
const M = existsSync(here('./measure.json')) ? JSON.parse(readFileSync(here('./measure.json'), 'utf8')) : {};
M.note = '412 × 850 화면(캔버스 412 × 459), 배율 2.6. s 는 화면 1 m 의 CSS px, house.w 는 집 실루엣 가로 몫, edgeStep 은 화면 끝 1 px 테두리에서 그림과 배경의 가장 큰 색 차(0~255), hoodCov 는 앞 이웃이 집 실루엣을 가린 몫(그린 알파로 무게), lines 는 선 굵기(CSS px)와 무게(굵기 × 진하기 × 알파). 프레임 시간은 헤드리스 Chromium(소프트웨어 그리기) 값이라 휴대폰의 절대값이 아니다.';

if (only.includes('measure')) {
  const page = await open(VIEWER), rows = [], met = async (sc) => { await page.evaluate(setScene, sc); return { ...sc, ...(await page.evaluate(() => window.__metrics())) }; };
  for (const mono of [0, 1]) for (const dir of [0, 1, 2, 3, 4, 5, 6, 7]) {
    rows.push(await met({ dir, mono, edge: 'slab', hood: 'none' }));
    for (const rng of RANGES) for (const hood of HOODS) rows.push(await met({ dir, mono, rng, hood, occ: 'ghost' }));
    for (const occ of ['solid', 'foot']) rows.push(await met({ dir, mono, rng: 'mid', hood: 'line', occ }));
  }
  M.rows = rows.map(({ dir, mono, edge, rng, hood, occ, s, house, edgeStep, hoodCov, lines, neighbors, front, over, treesCut, plantsCut, covered }) => ({ dir, mono, edge, rng: edge === 'slab' ? null : rng, hood, occ, s, w: house.w, edgeStep, hoodCov, lines, neighbors, front, over, treesCut, plantsCut, covered }));
  await page.context().close(); console.log('잰 행', rows.length);
}
if (only.includes('sheets')) {
  const page = await open(VIEWER);
  for (const mono of [0, 1]) { const cells = []; for (const rng of RANGES) { const row = []; for (const hood of HOODS) row.push(await shot(page, { dir: 0, mono, rng, hood })); cells.push(row); } await sheet(`grid-${mono ? 'mono' : 'color'}-d0.jpg`, cells, RANGES.map((r) => RN[r]), HOODS.map((h) => HN[h]), 220); }
  // 가리는 방향: 'solid' 에서 앞 이웃이 집을 가장 많이 가린 방향
  const rows = (M.rows || []).filter((r) => r.occ === 'solid' && r.mono === 0), worst = rows.sort((a, b) => b.hoodCov - a.hoodCov)[0]?.dir ?? 4; M.occDir = worst;
  { const cells = []; for (const mono of [0, 1]) { const row = []; for (const occ of ['solid', 'ghost', 'foot']) row.push(await shot(page, { dir: worst, mono, rng: 'mid', hood: 'line', occ })); cells.push(row); } await sheet(`occlude-d${worst}.jpg`, cells, ['컬러', '흑백'], ['그대로', '앞 이웃 옅게', '앞 이웃 바닥만'], 220); }
  // 여덟 방향: #180(두께 판) 과 추천(중간, 윤곽·층선, 옅게)
  for (const mono of [0, 1]) { const cells = []; for (const dir of [0, 1, 2, 3, 4, 5, 6, 7]) cells.push([await shot(page, { dir, mono, edge: 'slab', hood: 'none' }), await shot(page, { dir, mono, rng: 'mid', hood: 'line', occ: 'ghost' })]); await sheet(`dirs-${mono ? 'mono' : 'color'}.jpg`, cells, [0, 1, 2, 3, 4, 5, 6, 7].map((d) => 'd' + d), ['#180 두께 판', '#185 중간 · 윤곽·층선'], 180); }
  await page.context().close();
}
if (only.includes('phone')) {
  const cells = [[], []], cols = [];
  for (const [k, name] of [['Pixel 7', 'Pixel 7'], ['iPhone 13', 'iPhone 13']]) { const d = devices[k], page = await open(VIEWER, { ...d }); cols.push(name + ' 전체', name + ' 가까이');
    for (const mono of [0, 1]) for (const near of [0, 1]) cells[mono].push(await shot(page, { dir: 0, mono, near })); await page.context().close(); }
  await sheet('phone.jpg', cells, ['컬러', '흑백'], cols, 190);
}
if (only.includes('time')) {
  // 프레임 시간: 돌리는 동안(draw(true))과 멈춘 뒤(draw(false)). 데우기 2번 뒤 돌리기 12번, 멈춤 4번의 가운데값(ms)
  const out = [], med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  const time = async (page, sc) => page.evaluate(async (sc) => { const t = (f, n) => { const a = []; for (let i = 0; i < n; i++) { S.yaw += 0.02; const t0 = performance.now(); f(); a.push(performance.now() - t0); } return a; }; if (window.setHood) window.setHood(sc); else window.setGround('slab', 'radial'); window.setMono(!!sc.mono); repaint(); draw(true); draw(false); return { fast: t(() => draw(true), 12), still: t(() => draw(false), 4) }; }, sc);
  const page0 = await open(OLD); for (const mono of [0, 1]) { const r = await time(page0, { mono }); out.push({ what: '#180 두께 판', mono, fast: +med(r.fast).toFixed(1), still: +med(r.still).toFixed(1) }); } await page0.context().close();
  const page = await open(VIEWER);
  for (const mono of [0, 1]) for (const [edge, hood, rng] of [['slab', 'none', 'mid'], ['wide', 'none', 'mid'], ['wide', 'mass', 'mid'], ['wide', 'line', 'mid'], ['wide', 'tint', 'mid'], ['wide', 'tint', 'far']]) { const r = await time(page, { edge, hood, rng, occ: 'ghost', mono }); out.push({ what: `${edge} ${hood} ${rng}`, mono, fast: +med(r.fast).toFixed(1), still: +med(r.still).toFixed(1) }); }
  M.time = out; console.log(JSON.stringify(out)); await page.context().close();
}
writeFileSync(here('./measure.json'), JSON.stringify(M, null, 1) + '\n');
console.log(errors.length ? '오류 ' + [...new Set(errors)].join(' | ') : '오류 없음');
await browser.close();
