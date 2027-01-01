// 아홉 곳의 단계 그림(F1~F9). 좌표 m, 얼굴이 되는 면을 남쪽(화면 오른쪽)·서쪽(왼쪽)에 놓았다. 치수의 근거와 어림은 캡션에.
import { box, prism, openBox, wall, Z, stepFigure, lines, rect, extrude, arc } from './facade.mjs';
const S = (x0, x1, z0, z1, y, tone) => ({ faces: [{ pts: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] }], tone, sep: 1 }); // 남쪽 보는 면
const W = (y0, y1, z0, z1, x, tone) => ({ faces: [{ pts: [[x, y1, z0], [x, y0, z0], [x, y0, z1], [x, y1, z1]] }], tone, sep: 1 }); // 서쪽 보는 면
const outS = (x0, x1, z0, z1, y0, role = 'accent', y = y0 - 0.06) => lines([[[x0, y, z0], [x1, y, z0]], [[x1, y, z0], [x1, y, z1]], [[x1, y, z1], [x0, y, z1]], [[x0, y, z1], [x0, y, z0]]], role);
const outW = (y0, y1, z0, z1, x0, role = 'accent', x = x0 - 0.06) => lines([[[x, y0, z0], [x, y1, z0]], [[x, y1, z0], [x, y1, z1]], [[x, y1, z1], [x, y0, z1]], [[x, y0, z1], [x, y0, z0]]], role);
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (n) => Array.from({ length: n }, (_, i) => i);
// 주름 커튼: 평면 점 a→b 를 따라 주름 폭 p, 깊이 d 로 접힌 비치는 면
const drape = (a, b, z0, z1, p, d) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / p), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], N = [u[1], -u[0]], at = (i) => { const s = (L * i) / n, o = i % 2 ? d : 0; return [a[0] + u[0] * s + N[0] * o, a[1] + u[1] * s + N[1] * o]; }; return range(n).map((i) => { const p0 = at(i), p1 = at(i + 1); return { tone: 'veil', sep: 1, faces: [{ pts: [[...p0, z0], [...p1, z0], [...p1, z1], [...p0, z1]] }] }; }); };

// ---- F1 SANAA, 디올 오모테산도
const dior = () => {
  const w = 15, d = 17, lv = [0, 5.4, 7.4, 11.6, 13.6, 18.4, 20.4, 25.2, 30], sl = [0.25, ...lv.slice(1)].map((z) => box(0.15, 0.15, w - 0.15, d - 0.15, z - 0.45, z)), core = [box(9, 11, 5, 5, 0, 29.5), ...[[1.6, 1.6], [6.6, 1.6], [11.6, 1.6], [1.6, 7], [1.6, 13]].map(([x, y]) => box(x, y, 0.35, 0.35, 0.25, 29.55))], glassed = range(8).map((i) => [i ? lv[i] : 0.25, lv[i + 1] - 0.45]);
  const cur = glassed.flatMap(([a, b]) => [...drape([0.7, 0.7], [w - 0.3, 0.7], a, b, 0.72, 0.3), ...drape([0.7, d - 0.3], [0.7, 0.7], a, b, 0.72, 0.3)]);
  const pane = [S(0, w, 0, 30, 0, 'clear'), W(0, d, 0, 30, 0, 'clear'), lines([...[3, 6, 9, 12].map((x) => [[x, 0, 0], [x, 0, 30]]), ...[3.4, 6.8, 10.2, 13.6].map((y) => [[0, y, 0], [0, y, 30]])])];
  const rim = lines([...[3, 6, 9, 12].map((x) => [[x, 0, 0], [x, 0, 30]]), ...[3.4, 6.8, 10.2, 13.6].map((y) => [[0, y, 0], [0, y, 30]]), [[-0.05, -0.05, 0], [-0.05, -0.05, 30]], [[0, 0, 0], [0, 0, 30]], [[w, 0, 0], [w, 0, 30]], [[0, d, 0], [0, d, 30]], [[0, 0, 30], [w, 0, 30]], [[0, 0, 30], [0, d, 30]], [[0, 0, 0], [w, 0, 0]], [[0, 0, 0], [0, d, 0]]], 'accent');
  return [['최대 높이 30 m 를 채운 상자', [box(0, 0, w, d, 0, 30)]], ['높은 층과 낮은 층으로 켜기', [...Z(sl), ...core]], ['바깥에 평평한 유리 치기', [...sl, ...core, ...pane.slice(0, 2), rim]], ['안쪽에 주름진 아크릴 드리우기', [...sl, ...core, ...cur, ...pane]]];
};

