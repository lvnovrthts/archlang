// #125 data.json 을 results.json 과 cards.mjs 에서 만든다. node gen.mjs (먼저 node run.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { PACK, RACK } from './cards.mjs';

const R = JSON.parse(readFileSync(new URL('./results.json', import.meta.url), 'utf8'));
const rect = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
const f2 = (v) => (Math.round(v * 100) / 100).toString();
const tag = (s) => s.replace(/ \d$/, '');

// 방 하나를 그린다: 벽(cut 띠), 문 열림(ghost), 쓰는 자리(zone), 몸체(mass), 길(arrow)
function roomShapes(b, opt = {}) {
  const { W, D } = b, t = 0.1, sh = [];
  sh.push({ kind: 'polygon', points: rect([0, 0, W, D]), role: 'space' });
  const door = opt.door || { wall: 0, at: W - 1.0, w: 0.9 };
  const walls = [[-t, -t, W + t, 0], [W, -t, W + t, D + t], [-t, D, W + t, D + t], [-t, -t, 0, D + t]];
  walls.forEach((w, i) => {
    if (i !== door.wall) { sh.push({ kind: 'polygon', points: rect(w), role: 'cut' }); return; }
    const vertical = i % 2 === 0;
    const [a, c] = vertical ? [w[0], w[2]] : [w[1], w[3]];
    const segs = [[a, door.at], [door.at + door.w, c]].filter(([p, q]) => q - p > 0.01);
    for (const [p, q] of segs) sh.push({ kind: 'polygon', points: rect(vertical ? [p, w[1], q, w[3]] : [w[0], p, w[2], q]), role: 'cut' });
  });
  if (opt.window) sh.push({ kind: 'polyline', points: [[opt.window[0], D + 0.05], [opt.window[1], D + 0.05]], role: 'opening' });
  if (door.swing !== false) {
    const [x0, y0] = door.wall === 0 ? [door.at, 0] : [W, door.at];
    if (door.wall === 0) sh.push({ kind: 'polyline', points: [[x0 + door.w, 0], [x0 + door.w, door.w], ...Array.from({ length: 7 }, (_, i) => { const a = (Math.PI / 2) * (i / 6); return [+(x0 + door.w - door.w * Math.sin(a)).toFixed(3), +(door.w * Math.cos(a)).toFixed(3)]; })], role: 'ghost' });
    else sh.push({ kind: 'polyline', points: [[W, y0], [W - door.w, y0], ...Array.from({ length: 7 }, (_, i) => { const a = (Math.PI / 2) * (i / 6); return [+(W - door.w * Math.cos(a)).toFixed(3), +(y0 + door.w * Math.sin(a)).toFixed(3)]; })], role: 'ghost' });
  }
  if (!b.placed) { sh.push({ kind: 'text', at: [W / 2, D / 2], text: '풀리지 않음', role: 'note' }); return sh; }
  for (const p of b.placed) for (const z of p.zones) if (!p.fx.includes('비움')) sh.push({ kind: 'polygon', points: rect(z), role: 'zone' });
  for (const p of b.placed) if (p.fx.includes('비움')) { const [a, c, e, g] = p.zones[0]; sh.push({ kind: 'circle', at: [(a + e) / 2, (c + g) / 2], r: 0.75, role: 'accent', label: '회전' }); }
  for (const p of b.placed) if (p.body) sh.push({ kind: 'polygon', points: rect(p.body), role: 'beyond', label: opt.short ? undefined : tag(p.fx) });
  for (const l of (opt.paths === false ? [] : b.lines || []).slice(0, opt.maxPaths || 9)) if (l.pts.length > 1) sh.push({ kind: 'polyline', points: l.pts, role: 'accent' });
  return sh;
}
const panel = (title, b, opt = {}) => ({ title, width: opt.width || +(b.W + 0.6).toFixed(2), height: opt.height || +(b.D + 0.6).toFixed(2), origin: [-0.3, -0.3], shapes: roomShapes(b, opt) });

const rm = R.rooms, kt = R.kitchen, dr = R.doors, rk = R.rack;
const minTxt = (k) => `${rm[k].min.W} × ${rm[k].min.D} m (${f2(rm[k].min.W * rm[k].min.D)}㎡)`;
const kMin = (k) => `${kt[k].min.W} × ${kt[k].min.D}`;
const th = (k, n) => rk[k].thresholds.find((t) => t.k === n);

// 그림 1 기물 카드
const card = (x, y, w, d, zones, label) => [...zones.map((z) => ({ kind: 'polygon', points: rect([x + z[0], y + z[1], x + z[2], y + z[3]]), role: 'zone' })), { kind: 'polygon', points: rect([x, y, x + w, y + d]), role: 'mass', label }];
const F1 = {
  id: 'F1', view: 'plan', wide: true,
  caption: '기물 카드를 같은 축척으로 놓은 그림. 회색은 몸체, 파란 면은 쓰는 자리다. (a) 집 안의 기물: 1인 침대(옆 0.6), 2인 침대(양옆·발치 0.6), 장(앞 0.9), 책상(의자 자리 0.9), 소파와 거실 탁자(틈 0.4~0.5), 조리대 한 칸(작업 통로 1.07). (b) 집 밖의 기물: 등진 랙 두 줄(깊이 1.1 × 2 + 틈 0.15)과 양쪽 지게차 통로(리치 트럭 2.44). 값은 표 2 의 팩 값이다 [C13, C14, C16, C10]. 그림은 우리 폴리곤으로 새로 그렸다.',
  panels: [
    { title: '(a) 집 안', width: 13.2, height: 4.0, origin: [-0.2, -0.3], shapes: [
      ...card(0.6, 0.6, 1.0, 2.0, [[-0.6, 0, 0, 2.0]], '1인 침대'),
      ...card(2.6, 0.6, 1.5, 2.0, [[-0.6, 0, 0, 2.0], [1.5, 0, 2.1, 2.0], [0, -0.6, 1.5, 0]], '2인 침대'),
      ...card(5.4, 2.4, 1.2, 0.6, [[0, -0.9, 1.2, 0]], '장'),
      ...card(7.0, 2.4, 1.2, 0.6, [[0, -0.9, 1.2, 0]], '책상'),
      ...card(8.6, 2.4, 2.2, 0.9, [[0, -0.4, 2.2, 0]], '소파'),
      ...card(9.2, 1.5, 1.0, 0.5, [], '탁자'),
      ...card(11.4, 2.4, 1.2, 0.6, [[0, -1.07, 1.2, 0]], '조리대'),
      { kind: 'dim', points: [[8.6, 3.3], [10.8, 3.3]], offset: 0.3 },
    ] },
    { title: '(b) 집 밖: 랙 겹줄', width: 13.2, height: 4.0, origin: [-0.2, -0.3], shapes: [
      ...card(4.3, 0.3, 2.35, 3.2, [[-2.44, 0, 0, 3.2], [2.35, 0, 4.79, 3.2]], '겹줄'),
      { kind: 'polyline', points: [[5.475, 0.3], [5.475, 3.5]], role: 'axis' },
      { kind: 'text', at: [3.1, 1.9], text: '통로', role: 'note' }, { kind: 'text', at: [7.9, 1.9], text: '통로', role: 'note' },
      { kind: 'dim', points: [[1.86, 0.3], [4.3, 0.3]], offset: -0.25, text: '2.44' }, { kind: 'dim', points: [[4.3, 0.3], [6.65, 0.3]], offset: -0.25, text: '2.35' },
    ] },
  ],
};

