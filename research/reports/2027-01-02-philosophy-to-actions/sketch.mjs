// #199 빈칸 있는 말 셋 × 안 셋. 같은 매스(#172 B3 근생, #183 이 고정한 것)에 겉의 조작만 바꿔 그린다.
// 도구는 #183 의 face.mjs(덩어리), draw.mjs(등각, 보이는 면만)를 그대로 쓴다. 치수는 예시값(추정).
import { B3, GEOM, VARIANTS } from '../2027-01-01-facade-as-mass-operation/variants.mjs';
import { M, front, win, Zt } from '../2027-01-01-facade-as-mass-operation/face.mjs';
import { drawStep, panelsFigure } from '../2027-01-01-facade-as-mass-operation/draw.mjs';

const S = B3.storeys, { X0, X1, Y0, BAYS, BW } = GEOM;
const floors = S.map((s) => ({ z0: s.z0, z1: s.z1, y1: s.r.y1 }));
const bay = (i) => [X0 + i * BW, X0 + (i + 1) * BW];
const base = (o = {}) => front({ x0: X0, x1: X1, y0: o.y0 ?? Y0, floors: o.floors ?? floors, bays: BAYS, T: o.T ?? 0.3, open: o.open ?? win() });
const V = (k) => VARIANTS.find((v) => v.key === k);
const top = S.at(-1);

// 안마다: 이름, 빈칸에 넣은 값(자리 · 액션 · 값), 덩어리
export const SKETCH = {
  H20: { title: '"늘 더하라"(라카톤 & 바살)', blank: '자리 · 값', fixed: '액션: 빼지 않고 더한다', plans: [
    { name: '겹방 2.4 m', fill: '자리 = 옆면(2~4층), 액션 = 겹방 두르기, 값 = 2.4 m 층마다', solids: () => V('겹방').solids() },
    { name: '발코니 띠 1.5 m', fill: '자리 = 바닥판(2~4층 전체 폭), 액션 = 바닥판 내밀기, 값 = 1.5 m 같게', solids: () => [...base(), ...Zt(S.slice(1).map((s) => M(X0, Y0 - 1.5, X1, Y0, s.z0 - 0.25, s.z0)))] },
    { name: '지붕 위 한 층', fill: '자리 = 지붕 면, 액션 = 한 층 보태기(기단과 탑), 값 = 3.2 m, 앞에서 2 m 물림', solids: () => [...base(), ...Zt([M(X0 + 1, Y0 + 2, X1 - 1, top.r.y1 - 0.5, top.z1, top.z1 + 3.2)])] },
  ] },
  H14: { title: '"빛 없이는 방이 아니다"(칸)', blank: '액션 · 값', fixed: '자리: 실(칸마다 하나)', plans: [
    { name: '칸 가득 창', fill: '액션 = 창 뚫기(크게 열기), 값 = 칸 폭 − 0.6 m × 2.6 m', solids: () => base({ open: (k, i, bx0, bx1, z0) => (k === 0 ? win()(k, i, bx0, bx1, z0) : { u0: bx0 + 0.3, u1: bx1 - 0.3, v0: z0 + 0.5, v1: z0 + 3.1, d: 0.15, tone: 'zone' }) }) },
    { name: '깊은 창 0.7 m', fill: '액션 = 창 물리기, 값 = 0.7 m(벽을 0.8 m 로)', solids: () => V('물리기').solids() },
    { name: '높은 띠창', fill: '액션 = 창 뚫기(층마다 한 줄), 값 = 칸 폭 × 0.9 m, 창대 2.3 m', solids: () => base({ open: (k, i, bx0, bx1, z0) => (k === 0 ? win()(k, i, bx0, bx1, z0) : { u0: bx0 + 0.1, u1: bx1 - 0.1, v0: z0 + 2.3, v1: z0 + 3.2, d: 0.15, tone: 'zone' }) }) },
  ] },
  H6: { title: '"빛 아래 모인 덩어리의 놀이"(르 코르뷔지에)', blank: '자리 · 값', fixed: '액션: 덩어리를 더하고 빼고 옮긴다', plans: [
    { name: '칸 파기(빼기)', fill: '자리 = 칸(2~4층 바둑판), 액션 = 칸 파기, 값 = 1.8 m', solids: () => V('로지아').solids() },
    { name: '상자 덧붙이기(더하기)', fill: '자리 = 옆면(3층 가운데 두 칸), 액션 = 덧붙이기, 값 = 2.0 m', solids: () => [...base(), ...Zt([M(bay(1)[0], Y0 - 2.0, bay(2)[1], Y0, S[2].z0, S[2].z1)])] },
    { name: '꼭대기 물러나기(옮기기)', fill: '자리 = 층 켜(4층), 액션 = 물러나기, 값 = 2.4 m', solids: () => [...base({ floors: floors.slice(0, -1) }), ...Zt(base({ floors: floors.slice(-1), y0: Y0 + 2.4 }))] },
  ] },
};

export function sketchFigures(cl) {
  const out = {};
  Object.entries(SKETCH).forEach(([id, s], n) => {
    const steps = [{ title: '같은 매스(B3)', shapes: drawStep({ solids: base() }) }, ...s.plans.map((p) => ({ title: p.name, shapes: drawStep({ solids: p.solids(), ghost: null }) }))];
    const fid = `F${3 + n}`;
    out[fid] = panelsFigure(fid, steps, `${s.title} 의 빈칸(${s.blank})을 채운 안 셋. ${s.fixed}은 말에 있고 나머지는 사전의 후보에서 골랐다. ${s.plans.map((p, i) => `(${String.fromCharCode(98 + i)}) ${p.fill}`).join('. ')}. 매스는 #172 의 B3 근생을 #183 이 고정한 그대로이고, 바뀐 것만 파랑이다. 치수는 예시값이다 [${cl.b3}].`);
  });
  return out;
}
