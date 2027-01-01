// #198: 흐림 범위 단추(좁게·중간·넓게)를 없애고 확대·축소(S.zoom 0 ~ 1)가 그 일을 한다. 화면이 잡는 원과 흐림의 시작·끝이 모두 zoom 의 연속 함수다.
//   이웃의 그림은 흰 덩어리 ↔ 색·창 둘이고, 그 사이를 S.mix(0 ~ 1)로 섞는다. 윤곽·층선 그림과 색·창의 층선은 뺐다(D-284).
//   겹을 줄였다: 뒤 이웃은 땅 겹에 함께 그리고(화면 끝 띠 한 번), 앞 이웃은 화면 끝 띠에 걸릴 때만 따로 겹을 쓴다. 화면 밖 이웃은 건너뛴다.
// #185 동네: 땅을 넓게 깔고 가장자리를 흐린다. 이웃 건물을 함께 그린다.
// 동네는 가정한 국내 저층 주거지다(실제 주소 아님). 좌표는 model.js 와 같은 축(m, x 동쪽, y 북쪽), 집 대지는 x -14.5 ~ 37.8, y -8 ~ 25.
// 남쪽은 보도 딸린 8 m 길(차도 4.2 m), 서·북·동은 4 m 골목이다. 이웃 열여덟 채, 2 ~ 5층, 꼴은 상자 / 북쪽 계단 후퇴 / ㄱ자.

// 흐림의 범위 셋. fade [시작, 끝] 반지름(m, 건물 중심에서). frame 화면 가로가 잡는 원의 반지름(m).
// 흐림이 시작하는 곳보다 조금 안쪽을 화면 폭에 맞추고, 화면 밖으로 나가는 땅은 화면 끝 띠(FEATHER)에서 배경으로 녹인다.
const RANGES = [{ id: 'near', name: '좁게', fade: [24, 38], frame: 22 }, { id: 'mid', name: '중간', fade: [28, 50], frame: 25 }, { id: 'far', name: '넓게', fade: [34, 68], frame: 29 }]; // #185 의 셋(견주기용으로만 남김)
// #198 확대·축소: zoom 0 = 집이 화면을 채움(화면 원 14.5 m, 집 모서리까지 14.2 m), 1 = 동네 전체(48 m, 이웃 열여덟 채가 모두 흐림 안쪽). 사이는 로그로 잇는다(손가락을 벌린 비만큼 같은 비로 커진다)
const ZOOM = { r0: 14.5, r1: 48, home: Math.log(25 / 14.5) / Math.log(48 / 14.5) }; // home: 처음 시점의 zoom(화면 원 25 m = #185 중간)
const frameR = (z = S.zoom) => ZOOM.r0 * Math.pow(ZOOM.r1 / ZOOM.r0, Math.max(0, Math.min(1, z)));
// 흐림은 화면 원을 따라 밖으로 물러난다: 시작 = 화면 원의 1.12 배(정원 판 24 m 안으로는 들어오지 않는다), 폭 = 화면 원의 0.9 배(14 m 이상). 중간(25 m)에서 #185 중간과 같은 28 ~ 50.5 m
const fadeOf = (R) => { const a = Math.max(24, 1.12 * R); return [a, a + Math.max(14, 0.9 * R)]; };
const rangeOf = () => { if (S.rng && S.rng !== 'zoom') { const r = RANGES.find((q) => q.id === S.rng); if (r) return r; } const R = frameR(); return { id: 'zoom', frame: R, fade: fadeOf(R) }; };
const FEATHER = 0.075; // 화면 끝 띠의 폭: 화면 짧은 변의 몫(휴대폰 412 px 에서 31 px)
const HOODS = [['mass', '흰 덩어리'], ['tint', '색·창']]; // #198: 윤곽·층선(line)은 뺐다. 'none' 은 setHood 로만(견주기용)
const OCCS = [['solid', '그대로'], ['ghost', '옅게'], ['foot', '바닥만']];
const FLOOR_H = 3.0, PARA = 0.6;
// [x0, x1, y0, y1, 층, 꼴, 색 번호]
const HOOD = [
  [40, 50.5, 1, 16, 4, 'step', 0],                                           // 같은 블록 동쪽
  [-44, -33, -29, -17, 3, 'box', 1], [-31, -18, -28, -16.5, 5, 'box', 2], [-15, -4, -27, -17, 2, 'L', 3], [0, 13, -29, -16.5, 4, 'step', 0], [16, 26, -28, -17, 3, 'box', 1], [29, 41, -29, -16.5, 5, 'box', 3], [44, 54, -27, -17, 2, 'L', 2], // 남쪽 길 건너
  [-30, -19, 30.5, 44, 3, 'step', 2], [-15, -4, 30.5, 45, 4, 'step', 1], [-1, 10, 30.5, 42, 2, 'L', 0], [13, 25, 30.5, 45, 4, 'step', 3], [28, 37, 30.5, 43, 3, 'box', 2], [41, 52, 30.5, 46, 5, 'step', 1], // 북쪽 골목 건너
  [-34, -21, -6, 6, 4, 'box', 0], [-33, -21, 9, 22, 3, 'L', 3],              // 서쪽 골목 건너
  [58, 70, -6, 7, 3, 'box', 2], [58, 69, 10, 23, 4, 'step', 0],               // 동쪽 골목 건너
];
// 길: [x0, x1, y0, y1, 종류(0 차도, 1 보도)]. 흐림 원 밖은 잘린다
const ROADS = [ // 남쪽 차도와 북쪽 보도는 ground.js 의 ROAD, WALK
  [-200, 200, -15.4, -13.8, 1], [-18.5, -14.5, -8, 200, 0], [-200, 200, 25, 29, 0], [52, 56, -8, 200, 0], [-18.5, -14.5, -200, -15.4, 0], [52, 56, -200, -15.4, 0]];
