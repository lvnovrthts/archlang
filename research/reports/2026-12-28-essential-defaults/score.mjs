// #156 다시 잰 점수. 칸 계산 v0(#136) 과 v1(이 카드) 을 같은 답 파일에 견준다.
// 벌 셋: S56 = #149 의 짝 56 과 답(이미 본 답이라 치우친다), N = 새 빈 짝, H = 손 판정이 있던 짝(판정자에게는 처음).
// 맞춤은 #149 blind.mjs 와 같다: 함께 ↔ 가능, 조건부 ↔ 조건부, 막음 ↔ 불가. 미정은 점수에서 빼고 따로 센다.
// 두 값 점수: "선다"(가능·조건부) / "안 선다"(불가).
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute, computeV0, INPUT, MAP } from './combo2.mjs';
import { ORDER } from './split.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(join(HERE, p), 'utf8'));
const stands = (v) => (v === '가능' || v === '조건부' ? '선다' : v === '불가' ? '안 선다' : '미정');
const RANK = { 가능: 0, 조건부: 1, 불가: 2 };

function rows(order, judges) {
  return order.map((p, i) => {
    const c1 = compute(...p.pair), c0 = computeV0(...p.pair);
    return { n: i + 1, key: p.key, pair: p.pair, set: p.set || 'S56', stratum: p.stratum, v0: MAP[c0.verdict], v1: MAP[c1.verdict], kind1: c1.kind, fix: c1.fix, steps: c1.steps, hands: judges.map((J) => J.answers.find((a) => a.n === i + 1)) };
  });
}
export const J149 = ['A', 'B'].map((j) => load(`blind149/judge${j}.json`));
export const R149 = rows(INPUT.order149, J149);
export const HAS156 = existsSync(join(HERE, 'blind', 'judgeA.json')) && existsSync(join(HERE, 'blind', 'judgeB.json'));
export const J156 = HAS156 ? ['A', 'B'].map((j) => load(`blind/judge${j}.json`)) : [];
export const R156 = HAS156 ? rows(ORDER, J156) : [];

export function score(list, j, comp = 'v1') {
  const o = { n: 0, agree: 0, agree2: 0, undecided: 0, strict: 0, loose: 0, m: {} };
  for (const r of list) {
    const h = r.hands[j].value, c = r[comp];
    o.m[`${h}|${c}`] = (o.m[`${h}|${c}`] || 0) + 1;
    if (h === '미정') { o.undecided++; continue; }
    o.n++;
    if (h === c) o.agree++;
    if (stands(h) === stands(c)) o.agree2++;
    if (RANK[c] > RANK[h]) o.strict++;
    if (RANK[c] < RANK[h]) o.loose++;
  }
  return o;
}
export function interJudge(list) {
  const V = ['가능', '조건부', '불가', '미정'], n = list.length;
  const same = list.filter((r) => r.hands[0].value === r.hands[1].value).length;
  const pa = V.map((v) => list.filter((r) => r.hands[0].value === v).length / n), pb = V.map((v) => list.filter((r) => r.hands[1].value === v).length / n);
  const pe = pa.reduce((s, x, i) => s + x * pb[i], 0), po = same / n;
  return { n, same, kappa: Math.round(((po - pe) / (1 - pe)) * 1000) / 1000 };
}
export const table = (list) => ({ v0: [0, 1].map((j) => score(list, j, 'v0')), v1: [0, 1].map((j) => score(list, j, 'v1')), ij: interJudge(list) });
