// #130 도판. 무지개떡을 같은 시점에서 여러 그림체로 다시 그린다. 계산은 render.mjs, 건물은 scene.mjs.
import { render, roleConflicts, visibleEdges, frame, r3 } from './render.mjs';
import { floorBoxes, interior, cutScene, ST, END, W, D, TOP, FL, USE_ROLE, TRANSFER_UNDER, SK, SL } from './scene.mjs';
import { box } from './render.mjs';

// 공통 시점: 남서쪽 위. 수평으로 남쪽에 더 가깝게(긴 남쪽 면이 넓게 보이게), 내려다보는 각 30°
const H = [-Math.sin(Math.PI / 6), -Math.cos(Math.PI / 6)];
const EL = Math.PI / 6;
export const VIEW = { type: 'ortho', dir: [H[0] * Math.cos(EL), H[1] * Math.cos(EL), Math.sin(EL)] };
export const WORM = { type: 'ortho', dir: [H[0] * Math.cos(EL), H[1] * Math.cos(EL), -Math.sin(EL)] };
const TARGET = [W / 2, D / 2, 10];
const DIST = 90;
export const BIRD = { type: 'persp', eye: TARGET.map((t, i) => t + VIEW.dir[i] * DIST), target: TARGET, f: DIST };
export const SECP = { type: 'persp', eye: [W / 2, -20, 7.5], target: [W / 2, 8, 7.5], f: 28 };

export const CHECKS = [];
const ok = (name, cond, extra = '') => { CHECKS.push({ name, ok: !!cond }); if (!cond) { console.error(`실패: ${name} ${extra}`); process.exitCode = 1; } };

// 면 목록 → 패널 도형. mode: fill(면 칠) / line(보이는 모서리만) / fill+edge(면 칠 + 보이는 모서리 가는 선)
// pre: 맨 뒤에 깔리는 면(그림자 윤곽 등, 선으로만), post: 면 위 글자·화살표
function toPanel(title, layers, { pad = 1.2, texts = [], fr = null, k = 1 } = {}) {
  const all = layers.flatMap((l) => l.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y]) => [x * k, y * k]) })));
  const F = fr || frame(all.map((f) => f.pts), pad);
  const T = ([x, y]) => [r3(x - F.x0), r3(y - F.y0)];
  const shapes = [];
  let at = 0;
  for (const l of layers) {
    const fs = all.slice(at, at + l.faces.length); at += l.faces.length;
    if (l.mode !== 'line') for (const f of fs) if (f.role !== 'none') shapes.push({ kind: 'polygon', points: f.pts.map(T), role: f.role });
    if (l.mode === 'line' || l.mode === 'fill+edge') {
      // 선은 이 층과 그 앞(뒤 층들)의 면으로 자른다
      const later = all.slice(at - l.faces.length);
      const edges = visibleEdges(later).filter((s) => fs.some((f) => onPoly(s, f.pts)));
      const acc = l.accent ? fs.filter(l.accent) : [];
      for (const [p, q] of edges) shapes.push({ kind: 'polyline', points: [T(p), T(q)], role: acc.some((f) => onPoly([p, q], f.pts)) ? 'accent' : l.edgeRole || 'beyond' });
    }
  }
  for (const t of texts) shapes.push({ ...t, at: t.at ? T(t.at) : undefined, points: t.points ? t.points.map(T) : undefined });
  return { title, width: r3(F.w), height: r3(F.h), shapes: shapes.map((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined))) };
}
// 선분이 그 다각형의 테두리 위에 있나(모서리 주인 찾기)
function onPoly([p, q], P) {
  const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const cr = (b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = ((m[0] - a[0]) * (b[0] - a[0]) + (m[1] - a[1]) * (b[1] - a[1])) / (len * len);
    if (Math.abs(cr) / len < 1e-3 && t > -1e-6 && t < 1 + 1e-6) return true;
  }
  return false;
}
// 화면 좌표의 3D 점(글자 자리)
import { camera } from './render.mjs';
const P = (cam, p) => camera(cam).project(p);

function faces(name, boxes, cam) {
  const fs = render(boxes, cam, { name });
  const bad = roleConflicts(fs);
  ok(`${name}: 화가 순서와 role 칠 순서가 겹치는 면에서 어긋나지 않는다`, bad.length === 0, JSON.stringify(bad.slice(0, 3)));
  return fs;
}

// 그림에 쓰는 장면 ----------
const useBoxes = (st = ST, gap = 0) => floorBoxes({ st, gap });
const label = (cam, p, text, more = {}) => ({ kind: 'text', at: P(cam, p), text, anchor: 'start', size: 's', ...more });

