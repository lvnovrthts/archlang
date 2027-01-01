#!/usr/bin/env node
// #197 층위의 맞물림 v0: 도판·본문·주장표를 model.mjs 의 계산에서 만들어 data.json 에, 검사 결과를 results.json 에 쓴다.
// 세 도면(평면·입면·단면)은 한 좌표계(같은 축척)에 그리고, 그린 도형을 다시 읽어 창·바닥 높이가 맞는지 본다. 엔진이 아니다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SITE, LAW, SKIN, PARK, B, BX, H, HR, BEAM, CORE, MIN, ROOM2_DEPTH, WIN2, DOOR, GAP, FINAL,
  wallFaceConfig, runOrder, WALL_ORDERS, heightLine, coreSpot, windowSide, finalChecks, northLimit, NODES, EDGES, fmt, r3, measure,
} from './model.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (x) => Math.round(x * 100) / 100;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r3(x), r3(y)]), role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r3(x), r3(y)]), role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at: [r3(at[0]), r3(at[1])], text: t, size: 's', anchor: 'start', ...extra });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [[r3(a[0]), r3(a[1])], [r3(b[0]), r3(b[1])]], offset, ...(t ? { text: t } : {}) });
const BAYS = [0, 2.5, 7.5, 10, 12.5]; // 주차 칸 서쪽 끝(땅 x). 통로는 5.0~7.5
const strip = (shapes) => shapes.map(({ meta, ...s }) => s);

// ============ 계산 ============
const cfg = wallFaceConfig();
const wallRuns = Object.fromEntries(Object.entries(WALL_ORDERS).map(([k, o]) => [k, { ...o, steps: runOrder(cfg, o.steps) }]));
const HL = heightLine();
const CS = coreSpot();
const WS = windowSide();
const FC = finalChecks();
const last = (k) => wallRuns[k].steps.at(-1);
const lastOk = (k) => wallRuns[k].steps.filter((s) => !s.empty).at(-1);
const W = (k, id) => fmt(lastOk(k).D[id]);
const first = wallRuns.A.steps[0].D;

// ============ F1 요구 그래프 ============
const node = Object.fromEntries(NODES.map((n) => [n.id, n]));
const F1shapes = [];
for (const e of EDGES) {
  const a = node[e.a].at, b = node[e.b].at;
  const role = e.kind === '필수' ? 'beyond' : e.kind === '금지' ? 'accent' : 'note';
  F1shapes.push(line([a, b], role));
  const t = e.t ?? 0.5;
  if (e.text) F1shapes.push(text([a[0] + (b[0] - a[0]) * t + 0.1, a[1] + (b[1] - a[1]) * t + 0.25], `${e.kind === '금지' ? '✕ ' : ''}${e.text}`));
}
for (const n of NODES) F1shapes.push({ kind: 'dot', at: n.at, text: n.name, role: ['shop', 'office', 'park', 'seat'].includes(n.id) ? 'mass' : n.id === 'road' || n.id === 'sun' ? 'note' : 'zone' });
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 12.8, height: 7.4, shapes: F1shapes,
  caption: '가정한 상가주택의 요구 그래프. 굵은 선은 필수 이음, 파란 선은 금지(가게 손님이 집 현관을 거치지 않는 흐름 분리, 욕실 시선), 가는 선은 바람(창가의 볕, 거실 가까이 옥외, 가게 앞 앉는 자리). 점의 회색은 근생, 파랑은 주인 집. ADR-0057 의 선 종류로 적었다[C9, C3].',
};

// ============ F2 층위 일곱과 맞물림 ============
const LAYERS = ['대지', '매스', '구조', '평면', '단면', '입면', '기물'];
const LAT = Object.fromEntries(LAYERS.map((l, i) => { const t = Math.PI / 2 - (i * 2 * Math.PI) / 7; return [l, [6 + 4.2 * Math.cos(t), 5 + 4.2 * Math.sin(t)]]; }));
// 맞물림 표(짝 21). place: 함께 쓰는 자리(* 는 새 이름), val: 좁히는 값(이 건물), who: 누가 누구를
const PAIRS = [
  ['대지', '매스', '땅(띄움선*)', `3층 북쪽 겉면 ≤ ${northLimit(10)}, 4층 ≤ ${northLimit(11)}, 건폐 ≤ 180㎡`, '대지 → 매스', true],
  ['대지', '구조', '', '', '', false],
  ['대지', '평면', '옆마당*', `동쪽 겉면 여유 ${r3(BX - SKIN)} ≥ 통로 0.9 → 집 현관을 동쪽 옆에`, '대지 → 평면', false],
  ['대지', '단면', '높이 10 m 선*', `1~3층 높이 합 ≤ ${LAW.hBreak} → 1층 ${fmt(HL.A.f1)}`, '서로', true],
  ['대지', '입면', '벽면(북)', `북면 내밈 0(띄움 1.5 를 벽이 다 씀)`, '대지 → 입면', false],
  ['대지', '기물', '앞마당*', `깊이 ≥ ${PARK.d}, 폭 15 에 칸 다섯 12.5 + 통로 2.5`, '대지 → 기물', false],
  ['매스', '구조', '기둥 줄*', `4층 북쪽 벽 y ${FINAL.d4} 에 기둥 줄 → y 칸 ${FINAL.gridY[1]}·${r3(12 - FINAL.gridY[1])}`, '서로', false],
  ['매스', '평면', '코어 자리*', `4층 깊이 ≥ 침실2 3.6 + 코어 5.2 → 매스를 북쪽 끝에 두면 ${CS.A.short} 모자람`, '서로', true],
  ['매스', '단면', '물러난 윗면*', `4층 바닥 높이 = 물러나는 높이 ${LAW.hBreak}`, '서로', true],
  ['매스', '입면', '벽면', '남면 12 × 13.8, 북면은 두 면(3층, 물러난 4층)', '매스 → 입면', false],
  ['매스', '기물', '앞마당*', `건물 남쪽 구조 선 ≥ ${r3(PARK.d + SKIN)}`, '서로', true],
  ['구조', '평면', '기둥 줄*', `칸막이는 기둥 선 위나 0.6 이상 → 칸막이2 ${W('A', 'P2')}`, '서로', true],
  ['구조', '단면', '바닥 끝*', `창 머리 ≤ 층높이 − 보 ${BEAM} → 3층 창 머리 ≤ ${r3(H.f3 - BEAM)}`, '구조 → 단면·입면', false],
  ['구조', '입면', '벽면의 구간*', `창 가장자리 ↔ 기둥 면 0.1 → 기둥 줄 ${W('A', 'C1')}`, '서로', true],
  ['구조', '기물', '', '주차 칸이 건물 밖이라 만나지 않음(필로티 갈래에서만 기둥 칸 ≥ 5.0)', '', false],
  ['평면', '단면', '코어 자리*', `계단 길이 = 1층 높이 ÷ 0.18 단 → 코어 ${CORE.d}(1층 ${H.f1})`, '단면 → 평면', false],
  ['평면', '입면', '벽면의 구간*', `창 ↔ 칸막이 면 0.1 → 거실 창 가운데 ${fmt(first.W2)}`, '서로(D-236)', true],
  ['평면', '기물', '방(쓰는 자리)', `침실 폭 ≥ ${MIN.침실}, 장 ${0.6}`, '기물 → 평면', false],
  ['단면', '입면', '층 띠*', `창대·머리는 층 바닥에서(0.9 / 2.4), 층 선 z ${FINAL.z.join(' · ')}`, '단면 → 입면', false],
  ['단면', '기물', '', '이 건물에서는 만나지 않음', '', false],
  ['입면', '기물', '창가*', `장 먼저면 창 가운데 ${fmt(WS.A.win)}, 창 먼저면 장은 ${WS.B.wardrobeFixed} 한 점`, '서로', true],
];
const F2shapes = [];
for (const [a, b, place, , , hot] of PAIRS) if (place) F2shapes.push(line([LAT[a], LAT[b]], hot ? 'accent' : 'beyond'));
for (const l of LAYERS) F2shapes.push({ kind: 'dot', at: LAT[l], text: l, role: 'mass' });
const F2 = {
  id: 'F2', view: 'diagram', width: 12, height: 10, shapes: F2shapes,
  caption: `층위 일곱의 짝 21 가운데 이 건물에서 자리를 함께 쓰는 짝 ${PAIRS.filter((p) => p[2]).length}(선), 만나지 않는 짝 ${PAIRS.filter((p) => !p[2]).length}(선 없음). 파란 선은 이 보고서가 차례를 바꿔 범위를 셈한 자리(벽면의 구간·높이 10 m 선·코어 자리·창가)를 지나는 짝이다. 표 2 가 짝마다의 자리와 값이다.`,
};

