#!/usr/bin/env node
// #55 계보 v2 번역 시험 II: 그림, 표, data.json 을 만든다. 계산은 calc.mjs.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .   → results.json, data.json, index.html
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pattern159, pattern112, eisenmanShift, eisenmanRotate, syntax, openingCenter, OUT, G } from './calc.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (x) => Math.round(x * 100) / 100;

// ---------- 계산 ----------
const A1 = pattern159(), A2 = pattern112(), E1 = eisenmanShift(), E2 = eisenmanRotate();
const SX = { before: syntax(A2[0].read, 'permeability'), after: syntax(A2[2].read, 'permeability'), adj: syntax(A2[2].read, 'adjacency') };
const row = (sx, id) => sx.rows.find((r) => r.id === id);
const nameOf = Object.fromEntries([...A2[0].model.spaces, ...A2[2].model.spaces].map((s) => [s.id, s.name]));
nameOf[OUT] = '외부';
const rankTop = (sx) => sx.rows.filter((r) => r.id !== OUT).sort((a, b) => b.int - a.int)[0];
const results = {
  note: 'calc.mjs + gen.mjs 가 쓴다. 좌표 m, 원점 (0,0). 통행 그래프 = 문·트임이 있는 인접 쌍, 인접 그래프 = 벽을 나누는 모든 쌍. 뿌리 = 외부(carrier).',
  pattern159: A1.map((s) => ({ key: s.key, op: s.op, faces: s.read.faces.map((f) => ({ id: f.id, area: f.area, parent: f.parent })), lit: s.lit, ...(s.fail ? { fail: s.fail } : {}), ...(s.local ? { local: s.local } : {}), ...(s.ok !== undefined ? { allLitTwo: s.ok } : {}) })),
  pattern112: A2.map((s) => ({ key: s.key, op: s.op, faces: s.read.faces.map((f) => ({ id: f.id, name: f.name, area: f.area, parent: f.parent })), ...(s.local ? { local: s.local } : {}), ...(s.offset !== undefined ? { doorAxisOffset: s.offset, sameGraphAsB: s.sameGraph } : {}) })),
  syntax: SX,
  eisenmanShift: E1.map((s) => ({ key: s.key, op: s.op, faces: s.read.faces.map((f) => ({ id: f.id, area: f.area })), ...(s.local ? { local: s.local } : {}), ...(s.gapRef !== undefined ? { gapRef: s.gapRef, gapAbs: s.gapAbs, absFaces: s.absRead.faces.map((f) => ({ id: f.id, area: f.area })) } : {}) })),
  eisenmanRotate: E2.map((s) => ({ key: s.key, op: s.op, nFaces: s.read.faces.length, faces: s.read.faces.map((f) => ({ id: f.id, area: f.area, parent: f.parent })), ...(s.localErr !== undefined ? { localError: s.localErr } : {}), ...(s.coordEnds !== undefined ? { coordinateEnds: s.coordEnds, volumeArea: s.volArea } : {}) })),
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');

// ---------- 그림 도우미 ----------
const O = 1.0;
const T = (p, o = O) => [r2(p[0] + o), r2(p[1] + o)];
const unit = (a) => { const l = Math.hypot(a[0], a[1]); return [a[0] / l, a[1] / l]; };
function rectAlong(A, Bp, h) { const u = unit([Bp[0] - A[0], Bp[1] - A[1]]), n = [-u[1] * h, u[0] * h]; return [[A[0] + n[0], A[1] + n[1]], [Bp[0] + n[0], Bp[1] + n[1]], [Bp[0] - n[0], Bp[1] - n[1]], [A[0] - n[0], A[1] - n[1]]]; }
function wallShapes(m, { accent = [], o = O } = {}) {
  const out = [], V = m.vertices;
  for (const e of m.edges) {
    const pts = e.path.map((v) => V[v]);
    let acc = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const A = pts[i], Bp = pts[i + 1], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), u = unit([Bp[0] - A[0], Bp[1] - A[1]]), at = (s) => [A[0] + u[0] * s, A[1] + u[1] * s];
      const ops = (m.openings ?? []).filter((op) => op.host === e.id).map((op) => [op.s - acc, op.s - acc + op.width, op.fill?.kind]).filter(([s0]) => s0 >= -1e-9 && s0 < L - 1e-9).sort((a, b) => a[0] - b[0]);
      let t0 = 0; const role = accent.includes(e.id) ? 'accent' : 'cut';
      for (const [s0, s1, kind] of ops) {
        if (s0 > t0 + 1e-6) out.push({ kind: 'polygon', points: rectAlong(at(t0), at(s0), 0.1).map((p) => T(p, o)), role });
        if (kind === 'window') out.push({ kind: 'polygon', points: rectAlong(at(s0), at(s1), 0.06).map((p) => T(p, o)), role: 'opening' });
        else out.push({ kind: 'polyline', points: [T(at(s0), o), T(at(s1), o)], role: 'opening' });
        t0 = s1;
      }
      if (L > t0 + 1e-6) out.push({ kind: 'polygon', points: rectAlong(at(t0), at(L), 0.1).map((p) => T(p, o)), role });
      acc += L;
    }
  }
  return out;
}
const cen = (p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
function faceShapes(st, { zone = [], o = O, text = (f) => [f.id], dy = 0 } = {}) {
  const out = [];
  for (const f of st.read.faces) {
    out.push({ kind: 'polygon', role: zone.includes(f.id) ? 'zone' : 'space', points: f.outer.map((p) => T(p, o)) });
    const at = f.at ?? cen(f.outer);
    text(f).filter(Boolean).forEach((t, i) => out.push({ kind: 'text', at: T([at[0], at[1] + dy + 0.35 - i * 0.75], o), text: t, size: 's' }));
  }
  return out;
}
const axisLines = (xs, ys, { o = O, lo = -0.7, hi = 11.5, role = 'axis' } = {}) => [...xs.map((x) => ({ kind: 'polyline', role, points: [T([x, lo], o), T([x, hi], o)] })), ...ys.map((y) => ({ kind: 'polyline', role, points: [T([lo, y], o), T([hi, y], o)] }))];
const cap = (t, x = 6.4, y = 12.55) => ({ kind: 'text', at: [x, y], text: t, size: 's' });
// 45° 빗금(축 정렬 직사각형 face 만): 깊이 n 이면 간격을 1.6/n 로
function hatch(poly, n, o = O) {
  if (!n || !Number.isFinite(n)) return [];
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.min(...xs) + 0.12, x1 = Math.max(...xs) - 0.12, y0 = Math.min(...ys) + 0.12, y1 = Math.max(...ys) - 0.12;
  const gap = 1.6 / n, out = [];
  for (let c = y0 - x1 + gap / 2; c < y1 - x0; c += gap) { // 선 y = x + c
    const pts = [];
    for (const x of [x0, x1]) { const y = x + c; if (y >= y0 - 1e-9 && y <= y1 + 1e-9) pts.push([x, y]); }
    for (const y of [y0, y1]) { const x = y - c; if (x > x0 + 1e-9 && x < x1 - 1e-9) pts.push([x, y]); }
    if (pts.length >= 2) out.push({ kind: 'polyline', role: 'note', points: [T(pts[0], o), T(pts[1], o)] });
  }
  return out;
}

// F1 패턴 159
const litTxt = (st) => (f) => [f.id, `바깥${st.lit[f.id].ext}·빛${st.lit[f.id].lit}`];
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 1. 패턴 159 '모든 방은 두 면에서 빛을' 을 이름 붙은 복합 액션으로 적용한 네 단계(calc.mjs pattern159, results.json). 평면은 3×2 칸(3.6m), 실마다 '바깥' 은 바깥 공간에 닿는 면의 방향 수, '빛' 은 그 가운데 창이 있는 방향 수다(스크립트가 DCEL face 와 창 위치에서 계산한 값). (a) 시작: 실 여섯, 창 없음. (b) 적용 조건(맥락): 바깥 면이 하나뿐인 S2·S5(파란 영역)가 걸린다. (c) 해법 1: 두 실을 합쳐 남북 두 면을 갖는 S7(부모 S2·S5)을 만든다. 국소 편집(face 합치기 ${A1[2].local.merges}번, half-edge ${A1[2].local.he}개)의 결과가 다시 계산한 것과 같다. (d) 해법 2: 바깥 면마다 창(가는 사각형) 하나, 모두 ${A1[3].model.openings.length}개. 모든 실이 두 방향에서 빛을 받는다. 원 패턴의 서술에서 재구성했다. 근거 C1~C4, C36.`,
  panels: A1.map((st, i) => ({
    title: ['시작: 실 6', '적용 조건: 바깥 면 < 2', '합치기: S2 + S5 → S7', '뚫기: 바깥 면마다 창'][i], width: 12.8, height: 9.6,
    shapes: [...faceShapes(st, { zone: i === 1 ? st.fail : i === 2 ? ['S7'] : [], text: litTxt(st) }), ...wallShapes(st.model), ...(i === 2 ? [{ kind: 'polyline', role: 'ghost', points: [T([3.6, 3.6]), T([7.2, 3.6])] }] : []), cap(['바깥 면 1 인 실 둘', 'S2·S5 가 조건에 걸림', '남북 두 면', `모든 실 빛 2`][i], 6.4, 8.95)],
  })),
};

// F2 패턴 112
const dOf = (sx) => (f) => (f.area < 6 ? [`${f.id} 깊이 ${row(sx, f.id).depthFromOut}`] : [f.name ? `${f.id} ${f.name}` : f.id, `깊이 ${row(sx, f.id).depthFromOut}`]);
const sxs = [SX.before, syntax(A2[1].read, 'permeability'), SX.after];
const pathArrows = (m) => {
  const f1 = openingCenter(m, m.openings.find((o) => o.id === 'F1')), i10o = m.openings.find((o) => o.id === 'I10');
  if (!i10o) return [{ kind: 'arrow', role: 'accent', points: [T([f1[0], -0.8]), T([f1[0], 1.0])] }];
  const i10 = openingCenter(m, i10o);
  return [{ kind: 'arrow', role: 'accent', points: [T([f1[0], -0.8]), T([f1[0], 0.75]), T([i10[0], 0.75]), T([i10[0], 2.3])] }];
};
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 2. 패턴 112 '입구 전이 공간' 을 적용한 세 단계(pattern112). 숫자는 외부에서 문을 거쳐 그 실에 이르는 통행 깊이(그림 5 와 같은 계산). (a) 시작: 앞문 F1 이 홀 S2 로 바로 열린다. 홀의 깊이 1. (b) 쪼개기: 벽 V 로 S2 를 현관 S10 과 홀 S11 로 나누고(둘 다 새 ID, 부모 S2), 안문 I10 을 뚫는다. 국소 편집(face 쪼개기 ${A2[1].local.splits}번, half-edge ${A2[1].local.he}개)이 다시 계산한 것과 같다. 홀이 깊이 2 로 한 단계 깊어진다. (c) 방향 바꾸기: 앞문과 안문의 자리(s)만 옮겨 두 문 축이 ${A2[2].offset}m 어긋난다. 길이 꺾이고(화살표) 거리에서 홀이 곧바로 보이지 않는다. 통행 그래프는 (b)와 같다(${A2[2].sameGraph ? '스크립트 확인' : '다름'}). 그래서 깊이와 통합도는 이 변화를 보지 못한다. 근거 C5~C7, C37.`,
  panels: A2.map((st, i) => ({
    title: ['시작: 홀로 바로', '쪼개기: 현관 + 홀', '방향 바꾸기: 문 어긋남'][i], width: 12.8, height: 13.4,
    shapes: [...faceShapes(st, { zone: i === 0 ? ['S2'] : ['S10'], text: dOf(sxs[i]) }), ...wallShapes(st.model, { accent: i >= 1 ? ['V'] : [] }), ...pathArrows(st.model), cap(['홀 깊이 1', '홀 깊이 2', `문 축 어긋남 ${A2[2].offset}m`][i], 6.4, 12.75)],
  })),
};

