// #153 스물다섯 안 화면. 칸 매스를 화면 그리기(canvas)로 칠한다. 나무 선과 배색(연못)은 카드 148 의 color-viewer 에서 가져왔다.
const S = { shade: 0 }; // core.js 의 treeLines 가 읽는다
const CELL = 3, FLOOR = 3.6, SITE = [36, 30];
const PAL = { ground: '#e9e4dc', pave: '#f5f1ea', wall: '#f7efe9', roof: '#efe4df', shade: '#b1b6cf', ink: '#363d5c', trunk: '#9f6e71', greens: [['#4e6d58', '#7fa68f'], ['#5d8272', '#a3c7b5'], ['#6d8f70', '#b9cfa9'], ['#41625c', '#749e89']] };
const $ = (s) => document.querySelector(s);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (v) => '#' + v.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => x + (q[i] - x) * t)); };
const times = (a, b) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => (x * q[i]) / 255)); };
const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const TREES = [[0, -5, 5, 1], [3, -4.5, 19, 0.95], [5, 41, 7, 1], [2, 41.5, 23, 0.9], [1, 12, -5, 1], [4, 27, -5, 0.9], [0, 9, 35, 1], [5, 28, 35, 1]];
const keepT = new Map(); const treeOf = (i, n, k) => { const key = `${i},${n},${k}`; if (!keepT.has(key)) keepT.set(key, makeTree(SPECIES[i], 7 + n, k)); return keepT.get(key); };

function hull(P) { P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); }

