// #155 램프와 지하 v0 가 #142(research/reports/2026-12-27-parking-ramp/ramp.mjs)에서 복사해 고친 것.
// 고친 곳은 하나: 호형을 150° 가 아니라 반원(180°)으로 돌려 끝이 차로 격자와 나란하게 닿게 했다(경사는 14% 이하로 맞춤).
// 엔진 코드가 아니다(0단계). 법령 값의 근거는 #142 주장 번호를 이 보고서 주장표에서 그대로 인용한다.
// 평면 기준선은 램프의 안쪽 벽면이다. 차로는 기준선의 오른쪽(d > 0)에 있고 곡선은 모두 왼쪽으로 돈다.
// 그래서 곡선부에서 오프셋 d 인 선의 반지름은 r0 + d 다(r0 = 내변반경).

export const LAW = {
  rampW: { 직선1: 3.3, 직선2: 6.0, 곡선1: 3.6, 곡선2: 6.5 }, // C1 (주차장법 시행규칙 제6조 제1항 제5호 다목)
  slope: { 직선: 0.17, 곡선: 0.14 }, // C2 (같은 호 라목)
  roadSlope: { 직선: 0.085, 곡선: 0.07, len: 3 }, // C3 (같은 호 바목, 도로에서 3 m 이내 오르막)
  innerR: { 기본: 6.0, 소규모: 5.0 }, // C4 (같은 호 나목)
  curbOff: 0.3, // C1 (같은 호 다목: 벽면에서 30 cm 이상 떨어진 연석, 너비에 포함)
  clearH: 2.3, // C6 (같은 호 가목)
  clearHPark: 2.7, // C9 (주택건설기준 등에 관한 규칙 제6조의2 제1항 제2호, 2차자료)
  transRatio: 0.5, // C7 (같은 호 사목 2): 완화구간 경사 ≤ 최대 종단경사도의 1/2)
};
export const EST = {
  transLen: 3.6, // 완화구간 길이: 별표 1 을 못 읽어 #121 의 어림을 이어 쓴다(C8, 추정)
  wall: 0.3, // 램프 옆벽 두께(어림)
  rampSlab: 0.3, // 원형 램프 판 두께(어림)
  cover: 0.6, // 지상 바닥(지하 1층 천장) 구조 두께(어림, #121)
  tire: 0.1, // 타이어 반폭(어림)
};
// 설계기준자동차: 도로의 구조·시설 기준에 관한 규칙 제5조(2015 판 재수록, #121 C13). 윤거 t 는 어림.
export const VEH = {
  승용: { len: 4.7, w: 1.7, wb: 2.7, fo: 0.8, ro: 1.2, R: 6.0, t: 1.45 },
  소형: { len: 6.0, w: 2.0, wb: 3.7, fo: 1.0, ro: 1.3, R: 7.0, t: 1.7 },
};

const r3 = (v) => Math.round(v * 1000) / 1000;
export const r2 = (v) => Math.round(v * 100) / 100;

// 앞축 가운데가 그릴 수 있는 가장 작은 반지름(최소회전반지름 = 바깥 앞바퀴 중심, #121 C14 의 읽기)
export function minFrontAxleR(v) {
  const rr = Math.sqrt(v.R ** 2 - v.wb ** 2) - v.t / 2;
  return Math.hypot(rr, v.wb);
}

