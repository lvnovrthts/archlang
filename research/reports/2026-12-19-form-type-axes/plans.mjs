// #89 도판 평면의 원본. 실 윤곽은 벽 중심선 기준(m). 세대 안은 나누지 않고 한 칸으로 둔다(세대 = 구역).
import { rect } from './form.mjs';

const at = (ps, ox, oy, fy = false) => ps.map(([x, y]) => [ox + x, oy + (fy ? -y : y)]);
// 주 코어 4.6 m 폭: 계단실 2.6×5.0, 승강로 2.0×2.2, ㄱ자 홀. hd = 홀 깊이. 홀이 아래(y=0)를 본다
function core(id, ox, oy, hd, fy = false) {
  const t = (ps) => at(ps, ox, oy, fy);
  return {
    rooms: [
      { id: `${id}계단`, use: '계단실', poly: t(rect(0, hd, 2.6, hd + 5)) },
      { id: `${id}승강`, use: '승강로', poly: t(rect(2.6, hd + 2.8, 4.6, hd + 5)) },
      { id: `${id}홀`, use: '홀', poly: t([[0, 0], [4.6, 0], [4.6, hd + 2.8], [2.6, hd + 2.8], [2.6, hd], [0, hd]]) },
    ],
    doors: [{ at: t([[1.3, hd]])[0] }, { at: t([[3.6, hd + 2.8]])[0] }],
  };
}
const unit = (id, poly) => ({ id: `세대${id}`, use: '세대', poly });
const push = (p, c) => { p.rooms.push(...c.rooms); p.doors.push(...c.doors); };
const common = { fh: 2.9, unitFloors: 1 };

