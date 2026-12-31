// 아홉 곳의 단계 그림(F1~F9). 좌표 m. 치수는 자료에 있으면 그대로, 없으면 어림(캡션에 적음).
import { box, openBox, prism, wall, poly3, extrude, grid, lines, Z, arc, rect, stepFigure } from './facade.mjs';
const q3 = (pts, tone) => ({ pts, tone });
// 길 따라 뽑은 네모 관: pts = [[x,y,z]...], 폭 w, 높이 h. 꺾이는 자리는 연귀로 만난다
const tube = (pts, w, h, o = {}) => { const n = pts.length, sec = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[0] - u[0]) / l, (v[1] - u[1]) / l]; }, d1 = i ? d(a, p) : d(p, b), d2 = i < n - 1 ? d(p, b) : d1, m = [d1[0] + d2[0], d1[1] + d2[1]], l = Math.hypot(...m), t = [m[0] / l, m[1] / l], k = w / 2 / (t[0] * d1[0] + t[1] * d1[1]), N = [t[1] * k, -t[0] * k]; return [[p[0] + N[0], p[1] + N[1]], [p[0] - N[0], p[1] - N[1]]].flatMap(([x, y]) => [[x, y, p[2]], [x, y, p[2] + h]]); });
  if (o.onWall) for (const i of [0, n - 1]) { const p = pts[i], e = pts[i ? n - 2 : 1], l = Math.hypot(e[0] - p[0], e[1] - p[1]), H = (w / 2 * l) / Math.abs(e[1] - p[1]), sg = i ? 1 : -1; sec[i] = [p[0] + sg * H, p[0] - sg * H].flatMap((x) => [[x, p[1], p[2]], [x, p[1], p[2] + h]]); } const f = [[sec[0][0], sec[0][1], sec[0][3], sec[0][2]], [sec[n - 1][0], sec[n - 1][2], sec[n - 1][3], sec[n - 1][1]]]; for (let i = 0; i + 1 < n; i++) { const [a, b, c, d] = sec[i], [A, B, C, D] = sec[i + 1]; f.push([a, A, B, b], [C, c, d, D], [b, B, D, d], [c, C, A, a]); } return { ...o, faces: f.map((pts) => ({ pts })) }; };

// ── F1 시자, 이베레 카마르구: 얼굴(물가 쪽)을 남쪽에. 몸통 30 × 22, 네 층, 높이 21
const IW = 38, IH = 25; const curve = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [6.4 + (IW - 12.8) * t, 4.2 * Math.sin(Math.PI * t) ** 1.2]; });
const ibBody = (cur, tone) => [{ ...prism(cur ? [[0, 0], ...curve, [IW, 0], [IW, 20], [0, 20]] : rect(0, 0, IW, 20), 0, IH, { tone }), sep: true }];
const ibFace = (tone) => { const b = prism([[0, 0], ...curve, [IW, 0], [IW, 20], [0, 20]], 0, IH, { tone }); b.faces.forEach((f, i) => { if (i > 2 && i < 15) f.smooth = 'c'; }); return [b]; };
const Y0 = -0.001, armP = [[[2.4, Y0, 4.4], [6.5, -7.5, 5], [29, -7.5, 6.6], [35.2, Y0, 7.2]], [[2.8, Y0, 11.6], [11, -7.5, 12.2], [32, -7.5, 13.8], [35.6, Y0, 14.2]], [[2.4, Y0, 18.6], [7, -7.5, 19], [25, -7.5, 20.2], [34.4, Y0, 20.8]]];
const arms = (tone) => armP.map((p) => tube(p, 2.6, 3, { tone, sep: true, onWall: 1 }));
const slot = (a, b, t0, t1, z0, h) => { const at = (t, dz) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return [a[0] + (b[0] - a[0]) * t + N[0] * 1.33, a[1] + (b[1] - a[1]) * t + N[1] * 1.33, a[2] + (b[2] - a[2]) * t + dz]; }; return { faces: [q3([at(t0, z0), at(t1, z0), at(t1, z0 + h), at(t0, z0 + h)], 'glass')], sep: true }; };
const ibSlots = [slot(armP[0][1], armP[0][2], 0.62, 0.7, 1, 1.1), slot(armP[1][1], armP[1][2], 0.3, 0.38, 1, 1.1), slot(armP[2][1], armP[2][2], 0.55, 0.65, 1, 1.1)];
const F1 = stepFigure('F1', '알바루 시자, 이베레 카마르구 재단(포르투알레그리, 2008)을 만드는 차례. (a) 전시실을 쌓은 네모 몸통. (b) 물가와 길을 보는 면을 안으로 굽힌다. (c) 경사로 셋을 팔처럼 몸통 밖으로 꺼낸다. 팔은 양 끝만 몸통에 닿고 가운데는 허공을 지난다. (d) 팔에 작은 창만 하나씩 뚫는다. 입면이 벽 한 장이 아니라 벽과 팔 사이의 빈 깊이가 된다. 흰 콘크리트 몸통과 밖으로 나가는 팔은 자료에 있고, 팔의 수와 꺾인 자리·몸통 38 × 20 × 25 m·창 자리는 어림이다. 물가 쪽 얼굴을 화면 오른쪽에 놓았다 [C1, C2, C4, C51].', [
  ['네모 몸통', ibBody(0)], ['앞면 굽히기', ibFace('zone')], ['경사로를 밖으로', [...ibFace(), ...Z(arms())]], ['결과', [...ibFace(), ...arms(), ...ibSlots]]]);

