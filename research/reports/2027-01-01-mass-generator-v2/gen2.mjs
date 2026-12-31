// #175 매스 초안 생성기 v2. 땅(폴리곤)과 도로 변을 넣으면, 그 땅에 맞는 조작마다 한 안씩 낸다.
// 원칙을 어긴 안은 뒤에서 거르지 않는다. 크기를 원칙(건폐·용적·이격·일조·주차)에서 셈해 만들고,
// 원칙을 맞출 수 없는 조작은 아예 만들지 않고 까닭을 남긴다(skipped).
// 순서는 #172 의 보통 매스 순서: 땅 → 네모 → 층 → 사선 → 1층 비움. 조작은 그 위에 얹는다(없어도 된다).
// 좌표: x 동, y 북(정북 = +y), z 위. 단위 m. 외부 의존성 없음.

// ---------- 규칙 값 (출처·등급은 data.json 주장표) ----------
export const RULE = {
  bcr: 0.6, // 2종일반주거 건폐율(서울, 추정)
  far: 2.0, // 2종일반주거 용적률(서울, 추정)
  roadSet: 1.0, // 도로 쪽 띄움(12-30 회의 값, 추정)
  sideSet: 0.5, // 이웃 땅 쪽 띄움(민법 제242조 0.5 m, 추정)
  levels: [0, 3.8, 7.1, 10.4, 13.7, 17.0, 20.3, 23.6], // 1층 3.8, 위층 3.3(12-30 회의 값)
  low: [0, 3.6, 6.8, 10.0], // 10 m 아래에 세 층(마당집)
  perCar: 134, // 서울 근생 시설면적 134㎡당 1대(2차자료)
  car: [2.5, 5.0], // 주차단위구획(주차장법 시행규칙 제3조, 2차자료)
  tandemMax: 5, // 5대 이하면 두 대까지 앞뒤로(시행규칙 제11조 제5항, 2차자료)
  smallMax: 8, // 8대 이하 자주식 특례 범위
  shopMin: 3.5, // 비운 1층 옆에 남길 가게·입구 폭(추정)
  maxFloors: 7,
};

// 정북 일조: 건축법 제61조 제1항(2026-11-12 시행). old 는 옛 시행령 제86조 제1항.
export const sunDist = (h, rule = 'new') => (h <= 1e-9 ? 0 : h <= 10 + 1e-9 ? 1.5 : rule === 'new' && h <= 17 + 1e-9 ? 5 : h / 2);
// 정북 거리 d 에서 올릴 수 있는 높이
export const sunHmax = (d, rule = 'new') => (d < 1.5 - 1e-9 ? 0 : d < 5 - 1e-9 ? 10 : rule === 'new' ? (d < 8.5 - 1e-9 ? 17 : 2 * d) : 2 * d);

// ---------- 평면 도구 ----------
export const sarea = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2; }, 0);
export const area = (p) => Math.abs(sarea(p));
export const ccw = (p) => (sarea(p) < 0 ? [...p].reverse() : p);
export const inPoly = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if ((b > y) !== (v > y) && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
// 반평면 자르기: n·p <= c 쪽을 남긴다
export function clipHalf(poly, n, c) {
  const out = [], f = (p) => n[0] * p[0] + n[1] * p[1] - c;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa <= 1e-9) out.push(a);
    if ((fa < -1e-9 && fb > 1e-9) || (fa > 1e-9 && fb < -1e-9)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
  }
  return dedupe(out);
}
// 볼록 다각형 clip 으로 자르기(subject 는 오목해도 된다)
export function clipConvex(subj, clip) {
  let out = subj; const C = ccw(clip);
  for (let i = 0; i < C.length && out.length; i++) {
    const a = C[i], b = C[(i + 1) % C.length], n = [b[1] - a[1], -(b[0] - a[0])];
    out = clipHalf(out, n, n[0] * a[0] + n[1] * a[1]);
  }
  return out.length >= 3 && area(out) > 1e-4 ? ccw(out) : [];
}
function dedupe(p) {
  const o = [];
  for (const q of p) { const l = o[o.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-6) o.push(q); }
  while (o.length > 1 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 1e-6) o.pop();
  // 한 줄 위의 점 지우기
  for (let i = 0; i < o.length && o.length > 3; ) {
    const a = o[(i - 1 + o.length) % o.length], b = o[i], c = o[(i + 1) % o.length];
    if (Math.abs(cross(a, b, c)) < 1e-7 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0) o.splice(i, 1); else i++;
  }
  return o;
}
const segDist = ([x, y], [a, b], [c, d]) => { const dx = c - a, dy = d - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a - t * dx, y - b - t * dy); };

