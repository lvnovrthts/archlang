// #171 시험 매스: 시작 도형 다섯, 축을 먼저 긋는 세 시험(ㄷ자·가지·곡선), 정돈 규칙의 짝, 고르는 화면의 열여섯 안.
// 좌표 m, x 동쪽 y 북쪽(남쪽이 길). 치수는 우리가 정한 예시다.
import { band } from './mass.mjs';
import { P, B, rect, rot, Z, arc } from './ops.mjs';
import { xprism } from './mass.mjs';
import { axisLine } from './draw.mjs';

// ── 시작 도형 다섯(땅 20 × 14 m)
const SITE0 = rect(0, 0, 20, 14);
export const STARTS = [
  ['땅에 맞춘 덩어리', { solids: Z([B(1, 1, 18, 12, 0, 12)]), ground: SITE0 }],
  ['격자와 판', { solids: Z([...[3.6, 7.2, 10.8].map((z) => B(1, 1, 18, 12, z - 0.5, z)), ...[1, 7, 13, 18.5].flatMap((x) => [1, 6.75, 12.5].map((y) => B(x, y, 0.5, 0.5, 0, 10.3)))]), ground: SITE0 }],
  ['쓰임별 덩어리', { solids: Z([B(1, 1, 9, 12, 0, 7.2), B(10, 5, 9, 8, 0, 14.4), B(10, 1, 4, 4, 0, 16.2)]), ground: SITE0 }],
  ['축·흐름 선', { solids: Z([P(band([[1, 4], [12, 4], [19, 10]], 6), 0, 3.6)]), ground: SITE0, axes: [axisLine([[1, 4], [12, 4], [19, 10]], 3.6)] }],
  ['점과 틈', { solids: Z([B(1, 1, 5, 5, 0, 7.2), B(8, 1.5, 4.5, 5, 0, 10.8), B(14.5, 1, 4.5, 5.5, 0, 7.2), B(2, 8, 6, 5, 0, 10.8), B(10.5, 8.5, 5, 4.5, 0, 7.2)]), ground: SITE0 }],
];

// ── 축을 먼저 긋고 몸통을 입히는 세 시험. 네 칸: (a) 축 (b) 폭 한 층 (c) 높이 (d) 큰 조작 하나
export function axisTests() {
  const out = [];
  { // ㄷ자: 24 × 30 m(720 m²), 남쪽이 길. 날개 폭 6.5 m, 3층
    const site = rect(0, 0, 24, 30), ax = [[3.25, 3], [3.25, 26.75], [20.75, 26.75], [20.75, 3]], f = band(ax, 6.5);
    out.push({ key: 'ㄷ', site, title: 'ㄷ자', area: 720, h: 10.8, gap: 24 - 13, steps: [
      ['축 긋기', { ground: site, axes: [axisLine(ax, 0)] }],
      ['폭 6.5 m 입히기', { solids: Z([P(f, 0, 3.6)]), ground: site, axes: [axisLine(ax, 3.6)] }],
      ['3층 높이', { solids: Z([P(f, 0, 10.8)]), ground: site }],
      ['북쪽 몸통만 한 층 더', { solids: [P(f, 0, 10.8), ...Z([B(0, 23.5, 24, 6.5, 10.8, 14.4)])], ground: site }],
    ], final: () => [P(f, 0, 10.8), B(0, 23.5, 24, 6.5, 10.8, 14.4)] });
  }
  { // 가지: 36 × 24 m(864 m²). 등뼈는 북쪽, 가지 둘은 남쪽으로. 폭 7 m
    const site = rect(0, 0, 36, 24), sp = [[0, 19], [36, 19]], b1 = [[7, 19], [7, 3]], b2 = [[29, 19], [29, 3]];
    const S = band(sp, 7), L1 = band(b1, 7), L2 = band(b2, 7);
    out.push({ key: '가지', site, title: '가지', area: 864, h: 7.2, gap: 29 - 7 - 7, steps: [
      ['축 긋기(등뼈 + 가지 둘)', { ground: site, axes: [axisLine(sp, 0), axisLine(b1, 0), axisLine(b2, 0)] }],
      ['폭 7 m 입히기', { solids: Z([P(S, 0, 3.6), P(L1, 0, 3.6), P(L2, 0, 3.6)]), ground: site, axes: [axisLine([[3.5, 19], [32.5, 19]], 3.6), axisLine([[7, 15.5], [7, 3]], 3.6), axisLine([[29, 15.5], [29, 3]], 3.6)] }],
      ['3층 높이', { solids: Z([P(S, 0, 10.8), P(L1, 0, 10.8), P(L2, 0, 10.8)]), ground: site }],
      ['가지만 한 층 낮추기', { solids: [P(S, 0, 10.8), ...Z([P(L1, 0, 7.2), P(L2, 0, 7.2)])], ground: site }],
    ], final: () => [P(S, 0, 10.8), P(L1, 0, 7.2), P(L2, 0, 7.2)] });
  }
  { // 곡선: 30 × 24 m(720 m²), 남쪽 길이 R 48 m 로 굽는다(#27 의 경로, #34 의 원호 띠). 폭 8 m, 4층
    const site = [...arc(15, -42, 46, 109.5, 70.5, 12).map(([x, y]) => [x, y]), [30, 24], [0, 24]];
    const ax = arc(15, -42, 51, 105.5, 74.5, 12), f = band(ax, 8);
    out.push({ key: '곡선', site, title: '곡선', area: null, h: 14.4, gap: null, steps: [
      ['길을 따라 굽은 축(경로)', { ground: site, axes: [axisLine(ax, 0)] }],
      ['폭 8 m 입히기', { solids: Z([P(f, 0, 3.6, { smooth: true })]), ground: site, axes: [axisLine(ax, 3.6)] }],
      ['4층 높이', { solids: Z([P(f, 0, 14.4, { smooth: true })]), ground: site }],
      ['서쪽 끝을 낮추기(지붕 하나)', { solids: Z([P(f, 0, 16, { smooth: true, plane: [0.2, 0, 9.5] })]), ground: site }],
    ], final: () => [P(f, 0, 16, { plane: [0.2, 0, 9.5] })] });
  }
  return out;
}