// ============ F3 벽면의 구간: 차례를 바꿔 남은 범위 ============
const ROWS = [['G', '주차 통로'], ['D1', '가게 문(1층)'], ['C1', '기둥 줄'], ['P1', '칸막이1(3층)'], ['W2', '거실 창(3층)'], ['P2', '칸막이2(3층)']];
const OX = 3.0;
function rangePanel(k, title) {
  const st = wallRuns[k].steps, fin = lastOk(k), emp = st.at(-1).empty;
  const s = [];
  ROWS.forEach(([id, name], i) => {
    const y = 4.6 - i * 0.8;
    s.push(text([OX - 0.15, y - 0.1], name, { anchor: 'end' }));
    s.push(line([[OX - 0.3 + 0.3, y], [OX + 12.3, y]], 'ghost'));
    const D0 = st[0].D[id];
    for (const [a, b] of D0) s.push(line([[OX + a, y - 0.22], [OX + b, y - 0.22]], 'note'));
    const D = emp === id ? [] : fin.D[id];
    const fixed = st.slice(1).some((q) => q.fix && q.fix[0] === id && !q.empty);
    for (const [a, b] of D) {
      if (b - a < 0.06) s.push(poly(rect(OX + a - 0.06, y - 0.15, OX + a + 0.06, y + 0.15), fixed ? 'accent' : 'zone'));
      else s.push(poly(rect(OX + a, y - 0.15, OX + b, y + 0.15), 'zone'));
    }
    if (!D.length) s.push(text([OX + 6, y + 0.02], '빔', { anchor: 'middle' }));
    else if (!fixed) s.push(text([OX + D.at(-1)[1] + 0.15, y + 0.2], `${r2(measure(D))}`));
  });
  for (const x of [0, 12]) s.push(line([[OX + x, 0.1], [OX + x, 5.0]], 'note'));
  s.push(text([OX, 0.0], '0', { anchor: 'middle' }), text([OX + 12, 0.0], '12', { anchor: 'middle' }));
  return { title, width: 15.6, height: 5.3, shapes: s };
}
const F3 = {
  id: 'F3', view: 'diagram', wide: true,
  panels: [rangePanel('A', '창 먼저: 거실 창 5.4 → 칸막이 3.3 → 7.5'), rangePanel('C', '구조 먼저: 기둥 줄 6.0 → 칸막이 3.3')],
  caption: `벽면의 구간*(건물 x 0~12, 3층 남쪽 면과 1층 가게 앞이 같은 기둥 줄을 쓴다)에서 차례를 바꿔 남은 범위. 가는 선은 아무것도 정하지 않았을 때의 범위, 파란 띠는 차례를 마친 뒤 남은 범위, 진한 칸은 정한 값, 숫자는 남은 길이(m). (a) 창을 먼저 두면 기둥 줄은 ${W('A', 'C1')} 로 좁아지고 칸막이2 선 7.5 에 실릴 수 있다. (b) 기둥 줄을 6.0 에 먼저 두면 거실 창은 ${fmt(wallRuns.C.steps[1].D.W2)}(${r2(measure(wallRuns.C.steps[1].D.W2))} m)만 남고, 칸막이1 을 3.3 에 두는 순간 범위가 빈다. 관계는 #154 의 한 줄 꼴이다[C12, C24, C25].`,
};

// ============ F4 높이 10 m 선(단면) ============
function sectionPanel(title, hs, lossNorth) {
  const s = [], ys = 6.2, yn = ys + 12, oy = 0;
  s.push(line([[-0.5, 0], [21, 0]], 'cut'));
  s.push(line([[20, -0.3], [20, 15]], 'axis'), text([19.9, 14.4], '북쪽 경계', { anchor: 'end' }));
  s.push(line([[0, 10], [21, 10]], 'axis'), text([0.1, 10.2], '높이 10 m'));
  s.push(line([[18.5, 0], [18.5, 10], [15, 10], [15, 15]], 'zone'));
  let z = 0; const zs = [0];
  for (const h of hs) { z += h; zs.push(r3(z)); }
  const z4 = zs[3];
  for (let k = 0; k < 3; k++) {
    const north = k === 2 && lossNorth ? 14.7 : yn;
    s.push(poly(rect(ys - SKIN, zs[k], north + SKIN, zs[k + 1]), k === 2 && lossNorth ? 'zone' : 'mass'));
    s.push(text([ys + 0.3, zs[k] + hs[k] / 2 - 0.2], `${k + 1}층 ${hs[k]}`));
  }
  if (lossNorth) s.push(poly(rect(14.7 + SKIN, zs[2], yn + SKIN, z4), 'ghost'), text([16.6, zs[2] + 1.0], '잃음', { anchor: 'middle' }));
  s.push(poly(rect(ys - SKIN, z4, 14.7 + SKIN, z4 + 2.8), 'mass'), text([ys + 0.3, z4 + 1.2], '4층'));
  s.push(dim([ys - SKIN - 0.1, 0], [ys - SKIN - 0.1, z4], 1.2, `${r2(z4)}`));
  return { title, width: 21.5, height: 15.5, shapes: s };
}
const F4 = {
  id: 'F4', view: 'section', wide: true,
  panels: [sectionPanel('매스 먼저: 3층을 북쪽 1.5 m 선까지', [3.9, 3.3, 2.8], false), sectionPanel('단면 먼저: 가게 4.5, 사무 3.6', [4.5, 3.6, 2.8], true)],
  caption: `높이 10 m 선*(대지·매스·단면이 함께 쓰는 자리)에서 차례를 바꾼 남북 단면. 파란 꺾은선은 정북 일조로 지을 수 있는 한계(10 m 이하 1.5 m, 그 위 5 m)다. (a) 3층을 북쪽 끝까지 두기로 먼저 정하면 1~3층 높이 합이 ${LAW.hBreak} 이하여야 해서 1층은 ${fmt(HL.A.f1)}, 2층은 ${fmt(HL.A.f2)} 로 좁아지고, 1층을 3.9 로 정하면 2층은 ${fmt(HL.A.afterF1.f2)} 한 점이 된다. (b) 높은 가게를 먼저 정하면 3층 윗면이 ${HL.B.z4} 로 ${HL.B.over} 넘어, 3층 북쪽 ${HL.B.loseDepth} m 띠(${HL.B.loseArea}㎡)가 비키거나 그 띠의 천장을 낮춰 안 높이 ${HL.B.stripClear} 만 남는다[C14, C27].`,
};

// ============ F5 코어 자리(땅 평면) ============
function corePanel(title, ys, y0, note) {
  const s = [];
  s.push(poly(rect(0, -1.2, 15, 0), 'ghost'), text([7.5, -0.75], '도로', { anchor: 'middle' }));
  s.push(line([[0, 0], [15, 0], [15, 20], [0, 20], [0, 0]], 'note'));
  const top = Math.min(ys + 12, 18.2);
  s.push(poly(rect(BX - SKIN, ys - SKIN, BX + 12 + SKIN, top + SKIN), 'mass'));
  const n4 = 14.7;
  s.push(line([[BX - SKIN, n4], [BX + 12 + SKIN, n4]], 'accent'), text([BX + 0.2, n4 + 0.35], '4층 북쪽 구조 선 14.7'));
  s.push(poly(rect(BX + 7.5, ys, BX + 10.2, ys + ROOM2_DEPTH), 'space'), text([BX + 8.85, ys + 1.6], '침실2', { anchor: 'middle' }));
  s.push(poly(rect(BX + 9.2, ys + y0, BX + 12, ys + y0 + CORE.d), 'zone'), text([BX + 10.6, ys + y0 + 2.5], '코어', { anchor: 'middle' }));
  for (const x0 of BAYS) { s.push(poly(rect(x0, 0, x0 + 2.5, 5.0), ys - SKIN < 5.0 - 1e-6 ? 'accent' : 'ghost')); }
  s.push(text([7.5, 19.3], note, { anchor: 'middle' }));
  return { title, width: 15, height: 21.5, shapes: s };
}
const F5 = {
  id: 'F5', view: 'plan', wide: true,
  panels: [
    corePanel('매스 먼저(앞마당 가장 넓게)', 6.2, ROOM2_DEPTH, `코어가 ${CS.A.short} 넘침`),
    corePanel('코어 먼저(북쪽 벽에)', 14.7 - 12, 12 - CORE.d, `앞마당 ${CS.B.front}: 주차 빔`),
  ],
  caption: `코어 자리*(평면·매스·대지·기물)에서 차례를 바꾼 땅 평면(위가 북). 파란 선은 10 m 위 층(4층)이 넘을 수 없는 선이다. (a) 매스를 먼저 북쪽 1.5 m 선까지 밀어 앞마당을 넓히면, 4층 깊이 ${r3(CS.n4 - 6.2)} 안에 침실2 깊이 ${ROOM2_DEPTH} 와 코어 ${CORE.d} 가 함께 들지 못해 코어의 범위가 빈다(${CS.A.short} m 모자람). (b) 코어를 흔한 자리인 북쪽 벽에 먼저 붙이면 4층이 코어를 품도록 건물이 남쪽으로 ${r3(6.2 - (14.7 - 12))} 밀려 앞마당이 ${CS.B.front} 만 남고, 길에 바로 대는 주차 칸(5.0)이 들어가지 않는다(파란 칸). 주차를 먼저 정하면(ys ${CS.C.ys}) 코어는 ${fmt(CS.C.y0)}(${r2(measure(CS.C.y0))} m) 안에 선다[C20, C21, C28].`,
};

// ============ F6 창가(침실1 평면) ============
function bedPanel(title, mode) {
  const s = [], d = 3.6;
  s.push(poly(rect(-0.1, 0, 0.1, d), 'cut'), poly(rect(3.225, 0, 3.375, d), 'cut'));
  s.push(line([[-0.1, d], [3.375, d]], 'beyond'));
  if (mode === 'A') {
    s.push(poly(rect(-0.1, -0.15, 0.8, 0.15), 'cut'), poly(rect(2.5, -0.15, 3.375, 0.15), 'cut'));
    s.push(poly(rect(0.8, -0.1, 2.5, 0.1), 'opening'));
    s.push(poly(rect(0.1, 0.15, 0.7, 2.0), 'mass'), text([0.4, 2.2], '장', { anchor: 'middle' }));
    s.push(poly(rect(WS.A.win[0][0], -0.6, WS.A.win[0][1], -0.4), 'zone'), text([1.9, -0.95], `창 가운데 ${fmt(WS.A.win)}`, { anchor: 'middle' }));
    s.push({ kind: 'circle', at: [0, 0], r: 0.25, role: 'cut' });
  } else {
    s.push(poly(rect(1.3, -0.15, 3.375, 0.15), 'cut'));
    s.push(poly(rect(-0.1, -0.1, 1.4, 0.1), 'opening'), poly(rect(-0.2, 0.0, -0.1, 1.2), 'opening'));
    s.push(poly(rect(WS.B.wardrobeFixed, 0.15, WS.B.wardrobeFixed + 0.6, 2.0), 'mass'), text([WS.B.wardrobeFixed + 0.3, 2.2], '장', { anchor: 'middle' }));
    s.push(poly(rect(WS.B.col[0][0], -0.6, WS.B.col[0][1], -0.4), 'zone'), text([1.9, -0.95], `모서리 기둥 ${fmt(WS.B.col)}`, { anchor: 'middle' }));
    s.push({ kind: 'circle', at: [1.875, 0], r: 0.25, role: 'accent' });
  }
  return { title, width: 3.9, height: 5.0, shapes: s.map((q) => (q.points ? { ...q, points: q.points.map(([x, y]) => [r3(x + 0.35), r3(y + 1.2)]) } : q.at ? { ...q, at: [r3(q.at[0] + 0.35), r3(q.at[1] + 1.2)] } : q)) };
}
const F6 = {
  id: 'F6', view: 'plan', panels: [bedPanel('장 먼저', 'A'), bedPanel('창 먼저(모서리 창)', 'B')],
  caption: `창가*(기물·평면·입면·구조)에서 차례를 바꾼 3층 침실1 평면(아래가 남쪽 면). (a) 장(깊이 0.6)을 서쪽 벽에 먼저 두면 폭 1.2 창의 가운데는 ${fmt(WS.A.win)}(${r2(measure(WS.A.win))} m)에서 움직이고 모서리 기둥은 x 0 에 그대로 선다. (b) 모서리를 여는 폭 1.5 창을 먼저 두면 장은 칸막이 쪽 ${WS.B.wardrobeFixed} 한 점으로 밀리고, 모서리 기둥은 ${fmt(WS.B.col)}(판 내밈 한계 2.0) 로 안쪽에 물려야 한다. 그 기둥 줄은 1층 가게 모서리까지 내려간다[C10, C12, C29].`,
};

