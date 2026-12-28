// #156 도판 데이터. 좌표는 m 단위(개념도는 임의 단위), y 위쪽 +. 모든 도판은 우리 폴리곤으로 다시 그린 것이다.
const rect = (x, y, w, h, role = 'mass', label) => ({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, ...(label ? { label } : {}) });
const T = (x, y, text, size = 's', extra = {}) => ({ kind: 'text', at: [x, y], text, size, ...extra });
const rot = (cx, cy, s, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [Math.round((cx + (x * c - y * n) * s) * 100) / 100, Math.round((cy + (x * n + y * c) * s) * 100) / 100]); };
const ground = (w) => ({ kind: 'polyline', points: [[0, 0.5], [w, 0.5]], role: 'cut' });

// F1 층 윤곽 한 칸 → 세 칸
export function f1() {
  const tower = (dx) => [0, 1, 2, 3, 4].map((i) => rect(4 - dx(i) / 2, 0.5 + i * 3, 4 + dx(i), 3, 'ghost'));
  return {
    id: 'F1', view: 'diagram', wide: true,
    caption: '',
    panels: [
      { title: 'v0: 한 칸에 하나', width: 12, height: 17, shapes: [
        ...['그대로', '줄어듦', '커짐', '옮김', '돌아감'].map((v, i) => rect(1, 14 - i * 2.8, 10, 2.2, i === 0 ? 'zone' : 'ghost')),
        ...['그대로', '줄어듦', '커짐', '옮김', '돌아감'].map((v, i) => T(6, 15.1 - i * 2.8, v)),
        T(6, 0.8, '쌓기 = 그대로(필수)'),
      ] },
      { title: '크기', width: 12, height: 17, shapes: [ground(12),
        rect(2, 0.5, 8, 3), rect(2, 3.5, 8, 3), rect(3, 6.5, 6, 3, 'zone'), rect(3, 9.5, 6, 3, 'zone'), rect(4, 12.5, 4, 3, 'zone'),
        T(6, 16.2, '같음·줄어듦·커짐')] },
      { title: '자리', width: 12, height: 17, shapes: [ground(12),
        rect(2, 0.5, 6, 3), rect(2, 3.5, 6, 3), rect(4, 6.5, 6, 3, 'zone'), rect(4, 9.5, 6, 3, 'zone'), rect(2, 12.5, 6, 3, 'zone'),
        T(6, 16.2, '제자리·옮김')] },
      { title: '각도(평면)', width: 12, height: 17, shapes: [
        ...[0, 22, 45, 67, 90].map((d, i) => ({ kind: 'polygon', points: rot(6, 8, 3.2, d), role: i === 0 ? 'mass' : i === 4 ? 'accent' : 'ghost' })),
        T(6, 16.2, '같음·돌아감'), T(6, 1, '층마다 돌림')] },
    ],
  };
}

// F2 푸는 사다리: 부딪침 → 기본값 → 자리 → 치수 → 더하기 → 남은 막음
export function f2(c) {
  const box = (x, title, n, role) => [rect(x, 2, 7, 6, role), T(x + 3.5, 6.2, title), T(x + 3.5, 3.6, n, 'l')];
  return {
    id: 'F2', view: 'diagram', wide: true, caption: '',
    panels: [
      { title: '0 기본값 바꿈', width: 9, height: 10, shapes: box(1, '가능으로', `${c.default}`, 'zone') },
      { title: '1 자리 나누기', width: 9, height: 10, shapes: box(1, '조건부', `${c.place}`, 'zone') },
      { title: '2 치수 조정', width: 9, height: 10, shapes: box(1, '조건부', `${c.dim}`, 'zone') },
      { title: '3 다른 형식 더하기', width: 9, height: 10, shapes: box(1, '조건부', `${c.add}`, 'zone') },
      { title: '남은 막음', width: 9, height: 10, shapes: box(1, '이유를 단다', `${c.block}`, 'mass') },
    ],
    flow: true,
  };
}

// F3 점수 막대: 벌마다 v0 와 v1 의 네 값 맞힘(판정자 A·B 평균)과 두 값 맞힘
export function f3(bars) {
  // bars: [{ label, v0, v1, v0b, v1b }] 비율 0~1
  const W = 30, rowH = 5.2, H = bars.length * rowH + 4;
  const s = [];
  bars.forEach((b, i) => {
    const y = H - 3 - i * rowH;
    s.push(T(0.2, y - 1.3, b.label, 's', { anchor: 'start' }));
    s.push(rect(8, y - 1.0, 20 * b.v0, 1.1, 'mass'));
    s.push(T(8.3 + 20 * b.v0, y - 0.45, `v0 ${Math.round(b.v0 * 100)}%`, 's', { anchor: 'start' }));
    s.push(rect(8, y - 2.6, 20 * b.v1, 1.1, 'zone'));
    s.push(T(8.3 + 20 * b.v1, y - 2.05, `v1 ${Math.round(b.v1 * 100)}%`, 's', { anchor: 'start' }));
  });
  s.push({ kind: 'polyline', points: [[8, 0.5], [8, H - 1]], role: 'note' });
  return { id: 'F3', view: 'diagram', width: W, height: H, shapes: s, caption: '' };
}

