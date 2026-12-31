#!/usr/bin/env node
// #179 열 채 검사와 화면 자료. models.mjs 의 열 채를 0.25m 격자로 재서 면적·건폐·용적·이격·일조·차 자리를 보고,
// 끌면 함께 도는 화면(ten.html)이 읽을 삼각형 자료(ten.js)와 검사표(ten-results.json)를 쓴다.
// 12-30 회의의 gen.mjs 와 같은 검사를 manifold 없이 각기둥만으로 다시 짰다(저장소에 의존성을 더하지 않으려고).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEN, rect } from './models.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const G = 0.25;
const sarea = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2; }, 0);
const ccw = (p) => (sarea(p) < 0 ? [...p].reverse() : p);
const inPoly = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if ((b > y) !== (v > y) && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };
const segDist = ([x, y], [a, b], [c, d]) => { const dx = c - a, dy = d - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a - t * dx, y - b - t * dy); };
const edgeDist = (p, q) => Math.min(...p.map((a, i) => segDist(q, a, p[(i + 1) % p.length])));
// 일조(2026-11-12 시행으로 회의가 쓴 값): 10m 이하 1.5m, 10~17m 5m, 17m 초과 높이의 절반
const sunReq = (h) => (h <= 10 + 1e-6 ? 1.5 : h <= 17 + 1e-6 ? 5 : h / 2);

export function check(d) {
  const solids = d.stages[2].map((s) => ({ ...s, foot: ccw(s.foot) }));
  const xs = d.site.map((p) => p[0]), ys = d.site.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const siteA = Math.abs(sarea(d.site)), floors = d.levels.slice(0, -1).map(() => 0);
  let cover = 0, setbackBad = 0, sunBad = 0, outside = 0;
  for (let y = y0 + G / 2; y < y1; y += G) for (let x = x0 + G / 2; x < x1; x += G) {
    const here = solids.filter((s) => inPoly(s.foot, [x, y]));
    const real = here.filter((s) => !s.prop);
    if (!here.length) continue;
    if (!inPoly(d.site, [x, y])) { outside++; continue; }
    cover++;
    if (edgeDist(d.site, [x, y]) < d.setback - G * 0.75) setbackBad++;
    const h = Math.max(...here.map((s) => s.z1));
    if (d.depth - (y + G / 2) < sunReq(h) - 1e-6) sunBad++;
    d.levels.slice(0, -1).forEach((z, k) => { const m = z + 1.5; if (real.some((s) => s.z0 <= m && s.z1 > m)) floors[k]++; });
  }
  const fa = floors.map((n) => +(n * G * G).toFixed(1)), gfa = fa.reduce((a, b) => a + b, 0), bcr = (cover * G * G) / siteA;
  const r = { n: d.n, site: +siteA.toFixed(0), gfa: Math.round(gfa), fa, bcr: +(bcr * 100).toFixed(1), far: Math.round((gfa / siteA) * 100), h: Math.max(...solids.map((s) => s.z1)), fl: fa.filter((a) => a > 0).length, setbackBad, sunBad, outside };
  if (d.cars) {
    r.carsNeed = Math.max(1, Math.round(gfa / 134)); r.cars = d.cars.length;
    r.carHit = d.cars.map(([cx, cy]) => { let n = 0; for (let y = cy + G / 2; y < cy + 4.9; y += G) for (let x = cx + 0.2 + G / 2; x < cx + 2.3; x += G) if (solids.some((s) => s.z0 < 2 && inPoly(s.foot, [x, y]))) n++; return +(n * G * G).toFixed(2); });
    r.carOut = d.cars.filter(([cx, cy]) => ![[cx + 0.2, cy], [cx + 2.3, cy], [cx + 0.2, cy + 4.9], [cx + 2.3, cy + 4.9]].every((p) => inPoly(d.site, p))).length;
  }
  r.ok = r.bcr <= 60 && r.far <= 200 && !setbackBad && !sunBad && !outside && (!d.cars || (r.cars >= r.carsNeed && r.carHit.every((v) => v === 0) && !r.carOut));
  return r;
}

