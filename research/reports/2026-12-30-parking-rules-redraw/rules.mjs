// #170 주차 규칙을 넣어 다시 그리기: 한 안을 규칙과 함께 정확히 편다.
// #160 의 calc.mjs(이 폴더에 복사)로 램프·격자·코어를 놓고, #167 의 규칙 R1~R10 을 검사한다.
// 꼭 지킴(#167-가 추천안 A 가정 + 카드가 건 R2): R3 램프 끝 곧은 길, R4 막다른 끝 돌 자리, R6·R10 통로·램프 위에 기둥·칸 없음, R2 원형·호형은 조건이 맞을 때만.
// 되도록(알림): R1, R5, R7, R8, R9. 엔진 코드가 아니다(0단계). 이름은 시험 표기. 길이 m.
import * as C from './calc.mjs';
import { polyHitsRect } from '../2026-12-28-ramp-basement/calc.mjs';

export const { MOD, B1, BLOCK, SITE, WALLS, r2, r1 } = C;
export const STRAIGHT = 5.0; // R3: 램프 끝(완화구간 뒤) 곧은 차로 길이, #167 C37 의 제안(추정)
export const SETBACK = 1.0; // R6: 기둥 중심을 통로 선에서 물리는 거리, #167 C34 의 제안(추정)
export const POCKET = 5.0; // R4: 돌 자리(T자) 길이 = 칸 둘(5.0) × 칸 깊이(5.0), 우리 어림
export const HEAD_EDGE = 2.0; // R1: 램프 머리가 도로 경계에서 이 안이면 '가장자리'
const A = MOD.aisle;

// 틀: EW 는 그대로, NS 는 x·y 를 바꾼다(calc.mjs 의 FR 과 같음)
const FRM = {
  EW: { p: (p) => p, r: (r) => r },
  NS: { p: (p) => [p[1], p[0]], r: (r) => [r[1], r[0], r[3], r[2]] },
};
const bbox = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
const hit = (a, b, e = 0) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
const inside = (a, b, e = 0) => a[0] >= b[0] - e && a[2] <= b[2] + e && a[1] >= b[1] - e && a[3] <= b[3] + e;

export const RULESET = {
  all: { R2: true, R3: true, R4: true, R610: true },
  none: { R2: false, R3: false, R4: false, R610: false },
};
export const without = (k) => ({ ...RULESET.all, [k]: false });

// 램프·코어를 틀 좌표로
function frameObjects(s, F) {
  const P = C.placeAt(s.kind, s.m, s.ox, s.oy);
  const T = FRM[F];
  const polys = P.polys.map((p) => p.pts.map(T.p));
  if (P.island) polys.push(P.island.map(T.p));
  const obs = polys.map((pts) => ({ pts, bb: bbox(pts) }));
  const low = P.low.map((pc) => { const pts = pc.pts.map(T.p); return { pts, bb: bbox(pts) }; });
  if (P.island) low.push(obs[obs.length - 1]);
  const cores = [s.c1, s.c2].map((c) => T.r(c.r));
  return { P, T, obs, low, Lp: T.p(P.land), dir: T.p(P.dir), cores };
}
const hitObs = (obs, r) => obs.some((o) => polyHitsRect(o.pts, r, o.bb));

// 기둥 줄: x = 격자 기둥 원점에서 8.1 간격, y = 차로 선에서 물린 줄(setback 0 이면 #160 처럼 칸 줄 가장자리)
function columnGrid(G, setback) {
  const b = G.b1;
  const xs = G.colX.filter((x) => x > b[0] + 0.5 && x < b[2] - 0.5);
  const ys = new Set();
  for (const c of G.centers) {
    if (setback > 0) { ys.add(r2(c - A / 2 - setback)); ys.add(r2(c + A / 2 + setback)); }
    else for (const st of [[c - A / 2 - MOD.depth, c - A / 2], [c + A / 2, c + A / 2 + MOD.depth]]) for (const y of st) ys.add(r2(y));
  }
  const rows = [...ys].filter((y) => y > b[1] + 0.5 && y < b[3] - 0.5).sort((p, q) => p - q);
  const pts = [];
  for (const x of xs) for (const y of rows) pts.push([x, y]);
  return { xs, rows, pts };
}
const colRect = (p) => [p[0] - MOD.col / 2, p[1] - MOD.col / 2, p[0] + MOD.col / 2, p[1] + MOD.col / 2];

