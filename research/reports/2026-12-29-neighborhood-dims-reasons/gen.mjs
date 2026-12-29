#!/usr/bin/env node
// #158 보고서 생성: buildings.mjs·ranges.mjs 에서 ranges.json(생성기용)과 data.json(보고서)을 쓴다.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILDINGS, MOVES, RULES, ODD153 } from './buildings.mjs';
import { STATS, OPS, CORE, rangesJson, parkingFit, sunSetback, check153, r1, r2 } from './ranges.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = rangesJson();
writeFileSync(join(DIR, 'ranges.json'), JSON.stringify(R, null, 1) + '\n');

// ---------------- 도형 도우미 (m, y 위쪽 +) ----------------
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
const poly = (pts, role, o = {}) => ({ kind: 'polygon', points: P(pts), role, ...o });
const line = (pts, role = 'note', o = {}) => ({ kind: 'polyline', points: P(pts), role, ...o });
const rect = (x, y, w, h, role, o = {}) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role, o);
const text = (at, t, size = 's', o = {}) => ({ kind: 'text', at: P([at])[0], text: t, size, ...o });
const dot = (at, role, t = '') => ({ kind: 'dot', at: P([at])[0], ...(t ? { text: t } : {}), ...(role ? { role } : {}) });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: P([a, b]), offset, ...(t != null ? { text: t } : {}) });
const arrow = (pts, role, o = {}) => ({ kind: 'arrow', points: P(pts), ...(role ? { role } : {}), ...o });
const fmt = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(r1(v)));
const B = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
const range = (st) => (st.common ? `${fmt(st.common[0])}~${fmt(st.common[1])}` : '—');
const obs = (st) => (st.observed ? `${fmt(st.observed[0])}~${fmt(st.observed[1])}` : '—');

// ---------------- F1 같은 축척의 대지와 건축면적 ----------------
function figFootprints() {
  const order = [...BUILDINGS].sort((a, b) => a.site - b.site);
  const CW = 23, CH = 24, perRow = 5;
  const rows = Math.ceil(order.length / perRow);
  const S = [];
  order.forEach((b, i) => {
    const cx = (i % perRow) * CW + CW / 2, top = (rows - Math.floor(i / perRow)) * CH;
    const baseY = top - CH + 3.2;
    let lw, ld, bw, bd;
    if (b.lotW) { lw = b.lotW; ld = b.lotD; bw = b.lotW - 1; bd = b.bldg / bw; }
    else if (b.bodyW) { bw = b.bodyW; bd = b.bodyD; lw = Math.sqrt(b.site * (bw / bd)); ld = b.site / lw; }
    else { lw = ld = Math.sqrt(b.site); bw = bd = Math.sqrt(b.bldg); }
    const x0 = cx - lw / 2;
    S.push(rect(x0, baseY, lw, ld, 'ghost'));
    S.push(rect(cx - bw / 2, baseY + (ld - bd) / 2, bw, bd, b.lotW || b.bodyW ? 'zone' : 'mass'));
    S.push(text([cx, baseY - 1.6], `${b.id} ${fmt(b.site)}`, 's'));
  });
  const W = perRow * CW;
  // #153 의 대지와 한 칸 폭 몸통
  const S2 = [];
  S2.push(rect(2, 3.2, 36, 30, 'ghost'));
  S2.push(rect(8, 9, 21, 18, 'mass'));
  S2.push(rect(29, 15, 3, 9, 'accent'));
  S2.push(text([20, 31], '#153 대지 1,080', 's'));
  S2.push(dim([29, 24], [32, 24], 1.2, '3'));
  return {
    id: 'F1', view: 'plan', wide: true,
    caption: `같은 축척으로 놓은 열세 채의 대지(옅은 선)와 건축면적(채움), 그리고 #153 의 대지. (a) 대지가 작은 차례로 B 번호와 대지면적(m²)을 적었다. 회색은 꼴을 모르는 건물이라 같은 넓이의 정사각형으로 그렸고, 파란 둘은 본문에 폭이 적힌 건물이다: B5 소슴당인은 대지 폭 5.6 × 깊이 17 m, B6 여인숙은 몸통 5.5 × 12 m [C5, C6]. 대지는 73.7~442.2 m² 이다 [C1~C13]. (b) #153 은 36 × 30 m(1,080 m²) 대지에 21 × 18 m 몸통(5층이면 1,890 m²)을 놓고 한 칸 3 m 폭의 몸통(파란 선)까지 만들었다 [C30]. 같은 축척이다. 실제 평면을 옮긴 것이 아니라 넓이와 적힌 폭에서 다시 그렸다`,
    panels: [
      { title: '근생 열세 채', width: W, height: rows * CH, shapes: S },
      { title: '#153 의 대지', width: 40, height: 34, shapes: S2 },
    ],
  };
}

// ---------------- F2 구간 띠 ----------------
function figRanges() {
  const rows = [
    ['site_m2', '대지면적 m²', [check153().find((c) => c.key === 'site_m2').v]],
    ['gfa_m2', '연면적 m²', [ODD153.gfa[0], ODD153.gfa[2]]],
    ['far_pct', '용적률 %', check153().filter((c) => c.key === 'far_pct').map((c) => c.v)],
    ['bcr_pct', '건폐율 %', []],
    ['floors_above', '지상 층수', [ODD153.maxFloors]],
    ['storey_m', '층 높이 m', [ODD153.storey]],
    ['floor_plate_m2', '한 층 넓이 m²', []],
    ['body_short_m', '몸통 짧은 변 m', [ODD153.cell]],
  ];
  const X0 = 6.2, X1 = 20.5, rowH = 2.0;
  const S = [];
  const H = rows.length * rowH + 1.2;
  rows.forEach(([key, label, odd], i) => {
    const st = STATS[key];
    const y = H - (i + 1) * rowH;
    const hi = Math.max(st.observed[1], ...odd) * 1.06, lo = 0;
    const X = (v) => X0 + ((v - lo) / (hi - lo)) * (X1 - X0);
    S.push(text([X0 - 0.3, y], label, 's', { anchor: 'end' }));
    S.push(line([[X0, y], [X1, y]], 'grid'));
    S.push(rect(X(st.observed[0]), y - 0.16, Math.max(0.05, X(st.observed[1]) - X(st.observed[0])), 0.32, 'mass'));
    if (st.common) S.push(rect(X(st.common[0]), y - 0.3, Math.max(0.08, X(st.common[1]) - X(st.common[0])), 0.6, 'zone'));
    S.push(text([X(st.observed[0]), y - 0.62], fmt(st.observed[0]), 's'));
    S.push(text([X(st.observed[1]), y - 0.62], fmt(st.observed[1]), 's'));
    for (const v of odd) {
      S.push(line([[X(v), y - 0.42], [X(v), y + 0.42]], 'accent'));
      S.push(text([X(v), y + 0.62], `#153 ${fmt(v)}`, 's', { role: 'accent' }));
    }
    S.push(text([X1 + 0.2, y], `n ${st.n}`, 's', { anchor: 'start' }));
  });
  return {
    id: 'F2', view: 'diagram', wide: true, width: 22.2, height: H,
    caption: `항목마다 열세 채의 관측 구간(회색 띠, 양 끝에 최소·최대)과 흔한 구간(파란 띠, 가운데 절반), 오른쪽은 근거가 된 채 수 n. 줄마다 0 에서 시작하는 제 눈금이다. 파란 세로선은 #153 의 값이다: 몸통 폭 3 m, 대지 1,080 m², 12층, 연면적 5,751 m², 용적률 19%·532% 는 관측 밖(드문 쪽)에 떨어지고, 층 높이 3.6 m 와 연면적 207 m² 는 안쪽이다. 연면적 207 m² 가 이상했던 것은 넓이 자체가 아니라 1,080 m² 대지에 놓였기 때문이다(용적률 19%) [C1~C13, C27, C30]. 층 높이·한 층 넓이·몸통 짧은 변은 셈과 가정이 든 추정 값이다(표 2)`,
    shapes: S,
  };
}

