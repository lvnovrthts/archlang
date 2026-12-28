#!/usr/bin/env node
// #160 찾기: 램프(꼴 넷 × 거울 둘 × 머리 자리 1 m 격자)와 코어 둘(자리 1.2 m, 방향 둘, 남·북 면)을 함께 움직이고,
// 차로 방향(동서·남북) × 차로 기준(1 m) × 기둥 원점(0.3 m)을 따라 펴서 대수를 센다. 앞선 것은 0.5·0.25·0.1·0.6 m 로 다시 좁힌다.
// 마지막 대수는 다각형으로 다시 센 값(calc.mjs exact)이다. 결과: search.json. 사용법: node research/reports/2026-12-29-ramp-core-search/search.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calc.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const rng = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(C.r2(v)); return o; };
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);

const OXS = rng(0, 44, 1), OYS = rng(0, 50, 1);
const A1 = rng(5, 20, 1), G1 = rng(2, 9.8, 0.3);
const cand12 = C.coreCands(1.2), cand06 = C.coreCands(0.6);

function coarse(mode, cands, Fs = C.FRAMES, aL = A1, gL = G1) {
  const grids = C.gridSet(Fs, aL, gL, cands);
  const r = C.search({ oxs: OXS, oys: OYS, grids, cands, mode, perSig: 6 });
  log(mode, '거친 찾기', `램프 자리 ${r.nR} 중 놓일 수 있는 것 ${r.nV}, 격자 ${grids.length}, 셈 ${r.nE}`);
  return r;
}

// 한 안 둘레를 좁혀 찾는다
function refine(s, mode, cands) {
  const aL = rng(s.a - 0.5, s.a + 0.5, 0.25), gL = rng(2, 10, 0.1); // 기둥 원점은 한 주기(8.1) 전체를 0.1 m 로
  const grids = C.gridSet([s.F], aL, gL, cands);
  const r = C.search({ kinds: [s.kind], mirrors: [s.m], oxs: rng(Math.max(0, s.ox - 1), s.ox + 1, 0.5), oys: rng(Math.max(0, s.oy - 1), s.oy + 1, 0.5), grids, cands, mode, keep: 50 });
  // 같은 꼴 안에서 가장 많은 것
  const same = r.top.filter((x) => x.zone === s.zone && x.junction === s.junction && C.coreClass(x) === C.coreClass(s));
  return same;
}

function finalize(list, mode) {
  for (const s of list) {
    const E = C.exact({ ...s, mode });
    if (E.ok) return { ...s, cars: E.cars, fast: s.cars };
  }
  return null;
}

// extra: 다른 방식(코어 고정 등)에서 찾은 안도 씨앗으로 넣는다(넓은 방식이 좁은 방식보다 적게 나오지 않게)
function run(mode, cands, extra = [], limit = Infinity) {
  const R = coarse(mode, mode === 'fixed' ? C.ORIG : cands);
  for (const e of extra) {
    if (mode === 'upper' && !C.pairOk(e.c1, e.c2, 'upper')) continue;
    const key = e.key;
    if (!R.bySig.has(key)) R.bySig.set(key, []);
    R.bySig.get(key).unshift({ ...e, mode });
  }
  const out = [];
  let i = 0;
  const sigs = [...R.bySig].sort((p, q) => q[1][0].cars - p[1][0].cars).slice(0, limit); // 위층 조건 없음은 앞선 꼴만 좁힌다
  for (const [key, l] of sigs) {
    const seeds = l.slice(0, 2);
    let pool = [];
    for (const s of seeds) pool = pool.concat(refine(s, mode, mode === 'fixed' ? C.ORIG : cand06));
    pool.sort(C.cmp);
    const f = finalize(pool.concat(l), mode);
    if (f) out.push({ ...f, key });
    if (++i % 20 === 0) log(mode, '좁히기', i, '/', sigs.length);
  }
  out.sort(C.cmp);
  return { list: out, nR: R.nR, nV: R.nV, nE: R.nE, nSig: R.bySig.size };
}

const fixed = run('fixed', C.ORIG);
const upper = run('upper', cand12, fixed.list);
const free = run('free', cand12, upper.list, 40);
const res = { upper, fixed, free };
const strip = (s) => ({ ...s, c1: { x0: s.c1.x0, face: s.c1.face, rot: s.c1.rot, r: s.c1.r }, c2: { x0: s.c2.x0, face: s.c2.face, rot: s.c2.rot, r: s.c2.r } });
for (const k of Object.keys(res)) res[k].list = res[k].list.map(strip);
writeFileSync(join(DIR, 'search.json'), JSON.stringify({ made: 'search.mjs', grid: { ox: '0~44 m, 1 m', oy: '0~50 m, 1 m', a: '5~20 m, 1 m', gx: '2~9.8 m, 0.3 m', core: '1.2 m', refine: '꼴마다 앞선 둘, 위층 조건 없음은 앞선 꼴 40가지만, ox·oy ±1 m 0.5, a ±0.5 m 0.25, gx 한 주기 0.1, 코어 0.6 m' }, ...res }, null, 1) + '\n');
log('끝', Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.list.slice(0, 3).map((s) => s.cars)])));
