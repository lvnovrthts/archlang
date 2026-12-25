// 시험 장면: 10 × 6 m 반 층 어긋난 집(house.mjs, 기록 49줄)의 마지막 줄 상태.
// 그리기용으로만 땅 덩어리(SOIL, 깊이 1.8 m)를 더한다. 기록 밖의 값이고 자른 면에서 흙 채움을 보이려는 것이다.
import { LOG, expand } from './house.mjs';

export const LAST = LOG.at(-1).n;
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];

export function scene() {
  const m = expand();
  const parts = m.parts.filter((p) => p.from <= LAST && (p.to === undefined || p.to >= LAST)).map(({ from, to, floor, solid, ...p }) => p);
  const soil = (o, z0, z1) => parts.push({ id: 'SOIL', label: '땅(그리기용)', info: '기록 밖. 자른 면에 흙을 보이려고 더한 덩어리', outline: o, z: [z0, z1], tone: 'ground' });
  for (const p of parts.filter((q) => q.id === 'L')) soil(p.outline, -1.8, -0.12);
  // 파낸 자리(house.mjs 의 pit: 축 2 - 0.1 ~ 축 4 + 0.1, 축 A - 0.1 ~ 축 B + 0.1) 바닥 아래. 동쪽 칸 가장 낮은 판 아랫면(-1.55) 밑
  const h = 0.1;
  soil(rect(m.X['2'] - h, m.Y.A - h, m.X['4'] + h, m.Y.B + h), -1.8, -1.55);
  soil(rect(0, -1.8, 10, 0), -1.8, -0.16);
  return { parts, levels: m.levels, X: m.X, Y: m.Y, rooms: m.rooms };
}
