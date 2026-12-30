// #165 아홉 곳의 대표작 하나씩: 매스를 만드는 차례를 네 칸(시작 → 조작 → 조작 → 결과)으로 적는다.
// 좌표는 m, x 동쪽 y 북쪽 z 위. 층 높이는 mass.mjs 의 FH(3.6 m)로 센다. 치수는 사진과 자료에서 어림한 것이다.
import { prism, box, band, rot, FH } from './mass.mjs';

const fl = (m) => m / FH; // m → 층 단위
const circle = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]);
const tone = (list, t) => list.map((s) => ({ ...s, tone: t }));
const Z = (list) => tone(list, 'zone');
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// 볼록 다각형을 반평면 a x + b y + c >= 0 으로 자른다
function clip(p, [a, b, c]) {
  const out = [], f = ([x, y]) => a * x + b * y + c;
  for (let i = 0; i < p.length; i++) {
    const P = p[i], Q = p[(i + 1) % p.length], fp = f(P), fq = f(Q);
    if (fp >= 0) out.push(P);
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out.length >= 3 ? out : null;
}

// 1. BIG, VIA 57 West: 블록 → 중정 → 북동 모서리 들기(나머지 세 모서리는 낮게)
function via57() {
  const W = 150, D = 60, T = 18, L = 14.4, H = 137;
  const block = [box(0, 0, W, D, 0, fl(L))];
  const bars = [rect(0, 0, W, T), rect(0, D - T, W, D), rect(0, T, T, D - T), rect(W - T, T, W, D - T)];
  const ring = (t) => bars.map((b) => prism(b, 0, fl(L), { tone: t }));
  // 지붕: 세 모서리는 L, 북동 모서리만 H. 대각선 x/W + y/D = 1 의 바깥쪽 삼각형만 기운다(자로 그은 면을 두 평면으로 어림)
  const k = H - L, plane = [k / W, k / D, L - k];
  const lifted = (t) => bars.flatMap((b) => {
    const lo = clip(b, [-1 / W, -1 / D, 1]), hi = clip(b, [1 / W, 1 / D, -1]);
    return [...(lo ? [prism(lo, 0, fl(L), { tone: 'mass' })] : []), ...(hi ? [prism(hi, 0, fl(H), { plane, tone: t })] : [])];
  });
  return [['블록', block], ['중정 파기', ring('zone')], ['북동 모서리 들기', lifted('zone')], ['결과', lifted('mass')]];
}

// 2. MVRDV, WoZoCo: 87세대 판 → 13세대를 땅에 두면 뜰을 먹는다 → 북쪽 벽에 매단다. 매단 쪽(북쪽)을 보는 쪽(서쪽)으로 돌려 그렸다
function wozoco() {
  const Lg = 100, Dp = 11, N = 9;
  const slab = box(0, 0, Dp, Lg, 0, N);
  const hang = [[4, 2, 8, 7], [16, 5, 9, 11], [30, 3, 8, 8], [42, 6, 9, 11], [56, 2, 8, 6], [70, 4, 9, 9], [86, 6, 8, 11], [16, 1, 9, 4], [44, 2, 9, 4], [72, 1, 9, 5], [30, 7, 8, 3], [58, 6, 8, 4], [86, 2, 8, 4]];
  const hung = (t) => hang.map(([y, f, w, d], i) => box(-d, y, d, w, f, f + (i % 3 === 1 ? 2 : 1), { tone: t }));
  const ground = Z([box(-40, 20, 24, 14, 0, 3)]);
  return [['87세대 판', [slab]], ['13세대를 땅에 두면', [slab, ...ground]], ['북쪽 벽에 매단다', [slab, ...hung('zone')]], ['결과', [slab, ...hung('mass')]]];
}

// 3. OMA, CCTV 본사: 두 탑 → 기울이기 → 아래 기단과 위 내민 고리로 잇기
function cctv() {
  const w = 56, S = 160, base = fl(40), top = fl(186), cap = fl(234), s = 20;
  const t1 = (lean, t) => prism(rect(0, 0, w, w), base, top, { tone: t, ...(lean ? { top: rect(0, s, w, s + w) } : {}) });
  const t2 = (lean, t) => prism(rect(S - w, S - w, S, S), base, top, { tone: t, ...(lean ? { top: rect(S - w - s, S - w, S - s, S) } : {}) });
  const straight = [box(0, 0, w, w, 0, top), box(S - w, S - w, w, w, 0, top)];
  const feet = [box(0, 0, w, w, 0, base), box(S - w, S - w, w, w, 0, base)];
  const leaned = (t) => [...feet, t1(true, t), t2(true, t)];
  const link = (t) => [prism(rect(0, 0, S, w), 0, base, { tone: t }), prism(rect(S - w, w, S, S), 0, base, { tone: t }), prism(rect(0, s, w, S), top, cap, { tone: t }), prism(rect(w, S - w, S - s, S), top, cap, { tone: t })];
  return [['두 탑', straight], ['서로 기울이기', leaned('zone')], ['기단과 위 고리로 잇기', [...leaned('mass'), ...link('zone')]], ['결과', [...leaned('mass'), ...link('mass')]]];
}

// 4. 뷔로 올레 스헤렌, 인터레이스: 6층 판 하나 → 육각형으로 둘러 놓기 → 돌려 가며 쌓기
function interlace() {
  const R = 62, B = 15, ext = 10, n6 = 6, hex = Array.from({ length: n6 }, (_, i) => [R * Math.cos((Math.PI / 3) * i + Math.PI / 6), R * Math.sin((Math.PI / 3) * i + Math.PI / 6)]);
  const bar = (a, b, lvl, t = 'mass') => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), u = [d[0] / l, d[1] / l]; return prism(band([[a[0] - u[0] * ext, a[1] - u[1] * ext], [b[0] + u[0] * ext, b[1] + u[1] * ext]], B), lvl * 6, lvl * 6 + 6, { tone: t }); };
  const ring0 = (t) => hex.map((p, i) => bar(p, hex[(i + 1) % n6], 0, t));
  const up = (t) => [bar(hex[0], hex[2], 1, t), bar(hex[2], hex[4], 1, t), bar(hex[4], hex[0], 1, t), bar(hex[1], hex[4], 2, t), bar(hex[5], hex[2], 2, t), bar(hex[0], hex[3], 3, t)];
  return [['6층 판 하나', [bar(hex[0], hex[1], 0)]], ['육각형으로 둘러 놓기', ring0('zone')], ['돌려 가며 쌓기', [...ring0('mass'), ...up('zone')]], ['결과', [...ring0('mass'), ...up('mass')]]];
}

