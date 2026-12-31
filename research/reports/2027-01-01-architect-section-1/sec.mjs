// #186 단면 그리기와 검사. 좌표는 m, x 는 단면 가로(남 → 북), z 위가 +. 지면 GL = 0.
// 요소: 판(slab), 벽(wall), 지붕(roof), 계단(stair), 사람(person), 치수(dim), 글자(text).
// 계단은 단 높이 r, 디딤판 t, 계단판 두께(waist) w 로 만들고, check() 가 단 높이·디딤판·두께·위아래 물림·머리 높이를 따로 잰다.
export const SLAB = 0.25; // 바닥판 두께(추정, 철근콘크리트 근생 흔한 값)
export const WALL = 0.2; // 벽 두께(추정)
export const RULE = { riserMax: 0.2, treadMin: 0.24, blondel: [0.6, 0.66], waistMin: 0.15, head: 2.1, person: 1.7 };
export const r2 = (v) => Math.round(v * 100) / 100;
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [r2(x), r2(z)]);

// 바닥판: 윗면 z, x0~x1. 두께는 아래로
export const slab = (x0, x1, z, o = {}) => ({ t: 'slab', p: rect(x0, z - SLAB, x1, z), z, x0, x1, ...o });
export const roof = (x0, x1, z, o = {}) => ({ t: 'roof', p: rect(x0, z - SLAB, x1, z), z, x0, x1, ...o });
export const wall = (x, z0, z1, o = {}) => ({ t: 'wall', p: rect(x - WALL / 2, z0, x + WALL / 2, z1), ...o });
export const glass = (x, z0, z1) => ({ t: 'glass', p: [[r2(x), r2(z0)], [r2(x), r2(z1)]] });
export const poly = (p, o = {}) => ({ t: 'solid', p: p.map(([x, z]) => [r2(x), r2(z)]), ...o });
export const ground = (pts) => ({ t: 'ground', p: pts });
export const zone = (p) => ({ t: 'zone', p });
export const ghost = (p) => ({ t: 'ghost', p });
export const label = (at, text, o = {}) => ({ t: 'text', at, text, ...o });
export const dimv = (x, z0, z1, text, off = 0.5) => ({ t: 'dim', p: [[x, z0], [x, z1]], off, text });
export const dimh = (x0, x1, z, text, off = -0.5) => ({ t: 'dim', p: [[x0, z], [x1, z]], off, text });
export const person = (x, z) => ({ t: 'person', x, z });
export const arrow = (p, text) => ({ t: 'arrow', p, text });

/**
 * 곧은 계단 한 줄. (x0, z0) 에서 dir(+1 북쪽, -1 남쪽)으로 rise 만큼 오른다.
 * 단 수 n = ceil(rise / 0.18), 디딤판 t, 계단판 두께 w(디딤 모서리 선에 수직).
 * 돌려주는 것: 다각형, 위층 판을 뚫어야 하는 구간 [xa, xb](머리 높이 2.1 m 를 지키는 가장 짧은 구멍), 위 끝 x.
 */
export function stair(x0, z0, rise, dir = 1, { t = 0.27, w = 0.17, rmax = 0.18, upperSlab = SLAB } = {}) {
  const n = Math.ceil(rise / rmax - 1e-9), r = rise / n, run = (n - 1) * t, xTop = x0 + dir * run, z1 = z0 + rise;
  const cos = t / Math.hypot(r, t), drop = w / cos; // 수직으로 잰 계단판 두께
  const saw = [[x0, z0]];
  for (let i = 1; i <= n; i++) {
    const xi = x0 + dir * (i - 1) * t;
    saw.push([xi, z0 + i * r]);
    if (i < n) saw.push([xi + dir * t, z0 + i * r]);
  }
  const zsTop = z1 - r - drop; // 위 끝에서 계단판 밑면 높이
  const xFoot = x0 + dir * (drop * t) / r; // 밑면이 아래 바닥과 만나는 x
  const p = [...saw, [xTop, Math.min(zsTop, z1 - upperSlab)], [xFoot, z0]].map(([x, z]) => [r2(x), r2(z)]);
  // 머리 높이: 디딤 모서리 i 의 높이 z0 + i r. 위층 판 밑면(z1 - SLAB)과 2.1 m 이상 떨어지려면 i r ≤ rise - SLAB - 2.1
  const k = Math.floor((rise - upperSlab - RULE.head) / r + 1e-9); // 판 아래에 둘 수 있는 마지막 디딤 모서리 번호
  const xa = x0 + dir * Math.max(0, k) * t; // 그 다음 모서리부터 구멍이 필요하다 (여유: 한 디딤 앞에서 끊는다)
  const open = dir > 0 ? [r2(xa), r2(xTop)] : [r2(xTop), r2(xa)];
  return { t: 'stair', p, x0, z0, z1, n, r, tread: t, w, dir, xTop: r2(xTop), open, zsTop: r2(zsTop) };
}