// 차로 띠(동서)에서 램프가 막는 곳을 빼고 남는 구간
function freeIntervals(band, obs, cores) {
  const out = [];
  let start = null;
  const step = 0.25;
  for (let x = band[0]; x < band[2] - 1e-9; x += step) {
    const cell = [x, band[1] + 0.05, Math.min(x + step, band[2]), band[3] - 0.05];
    const blocked = hitObs(obs, cell) || cores.some((c) => hit(c, cell, 0.01));
    if (!blocked && start === null) start = x;
    if (blocked && start !== null) { out.push([r2(start), r2(x)]); start = null; }
  }
  if (start !== null) out.push([r2(start), r2(band[2])]);
  return out.filter(([a, b]) => b - a >= 0.5);
}

// 순환(남북) 차로: 벽에서 안쪽으로 밀며 램프·코어와 안 겹치고, R6 이면 기둥 줄 사이에 드는 자리
function crossAisle(side, G, obs, cores, cols, R6) {
  const b = G.b1;
  for (let k = 0; k <= 80; k++) {
    const x0 = side === 'W' ? b[0] + 0.25 * k : b[2] - A - 0.25 * k;
    const r = [x0, G.yLo, x0 + A, G.yHi];
    if (hitObs(obs, r) || cores.some((c) => hit(c, r, 0.01))) continue;
    if (R6 && cols.pts.some((p) => p[1] > G.yLo && p[1] < G.yHi && hit(colRect(p), r))) continue;
    return r;
  }
  return null;
}

