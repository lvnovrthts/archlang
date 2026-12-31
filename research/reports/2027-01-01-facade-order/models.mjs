// 아홉 곳 단계 그림(F1~F9). 치수는 m. 자료에 있는 수는 캡션에 근거를 달고 나머지는 어림이다.
import { box, prism, openBox, wall, grid, lines, arc, rect, Z, stepFigure, sarea } from './facade.mjs';

// 윤곽 foot 의 변마다 구멍 난 벽을 세우고 윗면을 덮는다. fn(L, i) → 구멍 목록
const facet = (foot, z0, z1, fn, o = {}) => {
  const f = sarea(foot) < 0 ? [...foot].reverse() : foot;
  return { ...o, faces: [...f.flatMap((a, i) => { const b = f[(i + 1) % f.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return wall(a, b, z0, z1, fn(L, i, a, b) ?? []).faces; }), { pts: f.map(([x, y]) => [x, y, z1]) }] };
};
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// F1 와일더니스: 4 m 격자, 아치, 바깥 알루미늄 틀, 가운데 등불방
const P = 4, NX = 6, NY = 4, W1 = P * NX, D1 = P * NY, H1 = 4.7;
const archAt = (u, r = 1.6, s = 2.5) => ({ poly: [[u - r, 0.15], [u + r, 0.15], [u + r, s], ...arc(u, s, r, 0, 180, 12).slice(1)], depth: 0.45 });
const split = (u, r = 1.6, s = 2.5) => { // 세 조각: 양옆 타공 띠, 가운데 유리
  const m = 0.85, g = 0.1, a = (Math.acos(m / r) * 180) / Math.PI, b = (Math.acos((m - g) / r) * 180) / Math.PI;
  return [
    { poly: [[u + m, 0.15], [u + r, 0.15], ...arc(u, s, r, 0, a, 5)], depth: 0.3, back: 'mass' },
    { poly: [[u - r, 0.15], [u - m, 0.15], ...arc(u, s, r, 180 - a, 180, 5)], depth: 0.3, back: 'mass' },
    { poly: [[u - m + g, 0.15], [u + m - g, 0.15], ...arc(u, s, r, b, 180 - b, 7)], depth: 0.45 },
  ];
};
const mids = (n) => range(n, (i) => P * (i + 0.5));
const body1 = (f) => openBox(0, 0, W1, D1, 0, H1, { S: mids(NX).flatMap((u) => f(u)), W: mids(NY).flatMap((u) => f(u)) });
const lan = (f) => openBox(P * 2, P, P * 2, P * 2, H1, H1 + 2.9, { S: [2, 6].flatMap((u) => f(u)), W: [2, 6].flatMap((u) => f(u)) });
const lanA = (u) => ({ poly: [[u - 1.5, H1 + 0.3], [u + 1.5, H1 + 0.3], [u + 1.5, H1 + 1.1], ...arc(u, H1 + 1.1, 1.5, 0, 180, 10).slice(1)], depth: 0.3 });
const tray = [
  ...range(NX + 1, (i) => box(i * P - 0.16, -0.35, 0.32, 0.35, 0, H1)), ...range(NY, (i) => box(-0.35, (i + 1) * P - 0.16, 0.35, 0.32, 0, H1)),
  box(-0.35, -0.35, 0.35, 0.51, 0, H1),
  prism([[-0.35, -0.35], [W1 + 0.16, -0.35], [W1 + 0.16, D1 + 0.16], [-0.35, D1 + 0.16]], H1, H1 + 0.3),
];
const plinth = box(-0.9, -0.9, W1 + 1.6, D1 + 1.6, -1.1, 0);
const lanUp = (f) => { const s = lan(f); return { ...s, faces: s.faces.map((q) => ({ ...q, pts: q.pts.map(([x, y, z]) => [x, y, z + 0.3]), rings: q.rings?.map((r) => r.map(([x, y, z]) => [x, y, z + 0.3])) })) }; };
const F1 = stepFigure('F1', '모리스+컴퍼니, 와일더니스 식당(2019). (a) 한 층짜리 상자 (b) 4 m 격자의 칸마다 아치를 뚫는다 (c) 칸마다 아치를 셋으로 갈라 가운데는 유리, 양옆은 타공판으로 두고, 앞에 알루미늄 틀을 한 겹 덧댄다. 격자 가운데 칸은 위로 올려 등불방으로 만든다 (d) 돌 기단 위에 앉힌 결과 [C1, C2]. 격자 4 m 만 자료의 수이고 칸 수(6×4)와 깊이는 어림이다. 얼굴 면을 남쪽에 놓았다.', [
  ['상자', [box(0, 0, W1, D1, 0, H1)]],
  ['칸마다 아치 뚫기', Z([body1((u) => [archAt(u)])])],
  ['틀 덧대기, 등불방 올리기', [body1(split), ...Z(tray), ...Z([lanUp((u) => [lanA(u)])])]],
  ['기단에 앉힌 결과', [plinth, body1(split), ...tray, lanUp((u) => [lanA(u)])]],
]);

// F2 마르바흐 현대문학관: 계단진 기단 위 정자, 가는 콘크리트 기둥
const c2 = 0.34, pv = { x: 9, y: 8, w: 21, d: 14, z: 5, h: 6 };
const colRow = (x0, x1, y0, y1, n, m, z0, z1) => [...range(n, (i) => box(x0 + (i * (x1 - x0 - c2)) / (n - 1), y0, c2, c2 * 1.5, z0, z1)), ...range(m, (i) => box(x0, y0 + ((i + 1) * (y1 - y0 - c2)) / m, c2 * 1.5, c2, z0, z1))];
const base2 = box(0, 0, 34, 26, 0, pv.z), T = pv.z + pv.h;
const roof2 = box(pv.x, pv.y, pv.w, pv.d, T - 0.55, T), core2 = (o) => openBox(pv.x + 2.4, pv.y + 2.4, pv.w - 4.8, pv.d - 4.8, pv.z, T - 0.55, { S: [{ u: 1.2, z: pv.z + 0.1, w: 13.8, h: 5, depth: 0.2 }], W: [{ u: 1.2, z: pv.z + 0.1, w: 6.8, h: 5, depth: 0.2 }], ...o });
const cols2 = colRow(pv.x, pv.x + pv.w, pv.y, pv.y + pv.d, 15, 9, pv.z, T - 0.55);
const low = openBox(0, 0, 34, 26, 0, pv.z, { S: [{ u: 1.2, z: 0.2, w: 21, h: 4.2, depth: 2.2 }] });
const lowCols = range(14, (i) => box(1.2 + (21 / 14) * (i + 0.5) - c2 / 2, 0, c2, c2 * 1.5, 0.2, 4.4));
const F2 = stepFigure('F2', '데이비드 치퍼필드, 마르바흐 현대문학관(2006). (a) 비탈에 계단지게 앉힌 두 덩어리. 큰 쪽이 전시실, 위쪽이 입구 정자다 (b) 정자의 벽을 안으로 물리고 지붕판만 남긴다 (c) 그 둘레에 가는 콘크리트 기둥을 고르게 세운다. 둥근 기둥이 아니라 네모 기둥이다 (d) 아래 덩어리에도 같은 기둥 줄을 한 번 더 쓴 결과 [C7, C8, C47]. 기둥 수(15×10), 기둥 굵기, 높이는 어림이고 아래 단은 하나로 줄였다.', [
  ['계단진 두 덩어리', [base2, box(pv.x, pv.y, pv.w, pv.d, pv.z, T)]],
  ['벽 물리기', [base2, ...Z([roof2, core2()])]],
  ['열주 두르기', [base2, roof2, core2(), ...Z(cols2)]],
  ['결과', [low, ...lowCols, roof2, core2(), ...cols2]],
]);

// F3 햄스테드 맨션 블록: 벽돌 몸통, 둥글고 모딴 돌출창, 벽돌 처마, 가벼운 위 두 층
const FH = 3.2, W3 = 20, D3 = 16;
const cham = (u, w, d, c) => [[u, 0], [u + c, -d], [u + w - c, -d], [u + w, 0]]; // 남쪽 모딴 돌출
const footS = [...cham(1.6, 6, 1.7, 1.5), ...arc(13.4, 0, 2.9, 180, 360, 8), [W3, 0]];
const footW = [[0, D3], ...[[0, 13.6], [-1.6, 12.2], [-1.6, 8.9], [0, 7.5]]];
const foot3 = [...[[0, 0]], ...footS, [W3, D3], ...footW, [0, 5.2], ...[[-1.1, 4.5], [-1.1, 2.2], [0, 1.5]]];
const win3 = (z0, n, h = 2.2) => (L) => (L < 0.95 ? [] : range(n, (k) => { const w = Math.min(L - 0.5, 1.7); return { u: (L - w) / 2, z: z0 + k * FH + 0.5, w, h, depth: 0.45 }; }));
const up3 = rect(0.9, 0.9, W3 - 0.9, D3 - 0.9), win3u = (L) => { const n = Math.round(L / 2.6), p = L / n; return range(n * 2, (k) => ({ u: (k % n) * p + 0.35, z: 13.5 + Math.floor(k / n) * FH, w: p - 0.7, h: 2.4, depth: 0.15 })); };
const grow = (f, d) => f.map(([x, y]) => { const s = 1 + d / 9, cx = W3 / 2, cy = D3 / 2; return [cx + (x - cx) * s, cy + (y - cy) * s]; });
const H3 = FH * 4, corn = prism(grow(foot3, 0.35), H3, H3 + 0.45);
const F3 = stepFigure('F3', '서지슨 베이츠, 햄스테드 맨션 블록(2022). (a) 여섯 층 덩어리 (b) 아래 네 층의 둘레를 모따거나 둥글게 내밀어 돌출창으로 만든다 (c) 그 면마다 깊은 창을 하나씩 층층이 뚫고, 옅은 벽돌 처마로 끊는다 (d) 위 두 층은 가볍게 물려 세운 결과 [C12, C13]. 두 동 가운데 하나만, 스무 개가 넘는 면을 줄여 그렸다. 돌출창의 수와 자리, 깊이는 어림이다.', [
  ['여섯 층 덩어리', [box(0, 0, W3, D3, 0, FH * 6 + 0.45)]],
  ['돌출창 내밀기', [...Z([prism(foot3, 0, H3)]), box(0, 0, W3, D3, H3, FH * 6 + 0.45)]],
  ['면마다 창, 처마', [...Z([facet(foot3, 0, H3, win3(0, 4)), corn]), box(0.9, 0.9, W3 - 1.8, D3 - 1.8, H3 + 0.45, FH * 6 + 0.45)]],
  ['위 두 층을 물린 결과', [facet(foot3, 0, H3, win3(0, 4)), corn, facet(up3, H3 + 0.45, FH * 6 + 0.45, win3u), box(0.7, 0.7, W3 - 1.4, D3 - 1.4, FH * 6 + 0.45, FH * 6 + 0.8)]],
]);

// F4 브레머 란데스방크: 중정, 벽돌 기둥 줄, 오목한 아치
const p4 = 3.2, nS = 11, nW = 9, W4 = p4 * nS, D4 = p4 * nW, d4 = 0.75, G4 = 5.4, h4 = 3.5, H4 = G4 + h4 * 5 + 1.2;
const slot = (i) => { const u = p4 * (i + 0.5), r = 1.15, s = H4 - 2.1; return { poly: [[u - r, G4 + 0.5], [u + r, G4 + 0.5], [u + r, s], ...arc(u, s, r, 0, 180, 6).slice(1)], depth: d4, back: null }; };
const gate = (u, w) => ({ poly: [[u - w / 2, 0], [u + w / 2, 0], [u + w / 2, 2.6], ...arc(u, 2.6, w / 2, 0, 180, 8).slice(1)], depth: d4, back: null });
const front4 = (n, big) => [...range(n, slot), ...big];
const gS = [...[0, 1, 2, 3].map((k) => gate(p4 * (k + 0.5), 2.3)), gate(p4 * 5.5, 5), ...[7, 8, 9, 10].map((k) => gate(p4 * (k + 0.5), 2.3))], gW = range(nW, (k) => gate(p4 * (k + 0.5), 2.3));
const shell4 = (o) => ({ faces: [...wall([0, 0], [W4, 0], 0, H4, front4(nS, gS)).faces, ...wall([0, D4], [0, 0], 0, H4, front4(nW, gW)).faces], ...o });
const c4 = { x: 12, y: 9.5, w: 13, d: 9 };
const ringTop = (x0, y0, x1, y1, z) => [ // 중정을 뺀 윗면 네 조각
  [[x0, y0], [x1, y0], [x1, c4.y], [x0, c4.y]], [[x0, c4.y + c4.d], [x1, c4.y + c4.d], [x1, y1], [x0, y1]], [[x0, c4.y], [c4.x, c4.y], [c4.x, c4.y + c4.d], [x0, c4.y + c4.d]], [[c4.x + c4.w, c4.y], [x1, c4.y], [x1, c4.y + c4.d], [c4.x + c4.w, c4.y + c4.d]]].map((q) => ({ pts: q.map(([x, y]) => [x, y, z]) }));
const yard = { faces: [ // 중정 안벽: 보이는 두 면(동쪽 벽의 서면, 북쪽 벽의 남면)
  ...wall([c4.x, c4.y + c4.d], [c4.x + c4.w, c4.y + c4.d], 0, H4, grid(5, 0.5, 2.5, 1.9, range(5, (k) => G4 + k * h4 + 0.4), 2.5)).faces,
  ...wall([c4.x + c4.w, c4.y + c4.d], [c4.x + c4.w, c4.y], 0, H4, grid(3, 0.6, 2.8, 2.1, range(5, (k) => G4 + k * h4 + 0.4), 2.5)).faces] };
const bodyIn = (S, W, i, top = true) => ({ faces: [...wall([i, i], [W4, i], 0, H4, S).faces, ...wall([i, D4], [i, i], 0, H4, W).faces, ...(top ? ringTop(0, 0, W4, D4, H4) : []), ...yard.faces] });
const w4 = (n, o) => grid(n, 0.75 - o, p4, 1.7, range(5, (k) => G4 + k * h4 + 0.7), 2.3, { depth: 0.12 });
const w4W = (n) => grid(n, 0.75, p4, 1.7, range(5, (k) => G4 + k * h4 + 0.7), 2.3, { depth: 0.12 });
const inner4 = bodyIn([...w4(nS, d4), { u: 0, z: 0.1, w: W4 - d4 - 0.1, h: 4.6, depth: 0.1 }], [...w4W(nW), { u: 0.1, z: 0.1, w: D4 - d4 - 0.2, h: 4.6, depth: 0.1 }], d4);
const plain4 = { faces: [...wall([0, 0], [W4, 0], 0, H4).faces, ...wall([0, D4], [0, 0], 0, H4).faces, ...ringTop(0, 0, W4, D4, H4), ...yard.faces] };
const fr = { faces: [] }; const cap4 = [box(-0.25, -0.25, W4 + 0.25, 0.25, G4 - 0.35, G4 + 0.1), box(-0.25, 0, 0.25, D4, G4 - 0.35, G4 + 0.1), box(-0.25, -0.25, W4 + 0.25, 0.25, H4 - 0.45, H4), box(-0.25, 0, 0.25, D4, H4 - 0.45, H4)];
const F4 = stepFigure('F4', '카루소 세인트 존, 브레머 란데스방크(2016). (a) 블록을 채운 덩어리 (b) 가운데를 하늘까지 비워 방마다 창을 갖게 한다 (c) 바깥 벽을 두껍게 하고 칸마다 세로로 오목하게 파, 남은 벽돌이 가는 기둥 줄이 된다 (d) 층 띠와 처마로 묶은 결과 [C16~C18]. 칸 수(11×9), 아치의 자리, 깊이 0.75 m 는 어림이고 옛 석조 입면이 남은 북쪽은 그리지 않았다.', [
  ['블록을 채운 덩어리', [box(0, 0, W4, D4, 0, H4)]],
  ['중정 파기', Z([plain4])],
  ['벽을 오목하게 파기', [inner4, Z([shell4()])[0]]],
  ['띠와 처마로 묶은 결과', [inner4, shell4(), ...cap4]],
]);

// F5 콜렌베르크 사무소: 8 × 8 m, 여섯 층, 창 하나씩 옆으로 밀기
const W5 = 8.2, D5 = 8, z5 = [0, 3.8, 7, 10, 13, 16], H5 = 19;
const win5 = (off, L, w) => z5.map((z, k) => (k === 0 ? { u: 0.5, z: 0.15, w: L - 1, h: 3, depth: 0.12 } : { u: off(k, L, w), z: z + 0.75, w, h: 1.85, depth: 0.12 }));
const mid = (k, L, w) => (L - w) / 2, sh = (a) => (k, L, w) => (k % 2 === a ? 0.45 : L - w - 0.45);
const b5 = (f, g) => openBox(0, 0, W5, D5, 0, H5, { S: win5(f, W5, 5.2), W: win5(g, D5, 5.2) });
const seam = lines([[[0, 0, H5], [0, 0, 0]]]);
const F5 = stepFigure('F5', '디너 앤 디너, 콜렌베르크 사무소(1995). (a) 65 ㎡ 모퉁이 땅을 채운 여섯 층 덩어리 (b) 층마다 면마다 큰 창을 하나씩만 뚫는다 (c) 같은 창을 층마다 옆으로 민다. 층띠도 기둥 표시도 넣지 않는다 (d) 결과 [C21, C22]. 여섯 층, 땅 넓이, 벽 두께 36 cm 는 자료의 수이고 창 크기와 미는 차례는 어림이다. 맞붙은 이웃집은 뺐다.', [
  ['모퉁이를 채운 덩어리', [box(0, 0, W5, D5, 0, H5)]],
  ['층마다 큰 창 하나', Z([b5(mid, mid)])],
  ['창을 옆으로 밀기', Z([b5(sh(1), sh(0))])],
  ['결과', [b5(sh(1), sh(0))]],
]);

// F6 그림 도서관: 22 m 몸통과 38 m 몸통, 돌기둥 줄, 폭이 다른 세로 창
const L6 = 48, B6 = 24, T6 = 18, m6 = 3;
const widths = [0.75, 0.75, 1.2, 2.1, 2.1, 1.2];
const slits = (L, z0, z1, off = 0, step = 5.2) => { const n = Math.round(L / m6), k = Math.round((z1 - z0 - 1.2) / step), st = (z1 - z0 - 1.2) / k; return range(n * k, (q) => { const i = q % n, r = Math.floor(q / n), w = widths[(i + off + (r % 2) * 3) % 6]; return { u: i * m6 + (m6 - w) / 2, z: z0 + 0.8 + r * st, w, h: st - 0.8, depth: 0.22 }; }); };
const even = (L, z0, z1, step = 5.2) => slits(L, z0, z1, 0, step).map((h) => ({ ...h, u: h.u + h.w / 2 - 0.6, w: 1.2 }));
const lowb = (f) => openBox(0, T6, B6, L6 - T6, 0, 22, { W: f(L6 - T6, 0, 22, 2) }), high = (f) => openBox(0, 0, B6, T6, 0, 38, { S: f(B6, 0, 38, 4), W: f(T6, 0, 38, 2) });
const ev = (L, a, b) => even(L, a, b), va = (L, a, b, o) => slits(L, a, b, o);
const F6 = stepFigure('F6', '막스 두들러, 야코프·빌헬름 그림 도서관(2009). (a) 이웃 처마에 맞춘 22 m 몸통과 도서관임을 알리는 38 m 몸통 (b) 서가 간격 1.5 m 에서 나온 격자로 똑같은 세로 창을 줄 세운다 (c) 격자는 두고 창 폭만 바꾼다. 서가 앞은 좁게, 열람석 앞은 넓게 (d) 결과 [C25, C26]. 높이 둘과 1.5 m 는 자료의 수다. 화면에 보이도록 격자 두 칸(3 m)을 하나로 묶었고, 길이는 잘라 줄였으며 창 높이와 물린 깊이는 어림이다.', [
  ['22 m 와 38 m', [box(0, T6, B6, L6 - T6, 0, 22), box(0, 0, B6, T6, 0, 38)]],
  ['고른 세로 창', Z([lowb(ev), high(ev)])],
  ['창 폭 바꾸기', Z([lowb(va), high(va)])],
  ['결과', [lowb(va), high(va)]],
]);

// F7 라이프니츠콜로나덴: 두 층 열주, 납작기둥, 처마, 물린 꼭대기 층
const n7 = 8, p7 = 4, W7 = n7 * p7, D7 = 15, A7 = 7, f7 = 2.75, R7 = A7 + f7 * 5, col7 = (x, y) => prism(range(14, (i) => [x + 0.38 * Math.cos((i * Math.PI) / 7), y + 0.38 * Math.sin((i * Math.PI) / 7)]), 0, A7 - 0.9, { smooth: true });
const wz = range(5, (k) => A7 + k * f7 + 0.55);
const w7 = grid(n7 * 2, 0.55, p7 / 2, 0.95, wz, 1.75, { depth: 0.3 }), w7W = grid(6, 0.75, 2.4, 1.1, [...wz, 0.9, 4.1], 1.75, { depth: 0.3 });
const cut7 = 3.6, w7G = w7W.filter((h) => h.z > 6 || h.u + h.w < D7 - cut7);
const body7 = (S, W) => ({ faces: [ // 1·2층을 파낸 몸통
  ...wall([0, 0], [W7, 0], A7, R7, S).faces, ...wall([0, D7], [0, 0], 0, R7, W, { outer: [[0, 0], [D7 - cut7, 0], [D7 - cut7, A7], [D7, A7], [D7, R7], [0, R7]] }).faces,
  ...wall([0, cut7], [W7, cut7], 0, A7, range(n7, (i) => ({ u: i * p7 + 0.5, z: 0.2, w: 3, h: 5.6, depth: 0.2 }))).faces,
  { pts: [[0, 0, A7], [0, cut7, A7], [W7, cut7, A7], [W7, 0, A7]] }, { pts: [[0, 0, R7], [W7, 0, R7], [W7, D7, R7], [0, D7, R7]] }] });
const beam7 = [box(0, 0, W7, 0.8, A7 - 0.9, A7)], cols7 = range(n7, (i) => col7(i * p7 + 2, 0.4));
const lis = [...range(n7 + 1, (i) => box(Math.min(Math.max(i * p7 - 0.35, 0), W7 - 0.7), -0.18, 0.7, 0.18, A7 + 0.3, R7)), ...[A7 - 0.05].map((z) => box(-0.18, -0.28, W7 + 0.18, 0.28, z, z + 0.35))];
const eave = box(-0.7, -0.7, W7 + 0.7, D7 + 0.7, R7, R7 + 0.5), att = openBox(1.6, 1.6, W7 - 1.6, D7 - 1.6, R7 + 0.5, R7 + 3.1, { S: grid(n7 * 2 - 1, 0.9, 2, 1, [R7 + 0.8], 1.8, { depth: 0.2 }), W: grid(5, 0.8, 2.5, 1.1, [R7 + 0.8], 1.8, { depth: 0.2 }) }), cap7 = box(1.3, 1.3, W7 - 1.3, D7 - 1, R7 + 3.1, R7 + 3.4);
const F7 = stepFigure('F7', '한스 콜호프, 라이프니츠콜로나덴(2001). (a) 광장 한쪽을 막는 긴 판 (b) 아래 두 층을 파내고 둥근 기둥 줄로 받친다 (c) 위층에 창을 짝지어 뚫고, 납작기둥과 띠와 처마를 얇게 덧대어 돌이 쌓인 것처럼 보이게 한다 (d) 물린 꼭대기 층까지 얹은 결과 [C29~C31]. 길이 100 m 쯤 가운데 여덟 칸만 잘라 그렸다. 기둥 재료는 자료에 따라 화강석이거나 인조석이다. 기둥 지름 76 cm, 높이 6 m 남짓은 자료의 수이고 간격과 창 수, 돌출 깊이는 어림이다.', [
  ['긴 판의 한 토막', [box(0, 0, W7, D7, 0, R7)]],
  ['두 층 파내고 기둥 줄', [body7([], []), ...Z([...beam7, ...cols7])]],
  ['창과 납작기둥, 처마', [...beam7, ...cols7, body7(w7, w7G), ...Z([...lis, eave])]],
  ['결과', [...beam7, ...cols7, body7(w7, w7G), ...lis, eave, att, cap7]],
]);

// F8 리슨 갤러리 2: 이웃의 층선, 한 폭 유리, 닫힌 판의 축
const W8 = 7, D8 = 11, z8 = [0, 3.5, 7.3, 10.4], H8 = 12.9, nb = -6.2;
const near = openBox(nb, 0.02, 6.2, D8, 0, H8 + 0.4, { S: [{ u: 0.5, z: 0.6, w: 3.3, h: 2.3, depth: 0.15 }, { u: 4.4, z: 0.1, w: 1.1, h: 2.8, depth: 0.25 }, ...grid(2, 1, 2.6, 1.3, [4.2, 7.9], 2.2, { depth: 0.2 }), ...grid(2, 1.1, 2.6, 1.1, [10.8], 1.2, { depth: 0.2 })] });
const fl8 = z8.slice(1).map((z) => box(0, -0.12, W8, 0.12, z - 0.18, z + 0.05));
const glass8 = [{ u: 0.3, z: 0.1, w: 4.7, h: 3.05, depth: 0.25 }, { u: 5.2, z: 0.1, w: 1.5, h: 3.05, depth: 0.45 }, { u: 0.3, z: 3.75, w: 6.4, h: 3.2, depth: 0.25 }];
const b8 = (S) => openBox(0, 0, W8, D8, 0, H8, { S });
const ax = [{ u: 1.7, z: 7.7, w: 3.6, h: 2.2, depth: 0.1, back: 'mass' }, { u: 1.2, z: 10.7, w: 4.6, h: 1.8, depth: 0.2, back: 'mass' }];
const mull = [2.1, 4.25].map((u) => box(u + 0.25, 0.1, 0.1, 0.15, 3.75, 6.95)), mullG = [box(2.55, 0.1, 0.1, 0.15, 0.1, 3.15)];
const F8 = stepFigure('F8', '토니 프레튼, 리슨 갤러리 2(1992). 왼쪽은 19세기 이웃집이다. (a) 이웃 사이를 채운 좁은 덩어리 (b) 이웃의 층선을 그대로 이어 온다 (c) 1층은 이웃처럼 진열창과 문으로, 2층은 한 폭 유리로 연다 (d) 위에는 닫힌 문짝과 금속 판을 한 축에 세운 결과. 축이 건물을 이웃만큼 좁아 보이게 한다 [C33, C34]. 폭과 높이, 창 나눔은 어림이다.', [
  ['이웃 곁의 덩어리', [near, box(0, 0, W8, D8, 0, H8)]],
  ['이웃의 층선 잇기', [near, box(0, 0, W8, D8, 0, H8), ...Z(fl8)]],
  ['한 폭 유리로 열기', [near, ...Z([b8(glass8), ...mull, ...mullG]), ...fl8]],
  ['닫힌 판을 한 축에 둔 결과', [near, b8([...glass8, ...ax]), ...mull, ...mullG, ...fl8]],
]);

// F9 임 비르흐 학교: 네 층 콘크리트 몸통, 조금 도드라진 벽기둥, 그 사이를 채운 창
const p9 = 3.4, n9 = 9, m9 = 4, W9 = p9 * n9, D9 = p9 * m9, H9 = [4.4, 3.6, 3.6, 3.6], Zs = [0, 4.4, 8, 11.6], T9 = 15.6, gx = -15, gd = 17, gh = 9;
const w9 = (n, floors) => floors.flatMap((k) => range(n, (i) => ({ u: i * p9 + 0.3, z: Zs[k] + 0.75, w: p9 - 0.6, h: H9[k] - 1.05, depth: 0.28 })));
const main9 = (o) => openBox(0, 0, W9, D9, 0, T9, o), gym9 = (o) => openBox(-p9 * 4, -6.8, p9 * 4, D9 + 6.8, 0, gh, o);
const strip = [...range(n9 + 1, (i) => box(i * p9 - (i ? 0.22 : 0), -0.16, i && i < n9 ? 0.44 : 0.22, 0.16, 0, T9)), ...range(4, (i) => box(-p9 * 4 + i * p9 + (i ? -0.22 : 0), -6.96, i ? 0.44 : 0.22, 0.16, 0, gh)), box(-0.22, -6.96, 0.22, 0.16, 0, gh), ...range(7, (i) => box(-p9 * 4 - 0.16, -6.8 + i * p9 - (i ? 0.22 : 0.16), 0.16, i && i < 6 ? 0.44 : i ? 0.22 : 0.38, 0, gh)), ...range(4, (i) => box(-0.16, D9 - 0.22 - i * p9, 0.16, i ? 0.44 : 0.22, gh, T9)), box(-0.16, -0.16, 0.16, 0.38, gh, T9)];
const upW = w9(m9, [2, 3]).map((h) => (h.z < gh ? { ...h, h: h.h - (gh + 0.4 - h.z), z: gh + 0.4 } : h));
const gS9 = [...range(4, (i) => ({ u: i * p9 + 0.3, z: 0.4, w: p9 - 0.6, h: 3.2, depth: 0.28 })), ...range(4, (i) => ({ u: i * p9 + 0.3, z: 5.2, w: p9 - 0.6, h: 3, depth: 0.28 }))], gW9 = range(6, (i) => ({ u: i * p9 + 0.3, z: 5.2, w: p9 - 0.6, h: 3, depth: 0.28 }));
const m9w = main9({ S: w9(n9, [0, 1, 2, 3]), W: upW }), g9w = gym9({ S: gS9, W: gW9 });
const F9 = stepFigure('F9', '페터 메르클리, 임 비르흐 학교(2004). (a) 교실 네 층 덩어리와 체육관 덩어리 (b) 같은 칸으로 큰 창을 뚫는다. 층 높이는 쓰임에 따라 다르다 (c) 조금 도드라진 콘크리트 벽기둥을 모든 면에 고르게 붙여 다른 덩어리를 한 식구로 묶는다 (d) 결과 [C36]. 네 층과 벽기둥은 자료에 있고, 칸 수와 폭, 도드라진 깊이와 덩어리의 배치는 어림이다.', [
  ['교실과 체육관', [main9({}), gym9({})]],
  ['같은 칸의 큰 창', Z([m9w, g9w])],
  ['벽기둥 세우기', [m9w, g9w, ...Z(strip)]],
  ['결과', [m9w, g9w, ...strip]],
]);

export const STEPS = [F1, F2, F3, F4, F5, F6, F7, F8, F9];
export const kit = { facet, range };
