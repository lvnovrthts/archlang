// #97 시험 입면: 같은 몸통 하나에 축 값만 바꾼다. 여기에는 원자의 칸(벽 윤곽, 개구부, 창의 물림, 판 끝·기둥의 내밂, 앞에 선 켜)만 적고 값 이름은 적지 않는다.
// 좌표 m. x 는 왼쪽에서, z 는 땅에서 위로. set = 창이 벽 바깥 면에서 물러난 깊이. off = 기둥 바깥 면이 벽 바깥 면에서 안으로 든 거리(음수면 앞).
const r3 = (x) => Math.round(x * 1000) / 1000;
export const BODY = { name: '시험 몸통', nb: 7, bw: 3, nf: 5, fh: 3.2, par: 0.8, t: 0.3, D: 12 };
export const BODIES = [{ ...BODY, name: '판(13베이 3층)', nb: 13, nf: 3 }, { ...BODY, name: '탑(5베이 14층)', nb: 5, nf: 14 }, { ...BODY, name: '짝수 베이(6베이 5층)', nb: 6, nf: 5 }];
const dims = (B) => ({ W: r3(B.nb * B.bw), top: r3(B.nf * B.fh), H: r3(B.nf * B.fh + B.par) });
const hole = (x0, x1, z0, z1, o = {}) => ({ x0: r3(x0), x1: r3(x1), z0: r3(z0), z1: r3(z1), set: 0.15, fill: '창', ...o });
const doorBay = (B) => Math.floor(B.nb / 2);

