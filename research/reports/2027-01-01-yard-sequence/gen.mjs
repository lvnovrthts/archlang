#!/usr/bin/env node
// #146 조경 ②: 길, 머무는 면, 나무의 차례로 마당 짜기.
// 같은 마당 하나(가정한 근생 대지 22 × 18 m)를 다섯 단계로 짜고, 다른 안 셋과 견준다.
// 그늘은 해 위치에서 광선으로 판정하고(geo.mjs), 시선은 평면 부채꼴과 높이 비교로 판정한다.
// 도판·본문·주장표를 모두 여기서 만들어 data.json 에 쓰고, 검사 결과를 results.json 에 쓴다. 엔진 코드가 아니다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEC, sun, shadeFrac, shadowPoly, clipRect, r1, r2 } from './geo.mjs';
import {
  SITE, BLD, E1, E2, G2, EYE, WALL_H, CONE, TREE, HEDGE, PERGOLA_H, STATIC, WALLS, SCHEMES,
  rect, circlePts, crownOf, obstacles, summerShade, winterSun, placeShadeTree, viewSummary, seeTargets, polyLen, pavedArea,
} from './model.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, pass, got) => checks.push({ name, pass: !!pass, got });
const pct = (f) => `${Math.round(f * 100)}%`;

// ---- 1. 계산 ----
// 그늘나무 자리: 규칙(액션 4)으로 찾는다. A·B 만(C 는 나무가 곧 자리, D 는 열식만)
const S = {};
for (const k of Object.keys(SCHEMES)) {
  const sc = SCHEMES[k];
  const best = placeShadeTree(sc);
  S[k] = best ? { ...sc, trees: [...sc.trees, { ...best.tr, role: '그늘' }], shadeTree: best.tr } : { ...sc };
}
// C: 둘레 벤치 여덟 자리 가운데 자란 뒤 여름 오후 그늘이 가장 긴 자리를 앉을 자리로 고른다
{
  const C = S.C, ring = [];
  for (let i = 0; i < 8; i++) {
    const a = (2 * Math.PI * i) / 8;
    const p = [r2(C.ring.c[0] + C.ring.r * Math.cos(a)), r2(C.ring.c[1] + C.ring.r * Math.sin(a))];
    ring.push({ deg: i * 45, p, set: summerShade(C, p, 'set'), grown: summerShade(C, p, 'grown'), winter: winterSun(C, p, 'grown') });
  }
  C.ringStats = ring;
  // 그늘이 같으면 겨울 볕이 많은 자리
  const best = [...ring].sort((a, b) => b.grown - a.grown || b.winter - a.winter || a.deg - b.deg)[0];
  C.seat = { p: best.p, dir: best.deg }; // 줄기를 등지고 밖을 본다
  C.routeSeat = [[0, -0.9], [-1.25, -0.9], [-1.25, 9.75], [4.8, 9.75], [4.8, 8.0], best.p];
}
const ringAvg = (key) => S.C.ringStats.reduce((a, r) => a + r[key], 0) / S.C.ringStats.length;
const M = {};
for (const k of Object.keys(S)) {
  const sc = S[k];
  M[k] = {
    set: summerShade(sc, sc.seat.p, 'set'), grown: summerShade(sc, sc.seat.p, 'grown'),
    setNoP: summerShade(sc, sc.seat.p, 'set', { pergola: false }), grownNoP: summerShade(sc, sc.seat.p, 'grown', { pergola: false }),
    winter: winterSun(sc, sc.seat.p, 'grown'),
    viewSet: viewSummary(sc, sc.seat.p, sc.seat.dir, 'set', EYE.sit), viewGrown: viewSummary(sc, sc.seat.p, sc.seat.dir, 'grown', EYE.sit),
    viewStand: viewSummary(sc, sc.seat.p, sc.seat.dir, 'grown', EYE.stand),
    paved: pavedArea(sc), route: r1(polyLen(sc.routeSeat)), straight: r1(Math.hypot(sc.seat.p[0] - 0, sc.seat.p[1] + 0.9)),
  };
}
const A = S.A, MA = M.A;
const sunAt = Object.fromEntries([13, 15, 17].map((h) => [h, sun(DEC.대서, h)]));
const noonW = sun(DEC.동지, 12);
const southShadow = r1(9 / Math.tan((noonW.alt * Math.PI) / 180) - 10); // 남쪽 3층(9 m, 대지에서 10 m) 그림자 끝의 y
// ② 칸: 나무 없이 건물·담·이웃만으로 본 겨울 볕(동지 11~13)과 여름 오후 그늘(대서 13~17)
const cells = [];
const baseObs = STATIC;
const inBld = (x, y) => x > BLD.x0 && x < BLD.x1 && y > BLD.y0 && y < BLD.y1;
for (let x = 0.5; x < SITE.W; x += 1) for (let y = 0.5; y < SITE.D; y += 1) {
  if (inBld(x, y) || (x > 17 && y < 5)) continue;
  const w = 1 - shadeFrac([x, y, EYE.sit], DEC.동지, 11, 13, baseObs);
  const s = shadeFrac([x, y, EYE.sit], DEC.대서, 13, 17, baseObs);
  cells.push({ x, y, w, s });
}
const good = cells.filter((c) => c.w >= 0.75);
const goodNoShade = good.filter((c) => c.s < 0.3);
const westNorth = cells.filter((c) => c.x < 9.5 && c.y > 10.5);
const westSouth = cells.filter((c) => c.x < 9.5 && c.y < 9);
const share = (arr, f) => arr.filter(f).length / arr.length;
const shWN = share(westNorth, (c) => c.w >= 0.75), shWS = share(westSouth, (c) => c.w >= 0.75);
const shadeWN = share(westNorth, (c) => c.s >= 0.3);

// 단면: 앉은 눈과 선 눈에서 찻길의 차(지붕 1.5)까지의 시선이 생울타리(1.5)를 넘는가
const hedgeY = 0.7, carY = -3.3, seatY = A.seat.p[1];
const zAtHedge = (eye, fromY) => eye + (1.5 - eye) * ((fromY - hedgeY) / (fromY - carY));
const secSit = r2(zAtHedge(EYE.sit, seatY)), secStand = r2(zAtHedge(EYE.stand, seatY));

// ---- 검사 ----
check('대서 15시 해는 서남서(방위 60~100°)', sunAt[15].az > 60 && sunAt[15].az < 100, r1(sunAt[15].az));
check(`동지 정오 남쪽 3층 그림자가 대지 안 y=${southShadow} 까지 든다`, southShadow > 0 && southShadow < 9, southShadow);
check('② 서쪽 마당 북쪽 칸이 남쪽 칸보다 겨울 볕이 많다', shWN > shWS, [r2(shWN), r2(shWS)]);
check('② 서쪽 마당 북쪽 칸은 나무 없이 여름 오후 그늘이 거의 없다', shadeWN < 0.35, r2(shadeWN));
check('A 그늘나무 자리는 자리의 서남서~서북서(해 쪽)', A.shadeTree.at[0] < A.seat.p[0] - 2, A.shadeTree.at);
check('A 자란 뒤 나무만으로 대서 13~17시 그늘 ≥ 0.8', MA.grownNoP >= 0.8, r2(MA.grownNoP));
check('A 심을 때 나무만으로는 그늘 < 0.5 (파고라가 필요)', MA.setNoP < 0.5, r2(MA.setNoP));
check('A 심을 때 파고라를 더하면 그늘 ≥ 0.8', MA.set >= 0.8, r2(MA.set));
check('A 겨울(동지 11~13) 자리 볕 ≥ 0.75', MA.winter >= 0.75, r2(MA.winter));
check('A 앉은 자리에서 꽃나무가 보인다(자란 뒤)', MA.viewGrown.see.includes('꽃나무'), MA.viewGrown.see);
check('A 심을 때는 생울타리(0.8)가 낮아 찻길이 보인다', MA.viewSet.bad.includes('찻길의 차'), MA.viewSet.bad);
check('단면: 앉은 눈 시선은 생울타리 높이(1.5)보다 낮게 지난다', secSit < 1.5, secSit);
check('단면: 선 눈 시선은 생울타리 위로 지난다', secStand > 1.5, secStand);
check('C 둘레 벤치 남쪽 자리는 겨울 정오 무렵 그늘', S.C.ringStats.filter((r) => r.deg >= 225 && r.deg <= 315).every((r) => r.winter < 0.5), S.C.ringStats.map((r) => r2(r.winter)));
check('D 그늘은 파고라뿐(나무가 자라도 같음)', Math.abs(M.D.grown - M.D.set) < 1e-9 && M.D.grownNoP < 0.3, [r2(M.D.set), r2(M.D.grown), r2(M.D.grownNoP)]);
check('D 축 길 끝에서 찻길이 보인다', M.D.viewGrown.bad.includes('찻길의 차'), M.D.viewGrown.bad);
check('B 자리는 볼 것이 없고 찻길이 보인다', !M.B.viewGrown.see.length && M.B.viewGrown.bad.length, M.B.viewGrown);
check('A 길 폭: 곁길 1.5 ≥ 접근로 유효폭 1.2', G2.y1 - G2.y0 >= 1.2, G2.y1 - G2.y0);

// ---- 2. 도형 도우미 ----
const OX = 2.5, OY = 4.5, FW = 25, FH = 24; // 평면 그림 틀: x −2.5~22.5, y −4.5~19.5
const P2 = (p) => [r2(p[0] + OX), r2(p[1] + OY)];
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(P2), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map(P2), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: P2(at), text: t, size: 's', ...o });
const circ = (at, r, role) => ({ kind: 'circle', at: P2(at), r: r2(r), role });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map(P2), role, ...(o.textAt ? { ...o, textAt: P2(o.textAt) } : o) });
const dot = (at, t, role = 'accent') => ({ kind: 'dot', at: P2(at), ...(t ? { text: t } : {}), role });
const shadowShapes = (obs, s) => obs.map((o) => clipRect(shadowPoly(o, s), -OX, -OY, FW - OX, FH - OY)).filter((p) => p.length >= 3).map((p) => poly(p, 'space'));
const cone = (p, dir, R = 11) => {
  const pts = [p];
  for (let a = dir - CONE; a <= dir + CONE + 1e-9; a += 5) pts.push([p[0] + R * Math.cos((a * Math.PI) / 180), p[1] + R * Math.sin((a * Math.PI) / 180)]);
  pts.push(p);
  return line(pts, 'accent');
};

