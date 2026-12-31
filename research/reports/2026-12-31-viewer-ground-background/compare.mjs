#!/usr/bin/env node
// #180 에서 복사: --ground <끝>,<배경> 과 --dirs 0,3 을 더했다(나머지는 #173 그대로).
// #173 같은 각도 견주기: 뷰어 여럿을 휴대폰 크기(412 × 850, 배율 2.6)에서 여덟 방향으로 찍고,
// 방향을 행, 뷰어를 열로 놓은 접촉 인화(JPEG)를 만든다. 찍은 그림은 사람이 직접 본다.
//
// 사용법 (저장소 뿌리에서, 전역 playwright 를 쓰면 NODE_PATH=$(npm root -g)):
//   node research/reports/2026-12-30-viewer-composition/compare.mjs \
//     --viewer research/reports/2026-12-27-one-building-merge/line-viewer --tag 148 \
//     --viewer <#161 뷰어 폴더> --tag 161 \
//     --viewer research/reports/2026-12-30-viewer-composition/viewer --tag 173 \
//     [--mono 0|1] [--trees few|many] [--out <폴더>] [--sheet <파일.jpg>] [--cell 300]
//   --mono 1 : 흑백/컬러 단추가 있는 뷰어(window.setMono)를 흑백으로 찍는다. #148 은 원래 흑백뿐이다
//   --trees  : 나무 적게/많게 단추가 있는 뷰어(window.setTrees)만 따른다
// 방향: 축측 시점(yaw -0.62, pitch 0.52)에서 45도씩 돌린 여덟. 0 이 처음 여는 시점이다(#161 quality.mjs 와 같다).
// 재료는 벽돌, 질감 정도 3(#161 이 처음 여는 상태). 그림자 켬, 해 124도, 씨앗 3.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2), pairs = [], opt = { out: join(tmpdir(), 'archlang-compare'), mono: 1, trees: null, sheet: null, cell: 300, ground: null, dirs: null };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--viewer') pairs.push({ dir: resolve(args[++i]) });
  else if (a === '--tag') pairs[pairs.length - 1].tag = args[++i];
  else if (a === '--out') opt.out = resolve(args[++i]);
  else if (a === '--mono') opt.mono = +args[++i];
  else if (a === '--trees') opt.trees = args[++i];
  else if (a === '--sheet') opt.sheet = resolve(args[++i]);
  else if (a === '--cell') opt.cell = +args[++i];
  else if (a === '--ground') opt.ground = args[++i].split(',');
  else if (a === '--dirs') opt.dirs = args[++i].split(',').map(Number);
}
if (!pairs.length) { console.error('사용법: compare.mjs --viewer <폴더> --tag <이름> [...]'); process.exit(1); }
mkdirSync(opt.out, { recursive: true });
// #173 뷰어의 재는 함수(hull 과 window.__metrics)를 글자 그대로 가져온다
const MAIN = readFileSync(new URL('./viewer/main.js', import.meta.url), 'utf8'), METRICS = 'var hull = ' + MAIN.match(/const hull = (.*);\n/)[1] + ';\n' + MAIN.slice(MAIN.indexOf('window.__metrics = '));
const VIEWPORT = { width: 412, height: 850 }, DSF = 2.6, DIRS = opt.dirs || [0, 1, 2, 3, 4, 5, 6, 7];

function shootInPage({ dir, mono, trees, ground }) {
  if (ground && typeof window.setGround === 'function') window.setGround(...ground);
  S.yaw = -0.62 + dir * Math.PI / 4; S.pitch = 0.52; S.view = ''; S.shade = 1; S.skin = 1; S.seed = 3; S.sun = 124; setSun();
  if ('mat' in S && typeof MATERIALS !== 'undefined') { S.mat = 0; S.lvl = 3; S.near = 0; }
  if (typeof window.setMono === 'function') window.setMono(!!mono);
  if (trees && typeof window.setTrees === 'function') window.setTrees(trees);
  if (typeof repaint === 'function') repaint();
  draw(false);
  const r = document.querySelector('#cv').getBoundingClientRect();
  return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
}