// ---- 꼴 정의 ----
// seg: { t: 'L', len, role } | { t: 'A', ang, role }. role: T(완화구간) | M(본 경사) | F(평탄)
// 경사는 "다스리는 선"(안쪽 차로 가운데, d = W/4) 위에서 잰다: 곡선부는 그 선이 가장 짧아 가장 가파르다(측정선은 추정, C11).
export function makeForm(kind, H, o = {}) {
  const Lt = o.transLen ?? EST.transLen;
  const r0 = o.r0 ?? LAW.innerR.기본;
  const lanes = o.lanes ?? 2;
  const sS = LAW.slope.직선, sC = LAW.slope.곡선;
  let W, segs;
  if (kind === '직선') {
    W = lanes === 2 ? LAW.rampW.직선2 : LAW.rampW.직선1;
    const g = sS, gt = g * LAW.transRatio;
    const main = (H - 2 * Lt * gt) / g;
    segs = [{ t: 'L', len: Lt, g: gt, role: 'T' }, { t: 'L', len: main, g, role: 'M' }, { t: 'L', len: Lt, g: gt, role: 'T' }];
  } else {
    W = lanes === 2 ? LAW.rampW.곡선2 : LAW.rampW.곡선1;
    const rl = r0 + W / 4; // 다스리는 선의 곡선 반지름
    if (kind === 'L형') { // 완화 → 곡선 90° → 직선 → 완화
      const gt = sS * LAW.transRatio;
      const arcDrop = sC * (Math.PI / 2) * rl;
      const main = (H - 2 * Lt * gt - arcDrop) / sS;
      segs = [{ t: 'L', len: Lt, g: gt, role: 'T' }, { t: 'A', ang: Math.PI / 2, g: sC, role: 'M' }, { t: 'L', len: main, g: sS, role: 'M' }, { t: 'L', len: Lt, g: gt, role: 'T' }];
    } else if (kind === '호형') { // #155: 완화 → 반원(180°, 경사 ≤ 14%) → 모자라면 직선 17% → 완화
      const gt = sC * LAW.transRatio;
      const ang = Math.PI;
      const need = (H - 2 * Lt * gt) / (ang * rl);
      const g = Math.min(sC, need);
      const rest = (H - 2 * Lt * gt - g * ang * rl) / sS;
      segs = [{ t: 'L', len: Lt, g: gt, role: 'T' }, { t: 'A', ang, g, role: 'M' }];
      if (rest > 1e-6) segs.push({ t: 'L', len: rest, g: sS, role: 'M' });
      segs.push({ t: 'L', len: Lt, g: gt, role: 'T' });
    } else if (kind === '원형') { // 한 바퀴(360°)에 한 층. 경사는 한 바퀴 길이로 정해진다
      const ang = 2 * Math.PI;
      const g = H / (ang * rl + Lt); // 완화구간 경사 g/2 둘 = 길이 Lt 하나만큼
      segs = [{ t: 'L', len: Lt, g: g / 2, role: 'T' }, { t: 'A', ang, g, role: 'M' }, { t: 'L', len: Lt, g: g / 2, role: 'T' }];
    } else throw new Error(`모르는 꼴: ${kind}`);
  }
  return { kind, H, W, r0, lanes, Lt, segs };
}

// 기준선(안쪽 벽면)을 따라가며 자세를 만든다. 시작 (0,0), 방향 +y.
export function walk(form, start = [0, 0], th0 = Math.PI / 2) {
  let p = [...start], th = th0, s = 0;
  const out = [];
  for (const sg of form.segs) {
    const len = sg.t === 'L' ? sg.len : sg.ang * form.r0;
    const c = sg.t === 'A' ? [p[0] - Math.sin(th) * form.r0, p[1] + Math.cos(th) * form.r0] : null;
    out.push({ ...sg, s0: s, len, p0: [...p], th0: th, c });
    if (sg.t === 'L') p = [p[0] + Math.cos(th) * len, p[1] + Math.sin(th) * len];
    else {
      const a0 = th - Math.PI / 2; // 중심에서 본 시작점의 각
      th += sg.ang;
      p = [c[0] + form.r0 * Math.cos(a0 + sg.ang), c[1] + form.r0 * Math.sin(a0 + sg.ang)];
    }
    s += len;
  }
  return { segs: out, total: s, end: p, thEnd: th };
}