// ---- F2 헤르조그 드 뫼롱, 시그널 박스
const signal = () => {
  const w = 24, d = 12, h = 24.6, fl = range(6).map((i) => 4.1 * i), win = (u0, u1, z) => ({ u: u0, w: u1 - u0, z, h: 1.5, depth: 0.3 });
  const zs = fl.slice(1).map((z) => z + 1.2), HS = zs.flatMap((z) => [win(2, 9.5, z), win(12.5, 22, z)]), HW = zs.map((z) => win(2.5, 9.5, z));
  const con = (o = {}) => ({ ...openBox(0, 0, w, d, 0, h, { S: HS, W: HW }), ...o }), e = 0.35, strip = 0.6, n = Math.round(h / strip);
  // 구리 띠: 바깥으로 e 띄운 껍질. 창 자리는 양 끝이 뾰족한 렌즈 꼴로 벌어지고 그 안에 비스듬히 선 띠
  const lens = (u0, u1, z) => ({ poly: [[u0 - 1.2, z + 0.75], [u0 + 1, z - 0.15], [u1 - 1, z - 0.15], [u1 + 1.2, z + 0.75], [u1 - 1, z + 1.65], [u0 + 1, z + 1.65]], depth: 0.34 });
  const X0 = -e, Y0 = -e, WW = w + 2 * e, DD = d + 2 * e, LS = zs.flatMap((z) => [lens(2.6 + e, 9 + e, z), lens(13 + e, 21.4 + e, z)]), LW = zs.map((z) => lens(2.9 + e, 9.1 + e, z));
  const skin = (o = {}) => ({ ...openBox(X0, Y0, WW, DD, 0, h + 0.4, { S: LS, W: LW }), ...o });
  const inL = (u, z, set) => set.some(({ poly }) => { const [a, b, c, f] = [poly[0][0], poly[1][0], poly[2][0], poly[3][0]], m = poly[0][1], k = u < b ? (u - a) / (b - a) : u > c ? (f - u) / (f - c) : 1; return k > 0 && Math.abs(z - m) < 0.9 * k; });
  const seams = (L, set, at) => range(n).slice(1).flatMap((i) => { const z = i * strip, out = []; let st = 0, on = false; for (let u = 0; u <= L + 1e-6; u += 0.1) { const ok = u < L && !inL(u, z, set); if (ok && !on) { st = u; on = true; } if (!ok && on) { out.push([at(st, z), at(Math.min(u, L), z)]); on = false; } } if (on) out.push([at(st, z), at(L, z)]); return out; });
  const seam = lines([...seams(WW, LS, (u, z) => [X0 + u, Y0 - 0.01, z]), ...seams(DD, LW, (u, z) => [X0 - 0.01, Y0 + DD - u, z])]);
  const sl = zs.flatMap((z) => [0.25, 0.85, 1.45].flatMap((dz) => [[2.8, 8.4], [13.2, 20.8]].map(([a0, b0]) => (dz === 0.85 ? [a0 - 1, b0 + 1] : [a0 + 0.5, b0 - 0.5])).map(([a, b]) => extrude([[a, Y0 + 0.02, z + dz - 0.12], [a, Y0 - 0.32, z + dz - 0.3], [a, Y0 - 0.32, z + dz - 0.24], [a, Y0 + 0.02, z + dz - 0.06]], [b - a, 0, 0])).concat([extrude([[X0 + 0.02, 0, z + dz - 0.12], [X0 - 0.32, 0, z + dz - 0.3], [X0 - 0.32, 0, z + dz - 0.24], [X0 + 0.02, 0, z + dz - 0.06]].map(([x, , q]) => [x, dz === 0.85 ? 1.7 : 3.2, q]), [0, dz === 0.85 ? 8.6 : 5.6, 0])])));
  return [['여섯 층 상자', [box(0, 0, w, d, 0, h)]], ['콘크리트 껍질에 층마다 창', [con({ tone: 'zone' })]], ['구리 띠로 휘감기', [{ ...box(X0, Y0, WW, DD, 0, h + 0.4), tone: 'zone' }, lines([...seams(WW, [], (u, z) => [X0 + u, Y0 - 0.01, z]), ...seams(DD, [], (u, z) => [X0 - 0.01, Y0 + DD - u, z])])]], ['창 앞에서 띠를 비틀어 벌리기', [skin(), seam, ...sl]]];
};

