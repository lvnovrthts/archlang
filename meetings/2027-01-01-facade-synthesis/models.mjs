// 같은 근생 덩어리(14 × 10 m, 4층, 층 높이 3.6 m) 하나에 여덟 태도를 세 칸씩. 치수는 예시.
import { box, openBox, wall, prism, grid, lines, Z, rect, stepFigure } from './facade.mjs';
const W = 14, D = 10, FH = 3.6, H = FH * 4, B = 3.5, F = [0, 1, 2, 3], I = [0, 1, 2, 3];
const z = (k) => k * FH;
const hole = (i, k, o = {}) => { const w = o.w ?? 1.9, h = o.h ?? 2.1, s = o.s ?? 0.8; return { u: i * B + (B - w) / 2, z: z(k) + s, w, h, depth: o.d ?? 0.15, back: o.back ?? 'glass', tone: o.tone }; };
const shop = (i, o = {}) => hole(i, 0, { w: 2.7, h: 2.7, s: 0.15, ...o });
const all = (fn) => F.flatMap((k) => I.map((i) => (k === 0 ? shop(i) : fn(i, k)))).filter(Boolean);
const B0 = () => box(0, 0, W, D, 0, H);
const sep = (l) => l.map((s) => ({ ...s, sep: true }));
// 1 정갈
const nb = [box(-7.5, 0, 6.6, D, 0, z(3))];
const recv = lines([...[1, 2, 3].map((k) => [[0, -0.01, z(k)], [W, -0.01, z(k)]]), ...[1, 2, 3].map((i) => [[i * B, -0.01, 0], [i * B, -0.01, H]])], 'accent');
const ribs = [...[1, 2, 3, 4].map((k) => box(0, -0.12, W, 0.12, z(k) - 0.3, z(k))), ...[0, 1, 2, 3, 4].map((i) => box(Math.min(W - 0.45, Math.max(0, i * B - 0.22)), -0.12, 0.45, 0.12, 0, H - 0.3))];
const a1 = [[ '선을 받는다', [B0(), recv]], ['고른 칸을 새긴다', [openBox(0, 0, W, D, 0, H, { S: all((i, k) => hole(i, k)) }), ...Z(ribs)]],
  ['한 층만 바꾼다', [openBox(0, 0, W, D, 0, H, { S: all((i, k) => hole(i, k, k === 2 ? { w: 2.8, tone: 'zone' } : {})) }), ...ribs]]];
