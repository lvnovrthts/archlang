// #178 지하 한 층 주차 평면 생성기(시험판)와 재는 함수. 엔진 코드가 아니다(0단계). 이름은 시험 표기이고 스키마가 아니다.
// 규칙은 #176(R-2026-12-31-ramp-position-forms)과 #177(R-2026-12-31-parking-circulation-core)에서 왔다.
// 막다른 길 16 m 한도는 #177-가 추천안 A 를 "추천안 가정"으로 쓴 것이다(결정 아님).
// 좌표 m, 대지 남서 모서리가 원점, 도로는 남쪽(y = 0), y 위쪽이 +.

export const r2 = (x) => Math.round(x * 100) / 100;
const r1 = (x) => Math.round(x * 10) / 10;

// ---------- 매개변수 ----------
const BASE = {
  t: 0.3, // 지하 벽
  sw: 2.5, sd: 5.0, aisle: 6.0, col: 0.6, // 칸·차로·기둥 (#170·#177 K)
  clear: 2.3, soffit: 0.6, // 맑은 높이, 위 바닥 판 (#176 K)
  Lt: 3.65, // 완화 길이: 규칙용 장(Hurontario·Bloor 7.5% × 3.65 m, #176 C16·C19)
  H: 3.5, // 내려가는 높이 기본값: 규칙용 장 Bloor 3.42·Hurontario 3.56 의 평균(#176 C33)
  core: [4.8, 6.0], // 코어 형식(#155~#170 그대로)
  deadMax: 16, // #177-가 추천안 A(추천안 가정): 막다른 통로 16 m 이하
  splitAt: 400, // 규칙용 장: 클레어몬트 439·Erin Mills 736·Bloor 1035 는 램프 둘, Hurontario 34·Lakeshore 60 은 하나
  lane2At: 50, // 50대 이상 두 차로(국내, #176 C5)
};
// v0: 규칙용 장의 물매(미시소가 넷 15% + 7.5% 완화, Hurontario 의 굽은 램프도 15%)
export const V0 = { ...BASE, name: 'v0', g: 15, gc: 15, gT: 7.5 };
// v1: 조정용 장(아일랜드 셋: 1:20, 1:10, 1:12?)을 보고 고친 값. 맥락(나라)별 주 구간 물매 = 그 맥락에서 가장 가파른 값 10%, 완화 1:20
export const V1 = { ...BASE, name: 'v1', g: 10, gc: 10, gT: 5 };
// v2: v1 에서 굽은 램프가 사라져(F5) 한 번 더 고친 것. 규칙용 장 비치로드의 중심선 반경 10.6 m 굽은 꼴을 후보에 더한다(#176 C25)
export const V2 = { ...V1, name: 'v2', forms: ['straight', 'curved', 'curvedL', 'uturn'], RcBig: 10.6 };

// ---------- 램프 셋: 직선, 굽은 90°, ㄷ자(되돌이) ----------
// 모두 대지 남서쪽에서 도로(남)로부터 북쪽으로 들어간다. 돌려놓기(동쪽·다른 변)는 아직 없다(다음에 고칠 것 1).
function arcPts(c, r, a0, a1, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([r2(c[0] + r * Math.cos(a)), r2(c[1] + r * Math.sin(a))]); }
  return out;
}
// 종단: 구간 [{len, g}] → 위가 트여야 하는 길이(면이 -(맑은 높이+판) 보다 낮아지는 지점)
function profile(P, segs) {
  let s = 0, z = 0, open = null;
  const need = -(P.clear + P.soffit);
  for (const sg of segs) {
    const z1 = z - (sg.len * sg.g) / 100;
    if (open === null && z1 <= need) open = s + ((z - need) / ((sg.g || 1e-9) / 100));
    s += sg.len; z = z1;
  }
  return { L: r2(s), drop: r2(-z), open: r2(open === null ? s : open) };
}

