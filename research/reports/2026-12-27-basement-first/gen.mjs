#!/usr/bin/env node
// #143 보고서 생성: calc.mjs 를 돌려 도판을 만들고 results.json 과 figures.json 을 쓴다.
// data.json 의 글은 손으로 쓰고, figures 칸은 이 스크립트가 채운다.
// 사용법: node research/reports/2026-12-27-basement-first/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-27-basement-first
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, LOG, SITE, BLOCK, B1, CORES, WALLS, AISLES, FORMS, VENTS, EST, LAW, depthOf, r2 } from './calc.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, null, 1) + '\n');

// ---- 도형 도우미 ----
const P = (p) => p.map(r2);
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(P), role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map(P), role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at: P(at), text: t, size: 's', ...o });
const dot = (at, t, role = 'accent') => ({ kind: 'dot', at: P(at), text: t, role });
const arrow = (points, role, o = {}) => ({ kind: 'arrow', points: points.map(P), role, ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [P(a), P(b)], offset, ...(t ? { text: t } : {}) });
const rect = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const mv = (dx, dy) => (p) => [p[0] + dx, p[1] + dy];
const mvR = (m, r) => { const a = m([r[0], r[1]]), b = m([r[2], r[3]]); return [a[0], a[1], b[0], b[1]]; };

// ---- 대지 바탕(같은 축척): 도로 띠 + 대지 경계 ----
const SW = 70, SH = 58, M = mv(8, 7);
function base(roads, o = {}) {
  const s = [];
  if (roads.includes('서')) { s.push(poly(rect([-8, -7, -2, 51]).map(M), 'space')); s.push(text(M([-5, 47]), '도로')); }
  if (roads.includes('남')) { s.push(poly(rect([-2, -7, 62, -2]).map(M), 'space')); s.push(text(M([30, -5]), '도로')); }
  s.push(line([...rect(SITE), [SITE[0], SITE[1]]].map(M), 'note'));
  if (o.b1) s.push(poly(rect(B1).map(M), 'ghost'));
  return s;
}
const block = (o = {}) => [poly(rect(BLOCK).map(M), o.role || 'mass', o.label ? { label: o.label } : {})];
const cores = (list = CORES, role = 'cut') => list.map((c) => poly(rect(c).map(M), role));

// ---- F1: 지하 먼저 순서(네 칸, 흐름) ----
const F1 = (() => {
  const f = FORMS[0];
  const gate = (g, t) => dot(M([g[0], (g[1] + g[3]) / 2]), t);
  const aisles = Object.values(AISLES).map((a) => poly(rect(a).map(M), 'space'));
  const circ = arrow([[-6, 10], [23, 10], [55, 10], [55, 26], [5, 26], [5, 42], [30, 42]].map(M), 'accent');
  const ped = (role = 'cut') => f.ped.map((pl) => arrow(pl.map(M), role));
  const cols = []; for (let x = BLOCK[0]; x <= 58; x += 8.1) for (const y of [7, 13, 23, 29, 39, 45]) cols.push({ kind: 'circle', at: P(M([x, y])), r: 0.45, role: 'cut' });
  const p1 = [...base(['서']), gate(f.gateCar, 'G 차'), gate(f.gatePed, 'P 사람'), arrow([[-6, 10], [6, 10]].map(M), 'accent'), arrow([[-2, 25.5], [8, 25.5]].map(M), 'cut')];
  const p2 = [...base(['서'], { b1: true }), ...aisles, poly(rect(f.ramp).map(M), 'zone', { label: '램프 R', labelAt: P(M([11, 16])) }), circ, text(M([30, 2.5]), 'B1 −3.3')];
  const p3 = [...base(['서'], { b1: true }), ...aisles, poly(rect(f.ramp).map(M), 'ghost'), ...cols, ...cores(), text(M([30, 2.5]), '격자 G1(조건)'), ...ped(), text(M([18, 36.5]), 'C1'), text(M([42, 36.5]), 'C2')];
  const wallLines = WALLS.map((w) => line([[w, BLOCK[1]], [w, BLOCK[3]]].map(M), 'beyond'));
  const p4 = [...base(['서'], { b1: true }), poly(rect(f.ramp).map(M), 'ghost'), ...block({ role: 'zone' }), ...wallLines, ...cores(),
    poly(rect(VENTS.SA1.rect).map(M), 'accent'), poly(rect(VENTS.EA1.rect).map(M), 'accent'), poly(rect(VENTS.DA1.rect).map(M), 'accent'),
    text(M([12, 47.5]), 'SA1'), text(M([47, 4.5]), 'EA1'), text(M([30, 45]), 'DA1'), text(M([30, 36.5]), '동 M1')];
  return {
    id: 'F1', view: 'plan', flow: true, wide: true,
    caption: '지하 먼저 순서로 시험 대지(60×50 m, 서쪽 도로)를 채운 네 단계. (a) 2~4줄: 차 문 G 와 사람 문 P 를 도로 변에 둔다. (b) 5~7줄: G 에서 직선 램프 R 을 내리고, 램프 발에서 순환 차로를 편다(굵은 파란 화살표가 차 길). (c) 8~12줄: 차로 변에 기둥 줄을 세우고(격자는 값이 아니라 조건), 코어 둘의 문을 차로에 붙인다. 검은 화살표는 P 에서 땅 위 현관까지의 사람 길이다. (d) 13~17줄: 위층 동을 얹으면 벽 줄(가는 선)이 기둥 줄과 어긋나 전이 판이 생기고, 급기구 SA1·배기구 EA1·드라이 에어리어 DA1 이 남은 땅에 자리를 잡는다 [C27, C2].',
    panels: [
      { title: '진입 둘', width: SW, height: SH, shapes: p1 },
      { title: '램프·차로', width: SW, height: SH, shapes: p2 },
      { title: '격자·코어', width: SW, height: SH, shapes: p3 },
      { title: '위층·전이·환기', width: SW, height: SH, shapes: p4 },
    ],
  };
})();

