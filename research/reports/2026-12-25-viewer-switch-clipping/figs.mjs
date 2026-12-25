// 도판 계산. 모든 칸은 scene() 의 같은 부재에서 cut.mjs 의 같은 함수로 자르고 투영한다(뷰어와 같은 함수).
// 가림: 너머 면은 먼 것부터 칠한다(화가 알고리즘, role mass). 자른 면(role cut)은 늘 맨 앞이라 마지막에 그린다.
import { cutPart, kindOf, boxOf, clipBox } from './cut.mjs';
import { scene } from './scene.mjs';

const S = scene();
const r2 = (v) => Math.round(v * 100) / 100;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
const CUTROLE = { solid: 'cut', ground: 'cut', opening: 'opening', furniture: 'beyond', plant: 'beyond' };

// 상자의 여섯 면: [바깥 법선, 꼭짓점 넷]
function faces(b) {
  const [x0, y0, z0, x1, y1, z1] = b;
  return [
    [[-1, 0, 0], [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]], [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]],
    [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]], [[0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
    [[0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]], [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
  ];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const near = (b, e) => Math.hypot(...[0, 1, 2].map((k) => Math.max(b[k] - e[k], 0, e[k] - b[k + 3])));

// 카메라: { eye } 면 투시(가까운 점까지 거리로 정렬), { dir } 면 평행(dir = 보는 사람 쪽 단위 벡터).
// proj(p) → 그림 좌표 [u, v]. keep = 남기는 쪽. parts 의 너머 면(mass)과 자른 면(cut)을 돌려준다.
export function render({ keep, cam, proj, skip = () => false }) {
  const parts = S.parts.filter((p) => !skip(p));
  const boxes = parts.map((p) => [p, clipBox(boxOf(p), keep)]).filter(([, b]) => b);
  const key = cam.eye ? ([, b]) => -near(b, cam.eye) : ([, b]) => dot([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], cam.dir);
  boxes.sort((a, b) => key(a) - key(b));
  const out = [];
  for (const [, b] of boxes) for (const [n, q] of faces(b)) {
    const toward = cam.eye ? dot(sub(cam.eye, q[0]), n) : dot(cam.dir, n);
    if (toward > 1e-9) out.push({ kind: 'polygon', role: 'mass', points: P(q.map(proj)) });
  }
  if (keep) for (const p of parts) for (const poly of cutPart(p, keep.axis, keep.c)) {
    const q = keep.axis === 'z' ? poly.map(([x, y]) => [x, y, keep.c]) : keep.axis === 'y' ? poly.map(([u, z]) => [u, keep.c, z]) : poly.map(([u, z]) => [keep.c, u, z]);
    out.push({ kind: 'polygon', role: CUTROLE[kindOf(p)], points: P(q.map(proj)) });
  }
  return out;
}

// 그림 좌표로 옮기기: 평면은 y + 2, 단면류는 z + 2 (도로 -1.8, 땅 -1.8 이 0 위로 오게)
const DY = 2;
export const VIEWS = {
  plan: (h) => ({ keep: { axis: 'z', c: h, side: -1 }, cam: { dir: [0, 0, 1] }, proj: ([x, y]) => [x, y + DY] }),
  section: (c) => ({ keep: { axis: 'y', c, side: 1 }, cam: { dir: [0, -1, 0] }, proj: ([x, , z]) => [x, z + DY] }),
  elevation: () => ({ keep: null, cam: { dir: [0, -1, 0] }, proj: ([x, , z]) => [x, z + DY] }),
  // 단면 투시: 눈은 자르는 면 앞 d, 화면(그림판)은 자르는 면. 자른 면은 실제 크기로 남는다
  sectionPersp: (c, eye) => { const d = c - eye[1]; return { keep: { axis: 'y', c, side: 1 }, cam: { eye }, proj: ([x, y, z]) => [eye[0] + ((x - eye[0]) * d) / (y - eye[1]), eye[2] + ((z - eye[2]) * d) / (y - eye[1]) + DY] }; },
  planPersp: (h, eye) => { const d = eye[2] - h; return { keep: { axis: 'z', c: h, side: -1 }, cam: { eye }, proj: ([x, y, z]) => [eye[0] + ((x - eye[0]) * d) / (eye[2] - z), eye[1] + ((y - eye[1]) * d) / (eye[2] - z) + DY] }; },
  // 단면 액소노메트릭: 방위 az(남쪽에서 동쪽으로), 고도 al. 평행 투영
  sectionAxon: (c, az, al) => {
    const v = [Math.sin(az) * Math.cos(al), -Math.cos(az) * Math.cos(al), Math.sin(al)], r = [Math.cos(az), Math.sin(az), 0], u = [-Math.sin(al) * Math.sin(az), Math.sin(al) * Math.cos(az), Math.cos(al)];
    return { keep: { axis: 'y', c, side: 1 }, cam: { dir: v }, proj: (p) => [dot(p, r), dot(p, u)] };
  },
};

const text = (at, t, more = {}) => ({ kind: 'text', at: P([at])[0], text: t, ...more });
const fit = (shapes, pad = 0.2) => {
  // 칸의 좌표를 0 이상으로 옮기고 크기를 잰다
  const pts = shapes.flatMap((s) => s.points || [s.at]);
  const x0 = Math.min(...pts.map((p) => p[0])) - pad, y0 = Math.min(...pts.map((p) => p[1])) - pad;
  const mv = ([x, y]) => [r2(x - x0), r2(y - y0)];
  const sh = shapes.map((s) => (s.points ? { ...s, points: s.points.map(mv) } : { ...s, at: mv(s.at) }));
  const w = Math.max(...pts.map((p) => p[0])) - x0 + pad, h = Math.max(...pts.map((p) => p[1])) - y0 + pad;
  return { width: r2(w), height: r2(h), shapes: sh, shift: [x0, y0] };
};

export const CASE = { h: 3.6, c: 2.6, eye: [5.0, -3.4, 4.2], eyeW: [2.2, -3.4, 4.2], planEye: [5.0, 3.0, 13.6], az: Math.PI / 6, al: Math.PI / 6 };

// 그림 1: 같은 집을 평면 → 단면 → 단면 투시 → 입면으로 넘긴다(같은 축척)
export function F1() {
  const { h, c, eye } = CASE;
  const plan = render(VIEWS.plan(h));
  plan.push({ kind: 'polyline', role: 'accent', points: [[-0.3, c + DY], [10.3, c + DY]] });
  const sec = render(VIEWS.section(c));
  sec.push({ kind: 'polyline', role: 'accent', points: [[-0.3, h + DY], [10.3, h + DY]] });
  const sp = render(VIEWS.sectionPersp(c, eye));
  sp.push({ kind: 'polyline', role: 'axis', points: [[-0.3, eye[2] + DY], [10.3, eye[2] + DY]] }, { kind: 'circle', role: 'accent', at: [eye[0], eye[2] + DY], r: 0.14 });
  const el = render(VIEWS.elevation());
  return {
    id: 'F1', view: 'section', flow: true, wide: true,
    caption: '같은 집을 한 모델에서 자르는 면과 카메라만 바꿔 넘긴 네 장면. (a) 평면: 높이 3.60 m 수평면으로 자르고 위에서 평행 투영. 파란 선은 다음 장면의 단면 자리다. (b) 단면: y 2.60 m 수직면으로 자르고 북쪽을 평행 투영. 파란 선은 (a) 의 자르는 높이다. (c) 단면 투시: 같은 면에서 눈을 6 m 앞, 높이 4.20 m(거실 바닥 + 1.5 m)에 두었다. 자른 면은 (b) 와 똑같고 그 뒤만 소실점으로 모인다. (d) 입면: 자르지 않고 남쪽에서 평행 투영. (a)(b) 사이에 자르는 면이 눕고 서며, (b)(c) 사이에는 카메라만 바뀐다 [C27, C28]. 반 층 어긋난 집이라 수평면 하나로 자르면 서쪽 거실(바닥 2.70)은 0.90 m, 동쪽 주방(바닥 1.35)은 2.25 m 높이에서 잘린다(그림 6) [C30]. house.mjs 기록 49줄의 마지막 상태에서 계산했다.',
    panels: [
      { title: '평면 z 3.60', ...fit(plan) },
      { title: '단면 y 2.60', ...fit(sec) },
      { title: '단면 투시', ...fit(sp) },
      { title: '입면 남쪽', ...fit(el) },
    ].map(({ shift, ...p }) => p),
  };
}

// 그림 2: 단면 투시, 평면 투시, 단면 액소노메트릭
export function F2() {
  const { h, c, eyeW, planEye, az, al } = CASE;
  const sp = render(VIEWS.sectionPersp(c, eyeW));
  sp.push({ kind: 'polyline', role: 'axis', points: [[-0.3, eyeW[2] + DY], [10.3, eyeW[2] + DY]] }, { kind: 'circle', role: 'accent', at: [eyeW[0], eyeW[2] + DY], r: 0.14 });
  const pp = render(VIEWS.planPersp(h, planEye));
  pp.push({ kind: 'circle', role: 'accent', at: [planEye[0], planEye[1] + DY], r: 0.14 });
  const ax = render(VIEWS.sectionAxon(c, az, al));
  return {
    id: 'F2', view: 'section', wide: true,
    caption: '같은 집, 같은 자르는 면에서 카메라 값만 바꾼 세 장면. (a) 단면 투시: 자르는 면 y 2.60, 눈 (2.2, -3.4, 4.2). 소실점을 서쪽 거실 쪽으로 옮기면 거실 안쪽 벽이 넓게 보이고 동쪽 칸은 옆벽만 보인다. (b) 평면 투시: 자르는 높이 3.60, 눈은 그 위 10 m(5.0, 3.0, 13.6). 아래층 바닥이 소실점 쪽으로 작아지며 깊이가 드러난다. (c) 단면 액소노메트릭: 같은 단면을 방위 30°, 고도 30° 에서 평행 투영. 소실점이 없어 길이를 잴 수 있지만 자른 면은 비틀린다. 세 장면 모두 자른 면은 맨 앞이라 다른 것에 가리지 않는다 [C27, C41]. 너머 면은 먼 것부터 칠했다(화가 알고리즘).',
    panels: [
      { title: '단면 투시', ...fit(sp) },
      { title: '평면 투시', ...fit(pp) },
      { title: '단면 액소노메트릭', ...fit(ax) },
    ].map(({ shift, ...p }) => p),
  };
}

// 그림 3: 카메라와 자르는 면(동쪽에서 본 y-z 옆 그림). 집은 x 7.0 에서 자른 단면을 흐리게
export function F3() {
  const { h, c, eye, planEye } = CASE, OY = 5, OZ = 2; // y -5 .. , z -2 ..
  const T = ([y, z]) => [r2(y + OY), r2(z + OZ)];
  const sh = [];
  for (const p of S.parts) for (const poly of cutPart(p, 'x', 7.0)) if (kindOf(p) === 'solid' || kindOf(p) === 'ground') sh.push({ kind: 'polygon', role: 'ghost', points: poly.map(T) });
  // 평면 자르는 면(수평), 단면 자르는 면(수직)
  sh.push({ kind: 'polyline', role: 'accent', points: [T([-0.6, h]), T([6.6, h])] }, text(T([6.6, h + 0.5]), '평면 z 3.60', { anchor: 'end' }));
  sh.push({ kind: 'polyline', role: 'accent', points: [T([c, -1.9]), T([c, 9.8])] }, text(T([c + 0.15, 10.3]), '단면 y 2.60', { anchor: 'start' }));
  // 평행 투영 카메라(화살표)
  for (const y of [0.6, 5.4]) sh.push({ kind: 'arrow', role: 'note', points: [T([y, 12.6]), T([y, 10.9])] });
  sh.push(text(T([0.6, 13.2]), '평면: 평행'));
  for (const z of [1.0, 7.5]) sh.push({ kind: 'arrow', role: 'note', points: [T([-4.6, z]), T([-2.9, z])] });
  sh.push(text(T([-3.75, 8.2]), '단면·입면: 평행'));
  // 단면 투시 눈과 시야(자르는 면의 위아래 끝)
  const top = 9.4, bot = -1.8;
  sh.push({ kind: 'dot', at: T([eye[1], eye[2]]), text: '눈 4.20' }, { kind: 'polyline', role: 'note', points: [T([c, top]), T([eye[1], eye[2]]), T([c, bot])] });
  sh.push({ kind: 'polyline', role: 'axis', points: [T([eye[1], eye[2]]), T([6.6, eye[2]])] });
  sh.push({ kind: 'dim', points: [T([eye[1], -1.2]), T([c, -1.2])], offset: 0, text: 'd 6.0' });
  // 평면 투시 눈
  sh.push({ kind: 'dot', at: T([planEye[1], planEye[2]]), text: '평면 투시 눈 13.6' }, { kind: 'polyline', role: 'axis', points: [T([planEye[1], planEye[2]]), T([planEye[1], h])] });
  return {
    id: 'F3', view: 'section', wide: true, width: 14.2, height: 17.3,
    caption: '뷰마다 자르는 면과 카메라를 한 장에 놓은 옆 그림(동쪽에서 본 y-z 면, 흐린 선은 x 7.0 에서 자른 집). 평면은 수평면 하나와 위에서 내려보는 평행 카메라, 단면·입면은 수직면 하나와 남쪽에서 보는 평행 카메라다. 단면 투시는 같은 수직면에 눈 하나(앞으로 d, 높이)를 더하고, 시선을 면의 법선으로 두면 소실점이 하나다 [C11, C14, C27]. 평면 투시는 수평면 위에 눈을 둔다. 표 3 의 값이 이 그림의 숫자다.',
    shapes: sh,
  };
}

// 그림 4: 자른 면을 채우는 두 방법(개념도). 스텐실 세기와 부재별 계산
export function F4() {
  const box = (a, b, c, d, role, more = {}) => ({ kind: 'polygon', role, points: [[a, b], [c, b], [c, d], [a, d]], ...more });
  const plane = (x) => [{ kind: 'polyline', role: 'accent', points: [[x, 0.9], [x, 4.3]] }];
  const eye = (y) => [{ kind: 'dot', at: [0.4, y], text: '눈' }, { kind: 'arrow', role: 'note', points: [[0.6, y], [6.6, y]] }];
  const a = [box(1.2, 1.2, 2.2, 3.4, 'ghost'), box(2.2, 1.2, 5.2, 3.4, 'beyond'), ...plane(2.2), ...eye(2.3), box(2.2, 1.2, 2.45, 3.4, 'cut'), text([3.7, 4.75], '뒷면 +1'), text([3.7, 0.5], '1 → 채움')];
  const b = [box(1.2, 1.2, 2.2, 3.4, 'ghost'), { kind: 'polyline', role: 'beyond', points: [[2.2, 1.2], [5.2, 1.2]] }, { kind: 'polyline', role: 'beyond', points: [[2.2, 3.4], [5.2, 3.4]] }, ...plane(2.2), ...eye(2.3), { kind: 'circle', role: 'accent', at: [2.3, 2.3], r: 0.35 }, text([3.7, 4.75], '뒷면 없음'), text([3.7, 0.5], '0 → 빈칸')];
  const c = [box(1.2, 1.2, 2.2, 3.4, 'ghost'), box(2.2, 1.2, 4.6, 3.0, 'beyond'), box(3.4, 1.8, 6.0, 3.9, 'beyond'), ...plane(2.2), ...eye(2.3), box(2.2, 1.2, 2.45, 3.0, 'cut'), text([3.7, 4.75], '겹침'), text([3.7, 0.5], '2 → 한 색')];
  const d = [box(1.2, 1.2, 2.2, 3.4, 'ghost'), box(2.2, 1.2, 5.2, 2.2, 'beyond'), box(2.2, 2.2, 5.2, 3.4, 'beyond'), ...plane(2.2), box(2.2, 1.2, 2.45, 2.2, 'cut'), box(2.2, 2.2, 2.45, 3.4, 'zone'), text([3.7, 4.75], '부재마다'), text([3.7, 0.5], '재료별 칠')];
  return {
    id: 'F4', view: 'diagram', wide: true,
    caption: '자른 면을 채우는 두 방법을 위에서 본 개념도(눈에서 오른쪽으로 보는 시선, 파란 선이 자르는 면). (a) 스텐실: 잘린 부재의 뒷면은 +1, 앞면은 -1 을 세고, 자르는 면에서 0 이 아닌 화소만 칠한다. 닫힌 부재면 자른 자리가 1 이 되어 채워진다 [C24]. (b) 면이 빠진 열린 부재는 세기가 0 이 되어 비어 보인다. 스케치업도 닫힌 고리가 아니면 채우지 않는다 [C9]. (c) 겹친 두 부재는 세기가 2 라 채워지지만 한 색으로 섞이고, 겹친 면은 깜빡일 수 있다 [C38]. (d) 부재별 계산: 부재마다 면과의 교차 다각형을 구해 재료별로 칠한다. 정확하고 도면과 같은 함수를 쓰지만 면을 옮길 때마다 다시 계산한다 [C18, C23, C33].',
    panels: [
      { title: '스텐실, 닫힌 부재', width: 6.6, height: 5.2, shapes: a },
      { title: '스텐실, 열린 부재', width: 6.6, height: 5.2, shapes: b },
      { title: '스텐실, 겹친 부재', width: 6.6, height: 5.2, shapes: c },
      { title: '부재별 계산', width: 6.6, height: 5.2, shapes: d },
    ],
  };
}

// 그림 5: 휴대폰과 데스크톱 화면(요구 목록 v0 의 '반드시'를 배치)
export function F5() {
  const box = (a, b, c, d, role, more = {}) => ({ kind: 'polygon', role, points: [[a, b], [c, b], [c, d], [a, d]], ...more });
  const btns = (x0, y, w, names, gap = 0.08) => names.flatMap((t, i) => { const x = x0 + i * (w + gap); return [box(x, y, x + w, y + 0.6, i === 1 ? 'zone' : 'beyond'), text([x + w / 2, y + 0.3], t)]; });
  const stack = (x0, x1, y, names) => names.flatMap((t, i) => { const yy = y - i * 0.62; return [box(x0, yy, x1, yy + 0.5, i === 1 ? 'zone' : 'beyond'), text([(x0 + x1) / 2, yy + 0.25], t)]; });
  const phone = [
    box(0, 0, 4.2, 8.6, 'beyond'), box(0.15, 3.2, 4.05, 8.0, 'space'),
    box(0.3, 6.7, 1.6, 7.85, 'beyond'), { kind: 'polyline', role: 'accent', points: [[0.35, 7.2], [1.55, 7.2]] }, text([0.95, 6.4], '위치도'),
    box(1.6, 4.3, 3.2, 5.7, 'cut'), text([2.4, 3.8], '자른 면'),
    ...btns(0.2, 2.35, 0.7, ['평', '단', '입', '투', '축']),
    { kind: 'polyline', role: 'note', points: [[0.4, 1.6], [3.8, 1.6]] }, { kind: 'circle', role: 'accent', at: [2.0, 1.6], r: 0.15 }, text([2.1, 1.05], '자르는 자리'),
    text([2.1, 0.4], '끌기: 면 옮기기'),
  ];
  const desk = [
    box(0, 0, 12, 8.6, 'beyond'), box(0.2, 0.2, 8.6, 8.0, 'space'),
    box(0.4, 6.4, 2.6, 7.8, 'beyond'), { kind: 'polyline', role: 'accent', points: [[0.5, 7.1], [2.5, 7.1]] }, text([1.5, 6.1], '위치도'),
    box(3.0, 2.6, 6.4, 5.4, 'cut'), text([4.7, 2.2], '자른 면 채움'), text([4.4, 0.7], '끌기: 면 옮기기 · 휠: 확대'),
    ...stack(8.9, 11.7, 7.3, ['평면', '단면', '입면', '단면 투시', '축측']),
    { kind: 'polyline', role: 'note', points: [[8.9, 4.3], [11.7, 4.3]] }, { kind: 'circle', role: 'accent', at: [10.0, 4.3], r: 0.12 }, text([10.3, 3.85], '자르는 자리'),
    box(8.9, 0.8, 11.7, 3.2, 'mass'), text([10.3, 2.75], '카메라 값'), text([10.3, 2.05], '투영·눈·화각'), text([10.3, 1.35], '면·방향·깊이'),
  ];
  return {
    id: 'F5', view: 'diagram', wide: true,
    caption: '시험 뷰어의 화면 배치 v0. (a) 휴대폰(세로): 위쪽 3/5 가 그림, 그 아래 뷰 버튼 다섯(평·단·입·투·축, 누른 것은 파랑), 맨 아래 자르는 자리 막대. 왼쪽 위 위치도에 지금 자르는 선이 있다. 버튼은 엄지가 닿는 아래쪽에 모았다. (b) 데스크톱: 그림을 넓게 두고 오른쪽 띠에 버튼, 막대, 카메라 값(투영·눈·화각, 면·방향·깊이)을 그대로 보인다. 카메라 값은 뷰 정의서 칸과 같은 이름이다(표 3). 실제 휴대폰에서는 시험하지 못했다(한계).',
    panels: [
      { title: '휴대폰', width: 4.2, height: 8.6, shapes: phone },
      { title: '데스크톱', width: 12, height: 8.6, shapes: desk },
    ],
  };
}

// 그림 6: 반 층 어긋난 집의 평면. 수평면 하나(거실 바닥 + 1.20) / 칸마다 다른 높이(계단식 절단)
export function F6() {
  const one = render(VIEWS.plan(3.9));
  // 칸마다: 부재의 x 중심으로 칸을 나눈다(벽 W2 는 서쪽, W3 는 동쪽에 든다). 서쪽·계단 3.90, 동쪽 2.55(주방 1.35 + 1.20)
  const zones = [[-1, 3.95, 3.9], [3.95, 5.95, 3.9], [5.95, 11, 2.55]], mid = (p) => { const xs = p.outline.map((q) => q[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
  const step = zones.flatMap(([a, b, h]) => render({ ...VIEWS.plan(h), skip: (p) => !(mid(p) >= a && mid(p) < b) }));
  const mark = (x, t) => text([x, 1.0], t);
  return {
    id: 'F6', view: 'plan', wide: true,
    caption: '반 층 어긋난 집의 평면을 두 가지로 자른 결과. (a) 수평면 하나를 거실 바닥 + 1.20 = 3.90 m 에 두면, 동쪽 칸은 옷방 바닥판(3.85~4.05)을 지나 칸 전체가 포셰가 된다. 평면으로 읽히지 않는다. (b) 칸마다 다른 높이로 자른 계단식 평면: 서쪽 거실·계단 3.90, 동쪽 주방 2.55(1.35 + 1.20). 뷰 정의서의 평면은 레벨 하나 + 절단 높이 하나라 (b) 를 적을 칸이 없다 [C28, C29, C34]. 시험 뷰어도 (a) 만 된다(칩 "거실 2.70"). (b) 는 부재를 x 중심으로 칸에 나눠 따로 자른 것이다.',
    panels: [
      { title: '수평면 하나 z 3.90', ...fit([...one, mark(2.2, '거실'), mark(8.0, '포셰')]) },
      { title: '칸마다: 3.90 / 2.55', ...fit([...step, mark(2.2, '거실'), mark(8.0, '주방')]) },
    ].map(({ shift, ...p }) => p),
  };
}
