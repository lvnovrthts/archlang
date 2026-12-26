// #133 나무를 도면으로 그리는 법 셋과 집·그림자. 결과는 보고서 빌더의 도형({kind, points, role})이다.
// 같은 코드를 play.html 도 쓴다(gen.mjs 가 붙여 넣는다). 좌표는 m, 그림의 y 는 위쪽이 +.
// 선 규칙은 #131 위계를 따른다: 땅선 cut(1단), 집 윤곽 beyond(2단), 나무와 가지는 beyond·note(3단에 가까운 가는 선), 그림자 mass, 옅은 면 space.

const r2 = (v) => Math.round(v * 100) / 100;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);

// 보는 방향: elev 남쪽 입면(x, z), plan 평면(x, y), axon 남서쪽 위에서 본 축측
const AX = (() => { const f = [1, 1, -1.15], l = Math.hypot(...f), F = f.map((v) => v / l), R = [Math.SQRT1_2, -Math.SQRT1_2, 0], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]]; return { F, R, U }; })();
export const VIEWS = {
  elev: { p: (q) => [q[0], q[2]], toCam: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1] },
  plan: { p: (q) => [q[0], q[1]], toCam: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0] },
  axon: { p: (q) => [q[0] * AX.R[0] + q[1] * AX.R[1] + q[2] * AX.R[2], q[0] * AX.U[0] + q[1] * AX.U[1] + q[2] * AX.U[2]], toCam: AX.F.map((v) => -v), right: AX.R, up: AX.U },
};

// 점 q 가 상자들 뒤에 가려지는가(카메라 쪽으로 쏜 반직선이 상자를 지나는가)
export function hidden(q, boxes, view) {
  const d = VIEWS[view].toCam;
  for (const b of boxes) {
    let t0 = 1e-4, t1 = 1e9, ok = true;
    for (let a = 0; a < 3 && ok; a++) {
      const lo = b[a * 2], hi = b[a * 2 + 1];
      if (Math.abs(d[a]) < 1e-9) { if (q[a] < lo || q[a] > hi) ok = false; continue; }
      let ta = (lo - q[a]) / d[a], tb = (hi - q[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false;
    }
    if (ok) return true;
  }
  return false;
}

// 3D 선을 그리되 가려진 토막은 뺀다(숨은선은 그리지 않는다, D-002)
function visibleRuns(pts3, boxes, view, step = 0.12) {
  const runs = []; let cur = [];
  const pr = VIEWS[view].p;
  for (let i = 0; i < pts3.length; i++) {
    const a = pts3[i], b = pts3[i + 1];
    const n = b ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)) : 1;
    for (let k = 0; k < n; k++) {
      const q = b ? [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[2] + (b[2] - a[2]) * k / n] : a;
      if (boxes.length && hidden(q, boxes, view)) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(pr(q));
      if (!b) break;
    }
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

// 더글라스–포이커로 줄인다
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]]; let mi = 0, md = 0;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L; if (d > md) { md = d; mi = i; } }
  return md > tol ? [...simplify(pts.slice(0, mi + 1), tol).slice(0, -1), ...simplify(pts.slice(mi), tol)] : [a, b];
}

// 가지 토막을 사슬로 잇는다: 굵은 자식으로 이어 가고 나머지 자식은 새 사슬을 연다
export function chains(t) {
  const kids = new Map(); let root = null; const isChild = new Set();
  for (const s of t.seg) { if (!kids.has(s[0])) kids.set(s[0], []); kids.get(s[0]).push(s); isChild.add(s[1]); }
  for (const s of t.seg) if (!isChild.has(s[0])) { root = s[0]; break; }
  const out = [], stack = [[root, null]];
  while (stack.length) {
    const [start, first] = stack.pop(); const pts = [start], rs = []; let p = start, s0 = first;
    for (;;) {
      const ks = (kids.get(p) || []).slice().sort((a, b) => b[3] - a[3]);
      const s = s0 || ks[0]; if (!s) break;
      if (!s0) for (const k of ks) if (k !== s) stack.push([p, k]);
      if (!rs.length) rs.push(s[2]); pts.push(s[1]); rs.push(s[3]); p = s[1]; s0 = null;
    }
    if (pts.length > 1) out.push({ pts, rs });
  }
  return out;
}

