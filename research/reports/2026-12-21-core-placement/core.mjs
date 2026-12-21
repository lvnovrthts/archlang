// #100 코어 자리 엄밀화: 기하 도구, 시험 평면(날개 접합부), 지어진 건물 재구성, 두 번 매김.
// 좌표는 m, y 위쪽 +. 지어진 건물의 치수는 원문 서술에서 어림한 예시다(도면을 옮기지 않았다).
export const r1 = (x) => Math.round(x * 10) / 10;
export const r2 = (x) => Math.round(x * 100) / 100;
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; } return Math.abs(a / 2); };
export const centroid = (p) => { let a = 0, cx = 0, cy = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % p.length], k = x * v - u * y; a += k; cx += (x + u) * k; cy += (y + v) * k; } return [cx / (3 * a), cy / (3 * a)]; };
export const inPoly = ([x, y], poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
export const ngon = (c, r, n, rot = 0) => Array.from({ length: n }, (_, i) => { const t = rot + (2 * Math.PI * i) / n; return [r2(c[0] + r * Math.cos(t)), r2(c[1] + r * Math.sin(t))]; });
// 가운데 c 에서 각도 deg 쪽으로 길이 len, 폭 w 인 날개(가운데에서 시작)
export const arm = (c, deg, len, w, from = 0) => { const t = (deg * Math.PI) / 180, d = [Math.cos(t), Math.sin(t)], n = [-d[1], d[0]], h = w / 2; const P = (s, q) => [r2(c[0] + d[0] * s + n[0] * q), r2(c[1] + d[1] * s + n[1] * q)]; return [P(from, -h), P(len, -h), P(len, h), P(from, h)]; };
const hull = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return lo.slice(0, -1).concat(up.slice(0, -1)); };

// 평면 = 바닥 조각(floor) - 빈 칸(holes) + 코어(cores). 코어는 바닥 안에도, 밖에도 놓일 수 있다.
export const inFloor = (pl, q) => pl.floor.some((f) => inPoly(q, f)) && !(pl.holes ?? []).some((h) => inPoly(q, h));
const inAny = (pl, q) => inFloor(pl, q) || pl.cores.some((c) => inPoly(q, c.poly)) || (pl.holes ?? []).some((h) => inPoly(q, h)) || (pl.links ?? []).some((l) => inPoly(q, l));
const bbox = (ps) => { const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

// 문턱. 0.7 은 #89 의 양끝 문턱(제안), 7.5 m 는 #89 의 비교용 창 거리, 접합부 거리 문턱은 이 보고서의 제안
export const T = { ends: 0.7, near: 0.5 };

// 둘째 매김(B): 재구성한 폴리곤에 #89 의 코어 판정 식을 그대로 건다(수를 먼저 보고, 하나일 때만 자리를 본다)
export function judgeB(pl) {
  const fl = pl.floor.flat(), [x0, y0, x1, y1] = bbox(fl), long = Math.max(x1 - x0, y1 - y0);
  const H = hull(fl);
  const cs = pl.cores.map((c) => {
    const g = centroid(c.poly); let tot = 0, ext = 0;
    for (let i = 0; i < c.poly.length; i++) {
      const a = c.poly[i], b = c.poly[(i + 1) % c.poly.length], L = dist(a, b), n = Math.max(1, Math.round(L / 0.25));
      const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; // 바깥쪽 법선(반시계 폴리곤 기준), 아래에서 방향을 고친다
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const o1 = [p[0] + nx * 0.3, p[1] + ny * 0.3], o2 = [p[0] - nx * 0.3, p[1] - ny * 0.3];
        const o = inPoly(o1, c.poly) ? o2 : o1; tot++; if (!inAny(pl, o)) ext++;
      }
    }
    const jd = Math.min(...(pl.junctions ?? []).map((j) => dist(g, j)), Infinity);
    const half = Math.max(...c.poly.map((p) => dist(p, g)));
    return { g, contact: r2(ext / tot), outside: !inPoly(g, H), atJunction: jd <= half + T.near * pl.depth, jd: r1(jd) };
  });
  const where = (c) => (c.outside ? '바깥' : c.contact < 0.02 ? '가운데' : '가장자리');
  const n = cs.length;
  const value = !n ? '없음' : n === 1 ? where(cs[0]) : n === 2 && dist(cs[0].g, cs[1].g) >= T.ends * long ? '양끝' : '나눠 놓기';
  return { value, n, long: r1(long), cores: cs.map((c) => ({ where: where(c), contact: c.contact, atJunction: c.atJunction, jd: c.jd })), junction: cs.some((c) => c.atJunction), position: [...new Set(cs.map(where))].join('·') };
}

