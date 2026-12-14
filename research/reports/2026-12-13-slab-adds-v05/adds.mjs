// #51 덧붙이는 영역 칸 v0.5 의 계산 모듈 (0단계 보고서 도판 파이프라인, 엔진이 아니다).
// 받침 기준선(직선 | 세 점 호) → 0점 선(받침 면) → 등분점의 내밂 d → 보간(line | arc | nurbs) → 영역 조각 → 면적·폴리라인.
// 외부 의존성 없음. 좌표 m, y 위쪽 +.
// nurbs = 비유리(가중치 1) 3차 B-스플라인 전역 보간(등분점을 지난다). 매개변수는 균등(u_k = k/n, 등분이라 받침 위 거리 비례와 같다),
// 매듭은 평균법(averaging). 참고: Piegl & Tiller 의 전역 보간 절차를 기억으로 옮긴 것(추정), MTU 강의 노트(2차자료).

export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
export const nrm = (a) => Math.hypot(a[0], a[1]);
export const unit = (a) => mul(a, 1 / nrm(a));
const leftN = (t) => [-t[1], t[0]];
const TAU = 2 * Math.PI;
const wrap = (a) => ((a % TAU) + TAU) % TAU;

// ---------- 세 점 원 ----------
export function circle3(p0, pm, p1) {
  const ax = p0[0], ay = p0[1], bx = pm[0], by = pm[1], cx = p1[0], cy = p1[1];
  const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(D) < 1e-12) throw new Error('세 점이 한 직선 위에 있다');
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / D;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / D;
  const c = [ux, uy], r = nrm(sub(p0, c));
  const a0 = Math.atan2(ay - uy, ax - ux), a1 = Math.atan2(cy - uy, cx - ux), am = Math.atan2(by - uy, bx - ux);
  const ccw = wrap(a1 - a0), mm = wrap(am - a0);
  const dir = mm < ccw ? 1 : -1;
  const sweep = dir > 0 ? ccw : TAU - ccw;
  return { c, r, a0, dir, sweep, th0: a0, th1: a0 + dir * sweep };
}

// ---------- 받침 기준선 ----------
// spec: {kind:'line', p0, p1} | {kind:'arc', p0, mid, p1}; side: 판 밖(내밂 쪽)이 진행 방향 왼쪽이면 +1, 오른쪽이면 −1.
// s 는 기준선 위 호 길이(받침 위 거리). [0, L] 밖으로도 연장해 계산한다(끝 연장용).
export function support(spec, side) {
  if (spec.kind === 'line') {
    const t = unit(sub(spec.p1, spec.p0)), L = nrm(sub(spec.p1, spec.p0));
    const n = mul(leftN(t), side);
    return { kind: 'line', spec, side, L, at: (s) => add(spec.p0, mul(t, s)), tan: () => t, out: () => n, theta: null };
  }
  const C = circle3(spec.p0, spec.mid, spec.p1);
  const th = (s) => C.a0 + C.dir * (s / C.r);
  const at = (s) => [C.c[0] + C.r * Math.cos(th(s)), C.c[1] + C.r * Math.sin(th(s))];
  const tan = (s) => mul([-Math.sin(th(s)), Math.cos(th(s))], C.dir);
  const out = (s) => mul(leftN(tan(s)), side);
  // 내밂 쪽이 중심에서 멀어지는 쪽이면 k = +1 (반지름이 커짐)
  const k = Math.sign(dot(out(0), sub(at(0), C.c)));
  return { kind: 'arc', spec, side, L: C.r * C.sweep, C, at, tan, out, th, k };
}
export const Z = (sl, s, off) => add(sl.at(s), mul(sl.out(s), off)); // 받침에서 off 만큼 판 밖 점
export function project(sl, X) { // 점 → {s, off}
  if (sl.kind === 'line') { const v = sub(X, sl.spec.p0); return { s: dot(v, sl.tan()), off: dot(v, sl.out()) }; }
  const a = Math.atan2(X[1] - sl.C.c[1], X[0] - sl.C.c[0]);
  let da = (a - sl.C.a0) * sl.C.dir; da = Math.atan2(Math.sin(da), Math.cos(da));
  return { s: da * sl.C.r, off: (nrm(sub(X, sl.C.c)) - sl.C.r) * sl.k };
}

