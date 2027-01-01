const $ = (s) => document.querySelector(s), VIEW = { elev: [0, 0], plan: [0, Math.PI / 2], axon: [-0.62, 0.52] };
const S = { mat: 0, lvl: 3, view: 'axon', near: 0, seed: 3, shade: 1, sun: 124, skin: 1, ink: 1, mono: 0, many: 0, edge: 'wide', bg: 'radial', rng: 'zoom', hood: 'mass', occ: 'ghost', zoom: ZOOM.home, mix: 0 }, setSun = () => { const a = S.sun * Math.PI / 180, l = Math.hypot(0.75, 1); SUN[0] = Math.sin(a) * 0.75 / l; SUN[1] = Math.cos(a) * 0.75 / l; SUN[2] = 1 / l; };
{ const q = location.hash.slice(1).split('-'); if (q.length > 3) { S.mat = Math.max(0, MATERIALS.findIndex((p) => p.id === q[0])); S.lvl = +q[1] || 0; S.view = q[2]; S.near = +q[3]; if (q[4]) S.shade = +q[4]; if (q[5]) S.sun = +q[5]; if (q[6]) S.skin = +q[6]; if (q[7]) S.seed = +q[7]; if (q[8]) S.mono = +q[8]; if (q[9]) S.many = +q[9]; if (q[10]) S.edge = q[10]; if (q[11]) S.bg = q[11]; if (q[12]) S.rng = q[12]; if (q[13]) S.hood = q[13]; if (q[14]) S.occ = q[14]; if (q[15]) S.zoom = +q[15]; } } S.mix = S.hood === 'tint' ? 1 : 0; setSun(); [S.yaw, S.pitch] = VIEW[S.view];
// #161: 흑백과 컬러는 같은 건물, 같은 시점, 같은 그림자 모양, 같은 줄눈 규칙을 쓰고 칠과 그늘 표현만 다르다
let C, DPR = 2; const repaint = () => { C = (S.mono ? paintMono : paint)(MATERIALS[S.mat], LEVELS[S.lvl]); setThick(C.mat.th, C.mat.rec); }; repaint(); const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (v) => '#' + v.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => x + (q[i] - x) * t)); }, times = (a, b, k = 1) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => x * (1 - k + k * q[i] / 255))); };
const keepT = new Map(), tree = (i, seed, k) => { const key = [i, seed, k].join(); if (!keepT.has(key)) { if (keepT.size > 40) keepT.clear(); keepT.set(key, makeTree(SPECIES[i], seed, k)); } return keepT.get(key); }, keepP = new Map(), plant = (i, seed) => { const key = i + ',' + seed; if (!keepP.has(key)) { if (keepP.size > 80) keepP.clear(); keepP.set(key, makePlant(PLANTS[i], seed)); } return keepP.get(key); };

// 심는 자리. 나무 [수종, x, y, 크기, 잎 색(-1 주인공)]
// #173 구도 규칙: 모든 것을 건물 중심의 '장면 원(반지름 SCENE_R)' 안에 둔다(나무는 수관 끝까지). 화면은 이 원을 잡으므로 어느 방향으로 돌려도 잘리지 않는다.
// 나무는 건물 모서리의 대각선 바깥과 처음 시점의 뒤쪽에 둔다. 처음 시점(남서에서 봄)의 앞 두 면(남·서) 앞에는 두지 않는다.
// 적게 = 세 그루(#148 의 두 그루 + 북서 하나), 많게 = 일곱 그루. #161 의 열 그루 자리는 TREES161 로 남긴다
// #180: 장면 원을 땅 판(GROUND.R 20 m)으로 바꾸고, 수관 끝이 20 m 를 넘던 나무 넷을 0.8 ~ 1.2 m 안으로 옮겼다(크기는 그대로). #173 자리는 주석의 값
const SCENE_R = GROUND.R, TREES_FEW = [[1, 27.8, 3.5, 1.25, -1], [0, 6, 19.1, 1, 0], [5, -2.8, 14.2, 1, 2]]; // #173: [1, 28.8, 3], [5, -3.5, 15]
const TREES_MANY = [...TREES_FEW, [4, 26.6, 14.4, 1, 3], [2, 18, 19, 1, 1], [3, -4.5, 4, 0.95, 2], [3, 28.6, 9.4, 0.95, 0]]; // #173: [4, 27.5, 15], [3, 29.5, 10]
const TREES161 = [[1, -5.6, -2.6, 1.05, -1], [0, -8, 6.5, 1, 0], [3, -3.6, 13.8, 1, 2], [4, 3, 18.5, 1.05, 3], [0, 13, 20, 1.1, 1], [5, 21.5, 17.5, 1.1, 2], [2, 30.5, 9.5, 1, 3], [3, 29, 2.2, 0.95, 1], [5, 33.5, 15, 1, 0], [1, 29.2, -4.4, 0.9, 2]];
let TREES = TREES_FEW; const MARGIN = 8; // #180: 화면 양옆 여백(CSS px). #173 은 12
const BEDS = [[-9.6, -1.6, -5.2, 1.6], ...[4, 8, 12, 16, 20].map((x) => [x - 0.92, x + 0.92, -1.75, -0.72]), [25.4, 33, -6, -1.2]], LAWN = [[-12.5, -1.6, 1.6, 23.5], [-1.6, 37, 14.2, 23.5], [26, 37, -1.2, 14.2]], PAVE = [-1.6, 25.4, -8, 14.2];
const PLANTING = (() => { const out = [], R = plantRng(77); let pier0 = true; const add = (i, x, y) => out.push([i, x, y, pier0]); const pier = [[[0, 0, 0.15], [4, -0.55, 0], [4, -0.3, -0.28], [6, 0.5, -0.2], [2, 0.62, 0.2], [4, 0.1, -0.35]], [[1, -0.3, 0.1], [2, 0.3, 0.2], [2, 0.62, 0.05], [5, 0.2, -0.28], [5, 0.55, -0.3], [4, -0.65, -0.25]], [[7, -0.5, 0.15], [7, -0.15, 0.2], [3, 0.3, 0.2], [3, 0.55, 0.05], [8, 0.2, -0.2], [6, -0.5, -0.25]]];
  [4, 8, 12, 16, 20].forEach((x, k) => pier[[0, 1, 2, 1, 0][k]].forEach(([i, a, b]) => add(i, x + (k > 2 ? -a : a), -1.24 + b))); pier0 = false; // 남쪽 기둥 사이 화분(나무 적게에서는 뺀다: 가게 창 아래를 가린다)
  const drift = (i, x, y, n, r) => { for (let j = 0; j < n; j++) { const a = j * GOLD + x, q = r * Math.sqrt((j + 0.3) / n); add(i, x + Math.cos(a) * q * 1.3 + (R() - 0.5) * 0.2, y + Math.sin(a) * q + (R() - 0.5) * 0.2); } };
  drift(0, -8.4, 0.6, 3, 0.9); drift(0, -2.6, 0.4, 2, 0.5); drift(1, -8.6, -2.2, 4, 0.8); drift(2, -3, -1.4, 7, 0.75); drift(3, -5.2, 0.2, 7, 0.9); drift(4, -3.2, -3.6, 9, 0.9); drift(5, -7.2, -4, 7, 0.8); drift(6, -5, -4.5, 5, 0.7); drift(8, -7, -0.9, 4, 0.7); drift(7, -2.4, -2.7, 4, 0.45);
  drift(0, 31.6, -2.2, 3, 0.8); drift(4, 27, -4.9, 8, 0.8); drift(2, 27, -2.6, 6, 0.8); drift(5, 30.6, -5.2, 6, 0.7); drift(1, 32.2, -4.4, 2, 0.5); drift(8, 29, -2.5, 3, 0.7); drift(6, 26.2, -1.8, 2, 0.3);
  // #180: 판 끝(R - 0.9)을 넘는 화초는 반지름 방향으로 안으로 당긴다(모양과 수는 그대로)
  const lim = GROUND.R - 0.9; return out.map(([i, x, y, p]) => { const d = Math.hypot(x - CX, y - CY); return d > lim ? [i, CX + (x - CX) * lim / d, CY + (y - CY) * lim / d, p] : [i, x, y, p]; }); })();
