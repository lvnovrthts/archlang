// #202 같은 작은 집 하나(현관, 거실·식당, 부엌, 침실 둘, 욕실, 남쪽 마당)를 일곱 갈래로 푼다.
// 치수는 모두 예시(추정)이고, 가구와 문은 plan.mjs 의 check 를 통과하도록 놓았다.
import { model, T_IN, links, approach, roomAt } from './plan.mjs';

// 같은 집의 바람(요구 그래프). 옆에·떨어져·보이게·거쳐서 넷을 쓴다(ADR-0036, ADR-0057)
export const WISHES = [
  ['옆에', '현관', '거실'], ['옆에', '거실', '부엌'], ['옆에', '침실1', '욕실'],
  ['떨어져', '침실1', '거실'], ['떨어져', '침실2', '거실'],
  ['보이게', '거실', '마당'],
  ['거쳐서', 'out', '침실1', '현관'],
];
const wishEdges = (api) => {
  for (const [k, a, b, via] of WISHES) {
    if (k === '거쳐서') continue;
    api.edge(a, b, k);
  }
};

// ---- 가. 방: 섬기는 방과 섬김을 받는 방 ----
function room() {
  const M = model('V1', '방', 12.6, 8.4);
  M.room('거실', [0, 0, 6, 6], { s: 1 }).room('침실1', [8.4, 0, 12.6, 4.2], { s: 1 }).room('침실2', [8.4, 4.2, 12.6, 8.4], { s: 1 })
    .room('부엌', [0, 6, 6, 8.4]).room('욕실', [6, 0, 8.4, 2.6]).room('복도', [6, 2.6, 8.4, 6]).room('현관', [6, 6, 8.4, 8.4])
    .room('마당', [0, -3, 12.6, 0], { s: 1, out: true });
  M.mark({ kind: 'polygon', points: [[6, 0], [8.4, 0], [8.4, 8.4], [6, 8.4]], role: 'mass', label: '띠' }, { s: 1, only: 1 })
    .mark({ kind: 'polygon', points: [[0, 6], [6, 6], [6, 8.4], [0, 8.4]], role: 'mass' }, { s: 1, only: 1 });
  M.rect(0, 0, 12.6, 8.4).wall(6, 0, 6, 8.4).wall(8.4, 0, 8.4, 8.4).wall(0, 6, 6, 6).wall(6, 2.6, 8.4, 2.6).wall(6, 6, 8.4, 6).wall(8.4, 4.2, 12.6, 4.2);
  M.door(7.2, 8.4, { w: 0.9, hinge: 1, swing: -1 }).gap(7.2, 6, 1.2).door(6, 4.3, { hinge: 1, swing: -1 }).door(7.2, 2.6, { hinge: -1, swing: -1 })
    .door(8.4, 3.35, { hinge: -1, swing: 1 }).door(8.4, 5.0, { hinge: 1, swing: 1 }).door(5.2, 6, { hinge: 1, swing: 1 });
  M.win(3, 0, 3).win(0, 3, 1.6).win(2.2, 8.4, 1.6).win(12.0, 0, 0.8).win(12.6, 2.6, 1.0).win(9.3, 8.4, 1.0).win(12.6, 6.6, 1.0);
  M.f('hearth', 0.15, 2.2, 0.6, 1.6, 'E').f('sofa', 1.9, 2.0, 0.9, 2.0, 'W').f('armchair', 1.0, 0.6, 0.8, 0.8, 'N')
    .f('table', 4.6, 0.8, 0.9, 1.6, null).f('chair', 4.05, 1.0, 0.45, 0.45, 'W').f('chair', 4.05, 1.75, 0.45, 0.45, 'W')
    .f('counter', 0.5, 7.65, 3.4, 0.6, 'S')
    .f('shower', 7.4, 0.15, 0.9, 0.9, 'N').f('wc', 6.45, 0.15, 0.4, 0.7, 'N').f('basin', 6.1, 1.9, 0.45, 0.45, 'E')
    .f('bed', 10.0, 0.15, 1.5, 2.0, 'W', { head: 'S' }).f('wardrobe', 10.6, 3.5, 1.8, 0.6, 'S')
    .f('bed', 10.2, 7.2, 2.0, 1.0, 'S', { head: 'E' }).f('desk', 11.8, 4.6, 0.6, 1.2, 'W');
  wishEdges(M);
  return M.m;
}

