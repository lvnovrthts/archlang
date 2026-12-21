// #97 입면 판정 식. 원자의 칸만 읽어 축마다 값을 계산한다. 엔진 코드가 아니라 표와 그림을 재현하는 최소 계산이다.
export const T = { run: 0.35, band: 0.7, glass: 0.8, frameGap: 0.7, frameRatio: 0.55, slot: 3, closed: 0.2, open: 0.6, aligned: 0.9, line: 0.7, flush: 0.05, shallow: 0.3, bigOne: 2.5, prop: 0.05, on: 0.3, eave: 0.5, lift: 0.7, tol: 0.1 };
const r2 = (x) => Math.round(x * 100) / 100, near = (a, b, e = T.tol) => Math.abs(a - b) <= e, uniq = (xs) => [...new Set(xs)];
const area = (h) => (h.x1 - h.x0) * (h.z1 - h.z0), sum = (xs) => xs.reduce((a, b) => a + b, 0), cx = (h) => (h.x0 + h.x1) / 2, cz = (h) => (h.z0 + h.z1) / 2;
const mode = (xs) => { const m = new Map(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0]; };
const groups = (vals, e) => { const s = [...vals].sort((a, b) => a - b), g = []; for (const v of s) if (g.length && v - g.at(-1).at(-1) <= e) g.at(-1).push(v); else g.push([v]); return g.length; };