// ── F2 헤더윅, 랜턴 하우스 서쪽 동: 10층 = 두 층짜리 창 다섯 켜. 칸 폭 5.4, 기둥 1.0
const LB = 5.4, LP = 1.0, LZ = 6.6, LSP = 0.9, LN = [4, 3];
const lWin = (n) => Array.from({ length: 5 }, (_, k) => k * LZ + LSP).flatMap((z) => Array.from({ length: n }, (_, i) => ({ u: LP / 2 + i * LB + 0.25, z, w: LB - LP + 0.0 - 0.25 + 0.0, h: LZ - LSP, depth: 0.5 })));
const lBox = (tone) => openBox(0, 0, LN[0] * LB + 0.25, LN[1] * LB + 0.25, 0, 5 * LZ + 1.1, { S: lWin(LN[0]), W: lWin(LN[1]), tone });
// 등불 창: 아래·위는 벽에 붙고 가운데가 배부르다. at(u, d, z): u 가로, d 내민 깊이
const lantern = (at, w, h, p, tone) => { const c = 0.95, z = [0, h * 0.34, h * 0.66, h], d = [0.02, p, p, 0.02], s = z.map((zz, i) => [at(0, -0.3, zz), at(c * (d[i] / p) * 0.9 + 0.02, d[i], zz), at(w - c * (d[i] / p) * 0.9 - 0.02, d[i], zz), at(w, -0.3, zz)]), f = []; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) f.push([s[k][j], s[k][j + 1], s[k + 1][j + 1], s[k + 1][j]]); return { tone, sep: true, faces: f.map((pts, i) => ({ pts, tone: tone === 'mass' && (i === 4 || i === 1 || i === 7) ? 'glass' : undefined })) }; };
const lans = (tone) => [0, 1, 2, 3, 4].flatMap((k) => { const z0 = k * LZ + LSP, w = LB - LP - 0.25, h = LZ - LSP; return [...Array.from({ length: LN[0] }, (_, i) => lantern((u, d, z) => [LP / 2 + i * LB + 0.25 + u, -d, z0 + z], w, h, 1.1, tone)), ...Array.from({ length: LN[1] }, (_, i) => { const H = LN[1] * LB + 0.25; return lantern((u, d, z) => [-d, H - (LP / 2 + i * LB + 0.25 + u), z0 + z], w, h, 1.1, tone); })]; });
const LW = LN[0] * LB + 0.25, LD = LN[1] * LB + 0.25, LH = 5 * LZ + 1.1;
const F2 = stepFigure('F2', '헤더윅 스튜디오, 랜턴 하우스(뉴욕, 2021)의 서쪽 동을 만드는 차례. (a) 10층 벽돌 상자. (b) 연회색 벽돌 기둥과 허리벽으로 두 층 높이 칸을 나누고 판다. (c) 칸마다 배가 부른 유리창을 끼워 벽돌 면보다 앞으로 내민다. (d) 결과. 유리는 나오고 틀은 들어가서, 벽돌 한 겹의 앞뒤를 다 쓴다. 10층과 두 층짜리 창은 자료에 있다. 한 면 네 칸과 세 칸, 칸 폭 5.4 m, 내민 깊이 1.1 m 는 어림이고, 실제의 위쪽 물러남과 21층 동은 뺐다. 옆으로 꺾인 유리는 꼴이 보이도록 밝게 그렸다 [C8, C9, C51].', [
  ['벽돌 상자', [box(0, 0, LW, LD, 0, LH)]], ['두 층 칸으로 나누기', [lBox('zone')]], ['배부른 창 내밀기', [lBox(), ...lans('zone')]], ['결과', [lBox(), ...lans('mass')]]], { hatch: 0.85 });