// 한 안을 규칙 묶음 R 로 편다. 돌려주는 것: 대수, 규칙마다 어김(꼭)과 알림, 그림에 쓸 것.
export function judge(s, R = RULESET.all) {
  const G = C.grid(s.F, s.a, s.gx);
  const { P, T, obs, low, Lp, dir, cores } = frameObjects(s, s.F);
  const fail = []; // 꼭 지킬 규칙의 어김
  const note = {}; // 알림
  const b = G.b1;
  const cols = columnGrid(G, R.R610 ? SETBACK : 0);
  // R2: 원형·호형은 조건(1,000대 넘는 시설이나 직선이 들어갈 길이가 없는 대지)이 맞을 때만. 이 대지는 둘 다 아니다
  if (R.R2 && (s.kind === '원형' || s.kind === '호형')) fail.push('R2');

  // 1) 순환 차로
  const cross = ['W', 'E'].map((sd) => crossAisle(sd, G, obs, cores, cols, R.R610)).filter(Boolean);
  // 2) 램프 끝 → 차로
  const horiz = dir[1] === 0;
  let connector = null, straight = 0, turns = 0, r3why = null;
  const goPos = horiz ? dir[0] > 0 : dir[1] > 0;
  if (horiz) {
    const aligned = G.centers.find((c) => Math.abs(c - Lp[1]) < 0.3);
    if (s.conn === 'straight') {
      if (aligned === undefined) return { ok: false, why: '곧게 이을 차로가 없음' };
      // 곧은 길: 다음 순환 차로(돎) 또는 벽까지
      const nxt = cross.filter((r) => (goPos ? r[0] >= Lp[0] - 0.01 : r[2] <= Lp[0] + 0.01)).map((r) => (goPos ? r[0] - Lp[0] : Lp[0] - r[2]));
      straight = nxt.length ? Math.min(...nxt) : goPos ? b[2] - Lp[0] : Lp[0] - b[0];
      turns = 0;
    } else if (s.conn === 'ahead' || s.conn === 'side') {
      if (aligned !== undefined) return { ok: false, why: '곧게 닿는데 옆으로 이음' };
      if (s.conn === 'side') {
        const tgt = [...G.centers].sort((p, q) => Math.abs(p - Lp[1]) - Math.abs(q - Lp[1]))[0];
        const yA = Math.min(tgt, Lp[1] - A / 2), yB = Math.max(tgt, Lp[1] + A / 2);
        connector = goPos ? [Lp[0], yA, Lp[0] + A, yB] : [Lp[0] - A, yA, Lp[0], yB];
        straight = 0; turns = 2; r3why = '끝에서 바로 옆으로 꺾음';
      } else {
        const tgt = cross.filter((r) => (goPos ? r[0] >= Lp[0] - 1e-6 : r[2] <= Lp[0] + 1e-6)).sort((p, q) => (goPos ? p[0] - q[0] : q[2] - p[2]))[0];
        if (!tgt) { r3why = '끝이 벽을 마주 봄'; connector = goPos ? [Lp[0], Lp[1] - A / 2, b[2], Lp[1] + A / 2] : [b[0], Lp[1] - A / 2, Lp[0], Lp[1] + A / 2]; straight = goPos ? b[2] - Lp[0] : Lp[0] - b[0]; }
        else { connector = goPos ? [Lp[0], Lp[1] - A / 2, tgt[2], Lp[1] + A / 2] : [tgt[0], Lp[1] - A / 2, Lp[0], Lp[1] + A / 2]; straight = goPos ? tgt[0] - Lp[0] : Lp[0] - tgt[2]; }
        turns = 1;
        // 잇는 띠가 동서 차로와 반만 겹치면 차로가 어긋나 합쳐진다
        if (G.ew.some((e) => hit(e, connector, 0.01))) r3why = r3why ?? '잇는 길이 옆 차로와 어긋나 겹침';
      }
    } else return { ok: false, why: '끝 방향과 이음이 맞지 않음' };
  } else {
    if (s.conn !== 'perp') return { ok: false, why: '끝 방향과 이음이 맞지 않음' };
    const tgt = G.centers.filter((c) => (goPos ? c + A / 2 >= Lp[1] : c - A / 2 <= Lp[1])).sort((p, q) => (goPos ? p - q : q - p))[0];
    if (tgt === undefined) return { ok: false, why: '끝 앞에 차로 없음' };
    const yEnd = goPos ? tgt - A / 2 : tgt + A / 2;
    if (goPos ? yEnd > Lp[1] : yEnd < Lp[1]) connector = goPos ? [Lp[0] - A / 2, Lp[1], Lp[0] + A / 2, yEnd] : [Lp[0] - A / 2, yEnd, Lp[0] + A / 2, Lp[1]];
    straight = Math.abs(yEnd - Lp[1]);
    turns = 1;
    if (!connector) {
      r3why = '끝이 차로 한가운데에 떨어짐';
      connector = [Lp[0] - A / 2 - 1.0, tgt - A / 2, Lp[0] + A / 2 + 1.0, tgt + A / 2]; // 끝이 떨어진 차로 토막(양쪽을 잇는다)
      straight = 0;
    }
  }
  if (connector && !(r3why === '끝이 차로 한가운데에 떨어짐') && hitObs(low, [connector[0] + 0.05, connector[1] + 0.05, connector[2] - 0.05, connector[3] - 0.05])) return { ok: false, why: '잇는 길이 낮은 램프 밑을 지남' };
  if (connector && cores.some((c) => hit(c, connector, 0.01))) return { ok: false, why: '잇는 길이 코어를 지남' };
  if (!r3why && straight < STRAIGHT - 1e-6) r3why = `곧은 길 ${r1(straight)} m`;
  if (r3why && R.R3) fail.push('R3');

  // 3) 차로 조각과 이어짐
  const pieces = [];
  G.ew.forEach((band, i) => { for (const [x0, x1] of freeIntervals(band, obs, cores)) pieces.push({ t: 'ew', i, c: G.centers[i], r: [x0, band[1], x1, band[3]] }); });
  for (const r of cross) pieces.push({ t: 'cross', r });
  if (connector) pieces.push({ t: 'conn', r: connector, v: s.conn !== 'ahead' });
  const touch = (a, c) => hit([a[0] - 0.05, a[1] - 0.05, a[2] + 0.05, a[3] + 0.05], c);
  // 출발: 잇는 띠, 또는 곧게 닿은 동서 차로 조각
  const start = connector ? pieces.findIndex((p) => p.t === 'conn') : pieces.findIndex((p) => p.t === 'ew' && inside([Lp[0], Lp[1], Lp[0], Lp[1]], p.r, 0.7));
  if (start < 0) return { ok: false, why: '램프 끝이 차로에 닿지 않음' };
  const seen = new Set([start]);
  const q = [start];
  while (q.length) { const k = q.shift(); pieces.forEach((p, j) => { if (!seen.has(j) && touch(pieces[k].r, p.r)) { seen.add(j); q.push(j); } }); }
  const reach = pieces.filter((_, j) => seen.has(j));
  const bands = reach.filter((p) => p.t !== 'ew').map((p) => p.r);

  // 4) 칸: 램프·코어·띠와 안 겹치고, 앞이 닿는 차로 조각 안이어야 한다
  const kill = new Set();
  const live = [];
  G.stalls.forEach((st, i) => {
    const f = st.f;
    if (hitObs(obs, st.sh) || hitObs(obs, st.front)) return;
    if (cores.some((c) => hit(c, st.sh) || hit(c, st.front))) return;
    if (pieces.some((p) => p.t !== 'ew' && hit(p.r, st.sh))) return;
    const c = G.centers.find((cc) => Math.abs(cc - (st.front[1] + st.front[3]) / 2) < 0.1);
    const pc = reach.find((p) => p.t === 'ew' && Math.abs(p.c - c) < 0.1 && st.front[0] >= p.r[0] - 0.06 && st.front[2] <= p.r[2] + 0.06);
    if (!pc) return; // 닿지 않는 칸(기본 조건)
    live.push({ i, f, c, pc });
  });
  // R3: 곧게 닿을 때 끝에서 5 m 안에 앞이 열린 칸은 갈림이다
  const r3kill = [];
  if (s.conn === 'straight') {
    const z = goPos ? [Lp[0], Lp[0] + STRAIGHT] : [Lp[0] - STRAIGHT, Lp[0]];
    for (const L of live) if (Math.abs(L.c - Lp[1]) < 0.3 && L.f[2] > z[0] + 0.01 && L.f[0] < z[1] - 0.01) r3kill.push(L.i);
    if (R.R3) r3kill.forEach((i) => kill.add(i));
  }
  // R4: 막다른 끝
  const deadEnds = [];
  for (const p of reach.filter((x) => x.t === 'ew')) {
    for (const end of ['lo', 'hi']) {
      const xe = end === 'lo' ? p.r[0] : p.r[2];
      const zone = end === 'lo' ? [xe - 0.1, p.r[1], xe + A, p.r[3]] : [xe - A, p.r[1], xe + 0.1, p.r[3]];
      const joined = bands.some((bd) => hit(bd, zone, 0.01)) || (!connector && Math.abs(p.c - Lp[1]) < 0.3 && Math.abs(xe - Lp[0]) < 0.6);
      if (joined) continue;
      const hasStall = live.some((L) => L.pc === p);
      if (!hasStall) continue; // 칸이 없는 토막은 차로로 쓰지 않는다(그림에서도 뺀다)
      deadEnds.push({ p, end, xe });
    }
  }
  const pockets = [];
  let r4fail = false;
  for (const d of deadEnds) {
    const xr = d.end === 'lo' ? [d.xe, d.xe + POCKET] : [d.xe - POCKET, d.xe];
    const opts = [];
    for (const sg of [-1, 1]) {
      const pr = sg < 0 ? [xr[0], d.p.r[1] - MOD.depth, xr[1], d.p.r[1]] : [xr[0], d.p.r[3], xr[1], d.p.r[3] + MOD.depth];
      if (pr[1] < b[1] - 1e-6 || pr[3] > b[3] + 1e-6 || hitObs(obs, pr) || cores.some((c) => hit(c, pr, 0.01))) continue;
      if (R.R610 && cols.pts.some((pt) => hit(colRect(pt), pr, 0.01))) { /* 기둥이 돌 자리 안: 기둥 사이 칸 둘로 맞춘다 */ }
      const ks = live.filter((L) => hit(L.f, pr, 0.05)).map((L) => L.i);
      opts.push({ pr, ks });
    }
    opts.sort((p, q) => p.ks.length - q.ks.length);
    if (!opts.length) { r4fail = true; continue; }
    pockets.push(opts[0].pr);
    if (R.R4) opts[0].ks.forEach((i) => kill.add(i));
  }
  if ((deadEnds.length && !R.R4) || r4fail) { if (R.R4) fail.push('R4'); }
  // R6·R10: 기둥이 통로(순환·잇는 띠)나 램프 위, 칸이 램프 위
  const colInAisle = cols.pts.filter((pt) => bands.some((bd) => hit(colRect(pt), bd, 0.01)) || reach.some((p) => p.t === 'ew' && hit(colRect(pt), p.r, 0.01)));
  const colInRamp = cols.pts.filter((pt) => hitObs(obs, colRect(pt)));
  if (R.R610 && (colInAisle.length || colInRamp.length)) fail.push('R6·R10');
  // 코어는 닿는 차로 조각에 닿아야 한다(#160 의 조건)
  const coreTouch = cores.map((c) => reach.some((p) => { const g = Math.hypot(Math.max(0, p.r[0] - c[2], c[0] - p.r[2]), Math.max(0, p.r[1] - c[3], c[1] - p.r[3])); return g <= C.TOUCH; }));
  const pair = C.pairOk(s.c1, s.c2, 'upper');
  const coreHitRamp = [s.c1, s.c2].some((c) => !C.coreOkRamp(c, C.exactHits(P)));
  const coreBad = G.ewW.some((bw) => [s.c1, s.c2].some((c) => hit(bw, c.r, 0.01)));
  const base = pair && !coreHitRamp && !coreBad && coreTouch.every(Boolean);
  const stalls = live.filter((L) => !kill.has(L.i));

  // 알림
  note.R1 = s.ox > HEAD_EDGE ? `램프 머리가 도로에서 ${r1(s.ox)} m` : null;
  const near = stalls.filter((L) => hitObs(obs, [L.f[0] - 0.5, L.f[1] - 0.5, L.f[2] + 0.5, L.f[3] + 0.5])).length;
  note.R5 = near ? `램프 옆 칸 ${near}` : null;
  const lineX = s.F === 'EW' ? cols.xs : cols.rows; // 세계 x 방향의 기둥 줄
  const onW = WALLS.filter((w) => lineX.some((x) => Math.abs(x - w) <= 0.45)).length;
  note.R7 = `벽 줄 ${onW}/${WALLS.length}`;
  const touchedAisles = new Set();
  cores.forEach((c) => reach.forEach((p) => { if (p.t === 'ew' && Math.hypot(Math.max(0, p.r[0] - c[2], c[0] - p.r[2]), Math.max(0, p.r[1] - c[3], c[1] - p.r[3])) <= C.TOUCH) touchedAisles.add(p.c); }));
  const crossN = stalls.filter((L) => !touchedAisles.has(L.c)).length;
  note.R9 = touchedAisles.size ? `코어 차로 밖 칸 ${crossN}/${stalls.length}` : '코어가 동서 차로에 안 닿음';
  note.R8 = coreTouch.every(Boolean) ? null : '코어가 차로에 안 닿음';

  const baseWhy = [!pair && '위층 조건', coreHitRamp && '코어가 램프와 부딪침', coreBad && '코어가 차로 위', !coreTouch.every(Boolean) && '코어가 닿는 차로 없음'].filter(Boolean);
  const unreached = G.stalls.length - live.length;
  const ok = base && fail.length === 0;
  return {
    ok, base, baseWhy, fail, note, unreached, cars: stalls.length, r3why, straight: r2(straight), turns, deadEnds: deadEnds.length, pockets, r3kill: r3kill.length,
    colInAisle: colInAisle.length, colInRamp: colInRamp.length,
    // 그림용(세계 좌표)
    W: {
      stalls: stalls.map((L) => T.r(L.f)), pieces: reach.map((p) => ({ t: p.t, r: T.r(p.r), c: p.c, v: p.v })), pockets: pockets.map(T.r),
      cols: cols.pts.map(T.p), colBad: [...colInAisle, ...colInRamp].map(T.p), Lp: T.p(Lp), dir: T.p(dir), connector: connector && T.r(connector),
    },
    P, G, frame: s.F,
  };
}

