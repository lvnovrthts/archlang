// #134 유형 도판의 그리기. 같은 몸통(폭 21 m = 3 m 베이 일곱, 층높이 3.2 m 다섯 층, 난간 0.8 m)에 유형마다 한 칸.
// 좌표 m, x 는 왼쪽에서, z 는 땅에서 위로. 볕은 왼쪽 위 45도에서 든다: 깊이 d 만큼 물러난 창은 위와 왼쪽에 폭 d 의 그늘,
// p 만큼 내민 것은 오른쪽 아래로 p 만큼 그늘을 던진다. 그늘은 45도 빗금(note)이다.
const r2 = (x) => Math.round(x * 100) / 100;
export const BODY = { nb: 7, bw: 3, nf: 5, fh: 3.2, par: 0.8 };
export const W = BODY.nb * BODY.bw, TOP = BODY.nf * BODY.fh, H = TOP + BODY.par;
export const rect = (a, b, c, d) => [[r2(a), r2(b)], [r2(c), r2(b)], [r2(c), r2(d)], [r2(a), r2(d)]];
export const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const line = (points, role) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role });
export const text = (at, t, size, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, ...(size ? { size } : {}), ...o });
export const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [r2(a + x), r2(b + y)]) } : {}), ...(o.at ? { at: [r2(o.at[0] + x), r2(o.at[1] + y)] } : {}) }));

// 사각형 R 에서 S 를 뺀 조각들. R, S = [x0, z0, x1, z1]
export function cut(R, S) {
  const [a, b, c, d] = R, [e, f, g, h] = S;
  if (e >= c || g <= a || f >= d || h <= b) return [R];
  return [[a, b, c, Math.max(b, f)], [a, Math.min(d, h), c, d], [a, Math.max(b, f), Math.max(a, e), Math.min(d, h)], [Math.min(c, g), Math.max(b, f), c, Math.min(d, h)]].filter(([p, q, r, s]) => r - p > 0.01 && s - q > 0.01);
}
const cutAll = (R, Ss) => Ss.reduce((ps, S) => ps.flatMap((p) => cut(p, S)), [R]);
const asPoly = (R) => rect(...R);

