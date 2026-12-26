// #133 나무 만드는 방식 여섯. 모두 같은 꼴로 돌려준다: { seg: [[p0, p1, r0, r1]], leaf: [[x, y, z]], blob: [[x, y, z, r]] } (m, z 위)
// 넣는 값은 모두 같다: H 수고, W 수관폭, B 지하고(첫 가지 높이), seed. 만든 뒤 fit() 이 H·W·B 에 정확히 맞춘다.
// 외부 코드를 옮기지 않았다. 방식은 각 저장소의 문서와 원 논문 서술을 읽고 우리가 다시 썼다(보고서 표 1, 부록 C).
// A 는 회의 스케치의 research/cases/viewer-sketch/tree.js 를 그대로 부른다(growTree 를 인자로 받는다).

export const rng = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// v 를 축 k 둘레로 각 t 만큼 돌린다(로드리게스)
const rot = (v, k, t) => { const c = Math.cos(t), s = Math.sin(t), d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2], x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)]; };
const perp = (d) => norm(Math.abs(d[2]) < 0.9 ? cross(d, [0, 0, 1]) : cross(d, [1, 0, 0]));

// 굵기: 가지 끝에서 밑동으로 단면적을 더해 간다(다빈치 규칙, 지수 2.35 는 회의 스케치와 같다)
function thickness(seg, tip) {
  const kids = new Map(); for (const s of seg) { if (!kids.has(s[0])) kids.set(s[0], []); kids.get(s[0]).push(s); }
  const r = new Map(), get = (p) => { if (r.has(p)) return r.get(p); const ks = kids.get(p) || []; const v = ks.length ? Math.pow(ks.reduce((a, s) => a + Math.pow(get(s[1]), 2.35), 0), 1 / 2.35) : tip; r.set(p, v); return v; };
  for (const s of seg) { s[2] = get(s[0]); s[3] = get(s[1]); }
}

// 만든 나무를 H·W·B 에 맞춘다: 수관(가지와 잎) 점의 가로 반지름 최대 = W/2, 맨 위 = H, 첫 갈래 높이 = B. 줄기 아래는 0..B 로 늘인다.
export function fit(t, { H, W, B }) {
  const pts = new Set(); for (const s of t.seg) { pts.add(s[0]); pts.add(s[1]); }
  const crown = [...t.leaf, ...t.blob.map((b) => b)];
  let top = 0, mr = 0; for (const p of [...pts, ...crown]) top = Math.max(top, p[2] + (p.length > 3 && crown.includes(p) && t.blob.includes(p) ? p[3] : 0));
  for (const p of crown) mr = Math.max(mr, Math.hypot(p[0], p[1]) + (t.blob.includes(p) ? p[3] : 0));
  for (const p of pts) mr = Math.max(mr, Math.hypot(p[0], p[1]));
  const b0 = t.fork ?? top * 0.25, kx = W / 2 / (mr || 1);
  const z = (v) => (v <= b0 ? (v / b0) * B : B + ((v - b0) / (top - b0)) * (H - B));
  const kz = (H - B) / (top - b0);
  for (const p of new Set([...pts, ...t.leaf])) { p[0] *= kx; p[1] *= kx; p[2] = z(p[2]); }
  for (const b of t.blob) { b[0] *= kx; b[1] *= kx; b[2] = z(b[2]); b[3] *= Math.sqrt(kx * kz); }
  // 덩어리가 맞춘 높이·폭을 넘지 않게 한 번 더 줄인다
  for (const b of t.blob) { const over = Math.max(0, b[2] + b[3] - H, Math.hypot(b[0], b[1]) + b[3] - W / 2); b[3] = Math.max(0.05, b[3] - over); }
  // 굵기는 방식마다 단위가 달라서, 밑동 반지름을 H/60 으로 맞춘다(모든 방식이 같은 줄기 굵기)
  const r0 = Math.max(...t.seg.map((s) => s[2])) || 1, kr = H / 60 / r0;
  for (const s of t.seg) { s[2] *= kr; s[3] *= kr; }
  return t;
}

// A. 회의의 나무: 공간 채우기(space colonization). growTree 의 잎 [x, y, z, 각, k] 는 점만 쓴다.
export function methodA(growTree, { H, W, B, seed }) {
  const g = growTree({ H, W, B, shape: 0, seed, n: 520 });
  return { seg: g.seg, leaf: g.leaf.map((l) => [l[0], l[1], l[2]]), blob: [], fork: B };
}