// 옆 받침의 0점 선(무한 직선 {p, u})과 만나는 s 를 찾는다. 끝 연장에 쓴다.
export function meetS(sl, off, line, near) {
  const f = (s) => crs(line.u, sub(Z(sl, s, off), line.p));
  const lo0 = near - 8, hi0 = near + 8;
  let prev = lo0, fp = f(lo0);
  for (let s = lo0 + 0.01; s <= hi0 + 1e-9; s += 0.01) {
    const fs = f(s);
    if (fp === 0) return prev;
    if (Math.sign(fs) !== Math.sign(fp)) { let a = prev, b = s, fa = fp; for (let i = 0; i < 80; i++) { const m = (a + b) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
    prev = s; fp = fs;
  }
  throw new Error('옆 받침 0점 선과 만나지 않는다');
}

// ---------- B-스플라인 ----------
function findSpan(n, p, u, U) { if (u >= U[n + 1]) return n; if (u <= U[p]) return p; let lo = p, hi = n + 1, mid = (lo + hi) >> 1; while (u < U[mid] || u >= U[mid + 1]) { if (u < U[mid]) hi = mid; else lo = mid; mid = (lo + hi) >> 1; } return mid; }
function basis(i, u, p, U) { const N = [1], left = [], right = []; for (let j = 1; j <= p; j++) { left[j] = u - U[i + 1 - j]; right[j] = U[i + j] - u; let saved = 0; for (let r = 0; r < j; r++) { const tmp = N[r] / (right[r + 1] + left[j - r]); N[r] = saved + right[r + 1] * tmp; saved = left[j - r] * tmp; } N[j] = saved; } return N; }
export function bsEval(B, u) { const { P, p, U } = B; const n = P.length - 1; const i = findSpan(n, p, u, U); const N = basis(i, u, p, U); let x = 0, y = 0; for (let k = 0; k <= p; k++) { x += N[k] * P[i - p + k][0]; y += N[k] * P[i - p + k][1]; } return [x, y]; }
function solve(A, b) { const n = A.length; const M = A.map((r, i) => [...r, b[i]]); for (let c = 0; c < n; c++) { let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r; [M[c], M[piv]] = [M[piv], M[c]]; for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } const x = Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; } return x; }
// 전역 보간: 점 Q 를 모두 지나는 p 차 곡선. params: 'uniform' | 'chord'
export function interpolate(Q, { degree = 3, params = 'uniform' } = {}) {
  const n = Q.length - 1, p = Math.min(degree, n);
  let u;
  if (params === 'chord') { const d = Q.slice(1).map((q, k) => nrm(sub(q, Q[k]))); const tot = d.reduce((a, b) => a + b, 0); u = [0]; d.forEach((x) => u.push(u.at(-1) + x / tot)); u[n] = 1; } else u = Q.map((_, k) => k / n);
  const U = [...Array(p + 1).fill(0)];
  for (let j = 1; j <= n - p; j++) { let s = 0; for (let i = j; i <= j + p - 1; i++) s += u[i]; U.push(s / p); }
  U.push(...Array(p + 1).fill(1));
  const A = Q.map((_, r) => { const row = Array(n + 1).fill(0); const i = findSpan(n, p, u[r], U); basis(i, u[r], p, U).forEach((v, k) => { row[i - p + k] = v; }); return row; });
  const xs = solve(A, Q.map((q) => q[0])), ys = solve(A, Q.map((q) => q[1]));
  return { P: xs.map((x, i) => [x, ys[i]]), p, U, u };
}
// 같은 점을 조정점으로 쓴 곡선(비교용): 끝 고정 균등 매듭
export function controlCurve(Q, degree = 3) { const n = Q.length - 1, p = Math.min(degree, n); const U = [...Array(p + 1).fill(0)]; for (let j = 1; j <= n - p; j++) U.push(j / (n - p + 1)); U.push(...Array(p + 1).fill(1)); return { P: Q.map((q) => [...q]), p, U, u: null }; }

// ---------- 경계 조각 ----------
// {t:'seg', a, b} | {t:'arc', c, r, th0, th1} | {t:'bs', B, u0, u1}
export const seg = (a, b) => ({ t: 'seg', a, b });
export function rev(pc) { if (pc.t === 'seg') return seg(pc.b, pc.a); if (pc.t === 'arc') return { ...pc, th0: pc.th1, th1: pc.th0 }; return { ...pc, u0: pc.u1, u1: pc.u0 }; }
const arcPt = (pc, th) => [pc.c[0] + pc.r * Math.cos(th), pc.c[1] + pc.r * Math.sin(th)];
export const startOf = (pc) => (pc.t === 'seg' ? pc.a : pc.t === 'arc' ? arcPt(pc, pc.th0) : bsEval(pc.B, pc.u0));
export const endOf = (pc) => (pc.t === 'seg' ? pc.b : pc.t === 'arc' ? arcPt(pc, pc.th1) : bsEval(pc.B, pc.u1));
// 그린 정리 ½∮(x dy − y dx). 원호는 닫힌 식, B-스플라인은 매듭 구간마다 가우스 5점(차수 5 피적분 함수에 정확, 도함수는 중심 차분).
const GX = [-0.9061798459386640, -0.5384693101056831, 0, 0.5384693101056831, 0.9061798459386640];
const GW = [0.2369268850561891, 0.4786286704993665, 0.5688888888888889, 0.4786286704993665, 0.2369268850561891];
function greenPiece(pc) {
  if (pc.t === 'seg') return crs(pc.a, pc.b) / 2;
  if (pc.t === 'arc') { const [x0, y0] = arcPt(pc, pc.th0), [x1, y1] = arcPt(pc, pc.th1); return (pc.r * pc.r * (pc.th1 - pc.th0) + pc.c[0] * (y1 - y0) - pc.c[1] * (x1 - x0)) / 2; }
  const sgn = pc.u1 >= pc.u0 ? 1 : -1, lo = Math.min(pc.u0, pc.u1), hi = Math.max(pc.u0, pc.u1);
  const br = [...new Set([lo, ...pc.B.U.filter((k) => k > lo && k < hi), hi])];
  let s = 0;
  for (let j = 0; j + 1 < br.length; j++) {
    const a = br[j], b = br[j + 1], h = 1e-6 * (b - a);
    for (let g = 0; g < 5; g++) {
      const u = (a + b) / 2 + ((b - a) / 2) * GX[g];
      const q = bsEval(pc.B, u), d = mul(sub(bsEval(pc.B, Math.min(b, u + h)), bsEval(pc.B, Math.max(a, u - h))), 1 / (Math.min(b, u + h) - Math.max(a, u - h)));
      s += GW[g] * ((b - a) / 2) * (q[0] * d[1] - q[1] * d[0]);
    }
  }
  return (sgn * s) / 2;
}
export const exactArea = (pieces) => Math.abs(pieces.reduce((s, pc) => s + greenPiece(pc), 0));
// 폴리라인 근사: 원호는 시상(sagitta) ≤ eps, B-스플라인은 구간 가운데 점과 현의 거리 ≤ eps 가 될 때까지 둘로 나눈다(매듭·보간점에서 시작).
function distToSeg(p, a, b) { const ab = sub(b, a), L2 = dot(ab, ab); const t = L2 ? Math.max(0, Math.min(1, dot(sub(p, a), ab) / L2)) : 0; return nrm(sub(p, add(a, mul(ab, t)))); }
export function piecePts(pc, eps) {
  if (pc.t === 'seg') return [pc.a, pc.b];
  if (pc.t === 'arc') { const dth = Math.abs(pc.th1 - pc.th0); const step = 2 * Math.acos(Math.max(-1, 1 - eps / pc.r)); const m = Math.max(1, Math.ceil(dth / step)); return Array.from({ length: m + 1 }, (_, i) => arcPt(pc, pc.th0 + ((pc.th1 - pc.th0) * i) / m)); }
  const lo = Math.min(pc.u0, pc.u1), hi = Math.max(pc.u0, pc.u1);
  const br = [...new Set([lo, ...pc.B.U.filter((k) => k > lo && k < hi), ...(pc.B.u || []).filter((k) => k > lo && k < hi), hi])].sort((a, b) => a - b);
  const out = [bsEval(pc.B, lo)];
  const rec = (a, b, pa, pb, depth) => {
    const m = (a + b) / 2, pm = bsEval(pc.B, m);
    const q1 = bsEval(pc.B, (a + m) / 2), q3 = bsEval(pc.B, (m + b) / 2);
    if (depth > 24 || Math.max(distToSeg(pm, pa, pb), distToSeg(q1, pa, pb), distToSeg(q3, pa, pb)) <= eps) { out.push(pb); return; }
    rec(a, m, pa, pm, depth + 1); rec(m, b, pm, pb, depth + 1);
  };
  for (let j = 0; j + 1 < br.length; j++) rec(br[j], br[j + 1], bsEval(pc.B, br[j]), bsEval(pc.B, br[j + 1]), 0);
  return pc.u1 >= pc.u0 ? out : out.reverse();
}
export function polyOf(pieces, eps) { const pts = []; for (const pc of pieces) { const q = piecePts(pc, eps); for (const p of q) if (!pts.length || nrm(sub(p, pts.at(-1))) > 1e-9) pts.push(p); } if (pts.length > 1 && nrm(sub(pts[0], pts.at(-1))) < 1e-9) pts.pop(); return pts; }
export const shoelace = (P) => Math.abs(P.reduce((s, p, i) => s + crs(p, P[(i + 1) % P.length]), 0) / 2);

// ---------- 받침 기준선의 오프셋 조각 ----------
export function offsetPiece(sl, off, s0, s1) {
  if (sl.kind === 'line') return seg(Z(sl, s0, off), Z(sl, s1, off));
  return { t: 'arc', c: sl.C.c, r: sl.C.r + sl.k * off, th0: sl.th(s0), th1: sl.th(s1) };
}
export const threePointArc = (a, m, b) => { const C = circle3(a, m, b); return { t: 'arc', c: C.c, r: C.r, th0: C.th0, th1: C.th1 }; };

// ---------- 덧붙이는 영역 ----------
// add = {ref, h(0점 = 받침 면까지 반폭), d: 수 | 목록, interp: 'line'|'arc'|'nurbs', n(목록 길이 − 1)}
// span 기본 = 받침 기준선의 끝 받침 사이 [0, L]. 그 밖은 옆 받침의 0점 선(ends.left, ends.right)까지 끝 d 를 그대로 연장한다.
export function addRegion(sl, add, ends, { params = 'uniform' } = {}) {
  const h = add.h;
  const list = Array.isArray(add.d) ? add.d : null;
  if (list && list.some((x) => x < 0)) throw new Error('d 목록에 음수가 있다(규칙: d ≥ 0, 파고듦은 뚫기)');
  if (!list && add.d < 0) throw new Error('d 가 음수다');
  const d0 = list ? list[0] : add.d, dn = list ? list.at(-1) : add.d;
  const sZL = meetS(sl, h, ends.left, 0), sZR = meetS(sl, h, ends.right, sl.L);
  const sCL = meetS(sl, h + d0, ends.left, 0), sCR = meetS(sl, h + dn, ends.right, sl.L);
  const zero = offsetPiece(sl, h, sZL, sZR);
  let edge, Q = null, B = null;
  if (!list) edge = [offsetPiece(sl, h + add.d, sCL, sCR)];
  else {
    const n = list.length - 1;
    const S = list.map((_, i) => (sl.L * i) / n); // 받침 기준선 호 길이 등분
    Q = list.map((d, i) => Z(sl, S[i], h + d));
    let mid;
    if (add.interp === 'line') mid = Q.slice(1).map((q, i) => seg(Q[i], q));
    else if (add.interp === 'arc') { if (n % 2) throw new Error('arc 보간은 n 이 짝수(세 점씩)'); mid = []; for (let i = 0; i < n; i += 2) { if (Math.abs(crs(sub(Q[i + 1], Q[i]), sub(Q[i + 2], Q[i]))) < 1e-9) mid.push(seg(Q[i], Q[i + 1]), seg(Q[i + 1], Q[i + 2])); else mid.push(threePointArc(Q[i], Q[i + 1], Q[i + 2])); } }
    else { B = interpolate(Q, { params }); mid = [{ t: 'bs', B, u0: 0, u1: 1 }]; }
    edge = [offsetPiece(sl, h + d0, sCL, 0), ...mid, offsetPiece(sl, h + dn, sl.L, sCR)];
  }
  const capR = seg(endOf(zero), endOf(edge.at(-1)));
  const capL = seg(startOf(edge[0]), startOf(zero));
  const pieces = [zero, capR, ...edge.slice().reverse().map(rev), capL];
  return { pieces, zero, edge, Q, B, sZL, sZR };
}

// 0점 선 안으로 들어간 곡선 구간을 0점 선으로 자른다(clamp). 폴리라인 위에서 한다.
export function clampEdge(sl, h, pts) { let n = 0; const out = pts.map((p) => { const { s, off } = project(sl, p); if (off < h - 1e-12) { n++; return Z(sl, s, h); } return p; }); return { pts: out, clamped: n }; }
