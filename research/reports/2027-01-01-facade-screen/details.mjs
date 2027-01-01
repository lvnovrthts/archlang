// 한 칸 크게(F10, F11). 입면·단면·평면을 같은 축척으로, 단면은 입면과 층 높이가 맞고 평면은 입면과 폭·좌우가 맞는다.
import { DCAP } from './captions.mjs';
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const pg = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: R(x0, y0, x1, y1), role });
const ln = (pts, role) => ({ kind: 'polyline', points: pts, role });
const tx = (x, y, text, anchor = 'middle') => ({ kind: 'text', at: [x, y], text, size: 's', anchor });
const dm = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, text });
const lead = (a, b) => ln([a, b], 'note');
const range = (n) => Array.from({ length: n }, (_, i) => i);
const W = 4.6, H = 7.4;

// F10 디올: 높은 층 하나 + 아래 낮은 층의 끝. 유리 3 m 한 장
const x0 = 0.8, bay = 3, z0 = 1.5, z1 = 6.1, sb = 0.45; // 바닥판 z0-sb~z0, z1-sb~z1 (어림)
const wave = (s, d = 0.16, p = 0.75) => 0.5 + d * Math.sin((s / p) * Math.PI * 2); // 유리에서 안으로 잰 거리
const folds = range(9).map((i) => x0 + (i * bay) / 8);
const dior = {
  id: 'F10', view: 'section', units: 'm', wide: true, caption: DCAP[0], panels: [
    { title: '입면', width: W, height: H, shapes: [
      pg(x0, z0 - sb, x0 + bay, z0, 'mass'), pg(x0, z1 - sb, x0 + bay, z1, 'mass'), pg(x0, z0, x0 + bay, z1 - sb, 'space'), pg(x0, z1, x0 + bay, z1 + 0.5, 'space'), pg(x0, z0 - sb - 0.5, x0 + bay, z0 - sb, 'space'),
      ...folds.slice(1, -1).flatMap((x) => [ln([[x, z0], [x, z1 - sb]], 'beyond'), ln([[x, z1], [x, z1 + 0.5]], 'beyond'), ln([[x, z0 - sb - 0.5], [x, z0 - sb]], 'beyond')]), ...range(40).map((i) => x0 + 0.04 + i * 0.075).filter((x) => x < x0 + bay).map((x) => ln([[x, z0 + 0.02], [x, z1 - sb - 0.02]], 'grid')),
      ln([[x0, z0 - sb - 0.5], [x0, z1 + 0.5]], 'cut'), ln([[x0 + bay, z0 - sb - 0.5], [x0 + bay, z1 + 0.5]], 'cut'), dm([x0, z1 + 0.5], [x0 + bay, z1 + 0.5], 0.1, '유리 한 장 3 (어림)')] },
    { title: '단면(왼쪽이 길)', width: W, height: H, shapes: [
      pg(1.02, z0 - sb, W - 0.1, z0, 'cut'), pg(1.02, z1 - sb, W - 0.1, z1, 'cut'), pg(1.5, z0, W - 0.1, z1 - sb, 'space'), ln([[0.96, z0 - sb - 0.5], [0.96, z1 + 0.5]], 'cut'), pg(1.36, z0, 1.42, z1 - sb, 'zone'), ln([[1.62, z0], [1.62, z1 - sb]], 'beyond'), ln([[1.3, z0], [1.3, z1 - sb]], 'beyond'), pg(1.36, z1, 1.42, z1 + 0.5, 'zone'), pg(1.36, z0 - sb - 0.5, 1.42, z0 - sb, 'zone'),
      ln([[2.75, z0], [2.75, z1 - sb]], 'beyond'), ln([[3.1, z0], [3.1, z1 - sb]], 'beyond'), dm([0.96, 0.55], [1.39, 0.55], -0.05, '사이 0.5 (어림)'), tx(0.1, 4.6, '유리', 'start'), lead([0.55, 4.6], [0.95, 4.6]), tx(1.75, 3.5, '아크릴', 'start'), lead([1.42, 3.5], [1.7, 3.5]), tx(3.25, 2.6, '기둥', 'start'), tx(3.4, z1 - sb / 2, '바닥판')] },
    { title: '평면(아래가 길)', width: W, height: H, shapes: [
      pg(x0, 2.45, x0 + bay, 5.4, 'space'), ln([[x0, 2.0], [x0 + bay, 2.0]], 'cut'), ...[x0, x0 + bay].map((x) => pg(x - 0.02, 1.9, x + 0.02, 2.1, 'cut')), ln([[x0, 2.06], [x0 + bay, 2.06]], 'beyond'),
      ln(range(97).map((i) => { const s = (i * bay) / 96; return [x0 + s, 2.0 + wave(s)]; }), 'accent'), { kind: 'circle', at: [x0 + 1.5, 3.8], r: 0.18, role: 'cut' }, tx(x0 + 1.5, 4.25, '기둥'), tx(x0 + 1.5, 3.0, '주름진 아크릴'), tx(x0 + 1.5, 1.6, '평평한 유리'), tx(x0 + 1.5, 5.0, '매장'), dm([x0 + 0.1875, 0.95], [x0 + 0.9375, 0.95], -0.1, '주름 0.75 (어림)')] },
  ] };

