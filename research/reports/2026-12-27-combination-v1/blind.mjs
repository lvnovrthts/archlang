// #149 눈 가린 시험의 채점. 답(judgeA/B.json)은 칸 계산을 돌리기 전에 저장하고 해시를 적었다(hashes.json).
// 칸 쪽은 #136 combo.mjs 의 FORMS(12-26 커밋, 이 짝들의 답이 있기 전에 굳은 것)를 고치지 않고 쓴다.
// 맞춤: 계산 함께 ↔ 손 가능, 조건부 ↔ 조건부, 막음 ↔ 불가. 손 미정은 점수에서 빼고 따로 센다.
// 두 값 점수: "선다"(가능·조건부 ↔ 함께·조건부) / "안 선다"(불가 ↔ 막음).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute } from '../2026-12-26-combination-test/combo.mjs';
import { ORDER, POOL, poolCount, stratum } from './split.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const JUDGES = ['A', 'B'].map((j) => ({ id: j, ...JSON.parse(readFileSync(join(HERE, 'blind', `judge${j}.json`), 'utf8')) }));
const MAP = { 함께: '가능', 조건부: '조건부', 막음: '불가' };
const stands = (v) => (v === '가능' || v === '조건부' ? '선다' : v === '불가' ? '안 선다' : '미정');

export const ROWS = ORDER.map((p, i) => {
  const c = compute(p.pair[0], p.pair[1]);
  const comp = MAP[c.verdict];
  const hands = JUDGES.map((J) => J.answers.find((a) => a.n === i + 1));
  return { n: i + 1, key: p.key, pair: p.pair, stratum: p.stratum, comp, ckind: c.kind, clash: c.clash.map((x) => x.slot), hands };
});

export function score(rows, j) {
  const out = { n: 0, agree: 0, agree2: 0, undecided: 0, strict: 0, loose: 0, m: {} };
  const rank = { 가능: 0, 조건부: 1, 불가: 2 };
  for (const r of rows) {
    const h = r.hands[j].value;
    out.m[`${h}|${r.comp}`] = (out.m[`${h}|${r.comp}`] || 0) + 1;
    if (h === '미정') { out.undecided++; continue; }
    out.n++;
    if (h === r.comp) out.agree++;
    if (stands(h) === stands(r.comp)) out.agree2++;
    if (rank[r.comp] > rank[h]) out.strict++;
    if (rank[r.comp] < rank[h]) out.loose++;
  }
  return out;
}
const strata = Object.keys(poolCount);
export const byStratum = (j) => Object.fromEntries(strata.map((s) => [s, score(ROWS.filter((r) => r.stratum === s), j)]));
// 빈 짝 전체(1570)로 넓힌 어림: 층마다 맞힘 비율 × 층 크기
export function weighted(j) {
  const S = byStratum(j);
  let num = 0, den = 0;
  for (const s of strata) if (S[s].n) { num += (S[s].agree / S[s].n) * poolCount[s]; den += poolCount[s]; }
  return Math.round((num / den) * 1000) / 1000;
}
// 두 판정자 사이 맞음(네 값 그대로)과 코헨 카파
export function interJudge() {
  const V = ['가능', '조건부', '불가', '미정'];
  const n = ROWS.length;
  const same = ROWS.filter((r) => r.hands[0].value === r.hands[1].value).length;
  const pa = V.map((v) => ROWS.filter((r) => r.hands[0].value === v).length / n), pb = V.map((v) => ROWS.filter((r) => r.hands[1].value === v).length / n);
  const pe = pa.reduce((s, x, i) => s + x * pb[i], 0), po = same / n;
  return { n, same, kappa: Math.round(((po - pe) / (1 - pe)) * 1000) / 1000 };
}
// 두 판정자가 같은 값을 준 짝만으로 매긴 점수(합의 답)
export function consensus() {
  const rows = ROWS.filter((r) => r.hands[0].value === r.hands[1].value);
  return { rows: rows.length, ...score(rows, 0) };
}
export { POOL, poolCount, stratum };
