#!/usr/bin/env node
// #47 보고서 생성: edits.mjs 계산 → results.json + data.json 의 도판·계산표. 본문 글은 article.json.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { scenarios, innerCases, arcBand } from './edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'edits.mjs')]); // results.json
const S = scenarios(), I = innerCases();
const r2 = (x) => Math.round(x * 100) / 100;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1])), left = (u) => [-u[1], u[0]];
const rect = (A, B, h) => { const u = unit(sub(B, A)), n = mul(left(u), h); return [add(A, n), add(B, n), sub(B, n), sub(A, n)]; };
const fmt = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(r2(x)));

// ---------- 그리기 ----------
function walls(model, { ox = 0, oy = 0, accent = [], ghost = false } = {}) {
  const V = model.vertices, out = [], T = (p) => [r2(p[0] + ox), r2(p[1] + oy)];
  for (const e of model.edges) {
    for (let i = 0; i + 1 < e.path.length; i++) {
      const A = V[e.path[i]], B = V[e.path[i + 1]];
      if (e.kind === 'virtual') { out.push({ kind: 'polyline', points: [T(A), T(B)], role: accent.includes(e.id) ? 'accent' : 'note' }); continue; }
      const L = Math.hypot(...sub(B, A)), u = unit(sub(B, A)), at = (s) => add(A, mul(u, s));
      const ops = i === 0 ? (model.openings ?? []).filter((o) => o.host === e.id).map((o) => [o.s, o.s + o.width]) : [];
      let t = 0; const role = ghost ? 'ghost' : accent.includes(e.id) ? 'zone' : 'cut';
      for (const [s0, s1] of ops) { out.push({ kind: 'polygon', points: rect(at(t), at(s0), 0.1).map(T), role }); out.push({ kind: 'polyline', points: [T(at(s0)), T(at(s1))], role: 'opening' }); t = s1; }
      out.push({ kind: 'polygon', points: rect(at(t), at(L), 0.1).map(T), role });
    }
  }
  return out;
}
const faceShapes = (st, { ox = 0, oy = 0, role = 'space', zone = [], label = true, areas = false, names = true } = {}) => st.local.faces.map((f) => {
  const s = st.model.spaces.find((x) => x.id === f.space);
  const nm = f.space + (s?.name && names ? ` ${s.name}` : '') + (areas ? ` ${fmt(f.area)}㎡` : '');
  return { kind: 'polygon', points: f.outer.map((p) => [r2(p[0] + ox), r2(p[1] + oy)]), role: zone.includes(f.space) ? 'zone' : role, ...(label && s ? { label: nm, labelAt: [r2(s.at[0] + ox), r2(s.at[1] + oy - 0.55)] } : {}) };
});
const refDots = (st, { ox = 0, oy = 0, text = false } = {}) => st.model.spaces.map((s) => ({ kind: 'dot', at: [r2(s.at[0] + ox), r2(s.at[1] + oy)], ...(text ? { text: s.id } : {}) }));
const segArrows = (st, { ox = 0, oy = 0, inset = 0.28, role = 'accent' } = {}) => (st.segs || []).map(([A, B]) => {
  const L = Math.hypot(...sub(B, A)), u = unit(sub(B, A)), n = mul(left(u), inset), tt = Math.min(0.35, L / 4);
  return { kind: 'arrow', points: [add(add(A, mul(u, tt)), n), add(sub(B, mul(u, tt)), n)].map((p) => [r2(p[0] + ox), r2(p[1] + oy)]), role };
});