// 계단실형: 계단실 하나에 두 세대, 이 조각을 n 번 잇는다
export function stairSlab(n, floors, id = `계단실${n}`) {
  const p = { id, ...common, floors, rooms: [], doors: [] };
  for (let k = 0; k < n; k++) {
    const x = 15.8 * k;
    p.rooms.push(unit(2 * k + 1, at([[0, 0], [7.9, 0], [7.9, 3], [5.6, 3], [5.6, 9.5], [0, 9.5]], x, 0)));
    p.rooms.push(unit(2 * k + 2, at([[7.9, 0], [15.8, 0], [15.8, 9.5], [10.2, 9.5], [10.2, 3], [7.9, 3]], x, 0)));
    push(p, core(`코어${k + 1}`, x + 5.6, 3, 1.5));
    p.doors.push({ at: [x + 5.6, 3.75], unit: true }, { at: [x + 10.2, 3.75], unit: true });
  }
  return p;
}
function gallery() {
  const p = { id: '편복도', ...common, floors: 6, rooms: [], doors: [], open: [[[21.7, 11.8], [26.3, 11.8]]] };
  for (let i = 0; i < 8; i++) { p.rooms.push(unit(i + 1, rect(6 * i, 0, 6 * i + 6, 10))); p.doors.push({ at: [6 * i + 0.9, 10], unit: true }); }
  p.rooms.push({ id: '복도', use: '복도', poly: rect(0, 10, 48, 11.8) });
  push(p, core('코어', 21.7, 11.8, 1.5));
  p.rooms.push({ id: '보조계단', use: '계단실', poly: rect(48, 6.8, 50.6, 11.8) }); p.doors.push({ at: [48, 10.9] });
  return p;
}
function corridor() {
  const p = { id: '중복도', ...common, floors: 6, rooms: [], doors: [], open: [[[15, 9.8], [19.6, 9.8]], [[15, 8], [19.6, 8]]] };
  [0, 7.5, 19.6, 27.1].forEach((x, i) => {
    p.rooms.push(unit(i + 1, rect(x, 9.8, x + 7.5, 17.8)), unit(i + 5, rect(x, 0, x + 7.5, 8)));
    p.doors.push({ at: [x + 0.9, 9.8], unit: true }, { at: [x + 0.9, 8], unit: true });
  });
  p.rooms.push({ id: '복도', use: '복도', poly: rect(0, 8, 34.6, 9.8) }, { id: '휴게', use: '공용실', poly: rect(15, 0, 19.6, 8) });
  push(p, core('코어', 15, 9.8, 3));
  p.rooms.push({ id: '보조계단', use: '계단실', poly: rect(34.6, 6.4, 37.2, 11.4) }); p.doors.push({ at: [34.6, 8.9] });
  return p;
}
export function point(floors = 12) {
  const W = 16.9, m = W / 2, x0 = m - 3.2, x1 = m + 3.2, y0 = m - 3.6, y1 = m + 3.6;
  const q = [[0, 0], [m, 0], [m, y0], [x0, y0], [x0, m], [0, m]];
  const mx = (ps) => ps.map(([x, y]) => [W - x, y]), my = (ps) => ps.map(([x, y]) => [x, W - y]);
  const r = (a, b, c, d) => rect(x0 + a, y0 + b, x0 + c, y0 + d);
  return {
    id: '홀형', ...common, floors,
    rooms: [unit(1, q), unit(2, mx(q)), unit(3, my(q)), unit(4, mx(my(q))),
      { id: '계단', use: '계단실', poly: r(0, 0, 5, 2.6) }, { id: '샤프트1', use: '샤프트', poly: r(5, 0, 6.4, 2.6) },
      { id: '홀', use: '홀', poly: r(0, 2.6, 6.4, 4.6) }, { id: '승강', use: '승강로', poly: r(0, 4.6, 4.4, 7.2) }, { id: '샤프트2', use: '샤프트', poly: r(4.4, 4.6, 6.4, 7.2) }],
    doors: [{ at: [x0, m - 0.5], unit: true }, { at: [x1, m - 0.5], unit: true }, { at: [x0, m + 0.5], unit: true }, { at: [x1, m + 0.5], unit: true },
      { at: [x0 + 2.5, y0 + 2.6] }, { at: [x0 + 1.1, y0 + 4.6] }, { at: [x0 + 3.2, y0 + 4.6] }],
  };
}
function ring() {
  const L = 8.6, W = 39, H = 31.2;
  const p = { id: '중정형', ...common, floors: 4, rooms: [], doors: [], open: [[[17.2, 7], [21.8, 7]], [[17.2, 24.2], [21.8, 24.2]]], voids: [rect(8.8, 8.8, 30.2, 22.4)], holeArea: 21.4 * 13.6 };
  const xs = [[0, 7.8], [L, 16.4], [21.8, 22.6], [30.4, 31.2]];
  xs.forEach(([x, dx], i) => {
    p.rooms.push(unit(i + 1, rect(x, 0, x + L, 7)), unit(i + 5, rect(x, 24.2, x + L, H)));
    p.doors.push({ at: [dx, 7], unit: true }, { at: [dx, 24.2], unit: true });
  });
  [[7, 7.8], [15.6, 23.4]].forEach(([y, dy], i) => {
    p.rooms.push(unit(i + 9, rect(0, y, 7, y + L)), unit(i + 11, rect(32, y, W, y + L)));
    p.doors.push({ at: [7, dy], unit: true }, { at: [32, dy], unit: true });
  });
  p.rooms.push({ id: '복도', use: '복도', poly: rect(7, 7, 32, 24.2), at: [7.9, 15] });
  push(p, core('남코어', 17.2, 7, 2, true));
  push(p, core('북코어', 17.2, 24.2, 2));
  return p;
}
function bent() {
  const L = 8.6;
  const p = { id: 'ㄱ자', ...common, floors: 6, rooms: [], doors: [], open: [[[8.8, 8.8], [13.4, 8.8]], [[8.8, 8.8], [8.8, 10.8]]] };
  for (let i = 0; i < 4; i++) {
    p.rooms.push(unit(i + 1, rect(L * i, 0, L * (i + 1), 7)), unit(i + 5, rect(0, 7 + L * i, 7, 7 + L * (i + 1))));
    p.doors.push({ at: [L * (i + 1) - 0.8, 7], unit: true }, { at: [7, 7 + L * i + 0.8], unit: true });
  }
  p.rooms.push({ id: '복도', use: '복도', poly: [[7, 7], [34.4, 7], [34.4, 8.8], [8.8, 8.8], [8.8, 41.4], [7, 41.4]] });
  push(p, core('코어', 8.8, 8.8, 2));
  p.rooms.push({ id: '동계단', use: '계단실', poly: rect(34.4, 3.8, 37, 8.8) }, { id: '북계단', use: '계단실', poly: rect(3.8, 41.4, 8.8, 44) });
  p.doors.push({ at: [34.4, 7.9] }, { at: [7.9, 41.4] });
  return p;
}
function row() {
  const p = { id: '줄집', ...common, floors: 2, unitFloors: 2, rooms: [], doors: [] };
  for (let i = 0; i < 8; i++) { p.rooms.push(unit(i + 1, rect(4 * i, 0, 4 * i + 4, 7.5))); p.doors.push({ at: [4 * i + 0.9, 0], unit: true }); }
  return p;
}
// 같은 공동주택 48세대, 세대마다 약 60 m²(벽 중심선). 동 수 × 층수 × 층당 세대 = 48
export const HOUSING = [
  { ...stairSlab(4, 6, '계단실형'), name: '계단실형', blocks: 1 },
  { ...gallery(), name: '편복도형', blocks: 1 },
  { ...corridor(), name: '중복도형', blocks: 1 },
  { ...point(), name: '홀형(탑상형)', blocks: 1 },
  { ...ring(), name: '중정형', blocks: 1 },
  { ...bent(), name: 'ㄱ자형', blocks: 1 },
  { ...row(), name: '줄집(타운하우스)', blocks: 6 },
];

