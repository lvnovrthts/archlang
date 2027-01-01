// 아홉 곳의 단계 그림(F1~F9). 좌표 m. 치수는 자료에 있으면 그대로, 없으면 어림(캡션에 적음).
import { box, openBox, prism, wall, poly3, lines, keyhole, Z, rect, stepFigure } from './facade.mjs';
const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
const deg = Math.PI / 180;
// 나무: 위아래로 뾰족한 육각 덩어리
export const tree = (x, y, z, h, r, o = {}) => { const ring = Array.from({ length: 6 }, (_, i) => [x + r * Math.cos(i * 60 * deg), y + r * Math.sin(i * 60 * deg)]), f = []; ring.forEach((p, i) => { const q = ring[(i + 1) % 6]; f.push([[...p, z + h * 0.4], [...q, z + h * 0.4], [x, y, z + h]], [[...p, z + h * 0.4], [...q, z + h * 0.4], [x, y, z]]); }); return poly3(f, { smooth: true, ...o }); };
// 구멍 난 수평 판(윗면 z, 두께 t). holes = 점 목록(xy) 배열
export const plate = (foot, z, t, holes = [], o = {}) => { const out = foot.map(([x, y]) => [x, y]), hs = holes.map((h) => [...h].reverse()), up = (r) => r.map(([x, y]) => [x, y, z]); const p = prism(foot, z - t, z, o);
  p.faces[0] = { pts: up(keyhole(out, hs)), rings: [out, ...holes].map(up) }; for (const h of holes) h.forEach((a, i) => { const b = h[(i + 1) % h.length]; p.faces.push({ pts: [[...b, z], [...a, z], [...a, z - t], [...b, z - t]].reverse(), smooth: h.length > 8 ? 'rev' : undefined }); }); return p; };
const disc = (x, y, r, n = 16) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)]);

// ── F1 보스코 베르티칼레(낮은 탑, 18층, 76 m)
const BW = 21, BD = 27, FH = 3.7, B0 = 5, BN = 18, BH = B0 + BN * FH;
const bW = (L, k, s) => { const o = []; for (let u = 1; u + 4.2 < L; u += 5.2) o.push({ u: u + ((k * 7 + s) % 3) * 0.5, z: B0 + k * FH + 0.35, w: 3, h: 2.6, depth: 0.02 }); return o; };
const bBody = (win, o = {}) => openBox(0, 0, BW, BD, 0, BH, { S: win ? Array.from({ length: BN }, (_, k) => bW(BW, k, 0)).flat() : [], W: win ? Array.from({ length: BN }, (_, k) => bW(BD, k, 1)).flat() : [], ...o });
// 발코니 자리: 층마다 (면, 시작, 길이). 세 층 주기로 어긋난다
const bal = Array.from({ length: BN }, (_, k) => { const m = k % 4, S = [[[-3, 9]], [[8, 13]], [[2, 7], [15, 9]], [[-3, 6], [12, 7]]][m], W = [[[-3, 6], [14, 10]], [[4, 12]], [[-3, 8], [19, 8]], [[9, 11]]][(k + 1) % 4]; return { z: B0 + k * FH, S, W }; });
const balB = bal.slice(1).flatMap(({ z, S, W }) => [...S.flatMap(([u, l]) => [box(u, -3, l, 3, z - 0.3, z + 1, { sep: true })]), ...W.filter(([u]) => !(u < 0 && S.some(([v]) => v < 0))).flatMap(([u, l]) => [box(-3, Math.max(u, 0), 3, l, z - 0.3, z + 1, { sep: true })]) ]);
const bT = (() => { const r = rnd(9), o = []; bal.forEach(({ z, S, W }, k) => { if (!k) return; const skipW = (b) => (u) => u < 0 && b.S.some(([v]) => v < 0), room = (f, a) => { for (let q = 1; q < 4; q++) { const b = bal[k + q]; if (!b) return 8; if (b[f].some(([u, l]) => (f === 'S' || !skipW(b)(u)) && a > Math.max(f === 'W' ? 0 : -9, u) - 1.4 && a < Math.max(f === 'W' ? 0 : -9, u) + l + 1.4)) return q * FH - 1.7; } return 8.6; };
  for (const [u, l] of S) for (let x = u + 1.6; x < u + l - 1; x += 3.6 + r() * 1.6) o.push(tree(x, -1.9, z + 1, Math.min(room('S', x), 6 + r() * 2.6), 1.15 + r() * 0.5)); for (const [u, l] of W) if (!skipW(bal[k])(u)) { const a = Math.max(u, 0); for (let y = a + 1.6; y < a + l - 1; y += 3.6 + r() * 1.6) o.push(tree(-1.9, y, z + 1, Math.min(room('W', y), 6 + r() * 2.6), 1.15 + r() * 0.5)); } }); return o; })();
