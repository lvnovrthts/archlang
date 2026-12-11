#!/usr/bin/env node
// #42 피난 방향 규칙(초안 E1~E5)의 최소 계산. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 계산이다.
// 입력: #29 plan.json 형식의 평면(벽·개구부·문·실 윤곽). #38 DCEL 이 주는 것 중 "문 변의 양쪽 face" 만 쓴다:
//   여기서는 문 개구부 가운데에서 벽 법선 양쪽으로 한 점씩 찍어 어느 실 윤곽에 드는지로 face 를 정한다(#38 의 twin face 와 같은 답).
// 계산: 목표 face(바깥 face) 에서 통행 가능 변(문)을 건너는 너비 우선 탐색으로 통행 깊이 d → 문마다 d 가 큰 쪽에서 작은 쪽이 피난 방향
//   → 여는 쪽 = d 가 작은 face(밀어서 나간다). d 가 같으면 '미정'.
export const OUT = '외부';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => mul(a, 1 / len(a));

export function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// 평면 모델: { walls: [{id, path:[a,b], t}], openings: [{id, host, s, w, kind:'door'|'window', door}], spaces: [{id, outline}] }
export function wallFrame(w) {
  const [a, b] = w.path;
  const u = unit(sub(b, a));
  return { a, b, u, n: [-u[1], u[0]] }; // n = 경로 왼쪽
}
export const at = (w, s, d = 0) => {
  const { a, u, n } = wallFrame(w);
  return add(add(a, mul(u, s)), mul(n, d));
};

function faceAt(model, p) {
  const sp = model.spaces.find((s) => inPoly(p, s.outline));
  return sp ? sp.id : OUT;
}

// 문 변의 양쪽 face: left = 경로 왼쪽(+n), right = 오른쪽(-n)
export function doorFaces(model) {
  return model.openings.filter((o) => o.kind === 'door').map((o) => {
    const w = model.walls.find((x) => x.id === o.host);
    const m = o.s + o.w / 2;
    return { id: o.door, opening: o.id, host: w.id, left: faceAt(model, at(w, m, w.t / 2 + 0.2)), right: faceAt(model, at(w, m, -(w.t / 2 + 0.2))) };
  });
}

// E1 통행 깊이: 목표 face 들에서 문 변을 건너는 너비 우선 탐색
export function depths(model, targets = [OUT]) {
  const doors = doorFaces(model);
  const d = Object.fromEntries(targets.map((t) => [t, 0]));
  const q = [...targets];
  while (q.length) {
    const f = q.shift();
    for (const e of doors) {
      const g = e.left === f ? e.right : e.right === f ? e.left : null;
      if (g !== null && d[g] === undefined) { d[g] = d[f] + 1; q.push(g); }
    }
  }
  return d;
}

// E2~E3 여는 쪽: d 가 작은 face 쪽으로 연다. 같으면 미정
export function egress(model, targets = [OUT]) {
  const d = depths(model, targets);
  return doorFaces(model).map((e) => {
    const dl = d[e.left] ?? Infinity, dr = d[e.right] ?? Infinity;
    const openTo = dl < dr ? e.left : dr < dl ? e.right : null;
    const from = openTo === null ? null : openTo === e.left ? e.right : e.left;
    return { ...e, dLeft: dl, dRight: dr, from, openTo, side: openTo === null ? null : openTo === e.left ? 1 : -1 };
  });
}

// #29 plan.json → 평면 모델
export function fromPlan(plan) {
  const E = Object.fromEntries(plan.elements.map((e) => [e.id, e]));
  const v = (e, k) => e.params?.[k]?.v;
  const walls = plan.elements.filter((e) => e.type === 'wall').map((e) => ({ id: e.id, path: v(e, 'path'), t: v(e, 'thickness') ?? 0.2 }));
  const fillers = plan.elements.filter((e) => e.type === 'door' || e.type === 'window');
  const openings = plan.elements.filter((e) => e.type === 'opening').map((e) => {
    const f = fillers.find((x) => v(x, 'host_opening') === e.id);
    return { id: e.id, host: v(e, 'host'), s: v(e, 's'), w: v(e, 'width'), kind: f?.type ?? 'void', door: f?.type === 'door' ? f.id : null, facing: f ? v(f, 'facing') : null };
  });
  const spaces = plan.elements.filter((e) => e.type === 'space').map((e) => ({ id: e.id, outline: v(e, 'outline') }));
  const columns = plan.elements.filter((e) => e.type === 'column').map((e) => {
    const g = E[v(E.C1A, 'grid')];
    const ua = Object.fromEntries(v(g, 'u_axes').map((a) => [a.tag, a.at])), va = Object.fromEntries(v(g, 'v_axes').map((a) => [a.tag, a.at]));
    const [ut, vt] = v(e, 'at');
    return { id: e.id, at: [ua[ut], va[vt]], b: v(E.C1A, 'b') };
  });
  return { walls, openings, spaces, columns };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync } = await import('node:fs');
  const plan = JSON.parse(readFileSync(new URL('../2026-12-09-two-room-plan-section/plan.json', import.meta.url), 'utf8'));
  const m = fromPlan(plan);
  console.log('깊이', depths(m));
  console.table(egress(m));
}