// ---------- 검사 ----------
// 연직선 x 위에서 다각형들의 경계가 지나는 높이들
function crossings(polys, x) {
  const zs = [];
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const [a, b] = [p[i], p[(i + 1) % p.length]];
    if ((a[0] - x) * (b[0] - x) < 0 || (Math.abs(a[0] - x) < 1e-9 && Math.abs(b[0] - x) > 1e-9)) {
      if (Math.abs(b[0] - a[0]) < 1e-9) continue;
      zs.push(a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]));
    }
  }
  return zs;
}
/** 한 단면의 계단을 모두 검사한다. els = 단면 요소 배열. 돌려주는 것: 계단마다 { ok, 항목별 값, 문제 } */
export function check(els) {
  const solids = els.filter((e) => ['slab', 'roof', 'wall', 'solid', 'stair'].includes(e.t));
  return els.filter((e) => e.t === 'stair').map((s) => {
    const others = solids.filter((e) => e !== s).map((e) => e.p);
    const bad = [];
    if (s.r > RULE.riserMax + 1e-9) bad.push(`단 높이 ${r2(s.r)} > ${RULE.riserMax}`);
    if (s.tread < RULE.treadMin - 1e-9) bad.push(`디딤판 ${s.tread} < ${RULE.treadMin}`);
    const bl = 2 * s.r + s.tread;
    if (bl < RULE.blondel[0] || bl > RULE.blondel[1]) bad.push(`2R+T ${r2(bl)} 범위 밖`);
    if (s.w < RULE.waistMin) bad.push(`계단판 두께 ${s.w} < ${RULE.waistMin}`);
    // 아래 물림: 첫 단 앞 x0 바로 아래에 바닥(판 또는 지면)이 있어야 한다
    const footX = s.x0 + s.dir * 0.05;
    const under = solids.filter((e) => e !== s && e.t !== 'wall').some((e) => crossings([e.p], footX).some((z) => Math.abs(z - s.z0) < 0.02));
    const onGround = els.some((e) => e.t === 'ground' && Math.abs(s.z0 - groundAt(e.p, footX)) < 0.02);
    if (!under && !onGround) bad.push('아래 끝이 바닥에 닿지 않는다');
    // 위 물림: 위 끝 바로 너머(xTop + dir·0.05)에 윗면이 z1 인 판이 있고, 계단판 밑면이 그 판 밑면보다 낮거나 같아야 한다
    const topX = s.xTop + s.dir * 0.05;
    const upper = solids.filter((e) => e !== s && (e.t === 'slab' || e.t === 'solid')).find((e) => crossings([e.p], topX).some((z) => Math.abs(z - s.z1) < 0.02));
    if (!upper) bad.push('위 끝이 위층 판에 닿지 않는다');
    else if (s.zsTop > s.z1 - SLAB + 1e-6) bad.push('계단판 밑면이 위층 판 밑면보다 높다(판 끝에 다 물리지 않음)');
    // 머리 높이: 디딤 모서리마다 바로 위 고체 밑면까지
    let head = Infinity;
    for (let i = 1; i <= s.n; i++) {
      const x = s.x0 + s.dir * ((i - 1) * s.tread + 0.02), z = s.z0 + i * s.r;
      const above = crossings(others, x).filter((q) => q > z + 0.01);
      if (above.length) head = Math.min(head, Math.min(...above) - z);
    }
    if (head < RULE.head - 1e-6) bad.push(`머리 높이 ${r2(head)} < ${RULE.head}`);
    return { ok: bad.length === 0, n: s.n, r: r2(s.r), tread: s.tread, blondel: r2(bl), waist: s.w, head: head === Infinity ? null : r2(head), bad };
  });
}
export function groundAt(p, x) {
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b] = [p[i], p[i + 1]];
    if ((x - a[0]) * (x - b[0]) <= 0 && b[0] !== a[0]) return a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
  }
  return NaN;
}

