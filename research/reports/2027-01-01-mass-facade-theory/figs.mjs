// #184 그림. 같은 덩어리(18 × 12 × 12 m, 4층 × 3 m)를 갈래마다 다르게 다룬다.
// 그리는 도구(보이는 면만 폴리곤, 남서쪽 위 등각)는 #171 의 mass.mjs·draw.mjs 를 그대로 불러 쓴다(고치지 않음).
// x 동쪽, y 북쪽, z 위, m. 남쪽(y = 0)과 서쪽(x = 0) 면이 보인다.
import { drawStep, panelsFigure } from '../2026-12-31-mass-operation-dictionary/draw.mjs';
import { OPS, B, Z, G } from '../2026-12-31-mass-operation-dictionary/ops.mjs';

const op = (n) => OPS.find((o) => o.name === n);
const FL = [0, 3, 6, 9], H = 12, FH = 3;
const step = (title, solids, ghost = null) => ({ title, shapes: drawStep({ solids, ghost }) });
const base = () => [B(0, 0, 18, 12, 0, H)];

// 면 한 켜를 칸·층으로 나눠 만든다. axis 'S': 남쪽 켜(x 방향으로 칸), 'W': 서쪽 켜(y 방향으로 칸).
// open(i, k) 가 참이면 그 칸의 창 자리를 켜에서 비운다(파낸다). 창은 칸 가운데, 바닥에서 sill 위로 h 높이.
function layer(axis, a0, a1, d, bays, { w = 1.6, sill = 0.6, h = 1.8, open = () => true, back = true } = {}) {
  const out = [], L = (a1 - a0) / bays;
  const box = (s0, s1, z0, z1) => (axis === 'S' ? B(s0, 0, s1 - s0, d, z0, z1) : B(0, s0, d, s1 - s0, z0, z1));
  for (const f of FL) {
    out.push(box(a0, a1, f, f + sill), box(a0, a1, f + sill + h, f + FH));
    for (let i = 0; i < bays; i++) {
      const m = a0 + L * (i + 0.5), s0 = a0 + L * i, s1 = s0 + L;
      if (!open(i, f / FH)) { out.push(box(s0, s1, f + sill, f + sill + h)); continue; }
      out.push(box(s0, m - w / 2, f + sill, f + sill + h), box(m + w / 2, s1, f + sill, f + sill + h));
      if (back) out.push(...Z([axis === 'S' ? B(m - w / 2, d - 0.04, w, 0.04, f + sill, f + sill + h) : B(d - 0.04, m - w / 2, 0.04, w, f + sill, f + sill + h)]));
    }
  }
  return out;
}
// 켜 깊이 d 로 남쪽·서쪽을 파낸 덩어리
const carved = (d, opt = {}, optW = opt) => [B(d, d, 18 - d, 12 - d, 0, H), ...layer('S', 0, 18, d, 6, opt), ...layer('W', d, 12, d, 4, optW)];

// ── 갈래 ① 되풀이: 같은 파내기를 덩어리·층·창 크기에서
export function figRepeat() {
  const [s1, g1] = op('파내기').geo();
  const band = [B(0, 0, 18, 12, 0, 6), B(0, 2, 18, 10, 6, 9), B(0, 0, 18, 12, 9, 12)];
  return panelsFigure('F2', [
    step('같은 덩어리', base()),
    step('덩어리 크기: 모서리 하나', s1, g1),
    step('층 크기: 3층 띠 하나', band, [B(0, 0, 18, 2, 6, 9)]),
    step('창 크기: 칸마다 24 + 16', carved(0.6)),
  ], '갈래 ① "같은 규칙이 크기를 바꿔 되풀이된다". 같은 덩어리에 같은 조작 "파내기"를 세 크기로 준 것. (a) 시작 덩어리 18 × 12 × 12 m (b) 덩어리 크기: 길 모서리 1·2층을 6 × 5 m 덜어 낸다(#171 의 그림과 같다) (c) 층 크기: 3층만 남쪽에서 2 m 물린다 (d) 창 크기: 남쪽 6칸·서쪽 4칸, 층마다 창 자리를 0.6 m 파낸다. 옅은 선은 덜어 낸 덩어리, 파랑은 파낸 자리의 안쪽 면. 덩어리 → 면 → 층 → 칸으로 나눠 내려가는 순서는 CGA 와 분할 문법의 순서다 [C1, C2, C4].', { flow: true });
}