const bTop = [box(5, 7, 11, 13, BH, BH + 4)];
const F1 = stepFigure('F1', '스테파노 보에리, 보스코 베르티칼레의 낮은 탑(밀라노, 2014)을 만드는 차례. (a) 네모난 탑. 계단과 승강기는 가운데가 아니라 가장자리에 둔다(그림에는 안 보인다). (b) 층마다 바닥을 3 m 내민다. 위아래 자리를 어긋나게 해서, 내민 바닥 위로 두세 층이 빈다. (c) 그 빈 곳에 나무를 심는다. (d) 결과. 내민 깊이 3 m, 높이 76 m, 나무가 세 층까지 자란다는 것은 자료에 있다. 18층, 평면 21 × 27 m, 발코니의 자리와 나무 수는 어림이다. 어느 층 어느 자리가 튀어나왔는지는 실제와 다르다 [C1, C3, C50].', [
  ['탑', [bBody(0), ...bTop]], ['바닥을 어긋나게 내밀기', [bBody(1), ...bTop, ...Z(balB)]], ['나무 심기', [bBody(1), ...bTop, ...balB, ...Z(bT)]], ['결과', [bBody(1), ...bTop, ...balB, ...bT]]], { hatch: 1.7 });

// ── F2 하우스 N: 세 겹 상자
const R4 = (x, y, w, d) => rect(x, y, x + w, y + d);
const shell = (x, y, w, d, H, { S = [], W = [], N = [], E = [], R = [] }, o = {}, t = 0.22) => { const X = x + w, Y = y + d, bk = (l) => l.map(([u, z, a, b]) => ({ u, z, w: a, h: b, depth: t, back: null }));
  return [{ ...o, sep: true, faces: [...wall([x, y], [X, y], 0, H, bk(S)).faces, ...wall([x, Y], [x, y], 0, H, bk(W)).faces] }, { ...o, sep: true, faces: [...wall([x + t, Y - t], [X - t, Y - t], 0, H - t, bk(N)).faces, ...wall([X - t, Y - t], [X - t, y + t], 0, H - t, bk(E)).faces] }, { ...o, sep: true, faces: [plate(rect(x, y, X, Y), H, t, R.map((r) => R4(...r))).faces].flat().filter((f, i) => i !== 1) }]; };
const hn = (k, o) => [() => shell(6.4, 3, 5.6, 2.9, 2.6, { S: [[0.7, 0.5, 2.2, 1.6]], W: [[0.8, 0.3, 1.3, 1.9]], R: [[8.4, 3.7, 2, 1.4]] }, o), () => shell(3.4, 1.6, 11, 5.6, 4.6, { S: [[0.9, 0.5, 1.8, 2.6], [3.6, 1.3, 3.2, 2.5], [8.2, 0.6, 1.9, 1.7]], W: [[0.7, 0.5, 1.6, 2.3], [3.3, 1.9, 1.5, 1.9]], N: [[2, 1.4, 3, 2]], R: [[4.4, 3, 2.2, 2.6], [8.2, 2.4, 3.4, 3.2]] }, o), () => shell(0, 0, 17.7, 8.5, 7, { S: [[1.2, 1.6, 3.4, 4], [6, 0.8, 5.2, 3.9], [12.6, 2.6, 3.6, 3.2]], W: [[1, 0.5, 2.3, 3.2], [4.4, 2.2, 3, 3.6]], N: [[3, 2, 4, 3.4], [10, 1.4, 4.6, 4]], E: [[2, 2, 3.4, 3]], R: [[1.2, 1.6, 4.2, 4.6], [6.6, 2, 5.4, 4.6], [13.2, 1.2, 3, 3.4]] }, o)][k]();
const z1 = { tone: 'zone' };
const F2 = stepFigure('F2', '소우 후지모토, 하우스 N(오이타, 2008)을 만드는 차례. (a) 방 하나를 감싼 작은 상자. (b) 그것을 더 큰 상자로 감싼다. (c) 다시 땅을 거의 다 덮는 상자로 감싼다. (d) 결과. 가장 바깥 겹과 가운데 겹 사이가 지붕 덮인 뜰이고 나무가 구멍으로 보인다. 길에서 방까지 벽을 세 번 지난다. 세 겹이라는 것과 바깥 상자의 넓이(약 150 m²)는 자료에 맞췄고, 구멍의 수·꼴과 겹 사이 거리는 어림이다. 길 쪽 면을 화면 오른쪽에 놓았다 [C6, C7, C50].', [
  ['가장 안쪽 상자', hn(0, z1)], ['둘째 상자로 감싸기', [...hn(0), ...hn(1, z1)]], ['셋째 상자로 감싸기', [...hn(0), ...hn(1), ...hn(2, z1)]], ['결과: 사이가 뜰', [...hn(0), ...hn(1), ...hn(2), tree(1.95, 3.6, 0.3, 7.9, 1), tree(16, 2.6, 0.3, 6, 0.9)]]]);

