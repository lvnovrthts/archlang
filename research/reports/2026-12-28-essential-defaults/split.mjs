// #156 새로 뽑은 벌. 칸 표 v1(커밋 f667d099)을 굳힌 뒤, 답을 받기 전에 고정한다(시드 "156|", FNV-1a).
// 빈 짝에는 v1 이 막음·조건부를 준 짝이 남지 않았다(모두 #124 손 판정 짝이거나 #149 의 56 에 있다). 그래서 벌을 둘로 뽑는다.
//   벌 N(새 빈 짝): #124 의 "빈" 짝에서 #136 CHECK20 과 #149 의 56 을 뺀 곳. 아무도 판정한 적 없는 짝.
//   벌 H(손 판정 짝): #124 가 손으로 판정한 240 짝. 눈 가린 판정자는 처음 보지만, #124·#136 의 손 판정이 있었고
//         칸 표를 적은 쪽(이 카드)이 그 일부를 읽은 적이 있어 완전히 새 짝은 아니다. 막음·조건부를 재려고 쓴다.
// 층: v1 계산의 값(막음 / 조건부 / 함께·기본값 바꿈 / 함께·맞물림 / 함께·상관없다). 층 이름은 판정자에게 주지 않는다.
// 층마다 해시 차례로 앞에서 뽑는다.
import { ALL, INPUT, fnv } from './combo2.mjs';

export const SEED = '156|';
export const QUOTA = {
  N: { 막음: 99, 조건부: 99, '기본값 바꿈': 99, 맞물림: 99, 상관없다: 16 },
  H: { 막음: 99, 조건부: 14, '기본값 바꿈': 8, 맞물림: 4, 상관없다: 4 },
};
export const stratum = (r) => (r.v1.verdict !== '함께' ? r.v1.verdict : r.v1.kind);
const used = new Set([...INPUT.check20, ...INPUT.order149.map((p) => p.key)]);
export const POOLS = {
  N: ALL.filter((r) => r.hand124 === '빈' && !used.has(r.key)),
  H: ALL.filter((r) => r.hand124 !== '빈'),
};
export const poolCount = Object.fromEntries(Object.entries(POOLS).map(([b, P]) => [b, Object.fromEntries(Object.keys(QUOTA[b]).map((s) => [s, P.filter((r) => stratum(r) === s).length]))]));
export const PICK = Object.entries(QUOTA).flatMap(([set, Q]) => Object.entries(Q).flatMap(([s, q]) =>
  POOLS[set].filter((r) => stratum(r) === s).sort((a, b) => fnv(SEED + a.key) - fnv(SEED + b.key) || (a.key < b.key ? -1 : 1)).slice(0, q).map((r) => ({ key: r.key, pair: r.pair, set, stratum: s })),
));
// 판정자에게 주는 차례: 벌과 층이 드러나지 않게 다른 시드로 섞는다
export const ORDER = [...PICK].sort((a, b) => fnv('156-order|' + a.key) - fnv('156-order|' + b.key));