// 기준선 위 s 에서 오른쪽으로 d 떨어진 점
export function at(W, s, d) {
  const segs = W.segs;
  let sg = segs[0];
  if (s >= 0) sg = segs.find((x) => s <= x.s0 + x.len + 1e-9) ?? segs[segs.length - 1];
  const u = s - sg.s0;
  if (sg.t === 'L' || u < 0 || u > sg.len) {
    // 직선, 또는 시작 앞·끝 뒤로 늘인 직선
    const base = u < 0 || sg.t === 'L' ? sg : null;
    let p, th;
    if (base) { th = sg.th0; p = [sg.p0[0] + Math.cos(th) * u, sg.p0[1] + Math.sin(th) * u]; }
    else { th = W.thEnd; const e = u - sg.len; p = [W.end[0] + Math.cos(th) * e, W.end[1] + Math.sin(th) * e]; }
    return { p: [p[0] + Math.sin(th) * d, p[1] - Math.cos(th) * d], th };
  }
  const r0 = Math.hypot(sg.p0[0] - sg.c[0], sg.p0[1] - sg.c[1]);
  const a = sg.th0 - Math.PI / 2 + u / r0;
  const r = r0 + d;
  return { p: [sg.c[0] + r * Math.cos(a), sg.c[1] + r * Math.sin(a)], th: a + Math.PI / 2 };
}

// 점 q 의 기준선 오프셋 d. s 창(sLo~sHi) 안의 조각만 본다(원형은 평면이 겹치므로).
export function offsetOf(Wk, q, sLo, sHi, dHint) {
  let best = null;
  const segs = Wk.segs;
  const last = segs.length - 1;
  segs.forEach((sg, i) => {
    if (sg.s0 > sHi || sg.s0 + sg.len < sLo) return;
    let u, d;
    if (sg.t === 'L') {
      const dir = [Math.cos(sg.th0), Math.sin(sg.th0)];
      const v = [q[0] - sg.p0[0], q[1] - sg.p0[1]];
      u = v[0] * dir[0] + v[1] * dir[1];
      d = v[0] * dir[1] - v[1] * dir[0];
      const lo = i === 0 ? -1e9 : -1e-6, hi = i === last ? 1e9 : sg.len + 1e-6;
      if (u < lo || u > hi) return;
    } else {
      const r0 = Math.hypot(sg.p0[0] - sg.c[0], sg.p0[1] - sg.c[1]);
      const a0 = sg.th0 - Math.PI / 2;
      let a = Math.atan2(q[1] - sg.c[1], q[0] - sg.c[0]) - a0;
      // 창 안의 각으로 맞춘다(360° 곡선이면 s 창 가운데에 가까운 쪽)
      const mid = ((sLo + sHi) / 2 - sg.s0) / r0;
      while (a < mid - Math.PI) a += 2 * Math.PI;
      while (a > mid + Math.PI) a -= 2 * Math.PI;
      if (a < -1e-6 || a > sg.ang + 1e-6) return;
      u = a * r0;
      d = Math.hypot(q[0] - sg.c[0], q[1] - sg.c[1]) - r0;
    }
    const sAbs = sg.s0 + u;
    if (sAbs < sLo || sAbs > sHi) return;
    const score = Math.abs(d - dHint);
    if (!best || score < best.score) best = { d, s: sAbs, score };
  });
  return best;
}

// ---- 종단(펼친 단면) ----
export function profile(form) {
  const rl = form.r0 + form.W / 4;
  let x = 0, z = 0;
  const pts = [[0, 0]];
  const rows = [];
  for (const sg of form.segs) {
    const len = sg.t === 'L' ? sg.len : sg.ang * rl; // 다스리는 선 위 길이
    const cl = sg.t === 'L' ? sg.len : sg.ang * (form.r0 + form.W / 2); // 차로 전체의 가운데 선 길이
    x += len; z -= sg.g * len;
    pts.push([x, z]);
    rows.push({ t: sg.t, role: sg.role, len: r3(len), cl: r3(cl), g: r3(sg.g), ang: sg.ang ? r2((sg.ang * 180) / Math.PI) : 0 });
  }
  return { pts: pts.map((p) => [r3(p[0]), r3(p[1])]), len: r3(x), drop: r3(-z), rows };
}

