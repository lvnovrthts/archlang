// #186 단면 조작 여덟을 같은 상자(깊이 12 m, 층 높이 3.6 m, 지붕 10.8 m)에 하나씩 준다.
// x 0 = 남쪽(앞) 벽 바깥, x 12 = 북쪽(뒤) 벽 바깥. 지면 z 0. 치수는 모두 예시이고 추정이다.
import { slab, roof, wall, glass, poly, ground, zone, ghost, label, dimv, dimh, person, arrow, stair, SLAB, r2 } from './sec.mjs';

export const D = 12, H = 3.6;
// 판 하나를 구멍들로 끊는다
export function cut(x0, x1, z, holes = [], o = {}) {
  const hs = holes.filter(([a, b]) => b > x0 && a < x1).sort((a, b) => a[0] - b[0]);
  const out = []; let x = x0;
  for (const [a, b] of hs) { if (a - x > 0.05) out.push(slab(x, a, z, o)); x = Math.max(x, b); }
  if (x1 - x > 0.05) out.push(slab(x, x1, z, o));
  return out;
}
// 같은 자리(x0, 북쪽으로)에서 층마다 곧은 계단을 쌓는다. levels = 바닥 높이들
export function core(levels, x0 = 6.2, dir = 1) {
  const fl = [], holes = {};
  for (let i = 0; i + 1 < levels.length; i++) {
    const s = stair(x0, levels[i], levels[i + 1] - levels[i], dir);
    fl.push(s); holes[levels[i + 1]] = s.open;
  }
  return { fl, holes };
}
const walls = (z0, z1, xs = [0.1, D - 0.1]) => xs.map((x) => wall(x, z0, z1));
const base = () => [ground([[-2, 0], [D + 2, 0]])];
const storeyDims = (zs, x = -0.9) => zs.slice(1).map((z, i) => dimv(x, zs[i], z, `${r2(z - zs[i])}`, 0));
const outline = (top = 3 * H) => ghost([[0, 0], [D, 0], [D, top], [0, top]]);