// ---- F3 쿠마 겐고, GC 프로스토 뮤지엄
const prostho = () => {
  const tiers = [[0, 0, 3], [-1, 3, 6], [-2, 6, 10]], L = 9, D = 6, t = 0.12, p = 1; // 단마다 1 m 씩 더 내민다
  const shell = tiers.map(([o, a, b]) => box(o, o, L - o, D - o, a, b)), glass = [box(1.6, 1.6, L - 1.8, D - 1.8, 0, 9.4, { tone: 'glass' })];
  const lat = (() => { const out = []; for (const [o, a, b] of tiers) { const rows = [], lay = [0, p]; for (let z = a; z < b - 0.01; z += p) rows.push(z);
    for (const l of lay) { const y = o + l, x = o + l;
      for (const z of rows) { out.push(box(o - 0.25, y, L - o + 0.25, t, z + 0.45, z + 0.45 + t)); out.push(box(x, y + t, t, D - y - t, z + 0.45, z + 0.45 + t)); }
      for (let q = o + l; q < L - 0.5; q += p) out.push(box(q + 0.3, y + 0.02, t, t, a, b)); for (let q = o + l + p; q < D - 0.5; q += p) out.push(box(x + 0.02, q + 0.3, t, t, a, b)); }
    for (const z of rows) { for (let q = o; q < L - 0.5; q += p) out.push(box(q + 0.3 + t, o - 0.3, t, p + 0.6, z + 0.45 + t, z + 0.45 + 2 * t)); for (let q = o; q < D - 0.5; q += p) out.push(box(o - 0.3, q + 0.3 + t, p + 0.6, t, z + 0.45 + t, z + 0.45 + 2 * t)); } } return out; })();
  const roof = box(-2.1, -2.1, L + 2.1, D + 2.1, 10, 10.25);
  return [['세 층 상자', [box(0, 0, L, D, 0, 10)]], ['위로 갈수록 내밀기', Z(shell)], ['6 cm 각재 격자로 풀기', [...Z(lat), roof]], ['격자 안에 유리 방 넣기', [...lat, ...glass, roof]]];
};