// ---- F2: 진입 꼴 넷(같은 축척) ----
const F2 = (() => {
  const panels = FORMS.map((f, i) => {
    const r = R.forms[i];
    const s = [...base(f.roads), ...block(), ...cores(f.cores)];
    if (f.covered) s.push(poly(rect(f.covered).map(M), 'ghost'));
    s.push(poly(rect(f.ramp).map(M), 'zone'));
    if (f.moved) s.push(poly(rect(f.moved.from).map(M), 'ghost'));
    s.push(arrow(f.car.map(M), 'accent'));
    for (const pl of f.ped) s.push(arrow(pl.map(M), 'cut'));
    const gc = f.gateCar, gp = f.gatePed;
    s.push(dot(M([(gc[0] + gc[2]) / 2, (gc[1] + gc[3]) / 2]), 'G'));
    s.push(dot(M([(gp[0] + gp[2]) / 2, (gp[1] + gp[3]) / 2]), 'P'));
    if (f.id === 'a') { // 출구 시야: 2 m 물러난 점에서 좌우 60°
      const o = [LAW.sightBack, 10], L = 8, a1 = (180 - 60) * Math.PI / 180, a2 = (180 + 60) * Math.PI / 180;
      s.push(poly([o, [o[0] + L * Math.cos(a1), o[1] + L * Math.sin(a1)], [o[0] + L * Math.cos(a2), o[1] + L * Math.sin(a2)]].map(M), 'ghost'));
      s.push(text(M([8, 2.5]), '출구 시야'));
    }
    if (f.id === 'c') s.push(text(M([14, 15]), '함께 쓰는 마당'));
    if (f.id === 'd') s.push(text(M([17, 44]), 'C1 옮김'));
    return { title: `${f.name.slice(4)} · 교차 ${r.cross} · 나란히 ${r.near}`, width: SW, height: SH, shapes: s };
  });
  return {
    id: 'F2', view: 'plan', wide: true,
    caption: '같은 대지·같은 동에 차 진입과 도보 진입을 푼 꼴 넷(같은 축척). 파란 화살표는 차 길(대지 문 G → 램프 → 지하), 검은 화살표는 사람 길(대지 문 P → 땅 위 현관 둘), 파란 면은 램프 구멍이다. (a) 한 도로 변에 G 와 P 를 11 m 띄워 나란히 두고 램프를 대지 가장자리로 바로 내린다. 옅은 부채꼴은 출구 시야(2 m 물러난 자리에서 좌우 60°)다. (b) 모서리 대지에서 G 는 남쪽 도로, P 는 서쪽 도로에 나눈다. (c) 문 하나 옆에 둘을 붙이고 차가 마당 30 m 를 달려 램프에 닿는다. 사람은 그 옆을 42.3 m 나란히 걷는다. (d) 램프를 동의 서쪽 끝 아래로 넣어 땅 구멍을 줄인다. 대신 동 1층 152㎡ 를 램프가 차지하고, 그 자리의 코어 C1(옅은 선)을 동쪽으로 14.4 m 옮겨야 한다 [C28].',
    panels,
  };
})();