// F11 메탈 셔터 하우스: 두 층 높이 거실 한 칸. 셔터 4.9 × 6.1 m, 유리문까지 1.7 m, 바닥판 0.2 m 는 기사의 피트를 옮긴 값
const Wm = 8.2, Hm = 9.2, q0 = 1.9, q1 = q0 + 6.1, bx = 1.6, bm = 4.9, half = q0 + 3.0, gx = 0.9, dx = gx + 1.68, dn = q0 + 2.3; // dn = 반쯤 내린 셔터 끝
const slats = (x0, x1, a, b, st = 0.2) => range(Math.floor((b - a) / st)).map((i) => ln([[x0, b - i * st], [x1, b - i * st]], 'zone'));
const shutter = {
  id: 'F11', view: 'section', units: 'm', wide: true, caption: DCAP[1], panels: [
    { title: '입면(셔터를 반쯤 내림)', width: Wm, height: Hm, shapes: [
      pg(bx, q0 - 0.2, bx + bm, q0, 'mass'), pg(bx, q1, bx + bm, q1 + 0.2, 'mass'), pg(bx, q0, bx + bm, q1, 'space'), pg(bx, dn, bx + bm, q1, 'zone'), ...slats(bx, bx + bm, dn, q1), ln([[bx + bm / 2, q0], [bx + bm / 2, dn]], 'beyond'), ln([[bx, q0 + 1.05], [bx + bm, q0 + 1.05]], 'beyond'),
      ln([[bx, q0 - 0.7], [bx, q1 + 0.5]], 'beyond'), ln([[bx + bm, q0 - 0.7], [bx + bm, q1 + 0.5]], 'beyond'), dm([bx, q0 - 0.7], [bx + bm, q0 - 0.7], -0.15, '4.9'), dm([bx, q0], [bx, q1], 0.35, '6.1'), tx(bx + bm / 2, q0 + 4.2, '구멍 뚫린 셔터'), tx(bx + bm / 2, q0 + 0.55, '난간 뒤로 거실이 보임')] },
    { title: '단면(왼쪽이 길)', width: Wm, height: Hm, shapes: [
      pg(gx - 0.05, q0 - 0.2, Wm - 0.2, q0, 'cut'), pg(gx - 0.05, q1, Wm - 0.2, q1 + 0.2, 'cut'), pg(dx + 0.06, q0, Wm - 0.2, q1, 'space'), pg(gx - 0.05, q1 - 0.45, gx + 0.4, q1, 'cut'), pg(gx, dn, gx + 0.07, q1 - 0.45, 'zone'), pg(gx + 0.12, q0, gx + 0.16, q0 + 1.05, 'cut'),
      pg(dx, half + 0.05, dx + 0.08, q1, 'cut'), pg(dx, q0, dx + 0.08, half - 0.05, 'cut'), { kind: 'circle', at: [dx + 0.04, half], r: 0.09, role: 'accent' }, dm([gx, q0 - 0.7], [dx, q0 - 0.7], -0.15, '1.7'),
      tx(dx + 0.5, half, '접히는 돌쩌귀', 'start'), lead([dx + 0.14, half], [dx + 0.45, half]), tx(dx + 0.5, q0 + 4.8, '두 쪽 유리문', 'start'), lead([dx + 0.1, q0 + 4.8], [dx + 0.45, q0 + 4.8]), tx(gx + 0.85, q0 + 0.5, '베란다'), tx(5.6, q0 + 1.4, '두 층 높이 거실')] },
    { title: '평면(아래가 길)', width: Wm, height: Hm, shapes: [
      pg(bx, 4.35, bx + bm, 8.2, 'space'), pg(bx, 2.6, bx + bm, 4.27, 'beyond'), pg(bx, 2.6, bx + bm, 2.67, 'zone'), ln([[bx, 2.78], [bx + bm, 2.78]], 'opening'), pg(bx, 4.27, bx + bm, 4.35, 'cut'), ...[bx, bx + bm].map((x) => pg(x - 0.12, 2.6, x + 0.12, 8.2, 'cut')), tx(bx + bm / 2, 6.3, '거실'), tx(bx + bm / 2, 3.5, '베란다 깊이 1.7'), tx(bx + bm / 2, 2.1, '셔터'), tx(bx + bm / 2, 4.75, '유리문')] },
  ] };
export const DETAILS = [dior, shutter];