// ============ F7 바라는 자리 ↔ 내놓은 자리 ============
const MATCH = [
  // 바람, 바라는 자리, 내놓은 자리(누가), 만남, 짝이 없을 때 자리를 만드는 액션
  ['가게', '길에 면한 1층 벽면', '남쪽 벽면 1층(매스) 앞에 주차 칸', '조건부', '주차 칸 사이 통로(2.5)에 문을 둔다: 문 가운데 = 통로 ± 0.35'],
  ['집 현관', '가게와 다른 들목', '옆마당*(대지, 동쪽 1.2)', '만남', ''],
  ['거실', '남쪽 창가, 채광 ≥ 바닥의 1/10', '3층 남쪽 벽면의 구간*(입면)', '만남', ''],
  ['침실 셋', '창가와 장 벽', '방의 옆벽·창가*(평면·입면)', '만남', ''],
  ['욕실', '가린 창(창대 ≥ 1.5)', '층 띠*의 고른 창대 0.9(입면 E1)', '어긋남', '입면 줄에 예외 칸: 욕실 창만 창대 1.5(#148-다)'],
  ['공용 계단', '층마다 같은 자리', '4층 윤곽(물러나기)이 작음', '어긋남', '매스 옮기기 0.3 / 침실2 줄이기 / 4층을 집 안 계단으로'],
  ['주차 5', '길에 면한 깊이 5.0', '앞마당*(대지·매스)', '만남', ''],
  ['집 옥외', '볕 드는 바깥 바닥', '물러난 윗면*(북쪽, 볕 없음)', '어긋남', '옥상(4층 지붕)을 쓴다 → 코어가 지붕까지 / 남쪽 물러나기'],
  ['가게 앞 앉는 자리', '가게 문 곁 바깥 바닥', '없음(앞마당을 주차가 다 씀)', '짝 없음', '주차 칸 하나 빼기(필요 대수 안에서)'],
];
const F7s = [];
MATCH.forEach(([who, want, give, m], i) => {
  const y = 8.4 - i * 0.95;
  F7s.push({ kind: 'dot', at: [0.6, y], text: who, role: 'zone' });
  F7s.push({ kind: 'dot', at: [7.2, y], text: give.split('(')[0].slice(0, 16), role: m === '만남' ? 'mass' : 'note' });
  F7s.push(line([[0.75, y], [7.05, y]], m === '만남' ? 'beyond' : m === '조건부' ? 'note' : 'accent'));
  F7s.push(text([3.9, y + 0.12], m, { anchor: 'middle' }));
});
const F7 = {
  id: 'F7', view: 'diagram', wide: true, width: 12, height: 9.2, shapes: F7s,
  caption: '바라는 자리(왼쪽, 요구 그래프의 마디)와 형태가 내놓은 자리(오른쪽)의 짝짓기. 굵은 선은 만남, 가는 선은 조건부, 파란 선은 어긋남이나 짝 없음이다. 짝이 없는 바람을 푸는 액션은 표 4 에 적었다[C3, C4, C19].',
};

// ============ F8 세 도면(같은 좌표, 같은 축척) + 다시 읽기 ============
const F = FINAL, EY = 0, PY = 17, SX = 17; // 입면 아래, 평면 위(Y = 17 + 땅 y), 단면 오른쪽(X = 17 + 땅 y)
const s8 = [];
const add = (shape, meta) => s8.push(meta && !meta.kind ? { ...shape, meta } : shape);
const addAll = (...shapes) => shapes.forEach((q) => s8.push(q));
// 입면(남): X = 땅 x, Y = z
add(line([[0, 0], [15, 0]], 'cut'));
const zTop = F.top, z3 = F.z[3];
add(poly(rect(BX - SKIN, 0, BX + 12 + SKIN, zTop), 'beyond'));
for (let k = 1; k < 5; k++) add(line([[BX - SKIN, F.z[k]], [BX + 12 + SKIN, F.z[k]]], 'note'), { dwg: 'elev', floor: k });
for (const w of F.windows) add(poly(rect(BX + w.x[0], w.z[0], BX + w.x[1], w.z[1]), 'opening'), { dwg: 'elev', win: w.id });
add(text([7.5, 14.5], '남쪽 입면', { anchor: 'middle' }));
// 평면(3층): X = 땅 x, Y = PY + 땅 y
const P = (x, y) => [BX + x, PY + F.ys + y];
add(line([[0, PY], [15, PY], [15, PY + 20], [0, PY + 20], [0, PY]], 'note'));
add(poly([P(-0.1, -0.1), P(12.1, -0.1), P(12.1, 12.1), P(-0.1, 12.1)], 'space'), { dwg: 'plan', outline: [0, 12] });
// 남쪽 벽: 창 사이를 벽으로
const w3 = F.windows.filter((w) => w.floor === 3).sort((a, b) => a.x[0] - b.x[0]);
let cx = -0.3;
for (const w of w3) { add(poly([P(cx, -0.15), P(w.x[0], -0.15), P(w.x[0], 0.15), P(cx, 0.15)], 'cut')); add(poly([P(w.x[0], -0.08), P(w.x[1], -0.08), P(w.x[1], 0.08), P(w.x[0], 0.08)], 'opening'), { dwg: 'plan', win: w.id }); cx = w.x[1]; }
add(poly([P(cx, -0.15), P(12.3, -0.15), P(12.3, 0.15), P(cx, 0.15)], 'cut'));
addAll(poly([P(-0.3, 0.15), P(-0.1, 0.15), P(-0.1, 12.15), P(-0.3, 12.15)], 'cut'), poly([P(12.1, 0.15), P(12.3, 0.15), P(12.3, 12.15), P(12.1, 12.15)], 'cut'));
add(poly([P(-0.3, 11.85), P(12.3, 11.85), P(12.3, 12.15), P(-0.3, 12.15)], 'cut'));
for (const [k, x] of Object.entries(F.parts)) add(poly([P(x - 0.075, 0.15), P(x + 0.075, 0.15), P(x + 0.075, k === 'P2' ? 5.0 : 3.6), P(x - 0.075, k === 'P2' ? 5.0 : 3.6)], 'cut'));
add(poly([P(F.core.x[0], F.core.y[0]), P(F.core.x[1], F.core.y[0]), P(F.core.x[1], F.core.y[1]), P(F.core.x[0], F.core.y[1])], 'zone'));
for (const gx of F.gridX) for (const gy of F.gridY) add({ kind: 'circle', at: P(gx, gy).map(r3), r: 0.25, role: 'cut' });
add(line([P(-0.3, F.d4 + 0.15), P(12.3, F.d4 + 0.15)], 'axis'));
addAll(text(P(1.65, 1.6), '침실1', { anchor: 'middle' }), text(P(5.4, 2.2), '거실', { anchor: 'middle' }), text(P(8.85, 1.6), '침실2', { anchor: 'middle' }), text(P(10.6, 6.0), '코어', { anchor: 'middle' }), text(P(3.5, 9.6), '부엌·식당', { anchor: 'middle' }));
add(text([7.5, PY + 20.5], '3층 평면', { anchor: 'middle' }));
for (const x0 of BAYS) { add(poly(rect(x0, PY, x0 + 2.5, PY + 5.0), 'ghost')); }
// 투영선(평면 창 → 입면)
for (const w of w3) for (const x of w.x) add(line([[BX + x, w.z[1] + 0.1], [BX + x, PY - 0.2]], 'ghost'));
// 단면(x = 5.0 에서 잘라 서쪽을 봄): X = SX + 땅 y, Y = z
const CUTX = 5.0;
const Sx = (y) => SX + F.ys + y;
add(line([[SX, 0], [SX + 20, 0]], 'cut'));
for (let k = 1; k < 5; k++) { const dN = k === 4 ? F.d4 : 12; add(poly(rect(Sx(-SKIN), F.z[k] - H.slab, Sx(Math.max(dN, k === 3 ? 12 : dN) + SKIN), F.z[k]), 'cut'), { dwg: 'sect', floor: k }); }
add(poly(rect(Sx(-SKIN), -0.4, Sx(12 + SKIN), 0), 'cut'), { dwg: 'sect', floor: 0 });
// 남쪽 벽(창 사이)
const cutW = F.windows.filter((w) => w.x[0] <= CUTX && w.x[1] >= CUTX).sort((a, b) => a.z[0] - b.z[0]);
let cz = 0;
for (const w of cutW) { if (w.z[0] > cz + 1e-6) add(poly(rect(Sx(-SKIN), cz, Sx(SKIN), w.z[0]), 'cut')); add(poly(rect(Sx(-0.05), w.z[0], Sx(0.05), w.z[1]), 'opening'), { dwg: 'sect', win: w.id }); cz = w.z[1]; }
add(poly(rect(Sx(-SKIN), cz, Sx(SKIN), F.top), 'cut'));
// 북쪽 벽: 1~3층 y 12, 4층 y d4
add(poly(rect(Sx(12 - SKIN), 0, Sx(12 + SKIN), F.z[3] + 1.0), 'cut'), { dwg: 'sect', north3: 12 });
add(poly(rect(Sx(F.d4 - SKIN), F.z[3], Sx(F.d4 + SKIN), F.top), 'cut'), { dwg: 'sect', north4: F.d4 });
addAll(line([[SX + 20, -0.3], [SX + 20, 15]], 'axis'), line([[SX + 18.5, 0], [SX + 18.5, 10], [SX + 15, 10], [SX + 15, 14.5]], 'zone'));
add(text([SX + 6, 14.8], `단면(x ${CUTX}, 서쪽을 봄)`, { anchor: 'middle' }));
for (let k = 0; k < 5; k++) add(line([[BX + 12 + SKIN + 0.2, F.z[k]], [SX - 0.2, F.z[k]]], 'ghost'));
const F8 = {
  id: 'F8', view: 'elevation', wide: true, width: 37.5, height: 38, shapes: strip(s8),
  caption: `다 지은 건물의 3층 평면(위), 남쪽 입면(아래 왼쪽), x ${CUTX} 에서 자른 단면(아래 오른쪽)을 한 좌표계에 같은 축척으로 그렸다. 평면의 창은 가는 선으로 입면에 내렸고, 입면의 층 선은 단면으로 건넜다. 회색 칸은 앞마당의 주차 칸 다섯, 점선 축은 4층 북쪽 끝(y ${F.d4}), 단면의 파란 꺾은선은 정북 일조 한계다. 그린 도형을 다시 읽어 세 그림의 창과 바닥 높이를 맞춘 결과는 표 5 다[C30, C31].`,
};