// ── F3 피셔 주택: 45도로 만난 두 상자. 회전한 좌표계에서 만든다
const fr = (ox, oy, a) => (u, v) => [ox + u * Math.cos(a * deg) - v * Math.sin(a * deg), oy + u * Math.sin(a * deg) + v * Math.cos(a * deg)];
const house = (T, foot, z0, z1, holes, o = {}) => { const p = foot.map(([u, v]) => T(u, v)), faces = [{ pts: p.map((q) => [...q, z1]), cap: 1 }]; p.forEach((a, i) => faces.push(...wall(a, p[(i + 1) % p.length], z0, z1, holes[i] ?? []).faces)); return { ...o, faces, sep: true }; };
const Hs = 7.4, Bz = 1.1, cc = 1.7;
const sT = fr(0, 0, 25), sleep = rect(0, 0, 7.8, 7.8); // 면 0: 법선 -65도(오른쪽), 면 3: 법선 -155도(왼쪽 정면)
const cA = sT(3.0, 0), lA = -20, W1 = 8.7, D1 = 7.2; // 지내는 상자의 왼쪽 뒤 모서리를 45도로 잘라 자는 상자 면에 맞댄다
const lT = (() => { const c = Math.cos(lA * deg), s = Math.sin(lA * deg), u = 0, v = D1 - cc; return fr(cA[0] - u * c + v * s - 0.0, cA[1] - u * s - v * c, lA); })();
const live = [[0, 0], [W1, 0], [W1, D1], [cc, D1], [0, D1 - cc]];
const sl = (v, z, w, h, d) => ({ u: v, z, w, h, depth: d, back: d > 0.5 ? 'mass' : 'glass' });
const lF = [{ u: 0.7, z: 1.5, w: 0.7, h: 5.2, depth: 0.7 }, { u: 1.75, z: 1.5, w: 3.2, h: 5.2, depth: 0.06 }, { u: 5.3, z: 3.9, w: 2.7, h: 2.8, depth: 0.06 }, { u: 5.3, z: 1.5, w: 2.7, h: 1.9, depth: 0.7 }], lW = [{ u: 1.2, z: 1.5, w: 0.7, h: 5.2, depth: 0.7 }];
const sF = [{ u: 5.2, z: 1.5, w: 0.7, h: 2.2, depth: 0.7 }], sW = [{ u: 1, z: 4.8, w: 2.2, h: 2.1, depth: 0.06 }, { u: 3.45, z: 4.8, w: 0.6, h: 2.1, depth: 0.7 }, { u: 1, z: 1.5, w: 2.2, h: 2.3, depth: 0.06 }, { u: 3.45, z: 1.5, w: 0.6, h: 2.3, depth: 0.7 }, { u: 5.6, z: 1.5, w: 1.1, h: 5.4, depth: 0.7 }];
const boards = (T, a, b, holes, step = 0.62) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = []; for (let u = step; u < L - 0.1; u += step) { const hs = holes.filter((h) => u > h.u - 0.05 && u < h.u + h.w + 0.05).sort((p, q) => p.z - q.z), q = T(a[0] + ((b[0] - a[0]) * u) / L, a[1] + ((b[1] - a[1]) * u) / L); let z = Bz; for (const h of hs) { if (h.z - z > 0.15) o.push([[...q, z], [...q, h.z]]); z = h.z + h.h; } if (Hs - z > 0.15) o.push([[...q, z], [...q, Hs]]); } return o; };
const fL = (h, o) => house(lT, live, Bz, Hs, h ? [lF, [], [], [], lW] : [], o), fS = (h, o) => house(sT, sleep, Bz, Hs, h ? [sF, [], [], sW] : [], o);
const stone = [house(lT, live, 0, Bz, []), house(sT, sleep, 0, Bz, [])];
const bd = lines([...boards(lT, live[0], live[1], lF), ...boards(lT, live[4], live[0], lW), ...boards(sT, sleep[0], sleep[1], sF), ...boards(sT, sleep[3], sleep[0], sW)], 'beyond');
const F3 = stepFigure('F3', '루이스 칸, 피셔 주택(햇보로, 1967)을 만드는 차례. (a) 자는 상자. (b) 지내는 상자를 45도 돌려 모서리에서 맞댄다. 만나는 자리가 집 안의 통로다. (c) 큰 유리는 벽 앞면에 붙박고, 바람 드는 문은 그 옆에 좁게, 깊이 물려 낸다. 오른쪽 아래의 넓게 물린 자리가 창가 걸상 쪽이다. (d) 돌 기단 위에 사이프러스 널을 세로로 댄 결과. 두 상자의 크기(7.8 × 7.8, 8.7 × 7.2 m)와 45도, 붙박이와 물린 문의 짝은 자료에 있다. 창의 자리와 크기, 물린 깊이 0.7 m, 높이는 어림이다 [C11, C12, C50].', [
  ['자는 상자', [fS(0), stone[1]]], ['45도로 맞대기', [fS(0), ...stone, fL(0, z1)]], ['유리와 물린 문', [fS(1, z1), ...stone, fL(1, z1)]], ['결과', [fS(1), fL(1), ...stone, bd]]]);