// ── F3 더시스템랩, 플레이스 원: 있던 상자 + 깊이가 다른 콘크리트 덩어리
const PM = 4.6, PNx = 6, PNy = 5, PNz = 7, PZ0 = 5.4;
const rr = (u, z, w, h, r) => [...arc(u + w - r, z + r, r, -90, 0, 2), ...arc(u + w - r, z + h - r, r, 0, 90, 2), ...arc(u + r, z + h - r, r, 90, 180, 2), ...arc(u + r, z + r, r, 180, 270, 2)];
const pd = (i, k) => [0.5, 1.3, 0.9, 1.7, 0.7][(i * 2 + k * 3) % 5];
const mod = (at, i, k, tone) => { const d = pd(i, k), m = PM - 0.16, z0 = PZ0 + k * PM + 0.08; const A = at(0, d), B = at(m, d), w = wall(A, B, z0, z0 + m, [{ poly: rr(0.75, z0 + 0.75, m - 1.5, m - 1.5, 0.75), depth: d + 0.5 }]); const c = [at(0, 0), at(m, 0)]; w.faces.push({ pts: [[...c[0], z0], [...A, z0], [...A, z0 + m], [...c[0], z0 + m]] }, { pts: [[...B, z0], [...c[1], z0], [...c[1], z0 + m], [...B, z0 + m]] }, { pts: [[...A, z0 + m], [...B, z0 + m], [...c[1], z0 + m], [...c[0], z0 + m]] }); if ((i + k * 2) % 3 === 0) { const r = 1.05, dd = d + 0.12 - d - 0.22 + d; w.faces.push({ pts: Array.from({ length: 16 }, (_, j) => { const a = (j * Math.PI) / 8, p = at(m / 2 + r * Math.cos(a), dd); return [...p, z0 + m / 2 + r * Math.sin(a)]; }), tone: 'mass' }); } return { ...w, tone, sep: true }; };
const plMods = (tone) => Array.from({ length: PNz }, (_, k) => k).flatMap((k) => [...Array.from({ length: PNx }, (_, i) => mod((u, d) => [i * PM + 0.08 + u, -d], i, k, tone)), ...Array.from({ length: PNy }, (_, i) => mod((u, d) => [-d, PNy * PM - (i * PM + 0.08 + u)], i + 2, k, tone))]);
const PX = PNx * PM, PY = PNy * PM, PH = PZ0 + PNz * PM;
const plCore = () => [box(0, 0, PX, PY, PZ0, PH), openBox(1.2, 1.2, PX - 1.4, PY - 1.4, 0, PZ0, { S: grid(6, 0.6, 4.3, 3.5, [0.3], 4.4, { depth: 0.1 }), W: grid(5, 0.6, 4.2, 3.4, [0.3], 4.4, { depth: 0.1 }) })];
const plOld = [box(0, 0, PX, PY, 0, PH), lines(Array.from({ length: 8 }, (_, k) => PZ0 + k * PM).flatMap((z) => [[[0, 0, z], [PX, 0, z]], [[0, 0, z], [0, PY, z]]]))];
const F3 = stepFigure('F3', '더시스템랩, 플레이스 원(서울, 2017)을 만드는 차례. (a) 고쳐 짓기 전의 사무소 상자. (b) 층과 칸에 맞춰 공장에서 찍은 콘크리트 덩어리를 겉에 붙인다. 덩어리마다 나온 깊이가 다르다. (c) 결과. 구멍의 모서리는 둥글고 유리는 덩어리 속으로 물러난다. 덩어리 셋에 하나꼴로 도는 원판을 넣었다. 고쳐 지은 것, 초고성능 콘크리트 덩어리, 원판 138개는 자료에 있다. 덩어리의 꼴, 6 × 5칸 × 7단, 내민 깊이 0.5~1.7 m, 아래층 유리, 원판의 크기와 자리는 기억에 기댄 어림이다 [C14, C44, C51].', [
  ['있던 상자', plOld], ['깊이가 다른 덩어리 붙이기', [...plCore(), ...plMods('zone')]], ['결과', [...plCore(), ...plMods()]]], { hatch: 0.9 });