// 볼록 다각형과 선분 P0→P1 의 겹침 [t0, t1] (Cyrus–Beck). 없으면 null
function clipT(P0, P1, pg) {
  let t0 = 0, t1 = 1; const dx = P1[0] - P0[0], dy = P1[1] - P0[1];
  const n = pg.length, area = pg.reduce((s, p, i) => s + p[0] * pg[(i + 1) % n][1] - pg[(i + 1) % n][0] * p[1], 0), sg = Math.sign(area) || 1;
  for (let i = 0; i < n; i++) {
    const A = pg[i], B = pg[(i + 1) % n], nx = sg * (B[1] - A[1]), ny = -sg * (B[0] - A[0]); // 바깥쪽 법선
    const num = nx * (P0[0] - A[0]) + ny * (P0[1] - A[1]), den = nx * dx + ny * dy;
    if (Math.abs(den) < 1e-12) { if (num > 0) return null; continue; }
    const t = -num / den;
    if (den < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}
// 선분에서 막는 다각형 아래 부분을 뺀 조각들
export function segMinus(P0, P1, blocks) {
  let iv = [[0, 1]];
  for (const pg of blocks) { const c = clipT(P0, P1, pg); if (!c) continue; iv = iv.flatMap(([a, b]) => [[a, Math.min(b, c[0])], [Math.max(a, c[1]), b]].filter(([x, y]) => y - x > 1e-3)); }
  const at = (t) => [P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t];
  return iv.map(([a, b]) => [at(a), at(b)]);
}
// 그늘 빗금: shade 다각형들 안, blocks 밖에 45도 선을 긋는다. 이어지는 선은 지그재그 하나로 묶는다
export function hatch(shade, blocks = [], step = 0.2) {
  const out = [];
  for (const pg of shade) {
    const xs = pg.map((p) => p[0]), ys = pg.map((p) => p[1]);
    const lo = Math.min(...ys) - Math.max(...xs), hi = Math.max(...ys) - Math.min(...xs);
    let run = [], flip = false;
    const flush = () => { if (run.length >= 2) out.push(line(run, 'note')); run = []; };
    for (let c = Math.ceil(lo / step) * step; c <= hi; c += step) {
      const P0 = [Math.min(...xs) - 1, Math.min(...xs) - 1 + c], P1 = [Math.max(...xs) + 1, Math.max(...xs) + 1 + c];
      const t = clipT(P0, P1, pg); if (!t) { flush(); continue; }
      const at = (u) => [P0[0] + (P1[0] - P0[0]) * u, P0[1] + (P1[1] - P0[1]) * u];
      const segs = segMinus(at(t[0]), at(t[1]), blocks).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.03);
      if (segs.length !== 1) { flush(); for (const [a, b] of segs) out.push(line([a, b], 'note')); continue; }
      const [a, b] = segs[0];
      run.push(...(flip ? [b, a] : [a, b])); flip = !flip;
    }
    flush();
  }
  return out;
}
const inBody = [0, -0.5, W, H];
const clipR = ([a, b, c, d], [e, f, g, h] = inBody) => [Math.max(a, e), Math.max(b, f), Math.min(c, g), Math.min(d, h)];
const ok = ([a, b, c, d]) => c - a > 0.01 && d - b > 0.01;

// 한 칸 그리기. cell = { body: [다각형], glass: [{r, d}], joints: [선], mull: [선], front: [{r?|pg?, p, role}] }
export function render(cell) {
  const out = [], fr = cell.front ?? [], frontPolys = fr.map((f) => f.pg ?? asPoly(f.r)), frontRects = fr.filter((f) => f.r).map((f) => f.r);
  for (const b of cell.body ?? [asPoly([0, 0, W, H])]) out.push(poly(b, 'mass'));
  const shade = [];
  for (const g of cell.glass ?? []) {
    const pieces = cutAll(g.r, frontRects);
    for (const p of pieces) out.push(poly(asPoly(p), g.role ?? 'space'), poly(asPoly(p), 'opening'));
    const [x0, z0, x1, z1] = g.r, d = Math.min(g.d ?? 0, z1 - z0, x1 - x0);
    if (d > 0.04) { shade.push(asPoly([x0, z1 - d, x1, z1])); if (z1 - d - z0 > 0.02) shade.push(asPoly([x0, z0, x0 + d, z1 - d])); }
    if ((g.d ?? 0) >= 0.2 && !g.noFrame) for (const p of pieces) if (p[2] - p[0] > 0.6 && p[3] - p[1] > 0.6) out.push(poly(asPoly([p[0] + 0.07, p[1] + 0.07, p[2] - 0.07, p[3] - 0.07]), 'opening'));
  }
  for (const j of cell.joints ?? []) for (const [a, b] of segMinus(j[0], j[1], frontPolys)) out.push(line([a, b], 'beyond'));
  for (const m of cell.mull ?? []) for (const [a, b] of segMinus(m[0], m[1], frontPolys)) out.push(line([a, b], 'beyond'));
  for (const f of fr) {
    const pg = f.pg ?? asPoly(f.r); out.push(poly(pg, f.role ?? 'mass'));
    if (f.p > 0.02) {
      if (f.r) { const [a, c, b, e] = f.r, p = f.p; for (const s of [[a + p, c - p, b + p, Math.min(c, e - p)], [Math.max(b, a + p), c, b + p, e - p]].map((s) => clipR(s)).filter(ok)) shade.push(asPoly(s)); }
      else shade.push(f.pg.map(([x, y]) => [x + f.p, y - f.p]));
    }
  }
  out.push(...hatch(shade, frontPolys, cell.step ?? 0.2));
  for (const e of cell.extra ?? []) out.push(e);
  out.push(line([[-1, 0], [W + 1, 0]], 'beyond'));
  return out;
}

const { nb, bw, nf, fh } = BODY, mid = Math.floor(nb / 2);
const bays = [...Array(nb).keys()], floors = [...Array(nf).keys()];
const zone = (r, p = 0) => ({ r, p, role: 'zone' }), solid = (r, p) => ({ r, p, role: 'mass' });
const diag = (A, B, w) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (-(B[1] - A[1]) / L) * w / 2, ny = ((B[0] - A[0]) / L) * w / 2; return [[A[0] + nx, A[1] + ny], [B[0] + nx, B[1] + ny], [B[0] - nx, B[1] - ny], [A[0] - nx, A[1] - ny]]; };