// 그림 2 관계 다섯
const rel = (title, shapes) => ({ title, width: 3.4, height: 3.0, origin: [-0.2, -0.2], shapes });
const F2 = {
  id: 'F2', view: 'diagram', wide: true,
  caption: '기물끼리 묶는 관계 다섯. 화살표는 쓰는 쪽(앞)이다. (a) 마주 봄: 앞끼리 마주하고 틈이 범위 안(소파–TV 장 2.1~2.7, 11자 부엌 1.07 이상). (b) 나란함: 같은 쪽을 보며 옆으로 늘어선다(침대 둘, 책상 줄). (c) 둘러쌈: 하나를 가운데 두고 둘레에 쓰는 자리가 돈다(식탁과 의자). (d) 이어짐: 몸체가 맞닿아 한 줄이 된다(ㄱ자 부엌의 모서리). (e) 등짐: 등을 대고 쓰는 자리를 바깥으로 낸다(등진 랙 두 줄). 계산기는 (a)(b)(d) 를 검사하고, (c)(e) 는 묶음 하나의 꼴로 미리 만들어 쓴다 [C18].',
  panels: [
    rel('(a) 마주 봄', [{ kind: 'polygon', points: rect([0.6, 0, 2.6, 0.8]), role: 'mass', label: '소파' }, { kind: 'polygon', points: rect([0.8, 2.2, 2.4, 2.6]), role: 'mass', label: 'TV' }, { kind: 'arrow', points: [[1.6, 0.9], [1.6, 2.1]], role: 'accent' }]),
    rel('(b) 나란함', [{ kind: 'polygon', points: rect([0.2, 0.6, 1.2, 2.6]), role: 'mass', label: '침대' }, { kind: 'polygon', points: rect([1.8, 0.6, 2.8, 2.6]), role: 'mass', label: '침대' }, { kind: 'arrow', points: [[0.7, 0.5], [0.7, 0.05]], role: 'accent' }, { kind: 'arrow', points: [[2.3, 0.5], [2.3, 0.05]], role: 'accent' }]),
    rel('(c) 둘러쌈', [{ kind: 'polygon', points: rect([1.0, 1.0, 2.2, 1.8]), role: 'mass', label: '식탁' }, ...[[1.3, 0.5], [1.9, 0.5], [1.3, 2.3], [1.9, 2.3]].map((p) => ({ kind: 'circle', at: p, r: 0.2, role: 'beyond' })), { kind: 'polygon', points: rect([0.3, 0.1, 2.9, 2.7]), role: 'ghost' }]),
    rel('(d) 이어짐', [{ kind: 'polygon', points: rect([0, 0, 2.4, 0.6]), role: 'mass', label: '줄 가' }, { kind: 'polygon', points: rect([0, 0.6, 0.6, 1.8]), role: 'mass' }, { kind: 'text', at: [1.0, 1.4], text: '줄 나', role: 'note' }, { kind: 'polyline', points: [[0, 0.6], [0.6, 0.6]], role: 'accent' }]),
    rel('(e) 등짐', [{ kind: 'polygon', points: rect([1.0, 0.2, 1.5, 2.6]), role: 'mass' }, { kind: 'polygon', points: rect([1.6, 0.2, 2.1, 2.6]), role: 'mass' }, { kind: 'arrow', points: [[0.95, 1.4], [0.3, 1.4]], role: 'accent' }, { kind: 'arrow', points: [[2.15, 1.4], [2.8, 1.4]], role: 'accent' }, { kind: 'text', at: [1.55, 2.8], text: '랙', role: 'note' }]),
  ],
};

// 그림 3 문턱 시험(놓는 방법의 수)
const heat = (k, title) => {
  const g = rm[k].grid, sh = [], [a, b] = [2.2, 3.8], s = 0.2;
  for (let W = a; W <= b + 1e-9; W = +(W + s).toFixed(1)) for (let D = W; D <= b + 1e-9; D = +(D + s).toFixed(1)) {
    const v = g[`${+W.toFixed(1)}x${+D.toFixed(1)}`]; if (!v) continue;
    const x = (W - a) / s * 0.42, y = (D - a) / s * 0.42;
    sh.push({ kind: 'polygon', points: rect([x, y, x + 0.4, y + 0.4]), role: v[0] === 0 ? 'ghost' : v[1] > 0 ? 'zone' : 'mass' });
    sh.push({ kind: 'text', at: [x + 0.2, y + 0.2], text: String(v[0]), size: 's', role: 'note' });
  }
  for (let i = 0; i <= 8; i += 2) { sh.push({ kind: 'text', at: [i * 0.42 + 0.2, -0.25], text: (a + i * s).toFixed(1), size: 's', role: 'note' }); sh.push({ kind: 'text', at: [-0.35, i * 0.42 + 0.2], text: (a + i * s).toFixed(1), size: 's', role: 'note' }); }
  return { title, width: 4.4, height: 4.4, origin: [-0.7, -0.5], shapes: sh };
};
const F3 = {
  id: 'F3', view: 'diagram', wide: true,
  caption: `같은 기물 묶음을 크기가 다른 방에 넣었을 때 놓는 방법의 수. 가로축은 짧은 변 W, 세로축은 긴 변 D(m, 0.2 간격만 보임). 숫자는 문에서 모든 쓰는 자리에 닿는 배치의 가짓수(기물마다 어느 벽·어느 꼴)다. 흐린 칸은 0, 회색 칸은 불편(쓰는 자리끼리 겹침)을 안고서만 풀리는 방, 파란 칸은 불편 없이 풀리는 방이다. (a) 1인 침실(침대·장·책상): 처음 풀리는 방 ${minTxt('bed1')}. (b) 2인 침실(침대 옆·발치 0.6, 장 1.8): ${minTxt('bed2')}. (c) 2인 침실을 Lifetime Homes 값 0.75 로 바꾸면 ${minTxt('bed2L')} [C9, C20, C21].`,
  panels: [heat('bed1', '(a) 1인 침실'), heat('bed2', '(b) 2인 침실 0.6'), heat('bed2L', '(c) 2인 침실 0.75')],
};

// 그림 4 방 풀기 결과(보기 크기)
const winOf = (W) => { const ww = Math.min(1.8, W - 0.6); return [(W - ww) / 2, (W + ww) / 2]; };
const F4 = {
  id: 'F4', view: 'plan', wide: true,
  caption: `계산기가 고른 배치(불편이 가장 적고, 문에서 가장 먼 자리까지 길이 가장 짧은 것). 가는 선 사각형은 몸체, 파란 면은 쓰는 자리, 흐린 호는 문 열림, 파란 선은 폭 0.6 m 사람이 문에서 각 쓰는 자리까지 걷는 길이다. 문을 열고 들어가 가구 사이로 지나갈 수 있는지를 이 선으로 본다. (a) 1인 침실 ${rm.bed1.show.W} × ${rm.bed1.show.D}: 방법 ${rm.bed1.show.ways}(불편 없음 ${rm.bed1.show.waysEasy}), 가장 먼 자리 ${f2(rm.bed1.show.pathMax)} m. (b) 2인 침실 ${rm.bed2.show.W} × ${rm.bed2.show.D}: 방법 ${rm.bed2.show.ways}, 모두 불편을 안는다(장 앞과 침대 발치가 겹침). (c) 거실 ${rm.living.show.W} × ${rm.living.show.D}: 소파와 TV 장이 마주 보고(2.1~2.7), 방법 ${rm.living.show.ways} [C14, C22, C23].`,
  panels: [panel('(a) 1인 침실', rm.bed1.show, { window: winOf(rm.bed1.show.W) }), panel('(b) 2인 침실', rm.bed2.show, { window: winOf(rm.bed2.show.W) }), panel('(c) 거실', rm.living.show)],
};