// ── 갈래 ② 깊이: 물린 자리의 깊이와 잦기, 그리고 덧켜
export function figDepth() {
  const sparse = (i, k) => (i === 1 && k === 2) || (i === 4 && k === 1) || (i === 2 && k === 3);
  const wall = { w: 1.6, open: () => true }, lo = { w: 2.4, sill: 0.3, h: 2.4, open: (i, k) => !(i === 5 && k === 0) };
  const frame = [];
  for (const z of [3, 6, 9]) frame.push(B(0, -3, 18, 3, z - 0.3, z));
  frame.push(B(0, -3, 18, 3, H - 0.3, H));
  for (let x = 0; x <= 18; x += 3) frame.push(B(Math.min(x, 17.75) , -3, 0.25, 0.25, 0, H - 0.3));
  return panelsFigure('F3', [
    step('얇은 면: 0.15 m', carved(0.15, wall)),
    step('드문 물림: 1.5 m × 셋', carved(1.5, { ...wall, open: sparse }, { ...wall, open: () => false })),
    step('잦은 물림: 1.5 m × 거의 모두', carved(1.5, lo, { ...lo, open: (i, k) => k > 0 })),
    step('덧켜: 앞에 3 m 를 더한다', [...base(), ...Z(frame)]),
  ], '갈래 ② "겉에는 두께가 있고, 두께가 쌓이면 공간이 된다". 같은 덩어리의 남쪽·서쪽 겉을 (a) 0.15 m 만 물린 창(면으로 읽힌다) (b) 1.5 m 물린 자리를 드물게 셋만 둔 것(아직 면이다) (c) 1.5 m 물린 자리를 거의 모든 칸에 둔 것(면이 아니라 뼈대와 방의 켜로 읽힌다) (d) 덩어리는 그대로 두고 앞에 3 m 깊이의 판과 가는 기둥 켜를 더한 것(겨울 정원 켜). 알피레비치는 (b)와 (c) 사이를 "면의 깊이"라고 했다 [C13, C14]. (d)는 라카통·바살의 그랑 파르크를 원문 서술에서 재구성했다 [C32, C33]. 파랑은 새로 생긴 깊이.', { flow: true });
}

// ── 갈래 ③ 나눔: 뼈대와 겉이 따로 움직인다
export function figSplit() {
  const slabs = [0, 3, 6, 9].map((z) => B(0, 0, 18, 12, z, z + 0.3)).concat([B(0, 0, 18, 12, H - 0.3, H)]);
  const cols = []; for (const x of [1, 9, 17]) for (const y of [1, 11]) cols.push(B(x - 0.2, y - 0.2, 0.4, 0.4, 0, H));
  // 자유 입면: 바닥 끝 0.3 m 앞의 얇은 막에 층마다 긴 띠창. 띠창은 기둥 칸과 상관없다
  const skin = [];
  for (const f of FL) {
    skin.push(...Z([B(0, -0.5, 18, 0.2, f, f + 1.0), B(0, -0.5, 18, 0.2, f + 2.2, f + FH), B(0, -0.5, 0.6, 0.2, f + 1.0, f + 2.2), B(17.4, -0.5, 0.6, 0.2, f + 1.0, f + 2.2)]));
    skin.push(...Z([B(-0.5, -0.5, 0.2, 12.5, f, f + 1.0), B(-0.5, -0.5, 0.2, 12.5, f + 2.2, f + FH), B(-0.5, 11.4, 0.2, 0.6, f + 1.0, f + 2.2)]));
  }
  const inner = [B(0.2, 0.2, 17.6, 11.6, 0, H - 0.3)].map((s) => ({ ...s, tone: 'mass' }));
  const [wrapS] = op('감싸기').geo();
  return panelsFigure('F4', [
    step('뼈대: 판과 기둥', [...slabs, ...cols]),
    step('자유 입면: 막과 띠창', [...inner, ...skin]),
    step('장식된 헛간: 앞에 세운 간판', [...base(), ...Z([B(-2, -2.4, 22, 0.3, 0, 16)])]),
    step('감싸기: 겉과 속의 거리', wrapS),
  ], '갈래 ③ "겉과 몸은 따로 움직인다". 같은 덩어리를 (a) 판과 기둥만 남긴 뼈대(돔이노)로 (b) 바닥 끝 앞에 얇은 막을 두르고, 기둥 칸과 상관없는 긴 띠창을 낸 것(자유 입면) (c) 덩어리는 그대로 두고 그보다 넓고 높은 앞면 하나를 세운 것("장식된 헛간", 서부 상점의 가짜 앞면) (d) 속의 덩어리와 겉 껍질 사이를 벌린 것(#171 의 감싸기와 같다). 파랑은 몸과 따로 움직이는 겉. (a)(b)는 르 코르뷔지에의 다섯 원칙 [C21, C42], (c)는 벤투리 [C25, C26], (d)는 콜하스의 큰 건물 [C27]을 원문 서술에서 재구성했다.', { flow: false });
}