// 그림 2: 겉 셋 (선만 · 색면 용도 · 층 벌리기)
export function F2() {
  const fLine = faces('선만', floorBoxes({ role: 'mass' }), VIEW);
  const fCol = faces('색면', useBoxes(), VIEW);
  const fExp = faces('층 벌리기', useBoxes(ST, 6), VIEW);
  const right = (z, gap = 0) => [W + SK + 1.5, 0, z + gap];
  const fr = frame([...fExp.map((f) => f.pts)], 1.2);
  const wide = { ...fr, w: fr.w + 7 };
  const mid = (a, b) => (a + b) / 2;
  const zs = { 상업: [0, 4.5], 업무: [4.5, 12.3], 주거: [12.3, TOP] };
  return {
    id: 'F2', view: 'axon', wide: true,
    caption: '같은 건물, 같은 시점(남서쪽 위 30°, 평행 투영), 같은 축척의 겉 그림체 셋. (a) 선만: 면을 칠하지 않고 보이는 모서리만 그렸다. 층 선과 외곽이 같은 굵기라 층위가 없다. (b) 색면 용도: 면을 용도 색으로 칠하고 그림자·질감을 버렸다. 상업은 회색, 업무는 옅은 회색, 주거는 파랑이다. (c) 층 벌리기: 같은 색면을 용도 경계에서 6 m씩 띄웠다. 붙어 있을 때 안 보이던 층 사이 경계가 윗면으로 드러난다. 세 칸 모두 상자 7개(층마다 하나)를 render.mjs 로 투영했고, 가려진 모서리는 앞의 면으로 잘라 냈다. 원본 도판이 아니라 무지개떡 기록(#117)으로 다시 그린 것이다 [C6, C35, C36].',
    panels: [
      toPanel('선만', [{ faces: fLine, mode: 'line' }], { fr: wide }),
      toPanel('색면 용도', [{ faces: fCol, mode: 'fill+edge' }], { fr: wide, texts: Object.entries(zs).map(([u, [a, b]]) => label(VIEW, right(mid(a, b)), u)) }),
      toPanel('층 벌리기', [{ faces: fExp, mode: 'fill+edge' }], { fr: wide, texts: Object.entries(zs).map(([u, [a, b]], i) => label(VIEW, right(mid(a, b), 6 * i), u)) }),
    ],
  };
}

// 그림 3: 속 셋 (껍질 벗기기 · 단면 액소노 포셰 · 평면 절단 액소노)
export function F3() {
  const peel = faces('껍질 벗기기', interior({ skins: ['N', 'E'], roof: false }), VIEW);
  const sec = faces('단면 액소노', cutScene(interior(), 1, 8, '+'), VIEW);
  const zc = FL[4].z + 1.2; // 5층 바닥 + 1.2 m 에서 자른다(뷰 정의서의 기본 절단 높이)
  const plan = faces('평면 절단', cutScene(interior(), 2, zc, '-'), VIEW);
  const fr = frame([...peel, ...sec, ...plan].map((f) => f.pts), 1.2);
  const wide = { ...fr, w: fr.w + 9 };
  const t = (cam, p, s) => label(cam, p, s);
  return {
    id: 'F3', view: 'axon', wide: true,
    caption: '같은 시점·축척에서 속을 보이는 그림체 셋. (a) 껍질 벗기기: 남쪽·서쪽 외피와 지붕을 걷어 판·기둥·벽·코어를 드러냈다. 아래 세 층은 8 m 기둥 격자, 위 네 층은 4 m 벽 줄이고, 그 사이 두꺼운 판이 전이 판 T1 이다. (b) 단면 액소노 + 포셰: y = 8 m 에서 남쪽 반을 잘라 냈다. 잘린 면은 절단 채움(포셰, 빌더에서는 중간 회색)에 굵은 선을 둘렀고, 너머는 옅은 면이다. (c) 평면 절단 액소노: 5층 바닥 위 1.2 m(뷰 정의서의 기본 절단 높이)에서 위를 걷어 냈다. 벽 줄이 평면 포셰로 읽히고 아래층은 겉으로 남는다. 모두 화가 순서로 칠했고, role 칠 순서와 어긋나는 면 쌍이 겹치지 않음을 검사했다 [C21, C34, C35, C36].',
    panels: [
      toPanel('껍질 벗기기', [{ faces: peel, mode: 'fill' }], { fr: wide, texts: [t(VIEW, [W + 1.5, 0, FL[3].z - 0.6], 'T1')] }),
      toPanel('단면 액소노 + 포셰', [{ faces: sec, mode: 'fill' }], { fr: wide, texts: [t(VIEW, [W + 1.5, 8, zc], '자른 면')] }),
      toPanel('평면 절단 액소노', [{ faces: plan, mode: 'fill' }], { fr: wide, texts: [t(VIEW, [W + 1.5, 0, zc], '5층 +1.2 m')] }),
    ],
  };
}

