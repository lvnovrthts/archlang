// #106 평면 기하 도구: 회전, 꺾은선 띄우기(맞댄 모서리), 볼록 다각형 자르기, 안팎 판정, 격자 비교.
// 좌표는 m, y 위쪽이 +. 외부 의존성 없음.

export const rad = (deg) => (deg * Math.PI) / 180;
export const r2 = (x) => Math.round(x * 100) / 100;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const len = (a) => Math.hypot(a[0], a[1]);
export const unit = (a) => mul(a, 1 / len(a));
export const dirOf = (deg) => [Math.cos(rad(deg)), Math.sin(rad(deg))];
export const rot = (p, deg, c = [0, 0]) => {
  const [x, y] = sub(p, c), cs = Math.cos(rad(deg)), sn = Math.sin(rad(deg));
  return [c[0] + x * cs - y * sn, c[1] + x * sn + y * cs];
};
export const leftN = (u) => [-u[1], u[0]];

export function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}
export const ccw = (poly) => (area(poly) < 0 ? [...poly].reverse() : poly);

// 두 직선(점 + 방향)의 교점
export function meet(p, u, q, v) {
  const d = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(d) < 1e-12) return null;
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
  return add(p, mul(u, t));
}

// 꺾은선을 왼쪽으로 d 만큼 띄운 선. 꺾인 자리는 두 띄운 선이 만나는 점(맞댄 모서리), 두 끝은 수직으로 띄운다.
export function offsetPolyline(pts, d) {
  const n = pts.length, out = [];
  const segU = pts.slice(0, -1).map((p, i) => unit(sub(pts[i + 1], p)));
  for (let i = 0; i < n; i++) {
    if (i === 0) out.push(add(pts[0], mul(leftN(segU[0]), d)));
    else if (i === n - 1) out.push(add(pts[i], mul(leftN(segU[i - 1]), d)));
    else {
      const a = add(pts[i], mul(leftN(segU[i - 1]), d)), b = add(pts[i], mul(leftN(segU[i]), d));
      out.push(meet(a, segU[i - 1], b, segU[i]) ?? a);
    }
  }
  return out;
}

// 점이 다각형 안에 있나(반직선 교차 수)
export function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const insideAny = (p, polys) => polys.some((q) => inside(p, q));

// 볼록 다각형 clip 으로 subject 를 자른다(서덜랜드-호지먼). 둘 다 볼록이면 결과는 교집합.
export function clipConvex(subject, clip) {
  let out = ccw(subject);
  const C = ccw(clip);
  for (let i = 0; i < C.length && out.length; i++) {
    const a = C[i], b = C[(i + 1) % C.length];
    const isIn = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-9;
    const inp = out;
    out = [];
    for (let k = 0; k < inp.length; k++) {
      const P = inp[k], Q = inp[(k + 1) % inp.length];
      const pin = isIn(P), qin = isIn(Q);
      if (pin) out.push(P);
      if (pin !== qin) out.push(meet(P, sub(Q, P), a, sub(b, a)));
    }
  }
  return out.length >= 3 && Math.abs(area(out)) > 1e-6 ? out : null;
}

const bbox = (polys) => {
  const xs = polys.flat().map((p) => p[0]), ys = polys.flat().map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

// 두 다각형 묶음(각각 합집합)의 대칭차 넓이를 격자 표본으로 잰다. step 칸의 가운데 점을 본다.
export function rasterDiff(A, B, step = 0.1) {
  const [x0, y0, x1, y1] = bbox([...A, ...B]);
  let n = 0, nA = 0, nB = 0, oA = 0, oB = 0;
  for (let x = x0 + step / 2; x < x1; x += step)
    for (let y = y0 + step / 2; y < y1; y += step) {
      const a = insideAny([x, y], A), b = insideAny([x, y], B);
      if (a) nA++;
      if (b) nB++;
      if (a !== b) { n++; if (a) oA++; else oB++; }
    }
  const c = step * step;
  const k = (v) => Math.round(v * c * 100) / 100;
  return { diff: k(n), onlyA: k(oA), onlyB: k(oB), areaA: Math.round(nA * c), areaB: Math.round(nB * c) };
}

// 다각형 묶음의 합집합을 격자 표본으로 칠하고 이어진 덩어리 수를 센다(4-이웃).
export function components(polys, step = 0.25) {
  if (!polys.length) return 0;
  const [x0, y0, x1, y1] = bbox(polys);
  const W = Math.ceil((x1 - x0) / step) + 2, H = Math.ceil((y1 - y0) / step) + 2;
  const g = new Uint8Array(W * H);
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) if (insideAny([x0 + (i - 0.5) * step, y0 + (j - 0.5) * step], polys)) g[i + j * W] = 1;
  let n = 0;
  for (let s = 0; s < W * H; s++) {
    if (g[s] !== 1) continue;
    n++;
    const st = [s];
    g[s] = 2;
    while (st.length) {
      const k = st.pop(), i = k % W, j = (k - i) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const m = a + b * W;
        if (g[m] === 1) { g[m] = 2; st.push(m); }
      }
    }
  }
  return n;
}

export const roundPoly = (poly) => poly.map(([x, y]) => [r2(x), r2(y)]);