// ── F4 홀, 시몬스 홀: 100 × 16 × 30(10층). 덩어리는 5 × 3 m 칸의 모음이라 큰 구멍을 칸으로 덜어 낸다
const SX = 20, SZ = 10, sCut = [[3, 6, 8, 10], [7, 10, 0, 2], [9, 12, 5, 7], [14, 16, 2, 5], [17, 20, 8, 10]]; // [칸 x0, x1, 층 z0, z1] (x1, z1 포함 안 함)
const sIn = (i, k) => sCut.some(([a, b, c, d]) => i >= a && i < b && k >= c && k < d);
const simSolid = (cut, tone) => { const o = []; for (let k = 0; k < SZ; k++) { let st = null; for (let i = 0; i <= SX; i++) { const s = i < SX && !(cut && sIn(i, k)); if (s && st === null) st = i; if (!s && st !== null) { o.push(box(st * 5, 0, (i - st) * 5, 16, k * 3, k * 3 + 3, { tone })); st = null; } } } return o; };
const simWin = () => { const f = []; for (let k = 0; k < SZ; k++) { const z = k * 3 + 0.75; for (let i = 0; i < SX; i++) if (!sIn(i, k)) for (let c = 0; c < 2; c++) { const x = i * 5 + 0.5 + c * 2.5; f.push(q3([[x, -0.02, z], [x + 1.5, -0.02, z], [x + 1.5, -0.02, z + 1.5], [x, -0.02, z + 1.5]], 'glass')); } if (k < 10) for (let c = 0; c < 6; c++) { const y = 16 - 0.6 - c * 2.6; f.push(q3([[-0.02, y, z], [-0.02, y - 1.5, z], [-0.02, y - 1.5, z + 1.5], [-0.02, y, z + 1.5]], 'glass')); } } return { faces: f, sep: true }; };
const F4 = stepFigure('F4', '스티븐 홀, 시몬스 홀(MIT, 2002)을 만드는 차례. (a) 길이 100 m, 10층의 납작한 판. (b) 큰 구멍 다섯을 파낸다. 입구, 조망, 테라스 자리다. (c) 남은 덩어리에 작은 창을 고르게 뚫는다. 실제로는 방 하나에 창이 아홉이라 훨씬 잘다. 여기서는 창 하나가 실제 창 일고여덟을 대신한다. 창마다 벽 깊이만큼 물린 꼴은 F11 에서 본다. 길이, 층수, 큰 구멍의 수는 자료에 있고, 구멍의 자리와 크기, 판 두께 16 m 는 어림이다. 실제 구멍은 더 불규칙하다 [C18, C51].', [
  ['100 m 판', simSolid(0)], ['큰 구멍 다섯', simSolid(1, 'zone')], ['결과: 작은 창 채우기', [...simSolid(1), simWin()]]], { hatch: 2.2 });

