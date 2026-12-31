#!/usr/bin/env node
// #180 에서 그대로 복사(바꾼 곳 없음). 이 카드의 뷰어를 --viewer research/reports/2026-12-31-viewer-ground-background/viewer 로 준다.
// #161 품질 확인(#173 에서 복사, 바뀐 곳은 window.__T 한 줄): 재료 넷 × 방향 여덟 × (전체, 가까이)를 멈춘 상태에서 휴대폰 크기로 찍는다.
// 다음 GUI 카드도 이 스크립트를 그대로 돌린다. 찍은 그림은 사람이 직접 본다(기계로 센 값만으로 통과라고 하지 않는다).
//
// 사용법 (저장소 뿌리에서):
//   node research/reports/2026-12-29-color-viewer-quality/quality.mjs \
//     --viewer research/reports/2026-12-28-semi-real-color/viewer --tag before \
//     --viewer research/reports/2026-12-29-color-viewer-quality/viewer --tag after \
//     [--out <폴더>] [--lvl 3] [--mono] [--sheet]
//   --viewer 와 --tag 는 짝으로 여러 번 줄 수 있다. 짝마다 64장(재료 4 × 방향 8 × 거리 2)을 찍는다.
//   --mono   : 흑백/컬러 단추가 있는 뷰어(window.setMono)는 흑백으로도 한 벌 더 찍는다
//   --sheet  : 찍은 그림을 모아 접촉 인화(JPEG)를 만든다. 칸은 벽 한가운데를 원래 화소 그대로 잘라 낸 것이다(줄눈 얼룩이 보이게)
//   --merge a,b : 앞서 찍은 폴더들(shots.json)을 모아 접촉 인화만 만든다. 예: --merge /tmp/q-before,/tmp/q-after --sheet
//   --mats brick,metal --dirs 0,4 --dists whole : 일부만 빨리 찍는다(확인표는 모두 찍은 것으로 만든다)
//   --out    : 기본은 운영체제 임시 폴더의 archlang-quality. 원본 PNG 는 크므로 저장소에 넣지 않는다
//
// 화면 조건: 412 × 850, deviceScaleFactor 2.6 (12-28 회의에서 찍어 본 휴대폰 크기)
// 방향: 뷰어의 축측 시점(yaw -0.62, pitch 0.52)에서 45도씩 돌린 여덟. 0 이 처음 여는 시점이다.
// 가까이: 화면 크기를 3배로 키워 그린 뒤, 카메라에 가장 가까운 건물 모서리의 높이 14.4 m 자리를 휴대폰 한 화면만큼 잘라 낸다.
//   (뷰어에는 손가락 확대가 없다. 같은 그리기 코드가 화면 1 m 당 화소가 세 배일 때 어떻게 보이는지를 본다)
//
// three.js 에 대해: 이 뷰어(캔버스 2D)는 외부 파일을 받지 않는다. scripts/report/viewer3d.mjs 를 쓰는 뷰어를 찍을 때는
// 클라우드 세션에서 CDN 이 막히므로, 저장소 밖 임시 폴더에서 `npm pack three@0.158.0` 을 풀고
// --three <three.min.js 경로> 를 주면 page.route('**/three.min.js') 로 같은 판을 넣는다(CORS 머리 포함). 뷰어의 고정 판은 바꾸지 않는다.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = process.argv.slice(2), pairs = [], opt = { out: join(tmpdir(), 'archlang-quality'), lvl: 3, mono: false, sheet: false, three: null, merge: [], mats: null, dirs: null, dists: null };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--viewer') pairs.push({ dir: resolve(args[++i]) });
  else if (a === '--tag') pairs[pairs.length - 1].tag = args[++i];
  else if (a === '--out') opt.out = resolve(args[++i]);
  else if (a === '--lvl') opt.lvl = +args[++i];
  else if (a === '--three') opt.three = resolve(args[++i]);
  else if (a === '--mono') opt.mono = true;
  else if (a === '--sheet') opt.sheet = true;
  else if (a === '--mats') opt.mats = args[++i].split(',');
  else if (a === '--dirs') opt.dirs = args[++i].split(',').map(Number);
  else if (a === '--dists') opt.dists = args[++i].split(',');
  else if (a === '--merge') opt.merge = args[++i].split(',').map((d) => resolve(d));
}
if (!pairs.length && !opt.merge.length) { console.error('사용법: quality.mjs --viewer <폴더> --tag <이름> [...] [--out 폴더] [--mono] [--sheet]'); process.exit(1); }
pairs.forEach((p, i) => (p.tag ||= 'v' + i));
mkdirSync(opt.out, { recursive: true });