export function judge(f) {
  const { W, H, top, levels, B } = f, v = {}, m = {}, n = levels.length - 1;
  const win = f.holes.filter((h) => h.fill !== '문'), floorOf = (h) => Math.min(n - 1, Math.max(0, levels.findLastIndex((z) => z <= cz(h) + 1e-6)));
  const inner = levels.slice(1, -1), cross = (z) => win.some((h) => h.z0 < z - 0.02 && h.z1 > z + 0.02);
  const H1 = f.lines.filter((l) => l.dir === 'h' && l.proj >= 0.1 && l.kind !== '처마'), V1 = f.lines.filter((l) => l.dir === 'v' && l.proj >= 0.1);
  // ① 위아래 나눔: 창이 넘는 층은 하나로 보고, 층의 서명(창의 가로 자리·폭·채움)이 같은 이웃 층을 한 띠로 묶는다. 문이 있는 자리는 빼고 본다
  const doors = f.holes.filter((h) => h.fill === '문' && h.z0 < levels[1]), free = (h) => !doors.some((d) => h.x0 < d.x1 + 0.3 && h.x1 > d.x0 - 0.3);
  const units = []; { let a = 0; inner.concat(top).forEach((z, i) => { if (i === n - 1 || !cross(z)) { units.push([a, i + 1]); a = i + 1; } }); }
  const sign = ([a, b], drop) => win.filter((h) => cz(h) > levels[a] && cz(h) < levels[b] && (!drop || free(h))).map((h) => [r2(h.x0), r2(h.x1), h.fill, h.set > 1 ? '물러남' : ''].join(',')).sort().join(';');
  const bands = [];
  units.forEach((u) => { const g = u[0] === 0, p = bands.at(-1); const same = p && (p.first && doors.length ? sign(p.u, true) === sign(u, true) : sign(p.u) === sign(u)); if (same) { p.n += u[1] - u[0]; p.u = u; p.first = false; p.to = u[1]; } else bands.push({ u, n: u[1] - u[0], first: g, from: u[0], to: u[1] }); });
  const bn = bands.map((b) => b.n); m.bands = bands.map((b) => [b.from, b.to]);
  v.split = bn.length === 1 ? '한 덩어리' : bn.length === 2 ? (bands[0].n <= bands[1].n ? '기단과 몸통' : '몸통과 머리') : bn.length === 3 && bn[1] >= bn[0] && bn[1] >= bn[2] ? '삼분' : '여러 띠';
  // 몸통 = 1층 서명이 다르면 1층을 뺀 나머지
  const gDiff = bands.length > 1 && bands[0].n === 1, body = win.filter((h) => h.fill === '창' && (!gDiff || h.z0 >= levels[1] - 0.02)), bz = gDiff ? levels[1] : 0, bodyArea = W * (top - bz);
  // ③ 열린 비율
  const ratio = sum(body.map(area)) / bodyArea; m.ratio = r2(ratio); v.ratio = ratio <= T.closed ? '닫힘' : ratio <= T.open ? '보통' : '열림';
  // ② 구멍의 꼴: 넓이가 가장 많은 꼴
  const rows = Array.from({ length: n }, (_, k) => body.filter((h) => floorOf(h) === k).sort((a, b) => a.x0 - b.x0));
  const runsOf = (hs) => { const out = []; for (const h of hs) { const p = out.at(-1); if (p && h.x0 - p.x1 <= T.run && near(h.z0, p.z0)) p.x1 = h.x1; else out.push({ x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1 }); } return out; };
  const shape = {}; const add = (k, a) => (shape[k] = (shape[k] ?? 0) + a);
  rows.forEach((hs, k) => { const gaps = hs.slice(1).map((h, i) => h.x0 - hs[i].x1), up = hs.length ? levels[k + 1] - hs[0].z1 + (hs[0].z0 - levels[k]) : 9;
    for (const r of runsOf(hs)) { const a = area(r); if (r.z1 - r.z0 > 1.5 * B.fh && (r.z1 - r.z0) / (r.x1 - r.x0) >= T.slot) add('세로띠', a); else if (r.x1 - r.x0 >= T.band * W) add('띠창', a); else if (hs.length > 1 && Math.max(...gaps) <= T.frameGap && up <= T.frameGap && ratio >= T.frameRatio) add('격자 틀', a); else add('낱창', a); } });
  v.open = !body.length ? '빈 벽' : ratio >= T.glass ? '온 유리' : Object.entries(shape).sort((a, b) => b[1] - a[1])[0][0];
  // ④ 줄맞춤
  if (!body.length) v.align = '없음';
  else { const hasRow = (h) => { const k = floorOf(h), z = mode(rows[k].map((x) => r2(cz(x)))); return near(cz(h), z) && h.z0 >= levels[k] - 0.1 && h.z1 <= levels[k + 1] + 0.1; };
    const tall = body.every((h) => h.z1 - h.z0 > 1.5 * B.fh), col = (h, d) => { const k = floorOf(h), c = [k - d, k + d].filter((i) => rows[i]?.length); return !c.length || c.some((i) => rows[i].some((x) => near(cx(x), cx(h)))); };
    const share = (fn) => body.filter(fn).length / body.length; m.row = r2(share(hasRow)); m.col = r2(share((h) => col(h, 1))); m.col2 = r2(share((h) => col(h, 2)));
    v.align = tall ? '바둑판' : m.row < T.aligned ? '흩음' : m.col >= T.aligned ? '바둑판' : m.col2 >= T.aligned ? '엇갈림' : '층 줄만'; }
  if (v.align === '흩음') v.split = gDiff ? '기단과 몸통' : '한 덩어리'; // 흩은 창의 몸통은 층 띠로 읽지 않는다
  // ⑤ 베이 리듬: 몸통 가운데 층의 창 폭과 사이 폭
  const kt = [...rows.keys()].filter((k) => rows[k].length).sort((a, b) => Math.abs(a - n / 2) - Math.abs(b - n / 2))[0], tr = kt === undefined ? [] : rows[kt], ws = tr.map((h) => r2(h.x1 - h.x0)), gs = tr.slice(1).map((h, i) => r2(h.x0 - tr[i].x1));
  const per = (xs, p) => xs.every((x, i) => i < p || near(x, xs[i - p], 0.05)), pal = (xs) => xs.every((x, i) => near(x, xs[xs.length - 1 - i], 0.05)), c0 = (ws.length - 1) / 2;
  m.widths = ws;
  v.rhythm = tr.length < 3 ? '없음' : v.align === '흩음' || v.align === '층 줄만' ? '불규칙' : per(ws, 1) && per(gs, 1) ? '고름' : pal(ws) && pal(gs) && per(ws.filter((_, i) => Math.abs(i - c0) >= 1), 1) && ws[Math.floor(c0)] > ws[0] ? '가운데 넓힘' : per(ws, 2) && per(gs, 2) ? '번갈이' : '불규칙';
  // ⑥ 대칭
  const key = (x0, x1, z0, z1, k) => [r2(x0), r2(x1), r2(z0), r2(z1), k].join(','), mir = (hs, ls, o) => { const a = [...hs.map((h) => key(h.x0, h.x1, h.z0, h.z1, h.fill)), ...ls.map((l) => (l.dir === 'h' ? key(l.a, l.b, l.at, l.at, 'h') : key(l.at, l.at, l.a, l.b, 'v'))), ...o.map(([x, z]) => key(x, x, z, z, 'o'))].sort(), b = [...hs.map((h) => key(W - h.x1, W - h.x0, h.z0, h.z1, h.fill)), ...ls.map((l) => (l.dir === 'h' ? key(W - l.b, W - l.a, l.at, l.at, 'h') : key(W - l.at, W - l.at, l.a, l.b, 'v'))), ...o.map(([x, z]) => key(W - x, W - x, z, z, 'o'))].sort(); return a.every((x, i) => x === b[i]); };
  const all = mir(f.holes, f.lines, f.outline), up = mir(f.holes.filter((h) => h.z0 >= levels[1] - 0.02), f.lines, f.outline), hit = tr.some((h) => h.x0 < W / 2 && h.x1 > W / 2) && !V1.some((l) => near(l.at, W / 2));
  v.sym = all ? (hit ? '거울, 가운데 빈 칸' : '거울, 가운데 찬 칸') : up ? '몸통만 거울' : '없음';
  // ⑦ 방향: 끊기지 않고 이어지는 줄의 비율. 앞으로 나온 부재가 있으면 그것을 센다
  const lz = inner.filter((z) => z > bz + 0.1), bx = Array.from({ length: B.nb - 1 }, (_, b) => (b + 1) * B.bw), sh = (xs, fn) => (xs.length ? xs.filter(fn).length / xs.length : 0);
  const any = H1.length + V1.length > 0;
  m.hor = r2(any ? sh(inner, (z) => H1.some((l) => near(l.at, z, 0.3) && l.b - l.a >= 0.9 * W)) : sh(lz, (z) => !cross(z)));
  m.ver = r2(any ? sh(bx, (x) => V1.some((l) => near(l.at, x, 0.3) && l.b - l.a > 1.5 * B.fh)) : sh(bx, (x) => !body.some((h) => h.x0 < x - 0.02 && h.x1 > x + 0.02)));
  v.dir = m.hor >= T.line && m.ver >= T.line ? (any ? '격자' : '고름') : m.hor >= T.line ? '수평' : m.ver >= T.line ? '수직' : '고름';
  // ⑧ 층의 드러남
  const shown = inner.map((z) => H1.some((l) => near(l.at, z, 0.3)) || (!cross(z) && !V1.some((l) => l.a < z - 0.2 && l.b > z + 0.2 && l.b - l.a > 1.5 * B.fh))), s1 = sh(shown, Boolean);
  m.shown = r2(s1); m.shownAt = shown; v.storey = s1 >= 0.9 ? '층마다' : s1 <= 0.1 || v.align === '흩음' ? '감춤' : '묶음';
  // ⑨ 창 크기의 차례
  const as = body.map(area), med = [...as].sort((a, b) => a - b)[Math.floor(as.length / 2)], fm = rows.filter((r) => r.length).map((r) => r.map(area)), mean = fm.map((r) => sum(r) / r.length);
  const steps = mean.slice(1).map((x, i) => x - mean[i]), big = as.filter((a) => a >= T.bigOne * med).length, sizes = as.length ? groups(as, 0.1 * med) : 0;
  v.size = !as.length ? '없음' : sizes === 1 ? '모두 같음' : big === 1 && groups(as.filter((a) => a < T.bigOne * med), 0.1 * med) === 1 ? '하나가 큼' : v.align === '바둑판' && steps.every((s) => s <= 0.01) && steps.filter((s) => s < -0.1).length >= 2 ? '위로 줄어듦' : '섞임';
  // ⑩ 창의 깊이와 45도 볕의 그늘
  const sets = body.map((h) => h.set), ds = body.length ? sum(body.map((h) => h.set * area(h))) / sum(as) : 0, rng = body.length ? Math.max(...sets) - Math.min(...sets) : 0;
  m.depth = r2(ds); m.shade = body.length ? r2(1 - sum(body.map((h) => Math.max(0, h.x1 - h.x0 - h.set) * Math.max(0, h.z1 - h.z0 - h.set))) / sum(as)) : 0;
  v.depth = !body.length ? '없음' : rng > 0.2 ? '섞임' : ds <= T.flush ? '면 맞춤' : ds <= T.shallow ? '얕음' : '깊음';
  m.beyondWall = body.some((h) => h.set > B.t);
  // ⑪ 켜
  const kinds = f.over.map((o) => (o.made.includes('판') ? '발코니 켜' : o.glass >= 0.8 ? '겹 유리' : '차양 켜')); v.layer = kinds.length ? uniq(kinds).join(' + ') : '홑'; m.gaps = f.over.map((o) => o.gap);
  // ⑫ 뼈대
  v.bone = f.struct.by === '벽' ? '벽이 받침' : f.struct.off > T.on ? '뼈대가 뒤로' : f.struct.off < -T.on ? '뼈대가 앞으로' : '뼈대가 면에';
  // ⑬ 땅과 만남
  const g0 = f.holes.filter((h) => h.z0 < levels[1] - 0.02), gA = W * levels[1], gv = sum(g0.filter((h) => h.fill === '빈 칸').map(area)) / gA, gg = g0.filter((h) => h.fill === '창'), gr = sum(gg.map((h) => (h.x1 - h.x0) * (Math.min(h.z1, levels[1]) - h.z0))) / gA;
  m.ground = r2(Math.max(gv, gr)); v.foot = gv >= T.lift ? '들어 올림' : gr >= T.lift ? (Math.min(...gg.map((h) => h.set)) >= 1 ? '물러남' : '유리로 엶') : '벽으로 앉음';
  // ⑭ 위끝
  const tp = f.outline.filter((p) => p[1] > 0.01), zs = uniq(tp.map((p) => p[1])), slope = f.outline.some((p, i) => { const q = f.outline[(i + 1) % f.outline.length]; return Math.abs(p[0] - q[0]) > 0.01 && Math.abs(p[1] - q[1]) > 0.01; });
  v.crown = slope ? '기욺' : zs.length > 1 ? '단짐' : f.lines.some((l) => l.kind === '처마' && l.proj >= T.eave) ? '처마' : '평평';
  // ⑮ 모서리
  const l0 = body.length ? Math.min(...body.map((h) => h.x0)) : 9, l1 = body.length ? W - Math.max(...body.map((h) => h.x1)) : 9, ev = V1.filter((l) => l.at < 1 || l.at > W - 1), iv = V1.filter((l) => !ev.includes(l));
  v.corner = l0 <= 0.1 && l1 <= 0.1 ? '열림' : ev.length >= 2 && Math.min(...ev.map((l) => l.w)) > Math.max(0, ...iv.map((l) => l.w)) ? '굵힘' : '닫힘';
  // ⑯ 비례
  const A = H / W, asp = body.map((h) => (h.z1 - h.z0) / (h.x1 - h.x0)), par = asp.filter((a) => Math.abs(a / A - 1) <= T.prop || Math.abs(a * A - 1) <= T.prop).length;
  m.face = r2(A); v.prop = !asp.length ? '없음' : par / asp.length >= 0.9 ? '전체를 닮음' : groups(asp, 0.03) === 1 ? '창끼리 닮음' : '제각각';
  return { v, m };
}
// ⑰ 면끼리: 면의 살갗을 정하는 값 다섯을 견준다
export function four(b) {
  const K = ['open', 'align', 'layer', 'dir'], J = Object.fromEntries(Object.entries(b).map(([k, f]) => [k, judge(f)])), base = J.옆.m.ratio;
  const s = Object.fromEntries(Object.entries(J).map(([k, { v, m }]) => [k, [...K.map((x) => v[x]), `열린 비율 차 ${Math.abs(m.ratio - base) <= 0.1 ? '0.1 안' : '0.1 밖'}`].join(' | ')]));
  const rest = uniq([s.옆, s.뒤, s.건너]);
  return { value: uniq(Object.values(s)).length === 1 ? '네 면이 같음' : rest.length === 1 && s.앞 !== rest[0] ? '앞만 다름' : '면마다 다름', above: r2(b.앞.H - b.옆.H), faces: s };
}
