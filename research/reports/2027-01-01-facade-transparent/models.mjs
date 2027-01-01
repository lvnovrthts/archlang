// #190 아홉 곳 단계 그림(F1~F9). 좌표 m. 사진을 보지 못하고 글로 된 치수와 기억으로 맞췄다. 어림 값은 캡션에 적는다.
import { box, prism, wall, extrude, lines, rect, Z, stepFigure } from './facade.mjs';
const T = (s, tone) => ({ ...s, tone });
// 유리 면: 판을 n 칸 × 높이 목록 zs 로 나눈 투명한 겹. a→b 는 밖에서 볼 때 왼쪽에서 오른쪽
export const pane = (a, b, zs, n = 1, tone = 'clear') => ({ faces: zs.slice(1).flatMap((z, k) => Array.from({ length: n }, (_, i) => { const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], P = p(i / n), Q = p((i + 1) / n); return { pts: [[...P, zs[k]], [...Q, zs[k]], [...Q, z], [...P, z]], tone }; })) });
export const vline = (x, y, z0, z1) => [[x, y, z0], [x, y, z1]];
const box4 = (x, y, w, d, zs, nx, ny, tone) => [pane([x, y], [x + w, y], zs, nx, tone), pane([x, y + d], [x, y], zs, ny, tone), pane([x + w, y], [x + w, y + d], zs, ny, tone), pane([x + w, y + d], [x, y + d], zs, nx, tone)];
const F = []; const add = (...a) => F.push(stepFigure(...a));

