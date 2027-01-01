// #186 #172 의 B3(압구정 근린생활시설, 땅 284.3 m²)의 보통 매스 안을 단면 조작 넷으로 바꿔 본다.
// 단면은 남북으로 자른다. x 0 = 남쪽 땅 경계(도로 쪽), x 증가 = 북쪽. 땅 깊이·몸통 위치·정북 사선은 #172 의 값과 함수를 그대로 쓴다.
import { DEF, sunLimit } from '../2026-12-31-ordinary-remake/remake.mjs';
import { slab, roof, wall, glass, poly, ground, zone, label, dimv, person, stair, check, litLength, SUN, SLAB, r2 } from './sec.mjs';
import { cut } from './ops.mjs';

// B3 땅과 몸통(#172 기록 줄과 같은 셈)
const site = 284.3, bldg = 169.82;
export const W = Math.sqrt(site / DEF.ratio), DEP = site / W; // 15.08 × 18.85
export const BW = W - 2 * DEF.side, BD = bldg / BW; // 14.08 × 12.06
export const NORTH = DEP - DEF.north, FRONT = NORTH - BD; // 17.35, 5.29
const H = DEF.storey; // 3.6
// 층 윗면(천장) 높이 top 에서 그 층이 북쪽으로 갈 수 있는 끝
export const ext = (top) => Math.min(NORTH, sunLimit(DEP, top));
const earth = (xEdge) => ({ t: 'earth', p: [[-30, -4], [xEdge, -4], [xEdge, 0], [-30, 0]] });
const road = () => ground([[-2, 0], [FRONT, 0]]);

// 층들을 쌓는다. levels = 바닥 높이, 층마다 [x0, x1]. 판은 아래층 끝까지(지붕 겸), 안쪽 표시는 그 층의 끝까지
function floors(levels, spans, holes = {}, { storey = H } = {}) {
  const out = [];
  levels.forEach((z, i) => {
    const [a, b] = spans[i];
    const below = i ? spans[i - 1][1] : b;
    out.push(...cut(a, b, z, holes[z] || [], { inside: true }));
    if (below > b + 0.05) out.push(...cut(b, below, z, holes[z] || [], { inside: false }));
    out.push(wall(b - 0.1, z, z + storey - SLAB)); // 북쪽 벽(볕을 막는다)
    out.push(glass(a, z, z + storey - SLAB - 0.3)); // 남쪽 유리
  });
  const top = levels.at(-1) + storey, [a, b] = spans.at(-1);
  out.push(roof(a, b, top, holes[top] ? {} : {}));
  return out;
}