// ── F5 르 코르뷔지에, 유니테: 137 × 24 × 56, 필로티 7, 집 14켜 + 상가 두 층
const UL = 137, UD = 24, UZ = 8, UB = 17, UP = UL / UB, UR = 5.44; const uRow = (k) => UZ + 0.4 + k * UR;
const pil = (tone) => Array.from({ length: 15 }, (_, i) => 2.5 + i * 9.17).flatMap((x) => [1.4, 18].map((y) => prism(rect(x + 0.5, y + 0.7, x + 3.1, y + 4), 0, UZ, { top: rect(x - 0.4, y, x + 4, y + 4.6), tone, sep: true })));
const uH = (n, L, p, skip = () => 0) => Array.from({ length: 8 }, (_, k) => k).filter((k) => k !== 3).flatMap((k) => Array.from({ length: n }, (_, i) => ({ u: (L - n * p) / 2 + i * p + 0.45, z: uRow(k) + 0.35, w: p - 0.9, h: UR - 1.1, depth: 1.6, i, k })).filter((h) => !skip(h.i, h.k)));
const shop = [{ u: 1, z: uRow(3) + 0.35, w: UL - 2, h: UR - 1.1, depth: 0.5 }];
const uBox = (s, tone) => openBox(0, 0, UL, UD, UZ, 52, { S: s ? [...uH(UB, UL, UP), ...(s > 1 ? shop : [])] : [], W: s ? uH(3, UD, 7.6, (i) => i === 1) : [], tone });
const uFin = lines(Array.from({ length: 44 }, (_, i) => [[3 + i * 3.05, -0.02, uRow(3) + 0.35], [3 + i * 3.05, -0.02, uRow(4) - 0.75]]), 'opening');
const uRoof = (tone) => [box(24, 6, 26, 11, 52, 56, { tone }), prism(rect(66, 9, 69, 12), 52, 61, { top: rect(65, 8, 70, 13), tone }), box(84, 8, 8, 9, 52, 58, { tone }), prism(rect(108, 9, 111, 12), 52, 61, { top: rect(107, 8, 112, 13), tone })];
const F5 = stepFigure('F5', '르 코르뷔지에, 유니테 다비타시옹(마르세유, 1952)을 만드는 차례. (a) 길이 137 m, 폭 24 m 의 판. (b) 판을 굵은 필로티 줄 위로 8 m 들어 올린다. 바닥 밑이 비고 그늘이 땅에 떨어진다. (c) 집마다 로지아를 한 칸씩 깊이 파면 벽이 사라지고 칸막이와 바닥의 끝만 남는다. 가운데 상가 두 층만 촘촘한 세로 살이고, 옥상에 굴뚝과 체육관을 얹는다. 길이, 폭, 전체 높이 56 m, 필로티, 7·8층 상가는 자료에 있다. 필로티 높이 8 m 와 굵기, 수(한 줄 15), 로지아 깊이 1.6 m, 옥상 꼴은 어림이다. 칸은 가로 둘 세로 둘을 하나로 묶어 그렸고, 한 칸의 꼴은 F14 에서 본다. 긴 면을 화면 오른쪽에 놓았다 [C23, C51].', [
  ['긴 판', [box(0, 0, UL, UD, 0, 44)]], ['필로티 위로', [...pil('zone'), box(0, 0, UL, UD, UZ, 52, { tone: 'zone' })]], ['결과: 집마다 파고 상가 띠 두르기', [...pil(), uBox(2), uFin, ...uRoof()]]], { hatch: 3, ground: rect(-10, -2, UL + 1, UD + 4) });

// ── F6 게리, 8 스프루스: 265 m, 76층. 아래 다섯 층 벽돌. 남쪽(오른쪽)은 평평, 서쪽(왼쪽)은 주름
const GT = 24, GZ0 = 22, GDZ = (265 - GZ0) / GT; const gW = (z) => (z < 120 ? 34 : z < 205 ? 29 : 24), gD = (z) => (z < 120 ? 46 : z < 205 ? 40 : 33);
const bays = 5; const gd = (t, k, rip) => { if (!rip) return 0; const ph = rip === 1 ? 0 : 0.62 * Math.sin(k * 0.42) + 0.35 * Math.sin(k * 0.19 + 1), v = Math.sin(Math.PI * 2 * (t * bays / 2 * 1 + ph * 0.55)); return 3.1 * Math.max(0, v) ** 0.8 * (rip === 1 ? 0.8 : 0.75 + 0.35 * Math.sin(k * 0.33 + t * 5)); };
const spruce = (rip, tone) => Array.from({ length: GT }, (_, k) => { const z = GZ0 + k * GDZ, w = gW(z), d = gD(z), n = 30, W = Array.from({ length: n + 1 }, (_, j) => { const t = j / n; return [-gd(t, k, rip) * Math.min(1, t * 8, (1 - t) * 8), d * (1 - t)]; }); return { ...prism([...W, [w, 0], [w, d]], z, z + GDZ, { tone }), group: 's' + k, faces: prism([...W, [w, 0], [w, d]], z, z + GDZ).faces.map((f, i) => (i >= 2 && i < 2 + n ? { ...f, smooth: 'w' + k } : f)) }; });
const gBase = (tone) => openBox(-6, -8, 52, 62, 0, GZ0, { S: grid(6, 2.6, 8, 5, [2, 6.2, 10.4, 14.6, 18.2], 2.2, { depth: 0.3 }), W: grid(7, 3.4, 8, 5, [2, 6.2, 10.4, 14.6, 18.2], 2.2, { depth: 0.3 }), tone, sep: true });
const F6 = stepFigure('F6', '프랭크 게리, 8 스프루스(뉴욕, 2011)를 만드는 차례. (a) 벽돌로 된 다섯 층 학교 위에 흔한 평면의 탑을 세운다. (b) 층마다 돌출창을 단다. 같은 자리에 달면 곧은 골이 된다. (c) 돌출창의 자리를 층마다 조금씩 옆으로 민다. 곧은 골이 흔들리는 주름이 된다. (d) 결과. 남쪽 면(화면 오른쪽)만 평평하게 남는다. 76층, 약 265 m, 다섯 층 벽돌 기단, 평평한 남쪽 면, 창을 옮겨 주름을 얻은 것은 자료에 있다. 세 층을 한 켜로 묶었고, 폭과 물러나는 높이, 주름의 자리와 깊이 3 m 는 어림이다 [C28, C29, C51].', [
  ['기단 위의 탑', [gBase(), ...spruce(0)]], ['층마다 돌출창', [gBase(), ...spruce(1, 'zone')]], ['창을 옆으로 밀기', [gBase(), ...spruce(2, 'zone')]], ['결과', [gBase(), ...spruce(2)]]], { hatch: 2.4 });

