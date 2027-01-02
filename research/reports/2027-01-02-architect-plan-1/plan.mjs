// #202 평면 그리기와 검사. 벽(축선·두께), 문·창·트임, 실, 가구를 적고 보고서 도형(shapes)으로 바꾼다.
// 좌표는 m, y 위가 +, 벽은 가로·세로만. 검사는 문 폭, 문 열림 반경과 가구·벽 간섭, 통로 폭(0.9 m 원이 지나가나), 가구 치수.
export const T_EXT = 0.25;
export const T_IN = 0.15;

// 가구 치수 범위 [짧은 변, 긴 변] (m). 기준값은 흔히 쓰는 치수이고 추정이다(주장 C30).
export const FURN = {
  bed: { ko: '침대', short: [1.0, 1.6], long: [1.95, 2.1] },
  wardrobe: { ko: '옷장', short: [0.55, 0.65], long: [0.8, 3.0] },
  sofa: { ko: '소파', short: [0.8, 1.0], long: [1.6, 2.6] },
  armchair: { ko: '안락의자', short: [0.7, 0.9], long: [0.7, 0.9] },
  table: { ko: '식탁', short: [0.75, 1.0], long: [0.75, 2.2] },
  chair: { ko: '의자', short: [0.42, 0.55], long: [0.42, 0.55] },
  counter: { ko: '조리대', short: [0.6, 0.65], long: [1.2, 4.5] },
  wc: { ko: '변기', short: [0.38, 0.45], long: [0.65, 0.75] },
  basin: { ko: '세면대', short: [0.35, 0.5], long: [0.45, 0.6] },
  bath: { ko: '욕조', short: [0.7, 0.8], long: [1.5, 1.8] },
  shower: { ko: '샤워', short: [0.8, 1.0], long: [0.8, 1.2] },
  desk: { ko: '책상', short: [0.5, 0.8], long: [0.9, 1.8] },
  hearth: { ko: '벽난로', short: [0.5, 1.0], long: [1.0, 2.4] },
  shelf: { ko: '책장', short: [0.3, 0.4], long: [0.6, 4.0] },
  bench: { ko: '긴 의자', short: [0.4, 0.5], long: [1.0, 3.0] },
  stair: { ko: '계단', short: [0.9, 1.2], long: [2.4, 4.5] },
};
export const DOOR = [0.8, 0.9];
export const PASS = 0.9;
const STEP = 0.05;

export function model(id, title, w, h) {
  const m = { id, title, w, h, walls: [], ops: [], rooms: [], furn: [], marks: [], edges: [], nodes: {} };
  const api = {
    m,
    wall(x0, y0, x1, y1, o = {}) { m.walls.push({ a: [x0, y0], b: [x1, y1], t: o.t ?? T_IN, s: o.s ?? 2 }); return api; },
    rect(x0, y0, x1, y1, o = {}) {
      const t = o.t ?? T_EXT, s = o.s ?? 2;
      api.wall(x0, y0, x1, y0, { t, s }).wall(x1, y0, x1, y1, { t, s }).wall(x1, y1, x0, y1, { t, s }).wall(x0, y1, x0, y0, { t, s });
      return api;
    },
    // 문: at 은 문 가운데(벽 축선 위), hinge ±1 은 벽 방향으로 어느 쪽 끝에 경첩, swing ±1 은 법선 방향으로 어느 쪽으로 열리나
    door(x, y, o = {}) { m.ops.push({ k: 'door', at: [x, y], w: o.w ?? 0.85, hinge: o.hinge ?? 1, swing: o.swing ?? 1, s: o.s ?? 3 }); return api; },
    win(x, y, w, o = {}) { m.ops.push({ k: 'win', at: [x, y], w, s: o.s ?? 3 }); return api; },
    gap(x, y, w, o = {}) { m.ops.push({ k: 'gap', at: [x, y], w, s: o.s ?? 2 }); return api; },
    room(name, poly, o = {}) {
      const p = poly.length === 4 && typeof poly[0] === 'number' ? [[poly[0], poly[1]], [poly[2], poly[1]], [poly[2], poly[3]], [poly[0], poly[3]]] : poly;
      m.rooms.push({ name, poly: p, s: o.s ?? 2, key: o.key ?? name, at: o.at, out: !!o.out, hide: !!o.hide, zone: !!o.zone, in: o.in });
      return api;
    },
    // 가구: (x, y) 왼쪽 아래, w 는 x 방향, d 는 y 방향, face 는 사람이 다가서는 쪽 N/S/E/W(없으면 null)
    f(t, x, y, w, d, face, o = {}) { m.furn.push({ t, x, y, w, d, face, s: o.s ?? 3, head: o.head }); return api; },
    mark(shape, o = {}) { m.marks.push({ ...shape, s: o.s ?? 1, only: o.only }); return api; },
    node(key, at) { m.nodes[key] = at; return api; },
    edge(a, b, k, via) { m.edges.push({ a, b, k, via }); return api; },
  };
  return api;
}