const PC = [[2, 'plume'], [1, 'plume2'], [1, 0], [2, 1], [0, 2], [1, 3], [1, 'pale'], [3, 1], [0, 0]]; // 초화류마다 [잎 색, 꽃 색]
const flowerOf = (i) => { const k = PC[i][1]; return k === 'plume' ? C.plume : k === 'plume2' ? blend(C.plume, C.accent, 0.35) : k === 'pale' ? blend(C.flowers[1] || C.plume, C.plume, 0.55) : C.flowers[k % C.flowers.length]; };
let quick = false; function plantShadow(F, w, h, hit, k) { if (quick || (S.near === 0 && k < 3)) return; for (const [i, x, y, n] of placed()) { const t = plant(i, S.seed + n), at = (p) => hit([p[0] + x, p[1] + y, p[2]]), step = i === 8 ? 4 : 2; const c = hit([x, y, 0]), m = 3 * k; if (c[0] < -m || c[1] < -m || c[0] > w + m || c[1] > h + m) continue; for (let j = 0; j < t.ribs.length; j += step) { const b = t.ribs[j], q = b.c.length - 1; let p = at(b.c[0]); for (let a = Math.min(q, 3); ; a = Math.min(q, a + 3)) { const e = at(b.c[a]), r = Math.max(0.5, b.w[a] * k * 1.2); stampLimb(F, w, h, p[0], p[1], e[0] - p[0], e[1] - p[1], r, r, false); p = e; if (a === q) break; } }
    for (const g of blobs(t)) { const p = at(g); stampLimb(F, w, h, p[0], p[1], 0.01, 0, Math.max(0.6, g[3] * k * 0.7), 0.5, false); } } }
const blobs = (t) => { if (t.blob) return t.blob; const G = Array.from({ length: t.groups }, () => [0, 0, 0, 0, 0]); for (const b of t.bits) { const g = G[b[8]]; g[0] += b[0]; g[1] += b[1]; g[2] += b[2]; g[4]++; } for (const g of G) for (let k = 0; k < 3; k++) g[k] /= g[4] || 1; for (const b of t.bits) { const g = G[b[8]]; g[3] = Math.max(g[3], Math.hypot(b[0] - g[0], b[1] - g[1], b[2] - g[2]) * 0.8); } return (t.blob = G); };
let _pl; const placed = () => _pl || (_pl = PLANTING.map(([i, x, y, pier], k) => [i, x, y, k % 3 * 11, pier]).filter((p) => S.many || !p[4]));
// #173: 나무 적게 / 많게
const setTrees = (v) => { S.many = v === 'many' || v === 1 || v === true ? 1 : 0; TREES = S.many ? TREES_MANY : TREES_FEW; _pl = null; }; window.setTrees = setTrees; setTrees(S.many);

// 그림자: 색이 있는 그림에서는 그림자 색을 곱해 칠한다. 흑백에서는 해칭이다
function dim(c, path, s, X, Y, W, H, rule = 'evenodd', k = 1) { if (C.mono) return hatch(c, path, s, X, Y, W, H, '#6d6e6b', rule); c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = k === 1 ? C.shade : blend('#ffffff', C.shade, k); c.fill(path, rule); c.restore(); }
// #173 선 위계: 1 집 외곽(실루엣) > 2 면 모서리·창 구멍·지붕 고리 > 3 층선·창틀·인방 > 4 나무 외곽 > 5 속선(잎 겹, 화초)·해칭·땅 선.
// 모든 굵기는 기준 굵기 b 의 배수다. b 는 화면 1 m 의 화소 수(s)를 따라 커지되 1.5 ~ 2.6 CSS px 로 묶는다. 배수가 같으니 순서와 비가 배율에 상관없이 같다.
// 다만 가장 가는 줄도 장치 화소로 1 px 아래로 내려가지 않게, 단계마다 장치 화소 바닥(3, 2.2, 1.6, 1.3, 1)을 둔다. 바닥도 단계 순서대로 줄어 위계가 뒤집히지 않는다.
// #161 은 houseLine = clamp(s/26, 0.8, 1.5) 의 배수(층선 0.45, 창틀 0.4)와 해칭의 따로 된 clamp(s/50, 0.5, 0.8)를 써서, 휴대폰(s 약 8)에서 해칭(0.5)이 층선(0.36)보다 굵었다
const TIER = [0, 1, 0.7, 0.44, 0.36, 0.25], FLOOR = [0, 3, 2.2, 1.6, 1.3, 1], base = (s) => Math.max(1.5, Math.min(2.6, s / 6));
let LWs = 8; const LW = (k, s = LWs) => Math.max(TIER[k] * base(s), FLOOR[k] / DPR);
const houseLine = (s) => LW(2, s);
const air = (col, far) => blend(col, S.pitch < 0.03 ? C.sky[1] : C.ground, far * 0.42); // 멀수록 바탕색에 잠긴다
function drawTree(c, t, o, cam, T, tone, far, fast) {
  const Z = treeLines(t, cam, T.s, 1, fast, false), x = T.x + dot([...o, 0], cam.r) * T.s, y = T.y - dot([...o, 0], cam.u) * T.s, lw = LW(4, T.s) * (1 - 0.3 * far), lin = LW(5, T.s) * (1 - 0.3 * far), a = air(tone[0], far), b = air(tone[1], far), pine = t.sp.id === 'pine'; c.save(); if (cam.d < 0.03) { c.beginPath(); c.rect(-9999, 0, 29999, T.y + 0.5); c.clip(); } c.translate(x, y); c.lineJoin = 'round';
  c.fillStyle = Z.lay.length ? blend(a, b, 0.05) : blend(a, b, 0.5); c.fill(Z.out, 'evenodd'); const bark = air(t.sp.pale && !C.mono ? blend(C.trunk, '#ffffff', 0.6) : C.trunk, far); c.fillStyle = bark; if (Z.wood) { c.save(); if (fast) { c.beginPath(); c.rect(-999, -t.B * T.s * cam.c * 1.15, 1998, 9999); c.clip(); } c.fill(Z.wood, 'evenodd'); c.restore(); }
  c.save(); c.clip(Z.out, 'evenodd'); Z.lay.forEach((L, n) => { const k = n / (TLAY - 1); c.fillStyle = blend(a, b, pine ? 0.1 + 0.75 * k : 0.12 + 0.88 * k); c.fill(L, 'evenodd'); if (C.mono) { c.strokeStyle = blend(C.ink, '#ffffff', 0.7 + far * 0.2); c.lineWidth = lin; c.stroke(L); } }); c.restore();
  if (Z.shade) { c.save(); c.clip(Z.out, 'evenodd'); dim(c, Z.shade, T.s, ...Z.box, 'evenodd', 0.72); c.restore(); }
  const edge = C.mono ? blend(C.ink, '#ffffff', 0.16 + far * 0.6) : blend(times(a, C.shade), C.ink, 0.42 * (1 - far)); c.strokeStyle = edge; c.lineWidth = lw * (C.mono ? 1 : 0.85); c.stroke(Z.out);
  if (cam.d > 0.97) { const k = Math.max(3, 0.25 * T.s * t.k); c.lineWidth = lw; c.beginPath(); c.moveTo(-k, 0); c.lineTo(k, 0); c.moveTo(0, -k); c.lineTo(0, k); c.stroke(); } c.restore();
}

