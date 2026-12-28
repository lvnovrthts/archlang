// #159 눈으로 세기용 한 장 그림(콘택트 시트). node sheet.mjs <old|a|b> <출력 폴더> [시작=0] [수=24]
// 같은 축척으로 그리고 칸마다 번호를 단다. 이 그림을 보고 말이 안 되는 안을 손으로 센다(nonsense.json). PNG 는 커밋하지 않는다.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { facesOfFloors, facesOfCells, siteFace, frame } from './draw.mjs';
import { v1Population, oldPopulation } from './run.mjs';

// 세는 표본: v1 은 골격마다 하나씩(골격 i 의 치수 i % 5), #153 은 앞에서부터
export function countSample(items, isV1, n = 48) {
  if (!isV1) return items.slice(0, n);
  const out = []; for (let i = 0; i < n; i++) { const it = items.find((x) => x.s === i && x.g === i % 5) || items.find((x) => x.s === i); if (it) out.push(it); }
  return out;
}
const FILL = { T: '#f4f6f8', S: '#c9d2dc', W: '#e1e7ed' };
export function svgOf(it, isV1, scale, { W = 36, D = 30, Hmax = 30, label = '' } = {}) {
  const fr = frame(W, D, Hmax), w = (fr.u1 - fr.u0) * scale + 8, h = (fr.v1 - fr.v0) * scale + 8;
  const X = (u) => ((u - fr.u0) * scale + 4).toFixed(1), Y = (v) => (h - 4 - (v - fr.v0) * scale).toFixed(1);
  const site = isV1 ? siteFace(it.site.W, it.site.D) : siteFace(36, 30);
  const faces = isV1 ? facesOfFloors(it.floors) : facesOfCells(it.cells);
  const poly = (pts, st) => `<polygon points="${pts.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')}" style="${st}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(0)}" height="${h.toFixed(0)}" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}">${poly(site, 'fill:none;stroke:#aab;stroke-width:.8;stroke-dasharray:3 2')}${faces.map((f) => poly(f.pts, `fill:${FILL[f.face]};stroke:#334;stroke-width:.7;stroke-linejoin:round`)).join('')}${label ? `<text x="4" y="12" font-size="11" font-family="sans-serif">${label}</text>` : ''}</svg>`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [grp, outDir, start = '0', cnt = '24'] = process.argv.slice(2);
  const isV1 = grp !== 'old';
  const pop = isV1 ? v1Population(grp) : oldPopulation();
  const sample = countSample(pop.items, isV1).slice(+start, +start + +cnt);
  const cells = sample.map((it, k) => `<div class="c"><b>${+start + k + 1}</b>${svgOf(it, isV1, 4.2)}<small>${isV1 ? `${it.ideaName} · ${it.sups.join(',')} · ${it.n}층` : it.record.map((r) => r.act).join('>')}</small></div>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:8px;font:11px sans-serif}.g{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}.c{border:1px solid #ccd;padding:2px;position:relative}.c b{position:absolute;left:4px;top:2px;font-size:14px}.c small{display:block;line-height:1.2}</style><div class="g">${cells}</div>`;
  const f = `${outDir}/sheet-${grp}-${start}.html`; writeFileSync(f, html);
  const require = createRequire(import.meta.url), { chromium } = require('playwright');
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1500, height: 900 } });
  await pg.goto('file://' + f); await pg.screenshot({ path: f.replace('.html', '.png'), fullPage: true }); await b.close();
  console.log(f.replace('.html', '.png'));
}
