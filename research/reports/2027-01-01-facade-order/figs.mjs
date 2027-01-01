// F12 자료로 나온 깊이만 같은 축척으로 / F13 27채의 조작 차례(cases.mjs 에서 센다)
import { CASES } from './cases.mjs';
const R = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], role });
const T = (x, y, text, anchor = 'middle', role) => ({ kind: 'text', at: [x, y], text, size: 's', anchor, ...(role ? { role } : {}) });
const D = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, text });
const PW = 1.3, HH = 1.5, y0 = 0.25, y1 = 1.05;
const P = (title, shapes) => ({ title, width: PW, height: HH, shapes });
const F12 = {
  id: 'F12', view: 'plan', units: 'm', wide: true,
  caption: '자료에서 치수를 찾은 깊이만 같은 축척으로 자른 것. 아래가 바깥이다(f 는 단면). (a) 라이프니츠콜로나덴의 돌판 3~6 cm (b) 포츠다머 플라츠 1 의 클링커 타일 4 cm (c) 페더스톤의 그림자 줄 2 cm 와 인방 골 10 cm (d) 콜렌베르크의 벽 전체 36 cm (e) 라이프니츠콜로나덴의 기둥 지름 76 cm (f) 리슨 갤러리 2 의 바닥이 길보다 90 cm 낮은 것 [C5, C21, C29, C30, C32, C54]. 파란 것이 자료의 치수이고 뒤의 바탕벽 두께는 어림이다.',
  panels: [
    P('돌판', [R(0.1, y0 + 0.06, 1.2, y0 + 0.3, 'mass'), R(0.1, y0 + 0.03, 1.2, y0 + 0.06, 'zone'), R(0.45, y0, 0.85, y0 + 0.03, 'zone'), T(0.65, y0 + 0.48, '3~6 cm')]),
    P('타일', [R(0.1, y0 + 0.04, 1.2, y0 + 0.24, 'mass'), R(0.1, y0, 1.2, y0 + 0.04, 'zone'), T(0.65, y0 + 0.42, '4 cm')]),
    P('골과 그림자 줄', [R(0.1, y0, 0.55, y0 + 0.3, 'mass'), R(0.57, y0 + 0.1, 1.2, y0 + 0.3, 'mass'), R(0.55, y0, 0.57, y0 + 0.3, 'zone'), R(0.57, y0, 1.2, y0 + 0.1, 'zone'), T(0.42, y0 + 0.48, '2 cm'), T(0.95, y0 + 0.48, '10 cm')]),
    P('벽 전체', [R(0.1, y0, 1.2, y0 + 0.22, 'zone'), R(0.1, y0 + 0.22, 1.2, y0 + 0.32, 'space'), R(0.1, y0 + 0.32, 1.2, y0 + 0.36, 'zone'), T(0.65, y0 + 0.54, '22 + 10 + 4 cm')]),
    P('기둥', [{ kind: 'circle', at: [0.65, y0 + 0.4], r: 0.38, role: 'zone' }, T(0.65, y0 + 0.98, '76 cm')]),
    P('낮춘 바닥', [R(0, 0.95, 0.5, 1.1, 'mass'), R(0.6, 0.05, 1.3, 0.2, 'mass'), R(0.5, 0.05, 0.6, 1.1, 'mass'), R(0.6, 0.2, 0.75, 1.1, 'zone'), T(1.03, 0.65, '90 cm'), T(0.25, 1.28, '길')]),
  ],
};
export const GROUPS = [
  ['둘레의 선', ['이웃 선 맞추기*', '재료 맞추기*', '비례로 나누기*', '세로 세 도막*']],
  ['덩어리', ['파내기', '물러나기', '벽 물리기*', '중정 파기', '흩어 놓기', '기단과 탑', '한쪽 높이기*', '모서리 자르기*', '덩어리 누르기*', '내밀기', '돌출창 내밀기*', '뚫기', '덧붙이기', '기단 세우기*', '지붕 꼴 정하기']],
  ['칸과 구멍', ['창 뚫기*', '창 줄 세우기*', '벽기둥 세우기*', '열주 두르기', '틀 조립하기*', '아치 뚫기*', '칸 가르기*', '되풀이하기*']],
  ['얇은 깊이', ['겹 덧대기*', '띠 두르기*', '처마 두르기*', '창 물리기*', '골 파기*', '창틀 모따기*', '줄눈 지우기*', '벽 얇게 하기*']],
  ['하나만 바꾸기', ['창 폭 바꾸기*', '창 밀기*', '재료 바꾸기*', '위로 가늘게 하기*', '축 세우기*']],
];
export const groupOf = (n) => { const g = GROUPS.findIndex(([, l]) => l.includes(n)); if (g < 0) throw new Error(`묶음 없음: ${n}`); return g; };
const X0 = 7.2, CW = 2.9, RH = 0.72, N = CASES.length, TOP = N * RH + 0.4;
const short = (s) => s.replace('(파브리크슈트라세 6)', '').replace(' S10·S20·S30', '').replace(' 주거와 어린이집', ' 주거');
const F13 = {
  id: 'F13', view: 'diagram', units: 'm', wide: true, width: X0 + CW * 5 + 0.3, height: TOP + 1.2,
  caption: '27채의 조작을 다섯 묶음에 놓은 것. 숫자는 그 건물에서 몇 번째 조작인가이고, 파란 칸이 첫 조작이다. 대체로 오른쪽 칸일수록 숫자가 크다. 묶음도, 자료가 차례를 말하지 않은 건물의 차례도 우리가 정한 것이다 [C52].',
  shapes: [
    ...GROUPS.map(([n], g) => T(X0 + CW * (g + 0.5), TOP + 0.35, n)),
    ...CASES.flatMap((c, i) => { const y = TOP - 0.3 - (i + 1) * RH + 0.15, cells = [[], [], [], [], []]; c.ops.forEach((o, k) => cells[groupOf(o.name)].push(k + 1));
      return [...(i % 3 === 0 ? [{ kind: 'polyline', points: [[0, y + RH], [X0 + CW * 5, y + RH]], role: 'beyond' }] : []), T(X0 - 0.3, y + 0.3, short(c.name), 'end'), ...cells.flatMap((l, g) => (l.length ? [R(X0 + CW * g + 0.12, y + 0.05, X0 + CW * (g + 1) - 0.12, y + RH - 0.05, l.includes(1) ? 'zone' : 'mass'), T(X0 + CW * (g + 0.5), y + 0.3, l.join(', '))] : []))]; }),
  ],
};
export const FIGS = [F12, F13];
