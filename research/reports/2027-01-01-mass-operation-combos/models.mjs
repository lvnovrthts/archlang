// #182 그림의 덩어리. (1) 되풀이되는 엮음마다 네 칸 차례(#171 과 같은 남서쪽 위 등각, 바뀐 것만 파랑)
// (2) 지저분함 시험: 같은 300 m² 근생 땅(15 × 20 m, 남쪽이 길)에 조작 수와 까닭·맞춘 선·자리 다툼·크기를 하나씩 바꾼 열일곱 안.
// 치수는 모두 우리가 정한 예시다.
import { B, P, Z, G, rect, rot, arc } from '../2026-12-31-mass-operation-dictionary/ops.mjs';
import { xprism, band } from '../2026-12-31-mass-operation-dictionary/mass.mjs';

const M = (l) => l.map((s) => ({ ...s, tone: undefined }));
const gable = (x0, y0, x1, y1, z, h, along = 'y') => along === 'y'
  ? xprism([[x0, y0, z], [x1, y0, z], [(x0 + x1) / 2, y0, z + h]], [0, y1 - y0, 0])
  : xprism([[x0, y0, z], [x0, y1, z], [x0, (y0 + y1) / 2, z + h]], [x1 - x0, 0, 0]);
const vault = (x0, y0, x1, z, r, len, n = 8) => xprism([...Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [(x0 + x1) / 2 + ((x1 - x0) / 2) * Math.cos(a), y0, z + r * Math.sin(a)]; })], [0, len, 0], { smooth: true });
const cols = (xs, ys, z1, s = 0.5) => xs.flatMap((x) => ys.map((y) => B(x, y, s, s, 0, z1)));
const ring = (x, y, w, d, t, z0, z1, o = {}) => [B(x, y, w, t, z0, z1, o), B(x, y + d - t, w, t, z0, z1, o), B(x, y + t, t, d - 2 * t, z0, z1, o), B(x + w - t, y + t, t, d - 2 * t, z0, z1, o)];