// 초화류: 앞뒤 겹마다 잎과 꽃을 따로 따서 칠한다
function sides(b, P, k) { const a = b.c.map(P), l = [], r = [], n = a.length - 1; for (let i = 0; i <= n; i++) { if (b.n) { const w = b.w[i], v = b.n[i], q = P([b.c[i][0] + v[0] * w, b.c[i][1] + v[1] * w, b.c[i][2] + v[2] * w]); l.push(q); r.push([2 * a[i][0] - q[0], 2 * a[i][1] - q[1]]); } else { const p = a[Math.max(0, i - 1)], q = a[Math.min(n, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, w = Math.max(0.35, b.w[i] * k); l.push([a[i][0] - dy / d * w, a[i][1] + dx / d * w]); r.push([a[i][0] + dy / d * w, a[i][1] - dx / d * w]); } } return { a, l, r }; }
function stampRib(F, w, h, e, m) { const n = e.a.length - 1; for (let i = 0; i < n; i++) { const p = e.a[i], q = e.a[i + 1], wa = Math.hypot(e.l[i][0] - p[0], e.l[i][1] - p[1]), wb = Math.hypot(e.l[i + 1][0] - q[0], e.l[i + 1][1] - q[1]); if (Math.max(wa, wb) < 1.6) stampLimb(F, w, h, p[0], p[1], q[0] - p[0], q[1] - p[1], Math.max(m, wa), Math.max(m * 0.8, wb), false); else stampHull(F, w, h, [e.l[i], e.r[i], e.l[i + 1], e.r[i + 1]]); } }
const keepL = new Map(); let keyL = '';
function plantLayers(t, cam, s, fast) {
  const key = [S.yaw, S.pitch, s, fast].join(); if (key !== keyL) { keepL.clear(); keyL = key; } if (keepL.has(t)) return keepL.get(t);
  const { r, u, f } = cam, cell = fast ? 1.3 : 0.6, z = s / cell, Q = (p) => [dot(p, r) * z, -dot(p, u) * z], N = fast ? 1 : s < 45 ? 2 : 4; let x0 = 0, x1 = 0, y0 = 0, y1 = 0; const see = (p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); };
  const RB = t.ribs.map((b) => { const e = sides(b, Q, z); e.l.forEach(see); e.r.forEach(see); return e; }), BT = t.bits.map((b) => { const p = Q(b), q = Q([b[0] + b[3] * b[6], b[1] + b[4] * b[6], b[2] + b[5] * b[6]]); see(p); see(q); return [p[0], p[1], q[0] - p[0], q[1] - p[1], b[7] * z]; }); x0 -= 4; y0 -= 4; const w = Math.ceil(x1 - x0 + 4), h = Math.ceil(y1 - y0 + 4);
  for (const e of RB) for (const k of ['a', 'l', 'r']) for (const p of e[k]) { p[0] -= x0; p[1] -= y0; } const gi = Array.from({ length: t.groups }, () => []); t.bits.forEach((b, i) => gi[b[8]].push(i)); const B = blobs(t), m = 0.5;
  const ord = [...t.ribs.map((b, i) => [dot(b.c[Math.round((b.c.length - 1) * 0.6)], f), 0, i]), ...B.map((g, i) => [dot(g, f), 1, i])].sort((a, b) => b[0] - a[0]), stampG = (F, i) => { for (let q = 0; q < gi[i].length; q += fast ? 4 : 1) { const b = BT[gi[i][q]]; stampLeaf(F, w, h, b[0] - x0, b[1] - y0, b[2], b[3], Math.max(fast ? 0.9 : 0.6, b[4])); } };
  const path = (F) => { const o = new Path2D(); for (const L of trace(F, w, h, 1.5)) { L.forEach((p, i) => (i ? o.lineTo((p[0] + x0) * cell, (p[1] + y0) * cell) : o.moveTo((p[0] + x0) * cell, (p[1] + y0) * cell))); o.closePath(); } return o; }, res = [];
  for (let n = 0; n < N; n++) { const part = ord.slice(Math.floor(n * ord.length / N), Math.floor((n + 1) * ord.length / N)), petal = (k, i) => (k ? !t.leafy.has(i) : t.ribs[i].kind === 'petal'), cone = t.sp.id === 'echinacea'; const leaf = path((F) => { for (const [, k, i] of part) if (!petal(k, i)) k ? stampG(F, i) : stampRib(F, w, h, RB[i], m); }), bloom = part.some(([, k, i]) => petal(k, i)) ? path((F) => { for (const [, k, i] of part) if (petal(k, i) && !(cone && k)) k ? stampG(F, i) : stampRib(F, w, h, RB[i], m); }) : null; res.push({ leaf, bloom, cone: cone ? path((F) => { for (const [, k, i] of part) if (k) stampG(F, i); }) : null }); }
  keepL.set(t, res); return res;
}
function drawPlant(c, i, t, o, cam, T, fast) {
  const L = plantLayers(t, cam, T.s, fast), g = C.greens[PC[i][0] % C.greens.length], bloom = flowerOf(i), n = L.length; c.save(); if (cam.d < 0.03) { c.beginPath(); c.rect(-9999, 0, 29999, T.y + 0.5); c.clip(); } c.translate(T.x + dot([...o, 0], cam.r) * T.s, T.y - dot([...o, 0], cam.u) * T.s); c.lineJoin = 'round';
  L.forEach((l, k) => { const q = n > 1 ? k / (n - 1) : 1; c.fillStyle = blend(g[0], g[1], 0.15 + 0.85 * q); c.fill(l.leaf, 'evenodd'); if (C.mono || (T.s > 70 && !fast)) { c.strokeStyle = C.mono ? blend(C.ink, '#ffffff', 0.5) : blend(g[0], C.ink, 0.35); c.lineWidth = LW(5, T.s) * (C.mono ? 1 : 0.8); c.stroke(l.leaf); }
    if (l.bloom) { c.fillStyle = S.shade && !C.mono ? blend(times(bloom, C.shade), bloom, 0.45 + 0.55 * q) : bloom; c.fill(l.bloom, 'evenodd'); if (C.mono || (T.s > 70 && !fast)) { c.strokeStyle = C.mono ? blend(C.ink, '#ffffff', 0.3) : blend(times(bloom, C.shade), C.ink, 0.35); c.lineWidth = LW(5, T.s); c.stroke(l.bloom); } } if (l.cone) { c.fillStyle = C.cone; c.fill(l.cone, 'evenodd'); } }); c.restore();
}

function house(c, cam, P, s, pl, fast) {
  const { f } = cam, lw = LW(2, s), shape = (a) => { const o = new Path2D(); a.forEach((p, i) => (i ? o.lineTo(...P(p)) : o.moveTo(...P(p)))); o.closePath(); return o; }, line = (o, w, col = C.ink) => { if (!S.ink) return; c.lineWidth = w; c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.stroke(o); }, soft = C.mono ? C.ink : blend(C.wall, C.ink, 0.38);
  const box = (a) => { const q = a.map(P), X = Math.min(...q.map((p) => p[0])), Y = Math.min(...q.map((p) => p[1])); return [X, Y, Math.max(...q.map((p) => p[0])) - X, Math.max(...q.map((p) => p[1])) - Y]; };
  const face = (a, ax, v, side, col, over, own) => { const o = shape(a), B = box(a); c.fillStyle = col; c.fill(o); if (!C.mono && !own) { c.lineWidth = 0.6; c.strokeStyle = col; c.stroke(o); } if (over) over(); if (S.shade && B[2] > 1.5 && B[3] > 1.5) { if (SUN[ax] * side <= 0.02) dim(c, o, s, ...B); else if (!fast || S.skin) { const sh = shadowOn(ax, v, side, pl, P, s, B, fast); if (sh) { c.save(); c.clip(o); dim(c, sh, s, ...B); c.restore(); } } } if (own) { const e = new Path2D(); for (const [m, n] of own) { e.moveTo(...P(m)); e.lineTo(...P(n)); } line(e, lw); } else line(o, lw); };
  if (!S.skin) { for (const i of backToFront(BARE, f)) { const b = BARE[i]; for (const ax of [0, 1, 2]) { if (Math.abs(f[ax]) < 0.01) continue; const hi = f[ax] < 0 ? 1 : 0, [p, q] = [0, 1, 2].filter((k) => k !== ax), v = b[ax * 2 + hi]; if (ax === 2 && !hi) continue; face([[0, 0], [1, 0], [1, 1], [0, 1]].map(([m, n]) => pick(ax, v, b[p * 2 + m], b[q * 2 + n])), ax, v, hi ? 1 : -1, ax === 2 ? C.roof : C.wall, null, edges(i, ax, hi)); } } return; }
  const rect = (ax, v, a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([m, n]) => pick(ax, v, m, n)), ix = [X0 + TH, X1 - TH], iy = [Y0 + TH, Y1 - TH];
  if (f[2] < -0.01) { face(rect(2, EN.roof, ...ix, ...iy), 2, EN.roof, 1, C.roof); if (Math.abs(f[1]) > 0.01) { const v = f[1] > 0 ? iy[1] : iy[0]; face(rect(1, v, ...ix, EN.roof, EN.top), 1, v, f[1] > 0 ? -1 : 1, C.wall); } if (Math.abs(f[0]) > 0.01) { const v = f[0] > 0 ? ix[1] : ix[0]; face(rect(0, v, ...iy, EN.roof, EN.top), 0, v, f[0] > 0 ? -1 : 1, C.wall); }
    const ring = shape(rect(2, EN.top, X0, X1, Y0, Y1)); ring.addPath(shape(rect(2, EN.top, ...ix, ...iy))); c.fillStyle = C.mono ? '#ffffff' : blend(C.wall, '#ffffff', 0.45); c.fill(ring, 'evenodd'); line(ring, lw); }
  const wall = (ax, name, v, side, a0, a1) => face(rect(ax, v, a0, a1, 0, EN.top), ax, v, side, C.wall, () => {
    const L = new Path2D(); for (const z of LEV) { L.moveTo(...P(pick(ax, v, a0, z))); L.lineTo(...P(pick(ax, v, a1, z))); } if (C.lvl.tex) joints(c, P, s, ax, v, a0, a1, shape(rect(ax, v, a0, a1, 0, EN.top))); line(L, LW(3, s), soft);
    for (const w of WINS) { if (w.face !== name) continue; const at = (m0, m1, n0, n1) => shape(rect(ax, v, m0, m1, n0, n1)), [a, b] = w.u, [d, e] = w.z, g = 0.07, o = at(a, b, d, e), lintel = at(a - 0.1, b + 0.1, e, e + 0.2); c.fillStyle = C.glass; c.fill(o); if (!C.mono) { const r = P(pick(ax, v, a, e)), q = P(pick(ax, v, a, d)), G = c.createLinearGradient(...r, ...q); G.addColorStop(0, 'rgba(255,255,255,0)'); G.addColorStop(1, 'rgba(255,255,255,.34)'); c.fillStyle = G; c.fill(o); } c.fillStyle = C.accent; c.fill(lintel);
      if (S.shade && SUN[ax] * side > 0.02) { const k = REC / (SUN[ax] * side), dx = Math.max(-0.7, Math.min(0.7, -SUN[1 - ax] * k)), dz = Math.min(0.7, SUN[2] * k), h = at(a, b, d, e); h.addPath(at(Math.max(a, a + dx), Math.min(b, b + dx), d, e - dz)); dim(c, h, s, ...box(rect(ax, v, a, b, d, e))); }
      const fr = at(a + g, b - g, d + (d > 0.05 ? g : 0), e - g); if (!C.mono) { const mid = new Path2D(); mid.moveTo(...P(pick(ax, v, (a + b) / 2, d))); mid.lineTo(...P(pick(ax, v, (a + b) / 2, e))); fr.addPath(mid); } if (!C.mono || g * s >= 1.6) line(fr, C.mono ? LW(3, s) : Math.max(0.6, 0.045 * s), C.mono ? C.ink : blend(C.wall, '#ffffff', 0.4)); line(o, lw); if (0.2 * s >= 3) line(lintel, LW(3, s)); } }); // #173: 창틀(7 cm 안쪽)과 인방(20 cm) 선은 창 구멍 선과 화면에서 붙어 뭉칠 때(틈 1.6 px, 인방 3 px 아래)는 긋지 않는다(창틀은 흑백만, 컬러의 창틀은 칠한 밝은 선이라 그대로)
  if (Math.abs(f[1]) > 0.01) f[1] > 0 ? wall(1, 'S', Y0, -1, X0, X1) : wall(1, 'N', Y1, 1, X0, X1);
  if (Math.abs(f[0]) > 0.01) f[0] > 0 ? wall(0, 'W', X0, -1, Y0, Y1) : wall(0, 'E', X1, 1, Y0, Y1);
  // #173: 집 외곽(실루엣)을 가장 굵게. 상자 여덟 모서리를 화면에 옮긴 볼록 껍질이다
  { const H = hull(EN.x.flatMap((x) => EN.y.flatMap((y) => [0, EN.top].map((z) => P([x, y, z]))))), o = new Path2D(); H.forEach((p, i) => (i ? o.lineTo(...p) : o.moveTo(...p))); o.closePath(); line(o, LW(1, s)); }
}
const hull = (v) => { v = v.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const o = []; for (const p of l) { while (o.length > 1 && cr(o[o.length - 2], o[o.length - 1], p) <= 1e-9) o.pop(); o.push(p); } o.pop(); return o; }; return [...half(v), ...half(v.slice().reverse())]; };
function person(c, P, s, cam) { const q = P([MAN[0], MAN[1], 0]); c.fillStyle = C.ink; if (cam.d > 0.9) { c.beginPath(); c.ellipse(q[0], q[1], 0.24 * s, 0.14 * s, 0, 0, 7); c.fill(); return; } const h = 1.68 * s * cam.c, X = (v) => q[0] + v * h, Y = (v) => q[1] - v * h; c.beginPath(); c.arc(X(0.005), Y(0.935), 0.058 * h, 0, 7); c.fill(); c.beginPath(); c.moveTo(X(-0.03), Y(0.86)); c.bezierCurveTo(X(-0.15), Y(0.83), X(-0.12), Y(0.6), X(-0.115), Y(0.45)); c.lineTo(X(-0.08), Y(0.45)); c.lineTo(X(-0.1), Y(0)); c.lineTo(X(-0.035), Y(0)); c.lineTo(X(0), Y(0.42)); c.lineTo(X(0.055), Y(0)); c.lineTo(X(0.12), Y(0)); c.lineTo(X(0.08), Y(0.45)); c.lineTo(X(0.115), Y(0.46)); c.bezierCurveTo(X(0.12), Y(0.62), X(0.14), Y(0.83), X(0.035), Y(0.86)); c.closePath(); c.fill(); }