// ---- 기하 도움 ----
const horiz = (w) => Math.abs(w.a[1] - w.b[1]) < 1e-9;
function onWall(w, p) {
  const [x, y] = p;
  if (horiz(w)) return Math.abs(y - w.a[1]) < 0.02 && x >= Math.min(w.a[0], w.b[0]) - 1e-6 && x <= Math.max(w.a[0], w.b[0]) + 1e-6;
  return Math.abs(x - w.a[0]) < 0.02 && y >= Math.min(w.a[1], w.b[1]) - 1e-6 && y <= Math.max(w.a[1], w.b[1]) + 1e-6;
}
export function hostOf(m, op) {
  const hs = m.walls.filter((w) => onWall(w, op.at));
  return hs.sort((a, b) => b.t - a.t)[0];
}
// 벽에서 개구부를 뺀 조각들. upto: 이 단계까지 보이는 개구부만 뺀다
export function wallPieces(m, upto = 9) {
  const out = [];
  for (const w of m.walls) {
    if (w.s > upto) continue;
    const H = horiz(w), i = H ? 0 : 1;
    const lo = Math.min(w.a[i], w.b[i]), hi = Math.max(w.a[i], w.b[i]), c = w.a[1 - i];
    const cuts = m.ops.filter((o) => o.s <= upto && onWall(w, o.at)).map((o) => [o.at[i] - o.w / 2, o.at[i] + o.w / 2]).sort((a, b) => a[0] - b[0]);
    let cur = lo;
    const segs = [];
    for (const [a, b] of cuts) { if (a > cur + 1e-6) segs.push([cur, Math.min(a, hi)]); cur = Math.max(cur, b); }
    if (hi > cur + 1e-6) segs.push([cur, hi]);
    for (const [a, b] of segs) out.push({ H, a: H ? [a, c] : [c, a], b: H ? [b, c] : [c, b], t: w.t, s: w.s, ext: [a, b] });
  }
  return out;
}
const segDist = (p, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const L = dx * dx + dy * dy || 1e-12;
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy);
};
export function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const rectPoly = (f) => [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.d], [f.x, f.y + f.d]];
const inRect = (p, f, e = 0) => p[0] > f.x - e && p[0] < f.x + f.w + e && p[1] > f.y - e && p[1] < f.y + f.d + e;
function convexHit(P, Q) {
  for (const poly of [P, Q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const n = [-(b[1] - a[1]), b[0] - a[0]];
      const pr = (S) => S.map((p) => p[0] * n[0] + p[1] * n[1]);
      const A = pr(P), B = pr(Q);
      if (Math.max(...A) <= Math.min(...B) + 1e-6 || Math.max(...B) <= Math.min(...A) + 1e-6) return false;
    }
  }
  return true;
}