export const VARIANTS = [
  {
    key: 'v0', name: '보통 매스(#172)', op: '—',
    build() {
      const lv = [0, H, 2 * H, 3 * H], sp = lv.map((z) => [FRONT, ext(z + H)]);
      const st = [], holes = {};
      for (let i = 0; i < 3; i++) { const s = stair(11.4, lv[i], H, -1); st.push(s); holes[lv[i + 1]] = [s.open]; }
      return [earth(FRONT), road(), ...floors(lv, sp, holes), ...st, person(7, 0), person(7, 3 * H)];
    },
  },
  {
    key: 'v1', name: '1층 이중 층고 + 메자닌', op: '이중 층고, 메자닌',
    build() {
      const g = 5.4, lv = [0, g, g + H, g + 2 * H], sp = [[FRONT, ext(g)], [FRONT, ext(g + H)], [FRONT, ext(g + 2 * H)], [FRONT, ext(g + 3 * H)]];
      const a = stair(7.4, 0, 2.7, 1), mz = slab(a.xTop, NORTH, 2.7, { inside: true });
      const b = stair(16.9, 2.7, 2.7, -1), c = stair(6.0, g, H, 1), d = stair(5.5, g + H, H, 1);
      const holes = { [g]: [b.open], [g + H]: [c.open], [g + 2 * H]: [d.open] };
      const out = [earth(FRONT), road(), zone([[FRONT, 0], [a.xTop, 0], [a.xTop, g - SLAB], [FRONT, g - SLAB]]), ...floors(lv.slice(1), sp.slice(1), holes), slab(FRONT, NORTH, 0, { inside: true }), wall(NORTH - 0.1, 0, g - SLAB), glass(FRONT, 0, g - 0.6), mz, a, b, c, d, person(6, 0), person(14, 2.7)];
      return out;
    },
  },
  {
    key: 'v2', name: '스킵 플로어(앞뒤 반 층)', op: '스킵 플로어', voids: 0,
    build() {
      const h2 = H / 2, xf = 9.0, out = [earth(FRONT), road(), slab(FRONT, NORTH, 0, { inside: false })];
      const fr = [0, H, 2 * H, 3 * H], bk = [h2, H + h2, 2 * H + h2, 3 * H + h2];
      fr.forEach((z, i) => {
        const fEnd = Math.min(xf + 0.3, ext(z + H));
        out.push(slab(FRONT, fEnd, z, { inside: true }), glass(FRONT, z, z + H - SLAB - 0.3));
        const s = stair(xf, z, h2, 1), bEnd = ext(bk[i] + H);
        if (bEnd - s.xTop > 2) { out.push(s, slab(s.xTop, bEnd, bk[i], { inside: true }), wall(bEnd - 0.1, bk[i], bk[i] + H - SLAB)); }
      });
      out.push(roof(FRONT, xf + 0.3, 4 * H));
      // 뒤 묶음 지붕: 맨 위 뒤층의 천장
      const lastB = bk.filter((z, i) => ext(z + H) - stair(xf, fr[i], h2, 1).xTop > 2).at(-1);
      out.push(roof(xf + 2.4, ext(lastB + H), lastB + H));
      out.push(zone([[xf + 0.3, 0], [xf + 2.43, 0], [xf + 2.43, 4 * H], [xf + 0.3, 4 * H]]), person(7, 0), person(14, h2));
      return out;
    },
  },
  {
    key: 'v3', name: '뒤쪽 보이드 + 천창', op: '보이드, 지붕 채광', voids: 2 * 1.4,
    build() {
      const lv = [0, H, 2 * H, 3 * H], sp = lv.map((z) => [FRONT, ext(z + H)]);
      const st = [], holes = {}, vd = [12.0, 13.4];
      for (let i = 0; i < 3; i++) { const s = stair(11.4, lv[i], H, -1); st.push(s); holes[lv[i + 1]] = [s.open, vd]; }
      return [earth(FRONT), road(), zone([[vd[0], 0], [vd[1], 0], [vd[1], 3 * H], [vd[0], 3 * H]]), ...floors(lv, sp, holes), ...st, glass(vd[0], 3 * H, 3 * H), person(15, 0), person(7, 3 * H)];
    },
  },
  {
    key: 'v4', name: '반지하 + 선큰 앞마당', op: '선큰(반지하)',
    build() {
      const z0 = -1.5, lv = [z0, z0 + H, z0 + 2 * H, z0 + 3 * H], sp = lv.map((z) => [FRONT, ext(z + H)]);
      const st = [], holes = {};
      for (let i = 0; i < 3; i++) { const s = stair(11.4, lv[i], H, -1); st.push(s); holes[lv[i + 1]] = [s.open]; }
      const ex = stair(3.4, z0, 1.5, -1), yard0 = 1.0;
      return [earth(yard0), ground([[-2, 0], [yard0, 0], [yard0, z0]]), wall(yard0 + 0.1, z0 - SLAB, 0), slab(yard0 + 0.2, FRONT, z0), slab(-2, ex.xTop, 0), ex,
        zone([[yard0 + 0.2, z0], [FRONT, z0], [FRONT, 0], [yard0 + 0.2, 0]]), ...floors(lv, sp, holes), ...st, person(7, z0), person(3.0, z0), person(7, z0 + 3 * H)];
    },
  },
];

/** 안마다 층 수, 연면적(안쪽 판 길이 × 몸통 너비, 계단 구멍은 뺌), 높이, 동지·춘추분 남중 때 볕 받는 바닥 비율, 계단 검사 */
export function measure(v) {
  const els = v.build();
  const ins = els.filter((e) => e.t === 'slab' && e.inside);
  const levels = [...new Set(ins.map((e) => e.z))].sort((a, b) => a - b);
  // 층마다 바닥 끝에서 끝까지(계단 구멍은 평면에서 너비 일부만 먹으므로 빼지 않는다), 진짜 빈 곳(voids)만 뺀다
  const len = levels.reduce((s, z) => { const at = ins.filter((e) => e.z === z); return s + Math.max(...at.map((e) => e.x1)) - Math.min(...at.map((e) => e.x0)); }, 0) - (v.voids || 0);
  const top = Math.max(...els.filter((e) => e.t === 'roof').map((e) => e.z));
  const win = litLength(els, SUN.동지), eq = litLength(els, SUN.춘추분);
  return { key: v.key, name: v.name, op: v.op, levels: levels.length, gfa: Math.round(len * BW), height: r2(top), winter: win.share, equinox: eq.share, winterM2: Math.round(win.on * BW), stairs: check(els), els, winSegs: win.segs };
}
