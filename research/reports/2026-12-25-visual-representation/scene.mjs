// #130 무지개떡 시험 건물(#117 기록 17줄 + 편집 2줄)을 상자로 펼친다. 기하는 #117 model.mjs 와 같은 시험값이다.
// 기둥 0.6 m, 벽 0.2 m, 판 0.25 m, 전이 판 1.2 m, 외피 0.2 m. 상자끼리 파고들지 않게 층마다 끊어 쌓는다.
import { LOG, EDIT, replay, fnAt } from '../2026-12-24-mixed-program-mass/mix.mjs';
import { box } from './render.mjs';

export const ST = replay(LOG);
export const END = replay([...LOG, ...EDIT]);
export const [, , W, D] = ST.rect;
export const SL = 0.25, TT = 1.2, SK = 0.2;
export const FL = ST.floors; // { n, z, h }
export const TOP = FL.at(-1).z + FL.at(-1).h;
const by = (k, id) => LOG.find((l) => l.인자[k] === id).인자;
const C1 = by('코어', 'C1'), C2 = by('코어', 'C2'), S1 = by('설비', 'S1'), G1 = by('질서', 'G1'), G2 = by('질서', 'G2'), T1 = by('판', 'T1');
export const TRANSFER_UNDER = T1.층[1] + 1; // 4층 바닥을 전이 판이 대신한다

// 용도 → role. 아래층 용도일수록 빌더의 칠 순서가 앞이라, 위에서 내려다볼 때 화가 순서와 어긋나지 않는다(검사로 확인)
export const USE_ROLE = { 상업: 'mass', 업무: 'space', 주거: 'zone' };
export const useOf = (f, st = ST) => fnAt(st, f).use;
const spans = (a, f) => f >= a.층[0] && f <= a.층[1];
const inset = (v, max, h) => Math.min(Math.max(v, h), max - h);

// 겉: 층마다 상자 하나(외피 두께 포함). role 은 용도 또는 한 가지
export function floorBoxes({ st = ST, role = null, gap = 0 } = {}) {
  let lift = 0, prev = null;
  return FL.map((fl) => {
    const use = useOf(fl.n, st);
    if (prev && use !== prev) lift += gap;
    prev = use;
    return box([-SK, -SK, fl.z + lift], [W + SK, D + SK, fl.z + fl.h + lift], role || USE_ROLE[use], { floor: fl.n, use });
  });
}

// 속: 판, 기둥, 벽, 코어, 샤프트, 외피(면마다 켜고 끈다)
export function interior({ skins = ['S', 'N', 'W', 'E'], roof = true } = {}) {
  const out = [];
  const zTop = (f) => (f === FL.length ? TOP - SL : f + 1 === TRANSFER_UNDER ? FL[f].z - TT : FL[f].z - SL); // 그 층 방의 위끝
  for (const fl of FL) {
    const f = fl.n, z0 = fl.z, z1 = zTop(f);
    const slab = f === TRANSFER_UNDER ? [z0 - TT, z0] : [z0 - SL, z0];
    out.push(box([0, 0, slab[0]], [W, D, slab[1]], 'mass', { part: f === TRANSFER_UNDER ? 'T1' : 'slab', floor: f }));
    if (spans(G1, f)) for (let x = 0; x <= W; x += G1.간격[0]) for (let y = 0; y <= D; y += G1.간격[1]) {
      const inCore = [C1, C2].some((c) => spans(c, f) && x >= c.윤곽[0] && x <= c.윤곽[2] && y >= c.윤곽[1] && y <= c.윤곽[3]);
      if (inCore) continue;
      const X = inset(x, W, 0.35), Y = inset(y, D, 0.35);
      out.push(box([X - 0.3, Y - 0.3, z0], [X + 0.3, Y + 0.3, z1], 'mass', { part: 'column', floor: f }));
    }
    if (spans(G2, f)) for (let x = 0; x <= W; x += G2.간격[0]) {
      const X = inset(x, W, 0.1);
      const segs = x <= C1.윤곽[2] ? [[0, C1.윤곽[1]], [C1.윤곽[3], D]] : x === W ? [[0, D]] : [[0, 6.2], [8, D]];
      for (const [a, b] of segs) {
        // 샤프트 S1(x 4~5.5, y 8~10)과 파고들지 않게 x=4 벽은 샤프트 앞뒤로 끊는다
        const cutS = X + 0.1 > S1.윤곽[0] && X - 0.1 < S1.윤곽[2];
        const parts = cutS ? [[a, Math.min(b, S1.윤곽[1])], [Math.max(a, S1.윤곽[3]), b]].filter(([p, q]) => q - p > 0.01) : [[a, b]];
        for (const [p, q] of parts) out.push(box([X - 0.1, p, z0], [X + 0.1, q, z1], 'mass', { part: 'wall', floor: f }));
      }
    }
    for (const c of [C1, C2, S1]) if (spans(c, f)) {
      const [a, b, cc, d] = c.윤곽;
      out.push(box([a, b, z0], [cc, d, z1], 'mass', { part: c === S1 ? 'shaft' : c === C1 ? 'C1' : 'C2', floor: f }));
    }
  }
  if (roof) out.push(box([0, 0, TOP - SL], [W, D, TOP], 'mass', { part: 'roof' }));
  const H = [-SL, TOP];
  const sk = { S: [[-SK, -SK], [W + SK, 0]], N: [[-SK, D], [W + SK, D + SK]], W: [[-SK, 0], [0, D]], E: [[W, 0], [W + SK, D]] };
  for (const s of skins) out.push(box([sk[s][0][0], sk[s][0][1], H[0]], [sk[s][1][0], sk[s][1][1], H[1]], 'mass', { part: `skin${s}` }));
  return out;
}

// 평면으로 자른다: axis 0/1/2, at, keep '+'(큰 쪽을 남김) 또는 '-'. 잘린 면과 절단면 위에 놓인 면은 cut 으로 칠한다
export function cutScene(boxes, axis, at, keep) {
  const face = (keep === '+' ? '-' : '+') + 'xyz'[axis];
  const out = [];
  for (const b of boxes) {
    const lo = b.min[axis], hi = b.max[axis];
    if (keep === '+' ? hi <= at + 1e-9 : lo >= at - 1e-9) continue;
    const nb = { ...b, min: [...b.min], max: [...b.max], cut: [...(b.cut || [])] };
    if (keep === '+' && lo <= at + 1e-9) { nb.min[axis] = at; nb.cut.push(face); }
    if (keep === '-' && hi >= at - 1e-9) { nb.max[axis] = at; nb.cut.push(face); }
    out.push(nb);
  }
  return out;
}