export function blank(B) {
  const { W, H, top } = dims(B);
  return { B, W, H, top, levels: Array.from({ length: B.nf + 1 }, (_, k) => r3(k * B.fh)), outline: [[0, 0], [W, 0], [W, H], [0, H]], holes: [], lines: [], over: [], struct: { by: '벽' } };
}
// 낱창 벽. w(b, k), h(b, k), dx(b, k): 베이 b, 층 k 의 창 폭·높이·밀림
export function punched(B, { w = 1.5, h = 1.6, sill = 0.9, dx = 0, set = 0.15, from = 0, to = B.nf, door = true, skip = () => false } = {}) {
  const f = blank(B), v = (a, b, k) => (typeof a === 'function' ? a(b, k) : a);
  for (let k = from; k < to; k++) for (let b = 0; b < B.nb; b++) {
    if (skip(b, k)) continue;
    const c = (b + 0.5) * B.bw + v(dx, b, k), z = k * B.fh;
    if (door && k === 0 && b === doorBay(B)) { f.holes.push(hole(c - 0.75, c + 0.75, 0, 2.4, { fill: '문' })); continue; }
    const ww = v(w, b, k); if (!ww) continue;
    f.holes.push(hole(c - ww / 2, c + ww / 2, z + v(sill, b, k), z + v(sill, b, k) + v(h, b, k), { set: v(set, b, k) }));
  }
  return f;
}
// 1층 갈아 끼우기: 'void' 빈 칸과 기둥, 'glass' 유리, 'arch' 큰 개구부
export function ground(f, kind, { set = 0.15, col = 0.5 } = {}) {
  const { B } = f, keep = f.holes.filter((h) => h.z0 >= B.fh - 1e-6), hs = [];
  for (let b = 0; b < B.nb; b++) {
    const x0 = b * B.bw, x1 = x0 + B.bw;
    if (kind === 'void') hs.push(hole(x0 + (b ? col / 2 : col), x1 - (b < B.nb - 1 ? col / 2 : col), 0, B.fh - 0.4, { fill: '빈 칸', set: 0 }));
    if (kind === 'glass') hs.push(hole(x0 + (b ? 0.15 : 0.3), x1 - (b < B.nb - 1 ? 0.15 : 0.3), 0, B.fh - 0.5, { set, fill: '창' }));
    if (kind === 'big') hs.push(hole(x0 + 0.5, x1 - 0.5, b === doorBay(B) ? 0 : 0.4, B.fh - 0.6, { set, fill: b === doorBay(B) ? '문' : '창' }));
  }
  return { ...f, holes: [...hs, ...keep] };
}
export function ribbon(B, { h = 1.4, sill = 0.9, set = 0.15, m = 0, corner = false } = {}) {
  const f = blank(B), e = corner ? 0 : 0.4;
  for (let k = 0; k < B.nf; k++) f.holes.push(hole(e, f.W - e, k * B.fh + sill, k * B.fh + sill + h, { set }));
  f.struct = { by: '기둥', off: 1.0 };
  return f;
}
export function glass(B, { set = 0 } = {}) {
  const f = blank(B);
  for (let k = 0; k < B.nf; k++) for (let b = 0; b < B.nb; b++) f.holes.push(hole(b * B.bw + (b ? 0.04 : 0), (b + 1) * B.bw - (b < B.nb - 1 ? 0.04 : 0), k * B.fh + (k ? 0.05 : 0), (k + 1) * B.fh - 0.05, { set }));
  f.struct = { by: '기둥', off: 1.0 };
  return f;
}
export function frame(B, { c = 0.5, s = 0.5, set = 0.15 } = {}) {
  const f = blank(B);
  for (let k = 0; k < B.nf; k++) for (let b = 0; b < B.nb; b++) f.holes.push(hole(b * B.bw + c / 2, (b + 1) * B.bw - c / 2, k * B.fh, (k + 1) * B.fh - s, { set }));
  f.struct = { by: '기둥', off: 0 };
  return f;
}
export function slots(B, { w = 0.8 } = {}) {
  const f = blank(B);
  for (let b = 0; b < B.nb; b++) f.holes.push(hole((b + 0.5) * B.bw - w / 2, (b + 0.5) * B.bw + w / 2, 0.6, f.top - 0.6));
  return f;
}
// 흩은 창: 씨앗이 있는 난수로 크기와 자리를 고르고, 겹치면 버린다
export function scatter(B, { n = null, seed = 7, sizes = [1.0, 1.5, 2.2, 0.7], set = 0.15 } = {}) {
  const f = blank(B); let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const want = n ?? Math.round(B.nb * B.nf * 0.75), gap = 0.45;
  for (let i = 0; i < 6000 && f.holes.length < want; i++) {
    const a = sizes[Math.floor(rnd() * sizes.length)], x = 0.6 + rnd() * (f.W - 1.2 - a), z = 0.6 + rnd() * (f.top - 1.0 - a);
    if (f.holes.every((h) => x > h.x1 + gap || x + a < h.x0 - gap || z > h.z1 + gap || z + a < h.z0 - gap)) f.holes.push(hole(x, x + a, z, z + a, { set }));
  }
  return f;
}
// 앞으로 나온 띠와 기둥
export const hline = (f, zs, { w = 0.35, proj = 0.2, kind = '판 끝', x0 = 0, x1 = f.W } = {}) => ({ ...f, lines: [...f.lines, ...zs.map((z) => ({ dir: 'h', at: r3(z), a: r3(x0), b: r3(x1), w, proj, kind }))] });
export const vline = (f, xs, { w = 0.5, proj = 0.2, kind = '기둥', z0 = 0, z1 = f.top, edge = w } = {}) => ({ ...f, lines: [...f.lines, ...xs.map((x) => ({ dir: 'v', at: r3(x), a: r3(z0), b: r3(z1), w: x < 1 || x > f.W - 1 ? edge : w, proj, kind }))] });
export const bays = (f) => Array.from({ length: f.B.nb + 1 }, (_, b) => (b === 0 ? 0.3 : b === f.B.nb ? f.W - 0.3 : r3(b * f.B.bw)));
export const depth = (f, d) => ({ ...f, holes: f.holes.map((h, i) => (h.fill === '창' ? { ...h, set: typeof d === 'function' ? d(h, i) : d } : h)) });
export const layer = (f, o) => ({ ...f, over: [...f.over, o] });
export const struct = (f, s) => ({ ...f, struct: s });
export const balcony = (f, { gap = 1.5, from = 1 } = {}) => layer(f, { gap, made: ['판', '난간'], z: f.levels.slice(from, -1), glass: 0, solid: 0.3 });
export const screen = (f, { gap = 0.6, step = 0.5, dir = 'h' } = {}) => layer(f, { gap, made: ['얇은 부재'], step, dir, glass: 0, solid: 0.35, z0: f.B.fh, z1: f.top });
export const second = (f, { gap = 0.8 } = {}) => layer(f, { gap, made: ['유리면'], glass: 0.95, solid: 0.05, z0: f.B.fh, z1: f.H });

