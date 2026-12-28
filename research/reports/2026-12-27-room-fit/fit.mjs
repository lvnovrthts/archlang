// #125 방 풀기 계산기 v0. 방(직사각형, 문, 창)과 기물 목록을 넣으면
// 놓는 방법의 수(여유), 남는 바닥, 문에서 쓰는 자리까지의 길을 낸다. Node 22, 외부 의존성 없음.
// 좌표: m, 방은 [0,W]×[0,D]. 벽 번호 0 아래(y=0) 1 오른쪽(x=W) 2 위(y=D) 3 왼쪽(x=0).
// 기물의 지역 좌표: t = 벽을 따라, s = 벽에서 안쪽으로. 몸체 (t, off, t+w, off+d).
// 겹침(ADR-0068 D-215): 몸체∩몸체, 몸체∩문 열림, 몸체∩남의 쓰는 자리 = 불가. 쓰는 자리끼리, 쓰는 자리∩문 열림 = 불편.
// 같은 share 이름의 쓰는 자리끼리는 겹쳐도 불편으로 세지 않는다(한 사람이 쓰는 작업 통로, 지게차 통로).
const EPS = 1e-6;
export const r3 = (v) => Math.round(v * 1000) / 1000;

const ov = (a, b) => a[0] < b[2] - EPS && b[0] < a[2] - EPS && a[1] < b[3] - EPS && b[1] < a[3] - EPS;
export const overlap = ov;
const area = (a) => (a[2] - a[0]) * (a[3] - a[1]);
const inside = (a, W, D) => a[0] > -EPS && a[1] > -EPS && a[2] < W + EPS && a[3] < D + EPS;

// 지역 사각형 → 방 좌표
export function toRoom(wall, W, D, [a, b, c, e]) {
  if (wall === 0) return [a, b, c, e].map(r3);
  if (wall === 2) return [W - c, D - e, W - a, D - b].map(r3);
  if (wall === 1) return [W - e, a, W - b, c].map(r3);
  return [b, a, e, c].map(r3); // wall 3
}
const wallLen = (wall, W, D) => (wall % 2 === 0 ? W : D);
const wallDepth = (wall, W, D) => (wall % 2 === 0 ? D : W);

// 쓰는 자리: side front/back/left/right, depth
function useRect(side, depth, t, off, w, d) {
  if (side === 'front') return [t, off + d, t + w, off + d + depth];
  if (side === 'back') return [t, off - depth, t + w, off];
  if (side === 'left') return [t - depth, off, t, off + d];
  return [t + w, off, t + w + depth, off + d]; // right
}

export function doorRects(room) {
  const { W, D, door } = room;
  const opening = toRoom(door.wall, W, D, [door.at, 0, door.at + door.w, 0.001]);
  const swing = door.swing === false ? null : toRoom(door.wall, W, D, [door.at, 0, door.at + door.w, door.w]);
  return { opening, swing };
}