function base(o = {}) {
  const sh = [];
  sh.push(line([[-OX, -1.8], [FW - OX, -1.8]], 'beyond'));
  sh.push(text([20.0, -3.2], '찻길'));
  sh.push(text([-1.25, 4.0], '골목'));
  sh.push(poly(rect(-OX, 18.6, FW - OX, 19.5), 'mass'));
  for (const w of WALLS) sh.push(poly(rect(w.r.x0, w.r.y0, w.r.x1, w.r.y1), 'cut'));
  sh.push(poly(rect(BLD.x0, BLD.y0, BLD.x1, BLD.y1), 'cut'));
  sh.push(text([15.5, 13.0], '카페 (4층)'));
  sh.push(text([12.5, 8.3], '현관'), text([11.0, 10.4], '마당문'));
  sh.push(poly(rect(17, 0, 22, 5), 'ghost'), line([[19.5, 0], [19.5, 5]], 'ghost'), text([19.5, 2.5], '주차'));
  return sh;
}
function pathsOf(sc, role = 'beyond') { return sc.paths.map((p) => poly(p.poly, role)); }
function stayOf(sc) {
  if (sc.stay) return [poly(sc.stay, 'zone')];
  if (sc.stayCircle) return [poly(circlePts(sc.stayCircle.c, sc.stayCircle.r, 32), 'zone')];
  return [];
}
function hedgesOf(sc, stage) {
  return sc.hedges.map((h) => {
    const W = HEDGE[stage].W, vert = h.y1 - h.y0 > h.x1 - h.x0;
    const c = vert ? (h.x0 + h.x1) / 2 : (h.y0 + h.y1) / 2;
    return poly(vert ? rect(c - W / 2, h.y0, c + W / 2, h.y1) : rect(h.x0, c - W / 2, h.x1, c + W / 2), 'cut');
  });
}
function treesOf(sc, stage, { ghostGrown = stage === 'set' } = {}) {
  const sh = [];
  for (const t of sc.trees) {
    sh.push(circ(t.at, TREE[t.k][stage].W / 2, 'beyond'));
    if (ghostGrown) sh.push(circ(t.at, TREE[t.k].grown.W / 2, 'ghost'));
    sh.push(circ(t.at, 0.14, 'cut'));
  }
  return sh;
}
function kitOf(sc) {
  const sh = [];
  if (sc.pergola) {
    const q = sc.pergola;
    sh.push(poly(rect(q.x0, q.y0, q.x1, q.y1), 'beyond'));
    for (let x = q.x0 + 0.5; x < q.x1 - 0.1; x += 0.5) sh.push(line([[x, q.y0], [x, q.y1]], 'ghost'));
    for (const [x, y] of [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]]) sh.push(poly(rect(x - 0.1, y - 0.1, x + 0.1, y + 0.1), 'cut'));
  }
  for (const b of sc.benches) sh.push(poly(b, 'cut'));
  if (sc.ring) sh.push(poly(circlePts(sc.ring.c, sc.ring.r + 0.25, 28), 'beyond'), poly(circlePts(sc.ring.c, sc.ring.r - 0.25, 28), 'beyond'));
  for (const t of sc.tables) sh.push(circ(t, 0.35, 'cut'), circ(t, 1.0, 'ghost'));
  return sh;
}
const planPanel = (title, shapes) => ({ title, width: FW, height: FH, shapes });

// ---- 3. 도판 ----
// F1 종류와 치수(단면 셋, 같은 축척)
const person = (x, g, h = 1.75) => [{ kind: 'polyline', points: [[x, g], [x, g + h * 0.55]], role: 'note' }, { kind: 'circle', at: [x, g + h - 0.13], r: 0.13, role: 'note' }, { kind: 'polyline', points: [[x, g + h * 0.55], [x, g + h * 0.86]], role: 'note' }];
const R = (x0, y0, x1, y1) => rect(x0, y0, x1, y1).map((p) => p.map(r2));
const sp = (points, role, o = {}) => ({ kind: 'polygon', points: points.map((p) => p.map(r2)), role, ...o });
const sl = (points, role) => ({ kind: 'polyline', points: points.map((p) => p.map(r2)), role });
const st = (at, t, o = {}) => ({ kind: 'text', at: at.map(r2), text: t, size: 's', ...o });
const sd = (a, b, offset, t) => ({ kind: 'dim', points: [a.map(r2), b.map(r2)], offset, ...(t ? { text: t } : {}) });
const F1a = (() => {
  const g = 0.6, sh = [sl([[0, g], [11, g]], 'cut')];
  sh.push(sp(R(0.8, g - 0.08, 1.4, g), 'mass'), sp(R(1.8, g - 0.08, 2.4, g), 'mass'), ...person(1.1, g));
  sh.push(sp(R(3.6, g - 0.1, 5.1, g), 'mass'), ...person(4.0, g), ...person(4.7, g));
  sh.push(sp(R(6.4, g - 0.1, 10.4, g), 'mass'), ...person(7.2, g), ...person(8.4, g), ...person(9.6, g));
  sh.push(sd([0.8, g], [1.4, g], -0.45, '0.6'), sd([3.6, g], [5.1, g], -0.45, '1.5'), sd([6.4, g], [10.4, g], -0.45, '3.0 +'));
  sh.push(st([1.6, 2.75], '디딤돌'), st([4.35, 2.75], '곁길'), st([8.4, 2.75], '앞뜰'));
  return { title: '길 폭', width: 11, height: 3.2, shapes: sh };
})();
const F1b = (() => {
  const g = 0.6, sh = [sl([[0, g], [11, g]], 'cut')];
  // 벤치: 좌면 0.42, 깊이 0.45, 등받이 0.8
  sh.push(sp(R(0.6, g + 0.36, 1.05, g + 0.42), 'cut'), sp(R(0.6, g, 0.66, g + 0.36), 'cut'), sp(R(0.99, g, 1.05, g + 0.36), 'cut'), sp([[0.6, g + 0.42], [0.66, g + 0.42], [0.56, g + 0.85], [0.5, g + 0.85]], 'cut'));
  sh.push({ kind: 'dot', at: [r2(0.8), r2(g + EYE.sit)], role: 'accent' });
  // 앉음벽: 0.45 높이, 0.45 깊이, 화이트의 범위 0.3~0.9 는 옅은 띠
  sh.push(sp(R(3.6, g, 4.05, g + 0.45), 'cut'), sp(R(3.2, g + 0.3, 5.0, g + 0.91), 'ghost'));

  // 탁자 0.72 + 의자
  sh.push(sp(R(6.8, g + 0.69, 7.6, g + 0.72), 'cut'), sp(R(7.17, g, 7.23, g + 0.69), 'cut'), sp(R(7.9, g + 0.42, 8.35, g + 0.46), 'cut'), sp(R(8.29, g, 8.35, g + 0.9), 'cut'));
  sh.push(st([0.8, 2.75], '벤치'), st([0.8, 2.2], '0.42'), st([4.1, 2.75], '앉음벽'), st([4.1, 2.2], '0.45'), st([7.6, 2.75], '탁자'), st([7.6, 2.2], '0.72'));
  return { title: '앉는 기물', width: 11, height: 3.2, shapes: sh };
})();
const F1c = (() => {
  const g = 0.6, sh = [sl([[0, g], [11, g]], 'cut')];
  sh.push(sp(R(0.5, g, 0.65, g + PERGOLA_H), 'cut'), sp(R(3.35, g, 3.5, g + PERGOLA_H), 'cut'), sp(R(0.3, g + PERGOLA_H - 0.15, 3.7, g + PERGOLA_H), 'cut'));
  sh.push(sd([3.5, g], [3.5, g + PERGOLA_H], -0.55, `${PERGOLA_H}`), sd([0.575, g + PERGOLA_H], [3.425, g + PERGOLA_H], 0.45, '3.0'));
  sh.push(...person(2.0, g));
  const tree = (x, s, role) => [sp(R(x - 0.08, g, x + 0.08, g + s.clr + (s.H - s.clr) * 0.3), 'cut'), sp(Array.from({ length: 24 }, (_, i) => { const a = (2 * Math.PI * i) / 24; return [x + (s.W / 2) * Math.cos(a), g + s.clr + (s.H - s.clr) / 2 + ((s.H - s.clr) / 2) * Math.sin(a)]; }), role)];
  sh.push(...tree(4.9, TREE.그늘.set, 'zone'), ...tree(7.4, TREE.그늘.grown, 'beyond'));
  sh.push(st([4.9, g + TREE.그늘.set.H + 0.45], `${TREE.그늘.set.H}`), st([7.4, g + TREE.그늘.grown.H + 0.4], `${TREE.그늘.grown.H}`));
  sh.push(sd([7.4, g], [7.4, g + TREE.그늘.grown.clr], 0.5, `${TREE.그늘.grown.clr}`));
  sh.push(st([2.0, g + 3.4], '파고라'), st([4.9, g + 5.0], '심을 때'), st([7.4, 0.2], '자란 뒤'));
  return { title: '파고라와 그늘나무', width: 11, height: 10.4, shapes: sh };
})();
const F1 = { id: 'F1', view: 'section', wide: true, panels: [F1a, F1b, F1c] };

// F2 ① 길 ② 해
const F2a = (() => {
  const sh = [...base()];
  const O = { corner: [0, -0.9], alley: [-1.25, 9.75], east: [22, -0.9] };
  sh.push(line([O.corner, E1], 'axis'), line([O.alley, E1], 'axis'), line([O.east, E1], 'axis'));
  sh.push(...pathsOf(A));
  sh.push(arrow([[-1.25, 7.0], [-1.25, 9.2]], 'accent'), arrow([[5.0, -0.9], [9.0, -0.9]], 'accent'), arrow([[21.5, -0.9], [17.5, -0.9]], 'accent'));
  sh.push(text([13.3, 3.6], '앞뜰'), text([4.4, 10.7], '곁길'), text([2.8, 5.6], '지름길 선'), text([1.6, -2.9], '모퉁이'));
  return planPanel('① 문·현관·지름길로 길', sh);
})();
const F2b = (() => {
  const sh = [...base()];
  sh.push(...shadowShapes(baseObs, noonW));
  for (const c of goodNoShade) if (!(c.x > 9.5 && c.y < 7.5 && c.x < 17)) sh.push(poly(rect(c.x - 0.5, c.y - 0.5, c.x + 0.5, c.y + 0.5), 'zone'));
  sh.push(...pathsOf(A, 'ghost'));
  const s15 = shadowPoly({ t: 'box', x0: BLD.x0, x1: BLD.x1, y0: BLD.y0, y1: BLD.y1, z0: 0, z1: BLD.H }, sunAt[15]);
  sh.push(poly(clipRect(s15, -OX, -OY, FW - OX, FH - OY), 'ghost'));
  sh.push(text([4.8, 2.6], '동지 정오 그늘'), text([5.0, 14.0], '겨울 볕 · 여름 오후 볕'));
  return planPanel('② 해와 그늘로 머무는 면 후보', sh);
})();
const F2 = { id: 'F2', view: 'plan', wide: true, flow: true, panels: [F2a, F2b] };

