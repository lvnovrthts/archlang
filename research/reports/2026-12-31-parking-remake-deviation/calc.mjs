// #178 계산: 사전 등록(split.json)대로 v0 을 조정용 장으로 재고, v1 으로 한 번 고친 뒤 조정용·시험용 장을 다시 잰다.
// 시험용 장은 v1 을 고친 뒤에만 잰다. 도면 그림을 보지 못해 글자가 주는 값만 잰다(#176-가).
import { readFileSync } from 'node:fs';
import { V0, V1, V2, ramp, generate, toTraced, measure, r2 } from './plan.mjs';
import { compare } from './overlay.mjs';

const DIR = new URL('.', import.meta.url).pathname;
export const split = JSON.parse(readFileSync(DIR + 'split.json', 'utf8'));

// 램프 수 규칙(규칙용 장에서): 400대 이상이면 둘(들고 남 나눔)
const nRamps = (P, n) => (n >= P.splitAt ? 2 : 1);

// 장마다 글자로 잴 수 있는 칸: 주 구간 물매, 램프 수, 맑은 높이, (높이가 적혀 있으면) 램프 길이
export function sheetRow(P, s) {
  const k = s.known;
  const out = { sheet: s.sheet, name: s.name };
  if (k.grad) {
    const top = Math.max(...k.grad);
    out.grad = { stated: k.grad, top, gen: P.g, diff: r2(P.g - top), uncertain: !!k.gradUncertain };
  }
  if (k.stalls) out.ramps = { gen: nRamps(P, k.stalls), text: k.rampText ?? k.ramps ?? null };
  if (k.clear) out.clear = { stated: k.clear, gen: P.clear, diff: r2(P.clear - k.clear) };
  if (k.drop) {
    const R = ramp(P, 'straight', k.drop, (k.stalls || 0) >= P.lane2At);
    // 적힌 물매가 램프 전체에 걸린다고 볼 때의 길이(추정): 가장 완만한 값과 가장 가파른 값
    const gs = k.grad || [];
    out.len = { drop: k.drop, gen: R.L, ifFlatAll: gs.length ? r2(k.drop / (Math.min(...gs) / 100)) : null, ifSteepAll: gs.length ? r2(k.drop / (Math.max(...gs) / 100)) : null };
  }
  return out;
}

export function run() {
  const res = { params: { v0: V0, v1: V1 } };
  // 1) 조정용 장: v0 → 고침 → v1
  res.tune = { v0: split.sets.tune.map((s) => sheetRow(V0, s)), v1: split.sets.tune.map((s) => sheetRow(V1, s)) };
  // 2) 시험용 장: v1 확정 뒤에 잰다(비교로 v0 도 같이)
  res.test = { v0: split.sets.test.map((s) => sheetRow(V0, s)), v1: split.sets.test.map((s) => sheetRow(V1, s)) };
  // 3) 규칙용 장의 물매(되먹임 확인용, 시험 아님)
  res.rules = split.sets.rules.map((s) => sheetRow(V0, s));

  // 4) 시험용 몽크스타운: 주차 면적 1,413 ㎡ 만 안다. 꼴을 모르니 세 비율로 만들어 대수를 잰다
  const mk = split.sets.test.find((s) => s.sheet === 'IE-320285').known;
  res.monk = [1, 1.5, 2].map((ar) => {
    const W = r2(Math.sqrt(mk.area * ar)), D = r2(mk.area / W);
    const row = { ar, site: [W, D] };
    for (const P of [V0, V1, V2]) {
      const g = generate(P, [W, D], { H: mk.drop });
      const m = g ? measure(toTraced(g.pick)) : null;
      row[P.name] = g ? { form: g.pick.R.label, stalls: g.pick.stalls.length, L: g.pick.R.L, open: g.pick.R.open, dead: m.dead, deadMax: m.deadMax, deadNoA: g.pick.deadNoA.length, coreDist: m.coreDist, tries: g.tries.map((p) => [p.R.label, p.stalls.length]) } : null;
    }
    return row;
  });

  // 5) 형식 고르기가 직선으로 몰리나: 가상 대지 35곳(대지 꼴만 바꿈, 도로 남쪽, 높이 3.5)
  const Ws = [24, 32, 40, 48, 56, 64, 72], Ds = [24, 32, 40, 48, 56];
  const tally = (P, forms) => {
    const c = { 직선: 0, '굽은 90°': 0, ㄷ자: 0, 못놓음: 0 };
    const picks = [];
    for (const W of Ws) for (const D of Ds) {
      const g = generate(P, [W, D], { H: P.H, forms });
      if (!g) { c.못놓음++; picks.push([W, D, '—', 0]); continue; }
      c[g.pick.R.label]++;
      picks.push([W, D, g.pick.R.label, g.pick.stalls.length]);
    }
    return { c, picks };
  };
  res.mix = { only170: tally(V0, ['straight']), v0: tally(V0), v1: tally(V1), v2: tally(V2), sites: Ws.length * Ds.length };

  // 6) 나란히·겹쳐 보기 틀: 도식 예 한 장
  const T = JSON.parse(readFileSync(DIR + 'traced/schematic-demo.json', 'utf8'));
  const cmp = compare(T, V2);
  res.demo = { site: cmp.site, rows: cmp.rows, mT: cmp.mT, mG: cmp.mG };
  return { res, cmp };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { res } = run();
  console.log(JSON.stringify({ tune: res.tune, test: res.test, monk: res.monk, mix: { only170: res.mix.only170.c, v0: res.mix.v0.c, v1: res.mix.v1.c, v2: res.mix.v2.c }, demo: res.demo.rows }, null, 1));
}