// 기물 하나의 후보 자리
export function candidates(room, fx, step0 = 0.1) {
  const step = fx.step || step0;
  const { W, D } = room;
  const { swing } = doorRects(room);
  const out = [];
  const forms = fx.forms || [{ w: fx.w, d: fx.d, use: fx.use || [] }];
  for (const wall of fx.walls || [0, 1, 2, 3]) {
    const L = wallLen(wall, W, D), P = wallDepth(wall, W, D);
    forms.forEach((f, fi) => {
      const [o0, o1] = fx.off || [0, 0];
      for (let off = o0; off <= o1 + EPS && off + f.d <= P + EPS; off = r3(off + step)) {
        const ts = [];
        if (fx.t) ts.push(fx.t);
        else { for (let t = 0; t <= L - f.w + EPS; t = r3(t + step)) ts.push(t); if (L - f.w > EPS && !ts.some((v) => Math.abs(v - (L - f.w)) < EPS)) ts.push(r3(L - f.w)); }
        for (const t of ts) {
          if (t + f.w > L + EPS) continue;
          const body = fx.void ? null : toRoom(wall, W, D, [t, off, t + f.w, off + f.d]);
          if (fx.float && off > EPS && off < fx.float - EPS) continue; // 띄우면 뒤에 지나는 길을 둔다
          const zones = (f.use || []).map((u) => ({ rect: toRoom(wall, W, D, useRect(u.side, u.depth, t, off, f.w, f.d)), share: u.share || null, hard: !!u.hard }));
          if (fx.float && off > EPS) zones.push({ rect: toRoom(wall, W, D, [t, 0, t + f.w, off]), share: 'walk', hard: false });
          if (fx.void) zones.push({ rect: toRoom(wall, W, D, [t, off, t + f.w, off + f.d]), share: null, hard: true, void: true });
          if (zones.some((z) => !inside(z.rect, W, D))) continue;
          if (body && swing && ov(body, swing)) continue; // 몸체∩문 = 불가
          if (body && fx.tall && off < EPS && (room.windows || []).some((wn) => wn.wall === wall && t < wn.to - EPS && wn.from < t + f.w - EPS)) continue; // 키 큰 기물은 창을 막지 않는다
          out.push({ fx: fx.id, grp: fx.grp, wall, form: fi, t, off, w: f.w, d: f.d, body, zones });
        }
      }
    });
  }
  return out;
}

// 두 자리의 관계 검사(관계표의 다섯 가운데 계산에 쓰는 셋)
function gapAlong(a, b) { // 몸체 사이 틈(축 하나)과 옆 겹침 길이
  const gx = Math.max(a[0] - b[2], b[0] - a[2]), gy = Math.max(a[1] - b[3], b[1] - a[3]);
  const ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), oy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return { gx, gy, ox, oy };
}
export function relOk(rel, A, B) {
  const a = A.body || A.zones[0].rect, b = B.body || B.zones[0].rect;
  const { gx, gy, ox, oy } = gapAlong(a, b);
  if (rel.kind === '마주봄') { // 앞이 서로 마주한다: 벽이 맞은편, 옆 겹침이 짧은 쪽 폭의 절반 이상, 틈이 범위 안
    if ((A.wall + 2) % 4 !== B.wall) return false;
    const vertical = A.wall % 2 === 0, gap = vertical ? gy : gx, lap = vertical ? ox : oy;
    return lap >= Math.min(A.w, B.w) / 2 - EPS && gap >= rel.gap[0] - EPS && gap <= rel.gap[1] + EPS;
  }
  if (rel.kind === '이어짐') { // 몸체가 맞닿고 맞닿은 길이가 깊이 이상
    const touch = (Math.abs(gx) < 0.001 && oy >= Math.min(A.d, B.d) - 0.001) || (Math.abs(gy) < 0.001 && ox >= Math.min(A.d, B.d) - 0.001);
    return touch && (!rel.turn || A.wall !== B.wall);
  }
  if (rel.kind === '나란함') { // 같은 쪽을 보고 옆으로 놓인다
    if (A.wall !== B.wall) return false;
    const vertical = A.wall % 2 === 0, gap = vertical ? gx : gy;
    return gap >= rel.gap[0] - EPS && gap <= rel.gap[1] + EPS;
  }
  return true;
}

// 두 자리의 겹침: 'no' 불가, 아니면 불편 건수
function pair(A, B) {
  if (A.body && B.body && ov(A.body, B.body)) return 'no';
  if (A.grp && A.grp === B.grp) return 0; // 한 묶음 안은 묶음 규칙(관계)이 정한다
  for (const z of B.zones) if (A.body && ov(A.body, z.rect)) return 'no';
  for (const z of A.zones) if (B.body && ov(B.body, z.rect)) return 'no';
  let soft = 0;
  for (const za of A.zones) for (const zb of B.zones) {
    if (!ov(za.rect, zb.rect)) continue;
    if (za.void || zb.void) continue; // 비움은 쓰는 자리와 겹쳐도 된다(ADA 304.4)
    if (za.share && za.share === zb.share) continue;
    soft++;
  }
  return soft;
}