// F3 아이젠만 이동
const E1d = E1[3];
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 3. 아이젠만의 이동(shift)을 9칸 격자에 적용한 네 단계(eisenmanShift). 일점쇄선은 격자 G1 의 축, 흐린 선은 이전 자리다. (a) 격자 놓기와 벽 세우기: 벽의 끝은 축 교점 이름(x1y0 등)으로 적는다(벽 정의서 v0.5 의 ends). (b) 축 x2 를 7.2 → 8.4 로 옮긴다. 축 교점을 가리키는 벽이 따라오고, 이것은 꼭짓점 ${E1[1].local.moved}개를 옮기는 국소 편집 한 번이다(위상 그대로 ${E1[1].local.kept ? '예' : '아니오'}, 다시 계산한 것과 같음 ${E1[1].local.same ? '예' : '아니오'}). (c) 벽 Y2 만 축 y2 에서 0.6 벗어나게 옮긴다(파란 벽). 끝을 {ref: 축 y2, d: 0.6} 로 적었다(D-033 A′ 꼴, 시험용). (d) 축 y2 를 다시 7.2 → 6.6 으로 옮기면 참조 원본의 벽은 축에서 ${E1d.gapRef} 떨어진 채 따라오고(파란 벽), 좌표로 적은 원본이면 벽이 7.8 에 남아 축과의 거리가 ${E1d.gapAbs} 가 된다(흐린 선). 원 다이어그램을 옮기지 않고 서술에서 재구성했다. 근거 C10~C13, C17, C30, C38.`,
  panels: E1.map((st, i) => ({
    title: ['격자 + 벽(끝 = 축 교점)', '축 x2 이동: 벽이 따라감', '벽 Y2 이동: {ref, d}', '축 y2 이동: ref 는 따라감'][i], width: 12.8, height: 13.4,
    shapes: [
      ...axisLines(st.axes.x, st.axes.y),
      ...(st.ghostX ?? []).map((x) => ({ kind: 'polyline', role: 'ghost', points: [T([x, -0.7]), T([x, 11.5])] })),
      ...(st.ghostY ?? []).map((y) => ({ kind: 'polyline', role: 'ghost', points: [T([-0.7, y]), T([11.5, y])] })),
      ...faceShapes(st, { zone: i === 1 ? ['S2', 'S5', 'S8'] : [], text: (f) => [f.id] }),
      ...wallShapes(st.model, { accent: i >= 2 ? ['Y2'] : [] }),
      ...(i >= 2 ? [{ kind: 'dim', points: [T([10.8, st.axes.y[2]]), T([10.8, st.model.vertices.pL[1]])], offset: 0.7, text: `d ${r2(st.model.vertices.pL[1] - st.axes.y[2])}` }] : []),
      cap(['9칸, 벽 끝 = 축 교점', '꼭짓점 옮기기 한 번', '끝 = 축 y2 + 0.6', `참조: ${E1d.gapRef} / 좌표: ${E1d.gapAbs}`][i], 6.4, 12.75),
    ],
  })),
};

// F4 아이젠만 회전·겹침
const sqShapes = (sq, role = 'axis') => sq.map((p, k) => ({ kind: 'polyline', role, points: [T(p), T(sq[(k + 1) % 4])] }));
const g2Axes = (sq) => { // G2 의 축: 정사각형 변을 양쪽으로 늘인 선
  const out = [];
  for (let k = 0; k < 4; k++) { const a = sq[k], b = sq[(k + 1) % 4], u = unit([b[0] - a[0], b[1] - a[1]]); out.push({ kind: 'polyline', role: 'axis', points: [T([a[0] - u[0] * 1.2, a[1] - u[1] * 1.2]), T([b[0] + u[0] * 1.2, b[1] + u[1] * 1.2])] }); }
  return out;
};
const E2c = E2[2], E2d = E2[3];
const tiny = E2c.read.faces.filter((f) => f.area < 1).length;
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 4. 아이젠만의 회전과 겹침(eisenmanRotate). (a) 격자 G1(9칸, 3.6) 위의 벽과 실 아홉. (b) 격자 G2 를 놓는다: 원점 (5.4, 5.4), 회전 45°, 간격 6(격자 정의서의 rotation 칸). 아직 실체는 없다. (c) 올리기(교차): G2 축 교점을 끝으로 하는 벽 넷을 더한다. 평면화가 교점을 만들어 face 가 ${E2c.read.faces.length}개가 되고(파란 영역 = G2 안), 그 가운데 ${tiny}개는 0.21㎡ 짜리 모서리 조각이다. 부모(G1 의 실, G2 볼륨)는 스크립트가 기준점 포함으로 매겼다. #47 국소 편집으로 벽을 가로지르는 변을 넣으면 오류다('${E2c.localErr}'). (d) 올리기(덮기): G2 안쪽의 G1 벽 조각을 지운다. face ${E2d.read.faces.length}개, G2 볼륨 하나(${r2(E2d.volArea)}㎡). 잘린 G1 벽 끝 ${E2d.coordEnds}개(점)는 G2 변과의 교점인데 지금 원본에는 좌표로만 적힌다. 회전각을 바꾸면 이 끝들은 따라가지 않는다. 하우스 III 의 45° 회전은 기억에 의존한 예시다. 근거 C13~C16, C31, C32, C36, C39.`,
  panels: E2.map((st, i) => ({
    title: ['G1: 9칸', 'G2 놓기: 회전 45°', '올리기(교차)', '올리기(덮기)'][i], width: 12.8, height: 13.4,
    shapes: [
      ...axisLines(G, G, { role: i >= 1 ? 'grid' : 'axis' }),
      ...(i >= 1 ? g2Axes(st.g2) : []),
      ...faceShapes(st, { zone: i >= 2 ? st.read.faces.filter((f) => (f.parent ?? []).includes('V(G2)')).map((f) => f.id) : [], text: (f) => (f.area > 3 ? [f.id] : []) }),
      ...wallShapes(st.model, { accent: i >= 2 ? ['R'] : [] }),
      ...(i === 3 ? E2d.model.edges.filter((e) => e.id !== 'R').flatMap((e) => e.path).map((k) => E2d.model.vertices[k]).filter((p) => !(G.includes(p[0]) && G.includes(p[1]))).map((p) => ({ kind: 'dot', at: T(p), role: 'accent' })) : []),
      cap(['실 9', '질서만: G2', `face ${E2c.read.faces.length} (조각 ${tiny})`, `face ${E2d.read.faces.length}, 잘린 끝 ${E2d.coordEnds}`][i], 6.4, 12.75),
    ],
  })),
};