// #161: 멈춘 그림은 화면 배율 그대로 그린다(최대 3). 2.6 화면에서 2 로 그려 늘리면 가는 줄이 띠로 뭉친다. 돌리는 동안은 1.5 그대로
function draw(fast) {
  quick = fast;   const cv = $('#cv'), W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(fast ? 1.5 : 3, devicePixelRatio || 1); DPR = dpr; if (!W) return; const cam = camera(S.yaw, S.pitch), { r, u, f } = cam, pl = TREES.map(([i, x, y, k, g], n) => ({ t: tree(i, S.seed + n * 7, k), o: [x, y], g }));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (p) => { const a = dot(p, r), b = dot(p, u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
  // #173 틀 잡기: 장면 원(땅, 반지름 SCENE_R)과 건물 윗면 모서리·나무 꼭대기가 그리는 원들을 잡는다. 원은 돌려도 같은 크기로 비치므로 돌리는 동안 집의 크기가 출렁이지 않는다
  const ring = (rad, z) => { for (let k = 0; k < 32; k++) { const a = k * Math.PI / 16; see([CX + Math.cos(a) * rad, CY + Math.sin(a) * rad, z]); } };
  if (S.near) { for (const x of [-9, 6]) for (const y of [-5, 0]) for (const z of [0, 4.6]) see([x, y, z]); } else if (S.edge === 'wide') { ring(rangeOf().frame, 0); ring(Math.hypot(X1 - CX, Y1 - CY), EN.top); } else { // #198: 넓게 흐림에서는 확대·축소가 정한 화면 원과 집 윗면만 잡는다(나무는 가까이에서 화면 밖으로 나가도 된다)
     ring(groundReach(S.edge), 0); if (S.edge === 'slab') ring(GROUND.R, -GROUND.TH); ring(Math.hypot(X1 - CX, Y1 - CY), EN.top); for (const { t, o } of pl) ring(Math.hypot(o[0] - CX, o[1] - CY) + t.W * 0.5, t.H); }
  const s = Math.min((W - (S.near ? 24 : 2 * MARGIN)) / (x1 - x0), (H - (S.near ? 20 : 32)) / (y1 - y0)), T = { s, x: W / 2 - (x0 + x1) / 2 * s, y: H / 2 + (y0 + y1) / 2 * s }; if (cam.d < 0.5) T.y += (H * 0.92 - T.y) * (1 - cam.d / 0.5); const P = (p) => [T.x + dot(p, r) * s, T.y - dot(p, u) * s]; LWs = s; window.__T = { ...T, W, H }; cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const flat = cam.d < 0.03, quad = ([a, b, d, e]) => { const o = new Path2D(); [[a, d], [b, d], [b, e], [a, e]].forEach(([x, y], i) => (i ? o.lineTo(...P([x, y, 0])) : o.moveTo(...P([x, y, 0])))); o.closePath(); return o; };
  if (flat) { const G = c.createLinearGradient(0, 0, 0, T.y); G.addColorStop(0, C.sky[0]); G.addColorStop(0.85, C.sky[1]); c.fillStyle = G; c.fillRect(0, 0, W, H); }
  // #185: 이웃. 집 뒤의 이웃은 땅 다음에, 집 앞의 이웃은 맨 끝에 그린다. #198: 뒤 이웃은 땅 겹 안에서(겹 하나 줄임), 앞 이웃은 화면 끝 띠에 걸리는 것이 있을 때만 따로 겹을 쓴다
  window.__hoodLW = []; const hoodOn = !flat && S.edge === 'wide' && S.hood !== 'none', HS = hoodOn ? hoodSort(cam, P, W, H) : { back: [], front: [] }; window.__hoodSet = HS; window.__layers = 0;
  if (flat) {} else { drawGround(c, cam, T, P, s, W, H, pl, fast, quad, HS.back); window.__layers++; } // #180: 땅과 배경은 ground.js
  const front = (o) => (f[1] >= 0 ? o[1] < Y0 : o[1] > Y1) || (o[1] >= Y0 && o[1] <= Y1 && (f[0] > 0 ? o[0] < X0 : o[0] > X1)), dep = (o) => o[0] * f[0] + o[1] * f[1], farOf = (o) => Math.max(0, Math.min(1, ((o[1] - CY) * Math.cos(S.yaw) - (o[0] - CX) * Math.sin(S.yaw) - 3) / 20)) * 0.85 * Math.min(1, cam.c * 1.6);
  const things = [...pl.map((p) => ({ o: p.o, go: () => drawTree(c, p.t, p.o, cam, T, p.g < 0 ? C.star : C.greens[p.g % C.greens.length], farOf(p.o), fast) })), ...placed().map(([i, x, y, n]) => ({ o: [x, y], go: () => { const q = P([x, y, 0]); if (q[0] < -2.2 * s || q[0] > W + 2.2 * s || q[1] < -s || q[1] > H + 2.4 * s) return; drawPlant(c, i, plant(i, S.seed + n), [x, y], cam, T, fast); } })), { o: MAN, go: () => person(c, P, s, cam) }].sort((a, b) => dep(b.o) - dep(a.o) || b.o[1] - a.o[1]);
  for (const t of things) if (!front(t.o)) t.go(); house(c, cam, P, s, pl, fast); for (const t of things) if (front(t.o)) t.go();
  if (HS.front.length) { const lay = HS.front.some((n) => n.edge) && !S.near, g = lay ? newLayer(c) : c; for (const n of HS.front) drawHood(g, n, cam, P, s, n.over ? S.occ : 'solid'); if (lay) { featherEdges(g, W, H); putLayer(c, g); window.__layers++; } }
  if (flat) { c.fillStyle = C.mono ? '#ffffff' : C.soil; c.fillRect(0, T.y, W, H); c.fillStyle = C.ink; c.fillRect(0, T.y - 0.5, W, 1.4); } window.__ready = true;
}
$('#edge').innerHTML = EDGES.map(([k, n]) => `<button data-e="${k}">${n}</button>`).join(''); $('#zoom').innerHTML = '<button data-z="out" aria-label="축소(멀리)">−</button><button data-z="home">처음</button><button data-z="in" aria-label="확대(가까이)">+</button>'; $('#hood').innerHTML = HOODS.map(([k, n]) => `<button data-d="${k}">${n}</button>`).join(''); $('#bg').innerHTML = BGS.map(([k, n]) => `<button data-b="${k}">${n}</button>`).join('');
const swatches = () => { $('#mats').innerHTML = MATERIALS.map((m, i) => { const p = paint(m, LEVELS[S.lvl]); return `<button data-m="${i}"><span class="sw">${[p.wall, p.accent, p.joint].map((h) => `<i style="background:${h}"></i>`).join('')}</span>${m.name}</button>`; }).join(''); $('#lvls').innerHTML = LEVELS.map((l) => `<button data-l="${l.id}">${l.name}</button>`).join(''); }; swatches();
function ui() { const on = (id, k, v) => document.querySelectorAll(id + ' button').forEach((b) => b.setAttribute('aria-pressed', b.dataset[k] === String(v))); on('#view', 'v', S.view); on('#near', 'k', S.near); on('#skin', 'n', S.skin); on('#shade', 'h', S.shade); on('#tone', 'o', S.mono); on('#trees', 't', S.many); on('#mats', 'm', S.mat); on('#lvls', 'l', S.lvl); on('#edge', 'e', S.edge); on('#bg', 'b', S.bg); on('#hood', 'd', S.hood); $('#hoodbar').hidden = S.edge !== 'wide'; document.querySelector('#zoom [data-z=in]').disabled = S.zoom <= 0.001; document.querySelector('#zoom [data-z=out]').disabled = S.zoom >= 0.999; $('#tag').textContent = C.mat.from + ' · 벽 두께 ' + C.mat.th.toFixed(2) + ' m · 창 깊이 ' + C.mat.rec.toFixed(2) + ' m'; $('#sunbox').hidden = !S.shade; $('#sun').value = S.sun; }
let raf = 0, at = null; const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(!!at)); }, set = (id, k, name) => { $(id).onclick = (e) => { const b = e.target.closest('button'); if (b) { S[name] = +b.dataset[k]; ui(); soon(); } }; };
$('#view').onclick = (e) => { const v = e.target.dataset.v; if (!v) return; S.view = v; ui(); const [a, b] = VIEW[v], y = S.yaw, p = S.pitch, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420; const f = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = k * k * (3 - 2 * k); S.yaw = y + (a - y) * e; S.pitch = p + (b - p) * e; draw(k < 1); if (k < 1) raf = requestAnimationFrame(f); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(f); };
$('#tone').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.mono = +b.dataset.o; repaint(); ui(); soon(); } }; window.setMono = (v) => { S.mono = v ? 1 : 0; repaint(); ui(); };
$('#trees').onclick = (e) => { const b = e.target.closest('button'); if (b) { setTrees(+b.dataset.t); ui(); soon(); } }; $('#edge').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.edge = b.dataset.e; ui(); soon(); } }; $('#bg').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.bg = b.dataset.b; ui(); soon(); } }; set('#near', 'k', 'near'); $('#hood').onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.d !== S.hood) { S.hood = b.dataset.d; ui(); tween({ mix: S.hood === 'tint' ? 1 : 0 }, 450); } }; $('#zoom').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const z = b.dataset.z; if (z === 'home') goHome(); else tween({ zoom: Math.max(0, Math.min(1, S.zoom + (z === 'in' ? -0.25 : 0.25))) }, 320); }; set('#skin', 'n', 'skin'); set('#shade', 'h', 'shade'); $('#mats').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.mat = +b.dataset.m; repaint(); ui(); soon(); } }; $('#lvls').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.lvl = +b.dataset.l; repaint(); swatches(); ui(); soon(); } };
$('#sun').oninput = (e) => { S.sun = +e.target.value; setSun(); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(true)); }; $('#sun').onchange = soon; $('#seed').onclick = () => { S.seed++; soon(); };
// #198 확대·축소와 손짓. 한 손가락(마우스)으로 끌면 돌리고, 두 손가락을 벌리거나 오므리면 확대·축소, 마우스 휠도 확대·축소, 두 번 두드리면 처음 시점으로 돌아간다.
// 값(zoom, mix, yaw, pitch)을 시간에 따라 옮기는 tween: 옮기는 동안은 빠른 그림(draw(true)), 끝나면 멈춘 그림
const LNZ = Math.log(ZOOM.r1 / ZOOM.r0), clampZ = (z) => Math.max(0, Math.min(1, z)); let tw = 0, settle = 0;
function tween(to, dur) { const from = {}; for (const k in to) from[k] = S[k]; if (matchMedia('(prefers-reduced-motion: reduce)').matches) dur = 1; const t0 = performance.now(); cancelAnimationFrame(raf); cancelAnimationFrame(tw);
  const f = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = k * k * (3 - 2 * k); for (const q in to) S[q] = from[q] + (to[q] - from[q]) * e; draw(k < 1); if (k < 1) tw = requestAnimationFrame(f); else ui(); }; tw = requestAnimationFrame(f); }