// ---- F3: 전이 있음·없음 단면(같은 축척, 흙 0) ----
const F3 = (() => {
  const W = 33, H = 16, m = mv(-16, 5.4); const Y0 = 18; // 가로 = 대지의 y(남 → 북), 세로 = 높이
  const panels = ['transfer', 'void', 'frame'].map((id) => {
    const D = depthOf(id, 0), s = [];
    const slab = id === 'frame' ? EST.frameSlab : EST.wallSlab, fh = EST.storey + slab - EST.wallSlab;
    s.push(line([[B1[2] + 0.3, 0], [47, 0]].map(m), 'cut'));
    // 지하 외벽과 바닥
    s.push(poly(rect([B1[2], -D - 0.4, B1[2] + 0.3, 0]).map(m), 'cut'));
    s.push(poly(rect([Y0, -D - 0.4, B1[2] + 0.3, -D]).map(m), 'cut'));
    // 지하 천장: 동 밖은 판 0.25 + 보(너머)
    const roofParts = [[Y0, BLOCK[1]], [BLOCK[3], B1[2] + 0.3]];
    for (const [a, b] of roofParts) s.push(poly(rect([a, -0.25, b, 0]).map(m), 'cut'));
    const colYs = id === 'void' ? [23] : [23, 35];
    for (const y of colYs) { s.push(poly(rect([y - 0.3, -D, y + 0.3, -EST.ceil]).map(m), 'beyond')); s.push(poly(rect([y - 0.3, -EST.ceil, y + 0.3, -0.25]).map(m), 'beyond')); }
    if (id === 'transfer') {
      s.push(poly(rect([BLOCK[1], -EST.transfer, BLOCK[3], 0]).map(m), 'accent', { label: '전이 판 1.35', labelAt: P(m([35, -D - 1.3])) }));
      for (const y of [BLOCK[1], BLOCK[3]]) s.push(poly(rect([y - 0.3, -D, y + 0.3, -EST.transfer]).map(m), 'beyond'));
    } else if (id === 'void') {
      s.push(poly(rect([BLOCK[1], -0.21, BLOCK[3], 0]).map(m), 'cut'));
      for (const y of [BLOCK[1], BLOCK[3]]) s.push(poly(rect([y - 0.1, -D, y + 0.1, -0.21]).map(m), 'cut'));
      s.push(poly(rect([BLOCK[1] + 0.1, -D, BLOCK[3] - 0.1, -0.21]).map(m), 'beyond', { label: '기계·창고', labelAt: P(m([35, -D / 2 - 0.2])) }));
    } else {
      s.push(poly(rect([BLOCK[1], -0.25, BLOCK[3], 0]).map(m), 'cut'));
      for (const y of [BLOCK[1], BLOCK[3]]) s.push(poly(rect([y - 0.3, -D, y + 0.3, -EST.ceil]).map(m), 'beyond'));
    }
    // 위층 세 층(나머지는 글자)
    for (let k = 0; k < 3; k++) {
      const z0 = k * fh;
      s.push(poly(rect([BLOCK[1], z0 + fh - slab, BLOCK[3], z0 + fh]).map(m), 'cut'));
      if (id === 'frame') { for (const y of [BLOCK[1], 35, BLOCK[3]]) s.push(poly(rect([y - 0.3, z0, y + 0.3, z0 + fh - slab]).map(m), 'cut')); }
      else { s.push(poly(rect([BLOCK[1], z0, BLOCK[1] + 0.2, z0 + fh - slab]).map(m), 'cut'), poly(rect([BLOCK[3] - 0.2, z0, BLOCK[3], z0 + fh - slab]).map(m), 'cut'));
        s.push(poly(rect([BLOCK[1] + 0.2, z0, BLOCK[3] - 0.2, z0 + fh - slab]).map(m), 'beyond')); }
    }
    s.push(text(m([35, 3 * fh + 1.4]), id === 'frame' ? '… 15층(라멘)' : '… 15층(벽식)'));
    s.push(text(m([23.8, -D - 1.3]), 'B1 주차'));
    s.push(dim(m([Y0, 0]), m([Y0, -D]), -0.8, `${D.toFixed(2)}`));
    return { title: `${R.cases.find((c) => c.id === id && c.soil === 0).name.slice(4)} · 깊이 ${D.toFixed(2)}`, width: W, height: H, shapes: s };
  });
  return {
    id: 'F3', view: 'section', wide: true,
    caption: '동을 가로지르는 단면(남 → 북, 같은 축척, 동 밖 지하 위에 흙이 없는 경우). (a) 전이 판 있음: 지하 기둥은 8.1 m 격자로 서고, 동 아래 1.35 m 전이 판이 위층 벽을 받는다. 판 아래로도 차로 높이 2.7 을 지켜야 하므로 지하 바닥이 4.05 m 로 내려간다. (b) 전이 없음, 동 아래 비움: 벽이 지하 바닥까지 내려오고 동 아래는 기계·창고가 된다. 바닥은 3.30 m, 대신 동 아래 25대를 잃는다. (c) 전이 없음, 위층 기둥식: 지하와 위층이 같은 8.1 격자를 쓴다. 바닥은 3.30 m 지만 바닥 구조가 0.21 → 0.45 로 두꺼워져 15층 동이 3.6 m 높아진다. 위층은 세 층만 그렸다 [C30, C24].',
    panels,
  };
})();