// 필지 선(대지 경계): [x0, x1, y0, y1]. 집 대지와 이웃 대지
const LOTS = [[-14.5, 37.8, -8, 25], [37.8, 52, -8, 25], ...[[-46, -31.5], [-31.5, -16.5], [-16.5, -1.5], [-1.5, 14.5], [14.5, 27.5], [27.5, 42.5], [42.5, 56]].map(([a, b]) => [a, b, -31, -15.4]), ...[[-32, -17], [-17, -2], [-2, 11.5], [11.5, 26.5], [26.5, 39], [39, 52]].map(([a, b]) => [a, b, 29, 47]), [-36, -18.5, -8, 7.5], [-36, -18.5, 7.5, 25], [56, 72, -8, 8.5], [56, 72, 8.5, 25]];

const boxesOf = (b) => { const [x0, x1, y0, y1, n, kind] = b, h = n * FLOOR_H + PARA, lo = (n - 1) * FLOOR_H + PARA;
  if (kind === 'step') return [[x0, x1, y0, y1, 0, lo], [x0, x1, y0, y1 - Math.min(3, (y1 - y0) * 0.3), lo, h]]; // 북쪽 끝 층을 3 m 물린다(정북 일조 사선을 흉내, 추정)
  if (kind === 'L') { const ym = y0 + (y1 - y0) * 0.55, xm = x0 + (x1 - x0) * 0.5; return [[x0, x1, y0, ym, 0, h], [x0, xm, ym, y1, 0, h]]; }
  return [[x0, x1, y0, y1, 0, h]]; };