// 한 안에서 도로 → 램프 → 끝 → 가장 먼 칸까지 차 길(세계 좌표). 닿는 차로 조각의 가운데선 위 최단 길
export function drivePath(s, J) {
  const T = FRM[s.F];
  const Lp = T.p(J.W.Lp);
  const segs = J.W.pieces.map((p0) => {
    const r = T.r(p0.r);
    const v = p0.t === 'cross' || (p0.t === 'conn' && p0.v);
    const a = v ? (p0.t === 'cross' ? r[1] + A / 2 : r[1]) : r[0];
    const b = v ? (p0.t === 'cross' ? r[3] - A / 2 : r[3]) : r[2];
    return { v, at: v ? (r[0] + r[2]) / 2 : (r[1] + r[3]) / 2, a, b, r, t: p0.t, pts: [] };
  });
  const touch = (a, c) => hit([a[0] - 0.05, a[1] - 0.05, a[2] + 0.05, a[3] + 0.05], c);
  segs.forEach((g, i) => segs.forEach((h, j) => {
    if (i >= j || g.v === h.v || !touch(g.r, h.r)) return;
    const [V, H] = g.v ? [g, h] : [h, g];
    const x = Math.min(Math.max(V.at, H.a), H.b), y = Math.min(Math.max(H.at, V.a - A / 2), V.b + A / 2);
    const p = [V.at, H.at];
    V.a = Math.min(V.a, H.at); V.b = Math.max(V.b, H.at); H.a = Math.min(H.a, V.at); H.b = Math.max(H.b, V.at);
    V.pts.push(p); H.pts.push(p);
    void x; void y;
  }));
  // 출발점: 잇는 띠가 있으면 그 띠, 없으면 끝이 떨어진 동서 차로
  let si = segs.findIndex((g) => g.t === 'conn');
  if (si < 0) si = segs.findIndex((g) => !g.v && inside([Lp[0], Lp[1], Lp[0], Lp[1]], g.r, 0.7));
  if (si < 0) return null;
  const sg = segs[si];
  const start = sg.v ? [sg.at, Lp[1]] : [Lp[0], sg.at];
  sg.pts.push(start);
  const key = (p) => `${r2(p[0])},${r2(p[1])}`;
  const adj = new Map();
  const link = (p, q) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); for (const [u, v] of [[p, q], [q, p]]) { if (!adj.has(key(u))) adj.set(key(u), { p: u, e: [] }); adj.get(key(u)).e.push([key(v), d]); } };
  for (const g of segs) {
    const ps = g.pts.slice().sort((p, q) => (g.v ? p[1] - q[1] : p[0] - q[0]));
    for (let t = 1; t < ps.length; t++) link(ps[t - 1], ps[t]);
    if (ps.length === 1) adj.set(key(ps[0]), adj.get(key(ps[0])) ?? { p: ps[0], e: [] });
  }
  const k0 = key(start);
  const dist = new Map([[k0, 0]]), prev = new Map(), done = new Set();
  for (;;) {
    let u = null; for (const [k, d] of dist) if (!done.has(k) && (u === null || d < dist.get(u))) u = k;
    if (u === null) break; done.add(u);
    for (const [v, w] of adj.get(u)?.e ?? []) if (!dist.has(v) || dist.get(u) + w < dist.get(v)) { dist.set(v, dist.get(u) + w); prev.set(v, u); }
  }
  let far = null;
  for (const st of J.W.stalls.map(T.r)) {
    const cx = (st[0] + st[2]) / 2, cy = (st[1] + st[3]) / 2;
    const g = segs.find((x) => !x.v && x.t === 'ew' && Math.abs(x.at - cy) <= MOD.depth / 2 + A / 2 + 0.1 && cx >= x.r[0] - 0.1 && cx <= x.r[2] + 0.1);
    if (!g) continue;
    for (const p of g.pts) { const k = key(p); if (!dist.has(k)) continue; const d = dist.get(k) + Math.abs(p[0] - cx); if (!far || d > far.d) far = { d, k, foot: [cx, g.at], st }; }
  }
  if (!far) return null;
  const path = [far.foot];
  for (let k = far.k; k !== undefined; k = prev.get(k)) path.push(adj.get(k).p);
  path.reverse();
  const st = far.st;
  path.push([(st[0] + st[2]) / 2, (st[1] + st[3]) / 2 > far.foot[1] ? st[1] + 2.2 : st[3] - 2.2]);
  // 도로 → 램프 가운데선 → 끝
  const P = J.P;
  const ramp = [[-3.5, P.yc], [P.ox, P.yc], ...P.center.filter((_, i) => i % 2 === 0), P.center[P.center.length - 1]];
  return { path: ramp.concat(path.map(T.p)), len: r1(far.d) };
}