// ---------- 땅 ----------
// lot = { id, name, site: [[x,y]...](반시계), roads: [{ edge: i, width }], zone }
export function prepare(lot) {
  const site = ccw(lot.site), n = site.length;
  const roadOf = (i) => lot.roads.find((r) => r.edge === i);
  // 앞 도로: 가장 넓은 도로, 같으면 긴 변
  const len = (i) => Math.hypot(site[(i + 1) % n][0] - site[i][0], site[(i + 1) % n][1] - site[i][1]);
  const front = [...lot.roads].sort((a, b) => b.width - a.width || len(b.edge) - len(a.edge))[0];
  const A = site[front.edge], B = site[(front.edge + 1) % n], L = len(front.edge);
  const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], v = [-u[1], u[0]];
  const toL = ([x, y]) => [(x - A[0]) * u[0] + (y - A[1]) * u[1], (x - A[0]) * v[0] + (y - A[1]) * v[1]];
  const toW = ([s, t]) => [A[0] + s * u[0] + t * v[0], A[1] + s * u[1] + t * v[1]];
  // 띄움선: 변마다 안쪽으로 밀어낸 반평면의 교집합(볼록한 땅)
  let inset = site;
  const sets = site.map((_, i) => (roadOf(i) ? RULE.roadSet : RULE.sideSet));
  site.forEach((a, i) => {
    const b = site[(i + 1) % n], l = len(i), nn = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; // 바깥 법선
    inset = clipHalf(inset, nn, nn[0] * a[0] + nn[1] * a[1] - sets[i]);
  });
  // 일조를 재는 땅: 정북 쪽이 도로면 도로 너비만큼 넓힌다(추정)
  const sunSite = site.map((p) => [...p]);
  lot.roads.forEach((r) => { const a = site[r.edge], b = site[(r.edge + 1) % n], l = len(r.edge), nn = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (nn[1] > 0.5) for (const k of [r.edge, (r.edge + 1) % n]) { sunSite[k][0] += nn[0] * r.width; sunSite[k][1] += nn[1] * r.width; } });
  const side = lot.roads.find((r) => r !== front) || null;
  return { ...lot, site, n, area: area(site), front, side, u, v, toL, toW, inset: ccw(inset), insetL: ccw(inset).map(toL), sunSite, sets, faceSouth: v[1] > 0.7 };
}
// 정북 거리: p 에서 +y 로 나가 땅(일조용)의 경계를 만날 때까지
export function northDist(ctx, [x, y]) {
  let best = Infinity; const P = ctx.sunSite;
  for (let i = 0; i < P.length; i++) {
    const [a, b] = P[i], [c, d] = P[(i + 1) % P.length];
    if ((a - x) * (c - x) > 0 || a === c) continue;
    const t = (x - a) / (c - a), yy = b + t * (d - b);
    if (yy >= y - 1e-9) best = Math.min(best, yy - y);
  }
  return best;
}
// 높이 h 의 윗면까지 쓸 수 있는 땅(정북으로 d(h) 를 남긴 곳)
const sunRegion = (ctx, h) => ctx.sunSite.map(([x, y]) => [x, y - sunDist(h, ctx.rule)]);

// 볼록 다각형(앞 좌표)의 가로 단면 [왼, 오른]
function section(P, t) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < P.length; i++) {
    const [a, b] = P[i], [c, d] = P[(i + 1) % P.length];
    if ((b - t) * (d - t) > 0) continue;
    if (Math.abs(d - b) < 1e-12) { lo = Math.min(lo, a, c); hi = Math.max(hi, a, c); continue; }
    const s = a + ((t - b) / (d - b)) * (c - a); lo = Math.min(lo, s); hi = Math.max(hi, s);
  }
  return [lo, hi];
}
// 땅에 맞춘 네모: 앞 띄움선에 앞면을 대고, 깊이 dep 에서 들어가는 가장 넓은 네모
export function frontRect(ctx, dep) {
  const P = ctx.insetL, v0 = Math.min(...P.map((p) => p[1])) + 1e-6, vmax = Math.max(...P.map((p) => p[1]));
  if (dep > vmax - v0) return null;
  const a = section(P, v0), b = section(P, v0 + dep), L = Math.max(a[0], b[0]), R = Math.min(a[1], b[1]);
  return R - L > 2 ? { L, R, v0, v1: v0 + dep, W: R - L } : null;
}
export const maxDepth = (ctx) => { const P = ctx.insetL; return Math.max(...P.map((p) => p[1])) - Math.min(...P.map((p) => p[1])) - 1e-5; };

const rectL = (L, R, a, b) => [[L, a], [R, a], [R, b], [L, b]];

// ---------- 주차 ----------
// 대수 N → 1층에서 비울 칸. 5대 이하면 두 대씩 앞뒤로, 6~8대는 한 줄.
export function parkPlan(N, W) {
  const [cw, cl] = RULE.car;
  const tandem = N <= RULE.tandemMax;
  const cols = tandem ? Math.ceil(N / 2) : N;
  const vw = cols * cw + 0.6, vd = (tandem && N > 1 ? 2 * cl : cl) + 0.5;
  const narrow = W - vw < RULE.shopMin;
  return { N, cols, tandem: tandem && N > 1, vw: narrow ? W : vw, vd, narrow, fits: vw <= W + 1e-9 && N <= RULE.smallMax };
}
// 주차가 허락하는 가장 큰 연면적(대수 = 반올림(연면적/134))
const gfaCapFor = (cap) => (cap + 0.499) * RULE.perCar;
export function parkCap(W) { let best = 0; for (let N = 1; N <= RULE.smallMax; N++) if (parkPlan(N, W).fits) best = N; return best; }

// ---------- 덩어리 ----------
// piece = { foot(세계 좌표, 반시계), z0, z1, plane?: [a,b,c] (윗면 z = a x + b y + c), noV?: true, tag }
// 층마다 다각형 목록 → 세로로 같은 것끼리 이어 붙인다(층선을 그리지 않으려고)
function stackPieces(floors, F) {
  const out = [], open = [];
  floors.forEach((polys, k) => {
    const next = [];
    for (const p of polys) {
      const key = JSON.stringify(p.map(([x, y]) => [x.toFixed(4), y.toFixed(4)]));
      const o = open.find((q) => q.key === key && q.z1 === F[k]);
      if (o) { o.z1 = F[k + 1]; next.push(o); } else { const q = { key, foot: p, z0: F[k], z1: F[k + 1] }; out.push(q); next.push(q); }
    }
    open.length = 0; open.push(...next);
  });
  return out.map(({ key, ...q }) => q);
}

// 평면 지붕(z = a x + b y + c)이 일조 안에 들도록 c 를 낮춘다
function fitPlane(ctx, foot, a, b, c) {
  const pts = rasterPts(foot, 0.25).concat(foot);
  let need = 0;
  for (const p of pts) { const lim = sunHmax(northDist(ctx, p), ctx.rule); need = Math.max(need, a * p[0] + b * p[1] + c - lim); }
  return c - need;
}
export function rasterPts(poly, g) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), out = [];
  for (let y = Math.min(...ys) + g / 2; y < Math.max(...ys); y += g) for (let x = Math.min(...xs) + g / 2; x < Math.max(...xs); x += g) if (inPoly(poly, [x, y])) out.push([x, y]);
  return out;
}
// 지붕 아래 바닥으로 셀 넓이(천장 2.1 m 넘는 곳, 추정)
function atticArea(piece) {
  const [a, b, c] = piece.plane;
  return area(clipHalf(piece.foot, [-a, -b], c - piece.z0 - 2.1).length >= 3 ? clipHalf(piece.foot, [-a, -b], c - piece.z0 - 2.1) : [[0, 0]]);
}