// 그림 위치로 옮긴 나무(ox, oy 는 줄기 자리)
const at = (q, o) => [q[0] + o[0], q[1] + o[1], q[2]];

// 그리는 법 1: 가지만(겨울). 줄기와 큰 가지는 굵기를 가진 띠(윤곽 두 줄), 나머지는 가는 선
function drawBranches(t, o, view, boxes, size, { maxChains = 220, inner = false } = {}) {
  const sh = [], ch = chains(t).sort((a, b) => b.rs[0] - a.rs[0]).slice(0, maxChains), r0 = size.H / 60, tol = size.H / 400;
  for (const c of ch) {
    const p3 = c.pts.map((q) => at(q, o));
    const thick = c.rs[0] > r0 * 0.33;
    if (inner && !thick) continue;
    if (thick && !inner && view !== 'plan') {
      // 띠: 화면에서 양옆으로 반지름만큼 민다
      const pr = VIEWS[view].p, q2 = p3.map(pr);
      const L = [], R = [];
      for (let i = 0; i < q2.length; i++) {
        const a = q2[Math.max(0, i - 1)], b = q2[Math.min(q2.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, r = c.rs[i];
        L.push([q2[i][0] - dy / l * r, q2[i][1] + dx / l * r]); R.push([q2[i][0] + dy / l * r, q2[i][1] - dx / l * r]);
      }
      const hid = boxes.length && p3.some((q) => hidden(q, boxes, view));
      if (!hid) { sh.push({ kind: 'polyline', points: P(simplify(L, tol)), role: 'beyond' }); sh.push({ kind: 'polyline', points: P(simplify(R, tol)), role: 'beyond' }); continue; }
    }
    for (const run of visibleRuns(p3, boxes, view)) sh.push({ kind: 'polyline', points: P(simplify(run, tol)), role: thick ? 'beyond' : inner ? 'note' : 'note' });
  }
  return sh;
}

// 2D 점들의 별꼴 윤곽(가운데에서 각도마다 가장 먼 점, 부드럽게)
function starHull(pts, c, pad, bins = 72) {
  const R = new Array(bins).fill(0);
  for (const [x, y] of pts) { const a = Math.atan2(y - c[1], x - c[0]), d = Math.hypot(x - c[0], y - c[1]) + pad; const k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * bins) % bins; for (const j of [k - 1, k, k + 1]) { const kk = (j + bins) % bins; R[kk] = Math.max(R[kk], d * (j === k ? 1 : 0.94)); } }
  const S = R.map((_, i) => (R[(i + bins - 1) % bins] + 2 * R[i] + R[(i + 1) % bins]) / 4);
  return S.map((r, i) => { const a = -Math.PI + (i + 0.5) * 2 * Math.PI / bins; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
}

// 2D 윤곽을 3D 로 되돌린다(줄기 축을 지나 보는 방향에 수직인 면 위에 있다고 보고) → 가림 검사
function lift(p2, c3, view) {
  const V = VIEWS[view], c2 = V.p(c3), du = p2[0] - c2[0], dv = p2[1] - c2[1];
  return [c3[0] + V.right[0] * du + V.up[0] * dv, c3[1] + V.right[1] * du + V.up[1] * dv, c3[2] + V.right[2] * du + V.up[2] * dv];
}
function outlineShapes(poly2, c3, view, boxes, fill) {
  const sh = [];
  const closed = [...poly2, poly2[0]];
  const p3 = closed.map((p) => lift(p, c3, view));
  const anyHid = boxes.length && p3.some((q) => hidden(q, boxes, view));
  if (!anyHid) { if (fill) sh.push({ kind: 'polygon', points: P(poly2), role: 'space' }); sh.push({ kind: 'polyline', points: P(closed), role: 'beyond' }); return sh; }
  for (const run of visibleRuns(p3, boxes, view, 0.1)) sh.push({ kind: 'polyline', points: P(run), role: 'beyond' });
  return sh;
}

function trunkRibbon(t, o, view, boxes, size) {
  // 줄기만: 땅에서 지하고까지
  const ch = chains(t)[0]; if (!ch) return [];
  const pts = [], rs = []; for (let i = 0; i < ch.pts.length; i++) { pts.push(ch.pts[i]); rs.push(ch.rs[i]); if (ch.pts[i][2] > size.B + size.H * 0.05) break; }
  return drawBranches({ seg: pts.slice(1).map((q, i) => [pts[i], q, rs[i], rs[i + 1]]) }, o, view, boxes, size, { maxChains: 1 });
}

// 그리는 법 2: 윤곽선과 속가지. 잎 점의 별꼴 윤곽 + 줄기 + 큰 가지(가는 선)
function drawOutline(t, o, view, boxes, size) {
  const V = VIEWS[view], c3 = at([0, 0, view === 'plan' ? size.H : (size.B + size.H) / 2], o);
  const pts = t.leaf.map((q) => V.p(at(q, o)));
  const hull = starHull(pts, V.p(c3), size.H / 40);
  const sh = outlineShapes(hull, c3, view, boxes, false);
  sh.push(...drawBranches(t, o, view, boxes, size, { inner: true, maxChains: 40 }));
  if (view !== 'plan') sh.push(...trunkRibbon(t, o, view, boxes, size));
  else sh.push({ kind: 'circle', at: P([V.p(at([0, 0, 0], o))])[0], r: r2(Math.max(0.06, size.H / 60)), role: 'beyond' });
  return sh;
}

// 겹친 원의 바깥 선(다른 원 안에 든 호는 지운다)
function cloudRuns(circles, n = 56) {
  const runs = [];
  circles.forEach(([cx, cy, r], i) => {
    let cur = [], first = null;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * 2 * Math.PI, p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      const inside = circles.some(([x, y, rr], j) => j !== i && Math.hypot(p[0] - x, p[1] - y) < rr - 1e-3);
      if (!inside) cur.push(p); else { if (cur.length > 1) { if (first === null && cur[0] === undefined) void 0; runs.push(cur); } cur = []; }
      if (k === 0) first = inside;
    }
    if (cur.length > 1) runs.push(cur);
  });
  return runs;
}

// 그리는 법 3: 구름(겹친 원) + 옅은 면. 잎 덩어리 구를 그 뷰에 원으로 놓고 바깥 선만 긋는다
function drawCloud(t, o, view, boxes, size) {
  const V = VIEWS[view];
  const circ = t.blob.map((b) => { const c = V.p(at(b, o)); return [c[0], c[1], b[3], at(b, o)]; });
  const sh = [];
  const anyHid = boxes.length && circ.some((c) => hidden(c[3], boxes, view));
  if (!anyHid) for (const c of circ) sh.push({ kind: 'circle', at: P([[c[0], c[1]]])[0], r: r2(c[2]), role: 'space' });
  for (const run of cloudRuns(circ)) {
    const c3 = at([0, 0, view === 'plan' ? size.H : (size.B + size.H) / 2], o);
    if (!anyHid) { sh.push({ kind: 'polyline', points: P(run), role: 'beyond' }); continue; }
    for (const vr of visibleRuns(run.map((p) => lift(p, c3, view)), boxes, view, 0.1)) sh.push({ kind: 'polyline', points: P(vr), role: 'beyond' });
  }
  if (view !== 'plan') {
    sh.push(...trunkRibbon(t, o, view, boxes, size));
    // 줄기와 구름을 잇는 큰 가지: 원 밖에 보이는 토막만
    const out = (p) => !circ.some((c) => Math.hypot(p[0] - c[0], p[1] - c[1]) < c[2]);
    for (const s of drawBranches(t, o, view, boxes, size, { inner: true, maxChains: 30 })) {
      let cur = []; for (const p of s.points) { if (out(p)) cur.push(p); else { if (cur.length > 1) sh.push({ ...s, points: cur }); cur = []; } }
      if (cur.length > 1) sh.push({ ...s, points: cur });
    }
  } else sh.push({ kind: 'circle', at: P([V.p(at([0, 0, 0], o))])[0], r: r2(Math.max(0.06, size.H / 60)), role: 'beyond' });
  return sh;
}

export const STYLES = [
  { id: 1, name: '가지만', draw: (t, o, v, b, s) => drawBranches(t, o, v, b, s) },
  { id: 2, name: '윤곽선과 속가지', draw: drawOutline },
  { id: 3, name: '구름과 옅은 면', draw: drawCloud },
];

// ---------- 그림자 ----------
// 평면·축측: 남서쪽 해, 높이 z 의 점은 북동쪽으로 z × 0.5 (#131 의 평면 길이 계수 0.5). 입면: 왼쪽 위 45°, 깊이 d 앞의 점은 (x + d, z − d) (#131 입면 계수 1)
export const SUN = 0.5 / Math.SQRT2;
const ground = (q) => [q[0] + q[2] * SUN, q[1] + q[2] * SUN, 0];
function hull2(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
// 볼록 다각형을 직사각형으로 자른다(서덜랜드–호지먼)
export function clipRect(poly, [x0, y0, x1, y1]) {
  let out = poly;
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]], [(p) => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]], [(p) => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]], [(p) => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  for (const [inside, cut] of edges) { const src = out; out = []; for (let i = 0; i < src.length; i++) { const a = src[i], b = src[(i + 1) % src.length]; if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b)); } if (!out.length) break; }
  return out;
}

