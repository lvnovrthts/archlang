// #130 작은 투영기: 축에 나란한 상자들을 평행 투영(액소노)이나 원근 투영으로 그려 보고서 도형(polygon·polyline)으로 바꾼다.
// 가려진 것은 그리지 않는다(D-002). 방법:
//  1) 뒷면 버리기: 카메라를 등진 면은 버린다.
//  2) 화가 순서: 투영이 겹치는 상자 쌍마다 갈라 놓는 축을 찾아 먼 상자를 먼저 칠한다(위상 정렬).
//  3) 역할 순서 검사: 빌더는 role 순서(DRAW_ORDER)로 다시 줄을 세우므로, 화가 순서와 role 순서가 어긋나는 면 쌍이
//     화면에서 겹치면 오류로 멈춘다(조용히 틀린 그림을 내지 않는다).
//  4) 선만 그리는 그림체는 면의 모서리를 앞에 있는 면들로 잘라 보이는 토막만 남긴다.
// 좌표 m, z 위. 외부 의존성 없음.

export const DRAW_ORDER = ['grid', 'mass', 'space', 'zone', 'ghost', 'beyond', 'hidden', 'opening', 'cut', 'axis', 'accent', 'note'];
const EPS = 1e-6;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const r3 = (v) => Math.round(v * 1000) / 1000;

// 상자: { min:[x,y,z], max:[x,y,z], role, cut: ['-y'] (절단면으로 칠할 면), faceRole: { '+z': 'zone' }, label }
export const box = (min, max, role = 'mass', more = {}) => ({ min, max, role, ...more });

