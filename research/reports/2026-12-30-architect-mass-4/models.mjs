// #169 근대의 고전 아홉 사람의 대표작 하나씩: 매스를 만드는 차례를 네 칸(시작 → 조작 → 조작 → 결과)으로 적는다.
// 좌표는 m, x 동쪽 y 북쪽 z 위. 높이도 m 로 적는다(B, P 가 층 단위로 바꾼다). 치수는 자료의 숫자와 사진 어림을 섞은 것이다.
// 칸 하나 = [제목, 덩어리 목록, 유령(이전 상태, 선택)]. tone 'zone' 은 그 칸에서 바뀐 것이다.
import { prism, box, band, FH } from './mass.mjs';

const B = (x, y, w, d, z0, z1, o = {}) => box(x, y, w, d, z0 / FH, z1 / FH, o);
const P = (foot, z0, z1, o = {}) => prism(foot, z0 / FH, z1 / FH, o);
const circle = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]);
// 아래 반지름 r0, 위 반지름 r1 인 원뿔대(곡면 옆면은 한 면으로 읽는다)
const cone = (cx, cy, r0, r1, z0, z1, o = {}) => P(circle(cx, cy, r0), z0, z1, { top: circle(cx, cy, r1), smooth: true, ...o });
const T = (list, t) => list.map((s) => ({ ...s, tone: t }));
const arc = (cx, cy, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

// 1. 르 코르뷔지에, 빌라 사보아: 정사각 상자 → 필로티로 들어올리기(1층은 차 도는 곡선의 유리 벽) → 옥상 정원 파내기와 지붕 위 곡면 가림벽
function savoye() {
  const W = 21.5, D = 19, z1 = 3.3, z2 = 6.6;
  const cols = [];
  for (const x of [0, 4.75, 9.5, 14.25, 19.0]) for (const y of [0, D - 0.3]) cols.push(B(x + 1.1, y, 0.3, 0.3, 0, z1));
  // 1층: 양 옆은 물리고, 남쪽(그림에서 보이는 쪽) 끝을 반원으로 둥글린 유리 벽. 실제 곡선은 북서쪽 입구 쪽이다
  const ground = (t) => P([...arc(W / 2, 6.5, 7.5, 180, 360), [W / 2 + 7.5, D - 2], [W / 2 - 7.5, D - 2]], 0, z1, { tone: t });
  const upperFull = (t) => B(0, 0, W, D, z1, z2, { tone: t });
  // 옥상 정원: 1층 위 상자의 남서 쪽 네모를 바닥 높이까지 파내고, 둘레 벽(띠창 높이)만 남긴다
  const tx0 = 0, ty0 = 0, tw = 11, td = 10, th = 0.35;
  const upperCut = (t) => [
    P([[tw, 0], [W, 0], [W, D], [0, D], [0, td], [tw, td]], z1, z2, { tone: t }),
    B(tx0, ty0, tw, th, z1, z2, { tone: t }), B(tx0, ty0 + th, th, td - th, z1, z2, { tone: t }),
    B(tx0 + th, ty0 + th, tw - th, td - th, z1, z1 + 0.4, { tone: t }),
  ];
  // 지붕 위 솔라리움 가림벽: 휘어진 얇은 벽
  const screen = (t) => [P(band([[13, 15], [15, 16.5], [17.5, 16.8], [19.5, 15.5], [20.2, 13]], 0.3), z2, z2 + 3.2, { tone: t }), P(band([[3, 17.5], [6, 18.2], [9, 17.6]], 0.3), z2, z2 + 2.6, { tone: t })];
  return [
    ['정사각 상자', [B(0, 0, W, D, 0, z2)]],
    ['필로티로 들어올리기', [upperFull('zone'), ground('zone'), ...T(cols, 'zone')], [B(0, 0, W, D, 0, z2)]],
    ['옥상 정원 파내고 곡면 가림벽', [...upperCut('zone'), ground('mass'), ...cols, ...screen('zone')]],
    ['결과', [...upperCut('mass'), ground('mass'), ...cols, ...screen('mass')]],
  ];
}

// 2. 미스, 시그램 빌딩: 1916 조례의 계단꼴 덩어리 → 판 하나로 바꿔 파크 애비뉴(서쪽)에서 27 m 물리기 → 뒤에 등뼈와 낮은 덧채
function seagram() {
  const Lx = 91, Ly = 61, H = 157;
  const cake = (t) => [B(0, 0, Lx, Ly, 0, 38, { tone: t }), B(8, 6, Lx - 16, Ly - 12, 38, 70, { tone: t }), B(18, 12, Lx - 36, Ly - 24, 70, 100, { tone: t }), B(28, 18, Lx - 56, Ly - 36, 100, 130, { tone: t })];
  const slab = (t) => B(27, 7.5, 27, 46, 0, H, { tone: t });
  const plaza = B(0, 0, 27, Ly, 0, 0.9);
  const back = (t) => [B(54, 21, 5, 19, 0, H, { tone: t }), B(59, 16, 32, 29, 0, 40, { tone: t }), B(54, 0, 37, 16, 0, 20, { tone: t }), B(54, 45, 37, 16, 0, 20, { tone: t })];
  return [
    ['조례가 허락한 계단꼴 덩어리', cake('mass')],
    ['판 하나로, 길에서 27 m 물리기', [plaza, slab('zone')], cake('ghost')],
    ['뒤에 등뼈와 낮은 덧채', [plaza, slab('mass'), ...back('zone')]],
    ['결과', [plaza, slab('mass'), ...back('mass')]],
  ];
}

// 3. 라이트, 구겐하임 미술관: 원기둥 → 위로 갈수록 넓어지는 띠(뒤집은 지구라트) → 작은 원통과 가로 띠로 잇기
function guggenheim() {
  const n = 5, h = 5.6, r0 = 15, dr = 1.2;
  const bands = (t) => Array.from({ length: n }, (_, k) => cone(0, 0, r0 + k * dr, r0 + k * dr + 0.9, k * h, (k + 1) * h - 0.5, { tone: t }));
  const gaps = Array.from({ length: n }, (_, k) => cone(0, 0, r0 + k * dr - 0.8, r0 + k * dr - 0.8, (k + 1) * h - 0.6, (k + 1) * h + 0.01));
  const dome = cone(0, 0, r0 + 2, 6, n * h, n * h + 2.2);
  const small = (t) => [cone(-2, 34, 7.3, 7.3, 0, 14.6, { tone: t })];
  const base = (t) => [B(-23, -12, 12, 52, 0, 4.2, { tone: t })];
  const body = (t) => [...bands(t), ...gaps.map((g) => ({ ...g, tone: t })), { ...dome, tone: t }];
  return [
    ['원기둥', [cone(0, 0, 15, 15, 0, n * h)]],
    ['위로 갈수록 넓어지는 띠', body('zone'), [cone(0, 0, 15, 15, 0, n * h)]],
    ['작은 원통과 가로 띠로 잇기', [...body('mass'), ...small('zone'), ...base('zone')]],
    ['결과', [...body('mass'), ...small('mass'), ...base('mass')]],
  ];
}

// 4. 칸, 리처즈 의학 연구소: 섬기는 탑(설비·계단) → 섬김 받는 실험실 탑 셋을 바람개비로 → 탑마다 벽돌 샤프트를 지붕 위로
function richards() {
  const H = 31, Hs = 38;
  const core = (t) => B(0, 0, 12, 12, 0, 34, { tone: t });
  const labs = (t) => [B(12, -3, 14, 14, 0, H, { tone: t }), B(-2, 12, 14, 14, 0, H, { tone: t }), B(-14, 1, 14, 14, 0, H, { tone: t })];
  const shafts = (t) => [
    B(18, -6, 3, 3, 0, Hs, { tone: t }), B(26, 3, 3, 4, 0, Hs, { tone: t }),
    B(-16, 8, 2.5, 3, 0, Hs, { tone: t }), B(-10, -2, 3, 3, 0, Hs, { tone: t }),
    B(12, 19, 3, 3, 0, Hs, { tone: t }), B(3, 26, 4, 3, 0, Hs, { tone: t }),
  ];
  return [
    ['섬기는 탑 하나', [core('mass')]],
    ['섬김 받는 탑 셋을 바람개비로', [core('mass'), ...labs('zone')]],
    ['탑마다 샤프트를 지붕 위로', [core('mass'), ...labs('mass'), ...shafts('zone')]],
    ['결과', [core('mass'), ...labs('mass'), ...shafts('mass')]],
  ];
}

// 5. 그로피우스, 바우하우스 데사우: 쓰임마다 덩어리 다섯 → 바람개비로 놓기 → 길 위 다리와 낮은 동으로 잇기
function bauhaus() {
  const ws = (x, y, t) => B(x, y, 45, 18, 0, 15, { tone: t });
  const school = (x, y, t) => B(x, y, 18, 26, 0, 15, { tone: t });
  const low = (x, y, t) => B(x, y, 30, 10, 0, 5, { tone: t });
  const studio = (x, y, t) => B(x, y, 11, 30, 0, 19, { tone: t });
  const bridge = (t) => [B(0, 18, 16, 16, 6.5, 13, { tone: t })];
  const placed = (t) => [ws(0, 0, t), school(0, 34, t), low(45, 4, t), studio(75, -6, t)];
  // 흩어 놓은 첫 칸: 같은 덩어리를 한 줄로 떼어 놓는다
  const apart = [ws(0, 0), school(0, 40), low(54, 30), studio(95, 10), B(20, 70, 16, 16, 6.5, 13)];
  return [
    ['쓰임마다 덩어리', apart],
    ['바람개비로 놓기', placed('zone')],
    ['길 위 다리, 낮은 동으로 잇기', [...placed('mass'), ...bridge('zone')]],
    ['결과', [...placed('mass'), ...bridge('mass')]],
  ];
}

// 6. 브로이어, 휘트니 미술관: 대지에 찬 상자 → 매디슨 애비뉴(서쪽) 쪽으로 층마다 4.3 m 씩 더 내밀기(뒤집은 계단) → 앞을 파 성큰 마당, 다리, 사다리꼴 창
function whitney() {
  const Lx = 38, Ly = 31, s = 4.3;
  const lv = [[0, 8.5, 3 * s], [8.5, 15, 2 * s], [15, 22, s], [22, 30, 0]];
  const stepped = (t) => lv.map(([z0, z1, x0]) => B(x0, 0, Lx - x0, Ly, z0, z1, { tone: t }));
  const front = (t) => [
    B(0, 0, 3 * s, 0.6, 0, 1.1, { tone: t }), B(0, Ly - 0.6, 3 * s, 0.6, 0, 1.1, { tone: t }), B(0, 0.6, 0.6, 10, 0, 1.1, { tone: t }), B(0, 19, 0.6, Ly - 19.6, 0, 1.1, { tone: t }),
    B(0, 11.5, 3 * s, 6, 1.8, 2.6, { tone: t }),
    P([[s, 12], [s, 23], [s - 3.2, 21], [s - 3.2, 14]], 15.6, 21.2, { tone: t }),
  ];
  return [
    ['대지에 찬 상자', [B(0, 0, Lx, Ly, 0, 30)]],
    ['길 쪽으로 층마다 더 내밀기', stepped('zone'), [B(0, 0, Lx, Ly, 0, 30)]],
    ['앞을 파 성큰 마당, 다리, 사다리꼴 창', [...stepped('mass'), ...front('zone')]],
    ['결과', [...stepped('mass'), ...front('mass')]],
  ];
}

// 7. 니마이어, 브라질 국회: 길고 낮은 판(지붕이 광장) → 뒤에 쌍둥이 탑을 다리로 이어 H → 판 위에 돔(상원)과 사발(하원)
function congress() {
  const plat = B(0, -100, 60, 200, 0, 8);
  const towers = (t) => [B(78, -26, 9, 23, 0, 100, { tone: t }), B(78, 3, 9, 23, 0, 100, { tone: t }), B(78.5, -3, 8, 6, 74, 86, { tone: t })];
  // 사발(하원): 좁은 발 위에 바깥으로 벌어지는 아랫면, 테두리, 가운데로 낮아지는 오목한 윗면. 이 시점(위에서 35도)에서는 벌어진 아랫면이 거의 가려진다
  const ring = (cx, cy, r0, r1, z0, z1, o, n = 48) => Array.from({ length: n }, (_, i) => { const p = circle(cx, cy, r0, n), q = circle(cx, cy, r1, n), j = (i + 1) % n; return P([p[i], p[j], q[j], q[i]], z0, z1, { smooth: true, ...o }); });
  const bowl = (t) => [
    cone(30, -48, 11, 11, 8, 10, { tone: t }),
    cone(30, -48, 11, 31, 10, 16.4, { tone: t, group: 'bowl' }),
    ...ring(30, -48, 27, 31, 16.4, 18.6, { tone: t, group: 'bowl' }),
  ];
  // 돔(상원): 쌓은 원뿔대를 한 곡면으로 읽는다
  const prof = [[20, 8], [19.2, 11], [17, 13.6], [13, 15.8], [7, 17.3], [0.5, 17.8]];
  const dome = (t) => prof.slice(0, -1).map(([r0, z0], i) => cone(30, 50, r0, prof[i + 1][0], z0, prof[i + 1][1], { tone: t, group: 'dome' }));
  return [
    ['길고 낮은 판', [plat]],
    ['뒤에 쌍둥이 탑, 다리로 H', [plat, ...towers('zone')]],
    ['판 위에 돔과 사발', [plat, ...towers('mass'), ...bowl('zone'), ...dome('zone')]],
    ['결과', [plat, ...towers('mass'), ...bowl('mass'), ...dome('mass')]],
  ];
}

// 8. 김수근, 경동교회: 네모난 예배당 → 세로 덩어리로 쪼개 앞으로 갈수록 높이고 가운데로 모으기(두 손) → 옆으로 오르는 바깥 계단, 뒤로 돌아 들어가기
function kyungdong() {
  const L = 30, Dh = 9.4;
  const ribs = [[0, 5, 26], [5.8, 10.8, 21], [11.6, 16.6, 17.5], [17.4, 22.4, 15], [23.2, 30, 13]];
  // 반쪽 하나의 세로 덩어리: 바깥 면은 수직, 안쪽 면은 위로 갈수록 가운데(y=10)로 기운다
  const half = (south, t) => ribs.map(([x0, x1, h]) => {
    const yo = south ? 0 : 20, yi = south ? Dh : 20 - Dh, lean = south ? 0.5 : -0.5;
    const foot = [[x0, yo], [x1, yo], [x1, yi], [x0, yi]];
    const top = [[x0, yo + lean * 2], [x1, yo + lean * 2], [x1, yi + lean], [x0, yi + lean]];
    return P(foot, 0, h, { top, tone: t });
  });
  const hands = (t) => [...half(true, t), ...half(false, t)];
  const stair = (t) => [P([[0, -3.2], [L, -3.2], [L, -0.1], [0, -0.1]], 0, 0.2, { plane: [0.21, 0, 0.2], tone: t }), B(L, -3.2, 5, 15, 0, 6.5, { tone: t })];
  return [
    ['네모난 예배당', [B(0, 0, L, 20, 0, 15)]],
    ['세로로 쪼개 앞을 높이고 모으기', hands('zone'), [B(0, 0, L, 20, 0, 15)]],
    ['옆으로 오르는 바깥 계단', [...hands('mass'), ...stair('zone')]],
    ['결과', [...hands('mass'), ...stair('mass')]],
  ];
}

// 9. 김중업, 주한 프랑스 대사관 업무동: 상자 → 필로티로 들어올리기 → 네 귀가 들린 얇은 지붕 얹기
function franceEmbassy() {
  const W = 16, zb = 4, zt = 10;
  const cols = [];
  for (const [x, y] of [[1, 1], [W - 1.6, 1], [1, W - 1.6], [W - 1.6, W - 1.6]]) cols.push(B(x, y, 0.6, 0.6, 0, zb));
  const core = B(6, 7, 4, 5, 0, zb);
  // 지붕: 처마 둘레 점의 높이가 가운데 11.4 m, 귀에서 14.6 m. 두께 0.5 m 의 얇은 판(면으로 짠 다면체)
  const roof = (t) => {
    const o = 3.5, a = -o, b = W + o, per = [];
    const edge = (p, q) => { for (let i = 0; i < 4; i++) { const u = i / 4; per.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, 11.4 + 3.2 * (2 * Math.abs(u - 0.5)) ** 2]); } };
    edge([a, a], [b, a]); edge([b, a], [b, b]); edge([b, b], [a, b]); edge([a, b], [a, a]);
    const c = [W / 2, W / 2, 12.6], th = 0.5, dn = (p) => [p[0], p[1], p[2] - th];
    const faces = [];
    for (let i = 0; i < per.length; i++) {
      const p = per[i], q = per[(i + 1) % per.length];
      faces.push([c, p, q], [dn(c), dn(q), dn(p)], [p, dn(p), dn(q), q]);
    }
    return [{ faces, tone: t, sep: true, smooth: true }];
  };
  return [
    ['네모난 상자', [B(0, 0, W, W, 0, zt)]],
    ['필로티로 들어올리기', [B(0, 0, W, W, zb, zt, { tone: 'zone' }), ...T([...cols, core], 'zone')], [B(0, 0, W, W, 0, zt)]],
    ['네 귀가 들린 지붕 얹기', [B(0, 0, W, W, zb, zt), ...cols, core, ...roof('zone')]],
    ['결과', [B(0, 0, W, W, zb, zt), ...cols, core, ...roof('mass')]],
  ];
}

export const MODELS = { savoye, seagram, guggenheim, richards, bauhaus, whitney, congress, kyungdong, franceEmbassy };