// ---- F4 장 누벨, 카르티에 재단
const cartier = () => {
  const x0 = 0, x1 = 48, d = 15, lv = [8, ...range(7).map((i) => 8 + 3.3 * (i + 1))], top = 31.1, over = 9;
  const mid = [box(x0, 0.4, 48, d - 0.8, -0.3, 0), ...lv.map((z) => box(x0, 0.4, 48, d - 0.8, z - 0.45, z)), ...range(7).flatMap((i) => [0.8, d - 1.2].map((y) => box(i * 7.9, y, 0.4, 0.4, 0, top - 0.5))), box(20, 5, 8, 5, 0, top - 0.45)];
  const mull = (a, b, z, y, st = 4) => { const s = []; for (let x = a + st; x < b - 0.1; x += st) s.push([[x, y, 0], [x, y, z]]); return s; };
  const scr = (a, b, z, y, blue) => [S(a, b, 0, z, y, 'clear'), lines([...mull(a, b, z, y), ...[8, 14.6, 21.2, 27.8].filter((q) => q < z).map((q) => [[a, y, q], [b, y, q]])]), ...(blue ? [outS(a, b, 0, z, y)] : [])];
  const cedar = [box(22.8, -11, 0.7, 0.7, 0, 13), ...[[3.5, 4.6, 1], [5.6, 4, -1.2], [7.8, 3.6, 0.8], [10, 2.8, -0.6], [12.2, 1.8, 0]].map(([z, r, o]) => prism(arc(23.15 + o, -10.65, r, 0, 315, 7), z, z + 0.35))];
  const wing = [box(-over, 6.5, over, 0.3, 0, 0.3), box(48, 6.5, over, 0.3, 0, 0.3)];
  const fence = (b) => [...scr(-over, 17, 8, -16, b), ...scr(29, 57, 8, -16, b)];
  return [['큰길에 나란한 사무동', [box(0, 0, 48, d, 0, top)]], ['벽을 버리고 바닥과 기둥만', [...Z(mid)]], ['앞뒤 유리를 옆과 위로 넓히기', [...mid, ...scr(-over, 57, 34, d, true), ...scr(-over, 57, 34, 0, true)]], ['길가에 8 m 유리 한 겹 더', [...mid, ...scr(-over, 57, 34, d), ...scr(-over, 57, 34, 0), ...cedar, ...fence(false)]]].map((p, i) => [p[0], p[1], { ground: null }]);
};

// ---- F5 자우어브루흐 허턴, GSW
const gsw = () => {
  const L = 65, T = 10.5, H = 79, bow = 4, n = 13, R = rnd(11), rows = 11, fh = H / rows;
  const xw = (t) => bow * (1 - (2 * t - 1) ** 2), P = (i, off = 0) => { const t = i / n; return [xw(t) - off, L * t]; };
  const east = (o) => range(n + 1).map((i) => [xw(i / n) + T + o, (L * i) / n]).reverse(), foot = (off) => [...range(n + 1).map((i) => P(i, off)), ...east(0)].reverse();
  const body = (o = {}) => prism(foot(0), 7, H, { smooth: true, ...o });
  const seg = (off, z0, z1, i, a, b, tone) => { const p = P(i, off), q = P(i + 1, off), m = (k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], A = m(b), B = m(a); return { sep: 1, tone, faces: [{ pts: [[...A, z0], [...B, z0], [...B, z1], [...A, z1]] }] }; };
  const face = range(n).map((i) => seg(0.02, 7, H, i, 0, 1, 'glass'));
  const pat = range(rows).flatMap((r) => range(n).flatMap((i) => [0, 1, 2].map((k) => [r, i, k, R()]))).filter((q) => q[3] < 0.62);
  const shut = (tone) => pat.map(([r, i, k]) => seg(0.3, 7 + r * ((H - 7) / rows) + 0.35, 7 + (r + 1) * ((H - 7) / rows) - 0.35, i, k / 3 + 0.03, (k + 1) / 3 - 0.03, tone));
  const floors = lines(range(rows).slice(1).flatMap((r) => range(n).map((i) => [[...P(i, 0.06), 7 + r * ((H - 7) / rows)], [...P(i + 1, 0.06), 7 + r * ((H - 7) / rows)]])));
  const outer = range(n).map((i) => seg(1.1, 7, H + 2, i, 0, 1, 'clear')), low = box(-8, -14, 18.5, 14, 0, 9), base = prism(foot(-1.2), 0, 7, { smooth: true }), sail = prism([...range(n + 1).map((i) => P(i, 2.6)), ...east(1)].reverse(), H + 3.2, H + 4, { smooth: true }), posts = [0, 4, 9, 13].map((i) => { const [x, y] = P(i, -0.6); return box(x, Math.min(y, L - 0.5), 0.5, 0.5, H, H + 3.2); });
  const rim = lines(range(n).flatMap((i) => [[[...P(i, 1.2), 7], [...P(i + 1, 1.2), 7]], [[...P(i, 1.2), H + 2], [...P(i + 1, 1.2), H + 2]]]).concat([[[...P(0, 1.2), 7], [...P(0, 1.2), H + 2]], [[...P(n, 1.2), 7], [...P(n, 1.2), H + 2]]]), 'accent');
  return [['얇고 살짝 굽은 판', [body(), base]], ['서쪽에 여닫는 덧문 한 겹', [body(), base, ...face, ...Z(shut('mass'))]], ['바깥에 유리 한 겹, 사이는 굴뚝', [body(), base, ...face, floors, ...shut('mass'), ...outer, rim]], ['바람 지붕과 낮은 동', [body(), base, ...face, ...shut('mass'), ...outer, ...posts, sail, low]]];
};