// ---------------- F3 정북 일조 사선 단면 ----------------
function figSun() {
  const D = 17, st = 4, Hmax = 21;
  const env = [[1.5, 0], [1.5, 10], [5, 10], [Hmax / 2, Hmax]];
  const north = (S) => {
    S.push(line([[-0.6, 0], [D + 1, 0]], 'note'));
    S.push(line([[0, 0], [0, Hmax + 0.5]], 'axis'));
    S.push(text([0.2, Hmax + 1.1], '정북 경계', 's', { anchor: 'start' }));
    S.push(text([D, Hmax + 1.1], '도로 쪽', 's', { anchor: 'end' }));
  };
  const a = []; north(a);
  a.push(rect(1.5, 0, D - 1.5, 5 * st, 'ghost'));
  a.push(line(env, 'accent'));
  a.push(dim([0, 10], [1.5, 10], 0.8, '1.5'));
  a.push(dim([0, 10.01], [5, 10.01], -1.1, '5'));
  a.push(dim([D + 0.6, 0], [D + 0.6, 10], 0.01, '10'));
  a.push(text([8.4, 17], 'h ≤ 2d', 's', { role: 'accent' }));
  const b = []; north(b);
  b.push(poly([[1.5, 0], [D, 0], [D, 16.5], [8.25, 16.5], [5, 10], [1.5, 10]], 'mass'));
  b.push(line(env, 'accent'));
  b.push(rect(1.5, 10, 3.5, 0.01, 'note'));
  b.push(text([3.3, 11.2], '평평한 면', 's'));
  const c = []; north(c);
  const tops = [1, 2, 3, 4, 5].map((k) => k * st);
  let prev = null;
  tops.forEach((H, k) => {
    const d = sunSetback(H);
    c.push(rect(d, H - st, D - d, st, k >= 2 ? 'zone' : 'mass'));
    if (k >= 2) c.push(dim([0, H - 0.6], [d, H - 0.6], 0.01, String(d)));
    prev = d;
  });
  c.push(line(env, 'accent'));
  return {
    id: 'F3', view: 'section', wide: true,
    caption: `정북 일조 사선이 몸통을 어떻게 깎나(남북 단면, 대지 깊이 17 m, 층 높이 4 m). (a) 법규 선: 정북 경계에서 높이 10 m 까지는 1.5 m, 그 위는 각 부분 높이의 절반만큼 떨어진다 [C24]. 그래서 10 m 에서 경계로부터 1.5 → 5 m 로 한 번 뛰고, 그 위는 높이 2 : 거리 1 의 비탈이다. 옅은 상자는 깎기 전 5층 몸통. (b) 사선 자르기: 비탈을 그대로 받은 몸통(B4·B5 의 방식) [C14, C15]. 10 m 에서 뛴 자리에 평평한 면이 남는다. (c) 층마다 물러나기: 층 윗면 높이 12·16·20 m 에서 6·8·10 m 씩 뗀다(파란 층) [C16]. 비탈과 계단은 같은 규칙을 두 가지로 푼 것이다. 수치는 2차 자료의 규칙으로 셈한 예다`,
    panels: [
      { title: '법규 선', width: D + 2.4, height: Hmax + 2, shapes: a },
      { title: '사선 자르기', width: D + 2.4, height: Hmax + 2, shapes: b },
      { title: '층마다 물러나기', width: D + 2.4, height: Hmax + 2, shapes: c },
    ],
  };
}

// ---------------- F4 1층 들어올리기와 주차 ----------------
function figParking() {
  // B2 에이온과 같은 대지 넓이 166 m² 를 10 × 16.6 m 로 어림, 주차 3대
  const LW = 10, LD = 16.6, n = 3, sw = 2.5, sd = 5.0;
  const a = [];
  const Y0 = 2.2; // 도로 글자와 치수 자리
  a.push(rect(0, Y0, LW, LD, 'ghost'));
  a.push(line([[-0.8, Y0], [LW + 0.8, Y0]], 'note'));
  a.push(text([LW - 1.0, 1.2], '도로', 's'));
  a.push(rect(0.6, Y0 + 0.6, LW - 1.2, LD - 2.4, 'beyond'));
  for (let i = 0; i < n; i++) a.push(rect(0.6 + i * sw, Y0 + 0.6, sw, sd, 'zone'));
  a.push(text([0.6 + (n * sw) / 2, Y0 + 0.6 + sd / 2], `주차 ${n}`, 's'));
  a.push(rect(0.6, Y0 + LD - 1.8 - 5.2, 2.6, 5.2, 'mass', { label: '코어' }));
  a.push(text([6.4, Y0 + 9.5], '상점', 's'));
  a.push(dim([0.6, Y0 + 0.6], [0.6 + n * sw, Y0 + 0.6], -1.3, String(n * sw)));
  a.push(dim([LW - 0.6 + 0.01, Y0 + 0.6], [LW - 0.6, Y0 + 0.6 + sd], -0.01, '5'));
  // 단면: 도로가 오른쪽. 단면 x = LD - 평면 y
  const b = [];
  const st = 4;
  const SX = (py) => LD - py;
  b.push(line([[-0.4, Y0], [LD + 1.2, Y0]], 'note'));
  b.push(rect(SX(LD - 1.8), Y0, 5.2, st * 5, 'mass', { label: '코어', labelAt: [SX(LD - 1.8) + 2.6, Y0 + 10] }));
  b.push(rect(SX(LD - 1.8) + 5.2, Y0 + st, LD - 2.4 - 5.2, st * 4, 'mass'));
  b.push(rect(SX(LD - 1.8) + 5.2, Y0, SX(0.6 + sd) - SX(LD - 1.8) - 5.2, st, 'space'));
  b.push(rect(SX(0.6 + sd), Y0, sd, st - 0.01, 'zone'));
  for (const x of [SX(0.6 + sd), SX(0.6) - 0.4]) b.push(rect(x, Y0, 0.4, st, 'cut'));
  b.push(text([SX(0.6 + sd / 2), Y0 + st / 2], '주차', 's'));
  b.push(text([(SX(LD - 1.8) + 5.2 + SX(0.6 + sd)) / 2, Y0 + st / 2], '상점', 's'));
  b.push(text([LD + 0.4, 0.8], '도로', 's'));
  b.push(dim([LD + 0.8, Y0], [LD + 0.8, Y0 + st], -0.01, '4'));
  return {
    id: 'F4', view: 'plan', wide: true,
    caption: `1층 들어올리기의 크기는 주차 대수에서 셈한다. 예는 B2 에이온과 같은 대지 166 m², 연면적 423 m², 주차 3대다 [C2]. 대지 꼴 10 × 16.6 m 는 어림이다. (a) 1층 평면: 도로에 닿은 변에 2.5 × 5.0 m 세 면(파란 칸, 폭 7.5 m)을 들어 올린 몸통 밑에 두면, 1층에 남는 것은 코어와 상점이다. 주차가 1층을 먹는다는 B1 의 서술과 같은 그림이다 [C19, C26]. (b) 단면(남북): 위 4개 층이 1층 주차 위에 뜬다. 대수는 연면적 ÷ 134 를 반올림한 값이 표본 일곱 채와 모두 맞았다(F5) [C25, C27]. 주차 1면 크기는 작성자 기억(추정) [C28]`,
    panels: [
      { title: '1층 평면', width: LW + 1.6, height: LD + 2.4 + 2.2, shapes: a },
      { title: '단면', width: LD + 2.2, height: st * 5 + 3.2, shapes: b },
    ],
  };
}