const HOODB = HOOD.map((b, i) => ({ i, b, boxes: boxesOf(b), c: [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2], near: Math.hypot(Math.max(b[0] - CX, 0, CX - b[1]), Math.max(b[2] - CY, 0, CY - b[3])) }));
// 흐림 곡선: 시작에서 1, 끝에서 0(#180 의 흐려짐과 같은 다섯 점)
const FADE_STOPS = [[0, 1], [0.3, 0.82], [0.62, 0.4], [0.85, 0.12], [1, 0]];
const fadeAt = (d) => { const [a, b] = rangeOf().fade, t = Math.max(0, Math.min(1, (d - a) / (b - a))); for (let k = 1; k < FADE_STOPS.length; k++) { const [t1, v1] = FADE_STOPS[k], [t0, v0] = FADE_STOPS[k - 1]; if (t <= t1) return v0 + (v1 - v0) * (t - t0) / (t1 - t0); } return 0; };

// 화면 끝 띠: 층(layer) 캔버스의 알파를 화면 네 변에서 0 으로 녹인다
function featherEdges(g, W, H) { if (S.near) return; // '화단 가까이'는 잘라 본 그림이라 화면 끝에서 녹이지 않는다
  const F = Math.max(12, Math.min(W, H) * FEATHER); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const k = g.canvas.width / W; g.scale(k, k); g.globalCompositeOperation = 'destination-in';
  for (const [x0, y0, x1, y1] of [[0, 0, F, 0], [W, 0, W - F, 0], [0, 0, 0, F], [0, H, 0, H - F]]) { const G = g.createLinearGradient(x0, y0, x1, y1); G.addColorStop(0, 'rgba(0,0,0,0)'); G.addColorStop(0.55, 'rgba(0,0,0,0.6)'); G.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = G; g.fillRect(0, 0, W, H); } g.restore(); }
// 겹 캔버스는 둘을 돌려 쓴다(매 프레임 새로 만들지 않는다)
const LAYERS = []; let layerI = 0; const newLayer = (c) => { const i = layerI++ % 2, k = LAYERS[i] || (LAYERS[i] = document.createElement('canvas')); k.width = c.canvas.width; k.height = c.canvas.height; const g = k.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); return g; };
const putLayer = (c, g) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(g.canvas, 0, 0); c.restore(); };

// 길과 필지(땅 겹 안에서, 흐림 원 안으로 잘린 뒤)
function drawStreets(g, P, s, quad) {
  if (!C.mono) { for (const r of ROADS) { g.fillStyle = r[4] ? blend(C.pave, C.ground, 0.5) : blend(C.ground, C.shade, 0.55); g.fill(quad(r)); } }
  else { g.strokeStyle = '#b9bab6'; g.lineWidth = LW(5, s); for (const r of ROADS) if (!r[4]) g.stroke(quad(r)); }
  g.save(); g.strokeStyle = C.mono ? '#d3d4d0' : blend(C.ground, C.ink, 0.16); g.lineWidth = LW(5, s) * 0.8; g.setLineDash([1.2 * s, 0.8 * s]); for (const l of LOTS) g.stroke(quad(l)); g.restore();
}
// 이웃의 그림자: 상자 여덟 꼭짓점을 해 방향으로 땅에 던진 볼록 껍질의 합(한 번에 칠해 겹쳐도 진해지지 않는다)
function hoodShadow(g, P, s, W, H) { if (S.hood === 'none' || !S.shade) return; const o = new Path2D();
  for (const n of HOODB) { if (fadeAt(n.near) <= 0.01) continue; for (const [x0, x1, y0, y1, , z1] of n.boxes) { const q = []; for (const x of [x0, x1]) for (const y of [y0, y1]) { q.push(P([x, y, 0])); q.push(P([x - SUN[0] * z1 / SUN[2], y - SUN[1] * z1 / SUN[2], 0])); } hull(q).forEach((p, i) => (i ? o.lineTo(...p) : o.moveTo(...p))); o.closePath(); } }
  g.save(); if (C.mono) { g.fillStyle = '#f1f1ef'; g.fill(o, 'nonzero'); } else { g.globalCompositeOperation = 'multiply'; g.fillStyle = blend('#ffffff', C.shade, 0.7); g.fill(o, 'nonzero'); } g.restore(); }