// 2 스크린
const glassF = (o = {}) => openBox(0, 0, W, D, 0, H, { S: F.flatMap((k) => I.map((i) => ({ u: i * B + 0.12, z: z(k) + 0.3, w: B - 0.24, h: 3.0, depth: 0.25, tone: o.tone }))) });
const fins = (xs, tone) => xs.map((x) => box(x, -1.15, 0.12, 0.3, z(1), H, { tone }));
const even = Array.from({ length: 24 }, (_, i) => i * (W - 0.12) / 23);
const dens = (() => { const r = []; let x = 0; while (x < W - 0.12) { r.push(x); const t = x / W; x += 0.34 + 0.85 * Math.exp(-(((t - 0.62) / 0.2) ** 2)); } return r; })();
const rails = (tone) => [z(1), z(2), z(3), H - 0.1].map((q) => box(0, -1.15, W, 1.15, q, q + 0.1, { tone }));
const a2 = [['벽을 걷는다', [glassF({ tone: 'zone' })]], ['1 m 앞에 겹을 건다', [glassF(), ...Z([...rails(), ...fins(even)])]], ['살 간격만 바꾼다', [glassF(), ...rails(), ...Z(fins(dens))]]];
// 3 무거움
const big = { u: B + 0.3, z: z(1) + 0.5, w: 2 * B - 0.6, h: 2 * FH - 1, depth: 1.3, back: 'glass' }, door = { u: 0.9, z: 0, w: 3.2, h: 3.0, depth: 1.3, back: 'glass' }, tiny = { u: 11.7, z: z(3) + 1.2, w: 1.0, h: 1.0, depth: 1.3, back: 'glass' };
const T = (h) => ({ ...h, tone: 'zone' });
const shallow = (h) => ({ ...h, depth: 0.1 });
const courses = (() => { const s = []; const hs = [big, door, tiny]; for (let q = 0.6; q < H - 0.1; q += 0.6) { let cur = [[0, W]]; for (const h of hs) if (q > h.z - 1e-3 && q < h.z + h.h + 1e-3) cur = cur.flatMap(([a, b]) => [[a, Math.min(b, h.u)], [Math.max(a, h.u + h.w), b]].filter(([x, y]) => y - x > 0.05)); cur.forEach(([a, b]) => s.push([[a, -0.005, q], [b, -0.005, q]])); s.push([[-0.005, 0, q], [-0.005, D, q]]); } return lines(s, 'note'); })();
const a3 = [['셋만 크게 비운다', [openBox(0, 0, W, D, 0, H, { S: [big, door, tiny].map(shallow).map(T) })]], ['유리를 깊이 물린다', [openBox(0, 0, W, D, 0, H, { S: [big, door, tiny].map(T) })]], ['한 재료의 켜로 묶는다', [openBox(0, 0, W, D, 0, H, { S: [big, door, tiny] }), courses]]];
// 4 투명
const slabs = (o) => [1, 2, 3, 4].map((k) => box(0, 0, W, D, z(k) - 0.3, z(k), o)), cols = (o) => F.flatMap((k) => [1.4, 5, 8.7, 12.3].flatMap((x) => [box(x, 1.3, 0.3, 0.3, z(k), z(k + 1) - 0.3, { ...o, sep: true }), box(x, D - 1.6, 0.3, 0.3, z(k), z(k + 1) - 0.3, { ...o, sep: true })])), core = (o) => F.map((k) => box(5.6, 3.6, 3.4, 3.4, z(k), z(k + 1) - 0.3, { ...o, sep: true }));
const clear = { faces: [0, 1, 2, 3].flatMap((k) => [...I.map((i) => ({ pts: [[i * B, -0.02, z(k)], [(i + 1) * B, -0.02, z(k)], [(i + 1) * B, -0.02, z(k + 1) - 0.3], [i * B, -0.02, z(k + 1) - 0.3]], tone: 'clear' })), ...[0, 1, 2].map((j) => ({ pts: [[-0.02, D - j * D / 3, z(k)], [-0.02, D - (j + 1) * D / 3, z(k)], [-0.02, D - (j + 1) * D / 3, z(k + 1) - 0.3], [-0.02, D - j * D / 3, z(k + 1) - 0.3]], tone: 'clear' }))]) };
const rods = (o) => Array.from({ length: 27 }, (_, j) => z(1) + 0.15 + j * 0.39).filter((q) => { const t = (q % FH); return t < 1.0 || t > 2.3; }).map((q) => box(0, -0.6, W, 0.08, q, q + 0.08, o));
const a4 = [['벽의 일을 안으로 옮긴다', [...slabs(), ...Z([...cols(), ...core()])]], ['유리만 남긴다', [...slabs({}), ...cols(), ...core(), clear]], ['눈높이만 비운 가는 겹', [...slabs(), ...cols(), ...core(), clear, ...Z(rods())]]];
// 5 볼륨: 오른쪽 위 모서리를 파고, 같은 손이 칸과 창으로
const cutB = (o = {}) => { const S = o.S ?? [], S2 = o.S2 ?? [], x1 = 2 * B; return [{ ...openBox(0, 0, W, D, 0, z(2), { S }), ...(o.t ? {} : {}) }, openBox(0, 0, x1, D, z(2), H, { S: S2 }), { ...box(x1, 4.2, W - x1, D - 4.2, z(2), H), tone: o.tone }]; };
const plainLow = [0, 1, 2, 3].map((i) => shop(i));
const dug = [0].map((i) => ({ u: i * B + 0.3, z: z(1) + 0.02, w: B - 0.6, h: FH - 0.4, depth: 1.8, back: 'glass', tone: 'zone' }));
const dug2 = [{ u: B + 0.3, z: z(3) + 0.02, w: B - 0.6, h: FH - 0.4, depth: 1.8, back: 'glass', tone: 'zone' }];
const nt = (l) => l.map((h) => ({ ...h, tone: undefined }));
const tubeWin = (x, w, k, d, h = 2.9) => ({ ...wallBox(x, -d, w, d, z(k) + 0.3, z(k) + 0.3 + h), sep: true });
function wallBox(x, y, w, d, z0, z1) { return openBox(x, y, w, d, z0, z1, { S: [{ u: 0.18, z: z0 + 0.18, w: w - 0.36, h: z1 - z0 - 0.36, depth: 0.25, back: 'glass' }] }); }
const a5 = [['덩어리를 판다', cutB({ S: plainLow, tone: 'zone' })], ['같은 손으로 칸을 판다', cutB({ S: [...plainLow, ...dug], S2: dug2 })], ['창 하나만 크게 내민다', [...cutB({ S: [...plainLow, ...nt(dug)], S2: nt(dug2) }), ...Z([tubeWin(2 * B + 0.5, 2 * B - 1, 1, 1.5)])]]];
// 6 표면: 같은 조각을 깔고 내민 깊이만 자리마다
const PW = W / 12, PH = 1.2, rows = 12;
const inOpen = (c, r) => (r < 3 && c >= 2 && c < 5);
const tile = (fn, brk, tone) => { const o = []; for (let r = 0; r < rows; r++) for (let c = 0; c < 12; c++) { if (brk && inOpen(c, r)) continue; const d = fn(c, r); o.push({ ...box(c * PW + 0.04, -d, PW - 0.08, d, r * PH + 0.04, (r + 1) * PH - 0.04), sep: true, tone }); } return o; };
const wave = (c, r) => 0.1 + 0.55 * (0.5 + 0.5 * Math.sin(c * 0.62 - r * 0.42)) ;
const entry = { u: 2 * PW + 0.1, z: 0, w: 3 * PW - 0.2, h: 3 * PH - 0.1, depth: 0.9, back: 'glass', tone: 'zone' };
const a6 = [['같은 조각을 깐다', [B0(), ...Z(tile(() => 0.1))]], ['깊이만 조금씩 바꾼다', [B0(), ...Z(tile(wave))]], ['입구에서만 끊는다', [openBox(0, 0, W, D, 0, H, { S: [entry] }), ...tile(wave, true)]]];
// 7 평면과 이어진 공간: 유리 선을 안으로, 사이에 방, 겹은 여닫이
const Gy = 2.4, seg = (k) => (k % 2 ? [[0, 2], [2, 4]] : [[0, 1], [1, 3], [3, 4]]);
const inner = (shift) => [1, 2, 3].flatMap((k) => I.map((i) => { const y = shift && (i + k) % 3 === 0 ? 1.2 : Gy; return { ...openBox(i * B, y, B, D - y, z(k), z(k + 1) - 0.25, { S: [{ u: 0.2, z: z(k) + 0.05, w: B - 0.4, h: 2.9, depth: 0.1 }] }) }; }));
const base7 = openBox(0, 0, W, D, 0, z(1), { S: plainLow });
const sl7 = (o) => [2, 3, 4].map((k) => box(0, 0, W, D, z(k) - 0.25, z(k), o));
const fin7 = (o) => [1, 2, 3].flatMap((k) => [0, ...seg(k).map((s) => s[1])].map((i) => box(Math.min(W - 0.15, i * B), 0.1, 0.15, Gy - 0.1, z(k), z(k + 1) - 0.25, o)));
const rail7 = (o) => [1, 2, 3].map((k) => box(0, 0, W, 0.06, z(k), z(k) + 0.35, o));
const veil7 = { faces: [[1, 0.4, 2], [1, 8.6, 1.8], [2, 3.8, 2.4], [2, 11.2, 2], [3, 1.2, 1.7], [3, 7.2, 2.6]].map(([k, x, w]) => ({ pts: [[x, 0.02, z(k)], [x + w, 0.02, z(k)], [x + w, 0.02, z(k + 1) - 0.25], [x, 0.02, z(k + 1) - 0.25]] })), tone: 'zone' };
const a7 = [['유리 선을 안으로 옮긴다', [base7, ...sl7(), ...Z(inner(true))]], ['사이를 방으로 쓴다', [base7, ...sl7(), ...inner(true), ...Z([...fin7(), ...rail7()])]], ['겹을 사람이 여닫는다', [base7, ...sl7(), ...inner(true), ...fin7(), ...rail7(), veil7]]];
// 8 구조: 둘레 뼈대, 물린 유리, 짐 따라 굵기
const frame = (wf, o) => [...F.flatMap((k) => [0, 1, 2, 3, 4].map((i) => { const w = wf(k), x = i === 0 ? 0 : i === 4 ? W - w : i * B - w / 2; return box(x, 0, w, 0.9, z(k), z(k + 1) - 0.55, o); })), ...F.flatMap((k) => [0, 1, 2, 3].map((j) => { const w = wf(k); return box(0, j === 0 ? 0.9 : j === 3 ? D - w : j * D / 3 - w / 2, 0.9, j === 0 ? 0.001 : w, z(k), z(k + 1) - 0.55, o); })), ...F.map((k) => box(0, 0, W, D, z(k + 1) - 0.55, z(k + 1), o))];
const inG = F.map((k) => ({ faces: [...wall([1.1, 1.1], [W, 1.1], z(k), z(k + 1) - 0.55, I.map((i) => ({ u: Math.max(0.05, i * B - 1.1 + 0.05), z: z(k) + 0.05, w: i === 0 ? B - 1.2 : B - 0.1, h: FH - 0.65, depth: 0.05 }))).faces, ...wall([1.1, D], [1.1, 1.1], z(k), z(k + 1) - 0.55, [0, 1, 2].map((j) => ({ u: 0.05 + j * 2.96, z: z(k) + 0.05, w: 2.86, h: FH - 0.65, depth: 0.05 }))).faces] }));
const coreB = box(2.4, 2.4, W - 2.4, D - 2.4, 0, H - 0.6);
const a8 = [['받치는 것을 둘레로 낸다', Z(frame(() => 0.5))], ['유리를 뼈대 뒤로 물린다', [...frame(() => 0.5), ...Z(inG), coreB]], ['짐을 따라 굵기를 바꾼다', [...Z(frame((k) => 1.15 - k * 0.27)), ...inG, coreB]]];
export const SETS = { order: a1, screen: a2, weight: a3, clear: a4, volume: a5, surface: a6, plan: a7, struct: a8 };
export const ground = [[-1, -3], [W + 1, -3], [W + 1, D], [-1, D]];
export const figs = Object.fromEntries(Object.entries(SETS).map(([k, s]) => [k, stepFigure(k, '', s, { hatch: 0.3 })]));
const holesM = [{ u: 0.5, z: z(1) + 0.5, w: 2 * B - 1, h: FH + 1.6, depth: 1.5, back: 'glass' }, { u: 2 * B + 0.8, z: 0, w: 4.4, h: 3.0, depth: 1.5, back: 'glass' }];
const cM = (() => { const s = []; for (let q = 0.6; q < H - 0.1; q += 0.6) { let cur = [[0, q > z(2) ? 2 * B : W]]; for (const h of holesM) if (q > h.z - 1e-3 && q < h.z + h.h + 1e-3) cur = cur.flatMap(([a, b]) => [[a, Math.min(b, h.u)], [Math.max(a, h.u + h.w), b]].filter(([x, y]) => y - x > 0.05)); cur.forEach(([a, b]) => s.push([[a, -0.005, q], [b, -0.005, q]])); s.push([[-0.005, 0, q], [-0.005, D, q]]); if (q > z(2)) s.push([[2 * B, 4.19, q], [W, 4.19, q]]); } return lines(s, 'note'); })();
// 한 구멍이 2층에서 3층까지 걸치므로 앞 덩어리를 한 판으로 세운다
const mB = [openBox(0, 0, 2 * B, D, 0, H, { S: [holesM[0]] }), openBox(2 * B, 0, W - 2 * B, D, 0, z(2), { S: [{ ...holesM[1], u: 0.8 }] }), box(2 * B, 4.2, W - 2 * B, D - 4.2, z(2), H), cM];
const thin = F.flatMap((k) => [0, 1, 2, 3, 4].map((i) => ({ ...box(i === 4 ? W - 0.28 : i * B, -0.7, 0.28, 0.28, z(k), z(k + 1) - 0.3), sep: true })));
const mC = [...slabs(), ...core(), clear, ...thin, ...[1, 2, 3, 4].map((k) => ({ ...box(0, -0.7, W, 0.7, z(k) - 0.3, z(k)), sep: true }))];
export const mix = stepFigure('mix', '', [['a', [glassF(), ...rails(), ...fins(dens)]], ['b', mB], ['c', mC]], { hatch: 0.3 });