// ---- F6 도미니크 페로, 프랑스 국립도서관(탑 하나)
const bnf = () => {
  const A = 40, T = 13, H = 72, n = 18, fh = H / n, foot = (i) => [[i, i], [A - i, i], [A - i, T - i], [T - i, T - i], [T - i, A - i], [i, A - i]], R = rnd(29), m = 10, cw = (A - 2) / m;
  const deck = box(-14, -14, A + 18, A + 18, -3, 0), steps = [box(-16, -16, A + 22, A + 22, -4, -3)], mass = () => prism(foot(0), 0, H);
  const slabs = range(n + 1).map((k) => prism(foot(0.4), k ? k * fh - 0.5 : 0, k ? k * fh : 0.3)), core = [box(4, 4, 6, 6, 0, H - 1)];
  const open = (r) => (r < 7 ? 0.55 : 0.14), sh = range(n).flatMap((r) => range(m).flatMap((c) => [['S', R()], ['W', R()]].filter(([, v]) => v > open(r)).map(([f]) => { const u = 1 + c * cw, z = r * fh + (r ? 0.02 : 0.32), z1 = (r + 1) * fh - 0.52; return f === 'S' ? box(u + 0.12, 1.2, cw - 0.24, 0.2, z, z1) : box(1.2, u + 0.12, 0.2, cw - 0.24, z, z1); })));
  const pane = (blue) => [S(0, A, 0, H + 3, 0, 'clear'), W(0, A, 0, H + 3, 0, 'clear'), lines([...range(m).slice(1).flatMap((i) => [[[i * 4, 0, 0], [i * 4, 0, H + 3]], [[0, i * 4, 0], [0, i * 4, H + 3]]])]), ...(blue ? [outS(0, A, 0, H + 3, 0), outW(0, A, 0, H + 3, 0)] : [])];
  return [['펼친 책처럼 꺾은 탑', [deck, ...steps, mass()]], ['층으로 켜기', [deck, ...steps, ...Z(slabs), ...core]], ['바깥에 맑은 유리 겹', [deck, ...steps, ...slabs, ...core, ...pane(true)]], ['유리 안에 나무 덧문', [deck, ...steps, ...slabs, ...core, ...sh, ...pane(false)]]];
};