// ---- 나. 칸: 같은 칸을 대칭으로 나누고 축에 문을 맞춘다 ----
function bay() {
  const M = model('V2', '칸', 10.8, 10.8);
  const b = 3.6;
  for (let i = 0; i <= 3; i++) {
    M.mark({ kind: 'polyline', points: [[i * b, -0.6], [i * b, 11.4]], role: 'grid' }, { s: 1, only: 1 });
    M.mark({ kind: 'polyline', points: [[-0.6, i * b], [11.4, i * b]], role: 'grid' }, { s: 1, only: 1 });
  }
  M.mark({ kind: 'polyline', points: [[5.4, -1.2], [5.4, 11.6]], role: 'axis' }, { s: 1 });
  M.room('침실1', [0, 0, 3.6, 3.6]).room('거실', [3.6, 0, 7.2, 3.6]).room('침실2', [7.2, 0, 10.8, 3.6])
    .room('욕실', [0, 3.6, 3.6, 7.2]).room('홀', [3.6, 3.6, 7.2, 7.2], { s: 1 }).room('식당', [7.2, 3.6, 10.8, 7.2], { key: '부엌' })
    .room('서재', [0, 7.2, 3.6, 10.8]).room('현관', [3.6, 7.2, 7.2, 10.8]).room('부엌', [7.2, 7.2, 10.8, 10.8], { key: '부엌2' })
    .room('마당', [0, -3, 10.8, 0], { s: 1, out: true });
  M.rect(0, 0, 10.8, 10.8);
  for (const v of [3.6, 7.2]) M.wall(v, 0, v, 10.8).wall(0, v, 10.8, v);
  M.door(5.4, 10.8, { w: 0.9, hinge: -1, swing: -1 }).gap(5.4, 7.2, 1.2).gap(5.4, 3.6, 1.2).gap(7.2, 5.4, 1.2)
    .door(3.6, 5.4, { hinge: -1, swing: -1 }).door(7.9, 7.2, { hinge: -1, swing: 1 })
    .door(3.6, 1.8, { hinge: 1, swing: -1 }).door(7.2, 1.8, { hinge: 1, swing: 1 }).door(3.6, 9.0, { hinge: -1, swing: -1 }).door(1.8, 3.6, { hinge: 1, swing: -1 });
  M.win(5.4, 0, 2.0).win(2.6, 0, 1.0).win(8.2, 0, 1.0).win(0, 5.4, 1.0).win(10.8, 5.4, 1.0).win(0, 9.0, 1.0).win(10.8, 9.0, 1.0).win(0, 1.8, 1.0).win(10.8, 1.8, 1.0);
  M.f('bed', 0.15, 0.15, 2.0, 1.5, 'N', { head: 'W' }).f('bed', 8.65, 0.15, 2.0, 1.5, 'N', { head: 'E' })
    .f('armchair', 3.9, 0.5, 0.8, 0.8, 'E').f('armchair', 6.1, 0.5, 0.8, 0.8, 'W')
    .f('bath', 0.15, 3.8, 0.75, 1.6, 'E').f('wc', 1.2, 6.4, 0.4, 0.7, 'S').f('basin', 2.0, 6.65, 0.45, 0.45, 'S')
    .f('table', 8.6, 5.6, 1.6, 0.9, null).f('chair', 8.8, 5.1, 0.45, 0.45, 'S').f('chair', 9.6, 5.1, 0.45, 0.45, 'S')
    .f('counter', 10.05, 7.6, 0.6, 2.8, 'W').f('desk', 0.8, 10.05, 1.2, 0.6, 'S').f('shelf', 0.15, 7.6, 0.35, 1.8, 'E');
  wishEdges(M);
  return M.m;
}