// 5. 스노헤타, 알렉산드리아 도서관: 원기둥 → 땅에 묻기 → 바다(북) 쪽으로 기울여 자르기
function alexandria() {
  const c = circle(0, 0, 80, 64), H = 32, low = 2;
  const full = [prism(c, 0, fl(44), { smooth: true, tone: 'ghost' })];
  const sunk = (t) => [prism(c, 0, fl(H), { smooth: true, tone: t })];
  const k = (H - low) / 160, cut = (t) => [prism(c, 0, fl(H), { smooth: true, tone: t, plane: [k * 0.7071, -k * 0.7071, (H + low) / 2] })]; // 기울기가 보이도록 낮은 쪽(바다)을 왼쪽 뒤(북서), 높은 쪽을 오른쪽 앞(남동)으로 돌려 그렸다
  return [['원기둥', [prism(c, 0, fl(44), { smooth: true })]], ['12 m 땅에 묻기', sunk('zone'), full], ['바다 쪽으로 기울여 자르기', cut('zone')], ['결과', cut('mass')]];
}

// 6. 딜러 스코피디오 + 렌프로, 보스턴 ICA: 대지 안 상자 → 전시층을 바다(서) 쪽으로 내밀기 → 바닥을 접어 객석, 매단 미디어테크
function ica() {
  const lower = box(0, 0, 50, 60, 0, 3), gal = (t) => box(-24, 0, 74, 60, 3, 5, { tone: t });
  const stand = (t) => [prism(rect(-24, 10, 0, 50), 0, 1, { plane: [0.15, 0, 3.6], tone: t }), box(-18, 22, 14, 14, fl(6.5), 3, { tone: t })];
  return [['대지 안 상자', [box(0, 0, 50, 60, 0, 5)]], ['맨 위층을 바다로 내밀기', [lower, gal('zone')]], ['바닥을 접어 객석, 매단 방', [lower, gal('mass'), ...stand('zone')]], ['결과', [lower, gal('mass'), ...stand('mass')]]];
}

