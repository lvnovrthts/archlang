// #98 같은 결과, 다른 기록. 3 m 칸의 모음으로 매스를 만들고, 조작 순서가 달라도 결과 칸이 같은지 본다.
const K = (x, y, z) => `${x},${y},${z}`;
export const block = (x, y, z, w, d, h) => { const s = new Set(); for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) for (let k = 0; k < h; k++) s.add(K(x + i, y + j, z + k)); return s; };
export const add = (...a) => new Set(a.flatMap((s) => [...s]));
export const cut = (a, b) => new Set([...a].filter((k) => !b.has(k)));
export const move = (a, dx, dy, dz) => new Set([...a].map((k) => { const [x, y, z] = k.split(',').map(Number); return K(x + dx, y + dy, z + dz); }));
// 곧은 띠(두께 d)를 자리마다 안쪽으로 직각으로 꺾는다. 띠의 길이는 변하지 않는다. out(i, j) 가 칸을 놓는다
export function fold(legs, d, P, u, n, out) { const s = []; for (const l of legs) { for (let a = 0; a < l; a++) for (let t = 0; t < d; t++) s.push([P[0] + u[0] * a + n[0] * t, P[1] + u[1] * a + n[1] * t]); P = [P[0] + u[0] * (l - 1) + n[0] * d, P[1] + u[1] * (l - 1) + n[1] * d]; [u, n] = [n, [-u[0], -u[1]]]; } return new Set(s.flatMap(([i, j]) => out(i, j))); }
const up = (h) => (i, j) => Array.from({ length: h }, (_, k) => K(i, j, k));
const deep = (d) => (i, k) => Array.from({ length: d }, (_, j) => K(i, j, k));
export const same = (a, b) => a.size === b.size && [...a].every((k) => b.has(k));
export const vol = (a) => a.size;

// ㄱ자. e = 처음 덩어리를 늘인 칸 수(동서로), t = 나중 조작의 높이를 더한 층 수
export const ELL = {
  덧붙이기: { steps: () => [block(0, 0, 0, 10, 4, 4)], make: ({ e = 0, t = 0 } = {}) => add(block(0, 0, 0, 10 + e, 4, 4), block(0, 4, 0, 4, 6, 4 + t)), say: '긴 덩어리 A 의 북쪽 변에 날개를 덧붙인다' },
  파내기: { steps: () => [block(0, 0, 0, 10, 10, 4)], make: ({ e = 0, t = 0 } = {}) => cut(block(0, 0, 0, 10 + e, 10, 4), block(4 + e, 4, 0 - t, 6, 6, 4 + t)), say: '네모 덩어리 A 의 북동 모서리를 뺀다' },
  꺾기: { steps: () => [block(-6, 0, 0, 16, 4, 4)], make: ({ e = 0 } = {}) => fold([10, 6 + e], 4, [9, 0], [-1, 0], [0, 1], up(4)), say: '긴 덩어리 A 를 북쪽으로 직각으로 꺾는다' },
  맞물리기: { steps: () => [block(0, 0, 0, 10, 4, 4)], make: ({ e = 0, t = 0 } = {}) => add(block(0, 0, 0, 10 + e, 4, 4), block(0, 0, 0, 4, 10, 4 + t)), say: '긴 덩어리 A 에 긴 덩어리 B 를 모서리에서 겹친다' },
};
export const SAME = [
  { id: 'ㄱ자', ways: Object.fromEntries(Object.entries(ELL).map(([k, v]) => [k, v.make()])) },
  { id: 'ㅁ자', ways: { '가운데 파내기': cut(block(0, 0, 0, 10, 10, 5), block(3, 3, 0, 4, 4, 5)), '판 넷 둘러 붙이기': add(block(0, 0, 0, 7, 3, 5), block(7, 0, 0, 3, 7, 5), block(3, 7, 0, 7, 3, 5), block(0, 3, 0, 3, 7, 5)), '긴 판 세 번 꺾기': fold([10, 7, 7, 4], 3, [0, 0], [1, 0], [0, 1], up(5)) } },
  { id: '문(門)자', ways: { '밑을 뚫기': cut(block(0, 0, 0, 6, 4, 9), block(2, 0, 0, 2, 4, 7)), '띠를 단면에서 접기': fold([9, 4, 7], 2, [0, 0], [0, 1], [1, 0], deep(4)), '두 동을 위에서 잇기': add(block(0, 0, 0, 2, 4, 9), block(4, 0, 0, 2, 4, 9), block(2, 0, 7, 2, 4, 2)) } },
  { id: '기단과 탑', ways: { '작은 것을 올려 쌓기': add(block(0, 0, 0, 10, 8, 2), block(3, 2, 2, 4, 4, 8)), '위를 둘러 깎기': cut(block(0, 0, 0, 10, 8, 10), cut(block(0, 0, 2, 10, 8, 8), block(3, 2, 2, 4, 4, 8))), '탑 발치에 낮은 날개 두르기': add(block(3, 2, 0, 4, 4, 10), block(0, 0, 0, 10, 2, 2), block(0, 6, 0, 10, 2, 2), block(0, 2, 0, 3, 4, 2), block(7, 2, 0, 3, 4, 2)) } },
  { id: '뜬 판', ways: { '한 층 들어올리기': move(block(0, 0, 0, 12, 4, 6), 0, 0, 1), '1층 비우기': cut(block(0, 0, 0, 12, 4, 7), block(0, 0, 0, 12, 4, 1)) } },
  { id: '계단꼴', ways: { '작아지는 것을 쌓기': add(block(0, 0, 0, 12, 4, 2), block(3, 0, 2, 9, 4, 2), block(6, 0, 4, 6, 4, 2)), '층마다 물러나게 빼기': cut(cut(block(0, 0, 0, 12, 4, 6), block(0, 0, 2, 3, 4, 4)), block(3, 0, 4, 3, 4, 2)), '높이 다른 것을 나란히 붙이기': add(block(0, 0, 0, 3, 4, 2), block(3, 0, 0, 3, 4, 4), block(6, 0, 0, 6, 4, 6)) } },
];