// ---------- 조작 ----------
// 조작마다 build(ctx, r, n, park) → { floors: 층별 앞좌표 다각형 목록, roofs, extra, note } 또는 { skip: 까닭 }
// r = 땅에 맞춘 네모(앞 좌표), n = 층수, park = 주차 계획. 비운 1층은 동쪽 끝(모퉁이 땅은 모퉁이 반대쪽)
const voidSide = (ctx) => (ctx.side ? (ctx.toL(ctx.site[ctx.side.edge])[0] > ctx.toL(ctx.site[ctx.front.edge])[0] + 1 ? 'L' : 'R') : 'R');
function voidRect(ctx, r, park, bounds) {
  const [L, R] = bounds || [r.L, r.R], s = voidSide(ctx), w = park.narrow ? R - L : Math.min(park.vw, R - L);
  return s === 'R' ? { a: R - w, b: R, v0: r.v0, v1: r.v0 + park.vd, s } : { a: L, b: L + w, v0: r.v0, v1: r.v0 + park.vd, s };
}
// 네모 [L,R]×[a,b] 에서 앞 모서리 칸 vr 을 뺀 ㄴ자
function minusCorner(L, R, a, b, vr) {
  if (vr.v1 >= b - 1e-6) { // 깊이 전체를 비우면 옆으로 줄인다
    if (vr.a <= L + 1e-6 && vr.b >= R - 1e-6) return [];
    return vr.s === 'R' ? rectL(L, vr.a, a, b) : rectL(vr.b, R, a, b);
  }
  if (vr.a <= L + 1e-6 && vr.b >= R - 1e-6) return rectL(L, R, vr.v1, b);
  return vr.s === 'R' ? [[L, a], [vr.a, a], [vr.a, vr.v1], [R, vr.v1], [R, b], [L, b]] : [[L, a], [L, b], [R, b], [R, a], [vr.b, a], [vr.b, vr.v1], [L, vr.v1]].reverse();
}
const flatFloors = (r, n, vr) => Array.from({ length: n }, (_, k) => [k === 0 ? minusCorner(r.L, r.R, r.v0, r.v1, vr) : rectL(r.L, r.R, r.v0, r.v1)]);

