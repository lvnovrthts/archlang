// #201 뮐러 주택 방 열 개를 두 기준으로 적는다.
// 바닥: 원문 표고(C1) − 차고 306.26. 천장: 원문에 없어 "위 방의 바닥 − 판 두께 0.26 m(C30)"로 읽어낸 어림.
import { r2 } from '../2027-01-01-architect-section-1/sec.mjs';
import { MULLER_LEVELS } from './cases2.mjs';

export const SLAB_M = 0.26; // 원문 67쪽: 판 전체 26 cm
const Z0 = 306.26;
// 방 → 천장을 정하는 위 방(또는 지붕)과 그 바닥 높이(차고 기준). 부인실 +4.76·지붕 +10.31 은 어림. 현관은 부인실 밑 보 0.15 를 더 뺀다(원문 65쪽의 서술)
const ABOVE = {
  차고: ['거실(살롱)', 2.89], 보일러실: ['거실(살롱)', 2.89], '지하 복도': ['식당·부엌', 4.08], '현관 홀': ['부인실(어림)', 4.76, 0.15],
  '거실(살롱)': ['침실', 7.31], '식당·부엌': ['침실', 7.31], '뮐러 씨 서재': ['손님 구역', 7.65], '뒷계단 참': ['손님 구역', 7.65],
  침실: ['지붕(어림)', 10.31], '손님 구역': ['지붕(어림)', 10.31],
};
export function mullerRooms() {
  return MULLER_LEVELS.map(([name, abs, kas]) => {
    const floor = r2(abs - Z0), [by, zUp, beam = 0] = ABOVE[name];
    const ceil = r2(zUp - SLAB_M - beam);
    return { name, abs, kas, floor, ceil, clear: r2(ceil - floor), by };
  }).sort((a, b) => a.floor - b.floor);
}
// 층 기준: 층 셋(차고층·주층·침실층). 방은 가장 가까운 층에 매단다. 두 층까지 거리 차가 1 m 안이면 "바뀔 수 있다"
export const STOREYS = [['차고층', 0], ['주층', 2.89], ['침실층', 7.31]];
export function storeyView(rooms) {
  return rooms.map((r) => {
    const d = STOREYS.map(([n, z]) => ({ n, z, d: Math.abs(r.floor - z) })).sort((a, b) => a.d - b.d);
    return { name: r.name, storey: d[0].n, storeyZ: d[0].z, offset: r2(r.floor - d[0].z), flip: d[1].d - d[0].d < 1.0 };
  });
}
// 그림용: 층 선과 뮐러 단면 위 높이 글자 자리(단면 좌표)
export const LEVELS = [
  ...STOREYS.map(([storey, z]) => ({ storey, z })),
  { show: true, z: 1.7, at: [1.9, 2.05] }, { show: true, z: 2.89, at: [7.6, 3.25] }, { show: true, z: 4.08, at: [11.7, 4.45] },
  { show: true, z: 4.76, at: [2.7, 4.2] }, { show: true, z: 5.27, at: [2.5, 5.62] }, { show: true, z: 7.31, at: [9.0, 7.66] },
  { show: true, z: 7.65, at: [1.6, 8.0] }, { show: true, z: 10.31, at: [11.0, 10.66] }, { show: true, z: 0, at: [7.0, 0.35] },
];