// ── 300 m² 근생(15 × 20 m, 남쪽 길) 열여섯 안. rules: 지키는 규칙(선·까닭·주종·하나), tag: 짝 그림에 쓰는 이름
const S15 = rect(0, 0, 15, 20);
const body = (h = 14.4) => B(1.5, 8, 12, 10, 0, h);
export const PICKS = [
  { id: 1, name: '본체에 맞춘 덧붙이기', ops: '덧붙이기', keep: '선 맞춤', rules: 'YYYY', ground: S15, solids: () => [body(), ...Z([B(1.5, 3, 6, 5, 0, 7.2)])] },
  { id: 2, name: '조금 어긋난 덧붙이기', ops: '덧붙이기', keep: '선 맞춤 어김', rules: 'N?YY', ground: S15, solids: () => [body(), ...Z([B(2.2, 2.6, 5.3, 5.4, 0, 8.1)])] },
  { id: 3, name: '비스듬한 길에 맞춰 돌린 몸통', ops: '늘이기', keep: '어긋냄의 까닭', rules: 'YYYY', ground: [[0, 0], [15, -3], [15, 20], [0, 20]], solids: () => Z([P(rot(rect(1, 2.5, 13.6, 13.5), -11.31, [0, 0]), 0, 14.4)]) },
  { id: 4, name: '까닭 없이 돌려 꽂은 상자', ops: '맞물리기', keep: '어긋냄의 까닭 어김', rules: 'YNNN', ground: S15, solids: () => [body(), ...Z([P(rot(rect(3, 3, 12, 11), 17, [7.5, 7]), 7.2, 10.8)])] },
  { id: 5, name: '큰 몸통과 작은 코어', ops: '코어 내놓기', keep: '주와 종', rules: 'YYYY', ground: S15, solids: () => [B(1.5, 5, 10, 13, 0, 14.4), ...Z([B(11.5, 12, 3, 4, 0, 16.2)])] },
  { id: 6, name: '비슷한 두 덩어리의 다툼', ops: '맞물리기', keep: '주와 종 어김', rules: 'Y-NY', ground: S15, solids: () => [B(1.5, 7, 8, 11, 0, 12.6), ...Z([B(6.5, 3, 7, 11, 0, 14.4)])] },
  { id: 7, name: '작은 중정 하나', ops: '중정 파기', keep: '큰 생각 하나', rules: 'Y-YY', ground: S15, solids: () => Z([B(1.5, 4, 12, 4.5, 0, 10.8), B(1.5, 13.5, 12, 4.5, 0, 10.8), B(1.5, 8.5, 3.5, 5, 0, 10.8), B(10, 8.5, 3.5, 5, 0, 10.8)]) },
  { id: 8, name: '중정·비틀기·기울이기·내밀기를 한꺼번에', ops: '중정 파기, 비틀기, 기울이기, 내밀기', keep: '큰 생각 하나 어김', rules: 'NNNN', ground: S15, solids: () => [B(1.5, 6, 12, 12, 0, 7.2), ...Z([P(rot(rect(1.5, 6, 13.5, 18), 12, [7.5, 12]), 7.2, 10.8), P(rect(1.5, 6, 13.5, 18), 10.8, 14.4, { top: rect(3.5, 6, 15.5, 18) }), B(-2.5, 8, 4, 5, 3.6, 7.2)])] },
  { id: 9, name: '1층을 비우고 길 쪽으로 내밀기', ops: '들어올리기, 내밀기', keep: '함께 서는 짝', rules: 'Y-YY', ground: S15, solids: () => [...Z([B(1.5, 3, 12, 15, 3.6, 14.4)]), ...[2, 7.25, 12.5].flatMap((x) => [8, 17.5].map((y) => B(x, y, 0.5, 0.5, 0, 3.6)))] },
  { id: 10, name: '박공 하나', ops: '지붕 꼴 정하기', keep: '면 하나만', rules: 'YYYY', ground: S15, solids: () => [B(1.5, 6, 12, 12, 0, 10.8), ...Z([xprism([[1.5, 6, 10.8], [13.5, 6, 10.8], [7.5, 6, 15.2]], [0, 12, 0])])] },
  { id: 11, name: '길 쪽 입면만 굽이', ops: '겉 굽이기', keep: '면 하나만', rules: 'YYYY', ground: S15, solids: () => { const w = Array.from({ length: 13 }, (_, i) => [1.5 + i, 4.4 + 0.9 * Math.sin((2 * Math.PI * i) / 6)]); return [B(1.5, 5.5, 12, 12.5, 0, 14.4), ...Z([P([...w, [13.5, 5.5], [1.5, 5.5]], 0, 14.4, { smooth: true })])]; } },
  { id: 12, name: '굽은 몸과 물러난 꼭대기', ops: '휘기, 물러나기', keep: '함께 서는 짝', rules: 'YYYY', ground: S15, solids: () => { const ax = arc(7.5, -22, 30, 112, 68, 10); return [P(band(ax, 7), 0, 10.8, { smooth: true }), ...Z([P(band(arc(7.5, -22, 32, 108, 72, 8), 4), 10.8, 14.4, { smooth: true })])]; } },
  { id: 13, name: '같은 높이로 흩은 네 채', ops: '흩어 놓기', keep: '선 맞춤', rules: 'YYYY', ground: S15, solids: () => Z([B(1, 3, 6, 6, 0, 10.8), B(9, 3, 5, 6, 0, 10.8), B(1, 11, 5, 7, 0, 10.8), B(8, 11, 6, 7, 0, 10.8)]) },
  { id: 14, name: '높이·방향이 제각각인 네 채', ops: '흩어 놓기', keep: '선 맞춤 어김', rules: 'NN?N', ground: S15, solids: () => Z([P(rect(1, 3, 7, 9), 0, 5.4), P(rot(rect(9, 3, 14, 9), 9, [11.5, 6]), 0, 12.6), P(rot(rect(1, 11, 6, 18), -14, [3.5, 14.5]), 0, 8.3), P(rot(rect(8, 11, 14, 18), 22, [11, 14.5]), 0, 15.3)]) },
  { id: 15, name: '한 모서리만 들어 올린 지붕', ops: '끌어올리기', keep: '면 하나만', rules: 'YYYY', ground: S15, solids: () => Z([P(rect(1.5, 5, 13.5, 18), 0, 16, { plane: [0.2, 0.35, 5.5] })]) },
  { id: 16, name: '층마다 아무렇게나 엇갈림', ops: '엇갈려 쌓기', keep: '어긋냄의 까닭 어김', rules: 'NNNN', ground: S15, solids: () => Z([[1.5, 6, 0], [3.4, 4.6, 7], [0.4, 7.8, -6], [2.6, 8.4, 11]].map(([x, y, a], k) => P(rot(rect(x, y, x + 11, y + 10), a, [x + 5.5, y + 5]), k * 3.6, k * 3.6 + 3.6))) },
];
// 고르는 화면에 보이는 차례(규칙이 짐작되지 않게 섞었다)
export const PICK_ORDER = [7, 2, 13, 4, 9, 16, 1, 11, 6, 15, 3, 14, 5, 10, 8, 12];
