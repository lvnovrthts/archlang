// #166 단계 매스 그림. 아홉 건축가의 대표작 하나씩을 시작 도형 → 조작 → 결과로 그린다.
// 치수는 공개 자료의 비례를 따른 어림(m)이다. 같은 등각 방향(남서쪽 위), 층선 없이 한 덩어리, 같은 선.
import { visible, keyhole, AXON, FH, prism, box, band, rot, xprism } from './mass.mjs';

// ---- 덩어리 도구 (높이를 m 로) ----
const B = (x, y, w, d, z0, z1, o = {}) => box(x, y, w, d, z0 / FH, z1 / FH, o);
const P = (foot, z0, z1, o = {}) => prism(foot, z0 / FH, z1 / FH, o);
// 세 점을 지나는 평면 z = a x + b y + c
const plane3 = ([x1, y1, z1], [x2, y2, z2], [x3, y3, z3]) => { const ux = x2 - x1, uy = y2 - y1, uz = z2 - z1, vx = x3 - x1, vy = y3 - y1, vz = z3 - z1; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; return [-nx / nz, -ny / nz, (nx * x1 + ny * y1 + nz * z1) / nz]; };
// 박공집: 가운데 (cx, cy), 길이 L, 폭 W, 방향 deg, 바닥 z0, 처마 e, 용마루 r
function house(cx, cy, L, W, deg, z0, e, r, o = {}) {
  const t = (deg * Math.PI) / 180, u = [Math.cos(t), Math.sin(t)], n = [-u[1], u[0]], s = [cx - (u[0] * L) / 2, cy - (u[1] * L) / 2];
  const at = (a, z) => [s[0] + n[0] * a, s[1] + n[1] * a, z];
  return xprism([at(-W / 2, z0), at(W / 2, z0), at(W / 2, z0 + e), at(0, z0 + r), at(-W / 2, z0 + e)], [u[0] * L, u[1] * L, 0], o);
}
// 비스듬한 관: 바닥 가운데선 p → q, 폭 w, 높이 h
function tube(p, q, w, h, o = {}) {
  const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), n = [-dy / l, dx / l];
  const at = (a, z) => [p[0] + n[0] * a, p[1] + n[1] * a, z];
  return xprism([at(-w / 2, p[2]), at(w / 2, p[2]), at(w / 2, p[2] + h), at(-w / 2, p[2] + h)], [dx, dy, q[2] - p[2]], o);
}
const ngon = (cx, cy, r, k = 12) => Array.from({ length: k }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / k), cy + r * Math.sin((2 * Math.PI * i) / k)]);
const Z = { tone: 'zone' };

// ---- 그림 도구 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role = 'beyond') => ({ kind: 'polyline', points, role });
function render(solids, extra = []) {
  const out = [];
  for (const r of visible(solids, AXON)) {
    const up = r.f.n[2] > 0.3, role = r.f.tone === 'zone' ? 'zone' : r.f.tone === 'ghost' ? 'ghost' : up ? 'space' : 'mass';
    if (role === 'space') out.push(poly(keyhole(r.pts, r.holes), 'space'), line([...r.pts, r.pts[0]]), ...r.holes.map((h) => line([...h, h[0]])));
    else out.push(poly(r.holes.length ? keyhole(r.pts, r.holes) : r.pts, role));
  }
  return [...out, ...extra];
}
const bb = (s) => { const p = s.flatMap((o) => o.points ?? [o.at]); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
const r3 = (v) => +v.toFixed(3);
const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [r3(a + x), r3(b + y)]) } : {}), ...(o.at ? { at: [r3(o.at[0] + x), r3(o.at[1] + y)] } : {}) }));
// 한 건물의 단계들을 같은 축척의 칸으로
function steps(list) {
  const d = list.map(([t, s, extra]) => { const sh = render(s, extra ? extra(AXON.to) : []); return { t, sh, b: bb(sh) }; });
  const W = Math.max(...d.map((x) => x.b[2] - x.b[0])) * 1.1, H = Math.max(...d.map((x) => x.b[3] - x.b[1])) * 1.08;
  return d.map((x) => ({ title: x.t, width: r3(W), height: r3(H), shapes: mv(x.sh, W / 2 - (x.b[0] + x.b[2]) / 2, (H - (x.b[3] - x.b[1])) / 2 - x.b[1]) }));
}