// ---- F7 아오키 준, 루이 비통 오모테산도
const trunks = () => {
  const D = 20, KX = 20 / 15, KZ = 30 / 32.4, T = [ // x, 폭, 아래, 위, 앞뒤 어긋남, 무늬
    [0, 9.2, 0, 6.2, 0, 'v'], [9.2, 5.8, 0, 9.4, 0.7, 'c'], [0, 9.2, 6.2, 9.4, 0.5, 'h'], [0, 5.4, 9.4, 15.2, 0, 'c'], [5.4, 9.6, 9.4, 13, 0.4, 'v'], [5.4, 9.6, 13, 18.8, 0, 'g'], [0, 5.4, 15.2, 18.8, 0.6, 'h'], [0, 10.6, 18.8, 24.6, 0.3, 'v'], [10.6, 4.4, 18.8, 27.8, 0, 'h'], [0, 10.6, 24.6, 27.8, 0, 'g'], [0, 6.6, 27.8, 32.4, 0.5, 'c'], [6.6, 8.4, 27.8, 32.4, 0, 'v']].map(([x, w, a, b, o, k]) => [x * KX, w * KX, a * KZ, b * KZ, o, k]);
  const b = (t, o = {}) => box(t[0], t[4], t[1], D - t[4], t[2], t[3], { sep: 1, ...o });
  const pat = (t) => { const [x, w, a, z, o, k] = t, y = o - 0.01, xe = x - 0.01, s = [], st = k === 'g' ? 1.2 : 0.55; if (k === 'c') return []; if (k !== 'h') for (let u = x + st; u < x + w - 0.1; u += st) s.push([[u, y, a], [u, y, z]]); if (k !== 'v') for (let q = a + st; q < z - 0.1; q += st) s.push([[x, y, q], [x + w, y, q]]); if (x === 0) { if (k !== 'h') for (let u = o + st; u < D - 0.1; u += st) s.push([[xe, u, a], [xe, u, z]]); if (k !== 'v') for (let q = a + st; q < z - 0.1; q += st) s.push([[xe, o, q], [xe, D, q]]); } return [lines(s)]; };
  const skin = (t) => { const [x, w, a, z, o, k] = t; return k === 'c' ? [b(t), S(x + 0.25, x + w - 0.25, a + 0.25, z - 0.25, o - 0.02, 'glass'), ...(x === 0 ? [W(o + 0.25, D - 0.25, a + 0.25, z - 0.25, -0.02, 'glass')] : [])] : [b(t), ...pat(t)]; };
  return [['땅을 채운 상자', [box(0, 0, 20, D, 0, 30)]], ['크기가 다른 트렁크로 쌓기', Z(T.map((t) => b(t)))], ['트렁크마다 다른 망 씌우기', [...T.flatMap((t) => [Z([b(t)])[0], ...pat(t)])]], ['망과 비친 유리로 끝내기', T.flatMap(skin)]];
};

// ---- F8 빌 아레츠, 위트레흐트 대학 도서관
const utrecht = () => {
  const LX = 100, D = 36, H = 34, fl = [0, 4.2, 8, 11.8, 15.6, 19.4, 23.2, 27, 30.8, 34], pal = (tone) => tone;
  const slab = [0, 4.2, 8, 19.4, 34].map((z) => box(0.6, 0.6, LX - 1.2, D - 1.2, z ? z - 0.6 : 0, z || 0.3)), cols = range(9).map((i) => box(6 + i * 11, 1.6, 0.9, 0.9, 0.3, 33.4));
  const bk = [[8, 26, 11.8, 27], [44, 22, 8, 23.2], [76, 20, 15.6, 30.8]].map(([x, w, a, b]) => box(x, 0.5, w, 22, a, b, { sep: 1 })), bw = [box(0.5, 12, 10, 18, 11.8, 27, { sep: 1 })];
  const dark = [...bk, ...bw].map((q) => ({ ...q, tone: 'glass' }));
  const rib = (B) => lines([...[[8, 26, 11.8, 27], [44, 22, 8, 23.2], [76, 20, 15.6, 30.8]].flatMap(([x, w, a, b]) => range(Math.round(w / 2)).slice(1).map((i) => [[x + i * 2, 0.48, a], [x + i * 2, 0.48, b]])), ...range(8).slice(1).map((i) => [[0.48, 12 + i * 2.25, 11.8], [0.48, 12 + i * 2.25, 27]])]);
  const gl = [S(0, LX, 0, H, 0, 'veil'), W(0, D, 0, H, 0, 'veil')], g2 = lines([...range(12).slice(1).map((i) => [[(i * LX) / 12, 0, 0], [(i * LX) / 12, 0, H]]), ...range(4).slice(1).map((i) => [[0, i * 9, 0], [0, i * 9, H]])]);
  return [['36 m 깊이의 긴 상자', [box(0, 0, LX, D, 0, H)]], ['열린 바닥에 닫힌 서고 매달기', [...slab, ...cols, ...Z([...bk, ...bw])]], ['무늬 찍은 유리로 통째 감싸기', [...slab, ...cols, ...dark, ...gl, outS(0, LX, 0, H, 0), outW(0, D, 0, H, 0)]], ['유리 뒤에 검은 서고가 뜸', [...slab, ...cols, ...dark, rib(), ...gl, g2]]];
};

