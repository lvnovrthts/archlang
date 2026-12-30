// 초화류 만들기: 잎과 꽃잎은 휘어진 띠(ribbon), 이삭과 꽃송이는 작은 조각(bit)의 뭉치다.
// 단위 m, z 가 위. 씨앗이 같으면 같은 포기다.
const PLANTS = [
  { id: 'miscanthus', name: '억새', H: 1.9, W: 1.7 },
  { id: 'pennisetum', name: '수크령', H: 0.95, W: 1.25 },
  { id: 'echinacea', name: '에키네시아', H: 0.95, W: 0.6 },
  { id: 'allium', name: '알리움', H: 1.0, W: 0.6 },
  { id: 'salvia', name: '살비아', H: 0.65, W: 0.6 },
  { id: 'achillea', name: '톱풀', H: 0.75, W: 0.65 },
  { id: 'hosta', name: '비비추', H: 0.7, W: 0.85 },
  { id: 'iris', name: '붓꽃', H: 0.85, W: 0.65 },
  { id: 'dryopteris', name: '관중', H: 0.65, W: 1.2 },
];
const TAU = Math.PI * 2, DEG = Math.PI / 180, GOLD = 2.39996;
function plantRng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function makePlant(sp, seed) {
  const R = plantRng(seed * 37 + sp.id.length * 101 + sp.id.charCodeAt(1)), g = () => (R() + R() + R() - 1.5) * 0.82, mix = (a, b) => a + (b - a) * R();
  const ribs = [], bits = []; const leafy = new Set(); let groups = 0; // rib { c 가운데 줄, w 반폭, n 옆 방향(없으면 줄기), vein, kind }, bit [x,y,z, 방향3, 길이, 반폭, 무리]
  const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // 밑동에서 a 쪽으로 뻗으며 제 무게로 휘는 줄. e 처음 각도, bend 끝까지 숙는 각도, p 가 크면 끝에서 숙는다
  const arc = (o, a, e, bend, L, n = 10, p = 1.5, side = 0) => { const P = [o.slice()], q = o.slice(); for (let i = 1; i <= n; i++) { const t = (i - 0.5) / n, th = (e - bend * Math.pow(t, p)) * DEG, b = a + side * t * t; q[0] += Math.cos(th) * Math.cos(b) * L / n; q[1] += Math.cos(th) * Math.sin(b) * L / n; q[2] = Math.max(0.006, q[2] + Math.sin(th) * L / n); P.push(q.slice()); } return P; };
  const SHAPE = { grass: (t) => Math.min(1, 0.55 + 2 * t) * Math.pow(1 - t, 0.55), sword: (t) => Math.min(1, 0.7 + t) * Math.min(1, Math.pow((1 - t) * 3.2, 0.7)), lance: (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * Math.pow(t, 0.75))), 0.9), ovate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.75), petal: (t) => (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.1))) * Math.min(1, Math.pow((1 - t) * 5, 0.5)), spoon: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.5)), 0.7) + 0.12 * (1 - t) };
  const blade = (c, half, shape, o = {}) => { const n = c.length - 1, N = []; for (let i = 0; i <= n; i++) { const d = unit([0, 1, 2].map((k) => c[Math.min(n, i + 1)][k] - c[Math.max(0, i - 1)][k])); let s = Math.hypot(d[0], d[1]) > 0.02 ? unit([-d[1], d[0], 0]) : [1, 0, 0]; if (o.side) s = o.side; const tw = (o.twist || 0) * (o.even ? 1 : i / n), u = cross(s, d); N.push(unit([0, 1, 2].map((k) => s[k] * Math.cos(tw) + u[k] * Math.sin(tw)))); } ribs.push({ c, w: c.map((_, i) => half * Math.max(0, SHAPE[shape](i / n))), n: N, vein: o.vein || 0, kind: o.kind || 'leaf' }); };
  const stem = (c, a, b = a * 0.6) => ribs.push({ c, w: c.map((_, i) => a + (b - a) * i / (c.length - 1)), n: null, vein: 0, kind: 'stem' });
  const bit = (p, d, L, half, m) => bits.push([...p, ...unit(d), L, half, m]);
  const low = (o, r, a, b) => a + (b - a) * Math.min(1, Math.hypot(o[0], o[1]) / r) + g() * 7; // 바깥 잎일수록 눕는다
  const crown = (r, i) => { const a = i * GOLD + g() * 0.5, q = r * Math.sqrt(R()); return [q * Math.cos(a), q * Math.sin(a), 0]; };
  const frame = (d) => { const s = unit(Math.abs(d[2]) < 0.95 ? cross(d, [0, 0, 1]) : cross(d, [1, 0, 0])); return [s, cross(s, d)]; }; // 줄기에 수직인 두 방향
  const round = (d, a, up) => { const [s, u] = frame(d); return unit([0, 1, 2].map((k) => (s[k] * Math.cos(a) + u[k] * Math.sin(a)) * Math.cos(up) + d[k] * Math.sin(up))); };
  const end = (c) => unit([0, 1, 2].map((k) => c[c.length - 1][k] - c[c.length - 2][k]));

  if (sp.id === 'miscanthus') {
    for (let i = 0; i < 92; i++) { const o = crown(0.1, i), a = Math.atan2(o[1], o[0]) + g() * 0.9, L = mix(0.8, 1.55); blade(arc(o, a, low(o, 0.1, 90, 58), mix(60, 125), L * (1.05 - 0.3 * Math.min(1, Math.hypot(o[0], o[1]) / 0.1)), 20, mix(1.3, 2.1), g() * 0.6), mix(0.0065, 0.0095), 'grass', { twist: g() * 1.6, vein: 1 }); }
    for (let i = 0; i < 13; i++) { const o = crown(0.07, i), a = Math.atan2(o[1], o[0]) + g() * 0.5, c = arc(o, a, mix(77, 89), mix(2, 16), mix(1.2, 1.6), 12, 2), tip = c[c.length - 1], d = end(c), m = groups++; stem(c, 0.0042, 0.0022); // 이삭: 가는 가지 여럿이 한쪽으로 쓸려 늘어진다
      const w = a + g() * 0.6; for (let j = 0; j < 19; j++) { const t = j / 18, q = add(tip, d, t * 0.12), aa = w + g() * 1.1, r = arc(q, aa, 86 - 8 * (1 - t) + g() * 5, mix(38, 92), mix(0.2, 0.31) * (1 - 0.2 * t), 13, 1.4); for (let k = 1; k < r.length; k++) { const v = unit([0, 1, 2].map((x) => r[k][x] - r[k - 1][x])); bit(r[k - 1], v, 0.026, 0.0018, m); for (const s of [-1, 1]) bit(r[k], add(v, round(v, R() * TAU, 0), 0.45 * s), 0.016, 0.0016, m); } } }
  } else if (sp.id === 'pennisetum') {
    for (let i = 0; i < 120; i++) { const o = crown(0.065, i), a = Math.atan2(o[1], o[0]) + g() * 0.8; blade(arc(o, a, low(o, 0.065, 90, 42), mix(80, 140), mix(0.45, 0.82), 18, mix(1.2, 1.9), g() * 0.4), mix(0.0032, 0.0048), 'grass', { twist: g() * 1.4 }); }
    for (let i = 0; i < 17; i++) { const o = crown(0.07, i), a = Math.atan2(o[1], o[0]) + g() * 0.4, c = arc(o, a, mix(70, 89), mix(12, 38), mix(0.62, 0.84), 12, 1.7), m = groups++; stem(c, 0.0022, 0.0015); const e = (Math.asin(end(c)[2]) / DEG), s = arc(c[c.length - 1], a, e, mix(12, 30), mix(0.12, 0.17), 26, 1.2);
      for (let k = 0; k < 26; k++) { const t = k / 25, r = 0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)), v = unit([0, 1, 2].map((x) => s[k + 1][x] - s[k][x])); for (let j = 0; j < 9; j++) { const w = round(v, j * GOLD + k, mix(0.55, 0.95)); bit(s[k], w, (R() < 0.18 ? 0.036 : 0.022) * r, 0.0019, m); } } }
  } else if (sp.id === 'echinacea') {
    for (let i = 0; i < 15; i++) { const o = crown(0.06, i), a = i * GOLD + g() * 0.3, p = arc(o, a, mix(38, 74), 14, mix(0.07, 0.17), 5), e = Math.asin(end(p)[2]) / DEG; stem(p, 0.0022); blade(arc(p[p.length - 1], a, e, mix(50, 95), mix(0.13, 0.2), 10, 1.1), mix(0.019, 0.028), 'lance', { vein: 3, twist: g() * 0.5 }); }
    for (let i = 0; i < 9; i++) { const o = crown(0.07, i), a = i * GOLD + g() * 0.4, c = arc(o, a, mix(66, 86), mix(-16, 8), mix(0.52, 0.88), 14, 0.9), d = end(c), tip = c[c.length - 1], m = groups++; stem(c, 0.003, 0.0026);
      for (let j = 0; j < 4; j++) { const q = c[2 + j * 2], b = j * 2.6 + i; blade(arc(q, b, mix(38, 60), mix(45, 85), mix(0.09, 0.14) * (1 - j * 0.13), 8, 1.1), 0.015 * (1 - j * 0.14), 'lance', { vein: 1, twist: g() * 0.5 }); }
      const n = 13 + Math.floor(R() * 4), [s, u] = frame(d), dr = mix(30, 72); for (let j = 0; j < n; j++) { const b = j / n * TAU + g() * 0.07, out = [0, 1, 2].map((k) => s[k] * Math.cos(b) + u[k] * Math.sin(b)), pts = [], L = mix(0.052, 0.063), dd = dr + g() * 14; let q = add(tip, out, 0.011); for (let k = 0; k <= 7; k++) { pts.push(q); const th = -dd * DEG * Math.pow(k / 7, 0.6) + 0.1; q = [0, 1, 2].map((x) => q[x] + (out[x] * Math.cos(th) + d[x] * Math.sin(th)) * L / 7); } blade(pts, 0.0078, 'petal', { side: cross(d, out), kind: 'petal', vein: 1 }); }
      for (let j = 0; j < 74; j++) { const z = 1 - (j + 0.5) / 74 * 0.96, r = Math.sqrt(1 - z * z), b = j * GOLD, v = unit([0, 1, 2].map((k) => (s[k] * Math.cos(b) + u[k] * Math.sin(b)) * r + d[k] * (z * 0.9 + 0.25))); bit(add(add(tip, d, 0.002 + z * 0.012), [0, 1, 2].map((k) => s[k] * Math.cos(b) + u[k] * Math.sin(b)), r * 0.014), v, 0.0078, 0.0014, m); } }
  } else if (sp.id === 'allium') {
    for (let i = 0; i < 17; i++) { const o = crown(0.05, i), a = i * GOLD + g() * 0.4; blade(arc(o, a, mix(48, 80), mix(80, 125), mix(0.28, 0.44), 16, 1.1, g() * 0.6), mix(0.014, 0.021), 'sword', { vein: 2, twist: g() * 1.1 }); }
    for (let i = 0; i < 6; i++) { const o = crown(0.06, i), a = i * GOLD, c = arc(o, a, mix(74, 88), mix(-10, 4), mix(0.62, 0.9), 14, 0.9), d = end(c), m = groups++, r = mix(0.047, 0.062), mid = add(c[c.length - 1], d, r * 0.9); stem(c, 0.0042, 0.0034); const n = 105;
      for (let j = 0; j < n; j++) { const z = 1 - (j + 0.5) / n * 2, q = Math.sqrt(1 - z * z), v = [q * Math.cos(j * GOLD), q * Math.sin(j * GOLD), z], p = add(mid, v, r * mix(0.86, 1)); bit(mid, v, r * 0.93, 0.0006, m); for (let k = 0; k < 6; k++) bit(p, round(v, k * TAU / 6 + j, 0.28), 0.0125, 0.0021, m); } }
  } else if (sp.id === 'salvia') {
    for (let i = 0; i < 26; i++) { const o = crown(0.08, i), a = i * GOLD; const p = arc(o, a, mix(40, 75), 15, mix(0.04, 0.11), 4), e = Math.asin(end(p)[2]) / DEG; blade(arc(p[4], a, e, mix(45, 80), mix(0.07, 0.11), 8, 1.1), mix(0.013, 0.018), 'lance', { vein: 3, twist: g() * 0.5 }); stem(p, 0.0016); }
    for (let i = 0; i < 19; i++) { const o = crown(0.07, i), a = Math.atan2(o[1], o[0]) + g() * 0.3, c = arc(o, a, mix(64, 88), mix(-14, 6), mix(0.27, 0.38), 10, 1), m = groups++; stem(c, 0.0021, 0.0016);
      for (let j = 0; j < 4; j++) for (const s of [0, Math.PI]) blade(arc(c[2 + j * 2], j * Math.PI / 2 + s + a, mix(35, 58), mix(40, 75), 0.058 * (1 - j * 0.16), 7, 1.1), 0.0095 * (1 - j * 0.15), 'lance', { vein: 1, twist: g() * 0.4 });
      const e = Math.asin(end(c)[2]) / DEG, L = mix(0.15, 0.24), n = Math.round(L / 0.0105), s = arc(c[c.length - 1], a, e, g() * 12, L, n, 1); stem(s, 0.0015, 0.0008); for (let k = 1; k < n; k++) { const t = k / n, r = Math.pow(1 - t, 0.5) * Math.min(1, 0.75 + t * 2), v = unit([0, 1, 2].map((x) => s[k + 1][x] - s[k][x])); for (let j = 0; j < 6; j++) bit(s[k], round(v, j * TAU / 6 + k * 0.52, mix(0.42, 0.8)), 0.0145 * r + 0.002, 0.0029 * (0.5 + 0.5 * r), m); } }
  } else if (sp.id === 'achillea') {
    const feather = (o, a, e, bend, L, w) => { const c = arc(o, a, e, bend, L, 20, 1.1), m = groups++; leafy.add(m); for (let k = 1; k <= 20; k++) { const v = unit([0, 1, 2].map((x) => c[k][x] - c[k - 1][x])), r = Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.86 * k / 20)), 0.8), s = unit([-Math.sin(a), Math.cos(a), 0]); bit(c[k - 1], v, L / 15, 0.0014, m); for (const q of [-1, 1]) { const d = add([0, 1, 2].map((x) => s[x] * q), v, 0.55); bit(c[k], d, w * r, 0.0018, m); bit(add(c[k], unit(d), w * r * 0.5), add(d, v, 0.9), w * r * 0.4, 0.0012, m); } } };
    for (let i = 0; i < 24; i++) feather(crown(0.08, i), i * GOLD, mix(28, 74), mix(30, 75), mix(0.17, 0.28), 0.021);
    for (let i = 0; i < 13; i++) { const o = crown(0.07, i), a = Math.atan2(o[1], o[0]) + g() * 0.4, c = arc(o, a, mix(62, 86), mix(-20, 2), mix(0.42, 0.66), 12, 0.9); stem(c, 0.0026, 0.002); for (let j = 0; j < 4; j++) feather(c[2 + j * 2], j * 2.5 + i, 50, 50, 0.085 * (1 - 0.12 * j), 0.011);
      const m = groups++, r = mix(0.042, 0.06), b0 = [c[12][0], c[12][1], c[12][2] - 0.004], top = c[12][2] + 0.026, n = 26, x = c[12][0], y = c[12][1]; for (let j = 0; j < n; j++) { const q = r * Math.sqrt((j + 0.5) / n), b = j * GOLD, p = [x + q * Math.cos(b), y + q * Math.sin(b), top - q * q * 2.6 + g() * 0.002], mm = [b0[0] * 0.45 + p[0] * 0.55, b0[1] * 0.45 + p[1] * 0.55, b0[2] * 0.72 + p[2] * 0.28]; if (j % 2) stem([b0, mm, add(p, [0, 0, -1], 0.004)], 0.0011, 0.0009); for (let k = 0; k < 9; k++) { const w = k * TAU / 9, l = k % 2 ? 0.0095 : 0.0075; bit(p, [Math.cos(w), Math.sin(w), 0.12], l, 0.0026, m); } bit(add(p, [0, 0, -1], 0.004), [0, 0, 1], 0.009, 0.004, m); } }
  } else if (sp.id === 'hosta') {
    for (let i = 0; i < 34; i++) { const t = i / 33, a = i * GOLD + g() * 0.25, o = [0.045 * Math.cos(a), 0.045 * Math.sin(a), 0], p = arc(o, a, 28 + 56 * t, mix(12, 26), mix(0.13, 0.19) * (0.8 + 0.45 * Math.sin(Math.PI * t)), 6), e = Math.asin(end(p)[2]) / DEG; stem(p, 0.0036, 0.003); blade(arc(p[6], a + g() * 0.2, e, mix(62, 96), mix(0.17, 0.225) * (1 - 0.25 * t), 13, 0.9), mix(0.056, 0.07) * (1 - 0.3 * t), 'ovate', { vein: 7, twist: g() * 0.35, even: true }); }
    for (let i = 0; i < 5; i++) { const o = crown(0.05, i), a = i * GOLD + 1, c = arc(o, a, mix(76, 87), mix(4, 16), mix(0.56, 0.7), 18, 1.6); stem(c, 0.003, 0.0009); for (let j = 0; j < 15; j++) { const k = 8 + Math.floor(j * 0.7), b = a + (j % 2 ? 1.1 : -1.1) + g() * 0.5, big = 1 - j * 0.05, q = arc(c[k], b, 15, 85, 0.05 * big, 7, 0.7); blade(q, 0.0074 * big, 'spoon', { kind: 'petal', vein: 1 }); blade(q.map((x) => x.slice()), 0.0068 * big, 'spoon', { kind: 'petal', twist: 1.5, even: true }); } }
  } else if (sp.id === 'iris') {
    for (let f = 0; f < 8; f++) { const o = crown(0.085, f), a = f * GOLD + g(), n = 6; for (let j = 0; j < n; j++) { const t = (j - (n - 1) / 2) / n, b = a + (t < 0 ? Math.PI : 0), k = 1 - Math.abs(t) * 0.75, s = [-Math.sin(a), Math.cos(a), 0]; blade(arc([o[0] + Math.cos(a) * t * 0.05, o[1] + Math.sin(a) * t * 0.05, 0], b + g() * 0.15, 90 - Math.abs(t) * 62 + g() * 3, R() < 0.2 ? mix(50, 95) : mix(4, 24), mix(0.56, 0.74) * k, 13, 2.6), mix(0.0085, 0.0125), 'sword', { vein: 2, twist: Math.PI / 2 + g() * 0.9, even: true }); void s; } }
    for (let i = 0; i < 6; i++) { const o = crown(0.07, i), a = i * GOLD, c = arc(o, a, mix(76, 89), mix(-6, 5), mix(0.6, 0.76), 10), tip = c[10]; stem(c, 0.0034, 0.0028); blade(arc(c[8], a, 84, 6, 0.1, 6), 0.008, 'lance', { vein: 1 }); const b0 = R() * TAU;
      for (let j = 0; j < 3; j++) { const b = b0 + j * TAU / 3; blade(arc(add(tip, [0, 0, 1], 0.012), b, 38, 128, mix(0.078, 0.09), 11, 0.75), 0.021, 'spoon', { kind: 'petal', vein: 3 }); blade(arc(add(tip, [0, 0, 1], 0.012), b + TAU / 6, 78, -18, mix(0.058, 0.068), 9, 1), 0.0115, 'spoon', { kind: 'petal', vein: 1 }); blade(arc(add(tip, [0, 0, 1], 0.014), b, 48, 50, 0.036, 6, 1), 0.006, 'petal', { kind: 'petal' }); } }
  } else { // 관중: 깔때기처럼 돌려난 깃꼴 잎
    for (let i = 0; i < 15; i++) { const a = i * GOLD + g() * 0.2, n = 34, L = mix(0.6, 0.84), c = arc([0.035 * Math.cos(a), 0.035 * Math.sin(a), 0], a, 52 + 32 * i / 15 + g() * 5, mix(62, 95), L, n, 1.3, g() * 0.3), s0 = g() * 0.1; stem(c, 0.0034, 0.0009);
      for (let k = 4; k <= n; k++) { const t = (k - 4) / (n - 4), r = 0.108 * L / 0.72 * Math.pow(Math.sin(Math.PI * Math.pow(0.05 + 0.95 * t, 0.8)), 0.8) + 0.006, v = unit([0, 1, 2].map((x) => c[k][x] - c[k - 1][x])), s = unit([-v[1], v[0], 0]); for (const q of [-1, 1]) { const d = unit(add(add([0, 1, 2].map((x) => s[x] * q), v, 0.42), [0, 0, -1], 0.16)); const e = Math.asin(d[2]) / DEG, b = Math.atan2(d[1], d[0]); blade(arc(c[k], b, e + 4 + s0 * 20, 26, r * mix(0.94, 1.04), 6, 1.3), Math.min(0.0088, 0.003 + r * 0.065), 'lance', { side: v, vein: 1 }); } } }
  }
  let H = 0, W = 0; const all = [...ribs.flatMap((r) => r.c), ...bits.map((b) => [b[0] + b[3] * b[6], b[1] + b[4] * b[6], b[2] + b[5] * b[6]])]; for (const p of all) { H = Math.max(H, p[2]); W = Math.max(W, Math.hypot(p[0], p[1])); }
  return { sp, H, W: W * 2, ribs, bits, groups, leafy };
}
if (typeof module !== 'undefined') module.exports = { PLANTS, makePlant };