export const MATS = ['brick', 'concrete', 'metal', 'timber'], DIRS = [0, 1, 2, 3, 4, 5, 6, 7], DISTS = ['whole', 'close'];
const ZOOM = 3, VIEWPORT = { width: 412, height: 850 }, DSF = 2.6;

// 페이지 안에서 돈다. 뷰어의 전역(S, VIEW, MATERIALS, repaint, draw, camera, dot, EN, TREES, tree)을 쓴다
function shootInPage({ mat, dir, dist, lvl, mono, zoom }) {
  const cv = document.querySelector('#cv');
  cv.style.width = ''; cv.style.height = ''; cv.style.position = ''; cv.style.left = ''; cv.style.top = '';
  const W = cv.clientWidth, H = cv.clientHeight;
  S.mat = MATERIALS.findIndex((m) => m.id === mat); S.lvl = lvl; S.near = 0; S.shade = 1; S.skin = 1; S.seed = 3; S.sun = 124; S.view = '';
  S.yaw = -0.62 + dir * Math.PI / 4; S.pitch = 0.52; setSun();
  if (typeof window.setMono === 'function') window.setMono(!!mono);
  repaint();
  const Z = dist === 'close' ? zoom : 1;
  if (Z !== 1) { cv.style.width = W * Z + 'px'; cv.style.height = H * Z + 'px'; }
  draw(false);
  // 그리기와 같은 틀 잡기를 되풀이해 건물 모서리가 화면 어디에 오는지 구한다(main.js draw 의 전체 시점)
  const w = W * Z, h = H * Z, cam = camera(S.yaw, S.pitch), { r, u, f } = cam, pl = TREES.map(([i, x, y, k], n) => ({ t: tree(i, S.seed + n * 7, k), o: [x, y] }));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (p) => { const a = dot(p, r), b = dot(p, u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
  for (const x of EN.x) for (const y of EN.y) for (const z of [0, EN.top]) see([x, y, z]); for (const { t, o } of pl.slice(0, 9)) { see([o[0] - t.W * 0.45, o[1], t.H * 0.6]); see([o[0] + t.W * 0.45, o[1], t.H * 0.6]); see([...o, t.H]); see([...o, 0]); } see([-7, -5, 0]);
  let s = Math.min((w - 20) / (x1 - x0), (h - 44) / (y1 - y0)), T = { x: w / 2 - (x0 + x1) / 2 * s, y: h / 2 + (y0 + y1) / 2 * s };
  if (window.__T) { s = window.__T.s; T = window.__T; } // #173: 틀 잡기가 바뀐 뷰어는 그린 틀(window.__T)을 그대로 쓴다
  const P = (p) => [T.x + dot(p, r) * s, T.y - dot(p, u) * s];
  let best = null; for (const x of EN.x) for (const y of EN.y) { const d = dot([x, y, 0], f); if (!best || d < best.d) best = { d, p: [x, y] }; }
  // 가운데 벽: 카메라 쪽으로 가장 넓게 보이는 면의 한가운데, 높이 9 m
  const faces = [[0, -f[0], [EN.x[f[0] > 0 ? 0 : 1], (EN.y[0] + EN.y[1]) / 2]], [1, -f[1], [(EN.x[0] + EN.x[1]) / 2, EN.y[f[1] > 0 ? 0 : 1]]]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const corner = P([...best.p, EN.top - 4]), mid = P([...faces[0][2], 9]);
  // 가까이: 큰 캔버스를 화면에 고정하고 모서리가 휴대폰 한 화면의 가운데에 오게 민다(body 의 overflow-x:clip 을 피한다)
  if (Z !== 1) { const cx = Math.max(W / 2, Math.min(w - W / 2, corner[0])), cy = Math.max(H / 2, Math.min(h - H / 2, corner[1])); Object.assign(cv.style, { position: 'fixed', left: W / 2 - cx + 'px', top: H / 2 - cy + 'px' }); window.scrollTo(0, 0); draw(false); }
  const rect = cv.getBoundingClientRect();
  return { W, H, s, rect: { x: rect.x + window.scrollX, y: rect.y + window.scrollY, w: rect.width, h: rect.height }, corner, mid };
}

async function shoot(browser, pair) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DSF }), page = await ctx.newPage();
  if (opt.three) await page.route('**/three.min.js', (r) => r.fulfill({ body: readFileSync(opt.three), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(join(pair.dir, 'index.html')).href + '#brick-3-axon-0');
  await page.waitForFunction(() => window.__ready === true);
  const hasMono = await page.evaluate(() => typeof window.setMono === 'function'), modes = opt.mono && hasMono ? [0, 1] : [0], list = [];
  for (const mono of modes) for (const mat of opt.mats || MATS) for (const dir of opt.dirs || DIRS) for (const dist of opt.dists || DISTS) {
    const m = await page.evaluate(shootInPage, { mat, dir, dist, lvl: opt.lvl, mono, zoom: ZOOM });
    const name = `${pair.tag}${mono ? '-mono' : ''}-${mat}-d${dir}-${dist}.png`, R = m.rect;
    let clip;
    if (dist === 'whole') clip = { x: R.x, y: R.y, width: R.w, height: R.h };
    else clip = { x: 0, y: 0, width: m.W, height: m.H };
    await page.screenshot({ path: join(opt.out, name), clip });
    // 접촉 인화용: 벽 한가운데를 원래 화소 그대로 120 × 120 (CSS px)
    const c = m.mid, crop = dist === 'whole' ? { x: R.x + Math.max(60, Math.min(R.w - 60, c[0])) - 60, y: R.y + Math.max(60, Math.min(R.h - 60, c[1])) - 60, width: 120, height: 120 } : { x: m.W / 2 - 60, y: m.H / 2 - 60, width: 120, height: 120 };
    await page.screenshot({ path: join(opt.out, 'crop-' + name), clip: crop });
    list.push({ folder: opt.out, tag: pair.tag, mono, mat, dir, dist, file: name, crop: 'crop-' + name, pxPerM: +m.s.toFixed(2) });
  }
  await ctx.close();
  return { list, errors };
}

async function sheet(browser, all) {
  // 행: 재료 × 방향, 열: 짝(before/after) × 거리. 각 칸은 crop 그림(312 × 312 px)을 줄이지 않고 놓는다(줄이면 그 자체로 얼룩이 생긴다)
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } }), page = await ctx.newPage();
  const groups = [...new Set(all.map((e) => e.tag + (e.mono ? '-mono' : '')))];
  for (const mat of MATS) {
    const rows = DIRS.map((dir) => groups.flatMap((g) => DISTS.map((dist) => { const e = all.find((x) => x.tag + (x.mono ? '-mono' : '') === g && x.mat === mat && x.dir === dir && x.dist === dist); return e ? 'data:image/png;base64,' + readFileSync(join(e.folder || opt.out, e.crop)).toString('base64') : null; })));
    const cols = groups.flatMap((g) => DISTS.map((d) => `${g} ${d === 'whole' ? '전체' : '가까이'}`));
    const jpg = await page.evaluate(async ({ rows, cols, mat }) => {
      const cell = 312, head = 26, left = 34, k = document.createElement('canvas'); k.width = left + cols.length * (cell + 4); k.height = head + rows.length * (cell + 4); const c = k.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.fillStyle = '#191a19'; c.font = '13px sans-serif';
      cols.forEach((t, i) => c.fillText(t, left + i * (cell + 4) + 4, 17)); c.fillText(mat, 2, 17);
      for (let j = 0; j < rows.length; j++) { c.fillText('d' + j, 4, head + j * (cell + 4) + cell / 2); for (let i = 0; i < rows[j].length; i++) { if (!rows[j][i]) continue; const im = new Image(); im.src = rows[j][i]; await im.decode(); c.drawImage(im, left + i * (cell + 4), head + j * (cell + 4), cell, cell); } }
      return k.toDataURL('image/jpeg', 0.82);
    }, { rows, cols, mat });
    const file = join(opt.out, `sheet-${mat}.jpg`); writeFileSync(file, Buffer.from(jpg.split(',')[1], 'base64')); console.log('접촉 인화', file);
  }
  await ctx.close();
}

const browser = await chromium.launch(); const all = [];
for (const d of opt.merge) all.push(...JSON.parse(readFileSync(join(d, 'shots.json'), 'utf8')).map((e) => ({ ...e, folder: d }))); // 앞서 찍은 것을 다시 찍지 않고 모은다
for (const p of pairs) { if (!existsSync(join(p.dir, 'index.html'))) { console.error('없음', p.dir); continue; } const { list, errors } = await shoot(browser, p); all.push(...list); console.log(p.tag, list.length + '장', errors.length ? '오류 ' + errors.join(' | ') : '오류 없음'); }
writeFileSync(join(opt.out, 'shots.json'), JSON.stringify(all, null, 1));
if (opt.sheet) await sheet(browser, all);
await browser.close();
console.log('찍은 곳', opt.out);
