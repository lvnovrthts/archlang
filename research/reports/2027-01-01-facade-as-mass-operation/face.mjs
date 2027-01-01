// #183 겉의 조작을 덩어리로 만드는 도구. 좌표 x 동쪽, y 북쪽, z 위, 단위 m. 길(앞면)은 남쪽 y = y0 이고 밖은 −y.
// 깊이 d 의 부호(#191 의 제안): 물림(안쪽) +, 내밈(밖) −. 치수는 모두 예시값이다(추정).
import { prism, xprism, FH } from './mass.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** 상자: 평면 [x0, x1] × [y0, y1], 높이 [z0, z1] (m) */
export const M = (x0, y0, x1, y1, z0, z1, o = {}) => prism(rect(r3(x0), r3(y0), r3(x1), r3(y1)), z0 / FH, z1 / FH, o);
/** 임의 평면 윤곽(반시계)의 각기둥, 높이 [z0, z1] (m) */
export const Pz = (poly, z0, z1, o = {}) => prism(poly, z0 / FH, z1 / FH, o);
export const Zt = (list, tone = 'zone') => list.map((s) => ({ ...s, tone }));

/**
 * 앞면(남쪽)을 가진 한 층 덩어리들. 앞 켜 T 안에서 칸마다 창(구멍)을 물린다.
 * floors: [{ z0, z1, y1 }] (층마다 뒤 끝 y1), bays: 칸 수, open(k, i, bx0, bx1, z0, z1) → { u0, u1, v0, v1, d, tone } 또는 null
 */
export function front({ x0, x1, y0, floors, bays, T = 0.3, open = () => null }) {
  const out = [], bw = (x1 - x0) / bays;
  floors.forEach((f, k) => {
    out.push(M(x0, y0 + T, x1, f.y1, f.z0, f.z1));
    for (let i = 0; i < bays; i++) {
      const bx0 = x0 + i * bw, bx1 = bx0 + bw, o = open(k, i, bx0, bx1, f.z0, f.z1);
      if (!o) { out.push(M(bx0, y0, bx1, y0 + T, f.z0, f.z1)); continue; }
      const P = (a, b, c, d) => { if (b - a > 1e-3 && d - c > 1e-3) out.push(M(a, y0, b, y0 + T, c, d)); };
      P(bx0, o.u0, f.z0, f.z1); P(o.u1, bx1, f.z0, f.z1); P(o.u0, o.u1, f.z0, o.v0); P(o.u0, o.u1, o.v1, f.z1);
      if (o.d < T - 1e-3) out.push(M(o.u0, y0 + o.d, o.u1, y0 + T, o.v0, o.v1, { tone: o.tone ?? 'mass' }));
    }
  });
  return out;
}
/** 보통 창: 칸 가운데 폭 w, 창대 s, 높이 h. 1층은 가게 창(넓고 낮은 창대) */
export const win = ({ w = 2.1, s = 0.9, h = 1.9, gw = 0.5, gs = 0.3, gh = 2.7, d = 0.15, tone } = {}) => (k, i, bx0, bx1, z0) => {
  const c = (bx0 + bx1) / 2, ww = k === 0 ? bx1 - bx0 - 2 * gw : w, ss = k === 0 ? gs : s, hh = k === 0 ? gh : h;
  return { u0: c - ww / 2, u1: c + ww / 2, v0: z0 + ss, v1: z0 + ss + hh, d, tone };
};
/** 옆(x)으로 뽑은 단면: profile 은 [y, z] 점, x 폭 [xa, xb] */
export const sideX = (profile, xa, xb, o = {}) => xprism(profile.map(([y, z]) => [xa, y, z]), [xb - xa, 0, 0], o);
/** 세로 단면 꼴의 부푼 창(헤더윅의 랜턴 창을 우리 말로): 앞면 y0 에서 밖으로 e 만큼, 높이 [za, zb] */
export const bulge = (xa, xb, y0, za, zb, e) => { const h = zb - za; return sideX([[y0, za], [y0 - e * 0.55, za + h * 0.22], [y0 - e, za + h * 0.5], [y0 - e * 0.55, za + h * 0.78], [y0, zb]], xa, xb, { tone: 'zone' }); };