const goHome = () => { S.view = 'axon'; const y = Math.atan2(Math.sin(S.yaw), Math.cos(S.yaw)); S.yaw = y; ui(); tween({ zoom: ZOOM.home, yaw: VIEW.axon[0], pitch: VIEW.axon[1] }, 480); };
window.setZoom = (z) => { S.zoom = clampZ(z); }; window.setMix = (m) => { S.mix = Math.max(0, Math.min(1, m)); }; window.goHome = goHome;
const zoomBy = (dz) => { S.zoom = clampZ(S.zoom + dz); cancelAnimationFrame(tw); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(true)); clearTimeout(settle); settle = setTimeout(() => { ui(); draw(false); }, 160); };
const cv = $('#cv'), pts = new Map(); let pinch = null, tap = null;
cv.onpointerdown = (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 합성 포인터 */ }
  if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, z: S.zoom }; at = null; tap = null; return; }
  at = [e.clientX, e.clientY, S.yaw, S.pitch, false]; };
cv.onpointermove = (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pts.size >= 2) { const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; S.zoom = clampZ(pinch.z - Math.log(d / pinch.d) / LNZ); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(true)); return; }
  if (!at) return; const dx = e.clientX - at[0], dy = e.pointerType === 'mouse' ? e.clientY - at[1] : 0; if (!at[4] && Math.abs(dx) + Math.abs(dy) < 4) return; at[4] = true; S.yaw = at[2] - dx * 0.008; S.pitch = Math.max(0, Math.min(Math.PI / 2, at[3] + dy * 0.006)); if (S.pitch < 0.05) S.pitch = 0.3; S.view = ''; ui(); soon(); };
