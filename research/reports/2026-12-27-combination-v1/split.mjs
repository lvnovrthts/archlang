// #149 눈 가린 시험의 짝 고르기. 판정을 받기 전에 고정한다(시드 "149|", FNV-1a).
// 고르는 곳: #124 표 1830 짝 가운데 손 판정이 없는 "빈" 짝. #136 의 칸 짝·시험 짝(판정된 240)과 #136 이 손으로 읽은 빈 짝 20(CHECK20)은 뺀다.
// 층: #136 칸 계산의 값으로 나눈다(막음 / 조건부 / 함께·맞물림 / 함께·상관없다). 층의 이름은 답 매기는 쪽에 주지 않는다.
// 층마다 해시 차례로 앞에서 뽑는다. 막음·조건부·맞물림은 남은 빈 짝을 모두 넣고(44), 상관없다(1526)는 12 만 뽑는다.
import { ALL, fnv, pairKey } from '../2026-12-26-combination-test/combo.mjs';
import { CHECK20 } from '../2026-12-26-combination-test/judge.mjs';

export const SEED = '149|';
export const QUOTA = { 막음: 24, 조건부: 2, 맞물림: 18, 상관없다: 12 }; // 앞 셋은 빈 짝 전부(전수), 상관없다만 표본
export const stratum = (r) => (r.comp === '막음' ? '막음' : r.comp === '조건부' ? '조건부' : r.ckind === '맞물림' ? '맞물림' : '상관없다');

const check20 = new Set(Object.keys(CHECK20));
export const POOL = ALL.filter((r) => r.hand === '빈' && !check20.has(r.key));
export const poolCount = Object.fromEntries(Object.keys(QUOTA).map((s) => [s, POOL.filter((r) => stratum(r) === s).length]));

export const PICK = Object.entries(QUOTA).flatMap(([s, q]) =>
  POOL.filter((r) => stratum(r) === s).sort((a, b) => fnv(SEED + a.key) - fnv(SEED + b.key) || (a.key < b.key ? -1 : 1)).slice(0, q).map((r) => ({ key: r.key, pair: r.pair, stratum: s })),
);
// 답 매기는 쪽에 주는 차례: 층이 드러나지 않게 다른 시드로 섞는다
export const ORDER = [...PICK].sort((a, b) => fnv('149-order|' + a.key) - fnv('149-order|' + b.key));
export { pairKey };