// 길: 지름 2r 의 사람(또는 수레)이 문에서 들어와 닿는 중심 자리. 격자 res.
export function pathField(room, placed, opt = {}) {
  const { W, D } = room, res = opt.res || 0.05, r = opt.r ?? 0.3, tol = opt.tol ?? 0.03;
  const nx = Math.round(W / res), ny = Math.round(D / res), N = nx * ny;
  const bodies = placed.filter((p) => p.body).map((p) => p.body);
  const { opening } = doorRects(room);
  const dw = room.door.wall;
  const ok = new Uint8Array(N);
  const need = r - tol;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * res, y = (j + 0.5) * res;
    // 벽까지(문 벽의 문 구간은 열려 있다)
    const inDoorSpan = dw % 2 === 0 ? x > opening[0] + need && x < opening[2] - need : y > opening[1] + need && y < opening[3] - need;
    const dWall = [y, W - x, D - y, x].map((v, k) => (k === dw && inDoorSpan ? 9 : v));
    if (Math.min(...dWall) < need) continue;
    let good = true;
    for (const b of bodies) {
      const dx = Math.max(b[0] - x, 0, x - b[2]), dy = Math.max(b[1] - y, 0, y - b[3]);
      if (dx * dx + dy * dy < need * need) { good = false; break; }
    }
    if (good) ok[j * nx + i] = 1;
  }
  // 씨앗: 문 구간 안, 문 벽에서 res 이내의 칸(사람이 문턱에 선 자리)
  const dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
  const heap = [];
  const push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (!ok[k]) continue;
    const x = (i + 0.5) * res, y = (j + 0.5) * res;
    const dWall = [y, W - x, D - y, x][dw];
    const span = dw % 2 === 0 ? x > opening[0] && x < opening[2] : y > opening[1] && y < opening[3];
    if (span && dWall < res) { dist[k] = 0; push(k, 0); }
  }
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue;
    const i = k % nx, j = (k / nx) | 0;
    for (const [di, dj, c] of nb) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const q = b * nx + a; if (!ok[q]) continue;
      if (di && dj && (!ok[j * nx + a] || !ok[b * nx + i])) continue;
      const nd = d + c * res; if (nd < dist[q]) { dist[q] = nd; prev[q] = k; push(q, nd); }
    }
  }
  return { nx, ny, res, r, ok, dist, prev };
}

// 쓰는 자리마다 문에서의 길이(중심이 자리 안에 들어오는 가장 가까운 칸)
export function reachZones(field, placed) {
  const { nx, ny, res, dist } = field, out = [];
  for (const p of placed) for (const z of p.zones) {
    if (z.share === 'aisle-only') continue;
    let best = Infinity, bk = -1;
    const [x0, y0, x1, y1] = z.rect;
    for (let j = Math.max(0, Math.floor(y0 / res)); j < Math.min(ny, Math.ceil(y1 / res)); j++) for (let i = Math.max(0, Math.floor(x0 / res)); i < Math.min(nx, Math.ceil(x1 / res)); i++) {
      const x = (i + 0.5) * res, y = (j + 0.5) * res;
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const k = j * nx + i; if (dist[k] < best) { best = dist[k]; bk = k; }
    }
    out.push({ fx: p.fx, len: best, cell: bk, void: !!z.void });
  }
  return out;
}

export function tracePath(field, k) {
  const pts = [];
  for (let c = k; c >= 0; c = field.prev[c]) pts.push([r3(((c % field.nx) + 0.5) * field.res), r3((((c / field.nx) | 0) + 0.5) * field.res)]);
  return pts.reverse().filter((p, i, a) => i === 0 || i === a.length - 1 || i % 4 === 0);
}