// ---------- 그림 1: E3 계열 여섯 상태 ----------
const A = S.chainA, OX = 0.8, OY = 1.0, PW = 11.6, PH = 8.0;
const tt = ['처음: S0', 'W5 세움: S0 유지', 'VB1 긋기: S1·S2', '옮기기 x 6→7: S1·S2 유지', 'VB1 지우기: S3', 'W5 지움: S3 유지'];
const accentOf = [[], ['W5'], ['VB1'], ['W5', 'VB1'], [], []];
const F1panels = A.states.map((st, i) => ({
  title: tt[i], width: PW, height: PH,
  shapes: [...faceShapes(st, { ox: OX, oy: OY, names: false, zone: i === 2 || i === 4 ? st.local.faces.map((f) => f.space) : [] }), ...walls(st.model, { ox: OX, oy: OY, accent: accentOf[i] }), ...refDots(st, { ox: OX, oy: OY }), ...segArrows(st, { ox: OX, oy: OY }), ...st.local.faces.map((f) => { const sp = st.model.spaces.find((x) => x.id === f.space); return { kind: 'text', at: [r2(sp.at[0] + OX), r2(sp.at[1] + OY - 1.2)], text: `${fmt(f.area)}㎡`, size: 's' }; })],
}));
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 1. #38 E3 계열을 국소 편집으로 돌린 앞의 세 상태(10 × 6m, edits.mjs 의 chainA). 점은 실의 기준점, 글자는 실 ID 와 축 면적, 파란 화살표는 그 연산이 연결(next·prev·twin)이나 face 칸을 고친 half-edge 다. (a) 외벽만, 실 S0. (b) 매달린 벽 W5 를 세운다: W1 을 K 에서 나누고 K→T 안테나를 넣는다. 고친 half-edge ${A.states[1].touched.he}개, face 는 그대로라 S0 유지. (c) 가상 경계 VB1(파란 선)을 T–M 에 긋는다: W3 을 M 에서 나누고 같은 순환의 두 꼭짓점을 이어 face 가 둘로 쪼개진다(파란 영역). 둘 다 새 ID S1(거실)·S2(주방), 부모 S0, 새 기준점은 각 face 의 무게중심. 세 상태 모두 국소 편집 결과가 원본에서 전체를 다시 계산한 결과와 같다(표 2). 근거 C1, C2, C9, C10, C20.`,
  panels: F1panels.slice(0, 3),
};
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 2. 그림 1 에 이은 세 상태. (d) W5·VB1 을 x 7 로 옮긴다: 꼭짓점 K·T·M 셋의 좌표만 바뀌고 연결은 하나도 고치지 않는다(화살표는 옮긴 꼭짓점에 닿은 half-edge). 제안 규칙(위상 읽기)으로는 S1·S2 유지, 면적만 바뀐다. (e) VB1 을 지운다: 두 face 가 합쳐져 새 ID S3(부모 S1·S2, 파란 영역), 고친 half-edge ${A.states[4].touched.he}개 + face 칸 ${A.states[4].touched.fc}개. (f) W5 를 지운다: 안테나만 사라져 S3 유지. 모양은 그림 1 (a)와 같지만 ID 는 S0 이 아니다. 세 상태 모두 전체 재계산과 같다(표 2). 근거 C1, C13, C14, C20.`,
  panels: F1panels.slice(3),
};
// ---------- 그림 2: 격자 12실, 국소성 ----------
const D = S.chainD, GX = 0.8, GY = 0.9, GW = 21.6, GH = 13.8;
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 3. 평면이 커져도 편집은 국소다(4 × 3 칸 격자, 실 12, chainD). 파란 화살표가 고친 half-edge, 파란 영역이 ID 가 바뀐 face 다. (a) S6 을 가상 경계 VB2 로 쪼갠다: 전체 half-edge ${D.states[1].touched.totalHe}개 가운데 ${D.states[1].touched.he}개만 고치고, 새 ID S13·S14 를 준다. 다른 열한 실은 건드리지 않는다. (b) VB2 를 x 7.5 에서 8 로 옮긴다: 꼭짓점 둘의 좌표만 바뀐다. (c) VB2 를 지운다: ${D.states[3].touched.he}개를 고치고 두 face 가 S15 로 합쳐진다. 세 상태 모두 전체 재계산과 face·면적·인접·ID 가 같다(표 2). 근거 C3, C21.`,
  panels: D.states.slice(1).map((st, i) => ({
    title: ['VB2 긋기: S13·S14', 'VB2 옮기기', 'VB2 지우기: S15'][i], width: GW, height: GH,
    shapes: [...faceShapes(st, { ox: GX, oy: GY, zone: [['S13', 'S14'], [], ['S15']][i] }), ...walls(st.model, { ox: GX, oy: GY, accent: ['VB2'] }), ...refDots(st, { ox: GX, oy: GY }), ...segArrows(st, { ox: GX, oy: GY })],
  })),
};