// ---- 1. SANAA 뉴 뮤지엄: 덩어리 → 일곱 상자 → 줄이고 밀기 → 다시 붙임 ----
const NM = { W: 21.6, D: 34, L: [[0, 7.5, 0, 0, 0, 0], [7.5, 14.5, 3, 0, 0, 1.5], [14.5, 21.5, 0.5, 4, 1.5, 0], [21.5, 30, 4, 1, 0, 2], [30, 36, 2, 6, 2.5, 0.5], [36, 42, 6, 4, 1, 1], [42, 48, 4, 9, 0.5, 3]] };
const nmBox = (gap, shift, tone) => NM.L.map(([a, b, f, k, l, r], i) => (shift ? B(l, f, NM.W - l - r, NM.D - f - k, a + i * gap, b + i * gap - (i ? 0 : 0), i && tone ? Z : {}) : B(0, 0, NM.W, NM.D, a + i * gap, b + i * gap, tone ? Z : {})));
const F_SANAA = steps([
  ['대지에 찬 덩어리', [B(0, 0, NM.W, NM.D, 0, 48)]],
  ['높이 다른 일곱 상자', nmBox(1.2, false, false)],
  ['줄이고 앞뒤로 민다', nmBox(1.2, true, true)],
  ['다시 붙인다', nmBox(0, true, false)],
]);

// ---- 2. 헤르초크 & 드 뫼롱 비트라하우스: 박공집 → 늘이기 → 셋 놓기 → 돌려 쌓기 ----
const HS = { W: 8, e: 4.6, r: 7 };
const h = (cx, cy, L, deg, lv, o) => house(cx, cy, L, HS.W, deg, lv * HS.r, HS.e, HS.r, o);
const vA = (L, o) => h(0, 0, L, 0, 0, o);
const v0 = [h(26, 16, 30, 75, 0), h(-8, 22, 28, 120, 0)];
const v1 = [h(4, 10, 36, 35, 1), h(-16, 18, 26, 100, 1)];
const v2 = [h(16, 30, 30, -20, 2), h(-6, 20, 30, 10, 2)];
const F_HDM = steps([
  ['박공집 하나를 길게 늘인다', [vA(34, Z)]],
  ['방향을 달리해 셋', [vA(34), ...v0.map((s) => ({ ...s, ...Z }))]],
  ['돌려 가며 쌓는다', [vA(34), ...v0, ...[...v1, ...v2].map((s) => ({ ...s, ...Z }))]],
]);

// ---- 3. 이토 도요 센다이 미디어테크: 정육면체 → 판 일곱 → 관 열셋 ----
const MT = { plates: [6, 11, 15.5, 20, 24.5, 29, 35.4], t: 0.6, tubes: [[8, 8, 4.5], [42, 9, 4], [9, 41, 4], [41, 42, 4.5], [18, 24, 2], [26, 14, 1.5], [33, 27, 2.6], [24, 35, 1.6], [14, 33, 1.3], [35, 18, 1.4], [20, 8, 1.2], [44, 30, 1.6], [30, 44, 1.3]] };
const mtPlates = (o = {}) => MT.plates.map((z) => B(0, 0, 50, 50, z - MT.t, z, o));
const mtTubes = () => MT.tubes.flatMap(([x, y, r]) => [0, ...MT.plates.slice(0, -1)].map((z0, i) => P(ngon(x, y, r), z0, MT.plates[i] - MT.t, Z)));
const F_ITO = steps([
  ['정육면체', [B(0, 0, 50, 50, 0, 35.4)]],
  ['판 일곱 장으로 켠다', mtPlates(Z)],
  ['굵기가 다른 관 열셋을 세운다', MT.tubes.map(([x, y, r]) => P(ngon(x, y, r), 0, 35.4, Z))],
  ['판을 관에 꿴다', [...mtPlates(), ...mtTubes()]],
]);

// ---- 4. 후지모토 소우 House NA: 판 하나 → 반 층씩 엇갈린 판 → 판마다 방 크기 틀 ----
const NA = { xs: [0, 3.2, 6, 8.8, 11.6], ys: [0, 2.3, 4.6], start: [0, 1.3, 0.65, 1.95, 1.3, 0, 1.95, 0.65], top: [7.8, 9.1, 5.85, 8.45, 6.5, 5.2, 7.15, 3.25], h: 2.6 };
const naCells = () => { const out = []; let k = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++, k++) { const x = NA.xs[i], y = NA.ys[j], w = NA.xs[i + 1] - x, d = NA.ys[j + 1] - y; const zs = [0]; for (let z = NA.start[k]; z < NA.top[k] - 0.01; z += NA.h) if (z > 0.01) zs.push(z); out.push({ x, y, w, d, zs: zs.sort((a, b) => a - b), top: NA.top[k] }); } return out; };
const naPlates = (o = {}) => naCells().flatMap((c) => c.zs.slice(1).map((z) => B(c.x, c.y, c.w, c.d, z - 0.25, z, { sep: true, ...o })));
const naRooms = () => naCells().flatMap((c) => [...c.zs, c.top].slice(0, -1).map((z, i, a) => B(c.x, c.y, c.w, c.d, z, i + 1 < a.length ? a[i + 1] : c.top, { sep: true })));
const F_FUJI = steps([
  ['작은 판 하나', [B(3.2, 0, 2.8, 2.3, 1.05, 1.3, Z)]],
  ['판을 반 층씩 엇갈려 놓는다', naPlates(Z)],
  ['판마다 방 크기 틀을 씌운다', naRooms()],
]);