// 여섯 면: 바깥을 향한 법선과 네 꼭짓점
function faces(b) {
  const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max;
  return [
    ['-x', [-1, 0, 0], [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]],
    ['+x', [1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]],
    ['-y', [0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
    ['+y', [0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
    ['-z', [0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]],
    ['+z', [0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
  ];
}

// 카메라. ortho: dir = 장면에서 카메라 쪽 방향. persp: eye, target, f(초점 거리, 화면 단위)
export function camera(c) {
  if (c.type === 'ortho') {
    const v = norm(c.dir);
    const right = norm([-v[1], v[0], 0]);
    const up = norm(sub([0, 0, 1], v.map((x) => x * v[2])));
    return { ...c, v, project: (p) => [dot(p, right), dot(p, up)], faces: (n) => dot(n, v) > EPS, side: (i) => Math.sign(v[i]) };
  }
  const fwd = norm(sub(c.target, c.eye));
  const right = norm(cross(fwd, [0, 0, 1]));
  const up = cross(right, fwd);
  const f = c.f || 1;
  return {
    ...c,
    project: (p) => { const d = sub(p, c.eye); const z = dot(d, fwd); if (z <= 0.1) throw new Error('카메라 뒤의 점'); return [(f * dot(d, right)) / z, (f * dot(d, up)) / z]; },
    facesAt: (n, p) => dot(n, sub(c.eye, p)) > EPS,
    eye: c.eye,
  };
}

// 볼록 다각형 둘이 화면에서 넓이를 가지고 겹치나(분리축 정리, tol 만큼 파고들어야 겹침)
export function overlap(A, B, tol = 1e-3) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const n = [-(b[1] - a[1]), b[0] - a[0]];
    const l = Math.hypot(...n); if (l < EPS) continue;
    const pa = A.map((p) => (p[0] * n[0] + p[1] * n[1]) / l), pb = B.map((p) => (p[0] * n[0] + p[1] * n[1]) / l);
    if (Math.max(...pa) - tol <= Math.min(...pb) || Math.max(...pb) - tol <= Math.min(...pa)) return false;
  }
  return true;
}
const hull = (pts) => { // 볼록 껍질(단조 사슬)
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && c(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length >= 2 && c(hi.at(-2), hi.at(-1), q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
};

// 상자 A 가 B 보다 멀면 true(먼저 칠한다). 갈라 놓는 축에서 카메라 반대쪽에 있는 것이 멀다
function behind(A, B, cam) {
  for (let i = 0; i < 3; i++) {
    if (A.max[i] <= B.min[i] + EPS) { const s = cam.type === 'ortho' ? cam.side(i) : Math.sign(cam.eye[i] - A.max[i]); if (s > 0) return true; if (s < 0) return false; }
    if (B.max[i] <= A.min[i] + EPS) { const s = cam.type === 'ortho' ? cam.side(i) : Math.sign(cam.eye[i] - B.max[i]); if (s > 0) return false; if (s < 0) return true; }
  }
  return null; // 서로 파고든 상자: 모형을 고쳐야 한다
}

// 상자 목록 → 화가 순서로 늘어선 보이는 면 [{ pts(2D), role, label, key }]
export function render(boxes, camSpec, { name = '' } = {}) {
  const cam = camera(camSpec);
  const items = boxes.map((b, k) => {
    const fs = faces(b).filter(([, n, q]) => (cam.type === 'ortho' ? cam.faces(n) : cam.facesAt(n, q[0])));
    const poly = fs.map(([id, , q]) => ({ id, pts: q.map(cam.project) }));
    return { b, k, poly, hull: hull(poly.flatMap((p) => p.pts)) };
  });
  // 위상 정렬: 겹치는 쌍만 순서를 건다
  const n = items.length, after = items.map(() => []), indeg = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (!overlap(items[i].hull, items[j].hull)) continue;
    const r = behind(items[i].b, items[j].b, cam);
    if (r === null) throw new Error(`${name}: 상자 ${i} 와 ${j} 가 서로 파고든다`);
    const [a, c] = r ? [i, j] : [j, i];
    after[a].push(c); indeg[c]++;
  }
  const order = [], ready = items.map((_, i) => i).filter((i) => !indeg[i]);
  while (ready.length) { const i = ready.shift(); order.push(i); for (const j of after[i]) if (!--indeg[j]) ready.push(j); }
  if (order.length !== n) throw new Error(`${name}: 화가 순서에 고리가 있다`);
  const out = [];
  for (const i of order) {
    const { b, poly } = items[i];
    for (const p of poly) out.push({ pts: p.pts, role: (b.cut || []).includes(p.id) ? 'cut' : (b.faceRole || {})[p.id] || b.role, box: i, floor: b.floor, part: b.part });
  }
  return out;
}

// 역할 순서 검사: 화가 순서로 앞인 면이 빌더에서 먼저 칠해지면(role 이 더 앞) 그리고 겹치면 틀린 그림이다
export function roleConflicts(faceList) {
  const bad = [];
  for (let i = 0; i < faceList.length; i++) for (let j = i + 1; j < faceList.length; j++) {
    const a = faceList[i], b = faceList[j]; // a 가 멀다(먼저 칠해야 한다)
    if (DRAW_ORDER.indexOf(a.role) > DRAW_ORDER.indexOf(b.role) && overlap(a.pts, b.pts)) bad.push([i, j, a.role, b.role]);
  }
  return bad;
}

// 선분을 볼록 다각형 안쪽(경계는 밖으로 친다)에서 잘라 내고 남은 토막들
function clipOut(seg, P) {
  let lo = 0, hi = 1; const [a, b] = seg, d = [b[0] - a[0], b[1] - a[1]];
  // 다각형 방향을 반시계로
  const area = P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0);
  const Q = area < 0 ? [...P].reverse() : P;
  for (let i = 0; i < Q.length; i++) {
    const p = Q[i], q = Q[(i + 1) % Q.length];
    const nx = -(q[1] - p[1]), ny = q[0] - p[0], l = Math.hypot(nx, ny); if (l < EPS) continue;
    // 안쪽: (x - p)·n > tol
    const num = ((a[0] - p[0]) * nx + (a[1] - p[1]) * ny) / l - 1e-4, den = (d[0] * nx + d[1] * ny) / l;
    if (Math.abs(den) < EPS) { if (num <= 0) return [seg]; continue; }
    const t = -num / den;
    if (den > 0) lo = Math.max(lo, t); else hi = Math.min(hi, t);
    if (lo >= hi) return [seg];
  }
  const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t];
  const res = [];
  if (lo > 1e-6) res.push([a, at(lo)]);
  if (hi < 1 - 1e-6) res.push([at(hi), b]);
  return res;
}

// 보이는 모서리: 각 면의 테두리를 화가 순서로 뒤(=앞에 있는) 면들로 잘라 낸다. 같은 상자의 이웃 면은 경계만 닿으므로 남는다
export function visibleEdges(faceList, { min = 0.05 } = {}) {
  const segs = [];
  faceList.forEach((f, i) => {
    for (let k = 0; k < f.pts.length; k++) {
      let parts = [[f.pts[k], f.pts[(k + 1) % f.pts.length]]];
      for (let j = i + 1; j < faceList.length && parts.length; j++) parts = parts.flatMap((s) => clipOut(s, faceList[j].pts));
      segs.push(...parts.filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > min));
    }
  });
  // 겹치는 같은 선분은 하나로
  const key = ([p, q]) => [p, q].map((v) => v.map((x) => x.toFixed(2)).join(',')).sort().join('|');
  const seen = new Set();
  return segs.filter((s) => { const k = key(s); if (seen.has(k)) return false; seen.add(k); return true; });
}

// 화면 좌표를 패널 좌표(왼쪽 아래 0,0)로 옮기는 상자
export function frame(list, pad = 1) {
  const xs = list.flatMap((p) => p.map((q) => q[0])), ys = list.flatMap((p) => p.map((q) => q[1]));
  return { x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + 2 * pad, h: Math.max(...ys) - Math.min(...ys) + 2 * pad };
}