// ---- 다. 벽: 한 칸 안에 벽과 심을 놓아 자리를 가른다 ----
function wall() {
  const M = model('V3', '벽', 14.4, 7.2);
  M.room('욕실', [5.4, 2.4, 9.0, 4.8]).room('한 칸', [0, 0, 14.4, 7.2], { s: 1, hide: true, key: 'all' })
    .room('마당', [0, -3, 14.4, 0], { s: 1, out: true });
  const Z = (n, r, o = {}) => M.room(n, r, { zone: true, in: 'all', ...o });
  Z('거실', [0, 0, 5.4, 4.2], { at: [2.2, 2.6] });
  Z('현관', [0, 4.2, 3.0, 7.2], { at: [1.0, 6.4] });
  Z('부엌', [5.4, 0, 9.0, 2.4], { at: [7.2, 0.8] });
  Z('침실1', [11.4, 3.4, 14.4, 7.2], { at: [13.2, 6.5] });
  Z('침실2', [3.6, 4.8, 8.4, 7.2], { at: [5.6, 6.6] });
  M.rect(0, 0, 14.4, 7.2, { s: 2 }).rect(5.4, 2.4, 9.0, 4.8, { t: T_IN, s: 1 });
  M.wall(11.4, 3.4, 11.4, 7.2, { s: 2, t: 0.2 }).wall(3.0, 4.8, 3.0, 7.2, { s: 2, t: 0.2 });
  M.door(7.6, 4.8, { hinge: 1, swing: -1 }).door(1.0, 7.2, { w: 0.9, hinge: -1, swing: -1 });
  // 유리 벽: 남쪽과 동·서를 거의 다 창으로
  M.win(2.7, 0, 4.6).win(7.2, 0, 3.0).win(11.7, 0, 4.6).win(0, 2.0, 3.0).win(14.4, 4.6, 3.6).win(9.0, 7.2, 3.6).win(14.4, 1.4, 1.6);
  M.f('counter', 5.6, 1.725, 3.2, 0.6, 'S').f('hearth', 4.725, 2.8, 0.6, 1.6, 'W')
    .f('sofa', 2.0, 1.6, 0.9, 2.2, 'E').f('armchair', 0.4, 0.6, 0.8, 0.8, 'E').f('table', 9.6, 0.6, 0.9, 1.6, null).f('chair', 10.6, 0.75, 0.45, 0.45, 'E').f('chair', 10.6, 1.55, 0.45, 0.45, 'E')
    .f('bed', 12.75, 4.9, 1.5, 2.0, 'W', { head: 'N' })
    .f('bed', 4.4, 6.05, 2.0, 1.0, 'S', { head: 'W' }).f('wardrobe', 6.8, 6.45, 1.5, 0.6, 'S')
    .f('wc', 8.4, 3.55, 0.4, 0.7, 'W').f('basin', 5.6, 3.9, 0.45, 0.45, 'E').f('shower', 5.55, 2.55, 0.9, 0.9, 'E');
  M.mark({ kind: 'polygon', points: [[5.4, 2.4], [9.0, 2.4], [9.0, 4.8], [5.4, 4.8]], role: 'mass', label: '심' }, { s: 1, only: 1 });
  wishEdges(M);
  return M.m;
}

