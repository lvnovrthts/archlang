// [#162 복사] 출처: 브랜치 claude/research-159-outline-mass-v1 커밋 4077e5b 의 research/reports/2026-12-29-outline-mass-v1/geom.mjs. 아래는 그대로 옮긴 것이다(#162 에서 고친 줄은 '#162:' 주석을 단다).
// #159 평면 다각형 셈. 바깥 의존 없음. 점은 [x, y] (m), 다각형은 닫힌 꼭짓점 목록(첫 점을 되풀이하지 않음), 반시계.
export const r2 = (v) => Math.round(v * 100) / 100;
export function area(P) { let s = 0; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; s += x1 * y2 - x2 * y1; } return s / 2; }
export const ccw = (P) => (area(P) < 0 ? P.slice().reverse() : P);
export function bbox(P) { const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }
// 반평면 keep(p) >= 0 으로 자르기(Sutherland–Hodgman, 한 평면). f(p) 는 부호 있는 거리
export function clip(P, f) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
  }
  return dedupe(out);
}
export function dedupe(P, eps = 1e-6) {
  const out = [];
  for (const p of P) { const q = out[out.length - 1]; if (!q || Math.abs(q[0] - p[0]) > eps || Math.abs(q[1] - p[1]) > eps) out.push(p); }
  while (out.length > 1 && Math.abs(out[0][0] - out.at(-1)[0]) < eps && Math.abs(out[0][1] - out.at(-1)[1]) < eps) out.pop();
  // 한 줄 위의 점 지우기
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length], b = out[i], c = out[(i + 1) % out.length];
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) { out.splice(i, 1); changed = true; break; }
    }
  }
  return out;
}
export const clipBelowY = (P, c) => clip(P, (p) => c - p[1]); // y <= c 만 남김
export const clipAboveY = (P, c) => clip(P, (p) => p[1] - c); // y >= c 만 남김
export function inside(pt, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segX(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
// 단순 다각형인가(이웃하지 않는 변끼리 엇갈리지 않음, 넓이 > 0)
export function simple(P) {
  if (P.length < 3 || Math.abs(area(P)) < 1e-6) return false;
  const n = P.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segX(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) return false;
  }
  return true;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]), unit = (a) => mul(a, 1 / (len(a) || 1));
// 꼭짓점 i 를 두 이웃 쪽으로 a, b 만큼 들어간 두 점으로 바꾼다(모서리 자르기, 사선)
export function cutCorner(P, i, a, b) {
  const n = P.length, p = P[i], prev = P[(i - 1 + n) % n], next = P[(i + 1) % n];
  const ua = unit(sub(prev, p)), ub = unit(sub(next, p));
  const la = Math.min(a, len(sub(prev, p)) * 0.45), lb = Math.min(b, len(sub(next, p)) * 0.45);
  return [...P.slice(0, i), add(p, mul(ua, la)), add(p, mul(ub, lb)), ...P.slice(i + 1)];
}
// 꼭짓점 i 에 평행사변형 홈(들어올리기 자리): 한 이웃 쪽으로 w, 다른 이웃 쪽으로 d
export function notch(P, i, w, d, wTowardNext = true) {
  const n = P.length, p = P[i], prev = P[(i - 1 + n) % n], next = P[(i + 1) % n];
  const toW = wTowardNext ? next : prev, toD = wTowardNext ? prev : next;
  const uw = unit(sub(toW, p)), ud = unit(sub(toD, p));
  const lw = Math.min(w, len(sub(toW, p)) - 0.6), ld = Math.min(d, len(sub(toD, p)) - 0.6);
  if (lw < 0.5 || ld < 0.5) return P;
  const a = add(p, mul(uw, lw)), c = add(p, mul(ud, ld)), b = add(a, mul(ud, ld));
  const seq = wTowardNext ? [c, b, a] : [a, b, c];
  return [...P.slice(0, i), ...seq, ...P.slice(i + 1)];
}
// 꺾인 띠: 남쪽 변 꺾은선 S 를 왼쪽(북쪽)으로 d 만큼 민 띠의 다각형(꺾인 자리는 마이터)
export function band(S, d) {
  const off = S.map((p, i) => {
    const e0 = i > 0 ? unit(sub(p, S[i - 1])) : null, e1 = i < S.length - 1 ? unit(sub(S[i + 1], p)) : null;
    const nl = (e) => [-e[1], e[0]];
    if (!e0) return add(p, mul(nl(e1), d));
    if (!e1) return add(p, mul(nl(e0), d));
    const n0 = nl(e0), n1 = nl(e1), m = unit(add(n0, n1)), k = d / (m[0] * n0[0] + m[1] * n0[1]);
    return add(p, mul(m, k));
  });
  return ccw([...S, ...off.reverse()]);
}
// 꼭짓점 찾기: 방향 (dx, dy) 로 가장 멀리 있는 꼭짓점
export const extreme = (P, dx, dy) => P.reduce((bi, p, i) => (p[0] * dx + p[1] * dy > P[bi][0] * dx + P[bi][1] * dy + 1e-9 ? i : bi), 0);
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
