// #99 시험 평면. 같은 프로그램(25 m² 방 여덟 + 입구 하나)을 배열과 이음만 바꿔 놓는다. 실 윤곽은 벽 중심선(m).
// use: 방 / 통행(홀인지 복도인지는 적지 않고 계산한다) / 한 칸(칸막이 없는 바닥)
import { rect } from '../2026-12-19-form-type-axes/form.mjs';

const R = (i, poly) => ({ id: `방${i}`, use: '방', poly });
const row = (n, y0, y1, k0 = 0) => Array.from({ length: n }, (_, i) => R(k0 + i + 1, rect(5 * i, y0, 5 * i + 5, y1)));
const mids = (n) => Array.from({ length: n }, (_, i) => 5 * i + 2.5);
const links = (n, y) => Array.from({ length: n - 1 }, (_, i) => ({ at: [5 * (i + 1), y] }));

const enfilade = () => ({ id: '앙필라드', rooms: row(8, 0, 5), doors: [{ at: [0, 2.5], entry: true }, ...links(8, 2.5)] });
const single = () => ({ id: '한쪽 복도', rooms: [...row(8, 0, 5), { id: '통1', use: '통행', poly: rect(0, 5, 40, 7) }], doors: [{ at: [0, 6], entry: true }, ...mids(8).map((x) => ({ at: [x, 5] }))] });
const both = () => { const p = single(); p.id = '복도 + 앙필라드'; p.doors.push(...links(8, 1.2)); return p; };
const double = () => ({ id: '가운데 복도', rooms: [...row(4, 0, 5), ...row(4, 7, 12, 4), { id: '통1', use: '통행', poly: rect(0, 5, 20, 7) }], doors: [{ at: [0, 6], entry: true }, ...mids(4).flatMap((x) => [{ at: [x, 5] }, { at: [x, 7] }])] });
const net = () => ({ id: '방들의 그물', rooms: [...row(4, 0, 5), ...row(4, 5, 10, 4)], doors: [{ at: [2.5, 0], entry: true }, ...links(4, 2.5), ...links(4, 7.5), ...mids(4).map((x) => ({ at: [x, 5] }))] });
const open = () => ({ id: '열린 한 칸', rooms: [{ id: '칸', use: '한 칸', poly: rect(0, 0, 20, 10) }], doors: [{ at: [10, 0], entry: true, w: 1.6 }], cols: [2.5, 7.5, 12.5, 17.5].flatMap((x) => [[x, 2], [x, 8]]) });

// 네 변에 방 둘씩. 가운데만 다르다: 큰 홀 하나 / 하늘이 열린 중정 + 둘레 복도
const around = () => [
  R(1, rect(5, 0, 10, 5)), R(2, rect(12, 0, 17, 5)), R(3, rect(17, 5, 22, 10)), R(4, rect(17, 12, 22, 17)),
  R(5, rect(12, 17, 17, 22)), R(6, rect(5, 17, 10, 22)), R(7, rect(0, 12, 5, 17)), R(8, rect(0, 5, 5, 10))];