// 7. 스티븐 홀, 링크드 하이브리드: 낮은 바닥 건물 → 탑 아홉 둘러 세우기 → 12~18층에 다리 고리
function linked() {
  const T = [[0, 0, 21], [60, -6, 18], [120, 0, 20], [132, 60, 22], [120, 120, 17], [60, 126, 21], [0, 120, 19], [-12, 60, 16], [62, 62, 14]];
  const tw = (t) => T.map(([x, y, h], i) => box(x, y, 24, 24, 0, h, { tone: i === 8 ? (t === 'zone' ? 'zone' : 'mass') : t }));
  const podium = [prism(rect(20, 20, 128, 34), 0, 1), prism(rect(20, 106, 128, 120), 0, 1)];
  const ring = [0, 1, 2, 3, 4, 5, 6, 7], c = (i) => [T[i][0] + 12, T[i][1] + 12];
  const bridges = (t) => ring.map((i, k) => { const a = c(i), b = c(ring[(k + 1) % 8]), f = 12 + (k % 4) * 1.5; return prism(band([a, b], 8), f, f + 1.6, { tone: t }); });
  return [['낮은 바닥 건물', podium], ['탑을 둘러 세우기', [...podium, ...tw('zone')]], ['12~18층에 다리 고리', [...podium, ...tw('mass'), ...bridges('zone')]], ['결과', [...podium, ...tw('mass'), ...bridges('mass')]]];
}

// 8. UN스튜디오, 메르세데스-벤츠 박물관: 원 셋을 겹친 평면 → 높이 → 띠마다 돌려 나선
function mercedes() {
  const R = 24, r0 = 16, n = 72;
  const tre = (deg) => { const out = []; for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / n; let best = 0; for (let k = 0; k < 3; k++) { const a = (2 * Math.PI * k) / 3 + (deg * Math.PI) / 180, cx = r0 * Math.cos(a), cy = r0 * Math.sin(a); const b = cx * Math.cos(t) + cy * Math.sin(t), cc = cx * cx + cy * cy - R * R, d = b + Math.sqrt(Math.max(0, b * b - cc)); best = Math.max(best, d); } out.push([best * Math.cos(t), best * Math.sin(t)]); } return out; };
  const bands = 7, h = fl(47.5) / bands;
  const spun = (t) => Array.from({ length: bands }, (_, k) => prism(k % 2 ? tre(60).map(([x, y]) => [x * 0.9, y * 0.9]) : tre(k * 4), k * h, (k + 1) * h, { smooth: true, tone: t }));
  return [['원 셋을 겹친 평면', [prism(tre(0), 0, h, { smooth: true })]], ['그대로 올리기', [prism(tre(0), 0, bands * h, { smooth: true })]], ['층 띠마다 엇갈려 돌리기', spun('zone')], ['결과', spun('mass')]];
}

// 9. 자하 하디드, 비트라 소방서: 밭의 줄을 따라 긴 판 → 겹 벽으로 가르고 어긋내기 → 벽을 기울이고 끝을 날카롭게, 차양
function vitra() {
  const one = [box(0, 0, 48, 14, 0, fl(8))];
  const layers = (t) => [
    prism([[0, 0], [46, 0], [52, 6], [4, 6]], 0, fl(8), { tone: t }),
    prism([[6, 6], [40, 6], [36, 11], [10, 11]], 0, fl(11), { tone: t }),
    prism([[12, 11], [30, 11], [28, 14], [14, 14]], 0, fl(6), { tone: t }),
  ];
  const sharp = (t) => [
    prism([[0, 0], [46, 0], [52, 6], [4, 6]], 0, fl(8), { tone: t, top: [[1.5, 1.2], [47.5, 1.2], [53.5, 7.2], [5.5, 7.2]] }),
    prism([[6, 6], [40, 6], [36, 11], [10, 11]], 0, fl(11), { tone: t, plane: [-0.06, 0, fl(0) + 12] }),
    prism([[12, 11], [30, 11], [28, 14], [14, 14]], 0, fl(6), { tone: t }),
    prism([[-14, -6], [20, -1], [22, 0], [2, 0]], fl(5.6), fl(6.0), { tone: t }),
  ];
  return [['밭의 줄을 따라 긴 판', one], ['겹 벽으로 가르고 어긋내기', layers('zone')], ['벽을 눕히고 끝을 벼리기', [...layers('mass').slice(2), ...sharp('zone').filter((_, i) => i !== 2)]], ['결과', sharp('mass')]];
}

export const MODELS = { via57, wozoco, cctv, interlace, alexandria, ica, linked, mercedes, vitra };