// F3 ③ 등질 것·볼 것 ④ 나무
const F3a = (() => {
  const sh = [...base(), ...pathsOf(A), ...stayOf(A)];
  sh.push(line([[2.6, 17.7], [9.4, 17.7]], 'accent'));
  sh.push(cone(A.seat.p, A.seat.dir, 11.5), dot(A.seat.p));
  sh.push(text([6.4, 16.9], '자리', { anchor: 'start' }), text([8.0, 16.1], '등질 것'));
  sh.push(circ(A.trees[0].at, 0.5, 'ghost'), text([4.0, 3.8], '볼 것'));
  sh.push(text([9.9, -1.0], '가릴 것', { anchor: 'start' }));
  sh.push(arrow([[-2.2, 9.75], [0.8, 9.75]], 'accent'));
  return planPanel('③ 등질 것과 볼 것', sh);
})();
const F3b = (() => {
  const sh = [...base(), ...pathsOf(A), ...stayOf(A)];
  const grownObs = A.trees.map((t) => crownOf(t, 'grown'));
  sh.push(...shadowShapes(grownObs, sunAt[15]));
  sh.push(...hedgesOf(A, 'set'), ...treesOf(A, 'set'));
  sh.push(dot(A.seat.p));
  const T = Object.fromEntries(A.trees.map((t) => [t.role, t]));
  sh.push(text([T['그늘'].at[0], T['그늘'].at[1] - 1.5], '그늘나무'), text([A.trees[0].at[0], A.trees[0].at[1] - 1.5], '꽃나무'), text([1.4, 5.3], '문 나무'), text([12.5, 0.6], '대식'), text([4.5, 1.9], '생울타리'));
  return planPanel('④ 나무: 그늘·볼 것·가림·문', sh);
})();
const F3 = { id: 'F3', view: 'plan', wide: true, flow: true, panels: [F3a, F3b] };

// F4 ⑤ 기물 — 심을 때 / 자란 뒤, 대서 15시
function fullPanel(sc, stage, title, o = {}) {
  const sh = [...base(), ...pathsOf(sc), ...stayOf(sc)];
  sh.push(...shadowShapes(obstacles(sc, stage, '대서').filter((x) => x.t !== 'box' || (x.z1 > 2 && x.x1 - x.x0 > 0.5)), sunAt[15]));
  sh.push(...hedgesOf(sc, stage), ...treesOf(sc, stage), ...kitOf(sc));
  sh.push(cone(sc.seat.p, sc.seat.dir, o.R || 11), dot(sc.seat.p));
  const m = stage === 'set' ? M[o.k].set : M[o.k].grown;
  if (o.note !== false) sh.push(text(o.noteAt || [sc.seat.p[0] + 0.3, sc.seat.p[1] - 1.9], `그늘 ${pct(m)}`, { anchor: 'start', role: 'accent' }));
  return planPanel(title, sh);
}
const F4 = { id: 'F4', view: 'plan', wide: true, panels: [fullPanel(A, 'set', '⑤ 기물 — 심을 때', { k: 'A', noteAt: [7.3, 15.6] }), fullPanel(A, 'grown', '⑤ 기물 — 자란 뒤(약 20년)', { k: 'A', noteAt: [7.3, 15.6] })] };

// F5 단면: 앉은 자리에서 남쪽을 본다(x = 5 를 자른 단면, 왼쪽 남 · 오른쪽 북)
const F5 = (() => {
  const U = (y) => r2(y + 4.5), g = 0.6;
  const sh = [];
  const P = (pts, role) => ({ kind: 'polygon', points: pts.map(([y, z]) => [U(y), r2(z + g)]), role });
  const L = (pts, role) => ({ kind: 'polyline', points: pts.map(([y, z]) => [U(y), r2(z + g)]), role });
  const T = (y, z, t, o = {}) => ({ kind: 'text', at: [U(y), r2(z + g)], text: t, size: 's', ...o });
  sh.push(L([[-4.5, 0], [20, 0]], 'cut'));
  sh.push(P(R(-4.2, 0, -2.4, 1.5), 'beyond'), T(-3.3, 2.1, '차'));
  sh.push(P(R(0.3, 0, 1.1, HEDGE.grown.H), 'cut'), P(R(0.5, 0, 0.9, HEDGE.set.H), 'ghost'));
  const ell = (y, s, role) => P(Array.from({ length: 24 }, (_, i) => { const a = (2 * Math.PI * i) / 24; return [y + (s.W / 2) * Math.cos(a), s.clr + (s.H - s.clr) / 2 + ((s.H - s.clr) / 2) * Math.sin(a)]; }), role);
  const fo = A.trees[0], fs = TREE.꽃.grown;
  sh.push(ell(fo.at[1], fs, 'beyond'), P(R(fo.at[1] - 0.06, 0, fo.at[1] + 0.06, fs.clr), 'beyond'));
  const shT = A.shadeTree, ss = TREE.그늘.grown;
  sh.push(ell(shT.at[1], ss, 'beyond'), P(R(shT.at[1] - 0.1, 0, shT.at[1] + 0.1, ss.clr), 'beyond'));
  sh.push(P(R(G2.y0, -0.12, G2.y1, 0), 'mass'), P(R(11.5, -0.12, 17.8, 0), 'mass'));
  const q = A.pergola;
  sh.push(P(R(q.y0 - 0.1, PERGOLA_H - 0.15, q.y1 + 0.1, PERGOLA_H), 'cut'), P(R(q.y0 - 0.08, 0, q.y0 + 0.08, PERGOLA_H - 0.15), 'beyond'), P(R(q.y1 - 0.08, 0, q.y1 + 0.08, PERGOLA_H - 0.15), 'beyond'));
  sh.push(P(R(17.0, 0.36, 17.55, 0.42), 'cut'), P(R(17.49, 0.42, 17.55, 0.85), 'cut'));
  sh.push(P(R(17.8, 0, 18.0, WALL_H), 'cut'), P(R(19.0, 0, 20, 9.8), 'mass'));
  // 앉은 사람
  sh.push(L([[17.35, 0.42], [17.35, 0.95]], 'note'), { kind: 'circle', at: [U(17.3), r2(1.1 + g + 0.08)], r: 0.12, role: 'note' });
  const eS = [seatY, EYE.sit];
  sh.push({ kind: 'arrow', points: [[U(seatY - 0.2), r2(EYE.sit + g)], [U(fo.at[1] + 1.6), r2(fs.clr + 1.6 + g)]], role: 'accent' });
  // 차로 가는 시선: 생울타리까지 실선, 그 너머 흔적
  const zH = zAtHedge(EYE.sit, seatY);
  sh.push(L([eS, [1.1, zH]], 'accent'), L([[1.1, zH], [carY, 1.5]], 'ghost'));
  // 선 사람(곁길)
  const sy = 9.75, zH2 = zAtHedge(EYE.stand, sy);
  sh.push(...person(U(sy), g, 1.75).map((s) => s));
  sh.push(L([[sy, EYE.stand], [carY, 1.5]], 'note'));
  sh.push(T(5.0, 5.9, '꽃나무(뒤)'), T(14.4, 9.6, '그늘나무(뒤)'), T(16.1, 3.1, '파고라'), T(17.9, 2.4, '담'), T(19.5, 10.4, '이웃'), T(0.7, 2.2, '생울타리'), T(9.75, -0.7, '곁길'), T(14.6, -0.7, '머무는 면'));
  T; // noop
  check('F5 선 사람 시선이 생울타리 위로', zH2 > 1.5, r2(zH2));
  return { id: 'F5', view: 'section', wide: true, width: 24.5, height: 11.2, shapes: sh };
})();

// F6 다른 안 셋(자란 뒤, 대서 15시)
const F6 = { id: 'F6', view: 'plan', wide: true, panels: [
  fullPanel(S.B, 'grown', 'B 앞뜰', { k: 'B', noteAt: [17.3, 6.2] }),
  fullPanel(S.C, 'grown', 'C 나무 아래', { k: 'C', R: 9, noteAt: [5.5, 13.5] }),
  fullPanel(S.D, 'grown', 'D 축 길', { k: 'D', noteAt: [6.9, 15.6] }),
] };

// F7 자리의 하루: 대서 9~17.5시, 0.5시간 칸. 파란 칸 = 그늘
const F7 = (() => {
  const rows = [
    ['A 심을 때 · 나무만', A, 'set', { pergola: false }],
    ['A 심을 때 · 파고라', A, 'set', {}],
    ['A 자란 뒤', A, 'grown', {}],
    ['B 자란 뒤', S.B, 'grown', {}],
    ['C 자란 뒤', S.C, 'grown', {}],
    ['D 자란 뒤', S.D, 'grown', {}],
  ];
  const sh = [], X0 = 8.6, CW = 0.9, RH = 1.0, H0 = 9;
  const n = 18;
  rows.forEach(([lab, sc, stage, opt], i) => {
    const y = (rows.length - i) * RH + 0.6;
    sh.push({ kind: 'text', at: [X0 - 0.3, r2(y + 0.4)], text: lab, size: 's', anchor: 'end' });
    const obs = obstacles(sc, stage, '대서', opt);
    for (let j = 0; j < n; j++) {
      const h = H0 + j * 0.5 + 0.25;
      const s = sun(DEC.대서, h);
      const shd = shadeFrac([sc.seat.p[0], sc.seat.p[1], EYE.sit], DEC.대서, h, h, obs) > 0;
      sh.push({ kind: 'polygon', points: R(X0 + j * CW, y, X0 + (j + 1) * CW - 0.08, y + RH - 0.15), role: shd ? 'zone' : 'ghost' });
      void s;
    }
  });
  for (const h of [9, 11, 13, 15, 17]) sh.push({ kind: 'text', at: [r2(X0 + (h - H0) * 2 * CW), 0.35], text: `${h}시`, size: 's' });
  sh.push({ kind: 'polyline', points: [[r2(X0 + 8 * CW - 0.04), 0.8], [r2(X0 + 8 * CW - 0.04), r2(rows.length * RH + 1.6)]], role: 'axis' });
  return { id: 'F7', view: 'diagram', width: 25.4, height: r2(rows.length * RH + 1.8), shapes: sh };
})();