cv.onpointerup = cv.onpointercancel = (e) => { const moved = at ? at[4] : true, was = pts.get(e.pointerId); pts.delete(e.pointerId);
  if (pinch) { if (pts.size < 2) { pinch = null; at = null; ui(); soon(); } return; }
  if (at) { at = null; S.yaw = Math.atan2(Math.sin(S.yaw), Math.cos(S.yaw)); soon(); }
  if (e.type === 'pointerup' && !moved && was) { const now = performance.now(); if (tap && now - tap[0] < 320 && Math.hypot(was[0] - tap[1], was[1] - tap[2]) < 30) { tap = null; goHome(); } else tap = [now, was[0], was[1]]; } };
cv.addEventListener('wheel', (e) => { e.preventDefault(); const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; zoomBy(Math.max(-0.2, Math.min(0.2, e.deltaY * k * 0.0012))); }, { passive: false });
cv.addEventListener('dblclick', (e) => e.preventDefault());
new ResizeObserver(soon).observe(cv); ui();

// 질감 약간: 줄눈과 결 (#161 에서 고침).
// 줄 간격을 화면의 장치 화소로 재서 고른다. 6 px 이상이면 줄을 모두 긋고, 3 px 아래면 줄 대신 줄눈이 덮는 몫만큼 줄눈 색을 벽에 고르게 깐다(멀리서 보이는 평균색).
// 그 사이는 줄을 옅게 하고 옅어진 만큼 고르게 깐다. 예전처럼 몇 줄에 하나만 긋지 않는다: 그 규칙은 간격이 화소와 어긋나 띠와 얼룩을 만들었다.
// 모든 줄눈은 벽 면(area) 안으로 자른다. 금속 판의 층 가운데 이음은 지붕 아래 층에만 긋는다.
const JW = { brick: 0.012, form: 0.012, panel: 0.012, board: 0.02 }; // 화면에서 보이는 줄눈 폭(m). 모르타르 10 mm 와 그늘을 더한 어림(추정)
function joints(c, P, s, ax, v, a0, a1, area) {
  const m = C.mat, j = C.joint, top = EN.top, o = P(pick(ax, v, a0, 0)), oa = P(pick(ax, v, a0 + 1, 0)), oz = P(pick(ax, v, a0, 1)), A = [oa[0] - o[0], oa[1] - o[1]], Z = [oz[0] - o[0], oz[1] - o[1]];
  const cr = Math.abs(A[0] * Z[1] - A[1] * Z[0]), perpRow = cr / (Math.hypot(...A) || 1e-9), perpCol = cr / (Math.hypot(...Z) || 1e-9), wM = JW[m.joint];
  const seg = (path, p, q) => { path.moveTo(...P(pick(ax, v, p[0], p[1]))); path.lineTo(...P(pick(ax, v, q[0], q[1]))); };
  let veil = 0; const todo = []; // veil: 고르게 깔 줄눈 색의 몫(0~1). todo: 깐 다음에 그을 줄
  // 한 갈래의 줄: gap 줄 사이(m), perp 줄에 수직인 1 m 의 화면 길이(CSS px), alpha 진하기, draw(path) 줄 모양
  const family = (gap, perp, alpha, draw) => {
    const px = gap * perp * DPR, t = Math.max(0, Math.min(1, (px - 3) / 3)), cover = Math.min(1, wM / gap) * alpha;
    veil += cover * (1 - t); if (t <= 0) return;
    const wCss = wM * perp, thin = wCss * DPR < 1, path = new Path2D(); draw(path);
    todo.push(() => { c.globalAlpha = alpha * t * (thin ? Math.max(0.5, wCss * DPR) : 1); c.lineWidth = thin ? 1 / DPR : wCss; c.stroke(path); });
  };
  const floors = [0, ...LEV.filter((z) => z < top - 0.05)], spans = floors.map((z, i) => [z, i + 1 < floors.length ? floors[i + 1] : top]);
  c.save(); c.clip(area); c.lineCap = 'butt'; c.strokeStyle = j; c.fillStyle = j;
  const rows = (dz) => (path) => { for (let z = dz; z < top - 0.01; z += dz) seg(path, [a0, z], [a1, z]); }, cols = (du) => (path) => { for (let u = Math.ceil(a0 / du) * du; u < a1 - 0.01; u += du) if (u > a0 + 0.01) seg(path, [u, 0], [u, top]); };
  if (m.joint === 'brick') family(0.067, perpRow, 0.9, rows(0.067));                     // 켜 0.067 (#138 M2), 모르타르는 벽돌보다 밝다
  if (m.joint === 'board') family(0.15, perpRow, 0.7, rows(0.15));                       // 판 노출 0.15, 겹친 판의 그늘 선
  if (m.joint === 'form') {                                                               // 거푸집 0.9 × 1.8. 층마다 바닥에서 다시 쌓는다(층 사이 남는 띠는 위에)
    family(0.9, perpRow, 0.55, (path) => { for (const [z0, z1] of spans) for (let z = z0 + 0.9; z < z1 - 0.1; z += 0.9) seg(path, [a0, z], [a1, z]); });
    family(1.8, perpCol, 0.55, cols(1.8));
    const r = 0.014 * Math.min(perpRow, perpCol); if (!C.mono && r * DPR >= 0.9 && 0.45 * perpRow * DPR >= 8) todo.push(() => { c.globalAlpha = 0.5; for (const [z0, z1] of spans) for (let z = z0 + 0.225; z < z1 - 0.1; z += 0.45) for (let u = Math.ceil(a0 / 0.6) * 0.6 + 0.3; u < a1; u += 0.6) { const q = P(pick(ax, v, u, z)); c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fill(); } }); // 폼타이 구멍: 보일 만큼 클 때만
  }
  if (m.joint === 'panel') {                                                              // 판 폭 1.0, 층 가운데 가로 이음(지붕 아래 층만)
    family(1.0, perpCol, 0.8, cols(1.0));
    family(1.67, perpRow, 0.45, (path) => { for (const [z0, z1] of spans) if (z1 <= EN.roof + 0.01) seg(path, [a0, (z0 + z1) / 2], [a1, (z0 + z1) / 2]); });
  }
  if (veil > 0.002 && !C.mono) { c.globalAlpha = Math.min(0.6, veil); c.fill(area); } // 흑백은 선 그림이라 깔지 않는다
  for (const f of todo) f(); c.restore();
}