export const OPS = [
  {
    id: 'plain', n: '네모 그대로', idea: '땅에 맞춘 네모를 그대로 쌓는다',
    rule: { align: '앞 도로 띄움선과 옆 띄움선', size: '깊이는 건폐율·용적률에서, 위층 뒤쪽은 일조 사선에서', when: '언제나(조작 없음)' },
    build(ctx, r, n, park) { const vr = voidRect(ctx, r, park); return { floors: flatFloors(r, n, vr), vr }; },
  },
  {
    id: 'shed', n: '외쪽지붕', idea: '맨 위를 뒤로 눕힌 지붕 한 장으로 덮는다',
    rule: { align: '정북 일조 사선(지붕면을 사선 아래에 붙인다)', size: '앞 높이는 사선이 허락하는 만큼, 기울기는 앞뒤 높이 차', when: '정북 쪽이 이웃 땅이고 3층 이상' },
    build(ctx, r, n, park) {
      if (n < 3) return { skip: '3층이 안 되어 눕힐 지붕 높이가 없다' };
      const vr = voidRect(ctx, r, park), floors = flatFloors(r, n - 1, vr), z0 = RULE.levels[n - 1];
      // 지붕면: 뒤(북쪽 변) 높이 z0 + 0.6, 앞으로 갈수록 오른다. 기울기는 사선이 정한다
      const back = z0 + 0.6, foot = rectL(r.L, r.R, r.v0, r.v1).map(ctx.toW);
      let best = null;
      for (let s = 1.2; s >= 0.15; s -= 0.05) { // 앞으로 1 m 갈 때 오르는 높이
        const g = [-ctx.v[0] * s, -ctx.v[1] * s]; // 높이 = back + s·(v1 - v)
        const o = ctx.toW([0, r.v1]); let c = back - g[0] * o[0] - g[1] * o[1];
        const c2 = fitPlane(ctx, foot, g[0], g[1], c);
        if (c2 >= c - 1e-6 && s * (r.v1 - r.v0) <= RULE.levels[2] + 0.1) { best = [g[0], g[1], c]; break; }
      }
      if (!best) return { skip: '사선 아래에 들어가는 기울기가 없다' };
      return { floors, vr, roofs: [{ foot, z0, plane: best }] };
    },
  },
  {
    id: 'gable', n: '큰 박공', idea: '집 모양 하나를 크게, 박공 끝을 길에 댄다',
    rule: { align: '몸통 가운데 축(용마루가 도로와 직각)', size: '용마루 높이는 폭의 반 × 1, 뒤 끝은 사선이 낮춘다', when: '몸통 폭 6~14 m' },
    build(ctx, r, n, park) {
      if (r.W < 6 || r.W > 14.5) return { skip: `몸통 폭 ${r.W.toFixed(1)} m 가 박공 하나에 맞지 않는다(6~14 m)` };
      if (n < 2) return { skip: '2층이 안 된다' };
      const vr = voidRect(ctx, r, park), floors = flatFloors(r, n - 1, vr), z0 = RULE.levels[n - 1];
      const roofs = gables(ctx, [[r.L, r.R]], r, z0, 1.0);
      return roofs.skip ? roofs : { floors, vr, roofs };
    },
  },
  {
    id: 'bays', n: '나란한 여러 채', idea: '같은 집을 골목의 집 폭으로 되풀이한다',
    rule: { align: '앞면을 같은 폭으로 나눈 선(비운 1층도 그 선에 맞춘다)', size: '한 칸 폭 4~5.5 m, 칸 수 = 앞너비 ÷ 4.5 반올림', when: '몸통 폭 9 m 이상' },
    build(ctx, r, n, park) {
      if (r.W < 9) return { skip: `몸통 폭 ${r.W.toFixed(1)} m 로는 두 칸이 안 된다(9 m 이상)` };
      const k = Math.max(2, Math.min(4, Math.round(r.W / 4.5))), bw = r.W / k;
      const j = Math.ceil((park.narrow ? r.W : park.vw) / bw - 1e-6);
      if (j >= k) return { skip: '비운 1층이 모든 칸을 먹는다' };
      const p2 = { ...park, narrow: false, vw: j * bw };
      const vr = voidRect(ctx, r, p2), floors = flatFloors(r, n - 1, vr), z0 = RULE.levels[n - 1];
      const spans = Array.from({ length: k }, (_, i) => [r.L + i * bw, r.L + (i + 1) * bw]);
      const roofs = gables(ctx, spans, r, z0, 1.0);
      return roofs.skip ? roofs : { floors, vr, roofs, cols: spans.map((s) => s[0]).slice(1), note: `${k}칸` };
    },
  },
  {
    id: 'terrace', n: '볕 계단', idea: '위층을 같은 폭으로 길 쪽에서 물린다',
    rule: { align: '앞 도로 띄움선에서 층마다 같은 폭', size: '물림 폭 = (깊이 − 6 m) ÷ 물리는 층 수, 1.5~3 m', when: '도로가 남쪽이고 3층 이상(볕 드는 테라스)' },
    build(ctx, r, n, park) {
      if (!ctx.faceSouth) return { skip: '길 쪽이 남쪽이 아니라 물린 자리에 볕이 들지 않는다' };
      if (n < 3) return { skip: '3층이 안 된다' };
      const m = n - 2, s = Math.min(3, ((r.v1 - r.v0) - 6) / m);
      if (s < 1.5) return { skip: `깊이 ${(r.v1 - r.v0).toFixed(1)} m 로는 층마다 1.5 m 를 물릴 수 없다` };
      const vr = voidRect(ctx, r, park);
      const floors = Array.from({ length: n }, (_, k) => [k === 0 ? minusCorner(r.L, r.R, r.v0, r.v1, vr) : rectL(r.L, r.R, r.v0 + Math.max(0, k - 1) * s, r.v1)]);
      return { floors, vr, note: `${s.toFixed(1)} m씩` };
    },
  },
  {
    id: 'sky', n: '하늘 마당', idea: '길 쪽 모서리를 두 층 높이로 파낸다',
    rule: { align: '비운 1층의 옆선(같은 선으로 위까지 판다)', size: '폭 = 비운 1층 폭, 깊이 = 몸통 깊이의 반(5.5 m 까지), 높이 두 층', when: '5층 이상, 몸통 폭 10 m 이상' },
    minFloors: 5,
    build(ctx, r, n, park) {
      if (r.W < 10) return { skip: `몸통 폭 ${r.W.toFixed(1)} m 로는 파낸 옆에 몸이 남지 않는다` };
      if (n < 5) return { skip: '5층이 안 되어 파낸 자리 위를 덮을 층이 없다' };
      const vr = voidRect(ctx, r, park), dd = Math.min(5.5, (r.v1 - r.v0) / 2);
      const cut = { ...vr, v1: r.v0 + dd };
      const floors = Array.from({ length: n }, (_, k) => [k === 0 ? minusCorner(r.L, r.R, r.v0, r.v1, vr) : k === 2 || k === 3 ? minusCorner(r.L, r.R, r.v0, r.v1, cut) : rectL(r.L, r.R, r.v0, r.v1)]);
      return { floors, vr };
    },
  },
  {
    id: 'twin', n: '두 채와 골목', idea: '가운데를 갈라 골목을 내고 한 채는 낮춘다',
    rule: { align: '몸통 가운데 선(골목 폭 2 m), 낮은 채 1층을 통째로 비운다', size: '골목 2 m, 낮은 채는 높은 채보다 두 층 낮게', when: '몸통 폭 13 m 이상(한 채 5.5 m 이상)' },
    build(ctx, r, n, park) {
      if (r.W < 13) return { skip: `몸통 폭 ${r.W.toFixed(1)} m 로는 두 채가 5.5 m 씩 안 된다` };
      if (n < 3) return { skip: '3층이 안 되어 한 채를 낮출 수 없다' };
      const half = (r.W - 2) / 2, s = voidSide(ctx);
      const hi = s === 'R' ? [r.L, r.L + half] : [r.R - half, r.R], lo = s === 'R' ? [r.R - half, r.R] : [r.L, r.L + half];
      if (!park.narrow && park.vw > half + 1e-6) return { skip: '낮은 채 아래에 차가 다 들어가지 않는다' };
      const vr = voidRect(ctx, r, { ...park, narrow: false, vw: half }, lo);
      const floors = Array.from({ length: n + 1 }, (_, k) => {
        const out = [];
        if (k < n + 1) out.push(rectL(hi[0], hi[1], r.v0, r.v1));
        if (k < n - 1) out.push(k === 0 ? (vr.v1 >= r.v1 ? null : rectL(lo[0], lo[1], vr.v1, r.v1)) : rectL(lo[0], lo[1], r.v0, r.v1));
        return out.filter(Boolean);
      });
      return { floors, vr, tall: true };
    },
  },
  {
    id: 'core', n: '밖으로 낸 계단', idea: '계단과 승강기를 옆에 탑으로 세운다',
    rule: { align: '몸통 옆선, 탑은 몸통 깊이 가운데', size: '탑 3 × 6 m, 몸통보다 한 층 높게(일조가 허락하면)', when: '몸통 폭 12 m 이상' },
    build(ctx, r, n, park) {
      if (r.W < 12) return { skip: `몸통 폭 ${r.W.toFixed(1)} m 에서 탑 3 m 를 빼면 쓰는 바닥이 9 m 가 안 된다` };
      const s = voidSide(ctx), tw = 3.0, body = s === 'R' ? [r.L, r.R - tw] : [r.L + tw, r.R];
      const tx = s === 'R' ? [r.R - tw, r.R] : [r.L, r.L + tw], mid = (r.v0 + r.v1) / 2, tv = [Math.max(r.v0 + 3, mid - 2.5), Math.min(r.v1 - 1, mid + 3.5)];
      const rb = { ...r, L: body[0], R: body[1], W: body[1] - body[0] };
      const vr = voidRect(ctx, rb, park);
      if (!park.narrow && park.vw > rb.W - RULE.shopMin) return { skip: '몸통 1층에 차와 가게가 함께 들어가지 않는다' };
      const floors = Array.from({ length: n + 1 }, (_, k) => [k < n ? (k === 0 ? minusCorner(rb.L, rb.R, r.v0, r.v1, vr) : rectL(rb.L, rb.R, r.v0, r.v1)) : null, rectL(tx[0], tx[1], tv[0], tv[1])].filter(Boolean));
      return { floors, vr, tall: true };
    },
  },
  {
    id: 'court', n: '마당집', idea: '10 m 아래로 낮게, ㄱ자로 꺾어 길 쪽 마당을 남긴다',
    rule: { align: '옆 띄움선과 뒤 일조선(1.5 m)에 두 날개를 붙인다', size: '높이 10 m(세 층), 날개 폭 6 m, 마당은 남은 앞 모서리', when: '대지 250 ㎡ 이상, 띄움선 안 깊이 15 m 이상' },
    lowRise: true,
    build(ctx, r, n, park) {
      const D = maxDepth(ctx);
      if (ctx.area < 250 || D < 15) return { skip: `대지 ${ctx.area.toFixed(0)} ㎡, 깊이 ${D.toFixed(1)} m 로는 마당이 날개 사이에 남지 않는다` };
      const R2 = frontRect(ctx, D * 0.999) || r, wing = 6, s = voidSide(ctx);
      const w = s === 'R' ? [R2.L, R2.L + wing] : [R2.R - wing, R2.R];
      const back = Math.min(7.2, (R2.v1 - R2.v0) * 0.45);
      const ell = s === 'R'
        ? [[R2.L, R2.v0], [R2.L + wing, R2.v0], [R2.L + wing, R2.v1 - back], [R2.R, R2.v1 - back], [R2.R, R2.v1], [R2.L, R2.v1]]
        : [[R2.R, R2.v0], [R2.R, R2.v1], [R2.L, R2.v1], [R2.L, R2.v1 - back], [R2.R - wing, R2.v1 - back], [R2.R - wing, R2.v0]].reverse();
      if (area(ell) > ctx.area * RULE.bcr) return { skip: 'ㄱ자가 건폐율을 넘는다' };
      if (!park.narrow && park.vw > wing + 0.01 && park.cols > 2) return { skip: '날개 아래에 차가 다 들어가지 않는다' };
      const vr = { a: w[0], b: w[1], v0: R2.v0, v1: R2.v0 + park.vd, s: 'X' };
      const fl0 = s === 'R' ? [[R2.L, vr.v1], [R2.L + wing, vr.v1], [R2.L + wing, R2.v1 - back], [R2.R, R2.v1 - back], [R2.R, R2.v1], [R2.L, R2.v1]] : ccw([[R2.R, vr.v1], [R2.R, R2.v1], [R2.L, R2.v1], [R2.L, R2.v1 - back], [R2.R - wing, R2.v1 - back], [R2.R - wing, vr.v1]]);
      const floors = [ [fl0], [ell], [ell] ];
      return { floors, vr: { ...vr, cars: wing }, levels: RULE.low, fixed: true, rect: R2 };
    },
  },
  {
    id: 'concave', n: '오목한 앞면', idea: '길 쪽 면을 둥글게 한 번 도려낸다',
    rule: { align: '앞면의 가운데(원호의 축 = 앞면 가운데 수선)', size: '현 = 몸통 폭, 오목 깊이 = 폭 × 0.2(3 m 까지)', when: '몸통 폭 10 m 이상, 깊이 10 m 이상' },
    build(ctx, r, n, park) {
      if (r.W < 10 || r.v1 - r.v0 < 10) return { skip: `몸통 ${r.W.toFixed(1)} × ${(r.v1 - r.v0).toFixed(1)} m 로는 도려낸 뒤 쓸 바닥이 모자란다` };
      const sag = Math.min(3, r.W * 0.2), c = (r.L + r.R) / 2, h = r.W / 2, Rr = (h * h + sag * sag) / (2 * sag), cv = r.v0 + sag - Rr;
      const arcV = (s) => cv + Math.sqrt(Math.max(0, Rr * Rr - (s - c) ** 2));
      const N = 16, arc = Array.from({ length: N + 1 }, (_, i) => { const s = r.L + (i / N) * r.W; return [s, arcV(s)]; });
      const full = [...arc, [r.R, r.v1], [r.L, r.v1]];
      const vr = voidRect(ctx, r, park);
      // 1층: 원호 앞의 빈터에 차를 두고, 비운 칸은 원호 뒤까지
      const cut = vr.s === 'R' ? vr.a : vr.b, va = Math.max(vr.v1, arcV(cut));
      const keep = arc.filter(([s]) => (vr.s === 'R' ? s < cut - 1e-6 : s > cut + 1e-6));
      const deep = va < r.v1 - 1;
      const f0 = !deep ? (vr.s === 'R' ? [...keep, [cut, arcV(cut)], [cut, r.v1], [r.L, r.v1]] : [[cut, arcV(cut)], ...keep, [r.R, r.v1], [cut, r.v1]]) : vr.s === 'R' ? [...keep, [cut, arcV(cut)], [cut, va], [r.R, va], [r.R, r.v1], [r.L, r.v1]] : [[r.L, va], [cut, va], [cut, arcV(cut)], ...keep, [r.R, r.v1], [r.L, r.v1]];
      const floors = Array.from({ length: n }, (_, k) => [k === 0 ? ccw(f0) : full]);
      return { floors, vr: { ...vr, v1: va }, carShift: 0 };
    },
  },
];