// 이웃 하나가 집을 가리나: 집보다 앞(사이에 수직 평면이 있고 카메라가 이웃 쪽)이고 화면 위의 볼록 껍질이 집과 겹친다
const convexHit = (A, B) => { for (const Q of [A, B]) for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length], nx = q[1] - p[1], ny = p[0] - q[0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const v of A) { const d = v[0] * nx + v[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const v of B) { const d = v[0] * nx + v[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; } return true; };
const hoodFront = (b, f) => (f[1] > 0 && b[3] < Y0) || (f[1] < 0 && b[2] > Y1) || (f[0] > 0 && b[1] < X0) || (f[0] < 0 && b[0] > X1);
const hullOf = (n, P) => hull(n.boxes.flatMap(([x0, x1, y0, y1, z0, z1]) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [P([x, y, z0]), P([x, y, z1])]))));
// #198: 화면 밖(껍질의 상자가 캔버스와 안 겹침) 이웃은 건너뛰고, 화면 끝 띠에 걸리는지(edge)를 적어 둔다
function hoodSort(cam, P, W, H) { const { f } = cam, house = hull(EN.x.flatMap((x) => EN.y.flatMap((y) => [0, EN.top].map((z) => P([x, y, z]))))), back = [], front = [], F = Math.max(12, Math.min(W, H) * FEATHER);
  for (const n of HOODB) { const a = fadeAt(n.near); if (a <= 0.01) continue; const h = hullOf(n, P), xs = h.map((p) => p[0]), ys = h.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (x1 < 0 || y1 < 0 || x0 > W || y0 > H) continue; const fr = hoodFront(n.b, f); n.alpha = a; n.edge = x0 < F || y0 < F || x1 > W - F || y1 > H - F; n.over = fr && convexHit(h, house); (fr ? front : back).push(n); }
  const dep = (n) => n.c[0] * f[0] + n.c[1] * f[1]; back.sort((a, b) => dep(b) - dep(a)); front.sort((a, b) => dep(b) - dep(a)); return { back, front }; }