// #173 구도 재기: 지금 그린 틀에서 (1) 집이 차지하는 몫과 둘레 여백 (2) 화면 끝에 걸린 나무·화초 수 (3) 앞에 선 나무가 가린 집의 몫.
// 가린 몫은 집 실루엣을 칠한 뒤 집보다 앞에 그려지는 나무의 외곽(수관과 줄기)으로 지워 남은 화소를 센다(화초는 넣지 않는다: 1 m 안팎이다).
window.__metrics = () => {
  const { s, W, H } = window.__T, cam = camera(S.yaw, S.pitch), { r, u, f } = cam, T = window.__T, P = (p) => [T.x + dot(p, r) * s, T.y - dot(p, u) * s];
  const hp = hull(EN.x.flatMap((x) => EN.y.flatMap((y) => [0, EN.top].map((z) => P([x, y, z]))))), xs = hp.map((p) => p[0]), ys = hp.map((p) => p[1]);
  const house = { w: (Math.max(...xs) - Math.min(...xs)) / W, h: (Math.max(...ys) - Math.min(...ys)) / H, left: Math.min(...xs) / W, right: 1 - Math.max(...xs) / W, top: Math.min(...ys) / H, bottom: 1 - Math.max(...ys) / H };
  const front = (o) => (f[1] >= 0 ? o[1] < Y0 : o[1] > Y1) || (o[1] >= Y0 && o[1] <= Y1 && (f[0] > 0 ? o[0] < X0 : o[0] > X1));
  const k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d'); c.fillStyle = '#000'; c.beginPath(); hp.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill();
  const count = () => { const d = c.getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) n++; return n; }, all = count();
  let cut = 0; const edge = (x0, y0, x1, y1) => x0 < 1 || y0 < 1 || x1 > W - 1 || y1 > H - 1;
  c.globalCompositeOperation = 'destination-out';
  TREES.forEach(([i, x, y, kk], n) => { const t = tree(i, S.seed + n * 7, kk), Z = treeLines(t, cam, s, 1, false, false), q = P([x, y, 0]);
    // 화면 끝: 수관 점(spray)의 화면 자리로 잰다
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const l of t.spray) { const p = P([l[0] + x, l[1] + y, l[2]]); a0 = Math.min(a0, p[0]); a1 = Math.max(a1, p[0]); b0 = Math.min(b0, p[1]); b1 = Math.max(b1, p[1]); } if (edge(a0, b0, a1, b1)) cut++;
    if (front([x, y])) { c.save(); c.translate(...q); c.fill(Z.out, 'evenodd'); if (Z.wood) c.fill(Z.wood, 'evenodd'); c.restore(); } });
  let pcut = 0; for (const [i, x, y] of placed()) { const q = P([x, y, 0]), w = PLANTS[i].W * 0.5 * s; if (edge(q[0] - w, q[1] - PLANTS[i].H * s, q[0] + w, q[1] + 2)) pcut++; }
  // #180 땅이 화면 끝에 걸리나: 땅 모양(두께 판은 아랫단까지)의 화면 자리가 캔버스 밖으로 나간 최대 거리(CSS px, 0 이면 안 걸림)
  const gp = []; if (S.edge === 'square') { const [ga, gb] = GROUND.SQ; for (const [m, n] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gp.push(P([CX + m * ga, CY + n * gb, 0])); } else for (let a = 0; a < 96; a++) for (const z of S.edge === 'slab' ? [0, -GROUND.TH] : [0]) gp.push(P([CX + Math.cos(a * Math.PI / 48) * GROUND.R, CY + Math.sin(a * Math.PI / 48) * GROUND.R, z]));
  const over = Math.max(0, ...gp.map((p) => Math.max(-p[0], p[0] - W, -p[1], p[1] - H))), gx = gp.map((p) => p[0]), gy = gp.map((p) => p[1]);
  const ground = { over: +over.toFixed(1), left: +(Math.min(...gx)).toFixed(1), right: +(W - Math.max(...gx)).toFixed(1), top: +(Math.min(...gy)).toFixed(1), bottom: +(H - Math.max(...gy)).toFixed(1) };
  // #185 (1) 앞 이웃이 집을 가린 몫(그린 알파로 무게) (2) 화면 끝 1 px 테두리에서 그림과 바탕(배경만 그린 것)의 가장 큰 색 차(0 ~ 255) (3) 선의 무게: 굵기 × 진하기 × 알파
  let hoodCov = 0; { const k2 = document.createElement('canvas'); k2.width = W; k2.height = H; const c2 = k2.getContext('2d'); c2.fillStyle = '#000'; c2.beginPath(); hp.forEach((p, i) => (i ? c2.lineTo(...p) : c2.moveTo(...p))); c2.closePath(); c2.fill(); const cnt = () => { const d = c2.getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] / 255; return n; }, a0 = cnt(); c2.globalCompositeOperation = 'destination-out';
    for (const n of (window.__hoodSet || { front: [] }).front) { if (!n.over) continue; const mode = S.occ, al = n.alpha * (mode === 'ghost' ? 0.3 : 1); if (mode === 'foot') continue; c2.globalAlpha = al; const q = hull(n.boxes.flatMap(([x0, x1, y0, y1, z0, z1]) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [P([x, y, z0]), P([x, y, z1])])))); c2.beginPath(); q.forEach((p, i) => (i ? c2.lineTo(...p) : c2.moveTo(...p))); c2.closePath(); c2.fill(); } hoodCov = 1 - cnt() / a0; }
  let edgeStep = 0; { const cv = document.querySelector('#cv'), w = cv.width, h = cv.height, A = cv.getContext('2d').getImageData(0, 0, w, h).data, k3 = document.createElement('canvas'); k3.width = w; k3.height = h; const c3 = k3.getContext('2d'); c3.scale(w / W, h / H); drawBackground(c3, W, H, S.bg); const B = c3.getImageData(0, 0, w, h).data, at = (x, y) => { const i = (y * w + x) * 4; return Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); }; for (let x = 0; x < w; x++) edgeStep = Math.max(edgeStep, at(x, 0), at(x, h - 1)); for (let y = 0; y < h; y++) edgeStep = Math.max(edgeStep, at(0, y), at(w - 1, y)); }
  const lum = (h) => { const [r, g, b] = rgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }, wt = (w, col, al = 1) => +(w * (1 - lum(col)) * al).toFixed(3), HL = window.__hoodLW || [];
  const lines = { house1: +LW(1, s).toFixed(2), house2: +LW(2, s).toFixed(2), houseW: wt(LW(1, s), C.ink), hoodMax: HL.length ? +Math.max(...HL.map((l) => l[0])).toFixed(2) : 0, hoodW: HL.length ? Math.max(...HL.map((l) => wt(...l))) : 0 };
  const hs = window.__hoodSet || { back: [], front: [] };
  return { hood: S.hood, rng: S.rng, occ: S.occ, neighbors: hs.back.length + hs.front.length, front: hs.front.length, over: hs.front.filter((n) => n.over).length, hoodCov: +hoodCov.toFixed(3), edgeStep, lines, s: +s.toFixed(2), house: Object.fromEntries(Object.entries(house).map(([a, b]) => [a, +b.toFixed(3)])), trees: TREES.length, plants: placed().length, treesCut: cut, plantsCut: pcut, ground, edge: S.edge, bg: S.bg, covered: +(1 - count() / all).toFixed(3) };
};