// ---------- 해 ----------
// 서울 북위 37.57°. 남중 고도 = 90 − 위도 + 적위. 동지 −23.44°, 춘추분 0°, 하지 +23.44°
export const LAT = 37.57;
export const SUN = { 동지: r2(90 - LAT - 23.44), 춘추분: r2(90 - LAT), 하지: r2(90 - LAT + 23.44) };
function segHit(p, d, a, b) {
  // 반직선 p + u d (u > 0) 와 선분 a-b 의 교차
  const ex = b[0] - a[0], ez = b[1] - a[1], den = d[0] * ez - d[1] * ex;
  if (Math.abs(den) < 1e-12) return false;
  const u = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den, v = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
  return u > 1e-6 && v >= 0 && v <= 1;
}
/** 남중한 해(남쪽 = x 가 작은 쪽)에서 바닥 윗면 점이 빛을 받나. 가리는 것: 판·지붕·벽·고체·지면 아래 땅(ground 다각형 닫힌 것) */
export function lit(els, pt, altDeg) {
  const a = (altDeg * Math.PI) / 180, d = [-Math.cos(a), Math.sin(a)];
  const p = [pt[0], pt[1] + 0.02];
  for (const e of els) {
    if (!['slab', 'roof', 'wall', 'solid', 'earth'].includes(e.t)) continue; // 계단은 평면에서 너비 일부(약 1.2 m)만 차지하므로 볕을 막는 것으로 치지 않는다
    for (let i = 0; i < e.p.length; i++) if (segHit(p, d, e.p[i], e.p[(i + 1) % e.p.length])) return false;
  }
  return true;
}
/** 실내 바닥(판 윗면, inside 표시된 것)의 직달 일사 길이. step 0.1 m */
export function litLength(els, altDeg, step = 0.1) {
  let all = 0, on = 0;
  const segs = [];
  for (const e of els.filter((q) => q.t === 'slab' && q.inside)) {
    let run = null;
    for (let x = e.x0 + step / 2; x < e.x1; x += step) {
      all += step;
      const ok = lit(els, [x, e.z], altDeg);
      if (ok) { on += step; if (!run) run = [x - step / 2, e.z]; }
      if (!ok && run) { segs.push([run, [x - step / 2, e.z]]); run = null; }
    }
    if (run) segs.push([run, [e.x1, e.z]]);
  }
  return { all: r2(all), on: r2(on), share: all ? Math.round((100 * on) / all) : 0, segs };
}

// ---------- 그림 도형으로 ----------
// ox, oz 만큼 옮겨 그림 좌표(0 이상)로 바꾼다
export function shapes(els, ox, oz, { litSegs = [] } = {}) {
  const P = ([x, z]) => [r2(x + ox), r2(z + oz)];
  const out = [];
  const order = { zone: 0, ghost: 1, ground: 2, earth: 2, slab: 3, roof: 3, wall: 3, solid: 3, stair: 3, glass: 4, person: 5, dim: 6, text: 7, arrow: 7 };
  for (const e of [...els].sort((a, b) => (order[a.t] ?? 9) - (order[b.t] ?? 9))) {
    if (e.t === 'zone') out.push({ kind: 'polygon', points: e.p.map(P), role: 'zone' });
    else if (e.t === 'ghost') out.push({ kind: e.p.length > 2 && e.closed !== false ? 'polygon' : 'polyline', points: e.p.map(P), role: 'ghost' });
    else if (e.t === 'ground') out.push({ kind: 'polyline', points: e.p.map(P), role: 'cut' });
    else if (e.t === 'earth') out.push({ kind: 'polygon', points: e.p.map(P), role: 'mass' });
    else if (['slab', 'roof', 'wall', 'solid', 'stair'].includes(e.t)) out.push({ kind: 'polygon', points: e.p.map(P), role: e.accent ? 'accent' : 'cut' });
    else if (e.t === 'glass') out.push({ kind: 'polyline', points: e.p.map(P), role: 'opening' });
    else if (e.t === 'person') {
      const { x, z } = e, H = RULE.person;
      out.push({ kind: 'circle', at: P([x, z + H - 0.12]), r: 0.12, role: 'beyond' });
      out.push({ kind: 'polyline', points: [[x - 0.18, z], [x, z + 0.85], [x + 0.18, z]].map(P), role: 'beyond' });
      out.push({ kind: 'polyline', points: [[x, z + 0.85], [x, z + H - 0.24]].map(P), role: 'beyond' });
      out.push({ kind: 'polyline', points: [[x - 0.22, z + 0.95], [x, z + 1.3], [x + 0.22, z + 0.95]].map(P), role: 'beyond' });
    } else if (e.t === 'dim') out.push({ kind: 'dim', points: e.p.map(P), offset: e.off, text: e.text });
    else if (e.t === 'text') out.push({ kind: 'text', at: P(e.at), text: e.text, size: e.size || 's', ...(e.anchor ? { anchor: e.anchor } : {}) });
    else if (e.t === 'arrow') out.push({ kind: 'arrow', points: e.p.map(P), role: 'accent', ...(e.text ? { text: e.text } : {}) });
  }
  for (const [a, b] of litSegs) out.push({ kind: 'polyline', points: [P([a[0], a[1] + 0.06]), P([b[0], b[1] + 0.06])], role: 'accent' });
  return out;
}