// F1 판스워스: 바닥판 23.55 × 8.74, 땅에서 1.6, 바닥 위 2.9 에 지붕, 기둥 넷 × 두 줄 6.7 간격, 양 끝 1.7 내밀기
{
  const L = 23.55, D = 8.74, f = 1.6, t = 0.38, r = f + 2.9, cx = [1.72, 8.42, 15.12, 21.82];
  const slab = box(0, 0, L, D, f - t, f), roof = box(0, 0, L, D, r, r + t);
  const col = [...cx.map((x) => box(x - 0.1, -0.22, 0.2, 0.2, 0, r + t * 0.7)), ...cx.map((x) => box(x - 0.1, D + 0.02, 0.2, 0.2, 0, r + t * 0.7))];
  const ty = -7.2, ter = [box(-7.2, ty, 16.8, 6.7, 0.42, 0.8), ...[-5.4, 1.3, 8].flatMap((x) => [box(x, ty - 0.21, 0.2, 0.2, 0, 0.7), box(x, ty + 6.71, 0.2, 0.2, 0, 0.7)])];
  const st = (x, y0, z0, z1, n) => Array.from({ length: n }, (_, i) => box(x, y0 + i * 0.32, 3.6, 0.3, z0 + ((i + 1) * (z1 - z0)) / (n + 1) - 0.06, z0 + ((i + 1) * (z1 - z0)) / (n + 1)));
  const steps = [...st(3.2, ty - 1.28, 0, 0.8, 4), ...st(3.2, -0.5, 0.8, 1.6, 1)];
  const gl = box4(6.74, 0.1, 16.71, D - 0.2, [f, r], 1, 2), core = box(12, 3.6, 7.6, 2.6, f, r - 0.35), mull = [box(8.38, 0.06, 0.08, 0.08, f, r), box(15.08, 0.06, 0.08, 0.08, f, r), box(21.78, 0.06, 0.08, 0.08, f, r), box(6.7, 4.3, 0.08, 0.08, f, r)];
  add('F1', '미스, 판스워스 주택(플레이노, 1951). (a) 24 × 9 m 의 상자. (b) 벽을 걷고 바닥판과 지붕판 두 장만 남겨 땅에서 1.6 m 띄운다. (c) H형 기둥 여덟을 판의 옆구리에 붙이고, 낮은 단을 앞에 어긋나게 둔다. (d) 유리를 판 사이에 끼우고 안쪽 벽은 가운데 나무 덩어리 하나로 모은다. 왼쪽 한 칸은 비워 현관이 된다. 바닥판, 기둥 간격, 띄운 높이는 자료의 치수이고 [C1, C2], 기둥 굵기 0.2 m, 판 두께 0.38 m, 앞단의 크기와 자리는 어림이다.',
    [['상자', [box(0, 0, L, D, 0, r + t)]], ['판 두 장으로 띄우기', Z([slab, roof])], ['기둥을 밖에 붙이기', [slab, roof, ...Z([...col, ...ter, ...steps])]], ['유리 끼우기, 결과', [slab, roof, ...col, ...ter, ...steps, core, ...mull, ...gl]]]);
}
// F2 존슨 글라스 하우스: 17.07 × 9.75 × 3.2, 벽돌 원통 지름 3.05
{
  const L = 17.07, D = 9.75, H = 3.2, b = 0.28;
  const base = box(-0.12, -0.12, L + 0.24, D + 0.24, 0, b), roof = box(0, 0, L, D, H - 0.3 + b, H + b);
  const px = [0, 5.6, 11.27, L - 0.2], cols = px.flatMap((x) => [box(x, 0, 0.2, 0.2, b, H - 0.3 + b), box(x, D - 0.2, 0.2, 0.2, b, H - 0.3 + b)]);
  const cyl = (z0, z1) => prism(Array.from({ length: 36 }, (_, i) => [12.6 + 1.525 * Math.cos((i * Math.PI) / 18), 5.6 + 1.525 * Math.sin((i * Math.PI) / 18)]), z0, z1, { smooth: true });
  const rail = [box(0.2, 0.02, 7.7, 0.06, b + 0.82, b + 0.92), box(9.1, 0.02, L - 9.3, 0.06, b + 0.82, b + 0.92), box(0.02, 0.2, 0.06, 3.95, b + 0.82, b + 0.92), box(0.02, 5.6, 0.06, 3.95, b + 0.82, b + 0.92)];
  const doors = lines([vline(7.9, 0, b, H - 0.3 + b), vline(9.1, 0, b, H - 0.3 + b), vline(0, 4.15, b, H - 0.3 + b), vline(0, 5.6, b, H - 0.3 + b)]);
  const gl = [pane([0.2, 0.01], [L - 0.2, 0.01], [b, H - 0.3 + b], 1), pane([0.01, D - 0.2], [0.01, 0.2], [b, H - 0.3 + b], 1), pane([L, 0], [L, D], [b, H - 0.3 + b]), pane([L, D], [0, D], [b, H - 0.3 + b])];
  const kit = box(3.4, 5.6, 3.6, 0.7, b, b + 0.95), clo = box(8.3, 6.9, 0.6, 2.2, b, b + 1.8);
  const step = [box(7.5, -0.75, 2, 0.62, 0, 0.15)];
  add('F2', '존슨, 글라스 하우스(뉴케이넌, 1949). (a) 17.1 × 9.8 × 3.2 m 의 상자. (b) 벽을 다 걷고 낮은 벽돌 단과 지름 3 m 벽돌 원통만 남긴다. (c) 기둥 여덟과 얇은 지붕틀을 얹는다. 기둥은 모서리까지 나와 상자의 윤곽을 검게 긋고, 원통은 지붕을 뚫고 오른다. (d) 바닥에서 천장까지 유리를 끼우고 허리 높이에 강철 띠 하나를 두른다. 네 면의 가운데가 문이다. 몸통과 원통의 크기는 자료 치수 [C11, C12], 기둥 굵기, 원통과 가구의 자리, 띠의 높이, 문의 자리는 기억에 기댄 어림이다 [C47, C51]. 긴 면을 오른쪽에 두려고 방위를 돌렸다.',
    [['상자', [box(0, 0, L, D, 0, H + b)]], ['벽돌 단과 원통만', Z([base, cyl(b, H + b + 0.55)])], ['검은 뼈대 얹기', [base, cyl(b, H - 0.3 + b), cyl(H + b, H + b + 0.55), ...Z([roof, ...cols])]], ['유리와 허리 띠, 결과', [base, roof, ...cols, cyl(b, H - 0.3 + b), cyl(H + b, H + b + 0.55), kit, clo, ...step, ...rail, doors, ...gl]]]);
}
// F3 KAIT: 넓이 1,989 m², 높이 약 5 m, 기둥 305. 평행사변형 어림
{
  const sk = (x, y) => [x + y * 0.1, y], S = 44.6, H = 5.05, foot = [sk(0, 0), sk(S, 0), sk(S, S), sk(0, S)];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clear = [[9, 9, 5], [27, 12, 6], [14, 27, 6], [35, 30, 6], [24, 38, 4]], P = [];
  for (let k = 0; k < 9000 && P.length < 305; k++) { const x = 1 + rnd() * (S - 2), y = 1 + rnd() * (S - 2); if (clear.some(([a, b, r]) => Math.hypot(a - x, b - y) < r * 0.75)) continue; if (P.some((p) => Math.hypot(p[0] - x, p[1] - y) < 1.05)) continue; P.push([x, y]); }
  const pts = P.map(([x, y]) => sk(x, y)), cols = (role) => lines(pts.map(([x, y]) => vline(x, y, 0, H - 0.25)), role);
  const floor = prism(foot, -0.15, 0), roof = prism(foot, H - 0.25, H + 0.1), sky = lines([4, 10, 16, 22, 28, 34, 40].flatMap((y) => [[[...sk(1, y), H + 0.1], [...sk(S - 1, y), H + 0.1]], [[...sk(1, y + 1.1), H + 0.1], [...sk(S - 1, y + 1.1), H + 0.1]], [[...sk(1, y), H + 0.1], [...sk(1, y + 1.1), H + 0.1]], [[...sk(S - 1, y), H + 0.1], [...sk(S - 1, y + 1.1), H + 0.1]]]));
  const n = 20, gl = [pane(foot[0], foot[1], [0, H - 0.25], n), pane(foot[3], foot[0], [0, H - 0.25], n)];
  add('F3', `이시가미, KAIT 공방(아쓰기, 2008). (a) 넓이 약 2,000 m², 높이 5 m 의 납작한 상자. (b) 벽을 다 걷고 기둥 305개를 숲처럼 흩는다. (c) 얇은 지붕을 얹고 띠 천창을 낸다. (d) 두께 10 mm 유리를 틀 없이 두른다. 넓이, 높이, 기둥 수, 유리 두께는 자료 치수다 [C18, C19]. 기둥은 이 축척에서 선 하나로만 그렸고 자리는 우리가 흩은 것이라 실제 배치가 아니다. 몸통의 기운 네모꼴, 천창과 유리 한 장의 너비는 어림이다.`,
    [['납작한 상자', [prism(foot, 0, H + 0.1)]], ['기둥 305개 흩기', [floor, cols('accent')]], ['지붕과 띠 천창', [floor, cols('beyond'), ...Z([roof]), sky]], ['틀 없는 유리, 결과', [floor, roof, sky, cols('beyond'), ...gl]]], { shade: true });
}
// F4 윌리스 페이버: 3층, 굽은 윤곽. 매듭점을 부드럽게 잇는다
{
  const K = [[2, 22], [3, 8], [14, 1], [30, 3], [46, 7], [62, 3], [77, 2], [88, 11], [89, 26], [80, 39], [66, 46], [58, 60], [42, 70], [24, 67], [12, 54], [5, 38]], N = K.length, cr = (m) => K.flatMap((_, i) => { const [a, b, c, d] = [-1, 0, 1, 2].map((j) => K[(i + j + N) % N]); return Array.from({ length: m }, (_, k) => { const t = k / m, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); return [f(0), f(1)]; }); });
  const C = cr(5), G = cr(4), h = 4.4, H = 3 * h, c0 = [44, 32], sh = (p, k) => p.map(([x, y]) => { const l = Math.hypot(x - c0[0], y - c0[1]); return [c0[0] + ((x - c0[0]) * (l - k)) / l, c0[1] + ((y - c0[1]) * (l - k)) / l]; });
  const inn = sh(C, 0.7), fl = [0, h, 2 * h].map((z) => prism(inn, z - 0.5, z, { smooth: true })), roof = prism(C, H - 0.7, H, { smooth: true });
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const inner = sh(C, 3.5), cg = []; for (let x = 7; x < 90; x += 14) for (let y = 7; y < 72; y += 14) if (inside(inner, x, y)) cg.push([x, y]);
  const edge = sh(cr(1), 3.4), cols = [...cg, ...edge].flatMap(([x, y]) => [0, h, 2 * h].map((z) => box(x - 0.4, y - 0.4, 0.8, 0.8, z, z + h - (z > h ? 0.7 : 0.5))));
  const gl = { faces: G.flatMap((a, i) => { const b = G[(i + 1) % G.length]; return [0, 1, 2, 3, 4, 5].map((k) => { const z = (k * h) / 2, t = Math.min(z + h / 2, H - 0.7); return { pts: [[...a, z], [...b, z], [...b, t], [...a, t]], tone: 'clear' }; }); }) };
  const site = [[2, 8], [16, -1], [76, -1], [91, 12], [88, 32], [60, 64], [40, 71], [20, 68], [3, 40]];
  const pav = [box(34, 26, 22, 14, H + 3.2, H + 3.6), ...box4(34.4, 26.4, 21.2, 13.2, [H, H + 3.2], 5, 3)];
  add('F4', '포스터, 윌리스 페이버 본사(입스위치, 1975). (a) 길에 둘러싸인 대지를 그대로 올린 3층 덩어리. (b) 겉을 옛 길의 꼴대로 굽힌다. (c) 벽을 걷어 바닥판과 14 m 격자 기둥, 가장자리 기둥 줄만 남긴다. (d) 지붕 끝에서 유리를 틀 없이 매달아 내린다. 낮에는 이 면이 거리를 비추는 검은 거울이 되고, 그림은 안이 보이는 밤의 모습이다 [C31, C53]. 층수, 기둥 격자, 유리 한 장 2 × 2 m, 지붕 끝에 유리를 다는 것은 자료로 봤다. 윤곽은 기억으로 그린 굽은 꼴이고, 층 높이 4.4 m 와 가장자리 기둥 자리는 어림이며, 세로 줄눈은 유리 두 장을 하나로 묶어 그렸다 [C66].',
    [['대지를 채운 덩어리', [prism(site, 0, H)]], ['길 따라 굽히기', Z([prism(C, 0, H, { smooth: true })])], ['판과 기둥만 남기기', Z([...fl, roof, ...cols])], ['유리 매달기, 결과(밤)', [...fl, roof, ...cols, ...pav, gl]]]);
}
// F5 라타피: 앞은 막힌 겉, 뒤는 비치는 온실. 온실을 남쪽에 둔다
{
  const W = 12.4, D = 11.4, e = 5.4, r = 6.8, m = 5.2; // m = 온실과 집의 경계(y)
  const gab = (y0, y1) => extrude([[0, y0, 0], [0, y1, 0], [0, y1, hz(y1)], ...(y0 < D / 2 && y1 > D / 2 ? [[0, D / 2, r]] : []), [0, y0, hz(y0)]], [W, 0, 0]);
  const hz = (y) => e + (r - e) * (1 - Math.abs(y - D / 2) / (D / 2));
  const all = extrude([[0, 0, 0], [0, D, 0], [0, D, e], [0, D / 2, r], [0, 0, e]], [W, 0, 0]);
  const house = gab(m, D);
  const nx = 4, px = Array.from({ length: nx + 1 }, (_, i) => (i * W) / nx), q = 0.12;
  const fr = [...px.map((x, i) => box(Math.min(x, W - q), 0, q, q, 0, e)), box(0, 0, W, q, e - 0.16, e + 0.02), box(0, 0, W, q, 2.55, 2.7), box(0, 0, q, m, 2.55, 2.7), box(0, 2.6, q, q, 0, hz(2.6) - 0.05)];
  const rafters = lines(px.map((x) => [[x, 0, e], [x, m, hz(m)]]).concat([[[0, 1.7, hz(1.7)], [W, 1.7, hz(1.7)]], [[0, 3.4, hz(3.4)], [W, 3.4, hz(3.4)]]]));
  const veil = [pane([0, 0], [W, 0], [2.7, e - 0.16], nx, 'veil'), { faces: [{ pts: [[0, m, 0], [0, 0, 0], [0, 0, e], [0, m, hz(m)]], tone: 'veil' }] }];
  const low = (open) => px.slice(0, nx).flatMap((x, i) => open && (i === 1 || i === 2) ? [0, 1, 2, 3].map((k) => box(x + (i === 1 ? 0.15 + k * 0.14 : W / nx - 0.6 + k * 0.14), -0.75, 0.05, 0.7, 0.05, 2.5)) : [pane([x, 0], [x + W / nx, 0], [0, 2.55], 2, 'veil')]);
  const bal = [box(0.2, m - 1.2, W - 0.4, 1.2, 2.55, 2.72)], inn = lines([1, 2, 3].flatMap((i) => [vline(px[i], m, 0, 2.5), vline(px[i], m, 2.75, hz(m) - 0.4)]));
  const floor = box(-0.0, 0, W, m, -0.12, 0);
  add('F5', '라카톤 바살, 라타피 주택(플루아라크, 1993). (a) 이웃집과 같은 높이로 낮은 박공을 얹은 두 층 상자. (b) 뒤 절반을 덜어 집은 앞 절반의 막힌 겉에 모은다. (c) 덜어 낸 자리에 같은 윤곽으로 가는 강철 뼈대를 세운다. (d) 뼈대에 골진 투명 판을 두르고 아래는 접어 여는 문으로 둔다. 집과 겉 사이에 난방하지 않는 방 하나가 끼인다 [C24]. 실제로는 이 온실이 정원 쪽(동쪽)이고 거리 쪽은 막힌 골판이다. 칸 수와 치수는 어림이다.',
    [['두 층 상자', [all]], ['뒤 절반 덜기', Z([house])], ['같은 윤곽의 뼈대', [house, ...bal, inn, ...Z([floor, ...fr]), rafters]], ['비치는 판 두르기, 결과', [house, floor, ...bal, inn, ...fr, rafters, ...veil, ...low(true)]]]);
}
// F6 카사 지 비드루: 앞은 기둥 위 유리, 뒤는 땅에 붙은 막힌 몸
{
  const W = 19, D1 = 12, D2 = 7, lift = 3.6, h = 3, s = 0.22, X = [1.6, 6.87, 12.13, 17.4], Y = [1.2, 5.9, 10.6];
  const gz = 2.6; // 뒤쪽 땅 높이
  const hill = extrude([[-4, 6.5, 0], [-4, 22, 0], [-4, 22, lift - s], [-4, 12.2, lift - s]], [27, 0, 0]);
  const slab = box(0, 0, W, D1, lift - s, lift), hole = [6.9, 5, 5.2, 4.2];
  const ring = (z0, z1) => [box(0, 0, W, hole[1], z0, z1), box(0, hole[1] + hole[3], W, D1 - hole[1] - hole[3], z0, z1), box(0, hole[1], hole[0], hole[3], z0, z1), box(hole[0] + hole[2], hole[1], W - hole[0] - hole[2], hole[3], z0, z1)];
  const fl = ring(lift - s, lift), rf = ring(lift + h, lift + h + 0.3), rear = box(0, D1 + 0.05, W, D2, lift - s, lift + h + 0.3);
  const cols = X.flatMap((x) => Y.map((y) => [x, y])).filter(([x, y]) => y < 9).flatMap(([x, y]) => [box(x - 0.09, y - 0.09, 0.18, 0.18, 0, lift - s), box(x - 0.09, y - 0.09, 0.18, 0.18, lift, lift + h)]);
  const gl = [pane([0.1, 0.1], [W - 0.1, 0.1], [lift, lift + h], 12), pane([0.1, D1], [0.1, 0.1], [lift, lift + h], 7), pane([hole[0], hole[1] + hole[3]], [hole[0] + hole[2], hole[1] + hole[3]], [lift, lift + h], 3), pane([hole[0] + hole[2], hole[1] + hole[3]], [hole[0] + hole[2], hole[1]], [lift, lift + h], 2)];
  const tree = [box(9.4, 7, 0.3, 0.3, 0.4, 11), prism(Array.from({ length: 14 }, (_, i) => [9.55 + 2.2 * Math.cos((i * Math.PI) / 7), 7.15 + 2.2 * Math.sin((i * Math.PI) / 7)]), 9.6, 11.6, { smooth: true })];
  add('F6', '보 바르디, 카사 지 비드루(상파울루, 1952). (a) 비탈에 앉은 상자. (b) 앞 절반을 가는 강관 기둥 위로 들고, 뒤 절반은 비탈 위 땅에 남긴다. (c) 앞 바닥을 뚫어 자라던 나무를 그대로 지나가게 한다. (d) 앞의 세 면에 바닥에서 천장까지 유리를 두른다. 방과 부엌이 든 뒤쪽은 막힌 흰 벽이다 [C29, C30]. 몸통과 기둥 간격, 비탈의 높이는 어림이고, 나무는 자리만 나타냈다 [C36].',
    [['비탈 위 상자', [hill, box(0, 0, W, D1 + D2, 0, lift + h + 0.3)]], ['앞을 가는 기둥으로 들기', [hill, rear, ...Z([slab, box(0, 0, W, D1, lift + h, lift + h + 0.3), ...cols])]], ['나무 자리 뚫기', [hill, rear, ...cols, ...Z([...fl, ...rf, ...tree])]], ['세 면에 유리, 결과', [hill, rear, ...cols, ...fl, ...rf, ...tree, ...gl]]]);
}
// F7 엘우드 CSH 16: 8.5 × 17.1 m, 거리 쪽 젖빛 유리벽 + 뜰
{
  const L = 17.07, D = 8.53, p = 2.44, h = 2.55, t = 0.22, X = Array.from({ length: 8 }, (_, i) => i * p);
  const c = 0.08, yb = 2.44; // 뜰 깊이 한 칸
  const roof = [prism([[0, 0], [2 * p, 0], [2 * p, yb], [L, yb], [L, D], [0, D]], h, h + t)];
  const beams = X.map((x) => box(Math.min(x, L - c), -0.6, c, yb + 0.6, h + 0.02, h + t - 0.02)).slice(2);
  const posts = X.flatMap((x) => [0, yb, D - c].map((y) => box(Math.min(x, L - c), y, c, c, 0, h)));
  const edge = box(2 * p, 0, L - 2 * p, c, h + 0.03, h + t - 0.03);
  const scr = X.slice(2, 7).map((x) => pane([x + c, 0.04], [x + p, 0.04], [0.22, 2.05], 1, 'veil')), rails = [box(2 * p, 0.01, L - 2 * p, 0.05, 0.16, 0.22), box(2 * p, 0.01, L - 2 * p, 0.05, 2.05, 2.11)];
  const inw = [box(2 * p + 0.1, yb + 0.15, L - 2 * p - 0.2, D - yb - 0.4, 0, h - 0.35), pane([2 * p, yb + 0.1], [L, yb + 0.1], [0, h], 5)], back = pane([0, D - 0.2], [2 * p, D - 0.2], [0.2, h - 0.3], 2, 'veil');
  const sideW = box(L - 0.12, 0.1, 0.1, yb - 0.1, 0.0, 2.05), fl = box(0, 0, L, D, -0.12, 0);
  add('F7', '엘우드, 케이스 스터디 하우스 16(벨에어, 1953). (a) 17.1 × 8.5 m 의 상자. (b) 가는 사각 강관 기둥과 뜬 지붕만 남긴다. 왼쪽 두 칸은 차고다. (c) 거리 쪽 한 칸을 지붕 없는 뜰로 비우고 보만 내민다. (d) 뜰의 바깥 줄에 젖빛 유리를 기둥 사이로 끼운다. 바닥과 보에서 떨어져 판으로 읽힌다. 집의 진짜 유리벽은 뜰 뒤에 있다. 몸통 크기와 격자, 겹의 차례는 등록 문서의 것이고 [C25, C26], 뜰의 깊이, 기둥 굵기, 판의 위아래 틈은 어림이다 [C47].',
    [['상자', [box(0, 0, L, D, 0, h + t)]], ['뼈대와 뜬 지붕', Z([fl, box(0, 0, L, D, h, h + t), ...posts])], ['거리 쪽 뜰 비우기', [fl, ...roof, ...posts, ...inw, ...Z([...beams, edge])]], ['젖빛 유리 끼우기, 결과', [fl, ...roof, ...posts, ...inw, back, ...beams, edge, sideW, ...rails, ...scr]]]);
}
// F8 메종 드 베르: 옛집의 꼭대기층을 남기고 아래를 유리벽돌로. 판 하나 = 4 × 6 장
{
  const m = 0.91, n = 10, W = n * m, pz = 1.295, g = 2 * pz, top = 6 * pz, D = 9, HO = top + 5.6;
  const L = box(-4.5, 0.35, 4.4, D - 0.35, 0, HO + 1), R = box(W + 0.1, -4.5, 4, D + 4.5, 0, HO + 1);
  const win = (z, h) => Array.from({ length: 4 }, (_, i) => ({ u: 0.7 + i * 2.2, z, w: 1.1, h, depth: 0.25 }));
  const wl = (z0, z1, hs) => { const w = wall([0, 0.35], [W, 0.35], z0, z1, hs); return { ...w, faces: [...w.faces, { pts: [[0, 0.35, z1], [W, 0.35, z1], [W, D, z1], [0, D, z1]] }] }; };
  const attic = wl(top, HO, [...win(top + 0.6, 1.7), ...win(top + 3.4, 1.6)]), roof = extrude([[0, 0.2, HO], [0, D, HO], [0, D, HO + 1.5], [0, 2.2, HO + 1.5]], [W, 0, 0]);
  const oldB = wl(0, top, [0.5, 3.1, 5.7].flatMap((z) => win(z, 1.7)));
  const cols = [1, 3.67, 6.33, 9].map((i) => box(i * m - 0.12, 1.4, 0.24, 0.24, 0, top)), slabs = [box(0, 0.4, W, D - 0.4, g - 0.3, g), box(0, 4.4, W, D - 4.4, g + 2.4, g + 2.65), box(0, 0.35, W, D - 0.35, top - 0.25, top - 0.02)], back = box(0, 6.8, W, D - 6.8, 0, top - 0.26);
  const rows = (k0, k1) => Array.from({ length: k1 - k0 + 1 }, (_, i) => (k0 + i) * pz), gb = pane([0, 0], [W, 0], rows(2, 6), n), low = pane([0, 1], [W, 1], [0, pz, g - 0.3], n);
  const bl = { faces: [{ pts: [[0, 0, g], [W, 0, g], [W, 0, top], [0, 0, top]], tone: 'veil' }] };
  const edge = [box(0, 0, W, 0.38, g - 0.22, g), box(0, 0, W, 0.34, top, top + 0.16)];
  add('F8', '샤로와 베이부트, 메종 드 베르(파리, 1932). (a) 마당 안쪽, 이웃집 사이에 낀 다섯 층 옛집. (b) 세입자가 남은 위 두 층은 두고 그 아래를 통째로 덜어 강철 기둥으로 받친다. (c) 빈 자리에 새 바닥을 앞으로 내밀어 넣는데, 거실은 두 층을 틔운다. (d) 유리벽돌 벽을 기둥 앞에 막처럼 건다. 마당 쪽은 판 열 장 × 여섯 장이고, 판 하나가 벽돌 네 장 × 여섯 장(약 0.91 × 1.30 m)이다. 뒤는 밝기로만 비치고 꼴은 보이지 않는다. 층수, 남긴 두 층, 판의 수와 크기는 자료 치수다 [C62, C63]. 아래 두 줄이 뒤로 물러난 것, 옛집의 창과 층 높이, 기둥 자리는 기억에 기댄 어림이고, 마당 옆으로 꺾인 유리벽은 뺐다 [C41].',
    [['다섯 층 옛집', [L, R, oldB, attic, roof]], ['위 두 층만 남기고 덜기', [L, R, attic, roof, ...Z(cols), back]], ['새 바닥 넣기', [L, R, attic, roof, ...cols, back, ...Z(slabs)]], ['유리벽돌 막 걸기, 결과', [L, R, attic, roof, ...cols, back, ...slabs, ...edge, low, gb, bl]]], { shade: true });
}
// F9 뉴욕 타임스: 몸통 + 귀퉁이 노치 + 네 면의 세라믹 막대 겹이 지붕 위로
{
  const A = 48, B = 42, k = 6, H = 228, N = 26, st = H / N, S = 255;
  const plus = [[k, 0], [A - k, 0], [A - k, k], [A, k], [A, B - k], [A - k, B - k], [A - k, B], [k, B], [k, B - k], [0, B - k], [0, k], [k, k]];
  const zs = Array.from({ length: N + 1 }, (_, i) => i * st), fl = zs.slice(1).map((z) => prism(plus, z - 0.9, z)), core = box(16, 13, 16, 16, 0, H + 8);
  const cols = [[k, 0], [A - k - 1.2, 0], [k, k], [0, k], [0, B - k - 1.2]].map(([x, y]) => box(x, y, 1.2, 1.2, 0, H - 0.9));
  const o = 1.4, scr = [pane([k + 1, -o], [A - k - 1, -o], [12, S], 1, 'clear'), pane([-o, B - k - 1], [-o, k + 1], [12, S - 6], 1, 'clear')];
  const bar = (n) => Array.from({ length: n }, (_, i) => 12 + ((S - 12) * i) / n).filter((z) => ((z % st) / st < 0.42 || (z % st) / st > 0.7) || z > H);
  const rods = lines([...bar(150).map((z) => [[k + 1, -o, z], [A - k - 1, -o, z]]), ...bar(150).filter((z) => z < S - 6).map((z) => [[-o, B - k - 1, z], [-o, k + 1, z]])]);
  const mast = box(23.4, 20.4, 1.2, 1.2, H + 8, 319), gl = [pane([k, 0], [A - k, 0], [0, H], 5), pane([0, B - k], [0, k], [0, H], 4)];
  add('F9', '피아노, 뉴욕 타임스 빌딩(뉴욕, 2007). (a) 52층 높이의 곧은 덩어리. (b) 네 귀를 따 십자 평면으로 만들고, 따 낸 귀에 뼈대를 드러낸다. 모서리 방이 두 배가 된다. (c) 바닥에서 천장까지 맑은 유리를 두른다. 바닥판이 줄로 보인다. (d) 유리 앞에 하얀 세라믹 막대의 겹을 띄워 달고 지붕 위로 더 올린다. 막대는 층마다 눈높이에서 비운다 [C27, C28]. 층수, 지붕 위 27 m, 십자 평면은 사무소의 글을 따랐다 [C65]. 바닥은 두 층을 하나로, 막대는 수십 개를 하나로 묶어 그렸고 옆의 4층 덧채는 뺐다. 몸통의 크기와 귀의 깊이는 기억에 기댄 어림이다 [C44].',
    [['곧은 덩어리', [box(0, 0, A, B, 0, H)]], ['네 귀 따기', Z([prism(plus, 0, H)])], ['맑은 유리', [core, ...Z([...fl, ...cols]), ...gl]], ['막대 겹 달기, 결과', [core, ...fl, ...cols, mast, ...scr, rods]]]);
}
export const STEPS = F;