// ── F4 베이커 하우스: 굽은 판, 여섯 층
const N = 22, SP = 3.3, wave = (() => { const P = [[0, 0]]; for (let i = 0; i < N; i++) { const [x, y] = P.at(-1), a = (42 * Math.sin((i / N) * 2 * Math.PI * 1.2 + 0.7) - 9) * deg; P.push([x + SP * Math.cos(a), y + SP * Math.sin(a)]); } return P; })();
const back = wave.map(([x, y], i) => { const a = wave[Math.max(0, i - 1)], b = wave[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - ((b[1] - a[1]) / l) * 10, y + ((b[0] - a[0]) / l) * 10]; });
const slab = (P, Q, H, win, o = {}) => { const f = []; for (let i = 0; i < P.length - 1; i++) { f.push(...wall(P[i], P[i + 1], 0, H, win ? [0, 1, 2, 3, 4, 5].map((k) => ({ u: 0.7, z: 1.1 + k * 3, w: 1.9, h: 1.8, depth: 0.02 })) : []).faces); f.push({ pts: [[...Q[i + 1], 0], [...Q[i], 0], [...Q[i], H], [...Q[i + 1], H]] }); f.push({ pts: [[...P[i], H], [...P[i + 1], H], [...Q[i + 1], H], [...Q[i], H]], cap: 1 }); } f.push(...wall(Q[0], P[0], 0, H, win ? [0, 1, 2, 3, 4, 5].map((k) => ({ u: 4.2, z: 1.2 + k * 3, w: 1.6, h: 1.8, depth: 0.02 })) : []).faces, { pts: [[...P.at(-1), 0], [...Q.at(-1), 0], [...Q.at(-1), H], [...P.at(-1), H]] }); return { ...o, smooth: true, faces: f }; };
const stP = Array.from({ length: N + 1 }, (_, i) => [(i * wave[N][0]) / N, 0]), stQ = stP.map(([x]) => [x, 10]);
const mid = [wave[N][0] * 0.6, -19], cafe = (o) => prism([[mid[0] - 11, mid[1] - 9], [mid[0] + 9, mid[1] - 9], [mid[0] + 9, mid[1] + 7], [mid[0] - 11, mid[1] + 7]], 0, 5, { ...o, sep: true });
const F4 = stepFigure('F4', '알바 알토, 베이커 하우스(케임브리지, 1949)를 만드는 차례. (a) 강을 따라 곧게 놓은 판. (b) 판을 뱀처럼 굽혀 강을 보는 면을 늘린다. (c) 굽은 면을 따라 방마다 창을 내고, 식당은 낮은 채로 떼어 강 쪽에 둔다. (d) 결과. 창은 모두 같지만 방마다 보는 쪽이 다르다. 굽힌 까닭과 낮은 식당은 자료에 있다. 여섯 층, 굽이의 꼴, 방 폭 3.3 m, 식당의 자리는 어림이고, 칸이 뭉개지지 않게 길이를 줄여 방 22칸만 그렸다. 북쪽의 계단은 뒤라 보이지 않는다. 강 쪽 면을 화면 오른쪽에 놓았다 [C17, C50].', [
  ['곧은 판', [slab(stP, stQ, 18.6, 0)]], ['굽히기', [slab(wave, back, 18.6, 0, z1)]], ['방마다 창, 낮은 식당', [slab(wave, back, 18.6, 1, z1), cafe(z1)]], ['결과', [slab(wave, back, 18.6, 1), cafe()]]], { hatch: 1.7 });

// ── F5 칸첸중가: 21 × 21 × 84, 28층 × 3 m
const K = 21, KT = 84, kc = 6.4, kcy = 7.4;
const kFloor = (k) => Math.floor(k / 2) % 2; // 두 층 묶음마다 파낸 모서리가 바뀐다
const kan = (win, o = {}, zo = null) => { const out = []; for (let m = 0; m < 14; m++) { const z0 = m * 6, z1 = z0 + 6, sw = m % 2 === 1 && m > 0, nw = m % 2 === 0 && m > 1, f = []; const foot = [[sw ? kc : 0, 0], [K, 0], [K, K], [nw ? kc : 0, K], ...(nw ? [[kc, K - kcy], [0, K - kcy]] : []), ...(sw ? [[0, kcy], [kc, kcy]] : [])];
    foot.forEach((a, i) => { const b = foot[(i + 1) % foot.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), inn = (a[0] === kc && b[0] === kc) || (sw && a[1] === kcy && b[1] === kcy) || (nw && a[1] === K - kcy && b[1] === K - kcy), west = a[0] === 0 && b[0] === 0, south = a[1] === 0 && b[1] === 0; let h = [];
      if (win && inn) h = [{ u: 0.9, z: z0 + 0.15, w: L - 1.8, h: 2.5, depth: 0.25 }, { u: 0.9, z: z0 + 3.3, w: L - 1.8, h: 1.9, depth: 0.25 }]; else if (win && west) for (const z of [z0, z0 + 3]) { const s = nw ? 1 : 0.9; h.push({ u: s, z: z + 0.95, w: 2.6, h: 1.4, depth: 0.5 }, { u: L - 4.4, z: z + 0.95, w: 3.2, h: 1.4, depth: 0.5 }); } else if (win && south && L > 15) h = [0, 3].flatMap((d) => [{ u: L - 5.6, z: z0 + d + 1, w: 1.6, h: 1.3, depth: 0.4 }]); f.push(...wall(a, b, z0, z1, h, zo && inn ? { tone: 'zone' } : {}).faces.map((q) => (zo && inn && !q.tone ? { ...q, tone: 'zone' } : q))); });
    f.push({ pts: foot.map((p) => [...p, z1]), cap: 1 }, { pts: [...foot].reverse().map((p) => [...p, z0]), cap: 1 }); out.push({ ...o, faces: f }); if (win && (sw || nw)) { const y0 = sw ? 0 : K - kcy, ys = sw ? 0 : K - 0.25; out.push(box(0, y0, 0.25, kcy, z0, z0 + 1.1, { sep: true, ...(zo ? z1o : {}) })); if (sw) out.push(box(0.25, 0, kc - 0.25, 0.25, z0, z0 + 1.1, { sep: true, ...(zo ? z1o : {}) })); } } return out; };