// 그림 5 문 자리
const dpanel = (key, title, door) => { const v = dr[key]; const b = v.best.placed ? v.best : { W: 3.0, D: 3.6 }; return { ...panel(`${title}: 방법 ${v.ways}`, b, { door, window: winOf(3.0) }), width: 3.6, height: 4.2 }; };
const F5 = {
  id: 'F5', view: 'plan', wide: true,
  caption: `같은 2인 침실(3.0 × 3.6, 위 벽 가운데에 창 ${f2(winOf(3.0)[1] - winOf(3.0)[0])} m)에서 문 자리만 바꾼 시험. (a) 문이 짧은 벽 끝에 있으면 방법 ${dr['corner+창'].ways}. (b) 짧은 벽 가운데로 옮기면 0. 우리 해석으로는 문 열림이 짧은 벽 가운데를 차지해, 양옆 0.6 을 둔 2인 침대(폭 2.7)나 장(1.8)과 그 앞 자리를 문 벽 쪽에 둘 수 없게 된다. (c) 긴 벽 끝으로 옮기면 ${dr['side+창'].ways}. 창을 없애면 각각 ${dr.corner.ways}, ${dr.middle.ways}, ${dr.side.ways}: 키 큰 장이 창 벽을 못 쓰는 규칙이 한두 가지를 지운다 [C24].`,
  panels: [dpanel('corner+창', '(a) 짧은 벽 끝', { wall: 0, at: 2.0, w: 0.9 }), dpanel('middle+창', '(b) 짧은 벽 가운데', { wall: 0, at: 1.05, w: 0.9 }), dpanel('side+창', '(c) 긴 벽 끝', { wall: 1, at: 0.1, w: 0.9 })],
};

// 그림 6 부엌 형식(최소 크기)
const F6 = {
  id: 'F6', view: 'plan', wide: true,
  caption: `부엌 배치 형식 다섯을 각각 처음 풀리는 크기의 방에 놓은 그림(같은 축척). 작업 줄 3.6 m(어림)를 一·ㄱ·ㄷ·11·섬으로 나누고, 조리대 앞 1.07 m 작업 통로는 한 사람이 쓰므로 서로 겹쳐도 불편으로 세지 않는다. (a) 一자 ${kMin('one')}. (b) ㄱ자 ${kMin('L')}. (c) ㄷ자 ${kMin('U')}: 가운데 줄이 벽에서 벽까지 닿아야 한다. (d) 11자 ${kMin('galley')}: 0.6 + 1.07 + 0.6 = 2.27 이 짧은 변의 문턱이다. (e) 섬 ${kMin('island')}: 섬 뒤에 0.9 지나는 길을 둔다. 문은 오른쪽 아래 [C13, C25].`,
  panels: ['one', 'L', 'U', 'galley', 'island'].map((k, i) => ({ ...panel(`(${'abcde'[i]}) ${kt[k].name}`, kt[k].best, { short: true }), width: 4.4, height: 4.4 })),
};

// 그림 7 거꾸로: 랙
const rackPanel = (k) => { const ex = rk[k].example; return { ...panel(`${rk[k].name}: X = ${ex.W}`, ex, { door: { wall: 0, at: 0, w: ex.W, swing: false }, short: true, maxPaths: 4 }), width: 12.6, height: 9.2 }; };
const graph = () => {
  const sh = [], sx = 0.9, sy = 2.0, x0 = 3.0;
  const col = { cb: 'opening', reach: 'accent', vna: 'opening' }, dy = { cb: 0.45, reach: -0.45, vna: 0 };
  for (const [k, v] of Object.entries(rk)) {
    const pts = []; let prev = null;
    for (const [X, n] of v.steps) { const y = Math.max(n, -0.5) * sy + 1.0, x = (X - x0) * sx; if (prev !== null && prev !== y) pts.push([x, prev]); pts.push([x, y]); prev = y; }
    sh.push({ kind: 'polyline', points: pts.filter((p, i, a) => i === 0 || i === a.length - 1 || p[1] !== a[i - 1][1] || p[1] !== a[i + 1][1]), role: col[k] });
    sh.push({ kind: 'text', at: [(13 - x0) * sx + 0.3, (Math.max(...v.steps.map((s) => s[1])) * sy + 1.0)], text: v.name, anchor: 'start', size: 's', role: 'note' }); sh.at(-1).at[1] += dy[k];
  }
  sh.push({ kind: 'polyline', points: [[(8.1 - x0) * sx, 0], [(8.1 - x0) * sx, 6.2]], role: 'axis' });
  sh.push({ kind: 'text', at: [(8.1 - x0) * sx, 6.5], text: '8.1', size: 's', role: 'note' });
  for (const X of [4, 6, 8, 10, 12]) sh.push({ kind: 'text', at: [(X - x0) * sx, -0.4], text: `${X}`, size: 's', role: 'note' });
  for (const n of [0, 1, 2]) sh.push({ kind: 'text', at: [-0.4, n * sy + 1.0], text: `겹줄 ${n}`, anchor: 'end', size: 's', role: 'note' });
  return { title: '(d) 칸 폭 X 에 드는 겹줄 수', width: 17.0, height: 7.6, origin: [-2.8, -1.2], shapes: sh };
};
const F7 = {
  id: 'F7', view: 'plan', wide: true,
  caption: `집 밖의 묶음(랙 줄 + 통로)을 같은 계산기로 풀어 기둥 간격을 거꾸로 뽑은 시험. 기둥 사이 한 칸(폭 X, 아래가 열린 교차 통로 3.0)에 양 끝 반줄과 가운데 겹줄을 넣고, 폭 1.1 m 지게차가 아래에서 들어와 모든 통로에 닿는지 본다. (a)(b)(c) 지게차마다 겹줄 하나가 처음 드는 칸: 카운터밸런스 ${th('cb', 1).X}, 리치 트럭 ${th('reach', 1).X}, 초협폭 ${th('vna', 1).X} m. (d) 칸 폭에 따른 겹줄 수: 계단의 문턱이 (k+1)(통로 + 2.35) 와 0.05 m 안에서 맞는다. 세로 점선은 주차에서 흔한 8.1 m 칸 [C10, C26].`,
  panels: [rackPanel('cb'), rackPanel('reach'), rackPanel('vna'), graph()],
};

// 그림 8 비움 요구
const F8 = {
  id: 'F8', view: 'plan', wide: true,
  caption: `비워 둔 자리를 요구로 적은 시험. 휠체어 1인 침실에 침대(옆 1.2), 장, 그리고 몸체 없는 기물 "회전 비움"(1.5 × 1.5, 파란 원은 지름 1.5)을 넣고, 폭 0.9 m 길로 닿는지 본다. 회전 비움은 쓰는 자리·문 열림과 겹쳐도 되고 몸체와는 겹치면 안 된다(ADA 304.4 의 허용을 옮김). (a) 처음 풀리는 방 ${minTxt('bedW')}. (b) ${rm.bedW.show.W} × ${rm.bedW.show.D}: 방법 ${rm.bedW.show.ways} [C3, C5, C15, C22].`,
  panels: [{ ...panel('(a) 최소', rm.bedW.best, { window: winOf(rm.bedW.best.W) }), width: 4.4, height: 4.6 }, { ...panel(`(b) ${rm.bedW.show.W} × ${rm.bedW.show.D}`, rm.bedW.show, { window: winOf(rm.bedW.show.W) }), width: 4.4, height: 4.6 }],
};