function draw(cv, item, yaw, pitch, trees) {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cam = camera(yaw, pitch), { r, u, f } = cam;
  const vox = item ? item.v : [], has = new Set(vox.map((p) => p.join(','))), at = (x, y, z) => has.has(`${x},${y},${z}`);
  let top = 4; for (const [, , z] of vox) top = Math.max(top, (z + 1) * FLOOR);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (p) => { const a = dot(p, r), b = dot(p, u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
  if (trees || !vox.length) { const pad = trees ? 7 : 0; for (const x of [-pad, SITE[0] + pad]) for (const y of [-pad, SITE[1] + pad]) for (const z of [0, top + (trees ? 4 : 0)]) see([x, y, z]); }
  else for (const [i, j, k] of vox) for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) see([(i + dx) * CELL, (j + dy) * CELL, (k + dz) * FLOOR]); // 작은 칸은 매스에 맞춘다
  const m0 = trees ? 16 : 18, s = Math.min((W - m0) / (x1 - x0), (H - m0) / (y1 - y0)), T = { x: W / 2 - ((x0 + x1) / 2) * s, y: H / 2 + ((y0 + y1) / 2) * s };
  const P = (p) => [T.x + dot(p, r) * s, T.y - dot(p, u) * s];
  c.fillStyle = PAL.ground; c.fillRect(0, 0, W, H);
  const site = new Path2D(); [[0, 0], [SITE[0], 0], [SITE[0], SITE[1]], [0, SITE[1]]].forEach((q, i) => (i ? site.lineTo(...P([...q, 0])) : site.moveTo(...P([...q, 0])))); site.closePath();
  c.fillStyle = PAL.pave; c.fill(site); c.strokeStyle = blend(PAL.ink, '#ffffff', 0.7); c.lineWidth = 0.8; c.stroke(site);
  // 땅 위 그림자: 칸마다 여덟 모서리를 해 반대쪽으로 땅에 던져 감싼 다각형을 합친다
  const sh = new Path2D();
  for (const [i, j, k] of vox) { const pts = []; for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) { const p = [(i + dx) * CELL, (j + dy) * CELL, (k + dz) * FLOOR], t = p[2] / SUN[2]; pts.push(P([p[0] - SUN[0] * t, p[1] - SUN[1] * t, 0])); } const h = hull(pts); h.forEach((q, n) => (n ? sh.lineTo(...q) : sh.moveTo(...q))); sh.closePath(); }
  if (trees) for (const [, x, y, k] of TREES) { const rr = 2.2 * k, hh = 6 * k; const pts = []; for (let a = 0; a < 12; a++) { const p = [x + Math.cos(a / 2) * rr, y + Math.sin(a / 2) * rr, hh]; const t = p[2] / SUN[2]; pts.push(P([p[0] - SUN[0] * t, p[1] - SUN[1] * t, 0])); pts.push(P([x + Math.cos(a / 2) * rr * 0.3, y + Math.sin(a / 2) * rr * 0.3, 0])); } const h = hull(pts); h.forEach((q, n) => (n ? sh.lineTo(...q) : sh.moveTo(...q))); sh.closePath(); }
  c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.8; c.fillStyle = PAL.shade; c.fill(sh, 'nonzero'); c.restore();
  // 나무: 건물보다 먼 것은 먼저, 가까운 것은 나중에
  const mid = [SITE[0] / 2, SITE[1] / 2, 0], lw = Math.max(0.6, Math.min(1.4, s / 22));
  const tr = trees ? TREES.map(([sp, x, y, k], n) => ({ sp, x, y, k, n, d: dot([x, y, 0], f) })) : [];
  const drawTree = (o) => { const t = treeOf(o.sp, o.n, o.k), Z = treeLines(t, cam, s, 1, false, true), q = P([o.x, o.y, 0]), g = PAL.greens[o.n % 4]; c.save(); c.translate(q[0], q[1]); c.fillStyle = blend(g[0], g[1], 0.5); c.fill(Z.out, 'evenodd'); c.save(); c.clip(Z.out, 'evenodd'); Z.lay.forEach((L, m) => { c.fillStyle = blend(g[0], g[1], 0.12 + (0.88 * m) / Math.max(1, Z.lay.length - 1)); c.fill(L, 'evenodd'); }); c.restore(); if (Z.wood) { c.fillStyle = PAL.trunk; c.fill(Z.wood, 'evenodd'); } c.strokeStyle = blend(times(g[0], PAL.shade), PAL.ink, 0.42); c.lineWidth = lw * 0.5; c.stroke(Z.out); c.restore(); };
  for (const o of tr) if (o.d > dot(mid, f)) drawTree(o);
  // 칸: 먼 것부터. 보이는 면만 칠하고, 같은 면이 이어지는 이음에는 선을 긋지 않는다
  const order = vox.map((p) => [p, dot([(p[0] + 0.5) * CELL, (p[1] + 0.5) * CELL, (p[2] + 0.5) * FLOOR], f)]).sort((a, b) => b[1] - a[1]);
  const corner = (i, j, k) => P([i * CELL, j * CELL, k * FLOOR]);
  for (const [[i, j, k]] of order) for (const n of NORMALS) {
    if (dot(n, f) >= -1e-6 || at(i + n[0], j + n[1], k + n[2])) continue;
    const ax = n.findIndex((v) => v), hi = n[ax] > 0 ? 1 : 0, [p, q] = [0, 1, 2].filter((m) => m !== ax);
    const pt = (a, b) => { const v = [i, j, k]; v[ax] += hi; v[p] += a; v[q] += b; return corner(...v); };
    const quad = [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)], path = new Path2D(); quad.forEach((z, m) => (m ? path.lineTo(...z) : path.moveTo(...z))); path.closePath();
    const lit = dot(n, SUN), col = ax === 2 ? PAL.roof : lit > 0 ? blend(PAL.wall, times(PAL.wall, PAL.shade), 0.15 * (1 - lit)) : blend(PAL.wall, times(PAL.wall, PAL.shade), 0.75 + 0.25 * -lit);
    c.fillStyle = col; c.fill(path); c.strokeStyle = col; c.lineWidth = 0.6; c.stroke(path);
    // 네 변: 옆 칸이 같은 면을 이어 가면 생략(층 줄은 옅게)
    const sides = [[[0, 0], [1, 0], -1, q], [[1, 0], [1, 1], 1, p], [[1, 1], [0, 1], 1, q], [[0, 1], [0, 0], -1, p]];
    for (const [a, b, dir, axis] of sides) {
      const d = [0, 0, 0]; d[axis] = dir; const nb = at(i + d[0], j + d[1], k + d[2]) && !at(i + d[0] + n[0], j + d[1] + n[1], k + d[2] + n[2]);
      if (nb && !(axis === 2 && ax !== 2)) continue;
      c.beginPath(); c.moveTo(...pt(...a)); c.lineTo(...pt(...b)); c.strokeStyle = nb ? blend(PAL.ink, col, 0.78) : PAL.ink; c.lineWidth = nb ? 0.6 : lw; c.stroke();
    }
  }
  for (const o of tr) if (o.d <= dot(mid, f)) drawTree(o);
}