// ---- F4: 환기 자리 평면 ----
const F4 = (() => {
  const f = FORMS[0], V = R.vents, s = [...base(['서'], { b1: true }), ...block(), ...cores()];
  s.push(poly(rect(f.ramp).map(M), 'zone', { label: '램프 구멍', labelAt: P(M([11, 16])) }));
  s.push(poly(rect(VENTS.SA1.rect).map(M), 'accent'), text(M([6, 49]), 'SA1 급기'));
  s.push(poly(rect(VENTS.EA1.rect).map(M), 'accent'), text(M([45, 4.5]), 'EA1 배기'));
  s.push(poly(rect(VENTS.DA1.rect).map(M), 'zone'), text(M([22, 44.2]), 'DA1 드라이 에어리어'));
  s.push(poly(rect(VENTS.ESC.rect).map(M), 'cut'), text(M([33, 44.2]), '탈출구'));
  s.push(dot(M([18, 29]), 'E1'), dot(M([42, 29]), 'E2'), dot(M([0, 25.5]), 'P'), dot(M([0, 10]), 'G'));
  s.push(arrow([V.ctr.SA1, V.ctr.EA1].map(M), 'note', { text: `${V.dist['SA1–EA1']} m`, textAt: P(M([33, 22])) }));
  s.push(dim(M([54, 6.5]), M([54, 28.4]), 3, `${V.dist['EA1–E2']}`));
  return {
    id: 'F4', view: 'plan', width: SW, height: SH,
    caption: `환기 구멍의 자리(진입 꼴 (a) 위). 지하 1층(옅은 선) ${V.b1Area}㎡ 를 섬기는 급기구 SA1 은 북서 조경면, 배기구 EA1 은 남동 모서리에 두어 서로 ${V.dist['SA1–EA1']} m 떨어뜨렸다. EA1 은 가장 가까운 현관 E2 에서 ${V.dist['EA1–E2']} m 다. 두 구멍은 바닥에서 2 m 이상 올리거나 조경·펜스로 사람이 못 다가가게 한다 [C21, C20]. 크기는 급기·배기 각각 갑 면적 어림 ${V.gross}㎡(${V.side}×${V.side} m 안팎, 바닥 1,000㎡ 당 ${V.per1000}㎡)이고 그림은 테두리를 넣어 6×4 m 로 그렸다. 설계 풍량이 아니라 어림이다 [C32]. 동 북면의 드라이 에어리어 DA1(폭 1.5)은 동 아래 지하 방((b) 꼴)에 빛과 바람을 주고, 그 안에 비상탈출구(0.75×1.5)를 현관에서 3 m 이상 떨어뜨려 둔다 [C17, C34]. 램프 구멍도 바람이 드나드는 자리다 [C35].`,
    shapes: s,
  };
})();