export const OPS = [
  {
    key: 'stack', name: '쌓기(기준)', in101: '쌓기', why: '—',
    build() {
      const lv = [0, H, 2 * H], { fl, holes } = core(lv);
      return [...base(), ...walls(0, 3 * H), slab(0, D, 0, { inside: true }), ...cut(0, D, H, [holes[H]], { inside: true }), ...cut(0, D, 2 * H, [holes[2 * H]], { inside: true }), roof(0, D, 3 * H), ...fl,
        person(2.5, 0), person(2.5, H), person(2.5, 2 * H), ...storeyDims([0, H, 2 * H, 3 * H])];
    },
  },
  {
    key: 'double', name: '이중 층고', in101: '이중 층고', why: '볕·시선',
    build() {
      const lv = [0, H, 2 * H], { fl, holes } = core(lv);
      return [...base(), zone([[0.2, 0], [5.5, 0], [5.5, 2 * H - SLAB], [0.2, 2 * H - SLAB]]), ...walls(0, 3 * H), slab(0, D, 0, { inside: true }), ...cut(5.5, D, H, [holes[H]], { inside: true }), ...cut(0, D, 2 * H, [holes[2 * H]], { inside: true }), roof(0, D, 3 * H), ...fl,
        person(2.5, 0), person(8.6, 2 * H), dimv(-0.9, 0, 2 * H, '7.2', 0), ghost([[0.2, H - SLAB], [5.5, H - SLAB], [5.5, H], [0.2, H]])];
    },
  },
  {
    key: 'skip', name: '스킵 플로어', in101: '스킵 플로어', why: '땅의 높낮이·동선',
    build() {
      const h2 = H / 2, out = [...base(), ...walls(0, 3 * H + h2)];
      const xs = 4.7; // 앞 묶음 끝, 계단 시작
      const fr = [0, H, 2 * H], bk = [h2, H + h2, 2 * H + h2];
      out.push(slab(0, D, 0, { inside: false }));
      fr.forEach((z, i) => { out.push(slab(0, xs + 0.3, z, { inside: true })); const s = stair(xs, z, h2, 1); out.push(s); out.push(slab(s.xTop, D, bk[i], { inside: true })); });
      out.push(roof(0, xs + 0.3, 3 * H), roof(xs + 0.3 - 0.2, D, 3 * H + h2));
      out.push(zone([[xs + 0.3, 0], [7.2, 0], [7.2, 3 * H], [xs + 0.3, 3 * H]]));
      out.push(person(2.4, 0), person(9.5, h2), person(2.4, H), person(9.5, H + h2), dimv(-0.9, 0, h2, '1.8', 0), dimv(-0.9, h2, H, '1.8', 0), label([9.5, 3 * H + h2 + 0.9], '반 층씩 어긋남'));
      return out;
    },
  },
  {
    key: 'raum', name: '라움플란(높이가 다른 방 맞물림)', in101: null, why: '방마다 다른 높이(위계)·시선',
    build() {
      const out = [...base(), ...walls(0, 8.7)];
      out.push(slab(0, D, 0));
      const a = stair(7.2, 0, 0.9, -1); // 낮은 현관 → 앞 큰 방
      out.push(a, slab(0, a.xTop, 0.9, { inside: true }));
      const b = stair(2.4, 0.9, 2.4, 1); // 큰 방 → 뒤 가운데 방(큰 방을 내려다본다)
      out.push(b, slab(b.xTop, D, 3.3, { inside: true }));
      const c = stair(11.5, 3.3, 2.4, -1); // 뒤 가운데 방 → 위층
      out.push(c, ...cut(0, D, 5.7, [c.open], { inside: true }), roof(0, D, 8.7));
      out.push(zone([[0.2, 0.9], [b.xTop, 0.9], [b.xTop, 5.45], [0.2, 5.45]]));
      out.push(person(1.2, 0.9), person(9.8, 0), person(8.4, 3.3), person(3.0, 5.7), dimv(-0.9, 0.9, 5.45, '4.55', 0), dimv(D + 0.9, 0, 3.05, '3.05', 0), dimv(D + 0.9, 3.3, 5.45, '2.15', 0));
      return out;
    },
  },
  {
    key: 'pilotis', name: '필로티(들어올리기)', in101: '필로티', why: '동선·땅을 비움',
    build() {
      const lv = [0, H, 2 * H], { fl, holes } = core(lv);
      return [...base(), zone([[0.3, 0], [5.9, 0], [5.9, H - SLAB], [0.3, H - SLAB]]), poly([[0.1, 0], [0.5, 0], [0.5, H - SLAB], [0.1, H - SLAB]]), ...walls(0, 3 * H, [6.0, D - 0.1]).slice(0, 1).map((w) => ({ ...w, p: w.p.map(([x, z]) => [x, Math.min(z, H - SLAB)]) })), wall(D - 0.1, 0, 3 * H), ...walls(H, 3 * H, [0.1]),
        slab(0, D, 0), ...cut(0, D, H, [holes[H]], { inside: true }), ...cut(0, D, 2 * H, [holes[2 * H]], { inside: true }), roof(0, D, 3 * H), ...fl, person(2.5, 0), person(2.5, H), dimv(-0.9, 0, H, '3.6', 0)];
    },
  },
  {
    key: 'sunken', name: '반지하·선큰 마당', in101: '선큰', why: '땅의 높낮이·볕·층수',
    build() {
      const z0 = -1.5, x0 = 3, lv = [z0, z0 + H, z0 + 2 * H], { fl, holes } = core(lv, 6.6);
      const ex = stair(2.7, z0, 1.5, -1); // 마당 → 길
      return [ground([[-2, 0], [0, 0], [0, z0], [x0, z0]]), ground([[D, 0], [D + 2, 0]]), zone([[0.2, z0], [x0, z0], [x0, 0], [0.2, 0]]), wall(0.1, z0 - SLAB, 0), slab(0.2, x0, z0), slab(-2, ex.xTop, 0), ex,
        ...walls(z0, z0 + 3 * H, [x0 + 0.1, D - 0.1]), slab(x0, D, z0, { inside: true }), ...cut(x0, D, z0 + H, [holes[z0 + H]], { inside: true }), ...cut(x0, D, z0 + 2 * H, [holes[z0 + 2 * H]], { inside: true }), roof(x0, D, z0 + 3 * H), ...fl,
        person(4.6, z0), person(4.6, z0 + H), outline(), dimv(-0.9, z0, 0, '1.5', 0)];
    },
  },
  {
    key: 'terrace', name: '계단식 바닥(접힌 바닥)', in101: '경사 바닥', why: '동선·시선(모임)',
    build() {
      const steps = [[1.6, 0]]; let x = 1.6, z = 0;
      for (let i = 0; i < 8; i++) { z = r2(z + 0.45); steps.push([x, z]); x = r2(x + 0.9); steps.push([x, z]); }
      const seat = poly([...steps, [x, z - 0.3], [1.6 + 0.3, 0]]);
      const top = z; // 3.6
      return [...base(), zone([[1.6, 0], [x, top], [x, 0]]), ...walls(0, 2 * H), slab(0, D, 0, { inside: true }), seat, slab(x, D, top, { inside: true }), roof(0, D, 2 * H),
        person(0.8, 0), person(4.3, 1.35), person(9.8, top), label([4.6, 5.8], '바닥이 객석이 된다'), dimv(D + 0.9, 0, top, '3.6', 0), dimh(1.6, 2.5, 0.45, '0.9', 0.4)];
    },
  },
  {
    key: 'clerestory', name: '지붕 들기·고측창', in101: '지붕 채광', why: '볕(깊은 안쪽까지)',
    build() {
      const lv = [0, H, 2 * H], { fl, holes } = core(lv);
      return [...base(), zone([[6, 3 * H], [D - 0.2, 3 * H], [D - 0.2, 3 * H + 1.2], [6, 3 * H + 1.2]]), ...walls(0, 3 * H), wall(D - 0.1, 3 * H, 3 * H + 1.2), slab(0, D, 0, { inside: true }), ...cut(0, D, H, [holes[H]], { inside: true }), ...cut(0, D, 2 * H, [holes[2 * H]], { inside: true }),
        roof(0, 6.1, 3 * H), roof(5.9, D, 3 * H + 1.2), glass(6, 3 * H, 3 * H + 0.95), ...fl, person(9.0, 2 * H), arrow([[2.0, 14.6], [9.0, 2 * H + 0.4]], ''), dimv(D + 0.9, 3 * H, 3 * H + 1.2, '1.2', 0)];
    },
  },
];

// 건축가 아홉 곳 → 조작(그림 F1 의 짝). [곳, 대표 조작 키들]
export const MAP = [
  ['아돌프 로스', ['raum', 'double']],
  ['르 코르뷔지에', ['pilotis', 'double', 'terrace']],
  ['OMA', ['terrace', 'skip', 'sunken']],
  ['MVRDV', ['terrace', 'double']],
  ['후지모토 소우', ['skip', 'raum']],
  ['SANAA·니시자와', ['stack', 'clerestory', 'terrace']],
  ['아이레스 마테우스', ['double', 'sunken']],
  ['아틀리에 바우와우', ['skip', 'clerestory']],
  ['김수근', ['skip', 'raum']],
];