// 나무 그림자(평면·축측은 땅 위, 입면은 집 앞면 위). 수관은 덩어리마다 볼록 껍질, 줄기는 띠
export function treeShadow(t, o, view, size, house, clip) {
  const sh = [];
  if (view === 'elev') {
    for (const b of house.front) {
      const face = [b[0], b[4], b[1], b[5]], d = b[2] - o[1]; if (d <= 0) continue;
      for (const bl of t.blob) { const c = at(bl, o), pts = []; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; pts.push([c[0] + Math.cos(a) * bl[3] + d, c[2] + Math.sin(a) * bl[3] - d]); } const cp = clipRect(pts, face); if (cp.length > 2) sh.push({ kind: 'polygon', points: P(cp), role: 'mass' }); }
    }
    return sh;
  }
  const pr = VIEWS[view].p;
  for (const bl of t.blob) { const c = at(bl, o), pts = []; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; pts.push(ground([c[0] + Math.cos(a) * bl[3], c[1] + Math.sin(a) * bl[3] * 0.9, c[2]])); } let poly = hull2(pts.map((q) => [q[0], q[1]])); if (clip) poly = clipRect(poly, clip); if (poly.length > 2) sh.push({ kind: 'polygon', points: P(poly.map((q) => pr([q[0], q[1], 0]))), role: 'mass' }); }
  const tr = size.H / 60, base = at([0, 0, 0], o), top = ground(at([0, 0, size.B], o));
  let poly = [[base[0] - tr, base[1] + tr], [base[0] + tr, base[1] - tr], [top[0] + tr, top[1] - tr], [top[0] - tr, top[1] + tr]]; if (clip) poly = clipRect(poly, clip);
  if (poly.length > 2) sh.push({ kind: 'polygon', points: P(poly.map((q) => pr([q[0], q[1], 0]))), role: 'mass' });
  return sh;
}