// ---- 바닥(평면 넓이와 둘레 사각형) ----
export function footprint(form, start, th0) {
  const Wk = start ? walk(form, start, th0) : walk(form);
  const a = EST.wall, d0 = -a, d1 = form.W + a;
  const polys = [];
  let area = 0;
  const seen = [];
  for (const sg of Wk.segs) {
    const pts = [];
    const n = sg.t === 'L' ? 1 : Math.max(8, Math.ceil(sg.ang / 0.08));
    for (let i = 0; i <= n; i++) pts.push(at(Wk, sg.s0 + (sg.len * i) / n, d0).p);
    for (let i = n; i >= 0; i--) pts.push(at(Wk, sg.s0 + (sg.len * i) / n, d1).p);
    const key = pts.map((p) => p.map((v) => Math.round(v * 2))).join(';');
    const dup = seen.includes(key); // 원형: 위·아래 완화구간이 같은 평면 자리
    seen.push(key);
    const ar = sg.t === 'L' ? sg.len * (d1 - d0) : (sg.ang / 2) * ((form.r0 + d1) ** 2 - (form.r0 + d0) ** 2);
    if (!dup) area += ar;
    polys.push({ pts, role: sg.role, dup });
  }
  const all = polys.flatMap((p) => p.pts);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  return { polys, area: r2(area), box: box.map(r2), boxArea: r2((box[2] - box[0]) * (box[3] - box[1])), Wk };
}

