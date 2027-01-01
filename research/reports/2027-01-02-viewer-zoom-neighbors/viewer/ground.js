// #198: 땅 겹 캔버스를 매 프레임 새로 만들지 않고 돌려 쓴다. 뒤 이웃을 땅 겹 안에(흐림 뒤, 화면 끝 띠 앞) 그려 겹 하나와 화면 끝 띠 한 번을 줄였다.
// #185: 땅 끝에 '넓게 흐림(wide)'을 더해 기본으로 하고, 두께 판(slab)은 단추로 남겼다. 나머지 셋(둥근 판, 흐려짐, 반듯한 판)은 #180 그대로 코드에 있으나 단추에서 뺐다.
// #180 땅과 배경. 땅 끝 넷 × 배경 셋. 기본값은 보고서의 추천(두께 판 + 번짐)이다.
// 땅은 건물 중심(CX, CY)의 판 하나다. 잔디·포장·화단·길은 모두 이 판 안으로 잘려 그려지고, 판의 끝은 화면 안에 있다.
// 화면은 판과 나무 수관이 그리는 원(돌려도 크기가 같다)을 잡는다. 그래서 여덟 방향 어디서도 땅이 화면 끝에서 잘리지 않는다.
const EDGES = [['wide', '넓게 흐림'], ['slab', '두께 판']], BGS = [['radial', '번짐'], ['flat', '한 색'], ['grain', '종이']];
// R 판의 반지름(m). 나무 줄기는 모두 R - 2 안, 화초는 R - 0.9 안. SQ 반듯한 판의 반 폭 [동서, 남북](m): 같은 것을 다 담으려면 이만큼 커야 한다.
// TH 두께 판의 두께(m). FADE 흐려짐이 시작하는 곳과 끝나는 곳(반지름의 몫)
const GROUND = { R: 20, SQ: [21, 15.5], TH: 1.0, FADE: [0.8, 1] };
const ROAD = [-200, 200, -13.8, -9.6], WALK = [-200, 200, -9.6, -8]; // #185: 동서로 늘렸다(#180 은 -40 ~ 64) // 남쪽 길(차도 4.2 m)과 보도. 판의 끝에서 잘린다
const groundReach = (edge) => (edge === 'wide' ? rangeOf().frame : edge === 'square' ? Math.hypot(...GROUND.SQ) : GROUND.R); // 화면이 잡아야 할 땅의 반지름
// 땅 모양(평면, m). inset 만큼 안으로 줄인다
function groundShape(edge, inset = 0) { const o = new Path2D(); if (edge === 'wide') { o.arc(CX, CY, rangeOf().fade[1] - inset, 0, Math.PI * 2); return o; } if (edge === 'square') { const [a, b] = GROUND.SQ; o.rect(CX - a + inset, CY - b + inset, 2 * (a - inset), 2 * (b - inset)); } else o.arc(CX, CY, GROUND.R - inset, 0, Math.PI * 2); return o; }
// 땅 평면(z = 0) → 화면(CSS px) 행렬
const groundMatrix = (cam, T) => new DOMMatrix([cam.r[0] * T.s, -cam.u[0] * T.s, cam.r[1] * T.s, -cam.u[1] * T.s, T.x, T.y]);
const toScreen = (path, M) => { const o = new Path2D(); o.addPath(path, M); return o; };