// 엮음 K 마다 네 칸: [제목, { solids, ghost, ground, axes }]
export function comboSteps(id, axisLine) {
  const base = () => [B(0, 0, 18, 12, 0, 12)];
  const S = {
    K1: () => { const st = [0, 6, 12, 18].map((x) => B(x, 0, 5, 14, 0, 6)); return [
      ['시작: 낮고 넓은 덩어리', { solids: [B(0, 0, 23, 14, 0, 6)] }],
      ['나란히 놓기: 같은 칸 넷', { solids: Z(st), ghost: [B(0, 0, 23, 14, 0, 6)] }],
      ['지붕 꼴: 칸마다 볼트', { solids: [...st, ...Z([0, 6, 12, 18].map((x) => vault(x, 0, x + 5, 6, 2.2, 14)))] }],
      ['덧붙이기: 같은 칸으로 입구', { solids: [...st, ...[0, 6, 12, 18].map((x) => vault(x, 0, x + 5, 6, 2.2, 14)), ...Z([B(6, -5, 5, 5, 0, 4.2), vault(6, -5, 11, 4.2, 1.6, 5)])] }],
    ]; },
    K2: () => { const bx = [[0, 0, 0], [6, 0, 0], [12, 0, 0], [0, 6, 0], [12, 6, 0], [0, 0, 1], [12, 0, 1], [0, 6, 1], [12, 6, 1], [0, 0, 2], [6, 0, 2], [12, 0, 2], [0, 6, 2], [6, 6, 2], [12, 6, 2], [6, 6, 0]];
      const all = bx.map(([x, y, k]) => B(x, y, 6, 6, k * 4, k * 4 + 4)), hole = [B(6, 0, 6, 6, 4, 8), B(6, 6, 6, 6, 4, 8)];
      return [
        ['시작: 한 덩어리', { solids: base() }],
        ['작은 상자 모으기', { solids: Z([...all, ...hole]) }],
        ['뚫기: 가운데 층을 비운다', { solids: all, ghost: hole }],
        ['다 된 꼴', { solids: M(all) }],
      ]; },
    K3: () => { const ax = [[-6, 6], [26, 6]]; const bar = B(-6, 3, 32, 6, 0, 9.6), add = B(26, 0, 7, 12, 0, 6), hang = [B(0, 9, 4, 3, 4.8, 9.6), B(8, 9, 4, 3, 2.4, 7.2), B(16, 9, 4, 3, 4.8, 9.6)];
      return [
        ['시작: 축 하나', { ground: [[-8, -2], [34, -2], [34, 14], [-8, 14]], axes: [axisLine(ax, 0)] }],
        ['늘이기: 축에 폭을 입힌다', { solids: Z([bar]), axes: [] }],
        ['덧붙이기: 축 끝에 맞춰', { solids: [bar, ...Z([add])] }],
        ['내밀기: 긴 변에 매단다', { solids: [bar, add, ...Z(hang)] }],
      ]; },
    K4: () => { const r = ring(0, 0, 18, 18, 5, 0, 12), pl = { plane: [0.25, 0.3, 4] }, rr = [P(rect(0, 0, 18, 5), 0, 20, pl), P(rect(0, 13, 18, 18), 0, 20, pl), P(rect(0, 5, 5, 13), 0, 20, pl), P(rect(13, 5, 18, 13), 0, 20, pl)];
      return [
        ['시작: 깊은 덩어리', { solids: [B(0, 0, 18, 18, 0, 12)] }],
        ['중정 파기', { solids: r, ghost: [B(5, 5, 8, 8, 0, 12)] }],
        ['끌어올리기: 한 모서리를 든다', { solids: Z(rr), ghost: r }],
        ['다 된 꼴', { solids: M(rr) }],
      ]; },
    K5: () => { const st = [[1, 1], [4, 0], [0, 2.5], [3, 3]].map(([x, y], k) => B(x, y, 14, 9, k * 3.6, k * 3.6 + 3.6));
      const sh = { faces: [[[-1, -1, 15], [19, -1, 15], [19, 13, 15], [-1, 13, 15]], [[-1, 13, 0], [19, 13, 0], [19, 13, 15], [-1, 13, 15]], [[19, -1, 0], [19, 13, 0], [19, 13, 15], [19, -1, 15]]], open: true };
      return [
        ['시작: 한 덩어리', { solids: base() }],
        ['엇갈려 쌓기', { solids: Z(st) }],
        ['감싸기: 한 겹 껍질', { solids: [...st, ...Z([sh])] }],
        ['다 된 꼴', { solids: M([...st, sh]) }],
      ]; },
    K6: () => { const pod = B(0, 0, 20, 14, 0, 6), tw = B(5, 3.5, 10, 7, 6, 24), twr = Array.from({ length: 6 }, (_, k) => P(rot(rect(5, 3.5, 15, 10.5), k * 6, [10, 7]), 6 + k * 3, 9 + k * 3));
      return [
        ['시작: 한 덩어리', { solids: [B(0, 0, 20, 14, 0, 12)] }],
        ['기단과 탑', { solids: [pod, ...Z([tw])], ghost: [B(0, 0, 20, 14, 0, 12)] }],
        ['비틀기: 탑에만', { solids: [pod, ...Z(twr)], ghost: [tw] }],
        ['다 된 꼴', { solids: M([pod, ...twr]) }],
      ]; },
    K7: () => { const up = [B(0, 0, 18, 12, 4.8, 12)], c = cols([1, 8.7, 16.4], [1, 10.4], 4.8, 0.6), cut = [B(0, 0, 18, 5, 4.8, 12), B(0, 5, 6, 7, 4.8, 12), B(13, 5, 5, 7, 4.8, 12), B(6, 5, 7, 7, 4.8, 8.4)];
      return [
        ['시작: 한 덩어리', { solids: base() }],
        ['들어올리기: 1층을 비운다', { solids: [...Z(up), ...c], ghost: [B(0, 0, 18, 12, 0, 4.8)] }],
        ['파내기: 위에 옥상 뜰', { solids: [...cut, ...c], ghost: [B(6, 5, 7, 7, 8.4, 12)] }],
        ['다 된 꼴', { solids: M([...cut, ...c]) }],
      ]; },
    K8: () => { const zig = [B(3, 2, 12, 8, 0, 4), B(1.5, 1, 15, 10, 4, 8), B(0, 0, 18, 12, 8, 12), B(-1.5, -1, 21, 14, 12, 16)], sunk = [P(rect(-1.5, -5, 19.5, -1), -3, 0)];
      return [
        ['시작: 한 덩어리', { solids: [B(0, 0, 18, 12, 0, 16)] }],
        ['굵기 바꾸기: 위로 넓힌다', { solids: Z(zig), ghost: [B(0, 0, 18, 12, 0, 16)] }],
        ['파내기: 내민 몸 아래 마당', { solids: zig, ghost: sunk }],
        ['다 된 꼴', { solids: M(zig) }],
      ]; },
    K9: () => { const gnd = [[-4, -4], [26, -4], [26, 18], [-4, 18]], low = ring(0, 0, 22, 14, 4, -8, 0), top = [B(0, 0, 22, 14, -8, 0)];
      return [
        ['시작: 땅 위 덩어리', { solids: [B(0, 0, 22, 14, 0, 8)], ground: gnd }],
        ['묻기: 땅 아래로', { solids: Z([B(0, 0, 22, 14, -8, -0.01)]), ground: gnd, ghost: [B(0, 0, 22, 14, 0, 8)] }],
        ['중정 파기: 위를 연다', { solids: Z(low), ground: gnd, ghost: [B(4, 4, 14, 6, -8, 0)] }],
        ['다 된 꼴', { solids: M(low), ground: gnd }],
      ]; },
    K10: () => { const a = B(0, 0, 7, 12, 0, 18), b = B(13, 0, 7, 12, 0, 18), br = [B(7, 3, 6, 5, 10.8, 14.4)];
      return [
        ['시작: 한 덩어리', { solids: [B(0, 0, 20, 12, 0, 18)] }],
        ['벌리기: 두 채로', { solids: Z([a, b]), ghost: [B(7, 0, 6, 12, 0, 18)] }],
        ['다리로 잇기', { solids: [a, b, ...Z(br)] }],
        ['다 된 꼴', { solids: M([a, b, ...br]) }],
      ]; },
    K11: () => { const ax = [[-6, 6], [30, 6]], bar = B(-6, 2, 36, 8, 0, 6), roof = vault(-6, 2, 30, 6, 3, 8);
      const roofX = xprism(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [-6 + 36 * t, 2, 6 + 3.5 * Math.sin(Math.PI * t)]; }).concat([[30, 2, 6], [-6, 2, 6]]).slice(0, 13).concat([[30, 2, 6]]), [0, 8, 0], { smooth: true });
      void roof; const st = [-6, 6, 18].map((x) => B(x, 10, 4, 6, 0, 4.8));
      return [
        ['시작: 축 하나', { ground: [[-8, -1], [32, -1], [32, 13], [-8, 13]], axes: [axisLine(ax, 0)] }],
        ['늘이기: 긴 몸', { solids: Z([bar]) }],
        ['지붕 꼴: 축을 따라 한 곡면', { solids: [bar, ...Z([roofX])] }],
        ['갈래 뻗기: 같은 축에서', { solids: [bar, roofX, ...Z(st)] }],
      ]; },
  };
  return S[id]();
}