// 그림 4: 시점이 바뀌는 셋 (올려다본 액소노 · 새 눈 투시 · 단면 투시)
export function F4() {
  const zc = 1.2;
  const worm = faces('올려다본 액소노', cutScene(interior({ skins: ['N', 'E'] }), 2, zc, '+'), WORM);
  const bird = faces('새 눈 투시', floorBoxes({ role: 'mass' }), BIRD);
  // 그림자 윤곽: 해가 북동쪽 위(방위 45°, 고도 40°)에 있어 그림자는 보는 사람 쪽으로 떨어진다
  const sun = [-Math.cos(1.2) * Math.SQRT1_2, -Math.cos(1.2) * Math.SQRT1_2, -Math.sin(1.2)];
  const drop = (p) => [p[0] - (sun[0] / sun[2]) * p[2], p[1] - (sun[1] / sun[2]) * p[2], 0];
  const corners = [[-SK, -SK], [W + SK, -SK], [W + SK, D + SK], [-SK, D + SK]];
  const pts3 = [...corners.map(([x, y]) => [x, y, 0]), ...corners.map(([x, y]) => drop([x, y, TOP]))];
  const hull2 = hullXY(pts3);
  const cb = camera(BIRD);
  const shadow = [{ pts: hull2.map((p) => cb.project([p[0], p[1], 0])), role: 'none' }];
  const secp = faces('단면 투시', cutScene(interior(), 1, 8, '+'), SECP);
  const k = 1;
  const fw = frame(worm.map((f) => f.pts), 1.2);
  const fb = frame([...bird, ...shadow].map((f) => f.pts), 1.2);
  const fs = frame(secp.map((f) => f.pts), 1.2);
  return {
    id: 'F4', view: 'axon', wide: true,
    caption: '시점이나 투영이 바뀌는 그림체 셋. (a) 올려다본 액소노(슈아지식): 같은 방위에서 아래로 30° 올려다보았다. 1층 바닥 위 1.2 m 에서 아래를 걷어 내고 남·서 외피도 걷어, 잘린 기둥·코어(포셰) 위로 층마다 판의 아랫면이 겹겹이 보인다. (b) 새 눈 투시: 같은 방위·같은 높이각의 원근 투영이다. 그림자는 해를 북동쪽 위(고도 69°)에 두고 윤곽선(흐린 선)으로만 그렸다. 빌더에 그림자 채움이 없어서다. (c) 단면 투시(1점): 남쪽에서 정면으로, y = 8 m 단면을 원근으로 보았다. 바닥 윗면과 천장 아랫면이 소실점으로 모인다. (a)(b) 는 그림 2·3 과 같은 방위, (c) 만 정면이다 [C3, C4, C7, C8].',
    panels: [
      toPanel('올려다본 액소노', [{ faces: worm, mode: 'fill' }], { fr: fw }),
      toPanel('새 눈 투시 + 그림자 윤곽', [{ faces: shadow, mode: 'line', edgeRole: 'ghost' }, { faces: bird, mode: 'fill+edge' }], { fr: fb }),
      toPanel('단면 투시', [{ faces: secp, mode: 'fill' }], { fr: fs, k }),
    ],
  };
}
function hullXY(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && c(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length >= 2 && c(hi.at(-2), hi.at(-1), q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}

// 그림 5: 단계 매스 다이어그램(BIG 식 만화 칸). 기록 줄이 곧 칸이다
export function F5() {
  const m1 = faces('단계 1', [box([-SK, -SK, 0], [W + SK, D + SK, TOP], 'mass')], VIEW);
  const m2 = faces('단계 2', useBoxes(ST, 0), VIEW);
  const env = render([box([-SK, -SK, 0], [W + SK, D + SK, TOP], 'ghost')], VIEW, { name: '외곽' });
  const inside = interior({ skins: [], roof: false }).filter((b) => ['C1', 'C2', 'shaft', 'T1'].includes(b.part));
  const m3 = faces('단계 3', inside, VIEW);
  const m4 = faces('단계 4', useBoxes(END, 0), VIEW);
  const fr = frame(m1.map((f) => f.pts), 1.2);
  return {
    id: 'F5', view: 'axon', flow: true,
    caption: '단계 매스 다이어그램: 무지개떡 기록 줄을 칸으로 끊어 같은 시점에서 그렸다. (a) 2번 줄 덩어리 놓기. (b) 3~5번 줄 기능 범위 셋(색면). (c) 6~11번 줄 코어 둘·샤프트·전이 판. 덩어리는 흔적선(외곽의 보이는 모서리)으로 남겼다. (d) 18~19번 줄 3층을 주거로 바꾼 뒤. 바뀐 층을 파란 굵은 선으로 둘렀다. 칸 하나가 기록의 한 구간이라, 이 그림체는 기록을 되감는 막대와 같은 것을 보여 준다 [C11, C18, C35, C37].',
    panels: [
      toPanel('덩어리', [{ faces: m1, mode: 'fill' }], { fr }),
      toPanel('기능 범위', [{ faces: m2, mode: 'fill+edge' }], { fr }),
      toPanel('코어·전이 판', [{ faces: m3, mode: 'fill' }, { faces: env, mode: 'line', edgeRole: 'ghost' }], { fr }),
      toPanel('3층 바꾸기', [{ faces: m4, mode: 'fill+edge', accent: (f) => f.floor === 3 }], { fr }),
    ],
  };
}
