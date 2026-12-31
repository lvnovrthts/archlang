// 이 태도 전체를 말하는 도판: F12(깊이 견주기), F13(깊이를 만드는 네 방법)
import { box, openBox, wall, prism, stepFigure } from './facade.mjs';
const P = (points, role = 'cut') => ({ kind: 'polygon', points, role }), B = (x, y, w, h, role = 'cut') => P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role), T = (at, text) => ({ kind: 'text', at, text, anchor: 'middle', size: 's' }), D = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, text }), L = (points, role = 'note') => ({ kind: 'polyline', points, role });
const G = 1.3, H = 3.2, SL = 0.3;
// 벽 바깥 면을 x=0 에 맞추고 안쪽(물림)은 오른쪽, 내밈은 왼쪽
const row = (list, gap) => { let x = 1.2; const s = []; for (const [name, out, inn, val, kind] of list) { const X = x + out, b = X + Math.max(inn, 0.3);
  if (kind === 'thick') s.push(P([[X, G], [X + inn, G], [X + inn, G + H], [X + inn * 0.45, G + H]]));
  else if (kind === 'in') s.push(B(X, G, inn + 0.9, SL), B(X, G + H - SL, inn + 0.9, SL), B(X + inn - 0.08, G + SL, 0.08, H - 2 * SL, 'opening'));
  else if (kind === 'small') s.push(...[[0, 0.55], [1.15, 0.5], [2.25, 0.95]].map(([z, h]) => B(X, G + z, inn, h)), ...[0.55, 1.65].map((z) => B(X + inn - 0.06, G + z, 0.06, 0.6, 'opening')));
  else if (kind === 'bay') s.push(B(X, G, 0.4, 0.5), B(X, G + H - 0.5, 0.4, 0.5), P([[X + 0.1, G + 0.5], [X - out, G + 1.25], [X - out, G + 1.95], [X + 0.1, G + H - 0.5], [X + 0.2, G + H - 0.5], [X - out + 0.1, G + 1.95], [X - out + 0.1, G + 1.25], [X + 0.2, G + 0.5]], 'opening'));
  else if (kind === 'eye') s.push(B(X, G, 0.4, 0.7), B(X, G + H - 0.1, 0.4, 0.3), B(X - out, G + 0.4, out + 0.4, 0.3), B(X - out, G + H - 0.1, out + 0.4, 0.3), B(X - out + 1.1, G + 0.7, 0.08, H - 0.8, 'opening'));
  else if (kind === 'roof') s.push(B(X, G, 0.3, H), B(X - out, G + H, out + 1.2, 0.2));
  s.push(L([[X, G - 0.12], [X, G + H + 0.35]], 'axis'), D(out ? [X - out, G + H + 0.3] : [X, G + H], out ? [X, G + H + 0.3] : [X + inn, G + H], out ? 0.25 : 0.55, val), T([x + (out + Math.max(inn, 0.8)) / 2, G - 0.6], name)); x = b + gap; }
  s.push(L([[0.2, G], [x - gap + 1.1, G]])); return { shapes: s, width: x - gap + 1.6, height: G + H + 1.3 }; };
export const F12 = { id: 'F12', view: 'section', units: 'm', wide: true, caption: '일곱 채의 깊이를 같은 축척의 단면으로 나란히 놓은 것(층 높이는 3.2 m 로 맞춤). 가는 일점쇄선이 벽의 바깥 면이고, 왼쪽이 밖이다. (a) 바깥 면 안쪽으로 판 깊이. 롱샹은 벽 자체가 두껍다. (b) 바깥 면 밖으로 내민 깊이. 시몬스 홀 0.46 m(18 을 인치로 읽은 값), 롱샹 약 3 m, 사우스케이프 처마 3 m 만 자료의 숫자이고 나머지는 어림이라 견줌의 방향만 본다. 롱샹 벽은 위로 갈수록 얇아지는 꼴만 어림으로 그렸다 [C19, C20, C24, C38, C51].', panels: [
  { title: '안으로 판 깊이', ...row([['시몬스', 0, 0.46, '0.46', 'small'], ['유니테', 0, 1.6, '1.6 어림', 'in'], ['롱샹', 0, 3, '3.0', 'thick']], 2.1) },
  { title: '밖으로 내민 깊이', ...row([['랜턴', 1.1, 0.4, '1.1 어림', 'bay'], ['사우스케이프', 3, 0.3, '3.0', 'roof'], ['영화의 집', 5.4, 0.4, '5.4 어림', 'eye']], 1.9) }] };
F12.caption = F12.caption.replace('일곱 채', '여섯 채');
const W = 8, Hh = 5.2, TT = 3, hole = { u: 2.4, z: 1.2, w: 3.2, h: 2.8 };
const bay = { sep: true, tone: 'zone', faces: [...wall([2.4, -1.6], [5.6, -1.6], 1.2, 4, [{ u: 0.35, z: 1.55, w: 2.5, h: 2.1, depth: 0.4 }]).faces, { pts: [[2.4, 0, 1.2], [2.4, -1.6, 1.2], [2.4, -1.6, 4], [2.4, 0, 4]] }, { pts: [[5.6, -1.6, 1.2], [5.6, 0, 1.2], [5.6, 0, 4], [5.6, -1.6, 4]] }, { pts: [[2.4, -1.6, 4], [5.6, -1.6, 4], [5.6, 0, 4], [2.4, 0, 4]] }] };
const N = 16, bulge = Array.from({ length: N + 1 }, (_, i) => [(W * i) / N, -2.1 * Math.sin((Math.PI * i) / N) ** 2]), wave = Array.from({ length: 33 }, (_, i) => [(W * i) / 32, -0.55 + 0.55 * Math.cos((i * Math.PI) / 5.333)]);
const curved = (f, sep) => { const b = prism([...f, [W, TT], [0, TT]], 0, Hh, { tone: 'zone', sep: true }); b.faces.forEach((q, i) => { if (i > 1 && i < 1 + f.length) q.smooth = 'c'; }); return b; };
const cut = { sep: true, faces: [{ pts: [[3.4, -2.135, 1.7], [4.6, -2.135, 1.7], [4.6, -2.135, 2.9], [3.4, -2.135, 2.9]], tone: 'glass' }] };
export const F13 = stepFigure('F13', '같은 덩어리(8 × 3 × 5.2 m)에 깊이를 만드는 네 가지 방법. 차례가 아니라 견줌이다. (a) 안으로 판다(시몬스 홀, 유니테). (b) 창을 덩어리로 내민다(랜턴 하우스, 영화의 집). (c) 벽 한 면을 부풀려 두께를 만든다(롱샹, 산타 마리아, 폴 스미스). (d) 창과 벽을 가르지 않고 겉을 통째로 굽힌다(8 스프루스, 트윈트리). 우리 해석을 그린 도식이고 치수는 예다 [C62].', [
  ['파기', [openBox(0, 0, W, TT, 0, Hh, { S: [{ ...hole, depth: 1.8 }], tone: 'zone' })]],
  ['내밀기', [box(0, 0, W, TT, 0, Hh), bay]],
  ['부풀리기', [curved(bulge), cut]],
  ['겉째 굽히기', [curved(wave)]]]);
F13.flow = false;
export const ALL = [F12, F13];