const z1o = { tone: 'zone' };
const kFl = Array.from({ length: 14 }, (_, i) => box(0, 0, K, K, i * 6 - 0.35, i * 6, { sep: true })).slice(1);
const F5 = stepFigure('F5', '찰스 코레아, 칸첸중가 아파트(뭄바이, 1983)를 만드는 차례. (a) 한 변 21 m, 높이 84 m 의 탑. (b) 거실과 침실(속의 덩어리)을 바깥에서 물리고 그 둘레를 베란다 겹으로 남긴다(바닥은 네 층마다 하나만 그렸다). (c) 그 겹을 모서리에 몰아 두 층 높이로 파낸다. 집의 꼴이 번갈아 쌓이니 파낸 모서리도 층을 바꿔 가며 왼쪽과 오른쪽으로 옮아간다. (d) 결과. 옆면(화면 오른쪽)은 거의 막힌 받침벽이다. 21 m, 84 m, 두 층 높이 모서리 정원, 끝의 받침벽은 자료에 있다. 28층을 두 층씩 고르게 묶은 것, 파낸 크기 6.4 × 7.4 m, 파낸 자리의 차례는 어림이고 실제는 더 고르지 않다 [C21, C22, C50].', [
  ['1:4 의 탑', [box(0, 0, K, K, 0, KT)]], ['베란다 겹 두르기', [...Array.from({ length: 7 }, (_, i) => box(3.6, 3.6, K - 7.2, K - 7.2, i * 12 + 0.02, i * 12 + 11.6, { sep: true })), ...Z(kFl.filter((_, i) => i % 2)), box(0, 0, K, K, KT - 0.35, KT, z1o)]], ['모서리를 두 층씩 파내기', kan(0, {}, 1)], ['결과', kan(1)]], { hatch: 1.25 });

// ── F6 칸달라마: 벼랑에 기댄 긴 띠의 한 토막(5칸 × 5층)
const cb = 4.4, cn = 5, cf = 3.2, cd = 7.5, cg = 2.4, CL = cb * cn;
const cliff = [prism([[-5, cd + 0.6], [CL + 2, cd + 0.6], [CL + 3, cd + 8], [-6, cd + 7.4]], 0, 13, { top: [[-2, cd + 2], [CL - 1, cd + 2.6], [CL, cd + 6.6], [-3, cd + 5.8]], sep: true })];
const cRoom = (win, o) => openBox(0, cg, CL, cd - cg, 0, cf * 5, { S: win ? grid2(cn, cb, 5, cf) : [], ...o });
function grid2(n, p, m, h) { const o = []; for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) o.push({ u: i * p + 0.5, z: k * h + 0.3, w: p - 1, h: 2.4, depth: 0.12 }); return o; }
const cPl = Array.from({ length: 6 }, (_, k) => box(-0.6, k === 5 ? -0.9 : 0, CL + 1.2, k === 5 ? cd + 0.9 : cg - 0.02, k * cf - 0.02, k * cf + 0.28, { sep: true })).slice(1);
const cCol = Array.from({ length: cn + 1 }, (_, i) => box(i * cb - 0.2, -0.45, 0.4, 0.4, 0, cf * 5 - 0.03, { sep: true }));
const cRail = [lines([1, 2, 3, 4].flatMap((k) => [0.6, 1.05].map((h) => [[-0.6, 0, k * cf + 0.28 + h], [CL + 0.6, 0, k * cf + 0.28 + h]])), 'beyond')];
const cMat = (o) => [[0.0, 0.95, 5, [3, 2.2, 3.4, 2.6]], [1.35, 2.25, 4, [2.6, 3.6, 2.4]], [2.6, 3.9, 5, [1.4, 2.2, 1.5, 2.6]], [2.95, 3.65, 3, [2.8, 2.2, 3]], [4.05, 5.05, 4, [3.6, 2.4, 3.2]], [0.3, 1.2, 2, [1.8, 2, 1.6]], [1.9, 2.8, 2, [1.9, 1.5, 2]], [4.3, 5.05, 1, [1, 1, 1]]].map(([a, b, k, dn], q) => { const zt = k * cf + 0.5, n = dn.length * 2, L = (b - a) * cb, bot = Array.from({ length: n + 1 }, (_, i) => [(L * i) / n, zt - (i % 2 ? 1 : 0.62) * dn[Math.min(dn.length - 1, i >> 1)] * 1.25]), top = Array.from({ length: n + 1 }, (_, i) => [L - (L * i) / n, zt + (i % 2 ? 0.55 : 0)]); return { ...o, sep: true, faces: wall([a * cb, -0.75 - q * 0.02], [b * cb, -0.75 - q * 0.02], 0, 20, [], { outer: [...bot, ...top] }).faces }; }), cBase = [0.4, 1.6, 2.5, 3.7, 4.7].map((i, k) => tree(i * cb, -3.4, 0, 3.6 + (k % 3) * 1.1, 1.4)), cTop = [0.5, 1.7, 3, 4.3].map((i, k) => tree(i * cb, 2.6 + (k % 2), cf * 5 + 0.28, 3.8, 1.6));
const F6 = stepFigure('F6', '제프리 바와, 칸달라마 호텔(담불라, 1995)의 객실 띠 한 토막(5칸 × 5층)을 만드는 차례. (a) 벼랑을 따라 길고 얇게 편 덩어리. (b) 방 앞에 바닥과 기둥만으로 된 발코니 겹을 하나 둔다. 방의 유리는 이 겹만큼 뒤로 물러난다. (c) 겹의 바깥에 풀이 타고 오르게 한다. (d) 결과. 멀리서 보이는 얼굴은 벽이 아니라 풀과 그늘이다. 길고 얇은 띠, 벼랑, 풀이 뼈대를 오르는 것은 자료에 있다. 칸 수·층수·기둥 간격 4.4 m·겹의 깊이 2.4 m 는 어림이다. 호수 쪽을 화면 오른쪽에 놓았다 [C26, C50].', [
  ['벼랑을 따라 늘이기', [...cliff, box(0, cg, CL, cd - cg, 0, cf * 5)]], ['발코니 겹 두르기', [...cliff, cRoom(1), ...Z([...cPl, ...cCol, ...cRail])]], ['풀 올리기', [...cliff, cRoom(1), ...cPl, ...cCol, ...cRail, ...cMat(z1), ...Z(cBase), ...Z(cTop)]], ['결과', [...cliff, cRoom(1), ...cPl, ...cCol, ...cRail, ...cMat(), ...cBase, ...cTop]]], { hatch: 0.75 });