// 박공(들): spans 마다 용마루가 v 방향인 두 쪽 지붕
function gables(ctx, spans, r, z0, pitch) {
  const roofs = [];
  for (const [a, b] of spans) {
    const m = (a + b) / 2, h = ((b - a) / 2) * pitch;
    for (const [s0, s1, sign] of [[a, m, 1], [m, b, -1]]) {
      // 높이 = z0 + pitch·(s − s0) (왼쪽 반) / z0 + pitch·(s1 − s) (오른쪽 반), s 는 앞 좌표 u
      const foot = rectL(s0, s1, r.v0, r.v1).map(ctx.toW);
      const g = [ctx.u[0] * pitch * sign, ctx.u[1] * pitch * sign];
      const o = ctx.toW([sign > 0 ? s0 : s1, 0]);
      let c = z0 - g[0] * o[0] - g[1] * o[1];
      const c2 = fitPlane(ctx, foot, g[0], g[1], c);
      if (c2 < c - 1e-6) { // 사선이 용마루를 누른다 → 박공 전체를 그만큼 낮춘다(처마는 그대로)
        const ridge = z0 + h - (c - c2);
        if (ridge - z0 < 1.2) return { skip: '사선이 용마루를 처마 가까이 누른다' };
      }
      roofs.push({ foot, z0, plane: [g[0], g[1], c], noV: true, span: [s0, s1], sign });
    }
  }
  // 사선이 누르면 모든 쪽의 기울기를 같은 비로 줄인다(대칭 유지)
  let k = 1;
  for (const q of roofs) {
    const pts = rasterPts(q.foot, 0.25).concat(q.foot);
    for (const p of pts) { const z = q.plane[0] * p[0] + q.plane[1] * p[1] + q.plane[2], lim = sunHmax(northDist(ctx, p), ctx.rule); if (z > lim + 1e-9 && z > z0) k = Math.min(k, (lim - z0) / (z - z0)); }
  }
  if (k < 1) {
    if (k * ((spans[0][1] - spans[0][0]) / 2) * pitch < 1.2) return { skip: '사선이 용마루를 처마 가까이 누른다' };
    for (const q of roofs) { const g = [q.plane[0] * k, q.plane[1] * k], o = ctx.toW([q.sign > 0 ? q.span[0] : q.span[1], 0]); q.plane = [g[0], g[1], z0 - g[0] * o[0] - g[1] * o[1]]; }
  }
  return roofs;
}

