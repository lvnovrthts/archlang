#!/usr/bin/env node
// #74 보고서 생성: grade.mjs 계산 → results.json + 도판·계산표, article.json(글·근거·출처)과 합쳐 data.json.
// 사용법: node research/reports/2026-12-17-stair-grade-building/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-17-stair-grade-building
import { readFileSync, writeFileSync } from 'node:fs';
import { run } from './grade.mjs';

const here = (p) => new URL(p, import.meta.url);
const article = JSON.parse(readFileSync(here('./article.json'), 'utf8'));
const R = run();
writeFileSync(here('./results.json'), JSON.stringify(R, null, 1) + '\n');
const r2 = (x) => Math.round(x * 100) / 100;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
const box = (x0, y0, x1, y1) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const roleOf = { 직통: 'space', 피난: 'mass', 특별피난: 'zone' };
const T = (at, text, extra = {}) => ({ kind: 'text', at: P([at])[0], text, size: 's', ...extra });

// ---------- 평면 도우미 ----------
// 축 평행 벽 하나: P→Q 중심선, 두께 t, gaps = [[s0,s1]] (P 에서 잰 거리)
function wall([x0, y0], [x1, y1], gaps = [], t = 0.2) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy * t / 2, ny = ux * t / 2;
  const at = (s) => [x0 + ux * s, y0 + uy * s];
  const out = [];
  let s0 = -t / 2;
  for (const [g0, g1] of [...gaps].sort((a, b) => a[0] - b[0]).concat([[L + t / 2, L + t / 2]])) {
    if (g0 - s0 > 1e-6) {
      const A = at(s0), B = at(g0);
      out.push({ kind: 'polygon', role: 'cut', points: P([[A[0] + nx, A[1] + ny], [B[0] + nx, B[1] + ny], [B[0] - nx, B[1] - ny], [A[0] - nx, A[1] - ny]]) });
    }
    s0 = g1;
  }
  return out;
}
// 여닫이 문: 경첩 H, 미는 쪽 f(단위), 경첩→문틀 끝 e(단위), 폭 w
function door(H, f, e, w = 0.9, role = 'opening') {
  const tip = [H[0] + f[0] * w, H[1] + f[1] * w];
  const leaf = [H, tip, [tip[0] + e[0] * 0.06, tip[1] + e[1] * 0.06], [H[0] + e[0] * 0.06, H[1] + e[1] * 0.06]];
  const a0 = Math.atan2(f[1], f[0]);
  let da = Math.atan2(e[1], e[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const arc = Array.from({ length: 10 }, (_, i) => [H[0] + Math.cos(a0 + (da * i) / 9) * w, H[1] + Math.sin(a0 + (da * i) / 9) * w]);
  return [{ kind: 'polygon', role, points: P(leaf) }, { kind: 'polyline', role: role === 'accent' ? 'accent' : 'opening', points: P(arc) }];
}
const treads = (x0, x1, y0, y1, step) => { const o = []; for (let y = y0; y <= y1 + 1e-9; y += step) o.push({ kind: 'polyline', role: 'beyond', points: P([[x0, y], [x1, y]]) }); return o; };

// 평면 A (길이 L × 10, 층 L×10 ㎡): 남쪽 실 R1·R2, 복도, 북쪽 실 R3, 동쪽 계단실 ST(폭 3). 계단 등급이 피난이면 Ds 강조
function planA(o, req, L = 15) {
  const sh = [], k = (L - 3) / 12;
  const mx = (x) => (x <= 12 ? x * k : x - 12 + L - 3);
  const s = (pts) => pts.map(([x, y]) => [mx(x) + o[0], y + o[1]]);
  const g = (x) => [mx(x) , mx(x) + 0.9];
  sh.push({ kind: 'polygon', role: 'space', points: P(s([[0, 0], [6, 0], [6, 4], [0, 4]])), label: 'R1' });
  sh.push({ kind: 'polygon', role: 'space', points: P(s([[6, 0], [12, 0], [12, 4], [6, 4]])), label: 'R2' });
  sh.push({ kind: 'polygon', role: 'space', points: P(s([[0, 6], [12, 6], [12, 10], [0, 10]])), label: 'R3' });
  sh.push({ kind: 'polygon', role: 'space', points: P(s([[0, 4], [12, 4], [12, 6], [0, 6]])), label: '복도', labelAt: P(s([[3, 5]]))[0] });
  sh.push({ kind: 'polygon', role: req ? 'zone' : 'space', points: P(s([[12, 0], [15, 0], [15, 10], [12, 10]])) });
  const W = (a, b, gp) => wall(s([a])[0], s([b])[0], gp);
  sh.push(...W([0, 0], [15, 0]), ...W([15, 0], [15, 10]), ...W([15, 10], [0, 10]), ...W([0, 10], [0, 0]));
  sh.push(...W([0, 4], [12, 4], [g(4), g(8)]), ...W([0, 6], [12, 6], [g(5)]), ...W([6, 0], [6, 4]));
  sh.push(...W([12, 0], [12, 10], [[4.55, 5.45]]));
  const sx = mx(12) + o[0];
  sh.push(...treads(sx + 0.3, sx + 2.7, 6.4 + o[1], 9.6 + o[1], 0.4), ...treads(sx + 0.3, sx + 2.7, 0.4 + o[1], 3.6 + o[1], 0.4));
  sh.push(T([sx + 1.5, 5 + o[1]], 'ST'));
  sh.push(...door([sx + 0.1, 4.55 + o[1]], [1, 0], [0, 1], 0.9, req ? 'accent' : 'opening'));
  sh.push(T([sx - 1.0, 4.6 + o[1]], 'Ds'));
  return sh;
}

// 평면 B (30 × 20, 600㎡): 복도 양 끝에 특별피난계단 ST1·ST2 + 부속실 V1·V2
function planB(o, req) {
  const sh = [];
  const s = (pts) => pts.map(([x, y]) => [x + o[0], y + o[1]]);
  const sp = (pts, label, role = 'space', at) => sh.push({ kind: 'polygon', role, points: P(s(pts)), label, ...(at ? { labelAt: P(s([at]))[0] } : {}) });
  sp([[0, 0], [15, 0], [15, 9], [0, 9]], 'R1');
  sp([[15, 0], [30, 0], [30, 9], [15, 9]], 'R2');
  sp([[6, 11], [24, 11], [24, 20], [6, 20]], 'R3');
  sp([[0, 14], [6, 14], [6, 20], [0, 20]], 'R4');
  sp([[24, 14], [30, 14], [30, 20], [24, 20]], 'R5');
  sp([[3, 9], [27, 9], [27, 11], [3, 11]], '복도', 'space', [15, 10]);
  sp([[0, 9], [3, 9], [3, 14], [0, 14]], undefined, req ? 'zone' : 'space');
  sp([[27, 9], [30, 9], [30, 14], [27, 14]], undefined, req ? 'zone' : 'space');
  sp([[3, 11], [6, 11], [6, 14], [3, 14]], 'V1', req ? 'zone' : 'space');
  sp([[24, 11], [27, 11], [27, 14], [24, 14]], 'V2', req ? 'zone' : 'space');
  const W = (a, b, g) => wall(s([a])[0], s([b])[0], g);
  sh.push(...W([0, 0], [30, 0]), ...W([30, 0], [30, 20]), ...W([30, 20], [0, 20]), ...W([0, 20], [0, 0]));
  sh.push(...W([0, 9], [30, 9], [[7, 7.9], [22, 22.9]]), ...W([15, 0], [15, 9]));
  sh.push(...W([6, 11], [24, 11], [[14, 14.9]]), ...W([3, 11], [6, 11], [[1, 1.9]]), ...W([24, 11], [27, 11], [[1.1, 2]]));
  sh.push(...W([3, 9], [3, 14], [[3, 3.9]]), ...W([27, 9], [27, 14], [[3, 3.9]]));
  sh.push(...W([6, 11], [6, 20], [[5, 5.9]]), ...W([24, 11], [24, 20], [[5, 5.9]]), ...W([0, 14], [6, 14]), ...W([24, 14], [30, 14]));
  sh.push(...treads(0.3 + o[0], 2.7 + o[0], 9.6 + o[1], 13.6 + o[1], 0.5), ...treads(27.3 + o[0], 29.7 + o[0], 9.6 + o[1], 13.6 + o[1], 0.5));
  const role = req ? 'accent' : 'opening';
  sh.push(...door(s([[4, 11.1]])[0], [0, 1], [1, 0], 0.9, role), ...door(s([[2.9, 12]])[0], [-1, 0], [0, 1], 0.9, role));
  sh.push(...door(s([[26, 11.1]])[0], [0, 1], [-1, 0], 0.9, role), ...door(s([[27.1, 12]])[0], [1, 0], [0, 1], 0.9, role));
  sh.push(T(s([[1.5, 10.2]])[0], 'ST1'), T(s([[28.5, 10.2]])[0], 'ST2'));
  sh.push(T(s([[4.45, 10.1]])[0], 'Ds'), T(s([[1.9, 12.45]])[0], 'Dv'), T(s([[25.55, 10.1]])[0], 'Ds'), T(s([[28.1, 12.45]])[0], 'Dv'));
  return sh;
}

// ---------- 단면 도우미 ----------
// 층 띠(층 등급 색), 계단 기둥(계단 등급 또는 층 등급), 계단실 출입구 표시(법정이면 accent)
function section(bld, { x0 = 0, width, stairs, h = 3, mode = 'stair', yBase }) {
  const sh = [];
  const floors = bld.floors.slice().sort((a, b) => a.n - b.n);
  const lowest = floors[0].n;
  const yOf = (n) => yBase + (n > 0 ? n - 1 : n) * h - (lowest < 0 ? 0 : 0);
  const stairX = stairs.map((s) => s.x);
  const doorsBy = new Map(bld.doors[mode].map((d) => [`${d.stair}|${d.floor}|${d.kind}`, d]));
  for (const f of floors) {
    const y = yOf(f.n);
    const L = x0 + 3.2, Rr = x0 + width - (stairs.length > 1 ? 3.2 : 3.2);
    const fx0 = stairs.length > 1 ? x0 + 3 : x0, fx1 = stairs.length > 1 ? x0 + width - 3 : x0 + width - 3;
    sh.push({ kind: 'polygon', role: roleOf[f.grade], points: box(fx0 + 0.15, y + 0.15, fx1 - 0.15, y + h - 0.15) });
    sh.push(T([fx0 + 0.6, y + h / 2], `${f.name} ${f.area}`, { anchor: 'start' }));
    sh.push(T([fx1 - 0.6, y + h / 2], f.grade, { anchor: 'end' }));
    sh.push({ kind: 'polyline', role: 'cut', points: P([[x0, y], [x0 + width, y]]) });
    void L; void Rr;
  }
  const yTop = yOf(floors.at(-1).n) + h;
  sh.push({ kind: 'polyline', role: 'cut', points: P([[x0, yTop], [x0 + width, yTop]]) });
  for (const st of stairs) {
    const sg = bld.stairs.find((s) => s.id === st.id).grade;
    for (const f of floors) {
      const y = yOf(f.n), g = mode === 'stair' ? sg : f.grade;
      sh.push({ kind: 'polygon', role: roleOf[g], points: box(st.x + 0.15, y + 0.15, st.x + 2.85, y + h - 0.15) });
      sh.push({ kind: 'polyline', role: 'beyond', points: P([[st.x + 0.3, y + 0.2], [st.x + 2.7, y + h - 0.2]]) });
      const d = doorsBy.get(`${st.id}|${f.name}|Ds`);
      const wx = st.side === 'L' ? st.x + 3 : st.x;
      if (d) sh.push({ kind: 'polyline', role: d.egress_required ? 'accent' : 'opening', points: P([[wx, y + 0.1], [wx, y + 2.2]]) });
    }
    sh.push(T([st.x + 1.5, yTop + 0.8], st.id));
  }
  // 지반선(1F 바닥)
  sh.push({ kind: 'polyline', role: 'note', points: P([[0, yOf(1)], [x0 + width + 0.6, yOf(1)]]) });
  return sh;
}

// ---------- 그림 ----------
const A = R.A, A2 = R["A'"], B = R.B;
const figs = [];

// F1 흐름: 입력 → 층 등급 → 계단 등급 → 문
{
  const bx = (x0, y0, x1, y1, lines, role = 'mass') => [{ kind: 'polygon', role, points: box(x0, y0, x1, y1) }, ...lines.map((t, i) => T([(x0 + x1) / 2, y1 - 0.6 - i * 0.75], t))];
  const shapes = [
    ...bx(0.2, 5.2, 5.0, 8.6, ['층 입력', '층 번호 n', '바닥면적 a', '거실 면적']),
    ...bx(0.2, 0.4, 5.0, 4.4, ['건물 입력', '공동주택 · 갓복도식', '주요구조부 내화', '200㎡ 방화구획']),
    ...bx(6.4, 3.0, 11.4, 7.4, ['층 등급', '영35② → 특별피난', '영35① → 피난', '단서 → 직통', '그 밖 → 직통'], 'zone'),
    ...bx(12.8, 3.0, 17.4, 7.4, ['계단 등급', '지나는 층의', '최댓값', '(D-096)'], 'zone'),
    ...bx(18.8, 3.0, 23.6, 7.4, ['문 T1', '피난: Ds', '특별피난: Ds·Dv', '옥외: 끔'], 'zone'),
    ...bx(12.8, 0.2, 17.4, 2.2, ['영34② 계단 수']),
    { kind: 'arrow', role: 'accent', points: P([[5.0, 6.9], [6.4, 5.8]]) },
    { kind: 'arrow', role: 'accent', points: P([[5.0, 2.4], [6.4, 4.4]]) },
    { kind: 'arrow', role: 'accent', points: P([[11.4, 5.2], [12.8, 5.2]]) },
    { kind: 'arrow', role: 'accent', points: P([[17.4, 5.2], [18.8, 5.2]]) },
    { kind: 'arrow', role: 'note', points: P([[5.0, 1.2], [12.8, 1.2]]) },
  ];
  figs.push({
    id: 'F1', view: 'diagram', units: 'm', width: 23.8, height: 8.8, wide: true,
    caption: '그림 1. 계단실 등급을 건물 입력에서 채우는 규칙의 흐름. 왼쪽 두 상자가 입력이다(층마다 층 번호·바닥면적·거실 면적, 건물마다 공동주택·갓복도식·주요구조부 내화·200㎡ 방화구획 여부). 층 등급은 시행령 제35조 제2항을 먼저, 제1항과 그 단서를 다음에 본다. 계단 등급은 그 계단이 지나는 층 등급의 최댓값이고(우리 추천안, D-096), 문 규칙 T1 은 계단 등급이 피난이면 계단실 출입구 Ds 를, 특별피난이면 부속실 출입구 Ds 와 계단실 출입구 Dv 를 법정 문으로 켠다. 옥외 피난계단은 열림 방향 조문이 없어 끈다(D-098). 제34조 제2항은 등급이 아니라 계단 수를 정한다. 근거 C1, C4, C7~C11, C16~C18, C29.',
    shapes,
  });
}

// F2 등급 지도
{
  const panel = (rows, title) => {
    const sh = [], X0 = 2.4, Y0 = 1.4, rh = 0.62, ax = (a) => X0 + a / 50;
    const ns = rows.map((r) => r.n);
    rows.forEach((r, i) => {
      const y = Y0 + i * rh;
      let start = 0;
      for (let k = 1; k <= r.cells.length; k++) {
        if (k === r.cells.length || r.cells[k] !== r.cells[start]) {
          const a0 = start * 10, a1 = Math.min(800, k * 10);
          sh.push({ kind: 'polygon', role: roleOf[r.cells[start]], points: box(ax(a0), y + 0.04, ax(a1), y + rh - 0.04) });
          start = k;
        }
      }
      if ([-3, -2, 1, 5, 11, 16].includes(r.n)) sh.push(T([X0 - 0.25, y + rh / 2], r.n > 0 ? `${r.n}F` : `B${-r.n}`, { anchor: 'end' }));
    });
    for (const a of [0, 400, 800]) sh.push(T([ax(a), Y0 - 0.55], a === 800 ? '800㎡' : String(a)));
    sh.push({ kind: 'polyline', role: 'axis', points: P([[ax(400), Y0 - 0.15], [ax(400), Y0 + rows.length * rh + 0.1]]) });
    void ns; void title;
    return sh;
  };
  const labelsG = [T([2.4 + 12, 1.4 + 16 * 0.62], '특별피난'), T([2.4 + 4, 1.4 + 12 * 0.62], '피난'), T([2.4 + 8, 1.4 + 5.5 * 0.62], '직통')];
  const labelsR = [T([2.4 + 12, 1.4 + 20 * 0.62], '특별피난'), T([2.4 + 4, 1.4 + 12 * 0.62], '피난'), T([2.4 + 8, 1.4 + 5.5 * 0.62], '직통')];
  figs.push({
    id: 'F2', view: 'diagram', units: 'm', wide: true,
    caption: '그림 2. 층 등급 지도. 가로는 그 층의 바닥면적(0~800㎡), 세로는 층(아래 B4 에서 위 18F, 0층 없음). 흰 칸은 직통, 회색 칸은 피난, 파란 칸은 특별피난이다. 가는 일점쇄선이 400㎡. (a) 일반 건축물: 5층 이상과 지하 2층 이하는 면적과 상관없이 피난, 11층 이상과 지하 3층 이하는 400㎡ 이상일 때만 특별피난. (b) 공동주택(갓복도식 아님): 지상 특별피난 문턱이 16층으로 올라간다. 두 칸 모두 제35조 제1항 단서(내화 + 200㎡)를 적용하기 전이다. grade.mjs 의 floorGrade 를 10㎡ 간격으로 찍어 그렸다. 근거 C7, C10, C11.',
    panels: [
      { title: '일반 건축물', width: 18.8, height: 15.6, shapes: [...panel(R.map.general), ...labelsG] },
      { title: '공동주택', width: 18.8, height: 15.6, shapes: [...panel(R.map.residential), ...labelsR] },
    ],
  });
}

// F3 단면 A, A'
{
  const mk = (bld) => section(bld, { width: 15, stairs: [{ id: 'ST', x: 12, side: 'R' }], h: 3, mode: 'stair', yBase: 0.6 });
  figs.push({
    id: 'F3', view: 'section', units: 'm',
    caption: `그림 3. 예제 A(지상 5층 업무시설, RC)의 단면 도식. 층 띠의 색은 층 등급, 오른쪽 기둥은 계단 ST 의 계단 등급, 계단 벽의 짧은 세로선은 그 층의 계단실 출입구 Ds 다(파란 굵은 선 = egress_required 참). (a) 층마다 150㎡: 5층은 제35조 제1항 본문으로는 피난이지만 주요구조부가 내화이고 5층 이상 층의 바닥면적 합계가 150㎡(200㎡ 이하)라 단서 제1호로 직통이다. 계단 ST 는 직통, 법정 문 ${A.doors.stair.filter((d) => d.egress_required).length}/${A.doors.stair.length}. (b) 층마다 250㎡: 합계가 200㎡ 를 넘어 단서가 끊기고 5층이 피난, 계단 ST 가 피난이 되어 2~5층 Ds 넷이 모두 법정 문이 된다(계단 단위, D-096 추천안). 층 단위로 읽으면 5층 Ds 하나뿐이다. 근거 C7, C8, C25, C26.`,
    panels: [
      { title: 'A: 층 150㎡ → 직통', width: 15.6, height: 17.4, shapes: mk(A) },
      { title: "A': 층 250㎡ → 피난", width: 15.6, height: 17.4, shapes: mk(A2) },
    ],
  });
}

// F4 단면 B (층 단위 vs 계단 단위)
{
  const mk = (mode) => section(B, { width: 24, stairs: [{ id: 'ST1', x: 0, side: 'L' }, { id: 'ST2', x: 21, side: 'R' }], h: 3, mode, yBase: 9.6 });
  const fl = B.doors.floor.filter((d) => d.egress_required).length, st = B.doors.stair.filter((d) => d.egress_required).length, all = B.doors.stair.length;
  figs.push({
    id: 'F4', view: 'section', units: 'm', wide: true,
    caption: `그림 4. 예제 B(지상 12층·지하 3층 업무시설, RC, 1~11층과 지하 600㎡, 12층 350㎡)의 단면 도식. 가운데 띠는 층 등급(B3 특별피난, B2 피난, B1~4F 직통, 5~10F 피난, 11F 특별피난, 12F 피난), 양쪽 기둥은 계단 ST1·ST2, 계단 벽의 세로선은 그 층의 Ds(파란 굵은 선 = 법정 문). 12층은 400㎡ 미만이라 제35조 제2항에서 빠지고 제1항만 받는다. (a) 층 단위(D-096 B안): 계단 칸을 그 층 등급으로 칠하고, 직통인 B1~4F 의 문은 법정이 아니다. 피난층 1F 를 뺀 문 ${all}개(층 14 × 계단 2 × Ds·Dv) 중 ${fl}개. (b) 계단 단위(D-096 추천안 A): 두 계단이 11F 와 B3 을 지나므로 계단 전체가 특별피난, 문 ${st}/${all}개가 모두 법정 문이다. 근거 C10, C11, C27~C29.`,
    panels: [
      { title: '층 단위로 읽기', width: 24.4, height: 47.4, shapes: mk('floor') },
      { title: '계단 단위로 읽기(추천)', width: 24.4, height: 47.4, shapes: mk('stair') },
    ],
  });
}

// F5 평면 A 5F, A' 5F, B 11F
figs.push({
  id: 'F5', view: 'plan', units: 'm', wide: true,
  caption: '그림 5. 같은 축척의 기준층 평면 둘(실 문은 개구부만 그리고 계단실 쪽 문만 문짝과 호를 그렸다). 파란 영역은 등급이 피난·특별피난인 계단실과 부속실, 파란 굵은 문은 egress_required 가 켜진 문이다. 예제 A(150㎡)는 같은 배치에서 길이만 15m 이고 계단 ST 가 직통이라 Ds 가 규칙 E 로 계단실 쪽으로 열리되 법정 문은 아니다(그림 3 (a)). (a) 예제 A′ 5층(25 × 10m): 계단 ST 가 피난이라 Ds 가 규칙 제9조 제2항 제1호 바목의 법정 문이 된다. (b) 예제 B 11층(30 × 20m): 계단 ST1·ST2 가 특별피난이라 복도 → 부속실 V1·V2 의 Ds 와 부속실 → 계단실의 Dv 넷이 모두 제3호 카목의 법정 문이다. 근거 C16, C17, C25~C27.',
  panels: [
    { title: "A' 5F(250㎡): 피난", width: 25.4, height: 10.4, shapes: planA([0.2, 0.2], true, 25) },
    { title: 'B 11F(600㎡): 특별피난', width: 30.4, height: 20.4, shapes: planB([0.2, 0.2], true) },
  ],
});

// ---------- 계산표 ----------
const floorRows = B.floors.slice().sort((a, b) => b.n - a.n).map((f) => {
  const fl = B.doors.floor.filter((d) => d.floor === f.name), st = B.doors.stair.filter((d) => d.floor === f.name);
  return [f.name, `${f.area}`, `${f.habitable}`, f.grade, f.rule, f.n === 1 ? '피난층(표 밖)' : `${fl.filter((d) => d.egress_required).length}/${fl.length}`, f.n === 1 ? '피난층(표 밖)' : `${st.filter((d) => d.egress_required).length}/${st.length}`];
});
const tableB = { caption: `표 3. 예제 B 층별 계산(grade.mjs). 계단 ST1·ST2 = ${B.stairs.map((s) => s.grade).join('·')}, 직통계단 2개소 이상 필요(${B.two.hits.slice(0, 2).join(', ')} 등 ${B.two.hits.length}개 층). 문 열은 그 층의 Ds·Dv(두 계단) 중 법정 문 수`, head: ['층', '바닥면적', '거실(가정)', '층 등급', '근거', '법정 문(층 단위)', '법정 문(계단 단위)'], rows: floorRows };
const tableA = {
  caption: '표 2. 예제 A·A′ 계산(grade.mjs). 1층은 피난층이라 문 표에 넣지 않았다',
  head: ['예제', '5층 이상 바닥면적 합계', '5F 층 등급(근거)', '계단 ST', '2개소?', '법정 문 계단 단위', '법정 문 층 단위'],
  rows: [[A, '150'], [A2, '250']].map(([x, s], i) => {
    const f5 = x.floors.find((f) => f.n === 5);
    const c = (m) => `${x.doors[m].filter((d) => d.egress_required).length}/${x.doors[m].length}`;
    return [i ? "A'" : 'A', `${s}㎡`, `${f5.grade}(${f5.rule})`, x.stairs[0].grade, x.two.two ? '예' : '아니오', c('stair'), c('floor')];
  }),
};

// article.json 의 자리표 {{tableA}}·{{tableB}} 를 계산표로 바꾼다
const sections = article.sections.map((s) => ({ ...s, body: s.body.map((b) => (b === '{{tableA}}' ? { table: tableA } : b === '{{tableB}}' ? { table: tableB } : b)) }));
const data = { ...article, sections, figures: figs };
writeFileSync(here('./data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json: figures', figs.length, 'claims', data.claims.length);