// ---------- 그림 3: 기준점이 넘어가는 예 ----------
const B = S.chainB, B2 = S.chainB2;
const sB = B.states[3], sB2 = B2.states[3], sB0 = B.states[2];
const fullLabels = (st) => st.full.faces.map((f) => {
  const c = f.outer.reduce((a, p) => add(a, mul(p, 1 / f.outer.length)), [0, 0]);
  return { kind: 'text', at: [r2(c[0] + OX), r2(c[1] + OY - 1.6)], text: `전체: ${f.space}`, size: 's', role: f.space.startsWith('충돌') || f.space === '이름 없음' ? 'accent' : undefined };
});
const lbl = (L) => L.map(([x, y, t, a]) => ({ kind: 'text', at: [r2(x + OX), r2(y + OY)], text: t, size: 's', ...(a ? { role: 'accent' } : {}) }));
const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 5. 벽을 크게 옮겨 기준점이 다른 face 로 넘어가는 예(chainB). 점은 기준점, 위 글자는 국소 편집이 따라간 ID, 아래 "전체:" 글자는 원본에서 전체를 다시 계산해 기준점으로 붙인 ID 다. (a) 쪼갠 직후: S1 기준점 (3, 3), S2 기준점 (8, 3). (b) 칸막이를 x 6 에서 2 로 옮긴다. 국소 편집은 위상이 그대로라 왼쪽 face 를 계속 S1 로 본다. 그러나 S1 의 기준점 (3, 3)은 이제 오른쪽 face 에 있어, 전체 재계산은 오른쪽을 "충돌(S1·S2)", 왼쪽을 "이름 없음"으로 낸다. 두 결과가 갈리는 이 순간이 알림 시점이다. (c) 알림 뒤 S1 의 기준점을 자기 face 의 안쪽 점 (1, 3)으로 다시 놓으면 두 결과가 다시 같다. 근거 C4, C20, C24.`,
  panels: [
    { title: '쪼갠 직후', width: PW, height: PH, shapes: [...faceShapes(sB0, { ox: OX, oy: OY }), ...walls(sB0.model, { ox: OX, oy: OY, accent: ['VB1'] }), ...refDots(sB0, { ox: OX, oy: OY }), ...fullLabels(sB0)] },
    { title: '크게 옮김: 결과가 갈림', width: PW, height: PH, shapes: [...faceShapes(sB, { ox: OX, oy: OY, label: false }), ...walls(sB.model, { ox: OX, oy: OY, accent: ['W5', 'VB1'] }), ...sB.model.spaces.map((s) => ({ kind: 'dot', at: [r2(s.at[0] + OX), r2(s.at[1] + OY)], text: s.id })), ...lbl([[1, 5.4, '국소'], [1, 4.85, 'S1'], [6, 5.2, '국소 S2'], [1, 1.6, '전체', 1], [1, 1.0, '이름', 1], [1, 0.5, '없음', 1], [6, 1.2, `전체: ${sB.full.faces.find((f) => f.space.startsWith('충돌')).space}`, 1]])] },
    { title: '알림 → 기준점 다시 놓음', width: PW, height: PH, shapes: [...faceShapes(sB2, { ox: OX, oy: OY, label: false }), ...walls(sB2.model, { ox: OX, oy: OY, accent: ['W5', 'VB1'] }), ...sB2.model.spaces.map((s) => ({ kind: 'dot', at: [r2(s.at[0] + OX), r2(s.at[1] + OY)], text: s.id })), { kind: 'dot', at: [3 + OX, 3 + OY] }, { kind: 'arrow', points: [[2.85 + OX, 3 + OY], [1.25 + OX, 3 + OY]], role: 'accent' }, ...lbl([[1, 5.4, '국소'], [1, 4.85, 'S1'], [6, 5.2, '국소 S2'], [1, 1.6, '전체'], [1, 1.0, 'S1'], [6, 1.2, '전체: S2']])] },
  ],
};

// ---------- 그림 4: 계보, ID 규칙 세 읽기 ----------
const steps = ['처음', 'W5 세움', 'VB1 긋기', '옮기기', 'VB1 지우기', 'W5 지움'];
const rowsR = [
  ['제안(위상)', A.states.map((s, i) => (i ? s.readings.proposal : ['S0']))],
  ['기하(글자 그대로)', A.states.map((s, i) => (i ? s.readings.geometric.map((x) => x.replace('*', '')) : ['S0']))],
  ['기준점만', A.states.map((s, i) => (i ? s.readings.refOnly.map((x) => x.replace('이름 없음', '?').replace(/충돌\((.*)\)/, '충돌')) : ['S0']))],
];
const CW = 3.4, RH = 2.6, X0 = 6.0;
const lin = [];
rowsR.forEach(([nm, cols], r) => {
  const y = 7.2 - r * RH;
  lin.push({ kind: 'text', at: [0.1, y], text: nm, size: 's', anchor: 'start' });
  cols.forEach((ids, c) => {
    const x = X0 + c * CW;
    const changed = c > 0 && ids.join() !== cols[c - 1].join();
    lin.push({ kind: 'polygon', points: [[x - 1.35, y - 0.55], [x + 1.35, y - 0.55], [x + 1.35, y + 0.55], [x - 1.35, y + 0.55]], role: ids.some((t) => t === '?' || t === '충돌') ? 'accent' : changed ? 'zone' : 'mass' });
    lin.push({ kind: 'text', at: [x, y - 0.12], text: ids.join('·'), size: 's' });
    if (c > 0) lin.push({ kind: 'arrow', points: [[x - CW + 1.4, y], [x - 1.4, y]], role: 'note' });
  });
});
steps.forEach((s, c) => lin.push({ kind: 'text', at: [X0 + c * CW, 8.6], text: s, size: 's' }));
const F4 = {
  id: 'F4', view: 'diagram', wide: true,
  caption: '그림 4. 같은 다섯 연산(그림 1·2)에 ID 규칙을 세 가지로 읽어 적용한 계보. 상자 하나가 그 상태의 실 ID 이고, 파란 상자는 ID 가 바뀐 곳, 굵은 파란 테는 ID 가 깨진 곳(? = 이름 없음, 충돌 = 한 face 에 기준점 둘)이다. 제안(위상): face 가 쪼개지거나 합쳐질 때만 새 ID. 가상 경계를 긋고 지우면 S0 → S1·S2 → S3 이 되고, 옮기기와 안테나는 ID 를 흔들지 않는다. 기하(ADR-0012 "모양이 바뀐 공간은 항상 새 ID"를 축 윤곽의 좌표로 읽음): 옮기기만으로 S1·S2 가 S3·S4 로 바뀐다. 기준점만(D-016 만, 액션이 기준점을 고치지 않음): 쪼갠 뒤 한쪽은 옛 S0 를 그대로 쓰고 다른 쪽은 이름이 없으며, 합치면 기준점 둘이 한 face 에 들어 충돌한다. 결과는 results.json 의 readings. 근거 C4~C8, C20.',
  width: 24.6, height: 9.4, shapes: lin,
};

// ---------- 그림 5: ㄱ자 복도의 안쪽 점 ----------
const C = S.chainC, sc = C.states[1], Lc = I.find((r) => r.id === 'L');
const F6 = {
  id: 'F6', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 6. 쪼개기가 ㄱ자 실을 만들 때 새 기준점(chainC). (a) S0 에 꺾인 벽 W6(K2→C→E)을 세운다(흐린 선이 세울 벽). (b) face 가 복도(ㄱ자, ${fmt(Lc.area)}㎡)와 방(8 × 4.5)으로 쪼개져 새 ID S1·S2 를 받는다. 방은 무게중심 (6, 2.25)이 안에 있어 그대로 기준점이 된다. 복도의 무게중심 g (${Lc.g.join(', ')})는 방 안에 떨어진다(face 밖). 제안 규칙은 복도 안에서 벽에서 가장 먼 자리 가운데 g 에 가장 가까운 점 P (${Lc.m0.at.join(', ')}, 여유 ${fmt(Lc.m0.clear)}m, 원)를 쓴다. 비교: JTS 식 주사선 점 s (${Lc.scan.at.join(', ')}, 여유 ${fmt(Lc.scan.clear)}m). 근거 C4, C16, C17, C22.`,
  panels: [
    { title: '꺾인 벽 W6 세우기 전', width: PW, height: PH, shapes: [...faceShapes(C.states[0], { ox: OX, oy: OY }), ...walls(C.states[0].model, { ox: OX, oy: OY }), ...walls(sc.model, { ox: OX, oy: OY, ghost: true }).filter((s) => s.role === 'ghost' && s.points.some((p) => p[0] > 2 + OX - 0.2 && p[0] < 2 + OX + 0.2 || Math.abs(p[1] - (4.5 + OY)) < 0.2)), ...refDots(C.states[0], { ox: OX, oy: OY })] },
    { title: '쪼갠 뒤: 복도의 g 는 밖', width: PW, height: PH, shapes: [
      ...faceShapes(sc, { ox: OX, oy: OY, zone: ['S1'], label: false }),
      ...walls(sc.model, { ox: OX, oy: OY, accent: ['W6'] }),
      { kind: 'circle', at: [Lc.m0.at[0] + OX, Lc.m0.at[1] + OY], r: Lc.m0.clear, role: 'note' },
      { kind: 'dot', at: [r2(Lc.g[0] + OX), r2(Lc.g[1] + OY)], text: 'g' },
      { kind: 'dot', at: [r2(Lc.m0.at[0] + OX), r2(Lc.m0.at[1] + OY)], text: 'P' },
      { kind: 'dot', at: [Lc.scan.at[0] + OX, Lc.scan.at[1] + OY], text: 's' },
      { kind: 'dot', at: [6 + OX, 2.25 + OY] },
      { kind: 'text', at: [6 + OX, 1.3 + OY], text: 'S2 방', size: 's' },
      { kind: 'text', at: [6 + OX, 5.05 + OY], text: 'S1 복도', size: 's', role: 'accent' },
    ] },
  ],
};