// ---- 라. 길: 긴 창을 따라가는 길에 방을 꿴다 ----
function path() {
  const M = model('V4', '길', 19.5, 6.0);
  M.mark({ kind: 'arrow', points: [[1.2, 6.6], [1.2, 0.9], [18.9, 0.9]], role: 'accent', text: '길', textAt: [9.6, 1.5] }, { s: 1, only: 1 });
  M.room('길', [0, 0, 6.0, 1.8], { key: '길1' }).room('거실', [6.0, 0, 11.4, 6.0]).room('길', [11.4, 0, 19.5, 1.8], { key: '길2', at: [12.6, 0.9] })
    .room('현관', [0, 1.8, 2.4, 6.0]).room('부엌', [2.4, 1.8, 6.0, 6.0]).room('침실2', [11.4, 1.8, 14.4, 6.0]).room('욕실', [14.4, 1.8, 16.5, 6.0]).room('침실1', [16.5, 1.8, 19.5, 6.0])
    .room('마당', [0, -3, 19.5, 0], { s: 1, out: true });
  M.rect(0, 0, 19.5, 6.0).wall(0, 1.8, 6.0, 1.8).wall(11.4, 1.8, 19.5, 1.8).wall(6.0, 0, 6.0, 6.0).wall(11.4, 0, 11.4, 6.0).wall(2.4, 1.8, 2.4, 6.0)
    .wall(14.4, 1.8, 14.4, 6.0).wall(16.5, 1.8, 16.5, 6.0);
  M.door(1.2, 6.0, { w: 0.9, hinge: -1, swing: -1 }).gap(1.2, 1.8, 1.2).gap(6.0, 0.9, 1.2).gap(11.4, 0.9, 1.2).door(5.4, 1.8, { hinge: 1, swing: 1 })
    .door(12.0, 1.8, { hinge: -1, swing: 1 }).door(15.0, 1.8, { hinge: -1, swing: 1 }).door(17.1, 1.8, { hinge: -1, swing: 1 });
  M.win(9.6, 0, 11.0).win(8.7, 6.0, 2.4).win(4.2, 6.0, 1.6).win(12.9, 6.0, 1.2).win(18.0, 6.0, 1.2).win(19.5, 3.9, 1.0);
  M.f('counter', 2.6, 5.25, 3.2, 0.6, 'S').f('table', 2.8, 2.6, 1.6, 0.9, null).f('chair', 3.0, 3.55, 0.45, 0.45, 'N').f('chair', 3.8, 3.55, 0.45, 0.45, 'N')
    .f('sofa', 7.0, 4.9, 2.2, 0.9, 'S').f('armchair', 9.8, 4.6, 0.8, 0.8, 'S').f('hearth', 10.7, 2.6, 0.6, 1.6, 'W')
    .f('bed', 12.3, 3.85, 2.0, 1.0, 'S', { head: 'E' }).f('wc', 14.75, 5.15, 0.4, 0.7, 'S').f('shower', 15.5, 4.95, 0.9, 0.9, 'S').f('basin', 15.95, 3.2, 0.45, 0.5, 'W')
    .f('bed', 17.35, 3.8, 2.0, 1.5, 'S', { head: 'E' });
  wishEdges(M);
  return M.m;
}

// ---- 마. 몸과 가구: 붙박이 가구가 칸막이가 되고 방은 가구 둘레로 잰다 ----
function furniture() {
  const M = model('V5', '몸과 가구', 12.0, 7.2);
  M.room('욕실', [9.6, 5.0, 12.0, 7.2]).room('공용', [0, 0, 7.2, 7.2], { hide: true, key: 'pub' }).room('사실', [7.2, 0, 12.0, 7.2], { hide: true, key: 'pri' })
    .room('마당', [0, -3, 12.0, 0], { s: 1, out: true });
  const Z = (n, r, i, at) => M.room(n, r, { zone: true, in: i, at, s: 2 });
  Z('현관', [0, 5.0, 2.4, 7.2], 'pub', [1.0, 6.5]); Z('거실', [0, 0, 3.2, 5.0], 'pub', [2.3, 3.4]); Z('부엌', [3.2, 2.0, 7.2, 7.2], 'pub', [5.6, 5.0]);
  Z('침실1', [7.2, 0, 12.0, 3.6], 'pri', [8.6, 1.0]); Z('침실2', [7.2, 3.6, 9.6, 7.2], 'pri', [8.2, 5.6]);
  M.rect(0, 0, 12.0, 7.2).wall(7.2, 0, 7.2, 7.2).wall(9.6, 5.0, 12.0, 5.0).wall(9.6, 5.0, 9.6, 7.2);
  M.door(1.2, 7.2, { w: 0.9, hinge: -1, swing: -1 }).door(7.2, 5.1, { hinge: -1, swing: 1 }).door(10.2, 5.0, { hinge: -1, swing: 1 }).door(4.6, 0, { hinge: 1, swing: 1 });
  M.win(1.6, 0, 2.4).win(0, 2.6, 1.6).win(5.9, 7.2, 1.6).win(10.0, 0, 2.4).win(12.0, 2.0, 1.2).win(8.4, 7.2, 1.0).win(6.2, 0, 1.2);
  // 사람의 몸에서 시작: 1단계에 가구만
  M.f('wardrobe', 0.15, 4.9, 2.0, 0.6, 'N', { s: 1 }).f('sofa', 0.15, 0.6, 0.9, 2.2, 'E', { s: 1 }).f('armchair', 2.0, 0.4, 0.8, 0.8, 'W', { s: 1 })
    .f('table', 3.4, 3.2, 1.6, 0.9, null, { s: 1 }).f('chair', 3.6, 2.7, 0.45, 0.45, 'S', { s: 1 }).f('chair', 4.35, 2.7, 0.45, 0.45, 'S', { s: 1 })
    .f('counter', 3.2, 6.45, 2.0, 0.6, 'S', { s: 1 })
    .f('wardrobe', 7.35, 3.3, 3.0, 0.6, 'S', { s: 1 }).f('wardrobe', 7.35, 3.9, 1.2, 0.6, 'N', { s: 1 })
    .f('bed', 9.85, 0.8, 2.0, 1.5, 'N', { head: 'E', s: 1 }).f('bed', 7.35, 6.05, 2.0, 1.0, 'S', { head: 'W', s: 1 })
    .f('shower', 10.95, 6.15, 0.9, 0.9, 'S').f('wc', 9.95, 6.35, 0.4, 0.7, 'S');
  wishEdges(M);
  return M.m;
}