// F5 깊이: 통행 그래프 vs 인접 그래프, 정당화 그래프
const st112 = A2[2];
const depthPanel = (sx, title, capt) => ({
  title, width: 12.8, height: 13.4,
  shapes: [
    ...st112.read.faces.flatMap((f) => [{ kind: 'polygon', role: 'space', points: f.outer.map((p) => T(p)) }, ...hatch(f.outer, row(sx, f.id).depthFromOut)]),
    ...wallShapes(st112.model),
    ...st112.read.faces.map((f) => ({ kind: 'text', at: T([f.at[0], f.at[1]]), text: `${f.id} · ${row(sx, f.id).depthFromOut}`, size: 's' })),
    cap(capt, 6.4, 12.75),
  ],
});
function justified(sx) {
  const byD = {};
  for (const r of sx.rows) (byD[r.depthFromOut] ||= []).push(r.id);
  const pos = {};
  const maxD = Math.max(...Object.keys(byD).map(Number));
  for (const [d, ids] of Object.entries(byD)) ids.sort().forEach((id, k) => (pos[id] = [r2(1 + ((k + 1) * 10.8) / (ids.length + 1)), r2(1.2 + Number(d) * (10.4 / Math.max(maxD, 1)))]));
  const out = [];
  for (const [a, b] of sx.edges) out.push({ kind: 'polyline', role: 'note', points: [pos[a], pos[b]] });
  for (const [id, p] of Object.entries(pos)) out.push(id === OUT ? { kind: 'circle', role: 'accent', at: p, r: 0.32 } : { kind: 'circle', role: 'mass', at: p, r: 0.22 }, { kind: 'text', at: [p[0] + 0.25, p[1] + 0.55], text: id, size: 's', anchor: 'start' });
  for (let d = 0; d <= maxD; d++) out.push({ kind: 'text', at: [0.3, r2(1.2 + d * (10.4 / Math.max(maxD, 1)))], text: String(d), size: 's' });
  out.push(cap(`깊이 0~${maxD}, 고리 ${sx.rings}`, 6.4, 12.75));
  return out;
}
const F5 = {
  id: 'F5', view: 'plan', units: 'm', wide: true,
  caption: `그림 5. 그림 2 (c) 평면의 깊이를 DCEL 인접에서 계산해 칠했다(syntax). 빗금이 촘촘할수록 외부(뿌리)에서 깊다. 숫자는 실 ID · 깊이. (a) 통행 그래프: 문과 트임이 있는 인접만 잇는다(노드 ${SX.after.k}, 변 ${SX.after.E}, 고리 ${SX.after.rings}). 가장 깊은 실은 ${SX.after.rows.filter((r) => r.depthFromOut === Math.max(...SX.after.rows.map((x) => x.depthFromOut))).map((r) => r.id).join('·')}(깊이 ${Math.max(...SX.after.rows.map((x) => x.depthFromOut))}). (b) 같은 그래프의 정당화 그래프: 외부를 아래에 두고 깊이마다 한 줄. 힐리어의 그림 방식을 우리 데이터로 다시 그렸다. (c) 인접 그래프: 벽을 나누기만 하면 잇는다(변 ${SX.adj.E}). 바깥 벽에 닿은 실은 모두 깊이 1 이 되어 평면의 깊이 구조가 사라진다. 그래서 깊이 기술자는 통행 그래프에서 계산해야 한다. 근거 C18~C20, C26, C40.`,
  panels: [depthPanel(SX.after, '통행 그래프 깊이', '문·트임만 잇는다'), { title: '정당화 그래프(통행)', width: 12.8, height: 13.4, shapes: justified(SX.after) }, depthPanel(SX.adj, '인접 그래프 깊이', '벽을 나누면 잇는다')],
};