// 바닥 셈: 몸체, 쓰는 자리, 문 열림, 남는 바닥(어디에도 안 든 바닥), 걸어 닿는 바닥
export function floorTally(room, placed, field) {
  const { W, D } = room, res = 0.05, nx = Math.round(W / res), ny = Math.round(D / res);
  const { swing } = doorRects(room);
  let body = 0, use = 0, door = 0, free = 0, walk = 0;
  const fr = field.res, rr = field.r, R = Math.ceil(rr / fr);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * res, y = (j + 0.5) * res, pt = [x, y, x, y];
    const inR = (a) => x > a[0] && x < a[2] && y > a[1] && y < a[3];
    const isBody = placed.some((p) => p.body && inR(p.body));
    if (isBody) { body++; continue; }
    // 걸어 닿음: 반지름 r 안에 닿는 중심 칸이 있다
    const ci = Math.floor(x / fr), cj = Math.floor(y / fr); let w = false;
    for (let b = cj - R; b <= cj + R && !w; b++) for (let a = ci - R; a <= ci + R && !w; a++) {
      if (a < 0 || b < 0 || a >= field.nx || b >= field.ny) continue;
      const k = b * field.nx + a; if (!Number.isFinite(field.dist[k])) continue;
      const cx = (a + 0.5) * fr, cy = (b + 0.5) * fr; if ((cx - x) ** 2 + (cy - y) ** 2 <= rr * rr) w = true;
    }
    if (w) walk++;
    if (placed.some((p) => p.zones.some((z) => inR(z.rect)))) use++;
    else if (swing && inR(swing)) door++;
    else free++;
    void pt;
  }
  const a = res * res;
  return { floor: r3(W * D), body: r3(body * a), use: r3(use * a), door: r3(door * a), free: r3(free * a), walk: r3(walk * a) };
}

