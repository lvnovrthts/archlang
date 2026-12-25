// #136 짝 가르기. 칸을 적기 전에 고정한다: 판정된 짝 240 을 짝 이름의 FNV-1a 해시로 둘로 나눈다.
// 짝수 = 칸 짝(칸을 적을 때 읽는 짝), 홀수 = 시험 짝(칸을 다 적은 뒤에만 계산과 견준다).
export function fnv(s) { let h = 0x811c9dc5; for (const ch of Buffer.from(s, 'utf8')) { h ^= ch; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
export const pairKey = (x, y) => [x, y].sort().join(' | ');
export const side = (x, y) => (fnv(pairKey(x, y)) % 2 === 0 ? '칸' : '시험');