// ── F7 소투 드 모라, 영화의 집: 위층에 눈 둘. 바다 쪽을 남쪽에
const CW = 24, CD = 13, CH = 9.2;
const eye = (x0, w, dir, tone, glass = 1) => { const z0 = 3.9, h = 4.5, L = 5.4, a = (dir * Math.PI) / 180, D = [Math.sin(a), -Math.cos(a)], R = [Math.cos(a), Math.sin(a)], cx = x0 + w / 2, far = (s, z) => [cx + D[0] * L + R[0] * s, D[1] * L + R[1] * s, z], W2 = w / 2 + 0.8, z1 = z0 - 0.7, z2 = z0 + h;
  const n = [[x0, -0.001, z0], [x0 + w, -0.001, z0], [x0 + w, -0.001, z0 + h], [x0, -0.001, z0 + h]], f = [far(-W2, z1), far(W2, z1), far(W2, z2), far(-W2, z2)], t = 0.45, dp = 1.1, P = (s, z, d) => { const p = far(s, z); return [p[0] - D[0] * d, p[1] - D[1] * d, z]; };
  const front = wall(f[0].slice(0, 2), f[1].slice(0, 2), z1, z2, glass ? [{ u: t, z: z1 + t, w: 2 * W2 - 2 * t, h: z2 - z1 - 2 * t, depth: dp }] : []);
  return { tone, sep: true, faces: [...front.faces, ...[[0, 1], [1, 2], [2, 3], [3, 0]].map(([i, j]) => ({ pts: [n[i], n[j], f[j], f[i]] }))] }; };
const cBody = (door, tone) => openBox(0, 0, CW, CD, 0, CH, { S: door ? [{ u: 10.4, z: 0.05, w: 3.2, h: 2.6, depth: 0.8 }] : [], tone });
const F7 = stepFigure('F7', '에두아르두 소투 드 모라, 마누엘 드 올리베이라 영화의 집(포르투, 2002)을 만드는 차례. (a) 자료관과 작은 상영관을 담은 상자. (b) 위층의 창 둘을 틀째로 길게 끌어내 덩어리로 만든다. (c) 바다가 보이는 쪽으로 저마다 다르게 돌린다. 맞은편의 15층 아파트가 각도를 정했다. (d) 유리는 틀 안쪽으로 물린다. 창이 구멍이 아니라 건물에서 가장 큰 덩어리가 된다. 창 둘, 길게 나온 틀, 돌린 까닭은 자료에 있고, 상자 24 × 13 × 9.2 m, 내민 5.4 m, 돌린 각과 벌어진 꼴은 어림이다 [C31, C51].', [
  ['상자', [cBody(0)]], ['창을 덩어리로 내밀기', [cBody(0), eye(3.6, 5.6, 0, 'zone', 0), eye(14, 5.6, 0, 'zone', 0)]], ['볼 것 쪽으로 돌리기', [cBody(0), eye(3.6, 5.6, -24, 'zone', 0), eye(14, 5.6, 20, 'zone', 0)]], ['결과: 유리 물리기', [cBody(1), eye(3.6, 5.6, -24), eye(14, 5.6, 20)]]]);