// 문의 기하: 경첩, 닫힌 끝, 열린 끝(90°), 호의 점들. 경첩은 벽 면(축선에서 t/2)에 둔다
export function doorGeom(m, d) {
  const w = hostOf(m, d);
  if (!w) return null;
  const H = horiz(w), t = w.t / 2;
  const [x, y] = d.at;
  const hinge = H ? [x + d.hinge * d.w / 2, y + d.swing * t] : [x + d.swing * t, y + d.hinge * d.w / 2];
  const closed = H ? [x - d.hinge * d.w / 2, y + d.swing * t] : [x + d.swing * t, y - d.hinge * d.w / 2];
  const open = H ? [hinge[0], hinge[1] + d.swing * d.w] : [hinge[0] + d.swing * d.w, hinge[1]];
  const a0 = Math.atan2(closed[1] - hinge[1], closed[0] - hinge[0]);
  let a1 = Math.atan2(open[1] - hinge[1], open[0] - hinge[0]);
  let da = a1 - a0;
  if (da > Math.PI) da -= 2 * Math.PI;
  if (da < -Math.PI) da += 2 * Math.PI;
  const arc = Array.from({ length: 9 }, (_, i) => [hinge[0] + d.w * Math.cos(a0 + (da * i) / 8), hinge[1] + d.w * Math.sin(a0 + (da * i) / 8)]);
  return { host: w, H, hinge, closed, open, arc, sector: [hinge, ...arc] };
}

// 개구부 양쪽으로 한 걸음 들어간 점(벽 면에서 0.5 m)
export function approach(m, o) {
  const w = hostOf(m, o);
  if (!w) return [];
  const H = horiz(w), k = w.t / 2 + 0.5;
  return H ? [[o.at[0], o.at[1] + k], [o.at[0], o.at[1] - k]] : [[o.at[0] + k, o.at[1]], [o.at[0] - k, o.at[1]]];
}
export const roomAt = (m, p) => m.rooms.find((r) => !r.zone && inPoly(p, r.poly));
const accessPt = (f) => {
  const cx = f.x + f.w / 2, cy = f.y + f.d / 2, k = 0.5;
  return { N: [cx, f.y + f.d + k], S: [cx, f.y - k], E: [f.x + f.w + k, cy], W: [f.x - k, cy] }[f.face];
};

// 통행 그래프: 문·트임이 잇는 실의 짝. 바깥은 'out'
export function links(m) {
  const L = [];
  for (const o of m.ops.filter((o) => o.k !== 'win')) {
    const [p, q] = approach(m, o);
    if (!p) continue;
    const a = roomAt(m, p), b = roomAt(m, q);
    L.push([a ? a.key : 'out', b ? b.key : 'out', o.k]);
  }
  return L;
}

// ---- 검사 ----
export function check(m) {
  const bad = [];
  const nDoor = m.ops.filter((o) => o.k === 'door').length;
  for (const o of m.ops) {
    const host = hostOf(m, o);
    if (!host) { bad.push(`${o.k} (${o.at}) 가 벽 위에 없다`); continue; }
    if (o.k === 'door' && (o.w < DOOR[0] - 1e-9 || o.w > DOOR[1] + 1e-9)) bad.push(`문 폭 ${o.w} m (${o.at}) 가 ${DOOR[0]}~${DOOR[1]} 밖`);
    if (o.k === 'gap' && o.w < PASS - 1e-9) bad.push(`트임 폭 ${o.w} m (${o.at}) 가 ${PASS} 보다 좁다`);
    if (o.k !== 'door') continue;
    const g = doorGeom(m, o);
    for (const f of m.furn) if (convexHit(g.sector, rectPoly(f))) bad.push(`문 (${o.at}) 열림이 ${FURN[f.t]?.ko || f.t} (${f.x},${f.y}) 와 부딪친다`);
    const pts = [...g.arc, ...Array.from({ length: 6 }, (_, i) => [g.hinge[0] + ((g.open[0] - g.hinge[0]) * i) / 5, g.hinge[1] + ((g.open[1] - g.hinge[1]) * i) / 5])];
    for (const w of wallPieces(m)) {
      if (w.H === g.H && onWall(w, o.at)) continue;
      if (Math.abs(w.a[0] - o.at[0]) < 1e-6 && Math.abs(w.a[1] - o.at[1]) < 1e-6) continue;
      if (pts.some((p) => segDist(p, w.a, w.b) < w.t / 2 - 0.02)) { bad.push(`문 (${o.at}) 열림이 벽과 부딪친다`); break; }
    }
  }
  for (const f of m.furn) {
    const r = FURN[f.t];
    if (!r) { bad.push(`모르는 가구 ${f.t}`); continue; }
    const [s, l] = [Math.min(f.w, f.d), Math.max(f.w, f.d)];
    if (s < r.short[0] - 1e-9 || s > r.short[1] + 1e-9 || l < r.long[0] - 1e-9 || l > r.long[1] + 1e-9) bad.push(`${r.ko} ${f.w}×${f.d} 가 치수 범위 밖`);
    for (const w of wallPieces(m)) {
      const P = rectPoly(f);
      const inner = [[f.x + 0.02, f.y + 0.02], [f.x + f.w - 0.02, f.y + f.d - 0.02], [f.x + f.w / 2, f.y + f.d / 2]];
      if (inner.some((p) => segDist(p, w.a, w.b) < w.t / 2 - 0.01)) { bad.push(`${r.ko} (${f.x},${f.y}) 가 벽에 묻혔다`); break; }
    }
  }
  // 통로: 실마다 0.9 m 원이 문 앞에서 가구 앞까지 가나
  const pieces = wallPieces(m);
  for (const r of m.rooms) {
    if (r.out || r.zone) continue;
    const res = roomPass(m, r, pieces);
    bad.push(...res);
  }
  // 실마다 들어가는 길이 있나
  const L = links(m);
  for (const r of m.rooms) if (!r.out && !r.zone && !L.some(([a, b]) => a === r.key || b === r.key)) bad.push(`${r.name} 에 문·트임이 없다`);
  return { ok: bad.length === 0, bad, doors: nDoor, furn: m.furn.length };
}