// 사무실 기준층 1,000 m², 코어 200 m²(20 %). 코어 자리만 바꾼다
function coreO(ox, oy, vertical = false) {
  const rooms = (vertical
    ? [['계단가', '계단실', [0, 0, 6.5, 3]], ['승강가', '승강로', [0, 3, 6.5, 8.5]], ['샤프트', '샤프트', [0, 8.5, 6.5, 12.5]], ['로비', '홀', [6.5, 0, 9.5, 12.5]], ['화장실', '화장실', [9.5, 0, 16, 5]], ['승강나', '승강로', [9.5, 5, 16, 9.5]], ['계단나', '계단실', [9.5, 9.5, 16, 12.5]]]
    : [['계단가', '계단실', [0, 7.75, 3, 12.5]], ['승강가', '승강로', [3, 7.75, 10, 12.5]], ['화장실', '화장실', [10, 7.75, 16, 12.5]], ['로비', '홀', [0, 4.75, 16, 7.75]], ['샤프트', '샤프트', [0, 0, 6, 4.75]], ['승강나', '승강로', [6, 0, 13, 4.75]], ['계단나', '계단실', [13, 0, 16, 4.75]]]
  ).map(([id, use, [a, b, c, d]]) => ({ id, use, poly: rect(ox + a, oy + b, ox + c, oy + d) }));
  const D = vertical ? [[6.5, 1.5], [6.5, 4.4], [6.5, 7], [9.5, 2.5], [9.5, 7.2], [9.5, 11]] : [[1.5, 7.75], [4.8, 7.75], [8.2, 7.75], [13, 7.75], [9.5, 4.75], [14.5, 4.75]];
  return { rooms, doors: D.map(([x, y]) => ({ at: [ox + x, oy + y] })) };
}
function endCore(id, x) {
  const S = [['계단', '계단실', 0, 5], ['승강', '승강로', 5, 10.5], ['로비', '홀', 10.5, 14.5], ['화장실', '화장실', 14.5, 20], ['샤프트', '샤프트', 20, 25]];
  return S.map(([n, use, a, b]) => ({ id: `${id}${n}`, use, poly: rect(x, a, x + 4, b) }));
}
const office = (poly, at) => ({ id: '사무', use: '사무', poly, ...(at ? { at } : {}) });
const side = (() => { const c = coreO(12, 12.5); return { id: '편심', name: '가장자리 코어', rooms: [office([[0, 0], [40, 0], [40, 25], [28, 25], [28, 12.5], [12, 12.5], [12, 25], [0, 25]], [4, 4]), ...c.rooms], doors: [...c.doors, { at: [12, 18.75], w: 1.8 }, { at: [28, 18.75], w: 1.8 }] }; })();
const center = (() => { const c = coreO(12, 6.25); return { id: '중심', name: '가운데 코어', holeArea: 200, rooms: [office(rect(0, 0, 40, 25), [2, 2]), ...c.rooms], doors: [...c.doors, { at: [12, 12.5], w: 1.8 }, { at: [28, 12.5], w: 1.8 }] }; })();
const ends = { id: '양단', name: '양끝 코어', rooms: [office(rect(4, 0, 36, 25)), ...endCore('서', 0), ...endCore('동', 36)],
  doors: [...[2, 38].flatMap((x) => [{ at: [x, 10.5] }, { at: [x, 14.5] }]), { at: [4, 12.5], w: 1.8 }, { at: [36, 12.5], w: 1.8 }, { at: [4, 2.5] }, { at: [36, 2.5] }] };
const outside = (() => { const c = coreO(12, 20, true); return { id: '외부', name: '바깥 코어', rooms: [office(rect(0, 0, 40, 20)), ...c.rooms], doors: [...c.doors, { at: [20, 20], w: 1.8 }] }; })();
export const OFFICE = [center, side, ends, outside];

// 외부공간: 같은 대지 36×46 m, 같은 발자국 720 m²
const SITE = rect(0, 0, 36, 46);
const u = 29.4286;
export const SITES = [
  { id: '외딴', name: '떼어 놓기', site: SITE, bld: [rect(3, 11, 33, 35)] },
  { id: '길면', name: '붙이기', site: SITE, bld: [rect(0, 0, 36, 20)] },
  { id: '맞벽', name: '가르기', site: SITE, bld: [rect(0, 10, 36, 30)] },
  { id: 'ㄷ자', name: '반쯤 품기', site: SITE, bld: [[[0, 0], [36, 0], [36, 31], [27, 31], [27, 9], [9, 9], [9, 31], [0, 31]]] },
  (() => { const o = rect(0, 0, 36, u); o.seed = [3, 3]; const bld = [o]; bld.holes = [rect(7, 7, 29, u - 7)]; return { id: '품기', name: '품기', site: SITE, bld }; })(),
];
// 단면: 층마다 바닥 구간. 어느 안이나 바닥 길이 합 120 m
export const SECTIONS = [
  { id: '그대로', name: '그대로 쌓기', fl: Array(6).fill([[10, 30]]) },
  { id: '물러남', name: '물러남', fl: [30, 26, 22, 18, 14, 10].map((w) => [[5, 5 + w]]) },
  { id: '내밈', name: '내밈', fl: [15, 17, 19, 21, 23, 25].map((w) => [[8, 8 + w]]) },
  { id: '기단탑', name: '기단과 탑', fl: [[[0, 40]], [[0, 40]], ...Array(4).fill([[8, 18]])] },
  { id: '들림', name: '들어 올림', fl: [[[18, 22]], ...Array(5).fill([[8.4, 31.6]])] },
  { id: '비움', name: '비움', fl: Array(6).fill([[7, 17], [23, 33]]) },
];