// ---- 5. 크리스티안 케레즈 한 벽의 집: 덩어리 → 벽 한 장 → 판을 벽에 건다 ----
const KZ = { hex: [[0, 5.5], [3, 0], [19, 0], [22, 5.5], [19, 11], [3, 11]], wall: band([[11, 0], [11, 1.2], [8.6, 3.6], [13.4, 6.2], [9.2, 8.6], [11, 10], [11, 11]], 0.35), sl: [[0, 0.3], [3.3, 3.6], [6.6, 6.9], [9.9, 10.2]] };
const F_KEREZ = steps([
  ['육각 덩어리', [P(KZ.hex, 0, 10.2)]],
  ['벽 한 장이 두 집을 가른다', [P(KZ.wall, 0, 10.2, Z)]],
  ['판 넷을 벽에 건다', [...KZ.sl.map(([a, b]) => P(KZ.hex, a, b)), ...KZ.sl.slice(0, -1).map(([, b], i) => P(KZ.wall, b, KZ.sl[i + 1][0], Z))]],
]);

// ---- 6. 페터 춤토르 발스 온천: 비탈 속 덩어리 → 돌 테이블 열다섯 → 지붕판 → 비탈에 묻는다 ----
const VS = { xs: [8, 10, 12, 9, 7], ys: [9, 12, 8], g: 3 };
const vsCells = () => { const out = []; let y = 0; for (const d of VS.ys) { let x = 0; for (const w of VS.xs) { out.push([x, y, w, d]); x += w + VS.g; } y += d + VS.g; } return out; };
const vsBlocks = (o = {}) => vsCells().map(([x, y, w, d], i) => B(x + ((i * 7) % 3) * 0.4, y + ((i * 5) % 3) * 0.3, w - 0.8, d - 0.6, 0, 5, o));
const vsRoofs = (o = {}) => vsCells().map(([x, y, w, d]) => B(x - VS.g / 2 + 0.3, y - VS.g / 2 + 0.3, w + VS.g - 0.6, d + VS.g - 0.6, 5, 5.6, o));
const hill = (z) => [P([[-8, 36.5], [64, 36.5], [64, 52], [-8, 52]], 0, 14, { plane: plane3([-8, 36.5, z], [64, 36.5, z], [0, 52, 14]), tone: 'ghost' }), P([[59.5, -6], [70, -6], [70, 36.5], [59.5, 36.5]], 0, 8, { plane: plane3([59.5, -6, z], [59.5, 36.5, z], [70, 0, 8]), tone: 'ghost' })];
const F_ZUM = steps([
  ['비탈을 파낸 자리', [B(-1.5, -1.5, 61, 38, 0, 5.6, Z), ...hill(5.6)]],
  ['돌 테이블 열다섯', vsBlocks(Z)],
  ['테이블마다 지붕판, 사이는 틈', [...vsBlocks(), ...vsRoofs(Z)]],
  ['비탈에 다시 묻는다', [...vsBlocks(), ...vsRoofs(), ...hill(5.6).map((x) => ({ ...x, tone: 'zone' }))]],
]);