const browser = await chromium.launch(), shots = [];
for (const p of pairs) {
  p.tag ||= 'v' + pairs.indexOf(p);
  if (!existsSync(join(p.dir, 'index.html'))) { console.error('없음', p.dir); continue; }
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DSF }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // #148 뷰어는 코드가 블록 { } 안에 있어 전역에서 S, draw 가 보이지 않는다. 원본은 그대로 두고, 임시 폴더에 복사본을 만들어 블록 끝에 내보내는 한 줄을 붙인다
  let dir = p.dir, html = readFileSync(join(p.dir, 'index.html'), 'utf8');
  if (/<script>\s*\{/.test(html)) { dir = join(opt.out, 'src-' + p.tag); mkdirSync(dir, { recursive: true }); for (const f of readdirSync(p.dir)) if (/\.js$/.test(f)) copyFileSync(join(p.dir, f), join(dir, f)); writeFileSync(join(dir, 'index.html'), html.replace(/\}\s*<\/script>\s*<\/body>/, 'window.S = S; window.draw = draw; window.setSun = setSun;\n}\n</script>\n</body>')); }
  await page.goto(pathToFileURL(join(dir, 'index.html')).href);
  await page.waitForFunction(() => window.__ready === true);
  for (const dir of DIRS) {
    const clip = await page.evaluate(shootInPage, { dir, mono: opt.mono, trees: opt.trees, ground: opt.ground });
    // 구도 재기(window.__metrics). #161 처럼 없으면: #161 의 틀 잡기(main.js draw 의 전체 시점, quality.mjs 와 같은 식)로 틀을 다시 구해 #173 의 재는 함수를 넣는다
    const m = await page.evaluate((code) => {
      if (window.__own === undefined) window.__own = typeof window.__metrics === 'function';
      if (!window.__own && typeof TREES !== 'undefined' && typeof treeLines === 'function') {
        const cv = document.querySelector('#cv'), W = cv.clientWidth, H = cv.clientHeight, cam = camera(S.yaw, S.pitch), { r, u } = cam, pl = TREES.map(([i, x, y, k], n) => ({ t: tree(i, S.seed + n * 7, k), o: [x, y] }));
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (p) => { const a = dot(p, r), b = dot(p, u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
        for (const x of EN.x) for (const y of EN.y) for (const z of [0, EN.top]) see([x, y, z]); for (const { t, o } of pl.slice(0, 9)) { see([o[0] - t.W * 0.45, o[1], t.H * 0.6]); see([o[0] + t.W * 0.45, o[1], t.H * 0.6]); see([...o, t.H]); see([...o, 0]); } see([-7, -5, 0]);
        const s = Math.min((W - 20) / (x1 - x0), (H - 44) / (y1 - y0)); window.__T = { s, x: W / 2 - (x0 + x1) / 2 * s, y: H / 2 + (y0 + y1) / 2 * s, W, H };
        if (typeof window.__metrics !== 'function') (0, eval)(code);
      }
      return typeof window.__metrics === 'function' ? window.__metrics() : null;
    }, METRICS);
    const file = join(opt.out, `${p.tag}-${opt.mono ? 'mono' : 'color'}${opt.trees ? '-' + opt.trees : ''}${opt.ground ? '-' + opt.ground.join('-') : ''}-d${dir}.png`);
    await page.screenshot({ path: file, clip }); shots.push({ tag: p.tag, dir, file, m });
  }
  console.log(p.tag, errors.length ? '오류 ' + errors.join(' | ') : '오류 없음');
  await ctx.close();
}
if (opt.sheet) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } }), page = await ctx.newPage(), tags = pairs.map((p) => p.tag);
  const rows = DIRS.map((d) => tags.map((t) => { const e = shots.find((s) => s.tag === t && s.dir === d); return e ? 'data:image/png;base64,' + readFileSync(e.file).toString('base64') : null; }));
  const jpg = await page.evaluate(async ({ rows, tags, cell }) => {
    const im0 = new Image(); im0.src = rows[0][0]; await im0.decode(); const ch = Math.round(cell * im0.height / im0.width), head = 24, left = 30, k = document.createElement('canvas');
    k.width = left + tags.length * (cell + 6); k.height = head + rows.length * (ch + 6); const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.fillStyle = '#191a19'; c.font = '14px sans-serif';
    tags.forEach((t, i) => c.fillText('#' + t, left + i * (cell + 6) + 4, 17));
    for (let j = 0; j < rows.length; j++) { c.fillText('d' + j, 3, head + j * (ch + 6) + ch / 2); for (let i = 0; i < rows[j].length; i++) { if (!rows[j][i]) continue; const im = new Image(); im.src = rows[j][i]; await im.decode(); c.imageSmoothingQuality = 'high'; c.drawImage(im, left + i * (cell + 6), head + j * (ch + 6), cell, ch); c.strokeStyle = '#d8d9d3'; c.strokeRect(left + i * (cell + 6) + 0.5, head + j * (ch + 6) + 0.5, cell - 1, ch - 1); } }
    return k.toDataURL('image/jpeg', 0.8);
  }, { rows, tags, cell: opt.cell });
  writeFileSync(opt.sheet, Buffer.from(jpg.split(',')[1], 'base64')); console.log('접촉 인화', opt.sheet);
  await ctx.close();
}
writeFileSync(join(opt.out, `metrics-${opt.mono ? 'mono' : 'color'}${opt.trees ? '-' + opt.trees : ''}${opt.ground ? '-' + opt.ground.join('-') : ''}.json`), JSON.stringify(shots.map(({ tag, dir, m }) => ({ tag, dir, ...m })), null, 1));
await browser.close();
console.log('찍은 곳', opt.out);
