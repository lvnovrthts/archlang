// 가지가 빈 곳을 채우며 자라는 나무 (space colonization, Runions 외 2007 의 방식을 줄여 씀). 씨앗이 같으면 늘 같은 나무다.
// H 수고, W 수관폭, B 지하고, shape 0 둥근 · 1 부채꼴 · 2 원뿔 · 3 좁은 기둥
function growTree({ H = 6, W = 4, B = 1.6, shape = 0, seed = 1, n = 420, droop = 0 }) {
  let s = seed * 7919 + 13; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const h = H - B, prof = [(u) => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)), (u) => Math.pow(u, 0.62) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.62) / 0.38) ** 2)), (u) => 0.06 + 0.94 * Math.pow(1 - u, 0.85) * Math.min(1, u * 9 + 0.5), (u) => 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1))][shape];
  const pts = [], off = [0, 1, 2, 3, 4].map(() => [rnd() * 6.28, 0.10 + rnd() * 0.16]);
  while (pts.length < n) { const u = rnd(), a = rnd() * 6.2832, q = Math.sqrt(0.12 + 0.88 * rnd()); const lob = 1 - off[0][1] * (1 + Math.cos(3 * a + off[0][0] + 4 * u)) - off[1][1] * 0.6 * (1 + Math.cos(2 * a + off[1][0] - 5 * u)); if (rnd() > prof(u)) continue; const r = (W / 2) * prof(u) * q * lob; pts.push([r * Math.cos(a), r * Math.sin(a), B + u * h]); }
  const mr = Math.max(...pts.map((p) => Math.hypot(p[0], p[1]))); for (const p of pts) { p[0] *= W / 2 / mr; p[1] *= W / 2 / mr; }
  const d = Math.max(H, W) / 62, kill = d * 1.9, N = [{ p: [0, 0, 0], k: -1, c: 0 }];
  const lead = shape === 2 || shape === 3 ? H * 0.9 : B * 1.02; let wx = 0, wy = 0;
  while (N[N.length - 1].p[2] < lead) { const q = N[N.length - 1].p; wx = wx * 0.7 + (rnd() - 0.5) * 0.1; wy = wy * 0.7 + (rnd() - 0.5) * 0.1; N.push({ p: [q[0] + d * wx, q[1] + d * wy, q[2] + d], k: N.length - 1, c: 0 }); }
  const near = pts.map(() => [1e9, 0]), upd = (i) => { const q = N[i].p; for (let j = 0; j < pts.length; j++) { const e = pts[j]; if (!e) continue; const D = (e[0] - q[0]) ** 2 + (e[1] - q[1]) ** 2 + (e[2] - q[2]) ** 2 + (shape === 2 && q[2] > e[2] + d ? 0.6 : 0); if (D < near[j][0]) near[j] = [D, i]; } };
  for (let i = 0; i < N.length; i++) upd(i);
  for (let it = 0; it < 170; it++) {
    const pull = new Map(); let left = 0;
    for (let j = 0; j < pts.length; j++) { if (!pts[j]) continue; if (near[j][0] < kill * kill) { pts[j] = null; continue; } left++; const i = near[j][1], q = N[i].p, L = Math.sqrt(near[j][0]), v = pull.get(i) || [0, 0, 0]; for (let k = 0; k < 3; k++) v[k] += (pts[j][k] - q[k]) / L; pull.set(i, v); }
    if (!left) break; const first = N.length;
    for (const [i, v] of pull) { if (N[i].c > 2) continue; const par = N[N[i].k] || { p: [0, 0, -1] }, q = N[i].p, m = Math.hypot(q[0] - par.p[0], q[1] - par.p[1], q[2] - par.p[2]) || 1; const L = Math.hypot(...v) || 1; const w = v.map((x, k) => x / L + 0.55 * (q[k] - par.p[k]) / m + (rnd() - 0.5) * 0.5); w[2] -= droop; const l2 = Math.hypot(...w) || 1; N[i].c++; N.push({ p: q.map((x, k) => x + (d * w[k]) / l2), k: i, c: 0 }); }
    if (N.length === first) break; for (let i = first; i < N.length; i++) upd(i);
  }
  const tip = 0.0008 * H + 0.003, r = new Float64Array(N.length); // 굵기: 가지 끝의 힘을 밑동으로 더해 간다(다빈치의 규칙)
  for (let i = N.length - 1; i >= 0; i--) { r[i] = r[i] ? Math.pow(r[i], 1 / 2.35) : tip; if (N[i].k >= 0) r[N[i].k] += Math.pow(r[i], 2.35); }
  const seg = [], leaf = []; for (let i = 1; i < N.length; i++) { seg.push([N[N[i].k].p, N[i].p, r[N[i].k] > 2.2 * r[i] ? r[i] * 1.25 : r[N[i].k], r[i]]); if (r[i] < tip * 2.1 && N[i].p[2] > B * 0.95) leaf.push(N[i].p); }
  const L = []; for (const q of leaf) for (let k = 0; k < 3; k++) L.push([q[0] + (rnd() - 0.5) * d * 3.2, q[1] + (rnd() - 0.5) * d * 3.2, q[2] + (rnd() - 0.5) * d * 2.6, rnd() * 6.28, rnd()]);
  return { seg, leaf: L, d };
}