// ── 지저분함 시험(pick.html). 같은 땅 15 × 20 m, 남쪽(y 가 작은 쪽)이 길
export const S15 = rect(0, 0, 15, 20);
const SKEW = [[0, 0], [15, -3.2], [15, 20], [0, 20]]; // 남쪽 길이 12° 비스듬한 땅
const pod = (h = 4.8) => B(1.5, 3, 12, 15, 0, h);
const tower = (o = {}) => { const { dx = 0, dy = 0, w = 9, d = 9, z0 = 4.8, z1 = 15.6, a = 0 } = o; const f = rect(1.5 + dx, 9 + dy, 1.5 + dx + w, 9 + dy + d); return P(a ? rot(f, a, [1.5 + dx + w / 2, 9 + dy + d / 2]) : f, z0, z1); };
const tRoof = (o = {}) => { const { dx = 0, dy = 0, w = 9, d = 9, z = 15.6, h = 3.2, rx = 0 } = o; return gable(1.5 + dx + rx, 9 + dy, 1.5 + dx + w + rx, 9 + dy + d, z, h, 'y'); };
const podHole = (h = 4.8, x = 6, w = 3) => [B(1.5, 3, x - 1.5, 15, 0, h), B(x + w, 3, 13.5 - x - w, 15, 0, h), B(x, 3, w, 15, 3.6, h)];
const canti = (o = {}) => { const { dx = 0, dy = 0, z0 = 12, z1 = 15.6, w = 9 } = o; return B(1.5 + dx, 6 + dy, w, 3, z0, z1); };
const conflictRoof = (z = 15.6) => [gable(1.5, 9, 6, 18, z, 2.6, 'y'), P(rect(6, 9, 10.5, 18), z, z + 4, { plane: [0.5, -0.2, z + 0.6] })];
const bars = (h = 10.8) => [3, 9, 15].map((y) => B(1.5, y, 12, 4, 0, h));
const barRoofs = (h = 10.8) => [3, 9, 15].map((y) => gable(1.5, y, 13.5, y + 4, h, 2.2, 'x'));
const bridges = () => [B(6, 7, 3, 2, 3.6, 7.2), B(6, 13, 3, 2, 3.6, 7.2)];

