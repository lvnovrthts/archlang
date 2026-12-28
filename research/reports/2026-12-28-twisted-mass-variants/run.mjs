// #153 시험을 돌려 results.json 을 쓴다. node run.mjs
import { writeFileSync } from 'node:fs';
import { AXES, BASE, N, VOCAB_ORDER, bin } from './axes.mjs';
import { population, TWIST_NAMES, jaccard, normalize } from './gen.mjs';

const here = new URL('.', import.meta.url).pathname;
const cellsOf = (items, set) => { const g = Array.from({ length: 5 }, () => Array(5).fill(0)); for (const it of items) g[bin(it.m[AXES[set].y.id], AXES[set].y.edges)][bin(it.m[AXES[set].x.id], AXES[set].x.edges)]++; return g; };
const filled = (g) => g.flat().filter((v) => v > 0).length;
function spread(items) { // 서로 다른 모양 수와 짝마다 잰 자카드 거리의 평균(둘레 구석에 맞춰 겹침)
  const keys = new Set(items.map((i) => i.key)), S = items.map((i) => normalize(i.S)); let s = 0, n = 0;
  for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { s += jaccard(S[a], S[b]); n++; }
  return { shapes: keys.size, meanDist: +(s / n).toFixed(3) };
}
const sig = (rec) => rec.map((s) => `${s.act}@${s.at}`).join(' > ');
const recStr = (rec) => rec.map((s) => `${s.act}@${s.at}(${[s.a, s.b, s.c].map((v) => v.toFixed(3)).join(',')})`).join(' > ');
function summary(p) {
  const items = p.items, A = cellsOf(items, 'A'), B = cellsOf(items, 'B'), sp = spread(items);
  // 조합은 다른데 모양이 같은 것 / 조합은 같은데 모양이 다른 것
  const byShape = new Map(), bySig = new Map();
  for (const it of items) { (byShape.get(it.key) ?? byShape.set(it.key, new Set()).get(it.key)).add(recStr(it.record)); (bySig.get(sig(it.record)) ?? bySig.set(sig(it.record), new Set()).get(sig(it.record))).add(it.key); }
  const sameShapeDiffRec = [...byShape.values()].filter((s) => s.size > 1).reduce((t, s) => t + s.size, 0);
  const sigMulti = [...bySig.values()].filter((s) => s.size > 1).length;
  const kpi = (f) => { const v = items.map((i) => i.m.kpi[f]).sort((a, b) => a - b); return [v[0], v[Math.floor(v.length / 2)], v[v.length - 1]].map((x) => +x.toFixed(3)); };
  return {
    name: p.name, kind: p.kind, n: items.length, tries: p.tries, rejected: p.rejected, A, B, filledA: filled(A), filledB: filled(B), ...sp,
    records: new Set(items.map((i) => recStr(i.record))).size, sigs: bySig.size, sameShapeDiffRec, sigMulti,
    parts: items.filter((i) => i.m.parts > 1).length, kpi: { gfa: kpi('gfa'), sun: kpi('sun'), skin: kpi('skin'), open: kpi('open') },
  };
}

const t0 = Date.now(), res = { n: N, groups: {}, methods: {}, vocab: [], elites: {}, methodSamples: {} };
const main = { 가: population({ name: '가', kind: 'dims', base: BASE, n: N }), 나: population({ name: '나', kind: 'twist', base: BASE, n: N }), 다: population({ name: '다', kind: 'both', base: BASE, n: N }) };
for (const [k, p] of Object.entries(main)) res.groups[k] = summary(p);
for (const m of TWIST_NAMES) res.methods[m] = summary(population({ name: `방법-${m}`, kind: 'twist', base: BASE, methods: [m], n: N }));
for (let v = 1; v <= VOCAB_ORDER.length; v++) {
  const vocab = VOCAB_ORDER.slice(0, v), base = BASE.filter((s) => s.act === '놓기' || vocab.includes(s.act));
  const row = { v, vocab: vocab.at(-1), base: base.length };
  for (const kind of ['dims', 'twist', 'both']) { const s = summary(population({ name: `어휘${v}-${kind}`, kind, base, vocab, n: N })); row[kind] = { filledA: s.filledA, filledB: s.filledB, shapes: s.shapes, meanDist: s.meanDist }; }
  res.vocab.push(row);
}
// 씨앗 규칙의 이름만 바꿔 다섯 번 더 돌려 흔들림을 본다(무리 이름 뒤에 #r)
res.reps = {};
for (const [k, kind] of [['가', 'dims'], ['나', 'twist'], ['다', 'both']]) res.reps[k] = [1, 2, 3, 4, 5].map((r) => { const s = summary(population({ name: `${k}#${r}`, kind, base: BASE, n: N })); return { filledA: s.filledA, filledB: s.filledB, shapes: s.shapes, meanDist: s.meanDist }; });
for (const m of TWIST_NAMES) res.methodSamples[m] = population({ name: `방법-${m}`, kind: 'twist', base: BASE, methods: [m], n: 40 }).items.filter((it, j, a) => a.findIndex((o) => o.key === it.key) === j).slice(0, 4).map((it) => ({ i: it.i, record: it.record, cells: [...it.S], m: it.m }));
// 칸마다 대표 하나: 볕 비율이 가장 높은 안(고르는 데만 쓰고 거르지 않는다). 견주기 화면용
const elite = (items) => { const best = {}; for (const it of items) { const c = `${bin(it.m.hollow, AXES.A.y.edges)},${bin(it.m.scatter, AXES.A.x.edges)}`; if (!best[c] || it.m.kpi.sun > best[c].m.kpi.sun) best[c] = it; } return Object.entries(best).map(([c, it]) => ({ cell: c, i: it.i, record: it.record, cells: [...it.S], m: it.m })); };
res.elites = { 가: elite(main.가.items), 나다: elite([...main.나.items, ...main.다.items.map((x) => ({ ...x, i: 1000 + x.i }))]) };
// 그림용 표본: 무리마다 앞의 열둘
res.samples = Object.fromEntries(Object.entries(main).map(([k, p]) => [k, p.items.slice(0, 12).map((it) => ({ i: it.i, record: it.record, cells: [...it.S], m: it.m }))]));
res.ms = Date.now() - t0;
writeFileSync(here + 'results.json', JSON.stringify(res));
const g = res.groups; console.log(Object.values(g).map((s) => `${s.name}: A ${s.filledA} B ${s.filledB} shapes ${s.shapes} dist ${s.meanDist} tries ${s.tries} rej ${JSON.stringify(s.rejected)} recs ${s.records} sigs ${s.sigs} sameShape ${s.sameShapeDiffRec} sigMulti ${s.sigMulti} parts ${s.parts}`).join('\n'));
console.log(Object.values(res.methods).map((s) => `${s.name}: A ${s.filledA} B ${s.filledB} shapes ${s.shapes} dist ${s.meanDist} rej ${JSON.stringify(s.rejected)}`).join('\n'));
console.log(res.vocab.map((r) => `${r.v} ${r.vocab} base${r.base}: dims ${r.dims.filledA}/${r.dims.filledB}/${r.dims.shapes} twist ${r.twist.filledA}/${r.twist.filledB}/${r.twist.shapes} both ${r.both.filledA}/${r.both.filledB}/${r.both.shapes}`).join('\n'));
console.log(JSON.stringify(res.reps));
console.log('ms', res.ms);
