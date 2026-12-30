#!/usr/bin/env node
// #170 찾기: #160 의 찾기(램프 꼴·자리 1 m × 차로 방향·기준 1 m × 기둥 원점 0.3 m × 코어 1.2 m)를 다시 돌리되,
// 빠른 셈에서 규칙 두 개를 미리 표시해(R3 곧은 길, R6·R10 기둥이 램프 위) 꼴마다 앞선 것을 따로 남기고,
// 남은 후보를 rules.mjs judge 로 규칙 묶음마다 정확히 다시 센다. 결과: search.json.
// 사용법: node research/reports/2026-12-30-parking-rules-redraw/search.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calc.mjs';
import * as R from './rules.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const rng = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(C.r2(v)); return o; };
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
const FRM = { EW: (r) => r, NS: (r) => [r[1], r[0], r[3], r[2]] };

const cands = C.coreCands(1.2);
const grids = C.gridSet(C.FRAMES, rng(5, 20, 1), rng(2, 9.8, 0.3), cands);
// 기둥(물린 줄) 자리: 격자마다 미리
for (const g of grids) {
  const G = g.G, pts = [];
  const xs = G.colX.filter((x) => x > G.b1[0] + 0.5 && x < G.b1[2] - 0.5);
  const ys = [...new Set(G.centers.flatMap((c) => [c - 3 - R.SETBACK, c + 3 + R.SETBACK]))].filter((y) => y > G.b1[1] + 0.5 && y < G.b1[3] - 0.5);
  for (const x of xs) for (const y of ys) pts.push(FRM[G.F]([x - 0.3, y - 0.3, x + 0.3, y + 0.3]));
  g.cols = pts;
}
const PLAN = [
  { kinds: ['직선', 'L형'], step: 1 },
  { kinds: ['호형', '원형'], step: 2 }, // R2 를 뺐을 때의 값만 보려고 거칠게
];
const buckets = new Map();
const PER = 6;
let nR = 0, nV = 0, nE = 0;
for (const pl of PLAN) for (const kind of pl.kinds) for (const m of [1, -1]) for (const ox of rng(0, 44, pl.step)) for (const oy of rng(0, 50, pl.step)) {
  nR++;
  const P = C.placeAt(kind, m, ox, oy);
  if (!C.validRamp(P)) continue;
  nV++;
  const zone = C.zoneOf(P);
  const hit = C.fastHits(P);
  const okR = cands.map((c) => C.coreOkRamp(c, hit));
  const Lw = P.land;
  for (const { G, cs, cols } of grids) {
    const colOK = !cols.some((r) => hit.full(r));
    const Lp = G.F === 'EW' ? Lw : [Lw[1], Lw[0]], dir = G.F === 'EW' ? P.dir : [P.dir[1], P.dir[0]];
    for (const conn of C.CONNS) {
      const rs = C.rampSide(P, G, hit, conn);
      if (!rs) continue;
      nE++;
      let r3OK = false;
      if (conn === 'straight') { const goE = dir[0] > 0; const d = rs.cross.filter((r) => (goE ? r[0] >= Lp[0] : r[2] <= Lp[0])).map((r) => (goE ? r[0] - Lp[0] : Lp[0] - r[2])); r3OK = (d.length ? Math.min(...d) : 99) >= R.STRAIGHT; }
      else if (conn === 'ahead' && rs.connector) { const c = rs.connector; r3OK = c[2] - c[0] - 6 >= R.STRAIGHT && !G.ew.some((e) => e[1] < c[3] - 0.01 && e[3] > c[1] + 0.01); }
      else if (conn === 'perp' && rs.connector) { const c = rs.connector; r3OK = c[3] - c[1] >= R.STRAIGHT; }
      const bp = C.bestPair(G, rs, cs, okR, 'upper');
      if (!bp) continue;
      // 규칙을 지킬 수 있는 후보는 램프 자리(8 m 칸)·코어 짝까지 나눠 서로 다른 안이 남게 한다
      const fine = colOK && r3OK ? `|${Math.floor(ox / 8)},${Math.floor(oy / 8)},${m}|${bp.c1.face}${bp.c1.rot}${bp.c2.face}${bp.c2.rot}` : '';
      const key = [kind, zone, G.F, conn, colOK ? 1 : 0, r3OK ? 1 : 0].join('|') + fine;
      const s = { kind, m, ox, oy, F: G.F, a: G.a, gx: G.gx, conn, fast: bp.cars, c1: bp.c1, c2: bp.c2, zone, key };
      if (!buckets.has(key)) buckets.set(key, []);
      const l = buckets.get(key);
      if (l.length < PER || s.fast > l[l.length - 1].fast) { l.push(s); l.sort((a, b) => b.fast - a.fast); if (l.length > PER) l.length = PER; }
    }
  }
  if (nR % 500 === 0) log(kind, nR, nV, nE, buckets.size);
}
log('빠른 셈 끝', { nR, nV, nE, buckets: buckets.size });

// 정확히: 규칙 묶음마다
const SETS = { all: R.RULESET.all, noR2: R.without('R2'), noR3: R.without('R3'), noR4: R.without('R4'), noR610: R.without('R610'), none: R.RULESET.none };
const out = [];
for (const [key, l] of buckets) for (const s of l) {
  const res = {};
  for (const [k, set] of Object.entries(SETS)) {
    const J = R.judge(s, set);
    res[k] = J.why ? { ok: false, why: J.why } : { ok: J.ok, base: J.base, cars: J.cars, fail: J.fail };
  }
  out.push({ ...s, c1: { x0: s.c1.x0, face: s.c1.face, rot: s.c1.rot, r: s.c1.r }, c2: { x0: s.c2.x0, face: s.c2.face, rot: s.c2.rot, r: s.c2.r }, res });
}
log('정확히 끝', out.length);
writeFileSync(join(DIR, 'search.json'), JSON.stringify({ made: 'search.mjs', grid: { ox: '0~44 m, 직선·L형 1 m, 호형·원형 2 m', oy: '0~50 m (같은 간격)', a: '5~20 m, 1 m', gx: '2~9.8 m, 0.3 m', core: '1.2 m', keep: `꼴(램프 꼴·자리·차로 방향·끝 이음·기둥 표시·곧은 길 표시)마다 빠른 셈 앞선 ${PER}개` }, counts: { nR, nV, nE, buckets: buckets.size }, list: out }) + '\n');