// ---- 4. 출처와 주장 ----
const SRC = [
  ['S1', 'William H. Whyte, The Social Life of Small Urban Spaces, 1980 (강의용 PDF 재게시본)', 'https://posgradsoc.ufc.br/wp-content/uploads/2023/05/whyte-urban-spaces.pdf', '원전'],
  ['S2', 'Christopher Alexander 외, A Pattern Language(1977) 패턴 목록 — patternlanguage.com 요약', 'https://www.patternlanguage.com/apl/aplsummary.htm', '원전'],
  ['S3', 'A Pattern Language 패턴 105·111·161·163·241 옮김(urbigenous.net)', 'https://urbigenous.net/a-pattern-language/pattern-161.html', '해설'],
  ['S4', '서울특별시, 유니버설디자인 통합 가이드라인 매뉴얼(2016) — 건축물 대지 안 접근로, 공원', 'https://www.nld.go.kr/upload/contents02/seoul_menual(2016).pdf', '해설'],
  ['S5', '안득수·허준·노재현, 「근린공원 퍼걸러 시설의 이용 후 평가」, 한국조경학회지 23(2), 1995', 'https://koreascience.kr/article/JAKO199511920952827.page?lang=en', '논문'],
  ['S6', 'D. Miall, Prospect-Refuge Theory (Appleton, The Experience of Landscape, 1975 재인용)', 'https://sites.ualberta.ca/~dmiall/Tintern07/TinternRev/Prospect.htm', '해설'],
  ['S7', '저장소: #123 식재·조경 깊이 조사 v0 (gen.mjs, data.json)', 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-planting-landscape', '원전'],
  ['S8', '저장소: ADR-0068(D-214 기물, D-216 식재 두 꼴·크기 두 벌)과 #122 가구 종류 보고서', 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0068-parking-fixture-planting.md', '원전'],
  ['S9', '저장소: ADR-0039 액션 문장 꼴', 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0039-action-sentence-req-key.md', '원전'],
  ['S10', '저장소: #126 차양 깊이 조사 geo.mjs(해 위치 식)', 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-27-shading-devices/geo.mjs', '원전'],
  ['S11', '이 보고서의 계산: gen.mjs, model.mjs, geo.mjs, results.json', '', '도면'],
  ['S12', '어림과 기억(출처 없음)', '', '해설'],
].map(([id, title, url, kind]) => ({ id, title, ...(url ? { url } : {}), kind }));

const C = [];
const cl = (claim, source, locator, grade, quote = '') => C.push({ id: `C${C.length + 1}`, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? '연구부 에이전트(#146)' : '' });
cl('화이트는 뉴욕 광장 관찰에서 사람들이 앉을 자리가 있는 곳에 가장 많이 앉는다고 적었다.', 'S1', '2장 Sitting Space, p.28', '원문확인', 'People tend to sit most where there are places to sit.'); // C1
cl('화이트는 광장에서 사람을 가장 끄는 것은 다른 사람이라고 적었다.', 'S1', '1장 The Life of Plazas, p.19', '원문확인'); // C2
cl('화이트는 사람들이 높이 1~3피트(약 0.3~0.9 m) 사이면 거의 어디든 앉는다고 적었다.', 'S1', '2장 Sitting Heights, p.31', '원문확인'); // C3
cl('화이트는 앉는 턱의 깊이가 30인치(약 0.76 m)면 되고 36인치(약 0.91 m)면 더 낫다고 적었다(양쪽에서 앉을 때).', 'S1', '2장, p.31', '원문확인'); // C4
cl('화이트는 광장 30제곱피트마다 앉을 자리 1피트(약 2.8㎡ 당 0.3 m)를 두는 뉴욕 조닝 기준을 합리적인 타협으로 소개했다.', 'S1', '2장 How Much Sitting Space?, p.39', '원문확인'); // C5
cl('화이트는 해를 받을수록 좋고 남향이 있으면 최대한 살리라고 적었다.', 'S1', '3장 Sun, Wind, Trees, Water, p.42', '원문확인'); // C6
cl('화이트는 나무를 앉는 자리와 지금보다 훨씬 가깝게 관계 지어야 한다고 적었다.', 'S1', '3장, p.46', '원문확인'); // C7
cl('「패턴 랭귀지」의 바깥 자리 패턴 번호: 105 남향 바깥, 106 형태 있는 바깥, 111 반쯤 숨은 마당, 120 길과 목적지, 121 길의 모양, 161 볕드는 자리, 163 바깥 방, 171 나무 자리, 176 마당 벤치, 241 앉을 자리, 243 앉음벽.', 'S2', '패턴 요약 목록', '원문확인'); // C8
cl('패턴 105 는 건물을 그에 딸린 바깥 공간의 북쪽에 두고 바깥 공간을 남쪽에 두라고 한다.', 'S3', 'pattern-105, Resolution', '2차자료', 'Always place buildings to the north of the outdoor spaces that go with them'); // C9
cl('패턴 161 은 건물과 바깥 사이에서 볕이 가장 잘 드는 곳을 찾아 머무는 자리로 만들라고 한다.', 'S3', 'pattern-161, Resolution', '2차자료'); // C10
cl('패턴 163 은 바깥에 둘레를 충분히 둘러 방처럼 느껴지는 자리를 만들라고 한다.', 'S3', 'pattern-163, Resolution', '2차자료'); // C11
cl('패턴 241 은 앉을 자리를 고르는 일이 벤치를 꾸미는 일보다 중요하고, 서늘한 곳에서는 해를 향하고 바람을 막으며, 더운 곳에서는 그늘에 두고, 어디서나 활동을 바라보게 하라고 한다.', 'S3', 'pattern-241, Resolution', '2차자료'); // C12
cl('패턴 111 은 마당을 집 앞에만도 뒤에만도 두지 말라고 한다(반쯤 숨은 마당).', 'S3', 'pattern-111, Resolution 첫 문장', '2차자료'); // C13
cl('서울시 매뉴얼은 대지 안 접근로(보행안전통로)의 유효폭을 1.2 m 이상으로 적는다.', 'S4', '건축물, 대지 내 보도 및 접근로, p.4', '2차자료'); // C14
cl('같은 매뉴얼은 50 m 마다 1.5 × 1.5 m 이상의 교행구역을 두기를 권한다.', 'S4', 'p.4', '2차자료'); // C15
cl('같은 매뉴얼은 접근로의 진행방향 기울기를 1/18 이하(지형상 곤란하면 1/12), 옆 기울기를 1/25 이하로 적는다.', 'S4', 'p.5', '2차자료'); // C16
cl('같은 매뉴얼은 공원 접근로의 유효폭을 2 m 이상(곤란하면 1.2 m)으로 적는다.', 'S4', '공원, p.128~129', '2차자료'); // C17
cl('근린공원 퍼걸러 이용자 508명 조사에서 이용 까닭은 그늘 약 32%, 이야기하기 좋은 자리 18%, 경치 9% 였다.', 'S5', '초록', '원문확인'); // C18
cl('애플턴의 조망-은신 이론은 보는 능력과 숨는 능력을 둘 다 생존에 중요한 것으로 보고 경관 선호를 설명한다.', 'S6', 'Appleton 1975 p.73 재인용', '2차자료', 'the ability to see and the ability to hide are both important'); // C19
cl('#123 은 낙엽교목을 심을 때 수고 3.5 · 수관폭 1.5 · 하고 1.8, 중간 크기 교목을 자란 뒤 수고 9 · 폭 6 · 하고 2.8, 생울타리 높이 1.5, 보행 길 위 수관 하고 2.5 이상으로 어림했다.', 'S7', 'gen.mjs EST.plant, MID, EST.hedge, EST.clearUnder', '원문확인'); // C20
cl('ADR-0068 은 가구를 기물(놓는 것)로 넓히고(D-214), 식재를 개체와 면 두 꼴, 크기를 심을 때와 자란 뒤 두 벌로 적기로 했다(D-216).', 'S8', '결정 4, 6', '원문확인'); // C21
cl('#122 는 기물을 몸체와 쓰는 자리로 적고, 식탁 의자 뒤 0.81 m 같은 여유를 쓰는 자리 깊이로 두었다.', 'S8', '#122 data.json 표 1', '원문확인'); // C22
cl('ADR-0039 의 액션 문장 꼴은 "<조건구>일 때, <작용구>한다[. 그러면 <결과구>]" 이고 결과구는 편집마다 다시 검사한다.', 'S9', '결정 1, 2 (D-108, D-109)', '원문확인'); // C23
cl('해 위치는 #126 과 같은 표준 천문식(서울 북위 37.57°, 태양시)으로 냈다.', 'S10', 'geo.mjs sun()', '원문확인'); // C24
cl(`대서(적위 +20.4°)의 해는 13시 고도 ${r1(sunAt[13].alt)}° · 방위 남서 ${r1(sunAt[13].az)}°, 15시 ${r1(sunAt[15].alt)}° · ${r1(sunAt[15].az)}°, 17시 ${r1(sunAt[17].alt)}° · ${r1(sunAt[17].az)}° 로, 여름 오후의 해는 서남서~서쪽에서 온다.`, 'S11', 'geo.mjs, results.json sun', '원문확인'); // C25
cl(`동지 정오 고도는 ${r1(noonW.alt)}° 이고, 길 건너 높이 9 m 건물(대지에서 10 m)의 그림자는 대지 안 y = ${southShadow} m 까지 든다.`, 'S11', 'gen.mjs 1절', '원문확인'); // C26
cl(`나무 없이 본 서쪽 마당에서 동지 11~13시 볕이 75% 이상인 칸은 곁길 북쪽 ${pct(shWN)}, 남쪽 ${pct(shWS)} 이고, 곁길 북쪽 칸 가운데 대서 13~17시 그늘이 30% 이상인 칸은 ${pct(shadeWN)} 다.`, 'S11', 'gen.mjs 1절 cells', '원문확인'); // C27
cl(`그늘나무(자란 뒤 수고 9 · 폭 7)를 규칙대로 놓으면 자리의 서남서 (${A.shadeTree.at}) 에 서고, 대서 13~17시 자리(앉은 눈 1.1)의 그늘은 나무만으로 심을 때 ${pct(MA.setNoP)}, 자란 뒤 ${pct(MA.grownNoP)}, 파고라를 더하면 심을 때 ${pct(MA.set)} 다.`, 'S11', 'model.mjs placeShadeTree, results.json M.A', '원문확인'); // C28
cl(`A 안의 앉은 자리에서 앞 60° 안에 보이는 것은 ${MA.viewGrown.see.join(' · ')} 이다. 찻길의 차는 심을 때 생울타리(0.8)를 넘어 보이고, 자란 뒤(1.5)에는 가려지되 앞뜰 틈으로 한 자리가 남는다. 같은 자리에서 일어서면(눈 1.6) 차가 생울타리 위로 보인다.`, 'S11', 'model.mjs seeTargets, results.json', '원문확인'); // C29
cl(`다른 안 셋의 자란 뒤 대서 13~17시 자리 그늘은 B ${pct(M.B.grown)}(심을 때 ${pct(M.B.set)}), C ${pct(M.C.grown)}(심을 때 ${pct(M.C.set)}), D ${pct(M.D.grown)} 이고, B·D 의 자리에서는 찻길의 차가 보인다.`, 'S11', 'results.json M', '원문확인'); // C30
cl(`C 안의 줄기 둘레 벤치 여덟 자리 가운데 자란 뒤 여름 오후 그늘이 가장 짧은 자리는 ${pct(Math.min(...S.C.ringStats.map((r) => r.grown)))}, 남쪽 세 자리는 동지 정오 무렵 볕이 ${pct(Math.max(...S.C.ringStats.filter((r) => r.deg >= 225 && r.deg <= 315).map((r) => r.winter)))} 이하다.`, 'S11', 'results.json C.ring', '원문확인'); // C31
cl(`포장(길 + 머무는 면) 넓이는 A ${M.A.paved}㎡, B ${M.B.paved}㎡, C ${M.C.paved}㎡, D ${M.D.paved}㎡ 이고, 모퉁이에서 자리까지 걷는 길이는 A ${M.A.route}, B ${M.B.route}, C ${M.C.route}, D ${M.D.route} m 다.`, 'S11', 'model.mjs pavedArea, polyLen', '원문확인'); // C32
cl('벤치는 좌면 높이 0.40~0.45, 깊이 0.40~0.45, 등받이 포함 높이 0.8 안팎, 한 사람 폭 0.6 으로 어림한다(조경설계기준 휴게시설 값으로 기억하나 원문을 열지 못했다).', 'S12', '기억', '추정'); // C33
cl('파고라는 높이 2.4~2.7, 기둥 간격 2.4~3.6 으로 어림하고, 덩굴이 덮으면 여름에는 그늘, 겨울에는 볕을 들인다고 본다.', 'S12', '어림', '추정'); // C34
cl('길 폭은 디딤돌 0.6(한 사람), 곁길 1.5(둘이 비껴 지남), 앞뜰 3.0 이상(모이고 지남)으로 어림한다.', 'S12', '어림(C14·C15 와 방향이 같다)', '추정'); // C35
cl('앉은 눈높이는 1.1, 선 눈높이는 1.6 으로 어림한다(#123 은 선 눈 1.5 를 썼다).', 'S12', '어림', '추정'); // C36
cl('앉은 사람이 고개를 돌리지 않고 편히 보는 폭을 앞 60°(반각 30°)로 어림한다.', 'S12', '어림', '추정'); // C37
cl('수관은 잎이 있을 때 빛을 거의 막는 타원체로, 낙엽수는 겨울에 볕을 막지 않는 것으로 단순화했다. 실제로는 여름에도 일부 새고 겨울 가지도 일부 막는다.', 'S12', '어림', '추정'); // C38
cl('사람은 문과 목적지 사이를 곧게 가려 하고, 길이 크게 돌아가면 잔디를 가로지르는 지름길 흔적이 생긴다.', 'S12', '기억(패턴 120 과 방향이 같다)', '추정'); // C39
cl('대지(22 × 18 m), 건물(12 × 9.5 m, 4층 14 m), 주변 건물 높이(남 9, 서 7, 동 12 m)는 그림을 위한 가정이다.', 'S12', '가정', '추정'); // C40
cl('그늘나무가 파고라 몫을 넘겨받기까지 걸리는 해는 수종과 흙에 따라 다르며 대략 8~12년으로 어림한다.', 'S12', '어림', '추정'); // C41
check('주장 41개', C.length === 41, C.length);

// ---- 5. 표 ----
const TS = (k, s) => `${TREE[k].set.H}/${TREE[k].set.W} → ${TREE[k].grown.H}/${TREE[k].grown.W}`;
const T1 = {
  caption: '표 1. 길·머무는 면·식재·기물의 종류와 치수(m). 식재는 "수고/수관폭, 심을 때 → 자란 뒤(약 20년)". 파고라·벤치·탁자는 기물로 적는다(ADR-0068 D-214)[C21]. 기물은 #122 처럼 몸체와 쓰는 자리로 적는다[C22].',
  head: ['무리', '종류', '치수', '하는 일', '근거'],
  rows: [
    ['길', '앞뜰(현관 앞 포장)', '폭 3.0 이상', '모이고, 지나고, 기다림', 'C35 추정'],
    ['길', '곁길(문 → 마당문)', '폭 1.5 (접근로 유효폭 1.2 이상, 교행 1.5 × 1.5)', '둘이 비껴 지남, 휠체어', 'C14·C15 2차, C35 추정'],
    ['길', '디딤돌 길', '폭 0.6', '한 사람, 잔디 보호', 'C35 추정'],
    ['길', '기울기', '진행 1/18 이하(1/12), 옆 1/25 이하', '휠체어·유모차', 'C16 2차'],
    ['머무는 면', '잠깐 서는 면(문 앞·길 꺾임)', '1.5 × 1.5 안팎', '만남, 기다림', 'C15 2차, 추정'],
    ['머무는 면', '앉는 면(카페 마당)', '기물 쓰는 자리의 합 + 지나는 폭', '앉기, 이야기', 'C5 원문, C22'],
    ['머무는 면', '나무 아래 둥근 면', '반지름 ≈ 자란 수관 반지름의 0.6', '그늘 아래 모임', 'C7 원문, 추정'],
    ['식재', '그늘나무(중교목, 낙엽)', `${TS('그늘')}, 하고 ${TREE.그늘.set.clr} → ${TREE.그늘.grown.clr}`, '여름 오후 그늘', 'C20 원문(#123 어림), C41 추정'],
    ['식재', '큰 그늘나무(대교목, 낙엽)', `${TS('큰그늘')}`, '나무 자리(C 안)', 'C20'],
    ['식재', '꽃나무(소교목)', `${TS('꽃')}`, '볼 것, 문 나무', '추정'],
    ['식재', '생울타리', `높이 ${HEDGE.set.H} → ${HEDGE.grown.H}(다듬음), 폭 ${HEDGE.set.W} → ${HEDGE.grown.W}`, '가림(앉은 눈 1.1 을 넘김)', 'C20, C36'],
    ['기물', '벤치', '1.8 × 0.5, 좌면 0.42, 등받이 0.8 안팎, 한 사람 0.6', '앉기(등을 기댐)', 'C33 추정'],
    ['기물', '앉음벽', '높이 0.3~0.9(0.45 안팎), 깊이 0.45~0.9', '앉기 + 경계', 'C3·C4 원문'],
    ['기물', '탁자 세트', '탁자 Ø0.7 · 높이 0.72, 쓰는 자리 Ø2.0', '먹기·이야기', 'C22, 추정'],
    ['기물', '파고라', `4.0 × 3.0, 높이 ${PERGOLA_H}, 기둥 간격 3~4`, '그늘(나무가 자라기 전), 바깥 방의 지붕', 'C18 원문, C34 추정'],
  ],
};
const T2 = {
  caption: '표 2. 길·면·나무·기물의 관계. "규칙"은 우리 말로 옮긴 것이고, "이 마당"은 A 안에서 계산한 값이다.',
  head: ['짝', '관계', '규칙', '이 마당(A)', '근거'],
  rows: [
    ['문 · 현관 → 길', '잇는다', '문과 현관을 가장 곧게 잇고, 사람이 오는 쪽(모퉁이·골목)에서 본 지름길 선에 길을 맞춘다', '앞뜰 · 곁길 · 이음길', 'C39 추정, C8'],
    ['길 · 면', '곁에 붙는다', '머무는 면은 길에 붙되 길이 면을 가로지르지 않는다. 길은 면의 가장자리를 지난다', '곁길이 카페 마당의 남쪽 가장자리', 'C11·C12 2차'],
    ['해 · 면', '자리를 고른다', '겨울 볕이 드는 곳(건물 남쪽·이웃 그림자 밖)에 둔다', `동지 정오 그늘 끝 y=${southShadow}, 면은 y ≥ 11.5`, 'C6 원문, C9·C10 2차, C26'],
    ['벽 · 면', '등진다', '면의 한 변, 벤치의 등을 담이나 벽에 붙인다(은신)', '북쪽 담 1.8 을 등진 벤치', 'C11, C19 2차'],
    ['면 · 볼 것', '바라본다', '앉은 눈 앞 60° 안에 볼 것(꽃나무, 오는 사람)을 두고 가릴 것은 시선 위에서 끊는다', MA.viewGrown.see.join(' · '), 'C2 원문, C12 2차, C29'],
    ['나무 · 면', '그늘을 준다', '그늘나무는 자리에서 여름 오후 해 쪽(서남서)으로 수관 중심 높이 ÷ tan(고도) 만큼 떨어져 선다', `나무 ${A.shadeTree.at}, 자란 뒤 그늘 ${pct(MA.grownNoP)}`, 'C7 원문, C25, C28'],
    ['나무 · 길', '안내한다', '문 안쪽에 문 나무, 현관 축에 대식. 줄기는 길 가장자리에서 띄우고 길 위 하고는 2.5 이상', '골목문 나무, 현관 대식', 'C20'],
    ['나무 · 가릴 것', '가린다', '가릴 것과 자리 사이 시선 위에 앉은 눈보다 높은 생울타리를 둔다', '앉으면 가리고 서면 보인다', 'C29, C36'],
    ['기물 · 나무', '넘겨준다', '나무가 어릴 때는 파고라가 그늘을 맡고, 자라면 나무가 맡는다', `심을 때 ${pct(MA.setNoP)} → 파고라로 ${pct(MA.set)}`, 'C28, C41'],
    ['기물 · 면', '채운다', '기물의 쓰는 자리를 면 안에 넣고 지나는 폭을 남긴다', '벤치 1, 탁자 둘', 'C22'],
  ],
};
const seeStr = (v) => (v.see.length ? v.see.join(' · ') : '없음');
const T3 = {
  caption: '표 3. 같은 마당의 네 안. 그늘은 대서 13~17시 앉은 눈(1.1) 높이의 그늘 시간 비율, 볕은 동지 11~13시(낙엽수·덩굴은 잎 없음). 시야는 앞 60°, 자란 뒤. C 는 둘레 벤치 여덟 자리 가운데 가장 나은 자리다.',
  head: ['안', '그늘 심을 때 → 자란 뒤', '겨울 볕', '보이는 볼 것', '보이는 가릴 것', '포장 ㎡', '모퉁이 → 자리 m'],
  rows: ['A', 'B', 'C', 'D'].map((k) => [S[k].short, `${pct(M[k].set)} → ${pct(M[k].grown)}`, pct(M[k].winter), seeStr(M[k].viewGrown), M[k].viewGrown.bad.length ? M[k].viewGrown.bad.join(' · ') : '없음', `${M[k].paved}`, `${M[k].route}`]),
};
const T4 = {
  caption: '표 4. 마당 짜기 액션 문장(ADR-0039 꼴[C23]). 숫자는 모듈 값의 예다. req 는 그 문장이 맞추는 요구다.',
  head: ['#', '단계', '문장'],
  rows: [
    ['1', '① 길', '대지 문 G 와 현관 E 가 있을 때, G 에서 E 까지 폭 1.5 이상의 길 P 를 놓는다(req: 닿음). 그러면 P 의 길이는 G–E 직선의 1.3 배 이하이고 기울기는 1/18 이하다.'],
    ['2', '① 길', '사람이 오는 점 O 에서 E 로 가는 지름길 선 D 가 심는 면을 2.0 넘게 가로지를 때, D 를 따라 길을 더 내거나 D 위에 생울타리를 심어 돌린다.'],
    ['3', '② 면', '마당 Y 일 때, Y 에서 동지 11~13시 볕이 0.75 이상이고 길 P 에 붙은 곳에 머무는 면 S 를 놓는다(req: 겨울 볕). 그러면 P 는 S 를 가로지르지 않는다.'],
    ['4', '③ 등짐', '머무는 면 S 와 담 W(높이 1.5 이상)가 만날 때, S 의 벤치 B 를 W 에 등지게 붙인다(req: 은신). 그러면 B 에 앉은 눈의 앞 60° 에 S 와 마당이 든다.'],
    ['5', '④ 그늘', '자리 s 일 때, s 에서 대서 15시 해 쪽으로 (수관 중심 높이 − 1.1) ÷ tan(고도) 떨어진 곳에 그늘나무 T 를 심는다(req: 여름 오후 그늘). 그러면 자란 뒤 대서 13~17시 s 의 그늘은 0.8 이상이다.'],
    ['6', '④ 볼 것', '자리 s 의 시야 V 일 때, V 안 s 에서 8~15 m 에 꽃나무 F 를 심는다(req: 볼 것). 그러면 F 의 수관이 s 에서 보인다.'],
    ['7', '④ 가림', '자리 s 의 시야 V 에 가릴 것 X 가 있을 때, s 와 X 사이 시선 위에 생울타리 H 를 심고 1.5 로 다듬는다(req: 가림). 그러면 앉은 눈 1.1 에서 X 가 가려진다.'],
    ['8', '④ 문', '곁길 P 가 문 G 를 지날 때, G 안쪽 P 옆에 꽃나무 한 그루를 줄기가 P 가장자리에서 0.75 이상 떨어지게 심는다(req: 문 표시).'],
    ['9', '⑤ 기물', '그늘나무 T 가 심을 때 s 의 그늘을 0.5 미만으로 줄 때, s 위에 파고라 Q(높이 2.6)를 놓는다(req: 여름 오후 그늘). 그러면 심을 때에도 s 의 그늘은 0.8 이상이다.'],
  ],
};

// ---- 6. 캡션 ----
F1.caption = `종류와 치수를 같은 축척 단면으로 본다. (a) 길 폭: 디딤돌 0.6(한 사람), 곁길 1.5(둘이 비껴 지남, 접근로 유효폭 1.2 이상[C14]), 앞뜰 3.0 이상 (b) 앉는 기물: 벤치 좌면 0.42 · 깊이 0.45(어림[C33]), 앉음벽은 화이트가 본 앉는 높이 0.3~0.9(옅은 띠)[C3] 안의 0.45, 탁자 0.72 (c) 파고라 높이 ${PERGOLA_H}(어림[C34])와 그늘나무 한 그루의 심을 때(파란 윤곽, 수고 ${TREE.그늘.set.H}) · 자란 뒤(수고 ${TREE.그늘.grown.H}, 하고 ${TREE.그늘.grown.clr})[C20]. 어린 나무는 파고라보다 낮다.`;
F2.caption = `같은 마당(가정한 근생 대지 22 × 18 m, 남쪽 찻길 · 서쪽 골목[C40])을 짜는 첫 두 단계. (a) ① 길: 사람이 오는 곳 셋(모퉁이, 골목, 동쪽 보도, 파란 화살표)에서 현관까지의 지름길 선(일점쇄선)을 긋고, 그 선을 받는 길 셋을 놓는다 — 현관 앞 앞뜰, 골목문에서 마당문까지 곁길(폭 1.5), 둘을 잇는 이음길[C39]. (b) ② 해: 옅은 회색이 동지 정오 그림자다. 길 건너 9 m 건물 그림자가 대지 y = ${southShadow} 까지 든다[C26]. 파란 칸은 나무 없이 겨울(동지 11~13시) 볕이 75% 이상이면서 여름 오후(대서 13~17시) 그늘이 30% 미만인 칸이다 — 겨울에 앉기 좋지만 여름에는 그늘을 만들어 줘야 하는 자리다[C27]. 옅은 선은 대서 15시 건물 그림자로, 서쪽 마당에 들지 않는다.`;
F3.caption = `셋째와 넷째 단계. (a) ③ 곁길 북쪽, 북쪽 담(굵은 파란 선)을 등진 카페 마당(파란 면)에 자리를 둔다. 부채꼴은 앉은 눈의 앞 60° 다[C37]. 볼 것은 남쪽 잔디의 꽃나무 자리와 골목문으로 들어오는 사람, 가릴 것은 찻길이다[C2, C12, C19]. (b) ④ 나무: 작은 원은 심을 때, 옅은 큰 원은 자란 뒤 수관이고, 회색은 자란 나무의 대서 15시 그림자다. 그늘나무는 규칙(표 4 의 5)대로 자리의 서남서 (${A.shadeTree.at}) 에 선다[C28]. 꽃나무는 볼 것, 문 나무는 골목문 표시, 대식 둘은 현관 축, 생울타리는 찻길과 앞뜰 쪽 가림이다.`;
F4.caption = `다섯째 단계 ⑤ 기물과 확인. 같은 마당의 심을 때(a)와 자란 뒤(b), 대서 15시(해 고도 ${r1(sunAt[15].alt)}°, 서남서)의 그림자(회색)를 그렸다[C25]. 파란 점이 북쪽 담을 등진 벤치의 자리, 부채꼴이 앉은 눈의 시야다. (a) 어린 그늘나무의 그림자는 자리에 닿지 않아 파고라(격자)가 그늘을 맡는다: 대서 13~17시 그늘은 나무만으로 ${pct(MA.setNoP)}, 파고라를 더해 ${pct(MA.set)} (b) 자란 그늘나무의 그림자가 파고라를 덮어, 나무만으로 ${pct(MA.grownNoP)} 다[C28]. 그늘에 앉아 부채꼴 안을 따라가면 잔디와 꽃나무, 골목문이 보이고, 찻길은 생울타리 뒤에 있다. 부채꼴 오른쪽 끝의 앞뜰 틈으로는 찻길이 한 폭 남는다[C29].`;
F5.caption = `자리에서 남쪽을 보는 단면(x = 5 에서 자름, 왼쪽 남 · 오른쪽 북, 자란 뒤). 벤치에 앉은 눈(1.1)에서 꽃나무(파란 화살표)는 보인다. 찻길의 차(지붕 1.5)로 가는 시선은 생울타리(1.5)를 ${secSit} 높이로 지나 막힌다(옅은 선이 막힌 나머지). 옅은 생울타리 윤곽은 심을 때(0.8)로, 그때는 차가 보인다. 곁길에 선 사람의 눈(1.6)에서는 시선이 생울타리 위(${r2(zAtHedge(EYE.stand, 9.75))})로 지나 차가 보인다 — 앉으면 가리고 서면 보인다[C29, C36]. 파고라(높이 ${PERGOLA_H})와 그늘나무는 자리의 서쪽에 있어 단면 너머로 그렸다.`;
F6.caption = `같은 마당의 다른 안 셋, 자란 뒤 대서 15시. (a) B 앞뜰: 건물 남쪽 면을 등진 자리. 겨울 볕은 좋고(패턴 105[C9]) 그늘나무도 규칙대로 섰지만(그늘 ${pct(M.B.grown)}, 심을 때 ${pct(M.B.set)}), 앞 60° 에 볼 것이 없고 찻길과 주차가 그대로 보인다 (b) C 나무 아래: 잔디 가운데 큰 그늘나무 하나와 둥근 면(패턴 171[C8]). 줄기 둘레 벤치 여덟 자리 가운데 그늘이 가장 긴 동쪽 자리(파란 점, 그늘 ${pct(M.C.grown)})는 건물 쪽을 보고, 남쪽 자리들은 겨울에 길 건너 그림자에 든다[C31] (c) D 축 길: 찻길에서 곧게 들어와 파고라로 끝나는 축과 열식. 그늘은 파고라뿐(${pct(M.D.grown)})이고, 축 끝 자리에서 문 너머 찻길이 보인다[C30].`;
F7.caption = `자리의 하루(대서, 9~18시, 반 시간 칸). 파란 칸이 앉은 눈 높이가 그늘인 시간, 빈 칸이 볕이다. 가운데 일점쇄선이 13시. A 는 심을 때 나무만으로는 오후 대부분이 볕이고, 파고라를 더하거나 나무가 자라면 13시 뒤가 모두 그늘이 된다[C28]. D 는 나무가 자라도 바뀌지 않는다(그늘은 파고라뿐)[C30]. 해 위치는 표준식 어림이다[C24].`;

// ---- 7. 본문 ----
const sections = [
  { title: '1. 종류와 치수: 길, 머무는 면, 식재, 기물', body: [
    '마당을 짜는 재료는 네 무리다. **길**, 곧 사람이 지나는 포장된 띠와 **머무는 면**, 곧 사람이 멈추고 앉는 바닥이 사람의 몫이고, **식재**는 그 둘에 그늘과 가림과 표시를 주며, 벤치·앉음벽·탁자·파고라는 면 위에 놓이는 **기물**이다[C21]. 표 1 이 종류와 치수이고, [F1] 이 같은 축척의 단면이다. 나무는 #123 처럼 심을 때와 자란 뒤 두 벌로 적는다[C20, C21].',
    { table: T1 },
    { figure: 'F1' },
    '치수 가운데 원문으로 확인한 것은 사람 쪽 값이다. 화이트는 사람들이 높이 0.3~0.9 m 사이면 거의 어디든 앉고[C3], 양쪽에서 앉는 턱은 깊이 0.76~0.91 m 가 좋다고 관찰했다[C4]. 대지 안 접근로 유효폭 1.2 m, 교행 1.5 × 1.5 m, 기울기 1/18 은 서울시 매뉴얼로 읽었다(2차자료)[C14~C16]. 벤치 좌면 0.42 와 파고라 높이 2.6 은 기억에 기댄 어림이다[C33, C34].',
  ] },
  { title: '2. 길은 무엇이 정하나: 문, 현관, 지름길', body: [
    '길은 문과 현관이 정하고, 지름길 선이 그 모양을 고친다. 사람은 오는 곳에서 목적지까지 곧게 가려 하고, 길이 크게 돌면 잔디에 흔적을 낸다(추정[C39]). 그래서 첫 단계에서는 문(찻길 쪽 앞뜰 입구, 골목문)과 현관·마당문을 먼저 찍고, 사람이 오는 곳 셋(모퉁이, 골목, 동쪽 보도)에서 현관까지 선을 그은 뒤 그 선을 받는 길을 놓는다 [F2].',
    { figure: 'F2' },
    '이 마당에서 길은 셋이다. 현관 앞은 양쪽 보도에서 곧게 들어오도록 포장된 앞뜰로 열고, 골목문과 카페 마당문은 폭 1.5 의 곁길로 곧게 잇고, 둘 사이를 이음길로 잇는다. 골목에서 현관으로 가는 지름길 선은 곁길과 이음길의 모서리를 스치므로 잔디를 크게 가로지르지 않는다. 우리 말로 바꾸면, 길은 "문 → 목적지" 쌍마다 하나의 선 요구이고, 길 놓기는 그 선들을 가장 적은 포장으로 덮는 일이다. 패턴 랭귀지도 길과 목적지(120), 길의 모양(121)을 따로 두었다[C8].',
  ] },
  { title: '3. 머무는 면은 어디에 생기나: 해, 등질 것, 볼 것', body: [
    '머무는 면은 겨울 볕이 드는 곳에 먼저 자리를 잡고, 여름 그늘은 나중에 만든다. 화이트는 해를 받을수록 좋고 남향을 살리라고 했고[C6], 패턴 랭귀지는 건물을 바깥 공간의 북쪽에 두고[C9] 볕이 가장 좋은 곳을 찾으라고 한다[C10]. 이 마당에서 길 건너 9 m 건물은 동지 정오에 대지 y = ' + southShadow + ' 까지 그림자를 드리운다[C26]. 그래서 서쪽 마당의 곁길 남쪽은 겨울 볕 칸이 ' + pct(shWS) + ', 북쪽은 ' + pct(shWN) + ' 이다[C27]. [F2] (b) 의 파란 칸이 면의 후보다.',
    '겨울 볕 자리는 거의 그대로 여름 오후 볕 자리다. 대서의 오후 해는 서남서~서쪽에서 오고(15시 고도 ' + r1(sunAt[15].alt) + '°)[C25], 건물은 서쪽 마당의 동쪽에 있어 오후 그늘을 주지 않는다. 곁길 북쪽 칸 가운데 나무 없이 대서 13~17시 그늘이 30% 넘는 칸은 ' + pct(shadeWN) + ' 로 셋에 하나꼴이다[C27]. 더운 곳에서는 앉을 자리를 그늘에 두라는 패턴 241 의 조건[C12]은 여기서 나무와 기물이 채워야 한다.',
    '셋째 단계는 등질 것과 볼 것으로 자리를 좁힌다 [F3]. 애플턴의 조망-은신 이론은 보는 것과 숨는 것을 함께 좋아한다고 설명하고[C19], 패턴 163 은 둘레를 충분히 둘러 바깥을 방처럼 만들라고 한다[C11]. 우리 분류에서는 **등질 것**이 자리 뒤의 벽·담(은신), **볼 것**이 자리 앞 시야 안의 목표(조망)다. 이 마당은 북쪽 담(1.8)을 등진 자리가 남쪽 잔디와 골목문을 본다. 화이트는 사람을 가장 끄는 것이 다른 사람이라고 했으므로[C2] 골목문으로 들어오는 사람도 볼 것에 넣었다. 가릴 것은 찻길의 차다.',
    { figure: 'F3' },
  ] },
  { title: '4. 나무는 길과 면을 어떻게 돕나: 그늘, 볼 것, 가림, 문', body: [
    '나무는 네 가지로 돕는다: 자리에 그늘을, 시야에 볼 것을, 가릴 것 앞에 가림을, 길의 문에 표시를 준다 [F3]. 화이트는 나무를 앉는 자리와 훨씬 가깝게 관계 지으라고 했다[C7]. 그늘나무의 자리는 해에서 계산한다: 자리에서 대서 오후 해 쪽(서남서)으로 수관 중심 높이만큼 해 고도에 맞춰 물러선 곳이다. 규칙대로 찾으면 그늘나무는 자리의 서남서 (' + A.shadeTree.at + ') 에 서고, 자란 뒤 나무 하나로 대서 13~17시 그늘이 ' + pct(MA.grownNoP) + ' 다[C28]. 나무 바로 밑이 아니라 해 반대쪽으로 비켜 선 자리가 그늘이라는 점이 핵심이다.',
    '그러나 심을 때의 나무는 자리를 가리지 못한다. 수고 3.5 · 수관폭 1.5 의 어린 나무는 대서 13~17시 그늘을 ' + pct(MA.setNoP) + ' 만 주고[C28], 자란 크기에 이르기까지 여러 해가 걸린다(어림 8~12년[C41]). 크기를 두 벌로 적는 까닭(D-216)[C21]이 여기서 바로 드러난다: 같은 배치가 심을 때는 실패하고 자란 뒤에는 성공한다. 그 사이를 기물이 메운다(다음 절).',
    '가림은 높이로 판정한다. 생울타리는 심을 때 0.8, 다듬어 1.5 로 적었다[C20]. 앉은 눈 1.1 에서 찻길의 차 지붕(1.5)으로 가는 시선은 생울타리 자리에서 ' + secSit + ' 높이를 지나므로 자란 생울타리에 막힌다. 선 눈 1.6 에서는 ' + secStand + ' 로 넘는다[C29, C36]. 우리 말로 바꾸면, 가림은 "누구의 눈높이에서"를 함께 적어야 하는 관계이고, 카페 마당에는 앉은 눈이 맞는 기준이다.',
  ] },
  { title: '5. 기물을 놓고, 그늘에 앉아 본다', body: [
    '다섯째 단계는 기물이다. 벤치는 북쪽 담을 등지고, 그 위에 파고라(4.0 × 3.0, 높이 ' + PERGOLA_H + ')를 얹고, 곁길 쪽에 탁자 둘을 둔다 [F4]. 파고라는 그늘나무가 자라기 전의 그늘을 맡는다: 심을 때 그늘이 ' + pct(MA.setNoP) + ' 에서 ' + pct(MA.set) + ' 로 오른다[C28]. 근린공원 퍼걸러 이용자의 약 32% 가 그늘 때문에 왔다는 조사[C18]는 이 기물의 첫 구실이 그늘임을 보여 준다. 덩굴 파고라는 겨울에 잎이 지므로 동지 11~13시 자리 볕은 ' + pct(MA.winter) + ' 로 남는다(단순화[C38]).',
    { figure: 'F4' },
    '**확인: 그늘에 앉아 무엇이 보이나.** [F4] 에서 파란 점(벤치)을 짚고 부채꼴 안을 따라가면, 회색 그늘 안에 앉아 잔디와 꽃나무, 골목문으로 들어오는 사람을 본다. 찻길은 자란 생울타리 뒤에 숨는다. 다만 부채꼴 오른쪽 끝, 앞뜰이 찻길로 열린 틈으로 찻길이 한 폭 남는다[C29]. 이것은 현관 앞을 열어 둔 ① 의 결정과 ③ 의 가림이 부딪치는 자리이고, 기둥 하나나 키 큰 화분으로 막을지, 앞뜰의 활동을 볼 것으로 남길지는 설계자가 고를 일이다. [F5] 는 같은 확인을 높이로, [F7] 은 시간으로 본다.',
    { figure: 'F5' },
    { figure: 'F7' },
  ] },
  { title: '6. 다른 안 셋', body: [
    '같은 마당을 세 가지로 다르게 짰다 [F6]. 안마다 그늘나무는 같은 규칙으로 놓고(A·B), 확인도 같은 계산으로 했다. 표 3 이 그 결과다.',
    { figure: 'F6' },
    { table: T3 },
    'B 앞뜰은 건물 남쪽 면을 등져 겨울 볕과 은신은 A 만큼 좋지만, 앞이 찻길과 주차라서 볼 것이 없고 가릴 것이 그대로 보인다[C30]. C 나무 아래는 줄기 둘레 여덟 자리의 평균 그늘이 심을 때 ' + pct(ringAvg('set')) + ', 자란 뒤 ' + pct(ringAvg('grown')) + ' 로 자라면 좋지만, 그늘이 해 반대쪽(동쪽)으로 비켜 가므로 자리마다 다르고, 남쪽 자리는 겨울에 길 건너 그림자에 든다[C31]. 가장 그늘진 동쪽 자리는 건물 쪽을 보게 되어 현관의 사람과 함께 주차와 찻길이 보인다[C30]. D 축 길은 찻길에서 파고라까지 곧은 축이 또렷하지만, 그늘은 파고라뿐이고 축 끝 자리에서 문 너머 찻길이 보인다[C30]. 정형의 축은 시선을 문까지 열어 두는 형식이라 가림과 부딪친다(우리 해석).',
    '네 안을 견주면 차례의 뜻이 보인다. 길(①)과 해(②)는 네 안이 같고, 갈리는 것은 ③ 에서 등질 것과 볼 것을 어떻게 잡았느냐다. 그늘(④⑤)은 그 자리에 맞춰 계산으로 따라 나온다. 그래서 우리 분류에서 머무는 면의 자리는 해 · 등질 것 · 볼 것 세 조건의 곱이고, 나무와 기물은 그 자리를 만족시키는 수단이다.',
  ] },
  { title: '7. 관계와 액션 문장', body: [
    '길·면·나무·기물의 관계를 열 줄로 적었다(표 2). 관계마다 규칙 하나와 이 마당에서 잰 값이 붙는다. 자리의 그늘·볕·시야는 모두 결과구로 검사할 수 있는 양이다[C23].',
    { table: T2 },
    '다섯 단계를 아홉 문장에 적었다(표 4). 문장 5 와 9 가 심을 때와 자란 뒤를 잇는다: 그늘나무 문장의 결과구는 자란 뒤로 검사하고, 심을 때 그 결과구가 거짓이면 파고라 문장이 걸린다. 이것은 ADR-0039 의 "결과구는 편집마다 다시 검사한다"를 시간(자람)으로 넓힌 쓰임이다(우리 해석)[C23].',
    { table: T4 },
    { note: '용어집 후보: 머무는 면(사람이 멈추고 앉는 바닥), 등질 것(자리 뒤의 벽·담·생울타리), 볼 것 / 가릴 것(앉은 눈 시야 안의 목표와 끊을 것), 지름길 선(오는 곳 → 목적지의 곧은 선), 그늘나무 자리(자리에서 여름 오후 해 쪽으로 물러선 나무 자리), 문 나무.' },
  ] },
];

const tally = { 원문확인: C.filter((c) => c.grade === '원문확인').length, '2차자료': C.filter((c) => c.grade === '2차자료').length, 추정: C.filter((c) => c.grade === '추정').length };
const data = {
  id: 'R-2027-01-01-yard-sequence',
  title: '조경 ②: 길, 머무는 면, 나무의 차례로 마당 짜기',
  date: '2027-01-01',
  dept: 'research',
  issue: 146,
  summary: [
    `가정한 근생 마당(22 × 18 m) 하나를 ① 길 ② 해 ③ 등질 것·볼 것 ④ 나무 ⑤ 기물 순서로 짰다. 그늘은 해 위치에서 광선으로, 시야는 앉은 눈 앞 60° 로 계산했다.`,
    `그늘나무는 자리의 서남서에 선다: 자란 뒤 대서 13~17시 그늘 ${pct(MA.grownNoP)}, 심을 때는 ${pct(MA.setNoP)} 라 파고라가 메운다(${pct(MA.set)}). 겨울 볕 ${pct(MA.winter)}.`,
    `그늘에 앉아 보면 잔디·꽃나무·골목문이 보이고 찻길은 생울타리(1.5)에 가린다. 서면(눈 1.6) 보인다. 앞뜰 틈으로 찻길 한 폭이 남는다.`,
    `다른 안 셋(앞뜰, 나무 아래, 축 길)은 그늘·볼 것·가림 가운데 하나씩을 잃는다. 관계 표 10줄, 액션 문장 9, 도판 7.`,
    `주장 ${C.length}: 원문확인 ${tally.원문확인} / 2차자료 ${tally['2차자료']} / 추정 ${tally.추정}. 결정 요청: 머무는 면의 자리를 해·등질 것·볼 것 세 조건으로 적고, 자리 검사(그늘·시야)를 심을 때·자란 뒤 두 번 한다.`,
  ],
  abstract: `책임자는 조경이 심는 방식만이 아니라 동선과 사람이 머무는 면의 문제라고 했다. 이 보고서는 가정한 근생 대지(22 × 18 m, 남쪽 찻길 · 서쪽 골목)의 마당 하나를 다섯 단계로 짠다: 문과 현관과 지름길로 길을 정하고, 해와 그늘로 머무는 면의 후보를 찾고, 등질 것과 볼 것으로 자리를 좁히고, 나무로 그늘·볼 것·가림·문 표시를 주고, 파고라와 벤치를 놓는다. 그늘은 서울의 대서·동지 해 위치에서 광선으로, 시야는 앉은 눈 앞 60° 와 높이 비교로 계산해 "그늘에 앉아 무엇이 보이나"를 도판에서 짚을 수 있게 했다. 사람 쪽 근거는 화이트의 광장 관찰 원문, 패턴 랭귀지, 접근로 기준(2차자료), 퍼걸러 이용 후 평가 초록에서 읽었다. 결론은 셋이다. 첫째, 길은 문과 현관의 쌍마다 곧은 선 요구이고 지름길 선이 그 모양을 고친다. 둘째, 머무는 면은 겨울 볕 · 등질 것 · 볼 것 세 조건이 겹치는 곳에 생기고, 여름 그늘은 그 뒤에 계산으로 만든다. 셋째, 나무는 자리에서 해 쪽으로 비켜 서서 그늘을 주지만 심을 때는 ${pct(MA.setNoP)} 밖에 못 주므로, 크기 두 벌 가운데 심을 때를 파고라 같은 기물이 메운다.`,
  questions: [
    '길은 무엇이 정하나: 현관, 문, 지름길.',
    '머무는 면은 어떤 자리에 생기나: 그늘, 등질 것, 볼 것.',
    '나무는 길과 면을 어떻게 돕나.',
  ],
  sections,
  method: '마당은 가정한 대지 하나다(#158 근생 구간보다 조금 큰 396㎡, 주변 건물 높이도 가정). 해 위치는 #126 과 같은 표준식으로 대서(적위 +20.4°)·동지의 태양시를 냈고, 자리(앉은 눈 1.1 m)에서 해 쪽으로 쏜 광선이 건물·담·주변 건물·생울타리(상자), 수관(타원체), 파고라(판)에 맞는지로 그늘을 판정했다(0.25 시간 간격). 시야는 평면 부채꼴(앞 60°) 안의 목표가 건물 평면에 막히는지, 담·생울타리 높이에 막히는지(시선 높이 비교)로 판정했다. 그늘나무 자리는 후보 칸(0.2 m)을 훑어 자란 뒤 그늘이 가장 긴 곳을 골랐다. 사람 쪽 근거는 화이트(1980) 원문 PDF, 패턴 랭귀지 요약(공식 누리집)과 패턴 옮김(urbigenous.net), 서울시 유니버설디자인 매뉴얼(2016), 퍼걸러 이용 후 평가 논문 초록을 읽었다. 도판과 계산은 gen.mjs·model.mjs·geo.mjs 가 만들고 검사 결과를 results.json 에 쓴다.',
  sources: SRC,
  claims: C,
  figures: [F1, F2, F3, F4, F5, F6, F7],
  conclusion: [
    '길은 문과 현관의 쌍마다 곧은 선 요구이고, 사람이 오는 곳의 지름길 선이 그 모양을 고친다[C39]. 그래서 우리에게 길 놓기는 "문–목적지 쌍 목록 → 선 → 폭"의 액션이고, 길이 비율과 기울기(1/18)[C16]를 결과구로 검사한다(표 4 의 1, 2).',
    `머무는 면은 겨울 볕 · 등질 것 · 볼 것 세 조건이 겹치는 곳에 생긴다[C9~C12, C19, C27]. 네 안이 갈린 곳도 이 셋이었다(표 3). 그래서 우리에게 머무는 면은 자리 하나(앉은 눈과 방향)를 가진 면이고, 그 자리의 그늘·볕·시야가 검사 값이다. 결정 요청 (가).`,
    `나무는 자리에서 해 쪽으로 비켜 서서 그늘을 주지만, 심을 때는 ${pct(MA.setNoP)} 밖에 못 준다[C28]. 그래서 우리에게 크기 두 벌(D-216)은 검사를 두 번 하라는 뜻이고, 심을 때 실패하는 그늘은 기물(파고라)이 메운다는 문장이 짝으로 필요하다(표 4 의 5, 9).`,
    '남은 일: 조경설계기준의 휴게시설·원로 치수 원문 확인, 바람과 나뭇잎 투과율을 넣은 그늘 계산, 실제 근생 마당 사례(도면)로 네 안의 순위를 시험하는 것.',
  ],
  limitations: [
    '대지·건물·주변 높이는 가정이다. 실제 근생 마당 도면으로 시험하지 않았다.',
    '조경설계기준(KDS)의 휴게시설·원로 치수 원문을 찾지 못했다. 벤치·파고라·길 폭 어림은 추정이다(C33~C35).',
    '패턴 랭귀지 본문은 공식 누리집 요약과 제3자 옮김(urbigenous.net)으로 읽었다. 책 원문 쪽수는 확인하지 않았다.',
    '그늘은 수관을 빛을 다 막는 타원체로, 낙엽수·덩굴은 겨울에 잎이 없는 것으로 단순화했다. 바람, 복사열, 지면 반사는 다루지 않았다.',
    '시야의 앞 60° 는 어림이다. 목표는 점 몇 개로 줄였다(찻길은 2 m 간격 점).',
  ],
  next: [
    '머무는 면 정의서 칸 초안(자리 · 방향 · 등질 것 · 검사 셋) — 결정 요청 (가) 뒤.',
    '실제 근생·카페 마당 다섯 곳 뜯기: 네 안 가운데 어느 꼴인지, 그늘나무 자리가 규칙과 맞는지.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
const results = {
  sun: { 대서: sunAt, 동지정오: noonW }, southShadow,
  cells: { winterGoodNorth: r2(shWN), winterGoodSouth: r2(shWS), summerShadeNorth: r2(shadeWN) },
  shadeTree: { A: A.shadeTree, B: S.B.shadeTree },
  metrics: Object.fromEntries(Object.entries(M).map(([k, m]) => [k, { ...m, set: r2(m.set), grown: r2(m.grown), setNoP: r2(m.setNoP), grownNoP: r2(m.grownNoP), winter: r2(m.winter), seat: S[k].seat }])),
  C: { ring: S.C.ringStats.map((r) => ({ ...r, set: r2(r.set), grown: r2(r.grown), winter: r2(r.winter) })) },
  section: { sitAtHedge: secSit, standAtHedge: secStand },
  views: { A_grown_detail: seeTargets(A, A.seat.p, A.seat.dir, 'grown', EYE.sit).map((t) => ({ id: t.id, p: t.p, seen: t.seen, why: t.why })) },
  tally, checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const bad = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`, tally);
for (const c of bad) console.log('실패:', c.name, JSON.stringify(c.got));
if (bad.length) process.exitCode = 1;