// ---- F5: 격자 맞춤(같은 축척, 동 길이 48 m) ----
const F5 = (() => {
  const pick = [4.8, 8.1, 9.6];
  const panels = pick.map((sp) => {
    const g = R.grids.find((x) => x.s === sp), m = mv(-0.5, 2), s = [];
    s.push(poly(rect([BLOCK[0], 9, BLOCK[2], 13]).map(m), 'mass'));
    for (const w of WALLS) {
      const on = g.cols.some((c) => Math.abs(c - w) <= 0.45);
      s.push(line([[w, 9], [w, 13]].map(m), on ? 'accent' : 'cut'));
    }
    s.push(text(m([30, 14.6]), '위층 벽 줄 4.8'));
    for (const c of g.cols) {
      if (c < BLOCK[0] - 1 || c > BLOCK[2] + 1) continue;
      s.push(poly(rect([c - 0.3, 5.7, c + 0.3, 6.3]).map(m), 'cut'));
      s.push(line([[c, 0], [c, 8]].map(m), 'axis'));
    }
    for (let i = 0; i < g.cols.length - 1; i++) {
      const a = g.cols[i] + 0.3; if (a < BLOCK[0] - 1 || g.cols[i + 1] > BLOCK[2] + 1) continue;
      for (let k = 0; k < g.n; k++) { const x = a + k * 2.5; s.push(poly(rect([x, 0.5, x + 2.5, 5.5]).map(m), 'space')); }
    }
    s.push(text(m([30, -1.2]), `구획 ${g.n}대 × 폭 ${g.stall}`));
    return { title: `${sp} m 격자 · 벽 줄 ${g.on}/${g.of} 이 기둥 위`, width: 56, height: 17.5, shapes: s };
  });
  return {
    id: 'F5', view: 'plan', wide: true,
    caption: '지하 기둥 격자와 위층 벽 줄이 서로 맞추는 조건(같은 축척, 동 길이 48 m). 위 띠는 벽식 동의 벽 줄(4.8 m 간격, 파랑 = 기둥 줄 0.45 m 안에 섬), 아래는 기둥과 직각 주차 구획이다. 4.8 m 격자는 벽 줄 11개가 모두 기둥 위에 서지만 칸마다 1대만 들어 100 m 당 20.8대다. 흔한 8.1 m 는 100 m 당 37.0대로 가장 촘촘하지만 벽 줄 2개만 맞는다. 9.6 m(벽 간격의 두 배)는 6개가 맞고 구획이 3.0 m 로 넓어져 100 m 당 31.3대다 [C29].',
    panels,
  };
})();

const figs = [F1, F2, F3, F4, F5];
// data.json 이 있으면 figures 칸만 바꿔 쓴다
try {
  const d = JSON.parse(readFileSync(join(DIR, 'data.json'), 'utf8'));
  d.figures = figs;
  for (const sec of d.sections) for (const b of sec.body) if (b.table && b.table.caption.startsWith('표 1.')) {
    const say = (v) => (Array.isArray(v) ? `[${v.join(', ')}]` : String(v));
    b.table.rows = LOG.map((l) => [String(l.n), l.동사, `{${Object.entries(l.인자).map(([k, v]) => `${k}: ${say(v)}`).join(', ')}}`, l.정함, l.넘김]);
  }
  writeFileSync(join(DIR, 'data.json'), JSON.stringify(d, null, 1) + '\n');
} catch { /* data.json 이 아직 없음 */ }
console.log('figures', figs.length, 'log', LOG.length);