// ---- 화면 ----
const ST = { set: '갑', pick: null, yaw: -0.62, pitch: 0.55, shown: false };
function grid() {
  const items = DATA[ST.set].items, by = Object.fromEntries(items.map((it) => [it.cell, it])), g = $('#grid'); g.innerHTML = '';
  for (let y = 4; y >= 0; y--) for (let x = 0; x < 5; x++) {
    const it = by[`${y},${x}`], b = document.createElement('button'); b.className = 'cell' + (it ? '' : ' empty');
    if (it) { b.innerHTML = '<canvas></canvas><b>' + (y * 5 + x + 1) + '</b>'; b.setAttribute('aria-label', `칸 ${y * 5 + x + 1}의 안 보기`); b.onclick = () => { ST.pick = it; ui(); big(); }; b.setAttribute('aria-pressed', ST.pick === it); }
    else { b.disabled = true; b.setAttribute('aria-label', '빈 칸'); }
    g.appendChild(b); if (it) requestAnimationFrame(() => draw(b.querySelector('canvas'), it, -0.62, 0.62, false));
  }
}
function big() { draw($('#big'), ST.pick, ST.yaw, ST.pitch, true); const it = ST.pick; if (!it) return; $('#title').textContent = `칸 ${it.cell.split(',').map(Number).reduce((a, b, i) => (i ? a + b : a * 5)) + 1}의 안 — 기록 ${it.rec.length}줄`; $('#rec').innerHTML = it.rec.map(([a, at, x, y, z]) => `<li>${a} · ${at} <span style="color:var(--soft)">(${x}, ${y}, ${z})</span></li>`).join('');
  const m = it.m; $('#kpi').innerHTML = [['연면적', `${m.kpi.gfa.toLocaleString()} m²`], ['볕 드는 바닥(어림)', `${Math.round(m.kpi.sun * 100)}%`], ['겉면적', `${Math.round(m.kpi.skin).toLocaleString()} m²`], ['땅에 남는 빈터', `${m.kpi.open.toLocaleString()} m²`], ['흩어짐', m.scatter.toFixed(2)], ['비어 있음', m.hollow.toFixed(2)], ['몸통 수', m.parts]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join(''); }
function ui() { document.querySelectorAll('#set button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === ST.set)); $('#who').textContent = ST.shown ? `갑 = ${DATA.갑.name}(${DATA.갑.items.length}칸), 을 = ${DATA.을.name}(${DATA.을.items.length}칸)` : '칸 수는 이름을 볼 때 함께 센다'; }
$('#set').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ST.set = b.dataset.s; ST.pick = DATA[ST.set].items[0]; ui(); grid(); big(); };
$('#reveal').onclick = () => { ST.shown = !ST.shown; $('#reveal').textContent = ST.shown ? '이름 가리기' : '이름 보기'; ui(); };
const cv = $('#big'); let drag = null, raf = 0;
cv.onpointerdown = (e) => { drag = [e.clientX, e.clientY, ST.yaw, ST.pitch]; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = (e) => { if (!drag) return; ST.yaw = drag[2] - (e.clientX - drag[0]) * 0.01; ST.pitch = Math.max(0.15, Math.min(1.35, drag[3] + (e.clientY - drag[1]) * 0.006)); cancelAnimationFrame(raf); raf = requestAnimationFrame(big); };
cv.onpointerup = cv.onpointercancel = () => { drag = null; };
ST.pick = DATA[ST.set].items[0]; ui(); grid(); new ResizeObserver(() => big()).observe(cv);
window.__ready = true;