// ---- 7. 데이비드 치퍼필드 헵워스 웨이크필드: 낮은 덩어리 → 블록 열로 가름 → 높이 달리 → 지붕마다 기울임 ----
const HW = [
  [[0, 0], [13, -2], [27, 0], [41, -3], [57, -1], [70, 0]],
  [[1, 20], [15, 21], [28, 19], [43, 22], [56, 20], [69, 21]],
  [[2, 41], [14, 42], [29, 40], [42, 43], [57, 41], [68, 42]],
];
const hwQuads = () => { const q = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) q.push([HW[j][i], HW[j][i + 1], HW[j + 1][i + 1], HW[j + 1][i]]); return q; };
const hwH = [11, 14, 12, 15, 10, 13, 11, 14, 12, 13], hwS = [[0.18, 0], [0, 0.15], [-0.2, 0], [0, -0.16], [0.15, 0.1], [0, 0.18], [-0.18, 0], [0.12, -0.12], [0, 0.17], [-0.16, 0]];
const ctr = (q) => [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length];
const hwOuter = [...HW[0], HW[1][5], ...[...HW[2]].reverse(), HW[1][0]];
const F_CHIP = steps([
  ['강가의 낮은 덩어리', [P(hwOuter, 0, 12)]],
  ['방 크기 블록 열로 가른다', hwQuads().map((q) => P(q, 0, 12, { sep: true, ...Z }))],
  ['블록마다 높이를 달리', hwQuads().map((q, i) => P(q, 0, hwH[i]))],
  ['블록마다 지붕을 기울인다', hwQuads().map((q, i) => { const [cx, cy] = ctr(q), [a, b] = hwS[i]; return P(q, 0, hwH[i] + 3, { plane: [a, b, hwH[i] - a * cx - b * cy], ...Z }); })],
]);

// ---- 8. 알바루 시자 이베레 카마르구 재단: 몸통 → 한 끝을 휜다 → 경사로를 밖으로 → 뒤 날개 ----
const arc = Array.from({ length: 9 }, (_, i) => { const t = Math.PI / 2 + (Math.PI * i) / 8; return [8 + 12 * Math.cos(t) * 1.25, 12 + 12 * Math.sin(t)]; });
const IB = { body: [[8, 0], [36, 0], [36, 24], [8, 24]], curved: [[36, 0], [36, 24], ...arc] };
const ibTip = (x, y, z, o) => B(x - 2.3, y - 2.3, 4.6, 4.6, z - 0.2, z + 3.6, o);
const ibRamps = (o) => [tube([34, 0, 1], [20, -10, 7.5], 3, 3.4, o), tube([20, -10, 7.5], [10, 0, 14], 3, 3.4, o), ibTip(20, -10, 7.5, o), tube([12, 0, 14.5], [26, -10, 21], 3, 3.4, o), ibTip(26, -10, 21, o)];
const F_SIZA = steps([
  ['곧은 몸통', [P([[-7, 0], [36, 0], [36, 24], [-7, 24]], 0, 22)]],
  ['한 끝을 둥글게 휜다', [P(IB.curved, 0, 22, Z)]],
  ['경사로를 몸통 밖으로 꺼낸다', [P(IB.curved, 0, 22), ...ibRamps(Z)]],
  ['옆에 낮은 ㄱ자 날개를 붙인다', [P(IB.curved, 0, 22), ...ibRamps(), P([[36, 6], [58, 6], [58, 34], [20, 34], [20, 24], [36, 24]], 0, 9, Z)]],
]);

// ---- 9. 안도 다다오 빛의 교회: 정육면체 셋 → 15° 벽이 꿰뚫음 → 십자 틈 ----
const AN = { s: 5.9 };
const anWall = (o) => { const t = (-15 * Math.PI) / 180, u = [Math.cos(t), Math.sin(t)], p = [5, 3.2], L = 22; return P(band([p, [p[0] + u[0] * L, p[1] + u[1] * L]], 0.4), 0, AN.s, o); };
const xs = 16.16; // 벽 남쪽 면이 상자 앞면을 지나는 자리: 앞면을 여기서 나눠야 꿰뚫은 선이 남는다
const anBox = [B(0, 0, xs, AN.s, 0, AN.s), B(xs, 0, 3 * AN.s - xs, AN.s, 0, AN.s)];
const cross = (to) => { const f = (pts) => pts.map(([y, z]) => to([0, y, z])); const s = AN.s; return [poly(f([[2.85, 0], [3.05, 0], [3.05, s], [2.85, s]]), 'zone'), poly(f([[0, 3.85], [s, 3.85], [s, 4.05], [0, 4.05]]), 'zone')]; };
const F_ANDO = steps([
  ['정육면체 셋을 잇는다', [0, 1, 2].map((i) => B(i * AN.s, 0, AN.s, AN.s, 0, AN.s, { sep: true }))],
  ['15° 벽이 꿰뚫는다', [...anBox, anWall(Z)]],
  ['제단 벽에 십자 틈', [...anBox, anWall()], cross],
]);

export const STEPS = { sanaa: F_SANAA, hdm: F_HDM, ito: F_ITO, fujimoto: F_FUJI, kerez: F_KEREZ, zumthor: F_ZUM, chipperfield: F_CHIP, siza: F_SIZA, ando: F_ANDO };