// ── F7 카사 1413: 담 → 두께가 바뀌는 벽 → 복도 방 → 지붕. 마당이 앞(남쪽)이다
const L1 = 26, L2 = 15, gh = 3.0;
const old = [box(0, L2 - 0.5, L1, 0.5, 0, 2.4), box(L1 - 0.5, 0, 0.5, L2 - 0.51, 0, 2.4)];
const rooms = [[0.6, 3.4, 3.1], [4.6, 2.2, 1.4], [7.4, 4, 3.1], [12, 2.6, 1.4], [15.2, 4.2, 3.1]]; // [x, 폭, 방 깊이]
const thick = (h, o) => { const f = [[0, L2 - 3.7], [L1 - 4, L2 - 3.7], [L1 - 4, 0], [L1, 0], [L1, L2], [0, L2]]; const hs = rooms.map(([x, w, d]) => rect(x, L2 - 3.7, x + w, L2 - 3.7 + d)), pts = [[0, L2 - 3.7]]; for (const [x, w, d] of rooms) pts.push([x, L2 - 3.7], [x, L2 - 3.7 + d], [x + w, L2 - 3.7 + d], [x + w, L2 - 3.7]); pts.push([L1 - 4, L2 - 3.7]); for (const [y, w, d] of [[7.6, 3, 1.5], [2.6, 3.8, 3.1]]) pts.push([L1 - 4, y + w], [L1 - 4 + d, y + w], [L1 - 4 + d, y], [L1 - 4, y]); pts.push([L1 - 4, 0], [L1, 0], [L1, L2], [0, L2]); return prism(pts, 0, h, o); };
const gx = L1 - 4, gy = L2 - 3.7, gw = 2.2;
const gFloor = [box(0, gy - gw, gx, gw - 0.01, 0, 0.15, { sep: true }), box(gx - gw, 0, gw - 0.01, gy - gw - 0.01, 0, 0.15, { sep: true })];
const gPost = (h) => [...[0, 3.25, 6.5, 9.75, 13, 16.3, gx - gw].map((x) => box(x, gy - gw, 0.2, 0.2, 0.15, h, { sep: true })), ...[0, 3, 6].map((y) => box(gx - gw, y, 0.2, 0.2, 0.15, h, { sep: true }))];
const gGl = [{ tone: 'clear', faces: [[0, 9.75], [13, gx - gw]].map(([a, b]) => ({ pts: [[a, gy - gw + 0.1, 0.15], [b, gy - gw + 0.1, 0.15], [b, gy - gw + 0.1, gh], [a, gy - gw + 0.1, gh]] })) }, { tone: 'clear', faces: [{ pts: [[gx - gw + 0.1, gy - gw, 0.15], [gx - gw + 0.1, 3, 0.15], [gx - gw + 0.1, 3, gh], [gx - gw + 0.1, gy - gw, gh]] }] }];
const L6 = (a, b) => [[-a, gy - gw - a], [gx - gw - a, gy - gw - a], [gx - gw - a, -b], [L1, -b], [L1, L2], [-a, L2]];
const F7 = stepFigure('F7', 'H 아키텍츠, 카사 1413(우야스트레트, 2017)을 만드는 차례. (a) 마당을 두른 옛 돌담. 길을 넓히느라 헐어야 했다. (b) 그 돌로 다시 쌓되 두께를 자리마다 바꾼다. 두꺼운 데를 파낸 자리가 침실·욕실·부엌 같은 머무는 방이 된다. (c) 마당 쪽에 복도 방을 길게 잇는다. 통째로 열면 처마 밑이 된다. (d) 지붕을 덮은 결과. 길에서 보면 여전히 담 하나다. (b)와 (c)는 지붕을 벗겨 평면이 보이게 그렸다. 되쓴 돌, 바뀌는 두께, 그 속의 방, 열리는 복도 방은 자료에 있다. ㄱ자 꼴, 방의 수와 크기, 복도 방 폭 2.2 m, 높이는 어림이다. 마당 쪽을 앞에 놓아 길 쪽 돌담은 뒤에 가려 있다 [C29, C30, C31, C50].', [
  ['옛 담', old], ['벽 속에 방 넣기', [thick(gh, z1)]], ['복도 방 두르기', [thick(gh), ...Z([...gFloor, ...gPost(gh)]), ...gGl]], ['결과(지붕 덮음)', [thick(gh), ...gFloor, ...gPost(gh), ...gGl, prism(L6(0.3, 0), gh, gh + 0.35, { sep: true }), box(L1 - 4, L2 - 7, 4, 7, gh + 0.36, gh + 2.6, { sep: true })]]]);