// F6 통합도: 전이 전후
const intPanel = (st, sx, title) => {
  const rs = sx.rows.filter((r) => r.id !== OUT).sort((a, b) => b.int - a.int), n = rs.length;
  const cls = Object.fromEntries(rs.map((r, k) => [r.id, k < n / 3 ? 'zone' : k < (2 * n) / 3 ? 'mass' : 'space']));
  return {
    title, width: 12.8, height: 13.4,
    shapes: [
      ...st.read.faces.map((f) => ({ kind: 'polygon', role: cls[f.id], points: f.outer.map((p) => T(p)) })),
      ...wallShapes(st.model),
      ...st.read.faces.flatMap((f) => [...(f.area < 6 ? [{ kind: 'text', at: T([f.at[0], f.at[1]]), text: `${f.id} ${row(sx, f.id).RRA.toFixed(2)}`, size: 's' }] : [{ kind: 'text', at: T([f.at[0], f.at[1] + 0.35]), text: f.id, size: 's' }, { kind: 'text', at: T([f.at[0], f.at[1] - 0.4]), text: `RRA ${row(sx, f.id).RRA.toFixed(2)}`, size: 's' }])]),
      cap(`외부 RRA ${row(sx, OUT).RRA.toFixed(2)} · 가장 통합 ${rankTop(sx).id}`, 6.4, 12.75),
    ],
  };
};
const F6 = {
  id: 'F6', view: 'plan', units: 'm', wide: true,
  caption: `그림 6. 통행 그래프의 통합도를 칠한 평면, 현관 전이 전(a)과 후(b). 각 실에서 다른 모든 노드(외부 포함 k 개)까지의 평균 깊이 MD 를 RA = 2(MD − 1)/(k − 2) 로, 다시 다이아몬드 값 D_k 로 나눠 RRA 를 얻는다(작을수록 통합). 진한 영역이 RRA 가 작은 셋째(가장 통합), 회색 영역이 가운데 셋째, 연한 영역이 가장 분리된 셋째다. 전: k = ${SX.before.k}, D_k = ${SX.before.Dk}, 가장 통합된 실 ${rankTop(SX.before).id}(${nameOf[rankTop(SX.before).id]}, RRA ${rankTop(SX.before).RRA}). 후: k = ${SX.after.k}, D_k = ${SX.after.Dk}, 가장 통합된 실 ${rankTop(SX.after).id}(${nameOf[rankTop(SX.after).id]}, RRA ${rankTop(SX.after).RRA}). 외부의 RRA 는 ${row(SX.before, OUT).RRA} → ${row(SX.after, OUT).RRA} 로 커진다. 집이 거리에서 한 겹 멀어졌다는 뜻이다. D_k 의 닫힌 식은 기억에 의존한 추정이다(C27). 근거 C22~C25, C27, C28, C40.`,
  panels: [intPanel(A2[0], SX.before, '전: 앞문 → 홀'), intPanel(A2[2], SX.after, '후: 현관 전이')],
};