// ---------- 한 안 만들기 ----------
function realize(ctx, op, r, n, park) {
  const b = op.build(ctx, r, n, park);
  if (b.skip) return b;
  const F = b.levels || RULE.levels;
  const floors = b.floors.map((polys, k) => polys.filter((p) => p && p.length >= 3).map((p) => clipConvex(p.map(ctx.toW), sunRegion(ctx, F[k + 1]))).filter((p) => p.length));
  // 사선에 깎여 아래층의 35% 도 안 남는 꼭대기 층은 올리지 않는다(쪽방 층을 만들지 않는다, 추정)
  for (let k = 1; k < floors.length; k++) {
    const a = floors[k].reduce((s, p) => s + area(p), 0), below = floors[k - 1].reduce((s, p) => s + area(p), 0);
    if (a < 0.35 * below || a < 12) { floors.length = k; break; }
    // 한 층 안의 덩어리 하나가 사선에 거의 다 깎이면 그 덩어리만 뺀다
    floors[k] = floors[k].filter((p, i) => { const o = b.floors[k].filter((q) => q && q.length >= 3)[i]; return !o || area(p) >= 0.5 * area(o) - 1e-6; });
  }
  while (floors.length && !floors[floors.length - 1].length) floors.pop();
  const pieces = stackPieces(floors, F);
  const roofs = (b.roofs || []).map((q) => ({ ...q, foot: ccw(q.foot) }));
  const fa = floors.map((ps) => ps.reduce((s, p) => s + area(p), 0));
  const attic = roofs.reduce((s, q) => s + atticArea(q), 0);
  if (roofs.length) fa.push(attic);
  const gfa = fa.reduce((a, c) => a + c, 0);
  return { ...b, F, floors, pieces: [...pieces, ...roofs], fa, gfa };
}

// 깊이와 층수를 셈한다: 용적률을 넘지 않는 가장 큰 연면적, 그중 가장 낮은 층수
function fit(ctx, op) {
  const cap = 0.6 * ctx.area, dmax = maxDepth(ctx);
  const target0 = RULE.far * ctx.area;
  let best = null, why = '';
  const tryOne = (n, N) => {
    // 건폐 상한 깊이
    let lo = 4, hi = dmax;
    const okBcr = (d) => { const r = frontRect(ctx, d); return r && r.W * (r.v1 - r.v0) <= cap + 1e-6; };
    if (!okBcr(lo)) return null;
    if (!okBcr(hi)) { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (okBcr(m)) lo = m; else hi = m; } hi = lo; }
    const dTop = hi; lo = 4;
    const r0 = frontRect(ctx, dTop), park = parkPlan(N, r0.W);
    if (!park.fits) return null;
    const target = Math.min(target0, gfaCapFor(N));
    const g = (d) => { const r = frontRect(ctx, d); if (!r) return null; const x = realize(ctx, op, r, n, parkPlan(N, r.W)); return x.skip ? x : { ...x, r }; };
    let top = g(dTop);
    if (!top) return null;
    if (top.skip) { why = top.skip; return null; }
    if (top.gfa <= target + 1e-6) return top;
    let a = lo, b = dTop, keep = null;
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2, x = g(m); if (x && !x.skip && x.gfa <= target + 1e-6) { keep = x; a = m; } else b = m; }
    return keep;
  };
  const ns = op.lowRise ? [3] : Array.from({ length: RULE.maxFloors - 1 }, (_, i) => i + 2);
  const res = [];
  for (const n of ns) {
    let N = Math.max(1, Math.round(target0 / RULE.perCar));
    let x = null;
    for (let it = 0; it < 6; it++) {
      // 주차 칸이 앞너비에 들어가는 대수까지 줄인다
      const r0 = frontRect(ctx, 6) || frontRect(ctx, 4);
      while (N > 1 && !parkPlan(N, r0 ? r0.W : 0).fits) N--;
      x = tryOne(n, N);
      if (!x) break;
      const need = Math.max(1, Math.round(x.gfa / RULE.perCar));
      if (need === N) break;
      if (need < N) { N = need; continue; }
      N = need; // 차가 더 필요하면 칸을 늘려 다시
    }
    if (x && !x.skip) { x.N = N; x.n = n; res.push(x); }
  }
  if (!res.length) return { skip: why || '규칙을 모두 맞추는 깊이·층수가 없다' };
  const top = Math.max(...res.map((x) => x.gfa));
  const pool = res.filter((x) => x.gfa >= 0.95 * top && (!op.minFloors || x.n >= op.minFloors));
  if (!pool.length) return { skip: op.id === 'sky' ? '5층을 올리면 용적률이 남지 않거나 사선에 걸려 파낼 자리 위를 덮을 층이 없다' : '규칙을 모두 맞추는 층수가 없다' };
  return pool.sort((a, b) => a.n - b.n)[0];
}