// ── 반론이 걸리는 자리: 남쪽 입면, 기둥 칸 6 m, 층 3 m
const rect = (x, y, w, h, role, label) => ({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, ...(label ? { label } : {}) });
function elev(winXs, { rooms = false, hits = [] } = {}) {
  const sh = [rect(0, 0, 18, 12, 'beyond')];
  for (const x of [0.2, 6, 12, 17.8]) sh.push({ kind: 'polyline', points: [[x, 0], [x, 12]], role: 'axis' });
  for (const z of [3, 6, 9]) sh.push({ kind: 'polyline', points: [[0, z], [18, z]], role: 'grid' });
  for (const f of FL) for (const x of winXs) sh.push(rect(x, f + 0.6, 1.6, 1.8, 'opening'));
  if (rooms) { for (const x of [4.5, 13.5]) sh.push({ kind: 'polyline', points: [[x, 3], [x, 6]], role: 'ghost' }); }
  for (const h of hits) sh.push(h);
  return sh;
}
export function figBite() {
  const ok = [1.2, 3.6, 7.2, 9.6, 13.2, 15.6];
  const bad = [0.6, 3.2, 5.4, 8.6, 11.4, 14.6];
  const hitCols = [5.4, 11.4].map((x) => ({ kind: 'polygon', points: [[x, 3.6], [x + 1.6, 3.6], [x + 1.6, 5.4], [x, 5.4]], role: 'accent' }));
  return {
    id: 'F5', view: 'elevation', units: 'm', wide: true,
    panels: [
      { title: '칸과 층에 맞춘 창', width: 19, height: 14, shapes: [...elev(ok), { kind: 'text', at: [6, 12.6], text: '기둥 칸 6 m', anchor: 'middle' }] },
      { title: '같은 창, 맞춤 없음', width: 19, height: 14, shapes: [...elev(bad, { hits: hitCols }), { kind: 'text', at: [8.4, 12.6], text: '기둥에 걸림', anchor: 'middle', role: 'accent' }] },
      { title: '방과 창', width: 19, height: 14, shapes: [...elev(ok, { rooms: true }), rect(4.5, 3, 1.5, 3, 'zone'), { kind: 'text', at: [5.2, 12.6], text: '창 없는 방', anchor: 'middle' }, { kind: 'arrow', points: [[5.2, 12.1], [5.2, 6.2]], role: 'note' }] },
    ],
    caption: '반대하는 쪽의 논거가 걸리는 자리. 같은 덩어리의 남쪽 입면(18 × 12 m), 점쇄선은 기둥 줄(6 m 칸), 가는 선은 바닥. (a) 창 1.6 × 1.8 m 를 층마다 여섯, 칸마다 둘씩 맞춰 판다 (b) 크기·깊이·되풀이는 (a)와 똑같은데 어디에 맞출지를 적지 않아 2층 창 둘이 기둥에 걸린다(파랑) (c) 2층 칸막이(옅은 선)를 4.5 m·13.5 m 에 두면 창은 (a)와 같아도 4.5~6 m 의 좁은 방에는 창이 없다. 매스 조작의 문장에는 기둥 칸, 바닥, 뒤의 방이 없다. 르 코르뷔지에는 (c)를 일부러 끊었고 설리번은 겉이 속을 따라야 한다고 했다 [C12, C21, C29].',
  };
}