const TINT = () => C.mono ? ['#f6f6f4', '#efefed', '#e8e8e5', '#f2f2ef'] : [blend(C.wall, C.roof, 0.5), blend(C.pave, C.accent, 0.25), blend(C.lawn, '#ffffff', 0.45), blend(C.ground, C.trunk, 0.18)];
window.__hoodLW = []; // 이웃이 그은 선(굵기 CSS px, 선 색, 알파). 선 위계를 재는 데 쓴다
const mixNow = () => (S.hood === 'none' ? 0 : Math.max(0, Math.min(1, S.mix))); // 0 흰 덩어리 ~ 1 색·창
// 이웃 한 채 그리기. mode: solid / ghost / foot. #198: 흰 덩어리와 색·창을 t(= S.mix)로 섞는다. 바탕색·그늘·모서리 색과 굵기는 t 로 잇고, 창은 진하기 t 로 나타난다.
// 창은 1.4 m 가 화면에서 4 px 일 때부터 7 px 사이에서 나타난다(확대·축소 중에 한꺼번에 튀어나오지 않게). 층선은 긋지 않는다(D-284)
function drawHood(g, n, cam, P, s, mode) {
  const { f } = cam, t = mixNow(), bg = bgTones().flat, a = n.alpha * (mode === 'ghost' ? 0.3 : 1), mass = C.mono ? '#ffffff' : blend(bg, '#ffffff', 0.72), base = t <= 0 ? mass : blend(mass, blend(TINT()[n.b[6] % 4], bg, 0.3), t);
  const ink = C.mono ? blend(C.ink, '#ffffff', 0.78 - 0.36 * t) : blend(base, C.ink, 0.16 + 0.26 * t), lw = LW(5, s) * 0.8 * (1 - t) + LW(4, s) * t, lw2 = LW(5, s) * 0.8;
  const stroke = (o, w, col, al = a) => { g.save(); g.globalAlpha = al; g.lineWidth = w; g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.stroke(o); g.restore(); window.__hoodLW.push([w, col, al]); };
  const poly = (q) => { const o = new Path2D(); q.forEach((p, i) => (i ? o.lineTo(...P(p)) : o.moveTo(...P(p)))); o.closePath(); return o; };
  if (mode === 'foot') { const o = new Path2D(); for (const [x0, x1, y0, y1, z0] of n.boxes) if (z0 === 0) o.addPath(poly([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]])); g.save(); g.globalAlpha = a * 0.5; g.fillStyle = base; g.fill(o); g.restore(); g.save(); g.setLineDash([0.8 * s, 0.5 * s]); stroke(o, lw, ink); g.restore(); return; }
  const shadeK = 0.5 - 0.1 * t, dark = C.mono ? '#d4d5d0' : times(base, C.shade), tone = (nrm) => { const l = Math.max(0, dot(nrm, SUN)); return blend(base, dark, (1 - l) * shadeK); };
  const winA = t * Math.max(0, Math.min(1, (1.4 * s - 4) / 3)), winFill = C.mono ? '#ffffff' : blend(C.glass, base, 0.55), winInk = blend(ink, base, 0.3);
  const order = n.boxes.slice().sort((p, q) => (p[4] - q[4]) || (((q[0] + q[1]) * f[0] + (q[2] + q[3]) * f[1]) - ((p[0] + p[1]) * f[0] + (p[2] + p[3]) * f[1])));
  g.save(); g.globalAlpha = a;
  for (const [x0, x1, y0, y1, z0, z1] of order) {
    const faces = [];
    const ys = f[1] > 0 ? y0 : y1, xs = f[0] > 0 ? x0 : x1;
    if (Math.abs(f[1]) > 0.01) faces.push({ q: [[x0, ys, z0], [x1, ys, z0], [x1, ys, z1], [x0, ys, z1]], n: [0, f[1] > 0 ? -1 : 1, 0], ax: 1, v: ys, a0: x0, a1: x1 });
    if (Math.abs(f[0]) > 0.01) faces.push({ q: [[xs, y0, z0], [xs, y1, z0], [xs, y1, z1], [xs, y0, z1]], n: [f[0] > 0 ? -1 : 1, 0, 0], ax: 0, v: xs, a0: y0, a1: y1 });
    faces.push({ q: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1] });
    for (const F of faces) { const o = poly(F.q); g.fillStyle = tone(F.n); g.fill(o);
      if (F.ax !== undefined && winA > 0.01) { const at = (u, z) => P(F.ax === 1 ? [u, F.v, z] : [F.v, u, z]), Wn = new Path2D(), span = F.a1 - F.a0, k = Math.max(1, Math.floor((span - 1) / 3.4)), gap = span / k; for (let z = Math.floor(z0 / FLOOR_H) * FLOOR_H; z < z1 - PARA - 1; z += FLOOR_H) for (let j = 0; j < k; j++) { const u = F.a0 + gap * (j + 0.5); const q = [[u - 0.7, z + 0.9], [u + 0.7, z + 0.9], [u + 0.7, z + 2.2], [u - 0.7, z + 2.2]].map(([m, h]) => at(m, h)); q.forEach((p, i) => (i ? Wn.lineTo(...p) : Wn.moveTo(...p))); Wn.closePath(); }
        g.save(); g.globalAlpha = a * winA; g.fillStyle = winFill; g.fill(Wn); g.restore(); stroke(Wn, lw2, winInk, a * winA); }
      stroke(o, lw, ink); }
  }
  g.restore();
}
window.setHood = (o = {}) => { for (const k of ['rng', 'hood', 'occ', 'edge']) if (o[k]) S[k] = o[k]; if (o.hood === 'mass' || o.hood === 'tint') S.mix = o.mix ?? (o.hood === 'tint' ? 1 : 0); if (o.mix !== undefined) S.mix = o.mix; if (o.zoom !== undefined) S.zoom = o.zoom; };