// ---------------- F5 주차 대수와 연면적 ----------------
function figParkingFit() {
  const f134 = parkingFit(134), f200 = parkingFit(200);
  const GX = (g) => 2 + g / 50, GY = (n) => 1.2 + n * 2.2, maxG = 600;
  const S = [];
  S.push(line([[GX(0), GY(0)], [GX(maxG), GY(0)]], 'note'));
  S.push(line([[GX(0), GY(0)], [GX(0), GY(4.6)]], 'note'));
  for (let n = 1; n <= 4; n++) { S.push(line([[GX(0), GY(n)], [GX(maxG), GY(n)]], 'grid')); S.push(text([GX(0) - 0.4, GY(n)], `${n}대`, 's', { anchor: 'end' })); }
  for (const g of [100, 200, 300, 400, 500, 600]) S.push(text([GX(g), GY(0) - 0.6], String(g), 's'));
  const step = (k, role) => {
    const pts = [];
    for (let n = 1; n <= 4; n++) {
      const a = n === 1 ? 0 : (n - 0.5) * k, b = Math.min(maxG, (n + 0.5) * k);
      if (a >= maxG) break;
      pts.push([GX(a), GY(n)], [GX(b), GY(n)]);
    }
    return line(pts, role);
  };
  S.push(step(200, 'ghost'));
  S.push(step(134, 'accent'));
  for (const r of f134.rows) S.push(dot([GX(r.gfa), GY(r.actual)], null, r.b));
  S.push(text([GX(560), GY(4.35)], '÷134', 's', { role: 'accent' }));
  S.push(text([GX(560), GY(3.35)], '÷200', 's'));
  S.push(text([GX(300), GY(0) - 1.3], '연면적 m²', 's'));
  return {
    id: 'F5', view: 'diagram', width: 15, height: GY(4.6) + 0.4,
    caption: `주차 대수(세로)와 연면적(가로). 점은 대수가 적힌 일곱 채. 파란 계단선은 연면적 ÷ 134 를 반올림한 대수(서울 조례 값으로 기억한 수, 추정), 옅은 계단선은 ÷ 200(전국 기준, 2차 자료)이다. ÷ 134 는 ${f134.match}/${f134.n} 채와 맞고 ÷ 200 은 ${f200.match}/${f200.n} 채와 맞는다 [C25, C27]. 시설면적이 아니라 연면적으로 셈했고, 근생+주택 두 채(B4, B11)는 주택 기준이 섞였다`,
    shapes: S,
  };
}

// ---------------- F6 조작 × 까닭 ----------------
function figOps() {
  const ops = ['사선 자르기', '물러나기', '들어올리기', '1층 열기', '덧붙이기', '내밀기', '나누기'];
  const reasons = ['일조 사선', '주차', '가로·진입', '조망·외부 공간', '채광·일사', '이웃·시선'];
  const S = [];
  const H = 15, rowO = H / ops.length, rowR = H / reasons.length;
  const yO = (i) => H - rowO * (i + 0.5), yR = (i) => H - rowR * (i + 0.5);
  ops.forEach((o, i) => S.push(rect(0.2, yO(i) - 0.7, 5.6, 1.4, 'mass', { label: o })));
  reasons.forEach((r, i) => S.push(rect(13.4, yR(i) - 0.7, 6.4, 1.4, 'zone', { label: r })));
  const pairs = {};
  for (const m of MOVES) {
    const o = ops.findIndex((x) => m.op.startsWith(x));
    const r = reasons.indexOf(m.reason);
    if (o < 0 || r < 0) continue;
    const k = `${o}-${r}`;
    pairs[k] = pairs[k] || { o, r, b: 0, ref: 0 };
    m.b.startsWith('R') ? pairs[k].ref++ : pairs[k].b++;
  }
  for (const p of Object.values(pairs)) {
    const a = [5.8, yO(p.o)], z = [13.4, yR(p.r)];
    S.push(arrow([a, z], p.b >= 2 ? 'accent' : 'note', { text: p.ref ? `${p.b}+${p.ref}` : String(p.b), textAt: (() => { const t = z[1] < a[1] - 0.5 ? 0.62 : 0.3; return [r2(a[0] + (z[0] - a[0]) * t), r2(a[1] + (z[1] - a[1]) * t + 0.4)]; })() }));
  }
  return {
    id: 'F6', view: 'diagram', width: 20, height: H,
    caption: `조작(왼쪽)과 까닭(오른쪽). 선 위의 수는 근생 사례 수, "+1" 은 참고 사례(공동주택 1, 도면 못 읽은 근생 1) 수다. 굵은 선은 근생 두 채 이상이다. 일조 사선 → 사선 자르기, 가로·진입 → 1층 열기, 조망·외부 공간 → 덧붙이기가 두세 채씩 겹쳤고, 나머지는 한 채씩이다 [C14~C23]. 면을 여닫는 조작(B2 공원 쪽 창)은 매스 조작이 아니라 뺐다`,
    shapes: S,
  };
}

const figures = [figFootprints(), figRanges(), figSun(), figParking(), figParkingFit(), figOps()];