// 배경. 컬러는 연못의 땅색을 하늘 위쪽(차가운 색)으로 조금 옮기고 희게 한 색, 흑백은 흰 종이
function bgTones() { if (C.mono) return { flat: '#ffffff', mid: '#ffffff', edge: '#f0f0ee', grain: 0.05 }; const flat = blend(blend(C.ground, C.sky[1], 0.35), '#ffffff', 0.45); return { flat, mid: blend(flat, '#ffffff', 0.6), edge: blend(flat, blend(C.ground, C.sky[0], 0.3), 0.6), grain: 0.05 }; }
let GRAIN = null; const grainPattern = (c) => { if (!GRAIN) { const k = GL || (GL = document.createElement('canvas')); k.width = k.height = 160; const g = k.getContext('2d'), d = g.createImageData(160, 160), R = plantRng(9); for (let i = 0; i < d.data.length; i += 4) { const v = R(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v < 0.5 ? 40 : 250; d.data[i + 3] = Math.round(Math.abs(v - 0.5) * 2 * 120); } g.putImageData(d, 0, 0); g.lineCap = 'round'; for (let n = 0; n < 70; n++) { const x = R() * 160, y = R() * 160, a = R() * Math.PI, l = 3 + R() * 9; g.strokeStyle = `rgba(60,60,60,${0.06 + R() * 0.08})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } GRAIN = k; } return c.createPattern(GRAIN, 'repeat'); };
function drawBackground(c, W, H, bg) {
  const t = bgTones(); if (bg === 'radial') { const G = c.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.hypot(W, H) * 0.56); G.addColorStop(0, t.mid); G.addColorStop(0.45, blend(t.mid, t.flat, 0.5)); G.addColorStop(1, t.edge); c.fillStyle = G; } else c.fillStyle = t.flat; c.fillRect(0, 0, W, H);
  if (bg === 'grain') { c.save(); c.globalAlpha = t.grain * 2.2; c.globalCompositeOperation = C.mono ? 'source-over' : 'multiply'; c.fillStyle = grainPattern(c); c.fillRect(0, 0, W, H); c.restore(); }
}

// 두께 판의 옆면(단면): 보이는 반쪽 원기둥. 윗단 25 cm 는 잔디의 흙, 아래는 흙
function drawSlabSide(c, cam, P, s) {
  const { f } = cam, R = GROUND.R, t = GROUND.TH, a0 = Math.atan2(f[1], f[0]) + Math.PI / 2, n = 64, arc = (z, rev) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + Math.PI * (rev ? n - k : k) / n; o.push(P([CX + Math.cos(a) * R, CY + Math.sin(a) * R, z])); } return o; };
  const band = (z0, z1) => { const o = new Path2D(); [...arc(z0), ...arc(z1, true)].forEach((p, i) => (i ? o.lineTo(...p) : o.moveTo(...p))); o.closePath(); return o; }, all = band(0, -t), top = band(0, -0.25);
  if (C.mono) { c.fillStyle = '#ffffff'; c.fill(all); const b = all; c.save(); c.globalAlpha = 0.7; hatch(c, band(-0.25, -t), s, 0, 0, c.canvas.width, c.canvas.height, '#9a9b97'); c.restore(); }
  else { c.fillStyle = blend(C.trunk, C.ground, 0.45); c.fill(all); c.fillStyle = blend(C.soil, C.lawn, 0.35); c.fill(top); c.save(); c.globalCompositeOperation = 'multiply'; const L = arc(0), G = c.createLinearGradient(...L[0], ...L[n]); G.addColorStop(0, '#ffffff'); G.addColorStop(1, C.shade); c.fillStyle = G; c.fill(all); c.restore(); }
  c.strokeStyle = C.mono ? C.ink : blend(C.trunk, C.ink, 0.5); c.lineWidth = LW(5, s); c.lineJoin = 'round'; const o = new Path2D(), B = arc(-t), A = arc(0); o.moveTo(...A[0]); B.forEach((p) => o.lineTo(...p)); o.lineTo(...A[n]); c.stroke(o);
}

// 땅 그리기: 바탕 → (두께 판의 옆면) → 땅 겹(잔디·포장·길·화단·그림자를 판 안에서 그린 것). 흐려짐은 땅 겹을 반지름 방향으로 투명하게 지운다
let GL = null; // 땅 겹(돌려 쓴다)
function drawGround(c, cam, T, P, s, W, H, pl, fast, quad, back = []) {
  const edge = S.edge, M = groundMatrix(cam, T), shape = toScreen(groundShape(edge), M), dpr = DPR;
  drawBackground(c, W, H, S.bg); if (edge === 'slab') drawSlabSide(c, cam, P, s);
  const k = GL || (GL = document.createElement('canvas')); k.width = c.canvas.width; k.height = c.canvas.height; const g = k.getContext('2d'); g.scale(dpr, dpr);
  g.save(); g.clip(shape); g.fillStyle = C.mono ? '#ffffff' : C.ground; g.fill(shape); const inner = toScreen(groundShape(edge, 0.45), M);
  if (!C.mono) {
    for (const q of LAWN) { g.fillStyle = C.lawn; g.fill(quad(q)); } g.fillStyle = C.pave; g.fill(quad(PAVE)); g.fillStyle = blend(C.pave, C.ground, 0.5); g.fill(quad(WALK)); g.fillStyle = blend(C.ground, C.shade, 0.55); g.fill(quad(ROAD));
    g.save(); g.setLineDash([2.2 * s, 2.2 * s]); g.strokeStyle = blend(C.pave, '#ffffff', 0.4); g.lineWidth = Math.max(0.8, 0.14 * s); const m = new Path2D(); m.moveTo(...P([ROAD[0], (ROAD[2] + ROAD[3]) / 2, 0])); m.lineTo(...P([ROAD[1], (ROAD[2] + ROAD[3]) / 2, 0])); g.stroke(m); g.restore();
    g.save(); g.clip(inner); for (const q of BEDS) { g.fillStyle = C.soil; g.fill(quad(q)); } g.restore();
    if (edge === 'wide') drawStreets(g, P, s, quad);
  } else {
    if (edge === 'wide') drawStreets(g, P, s, quad);
    g.strokeStyle = '#b9bab6'; g.lineWidth = LW(5, s); g.stroke(quad(PAVE)); g.stroke(quad(ROAD));
    g.save(); g.setLineDash([2.2 * s, 2.2 * s]); const m = new Path2D(); m.moveTo(...P([ROAD[0], (ROAD[2] + ROAD[3]) / 2, 0])); m.lineTo(...P([ROAD[1], (ROAD[2] + ROAD[3]) / 2, 0])); g.stroke(m); g.restore();
    g.save(); g.clip(inner); for (const q of S.many ? BEDS : [BEDS[0], BEDS[BEDS.length - 1]]) g.stroke(quad(q)); g.restore();
  }
  if (S.shade) { const sh = shadowOn(2, 0, 1, pl, P, s, [0, 0, W, H], fast); if (sh) dim(g, sh, s, 0, 0, W, H); }
  if (edge === 'wide') hoodShadow(g, P, s, W, H);
  g.restore();
  // #185 넓게 흐림: 땅 겹을 반지름 방향으로 흐리고(시작 ~ 끝), 화면 네 변의 띠에서 한 번 더 녹인다(화면 밖으로 나간 땅이 끝에서 끊기지 않게)
  if (edge === 'wide') { g.save(); g.globalCompositeOperation = 'destination-in'; g.transform(M.a, M.b, M.c, M.d, M.e, M.f); const [f0, f1] = rangeOf().fade, G = g.createRadialGradient(CX, CY, f0, CX, CY, f1); FADE_STOPS.forEach(([t, a]) => G.addColorStop(t, `rgba(0,0,0,${a})`)); g.fillStyle = G; g.fillRect(CX - f1 - 1, CY - f1 - 1, 2 * f1 + 2, 2 * f1 + 2); g.restore(); for (const n of back) drawHood(g, n, cam, P, s, 'solid'); featherEdges(g, W, H); } // #198: 뒤 이웃은 제 흐림(fadeAt)을 알파로 갖고 땅 위에 그린다
  if (edge === 'fade') { g.save(); g.globalCompositeOperation = 'destination-in'; g.transform(M.a, M.b, M.c, M.d, M.e, M.f); const [f0, f1] = GROUND.FADE, R = GROUND.R, G = g.createRadialGradient(CX, CY, R * f0, CX, CY, R * f1); [[0, 1], [0.3, 0.82], [0.62, 0.4], [0.85, 0.12], [1, 0]].forEach(([t, a]) => G.addColorStop(t, `rgba(0,0,0,${a})`)); g.fillStyle = G; g.fillRect(CX - R - 1, CY - R - 1, 2 * R + 2, 2 * R + 2); g.restore(); }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(k, 0, 0); c.restore();
  if (edge !== 'fade' && edge !== 'wide') { c.strokeStyle = C.mono ? blend(C.ink, '#ffffff', 0.25) : blend(C.lawn, C.ink, 0.4); c.lineWidth = LW(5, s); c.stroke(shape); } // 땅 선: 선 위계의 가장 가는 단(5)
}
window.setGround = (edge, bg) => { if (edge) S.edge = edge; if (bg) S.bg = bg; };