// ---- 삼각형 자료: 각기둥을 잇대어 놓은 덩어리에서 맞닿은 옆면을 지운다(선이 이음매에 생기지 않게) ----
function earcut(p) {
  const idx = p.map((_, i) => i), tri = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i = idx[(k + idx.length - 1) % idx.length], j = idx[k], l = idx[(k + 1) % idx.length], A = p[i], B = p[j], C = p[l], cr = cross(A, B, C);
      if (Math.abs(cr) < 1e-10) { idx.splice(k, 1); cut = true; break; }
      if (cr < 0) continue;
      if (idx.some((m) => m !== i && m !== j && m !== l && cross(A, B, p[m]) >= -1e-12 && cross(B, C, p[m]) >= -1e-12 && cross(C, A, p[m]) >= -1e-12 && !(p[m][0] === A[0] && p[m][1] === A[1]) && !(p[m][0] === C[0] && p[m][1] === C[1]))) continue;
      tri.push([i, j, l]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tri.push(idx);
  return tri;
}
export function mesh(solids) {
  const S = solids.map((s) => ({ ...s, foot: ccw(s.foot) })), P = [], I = [];
  const zs = [...new Set(S.flatMap((s) => [s.z0, s.z1]))].sort((a, b) => a - b);
  const v = (x, y, z) => { P.push(+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)); return P.length / 3 - 1; };
  const quad = (a, b, z0, z1) => { const i = v(a[0], a[1], z0), j = v(b[0], b[1], z0), k = v(b[0], b[1], z1), l = v(a[0], a[1], z1); I.push(i, j, k, i, k, l); };
  const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-3 && Math.abs(p[1] - q[1]) < 1e-3;
  S.forEach((s, si) => {
    const n = s.foot.length;
    if (!s.noTop) for (const [a, b, c] of earcut(s.foot)) { const t = [s.foot[a], s.foot[b], s.foot[c]].map(([x, y]) => v(x, y, s.z1)); I.push(...t); }
    if (s.z0 > 0 && !s.noBottom) for (const [a, b, c] of earcut(s.foot)) { const t = [s.foot[a], s.foot[c], s.foot[b]].map(([x, y]) => v(x, y, s.z0)); I.push(...t); }
    for (let i = 0; i < n; i++) {
      const a = s.foot[i], b = s.foot[(i + 1) % n];
      const cuts = zs.filter((z) => z >= s.z0 && z <= s.z1);
      for (let k = 0; k + 1 < cuts.length; k++) {
        const m = (cuts[k] + cuts[k + 1]) / 2;
        const covered = S.some((o, oi) => oi !== si && o.z0 <= m && o.z1 > m && o.foot.some((p, j) => same(p, b) && same(o.foot[(j + 1) % o.foot.length], a)));
        if (!covered) quad(a, b, cuts[k], cuts[k + 1]);
      }
    }
  });
  return { p: P, i: I };
}

const ROAD = (d) => (d.road ? null : rect(-80, -6.5, 150, -0.6));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const res = TEN.map(check);
  for (const r of res) console.log(r.ok ? 'OK ' : 'XX ', r.n.padEnd(10), '대지', r.site, '연', r.gfa, r.fa.join('/'), '건폐', r.bcr, '용', r.far, 'H', r.h, '이격', r.setbackBad, '일조', r.sunBad, '밖', r.outside, r.cars !== undefined ? `차 ${r.cars}/${r.carsNeed} 충돌 ${r.carHit} 밖 ${r.carOut}` : '');
  const out = TEN.map((d, i) => {
    const roadPoly = d.road ? (() => { const R = 40, c = [10, 40]; const o = d.road.map(([x, y]) => { const ang = Math.atan2(y - c[1], x - c[0]); return [c[0] + (R + 0.6) * Math.cos(ang) * 1, c[1] + (R + 0.6) * Math.sin(ang)]; }), f = d.road.map(([x, y]) => { const ang = Math.atan2(y - c[1], x - c[0]); return [c[0] + (R + 6.5) * Math.cos(ang), c[1] + (R + 6.5) * Math.sin(ang)]; }); return [...o, ...f.reverse()]; })() : ROAD(d);
    return { ...res[i], k: d.k, fam: d.fam, use: d.use, idea: d.idea, why: d.why, ops: d.ops, site: d.site, siteA: res[i].site, depth: d.depth, axis: d.axis, cars: d.cars || [], road: roadPoly ? mesh([{ foot: roadPoly, z0: -0.05, z1: -0.03 }]) : null, water: d.water ? mesh([{ foot: [...d.water, ...d.water.map(([x, y]) => [x, y - 5]).reverse()], z0: -0.05, z1: -0.03 }]) : null, stages: d.stages.map((st) => (st.length ? mesh(st) : null)) };
  });
  const car = mesh([{ foot: rect(-0.9, -2.2, 0.9, 2.2), z0: 0.3, z1: 0.9 }, { foot: rect(-0.8, -1.1, 0.8, 1.5), z0: 0.9, z1: 1.45 }]);
  const man = mesh([{ foot: rect(-0.22, -0.12, 0.22, 0.12), z0: 0, z1: 1.45 }, { foot: rect(-0.13, -0.13, 0.13, 0.13), z0: 1.45, z1: 1.75 }]);
  writeFileSync(join(DIR, 'ten.js'), '// ten.mjs 가 생성. 손으로 고치지 않는다\nwindow.MASS=' + JSON.stringify({ car, man, d: out }) + ';\n');
  writeFileSync(join(DIR, 'ten-results.json'), JSON.stringify(res, null, 1) + '\n');
  console.log('ten.js, ten-results.json 을 썼다');
}