function roomPass(m, r, pieces) {
  const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const nx = Math.ceil((Math.max(...xs) - x0) / STEP), ny = Math.ceil((Math.max(...ys) - y0) / STEP);
  const C = (i, j) => [x0 + (i + 0.5) * STEP, y0 + (j + 0.5) * STEP];
  const blocked = new Uint8Array(nx * ny);
  const near = pieces.filter((w) => Math.max(w.a[0], w.b[0]) > x0 - 1 && Math.min(w.a[0], w.b[0]) < x0 + nx * STEP + 1 && Math.max(w.a[1], w.b[1]) > y0 - 1 && Math.min(w.a[1], w.b[1]) < y0 + ny * STEP + 1);
  const fs = m.furn.filter((f) => f.x < x0 + nx * STEP && f.x + f.w > x0 && f.y < y0 + ny * STEP && f.y + f.d > y0);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = C(i, j);
    if (!inPoly(p, r.poly) || near.some((w) => segDist(p, w.a, w.b) < w.t / 2) || fs.some((f) => inRect(p, f))) blocked[j * nx + i] = 1;
  }
  // 막힌 칸 둘레에서 반지름 0.45 안을 "좁음"으로
  const R = PASS / 2 - STEP / 2, k = Math.ceil(R / STEP);
  const disk = [];
  for (let dj = -k; dj <= k; dj++) for (let di = -k; di <= k; di++) if (Math.hypot(di, dj) * STEP < R) disk.push([di, dj]);
  const tight = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!blocked[j * nx + i]) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const I = i + a, J = j + b; return I >= 0 && J >= 0 && I < nx && J < ny && !blocked[J * nx + I]; });
    if (!edge) { tight[j * nx + i] = 1; continue; }
    for (const [a, b] of disk) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < nx && J < ny) tight[J * nx + I] = 1; }
  }
  const cell = (p) => [Math.floor((p[0] - x0) / STEP), Math.floor((p[1] - y0) / STEP)];
  const okAt = (p) => { const [i, j] = cell(p); return i >= 0 && j >= 0 && i < nx && j < ny && !tight[j * nx + i]; };
  const starts = [];
  for (const o of m.ops.filter((o) => o.k !== 'win')) for (const p of approach(m, o)) if (roomAt(m, p) === r) starts.push({ p, o });
  const bad = [];
  if (!starts.length) return bad;
  for (const s of starts) if (!okAt(s.p)) bad.push(`${r.name}: 문 (${s.o.at}) 앞 통로가 ${PASS} m 보다 좁다`);
  const goods = starts.filter((s) => okAt(s.p));
  if (!goods.length) return bad;
  const seen = new Uint8Array(nx * ny);
  const [si, sj] = cell(goods[0].p);
  const q = [[si, sj]];
  seen[sj * nx + si] = 1;
  while (q.length) {
    const [i, j] = q.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const I = i + a, J = j + b;
      if (I < 0 || J < 0 || I >= nx || J >= ny || seen[J * nx + I] || tight[J * nx + I]) continue;
      seen[J * nx + I] = 1;
      q.push([I, J]);
    }
  }
  const reach = (p) => { const [i, j] = cell(p); return i >= 0 && j >= 0 && i < nx && j < ny && seen[j * nx + i]; };
  for (const s of goods.slice(1)) if (!reach(s.p)) bad.push(`${r.name}: 문 (${s.o.at}) 에서 다른 문으로 ${PASS} m 길이 없다`);
  for (const f of m.furn.filter((f) => f.face && roomAt(m, [f.x + f.w / 2, f.y + f.d / 2]) === r)) {
    const p = accessPt(f);
    if (!okAt(p)) bad.push(`${r.name}: ${FURN[f.t].ko} (${f.x},${f.y}) 앞이 ${PASS} m 보다 좁다`);
    else if (!reach(p)) bad.push(`${r.name}: ${FURN[f.t].ko} (${f.x},${f.y}) 에 문에서 닿지 못한다`);
  }
  return bad;
}