// B. 재귀 가지(ez-tree·proctree 식): 줄기 위 정해진 구간에 단마다 정해진 수의 가지를 돌려 붙이고, 가지마다 같은 일을 되풀이한다.
export function methodB({ seed }) {
  const R = rng(seed), seg = [], leaf = [];
  const L = [10, 5.2, 2.4, 0.9], N = [0, 7, 5, 4], ANG = [0, 1.05, 0.9, 0.8], START = [0, 0.32, 0.25, 0.2];
  const grow = (p0, d, lev, len) => {
    const n = 8 - lev, pts = [p0]; let p = p0, dir = d;
    for (let i = 0; i < n; i++) { dir = norm(add(add(dir, [(R() - 0.5) * 0.25 * (lev + 1) * 0.6, (R() - 0.5) * 0.25 * (lev + 1) * 0.6, (R() - 0.5) * 0.1]), [0, 0, 0.06])); const q = add(p, mul(dir, len / n)); seg.push([p, q, 0, 0]); pts.push(q); p = q; }
    if (lev === 3) { leaf.push(p); for (let k = 0; k < 2; k++) leaf.push(add(p, [(R() - 0.5) * 0.5, (R() - 0.5) * 0.5, (R() - 0.5) * 0.4])); return; }
    const c = N[lev + 1], tw = R() * 6.28;
    for (let k = 0; k < c; k++) {
      const u = START[lev + 1] + (1 - START[lev + 1]) * (k + 0.5) / c, at = pts[Math.min(pts.length - 1, Math.round(u * (pts.length - 1)))];
      const sd = rot(rot(d, perp(d), ANG[lev + 1] + (R() - 0.5) * 0.3), d, tw + k * 2.4);
      grow(at, norm(sd), lev + 1, L[lev + 1] * (lev === 0 ? (1.25 - 0.85 * u) : (1.1 - 0.6 * u)) * (0.85 + R() * 0.3));
    }
  };
  grow([0, 0, 0], [0, 0, 1], 0, L[0]);
  thickness(seg, 0.01);
  return { seg, leaf, blob: [], fork: L[0] * START[1] };
}

// C. L-시스템(프랙탈): 축 하나의 규칙 A → F[&A]/[&A]/[&A] 을 여섯 번 다시 쓰고 거북으로 그린다(괄호 L-시스템).
export function methodC({ seed }) {
  const R = rng(seed); let s = 'TA';
  for (let i = 0; i < 6; i++) s = s.replace(/A/g, 'F[&!A]/[&!A]/[&!A]');
  const seg = [], leaf = [], st = []; let p = [0, 0, 0], h = [0, 0, 1], l = perp(h), len = 1, depth = 0;
  for (const c of s) {
    if (c === 'T' || c === 'F') { const L = c === 'T' ? 2.2 : len; const hh = norm(add(h, [(R() - 0.5) * 0.12, (R() - 0.5) * 0.12, 0.05 * depth])); const q = add(p, mul(hh, L)); seg.push([p, q, 0, 0]); p = q; }
    else if (c === '[') st.push([p, h, l, len, depth]);
    else if (c === ']') [p, h, l, len, depth] = st.pop();
    else if (c === '&') { const a = 0.48 + (R() - 0.5) * 0.25; h = norm(rot(h, l, a)); }
    else if (c === '/') { const a = 2.094 + (R() - 0.5) * 0.4; h = norm(rot(h, norm(st.length ? st[st.length - 1][1] : [0, 0, 1]), a)); l = norm(rot(l, norm(st.length ? st[st.length - 1][1] : [0, 0, 1]), a)); }
    else if (c === '!') { len *= 0.79; depth++; }
    else if (c === 'A') { leaf.push(p); leaf.push(add(p, [(R() - 0.5) * 0.3, (R() - 0.5) * 0.3, (R() - 0.5) * 0.2])); }
  }
  thickness(seg, 0.01);
  return { seg, leaf, blob: [], fork: 2.2 };
}

// D. 꼴 비율(Weber–Penn 식): 곧은 원줄기를 꼭대기까지 세우고, 높이마다 가지 길이를 수관 꼴 함수(ShapeRatio)로 정한다.
const SHAPE = (u) => 0.2 + 0.8 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))); // 1 - 상대 높이, 둥근 꼴
export function methodD({ seed }) {
  const R = rng(seed), seg = [], leaf = [], H = 10, base = 0.28;
  // 2단: 원줄기 → 큰 가지(곁가지는 큰 가지 안에서 다시 stem 을 부른다)
  const stem2 = (p0, d, len, lev) => {
    const n = lev === 0 ? 14 : lev === 1 ? 6 : 3, pts = [p0]; let p = p0, dir = d;
    for (let i = 0; i < n; i++) { dir = norm(add(dir, [(R() - 0.5) * 0.1, (R() - 0.5) * 0.1, lev ? 0.05 : 0])); const q = add(p, mul(dir, len / n)); seg.push([p, q, 0, 0]); pts.push(q); p = q; }
    if (lev === 2) { for (const q of pts.slice(1)) for (let k = 0; k < 2; k++) leaf.push(add(q, [(R() - 0.5) * 0.45, (R() - 0.5) * 0.45, (R() - 0.5) * 0.3])); return; }
    const kids = lev === 0 ? 34 : 7, b0 = lev === 0 ? base : 0.1;
    for (let k = 0; k < kids; k++) {
      const u = b0 + (1 - b0) * (k + 0.5) / kids, at = pts[Math.min(pts.length - 1, Math.round(u * (pts.length - 1)))];
      const ratio = lev === 0 ? SHAPE((1 - u) / (1 - b0)) : 1 - 0.6 * u;
      const down = (lev === 0 ? 1.2 - 0.6 * u : 0.8) + (R() - 0.5) * 0.2;
      const cd = rot(rot(d, perp(d), down), d, k * 2.399 + R() * 0.3);
      stem2(at, norm(cd), (lev === 0 ? H * 0.5 : len * 0.45) * ratio * (0.85 + R() * 0.3), lev + 1);
    }
  };
  stem2([0, 0, 0], [0, 0, 1], H, 0);
  thickness(seg, 0.01);
  return { seg, leaf, blob: [], fork: H * base };
}

