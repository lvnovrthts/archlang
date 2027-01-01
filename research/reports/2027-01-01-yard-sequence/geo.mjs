// #146 조경 ②: 마당 짜기의 기하. 해 위치, 그늘 판정(광선), 그림자 다각형, 시선 판정.
// 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음.
// 좌표는 m, x 동쪽 +, y 북쪽 +, z 위 +. 대지 남서 모서리가 원점이다.
// 해 위치는 #126(geo.mjs)과 같은 표준 천문식이다. 태양시, 대기 굴절·균시차 무시(추정).

export const LAT = 37.57; // 서울(추정, #126 과 같은 값)
export const DEC = { 대서: 20.4, 동지: -23.44 }; // 7월 23일 무렵, 12월 22일 무렵(추정)
const R = Math.PI / 180;
export const r2 = (v) => Math.round(v * 100) / 100;
export const r1 = (v) => Math.round(v * 10) / 10;

// 해: 고도 alt, 방위 az(남 0, 서 +), 도
export function sun(dec, hour, lat = LAT) {
  const H = 15 * (hour - 12) * R, d = dec * R, f = lat * R;
  const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)) / R;
  const az = Math.atan2(Math.sin(H) * Math.cos(d), Math.cos(H) * Math.cos(d) * Math.sin(f) - Math.sin(d) * Math.cos(f)) / R;
  return { alt, az };
}
// 해 쪽을 가리키는 단위 벡터
export function sunDir(s) {
  const a = s.alt * R, z = s.az * R;
  return [-Math.sin(z) * Math.cos(a), -Math.cos(z) * Math.cos(a), Math.sin(a)];
}

// ---- 가림 물체 ----
// box: {t:'box', x0,x1,y0,y1,z0,z1}  / crown: {t:'crown', cx,cy,cz,rx,rz}  / roof: {t:'roof', x0,x1,y0,y1,z}
function hitBox(p, d, b) {
  let t0 = 1e-6, t1 = Infinity;
  for (const [o, dd, lo, hi] of [[p[0], d[0], b.x0, b.x1], [p[1], d[1], b.y0, b.y1], [p[2], d[2], b.z0, b.z1]]) {
    if (Math.abs(dd) < 1e-12) { if (o < lo || o > hi) return false; continue; }
    let a = (lo - o) / dd, c = (hi - o) / dd;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return false;
  }
  return true;
}
function hitCrown(p, d, c) {
  const o = [(p[0] - c.cx) / c.rx, (p[1] - c.cy) / c.rx, (p[2] - c.cz) / c.rz];
  const v = [d[0] / c.rx, d[1] / c.rx, d[2] / c.rz];
  const A = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, B = 2 * (o[0] * v[0] + o[1] * v[1] + o[2] * v[2]), C = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1;
  const D = B * B - 4 * A * C;
  if (D < 0) return false;
  const t = (-B + Math.sqrt(D)) / (2 * A);
  return t > 0;
}
function hitRoof(p, d, f) {
  if (d[2] <= 0 || p[2] >= f.z) return false;
  const t = (f.z - p[2]) / d[2];
  const x = p[0] + d[0] * t, y = p[1] + d[1] * t;
  return x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1;
}
export function shaded(p, s, obs) {
  if (s.alt <= 0) return true;
  const d = sunDir(s);
  return obs.some((o) => (o.t === 'box' ? hitBox(p, d, o) : o.t === 'crown' ? hitCrown(p, d, o) : hitRoof(p, d, o)));
}
// 하루 가운데 h0~h1 시(태양시)에 p 가 그늘인 비율. 0.25 시간 간격
export function shadeFrac(p, dec, h0, h1, obs) {
  let n = 0, k = 0;
  for (let h = h0; h <= h1 + 1e-9; h += 0.25) { n++; if (shaded(p, sun(dec, h), obs)) k++; }
  return k / n;
}

// ---- 그림자 다각형(땅 z = 0) ----
function hull(P) {
  const pts = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const proj = (q, s) => { const k = 1 / Math.tan(s.alt * R); return [q[0] + Math.sin(s.az * R) * q[2] * k, q[1] + Math.cos(s.az * R) * q[2] * k]; };
export function shadowPoly(o, s) {
  const P = [];
  if (o.t === 'box') {
    for (const x of [o.x0, o.x1]) for (const y of [o.y0, o.y1]) for (const z of [o.z0, o.z1]) P.push(proj([x, y, z], s));
  } else if (o.t === 'roof') {
    for (const x of [o.x0, o.x1]) for (const y of [o.y0, o.y1]) P.push(proj([x, y, o.z], s));
  } else {
    for (let i = 0; i < 24; i++) for (let j = 1; j < 12; j++) {
      const a = (2 * Math.PI * i) / 24, b = (Math.PI * j) / 12;
      P.push(proj([o.cx + o.rx * Math.sin(b) * Math.cos(a), o.cy + o.rx * Math.sin(b) * Math.sin(a), o.cz + o.rz * Math.cos(b)], s));
    }
  }
  return hull(P);
}
// 사각형으로 자르기(Sutherland–Hodgman)
export function clipRect(poly, x0, y0, x1, y1) {
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]]];
  let out = poly;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b));
    }
    if (!out.length) break;
  }
  return out;
}

// ---- 평면 시선 ----
// 선분 ab 가 사각형(x0,x1,y0,y1)을 지나는가
export function segHitsRect(a, b, r) {
  const d = [b[0] - a[0], b[1] - a[1], 0];
  return hitBox([a[0], a[1], 0], d, { x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1, z0: -1, z1: 1 }) && (() => {
    // 교차 t 가 0~1 안인지
    let t0 = 0, t1 = 1;
    for (const [o, dd, lo, hi] of [[a[0], d[0], r.x0, r.x1], [a[1], d[1], r.y0, r.y1]]) {
      if (Math.abs(dd) < 1e-12) { if (o < lo || o > hi) return false; continue; }
      let u = (lo - o) / dd, v = (hi - o) / dd;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
      if (t0 > t1) return false;
    }
    return true;
  })();
}
// 눈 e(높이 eh) 에서 목표 q(높이 qh) 를 볼 때, 높이 h 의 띠(벽·생울타리) r 가 시선을 막는가
export function blockedBy(e, eh, q, qh, r, h) {
  // 띠를 지나는 구간의 시선 높이 최소값이 h 보다 낮으면 막힌다
  const L = Math.hypot(q[0] - e[0], q[1] - e[1]);
  let hit = false, zmin = Infinity;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200, x = e[0] + (q[0] - e[0]) * t, y = e[1] + (q[1] - e[1]) * t;
    if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) { hit = true; zmin = Math.min(zmin, eh + (qh - eh) * t); }
  }
  return hit && zmin < h && L > 0;
}
export const angDeg = (v) => Math.atan2(v[1], v[0]) / R;
export function inCone(e, dirDeg, half, q) {
  let a = angDeg([q[0] - e[0], q[1] - e[1]]) - dirDeg;
  while (a > 180) a -= 360;
  while (a <= -180) a += 360;
  return Math.abs(a) <= half;
}