// ── 번역표의 모양: 갈래마다 이름을 판정 순으로 쌓는다(위가 그대로)
export function figTable(rows) {
  const fam = ['A', 'B', 'C', 'D', 'E'], name = { A: '축', B: '만남', C: '비움', D: '면', E: '겉' };
  const role = { 그대로: 'mass', '뜻 바뀜': 'zone', '안 됨': 'ghost' }, ord = ['그대로', '뜻 바뀜', '안 됨'];
  const W = 6.4, h = 1.1, gap = 0.15, sh = [];
  const maxN = Math.max(...fam.map((b) => rows.filter((r) => r.b === b).length)), Ht = maxN * (h + gap);
  fam.forEach((b, j) => {
    const list = rows.filter((r) => r.b === b).sort((p, q) => ord.indexOf(p.v) - ord.indexOf(q.v));
    const x = j * (W + 0.6);
    sh.push({ kind: 'text', at: [x + W / 2, Ht + 0.5], text: `${name[b]} ${list.length}`, anchor: 'middle' });
    list.forEach((r, i) => {
      const y = Ht - (i + 1) * (h + gap);
      sh.push(rect(x, y, W, h, role[r.v]));
      sh.push({ kind: 'text', at: [x + W / 2, y + h / 2], text: r.name, size: 's', anchor: 'middle' });
    });
  });
  const leg = ord.flatMap((v, i) => [rect(i * 11, -2.2, 1.6, 0.9, role[v]), { kind: 'text', at: [i * 11 + 2.1, -2.0], text: { 그대로: '그대로 된다', '뜻 바뀜': '뜻이 달라진다', '안 됨': '안 된다' }[v], anchor: 'start' }]);
  const all = [...sh, ...leg].map((s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [+x.toFixed(2), +(y + 2.6).toFixed(2)]) } : { ...s, at: [+s.at[0].toFixed(2), +(s.at[1] + 2.6).toFixed(2)] }));
  const n = (v) => rows.filter((r) => r.v === v).length;
  return { id: 'F6', view: 'diagram', units: 'm', wide: true, width: +(5 * W + 4 * 0.6).toFixed(2), height: +(Ht + 3.8).toFixed(2), shapes: all,
    caption: `#171 사전의 이름 ${rows.length}개를 층·창 크기로 옮겨 본 판정(우리 판단, 표 3). 갈래마다 위에서부터 그대로 되는 것(회색) ${n('그대로')}, 뜻이 달라지는 것(파랑) ${n('뜻 바뀜')}, 안 되는 것(옅은 칸) ${n('안 됨')}. 겉에 두른다(E)는 셋 다 그대로이고, 축(A)과 만남(B)의 큰 배치 조작은 작은 크기에서 뜻이 바뀌거나 안 된다 [C36, C38].` };
}

// ── 제안: 한 이름 "내밀기"와 칸들. 어디에·깊이·되풀이가 같아도 맞춤이 없으면 (d)
export function figSlots() {
  const big = [B(0, 0, 18, 12, 0, 6), ...Z([B(0, -3, 18, 15, 6, H)])];
  const bal = [...base(), ...Z([3, 6, 9].map((z) => B(0, -1.5, 18, 1.5, z - 0.25, z)))];
  const bayAt = (xs, jit = () => [0, 0]) => { const o = []; FL.forEach((f, k) => xs.forEach((x, i) => { const [dx, dz] = jit(i, k); o.push(B(x + dx - 0.8, -0.8, 1.6, 0.8, f + 0.6 + dz, f + 2.4 + dz)); })); return o; };
  const xs = [1.5, 4.5, 7.5, 10.5, 13.5, 16.5];
  const jit = (i, k) => [[0.9, -0.7, 0.4, 1.1, -0.9, 0.5][(i + k) % 6] * 0.9, [0.4, -0.3, 0.6, 0, -0.4, 0.3][(i * 2 + k) % 6]];
  return panelsFigure('F7', [
    step('덩어리 · 깊이 3 · 한 번', big, [B(0, 0, 18, 12, 6, H)]),
    step('층 띠 · 깊이 1.5 · 층마다', bal),
    step('칸 · 깊이 0.8 · 칸마다 · 칸에 맞춤', [...base(), ...Z(bayAt(xs))]),
    step('칸 · 깊이 0.8 · 칸마다 · 맞춤 없음', [...base(), ...Z(bayAt(xs, jit))]),
  ], '제안: 이름 하나("내밀기")에 칸을 단다. 같은 덩어리에 (a) 어디에 = 덩어리(3·4층), 깊이 = 3 m, 되풀이 = 한 번 (b) 어디에 = 층 띠(2~4층 바닥), 깊이 = 1.5 m, 되풀이 = 층마다: 발코니 (c) 어디에 = 남쪽 면의 칸, 깊이 = 0.8 m, 되풀이 = 칸마다, 맞춤 = 칸 가운데와 창 높이: 돌출창 (d) (c)와 세 칸이 같지만 맞춤을 적지 않아 상자가 칸과 층을 벗어난다. 세 칸만으로는 (c)와 (d)를 가르지 못한다. 파랑은 내민 것, 옅은 선은 이전 덩어리. CGA 의 "맞춤(snap)"과 분할 문법의 "층 안에서 같게"를 우리 칸으로 옮긴 것이다 [C3, C5].', { flow: false });
}