const packRows = PACK.map((p) => [p.what, Array.isArray(p.value) ? p.value.join('~') : String(p.value), p.key, p.src, p.date, p.grade]);
const sources = [
  { id: 'S1', title: 'U.S. Access Board, Guide to the ADA Standards, Chapter 3: Clear Floor or Ground Space and Turning Space', url: 'https://www.access-board.gov/ada/guides/chapter-3-clear-floor-or-ground-space-and-turning-space', kind: '해설' },
  { id: 'S2', title: '2010 ADA Standards for Accessible Design, 403.5 Clearances (CORADA 수록본)', url: 'https://www.corada.com/documents/2010ADAStandards/403-5', kind: '표준' },
  { id: 'S3', title: 'Centre for Accessible Environments, Lifetime Homes Criterion 7: Circulation Space', url: 'https://cae.org.uk/our-services/housing-services/lifetime-homes/7-circulation-space/', kind: '표준' },
  { id: 'S4', title: 'Cisco-Eagle, "Key Considerations for Warehouse Rack Aisle Widths", 2013-05-31', url: 'https://www.cisco-eagle.com/blog/2013/05/31/key-considerations-for-warehouse-aisle-widths/', kind: '해설' },
  { id: 'S5', title: 'Mecalux, Warehouse manual: Forklift aisle width and height', url: 'https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width', kind: '해설' },
  { id: 'S6', title: '저장소: #122 가구 종류와 속성 v0 보고서(NKBA·Houzz·편의 매뉴얼 값을 옮긴 주장 C14~C30, C45)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-furniture-types', kind: '해설' },
  { id: 'S7', title: 'Toyota Material Handling, Aisle width guide', url: 'https://baltic.toyota-forklifts.eu/guides/aisle-width-guide/', kind: '해설' },
  { id: 'S8', title: '저장소: research/cases/fit/ (12-25 회의의 시험 계산, README)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/cases/fit', kind: '도면' },
  { id: 'S9', title: '저장소: ADR-0068 과 회의록 meetings/2026-12-25-evening.md', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0068-parking-fixture-planting.md', kind: '원전' },
  { id: 'S10', title: '이 보고서의 계산기(fit.mjs, cards.mjs, run.mjs)와 results.json', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-27-room-fit', kind: '도면' },
  { id: 'S11', title: '기억·어림(팔레트·랙·지게차 치수, 작업 줄 길이, 설계 자료집의 통상 값)', url: '', kind: '해설' },
];

const C = (id, claim, source, locator, quote, grade) => ({ id, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? 'research 에이전트(WebFetch, 2026-12-27)' : '' });
const claims = [
  C('C1', '미국 ADA 기준의 휠체어 회전 공간은 지름 60 in(1.525 m) 이상의 원이나 T 자 꼴이다.', 'S1', '§304.3 Size', 'Turning space can be provided in the shape of a circle or a "T".', '원문확인'),
  C('C2', 'T 자 회전 공간은 전체 폭·깊이 60 in 이상이고 팔과 기둥은 각각 36 in 이상이다.', 'S1', '§304.3 그림 설명', '', '원문확인'),
  C('C3', '회전 공간은 기구 앞 빈 바닥 같은 다른 요구 공간과 겹칠 수 있고, 문이 회전 공간 안으로 열려도 된다.', 'S1', '§304.4', 'Doors can swing into the turning space.', '원문확인'),
  C('C4', '기구 앞 빈 바닥(clear floor space)은 30 × 48 in(0.76 × 1.22 m)이고 앞에서 다가가든 옆에서 다가가든 같다.', 'S1', '§305.2', '', '원문확인'),
  C('C5', '걷는 면의 유효 폭은 36 in(915 mm) 이상이고, 길이 24 in 이하 구간만 32 in 까지 줄일 수 있다.', 'S2', '403.5.1', 'the clear width of walking surfaces shall be 36 inches (915 mm) minimum', '원문확인'),
  C('C6', '폭 48 in 미만인 요소를 돌아 180° 꺾을 때는 들어가며 42 in, 꺾는 자리 48 in 가 필요하고, 꺾는 자리가 60 in 이면 면제된다.', 'S2', '403.5.2', '', '원문확인'),
  C('C7', 'Lifetime Homes 는 거실·식당에 지름 1500 mm 회전원 또는 1700 × 1400 mm 회전 타원을 요구한다.', 'S3', 'Criterion 7, living rooms', 'a clear turning circle of 1500mm diameter', '원문확인'),
  C('C8', 'Lifetime Homes 는 부엌 조리대·가전 앞면과 맞은편 고정 장애물 사이를 1200 mm 비우라고 한다.', 'S3', 'Criterion 7, kitchens', '', '원문확인'),
  C('C9', 'Lifetime Homes 는 큰 침실의 2인 침대 양옆과 발치에 폭 750 mm, 다른 침실은 침대 한쪽에 750 mm 빈 자리를 요구한다.', 'S3', 'Criterion 7, bedrooms', '750mm wide to both sides and the foot of a standard sized double bed', '원문확인'),
  C('C10', '랙 통로는 카운터밸런스 지게차가 약 12 ft(3.66 m), 리치 트럭이 8 ft(2.44 m)까지, 터릿·스윙 마스트 초협폭이 5 ft 6 in(1.68 m) 미만이다.', 'S4', '본문, 통로 종류별 문단', 'needs about 12 feet', '2차자료'),
  C('C11', '일방 통로는 가장 큰 지게차나 짐 폭에 600 mm 이상, 양방 통로는 900 mm 이상을 더한다.', 'S5', '통로 폭 절', '', '2차자료'),
  C('C12', '작업 통로 폭(Ast)은 지게차의 회전 반경과 짐 길이·폭에서 식으로 구하고 안전 여유 200 mm 를 더한다. 값은 차종의 사양서에 있다.', 'S7', '본문 식과 a 값', '', '2차자료'),
  C('C13', 'NKBA 는 부엌 작업 통로를 1인 1.07 m, 여럿 1.22 m, 지나는 길을 0.91 m 이상으로 권한다(#122 가 원문에서 옮김).', 'S6', '#122 C14, C15', '', '2차자료'),
  C('C14', '침대 옆 0.61 m, 소파–거실 탁자 0.41~0.46 m, 소파–맞은편 자리 2.1~2.7 m, 집의 책상 의자 자리 0.91 m 가 흔한 규칙이다(#122 가 Houzz 에서 옮김).', 'S6', '#122 C27~C29', '', '2차자료'),
  C('C15', '국내 편의법 해설은 침대 옆 활동 공간 1.2 m 와 1.5 × 1.5 m 회전 공간을 의무로 적는다(#122 가 옮김).', 'S6', '#122 C24', '', '2차자료'),
  C('C16', '장 앞 0.9 m 와 장·책상 1.2 × 0.6 m 는 #122 의 어림 값이다.', 'S6', '#122 C43, C45', '', '추정'),
  C('C17', '12-25 시험 계산은 놓는 방법을 기물마다 어느 벽에 붙는지의 조합으로 세고, 문은 한쪽 벽 끝·창은 맞은편 가운데로 고정했으며 벽마다 후보 25개까지만 길을 검사했다.', 'S8', 'README 본문', '', '원문확인'),
  C('C18', 'ADR-0068 은 가구를 랙·도크·주차 칸·객석까지 넣은 기물로 넓히고, 몸체나 문이 겹치면 불가, 쓰는 자리끼리 겹치면 불편으로 나눈다.', 'S9', 'ADR-0068 D-214, D-215', '', '원문확인'),
  C('C19', '책임자는 12-25 회의에서 건물을 가구를 채우는 공간을 만드는 것으로 봐도 무리가 없다고 했고, 배치 가능한 위치와 여유 동선의 계산을 더 발전시키자고 했다.', 'S9', '회의록 4절, 기억할 의견', '건물은 가구를 채우는 공간을 만드는 거라고', '원문확인'),
  C('C20', `계산기로 1인 침실(침대·장·책상)을 풀면 처음 풀리는 방은 ${minTxt('bed1')}이고, ${rm.bed1.show.W} × ${rm.bed1.show.D} 에서는 방법이 ${rm.bed1.show.ways} 가지(불편 없음 ${rm.bed1.show.waysEasy})로 는다.`, 'S10', 'results.json rooms.bed1', '', '추정'),
  C('C21', `2인 침실은 침대 옆·발치 0.6 이면 ${minTxt('bed2')}, 0.75(Lifetime Homes)면 ${minTxt('bed2L')}에서 처음 풀린다. 같은 배치 형식에서 팩 값 하나가 최소 넓이를 ${f2(rm.bed2L.min.W * rm.bed2L.min.D - rm.bed2.min.W * rm.bed2.min.D)}㎡ 바꾼다.`, 'S10', 'results.json rooms.bed2, bed2L', '', '추정'),
  C('C22', `휠체어 1인 침실(침대 옆 1.2, 회전 비움 1.5, 길 폭 0.9)은 ${minTxt('bedW')}에서 처음 풀린다. 회전 비움이 침대 옆 자리·문 열림과 겹치도록 허용했기 때문이다.`, 'S10', 'results.json rooms.bedW', '', '추정'),
  C('C23', `거실(소파·탁자가 TV 장과 2.1~2.7 m 로 마주 봄)은 ${minTxt('living')}에서 처음 풀리고, 마주봄 관계가 긴 변을 3.45~4.05 m(소파를 벽에 붙일 때)로 묶는다.`, 'S10', 'results.json rooms.living', '', '추정'),
  C('C24', `2인 침실 3.0 × 3.6 에서 문을 짧은 벽 끝에 두면 방법 ${dr['corner+창'].ways}, 가운데로 옮기면 0, 긴 벽 끝에 두면 ${dr['side+창'].ways} 이다.`, 'S10', 'results.json doors', '', '추정'),
  C('C25', `부엌 형식의 최소 방은 一자 ${kMin('one')}, ㄱ자 ${kMin('L')}, ㄷ자 ${kMin('U')}, 11자 ${kMin('galley')}, 섬 ${kMin('island')} m 이다(작업 줄 3.6, 통로 1.07).`, 'S10', 'results.json kitchen', '', '추정'),
  C('C26', `랙 칸 폭의 문턱은 (k+1)(통로 + 2.35) 와 0.05 m 안에서 맞는다: 겹줄 하나가 드는 칸은 카운터밸런스 ${th('cb', 1).X}, 리치 트럭 ${th('reach', 1).X}, 초협폭 ${th('vna', 1).X} m 이고, 8.1 m 칸에는 초협폭만 겹줄 하나가 든다.`, 'S10', 'results.json rack', '', '추정'),
  C('C27', '랙 한 줄 깊이 1.1 m(1.2 m 팔레트), 등진 두 줄 틈 0.15 m, 한 칸 2.8 m(보 2.7 + 기둥틀 0.1), 지게차 폭 1.1 m 는 어림이다.', 'S11', '기억', '', '추정'),
  C('C28', '작업 줄 3.6 m 는 냉장고 0.9, 놓는 자리 0.38, 개수대 0.8, 개수대 곁 0.61, 가열대 0.6, 가열대 곁 0.3 의 합으로 어림했다.', 'S11', '어림(#122 C18 의 놓는 자리 값 포함)', '', '추정'),
  C('C29', '프랑크푸르트 부엌(1926)은 1.9 × 3.4 m 의 한 사람용 붙박이 부엌이고 걸음 수를 줄이려는 테일러주의 시도였다(#122 가 옮김).', 'S6', '#122 C31, C33', '', '2차자료'),
  C('C30', '노이페르트의 「건축설계 지침」(1936 초판)은 기물과 사람의 치수에서 실의 크기를 끌어내는 자료집의 전형이다.', 'S11', '기억', '', '추정'),
  C('C31', '좌식 살림에서는 이부자리를 개어 넣고 같은 바닥을 낮에는 앉고 먹는 데 쓴다. 기물이 실의 용도를 고정하지 않는다(#122 C51).', 'S6', '#122 C51', '', '추정'),
];

const tally = claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
const data = {
  id: 'R-2026-12-27-room-fit',
  title: '기물로 방 풀기 v0: 놓는 방법의 수와 남는 바닥으로 방의 최소와 여유를 재고, 기물에서 방 크기를 거꾸로 뽑기',
  date: '2026-12-27', dept: 'research', issue: 125,
  summary: [
    `방 풀기 계산기(JS)를 만들었다: 방·문·창과 기물 카드를 넣으면 놓는 방법의 수, 남는 바닥, 문에서 쓰는 자리까지의 길을 낸다. 겹침은 불가(몸체·문)와 불편(쓰는 자리끼리)으로 나눈다.`,
    `문턱 시험: 1인 침실 ${rm.bed1.min.W}×${rm.bed1.min.D}, 2인 침실 ${rm.bed2.min.W}×${rm.bed2.min.D}(0.75 팩이면 ${rm.bed2L.min.W}×${rm.bed2L.min.D}), 거실 ${rm.living.min.W}×${rm.living.min.D}, 부엌 11자 짧은 변 ${kt.galley.minShort}. 2인 침실 3.0×3.6 은 문을 짧은 벽 가운데로 옮기면 방법이 ${dr['corner+창'].ways} → 0.`,
    `거꾸로: 랙 겹줄 + 통로를 같은 계산기로 풀면 기둥 칸 폭 = (k+1)(통로 + 2.35): 리치 트럭 ${th('reach', 1).X}, 카운터밸런스 ${th('cb', 1).X}, 초협폭 ${th('vna', 1).X} m. 8.1 m 칸은 초협폭만 맞는다.`,
    '관계 다섯(마주 봄·나란함·둘러쌈·이어짐·등짐)과 배치 형식표, 비움(회전 1.5)을 몸체 없는 기물로 적는 꼴, 액션 문장 7.',
    `주장 ${claims.length}: 원문확인 ${tally['원문확인'] || 0} / 2차자료 ${tally['2차자료'] || 0} / 추정 ${tally['추정'] || 0}. 결정 요청 셋(가장 중요: (가) 묶음을 부분으로, 관계를 기물 카드의 칸으로).`,
  ],
  abstract: `책임자는 건물을 "가구를 채우는 공간"으로 봐도 된다고 했다 [C19]. 이 보고서는 그 말을 계산으로 옮긴다. 기물(ADR-0068)을 몸체·쓰는 자리·붙는 쪽·높이의 카드로 적고, 기물끼리의 관계 다섯으로 묶음을 만들고, 방에 넣어 문에서 걸어 닿는 배치의 가짓수를 센다. 같은 묶음을 크기가 다른 방에 넣으면 처음 풀리는 문턱이 나온다: 1인 침실 ${minTxt('bed1')}, 2인 침실 ${minTxt('bed2')}. 문 하나를 짧은 벽 가운데로 옮기면 같은 2인 침실이 풀리지 않는다. 같은 계산기에 랙 줄과 지게차 통로를 넣으면 방 대신 기둥 간격이 나온다: 칸 폭은 (겹줄 수 + 1) × (통로 + 2.35) m 다. 숫자는 모두 팩 값이고 원문은 ADA·Lifetime Homes 만 직접 열었다. 결론은 셋이다. 방의 최소는 기물과 관계와 문이 함께 정하는 계산 결과이고, 묶음은 부분으로 둘 만하며, 비워 둘 자리는 몸체 없는 기물로 적으면 같은 검사에 들어간다.`,
  questions: [
    '가구(기물)끼리는 어떤 관계로 묶이나(마주 봄, 나란함, 둘러쌈, 이어짐). 묶음은 부분인가.',
    '실마다 배치 형식은 무엇이 있나(거실, 침실, 부엌 一·ㄱ·ㄷ·섬 등). 실의 크기·문·창이 배치 형식을 어떻게 가르나.',
    '가구 사이로 지나는 길은 어떻게 재고, 배치에서 실 크기의 아래 한계를 거꾸로 뽑을 수 있나.',
  ],
  method: '필지 요소 카드의 여섯 물음(종류 / 기준 / 배치 형식 / 다른 요소와의 관계 / 역사와 맥락 / 액션 문장) 차례로 적었다. 기준 값은 ADA 해설·표준 수록본과 Lifetime Homes 기준을 WebFetch 로 열어 확인했고, 부엌·침실·거실 값은 #122 보고서가 옮긴 값을 2차자료로 썼다. 랙 통로는 업체 해설 셋을 열었다. 12-25 시험 계산(research/cases/fit/, Python)을 JS 로 다시 만들었다(fit.mjs). 방은 직사각형, 기물은 벽을 따라 0.1 m 간격으로 놓고(띄울 수 있는 기물은 벽에서 0.1 m 간격으로 띄움), 깊이 우선으로 겹침과 관계를 검사한 뒤, 기물마다 어느 벽·어느 꼴인지(서명)마다 최대 25~40개 배치를 골라 0.05 m 격자에서 사람(폭 0.6, 휠체어 0.9, 지게차 1.1)이 문에서 모든 쓰는 자리에 닿는지 다익스트라로 검사했다. 놓는 방법의 수 = 길이 통하는 서명의 수다. run.mjs 가 시험을 돌려 results.json 을 쓰고 gen.mjs 가 data.json 을 만든다.',
  sources,
  claims,
  sections: [
    { title: '종류: 기물 카드와 묶음', body: [
      '**기물**, 곧 방에 놓이는 것 모두를 같은 카드 하나로 적는다. ADR-0068 이 가구를 랙·도크·주차 칸·객석까지 넓혔으므로 [C18], 카드는 집의 침대와 창고의 랙을 같은 칸으로 받아야 한다. 칸은 넷이다: **몸체**(바닥에 닿는 사각형과 높이), **쓰는 자리**(몸체 둘레에서 사람이 서거나 앉는 사각형, 쪽과 깊이), **붙는 쪽**(벽에 등을 대는지, 얼마나 띄울 수 있는지), **꼴**(같은 기물을 놓는 다른 방향, 예를 들어 1인 침대는 머리를 벽에 대거나 긴 변을 벽에 댄다) [F1].',
      '집 밖의 기물도 같은 카드에 들어간다. 랙 겹줄은 몸체 2.35 m 와 양쪽 쓰는 자리(지게차 통로)를 가진 기물이고, 통로 폭은 지게차의 종류가 정한다 [C10, C12]. 우리 말로 바꾸면 통로는 기물의 쓰는 자리이고, 마주한 두 줄이 하나의 통로를 나눠 쓴다.',
      { figure: 'F1' },
      '**묶음**, 곧 관계로 이어진 기물 여럿은 한 단위처럼 움직인다. 소파와 거실 탁자는 틈 0.4~0.5 m 로 붙어 다니고 [C14], ㄱ자 부엌의 두 줄은 모서리에서 맞닿아 한 줄이 된다. 계산기에서 묶음은 "기댐"(탁자는 소파 앞에 놓인다)과 "한 묶음 안의 겹침은 묶음 규칙이 정한다"는 두 장치로 들어간다. 우리 분류에서는 묶음이 **부분**(여러 원자가 늘 함께 놓이는 단위)의 후보다. 묶음 안의 관계는 고정이고 묶음 밖의 관계만 방이 푼다.',
    ] },
    { title: '기준: 법·치수는 팩 값으로', body: [
      '계산기의 숫자는 모두 이름 붙은 팩 값이다(ADR-0058). 값마다 출처와 발행일·시행일, 등급을 단다 [C1~C16]. 직접 연 원문은 ADA(회전 지름 1.5, 지나는 폭 0.915)와 Lifetime Homes(침대 옆 0.75, 부엌 앞 1.2, 거실 회전 1.5)다 [C1, C5, C7~C9]. 부엌 통로 1.07 과 침대 옆 0.6, 소파 거리는 #122 가 옮긴 값이라 2차자료로 둔다 [C13, C14].',
      { table: { caption: '표 1. 이 보고서가 쓴 팩 값(cards.mjs 의 PACK). 출처 S# 은 부록 C.', head: ['무엇', '값(m)', '팩 키', '출처', '발행·시행', '등급'], rows: packRows } },
      '같은 배치에 팩 하나만 바꿔도 문턱이 움직인다. 2인 침대 옆·발치를 0.6 에서 0.75 로 바꾸면 최소 방이 넓어진다 [C21]. 그래서 문턱은 "방의 성질"이 아니라 "팩 + 기물 + 관계 + 문의 계산 결과"로 적어야 한다.',
      '한국 법령 원문(장애인등편의법 시행규칙의 통로 폭·회전 공간)은 이번에 열지 않았다. 휠체어 침대 옆 1.2 와 회전 1.5 는 #122 의 해설 값을 이어 쓴다 [C15].',
    ] },
    { title: '배치 형식: 관계 다섯과 형식표', body: [
      '기물끼리의 관계는 다섯으로 적힌다 [F2]. **마주 봄**은 앞끼리 마주하고 틈이 범위 안인 것(소파–TV 장 2.1~2.7 m [C14], 11자 부엌의 두 줄 1.07 m 이상 [C13])이다. **나란함**은 같은 쪽을 보고 옆으로 늘어선 것, **둘러쌈**은 하나를 가운데 두고 쓰는 자리가 둘레를 도는 것(식탁과 의자), **이어짐**은 몸체가 맞닿아 한 줄이 되는 것(부엌 모서리), **등짐**은 등을 대고 쓰는 자리를 바깥으로 내는 것(등진 랙)이다. 우리 해석으로는 넷(마주 봄·나란함·둘러쌈·이어짐)에 등짐을 더해야 랙과 객석까지 덮는다.',
      { figure: 'F2' },
      { table: { caption: '표 2. 관계표. "계산"은 계산기가 검사하는 방법이다.', head: ['관계', '예', '재는 값', '계산'], rows: [
        ['마주 봄', '소파–TV 장, 11자 부엌, 섬–줄, 책상 둘', '앞–앞 틈(범위), 옆 겹침 ≥ 짧은 폭의 절반', '벽이 맞은편이고 틈이 범위 안'],
        ['나란함', '침대 둘, 책상 줄, 주차 칸', '옆 틈', '같은 벽, 옆 틈이 범위 안'],
        ['둘러쌈', '식탁–의자, 회의 탁자', '둘레 쓰는 자리 깊이(의자 뒤 0.81~1.12)', '묶음 하나의 꼴로 미리 만듦'],
        ['이어짐', 'ㄱ·ㄷ자 부엌, 랙 칸', '맞닿은 길이 ≥ 깊이', '몸체가 맞닿음(꺾임은 다른 벽)'],
        ['등짐', '등진 랙 두 줄, 객석 줄', '등 틈(0.15)', '묶음 하나의 꼴(겹줄)로 미리 만듦'],
        ['기댐', '소파 앞 탁자', '틈 0.4~0.5, 가운데 맞춤', '앞 기물에 기대 후보를 만듦'],
      ] } },
      '실마다 배치 형식은 이 관계들의 조합으로 이름 붙는다. 부엌은 一·ㄱ·ㄷ·11·섬이 모두 "작업 줄 + 작업 통로"의 다른 접기이고, 계산기로 각각의 최소 방을 구했다 [F6, C25]. 11자의 짧은 변 문턱은 0.6 + 1.07 + 0.6 = 2.27 m 로 계산과 맞는다. ㄷ자는 가운데 줄이 벽에서 벽까지 닿아야 하므로 방 폭이 곧 줄 길이가 된다.',
      { figure: 'F6' },
      { table: { caption: '표 3. 배치 형식표(이 보고서의 시험값). 최소 방은 문을 짧은 벽 끝에 둔 경우다.', head: ['실', '형식', '쓰는 관계', '최소 방(m)', '가르는 것'], rows: [
        ['침실 1인', '침대 머리벽 / 긴 변 벽', '나란함(장·책상)', `${rm.bed1.min.W} × ${rm.bed1.min.D}`, '문 열림, 창 벽에 키 큰 장 불가'],
        ['침실 2인', '침대 머리벽(양옆·발치)', '마주 봄(장–침대 발치는 불편)', `${rm.bed2.min.W} × ${rm.bed2.min.D}`, '문 자리(가운데면 0), 침대 옆 팩 값'],
        ['침실 휠체어', '침대 + 회전 비움', '비움은 쓰는 자리와 겹침 허용', `${rm.bedW.min.W} × ${rm.bedW.min.D}`, '길 폭 0.9, 비움 겹침 규칙'],
        ['거실', '벽붙이 마주 봄 / 띄운 소파', '마주 봄, 기댐', `${rm.living.min.W} × ${rm.living.min.D}`, '마주봄 거리 2.1~2.7 이 긴 변을 묶음'],
        ...['one', 'L', 'U', 'galley', 'island'].map((k) => ['부엌', `${kt[k].name}`, k === 'galley' || k === 'island' ? '마주 봄' : k === 'one' ? '—' : '이어짐(꺾임)', kMin(k), k === 'U' ? '방 폭 = 가운데 줄' : k === 'island' ? '섬 뒤 길 0.9' : '작업 통로 1.07']),
      ] } },
    ] },
    { title: '다른 요소와의 관계: 방 풀기, 문턱, 거꾸로', body: [
      { h3: '방 풀기 계산기' },
      '계산기는 방과 기물을 받아 셋을 낸다: **놓는 방법의 수**(문에서 모든 쓰는 자리에 걸어 닿는 배치를 기물마다 어느 벽·어느 꼴인지로 센 가짓수, 곧 여유), **남는 바닥**(몸체·쓰는 자리·문 열림 어디에도 들지 않은 바닥), **문에서 자리까지의 길**(폭 0.6 m 사람의 중심이 지나는 최단 경로). 겹침은 ADR-0068 대로 나눈다 [C18]: 몸체끼리, 몸체와 문 열림, 몸체와 남의 쓰는 자리는 불가이고, 쓰는 자리끼리와 쓰는 자리와 문 열림은 불편으로 세어 남긴다. 12-25 시험 계산의 규칙을 이어받되 [C17], 길은 표본이 아니라 서명마다 최대 40개 배치를 고르게 골라 검사한다.',
      { figure: 'F4' },
      `그림 4 (a) 1인 침실 ${rm.bed1.show.W} × ${rm.bed1.show.D} 에서 바닥 ${rm.bed1.show.tally.floor}㎡ 가운데 몸체 ${rm.bed1.show.tally.body}, 쓰는 자리 ${rm.bed1.show.tally.use}, 문 열림 ${rm.bed1.show.tally.door}, 남는 바닥 ${rm.bed1.show.tally.free}㎡ 이고, 사람이 걸어 닿는 바닥은 ${rm.bed1.show.tally.walk}㎡ 다 [C20]. 2인 침실 ${rm.bed2.show.W} × ${rm.bed2.show.D} 은 방법이 ${rm.bed2.show.ways} 가지인데 모두 장 앞과 침대 발치가 겹치는 불편을 안는다.`,
      { h3: '문턱 시험' },
      '같은 배치 형식을 크기가 다른 방에 넣으면 처음 풀리는 문턱과 여유가 늘어나는 모양이 함께 보인다 [F3]. 문턱 근처에서는 방법이 한두 가지이고 모두 불편을 안는다. 0.3~0.5 m 커지면 불편 없는 배치가 생긴다. 우리 말로 바꾸면 "최소"는 불가에서 불편으로 넘어가는 선이고, "여유"는 불편 없는 방법의 수다.',
      { figure: 'F3' },
      '문과 창도 배치 형식을 가른다 [F5]. 2인 침실 3.0 × 3.6 에서 문을 짧은 벽 가운데로 옮기면 방법이 0 이 된다 [C24]. 우리 해석으로는 문 열림(0.9 × 0.9)이 짧은 벽 가운데를 차지해, 양옆 0.6 을 둔 2인 침대(폭 2.7)나 장과 그 앞 자리를 문 벽 쪽에 둘 수 없게 되기 때문이다(계산기는 이유를 내지 않고 가짓수만 낸다). 창은 키 큰 장이 창 벽을 못 쓰게 해서 한두 가지를 지운다.',
      { figure: 'F5' },
      { h3: '거꾸로: 기물에서 기둥 간격을' },
      `같은 계산기에 랙 줄과 통로를 넣고 방 대신 기둥 사이 한 칸을 풀면, 칸 폭 X 를 키울 때 겹줄이 하나씩 드는 계단이 나온다 [F7]. 계단의 문턱은 (겹줄 수 + 1) × (통로 + 2.35) 와 0.05 m 안에서 맞는다 [C26]. 리치 트럭(통로 2.44 [C10])이면 겹줄 하나에 ${th('reach', 1).X} m, 카운터밸런스(3.66)면 ${th('cb', 1).X} m 다. 주차에서 흔한 8.1 m 칸에는 초협폭(1.68)만 겹줄 하나가 들어맞고, 리치 트럭은 반줄 둘에 통로 하나만 들어 ${f2(8.1 - th('reach', 0).X)} m 가 남는다. 랙 칸 방향(통로를 따라)은 랙 한 칸 2.8 m 의 배수가 기둥 간격이다 [C27].`,
      { figure: 'F7' },
      '거꾸로 뽑기는 방에도 똑같이 된다. 그림 3 의 문턱이 곧 "이 기물 묶음이 요구하는 방 크기"이고, 랙에서는 같은 문턱이 "이 지게차가 요구하는 기둥 간격"이다. 층고는 이번에 뽑지 않았다(랙 단 수 × 단 높이 + 지게차 여유로 같은 꼴이 될 것으로 본다, 추정).',
      { h3: '비워 둔 자리도 요구로' },
      '**비움**, 곧 몸체 없는 기물로 비워 둘 자리를 적자고 제안한다. 휠체어 회전 공간은 지름 1.5 m 를 비워야 하지만 [C1, C15], ADA 는 그 공간이 기구 앞 빈 바닥과 겹치고 문이 그 안으로 열려도 된다고 한다 [C3]. 그래서 비움은 "몸체와는 불가, 쓰는 자리·문 열림과는 겹쳐도 됨, 문에서 닿아야 함"이라는 세 규칙을 가진 기물로 적을 수 있다. 계산기에 이것을 넣으면 휠체어 1인 침실이 풀린다 [F8, C22].',
      { figure: 'F8' },
      { note: '비움 요구의 꼴(제안): 비움 <이름> 크기 <w × d | 지름> · 겹침 { 몸체: 불가, 쓰는 자리: 허용, 문 열림: 허용 } · 닿음 <문 | 다른 기물의 쓰는 자리> · 자리 <방 어디나 | 기물 곁> · 팩 <키>. 예: 비움 "회전" 지름 1.5 · 겹침 {몸체 불가, 쓰는 자리 허용, 문 열림 허용} · 닿음 문 · 자리 방 어디나 · 팩 turn.' },
    ] },
    { title: '역사와 맥락', body: [
      '기물에서 실의 크기를 끌어내는 생각은 새롭지 않다. 프랑크푸르트 부엌(1926)은 한 사람의 걸음 수에서 1.9 × 3.4 m 를 끌어냈고 [C29], 노이페르트류 자료집은 기물과 사람의 치수를 모아 실의 크기를 찾게 했다 [C30]. 이 보고서가 더한 것은 "몇 가지로 놓을 수 있나"를 세는 일이다. 자료집은 놓는 방법 하나를 그리지만 계산기는 가짓수와 그것이 사라지는 문턱을 낸다.',
      '한국 집에서는 이 셈이 늘 맞지는 않는다. 좌식 살림은 같은 바닥을 시간에 따라 다르게 쓰고 기물이 실의 용도를 고정하지 않는다 [C31]. 기물 카드에 "치울 수 있음"과 시간대를 더해야 할 수 있다(다음 질문).',
    ] },
    { title: '액션 문장', body: [
      '같은 계산을 DSL 문장으로 적으면 다음과 같다. 문장은 형식 언어의 결정이 아니고, 계산기의 입력과 출력에 이름을 붙인 시안이다 [C18].',
      { list: [
        '기물 놓기: "2인 침대를 침실 R1 의 머리벽에 놓는다, 쓰는 자리 양옆·발치 팩 bed.side."',
        '묶음 만들기: "소파 S 앞에 거실 탁자를 0.4~0.5 띄워 기댄다." → 묶음 "소파 묶음"',
        '관계 걸기: "소파 묶음과 TV 장을 2.1~2.7 로 마주 보게 한다."',
        '비움 놓기: "침실 R2 에 회전 비움 지름 1.5 를 둔다, 문에서 닿는다."',
        '방 풀기(읽어내기): "침실 R1 을 푼다." → 방법 3, 불편 없음 0, 남는 바닥 1.44㎡, 가장 먼 자리 2.75 m',
        '문턱 찾기(거꾸로): "1인 침실 묶음의 최소 방을 찾는다, 짧은 변 2.0~3.6." → 2.2 × 3.2',
        '기둥 간격 뽑기(거꾸로): "리치 트럭 랙 겹줄 1 이 드는 칸 폭을 찾는다." → 9.6 m',
      ] },
    ] },
  ],
  conclusion: [
    `방의 최소는 계산 결과다. 같은 2인 침대와 장도 팩 값 하나(0.6 → 0.75)나 문 자리 하나로 풀리고 안 풀린다 [C21, C24]. 그래서 우리에게는 방 크기를 유형 카드에 숫자로 박지 말고, "기물 묶음 + 관계 + 문 + 팩 → 문턱"의 검사로 두는 것이 맞다. 엔진의 판정 넷(불가·조건부·가능·미정, ADR-0066)에 그대로 들어간다: 0 이면 불가, 불편만 남으면 조건부, 불편 없는 방법이 있으면 가능.`,
    '묶음은 부분으로 둘 만하다. 소파 묶음, ㄱ자 줄, 랙 겹줄은 안의 관계가 고정이고 밖에서는 한 기물처럼 움직인다. 관계 다섯 가운데 셋은 계산기가 검사하고 둘(둘러쌈, 등짐)은 묶음의 꼴로 미리 만든다. 이것을 형식 언어에 넣을지는 결정 요청 (가)다.',
    `거꾸로 뽑기는 집과 창고에서 같은 꼴이다. 침실의 문턱과 랙의 기둥 칸 폭이 같은 계산기에서 나왔고, 랙에서는 (k+1)(통로 + 2.35) 라는 식과 맞았다 [C26]. 다음은 이것을 매스 단계의 격자 제안(구조 형식 #135, 지하 먼저 #143)에 잇고, 거실·부엌·식당이 이어진 실과 층고까지 넓히는 일이다.`,
  ],
  limitations: [
    '방은 직사각형 하나, 문은 하나, 기물은 벽에 붙이거나 벽에서 띄우는 것만 다룬다. 비스듬히 놓기와 방 가운데 자유 배치(식탁)는 묶음 꼴로만 들어간다.',
    '길 검사는 서명마다 최대 25~40개 배치의 표본이다. 표본 밖에서만 길이 통하는 서명은 놓쳐 방법 수가 조금 적게 나올 수 있다(12-25 시험 계산과 같은 한계).',
    '쓰는 자리 "닿음"은 사람 중심이 그 사각형 안에 들어오는 것으로 쟀다. 침대에 눕기, 장 문짝의 회전 같은 동작은 따로 검사하지 않는다.',
    '한국 법령 원문(장애인등편의법 시행규칙, 건축물의 피난·방화구조 등의 기준에 관한 규칙의 객석 통로, KS 가구 치수)은 이번에 열지 않았다. 객석은 시험하지 않았다.',
    '랙 깊이·틈·칸·지게차 폭은 어림이고, 통로 폭은 업체 해설(2차자료)이다. 실제 통로는 차종 사양서의 식으로 구한다 [C12].',
    '3D 뷰어 도판(선택)은 시간 안에 만들지 못했다.',
  ],
  next: [
    '이어진 실(거실 + 식당 + 부엌)을 한 방으로 풀고, 지나는 길(현관 → 발코니)을 요구로 넣으면 문턱이 어떻게 바뀌나.',
    '랙 단 수와 지게차 들어올림 높이에서 층고를 거꾸로 뽑을 수 있나. 객석(줄 + 통로 + 피난 거리)도 같은 꼴인가.',
    '좌식 살림처럼 시간대에 따라 치우는 기물을 카드에 어떻게 적나.',
  ],
  figures: [F1, F2, F3, F4, F5, F6, F7, F8],
};
// 칸의 origin 을 풀어 좌표를 0 부터로 옮긴다(빌더는 0~width 를 그린다)
const r3 = (v) => Math.round(v * 1000) / 1000;
for (const f of data.figures) for (const p of f.panels || []) {
  const [ox, oy] = p.origin || [0, 0]; delete p.origin; p.title = p.title.replace(/^\([a-e]\) /, '');
  for (const sh of p.shapes) {
    if (sh.points) sh.points = sh.points.map(([x, y]) => [r3(x - ox), r3(y - oy)]);
    if (sh.at) sh.at = [r3(sh.at[0] - ox), r3(sh.at[1] - oy)];
    if (sh.labelAt) sh.labelAt = [r3(sh.labelAt[0] - ox), r3(sh.labelAt[1] - oy)];
  }
}
writeFileSync(new URL('./data.json', import.meta.url), JSON.stringify(data, null, 1) + '\n');
console.log('claims', claims.length, tally);