// ---- 축마다 시험 입면 ----
const mid = (B) => (B.nb - 1) / 2;
const widths = (B) => (b, k) => [1.5, 0.9, 2.0, 1.2, 0.7, 1.8][k % 6];
const diag = (B) => { const { W, H } = dims(B), A = H / W; const w = A <= 1 ? 1.8 : 2.2 / A; return A <= 1 ? { w, h: w * A } : { w, h: 2.2 }; };
const irr = [0.55, -0.6, 0.35, -0.2, 0.6, -0.5, 0.15, -0.35, 0.5, -0.1, 0.4, -0.55, 0.25];
const gable = (f) => ({ ...f, outline: [[0, 0], [f.W, 0], [f.W, f.top + 0.2], [f.W / 2, r3(f.top + 0.2 + f.W * 0.2)], [0, f.top + 0.2]] });
const stepTop = (f) => { const a = r3(2 * f.B.bw), z = r3(f.top - f.B.fh); return { ...f, outline: [[0, 0], [f.W, 0], [f.W, z], [r3(f.W - a), z], [r3(f.W - a), f.H], [0, f.H]], holes: f.holes.filter((h) => !(h.x0 > f.W - a && h.z0 > z)) }; };
export const TESTS = {
  split: [
    ['한 덩어리', (B) => punched(B)],
    ['기단과 몸통', (B) => hline(ground(punched(B), 'big'), [B.fh])],
    ['삼분', (B) => hline(hline(ground(punched(B, { w: (b, k) => (k === B.nf - 1 ? 0.9 : 1.5), h: (b, k) => (k === B.nf - 1 ? 0.9 : 1.6), sill: (b, k) => (k === B.nf - 1 ? 1.2 : 0.9) }), 'big'), [B.fh, (B.nf - 1) * B.fh]), [B.nf * B.fh + 0.3], { w: 0.6, proj: 0.6, kind: '처마' })],
    ['여러 띠', (B) => punched(B, { w: widths(B), h: 1.6 })],
  ],
  open: [
    ['빈 벽', (B) => ({ ...punched(B, { w: 0 }) })],
    ['낱창', (B) => punched(B)],
    ['띠창', (B) => ribbon(B)],
    ['세로띠', (B) => slots(B)],
    ['격자 틀', (B) => frame(B)],
    ['온 유리', (B) => glass(B)],
  ],
  ratio: [
    ['닫힘', (B) => punched(B, { w: 0.9, h: 1.2, sill: 1.0 })],
    ['보통', (B) => punched(B, { w: 1.8, h: 1.8, sill: 0.8 })],
    ['열림', (B) => punched(B, { w: 2.6, h: 2.6, sill: 0.1 })],
  ],
  align: [
    ['바둑판', (B) => punched(B)],
    ['엇갈림', (B) => punched(B, { dx: (b, k) => (k % 2 ? 0.6 : -0.6), door: false })],
    ['층 줄만', (B) => punched(B, { dx: (b, k) => irr[(b * 3 + k * 5) % 13], w: 1.2, door: false })],
    ['흩음', (B) => scatter(B)],
  ],
  rhythm: [
    ['고름', (B) => punched(B)],
    ['번갈이', (B) => punched(B, { w: (b) => (b % 2 ? 2.2 : 1.0) })],
    ['가운데 넓힘', (B) => punched(B, { w: (b) => (Math.abs(b - mid(B)) < 1 ? 2.6 : 1.2) })],
    ['불규칙', (B) => punched(B, { w: (b) => [1.0, 1.8, 1.3, 2.3, 0.8, 1.6, 2.0, 0.9, 1.4, 2.1, 1.1, 1.7, 0.7][b], door: false })],
  ],
  sym: [
    ['거울, 가운데 빈 칸', (B) => punched(B)],
    ['거울, 가운데 찬 칸', (B) => { const n = { ...B, nb: B.nb - 1, bw: (B.nb * B.bw) / (B.nb - 1) }; const f = punched(n, { door: false }); return { ...f, B, holes: f.holes }; }],
    ['몸통만 거울', (B) => { const f = punched(B, { door: false }); return { ...f, holes: f.holes.map((h) => (h.z0 < B.fh && h.x1 < B.bw * 2 && h.x0 > B.bw ? { ...h, z0: 0, z1: 2.4, fill: '문' } : h)) }; }],
    ['없음', (B) => ({ ...punched(B, { skip: (b) => b < 2 }) })],
  ],
  dir: [
    ['고름', (B) => punched(B)],
    ['수평', (B) => hline(punched(B), punched(B).levels.slice(1, -1), { w: 0.5 })],
    ['수직', (B) => vline(punched(B), bays(punched(B)))],
    ['격자', (B) => { const f = punched(B); return vline(hline(f, f.levels.slice(1, -1), { w: 0.4 }), bays(f), { w: 0.4 }); }],
  ],
  storey: [
    ['층마다', (B) => hline(punched(B), punched(B).levels.slice(1, -1))],
    ['묶음', (B) => { const f = ground(punched(B), 'big'); return vline(hline(f, [B.fh, f.levels[B.nf - 1]], { w: 0.5 }), bays(f), { z0: B.fh, z1: f.levels[B.nf - 1], w: 0.6 }); }],
    ['감춤', (B) => scatter(B, { seed: 11 })],
  ],
  size: [
    ['모두 같음', (B) => punched(B)],
    ['위로 줄어듦', (B) => punched(B, { h: (b, k) => Math.max(0.9, 2.3 - 0.35 * k), sill: 0.6, w: 1.4 })],
    ['하나가 큼', (B) => { const f = punched(B), c = f.W / 2, z = B.fh * Math.min(2, B.nf - 2); return { ...f, holes: [...f.holes.filter((h) => !(h.x0 > c - B.bw * 1.5 && h.x1 < c + B.bw * 1.5 && h.z0 > z && h.z1 < z + B.fh)), hole(c - B.bw * 1.3, c + B.bw * 1.3, z + 0.5, z + 2.7)] }; }],
    ['섞임', (B) => punched(B, { w: (b, k) => [0.8, 1.5, 2.3][(b * 2 + k) % 3], h: (b, k) => [0.8, 1.6, 2.0][(b * 2 + k) % 3], sill: 0.7, door: false })],
  ],
  depth: [
    ['면 맞춤', (B) => depth(punched(B), 0)],
    ['얕음', (B) => depth(punched(B), 0.15)],
    ['깊음', (B) => depth(punched(B), 0.6)],
    ['섞임', (B) => depth(punched(B), (h, i) => [0, 0.3, 0.6][i % 3])],
  ],
  layer: [
    ['홑', (B) => punched(B)],
    ['발코니 켜', (B) => balcony(punched(B, { w: 2.0, h: 2.2, sill: 0.1 }))],
    ['차양 켜', (B) => screen(glass(B))],
    ['겹 유리', (B) => second(punched(B))],
  ],
  bone: [
    ['벽이 받침', (B) => punched(B)],
    ['뼈대가 면에', (B) => frame(B)],
    ['뼈대가 뒤로', (B) => ribbon(B)],
    ['뼈대가 앞으로', (B) => { const f = struct(glass(B), { by: '기둥', off: -1.0 }); return vline(hline(f, f.levels.slice(1), { w: 0.3, proj: 1.0 }), bays(f), { w: 0.5, proj: 1.0 }); }],
  ],
  foot: [
    ['벽으로 앉음', (B) => punched(B)],
    ['유리로 엶', (B) => ground(punched(B), 'glass')],
    ['물러남', (B) => ground(punched(B), 'glass', { set: 1.5 })],
    ['들어 올림', (B) => struct(ground(punched(B), 'void'), { by: '기둥', off: 0 })],
  ],
  crown: [
    ['평평', (B) => punched(B)],
    ['처마', (B) => hline(punched(B), [B.nf * B.fh + 0.3], { w: 0.6, proj: 0.8, kind: '처마', x0: -0.6, x1: B.nb * B.bw + 0.6 })],
    ['기욺', (B) => gable(punched(B))],
    ['단짐', (B) => stepTop(punched(B))],
  ],
  corner: [
    ['닫힘', (B) => punched(B)],
    ['굵힘', (B) => { const f = punched(B, { w: 1.2 }); return vline(f, [0.4, f.W - 0.4], { w: 0.8, proj: 0.15, kind: '모서리 기둥' }); }],
    ['열림', (B) => ribbon(B, { corner: true })],
  ],
  prop: [
    ['전체를 닮음', (B) => { const d = diag(B); return punched(B, { w: d.w, h: d.h, sill: 0.6, door: false }); }],
    ['창끼리 닮음', (B) => punched(B, { w: 1.2, h: 1.8, door: false })],
    ['제각각', (B) => punched(B, { w: (b, k) => [0.8, 1.6, 2.2][(b + k) % 3], h: (b, k) => [1.8, 1.0, 2.0][(b * 2 + k) % 3], sill: 0.7, door: false })],
  ],
};
const sideB = (B) => ({ ...B, nb: 4 });
export const FOUR = [
  ['네 면이 같음', (B) => ({ 앞: punched(B), 옆: punched(sideB(B), { door: false }), 뒤: punched(B, { door: false }), 건너: punched(sideB(B), { door: false }) })],
  ['앞만 다름', (B) => { const f = hline(hline(vline(ground(punched(B, { w: 1.2, h: 2.0, sill: 0.6 }), 'big'), bays(blank(B)), { z0: B.fh, z1: B.nf * B.fh }), [B.fh]), [B.nf * B.fh + 2.3], { w: 0.6, proj: 0.6, kind: '처마' }); const H = B.nf * B.fh + 2.6; return { 앞: { ...f, H, outline: [[0, 0], [f.W, 0], [f.W, H], [0, H]] }, 옆: punched(sideB(B), { w: 0.9, h: 1.2, door: false }), 뒤: punched(B, { w: 0.9, h: 1.2 }), 건너: punched(sideB(B), { w: 0.9, h: 1.2, door: false }) }; }],
  ['면마다 다름', (B) => ({ 앞: glass(B), 옆: punched(sideB(B), { w: 0.9, h: 1.2, door: false }), 뒤: balcony(punched(B, { w: 2.2, h: 2.2, sill: 0.1 })), 건너: slots(sideB(B)) })],
];
// ---- 여러 형식을 겹친 입면 ----
export const MIXED = [
  ['궁전 꼴', (B) => { const f = ground(punched(B, { w: (b) => (b % 2 ? 1.5 : 1.0), h: (b, k) => 2.3 - 0.35 * k, sill: 0.6, set: 0.4 }), 'big', { set: 0.4 }); const g = { ...f, holes: f.holes.map((h) => (h.z0 > (B.nf - 1) * B.fh ? { ...h, x0: r3((h.x0 + h.x1) / 2 - 0.4), x1: r3((h.x0 + h.x1) / 2 + 0.4) } : h)) }; return hline(vline(hline(g, [B.fh, g.levels[B.nf - 1]], { w: 0.5 }), bays(g), { z0: B.fh, z1: g.levels[B.nf - 1] }), [g.top + 0.3], { w: 0.6, proj: 0.7, kind: '처마' }); }],
  ['흰 상자', (B) => { const f = ribbon(B, { corner: true }); return struct(ground({ ...f, holes: f.holes.slice(1) }, 'void', { col: 0.3 }), { by: '기둥', off: 1.0 }); }],
  ['판 아파트', (B) => struct(balcony(ground(frame(B, { c: 0.4, s: 0.4, set: 0.4 }), 'void')), { by: '기둥', off: 0 })],
  ['구멍 난 상자', (B) => { const f = depth(scatter({ ...B }, { seed: 5 }), 0.6); return struct(ground({ ...f, holes: f.holes.filter((h) => h.z0 > B.fh) }, 'void'), { by: '기둥', off: 0 }); }],
  ['옷 입힌 옛 벽', (B) => second(punched(B, { w: 1.2, h: (b, k) => Math.max(0.9, 2.3 - 0.35 * k), sill: 0.6 }))],
  ['뼈대를 입은 유리', (B) => { const f = struct(glass(B), { by: '기둥', off: -1.0 }); const g = ground(f, 'glass', { set: 1.5 }); return screen(vline(hline(g, g.levels.slice(1), { w: 0.3, proj: 1.0 }), bays(g), { w: 0.5, proj: 1.0 }), { gap: 0.5 }); }],
];