// ── F8 가든 앤 하우스: 폭 4 m, 바닥판만
const GW = 4.2, GD = 8.6, gz = [0, 3.0, 5.9, 8.8, 11.7], gt = 0.28;
const hole = [null, [2.9, 6.3, 0.95], [1.3, 5.4, 0.95], [2.8, 3.4, 0.95], [1.5, 2.2, 1.1]];
const gSl = (h) => gz.map((z, i) => (i ? plate(rect(0, 0, GW, GD), z, gt, h && hole[i] ? [disc(...hole[i])] : [], { sep: true }) : box(0, 0, GW, GD, -0.15, 0)));
const gC = gz.slice(0, 4).flatMap((z, i) => [[3.4, 1.7], [0.7, 4.4], [3.4, 7.4]].map(([x, y]) => box(x, y, 0.26, 0.26, z, gz[i + 1] - gt, { sep: true })));
const rm = [[0.3, 3.2, 3.6, 5.1], [0.3, 0.9, 3.6, 3.4], [0.3, 3.8, 3.6, 4.5], [0.3, 1.5, 3.6, 3.9]]; // 층마다 유리 방의 자리
const gG = rm.map(([x, y, w, d], i) => box(x, y, w, d, gz[i], gz[i + 1] - gt - 0.005, { tone: 'clear', sep: true }));
const gB = rm.map(([x, y, w, d], i) => box(x + 1.9, y + 0.9, 1.4, 1.9, gz[i], gz[i] + 0.5, { sep: true }));
const gRail = [1, 2, 3].map((i) => lines([0.5, 1].map((h) => [[0, 0, gz[i] + h], [GW, 0, gz[i] + h]]), 'beyond')), gRW = [1, 2, 3].map((i) => lines([0.5, 1].map((h) => [[0, 0, gz[i] + h], [0, GD, gz[i] + h]]), 'beyond'));
const gPl = [[0.6, 0.7, 0], [1.9, 0.6, 0], [3.4, 0.9, 0], [0.8, 2.3, 0], [0.7, 0.45, 1], [2.4, 0.45, 1], [1, 6.6, 1], [0.7, 0.8, 2], [1.7, 1.6, 2], [3.4, 0.7, 2], [0.9, 2.9, 2], [0.8, 0.7, 3], [2.9, 0.7, 3], [0.9, 7.2, 3], [3.3, 3.2, 4], [0.6, 6.3, 4], [3, 6.4, 4]].map(([x, y, i], k) => tree(x, y, gz[i] + 0.02, i === 4 ? 1.8 : 1.5 + (k % 3) * 0.35, 0.42 + (k % 2) * 0.12));
const F8 = stepFigure('F8', '니시자와 류에, 가든 앤 하우스(도쿄, 2011)를 만드는 차례. (a) 폭 4 m 땅을 꽉 채운 덩어리. (b) 벽을 다 걷고 바닥판과 기둥 몇 개만 남긴다. 벽이 좁은 방을 더 좁히지 않게 하려는 것이다. (c) 층마다 유리 방을 앞이나 뒤로 밀어 놓고 남은 자리를 뜰로 쓴다. 바닥의 둥근 구멍으로 계단이 돈다. (d) 뜰의 풀이 앞을 가린 결과. 폭 4 m, 벽 없는 바닥판, 층마다의 뜰, 둥근 구멍은 자료에 있다. 깊이·층 높이·기둥 자리·방과 뜰의 자리는 어림이다. 자료가 네 층과 다섯 층을 섞어 말해 네 층과 옥상으로 그렸다 [C36, C37, C50].', [
  ['폭 4 m 의 땅', [box(0, 0, GW, GD, 0, 11.7)]], ['벽 걷기', [...Z([...gSl(0), ...gC])]], ['유리 방과 뜰', [...gSl(1), ...gC, ...Z(gB), ...gG]], ['결과', [...gSl(1), ...gC, ...gB, ...gG, ...gRail, ...gRW, ...gPl]]]);