export const CELLS = {
  E1: () => ({ // 구멍 벽: 내력벽에 낱창, 창 0.25 m 물림, 처마 돌림띠와 기단 줄눈
    glass: floors.flatMap((k) => bays.map((b) => { const c = (b + 0.5) * bw, z = k * fh; return k === 0 && b === mid ? { r: [c - 0.75, 0, c + 0.75, 2.4], d: 0.3 } : { r: [c - 0.75, z + 0.9, c + 0.75, z + 0.9 + (k === nf - 1 ? 1.3 : 1.6)], d: 0.25 }; })),
    joints: [[[0, 0.6], [W, 0.6]], [[0, fh], [W, fh]]],
    front: [solid([0, TOP + 0.1, W, TOP + 0.45], 0.3)],
  }),
  E2: () => ({ // 띠창: 기둥이 1.5 m 물러나 1층이 비고, 위층은 허리벽과 띠창
    body: [asPoly([0, fh - 0.4, W, H])],
    glass: [{ r: [0, 0, W, fh - 0.4], d: 1.5, noFrame: true }, ...floors.slice(1).map((k) => ({ r: [0.4, k * fh + 0.9, W - 0.4, k * fh + 2.3], d: 0.12 }))],
    mull: floors.slice(1).flatMap((k) => Array.from({ length: 13 }, (_, i) => [[0.4 + (i + 1) * 1.5, k * fh + 0.9], [0.4 + (i + 1) * 1.5, k * fh + 2.3]])),
    front: [1.5, 7.5, 13.5, 19.5].map((x) => zone([x - 0.18, 0, x + 0.18, fh - 0.4])),
  }),
  E3: () => { // 뼈대 격자: 기둥·보가 0.1 m 내밀고, 칸마다 허리벽과 창
    const cols = Array.from({ length: nb + 1 }, (_, i) => { const x = i * bw; return [Math.max(0, x - 0.25), Math.min(W, x + 0.25)]; });
    const beams = [...floors.map((k) => (k + 1) * fh), H].flatMap((z) => bays.map((b) => zone([cols[b][1], z - 0.5, cols[b + 1][0], z], 0.1)));
    return {
      glass: floors.flatMap((k) => bays.map((b) => ({ r: [cols[b][1] + 0.1, k === 0 && b === mid ? 0 : k * fh + 0.9, cols[b + 1][0] - 0.1, (k + 1) * fh - 0.5], d: 0.25 }))),
      mull: floors.flatMap((k) => bays.map((b) => { const x0 = cols[b][1] + 0.1, x1 = cols[b + 1][0] - 0.1, z = (k + 1) * fh - 1.1; return [[x0, z], [x1, z]]; })),
      front: [...cols.map(([a, c]) => zone([a, 0, c, H], 0.1)), ...beams],
    };
  },
  E4: () => { // 유리 격자: 멀리언 1.5 m, 층마다 불투명 띠, 1층 로비는 2 m 물러나고 기둥만 면에
    const ms = Array.from({ length: 13 }, (_, i) => (i + 1) * 1.5);
    return {
      body: [asPoly([0, TOP, W, H])],
      glass: [{ r: [0, 0, W, fh], d: 2, noFrame: true }, { r: [0, fh, W, TOP], d: 0 }],
      mull: [...floors.slice(1).flatMap((k) => [[[0, k * fh], [W, k * fh]], [[0, k * fh + 0.9], [W, k * fh + 0.9]]]), [[0, TOP - 0.01], [W, TOP - 0.01]], ...[0.3, 0.6].map((dz) => [[0, TOP + dz], [W, TOP + dz]])],
      front: [...ms.map((x) => solid([x - 0.05, fh, x + 0.05, TOP], 0.15)), ...[0.35, 7, 14, W - 0.35].map((x) => zone([Math.max(0, x - 0.35), 0, Math.min(W, x + 0.35), fh]))],
    };
  },
  E5: () => { // 패널 판: 판 1.5 × 1.2 m, 줄눈이 층과 따로 간다. 창은 판 두 칸 폭, 한 칸 높이, 면 맞춤
    const ph = 1.2, rows = Math.round(H / ph), row = (k) => Math.round((k * fh) / ph) + 1;
    const glass = [{ r: [9, 0, 10.5, 2.4], d: 0.3 }, ...floors.flatMap((k) => [1, 4, 9, 12].map((c) => ({ r: [c * 1.5, row(k) * ph, (c + 2) * 1.5, (row(k) + 1) * ph], d: 0.03 })))];
    const holes = glass.map((g) => asPoly(g.r));
    const joints = [...Array.from({ length: 13 }, (_, i) => [[(i + 1) * 1.5, 0], [(i + 1) * 1.5, H]]), ...Array.from({ length: rows - 1 }, (_, i) => [[0, (i + 1) * ph], [W, (i + 1) * ph]])].flatMap(([a, b]) => segMinus(a, b, holes));
    return { glass, joints, front: [] };
  },
  E6: () => { // 이음매 없는 면: 굽은 윤곽, 들린 밑면 아래 물러난 입구, 면을 따라 흐르는 창 하나
    const arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
    const P = Math.PI, under = Array.from({ length: 13 }, (_, i) => { const x = 15 - (i * 11) / 12; return [x, 2.8 * Math.sin((P * (15 - x)) / 11) ** 0.6]; });
    const outline = [[15, 0], [W, 0], ...arc(W - 6, H - 6, 6, 0, P / 2), [6.5, H], ...arc(6.5, H - 6.5, 6.5, P / 2, P), [0, 3], ...arc(3, 3, 3, P, 1.5 * P, 6), [4, 0], ...under.reverse().map(([x, y]) => [x, y])].map(([x, y]) => [r2(x), r2(y)]);
    const band = [...Array.from({ length: 11 }, (_, i) => { const x = 3 + i * 1.5; return [x, 8 + 2.2 * Math.sin((P * (x - 3)) / 15)]; })];
    const win = [...band, ...band.slice().reverse().map(([x, y], i, a) => [x, y + 0.6 + 0.9 * Math.sin((P * (x - 3)) / 15)])];
    return {
      body: [outline],
      glass: [{ r: [5.6, 0, 13.4, 2.2], d: 1.6, noFrame: true }],
      front: [],
      extra: [poly(win, 'space'), poly(win, 'opening'), ...hatch([asPoly([W - 1.1, 0.2, W, H - 6])], [], 0.2)],
    };
  },
  E7: () => { // 드러난 뼈대: 0.6 m 앞에 선 가새 둘, 가운데 기둥, 모서리 기둥, 위 띠
    const w = 0.7, pgs = [diag([0.35, 0.2], [10.5, TOP - 0.2], w), diag([10.5, 0.2], [0.35, TOP - 0.2], w), diag([10.5, 0.2], [W - 0.35, TOP - 0.2], w), diag([W - 0.35, 0.2], [10.5, TOP - 0.2], w)];
    const fronts = [...[[0, 0.7], [10.15, 10.85], [W - 0.7, W]].map(([a, b]) => zone([a, 0, b, H], 0.6)), zone([0.7, TOP - 0.3, 10.15, H], 0.6), zone([10.85, TOP - 0.3, W - 0.7, H], 0.6), ...pgs.map((pg) => ({ pg, p: 0.6, role: 'zone' }))];
    return {
      body: [asPoly([0, TOP, W, H])],
      glass: [{ r: [0, 0, W, TOP], d: 0, noFrame: true }],
      mull: [...floors.slice(1).map((k) => [[0, k * fh], [W, k * fh]]), ...Array.from({ length: 13 }, (_, i) => [[(i + 1) * 1.5, 0], [(i + 1) * 1.5, TOP]])],
      front: fronts,
    };
  },
  E8: () => { // 켜 입면: 1.5 m 내민 발코니 판과 0.9 m 난간벽, 세대 사이 벽, 1층 필로티
    const fins = [[0, 0.3], [10.35, 10.65], [W - 0.3, W]];
    return {
      glass: [{ r: [0, 0, W, fh - 0.3], d: 3, noFrame: true }, ...floors.slice(1).flatMap((k) => bays.map((b) => ({ r: [b * bw + 0.35, k * fh, (b + 1) * bw - 0.35, k * fh + 2.4], d: 0.1 })))],
      mull: floors.slice(1).flatMap((k) => bays.map((b) => [[(b + 0.5) * bw, k * fh], [(b + 0.5) * bw, k * fh + 2.4]])),
      front: [...floors.slice(1).map((k) => solid([0.3, k * fh - 0.25, W - 0.3, k * fh + 0.9], 1.5)), solid([0, TOP - 0.25, W, TOP + 0.1], 1.5), ...fins.map(([a, b]) => solid([a, fh - 0.3, b, TOP - 0.25], 1.5)), ...[[0, 0.6], [10.2, 10.8], [W - 0.6, W]].map(([a, b]) => zone([a, 0, b, fh - 0.3]))],
      extra: floors.slice(1).map((k) => line([[0.3, k * fh + 1.2], [W - 0.3, k * fh + 1.2]], 'beyond')),
    };
  },
  E9: () => { // 흩은 창: 씨앗 난수로 크기 넷을 흩는다. 0.35 m 깊은 벽
    let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const sizes = [[1.0, 1.0], [2.2, 1.4], [1.4, 2.6], [0.7, 0.7], [3.2, 1.0]], hs = [[8, 0, 10.4, 2.6]], gap = 0.5;
    for (let i = 0; i < 8000 && hs.length < 26; i++) {
      const [a, b] = sizes[Math.floor(rnd() * sizes.length)], x = 0.7 + rnd() * (W - 1.4 - a), z = 0.8 + rnd() * (TOP - 1.2 - b);
      if (hs.every((h) => x > h[2] + gap || x + a < h[0] - gap || z > h[3] + gap || z + b < h[1] - gap)) hs.push([x, z, x + a, z + b]);
    }
    return { glass: hs.map((r, i) => ({ r: r.map(r2), d: i ? 0.35 : 0.4 })), front: [] };
  },
  E10: () => { // 열주: 기둥 여덟이 2 m 앞에 서고, 위에 보(엔타블러처), 아래 기단 세 단
    const cs = Array.from({ length: 8 }, (_, i) => 0.55 + i * ((W - 1.1) / 7));
    return {
      glass: cs.slice(0, -1).flatMap((c, i) => { const m = (c + cs[i + 1]) / 2; return [{ r: [m - 0.8, 0.9, m + 0.8, 4.6], d: 0.25 }, { r: [m - 0.6, 7.4, m + 0.6, 9.4], d: 0.25 }]; }),
      front: [...cs.map((c) => zone([c - 0.45, 0.9, c + 0.45, TOP - 1.6], 2)), solid([0, TOP - 1.6, W, H], 2), solid([0, 0, W, 0.3], 0.9), solid([0.3, 0.3, W - 0.3, 0.6], 0.6), solid([0.6, 0.6, W - 0.6, 0.9], 0.3)],
      extra: [line([[0, TOP - 0.9], [W, TOP - 0.9]], 'beyond')],
      step: 0.24,
    };
  },
  E11: () => { // 간판 앞면: 1층 상점 셋, 2~4층 임차가 층마다 다르고 허리벽에 간판, 5층은 주택의 낱창
    const shops = [[0.3, 6.7], [7.3, 13.7], [14.3, W - 0.3]], ten = { 1: [[0, 10.5], [10.5, W]], 2: [[0, 7], [7, 14], [14, W]], 3: [[0, W]] };
    const signs = [...shops.map(([a, b]) => { const w = (b - a) * 0.8, c = (a + b) / 2; return solid([c - w / 2, 2.95, c + w / 2, 3.7], 0.3); }), ...[1, 2, 3].flatMap((k) => ten[k].map(([a, b]) => { const w = Math.min(10, (b - a) * 0.8) * (k === 2 ? 0.8 : 1), c = (a + b) / 2; return solid([c - w / 2, k * fh + 2.35, c + w / 2, k * fh + 3.15], 0.3); }))];
    return {
      glass: [...shops.map(([a, b]) => ({ r: [a, 0, b, 2.8], d: 0.15 })), ...[1, 2, 3].flatMap((k) => ten[k].map(([a, b]) => ({ r: [a + 0.4, k * fh + 0.6, b - 0.4, k * fh + 2.2], d: 0.12 }))), ...[1, 2, 4, 5].map((b) => ({ r: [(b + 0.5) * bw - 0.7, 4 * fh + 0.9, (b + 0.5) * bw + 0.7, 4 * fh + 2.1], d: 0.2 }))],
      mull: [1, 2, 3].flatMap((k) => ten[k].flatMap(([a, b]) => Array.from({ length: Math.max(0, Math.round((b - a - 0.8) / 1.8) - 1) }, (_, i) => { const x = a + 0.4 + ((i + 1) * (b - a - 0.8)) / Math.round((b - a - 0.8) / 1.8); return [[x, k * fh + 0.6], [x, k * fh + 2.2]]; }))),
      front: [...signs, solid([W - 0.75, 4.2, W - 0.15, 12.2], 0.9)],
    };
  },
};