// E. 지지 쓸기(Evergrove 의 거꾸로 자라는 방식): 수관 겉면에 가지 끝을 먼저 뿌리고, 아래로 내려오며 가까운 것끼리 합쳐 줄기 하나로 모은다.
export function methodE({ seed }) {
  const R = rng(seed), seg = [], leaf = [], H = 10, B = 3, W = 8, n = 170;
  let act = [];
  for (let i = 0; i < n; i++) {
    const u = R() * 2 - 1, a = R() * 6.2832, up = 0.15 + 0.85 * Math.sqrt(R()); // 위쪽 반구에 몰리게
    const zc = B + (H - B) * 0.45, rz = (H - B) * 0.55, el = Math.asin(Math.min(1, up)) * (u > -0.3 ? 1 : -0.4);
    const p = [Math.cos(a) * Math.cos(el) * W / 2, Math.sin(a) * Math.cos(el) * W / 2, zc + Math.sin(el) * rz];
    act.push({ p, w: 1 }); leaf.push(p);
    for (let k = 0; k < 3; k++) leaf.push(add(p, [(R() - 0.5) * 0.7, (R() - 0.5) * 0.7, (R() - 0.5) * 0.5]));
  }
  const dz = 0.18;
  for (let guard = 0; guard < 400 && (act.length > 1 || act[0].p[2] > 0.01); guard++) {
    const next = [];
    for (const nd of act) {
      const q = nd.p, pull = 0.45;
      // 가장 가까운 이웃 쪽으로, 그리고 축 쪽으로 기울며 내려간다
      // 내려갈수록 허용 반지름이 줄어든다: 지하고 B 에서 0, 수관 가운데 높이에서 W/2
      const rt = (W / 2) * Math.pow(Math.min(1, Math.max(0, (q[2] - dz - B) / (H * 0.55 - B * 0.55))), 0.7);
      let best = null, bd = 1e9; for (const o of act) { if (o === nd) continue; const d = Math.hypot(o.p[0] - q[0], o.p[1] - q[1], o.p[2] - q[2]); if (d < bd) { bd = d; best = o; } }
      let tx = 0, ty = 0; if (best && bd < 2.2) { tx += (best.p[0] - q[0]) * 0.3 * pull; ty += (best.p[1] - q[1]) * 0.3 * pull; }
      let nx = q[0] + tx, ny = q[1] + ty; const nr = Math.hypot(nx, ny); if (nr > rt) { nx *= rt / nr; ny *= rt / nr; }
      const np = [nx, ny, Math.max(0, q[2] - dz)];
      seg.push([np, q, 0, 0]); next.push({ p: np, w: nd.w });
    }
    // 가까운 것끼리 합친다
    act = [];
    for (const nd of next) { const o = act.find((m) => Math.hypot(m.p[0] - nd.p[0], m.p[1] - nd.p[1], m.p[2] - nd.p[2]) < 0.12 + 0.03 * Math.sqrt(m.w + nd.w)); if (o) { const k = o.w / (o.w + nd.w); for (let j = 0; j < 3; j++) { const v = o.p[j] * k + nd.p[j] * (1 - k); o.p[j] = v; } for (const s of seg) if (s[0] === nd.p) s[0] = o.p; o.w += nd.w; } else act.push(nd); }
    if (act.every((m) => m.p[2] <= 0.001)) break;
  }
  thickness(seg, 0.01);
  return { seg, leaf, blob: [], fork: B };
}