// 방 풀기. fixtures 순서대로 깊이 우선으로 놓는다. anchor 가 있는 기물은 앞 기물에 기대 후보를 만든다.
export function solve(room, fixtures, opt = {}) {
  const step = opt.step || 0.1, sample = opt.sample || 40, need = opt.need || 1, rels = opt.rels || [];
  const pathOpt = { r: opt.r ?? 0.3, res: opt.res || 0.05 };
  const C = fixtures.map((f) => (f.anchor ? null : candidates(room, f, step)));
  if (C.some((c, i) => c && !c.length && !fixtures[i].anchor)) return { ways: 0, combos: 0, signatures: [], best: null, why: '놓을 자리 없음' };
  const idx = Object.fromEntries(fixtures.map((f, i) => [f.id, i]));
  const bySig = new Map(); let combos = 0;
  const cap = opt.cap || 200000;
  const cur = [];
  const anchorCands = (f, A) => { // 앞 기물 A 앞에 틈 gap, 가운데 맞춤
    const out = [];
    for (let g = f.anchor.gap[0]; g <= f.anchor.gap[1] + EPS; g = r3(g + step)) {
      const t = r3(A.t + (A.w - f.w) / 2), off = r3(A.off + A.d + g);
      const P = wallDepth(A.wall, room.W, room.D);
      if (off + f.d > P + EPS) continue;
      const body = toRoom(A.wall, room.W, room.D, [t, off, t + f.w, off + f.d]);
      const zones = (f.use || []).map((u) => ({ rect: toRoom(A.wall, room.W, room.D, useRect(u.side, u.depth, t, off, f.w, f.d)), share: u.share || null }));
      if (zones.some((z) => !inside(z.rect, room.W, room.D))) continue;
      const { swing } = doorRects(room); if (swing && ov(body, swing)) continue;
      out.push({ fx: f.id, wall: A.wall, form: 0, t, off, w: f.w, d: f.d, body, zones });
    }
    return out;
  };
  const softOf = (list) => { let s = 0; const { swing } = doorRects(room); for (const p of list) for (const z of p.zones) if (swing && ov(z.rect, swing) && !z.void) s++; return s; };
  let stop = false;
  (function dfs(k, soft) {
    if (stop) return;
    if (k === fixtures.length) {
      combos++; if (combos > cap) { stop = true; return; }
      const sig = cur.map((p, i) => p.wall + (p.form && !fixtures[i].formsAreSizes ? `.${p.form}` : '')).join('-');
      if (!bySig.has(sig)) bySig.set(sig, []);
      const L = bySig.get(sig); if (L.length < 4000) L.push({ list: cur.slice(), soft: soft + softOf(cur) });
      return;
    }
    const f = fixtures[k];
    const list = f.anchor ? anchorCands(f, cur[idx[f.anchor.to]]) : C[k];
    for (const c of list) {
      if (f.after != null && cur[idx[f.after]] && (c.off < cur[idx[f.after]].off - EPS || (c.wall !== cur[idx[f.after]].wall))) continue; // 같은 기물 여럿: 순서를 정해 같은 배치를 한 번만 센다
      let s = soft, bad = false;
      for (const p of cur) { const q = pair(p, c); if (q === 'no') { bad = true; break; } s += q; }
      if (bad) continue;
      for (const rel of rels) {
        const ia = idx[rel.a], ib = idx[rel.b];
        if (Math.max(ia, ib) !== k) continue;
        const A = ia === k ? c : cur[ia], B = ib === k ? c : cur[ib];
        if (!relOk(rel, A, B)) { bad = true; break; }
      }
      if (bad) continue;
      cur.push(c); dfs(k + 1, s); cur.pop();
    }
  })(0, 0);
  // 서명(기물마다 어느 벽·어느 꼴)마다 길을 표본 검사한다
  const signatures = [];
  for (const [sig, L] of bySig) {
    L.sort((a, b) => a.soft - b.soft);
    const stride = Math.max(1, Math.floor(L.length / sample));
    let found = [];
    for (let i = 0; i < L.length && found.length < need; i += stride) {
      const field = pathField(room, L[i].list, pathOpt);
      const reach = reachZones(field, L[i].list);
      if (reach.every((z) => Number.isFinite(z.len))) found.push({ ...L[i], reach, field });
    }
    if (found.length) {
      found.sort((a, b) => a.soft - b.soft || Math.max(...a.reach.map((z) => z.len)) - Math.max(...b.reach.map((z) => z.len)));
      signatures.push({ sig, combos: L.length, ...found[0] });
    }
  }
  signatures.sort((a, b) => a.soft - b.soft || Math.max(...a.reach.map((z) => z.len)) - Math.max(...b.reach.map((z) => z.len)));
  const best = signatures[0] || null;
  return { ways: signatures.length, waysEasy: signatures.filter((s) => s.soft === 0).length, combos, signatures, best, capped: stop };
}

// 결과를 짧게(그림·표용)
export function brief(room, res, opt = {}) {
  if (!res.best) return { W: room.W, D: room.D, ways: 0, waysEasy: 0, combos: res.combos };
  const b = res.best;
  const tally = floorTally(room, b.list, b.field);
  return {
    W: room.W, D: room.D, ways: res.ways, waysEasy: res.waysEasy, combos: res.combos, soft: b.soft, sig: b.sig,
    path: b.reach.map((z) => ({ fx: z.fx, len: r3(z.len) })), pathMax: r3(Math.max(...b.reach.map((z) => z.len))),
    tally, placed: b.list.map((p) => ({ fx: p.fx, wall: p.wall, t: p.t, off: p.off, body: p.body, zones: p.zones.map((z) => z.rect) })),
    lines: opt.lines ? b.reach.filter((z) => z.cell >= 0).map((z) => ({ fx: z.fx, pts: tracePath(b.field, z.cell) })) : undefined,
  };
}