// 차와 기둥 자리(세계 좌표)
function carsOf(ctx, x) {
  const vr = x.vr, [cw, cl] = RULE.car, out = [];
  const width = vr.b - vr.a, cols = Math.max(1, Math.floor((width - 0.4) / cw + 1e-6));
  const tandem = x.N <= RULE.tandemMax && x.N > 1;
  const rows = tandem ? 2 : 1;
  const v0 = vr.v0 + 0.3;
  let k = 0;
  const startA = vr.s === 'L' ? vr.a + 0.4 : vr.a + 0.2;
  for (let c = 0; c < cols && k < x.N; c++) for (let rw = 0; rw < rows && k < x.N; rw++) {
    const s = startA + c * cw, v = v0 + rw * cl;
    out.push({ at: ctx.toW([s + cw / 2, v + cl / 2]), ang: Math.atan2(ctx.v[1], ctx.v[0]) - Math.PI / 2, foot: [[s + 0.2, v], [s + cw - 0.2, v], [s + cw - 0.2, v + cl - 0.1], [s + 0.2, v + cl - 0.1]].map(ctx.toW) });
    k++;
  }
  // 기둥: 비운 칸의 바깥 모서리(앞, 가운데)
  const cols2 = [], h = x.F[1];
  const ux = vr.s === 'L' ? vr.a : vr.b - 0.4;
  const rFoot = x.floors[1]?.length ? x.floors[1] : [];
  for (const v of [vr.v0, vr.v0 + (vr.v1 - vr.v0) / 2 - 0.2]) {
    const f = [[ux, v], [ux + 0.4, v], [ux + 0.4, v + 0.4], [ux, v + 0.4]].map(ctx.toW);
    if (rFoot.some((p) => inPoly(p, ctx.toW([ux + 0.2, v + 0.2])))) cols2.push({ foot: ccw(f), z0: 0, z1: h, tag: 'col' });
  }
  return { cars: out, cols: cols2 };
}

export function generate(lot, rule = 'new') {
  const ctx = prepare(lot); ctx.rule = rule;
  const schemes = [], skipped = [];
  for (const op of OPS) {
    const x = fit(ctx, op);
    if (x.skip) { skipped.push({ id: op.id, n: op.n, why: x.skip }); continue; }
    const { cars, cols } = carsOf(ctx, x);
    const pieces = [...x.pieces, ...cols];
    const r = x.rect || x.r;
    const box = { foot: ccw(rectL(r.L, r.R, r.v0, r.v1).map(ctx.toW)), z0: 0, z1: x.F[x.n] ?? x.F[x.F.length - 1] };
    schemes.push({
      id: op.id, n: op.n, idea: op.idea, rule: op.rule, note: x.note || '',
      floors: x.floors.filter((f) => f.length).length + (x.roofs?.length ? 1 : 0), fa: x.fa.map((a) => +a.toFixed(1)), gfa: +x.gfa.toFixed(1),
      far: +((x.gfa / ctx.area) * 100).toFixed(1), h: +Math.max(...pieces.map((p) => topMax(p))).toFixed(2),
      N: x.N, need: Math.max(1, Math.round(x.gfa / RULE.perCar)), tandem: x.N <= RULE.tandemMax && x.N > 1,
      rect: r, vr: x.vr, pieces, cars, box,
      body: x.pieces.filter((p) => !p.plane),
    });
  }
  return { lot: { id: lot.id, name: lot.name, site: ctx.site, roads: lot.roads, area: +ctx.area.toFixed(1), front: ctx.front, u: ctx.u, v: ctx.v }, ctx, schemes, skipped };
}
export const topAt = (p, [x, y]) => (p.plane ? p.plane[0] * x + p.plane[1] * y + p.plane[2] : p.z1);
export const topMax = (p) => Math.max(...p.foot.map((q) => topAt(p, q)));

// ---------- 검사(래스터, 만든 길과 따로 잰다) ----------
export function check(res, G = 0.25) {
  const { ctx } = res, out = [];
  for (const s of res.schemes) {
    const ps = s.pieces.filter((p) => p.tag !== 'col');
    let cover = 0, setBad = 0, sunBad = 0, outside = 0;
    const xs = ctx.site.map((p) => p[0]), ys = ctx.site.map((p) => p[1]);
    for (let y = Math.min(...ys) - 3 + G / 2; y < Math.max(...ys) + 3; y += G) for (let x = Math.min(...xs) - 3 + G / 2; x < Math.max(...xs) + 3; x += G) {
      const here = ps.filter((p) => inPoly(p.foot, [x, y]));
      if (!here.length) continue;
      if (!inPoly(ctx.site, [x, y])) { outside++; continue; }
      cover++;
      ctx.site.forEach((a, i) => { if (segDist([x, y], a, ctx.site[(i + 1) % ctx.n]) < ctx.sets[i] - G * 0.75) setBad++; });
      const h = Math.max(...here.map((p) => topAt(p, [x, y])));
      if (h > sunHmax(northDist(ctx, [x, y]) + G * 0.75, ctx.rule) + 1e-6) sunBad++;
    }
    const bcr = (cover * G * G) / ctx.area;
    const carHit = s.cars.map((c) => ps.filter((p) => p.z0 < 2).some((p) => rasterPts(c.foot, 0.2).some((q) => inPoly(p.foot, q))));
    const carOut = s.cars.filter((c) => !c.foot.every((q) => inPoly(ctx.site, q))).length;
    out.push({ id: s.id, bcr: +(bcr * 100).toFixed(1), far: s.far, setBad, sunBad, outside, carHit: carHit.filter(Boolean).length, carOut, cars: s.cars.length, need: s.need });
  }
  return out;
}