// F4 아는 건물 둘(기억과 원문 서술에서 다시 그린 개념 입면)
export function f4() {
  const torso = [];
  for (let i = 0; i < 9; i++) {
    const dx = Math.sin((i / 8) * Math.PI / 2) * 1.6;
    torso.push(rect(4 + dx * 0.6, 0.5 + i * 2.1, 4 - dx * 0.5, 1.8, i % 2 ? 'mass' : 'zone'));
  }
  torso.push({ kind: 'polyline', points: [[3.2, 0.5], [3.2, 19.5]], role: 'accent' }, T(2.9, 20, '바깥 뼈대', 's', { anchor: 'end' }));
  torso.push(T(9.5, 10, '9 상자 × 5 층', 's', { anchor: 'start' }), T(9.5, 8.6, '위로 갈수록 돌아감', 's', { anchor: 'start' }));
  const rot = [ground(18),
    rect(1, 0.5, 16, 4, 'mass'),
    rect(1.5, 4.5, 4, 7), rect(2.3, 11.5, 4, 7, 'zone'),
    rect(7, 4.5, 4, 8), rect(6.2, 12.5, 4, 6.5, 'zone'),
    rect(12.5, 4.5, 4, 6), rect(13.3, 10.5, 4, 8, 'zone'),
    T(9, 2.2, '공용 기단'), T(9, 20.2, '세 탑, 위 묶음을 옮김')];
  return {
    id: 'F4', view: 'elevation', wide: true, caption: '',
    panels: [
      { title: '터닝 토르소', width: 16, height: 21, shapes: [ground(16), ...torso] },
      { title: '더 로테르담', width: 18, height: 21, shapes: rot },
    ],
  };
}

// F5 푸는 길 세 가지의 예(단면·입면 개념도)
export function f5() {
  return {
    id: 'F5', view: 'section', wide: true, caption: '',
    panels: [
      { title: '자리 나누기', width: 12, height: 14, shapes: [ground(12),
        rect(3, 0.5, 6, 3), rect(3, 3.5, 6, 3), rect(4, 6.5, 6.5, 3, 'zone'), rect(5, 9.5, 7, 3, 'zone'),
        { kind: 'arrow', points: [[3, 8], [4, 8]], role: 'accent' }, { kind: 'arrow', points: [[9, 11], [12, 11]], role: 'accent' },
        T(2, 13.3, '왼쪽 물러남', 's', { anchor: 'start' }), T(12, 13.3, '오른쪽 내밈', 's', { anchor: 'end' })] },
      { title: '치수 조정', width: 12, height: 14, shapes: [ground(12),
        rect(2, 0.5, 0.3, 12.5, 'cut'), rect(2.3, 3.5, 1.6, 0.25, 'zone'), rect(2.3, 7, 1.6, 0.25, 'zone'),
        { kind: 'polyline', points: [[4.1, 0.5], [4.1, 13]], role: 'accent' },
        { kind: 'dim', points: [[2.3, 11], [4.1, 11]], offset: 0.6, text: '1.6' },
        T(4.5, 12.6, '외피', 's', { anchor: 'start' }), T(4.5, 9.2, '간격 0.8 → 1.6', 's', { anchor: 'start' }), T(4.5, 5.2, '발코니를 외피 안에', 's', { anchor: 'start' })] },
      { title: '다른 형식 더하기', width: 12, height: 14, shapes: [ground(12),
        rect(2, 0.5, 0.4, 12.5, 'cut'),
        rect(2, 2.0, 0.4, 1.6, 'opening'), rect(2, 5.5, 0.4, 1.6, 'opening'), rect(2, 9.0, 0.4, 1.6, 'opening'),
        { kind: 'polyline', points: [[3.4, 0.5], [3.4, 13.2]], role: 'accent' }, T(3.8, 12.6, '바깥 유리', 's', { anchor: 'start' }),
        T(5, 11.5, '안: 띠창', 's', { anchor: 'start' }), T(5, 3, '밖: 온 유리', 's', { anchor: 'start' })] },
    ],
  };
}

// F6 책임자가 판정할 여섯 짝: 짝마다 작은 개념도. specs: [{ title, shapes }]
export function f6(specs) {
  return { id: 'F6', view: 'diagram', wide: true, caption: '', panels: specs.map((s) => ({ title: s.title, width: 12, height: 12, shapes: s.shapes })) };
}
export { rect, T, ground };