// ---- 바. 빈 곳: 마당을 먼저 두고 방이 마당을 두른다 ----
function court() {
  const M = model('V6', '빈 곳', 13.2, 10.8);
  M.room('마당', [4.8, 0, 13.2, 6.0], { s: 1, out: true, at: [8.2, 3.0] }).room('바깥', [0, -2.4, 13.2, 0], { s: 1, out: true, hide: true, key: 'out' });
  M.mark({ kind: 'polygon', points: [[4.8, 0], [13.2, 0], [13.2, 6.0], [4.8, 6.0]], role: 'zone' }, { s: 1, only: 1 });
  M.room('침실1', [0, 0, 3.6, 3.6]).room('욕실', [0, 3.6, 3.6, 7.2]).room('침실2', [0, 7.2, 3.6, 10.8]).room('현관', [3.6, 7.2, 6.0, 10.8])
    .room('부엌', [6.0, 7.2, 9.0, 10.8]).room('거실', [9.0, 6.0, 13.2, 10.8])
    .room('툇마루', [[3.6, 0], [4.8, 0], [4.8, 6.0], [9.0, 6.0], [9.0, 7.2], [3.6, 7.2]], { at: [4.2, 3.0] });
  const E = { t: 0.25 };
  M.wall(0, 0, 4.8, 0, E).wall(4.8, 0, 4.8, 6.0, E).wall(4.8, 6.0, 13.2, 6.0, E).wall(13.2, 6.0, 13.2, 10.8, E).wall(13.2, 10.8, 0, 10.8, E).wall(0, 10.8, 0, 0, E)
    .wall(3.6, 0, 3.6, 10.8).wall(0, 3.6, 3.6, 3.6).wall(0, 7.2, 9.0, 7.2).wall(6.0, 7.2, 6.0, 10.8).wall(9.0, 6.0, 9.0, 10.8)
    .wall(4.8, 0, 13.2, 0, { t: 0.25, s: 1 }).wall(13.2, 0, 13.2, 6.0, { t: 0.25, s: 1 });
  M.gap(9.0, 0, 1.2, { s: 1 }).door(4.8, 10.8, { w: 0.9, hinge: -1, swing: -1 }).gap(4.8, 7.2, 1.2)
    .door(3.6, 1.8, { hinge: 1, swing: -1 }).door(3.6, 5.4, { hinge: -1, swing: -1 }).door(1.8, 3.6, { hinge: 1, swing: -1 }).door(3.6, 8.0, { hinge: -1, swing: -1 })
    .door(7.5, 7.2, { hinge: 1, swing: -1 }).gap(9.0, 6.6, 0.9).door(9.0, 8.0, { hinge: -1, swing: 1 })
    .door(4.8, 3.0, { hinge: -1, swing: 1 }).door(11.0, 6.0, { hinge: 1, swing: -1 });
  M.win(4.8, 1.4, 1.6).win(4.8, 4.6, 1.6).win(7.0, 6.0, 3.2).win(12.3, 6.0, 1.2).win(0, 1.8, 1.2).win(0, 9.0, 1.2).win(7.5, 10.8, 1.2).win(11.1, 10.8, 1.6).win(0, 5.4, 0.8);
  M.f('bed', 0.15, 0.2, 2.0, 1.5, 'N', { head: 'W' })
    .f('bath', 0.15, 3.8, 0.75, 1.6, 'E').f('wc', 1.2, 6.4, 0.4, 0.7, 'S').f('basin', 2.1, 6.65, 0.45, 0.45, 'S')
    .f('bed', 0.2, 9.7, 2.0, 1.0, 'S', { head: 'W' }).f('desk', 0.15, 7.4, 0.6, 1.2, 'E')
    .f('counter', 6.3, 10.05, 2.4, 0.6, 'S')
    .f('sofa', 12.15, 7.2, 0.9, 2.2, 'W').f('table', 9.6, 9.6, 1.6, 0.9, null).f('chair', 9.8, 9.1, 0.45, 0.45, 'S').f('chair', 10.6, 9.1, 0.45, 0.45, 'S');
  wishEdges(M);
  return M.m;
}