// ---- 도형 ----
const r2 = (v) => Math.round(v * 1000) / 1000;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
function furnShapes(f) {
  const out = [{ kind: 'polygon', points: P(rectPoly(f)), role: 'beyond' }];
  const L = (a, b) => out.push({ kind: 'polyline', points: P([a, b]), role: 'beyond' });
  if (f.t === 'bed') { // 베개 쪽(head): N/S/E/W, 없으면 긴 변 방향의 위·오른쪽
    const hd = f.head || (f.d > f.w ? 'N' : 'E');
    ({ N: () => L([f.x, f.y + f.d - 0.35], [f.x + f.w, f.y + f.d - 0.35]), S: () => L([f.x, f.y + 0.35], [f.x + f.w, f.y + 0.35]),
      E: () => L([f.x + f.w - 0.35, f.y], [f.x + f.w - 0.35, f.y + f.d]), W: () => L([f.x + 0.35, f.y], [f.x + 0.35, f.y + f.d]) })[hd]();
  }
  if (f.t === 'stair') {
    const n = Math.floor(Math.max(f.w, f.d) / 0.27);
    for (let i = 1; i < n; i++) f.d > f.w ? L([f.x, f.y + i * 0.27], [f.x + f.w, f.y + i * 0.27]) : L([f.x + i * 0.27, f.y], [f.x + i * 0.27, f.y + f.d]);
  }
  if (f.t === 'wc') out.push({ kind: 'circle', at: [r2(f.x + f.w / 2), r2(f.y + f.d / 2)], r: Math.min(f.w, f.d) / 2 - 0.04, role: 'beyond' });
  if (f.t === 'sofa' || f.t === 'bench') {
    const k = 0.2; // 등받이
    const side = { N: 'S', S: 'N', E: 'W', W: 'E' }[f.face];
    if (f.t === 'sofa') ({ S: () => L([f.x, f.y + k], [f.x + f.w, f.y + k]), N: () => L([f.x, f.y + f.d - k], [f.x + f.w, f.y + f.d - k]), W: () => L([f.x + k, f.y], [f.x + k, f.y + f.d]), E: () => L([f.x + f.w - k, f.y], [f.x + f.w - k, f.y + f.d]) })[side]?.();
  }
  return out;
}
function wallShape(w) {
  const t = w.t / 2;
  const [a, b] = [w.a, w.b];
  const pts = w.H ? [[Math.min(a[0], b[0]) - 0, a[1] - t], [Math.max(a[0], b[0]), a[1] - t], [Math.max(a[0], b[0]), a[1] + t], [Math.min(a[0], b[0]), a[1] + t]]
    : [[a[0] - t, Math.min(a[1], b[1])], [a[0] + t, Math.min(a[1], b[1])], [a[0] + t, Math.max(a[1], b[1])], [a[0] - t, Math.max(a[1], b[1])]];
  return { kind: 'polygon', points: P(pts), role: 'cut' };
}
// 벽 모서리가 빈틈없이 만나도록, 벽 조각을 끝에서 t/2 만큼 늘인다(개구부 쪽은 늘이지 않는다)
function grown(m, upto) {
  const ps = wallPieces(m, upto);
  return ps.map((w) => {
    const i = w.H ? 0 : 1, c = { ...w, a: [...w.a], b: [...w.b] };
    const lo = Math.min(w.a[i], w.b[i]), hi = Math.max(w.a[i], w.b[i]);
    const isOpen = (v) => m.ops.some((o) => o.s <= upto && onWall(w, [w.H ? v : w.a[0], w.H ? w.a[1] : v]) && Math.abs(Math.abs((w.H ? o.at[0] : o.at[1]) - v) - o.w / 2) < 1e-6);
    const ext = Math.max(...ps.filter((q) => q.H !== w.H).map((q) => q.t / 2), 0);
    const lo2 = isOpen(lo) ? lo : lo - ext, hi2 = isOpen(hi) ? hi : hi + ext;
    c.a[i] = lo2; c.b[i] = hi2;
    return c;
  });
}
export function shapes(m, step, o = {}) {
  const sh = [];
  const newRole = (s) => (o.noZone || step >= 3 || s !== step ? 'space' : 'zone');
  for (const r of m.rooms.filter((r) => r.s <= step && !r.hide)) sh.push({ kind: 'polygon', points: P(r.poly), role: r.out ? 'ghost' : newRole(r.s), ...(o.labels === false ? {} : { label: r.name }), ...(r.at ? { labelAt: r.at } : {}) });
  for (const mk of m.marks.filter((k) => k.s <= step && (k.only === undefined || k.only === step))) { const { s, only, ...rest } = mk; sh.push(rest); }
  for (const w of grown(m, step)) sh.push(wallShape(w));
  for (const op of m.ops.filter((k) => k.s <= step)) {
    const w = hostOf(m, op);
    if (!w) continue;
    const H = horiz(w), t = w.t / 2, [x, y] = op.at, h = op.w / 2;
    if (op.k === 'win') {
      const pts = H ? [[x - h, y - t], [x + h, y - t], [x + h, y + t], [x - h, y + t]] : [[x - t, y - h], [x + t, y - h], [x + t, y + h], [x - t, y + h]];
      sh.push({ kind: 'polygon', points: P(pts), role: 'opening' });
      sh.push({ kind: 'polyline', points: P(H ? [[x - h, y], [x + h, y]] : [[x, y - h], [x, y + h]]), role: 'opening' });
    } else if (op.k === 'door') {
      const g = doorGeom(m, op);
      sh.push({ kind: 'polyline', points: P([g.hinge, g.open]), role: 'opening' });
      sh.push({ kind: 'polyline', points: P(g.arc), role: 'note' });
    }
  }
  for (const f of m.furn.filter((k) => k.s <= step)) sh.push(...furnShapes(f));
  return sh;
}
// 관계 그래프 칸: 벽은 흐리게, 실 자리에 점, 바람마다 선
export function graphShapes(m) {
  const sh = [];
  for (const w of grown(m, 3)) sh.push({ ...wallShape(w), role: 'ghost' });
  const at = (k) => m.nodes[k] || (() => { const r = m.rooms.find((r) => r.key === k); if (!r) throw new Error(`${m.id}: 그래프 노드 ${k} 없음`); return r.at || [r.poly.reduce((a, p) => a + p[0], 0) / r.poly.length, r.poly.reduce((a, p) => a + p[1], 0) / r.poly.length]; })();
  for (const e of m.edges) {
    const A = at(e.a), B = at(e.b);
    if (e.k === '옆에') sh.push({ kind: 'polyline', points: P([A, B]), role: 'accent' });
    if (e.k === '보이게') sh.push({ kind: 'polyline', points: P([A, B]), role: 'axis' });
    if (e.k === '떨어져') sh.push({ kind: 'polyline', points: P([A, B]), role: 'note' }, { kind: 'text', at: P([[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]])[0], text: '×', role: 'note' });
    if (e.k === '거쳐서') sh.push({ kind: 'arrow', points: P([A, at(e.via), B]), role: 'accent' });
  }
  const keys = [...new Set(m.edges.flatMap((e) => [e.a, e.b, e.via].filter(Boolean)))];
  for (const k of keys) sh.push({ kind: 'dot', at: P([at(k)])[0], text: m.rooms.find((r) => r.key === k)?.name || k, role: 'note' });
  return sh;
}
export const area = (poly) => Math.abs(poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