// ---- F9 반 시게루, 커튼월 하우스
const curtain = () => {
  const w = 9, d = 8, z1 = 2.9, z2 = 5.7, z3 = 8.5, dk = [box(0, 0, w, d, z1 - 0.25, z1), box(0, 0, w, d, z2 - 0.25, z2), box(0, 0, w, d, z3 - 0.3, z3)];
  const col = [[1.4, 1.4], [5, 1.4], [8.4, 1.4], [1.4, 5.4]].map(([x, y]) => box(x, y, 0.16, 0.16, 0, z3 - 0.3)), back = [box(2.6, 4.6, w - 2.6, d - 4.6, 0, z1 - 0.25), box(1.6, 6.6, w - 1.6, d - 6.6, z1, z2 - 0.25), box(1.6, 6.6, w - 1.6, d - 6.6, z2, z3 - 0.3)];
  const gls = [z1, z2].flatMap((z) => [S(1.5, w, z, z + 2.5, 1.7, 'clear'), W(1.7, 6.6, z, z + 2.5, 1.5, 'clear'), lines([[[4, 1.7, z], [4, 1.7, z + 2.5]], [[6.5, 1.7, z], [6.5, 1.7, z + 2.5]]])]);
  const floor = box(-1.2, -1.2, w + 1.2, d + 1.2, -0.2, 0), cz = [z1 - 0.15, z3 - 0.3], full = [...drape([-0.06, -0.12], [w, -0.12], ...cz, 0.42, 0.16), ...drape([-0.12, d], [-0.12, -0.06], ...cz, 0.42, 0.16)], part = [...drape([5.4, -0.12], [w, -0.12], ...cz, 0.3, 0.2), ...drape([-0.12, d], [-0.12, 5.6], ...cz, 0.26, 0.2)];
  const rim = lines([[[-0.1, -0.12, cz[1]], [w, -0.12, cz[1]]], [[-0.12, 0, cz[1]], [-0.12, d, cz[1]]], [[-0.1, -0.12, cz[0]], [w, -0.12, cz[0]]], [[-0.12, 0, cz[0]], [-0.12, d, cz[0]]]], 'accent');
  return [['모퉁이의 세 층 상자', [floor, box(0, 0, w, d, 0, z3)]], ['벽을 걷고 갑판만 내밀기', [floor, ...Z(dk), ...col, ...back]], ['처마에 두 층 높이 커튼 걸기', [floor, ...dk, ...col, ...back, ...gls, ...full, rim]], ['걷으면 갑판과 방이 드러남', [floor, ...dk, ...col, ...back, ...gls, ...part]]];
};

import { CAP } from './captions.mjs';
export const STEPS = [dior, signal, prostho, cartier, gsw, bnf, trunks, utrecht, curtain].map((f, i) => stepFigure(`F${i + 1}`, CAP[i], f()));