// ---- 사. 사이: 쓰임마다 따로 상자, 그 사이가 뜰이자 길이다 ----
function between() {
  const M = model('V7', '사이', 12.0, 12.0);
  const B = { t: 0.15 };
  M.room('마당', [-0.6, -3, 12.6, 0], { s: 1, out: true, at: [6, -1.5] });
  M.room('거실', [0, 0, 6.0, 4.8], { s: 1 }).room('부엌', [0, 6.0, 4.8, 10.2], { s: 1 }).room('침실1', [7.8, 0, 12.0, 4.2], { s: 1 })
    .room('욕실', [7.8, 5.4, 10.2, 8.1], { s: 1 }).room('침실2', [6.0, 9.0, 9.6, 12.0], { s: 1 });
  M.mark({ kind: 'polygon', points: [[-0.6, 0], [12.6, 0], [12.6, 12.6], [-0.6, 12.6]], role: 'ghost' }, { s: 1 });
  M.rect(0, 0, 6.0, 4.8, B).rect(0, 6.0, 4.8, 10.2, B).rect(7.8, 0, 12.0, 4.2, B).rect(7.8, 5.4, 10.2, 8.1, B).rect(6.0, 9.0, 9.6, 12.0, B);
  M.door(6.0, 2.4, { hinge: -1, swing: -1 }).door(4.8, 7.0, { hinge: -1, swing: -1 }).door(7.8, 3.2, { hinge: 1, swing: 1 }).door(8.6, 5.4, { hinge: -1, swing: 1 }).door(8.6, 9.0, { hinge: 1, swing: 1 });
  M.win(3.0, 0, 4.0).win(0, 2.4, 1.6).win(2.4, 10.2, 2.0).win(9.9, 0, 2.4).win(12.0, 2.4, 1.2).win(6.0, 10.5, 1.0).win(9.0, 8.1, 0.8);
  M.f('sofa', 0.6, 3.75, 2.2, 0.9, 'S').f('armchair', 4.2, 3.8, 0.8, 0.8, 'S')
    .f('counter', 0.4, 9.5, 3.2, 0.6, 'S').f('table', 1.2, 6.9, 1.6, 0.9, null).f('chair', 1.4, 7.85, 0.45, 0.45, 'N').f('chair', 2.2, 7.85, 0.45, 0.45, 'N')
    .f('bed', 9.9, 0.4, 2.0, 1.5, 'N', { head: 'E' }).f('wardrobe', 10.0, 3.45, 1.8, 0.6, 'S')
    .f('shower', 9.15, 7.05, 0.9, 0.9, 'S').f('wc', 8.3, 7.3, 0.4, 0.7, 'S')
    .f('bed', 7.4, 10.85, 2.0, 1.0, 'S', { head: 'E' }).f('desk', 6.15, 9.3, 0.6, 1.2, 'E');
  wishEdges(M);
  return M.m;
}

