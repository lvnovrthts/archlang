// 선 그림체 뷰어에서 가져온 것: 그림자 던지기, 나무 겹 나누기, 건물 상자와 그리는 순서
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const camera = (y, p) => { const a = Math.cos(y), b = Math.sin(y), c = Math.cos(p), d = Math.sin(p); return { r: [a, b, 0], u: [-b * d, a * d, c], f: [-b * c, a * c, -d], c, d }; };
// 면 하나(ax 축의 값 v)에 떨어지는 그림자를 해 방향으로 던져 화면 위의 모양으로 딴다. box: 화면에서 볼 자리
function shadowOn(ax, v, side, pl, P, s, box, fast) {
  const cell = Math.max(fast ? 3 : 0.8, 0.05 * s), [bx, by, bw, bh] = box, w = Math.ceil(bw / cell) + 7, h = Math.ceil(bh / cell) + 7; if (w < 8 || h < 8) return null;
  const F = new Uint8Array(w * h), hit = (p) => { const k = (p[ax] - v) / SUN[ax]; const q = P([p[0] - SUN[0] * k, p[1] - SUN[1] * k, p[2] - SUN[2] * k]); return [(q[0] - bx) / cell + 3, (q[1] - by) / cell + 3]; }, on = (p) => (p[ax] - v) * side > 0.01;
  for (const b of casters()) { const c = [[b[0], b[1]], [b[2], b[3]], [b[4], b[5]]].map((e) => e.slice()); if (side > 0) c[ax][0] = Math.max(c[ax][0], v); else c[ax][1] = Math.min(c[ax][1], v); if (c[ax][1] - c[ax][0] < 0.02) continue; const V = []; for (const x of c[0]) for (const y of c[1]) for (const z of c[2]) V.push(hit([x, y, z])); const X = V.map((q) => q[0]), Y = V.map((q) => q[1]); if (Math.max(...X) < 0 || Math.min(...X) > w || Math.max(...Y) < 0 || Math.min(...Y) > h) continue; stampHull(F, w, h, V); }
  for (const { t, o } of pl) { const half = t.sp.kind === 'pine' ? 0.13 : t.sp.kind === 'cone' ? 0.22 : 0.32, add = (p) => [p[0] + o[0], p[1] + o[1], p[2]], k = s / cell; const cs = t.clumps.map(add).filter(on).map(hit); if (!cs.some((q) => q[0] > -2 * k && q[1] > -2 * k && q[0] < w + 2 * k && q[1] < h + 2 * k)) continue;
    for (const l of t.spray) { const p = add(l); if (!on(p)) continue; const e = [p[0] + l[3] * l[6], p[1] + l[4] * l[6], p[2] + l[5] * l[6]], a = hit(p); if (a[0] < -k || a[1] < -k || a[0] > w + k || a[1] > h + k) continue; const b = hit(e); stampLeaf(F, w, h, a[0], a[1], b[0] - a[0], b[1] - a[1], l[6] * half * k); }
    for (const g of t.seg) { if (g[3] * k < 0.5) continue; const p = add(g[0]), e = add(g[1]); if (!on(p) || !on(e)) continue; const a = hit(p), b = hit(e); stampLimb(F, w, h, a[0], a[1], b[0] - a[0], b[1] - a[1], g[2] * k, g[3] * k); } }
  if (ax === 2 && v === 0) plantShadow(F, w, h, hit, s / cell);
  if (ax === 2 && v === 0) { const a = hit([MAN[0], MAN[1], 0.1]), b = hit([MAN[0], MAN[1], 1.5]); stampLimb(F, w, h, a[0], a[1], b[0] - a[0], b[1] - a[1], 0.13 * s / cell, 0.19 * s / cell); } // 사람
  const O = new Path2D(); for (const L of trace(() => {}, w, h, 14, F)) { L.forEach((p, i) => (i ? O.lineTo((p[0] - 3) * cell + bx, (p[1] - 3) * cell + by) : O.moveTo((p[0] - 3) * cell + bx, (p[1] - 3) * cell + by))); O.closePath(); } return O;
}
const TLAY = 5;
// 나무 하나의 선: out 외곽선과 구멍, lay 앞뒤로 나눈 잎 뭉치의 선(뒤부터), dark 그늘 조각
function treeLines(t, cam, s, style, fast, plain) {
  const { r, u, f } = cam, cell = Math.max(0.033 * Math.sqrt(t.H / 10), (fast ? 1.9 : 0.62) / s), z = 1 / cell; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const P = (p) => [dot(p, r) * z, -dot(p, u) * z]; const A = t.spray.map((l) => { const p = P(l), v = [l[3] * r[0] + l[4] * r[1], -(l[3] * u[0] + l[4] * u[1] + l[5] * u[2])]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); return [p[0], p[1], v[0], v[1], l[6] * z, l[7], l[8]]; });
  const b = P([0, 0, 0]); x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[0]); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[1]); const m = 0.5 * z + 6; x0 -= m; y0 -= m; const w = Math.ceil(x1 - x0 + m), h = Math.ceil(y1 - y0 + m);
  const sun = [dot(SUN, r) / (Math.hypot(SUN[0], SUN[1]) || 1), 0], kind = t.sp.kind, half = kind === 'pine' ? 0.13 : kind === 'cone' ? 0.22 : 0.32, big2 = fast ? 1.6 : 1; // 돌리는 동안에는 잎을 셋에 하나만 크게 찍는다
  const leafy = (F, a, cut) => { const q = Math.hypot(a[2], a[3]) || 1, L = Math.max(1.2, big2 * a[4] * (0.45 + 0.55 * Math.min(1, q))) / q; stampLeaf(F, w, h, a[0] - x0, a[1] - y0, a[2] * L, a[3] * L, a[4] * half * big2, cut); };
  const wood = (F, G, min, cut) => { for (const g of G) { if (g[3] * z < min) continue; const p = P(g[0]), o = P(g[1]), a = Math.max(0.55, g[2] * z), e = Math.max(0.55, g[3] * z), v = cut ? 0.75 : 0; stampLimb(F, w, h, p[0] - x0 + sun[0] * a * v, p[1] - y0 + sun[1] * a * v, o[0] - p[0], o[1] - p[1], a, e, cut); } };
  const fill = (L, G, min) => (F) => { for (let i = 0; i < L.length; i += fast ? 3 : 1) leafy(F, L[i]); wood(F, G, min); };
  const path = (loops) => { const o = new Path2D(), k = s / z; for (const L of loops) { L.forEach((p, i) => { const X = (p[0] + x0) * k, Y = (p[1] + y0) * k; i ? o.lineTo(X, Y) : o.moveTo(X, Y); }); o.closePath(); } return o; };
  const big = 0.055 * z * z, all = trace(fill(A, t.seg, 0.35), w, h, 5), area = (L) => { let a = 0; for (let i = 0, n = L.length; i < n; i++) { const p = L[i], o = L[(i + 1) % n]; a += p[0] * o[1] - o[0] * p[1]; } return a / 2; }, sign = Math.sign(all.reduce((m, L) => { const a = area(L); return Math.abs(a) > Math.abs(m) ? a : m; }, 0)); // 작은 틈은 가는 선으로 따로 두고, 홀로 떠 있는 작은 잎은 버린다
  const res = { out: path(all.filter((L) => Math.abs(area(L)) > big)), bits: path(all.filter((L) => { const a = area(L) * sign; return a < -big * 0.12 && a >= -big; })), lay: [], dark: null };
  if (S.shade && !plain) { // 그늘진 쪽: 뒤에서 앞으로 찍으며 볕 받는 잎이 그늘진 잎을 지운다
    const mz = (t.B + t.H) / 2, dim = t.spray.map((l) => { const c = t.clumps[l[8]]; return 0.75 * ((l[0] * SUN[0] + l[1] * SUN[1]) / t.W * 2 + (l[2] - mz) / (t.H - t.B) * 2 * SUN[2]) + 0.42 * ((l[0] - c[0]) * SUN[0] + (l[1] - c[1]) * SUN[1] + (l[2] - c[2]) * SUN[2]) / c[3] < -0.1; }), ord = t.spray.map((l, i) => [dot(l, f), i]).sort((a, b) => b[0] - a[0]);
    res.shade = path(trace((F) => { wood(F, t.seg, 0.8); wood(F, t.seg.filter((g) => g[1][2] < t.B * 1.25), 0.8, true); for (let j = 0; j < ord.length; j += fast ? 3 : 1) leafy(F, A[ord[j][1]], !dim[ord[j][1]]); }, w, h, 0.09 * z * z)); res.box = [x0 * s / z, y0 * s / z, w * s / z, h * s / z]; }
  res.wood = path(trace(fill([], t.seg, 0.8), w, h, 9));
  if (fast || style === 0) return res;
  const dep = t.clumps.map((c, i) => [dot(c, f), i]).sort((a, b) => b[0] - a[0]), lay = [], cut = []; dep.forEach((d, i) => { const n = Math.floor(i / dep.length * TLAY); lay[d[1]] = n; cut[n] = d[0]; });
  const at = (g) => { if (g[3] > t.sp.trunk * t.k * 0.42) return TLAY >> 1; const d = dot(g[1], f); let n = 0; while (n < TLAY - 1 && d < cut[n]) n++; return n; };
  for (let n = 0; n < TLAY; n++) res.lay.push(path(trace(fill(A.filter((a) => lay[a[6]] === n), [], 0.8), w, h, 7)));
  if (style === 2) { const mid = t.clumps.map((c) => P(c)); const side = (a) => (a[0] - mid[a[6]][0]) * 0.5 + (a[1] - mid[a[6]][1]) * 0.8; res.dark = path(trace((F) => { for (const a of A) if (side(a) > (a[5] - 0.35) * 0.9 * z) leafy(F, a); for (const a of A) if (side(a) < (a[5] - 0.75) * 0.7 * z) leafy(F, a, true); }, w, h, 5)); }
  return res;
}
const { env: EN, wins: WINS, levels: LEV, frame: FRAME } = MODEL, [X0, X1] = EN.x, [Y0, Y1] = EN.y, CX = (X0 + X1) / 2, CY = (Y0 + Y1) / 2, MAN = [8, -3];
// #152: 벽 두께(TH)와 창 깊이(REC)는 재료가 정한다(materials.js, #138 표 1)
let TH = EN.inner - X0, REC = MODEL.depth, SHELL = [];
function setThick(t, rec) { TH = t; REC = rec; SHELL = [[X0, X1, Y0, Y1, 0, EN.roof], [X0, X1, Y0, Y0 + TH, EN.roof, EN.top], [X0, X1, Y1 - TH, Y1, EN.roof, EN.top], [X0, X0 + TH, Y0 + TH, Y1 - TH, EN.roof, EN.top], [X1 - TH, X1, Y0 + TH, Y1 - TH, EN.roof, EN.top]]; }
setThick(TH, REC);
const BARE = FRAME.map((p) => p.b), casters = () => (S.skin ? SHELL : BARE);
// 상자를 뒤에서 앞으로 줄 세운다. 두 상자를 가르는 모든 축에서 앞쪽일 때만 앞에 있는 것이다
const inFront = (a, b, f) => { let n = 0; for (let k = 0; k < 3; k++) { if (Math.abs(f[k]) < 1e-6) continue; const lo = a[k * 2 + 1] <= b[k * 2] + 1e-6, hi = a[k * 2] >= b[k * 2 + 1] - 1e-6; if (!lo && !hi) continue; if (lo ? f[k] > 0 : f[k] < 0) n++; else return false; } return n > 0; };
function backToFront(L, f) { const n = L.length, wait = new Int32Array(n), over = L.map(() => []); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && inFront(L[i], L[j], f)) { over[j].push(i); wait[i]++; } const out = [], go = [], done = new Uint8Array(n); for (let i = 0; i < n; i++) if (!wait[i]) go.push(i); while (out.length < n) { let i = go.pop(); if (i === undefined) i = done.indexOf(0); if (done[i]) continue; done[i] = 1; out.push(i); for (const j of over[i]) if (--wait[j] === 0) go.push(j); } return out; }
const pick = (ax, v, a, b) => (ax === 0 ? [v, a, b] : ax === 1 ? [a, v, b] : [a, b, v]); // 축 ax 에 수직인 면 위의 점
// 같은 부재끼리 맞닿은 이음에는 선을 긋지 않는다
const seams = new Map(); function edges(i, ax, hi) { const key = i * 6 + ax * 2 + hi; if (seams.has(key)) return seams.get(key); const { id, b } = FRAME[i], v = b[ax * 2 + hi], [p, q] = [0, 1, 2].filter((k) => k !== ax), out = []; for (const [e, g] of [[p, q], [q, p]]) for (const s of [0, 1]) { const w = b[e * 2 + s]; let iv = [[b[g * 2], b[g * 2 + 1]]]; for (const o of FRAME) if (o.b !== b && o.id === id && Math.abs(o.b[ax * 2 + hi] - v) < 1e-6 && Math.abs(o.b[e * 2 + 1 - s] - w) < 1e-6) iv = iv.flatMap(([m, n]) => [[m, Math.min(n, o.b[g * 2])], [Math.max(m, o.b[g * 2 + 1]), n]].filter(([x, y]) => y - x > 1e-6)); for (const [m, n] of iv) { const A = [], B = []; A[ax] = B[ax] = v; A[e] = B[e] = w; A[g] = m; B[g] = n; out.push([A, B]); } } seams.set(key, out); return out; }