// F7 번역 판정 한눈에
import { ROWS } from './rows.mjs';
const roleOf = { 그대로: 'mass', 우회: 'zone', '못 옮김': 'accent' };
const F7s = [];
const colX = { 알렉산더: 0.3, 아이젠만: 7.1, 힐리어: 13.9 };
const byS = {};
for (const v of ROWS) (byS[v.sys] ||= []).push(v);
for (const [sys, rows] of Object.entries(byS)) {
  F7s.push({ kind: 'text', at: [colX[sys] + 3.2, 21.6], text: sys, size: 'l' });
  rows.forEach((v, k) => {
    const y0 = 19.8 - k * 2.75, x0 = colX[sys];
    F7s.push({ kind: 'polygon', role: roleOf[v.v], points: [[x0, y0 - 1.6], [x0 + 6.4, y0 - 1.6], [x0 + 6.4, y0 + 0.75], [x0, y0 + 0.75]].map((p) => p.map(r2)) });
    F7s.push({ kind: 'text', at: [x0 + 3.2, y0 + 0.1], text: `${v.id} ${v.short}`, size: 's' });
    F7s.push({ kind: 'text', at: [x0 + 3.2, y0 - 0.85], text: v.v === '못 옮김' ? `못 옮김: ${v.missShort}` : v.v === '우회' ? `우회: ${v.missShort}` : '그대로', size: 's' });
  });
}
F7s.push({ kind: 'polygon', role: 'mass', points: [[0.3, 0.4], [1.1, 0.4], [1.1, 1.0], [0.3, 1.0]] }, { kind: 'text', at: [1.4, 0.7], text: '그대로', size: 's', anchor: 'start' });
F7s.push({ kind: 'polygon', role: 'zone', points: [[5, 0.4], [5.8, 0.4], [5.8, 1.0], [5, 1.0]] }, { kind: 'text', at: [6.1, 0.7], text: '우회', size: 's', anchor: 'start' });
F7s.push({ kind: 'polygon', role: 'accent', points: [[9, 0.4], [9.8, 0.4], [9.8, 1.0], [9, 1.0]] }, { kind: 'text', at: [10.1, 0.7], text: '못 옮김', size: 's', anchor: 'start' });
const F7 = {
  id: 'F7', view: 'diagram', units: 'm', wide: true, width: 20.6, height: 22.4,
  caption: '그림 7. 번역 판정 한눈에 보기(표 1 을 그림으로). 상자 하나가 표 1 의 한 행이고, 위에서 아래로 행 순서다. 회색은 그대로 옮겨짐, 파란 채움은 우회해서 옮겨짐(아래 줄 = 빌린 장치), 파란 테두리는 못 옮김(아래 줄 = 빠진 칸)이다. 기하를 만드는 행(해법, 이동, 회전, 투과 그래프)은 모두 그대로이고, 우회와 못 옮김은 언제 거는가(적용 조건), 무엇에 맞춰 놓였나(참조), 결과를 무엇으로 재나(기술자)에 몰려 있다. 근거 C1~C40.',
  shapes: F7s,
};

// ---------- data.json ----------
import { article } from './article.mjs';
const art = article({ A1, A2, E1, E2, SX, row, rankTop, nameOf, ROWS });
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: [F1, F2, F3, F4, F5, F6, F7] }, null, 1) + '\n');
console.log(JSON.stringify({ lit: A1[3].lit, sxAfterTop: rankTop(SX.after), sxBeforeTop: rankTop(SX.before), e1: results.eisenmanShift[1].local, e2: [E2c.read.faces.length, E2d.read.faces.length, E2d.coordEnds] }));