export const VARIANTS = [room(), bay(), wall(), path(), furniture(), court(), between()];

// ---- 바람을 얼마나 들어주나 ----
const container = (m, key) => { const r = m.rooms.find((r) => r.key === key); return r ? (r.zone ? r.in : r.key) : null; };
function sharesWall(m, a, b) {
  const A = m.rooms.find((r) => r.key === a), B = m.rooms.find((r) => r.key === b);
  if (!A || !B) return false;
  const edges = (p) => p.map((q, i) => [q, p[(i + 1) % p.length]]);
  for (const [p1, p2] of edges(A.poly)) for (const [q1, q2] of edges(B.poly)) {
    if (p1[0] === p2[0] && q1[0] === q2[0] && Math.abs(p1[0] - q1[0]) < 1e-6) {
      const o = Math.min(Math.max(p1[1], p2[1]), Math.max(q1[1], q2[1])) - Math.max(Math.min(p1[1], p2[1]), Math.min(q1[1], q2[1]));
      if (o > 0.3) return true;
    }
    if (p1[1] === p2[1] && q1[1] === q2[1] && Math.abs(p1[1] - q1[1]) < 1e-6) {
      const o = Math.min(Math.max(p1[0], p2[0]), Math.max(q1[0], q2[0])) - Math.max(Math.min(p1[0], p2[0]), Math.min(q1[0], q2[0]));
      if (o > 0.3) return true;
    }
  }
  return false;
}
export function evaluate(m) {
  const outs = new Set(m.rooms.filter((r) => r.out).map((r) => r.key).concat('out'));
  const C = (k) => (outs.has(k) ? 'out' : container(m, k));
  const L = links(m).map(([a, b]) => [C(a) || a, C(b) || b]);
  const linked = (a, b) => L.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const res = [];
  for (const [k, a, b, via] of WISHES) {
    const A = a === 'out' ? 'out' : container(m, a), B = container(m, b);
    let v;
    if (k === '옆에') v = !A || !B ? '없음' : A === B ? '한 방' : linked(A, B) ? '문' : sharesWall(m, a, b) ? '벽만' : '아님';
    if (k === '떨어져') v = A === B ? '한 방' : linked(A, B) ? '문' : sharesWall(m, a, b) ? '벽 사이' : '떨어짐';
    if (k === '보이게') {
      const ok = m.ops.some((o) => { const [p, q] = approach(m, o); if (!p) return false; const rp = roomAt(m, p), rq = roomAt(m, q); const ks = [rp && (rp.zone ? rp.in : rp.key), rq && rq.key]; const ks2 = [rq && (rq.zone ? rq.in : rq.key), rp && rp.key]; return (ks[0] === A && ks[1] === b) || (ks2[0] === A && ks2[1] === b); });
      v = ok ? '창' : '안 보임';
    }
    if (k === '거쳐서') {
      const V = container(m, via);
      if (!V) v = '현관 없음';
      else {
        // via 를 빼고 바깥에서 b 에 닿으면 못 지킨 것
        const seen = new Set(['out']), q = ['out'];
        while (q.length) { const x = q.pop(); for (const [p, r] of L) for (const [s, t] of [[p, r], [r, p]]) if (s === x && t !== V && !seen.has(t)) { seen.add(t); q.push(t); } }
        v = seen.has(B) ? '바로 닿음' : '거침';
      }
    }
    const good = { 옆에: ['문', '한 방'], 떨어져: ['떨어짐'], 보이게: ['창'], 거쳐서: ['거침'] }[k].includes(v);
    res.push({ k, a, b, via, v, good });
  }
  return res;
}