export function ramp(P, form, H, lanes2) {
  const { t, Lt, gT } = P;
  if (form === 'straight') {
    const wb = lanes2 ? 6.6 : 3.9;
    const main = Math.max(0, (H - (2 * Lt * gT) / 100) / (P.g / 100));
    const L = 2 * Lt + main;
    const pr = profile(P, [{ len: Lt, g: gT }, { len: main, g: P.g }, { len: Lt, g: gT }]);
    const box = [t, t, t + wb, t + L];
    return {
      form, label: '직선', wb, box, poly: [[t, t], [t + wb, t], [t + wb, t + L], [t, t + L]].map((p) => p.map(r2)),
      path: [[t + wb / 2, t], [t + wb / 2, t + L]].map((p) => p.map(r2)),
      entry: [r2(t + wb / 2), t], exit: [r2(t + wb / 2), r2(t + L)], exitDir: 'N', exitRect: [t, t + L - 0.05, t + wb, t + L + 0.05],
      core: null, ...pr, gMain: P.g,
    };
  }
  if (form === 'curved' || form === 'curvedL') {
    const wb = lanes2 ? 7.1 : 4.2; // 굽은 폭 6.5(+넓힘)·3.6 + 벽
    const Ri = form === 'curvedL' ? r2(P.RcBig - wb / 2) : lanes2 ? 6 : 5; // 내변 6·5 (#176 C1·C4), 큰 반경은 중심선 10.6

    const rm = Ri + wb / 2, arc = (Math.PI / 2) * rm;
    let gc = P.gc, rest = H - (2 * Lt * gT) / 100 - (arc * gc) / 100;
    if (rest < 0) { gc = ((H - (2 * Lt * gT) / 100) / arc) * 100; rest = 0; }
    const main = rest / (P.g / 100), a = Lt + main;
    const c = [t + wb + Ri, t + a];
    const pr = profile(P, [{ len: Lt, g: gT }, { len: main, g: P.g }, { len: arc, g: gc }, { len: Lt, g: gT }]);
    const yT = c[1] + Ri, yB = c[1] + Ri + wb;
    const ring = [[t, t], [t + wb, t], ...arcPts(c, Ri, Math.PI, Math.PI / 2), [c[0] + Lt, yT], [c[0] + Lt, yB], ...arcPts(c, Ri + wb, Math.PI / 2, Math.PI)];
    const box = [t, t, c[0] + Lt, yB];
    const ex = [r2(c[0] + Lt), r2((yT + yB) / 2)];
    return {
      form, label: '굽은 90°', wb, Ri, box, poly: ring.map((p) => p.map(r2)),
      path: [[t + wb / 2, t], [t + wb / 2, c[1]], ...arcPts(c, rm, Math.PI, Math.PI / 2, 8), ex].map((p) => p.map(r2)),
      entry: [r2(t + wb / 2), t], exit: ex, exitDir: 'E', exitRect: [ex[0] - 0.05, yT, ex[0] + 0.05, yB],
      // G4: 코어는 굽은 램프 끝 곁(섬 바깥, 내림 끝 아래)
      core: [r2(c[0]), r2(yT - P.core[1]), r2(c[0] + P.core[0]), r2(yT)],
      aisleY: r2((yT + yB) / 2), ...pr, gMain: P.g, gArc: r2(gc),
    };
  }
  if (form === 'uturn') {
    const wb = lanes2 ? 6.6 : 3.9, Ri = lanes2 ? 6 : 5;
    const rm = Ri + wb / 2, arc = Math.PI * rm;
    let gc = P.gc, rest = H - (2 * Lt * gT) / 100 - (arc * gc) / 100;
    if (rest < 0) { gc = ((H - (2 * Lt * gT) / 100) / arc) * 100; rest = 0; }
    const S = rest / (P.g / 100);
    let L2 = (S - 6) / 2, L1 = S - L2;
    if (L2 < 0) { L2 = 0; L1 = Math.max(S, 6); }
    const yTurn = t + Lt + L1, c = [t + wb + Ri, yTurn];
    const x2 = t + wb + 2 * Ri; // 둘째 날개 서쪽 선
    const yLand = t + 6;
    const pr = profile(P, [{ len: Lt, g: gT }, { len: L1, g: P.g }, { len: arc, g: gc }, { len: L2, g: P.g }, { len: Lt, g: gT }]);
    const ring = [[t, t], [t + wb, t], [t + wb, yTurn], ...arcPts(c, Ri, Math.PI, 0), [x2, yLand], [x2 + wb, yLand], [x2 + wb, yTurn], ...arcPts(c, Ri + wb, 0, Math.PI)];
    const box = [t, t, x2 + wb, yTurn + Ri + wb];
    const ex = [r2(x2 + wb / 2), r2(yLand)];
    const isl = [t + wb, yLand, x2, yTurn];
    const cx = (isl[0] + isl[2]) / 2;
    const cy1 = yTurn, cy0 = Math.max(yLand, yTurn - P.core[1]);
    return {
      form, label: 'ㄷ자', wb, Ri, box, poly: ring.map((p) => p.map(r2)),
      path: [[t + wb / 2, t], [t + wb / 2, yTurn], ...arcPts(c, rm, Math.PI, 0, 10), ex].map((p) => p.map(r2)),
      entry: [r2(t + wb / 2), t], exit: ex, exitDir: 'S', exitRect: [x2, yLand - 0.05, x2 + wb, yLand + 0.05],
      core: [r2(cx - P.core[0] / 2), r2(cy0), r2(cx + P.core[0] / 2), r2(cy1)], // G6: ㄷ자 섬 안
      aisleY: r2(t + 3), aisleX0: r2(t + wb), island: isl.map(r2), ...pr, gMain: P.g, gArc: r2(gc),
    };
  }
  throw new Error(form);
}

