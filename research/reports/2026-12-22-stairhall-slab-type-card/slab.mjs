// #93 계단실형 판을 원문 면적 + 어림 치수로 다시 그리고, #89 form.mjs 와 #90 axes.mjs 로 다시 매긴다. 엔진 코드가 아니다(0단계).
import { read, rect, area, r1, r2, T } from '../2026-12-19-form-type-axes/form.mjs';
import { evaluate } from '../2026-12-19-function-type-axes/axes.mjs';
export { T, r1, r2, area };

// 한 사례의 치수. 계단실 깊이 ds = (계단실 몫 × 2) ÷ 계단실 폭. 세대 폭 W 는 원문 전용면적이 맞도록 푼다.
// 세대는 ㄱ자다: 뒤쪽은 폭 W, 앞쪽은 계단실 앞까지 s/2 만큼 더 넓다. out = 계단실이 뒷면 밖으로 나온 길이
export function dims(c, out = 0) {
  const s = c.est.s, D = c.est.D;
  const ds = c.est.ds ?? Math.min((2 * c.src.stairShare) / s, D);
  const yb = D - ds + out; // 계단실 앞면(층계참 앞) y
  const W = (c.src.area - (s / 2) * yb) / D;
  const floors = c.src.floors ?? c.est.floors;
  return { s, D, ds, yb, W, floors, fh: c.est.fh, pitch: 2 * W + s, lift: !!c.est.lift, out };
}

// 동 평면: 계단실 조각 n 개
export function slabPlan(c, n = c.est.n, out = 0) {
  const g = dims(c, out), { s, D, yb, W } = g, land = g.lift ? 1.5 : 1.4;
  const p = { id: `${c.id}-${n}-${out}`, fh: g.fh, floors: g.floors, unitFloors: 1, rooms: [], doors: [] };
  for (let k = 0; k < n; k++) {
    const x = k * g.pitch;
    p.rooms.push({ id: `세대${2 * k + 1}`, use: '세대', poly: [[x, 0], [x + W + s / 2, 0], [x + W + s / 2, yb], [x + W, yb], [x + W, D], [x, D]] });
    p.rooms.push({ id: `세대${2 * k + 2}`, use: '세대', poly: [[x + W + s / 2, 0], [x + 2 * W + s, 0], [x + 2 * W + s, D], [x + W + s, D], [x + W + s, yb], [x + W + s / 2, yb]] });
    p.rooms.push({ id: `참${k + 1}`, use: '홀', poly: rect(x + W, yb, x + W + s, yb + land) });
    if (g.lift) {
      p.rooms.push({ id: `계단${k + 1}`, use: '계단실', poly: rect(x + W, yb + land, x + W + 2.6, D + out) });
      p.rooms.push({ id: `승강${k + 1}`, use: '승강로', poly: rect(x + W + 2.6, yb + land, x + W + s, D + out) });
      p.doors.push({ at: [x + W + 1.3, yb + land] }, { at: [x + W + 3.6, yb + land] });
    } else {
      p.rooms.push({ id: `계단${k + 1}`, use: '계단실', poly: rect(x + W, yb + land, x + W + s, D + out) });
      p.doors.push({ at: [x + W + s / 2, yb + land] });
    }
    p.doors.push({ at: [x + W, yb + land / 2], unit: true }, { at: [x + W + s, yb + land / 2], unit: true });
  }
  return p;
}

// 기능 축용 요구 그래프(#65 칸 + #90 시험 칸). 원문에 실 목록이 없으므로 세대는 한 점이다.
// 그래서 방구성·길목은 계산하지 않고 null(자료 없음)로 둔다. op·time 은 원문에 없어 넣지 않는다.
export function reqGraph(c) {
  const g = dims(c);
  const share = 2 * g.floors; // 한 계단실을 함께 쓰는 세대 수(층마다 둘 × 층수)
  return {
    nodes: [
      { id: '세대', use: '거실', area: [c.src.area * 0.9, c.src.area * 1.1], fn: ['취침', '거실', '식사', '조리', '위생'], share: 1, who: ['안사람'] },
      { id: '계단실', use: '계단실', area: [8, 25], fn: ['계단'], share, who: ['안사람'] },
    ],
    edges: [
      { a: '외부', b: '계단실', kind: '통행', str: '필수' },
      { a: '계단실', b: '세대', kind: '통행', str: '필수' },
    ],
  };
}
export function rateB(c) {
  const f = read(slabPlan(c));
  const fn = evaluate(reqGraph(c));
  fn.방구성 = null; fn.길목 = null; // 세대 안 실 목록이 원문에 없다
  return { f, v: { ...f.v, ...fn } };
}
