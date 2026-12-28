// #159 시험을 돌려 results.json 을 쓴다. node run.mjs
// 무리 셋을 같은 수(N)로 만든다: #153 의 방식((다) 꼬기 + 치수, 칸 매스), v1 첫 판(a), v1 고친 판(b). 축은 #153 의 두 벌을 그대로 쓴다.
import { writeFileSync } from 'node:fs';
import { skeleton, variant, why, IDEAS } from './gen.mjs';
import { rasterOf, rasterOfCells, measure } from './measure.mjs';
import { band } from './ranges.mjs';
import { AXES, BASE, bin } from '../2026-12-28-twisted-mass-variants/axes.mjs';
import { population } from '../2026-12-28-twisted-mass-variants/gen.mjs';

export const N = 250, SK = 50, PER = 5; // v1: 골격 50 × 치수 5
const here = new URL('.', import.meta.url).pathname;

export function v1Population(ver) {
  const items = [], rejected = { '부피 0': 0, '대지 밖': 0, '떠 있는 덩어리': 0, '꼬인 윤곽': 0 }; let tries = 0;
  for (let s = 0; s < SK; s++) {
    const sk = skeleton(ver, s); let got = 0;
    for (let j = 0; got < PER && j < 40; j++) {
      tries++;
      const m = variant(sk, j); let w = why(m), me = null;
      if (!w) { me = measure(rasterOf(m)); if (me.floating) w = '떠 있는 덩어리'; }
      if (w) { rejected[w]++; continue; }
      items.push({ ...m, me, g: got++ });
    }
  }
  return { items, tries, rejected };
}
export function oldPopulation() {
  const p = population({ name: '다', kind: 'both', base: BASE, n: N });
  return { items: p.items.map((it) => ({ i: it.i, record: it.record, cells: [...it.S], me: measure(rasterOfCells([...it.S])) })), tries: p.tries, rejected: p.rejected };
}
const grid5 = (items, set) => { const g = Array.from({ length: 5 }, () => Array(5).fill(0)); for (const it of items) g[bin(it.me[AXES[set].y.id], AXES[set].y.edges)][bin(it.me[AXES[set].x.id], AXES[set].x.edges)]++; return g; };
const filled = (g) => g.flat().filter((v) => v > 0).length;
const q = (arr) => { const v = arr.slice().sort((a, b) => a - b); return [v[0], v[Math.floor(v.length / 4)], v[Math.floor(v.length / 2)], v[Math.floor((3 * v.length) / 4)], v[v.length - 1]].map((x) => Math.round(x * 100) / 100); };
export function summary(p) {
  const it = p.items, A = grid5(it, 'A'), B = grid5(it, 'B');
  const pieces = it.reduce((s, x) => s + x.me.pieces, 0), thin = it.reduce((s, x) => s + x.me.thin, 0);
  const out = { n: it.length, tries: p.tries, rejected: p.rejected, A, B, filledA: filled(A), filledB: filled(B), pieces, thin, thinRatio: +(thin / pieces).toFixed(3), withThin: it.filter((x) => x.me.thin > 0).length,
    gfa: q(it.map((x) => x.me.gfa)), H: q(it.map((x) => x.me.H)), minWidth: q(it.map((x) => x.me.minWidth)) };
  if (it[0]?.idea) {
    out.ideas = Object.fromEntries(Object.keys(IDEAS).map((k) => [k, it.filter((x) => x.idea === k).length]));
    out.skeletons = new Set(it.map((x) => `${x.idea}|${x.sups.join(',')}`)).size;
    out.gfaErr = q(it.map((x) => (x.gfa - x.target) / x.target));
    out.floorsBand = it.reduce((t, x) => ((t[band('floors_above', x.n)] = (t[band('floors_above', x.n)] || 0) + 1), t), {});
    out.pairs = {}; for (const x of it) for (const s of x.sups) out.pairs[`${x.idea}+${s}`] = (out.pairs[`${x.idea}+${s}`] || 0) + 1;
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const P = { old: oldPopulation(), a: v1Population('a'), b1: v1Population('b1'), b: v1Population('b') };
  const res = { N, SK, PER, groups: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, summary(p)])), ms: 0 };
  res.ms = Date.now() - t0;
  writeFileSync(here + 'results.json', JSON.stringify(res, null, 1));
  for (const [k, s] of Object.entries(res.groups)) console.log(k, 'n', s.n, 'tries', s.tries, JSON.stringify(s.rejected), 'A', s.filledA, 'B', s.filledB, 'thin', s.thin, '/', s.pieces, s.thinRatio, 'withThin', s.withThin, 'gfa', s.gfa.join('·'), 'minW', s.minWidth.join('·'), s.skeletons ?? '', JSON.stringify(s.ideas ?? ''));
  console.log('ms', res.ms);
}