// 다시 읽기: 그린 점에서 값을 되찾는다
const xs = (pts) => [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];
const ysOf = (pts) => [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
const M = s8.filter((q) => q.meta);
const read = [];
const rc = (name, a, b) => read.push({ name, a, b, pass: JSON.stringify(a) === JSON.stringify(b) });
for (const w of w3) {
  const pl = M.find((q) => q.meta.dwg === 'plan' && q.meta.win === w.id), el = M.find((q) => q.meta.dwg === 'elev' && q.meta.win === w.id);
  rc(`${w.id} 평면 x ↔ 입면 x`, xs(pl.points).map((v) => r3(v - BX)), xs(el.points).map((v) => r3(v - BX)));
}
for (const w of cutW) {
  const el = M.find((q) => q.meta.dwg === 'elev' && q.meta.win === w.id), se = M.find((q) => q.meta.dwg === 'sect' && q.meta.win === w.id);
  rc(`${w.id} 입면 창대·머리 ↔ 단면`, ysOf(el.points).map(r3), ysOf(se.points).map(r3));
}
for (let k = 1; k < 5; k++) {
  const el = M.find((q) => q.meta.dwg === 'elev' && q.meta.floor === k), se = M.find((q) => q.meta.dwg === 'sect' && q.meta.floor === k);
  rc(`${k + 1 === 5 ? '지붕' : `${k + 1}층`} 바닥 입면 ↔ 단면`, r3(el.points[0][1]), r3(ysOf(se.points)[1]));
}
{
  const pl = M.find((q) => q.meta.dwg === 'plan' && q.meta.outline), se3 = M.find((q) => q.meta.north3), se4 = M.find((q) => q.meta.north4);
  rc('3층 북쪽 구조 선 평면 ↔ 단면', r3(ysOf(pl.points)[1] - PY - 0.1), r3((xs(se3.points)[0] + xs(se3.points)[1]) / 2 - SX));
  rc('4층 북쪽 구조 선 모델 ↔ 단면', r3(F.ys + F.d4), r3((xs(se4.points)[0] + xs(se4.points)[1]) / 2 - SX));
  rc('3층 남쪽 구조 선 평면 ↔ 단면', r3(ysOf(pl.points)[0] - PY + 0.1), r3(Sx(0) - SX));
}
const readPass = read.filter((q) => q.pass).length;

// ============ F9 1층·4층 평면 ============
function floorPanel(title, fl) {
  const s = [], Q = (x, y) => [BX + x, F.ys + y];
  s.push(poly(rect(0, -1.2, 15, 0), 'ghost'), text([7.5, -0.75], '도로', { anchor: 'middle' }));
  s.push(line([[0, 0], [15, 0], [15, 20], [0, 20], [0, 0]], 'note'));
  const d = fl === 4 ? F.d4 : 12;
  s.push(poly([Q(-0.3, -0.3), Q(12.3, -0.3), Q(12.3, d + 0.3), Q(-0.3, d + 0.3)], 'mass'));
  s.push(poly([Q(F.core.x[0], F.core.y[0]), Q(F.core.x[1], F.core.y[0]), Q(F.core.x[1], F.core.y[1]), Q(F.core.x[0], F.core.y[1])], 'zone'));
  for (const gx of F.gridX) for (const gy of F.gridY) if (gy <= d + 1e-6) s.push({ kind: 'circle', at: Q(gx, gy).map(r3), r: 0.25, role: 'cut' });
  if (fl === 1) {
    for (const x0 of BAYS) { s.push(poly(rect(x0, 0, x0 + 2.5, 5.0), 'ghost')); }
    s.push(poly(rect(BX + F.gap - GAP / 2, 0, BX + F.gap + GAP / 2, F.ys - SKIN), 'zone'), text([BX + F.gap, 2.5], '통로', { anchor: 'middle' }));
    s.push(poly(rect(BX + 12 + SKIN, F.ys + F.core.y[0], 15, F.ys + F.core.y[0] + 1.2), 'zone'));
    s.push(text(Q(4.5, 7.0), '가게', { anchor: 'middle' }), text([14.4, F.ys + F.core.y[0] + 2.0], '집 들목', { anchor: 'end' }));
  } else {
    s.push(poly([Q(-0.3, d + 0.3), Q(12.3, d + 0.3), Q(12.3, 12.3), Q(-0.3, 12.3)], 'ghost'), text(Q(5, 10.4), '3층 지붕(물러난 윗면*)', { anchor: 'middle' }));
    s.push(text(Q(4.5, 4.0), '가족실·침실3', { anchor: 'middle' }));
  }
  return { title, width: 15, height: 21.5, shapes: s };
}
const F9 = {
  id: 'F9', view: 'plan', wide: true, panels: [floorPanel('1층: 가게와 주차', 1), floorPanel('4층: 물러난 주인 집 윗층', 4)],
  caption: `다 지은 건물의 1층과 4층 땅 평면(위가 북). (a) 주차 칸 다섯 사이의 통로(땅 x ${r3(BX + F.gap - GAP / 2)}~${r3(BX + F.gap + GAP / 2)})가 가게 문의 자리를 정하고, 집 들목은 동쪽 옆마당(${r3(BX - SKIN)} m)으로 난다. (b) 4층은 북쪽에서 ${r3(12 - F.d4)} 물러나 깊이 ${F.d4} 이고, 코어(y ${F.core.y[0]}~${r3(F.core.y[1])})가 꼭 들어간다. 기둥 줄은 x ${F.gridX.join('·')}, y ${F.gridY.join('·')} 이다[C28, C30].`,
};

// ============ 글 ============
const passN = FC.filter((c) => c.pass).length;
const meet = PAIRS.filter((p) => p[2]).length;
const emptyA = wallRuns.C.steps.at(-1);
const tblPairs = PAIRS.map(([a, b, place, val, who]) => [`${a}–${b}`, place || '', val || '', who || '']);
const ORDERS_TBL = [
  ['벽면의 구간*', '창 먼저(거실 창 5.4)', `기둥 줄 ${fmt(first.C1)} → ${W('A', 'C1')}; 칸막이2 ${fmt(first.P2)} → 7.5 에 둔 뒤 칸막이3 ${W('A', 'P3')}`, '구조 먼저(기둥 줄 6.0)', `거실 창 ${fmt(first.W2)} → ${fmt(wallRuns.C.steps[1].D.W2)}; 칸막이1 을 3.3 에 두면 빔(≤ ${fmt(wallRuns.C.steps[1].D.P1)})`],
  ['벽면의 구간*(1층)', '주차 통로 먼저(땅 x 6.25)', `가게 문 ${fmt(wallRuns.B.steps[1].D.D1)}, 문을 4.75 에 두면 기둥 줄 ${fmt(wallRuns.B.steps[2].D.C1)}`, '구조 먼저(기둥 줄 6.0)', `가게 문 ${fmt(wallRuns.C.steps[1].D.D1)}, 주차 통로 ${fmt(wallRuns.C.steps[1].D.G)}`],
  ['높이 10 m 선*', '매스 먼저(3층 전체 깊이)', `1층 ${fmt(HL.A.f1)}, 2층 ${fmt(HL.A.f2)}; 1층 3.9 면 2층 ${fmt(HL.A.afterF1.f2)}`, '단면 먼저(4.5 · 3.6 · 2.8)', `3층 윗면 ${HL.B.z4}: 북쪽 ${HL.B.loseDepth} m 띠 ${HL.B.loseArea}㎡ 잃음, 또는 그 띠 안 높이 ${HL.B.stripClear}`],
  ['코어 자리*', '매스 먼저(ys 6.2)', `코어 남쪽 끝 y0 빔(${CS.A.short} 모자람)`, '코어 먼저(y0 6.8)', `건물 남쪽 선 빔: 앞마당 ${CS.B.front} < 주차 ${PARK.d}`],
  ['코어 자리*', '주차 먼저(ys 5.3)', `y0 ${fmt(CS.C.y0)}`, '—', '—'],
  ['창가*', '장 먼저(서쪽 벽)', `창 가운데 ${fmt(WS.A.win)}, 기둥 x 0 그대로`, '창 먼저(모서리 창 1.5)', `장 ${WS.B.wardrobeFixed} 한 점, 모서리 기둥 ${fmt(WS.B.col)}`],
];
const sections = [
  {
    title: '1. 건물 하나와 관계 그래프',
    body: [
      `층위가 따로 놀지 않게 하려면 층위마다 따로 규칙을 적는 대신, 두 층위가 **함께 쓰는 자리**, 곧 한쪽이 정해지면 다른 쪽의 범위가 좁아지는 곳을 적어야 한다. 책임자는 창이 정해지면 벽이 설 범위가, 벽이 정해지면 창을 뚫을 범위가 생기고 결국 범위 제한의 문제로 귀결된다고 했고[C1], 01-01 에는 층위들이 어디서 어떻게 붙는지 정의해야 따로 놀지 않는다고 했다[C2]. 이 보고서는 작은 건물 하나를 실제로 세워 그 자리를 세고, 자리마다 차례를 바꿔 남은 범위를 m 로 셈했다.`,
      `건물은 가정한 땅(15 × 20 m, 남쪽 6 m 도로, 2종일반주거 건폐 60%·용적 200% 가정) 위의 4층 상가주택이다. 1층 가게, 2층 사무, 3층 주인 집, 4층 주인 집의 윗층이고 앞마당에 주차 칸 다섯을 길에 바로 댄다[C15, C16, C20]. 정북 일조는 높이 10 m 이하 1.5 m, 10~17 m 5 m 를 띄운다[C14]. 3층 남쪽 면은 #154 의 평면 A(침실1·거실·침실2·욕실, 칸막이 3.3·7.5·10.2)를 그대로 썼다[C12].`,
      `시작은 형태가 아니라 **요구 그래프**다[F1]. 책임자는 사람의 행위가 시작점이라는 말이 곧 기능을 배치하는 것이고 가구에도 같은 고민이 든다고 했다[C3]. 그래서 마디는 가게·사무·집의 방·계단·주차·옥외·앉는 자리이고, 선은 ADR-0057 의 필수·금지(흐름 분리)·바람이다[C9]. 우리 말로 바꾸면 그래프의 선 하나하나가 "어떤 자리를 바란다"는 요구이고, 이 요구를 형태가 내놓은 자리와 짝짓는 것이 배치다.`,
      { figure: 'F1' },
      `액션은 받는 자리·변형·내놓는 자리 세 칸으로 적는다(ADR-0081)[C4]. 이 건물을 만든 액션을 그 꼴로 적으면 표 1 이다. 자리 이름은 #182 의 열네 값(몸꼴·배치·층·옆·위층변·가운데·아래·땅·지붕·윤곽·벽면·바닥·겉·구조)을 먼저 쓰고, 새 이름에는 * 를 붙였다[C18]. 순서는 고정된 연쇄로 적지 않고(ADR-0066), 실제로 서로 맞물린 것은 "서로"라고 적었다[C11].`,
      { table: { caption: '표 1. 자리 표: 이 건물을 만든 액션. 받는 자리 · 하는 일 · 내놓는 자리 · 말. 새 자리 이름에는 *. "어디서"는 그 자리가 어디서 왔는지. 말 칸은 자료에 책임자의 말이 있을 때만 적고 없으면 "모름".', head: ['액션(층위)', '받는 자리(어디서)', '하는 일', '내놓는 자리', '차례', '말'], rows: [
        ['땅 띄우기(대지)', '땅(대지 경계·이웃·도로, 땅에서)', '정북 1.5 / 5.0, 옆 0.5, 앞 주차 5.0', '지을 수 있는 땅* 두 켜(10 m 아래·위), 앞마당*, 옆마당*', '서로', '모름'],
        ['덩어리 놓기(매스)', '지을 수 있는 땅*(땅 띄우기에서)', '12 × 12 m, 3층', '벽면 넷, 지붕, 바닥', '서로', '"매스라는 것 자체가 평입단의 경계를 만드는 일"(01-01)'],
        ['물러나기(매스)', '지붕, 높이 10 m 선*(대지에서)', '4층을 북쪽에서 3.2 물림', '물러난 윗면*, 4층 북쪽 벽면', '서로(단면과)', '모름'],
        ['쌓기(단면)', '바닥(덩어리 놓기에서)', '층높이 3.9 · 3.3 · 2.8 · 2.8', '층 띠*, 바닥 끝*', '서로', '모름'],
        ['격자(구조)', '몸꼴의 변(덩어리 놓기에서)', 'x 0 · 7.5 · 12, y 0 · 8.8 · 12', '기둥 줄*, 기둥 칸*', '서로', '"구조가 피해줘야만 하는 디자인적인 이유가 있으니까"(12-27)'],
        ['칸 나누기(평면)', '바닥, 벽면의 구간*', '칸막이 3.3 · 7.5 · 10.2', '방, 방의 옆벽', '서로', '모름'],
        ['코어 놓기(평면)', '기둥 칸*, 층마다의 윤곽', '2.8 × 5.2, 동쪽', '들목*, 층마다 같은 자리', '서로', '모름'],
        ['창 뚫기(입면)', '벽면의 구간*, 층 띠*', '폭·창대·머리', '창가*', '서로', '"창이 정해져서 벽이 설 수 있는 범위가 생길 거고"(12-27)'],
        ['장 놓기(기물)', '방의 옆벽', '깊이 0.6', '쓰는 자리(ADR-0068)', '서로', '"가구 할 때에도 비슷한 고민"(01-01)'],
        ['주차 칸 놓기(기물)', '앞마당*', '2.5 × 5.0 × 5', '통로 틈*', '주차 먼저일 때만 먼저', '모름'],
        ['문 내기(평면·입면)', '통로 틈*, 1층 벽면의 구간*', '폭 1.8', '들목*', '서로', '모름'],
      ] } },
      `표 1 과 본문에서 새 이름은 열넷이다. **벽면의 구간***은 한 벽면 위에서 칸막이·창·기둥이 함께 쓰는 x 의 구간, **높이 10 m 선***은 법의 높이 경계가 매스를 두 켜로 나누는 수평선, **코어 자리***는 층마다 같은 곳에 서야 하는 계단의 바닥 자리, **창가***는 창 안쪽의 방 바닥 띠(ADR-0081 의 "창가의 겹방"과 같은 곳)다[C4]. 나머지(지을 수 있는 땅, 앞마당, 옆마당, 물러난 윗면, 층 띠, 바닥 끝, 기둥 줄, 기둥 칸, 통로 틈, 들목)는 표 2 와 표 4 에서 쓰임이 드러난다.`,
    ],
  },
  {
    title: '2. 층위 일곱의 짝: 어디서 만나나',
    body: [
      `층위 일곱의 짝 21 가운데 이 건물에서 자리를 함께 쓰는 짝은 ${meet} 이고, 만나지 않는 짝은 ${21 - meet} 이다[C32, F2]. 만나지 않는 짝은 대지–구조(기초와 지반은 범위 밖), 구조–기물(주차 칸이 건물 밖), 단면–기물이다. 구조–기물은 주차를 필로티 아래로 옮기는 갈래에서만 기둥 칸 ≥ 5.0 으로 만난다. 우리 말로 바꾸면 짝이 만나는지는 층위의 성질이 아니라 그 건물이 고른 갈래에 달렸다.`,
      { figure: 'F2' },
      { table: { caption: '표 2. 맞물림 표. 짝마다 함께 쓰는 자리, 이 건물에서 좁히는 값(m), 누가 누구를 좁히나. "서로" 는 어느 쪽을 먼저 정해도 다른 쪽이 좁아지는 짝이다. 빈 칸은 만나지 않는 짝.', head: ['짝', '함께 쓰는 자리', '좁히는 값(이 건물)', '누가 누구를'], rows: tblPairs } },
      `좁히는 방향이 한쪽으로만 가는 짝은 대개 법이나 중력처럼 움직이지 않는 것이 한쪽에 있을 때다. 대지는 늘 좁히기만 하고(대지 → 매스·평면·입면·기물), 구조의 보 춤은 단면과 입면의 창 머리를 좁힌다(3층 창 머리 ≤ ${r3(H.f3 - BEAM)})[C17]. 나머지 "서로" 인 짝은 ADR-0072 D-237 처럼 먼저 정한 쪽이 다른 쪽을 좁힌다[C6, C7]. 우리 분류에서는 이 "서로" 인 짝이 ADR-0066 의 병렬(조합 문제)이고, 한 방향 짝은 직렬(매크로로 묶을 수 있는 것)이다[C11].`,
    ],
  },
  {
    title: '3. 차례를 바꾸면 범위가 어떻게 좁아지나',
    body: [
      `네 자리에서 차례를 바꿔 두 번씩 셈했다(표 3). 관계는 모두 #154 의 "b − a ∈ S" 꼴이거나 그 꼴로 바꿀 수 있는 합의 부등식이고, 범위는 #154 의 구간 셈으로 좁혔다[C12]. 어느 차례든 같은 관계를 쓰고, 달라지는 것은 어디가 먼저 좁아지고 누가 비키는지뿐이다.`,
      { table: { caption: '표 3. 같은 자리, 다른 차례. 남은 범위(m, 건물 좌표). "빔" 은 남은 범위가 없다는 뜻이고, 그때 갈라지는 길은 5절.', head: ['자리', '차례 1', '남은 범위', '차례 2', '남은 범위'], rows: ORDERS_TBL } },
      `**벽면의 구간***에서 창을 먼저 두면 기둥 줄은 두 토막(${W('A', 'C1')})으로 남고 그중 7.5 는 칸막이2 와 같은 선이다[C24, F3]. 구조를 먼저 6.0 에 두면 거실 큰 창(2.4)은 ${r2(measure(wallRuns.C.steps[1].D.W2))} m 만 움직이고, 칸막이1 을 평면 A 대로 3.3 에 두는 순간 범위가 빈다[C25]. #154 가 본 것처럼 빈 범위에는 늘 두 토막 관계(창 ↔ 기둥)가 끼어 있다[C13].`,
      { figure: 'F3' },
      `같은 기둥 줄은 1층에서 가게 문과 만난다. 주차 칸 다섯이 땅 폭 15 m 가운데 12.5 m 를 쓰면 통로 하나(2.5)가 남고, 문은 그 통로 안(± 0.35)에 있어야 한다. 주차 통로를 먼저 땅 x 6.25 에 두면 문은 ${fmt(wallRuns.B.steps[1].D.D1)}, 문을 4.75 에 두면 기둥 줄은 ${fmt(wallRuns.B.steps[2].D.C1)} 로 좁아진다[C26]. 우리 말로 바꾸면 주차 칸(기물)이 3층 거실 창(입면)까지 기둥 줄을 거쳐 좁힌다.`,
      `**높이 10 m 선***은 대지·매스·단면이 함께 쓰는 자리다[F4]. 매스를 먼저 두면 층높이가 좁아지고(1층 ${fmt(HL.A.f1)}), 단면을 먼저 두면 매스가 좁아진다(3층 북쪽 ${HL.B.loseDepth} m 띠, ${HL.B.loseArea}㎡)[C27]. 같은 0.9 m 의 차이가 한쪽에서는 층높이의 선택지로, 다른 쪽에서는 바닥 넓이로 나타난다.`,
      { figure: 'F4' },
      `**코어 자리***는 네 층위가 함께 쓴다[F5]. 매스를 먼저 북쪽 선까지 밀면 코어가 ${CS.A.short} m 모자라 범위가 비고, 코어를 북쪽 벽에 먼저 붙이면 앞마당이 ${CS.B.front} m 만 남아 주차가 빈다[C28]. 주차를 먼저 정하면 코어는 ${r2(measure(CS.C.y0))} m 안에서 움직인다. 책임자가 지하에서 말한 "램프랑 코어 위치를 같이 잡았던 것"과 같은 꼴이 지상의 작은 건물에서도 나온다[C7].`,
      { figure: 'F5' },
      `**창가***에서는 기물이 입면과 구조까지 좁힌다[F6]. 장을 먼저 두면 창은 ${r2(measure(WS.A.win))} m 안에서 움직이고, 모서리 창을 먼저 두면 장은 한 점으로, 모서리 기둥은 ${fmt(WS.B.col)} 로 좁아진다[C29]. ADR-0068 D-215 대로 장과 창의 쓰는 자리가 겹치는 것은 불가가 아니라 불편이므로 이 범위는 권고다[C10].`,
      { figure: 'F6' },
    ],
  },
  {
    title: '4. 바라는 자리와 내놓은 자리의 짝짓기',
    body: [
      `기능이 바라는 자리와 형태가 내놓은 자리는 아홉 바람 가운데 넷에서 바로 만나고, 하나는 조건부, 셋은 어긋나고, 하나는 짝이 없다[F7]. 어긋남은 자리가 없는 것이 아니라 있는 자리의 성질이 바람과 다른 경우가 많다. 주인 집 옥외는 바깥 바닥을 바라는데, 매스가 내놓은 물러난 윗면*은 정북 일조 때문에 북쪽에 생겨 볕이 없다[C14].`,
      { figure: 'F7' },
      { table: { caption: '표 4. 짝짓기 표. 짝이 없거나 어긋난 바람은 어떤 액션이 자리를 만들어 푸나.', head: ['바람(기능)', '바라는 자리', '내놓은 자리(누가)', '만남', '자리를 만드는 액션'], rows: MATCH } },
      `짝이 없는 바람을 푸는 길은 셋으로 묶인다. 다른 층위의 액션이 자리를 새로 낸다(주차 칸 하나 빼기 → 앉는 자리, 옥상 쓰기 → 볕 드는 옥외), 형태가 비킨다(매스 0.3 옮기기), 입면 줄에 예외를 단다(욕실 창대). 가게 앞 앉는 자리는 #146 의 앉는 자리(점·방향·눈높이)이고 붙을 자리와 다른 이름이다(ADR-0081 D-283)[C19]. 근생 두 층(약 260㎡)과 집 한 채에 필요한 대수가 셋 안팎이라면 칸 하나를 빼도 되지만, 그 값은 조례 원문을 보지 않은 추정이다[C16, C21].`,
      `거실 창은 채광 기준(바닥의 1/10)을 넉넉히 넘는다: 거실 바닥 4.2 × 5.0 = 21㎡ 에 창 2.4 × 2.1 = 5.04㎡ 다[C33]. 바람 쪽의 값이 형태가 내놓은 자리의 범위를 또 좁히는 예다(거실 창 폭 ≥ 1.0 이면 채광은 찬다).`,
    ],
  },
  {
    title: '5. 범위가 빌 때 갈라지는 길',
    body: [
      `범위가 빈 곳은 넷이었고, 어느 것도 막지 않고 푸는 길을 냈다(ADR-0073 D-238)[C8]. 벽면의 구간(구조 먼저)은 칸막이1 을 ${fmt(wallRuns.C.steps[1].D.P1)} 로 옮기거나(침실1 폭 3.08 ≥ 2.7), 거실 창 폭을 줄이거나, 기둥 줄을 비킨다. 코어 자리는 갈래 넷이다: (a) 매스를 남쪽으로 0.3 옮김(앞마당 5.6 에 주차 5.0 이 남음), (b) 침실2 깊이 3.6 → 3.3, (c) 4층을 주인 집 안 계단으로 잇고 공용 코어는 3층에서 멈춤(프로그램이 바뀜), (d) 곧은 계단 1.2 × 7.1 은 4층 깊이 안에 들지 못해 닫힘[C28]. 높이 10 m 선은 단면 먼저일 때 매스가 비키거나(42㎡), 북쪽 띠만 천장을 낮추는(안 높이 ${HL.B.stripClear}, 창고 정도) 두 길이다[C27].`,
      `누가 비키는지는 ADR-0076 D-254 의 차례를 따랐다. 사람이 잠근 것(모서리 창의 "모서리를 연다")을 지키고, 그 밖은 먼저 정한 쪽을 지키고, 그래도 남으면 가중치다[C7]. 다 지은 건물은 코어 갈래 (a)와 벽면의 구간 창 먼저의 해(기둥 줄 7.5 = 칸막이2 선), 층높이 3.9 · 3.3 · 2.8 · 2.8 을 골랐다. 그 결과 4층 깊이는 ${F.d4}, y 기둥 줄은 0 · ${F.gridY[1]} · 12 가 되어 4층 북쪽 벽과 코어 북쪽 벽이 같은 줄에 선다[F9].`,
      { figure: 'F9' },
    ],
  },
  {
    title: '6. 다 지은 건물: 평면·입면·단면이 맞나',
    body: [
      `세 도면을 한 좌표계에 같은 축척으로 그렸고, 그린 도형의 점을 다시 읽어 창과 바닥 높이가 맞는지 ${read.length} 곳을 봤다. 맞은 곳은 ${readPass}/${read.length} 이다[C31, F8]. 평면의 3층 창 넷은 입면의 x 와, 단면이 자른 창 넷은 입면의 창대·머리와, 층 바닥 넷은 입면의 층 선과, 3·4층의 북쪽 선은 평면·기록과 같았다.`,
      { figure: 'F8' },
      { table: { caption: '표 5. 세 도면 다시 읽기. 그린 폴리곤의 점에서 값을 되찾아 견줬다(건물 x, 높이 z, 땅 y, m).', head: ['검사', '한쪽', '다른 쪽', '맞음'], rows: read.map((q) => [q.name, JSON.stringify(q.a), JSON.stringify(q.b), q.pass ? '○' : '×']) } },
      `최종안은 건폐·용적·일조·주차·코어·기둥 간격·창과 기둥·창 머리와 보·창과 칸막이·문과 통로 검사 ${FC.length} 개를 ${passN} 개 통과했다[C30]. 건폐율은 48%, 용적률은 ${r2(((144 * 3 + 12 * F.d4) / 300) * 100)}% 다. 가장 빠듯한 곳은 3층 창 머리다(2.4 ≤ ${r3(H.f3 - BEAM)}, 여유 0.05). 층높이를 2.8 로 둔 단면이 보 춤을 거쳐 입면의 창 머리를 거의 끝까지 좁혔다.`,
    ],
  },
];

const claims = [
  ['C1', '책임자는 12-27 에 창이 정해지면 벽이 설 범위가, 벽이 정해지면 창을 뚫을 범위가 생기며 결국 범위 제한의 문제로 귀결되지 않나 하고 말했다.', 'S1', '이슈 #197 본문 배경 둘째 줄', '결국은 범위 제한의 문제로 귀결되지 않나', '원문확인'],
  ['C2', '책임자는 01-01 에 층위들이 서로 맞물리니 어떻게 관계 맺고 범위를 설정하며 어디서 붙는지 정의해야 따로 놀지 않는다고 말했다.', 'S1', 'ops/owner-notes.md 83줄, 이슈 #197 배경 첫 줄', '그래야 따로 놀지 않겠지?', '원문확인'],
  ['C3', '책임자는 01-01 에 사람의 행위가 시작점이라는 말이 곧 기능을 배치하는 것이고 가구에도 비슷한 고민이 든다고 말했다.', 'S1', 'ops/owner-notes.md 80줄', '결국은 기능을 배치하는 거 아니냐', '원문확인'],
  ['C4', 'ADR-0081 D-278 은 액션을 받는 자리·변형·내놓는 자리 세 칸으로 적고, 순서를 고정된 연쇄로 적지 않으며, 사람이 앉는 곳을 "앉는 자리"로 나눈다. D-279 는 창가의 겹방을 공간 요소로 둔다.', 'S2', '결정 1(D-278), 결정 2(D-279)', '', '원문확인'],
  ['C5', 'ADR-0072 D-234 는 치수를 구조 선(기둥 중심선, 슬래브 끝선, 보 선, 내력벽 선)에 걸고 겉면은 구법이 더한 셈 값으로 둔다.', 'S3', '결정 1(D-234)', '', '원문확인'],
  ['C6', 'ADR-0072 D-236 은 창의 자리를 방이 허락하는 폭과 입면이 허락하는 자리의 겹침 안에서 고르고, D-237 은 부딪치면 먼저 정한 쪽을 지킨다고 적었다.', 'S3', '결정 3·4(D-236, D-237)', '', '원문확인'],
  ['C7', 'ADR-0076 D-254 는 부딪칠 때 사람이 잠근 것 → 먼저 정한 쪽 → 가중치 차례로 지키고, D-256 은 지하에서 램프와 코어를 함께 푼다고 적었다.', 'S4', '결정 1(D-254), 결정 3(D-256)', '램프랑 코어 위치를 같이 잡았던 것 같아', '원문확인'],
  ['C8', 'ADR-0073 D-238 은 막음을 판정이 아니라 신호로 보고, 부딪치면 푸는 길을 알려 준다고 적었다.', 'S5', '결정 1(D-238)', '', '원문확인'],
  ['C9', 'ADR-0057 D-161 은 요구 그래프의 선 종류에 통과 금지와 흐름 분리를 더했다.', 'S6', '결정 1(D-161)', '', '원문확인'],
  ['C10', 'ADR-0068 D-214 는 가구를 기물로 넓히고, D-215 는 몸체나 문이 겹치면 불가, 쓰는 자리끼리 겹치면 불편으로 나눈다.', 'S7', '결정 4·5(D-214, D-215)', '', '원문확인'],
  ['C11', 'ADR-0066 D-200·D-202 는 직렬 액션을 매크로로, 병렬 액션을 조합 문제로 다루고, 관계를 짝마다 적지 않고 "필요한 것 / 정하는 것"에서 계산한다.', 'S8', '결정 1·3(D-200, D-202)', '', '원문확인'],
  ['C12', '#154 는 관계를 "b − a ∈ S" 한 줄로 적고, 창 가장자리 ↔ 칸막이 면 0.1, 칸막이 ↔ 기둥 선 0 또는 0.6 이상, 기둥 0.5, 창 ↔ 기둥 면 0.1, 기둥 간격 3~10, 침실 폭 2.7, 거실 3.6, 욕실 1.5, 장 0.6 을 썼다(값 일부는 그 보고서에서 추정).', 'S9', 'model.mjs 값 머리(L, C_SIDE, COL, PART_OFF, SPAN, MIN_C), REL', '', '원문확인'],
  ['C13', '#154 는 짝마다 남는 범위가 셋이면 비는 경우에 늘 두 토막 이상인 관계(창–기둥)가 끼어 있다고 적었다.', 'S9', 'data.json C17, C18', '', '원문확인'],
  ['C14', '건축법 제61조 제1항(2026-11-12 시행)은 정북 인접 대지경계선에서 높이 10 m 이하 1.5 m, 10~17 m 5 m, 17 m 초과 높이의 1/2 이상 띄우게 한다(#175 가 법령 사본으로 확인한 값을 옮김).', 'S10', '#175 data.json C1, ranges-2027.json', '', '2차자료'],
  ['C15', '2종일반주거 서울 건폐율 60%·용적률 200% 는 #175 가 쓴 가정값이고 조례 원문은 보지 않았다.', 'S10', '#175 data.json C18', '', '추정'],
  ['C16', '주차장법 시행규칙 제11조 제5항의 특례에서 12 m 미만 도로에 접하면 도로를 차로로 쓸 수 있고, 서울 근생은 134㎡당 1대라는 값은 #175 가 요약본·논문으로 옮긴 것이다.', 'S10', '#175 data.json C9, C11, C12', '', '2차자료'],
  ['C17', '#148 은 층높이 1층 4.02·2~5층 3.35, 난간 1.0, 보 춤을 l/18.5 로 어림해 0.05 단위로 올렸다(6 m 보 → 0.35).', 'S11', 'building.mjs FLOORS, PARAPET, RATIO, structure()', '', '원문확인'],
  ['C18', '#182 는 조작이 일하는 자리를 열네 값(몸꼴·배치·층·옆·위층변·가운데·아래·땅·지붕·윤곽·벽면·바닥·겉·구조)으로 묶었다.', 'S12', 'stats.mjs PLACE', '', '원문확인'],
  ['C19', 'ADR-0081 D-283 은 사람이 머무는 면에 앉는 자리(점, 바라보는 방향, 눈높이)를 둔다.', 'S2', '결정 5(D-283)', '', '원문확인'],
  ['C20', '주차 칸 일반형 2.5 × 5.0 m 는 주차장법 시행규칙 제3조의 값으로 기억하나 이번에 원문을 열지 못했다.', 'S15', '작성자 기억', '', '추정'],
  ['C21', '층마다 허락하는 층높이(1층 3.6~4.5, 2층 3.3~3.9, 주택 2.8~3.0), 겉 0.3, 코어 2.8 × 5.2, 옆 통로 0.9, 가게 문 1.8, 필요 주차 대수는 작성자 어림이다.', 'S15', 'model.mjs 값 머리', '', '추정'],
  ['C22', '투시형 난간은 정북 일조의 높이에 넣지 않는다고 가정했다.', 'S15', '작성자 기억', '', '추정'],
  ['C23', '옆 대지 경계에서 0.5 m 띄움(민법 제242조)은 기억에 기댄 값이다.', 'S10', '#175 data.json C19', '', '추정'],
  ['C24', `계산 결과: 창 먼저(거실 창 5.4 → 칸막이 3.3 → 7.5)면 기둥 줄은 ${fmt(first.C1)} 에서 ${W('A', 'C1')} 로, 칸막이3 은 ${W('A', 'P3')} 로 좁아진다.`, 'S14', 'results.json wall.A', '', '원문확인'],
  ['C25', `계산 결과: 구조 먼저(기둥 줄 6.0)면 거실 창 가운데는 ${fmt(wallRuns.C.steps[1].D.W2)}, 칸막이1 은 ${fmt(wallRuns.C.steps[1].D.P1)} 로 좁아져 3.3 에 두면 범위가 빈다.`, 'S14', 'results.json wall.C', '', '원문확인'],
  ['C26', `계산 결과: 주차 통로를 건물 x 4.75 에 두면 가게 문은 ${fmt(wallRuns.B.steps[1].D.D1)}, 문을 4.75 에 두면 기둥 줄은 ${fmt(wallRuns.B.steps[2].D.C1)} 다.`, 'S14', 'results.json wall.B', '', '원문확인'],
  ['C27', `계산 결과: 3층을 북쪽 1.5 m 선까지 두면 1층 ${fmt(HL.A.f1)}, 2층 ${fmt(HL.A.f2)} 이고, 1층 4.5·2층 3.6 을 먼저 두면 3층 윗면 ${HL.B.z4} 로 북쪽 ${HL.B.loseDepth} m 띠(${HL.B.loseArea}㎡)가 비키거나 그 띠의 안 높이가 ${HL.B.stripClear} 가 된다.`, 'S14', 'results.json height', '', '원문확인'],
  ['C28', `계산 결과: 코어 자리는 매스 먼저(ys 6.2) ${CS.A.short} 모자라 빔, 코어 먼저(y0 6.8) 앞마당 ${CS.B.front} 로 주차 빔, 주차 먼저(ys 5.3) ${fmt(CS.C.y0)} 이고, 갈래 넷 가운데 곧은 계단은 닫힌다.`, 'S14', 'results.json core', '', '원문확인'],
  ['C29', `계산 결과: 장 먼저면 침실1 창 가운데 ${fmt(WS.A.win)}, 모서리 창 먼저면 장은 ${WS.B.wardrobeFixed} 한 점, 모서리 기둥은 ${fmt(WS.B.col)} 이다.`, 'S14', 'results.json window', '', '원문확인'],
  ['C30', `계산 결과: 최종안은 검사 ${FC.length} 개 가운데 ${passN} 개를 통과했다.`, 'S14', 'results.json final', '', '원문확인'],
  ['C31', `계산 결과: 그린 세 도면의 도형을 다시 읽어 견준 ${read.length} 곳 가운데 ${readPass} 곳이 맞았다.`, 'S14', 'results.json readback', '', '원문확인'],
  ['C32', `계산 결과: 층위 일곱의 짝 21 가운데 이 건물에서 자리를 함께 쓰는 짝은 ${meet}, 만나지 않는 짝은 ${21 - meet} 이다.`, 'S14', 'results.json pairs', '', '원문확인'],
  ['C33', '피난·방화구조 규칙 제17조 제1항은 거실 채광 창의 면적을 바닥면적의 1/10 이상으로 한다(#139 가 법령 사본으로 옮긴 값).', 'S13', '#139 data.json C1', '', '2차자료'],
].map(([id, claim, source, locator, quote, grade]) => ({ id, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? '작성자(저장소 파일 또는 이 보고서의 계산)' : '' }));

const GH = 'https://github.com/lvnovrthts/archlang/blob/main/';
const sources = [
  { id: 'S1', title: '이슈 #197 카드 본문과 ops/owner-notes.md(01-01 줄)', url: `${GH}ops/owner-notes.md`, kind: '원전' },
  { id: 'S2', title: 'docs/adr/ADR-0081-actions-take-and-give-places.md', url: `${GH}docs/adr/ADR-0081-actions-take-and-give-places.md`, kind: '원전' },
  { id: 'S3', title: 'docs/adr/ADR-0072-structure-line-and-mutual-ranges.md', url: `${GH}docs/adr/ADR-0072-structure-line-and-mutual-ranges.md`, kind: '원전' },
  { id: 'S4', title: 'docs/adr/ADR-0076-who-yields-basement-order-two-areas.md', url: `${GH}docs/adr/ADR-0076-who-yields-basement-order-two-areas.md`, kind: '원전' },
  { id: 'S5', title: 'docs/adr/ADR-0073-generate-first-judge-as-advice.md', url: `${GH}docs/adr/ADR-0073-generate-first-judge-as-advice.md`, kind: '원전' },
  { id: 'S6', title: 'docs/adr/ADR-0057-requirement-forbidden-edges.md', url: `${GH}docs/adr/ADR-0057-requirement-forbidden-edges.md`, kind: '원전' },
  { id: 'S7', title: 'docs/adr/ADR-0068-parking-fixture-planting.md', url: `${GH}docs/adr/ADR-0068-parking-fixture-planting.md`, kind: '원전' },
  { id: 'S8', title: 'docs/adr/ADR-0066-action-combination-model.md', url: `${GH}docs/adr/ADR-0066-action-combination-model.md`, kind: '원전' },
  { id: 'S9', title: '#154 벽·창·구조의 상호참조 v0 (research/reports/2026-12-28-wall-window-structure-ranges/)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-28-wall-window-structure-ranges', kind: '도면' },
  { id: 'S10', title: '#175 매스 초안 생성기 v2 (research/reports/2027-01-01-mass-generator-v2/)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2027-01-01-mass-generator-v2', kind: '해설' },
  { id: 'S11', title: '#148 한 건물에 합쳐 그리기 v0 (research/reports/2026-12-27-one-building-merge/building.mjs)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-27-one-building-merge', kind: '도면' },
  { id: 'S12', title: '#182 매스 조작의 엮음 (research/reports/2027-01-01-mass-operation-combos/stats.mjs)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2027-01-01-mass-operation-combos', kind: '도면' },
  { id: 'S13', title: '#139 입면과 평면 맞추기 v0 (research/reports/2026-12-27-plan-elevation-fit/)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-27-plan-elevation-fit', kind: '해설' },
  { id: 'S14', title: '이 보고서의 계산: model.mjs(관계·범위·최종안 검사), gen.mjs(도판·다시 읽기), results.json', kind: '도면' },
  { id: 'S15', title: '작성자 어림과 기억(출처 미확인 값)', kind: '해설' },
];

const grades = claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
const gradeLine = `원문확인 ${grades['원문확인'] || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades['추정'] || 0}`;

const data = {
  id: 'R-2027-01-02-layer-interlock',
  title: '층위의 맞물림 v0: 작은 상가주택 하나에서 층위들이 함께 쓰는 자리와 범위 좁힘',
  date: '2027-01-02',
  dept: 'research',
  issue: 197,
  summary: [
    `가정한 땅(15 × 20)의 4층 상가주택 하나를 요구 그래프부터 세웠다. 층위 일곱의 짝 21 가운데 ${meet} 짝이 자리를 함께 쓰고 ${21 - meet} 짝(대지–구조, 구조–기물, 단면–기물)은 만나지 않았다.`,
    `네 자리에서 차례를 바꿔 셈했다. 벽면의 구간: 창 먼저면 기둥 줄 ${W('A', 'C1')}, 구조 먼저면 거실 창 ${r2(measure(wallRuns.C.steps[1].D.W2))} m 뒤 빔. 높이 10 m 선: 매스 먼저면 1층 ${fmt(HL.A.f1)}, 단면 먼저면 3층 ${HL.B.loseArea}㎡ 잃음.`,
    `코어 자리: 매스 먼저 ${CS.A.short} m 모자라 빔, 코어 먼저 앞마당 ${CS.B.front} 로 주차 빔, 주차 먼저 ${r2(measure(CS.C.y0))} m. 빈 곳 넷마다 갈래를 냈다(막지 않음).`,
    `바람 아홉 가운데 넷 만남, 조건부 하나, 어긋남 셋(옥외는 볕 없는 북쪽 윗면), 짝 없음 하나(앉는 자리 → 주차 칸 하나 빼기). 세 도면 다시 읽기 ${readPass}/${read.length}, 최종안 검사 ${passN}/${FC.length}.`,
    `${gradeLine}. 법 값은 #175·#139 를 거친 2차자료(법령 사이트 접속 불가). 결정 요청: 자리를 "층위 짝 + 범위"로 적는 칸.`,
  ],
  abstract: `작은 건물 하나를 실제로 세워 층위들이 어디서 만나는지 셌다. 가정한 땅(15 × 20 m, 남쪽 도로) 위에 1층 가게, 2층 사무, 3·4층 주인 집인 상가주택을 요구 그래프에서 시작해 놓고, 대지·매스·구조·평면·단면·입면·기물 일곱 층위의 짝 21 마다 함께 쓰는 자리와 좁히는 값을 적었다. ${meet} 짝이 자리를 함께 썼고, 그 가운데 "서로" 좁히는 짝은 어느 쪽을 먼저 정하느냐에 따라 범위가 다르게 줄었다. 벽면의 구간·높이 10 m 선·코어 자리·창가 네 곳에서 차례를 바꿔 셈하니, 같은 관계 한 벌에서 남는 범위가 m 단위로 달라졌고 네 곳 모두 한 차례에서는 범위가 비었다. 빈 곳마다 막지 않고 갈래(형태가 비킴, 다른 층위가 자리를 냄, 예외 칸)를 냈다. 기능이 바라는 자리와 형태가 내놓은 자리는 아홉 가운데 넷이 바로 만났고, 어긋남은 자리가 없어서보다 자리의 성질(볕, 창대)이 달라서 생겼다. 다 지은 건물의 평면·입면·단면은 같은 축척 한 좌표계에 그렸고 그린 도형을 다시 읽어 ${readPass}/${read.length} 곳이 맞았다.`,
  questions: [
    '두 층위가 함께 쓰는 자리는 무엇인가(벽의 구간, 바닥 끝, 기둥 칸, 지붕면, 창가).',
    '그 자리에서 한쪽이 정해지면 다른 쪽의 범위가 얼마로 좁아지나. 반대로 정하면 어떻게 달라지나.',
    '기능 그래프가 바라는 자리와 형태가 내놓은 자리는 어디서 만나고 어디서 어긋나나.',
  ],
  sections,
  conclusion: [
    `첫째, 층위의 관계는 짝마다 따로 적을 것이 아니라 **함께 쓰는 자리**에 적으면 된다. 이 건물에서 ${meet} 짝이 열 남짓한 자리(벽면의 구간*, 높이 10 m 선*, 코어 자리*, 창가*, 기둥 줄*, 층 띠*, 앞마당* 등)로 모였다. 그래서 우리에게: 자리 표의 "받는 자리·내놓는 자리"에 범위를 달면 맞물림 표는 손으로 적지 않고 계산으로 나온다(ADR-0066 D-202 의 연장).`,
    `둘째, 차례는 범위의 크기와 누가 비키는지를 바꾸지만 관계 한 벌은 바꾸지 않는다. 네 자리 모두 어느 한 차례에서 범위가 비었고, 빈 곳에는 늘 두 토막 관계나 다른 층위의 고정값(법, 주차 깊이)이 끼어 있었다. 그래서 우리에게: 생성기는 차례를 바꿔 여러 번 풀어 보고, 빈 곳은 판정이 아니라 갈래로 보여 주면 된다(ADR-0073).`,
    `셋째, 바람과 자리의 어긋남은 자리의 "있음"보다 "성질"에서 온다(북쪽 윗면에 볕 없음, 고른 창대와 욕실). 그래서 우리에게: 내놓는 자리에는 범위와 함께 성질(방향, 높이, 볕)을 달아야 짝짓기를 계산할 수 있다.`,
    `남은 일: 자리 이름을 #196 의 액션 카드와 맞추고, 같은 셈을 다른 유형(복도형 사무, 작은 집)에서 되풀이해 빈 짝이 유형마다 달라지는지 본다.`,
  ],
  method: `새 자료를 찾지 않고 저장소의 ADR(0057·0066·0068·0072·0073·0076·0081)과 #139·#148·#154·#175·#182 의 파일을 직접 읽어 값과 규칙을 가져왔다. 건물은 model.mjs 에 적고 관계는 #154 의 "b − a ∈ S" 한 줄과 그 구간 셈(propagate)을 import 해 썼다. 높이 10 m 선과 코어 자리는 합의 부등식이라 식으로 셈했다. 도판은 gen.mjs 가 데이터에서 SVG 폴리곤으로 만들고, 세 도면은 한 좌표계에 그린 뒤 도형의 점을 다시 읽어 견줬다. 법령 사본 사이트 두 곳(taxcanvas.kr 건축법, nepla.ai 주차장법 시행규칙)은 이번 세션에서 접속 허가가 나지 않아 열지 못했다.`,
  sources,
  claims,
  figures: [F1, F2, F3, F4, F5, F6, F7, F8, F9],
  limitations: [
    '땅·용도지역·건폐·용적·주차 대수는 가정이다. 법 값(정북 일조, 채광, 주차 특례)은 #175·#139 가 옮긴 값을 다시 옮긴 2차자료이고, 법령 사본 사이트는 접속 불가였다. 법규 검사 전부는 범위 밖이다.',
    '층높이 범위, 코어 크기, 겉 두께, 통로 폭 같은 여유 값은 작성자 어림(추정)이고 구조 치수는 #148 의 어림이다. 구조 계산이 아니다.',
    '범위 셈은 한 축(x 나 y 나 z)씩이다. 두 축이 함께 움직이는 관계(코어의 x 와 y, 층높이와 계단 길이)는 식으로 따로 셈했다.',
    '건물 하나, 차례 둘씩이다. 만나지 않는 짝 셋이 다른 유형에서도 비는지는 모른다.',
    '자리 이름은 #196 결과를 기다리지 않고 #182 이름을 먼저 썼다. * 붙은 새 이름은 시험 표기다.',
    '3D 뷰어 도판은 넣지 않았다(선택).',
  ],
  next: [
    '자리마다 범위와 성질(방향·높이·볕)을 함께 적는 칸을 액션 카드(#196)에 넣으면 맞물림 표가 계산으로 나오나.',
    '다른 유형(복도형 사무, 단독주택)에서 같은 일곱 층위 짝을 세면 빈 짝이 달라지나.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');

const results = {
  wall: Object.fromEntries(Object.entries(wallRuns).map(([k, o]) => [k, { name: o.name, steps: o.steps.map((s) => ({ fix: s.fix, empty: s.empty || null, D: Object.fromEntries(Object.entries(s.D).map(([id, u]) => [id, fmt(u)])) })) }])),
  height: HL, core: CS, window: WS,
  pairs: { meet, none: 21 - meet, rows: PAIRS.map(([a, b, place, val, who]) => ({ a, b, place, val, who })) },
  match: MATCH,
  final: { pass: passN, total: FC.length, checks: FC },
  readback: { pass: readPass, total: read.length, rows: read },
  grades,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`final ${passN}/${FC.length}, readback ${readPass}/${read.length}, pairs ${meet}, ${gradeLine}`);
if (passN !== FC.length || readPass !== read.length) process.exitCode = 1;