// 층 범위로 잘라 따로 판정한다
export function crop(f, k0, k1) {
  const a = f.levels[k0], b = f.levels[k1], mvz = (z) => r3(z - a);
  return { ...f, H: r3(b - a), top: r3(b - a), levels: f.levels.slice(k0, k1 + 1).map(mvz), outline: [[0, 0], [f.W, 0], [f.W, r3(b - a)], [0, r3(b - a)]], holes: f.holes.filter((h) => h.z0 >= a - 0.02 && h.z1 <= b + 0.02).map((h) => ({ ...h, z0: mvz(h.z0), z1: mvz(h.z1) })), lines: f.lines.filter((l) => l.dir === 'h' && l.at >= a && l.at <= b).map((l) => ({ ...l, at: mvz(l.at) })) };
}
// 한 건물, 네 면. 앞면은 1~2층과 3~6층이 다르다
export function oneBuilding() {
  const B = { ...BODY, nf: 6 }, low = glass({ ...B, nf: 2 }), hi = scatter({ ...B, nf: 4, par: B.par }, { seed: 21, set: 0.6, n: 17 }), z = 2 * B.fh, base = blank(B);
  const front = { ...base, struct: { by: '기둥', off: 1.0 }, holes: [...low.holes.map((h) => ({ ...h, set: 1.5 })), ...hi.holes.map((h) => ({ ...h, z0: r3(h.z0 + z), z1: r3(h.z1 + z) }))] };
  return { 앞: front, 옆: ribbon({ ...B, nb: 4 }), 뒤: balcony(frame(B)), 건너: slots({ ...B, nb: 4 }) };
}