// ── F9 하를레머 하우트투이넨: 네 층, 집 폭 5.4 m × 4
const hw = 5.6, hn4 = 4, HL = hw * hn4, hd = 7, hh = 2.9;
const recs = (o) => Array.from({ length: 2 }, (_, i) => ({ u: hw * (2 * i + 1) - 2.6, z: hh + 0.02, w: 5.2, h: hh * 1 - 0.3, depth: 1.5, back: 'mass', ...o }));
const hWin = [...Array.from({ length: hn4 }, (_, i) => [{ u: i * hw + (i % 2 ? 3.5 : 0.7), z: 0.9, w: 1.5, h: 1.5 }, { u: i * hw + (i % 2 ? 1.5 : 3.1), z: 0.1, w: 0.95, h: 2.25 }, { u: i * hw + 0.8, z: 2 * hh + 0.8, w: 1.6, h: 1.6 }, { u: i * hw + 3.2, z: 2 * hh + 0.8, w: 1.6, h: 1.6 }, { u: i * hw + 0.8, z: 3 * hh + 0.7, w: 1.6, h: 1.5 }, { u: i * hw + 3.2, z: 3 * hh + 0.7, w: 1.6, h: 1.5 }, { u: i * hw + (i % 2 ? 3.4 : 0.8), z: hh + 0.9, w: 1.4, h: 1.5 }])].flat().map((h) => ({ depth: 0.18, ...h }));
const hB = (r, w, o) => openBox(0, 0, HL, hd, 0, 4 * hh, { S: [...(r ? recs(o) : []), ...(w ? hWin : [])], W: w ? [0, 1, 2, 3].map((k) => ({ u: 2.8, z: k * hh + 0.8, w: 1.5, h: 1.6, depth: 0.18 })) : [] });
const hIn = [0, 1].flatMap((i) => [0, 1].map((j) => ({ tone: 'glass', faces: wall([hw * (2 * i + 1) - 2.3 + j * 3.2, 1.49], [hw * (2 * i + 1) - 0.9 + j * 3.2, 1.49], hh + 0.03, 2 * hh - 0.6).faces.slice(0, 1) })));
const hLog = [0, 1].flatMap((i) => { const c = hw * (2 * i + 1), y = -1.5; return [box(c - 2.6, y, 5.2, 1.49, hh - 0.25, hh, { sep: true }), box(c - 0.3, y - 0.15, 0.6, 0.6, 0, hh - 0.26, { sep: true }), box(c - 0.3, y - 0.15, 0.6, 0.6, hh, 2 * hh - 0.28, { sep: true }), box(c - 0.12, y + 0.46, 0.24, 2.4, hh, 2 * hh - 0.3, { sep: true }), box(c - 2.6, y, 2.29, 0.14, hh, hh + 0.95, { sep: true }), box(c + 0.31, y, 2.29, 0.14, hh, hh + 0.95, { sep: true }), box(c - 2.6, y, 5.2, 1.49, 2 * hh - 0.27, 2 * hh, { sep: true })]; });
const hSt = [0, 1].flatMap((i) => [-1, 1].flatMap((s) => { const c = hw * (2 * i + 1); return Array.from({ length: 5 }, (_, k) => { const x = c + s * (2.6 + (4 - k) * 0.5) ; return box(s > 0 ? x : x - 0.5, -1.35, 0.5, 1.1, 0, ((k + 1) * hh) / 6, { sep: true }); }); }));
const F9 = stepFigure('F9', '헤르만 헤르츠베르허, 하를레머 하우트투이넨 주거(암스테르담, 1982)의 골목 쪽 한 토막(집 네 줄)을 만드는 차례. (a) 골목을 낀 네 층 판. (b) 위층 집의 문 앞을 두 집씩 묶어 반쯤 파낸다. (c) 나머지 반은 골목으로 내밀고 기둥으로 받친다. 계단이 여기로 오르고, 벽 하나가 두 집의 자리를 가른다. (d) 결과. 이 로지아가 발코니이자 문 앞, 걸상, 아래층 문의 지붕이다. 반쯤 물러난 로지아와 그 여러 쓰임, 폭 7 m 골목은 자료에 있다. 네 층, 집 폭 5.6 m, 파낸 깊이와 내민 깊이 1.5 m 씩, 기둥과 계단의 자리는 어림이다. 골목 쪽을 화면 오른쪽에 놓았다 [C44, C45, C50].', [
  ['골목 옆의 판', [hB(0, 0)]], ['반쯤 파내기', [hB(1, 0, { tone: 'zone', back: 'zone' })]], ['반쯤 내밀기, 계단', [hB(1, 1), ...hIn, ...Z([...hLog, ...hSt])]], ['결과', [hB(1, 1), ...hIn, ...hLog, ...hSt]]]);

export const STEPS = [F1, F2, F3, F4, F5, F6, F7, F8, F9];