// ---------- 회의 스케치의 집(research/cases/viewer-sketch 의 부재를 상자 여섯으로 줄임) ----------
// 상자: [x0, x1, y0, y1, z0, z1]. 서쪽 동(필로티 위), 계단실, 동쪽 동, 기둥 둘, 서쪽 동 아래 벽
export const HOUSE = {
  boxes: [[0.5, 4.0, 0.5, 4.5, 2.5, 8.4], [4.0, 5.9, 0.5, 4.5, 0, 9.3], [5.9, 9.5, 0.5, 4.5, 0, 7.85], [0.5, 0.8, 0.5, 0.8, 0, 2.5], [0.5, 0.8, 4.2, 4.5, 0, 2.5], [3.8, 4.0, 0.5, 4.5, 0, 2.5]],
  // 남쪽 창과 문(입면): [x0, x1, z0, z1]
  openings: [[1, 3.5, 3.1, 5], [1.3, 3.2, 6.2, 7.7], [4.3, 5.6, 3.6, 4.9], [4.3, 5.6, 6.3, 7.6], [6.5, 8.9, 2.25, 3.65], [7, 8.5, 5.35, 6.25], [4.15, 5.05, 0, 2.1]],
  site: [[0, 0], [10, 0], [10, 6], [0, 6]],
};
HOUSE.front = HOUSE.boxes.slice(0, 3);
// 스케치의 나무 셋 자리와 크기(index.html 의 TREES 중 교목 셋)
export const SKETCH_TREES = [{ o: [8.5, -1.05], H: 6.6, W: 3.1, B: 2.1 }, { o: [9.15, 5.28], H: 6.2, W: 1.4, B: 1.3 }, { o: [3.0, 5.28], H: 4.4, W: 1.4, B: 1.3 }];