// ---------- 그림 6: 원호 띠 ----------
const t2 = I.find((r) => r.id === 't2'), uu = I.find((r) => r.id === 'u');
const AO = [25, 2.5], AT = (p) => [r2(p[0] + AO[0]), r2(p[1] + AO[1])];
const band = (c, poly) => [
  { kind: 'polygon', points: poly.map(AT), role: 'space' },
  { kind: 'polyline', points: [...poly, poly[0]].map(AT), role: 'beyond' },
  { kind: 'dot', at: AT(c.g) },
  { kind: 'text', at: AT([c.g[0] + 4.5, c.gInside ? c.g[1] - 2.6 : c.g[1]]), text: `g ${c.gInside ? '안' : '밖'}`, size: 's' },
  { kind: 'circle', at: AT(c.m05.at), r: c.m05.clear, role: 'note' },
  { kind: 'dot', at: AT(c.m05.at), text: 'P' },
  { kind: 'dot', at: AT(c.scan.at), text: 's' },
  { kind: 'dot', at: AT([0, 0]), text: '중심' },
];
const F7 = {
  id: 'F7', view: 'plan', units: 'm', wide: true,
  caption: `그림 7. 원호 띠 실의 안쪽 점(원호는 2° 마다 꺾은 폴리라인으로 근사, 같은 축척). (a) T2 의 80° 띠(r 19~23, #40): 무게중심 g (0, ${t2.g[1]})는 face 안이지만 안쪽 벽 축에서 ${fmt(t2.gClear)}m 뿐이다. 벽 두께 반 0.1 을 빼면 안목에서 0.29m 다. 여유 0.5m 를 요구하면 P (${t2.m05.at.join(', ')}, 여유 ${fmt(t2.m05.clear)}m)가 된다. (b) 같은 띠를 180° 로 늘린 변형: g (0, ${uu.g[1]})가 띠 밖, 원호 중심 쪽에 떨어진다. 제안 규칙은 띠 가운데 원 위의 P (${uu.m05.at.join(', ')})를 고른다. 주사선 점 s 는 두 경우 모두 좌우 대칭의 동률을 왼쪽으로 깨서 한쪽 끝으로 치우친다. 근거 C16, C17, C19, C23.`,
  panels: [
    { title: 'T2 80° 띠: g 는 안, 여유 0.39', width: 50, height: 29, shapes: band(t2, arcBand(19, 23, 50, 130)) },
    { title: '180° 띠(변형): g 는 밖', width: 50, height: 29, shapes: band(uu, arcBand(19, 23, 0, 180)) },
  ],
};