// ---- 회전 궤적 (자전거 모형, 추적선) ----
// 앞축 가운데가 기준선에서 g 떨어진 길잡이 선을 따라가고, 뒤축은 앞축 쪽으로 끌려온다.
// 차체·바퀴의 점마다 기준선 오프셋 d 를 재서 벽면(0, W)·연석(0.3, W − 0.3)·차로 가운데 선(W/2)과의 여유를 낸다.
export function sweep(form, v, lane, g, o = {}) {
  const Wk = o.Wk ?? walk(form);
  const W = form.W;
  const ext = o.ext ?? v.len + 4;
  const ds = o.ds ?? 0.05;
  const lo = lane === 'out' ? W / 2 : 0, hi = lane === 'in' ? W / 2 : W;
  const hint = (lo + hi) / 2;
  const body = [];
  const step = 0.1;
  const corners = [[-v.ro, v.w / 2], [v.wb + v.fo, v.w / 2], [v.wb + v.fo, -v.w / 2], [-v.ro, -v.w / 2]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % 4]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let k = 0; k < n; k++) body.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const yw = v.t / 2 + EST.tire;
  const wheels = [[0, yw], [0, -yw], [v.wb, yw], [v.wb, -yw]];
  let F = at(Wk, -ext, g).p;
  let Rr = at(Wk, -ext - v.wb, g).p; // 처음엔 곧게 서 있다
  const res = { wallIn: Infinity, wallOut: Infinity, curbIn: Infinity, curbOut: Infinity, lane: Infinity };
  const where = {};
  const poses = [];
  const touch = [];
  const local = (P, th, [x, y]) => [P[0] + Math.cos(th) * x - Math.sin(th) * y, P[1] + Math.sin(th) * x + Math.cos(th) * y];
  const sEnd = Wk.total + ext;
  let k = 0;
  let worst = null;
  for (let s = -ext; s <= sEnd + 1e-9; s += ds, k++) {
    const Fn = at(Wk, s, g).p;
    const dir = [Fn[0] - Rr[0], Fn[1] - Rr[1]];
    const L = Math.hypot(dir[0], dir[1]);
    Rr = [Fn[0] - (dir[0] / L) * v.wb, Fn[1] - (dir[1] / L) * v.wb];
    F = Fn;
    const th = Math.atan2(F[1] - Rr[1], F[0] - Rr[0]);
    const sLo = s - v.len - 3, sHi = s + v.fo + 3;
    const upd = (key, val, q) => { if (val < res[key]) { res[key] = val; where[key] = { s: r2(s), q: q.map(r2) }; } };
    for (const b of body) {
      const q = local(Rr, th, b);
      const o2 = offsetOf(Wk, q, sLo, sHi, hint);
      if (!o2) continue;
      upd('wallIn', o2.d, q);
      upd('wallOut', W - o2.d, q);
      if (lane !== 'one') upd('lane', lane === 'in' ? W / 2 - o2.d : o2.d - W / 2, q);
      const depth = o2.d < 0 ? -o2.d : o2.d - W;
      if (depth > 0 && s >= 0 && s <= Wk.total && (!worst || depth > worst.depth)) worst = { s: r2(s), q: q.map(r2), side: o2.d < 0 ? '안쪽 벽' : '바깥 벽', depth: r3(depth) };
    }
    if (worst) { touch.push(worst); worst = null; }
    for (const b of wheels) {
      const q = local(Rr, th, b);
      const o2 = offsetOf(Wk, q, sLo, sHi, hint);
      if (!o2) continue;
      upd('curbIn', o2.d - LAW.curbOff, q);
      upd('curbOut', W - LAW.curbOff - o2.d, q);
    }
    if (o.keep && k % Math.round((o.keepEvery ?? 1.5) / ds) === 0 && s >= -1 && s <= Wk.total + 1) poses.push({ s: r2(s), body: corners.map((c) => local(Rr, th, c).map(r2)) });
    if (o.trace && s >= -1 && s <= Wk.total + 1) {
      (res.trace ??= { outerFront: [], innerSide: [] });
      if (k % 4 === 0) {
        res.trace.outerFront.push(local(Rr, th, [v.wb + v.fo, -v.w / 2]).map(r2));
        res.trace.innerSide.push(local(Rr, th, [0, v.w / 2]).map(r2));
      }
    }
  }
  const out = Object.fromEntries(Object.entries(res).filter(([k2]) => k2 !== 'trace').map(([k2, val]) => [k2, r3(val)]));
  // 이 차로가 쓰는 벽과 연석: 안쪽 차로는 안쪽 벽·안쪽 연석, 바깥 차로는 바깥 벽·바깥 연석
  out.wall = lane === 'in' ? out.wallIn : lane === 'out' ? out.wallOut : Math.min(out.wallIn, out.wallOut);
  out.curb = lane === 'in' ? out.curbIn : lane === 'out' ? out.curbOut : Math.min(out.curbIn, out.curbOut);
  if (lane === 'one') out.lane = Infinity;
  out.where = where;
  // 닿는 자리: 기준선 위치 s 로 이어진 구간으로 묶고 가장 깊은 점을 남긴다
  const spans = [];
  for (const t of touch) {
    const last = spans[spans.length - 1];
    if (last && t.s - last.s1 <= ds * 1.5 + 1e-9 && last.side === t.side) { last.s1 = t.s; if (t.depth > last.depth) Object.assign(last, { depth: t.depth, q: t.q, sAt: t.s }); }
    else spans.push({ s0: t.s, s1: t.s, side: t.side, depth: t.depth, q: t.q, sAt: t.s });
  }
  out.touch = spans;
  out.touchPts = touch.filter((_, i) => i % 10 === 0).map((t) => t.q);
  if (o.keep) out.poses = poses;
  if (res.trace) out.trace = res.trace;
  // 조향 가능: 곡선부에서 길잡이 반지름이 앞축 최소 반지름보다 커야 한다
  const curves = form.segs.filter((sg) => sg.t === 'A');
  out.steerOk = curves.every(() => form.r0 + g >= minFrontAxleR(v) - 1e-9);
  return out;
}

// 차로 안에서 길잡이 선을 옮겨 가며 가장 나은 자리를 찾는다(벽·연석·차로 선 여유의 최솟값을 가장 크게)
export function bestGuide(form, v, lane, o = {}) {
  const W = form.W;
  const lo = lane === 'out' ? W / 2 : 0, hi = lane === 'in' ? W / 2 : W;
  const Wk = walk(form);
  let best = null;
  const stepG = o.stepG ?? 0.05;
  for (let g = lo + v.t / 2 + 0.1; g <= hi - v.t / 2 - 0.1 + 1e-9; g += stepG) {
    const r = sweep(form, v, lane, g, { Wk, ds: o.ds ?? 0.1 });
    const score = Math.min(r.wall, r.curb, r.lane);
    if (!best || score > best.score) best = { g: r3(g), score: r3(score), r };
  }
  return best;
}