export function houseShapes(view, clip) {
  const sh = [], B = HOUSE.boxes;
  if (view === 'elev') {
    for (const b of B) sh.push({ kind: 'polygon', points: P([[b[0], b[4]], [b[1], b[4]], [b[1], b[5]], [b[0], b[5]]]), role: 'beyond' });
    for (const w of HOUSE.openings) sh.push({ kind: 'polygon', points: P([[w[0], w[2]], [w[1], w[2]], [w[1], w[3]], [w[0], w[3]]]), role: 'opening' });
    sh.push({ kind: 'polyline', points: [[-0.8, 0], [10.8, 0]], role: 'cut' });
    return sh;
  }
  if (view === 'plan') {
    sh.push({ kind: 'polygon', points: HOUSE.site, role: 'ghost' });
    // 집 그림자(땅 위): 상자마다 바닥 네 점과 지붕 네 점을 땅에 내린 볼록 껍질
    for (const b of B) { const pts = []; for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) { pts.push([x + b[4] * SUN, y + b[4] * SUN]); pts.push([x + b[5] * SUN, y + b[5] * SUN]); } let poly = hull2(pts); if (clip) poly = clipRect(poly, clip); if (poly.length > 2) sh.push({ kind: 'polygon', points: P(poly), role: 'mass' }); }
    for (const b of B.slice(0, 3)) sh.push({ kind: 'polygon', points: P([[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]]), role: 'space' }, { kind: 'polygon', points: P([[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]]), role: 'beyond' });
    return sh;
  }
  // axon: 땅 위 그림자 → 대지 → 보이는 면(위, 남, 서)을 먼 것부터
  const pr = VIEWS.axon.p;
  const site3 = HOUSE.site.map(([x, y]) => pr([x, y, 0]));
  sh.push({ kind: 'polygon', points: P(site3), role: 'ghost' });
  for (const b of B) { const pts = []; for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) { pts.push([x + b[4] * SUN, y + b[4] * SUN]); pts.push([x + b[5] * SUN, y + b[5] * SUN]); } let poly = hull2(pts); if (clip) poly = clipRect(poly, clip); if (poly.length > 2) sh.push({ kind: 'polygon', points: P(poly.map(([x, y]) => pr([x, y, 0]))), role: 'mass' }); }
  const depth = (b) => (b[0] + b[1]) / 2 * AX.F[0] + (b[2] + b[3]) / 2 * AX.F[1] + (b[4] + b[5]) / 2 * AX.F[2];
  for (const b of B.slice().sort((a, c) => depth(c) - depth(a))) {
    const [x0, x1, y0, y1, z0, z1] = b;
    for (const f of [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]]) {
      const q = f.map(pr); sh.push({ kind: 'polygon', points: P(q), role: 'space' });
      // 면의 모서리 중 다른 상자에 가리지 않는 것만 선으로
      for (const run of visibleRuns([...f, f[0]], B.filter((c) => c !== b), 'axon', 0.1)) sh.push({ kind: 'polyline', points: P(run), role: 'beyond' });
    }
  }
  return sh;
}

// 집 옆에 심은 나무 셋(한 대안). trees: 스케치 자리 순서의 나무
export function planted(trees, styleId, view, clip) {
  const st = STYLES.find((s) => s.id === styleId), sh = [];
  const boxes = view === 'plan' ? [] : HOUSE.boxes;
  trees.forEach((t, i) => { const T = SKETCH_TREES[i]; sh.push(...treeShadow(t, T.o, view, T, HOUSE, clip)); });
  // 먼 나무부터
  const order = trees.map((t, i) => i).sort((a, b) => { const A = SKETCH_TREES[a].o, B = SKETCH_TREES[b].o, d = VIEWS[view].toCam; return (A[0] * d[0] + A[1] * d[1]) - (B[0] * d[0] + B[1] * d[1]); });
  for (const i of order) { const T = SKETCH_TREES[i]; sh.push(...st.draw(trees[i], T.o, view, boxes, T)); }
  return sh;
}