// ---------------- 출처 ----------------
const sources = [
  { id: 'S1', title: 'VMSPACE: 가로수길 이면도로의 표정: 신사동 근린생활시설(황어쏘시에이츠)', url: 'https://vmspace.com/project/project_view.html?base_seq=MzMyNw%3D%3D', kind: '도면' },
  { id: 'S2', title: 'VMSPACE: 경의선 숲길 공원과 교감하는: 에이온 빌딩(LKSA건축사사무소)', url: 'https://vmspace.com/project/project_view.html?base_seq=MzE0NQ%3D%3D', kind: '도면' },
  { id: 'S3', title: 'VMSPACE: 익숙한 것을 낯설게: 압구정 근린생활시설(김효영건축사사무소)', url: 'https://vmspace.com/project/project_view.html?base_seq=MjA5Mw%3D%3D', kind: '도면' },
  { id: 'S4', title: 'VMSPACE: 유용한 혁명가를 꿈꾸는: 면목동 클로버(푸하하하프렌즈)', url: 'https://vmspace.com/project/project_view.html?base_seq=MjU4Mg%3D%3D', kind: '도면' },
  { id: 'S5', title: 'VMSPACE: 선의 끝까지: 소슴당인(에스엠엘 건축사사무소·에이티쿠움파트너스)', url: 'https://vmspace.com/project/project_view.html?base_seq=MjE5OA%3D%3D', kind: '도면' },
  { id: 'S6', title: 'VMSPACE: 여인숙(문도호제)', url: 'https://vmspace.com/project/project_view.html?base_seq=MzA2NQ%3D%3D', kind: '도면' },
  { id: 'S7', title: '아키움 포트폴리오: Frame', url: 'https://www.archium.co.kr/portfolio-1/frame', kind: '도면' },
  { id: 'S8', title: '아키움 포트폴리오: Persona', url: 'https://www.archium.co.kr/portfolio-1/persona', kind: '도면' },
  { id: 'S9', title: '시월 포트폴리오: 더 엠', url: 'https://www.siwolarchi.com/portfolio/geumgok/', kind: '도면' },
  { id: 'S10', title: 'Atelier JHGK: .Wave(소수 건축사사무소)', url: 'https://jhgk.kr/dot-wave', kind: '도면' },
  { id: 'S11', title: 'VMSPACE: 이유엠 155.3(더프로젝트)', url: 'https://vmspace.com/project/project_view.html?base_seq=Nzk4', kind: '도면' },
  { id: 'S12', title: 'VMSPACE: 진심이 건축이 될 때: 드림넥스트(김승회+경영위치건축사사무소)', url: 'https://vmspace.com/project/project_view.html?base_seq=MjIyMw%3D%3D', kind: '도면' },
  { id: 'S13', title: '사무소 누리집(anc): Naegok-dong Neighborhood Living Facility', url: 'https://anc.masilwide.com/1050', kind: '도면' },
  { id: 'S14', title: 'VMSPACE: 도시와 대응하며 적층하는: 코이노니아(ADO디자인건축사사무소). 공동주택, 참고 사례', url: 'https://vmspace.com/project/project_view.html?base_seq=MzU5Mw%3D%3D', kind: '도면' },
  { id: 'S15', title: 'ArchDaily: Seocho Staircase Neighborhood Living Facilities / mlnp architects', url: 'https://www.archdaily.com/1020290/seocho-staircase-neighborhood-living-facilities-mlnp-architects', kind: '도면' },
  { id: 'S16', title: '네플라 법령 위키: 건축법 시행령 제86조(일조 등의 확보를 위한 건축물의 높이 제한), 시행 2024. 5. 17. 표기', url: 'https://www.nepla.ai/wiki/국토와-건설-부동산/건설-건축-주거환경/-유권해석-건축법-시행령-제86조-일조-등의-확보를-위한-건축물의-높이-제한-1509xv20nol4', kind: '해설' },
  { id: 'S17', title: '한경 땅집고 밸류업: 꼬마빌딩 건축을 위한 필수지식(정북일조 사선)', url: 'https://landvalueup.hankyung.com/?p=8296', kind: '해설' },
  { id: 'S18', title: '찾기쉬운 생활법령정보: 부설주차장 설치(주차장법 시행령 별표 1 정리)', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/895/2-2-1-12/parsed/content.view.html', kind: '해설' },
  { id: 'S19', title: '네플라 법령 위키: 건축법 제64조(승강기), 시행 2024. 5. 17. 표기', url: 'https://www.nepla.ai/wiki/국토와-건설-부동산/건설-건축-주거환경/-유권해석-건축법-제64조-승강기-g6w932do8ojp', kind: '해설' },
  { id: 'S20', title: '저장소: #153 매스 여러 안 v0 (research/reports/2026-12-28-twisted-mass-variants/axes.mjs, data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-28-twisted-mass-variants', kind: '도면' },
  { id: 'S21', title: '저장소: ADR-0075 매스는 윤곽선과 까닭으로(D-250, D-251), meetings/2026-12-28-evening.md', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0075-mass-from-outlines-with-intent.md', kind: '도면' },
  { id: 'S22', title: '이 보고서의 셈: buildings.mjs(값과 등급), ranges.mjs(구간 셈), ranges.json(생성기용), ranges.test.mjs', kind: '도면' },
  { id: 'S23', title: '작성자 기억과 어림(출처 미확인 값)', kind: '해설' },
  { id: 'S24', title: 'ArchDaily: UjooHyun Neighbourhood Living Facility / Chun Architects (표에 넣지 않은 후보)', url: 'https://www.archdaily.com/1024688', kind: '도면' },
];

// ---------------- 주장 ----------------
const V = 'research #158 (페이지 열람, 2026-12-29)';
const bClaim = (b, i) => {
  const parts = [`대지 ${b.site}`, `건축면적 ${b.bldg}`, `연면적 ${b.gfa} m²`, b.floorsGrade ? `규모 표기 "지상 1층, 지하 4층"` : `지상 ${b.above}층${b.below ? `·지하 ${b.below}층` : ''}`];
  if (b.height != null) parts.push(`높이 ${b.height} m`);
  if (b.bcr != null) parts.push(`건폐율 ${b.bcr}%`);
  if (b.far != null) parts.push(`용적률 ${b.far}%`);
  if (b.parking != null) parts.push(`주차 ${b.parking}대`);
  if (b.lotW) parts.push(`대지 폭 ${b.lotW} m·깊이 ${b.lotD} m`);
  if (b.bodyW) parts.push(`몸통 ${b.bodyW} × ${b.bodyD} m 비례`);
  if (b.storey) parts.push(`각 층 층고 ${b.storey} m`);
  return { id: `C${i + 1}`, claim: `${b.id} ${b.name}(${b.arch}, ${b.place}, 용도 ${b.use})의 정보: ${parts.join(', ')}.`, source: b.src, locator: b.loc, quote: '', grade: '원문확인', verifier: V };
};
const claims = BUILDINGS.map(bClaim);
const mv = (b, op) => MOVES.find((m) => m.b === b && m.op.startsWith(op));
const C = (id, claim, source, locator, grade, quote = '') => claims.push({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : V });
C('C14', `B4 면목동 클로버는 정북 일조 사선으로 몸통을 자르고, 1층을 파내 필로티 주차장을 만들었다고 적었다.`, 'S4', '본문', '원문확인', mv('B4', '사선').quote);
C('C15', `B5 소슴당인은 정북 일조 사선을 형태를 만드는 틀로 받아, 경사면이 수직 벽으로 끊김 없이 이어지는 높은 몸통을 만들었다고 적었다.`, 'S5', '본문', '원문확인');
C('C16', `참고 사례 코이노니아(공동주택, 지상 7층)는 7층의 작은 덩어리를 정북 일조 사선 때문에 물렸고, 필로티는 법정 주차를 채우려고 썼다고 적었다.`, 'S14', '본문', '원문확인', mv('R1', '물러나기').quote);
C('C17', `서초 계단 근생(mlnp)은 주거지역의 정북 일조 규정과 4 m·6 m 두 도로를 고려했고 큰길에서 한 걸음 물러섰다고 적었다. 깎은 꼴은 본문에 없고 도면 이미지는 읽지 못했다.`, 'S15', '본문', '원문확인', mv('R2', '물러나기') ? 'just a step back from the main road' : '');
C('C18', `B5 소슴당인은 폭 3 m 골목인 앞 도로에서 물러나 거리에 틈을 주고 계단을 공공 공간으로 늘였으며, 입면을 늘인 처마로 도로 쪽 큰 유리면의 여름 일사를 가렸다고 적었다.`, 'S5', '본문', '원문확인');
C('C19', `B1 신사동 근생은 주차와 위층 진입이 1층을 먹기 쉬워 1층 상점을 되도록 넓게 남겼고, 3·4층에 조망(학교 운동장)을 위한 넓은 테라스를 두었다고 적었다.`, 'S1', '본문', '원문확인');
C('C20', `B2 에이온 빌딩은 1층을 큰 열린 공간으로 두고 층마다 바깥 공간을 두었으며, 앞 도로가 20 m 라 이웃 대지의 일조 제약이 없어 공간 구성이 자유로웠다고 적었다.`, 'S2', '본문', '원문확인');
C('C21', `B12 드림넥스트는 3층 트러스에 2층을 매달아 1층 구조를 줄이고 도시로 크게 열었으며, 4층 회의실에 옥상정원과 테라스를 붙였다고 적었다.`, 'S12', '본문', '원문확인');
C('C22', `B11 이유엠 155.3 은 각 층 층고를 4 m 로 높여 수직성을 강조하고, 지상층에 필로티를 두어 정방형 매스를 띄웠다고 적었다.`, 'S11', '본문', '원문확인', mv('B11', '들어올리기').quote);
C('C23', `B4 면목동 클로버는 몸통을 화장실·계단·주방과 식당·침실 네 덩어리로 쪼개 주변 땅에 맞춰 놓았고, 화장실은 이웃과 덜 부딪치는 깊은 곳에, 계단은 이웃과 마주 보지 않게 두었다고 적었다.`, 'S4', '본문', '원문확인');
C('C24', `건축법 시행령 제86조 제1항은 전용·일반주거지역에서 정북 방향 인접 대지경계선으로부터 높이 10 m 이하 부분은 1.5 m 이상, 10 m 넘는 부분은 그 부분 높이의 1/2 이상 띄우게 한다(조례로 정하는 범위). 한 해설은 같은 규정을 9 m 기준으로 적어, 기준 높이가 바뀌었다고 본다.`, 'S16', '제86조 제1항 제1호·제2호(위키 본문). 9 m 기준은 S17 본문', '2차자료');
C('C25', `주차장법 시행령 별표 1 은 제1종·제2종 근린생활시설에 시설면적 200 m² 당 1대를 둔다.`, 'S18', '부설주차장 설치기준 표', '2차자료');
C('C26', `건축법 제64조 제1항은 6층 이상이면서 연면적 2,000 m² 이상인 건축물에 승강기를 두게 한다. 열세 채는 모두 지상 5층 이하·연면적 1,385 m² 이하라 이 의무 밖이다.`, 'S19', '제64조 제1항(위키 본문)', '2차자료');
const f134 = parkingFit(134), f200 = parkingFit(200);
C('C27', `주차 대수가 적힌 일곱 채에서 연면적 ÷ 134 를 반올림한 대수는 ${f134.match}/${f134.n} 채와 같고, ÷ 200 은 ${f200.match}/${f200.n} 채(B4, B5)와만 같다. 주차 1대당 연면적은 ${obs(STATS.gfa_per_parking_m2)} m²(가운데 ${STATS.gfa_per_parking_m2.median})다. 시설면적 대신 연면적으로 셈한 어림이다.`, 'S22', 'ranges.mjs parkingFit', '추정');
C('C28', `서울시 주차장 조례의 근생 기준 134 m² 당 1대, 주차 1면 크기 2.5 × 5.0 m(일반형), 직통계단·승강기 코어 넓이(계단만 12~16 m², 승강기까지 18~24 m²)는 작성자 기억과 어림이다.`, 'S23', '', '추정');
C('C29', `열세 채의 구간: 대지 ${obs(STATS.site_m2)} m², 연면적 ${obs(STATS.gfa_m2)} m², 지상 ${obs(STATS.floors_above)}층, 건폐율 ${obs(STATS.bcr_pct)}%, 용적률 ${obs(STATS.far_pct)}%(n ${STATS.far_pct.n}), 높이 ${obs(STATS.height_m)} m(n ${STATS.height_m.n}). 흔한 구간(가운데 절반)은 표 2 에 있다. 원문 값에서 셈했고, 건폐율 다섯 채와 용적률 두 채는 셈한 값이 섞였다.`, 'S22', 'ranges.json items', '추정');
C('C30', `#153 은 3 m 칸, 층 높이 3.6 m, 36 × 30 m 대지, 12층까지를 썼고, 치수만 무리의 연면적이 207~5,751 m² 였다.`, 'S20', 'axes.mjs CELL·FLOOR·SITE, data.json C25', '원문확인');
C('C31', `D-251 은 처음부터 그럴듯한 범위에서 뽑고, 범위는 실제 건물에서 가져오며, 목표 연면적을 먼저 정하고, 액션마다 까닭을 적고, 드문 것은 막지 않고 드물게 뽑는다고 정했다.`, 'S21', 'ADR-0075 결정 2', '원문확인');
C('C32', `열세 채 가운데 본문에 매스 조작과 까닭을 적은 것은 일곱 채(B1~B5, B11, B12. B3 은 스킵 플로어)이고, 중정·돌리기·계단꼴을 적은 건물은 없다. 나머지 여섯 채(B6~B10, B13)는 조작을 적지 않았거나(B6 은 비례만) 도면 이미지만 있어 읽지 못했다.`, 'S22', 'buildings.mjs MOVES', '추정');
C('C33', `B3 압구정 근생은 내부가 넓지 않아 가운데 기둥 하나를 두고 공간을 반씩 엇갈린 스킵 플로어로 만들었다고 적었다.`, 'S3', '본문', '원문확인');

// ---------------- 표 ----------------
const bRows = BUILDINGS.map((b) => [
  `${b.id} ${b.name}${b.mixed ? ' *' : ''}`, b.place.replace(/^서울 /, ''), fmt(b.site), fmt(b.bldg), fmt(b.gfa),
  `${b.above}${b.floorsGrade ? '?' : ''}/${b.below}`, b.height ?? '—', b.bcr ?? `(${r1((100 * b.bldg) / b.site)})`, b.far ?? '—', b.parking ?? '—', `원문확인 [C${BUILDINGS.indexOf(b) + 1}]`,
]);
const T1 = { caption: '표 1. 근린생활시설 열세 채의 치수. 넓이 m², 높이 m, 층은 지상/지하. 괄호 건폐율은 건축면적 ÷ 대지로 셈한 값, "?" 는 표기를 고쳐 읽은 값(추정, B1), * 는 주택이 섞인 근생. 값은 모두 출처 페이지의 프로젝트 정보에서 읽었다. 도면은 이미지라 읽지 못했다', head: ['건물', '자리', '대지', '건축', '연면적', '층', '높이', '건폐율%', '용적률%', '주차', '등급'], rows: bRows };
const st2 = ['site_m2', 'building_area_m2', 'gfa_m2', 'floors_above', 'floors_below', 'bcr_pct', 'far_pct', 'height_m', 'storey_m', 'floor_plate_m2', 'body_short_m', 'gfa_per_parking_m2'];
const gradeStr = (g) => Object.entries(g).map(([k, v]) => `${k} ${v}`).join(' · ');
const T2 = {
  caption: '표 2. 치수 구간. 흔한 구간은 가운데 절반(25~75 백분위), 관측은 최소~최대, 그 밖이 드문 쪽이다. 드문 쪽은 막지 않는다. n 은 근거가 된 채 수, 등급은 값마다의 등급을 센 것이다. 층 높이는 높이 ÷ 지상 층수(난간·지붕이 들어 커지는 쪽), 한 층 넓이는 연면적 ÷ 전체 층수, 몸통 짧은 변은 적힌 폭(B6), 대지 폭(B5), 그 밖은 √건축면적(정사각형일 때의 변, 짧은 변의 위 끝)이다 [C1~C13, C29]',
  head: ['항목', '흔한 구간', '관측', '가운데', 'n', '값의 등급'],
  rows: [
    ...st2.map((k) => { const s = STATS[k]; return [`${s.label} (${s.unit})`, range(s), obs(s), fmt(s.median), String(s.n), gradeStr(s.grades)]; }),
    [`${CORE.label} (m²)`, '—', '—', '—', '0', '추정(어림: 계단만 12~16, 승강기까지 18~24) [C28]'],
  ],
};
const T3 = {
  caption: '표 3. 조작 × 까닭. 사례의 R1 은 공동주택(코이노니아), R2 는 깎은 꼴을 못 읽은 근생(서초 계단)이다. 크기의 등급: 일조 사선과 주차 대수는 2차 자료의 규칙, 나머지 거리는 출처에 없어 추정이다 [C14~C28]',
  head: ['조작', '까닭', '거는 자리', '크기', '무엇에 딸리나', '사례'],
  rows: R.operations.map((o) => [o.op, o.reason, o.where, o.size.rule || `${o.size.range.join('~')} ${o.size.unit}`, o.depends.join(', '), o.cases.join(', ') || '—']),
};
const T4 = {
  caption: '표 4. #153 의 값이 이 표본의 어디에 떨어지나. "흔함" 은 흔한 구간 안, "관측 안" 은 흔한 구간 밖이지만 관측된 범위, "드묾" 은 관측 밖이다 [C29, C30]',
  head: ['#153 의 값', '항목', '떨어진 곳'],
  rows: check153().map((c) => [c.what, STATS[c.key].label, c.band]),
};

// ---------------- 본문 ----------------
const s = STATS;
const sections = [
  {
    title: '1. 열세 채를 모았다: 대지 74~442 m², 지상 1~5층',
    body: [
      `건축 잡지(VMSPACE)와 사무소 누리집에서 대지·건축면적·연면적이 적힌 근린생활시설 열세 채를 모았다. 아홉 채는 근생만이고, 네 채는 다가구·단독주택이 섞였다(표 1의 *). 서울이 열하나, 경기와 강원이 하나씩이다 [C1~C13].`,
      `모은 값은 모두 페이지의 프로젝트 정보 표에서 읽었다. 도면은 이미지라 읽지 못했으므로, 몸통의 꼴·코어·층마다의 높이는 표에 없다. 그래서 표에 있는 넓이와 층수는 **원문확인**, 그것으로 셈한 층 높이·한 층 넓이·몸통 폭은 가정이 들어간 **추정**으로 나눴다 [C29].`,
      { table: T1 },
      `열세 채를 같은 축척으로 놓으면 #153 의 대지가 얼마나 컸는지 보인다. 가장 큰 B10 .Wave 의 대지(442.2 m²)도 #153 대지(1,080 m²)의 절반이 안 된다. 거꾸로 B4 면목동 클로버는 73.7 m² 대지에 건축면적 39.69 m² 로 4층을 올렸다 [F1, C4, C10, C30].`,
      { figure: 'F1' },
      `표 1의 B1 은 규모가 "지상 1층, 지하 4층" 으로 적혔다. 본문이 2~4층을 말하고 연면적이 건축면적의 다섯 배에 못 미쳐, 우리는 지상 4층·지하 1층으로 읽었다. 이 값만 추정이다 [C1]. 표에 넣지 않은 후보로 ArchDaily 의 UjooHyun 근생(대지 168 m², 넓이 400 m²)이 있으나, 층수와 건축면적이 없어 뺐다.`,
    ],
  },
  {
    title: '2. 치수 구간: 흔한 것과 드문 것',
    body: [
      `열세 채의 가운데 절반은 대지 ${range(s.site_m2)} m², 연면적 ${range(s.gfa_m2)} m², 지상 ${range(s.floors_above)}층에 있다. 건폐율은 ${obs(s.bcr_pct)}% 로 좁고, 원문에 적힌 여덟 채는 모두 50~60% 사이다. 용적률은 흔한 구간이 ${range(s.far_pct)}% 다 [C29].`,
      `우리 말로 바꾸면, 이 크기의 근생은 **대지가 정하고 용적률이 채우는 건물**이다. 건폐율이 60% 근처에, 용적률이 200% 근처에 몰린 것은 2종 일반주거지역의 한도에 맞춰 채운 결과로 보인다. 다만 지역 한도는 이번에 확인하지 않았으므로 이 읽기는 추정이다.`,
      { table: T2 },
      `**흔한 구간**, 곧 열세 채의 가운데 절반을 파란 띠로, 관측 구간을 회색 띠로 그렸다. 띠 밖이 **드문 쪽**이다. D-251 대로 드문 쪽은 막지 않고 드물게 뽑는다 [F2, C31].`,
      { figure: 'F2' },
      `#153 에서 이상했던 값은 대부분 드문 쪽에 떨어졌다. 몸통 폭 3 m 는 표본에서 가장 좁은 몸통(B6 여인숙 5.5 m)보다 좁고, 1,080 m² 대지와 12층도 관측 밖이다 [C6, C30]. 반면 층 높이 3.6 m 는 흔한 구간 안이고, 연면적 207 m² 도 관측 안이다. 207 m² 가 이상했던 것은 넓이가 아니라 1,080 m² 대지에 놓인 용적률 19% 때문이다(표 4) [C29].`,
      { table: T4 },
      `그래서 생성기에는 연면적을 따로 뽑기보다 대지와 용적률을 먼저 뽑고 연면적을 셈하는 편이 맞다. 이는 D-251 의 "목표 연면적을 먼저" 를 "대지 × 용적률로 목표 연면적을" 로 좁히는 해석이다 [C31]. 결정 요청 #158-가로 남겼다.`,
      `층 높이는 원문이 한 채뿐이다. B11 이유엠 155.3 이 각 층 층고 4 m 를 적었다 [C22]. 나머지 여섯 채는 높이 ÷ 지상 층수로 셈해 ${obs(s.storey_m)} m(흔한 구간 ${range(s.storey_m)} m)를 얻었는데, 난간과 지붕이 들어 실제 층고보다 크게 나온다. 코어 크기는 한 채도 읽지 못했다. 열세 채 모두 승강기 의무(6층 이상이면서 2,000 m² 이상) 밖이라, 계단만 있는 코어와 승강기를 더한 코어가 함께 있을 것으로 보지만 넓이는 어림이다 [C26, C28].`,
    ],
  },
  {
    title: '3. 조작의 까닭: 일조 사선, 주차, 가로',
    body: [
      `본문에 조작과 까닭을 적은 근생은 일곱 채다. 까닭이 두 채 이상에서 겹친 것은 셋이다: 일조 사선 → 사선 자르기, 가로·진입 → 1층 열기, 조망·외부 공간 → 덧붙이기(테라스) [F6, C32].`,
      { figure: 'F6' },
      `**사선 자르기**, 곧 법규 선을 따라 몸통 윗부분을 비스듬히 깎는 조작은 B4 와 B5 가 적었다. B4 는 "정북일조 사선으로 자른다" 고 썼고, B5 는 법규 선을 형태를 만드는 틀로 받았다 [C14, C15]. 공동주택인 참고 사례 R1 은 같은 까닭으로 맨 위층을 물렸다 [C16]. 거꾸로 B2 는 앞 도로가 20 m 라 일조 제약이 없었다고 적었다. 사선은 대지가 어느 쪽에 무엇과 닿느냐에 딸린다 [C20].`,
      `**들어올리기**, 곧 1층을 비워 위층을 띄우는 조작에는 두 까닭이 나왔다. B4 와 R1 은 주차, B11 은 정방형 매스를 띄워 보이려는 것이었다 [C14, C16, C22]. **1층 열기**는 B1·B2·B12 가 적었다. B1 은 주차와 진입이 1층을 먹기 쉽다고 했고, B12 는 3층 트러스에 2층을 매달아 1층 기둥을 줄였다 [C19~C21]. 우리 말로 바꾸면 1층은 주차와 상점이 다투는 자리이고, 들어올리기와 1층 열기는 그 다툼을 푸는 두 방향이다.`,
      `**덧붙이기**는 위층의 테라스·옥상정원(B1, B2, B12)이고 까닭은 조망과 바깥 공간이다 [C19~C21]. **앞 물러나기**는 B5 가 3 m 골목에 틈을 주려고, R2 가 큰길에서 한 걸음 물러서려고 했다 [C17, C18]. **내밀기**(처마, B5)는 일사, **나누기**(B4)는 이웃과의 시선이 까닭이었다 [C18, C23].`,
      { table: T3 },
      `중정, 돌리기, 계단꼴을 적은 근생은 없었다 [C32]. 대지 74~442 m² 에서 중정은 드문 쪽에 둔다. B3 의 스킵 플로어는 범위 밖(12-06 회의)이라 표에서 뺐다 [C33].`,
    ],
  },
  {
    title: '4. 조작의 크기는 무엇에 딸리나',
    body: [
      `일조 사선과 주차는 크기를 뽑을 것이 아니라 셈할 것이다. 둘 다 법규가 크기를 정하기 때문이다. 나머지 조작(앞 물러나기, 테라스, 처마, 나누기)은 출처에 거리가 없어 구간이 모두 추정이다(표 3) [C24, C25, C28].`,
      `정북 일조 사선은 높이 10 m 까지는 경계에서 1.5 m, 그 위는 각 부분 높이의 절반을 떼게 한다 [C24]. 그래서 10 m 에서 1.5 m → 5 m 로 한 번 뛰고, 그 위는 높이 2 : 거리 1 의 비탈이 된다. 층 높이 4 m 면 3층 윗면(12 m)이 처음으로 걸려 6 m, 4층 8 m, 5층 10 m 를 떼야 한다. 깊이 17 m 대지에서 5층은 남는 깊이가 7 m 안팎이다 [F3].`,
      { figure: 'F3' },
      `같은 규칙은 비탈(B4·B5)로도 층마다의 계단(R1)으로도 풀린다 [C14~C16]. 10 m 에서 뛴 자리에는 평평한 면이 남는데, 우리 해석으로는 이것이 테라스(덧붙이기)가 걸리기 쉬운 자리다. 이 연결은 사례로 확인하지 못했다.`,
      `주차 대수는 연면적에 딸리고, 대수가 1층 들어올리기의 넓이를 정한다. 전국 기준은 시설면적 200 m² 당 1대인데 [C25], 표본 일곱 채는 연면적 ÷ 134 를 반올림한 대수와 ${f134.match}/${f134.n} 채가 맞았다 [F5, C27]. 서울 조례 값으로 기억한 134 와 맞지만, 조례 원문을 열지 못해 추정으로 둔다.`,
      { figure: 'F5' },
      `대수가 정해지면 1층에서 빼앗기는 넓이가 나온다. 3대면 도로 쪽으로 폭 7.5 m, 깊이 5 m 다. 대지 166 m² 에 건폐율 60% 면 1층 몸통은 100 m² 안팎인데, 그 3분의 1 이 넘게 주차가 된다 [F4, C2, C28].`,
      { figure: 'F4' },
    ],
  },
  {
    title: '5. 생성기가 읽는 파일: ranges.json',
    body: [
      `생성기(#159)가 바로 읽도록 구간과 조작을 보고서 폴더의 ranges.json 하나에 담았다. buildings.mjs 의 값에서 ranges.mjs 가 셈하므로, 건물을 더하면 구간이 다시 나온다 [C29].`,
      {
        list: [
          'items: 항목마다 n, 등급 수, common(흔한 구간, n < 5 면 null), observed(관측), median, 그리고 건물마다의 값·등급·셈 방식(how).',
          'sampling_suggestion: 흔한 구간 0.6, 관측 안 0.3, 드문 쪽 0.1 의 무게와 뽑는 차례(대지 → 용적률 → 건폐율 → 층수 → 층 높이 → 사선 셈 → 주차 셈 → 조작). 시험값이고 확정이 아니다.',
          'rules: 일조 사선 d(h), 주차 N, 승강기 의무의 식과 등급. 뽑지 않고 셈하는 것들이다.',
          'operations: 조작 × 까닭마다 거는 자리, 크기(rule 또는 range), 딸린 것(depends), 사례, 등급. 생성기는 조작을 고를 때 reason 을 기록에 적는다(D-251) [C31].',
          'absent, check_153: 표본에 없던 조작(중정 등)과 #153 값이 떨어진 곳.',
        ],
      },
      { note: '표본이 열세 채뿐이고 대부분 서울의 작은 필지다. 구간은 "이 표본에서 흔했다" 일 뿐 규칙이 아니다. 생성기는 n 이 작은 항목(층 높이 원문 1, 코어 0)을 드문 쪽까지 넉넉히 뽑는 편이 맞다.' },
    ],
  },
];

const conclusion = [
  `이 크기의 근생은 대지 ${range(s.site_m2)} m², 지상 ${range(s.floors_above)}층, 건폐율 50~60%, 용적률 ${range(s.far_pct)}% 에 몰렸다(n 13). 그래서 생성기는 연면적을 따로 뽑지 말고 대지와 용적률을 먼저 뽑아 셈해야 한다. #153 의 3 m 몸통, 1,080 m² 대지, 12층, 용적률 19%·532% 는 이 기준에서 모두 드문 쪽이다.`,
  `까닭이 두 채 이상 겹친 조작은 일조 사선 → 사선 자르기·물러나기, 가로·진입과 주차 → 1층 열기·들어올리기, 조망 → 위층 테라스였다. 그래서 #159 의 "주된 생각" 후보는 이 셋에서 시작하는 것이 실제와 가깝고, 중정·돌리기는 이 크기에서 드물게 뽑는다.`,
  `일조 사선과 주차는 크기를 뽑지 않고 규칙으로 셈한다. 둘 다 층 높이와 연면적에 딸리므로, 생성기는 층 높이와 연면적을 먼저 정한 뒤 위층 윤곽과 1층 빈 곳을 셈하면 된다. 남은 일은 도면을 읽어 층고·코어·몸통 깊이의 원문 값을 늘리는 것과, 서울 조례의 주차 값을 원문으로 확인하는 것이다.`,
];

const data = {
  id: 'R-2026-12-29-neighborhood-dims-reasons',
  title: '근린생활시설의 치수 구간과 매스 조작의 까닭 v0: 실제 건물 열세 채에서',
  date: '2026-12-29',
  dept: 'research',
  issue: 158,
  summary: [
    `근생 열세 채(원문 표): 대지 흔한 구간 ${range(s.site_m2)} m², 연면적 ${range(s.gfa_m2)} m², 지상 ${range(s.floors_above)}층, 건폐율 50~60%, 용적률 ${range(s.far_pct)}%. 층 높이·코어는 원문이 1·0 채라 추정이다.`,
    `#153 의 3 m 몸통, 1,080 m² 대지, 12층, 용적률 19%·532% 는 모두 관측 밖(드문 쪽)이다. 층 높이 3.6 m 와 연면적 207 m² 는 안쪽이라, 문제는 대지 대비 연면적이었다.`,
    `조작의 까닭이 두 채 이상 겹친 것은 일조 사선 → 사선 자르기, 가로·진입 → 1층 열기, 조망 → 위층 테라스. 중정·돌리기는 0 채.`,
    `일조 사선(10 m 까지 1.5 m, 위는 h/2)과 주차(연면적 ÷ 134 반올림이 ${f134.match}/${f134.n} 채와 맞음)는 크기를 뽑지 않고 셈한다. 법규 원문은 못 열어 2차자료·추정.`,
    `생성기용 ranges.json: 항목마다 n·흔한 구간·관측·값별 등급, 뽑는 차례(대지 → 용적률 → 층수 → 사선·주차 셈 → 조작)와 조작 × 까닭 × 크기 × 딸린 것.`,
  ],
  abstract: `#153 의 생성기가 치수를 고르게 뽑아 3 m 폭 몸통이나 연면적 207~5,751 m² 같은 안을 낸 뒤, 12-28 회의는 실제 건물의 범위에서 뽑고 액션마다 까닭을 적기로 했다(D-251). 이 카드는 건축 잡지와 사무소 누리집에서 대지·건축면적·연면적·층수가 적힌 근린생활시설 열세 채(근생만 9, 주택이 섞인 4)를 모으고, 본문에 적힌 매스 조작과 까닭을 읽었다. 열세 채의 가운데 절반은 대지 ${range(s.site_m2)} m², 연면적 ${range(s.gfa_m2)} m², 지상 ${range(s.floors_above)}층이고, 건폐율은 50~60%, 용적률은 200% 근처에 몰렸다. 그래서 이 크기의 근생은 대지가 정하고 용적률이 채우는 건물이며, 생성기도 연면적보다 대지와 용적률을 먼저 뽑는 편이 맞다. #153 의 이상한 값은 대부분 관측 밖에 떨어졌지만, 연면적 207 m² 는 넓이가 아니라 1,080 m² 대지 위의 용적률 19% 가 문제였다. 조작은 일조 사선 → 사선 자르기, 가로·진입과 주차 → 1층 열기·들어올리기, 조망 → 위층 테라스가 두세 채씩 겹쳤다. 일조 사선과 주차 대수는 법규가 크기를 정하므로 뽑지 않고 셈하며, 표본 일곱 채의 주차 대수는 연면적 ÷ 134 반올림과 모두 맞았다. 층고·코어·몸통 깊이는 도면을 읽지 못해 원문 값이 거의 없고, 법규는 원문 대신 해설로 확인했다. 결과는 생성기가 읽는 ranges.json 으로 냈다.`,
  questions: [
    '근린생활시설의 연면적, 층수, 층고, 한 층 넓이, 몸통 깊이, 코어 자리와 크기는 보통 어느 구간에 있나.',
    '파내기, 들어올리기, 물러나기, 덧붙이기 같은 매스 조작은 실제 건물에서 무엇 때문에 하나(진입, 주차, 마당, 채광, 일조 사선 등).',
    '조작마다 크기는 보통 얼마이고, 무엇에 딸려 정해지나.',
  ],
  method: `건축 잡지 VMSPACE 의 프로젝트 페이지, 사무소 누리집, ArchDaily 에서 "근린생활시설" 과 대지·건축면적·연면적이 함께 적힌 국내 건물을 찾았다(2026-12-29, 웹 검색과 페이지를 글로 바꿔 읽는 도구). 열린 페이지만 썼고, 층수나 건축면적이 없는 후보(UjooHyun, ArchDaily 의 Folded Ground·ARK·Three Boxes 는 넓이와 연도만 있음)는 뺐다. 근생만인 건물과 주택이 섞인 건물을 함께 넣고 표시했다. 공동주택 한 채(코이노니아)와 꼴을 못 읽은 근생 한 채(서초 계단)는 조작의 까닭에만 참고 사례로 썼다. 값은 buildings.mjs 에 손으로 옮기고 값마다 등급을 달았다. 구간은 ranges.mjs 가 셈한다: 흔한 구간은 25~75 백분위(선형 보간, n ≥ 5 일 때만), 관측 구간은 최소~최대다. 층 높이(높이 ÷ 지상 층수), 한 층 넓이(연면적 ÷ 전체 층수), 몸통 짧은 변(√건축면적)은 가정이 든 셈이라 추정으로 두었다. 법규(건축법 시행령 제86조, 주차장법 시행령 별표 1, 건축법 제64조)는 국가법령정보센터를 열지 못해(허가 응답 시간 초과) 해설 페이지로만 확인했다. 도판은 gen.mjs 가 같은 값에서 만들고, ranges.test.mjs 가 보고서 수치를 지킨다.`,
  sources,
  claims,
  figures,
  sections,
  conclusion,
  limitations: [
    '표본은 열세 채이고 열하나가 서울의 작은 필지다. 대지 450 m² 넘는 근생, 지방 도시의 넓은 필지, 6층 넘는 근생은 없다. 구간은 이 표본에서만 뜻이 있다.',
    '도면이 이미지라 읽지 못했다. 몸통 깊이·코어·층마다의 층고·조작의 거리(물러난 m, 테라스 깊이)는 원문 값이 거의 없다. 층 높이 원문 1채, 몸통 폭 원문 1채, 코어 0채다.',
    '건축법 시행령 제86조, 주차장법 시행령 별표 1, 건축법 제64조, 서울시 주차장 조례는 원문을 열지 못했다. 앞 셋은 해설(2차자료), 서울 134 m² 는 기억(추정)이다. 일조 사선의 기준 높이는 해설마다 9 m·10 m 로 달랐다.',
    '페이지는 글로 바꿔 읽는 도구로 읽었다. 숫자는 표에서 옮겼지만, 도구가 잘못 옮겼을 가능성을 0 으로 볼 수 없다. B1 의 층수 표기는 고쳐 읽었다.',
    '조작의 사례는 건축가가 본문에 적은 것만 셌다. 적지 않은 조작(도면에만 있는 것)은 빠졌으므로 0 채가 "없다" 는 뜻은 아니다.',
    '주차 대수는 시설면적이 아닌 연면적으로 셈했고, 주택이 섞인 두 채는 주택 기준이 섞였다.',
  ],
  next: [
    '도면 읽기 카드: 같은 열세 채 가운데 단면·평면이 실린 것(VMSPACE 도판)에서 층고, 코어 자리와 넓이, 몸통 깊이, 물러난 거리를 원문 값으로 늘린다.',
    '법규 원문 확인: 건축법 시행령 제86조(기준 높이 9 m → 10 m 바뀐 때), 서울시 주차장 조례 별표의 근생 기준, 2종 일반주거지역의 건폐율·용적률 한도를 원문으로 확인한다.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('figures', figures.length, 'claims', claims.length, 'grades', claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {}));