// ---------- 평면 ----------
const hit = (a, b, e = 0.01) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;

export function layout(P, site, form, opt = {}) {
  const { t, aisle, sd, sw, col } = P;
  const [W, D] = site;
  const H = opt.H ?? P.H;
  const lanes2 = opt.lanes2 ?? true;
  const R = ramp(P, form, H, lanes2);
  const U = [t, t, W - t, D - t];
  if (R.box[2] > U[2] - aisle - 4 || R.box[3] > U[3]) return null; // 램프가 대지에 들어가지 않는다
  const anchors = R.aisleY ? [R.aisleY] : [t + 3, t + 5.5, t + 8, t + 10.5];
  let best = null;
  for (const a0 of anchors) {
    const plan = build(P, site, R, a0, opt);
    if (plan && (!best || plan.stalls.length > best.stalls.length)) best = plan;
  }
  return best;
}

function build(P, site, R, a0, opt) {
  const { t, aisle, sd, sw, col } = P;
  const [W, D] = site;
  const U = [t, t, W - t, D - t];
  const M = 2 * sd + aisle; // 16 m 겹줄 묶음
  const ys = [];
  for (let k = -10; k <= 10; k++) { const c = a0 + M * k; if (c - aisle / 2 >= U[1] - 1e-6 && c + aisle / 2 <= U[3] + 1e-6) ys.push(r2(c)); }
  if (!ys.length) return null;
  const B = R.box;
  // 동쪽 연결 통로는 벽에서 칸 깊이만큼 물려 벽 쪽에 세로 칸 줄을 둔다(R5: 칸 줄은 차로 양쪽)
  const xE = U[2] - sd;
  const aisles = ys.map((c) => {
    const band = [c - aisle / 2, c + aisle / 2];
    let xa = U[0];
    if (band[0] < B[3] - 0.01) xa = R.aisleX0 && Math.abs(c - R.aisleY) < 0.01 ? R.aisleX0 : B[2];
    return { kind: 'EW', r: [r2(xa), r2(band[0]), r2(xE), r2(band[1])], c };
  });
  const top = Math.max(...aisles.map((a) => a.r[3])), bot = Math.min(...aisles.map((a) => a.r[1]));
  const conns = [{ kind: 'NS', r: [r2(xE - aisle), bot, r2(xE), top] }];
  const rowsNS = [{ x0: r2(xE), x1: U[2], y0: bot, y1: top }];
  // 서쪽 연결 통로: 램프 상자 북쪽부터(직선 램프는 램프 끝에서 이어진다)
  const westY0 = R.form === 'straight' ? R.exit[1] : B[3];
  const north = aisles.filter((a) => a.r[1] >= westY0 - 0.01 || a.r[0] <= U[0] + 0.01);
  if (north.length && top > westY0 + 0.5) {
    // 직선 램프는 끝이 곧 서쪽 통로라 벽에 붙이고, 굽은·ㄷ자는 벽 쪽에 세로 칸 줄을 둔다
    const xw = R.form === 'straight' ? U[0] : U[0] + sd;
    conns.push({ kind: 'NS', r: [r2(xw), r2(westY0), r2(xw + aisle), top] });
    if (xw > U[0]) rowsNS.push({ x0: U[0], x1: r2(xw), y0: r2(westY0), y1: top });
    for (const a of aisles) if (a.r[0] <= U[0] + 0.01) a.r[0] = r2(xw);
  }
  const all0 = [...aisles, ...conns];
  const rampLink = { r: R.exitRect };
  const deadNoA = deadEnds(all0, [rampLink]);
  // 규칙 A(추천안 가정): 16 m 넘는 막다른 통로는 끝에 연결 통로를 더해 고리로 닫는다
  let all = all0.slice();
  if (!opt.noRuleA) {
    for (let it = 0; it < 6; it++) {
      const de = deadEnds(all, [rampLink]).filter((d) => d.len > P.deadMax);
      if (!de.length) break;
      const d = de[0];
      const A = all[d.i];
      if (A.kind !== 'EW') break;
      const x0 = d.side === 'L' ? A.r[0] : A.r[2] - aisle;
      // 북쪽으로 가장 가까운, 이미 다른 통로와 닿은 차로까지
      const up = aisles.filter((b) => b.r[1] > A.r[3] && b.r[0] <= x0 + 0.01).sort((p, q) => p.r[1] - q.r[1])[0];
      const y1 = up ? up.r[3] : Math.min(top, R.exit[1] + 3);
      all.push({ kind: 'NS', r: [r2(x0), A.r[1], r2(x0 + aisle), r2(Math.max(y1, A.r[3]))], added: true });
    }
  }
  const core = R.core || coreG1(P, aisles, W);
  // 칸: 차로 양쪽 줄, 기둥 8.1 m(칸 셋 + 0.6)
  const stalls = [], cols = [];
  const span = 3 * sw + col;
  const blocks = [B, core, ...all.map((a) => a.r)];
  for (const A of aisles) {
    for (const side of [-1, 1]) {
      const y0 = side < 0 ? A.r[1] - sd : A.r[3], y1 = y0 + sd;
      if (y0 < U[1] - 1e-6 || y1 > U[3] + 1e-6) continue;
      for (let x = U[0]; x + span <= U[2] + span; x += span) {
        const cx = x + col / 2;
        let placed = 0;
        for (let k = 0; k < 3; k++) {
          const f = [r2(x + col + k * sw), r2(y0), r2(x + col + (k + 1) * sw), r2(y1)];
          if (f[0] < A.r[0] - 1e-6 || f[2] > A.r[2] + 1e-6 || f[2] > U[2] + 1e-6) continue;
          if (blocks.some((b) => hit(f, b))) continue;
          stalls.push(f); placed++;
        }
        const cy = side < 0 ? A.r[1] - 1 - col / 2 : A.r[3] + 1 + col / 2;
        const cr = [cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3];
        if (cx > U[0] + 0.5 && cx < U[2] - 0.5 && !blocks.some((b) => hit(cr, b, 0))) cols.push([r2(cx), r2(cy)]);
      }
    }
  }
  // 세로 칸 줄(연결 통로의 벽 쪽)
  for (const rw of rowsNS) {
    for (let y = rw.y0; y + span <= rw.y1 + 1e-6; y += span) {
      for (let k = 0; k < 3; k++) {
        const f = [rw.x0, r2(y + col + k * sw), rw.x1, r2(y + col + (k + 1) * sw)];
        if (f[3] > rw.y1 + 1e-6 || blocks.some((b) => hit(f, b)) || stalls.some((q) => hit(f, q))) continue;
        stalls.push(f);
      }
    }
  }
  return { site, form: R.form, R, rowsNS, aisles: all, aislesNoA: all0, core, stalls, cols, deadNoA, H: opt.H ?? P.H, P: P.name };
}

