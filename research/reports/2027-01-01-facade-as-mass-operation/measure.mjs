// #183 열 안에서 층마다 바닥, 땅에 비친 넓이, 일조·이격이 바뀌는지 잰다. 0.05 m 격자로 센다(#172 의 footprint 와 같은 간격).
// 건축면적을 법이 어떻게 셈하는지(처마·발코니를 넣나)는 법령 원문을 열지 못해 정하지 않는다. 그래서 두 값을 나란히 적는다:
//   벽선 안 = 닫힌 덩어리만 땅에 비춘 넓이, 끝까지 = 내민 판·살·창까지 모두 비춘 넓이. 법이 정하는 값은 이 둘 사이 어딘가이고 "미확인"이다.
import { VARIANTS, B3, SITE } from './variants.mjs';
import { sunLimit } from '../2026-12-31-ordinary-remake/remake.mjs';

const G = 0.05;
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if ((b > y) !== (v > y) && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };
function union(polys) {
  if (!polys.length) return 0;
  const xs = polys.flat().map((p) => p[0]), ys = polys.flat().map((p) => p[1]);
  let n = 0;
  for (let x = Math.min(...xs) + G / 2; x < Math.max(...xs); x += G) for (let y = Math.min(...ys) + G / 2; y < Math.max(...ys); y += G) if (polys.some((p) => inPoly(p, x, y))) n++;
  return n * G * G;
}
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2; }, 0));
const r1 = (v) => Math.round(v * 10) / 10;
const body = B3.storeys.map((s) => [[s.r.x0, s.r.y0], [s.r.x1, s.r.y0], [s.r.x1, s.r.y1], [s.r.x0, s.r.y1]]);

export function measure(v) {
  const enc = v.enc, out = v.out, proj = v.proj;
  const floor = B3.storeys.map((s, k) => area(body[k]) + enc.filter((e) => e.k === k).reduce((a, e) => a + e.sign * area(e.poly), 0));
  const outdoor = B3.storeys.map((s, k) => out.filter((e) => e.k === k).reduce((a, e) => a + area(e.poly), 0));
  const encPolys = enc.filter((e) => e.sign > 0).map((e) => e.poly);
  const fpWall = union([body[0], ...encPolys]), fpAll = union([body[0], ...encPolys, ...proj]);
  const ys = [...body[0], ...proj.flat(), ...encPolys.flat()].map((p) => p[1]);
  const front = Math.min(...ys); // 길 경계(y = 0)에서 가장 앞선 것까지
  const xs = [...proj.flat(), ...encPolys.flat()].map((p) => p[0]);
  const side = xs.length ? Math.min(Math.min(...xs), B3.W - Math.max(...xs)) : Math.min(body[0][0][0], B3.W - body[0][1][0]);
  // 일조: 더한 것이 층 높이에서 정북 사선 선(y ≤ sunLimit)을 넘나. 모두 남쪽 면이라 북쪽 끝은 몸통 그대로다
  const north = Math.max(...[...encPolys, ...proj].flat().map((p) => p[1]), -Infinity);
  const sunOk = north <= sunLimit(B3.D, B3.storeys.at(-1).z1) + 1e-6 || north <= B3.storeys[0].r.y0 + 1e-6;
  return {
    id: v.id, name: v.name, floor: floor.map(r1), gfa: r1(floor.reduce((a, b) => a + b, 0)), outdoor: outdoor.map(r1), outdoorSum: r1(outdoor.reduce((a, b) => a + b, 0)),
    fpWall: r1(fpWall), fpAll: r1(fpAll), bcrWall: r1((100 * fpWall) / B3.site), bcrAll: r1((100 * fpAll) / B3.site), front: r1(front), side: r1(side), sunOk,
  };
}
export const ALLM = () => VARIANTS.map(measure);
export { SITE };