// ---- 바닥 칸 계산: 창 거리, 보행거리(막힘 없는 바닥의 칸 최단거리, 아래 경계), 편심 ----
export function grid(pl, h = 0.5) {
  const fl = pl.floor.flat(), [x0, y0, x1, y1] = bbox(fl), cells = [];
  for (let x = x0 + h / 2; x < x1; x += h) for (let y = y0 + h / 2; y < y1; y += h) { const q = [x, y]; if (inFloor(pl, q)) cells.push({ q, core: pl.cores.some((c) => inPoly(q, c.poly)) }); }
  return { h, cells, x0, y0 };
}
// 외벽까지 거리: 바닥 윤곽의 변 가운데 바깥에 닿는 변까지의 최소 거리(빈 칸 둘레는 창으로 치지 않는다)
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
export function walls(pl) {
  const out = [];
  for (const f of pl.floor) for (let i = 0; i < f.length; i++) {
    const a = f[i], b = f[(i + 1) % f.length], L = dist(a, b), n = Math.max(1, Math.round(L / 0.5));
    let run = null;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
      const o1 = [p[0] + nx * 0.3, p[1] + ny * 0.3], o2 = [p[0] - nx * 0.3, p[1] - ny * 0.3];
      const isExt = !inFloor(pl, o1) && !(pl.holes ?? []).some((hh) => inPoly(o1, hh)) || !inFloor(pl, o2) && !(pl.holes ?? []).some((hh) => inPoly(o2, hh));
      const ex = isExt && inFloor(pl, inFloor(pl, o1) ? o1 : o2);
      if (ex) { const s = [a[0] + (b[0] - a[0]) * (k / n), a[1] + (b[1] - a[1]) * (k / n)], e = [a[0] + (b[0] - a[0]) * ((k + 1) / n), a[1] + (b[1] - a[1]) * ((k + 1) / n)]; out.push([s, e]); }
    }
  }
  return out;
}
export function measure(pl, opt = {}) {
  const G = grid(pl, opt.h ?? 0.5), W = walls(pl), lim = opt.window ?? 7.5;
  const dW = G.cells.map((c) => Math.min(...W.map(([a, b]) => segD(c.q, a, b))));
  const dark = G.cells.filter((c, i) => dW[i] > lim + 0.05), cellA = G.h * G.h;
  const darkC = dark.length ? [dark.reduce((s, c) => s + c.q[0], 0) / dark.length, dark.reduce((s, c) => s + c.q[1], 0) / dark.length] : null;
  // 보행거리: 칸 8 이웃 최단거리, 출발 = 계단 칸(stairs 폴리곤, 없으면 코어)
  const key = (q) => `${Math.round((q[0] - G.x0) / G.h - 0.5)},${Math.round((q[1] - G.y0) / G.h - 0.5)}`;
  const idx = new Map(G.cells.map((c, i) => [key(c.q), i]));
  const stairs = opt.stairs ?? pl.cores.map((c) => c.poly);
  const D = new Float64Array(G.cells.length).fill(Infinity), Q = [];
  G.cells.forEach((c, i) => { if (stairs.some((s) => inPoly(c.q, s))) { D[i] = 0; Q.push(i); } });
  // 간단한 다익스트라(칸 수가 작아 배열로 충분)
  const done = new Uint8Array(G.cells.length), nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const heap = [...Q.map((i) => [0, i])];
  const push = (x) => { heap.push(x); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  heap.sort((a, b) => a[0] - b[0]);
  while (heap.length) {
    const [d, i] = pop(); if (done[i]) continue; done[i] = 1;
    const [gx, gy] = key(G.cells[i].q).split(',').map(Number);
    for (const [dx, dy, w] of nb) { const j = idx.get(`${gx + dx},${gy + dy}`); if (j === undefined) continue; const nd = d + w * G.h; if (nd < D[j]) { D[j] = nd; push([nd, j]); } }
  }
  let walk = 0, far = null, from = null;
  G.cells.forEach((c, i) => { if (!c.core && D[i] > walk) { walk = D[i]; far = c.q; } });
  if (far) { let b = Infinity; G.cells.forEach((c, i) => { if (D[i] === 0 && dist(c.q, far) < b) { b = dist(c.q, far); from = c.q; } }); }
  // 편심: 코어 무게중심과 바닥 무게중심 사이 거리 ÷ 바닥의 회전반경(Krem 외 2013 의 비틀림 지적을 재는 비교용 숫자)
  const all = G.cells.map((c) => c.q), fc = [all.reduce((s, q) => s + q[0], 0) / all.length, all.reduce((s, q) => s + q[1], 0) / all.length];
  const rg = Math.sqrt(all.reduce((s, q) => s + (q[0] - fc[0]) ** 2 + (q[1] - fc[1]) ** 2, 0) / all.length);
  const cc = G.cells.filter((c) => c.core).map((c) => c.q), ccen = cc.length ? [cc.reduce((s, q) => s + q[0], 0) / cc.length, cc.reduce((s, q) => s + q[1], 0) / cc.length] : null;
  // 코어가 차지한 바닥 중 창에서 lim 밖인 몫(코어가 '나쁜 바닥'을 얼마나 먹었나)
  const coreDark = G.cells.filter((c, i) => c.core && dW[i] > lim + 0.05).length;
  const fl = pl.floor.flat(), [bx0, by0, bx1, by1] = bbox(fl);
  return {
    floor: r1(G.cells.length * cellA), dark: r1(dark.length * cellA), darkAt: darkC && pl.junctions?.length ? r1(Math.min(...pl.junctions.map((j) => dist(darkC, j)))) : null,
    maxWin: r1(Math.max(...dW)), walk: r1(walk), far: far && [r1(far[0]), r1(far[1])], from: from && [r1(from[0]), r1(from[1])], darkCells: dark.map((c) => c.q), ecc: ccen ? r2(dist(ccen, fc) / rg) : null, coreDark: r1(coreDark * cellA), coreArea: r1(cc.length * cellA),
    diag: r1(Math.max(...fl.flatMap((p) => fl.map((q) => dist(p, q))))), bbox: [r1(bx1 - bx0), r1(by1 - by0)],
  };
}

// ---- 시험 평면: 깊이 15 m 날개, 접합부 가운데에서 날개 끝까지 30 m ----
export const DEPTH = 15, ARM = 30;
const O = [0, 0];
export const SHAPES = [
  { id: '一', name: '한 줄(접합부 없음)', angles: [0, 180] },
  { id: 'ㄱ', name: 'ㄱ자(둘이 직각)', angles: [0, 90] },
  { id: 'T', name: 'T자(셋, 직각)', angles: [0, 180, 90] },
  { id: 'Y', name: 'Y자(셋, 120도)', angles: [90, 210, 330] },
  { id: '十', name: '십자(넷)', angles: [0, 90, 180, 270] },
];
export const shapePlan = (s, cores = []) => {
  const floor = s.angles.map((a) => arm(O, a, ARM, DEPTH, s.angles.length === 2 && s.id === 'ㄱ' ? -DEPTH / 2 : 0));
  if (s.id === 'Y') floor.push(ngon(O, (DEPTH / 2) / Math.cos(Math.PI / 6) + 0.01, 6, Math.PI / 6)); // 120도 날개 사이의 가운데 육각
  return { id: s.id, depth: DEPTH, floor, cores, junctions: s.id === '一' ? [] : [O] };
};
export const coreAt = (c, w = 8, d = 8, rot = 0) => ({ poly: arm([c[0] - (w / 2) * Math.cos(rot), c[1] - (w / 2) * Math.sin(rot)], (rot * 180) / Math.PI, w, d) });

// ㄱ자 하나에서 코어 자리 넷을 바꿔 본다(계단 둘 = 코어마다 하나, 접합부 코어는 계단 둘을 코어 안 양끝에 둔다)
export const L_OPTIONS = [
  { id: 'J', name: '접합부 하나', cores: [[0, 0]] },
  { id: 'E', name: '날개 끝 하나', cores: [[ARM - 4, 0]] },
  { id: 'EE', name: '두 날개 끝', cores: [[ARM - 4, 0], [0, ARM - 4]] },
  { id: 'JE', name: '접합부 + 먼 끝 계단', cores: [[0, 0], [ARM - 4, 0]], small: [false, true] },
];
