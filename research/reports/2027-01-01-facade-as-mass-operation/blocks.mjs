// #183 한 덩어리 그림(F1~F4): 같은 덩어리(16 × 10 m, 4층 14.4 m, 칸 넷)에 건물 크기의 조작(위)과 층·창 크기의 조작(아래)을 준다.
// 위는 #171 의 이름, 아래는 겉의 조작 v0 의 이름. 치수는 예시값이다(추정).
import { M, Pz, front, win, bulge, rect, Zt } from './face.mjs';
import { rot } from './mass.mjs';

const W = 16, D = 10, H = 14.4, FH = 3.6, N = 4, BW = W / N;
const floors = [0, 1, 2, 3].map((k) => ({ z0: k * FH, z1: (k + 1) * FH, y1: D }));
const face = (o = {}) => front({ x0: 0, x1: W, y0: 0, floors, bays: N, T: o.T ?? 0.3, open: o.open ?? win({ w: 2.2 }) });
const body = () => [M(0, 0, W, D, 0, H)];
const bayX = (i) => [i * BW, (i + 1) * BW];

// 위: 건물 크기. [solids, ghost]
export const BIG = {
  뚫기: () => [[M(0, 0, W, D, FH, H), M(0, 0, 6, D, 0, FH), M(10, 0, W, D, 0, FH)], [M(6, 0, 10, D, 0, FH)]],
  파내기: () => [[M(0, 4, W, D, 0, H), M(6, 0, W, 4, 0, H), M(0, 0, 6, 4, 7.2, H)], [M(0, 0, 6, 4, 0, 7.2)]],
  '파내기(가운데)': () => [[M(0, 5, W, D, 0, H), M(0, 0, 5, 5, 0, H), M(11, 0, W, 5, 0, H), M(5, 0, 11, 5, 0, FH), M(5, 0, 11, 5, 10.8, H)], [M(5, 0, 11, 5, FH, 10.8)]],
  내밀기: () => [[M(0, 0, W, D, 0, 7.2), ...Zt([M(0, -3, W, D, 7.2, H)])], body()],
  덧붙이기: () => [[...body(), ...Zt([M(W, 3, W + 4, 7, 0, 7.2)])]],
  '내밀기(처마)': () => [[...body(), ...Zt([M(-2, -2, W + 2, D + 2, H, H + 0.5)])]],
  '열주 두르기': () => { const c = []; for (let x = 0; x <= W; x += 4) c.push(M(Math.min(x, W - 0.6), 0, Math.min(x, W - 0.6) + 0.6, 0.6, 0, H - 0.5)); for (let y = 4; y < D; y += 4) c.push(M(0, y, 0.6, y + 0.6, 0, H - 0.5)); return [[M(2.2, 2.2, W, D, 0, H - 0.5), M(0, 0, W, D, H - 0.5, H), ...Zt(c)]]; },
  '겉 굽이기': () => { const w = Array.from({ length: 17 }, (_, i) => [i, 1.1 + 1.1 * Math.sin((2 * Math.PI * i) / 5.33)]); return [[M(0, 2.2, W, D, 0, H), ...Zt([Pz([...w.map(([x, y]) => [x, +(2.2 - y).toFixed(3)]), [W, 2.2], [0, 2.2]].map(([x, y]) => [x, y]), 0, H, { smooth: true })])], body()]; },
  비틀기: () => [Zt([0, 1, 2, 3].map((k) => Pz(rot(rect(0, 0, W, D), k * 7, [W / 2, D / 2]), k * FH, (k + 1) * FH, { sep: true })))],
  감싸기: () => [[M(1.5, 1.5, W - 1.5, D, 0, H - 1.5), ...Zt([{ faces: [[[0, 0, H], [W, 0, H], [W, D, H], [0, D, H]], [[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]], [[0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]]], open: true }])]],
  '감싸기 + 덧붙이기': () => [[...body(), ...Zt([0, 1, 2, 3].map((k) => M(0, -3, W, 0, k * FH, (k + 1) * FH, { sep: true })))]],
};
// 아래: 층·창 크기. solids
export const SMALL = {
  '창 뚫기': () => face({ open: win({ w: 2.2, d: 0.25, tone: 'zone' }) }),
  '창 물리기': () => face({ T: 0.9, open: win({ w: 2.2, d: 0.8, tone: 'zone' }) }),
  '칸 파기': () => face({ T: 2, open: (k, i, a, b, z0, z1) => (k > 0 && (k + i) % 2 === 0 ? { u0: a + 0.25, u1: b - 0.25, v0: z0, v1: z1 - 0.35, d: 1.8, tone: 'zone' } : win({ w: 2.2 })(k, i, a, b, z0)) }),
  '바닥판 내밀기': () => [...face(), ...Zt([1, 2, 3].flatMap((k) => [M(0.2, -1.5, W - 0.2, 0, k * FH - 0.25, k * FH, { sep: true }), M(0.2, -1.5, W - 0.2, -1.4, k * FH, k * FH + 1.0, { sep: true })]))],
  '창 내밀기': () => [...face(), ...Zt([1, 2, 3].flatMap((k) => [0, 1, 2, 3].map((i) => { const c = (bayX(i)[0] + bayX(i)[1]) / 2; return M(c - 1.1, -0.6, c + 1.1, 0, k * FH + 0.5, k * FH + 2.9); })))],
  '판 내밀기': () => [...face(), ...Zt([M(0, -2.5, W, 0, FH - 0.35, FH - 0.05)])],
  '띠·벽기둥 돋우기': () => [...face(), ...Zt([...[1, 2, 3, 4].map((k) => M(0, -0.2, W, 0, k * FH - 0.3, k * FH, { sep: true })), ...[0, 1, 2, 3, 4].map((i) => { const x = Math.min(W - 0.4, Math.max(0, i * BW - 0.2)); return M(x, -0.2, x + 0.4, 0, 0, H - 0.3, { sep: true }); })])],
  '창 부풀리기': () => [...face({ open: (k, i, a, b, z0) => (k === 1 || k === 2 ? { u0: a + 0.6, u1: b - 0.6, v0: k === 1 ? z0 + 0.4 : z0, v1: k === 1 ? z0 + FH : z0 + 3.2, d: 0.3, tone: 'zone' } : win({ w: 2.2 })(k, i, a, b, z0)) }), ...[0, 1, 2, 3].map((i) => bulge(bayX(i)[0] + 0.6, bayX(i)[1] - 0.6, 0, FH + 0.4, 2 * FH + 3.2, 0.9))],
  '조각 돌리기': () => [...face({ open: (k, i, a, b, z0) => (k > 0 ? { u0: a + 0.3, u1: b - 0.3, v0: z0 + 0.3, v1: z0 + 3.3, d: 0.15 } : win({ w: 2.2 })(k, i, a, b, z0)) }), ...Zt(Array.from({ length: 20 }, (_, j) => { const x = 0.4 + j * 0.8, t = (j / 19) * 80; return Pz(rot(rect(x - 0.3, -0.75, x + 0.3, -0.69), t, [x, -0.72]), FH, H); }))],
  '겹 세우기': () => { const zs = []; for (let z = FH + 0.5; z < H - 0.1; z += 0.55) zs.push(z); return [...face({ open: (k, i, a, b, z0) => (k > 0 ? { u0: a + 0.3, u1: b - 0.3, v0: z0 + 0.3, v1: z0 + 3.3, d: 0.15 } : win({ w: 2.2 })(k, i, a, b, z0)) }), ...Zt([...zs.map((z) => M(0, -1.1, W, -0.8, z, z + 0.06)), ...[0, 1, 2, 3, 4].map((i) => { const x = Math.min(W - 0.12, i * BW); return M(x, -1.1, x + 0.12, 0, FH, H); })])]; },
  '겹방 두르기': () => [...face(), ...Zt([1, 2, 3].map((k) => M(0, -2.4, W, 0, k * FH, (k + 1) * FH, { sep: true }))), ...[0, 1, 2, 3].map((i) => { const x = 0.4 + i * ((W - 1.1) / 3); return M(x, -2.4, x + 0.3, -2.1, 0, FH); })],
  '겉 굽이기(면)': () => { const wave = (k) => [...Array.from({ length: 25 }, (_, j) => { const x = (W * j) / 24; return [+x.toFixed(3), +(-(1.2 + 0.8 * Math.sin((2 * Math.PI * x) / 8 + k * 1.2))).toFixed(3)]; }), [W, 0], [0, 0]]; return [...face(), ...Zt([1, 2, 3, 4].map((k) => Pz(wave(k), k * FH - 0.25, k * FH)))]; },
};