const aroundDoors = () => [{ at: [11, 5], entry: true, w: 1.4 }, ...[[7.5, 5], [14.5, 5], [17, 7.5], [17, 14.5], [14.5, 17], [7.5, 17], [5, 14.5], [5, 7.5]].map((at) => ({ at }))];
const cross = () => ({ id: '큰 홀', rooms: [...around(), { id: '통1', use: '통행', poly: rect(5, 5, 17, 17) }], doors: aroundDoors() });
const court = () => ({ id: '중정 둘레', rooms: [...around(), { id: '통1', use: '통행', poly: rect(5, 5, 17, 17), at: [6, 6] }], voids: [rect(7, 7, 15, 15)], holeArea: 64, doors: [...aroundDoors(), { at: [11, 7], w: 1.4 }] });
const nine = () => {
  const rooms = [], doors = [{ at: [7.5, 0], entry: true }];
  let k = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) rooms.push(i === 1 && j === 1 ? { id: '통1', use: '통행', poly: rect(5, 5, 10, 10) } : R(++k, rect(5 * i, 5 * j, 5 * i + 5, 5 * j + 5)));
  for (let a = 0; a < 3; a++) for (const b of [5, 10]) doors.push({ at: [b, 5 * a + 2.5] }, { at: [5 * a + 2.5, b] });
  return { id: '아홉 칸', rooms, doors };
};
const radial = () => {
  const rot = ([x, y]) => [7 - y, x];
  const turn = (p, n) => (n ? turn(p.map(rot), n - 1) : p);
  const rooms = [{ id: '통0', use: '통행', poly: rect(0, 0, 7, 7) }], doors = [], openE = [];
  for (let n = 0; n < 4; n++) {
    rooms.push(R(2 * n + 1, turn(rect(7, 0, 12, 5), n)), R(2 * n + 2, turn(rect(12, 0, 17, 5), n)), { id: `통${n + 1}`, use: '통행', poly: turn(rect(7, 5, 17, 7), n) });
    doors.push({ at: turn([[9.5, 5]], n)[0] }, { at: turn([[14.5, 5]], n)[0] });
    openE.push(turn([[7, 5], [7, 7]], n));
  }
  doors.push({ at: turn([[17, 6]], 3)[0], entry: true });
  return { id: '바람개비', rooms, doors, open: openE };
};
const cluster = () => ({
  id: '묶음',
  rooms: [R(1, rect(-5, 0.5, 0, 5.5)), R(2, rect(-5, 6, 0, 11)), R(3, rect(1, 11, 6, 16)), R(4, rect(7, 11, 12, 16)), R(5, rect(13, 6.5, 18, 11.5)), R(6, rect(6, -0.5, 11, 4.5)), R(7, rect(11, -0.5, 16, 4.5)), R(8, rect(-2.5, -5, 2.5, 0)),
    { id: '통1', use: '통행', poly: [[0, 0], [6, 0], [6, 4.5], [13, 4.5], [13, 11], [0, 11]] }],
  doors: [{ at: [4.2, 0], entry: true }, ...[[0, 3], [0, 8], [3.5, 11], [9.5, 11], [13, 9], [6, 2.5], [12, 4.5], [1.2, 0]].map((at) => ({ at }))],
});
export const LINKS = [enfilade(), single(), both(), double(), net(), open()];
export const LAYOUTS = [cross(), court(), nine(), radial(), cluster()];

// 한 건물, 세 범위. 본동 24 × 24 m 에 아트리움 8 × 8 m, 동쪽에 날개. 범위마다 따로 판정한다
const main1 = () => ({
  id: '본동 1층',
  rooms: [R(1, rect(0, 0, 8, 8)), R(2, rect(0, 8, 8, 16)), R(3, rect(0, 16, 8, 24)), R(4, rect(8, 16, 16, 24)), R(5, rect(16, 16, 24, 24)), R(6, rect(16, 8, 24, 16)),
    { id: '통로비', use: '통행', poly: rect(8, 0, 24, 8) }, { id: '통아트리움', use: '통행', poly: rect(8, 8, 16, 16) }],
  open: [[[8, 8], [16, 8]]],
  doors: [{ at: [16, 0], entry: true, w: 1.8 }, ...[[8, 4], [4, 8], [4, 16], [8, 20], [16, 20], [20, 16], [20, 8]].map((at) => ({ at, w: 1.2 })), { at: [24, 12] }],
});
const main2 = () => ({
  id: '본동 위층',
  rooms: [R(1, rect(0, 0, 12, 6)), R(2, rect(12, 0, 24, 6)), R(3, rect(18, 6, 24, 11)), R(4, rect(18, 13, 24, 18)), R(5, rect(12, 18, 24, 24)), R(6, rect(0, 18, 12, 24)), R(7, rect(0, 6, 6, 18)),
    { id: '통둘레', use: '통행', poly: rect(6, 6, 18, 18), at: [7, 7] }, { id: '통잇는', use: '통행', poly: rect(18, 11, 24, 13) }],
  voids: [rect(8, 8, 16, 16)], holeArea: 64, open: [[[18, 11], [18, 13]]],
  doors: [...[[9, 6], [15, 6], [18, 8.5], [18, 15.5], [15, 18], [9, 18], [6, 12]].map((at) => ({ at })), { at: [24, 12], entry: true }],
});
const wing = () => ({
  id: '날개',
  rooms: [...[0, 1, 2, 3].flatMap((i) => [R(2 * i + 1, rect(24 + 5 * i, 6, 29 + 5 * i, 11)), R(2 * i + 2, rect(24 + 5 * i, 13, 29 + 5 * i, 18))]), { id: '통1', use: '통행', poly: rect(24, 11, 44, 13) }],
  doors: [{ at: [24, 12], entry: true }, { at: [44, 12] }, ...[26.5, 31.5, 36.5, 41.5].flatMap((x) => [{ at: [x, 11] }, { at: [x, 13] }])],
});
export const SCOPES = [main1(), main2(), wing()];
