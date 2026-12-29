// #168 아홉 곳의 대표작 하나씩: 매스를 만드는 차례를 서너 칸(시작 → 조작 → 조작 → 결과)으로 적는다.
// 좌표는 m, x 동쪽 y 북쪽 z 위. 높이는 m 로 적고 P/B 가 층 단위(FH)로 바꾼다. 치수는 자료와 공개 사진에서 어림한 것이다.
// 곡면(조개, 막, 굽은 벽)은 평면 몇 장으로 어림한다(#165 의 smooth, 이 카드의 open).
import { prism, box, band, lathe, FH } from './mass.mjs';

const P = (foot, z0, z1, o = {}) => prism(foot, z0 / FH, z1 / FH, o);
const B = (x, y, w, d, z0, z1, o = {}) => box(x, y, w, d, z0 / FH, z1 / FH, o);
const ngon = (cx, cy, r, n = 16, a0 = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + (2 * Math.PI * i) / n), cy + r * Math.sin(a0 + (2 * Math.PI * i) / n)]);
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const T = (list, t) => list.map((s) => ({ ...s, tone: t }));
const rotP = (p, deg, [cx, cy] = [0, 0]) => { const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return p.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
const shrink = (p, k, [cx, cy]) => p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
// 뿔: 바닥 원 r0 에서 꼭대기 원 r1 로 좁아지는 각뿔대(굽은 옆면은 smooth)
const cone = (cx, cy, r0, r1, z0, z1, o = {}) => P(ngon(cx, cy, r0, 12), z0, z1, { smooth: true, top: ngon(cx, cy, r1, 12), ...o });

// 1. 렌초 피아노, 더 샤드: 가늘어지는 탑 → 여덟 장 유리면으로 가르기 → 면마다 기울기·높이를 달리해 꼭대기에서 열어 두기
function shard() {
  const S = 58, H = 306, c = [S / 2, S / 2];
  // 바닥 네모의 변마다 가운데를 조금 비껴 두 조각, 모두 여덟 조각(가운데에서 변으로 가는 세모)
  const corners = [[0, 0], [S, 0], [S, S], [0, S]], mids = [[S * 0.47, -2], [S + 2, S * 0.55], [S * 0.52, S + 2], [-2, S * 0.45]];
  const tri = [];
  for (let i = 0; i < 4; i++) { tri.push([c, corners[i], mids[i]]); tri.push([c, mids[i], corners[(i + 1) % 4]]); }
  const pyramid = [P(rect(0, 0, S, S), 0, H, { top: shrink(rect(0, 0, S, S), 0.04, c) })];
  const even = (t) => tri.map((f) => P(f, 0, H * 0.94, { top: shrink(f, 0.08, c), tone: t, sep: true }));
  // 조각마다 꼭대기 높이와 좁아지는 정도를 달리한다. 위 끝이 서로 닿지 않아 꼭대기가 열린다
  const hs = [0.80, 0.90, 0.84, 1.0, 0.86, 0.95, 0.82, 0.92], ks = [0.26, 0.14, 0.22, 0.06, 0.2, 0.1, 0.24, 0.12];
  const split = (t) => tri.map((f, i) => P(f, 0, H * hs[i], { top: shrink(f, ks[i], c), tone: t, sep: true }));
  return [['가늘어지는 탑', pyramid], ['여덟 장 유리면으로 가르기', even('zone')], ['면마다 높이·기울기를 달리해 꼭대기를 열기', split('zone')], ['결과', split('mass')]];
}

// 2. 리처드 로저스, 리든홀 빌딩: 대지에 찬 상자 → 남쪽 면을 기울여 세인트 폴 조망을 비키기 → 코어를 북쪽 밖으로 떼고, 아래 일곱 층을 비워 광장
function leadenhall() {
  const W = 52, D = 42, H = 225, Ytop = 32, lift = 28;
  const yAt = (z) => (Ytop * z) / H; // 남쪽 면의 y (높이 z 에서)
  const full = [B(0, 0, W, D, 0, H)];
  const wedge = (t, z0 = 0) => [P(rect(0, yAt(z0), W, D), z0, H, { top: rect(0, Ytop, W, D), tone: t })];
  const core = (t) => [B(6, D, W - 12, 9, 0, H + 8, { tone: t })];
  const lobby = (t) => [B(6, D - 14, W - 12, 14, 0, lift, { tone: t })];
  return [
    ['대지에 찬 상자', full],
    ['남쪽 면을 기울여 조망을 비키기', wedge('zone'), full.map((s) => ({ ...s, tone: 'ghost' }))],
    ['코어를 북쪽 밖으로, 아래 일곱 층을 비우기', [...wedge('mass', lift), ...core('zone'), ...lobby('zone')], wedge('ghost')],
    ['결과', [...wedge('mass', lift), ...core('mass'), ...lobby('mass')]],
  ];
}

// 3. 노먼 포스터, 30 세인트 메리 액스: 원기둥 → 배를 불리고 위를 좁혀 탄환 꼴 → 나선으로 도는 채광정 여섯
function gherkin() {
  const H = 180, n = 15, h = H / n;
  const r = (z) => (z <= 70 ? 24.5 + 4 * Math.sin((z / 70) * (Math.PI / 2)) : Math.max(1.5, 28.5 * Math.sqrt(Math.max(0, 1 - ((z - 70) / 112) ** 2))));
  const cyl = [P(ngon(0, 0, 25, 32), 0, H, { smooth: true })];
  const zs = Array.from({ length: 19 }, (_, k) => (k * H) / 18);
  const one = (t) => [lathe(zs.map((z) => [0, 0, r(z), z]), 32, { tone: t })];
  // 채광정: 띠마다 여섯 쐐기를 조금 밖으로 내어 붙이고, 띠가 오를수록 돌린다(층마다 바닥이 돈다)
  const wells = (t) => Array.from({ length: n - 2 }, (_, k) => Array.from({ length: 6 }, (_, j) => {
    const a = ((j * 60 + k * 9) * Math.PI) / 180, w = 0.2, z0 = k * h, z1 = (k + 1) * h, R0 = r(z0) + 1.2, R1 = r(z1) + 1.2;
    const pt = (R, da) => [R * Math.cos(a + da), R * Math.sin(a + da)];
    return P([pt(R0 - 3, -w), pt(R0, -w), pt(R0, w), pt(R0 - 3, w)], z0, z1, { top: [pt(R1 - 3, -w + 0.157), pt(R1, -w + 0.157), pt(R1, w + 0.157), pt(R1 - 3, w + 0.157)], tone: t });
  })).flat();
  return [['원기둥', cyl], ['배를 불리고 위를 좁히기', one('zone'), cyl.map((s) => ({ ...s, tone: 'ghost' }))], ['나선으로 도는 채광정 여섯', [...one('mass'), ...wells('zone')]], ['결과', [...one('mass'), ...wells('mass')]]];
}

// 4. 프랭크 게리(블라도 밀루니치와), 댄싱 하우스: 이웃 높이에 맞춘 모서리 블록 → 모서리에 두 탑 → 유리 탑의 허리를 조이고 기울이기
function dancing() {
  const H = 30, L = 40, D = 16;
  const block = [B(0, 0, L, D, 0, H)];
  const neighbour = [B(L, 0, 26, D, 0, H)];
  const rest = (t) => [B(16, 0, L - 16, D, 0, H, { tone: t })];
  const fred = (t, head) => [P(ngon(16, 5, 6.5, 20), 0, H, { smooth: true, tone: t }), ...(head ? [P(ngon(16, 5, 4.5, 16), H, H + 5, { smooth: true, top: ngon(16, 5, 2.5, 16), tone: t })] : [])];
  // 진저: 띠 여섯. 허리를 조이고 꼭대기를 모서리 밖(남서)으로 기울인다
  const rs = [6.5, 5.8, 4.2, 4.0, 5.6, 7.2, 7.6], cx = [6, 5.6, 5.0, 4.4, 3.6, 2.8, 2.2], cy = [6, 5.6, 5.0, 4.4, 3.6, 2.8, 2.2];
  const ginger = (t, pinch) => [lathe(rs.map((r, k) => [pinch ? cx[k] : 6, pinch ? cy[k] : 6, pinch ? r : 6.5, (k * (H + 3)) / 6]), 24, { tone: t })];
  const ghostN = neighbour.map((s) => ({ ...s, tone: 'ghost' }));
  return [
    ['이웃 높이에 맞춘 모서리 블록', [...block], ghostN],
    ['모서리에 두 탑', [...rest('mass'), ...fred('zone', false), ...ginger('zone', false)], ghostN],
    ['유리 탑은 허리를 조여 기울이고, 돌 탑엔 머리', [...rest('mass'), ...fred('zone', true), ...ginger('zone', true)], ghostN],
    ['결과', [...rest('mass'), ...fred('mass', true), ...ginger('mass', true)], ghostN],
  ];
}

// 5. 안토니 가우디, 사그라다 파밀리아: 라틴 십자 평면 → 세 파사드에 사도 탑 열둘 → 가운데 여섯 탑을 위계대로(예수 172.5 m)
function sagrada() {
  // 신랑(남북 75 m, 폭 45 m) + 익랑(동서 64 m) + 북쪽 반원 앱스
  const apse = Array.from({ length: 7 }, (_, i) => [22.5 * Math.cos(((i + 1) * Math.PI) / 8), 75 + 22.5 * Math.sin(((i + 1) * Math.PI) / 8)]);
  const plan = [[-22.5, 0], [22.5, 0], [22.5, 45], [32, 45], [32, 75], [22.5, 75], ...apse, [-22.5, 75], [-32, 75], [-32, 45], [-22.5, 45]];
  const body = [P(plan, 0, 45)];
  const apost = [
    ...[-15, -5, 5, 15].map((x, i) => [x, -3, [112, 117, 117, 112][i]]), // 영광(남)
    ...[49, 56, 64, 71].map((y, i) => [-35, y, [107, 112, 112, 107][i]]), // 수난(서)
    ...[49, 56, 64, 71].map((y, i) => [35, y, [98, 107, 107, 98][i]]), // 탄생(동)
  ];
  const ap = (t) => apost.map(([x, y, h]) => cone(x, y, 4.2, 0.6, 0, h, { tone: t }));
  const mid = [[0, 60, 10, 172.5], [0, 86, 7.5, 138], [-13, 47, 6, 135], [13, 47, 6, 135], [-13, 73, 6, 135], [13, 73, 6, 135]];
  const cen = (t) => mid.map(([x, y, r, h]) => cone(x, y, r, 0.8, 0, h, { tone: t }));
  return [['라틴 십자 평면', body], ['세 파사드에 사도 탑 열둘', [...body, ...ap('zone')]], ['가운데 여섯 탑을 위계대로', [...body, ...ap('mass'), ...cen('zone')]], ['결과', [...body, ...ap('mass'), ...cen('mass')]]];
}

// 6. 알바 알토, MIT 베이커 하우스: 강을 따라 곧은 판 → 판을 물결로 휘어 방마다 강을 비스듬히 보게 → 강 쪽에 낮은 식당 덧붙이기
function baker() {
  const L = 110, Dp = 12, H = 6 * 3.3;
  const straight = [B(0, 0, L, Dp, 0, H)];
  const path = Array.from({ length: 23 }, (_, i) => { const x = (i / 22) * L; return [x, 8 * Math.sin((x / L) * 2.6 * Math.PI + 0.3) + (x > 90 ? (x - 90) * 0.2 : 0)]; });
  const wave = (t) => [P(band(path, Dp), 0, H, { smooth: true, tone: t })];
  const dining = (t) => [P([[38, -22], [70, -22], [70, -6], [38, -6]], 0, 7, { tone: t })];
  return [['강을 따라 곧은 판', straight], ['물결로 휘어 방마다 강을 비스듬히', wave('zone'), straight.map((s) => ({ ...s, tone: 'ghost' }))], ['강 쪽에 낮은 식당 덧붙이기', [...wave('mass'), ...dining('zone')]], ['결과', [...wave('mass'), ...dining('mass')]]];
}

// 7. 예른 웃손, 시드니 오페라 하우스: 곶 위의 단 → 두 홀을 나란히 → 한 구에서 잘라 낸 조개 지붕을 홀마다 씌우기
// 조개 하나: 등(뒤쪽 아래)에서 꼭짓점(앞쪽 위)으로 휜 등마루와, 등에서 두 발로 가는 밑변 사이를 세모 몇 장으로 어림한다. 앞(입)은 유리로 막는다.
function shell(cx, yBack, yMouth, w, h, z0, dir, t) {
  // dir = +1 이면 입이 북쪽(+y), -1 이면 남쪽(yMouth 로 이미 정해진다). 등마루와 밑변 사이에 바깥으로 부푼 줄을 하나 더 두어 구면처럼 보이게 한다
  const m = 4, rows = (sg) => {
    const ridge = [], mid = [], foot = [];
    for (let i = 0; i <= m; i++) {
      const u = i / m, y = yBack + (yMouth - yBack) * (1 - (1 - u) ** 1.6), s = Math.sin((u * Math.PI) / 2);
      ridge.push([cx, y, z0 + h * s]);
      mid.push([cx + sg * 0.42 * w * s ** 0.8, yBack + (yMouth - yBack) * u * 0.97, z0 + 0.5 * h * s]);
      foot.push([cx + sg * 0.5 * w * s ** 0.8, yBack + (yMouth - yBack) * u, z0]);
    }
    return [ridge, mid, foot];
  };
  const [Rg, Lm, Lf] = rows(-1), [, Rm, Rf] = rows(1), faces = [];
  const strip = (A, Bv, flip) => { for (let i = 0; i < m; i++) { const q = [A[i], A[i + 1], Bv[i + 1], Bv[i]]; faces.push(flip ? [q[0], q[2], q[1]] : [q[0], q[1], q[2]], flip ? [q[0], q[3], q[2]] : [q[0], q[2], q[3]]); } };
  strip(Rg, Lm, false); strip(Lm, Lf, false); strip(Rg, Rm, true); strip(Rm, Rf, true);
  faces.push([Lf[m], Lm[m], Rg[m], Rm[m], Rf[m]]); // 입(유리)
  faces.push([...Lf, ...[...Rf].reverse()]); // 바닥
  return { faces: faces.filter((f) => new Set(f.map((p) => p.join())).size >= 3), tone: t };
}
function opera() {
  const Z0 = 12;
  const podium = [P([[-58, 0], [58, 0], [62, 120], [40, 178], [-40, 178], [-62, 120]], 0, Z0)];
  const halls = (t) => [B(-48, 30, 38, 110, Z0, Z0 + 28, { tone: t }), B(8, 36, 34, 100, Z0, Z0 + 24, { tone: t })];
  const shells = (t) => [
    // 콘서트홀(서): 남쪽을 보는 작은 조개 하나, 북쪽을 보는 큰 조개 셋(가운데가 가장 높다)
    shell(-29, 62, 30, 40, 30, Z0, -1, t), shell(-29, 52, 98, 50, 55, Z0, 1, t), shell(-29, 92, 128, 44, 40, Z0, 1, t), shell(-29, 120, 150, 36, 27, Z0, 1, t),
    // 오페라 극장(동): 조금 작게
    shell(25, 66, 38, 36, 26, Z0, -1, t), shell(25, 58, 100, 44, 48, Z0, 1, t), shell(25, 96, 128, 38, 35, Z0, 1, t), shell(25, 122, 148, 30, 23, Z0, 1, t),
    // 식당(남서): 작은 조개 둘
    shell(-46, 26, 6, 16, 14, Z0, -1, t), shell(-46, 22, 40, 18, 17, Z0, 1, t),
  ];
  return [['곶 위의 단', podium], ['두 홀을 나란히', [...podium, ...halls('zone')]], ['한 구에서 잘라 낸 조개를 씌우기', [...podium, ...shells('zone')], halls('ghost')], ['결과', [...podium, ...shells('mass')]]];
}

// 8. 산티아고 칼라트라바, 터닝 토르소: 다섯 층 오각형 덩어리 → 아홉 개를 틈을 두고 쌓기 → 마디마다 돌려 꼭대기에서 90도
function torso() {
  const pent = [[-11, -10], [11, -11], [15, 3], [2, 14], [-13, 5]];
  const seg = 19.2, gap = 1.8, n = 9, H = n * (seg + gap);
  const one = [P(pent, 0, seg)];
  const core = [P(ngon(0, 0, 5, 12), 0, H, { smooth: true })];
  const stack = (t, twist) => Array.from({ length: n }, (_, k) => {
    const a0 = twist ? -k * 10 : 0, a1 = twist ? -(k + 1) * 10 : 0, z0 = k * (seg + gap);
    return P(rotP(pent, a0), z0, z0 + seg, { top: rotP(pent, a1), tone: t, sep: true });
  });
  // 등뼈: 오각형의 뾰족한 끝(북쪽 꼭짓점) 밖에 붙는 가는 기둥. 마디마다 함께 돈다
  const spine = (t) => Array.from({ length: n }, (_, k) => {
    const tip = (a) => rotP([[0.5, 14.5], [3.5, 14.5], [3.5, 18.5], [0.5, 18.5]], a);
    const z0 = k * (seg + gap);
    return P(tip(-k * 10), z0, z0 + seg + gap, { top: tip(-(k + 1) * 10), tone: t });
  });
  return [['다섯 층 오각형 하나', one], ['아홉 개를 틈을 두고 쌓기', [...core, ...stack('zone', false)]], ['마디마다 10도씩 돌려 90도, 등뼈', [...core, ...stack('zone', true), ...spine('zone')]], ['결과', [...core, ...stack('mass', true), ...spine('mass')]]];
}

// 9. 프라이 오토(귄터 베니슈와), 뮌헨 올림픽 경기장 지붕: 땅을 파 낸 경기장 그릇 → 서쪽 관중석 뒤에 돛대 → 돛대에 건 줄그물 지붕(안장 꼴 면 여러 장)
function munich() {
  const N = 28, ring = (a, b, k) => [a * Math.cos((2 * Math.PI * k) / N), b * Math.sin((2 * Math.PI * k) / N)];
  const plane3 = ([x1, y1, z1], [x2, y2, z2], [x3, y3, z3]) => { const ux = x2 - x1, uy = y2 - y1, uz = z2 - z1, vx = x3 - x1, vy = y3 - y1, vz = z3 - z1; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; return [-nx / nz, -ny / nz, (nx * x1 + ny * y1 + nz * z1) / nz]; };
  // 그릇: 바깥 둘레(흙 언덕 꼭대기, 높이 10)에서 안쪽(경기장 바닥 높이 1)으로 내려가는 관중석 조각
  const bowl = Array.from({ length: N }, (_, k) => {
    const o0 = ring(125, 95, k), o1 = ring(125, 95, k + 1), i0 = ring(78, 52, k), i1 = ring(78, 52, k + 1);
    const pl = plane3([...o0, 10], [...o1, 10], [...i0, 1]);
    return P([o0, o1, i1, i0], 0, 10, { plane: pl, sep: true });
  });
  // 지붕은 서쪽 반(각 100°~260°)만 덮는다
  const M = 10, a0 = (100 * Math.PI) / 180, a1 = (250 * Math.PI) / 180;
  const at = (a, b, k, z) => { const t = a0 + ((a1 - a0) * k) / M; return [a * Math.cos(t), b * Math.sin(t), z]; };
  const inner = Array.from({ length: M + 1 }, (_, k) => at(92, 66, k, 24 + (k % 2 ? 3 : 0)));
  const midR = Array.from({ length: M + 1 }, (_, k) => at(118, 90, k, k % 2 ? 46 : 30));
  const outer = Array.from({ length: M + 1 }, (_, k) => at(150, 118, k, k % 2 ? 14 : 4));
  const tris = [];
  for (let k = 0; k < M; k++) {
    tris.push([inner[k], inner[k + 1], midR[k + 1]], [inner[k], midR[k + 1], midR[k]], [midR[k], midR[k + 1], outer[k + 1]], [midR[k], outer[k + 1], outer[k]]);
  }
  const roof = (t) => [{ faces: tris, open: true, tone: t }];
  // 돛대: 지붕 바깥(반지름 약 1.25 배)에 서서, 꼭대기에서 줄로 지붕의 높은 점을 매단다
  const peaks = [3, 7].map((k) => midR[k]);
  const mastTop = peaks.map(([x, y]) => [x * 1.28, y * 1.28, 76]);
  const rod = (p, q, w = 0.7) => { const d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d) || 1, n = [(-d[1] / l) * w, (d[0] / l) * w]; return { faces: [[p, q, [q[0] + n[0], q[1] + n[1], q[2]], [p[0] + n[0], p[1] + n[1], p[2]]]], open: true }; };
  const masts = (t) => mastTop.map(([x, y, z]) => P(ngon(x * 1.04, y * 1.04, 1.8, 8), 0, z, { top: ngon(x, y, 1.0, 8), tone: t }));
  const cables = (t) => mastTop.flatMap((m, i) => [rod(m, peaks[i]), rod(m, [peaks[i][0] * 1.32, peaks[i][1] * 1.32, 0])].map((c) => ({ ...c, tone: t })));
  return [['땅을 파 낸 경기장 그릇', bowl], ['서쪽 관중석 뒤에 돛대', [...bowl, ...masts('zone')]], ['줄그물을 걸어 안장 꼴 지붕', [...bowl, ...masts('mass'), ...cables('zone'), ...roof('zone')]], ['결과', [...bowl, ...masts('mass'), ...cables('mass'), ...roof('mass')]]];
}

export const MODELS = { shard, leadenhall, gherkin, dancing, sagrada, baker, opera, torso, munich };