// ── F8 바로치 베이가, 슈체친 필하모닉: 박공 줄. 얼굴을 남쪽에
const gs = [[0, 7.5, 15, 25], [7.5, 6, 15, 23], [13.5, 6.5, 15, 27], [20, 5.5, 15, 22], [25.5, 7, 15, 26], [32.5, 6, 15, 22.5], [38.5, 9.5, 15, 31]], SD = 38, SW = 48;
const gables = (tone) => gs.map(([x, w, e, r]) => ({ ...extrude([[x, 0, 0], [x + w, 0, 0], [x + w, 0, e], [x + w / 2, 0, r], [x, 0, e]], [0, SD, 0], { tone }), sep: true }));
const ribs = lines([...gs.flatMap(([x, w, e, r]) => Array.from({ length: Math.floor(w / 1.5) }, (_, i) => { const u = (i + 0.5) * (w / Math.floor(w / 1.5)), z = e + (r - e) * (1 - Math.abs(u - w / 2) / (w / 2)); return [[x + u, -0.01, 0], [x + u, -0.01, z]]; })), ...Array.from({ length: 23 }, (_, i) => [[-0.01, i * 1.6 + 1.4, 0], [-0.01, i * 1.6 + 1.4, 15]]), ...gs.flatMap(([x, w, e, r]) => Array.from({ length: 23 }, (_, i) => [[x - 0.02, i * 1.6 + 1.4, e], [x + w / 2 - 0.02, i * 1.6 + 1.4, r]]))], 'opening');
const sDoor = { faces: [q3([[20.6, -0.03, 0.05], [30, -0.03, 0.05], [30, -0.03, 3.4], [20.6, -0.03, 3.4]], 'glass'), q3([[40.5, -0.03, 9], [45.5, -0.03, 9], [45.5, -0.03, 13], [40.5, -0.03, 13]], 'glass')], sep: true };
const F8 = stepFigure('F8', '바로치 베이가, 슈체친 필하모닉(2014)을 만드는 차례. (a) 대지를 채운 상자. (b) 상자를 집 한 채 폭의 띠로 나눈다. (c) 띠마다 가파른 박공을 세운다. 폭과 높이가 조금씩 다르다. (d) 겉을 비치는 유리로 온통 두른다. 세로선이 벽에서 지붕까지 이어져 한 덩어리로 보인다. 가파른 지붕을 따른 것, 비치는 유리, 고른 겉과 세로 꼴은 자료에 있다. 박공 일곱, 높이 22~31 m, 48 × 38 m, 세로선 간격, 창 자리는 기억에 기댄 어림이다 [C39, C40, C50, C51].', [
  ['상자', [box(0, 0, SW, SD, 0, 15)]], ['집 폭으로 나누기', gs.map(([x, w]) => box(x, 0, w, SD, 0, 15, { sep: true, tone: 'zone' }))], ['가파른 박공 세우기', gables('zone')], ['결과: 유리로 두르기', [...gables(), ribs, sDoor]]]);