// 벽 단면 띠(두 층). 바깥은 왼쪽, 벽 바깥 면이 x = 0. 바닥 z = 0, 3.2, 6.4
const cutR = (a, b, c, d) => poly(rect(a, b, c, d), 'cut'), bey = (pts) => line(pts, 'beyond'), zR = (a, b, c, d) => poly(rect(a, b, c, d), 'zone');
const slab = (z, x0 = 0.3, x1 = 2.4) => cutR(x0, z - 0.25, x1, z);
export const SECTIONS = {
  E1: () => [0, fh].flatMap((z) => [cutR(0, z, 0.35, z + 0.9), cutR(0, z + 2.5, 0.35, z + fh), bey([[0.25, z + 0.9], [0.25, z + 2.5]]), slab(z + fh, 0.35)]).concat([slab(0, 0.35)]),
  E2: () => [0, fh].flatMap((z) => [cutR(0, z, 0.25, z + 0.9), bey([[0.12, z + 0.9], [0.12, z + 2.3]]), cutR(0, z + 2.3, 0.25, z + fh - 0.25), cutR(0, z + fh - 0.25, 2.4, z + fh)]).concat([cutR(0, -0.25, 2.4, 0), zR(1.3, 0, 1.65, 2 * fh - 0.25)]),
  E3: () => [zR(-0.1, 0, 0.4, 2 * fh)].concat([0, fh].flatMap((z) => [cutR(0.1, z, 0.35, z + 0.9), bey([[0.35, z + 0.9], [0.35, z + fh - 0.5]]), cutR(-0.1, z + fh - 0.5, 0.4, z + fh), slab(z + fh, 0.4)]), [cutR(-0.1, -0.5, 0.4, 0), slab(0, 0.4)]),
  E4: () => [bey([[0, 0], [0, 2 * fh]]), poly(rect(-0.15, 0, -0.05, 2 * fh), 'beyond'), zR(1.0, 0, 1.6, 2 * fh)].concat([0, fh, 2 * fh].flatMap((z) => [slab(z, 0.3), bey([[0.05, z - 0.25], [0.3, z - 0.25]])])),
  E5: () => [cutR(0.05, 0, 0.25, 2 * fh)].concat(Array.from({ length: 5 }, (_, i) => cutR(-0.2, i * 1.2 + 0.03, -0.17, (i + 1) * 1.2 - 0.03)).filter((_, i) => i !== 1), [bey([[-0.17, 1.23], [-0.17, 3.57]]), slab(0, 0.25), slab(fh, 0.25), slab(2 * fh, 0.25)]),
  E6: () => { const sh = Array.from({ length: 9 }, (_, i) => { const z = (i * 2 * fh) / 8; return [-0.9 * (z / (2 * fh)) ** 2, z]; }); return [poly([...sh, ...sh.slice().reverse().map(([x, z]) => [x + 0.3, z])], 'cut'), slab(0, 0.6), slab(fh, 0.6), slab(2 * fh, 0.6), bey([[0.3, 0.2], [0.6, 0.2]]), bey([[0.25, fh - 0.4], [0.6, fh - 0.4]]), bey([[0.1, 2 * fh - 0.6], [0.6, 2 * fh - 0.6]])]; },
  E7: () => [bey([[0, 0], [0, 2 * fh]]), zR(-1.3, 0, -0.6, 2 * fh)].concat([0, fh, 2 * fh].flatMap((z) => [slab(z, 0.15), bey([[-0.6, z - 0.12], [0.15, z - 0.12]])])),
  E8: () => [0, fh, 2 * fh].flatMap((z) => [cutR(-1.5, z - 0.25, 2.4, z), ...(z ? [cutR(-1.5, z, -1.35, z + 0.9), bey([[-1.45, z + 0.9], [-1.45, z + 1.2]])] : [])]).concat([0, fh].flatMap((z) => [bey([[0.1, z], [0.1, z + 2.4]]), cutR(0, z + 2.4, 0.2, z + fh - 0.25)])),
  E9: () => [cutR(0, 0, 0.35, 1.3), cutR(0, 2.3, 0.35, 4.0), cutR(0, 5.8, 0.35, 2 * fh), bey([[0.3, 1.3], [0.3, 2.3]]), bey([[0.3, 4.0], [0.3, 5.8]]), slab(0, 0.35), slab(fh, 0.35), slab(2 * fh, 0.35)],
  E10: () => [cutR(-3.2, -0.3, 2.4, 0), zR(-3.0, 0, -2.1, 5.6), cutR(-3.2, 5.6, 0.4, 2 * fh), cutR(0, 3.6, 0.4, 5.6), bey([[0.2, 0], [0.2, 3.6]]), slab(fh, 0.4)],
  E11: () => [0, fh].flatMap((z) => [cutR(0, z, 0.25, z + 0.6), bey([[0.12, z + 0.6], [0.12, z + 2.2]]), cutR(0, z + 2.2, 0.25, z + fh - 0.25), poly(rect(-0.3, z + 2.35, -0.05, z + 3.15), 'cut'), slab(z + fh, 0.25)]).concat([slab(0, 0.25), zR(0.4, 0, 0.9, 2 * fh)]),
};