// F. 잎 덩어리(foliage-mass·구름 다듬기 식): 큰 가지 몇 개만 세우고, 가지 끝마다 잎 덩어리(구)를 얹는다.
export function methodF({ seed }) {
  const R = rng(seed), seg = [], leaf = [], blob = [];
  const limb = (p0, d, len, lev) => {
    const n = 5, pts = [p0]; let p = p0, dir = d;
    for (let i = 0; i < n; i++) { dir = norm(add(dir, [(R() - 0.5) * 0.2, (R() - 0.5) * 0.2, 0.05])); const q = add(p, mul(dir, len / n)); seg.push([p, q, 0, 0]); pts.push(q); p = q; }
    if (lev === 2) { const r = 1.0 + R() * 0.5; blob.push([p[0], p[1], p[2] + r * 0.3, r]); for (let k = 0; k < 14; k++) leaf.push(add(p, [(R() - 0.5) * r * 1.6, (R() - 0.5) * r * 1.6, (R() - 0.2) * r * 1.2])); return; }
    const c = lev === 0 ? 5 : 2;
    for (let k = 0; k < c; k++) { const u = lev === 0 ? 0.55 + 0.45 * k / c : 0.6 + 0.4 * k / c, at = pts[Math.round(u * n)]; limb(at, norm(rot(rot(d, perp(d), (lev === 0 ? 0.75 : 0.55) + (R() - 0.5) * 0.3), d, R() * 0.6 + k * (6.283 / c))), len * (lev === 0 ? 0.55 : 0.6), lev + 1); }
    if (lev === 0) { const r = 1.5; blob.push([p[0], p[1], p[2] + 0.6, r]); }
  };
  limb([0, 0, 0], [0, 0, 1], 6, 0);
  thickness(seg, 0.012);
  return { seg, leaf, blob, fork: 6 * 0.55 };
}

export const METHODS = [
  { id: 'A', name: '공간 채우기(회의의 나무)', short: '공간 채우기', make: methodA, needsGrow: true },
  { id: 'B', name: '재귀 가지', short: '재귀 가지', make: methodB },
  { id: 'C', name: 'L-시스템(프랙탈)', short: 'L-시스템', make: methodC },
  { id: 'D', name: '꼴 비율(Weber–Penn)', short: '꼴 비율', make: methodD },
  { id: 'E', name: '지지 쓸기(거꾸로)', short: '지지 쓸기', make: methodE },
  { id: 'F', name: '잎 덩어리', short: '잎 덩어리', make: methodF },
];

// 나무 하나: 방식 id, 크기, 씨앗 → 맞춘 나무. 덩어리(blob)가 없는 방식은 잎 점을 무리 지어 덩어리를 만든다(그리는 법 3 에 쓴다).
export function makeTree(id, size, seed, growTree) {
  const m = METHODS.find((x) => x.id === id);
  const t = m.needsGrow ? m.make(growTree, { ...size, seed }) : m.make({ ...size, seed });
  fit(t, size);
  if (!t.blob.length) t.blob = clusterBlobs(t.leaf, size, seed);
  return t;
}

// 잎 점을 k 개로 무리 짓는다(몇 번의 k-평균). 반지름은 무리 안 거리의 상위값.
export function clusterBlobs(leaf, { W, H, B }, seed) {
  const R = rng(seed + 99), k = Math.max(5, Math.min(14, Math.round((W * (H - B)) / 2.2)));
  let C = []; for (let i = 0; i < k; i++) C.push(leaf[Math.floor(R() * leaf.length)].slice(0, 3));
  let lab = new Array(leaf.length).fill(0);
  for (let it = 0; it < 6; it++) {
    lab = leaf.map((p) => { let b = 0, bd = 1e9; C.forEach((c, j) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; b = j; } }); return b; });
    C = C.map((c, j) => { const m = leaf.filter((_, i) => lab[i] === j); if (!m.length) return c; return [0, 1, 2].map((a) => m.reduce((s, p) => s + p[a], 0) / m.length); });
  }
  return C.map((c, j) => { const ds = leaf.filter((_, i) => lab[i] === j).map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])).sort((a, b) => a - b); const r = ds.length ? ds[Math.floor(ds.length * 0.8)] * 1.1 + 0.15 : 0.3; return [c[0], c[1], c[2], Math.max(0.2, Math.min(r, W / 3, W / 2 - Math.hypot(c[0], c[1]), H - c[2]))]; }).filter((b) => b[3] > 0.2);
}

// 삼각형 수(3D 로 만들 때): 가지는 원통(굵은 가지 6면, 가는 가지 3면, 면마다 2개), 잎은 잎 판 하나에 2개, 덩어리는 낮은 구 80개.
export function triangles(t, { leafCards = true, blobs = false, minR = 0 } = {}) {
  let n = 0; for (const s of t.seg) { if (s[3] < minR) continue; n += (s[2] > 0.05 ? 6 : 3) * 2; }
  if (leafCards) n += t.leaf.length * 2;
  if (blobs) n += t.blob.length * 80;
  return n;
}