// ── F9 조병수, 트윈트리 타워: 밑동 꼴 둘. 17층 × 3.5
const TZ = 17 * 3.5; const stump = (cx, cy, R, seed, sx = 1) => { const lob = seed === 1 ? [[20, 1], [75, 0.8], [128, 1.05], [180, 0.9], [232, 1.1], [283, 0.95], [330, 0.9]] : [[10, 0.95], [66, 1.1], [120, 0.85], [172, 1.05], [226, 0.95], [276, 1.1], [322, 0.85]]; return Array.from({ length: 84 }, (_, i) => { const a = (i * 360) / 84; let best = 0; for (const [c, k] of lob) { const d = Math.abs(((a - c + 540) % 360) - 180); best = Math.max(best, k * Math.cos(Math.min(90, d * 2.6) * Math.PI / 180) ** 1.0 * 0.24); } const r = R * (0.84 + best), t = (a * Math.PI) / 180; return [cx + r * Math.cos(t) * sx, cy + r * Math.sin(t)]; }); };
const A9 = stump(15, 15, 15, 1, 1.05), B9 = stump(48, 13, 13.5, 2, 1.1);
const tw = (tone) => [prism(A9, 0, TZ, { smooth: true, tone, sep: true }), prism(B9, 0, TZ, { smooth: true, tone, sep: true })];
const band = lines([A9, B9].flatMap((f) => Array.from({ length: 17 }, (_, k) => k * 3.5 + 3.5).flatMap((z) => f.flatMap((p, i) => { const q = f[(i + 1) % f.length], n = [q[1] - p[1], p[0] - q[0]]; return n[0] < 0 || n[1] < 0 ? [[[...p, z], [...q, z]]] : []; }))), 'opening');
const F9 = stepFigure('F9', '조병수, 트윈트리 타워(서울, 2010)를 만드는 차례. (a) 대지를 채운 사무소 상자. (b) 둘로 갈라 사이로 사람이 지나게 한다. (c) 두 덩어리의 둘레를 늙은 자작나무 줄기처럼 볼록하고 오목하게 굽힌다. (d) 층마다 가로선을 두른다. 이 선이 굽이를 더 크게 보이게 한다. 17층, 갈라진 틈, 줄기 꼴, 가로선은 자료에 있고, 볼록한 자리와 수, 탑의 크기, 층 높이 3.5 m 는 어림이다 [C43, C51].', [
  ['사무소 상자', [box(0, 0, 63, 28, 0, TZ)]], ['둘로 가르기', Z([box(0, 0, 30, 29, 0, TZ), box(35, 1, 27, 25, 0, TZ)])], ['둘레를 줄기처럼 굽히기', tw('zone')], ['결과: 층 띠 두르기', [...tw(), band]]]);
// ── F14 유니테 모서리 한 토막: 칸 폭 4.15, 층 2.75(어림). 두 층이 한 짝: 아래는 높은 거실 로지아, 위는 낮은 칸
const K = 4.15, KH = 2.75, KN = 4, KL = 6, kW = KN * K + 0.3, kD = 9, kH = KL * KH + 0.3;
const kHole = (d) => Array.from({ length: KL }, (_, k) => k).flatMap((k) => Array.from({ length: KN }, (_, i) => ({ u: 0.3 + i * K, z: 0.3 + k * KH, w: K - 0.3, h: KH - 0.3, depth: d })));
const kBody = (d, tone) => openBox(0, 0, kW, kD, 0, kH, { S: d ? kHole(d) : [], tone });
const rail = (tone) => Array.from({ length: KL }, (_, k) => k).flatMap((k) => Array.from({ length: KN }, (_, i) => box(0.3 + i * K, 0.03, K - 0.3, 0.12, 0.3 + k * KH, 1.35 + k * KH, { tone, sep: true })));
const sides = { sep: true, tone: 'zone', faces: Array.from({ length: KL }, (_, k) => k).flatMap((k) => Array.from({ length: KN }, (_, i) => { const x = 0.3 + (i + 1) * K - 0.31, z = 0.3 + k * KH; return q3([[x, 1.6, z], [x, 0.0, z], [x, 0.0, z + KH - 0.3], [x, 1.6, z + KH - 0.3]]); })) };
const kLine = lines([...Array.from({ length: KN - 1 }, (_, i) => [[(i + 1) * K + 0.15, 0, 0], [(i + 1) * K + 0.15, 0, kH]]), ...Array.from({ length: KL - 1 }, (_, k) => [[0, 0, (k + 1) * KH + 0.15], [kW, 0, (k + 1) * KH + 0.15]])]);
export const F14 = stepFigure('F14', '유니테 다비타시옹의 모서리 한 토막(네 칸 × 여섯 층)을 크게 본 것. (a) 집의 폭과 층으로 나눈 판. (b) 칸마다 로지아를 깊이 판다. (c) 난간을 앞에 끼우고 로지아의 옆벽만 칠한다. 파란 면이 칠한 자리다. 정면에서는 콘크리트만 보이고 비껴 볼 때만 색이 난다. 칸 폭 4.15 m(건물 길이를 33칸으로 나눈 값), 층 높이 2.75 m, 깊이 1.6 m, 난간의 꼴, 칠한 자리는 모두 어림이고, 복층이라 높이가 다른 칸을 같게 그렸다 [C50, C51].', [
  ['칸 나누기', [kBody(0), kLine]], ['로지아 파기', [kBody(1.6, 'zone')]], ['결과: 난간과 옆벽의 색', [kBody(1.6), ...rail(), sides]]]);
export const STEPS = [F1, F2, F3, F4, F5, F6, F7, F8, F9];
