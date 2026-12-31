// 이 태도 전체를 말하는 도판: F12(벽 단면 견주기), F13(두께를 보이는 네 방법)
import { box, openBox, wall, lines, stepFigure } from './facade.mjs';
const B = (x, y, w, h, role = 'cut') => ({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role }), T = (at, text, anchor = 'middle', size = 's') => ({ kind: 'text', at, text, anchor, size }), D = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, text });
const G = 1.0, HH = 3.6; const row = (list) => { let x = 1.6; const s = []; for (const [name, d, val, kind] of list) {
  if (kind === 'wall') s.push(B(x, G, d, HH)); else if (kind === 'beam') s.push(B(x, G + 1.6, d, 2)); else { s.push(B(x, G, d, 0.5), B(x, G + HH - 0.5, d, 0.5), B(x + d - 0.1, G + 0.5, 0.1, HH - 1, 'opening')); }
  s.push(D([x, G + HH], [x + d, G + HH], 0.3, val), T([x + d / 2, G - 0.55], name)); x += d + 2.2; } s.push({ kind: 'polyline', points: [[0.3, G], [x - 0.6, G]], role: 'note' }); return { shapes: s, width: x - 0.2, height: G + HH + 1.1 }; };
export const F12 = { id: 'F12', view: 'section', units: 'm', wide: true, caption: '무거운 벽들의 단면을 같은 축척으로 나란히 놓은 것(한 층 3.6 m 로 맞춤). (a) 벽 자체의 두께: 0.3 ~ 1.1 m. (b) 벽은 얇아도 유리를 깊이 물려 파낸 깊이가 두께 노릇을 하는 것: 2.4 ~ 4 m. "어림"이 붙지 않은 콜룸바(벽 두께)와 카하 그라나다(격자 깊이)만 자료의 숫자이고, 나머지는 기억에 기댄 값이라 견줌의 방향만 본다 [C17, C36, C50].', panels: [
  { title: '벽 자체의 두께', ...row([['트러플', 1, '1 어림', 'wall'], ['폴리', 1.1, '1.1 어림', 'wall'], ['콜룸바', 0.6, '0.60', 'wall'], ['바르딜', 0.3, '0.3 어림', 'wall']]) },
  { title: '파낸 깊이가 두께 노릇', ...row([['UC', 4, '4 어림', 'rec'], ['카하 그라나다', 3, '3.0', 'rec'], ['알카세르', 2.4, '2.4 어림', 'rec']]) }] };
const W = 7, HT = 4.4, TT = 1.1;
const solid = () => box(0, 0, W, TT, 0, HT);
const brick = () => { const L = []; for (let i = 1; i < 15; i++) { const z = i * 0.29; L.push([[0, 0, z], [W, 0, z]], [[0, 0, z], [0, TT, z]]); for (let x = 0.3 + (i % 2) * 0.5; x < W; x += 1) L.push([[x, 0, z], [x, 0, Math.min(z + 0.29, HT)]]); } return lines(L, 'beyond'); };
export const F13 = stepFigure('F13', '같은 벽(7 × 4.4 m, 두께 1.1 m)에 두께를 보이는 네 가지 방법. 차례가 아니라 견줌이다. (a) 구멍을 내고 유리를 안쪽 끝까지 물린다(이노베이션 센터, 카하 그라나다). (b) 벽을 두 겹으로 벌려 그 속을 쓴다(카사 폴리). (c) 쌓은 켜를 그대로 드러낸다(콜룸바, 발스, 닝보). (d) 끝을 잘라 단면을 보인다(더 트러플). 우리 해석을 그린 도식이고 치수는 예다 [C62].', [
  ['깊이 물리기', [openBox(0, 0, W, TT, 0, HT, { S: [{ u: 2.2, z: 0.9, w: 2.6, h: 2.4, depth: 0.95 }], tone: 'zone' })]],
  ['벽 속 비우기', [{ tone: 'zone', faces: wall([0, 0], [W, 0], 0, HT, [{ u: 2.2, z: 0.9, w: 2.6, h: 2.4, depth: 1.1 }]).faces }, ...[[0, 0, W, 0.22], [0, TT - 0.22, W, 0.22], [0, 0.001, 0.22, TT - 0.001], [W - 0.22, 0.001, 0.22, TT - 0.001]].map(([x, y, w, d]) => box(x, y + (y ? 0 : 0.001), w, d, y || x ? 0 : HT - 0.01, HT, { tone: 'zone' })), box(0.22, 0.22, W - 0.44, TT - 0.44, 0, 2.6)]],
  ['켜를 드러내기', [{ ...solid(), tone: 'zone' }, brick()]],
  ['자른 면 보이기', [box(0, 0, W, TT, 0, HT), { faces: [{ pts: [[-0.01, TT, 0], [-0.01, 0, 0], [-0.01, 0, HT], [-0.01, TT, HT]] }], tone: 'zone' }]]]);
F13.flow = false;
export const ALL = [F12, F13];