// rules: 맞춘 선 / 까닭 / 자리 / 주종. n: 조작 수. series: 같은 갈래의 조작 수 시험 또는 하나 바꾼 것
export const PICKS = [
  { id: 1, n: 1, series: '수 A', change: '없음', ops: '기단과 탑', rules: '○○○○', solids: () => [pod(), tower()] },
  { id: 2, n: 2, series: '수 A', change: '없음', ops: '기단과 탑, 지붕 꼴(박공)', rules: '○○○○', solids: () => [pod(), tower(), tRoof()] },
  { id: 3, n: 3, series: '수 A', change: '없음', ops: '기단과 탑, 지붕 꼴, 뚫기(1층 통로)', rules: '○○○○', solids: () => [...podHole(), tower(), tRoof()] },
  { id: 4, n: 4, series: '수 A', change: '없음', ops: '기단과 탑, 지붕 꼴, 뚫기, 내밀기(탑 위층을 길 쪽으로)', rules: '○○○○', solids: () => [...podHole(), tower(), tRoof(), canti()] },
  { id: 5, n: 1, series: '수 B', change: '없음', ops: '나란히 놓기', rules: '○○○○', solids: () => bars() },
  { id: 6, n: 2, series: '수 B', change: '없음', ops: '나란히 놓기, 지붕 꼴(동마다 박공)', rules: '○○○○', solids: () => [...bars(), ...barRoofs()] },
  { id: 7, n: 3, series: '수 B', change: '없음', ops: '나란히 놓기, 지붕 꼴, 다리로 잇기', rules: '○○○○', solids: () => [...bars(), ...barRoofs(), ...bridges()] },
  { id: 8, n: 4, series: '수 B', change: '없음', ops: '나란히 놓기, 지붕 꼴, 다리로 잇기, 들어올리기(앞 동 1층)', rules: '○○○○', solids: () => [B(1.5, 3, 12, 4, 3.6, 10.8), ...cols([1.5, 7.25, 13], [3, 6.5], 3.6), ...bars().slice(1), ...barRoofs(), ...bridges()] },
  { id: 9, n: 2, series: '하나 바꿈', change: '맞춘 선 어김', ops: '기단과 탑, 지붕 꼴', rules: '×○○○', solids: () => [B(1.5, 3, 12, 15, 0, 5.3), tower({ dx: 0.7, dy: -0.6, w: 8.4, z0: 5.3, z1: 15.1 }), tRoof({ dx: 0.7, dy: -0.6, w: 8.4, z: 15.1, rx: 0.8 })] },
  { id: 10, n: 4, series: '하나 바꿈', change: '맞춘 선 어김', ops: '기단과 탑, 지붕 꼴, 뚫기, 내밀기', rules: '×○○○', solids: () => [B(1.5, 3, 4.1, 15, 0, 5.3), B(8.7, 3, 4.8, 15, 0, 5.3), B(5.6, 3, 3.1, 15, 3.9, 5.3), tower({ dx: 0.7, dy: -0.6, w: 8.4, z0: 5.3, z1: 15.1 }), tRoof({ dx: 0.7, dy: -0.6, w: 8.4, z: 15.1, rx: 0.8 }), canti({ dx: -0.6, dy: -0.9, z0: 11.3, z1: 14.6, w: 9.9 })] },
  { id: 11, n: 2, series: '하나 바꿈', change: '까닭 없음(네모난 땅에서 탑만 돌림)', ops: '기단과 탑, 지붕 꼴', rules: '○×○○', solids: () => [pod(), tower({ a: 12 }), ...rotRoof(12)] },
  { id: 12, n: 4, series: '하나 바꿈', change: '까닭 없음(네모난 땅에서 탑만 돌림)', ops: '기단과 탑, 지붕 꼴, 뚫기, 내밀기', rules: '○×○○', solids: () => [...podHole(), tower({ a: 12 }), ...rotRoof(12), P(rot(rect(1.5, 6, 10.5, 9), 12, [6, 13.5]), 12, 15.6)] },
  { id: 13, n: 2, series: '하나 바꿈', change: '까닭 있음(비스듬한 길에 맞춰 탑을 돌림)', ops: '기단과 탑, 지붕 꼴', rules: '○○○○', ground: SKEW, solids: () => [pod(), tower({ a: -12 }), ...rotRoof(-12)] },
  { id: 14, n: 2, series: '하나 바꿈', change: '자리 다툼(한 지붕에 박공과 들린 외쪽)', ops: '지붕 꼴(박공), 끌어올리기', rules: '○○×○', solids: () => [B(1.5, 9, 9, 9, 0, 15.6), ...conflictRoof()] },
  { id: 15, n: 4, series: '하나 바꿈', change: '자리 다툼(탑 지붕에 박공과 들린 외쪽)', ops: '기단과 탑, 지붕 꼴, 뚫기, 끌어올리기', rules: '○○×○', solids: () => [...podHole(), tower(), ...conflictRoof()] },
  { id: 16, n: 2, series: '하나 바꿈', change: '크기 비슷(기단과 탑이 거의 같은 크기)', ops: '기단과 탑, 지붕 꼴', rules: '○○○×', solids: () => [B(1.5, 3, 12, 15, 0, 7.2), tower({ dx: 0.6, dy: -4.6, w: 11, d: 13.6, z0: 7.2, z1: 14.4 }), tRoof({ dx: 0.6, dy: -4.6, w: 11, d: 13.6, z: 14.4, h: 3.6 })] },
  { id: 17, n: 4, series: '하나 바꿈', change: '크기 비슷(기단과 탑이 거의 같은 크기)', ops: '기단과 탑, 지붕 꼴, 뚫기, 내밀기', rules: '○○○×', solids: () => [B(1.5, 3, 4.5, 15, 0, 7.2), B(9, 3, 4.5, 15, 0, 7.2), B(6, 3, 3, 15, 3.6, 7.2), tower({ dx: 0.6, dy: -4.6, w: 11, d: 13.6, z0: 7.2, z1: 14.4 }), tRoof({ dx: 0.6, dy: -4.6, w: 11, d: 13.6, z: 14.4, h: 3.6 }), B(2.1, 1.4, 11, 2, 10.8, 14.4)] },
];
// 돌린 탑 위의 박공(탑과 같은 각)
function rotRoof(a) { const c = [6, 13.5], f = rot(rect(1.5, 9, 10.5, 18), a, c); const mid = rot([[6, 9], [6, 18]], a, c); return [xprism([[...f[0], 15.6], [...f[1], 15.6], [...mid[0], 18.8]], [f[3][0] - f[0][0], f[3][1] - f[0][1], 0])]; }
export const PICK_ORDER = [6, 11, 3, 16, 9, 1, 14, 8, 13, 4, 17, 5, 10, 15, 2, 12, 7];