// G1: 직선 램프는 코어를 램프 끝에서 가장 가까운 겹줄 칸 띠 가운데에
function coreG1(P, aisles, W) {
  const a = aisles.slice().sort((p, q) => p.c - q.c);
  const mid = a.length > 1 ? (a[0].c + a[1].c) / 2 : a[0].c + P.aisle / 2 + P.sd / 2;
  const x = W / 2;
  return [r2(x - P.core[0] / 2), r2(mid - P.core[1] / 2), r2(x + P.core[0] / 2), r2(mid + P.core[1] / 2)];
}

// ---------- 막다른 통로: 통로 사각형 사이의 닿음만으로 ----------
export function deadEnds(aisles, links = []) {
  const out = [];
  aisles.forEach((A, i) => {
    const r = A.r || A;
    const horiz = r[2] - r[0] >= r[3] - r[1];
    const [s0, s1] = horiz ? [r[0], r[2]] : [r[1], r[3]];
    const iv = [];
    [...aisles.map((b) => b.r || b), ...links.map((l) => l.r || l)].forEach((b, j) => {
      if (j === i) return;
      if (!hit(r, b, -0.06)) return;
      iv.push(horiz ? [Math.max(r[0], b[0]), Math.min(r[2], b[2])] : [Math.max(r[1], b[1]), Math.min(r[3], b[3])]);
    });
    if (!iv.length) { out.push({ i, side: 'all', len: r2(s1 - s0), isolated: true }); return; }
    const lo = Math.min(...iv.map((v) => v[0])), hi = Math.max(...iv.map((v) => v[1]));
    if (lo - s0 > 1) out.push({ i, side: 'L', len: r2(lo - s0), at: horiz ? [s0, (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, s0], horiz });
    if (s1 - hi > 1) out.push({ i, side: 'R', len: r2(s1 - hi), at: horiz ? [s1, (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, s1], horiz });
  });
  return out;
}

// 생성기가 고르는 형식: 들어가는 꼴 가운데 칸이 가장 많은 것(같으면 위가 트이는 길이가 짧은 것)
export function generate(P, site, opt = {}) {
  const forms = opt.forms || P.forms || ['straight', 'curved', 'uturn'];
  const tries = [];
  for (const f of forms) {
    // 두 차로 여부는 대수로 정한다: 한 번 두 차로로 셈해 50대 미만이면 한 차로로 다시
    let p = layout(P, site, f, { ...opt, lanes2: true });
    if (p && p.stalls.length < P.lane2At) p = layout(P, site, f, { ...opt, lanes2: false }) || p;
    if (p) tries.push(p);
  }
  if (!tries.length) return null;
  tries.sort((a, b) => b.stalls.length - a.stalls.length || a.R.open - b.R.open);
  return { pick: tries[0], tries };
}

// ---------- 생성 결과를 따라 그린 도면과 같은 꼴(traced 형식)으로 ----------
export function toTraced(plan, extra = {}) {
  const [W, D] = plan.site;
  return {
    id: extra.id || `gen-${plan.P}`, isSchematic: false, generated: true, sheet: extra.sheet || `생성 ${plan.P}`, units: 'm', road: 'S',
    outline: [[0, 0], [W, 0], [W, D], [0, D]],
    ramps: [{ form: plan.R.label, poly: plan.R.poly, path: plan.R.path, entry: plan.R.entry, exit: plan.R.exit, exitDir: plan.R.exitDir, grad: [plan.R.gMain, plan.R.gArc].filter(Boolean) }],
    aisles: plan.aisles.map((a) => a.r), cores: [plan.core], columns: plan.cols, stallRects: plan.stalls, stalls: plan.stalls.length,
  };
}

// ---------- 재는 함수: 따라 그린 도면과 생성안에 똑같이 ----------
const median = (v) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
export function measure(T) {
  const rp = T.ramps[0];
  const links = T.ramps.map((r) => ({ r: [r.exit[0] - 0.6, r.exit[1] - 0.6, r.exit[0] + 0.6, r.exit[1] + 0.6] }));
  const de = deadEnds(T.aisles, links).filter((d) => !d.isolated);
  const xs = [...new Set(T.columns.map((c) => r1(c[0])))].sort((a, b) => a - b);
  const dx = xs.slice(1).map((x, i) => r1(x - xs[i])).filter((d) => d > 2);
  const coreC = T.cores.map((c) => [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]);
  const cd = coreC.length ? Math.min(...coreC.map((c) => Math.hypot(c[0] - rp.exit[0], c[1] - rp.exit[1]))) : null;
  return {
    rampPos: r1(rp.entry[0]), // 도로 변을 따라 남서 모서리에서 램프 들머리 가운데까지
    rampForm: rp.form, rampDir: `북쪽으로 들어가 ${{ N: '북', E: '동', S: '남', W: '서' }[rp.exitDir]}쪽으로 내림`,
    loop: de.length ? `고리 + 막다른 ${de.length}` : '고리', dead: de.length, deadMax: de.length ? Math.max(...de.map((d) => d.len)) : 0,
    colSpan: median(dx), coreDist: cd === null ? null : r1(cd), stalls: T.stalls, ramps: T.ramps.length,
  };
}