// ---------- 그리기 자료: 삼각형 + 선(층선 없이) ----------
function earcut(p) {
  const idx = p.map((_, i) => i), tri = [];
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i = idx[(k + idx.length - 1) % idx.length], j = idx[k], l = idx[(k + 1) % idx.length], A = p[i], B = p[j], C = p[l], c = cr(A, B, C);
      if (Math.abs(c) < 1e-10) { idx.splice(k, 1); cut = true; break; }
      if (c < 0) continue;
      if (idx.some((m) => m !== i && m !== j && m !== l && cr(A, B, p[m]) >= -1e-12 && cr(B, C, p[m]) >= -1e-12 && cr(C, A, p[m]) >= -1e-12)) continue;
      tri.push([i, j, l]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tri.push(idx);
  return tri;
}
// 선분 a→b 중 다른 덩어리의 같은 방향 변이 덮는 구간을 뺀다
function uncovered(a, b, others) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) return [];
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], iv = [];
  for (const f of others) for (let i = 0; i < f.length; i++) {
    const c = f[i], e = f[(i + 1) % f.length];
    const off = (q) => Math.abs((q[0] - a[0]) * d[1] - (q[1] - a[1]) * d[0]);
    if (off(c) > 1e-4 || off(e) > 1e-4) continue;
    const tc = (c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1], te = (e[0] - a[0]) * d[0] + (e[1] - a[1]) * d[1];
    if (te <= tc) continue; // 같은 방향만
    iv.push([Math.max(0, tc), Math.min(L, te)]);
  }
  iv.sort((x, y) => x[0] - y[0]);
  const out = []; let t = 0;
  for (const [s, e] of iv) { if (s > t + 1e-4) out.push([t, s]); t = Math.max(t, e); }
  if (t < L - 1e-4) out.push([t, L]);
  return out.map(([s, e]) => [[a[0] + d[0] * s, a[1] + d[1] * s], [a[0] + d[0] * e, a[1] + d[1] * e]]);
}
export function meshOf(pieces) {
  const P = [], I = [], Ls = [];
  const v = (x, y, z) => { P.push(+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)); return P.length / 3 - 1; };
  const seg = (p, q) => Ls.push(...p.map((t) => +t.toFixed(3)), ...q.map((t) => +t.toFixed(3)));
  for (const s of pieces) {
    const f = ccw(s.foot), n = f.length, top = (q) => topAt(s, q);
    for (const [a, b, c] of earcut(f)) I.push(...[f[a], f[b], f[c]].map((q) => v(q[0], q[1], top(q))));
    if (s.z0 > 0) for (const [a, b, c] of earcut(f)) I.push(...[f[a], f[c], f[b]].map((q) => v(q[0], q[1], s.z0)));
    for (let i = 0; i < n; i++) { const a = f[i], b = f[(i + 1) % n]; if (top(a) - s.z0 < 1e-6 && top(b) - s.z0 < 1e-6) continue; const i0 = v(a[0], a[1], s.z0), i1 = v(b[0], b[1], s.z0), i2 = v(b[0], b[1], top(b)), i3 = v(a[0], a[1], top(a)); I.push(i0, i1, i2, i0, i2, i3); }
    // 선
    const above = pieces.filter((o) => o !== s && !o.plane && Math.abs(o.z0 - s.z1) < 1e-6 && o.tag === s.tag).map((o) => ccw(o.foot));
    const roofAbove = pieces.filter((o) => o !== s && o.plane && Math.abs(o.z0 - s.z1) < 1e-6).map((o) => ccw(o.foot));
    const below = pieces.filter((o) => o !== s && !o.plane && Math.abs(o.z1 - s.z0) < 1e-6 && o.tag === s.tag).map((o) => ccw(o.foot));
    for (let i = 0; i < n; i++) {
      const a = f[i], b = f[(i + 1) % n];
      if (s.plane) seg([a[0], a[1], top(a)], [b[0], b[1], top(b)]);
      else for (const [p, q] of uncovered(a, b, [...above, ...roofAbove])) seg([p[0], p[1], s.z1], [q[0], q[1], s.z1]);
      if (s.z0 === 0) seg([a[0], a[1], 0], [b[0], b[1], 0]);
      else if (!s.plane) for (const [p, q] of uncovered(a, b, below)) seg([p[0], p[1], s.z0], [q[0], q[1], s.z0]);
      // 세로선: 꺾이는 꼭짓점
      const pa = f[(i - 1 + n) % n], t1 = Math.atan2(a[1] - pa[1], a[0] - pa[0]), t2 = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let dt = Math.abs(t2 - t1); if (dt > Math.PI) dt = 2 * Math.PI - dt;
      if (!s.noV && dt > 0.3 && top(a) - s.z0 > 1e-6) seg([a[0], a[1], s.z0], [a[0], a[1], top(a)]);
    }
  }
  return { p: P, i: I, l: Ls };
}

// ---------- 땅 넷 ----------
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const LOTS = [
  { id: 'A', name: '회의의 300㎡', note: '15 × 20 m, 남쪽 도로 6 m', site: R(0, 0, 15, 20), roads: [{ edge: 0, width: 6 }] },
  { id: 'B', name: '좁은 땅', note: '6.5 × 16 m(104㎡), 남쪽 도로 6 m', site: R(0, 0, 6.5, 16), roads: [{ edge: 0, width: 6 }] },
  { id: 'C', name: '모퉁이 땅', note: '15 × 15 m, 남쪽 도로 8 m, 동쪽 도로 6 m', site: R(0, 0, 15, 15), roads: [{ edge: 0, width: 8 }, { edge: 1, width: 6 }] },
  { id: 'D', name: '반듯하지 않은 땅', note: '네 변이 모두 비스듬한 사각형(약 260㎡), 남쪽 도로 6 m', site: [[0, 0], [16.5, -1.6], [14.6, 16.2], [0.8, 14.2]], roads: [{ edge: 0, width: 6 }] },
];