// ---------- 표 ----------
const yes = (b) => (b ? '같음' : '다름');
const cmpRows = [];
for (const [k, c] of Object.entries(S)) for (const st of c.states.slice(1)) cmpRows.push([
  c.name, st.title, `${st.touched.he}${st.touched.fc ? ` + face 칸 ${st.touched.fc}` : ''}${st.touched.v ? ` (꼭짓점 ${st.touched.v} 좌표만)` : ''} / ${st.touched.totalHe}`,
  `${yes(st.cmp.faces)} · ${yes(st.cmp.areas)} · ${yes(st.cmp.adjacency)} · ${yes(st.cmp.ids)}`,
  st.local.faces.map((f) => `${f.space} ${fmt(f.area)}`).join(', '),
  (st.notes || []).join(' / ') || '-',
]);
const tableCmp = {
  caption: '표 2. 국소 편집과 전체 재계산의 대조(edits.mjs → results.json). 고친 half-edge 는 연결(next·prev·twin)을 고치거나 새로 만들거나 지운 수 + face 칸만 바꾼 수 / 편집 뒤 전체 수. 대조는 face(바깥 경계 다각형, 한 직선 위 꼭짓점 지움) · 면적 · 인접(실 쌍, 경유 요소, 통행) · 실 ID 순',
  head: ['계열', '연산', '고친 half-edge / 전체', '국소 = 전체 (face · 면적 · 인접 · ID)', '실과 축 면적(㎡)', '기준점·알림'],
  rows: cmpRows,
};
const readRows = A.states.slice(1).map((st, i) => [steps[i + 1], st.readings.proposal.join('·'), st.readings.geometric.join('·'), st.readings.refOnly.join('·')]);
const tableRead = {
  caption: '표 3. 그림 1 의 다섯 연산에 ID 규칙 세 읽기를 적용한 결과(results.json 의 readings). * 는 기하 읽기가 새로 매긴 ID. 기준점만 읽기는 액션이 기준점을 고치지 않고 연산 전 기준점으로 전체를 다시 계산한 것',
  head: ['연산', '제안(위상): face 수가 바뀔 때만 새 ID', '기하: 축 윤곽 좌표가 바뀌면 새 ID', '기준점만(D-016 만)'],
  rows: readRows,
};
const tableInner = {
  caption: '표 4. 안쪽 점 규칙 비교(edits.mjs 의 innerCases). 여유는 점에서 face 경계(축)까지의 최소 거리(m). 가장 깊은 자리는 격자 h(직선 실 0.05, 원호 띠 0.1)로 찾았다. 원호 띠는 폴리라인 근사이고 괄호는 원호 공식의 정확한 무게중심',
  head: ['실', '축 면적(㎡)', '무게중심 g (여유)', '규칙 m = 0 (ADR-0024 글자대로)', '규칙 m = 0.5 (제안)', 'JTS 식 주사선 점 (여유)'],
  rows: I.map((r) => [r.name, fmt(r.area), `(${r.g.join(', ')}) ${r.gInside ? `안, ${fmt(r.gClear)}` : '밖'}${r.exactG ? ` [정확 y ${r.exactG[1]}]` : ''}`, `${r.m0.rule}: (${r.m0.at.join(', ')}), ${fmt(r.m0.clear)}`, `${r.m05.rule}: (${r.m05.at.join(', ')}), ${fmt(r.m05.clear)}`, `(${r.scan.at.join(', ')}), ${fmt(r.scan.clear)}`]),
};

// ---------- data.json ----------
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const tables = { cmp: tableCmp, read: tableRead, inner: tableInner };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : b));
const all = Object.values(S).flatMap((c) => c.states.slice(1));
const fill = (x) => x.replace('{{nOps}}', String(all.length)).replace('{{nSame}}', String(all.filter((s) => s.cmp.faces && s.cmp.areas && s.cmp.adjacency && s.cmp.ids).length));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract);
const data = { ...art, figures: [F1, F2, F3, F4, F5, F6, F7] };
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('상태', all.length, '같음', all.filter((s) => s.cmp.faces && s.cmp.areas && s.cmp.adjacency && s.cmp.ids).length);
