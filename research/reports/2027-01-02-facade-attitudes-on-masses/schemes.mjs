// #200 안 만들기: #175 생성기(gen2.mjs)가 회의의 300㎡ 땅(LOTS[0])에 낸 매스 둘(네모 그대로, 볕 계단)에
// 1/1 회의 종합(meetings/2027-01-01-facade-synthesis)의 여덟 태도를 입힌다. 그림 도구(facade.mjs)는 회의 것을 그대로 쓴다.
// 좌표 m. x 동, y 북(길은 남쪽 y = 0), z 위. 남서쪽 위에서 본다(보이는 면: 남 = 길 쪽, 서 = 이웃 쪽).
// 태도의 치수(창 크기, 겹 거리, 물림 깊이 …)는 우리 예시값(추정)이다. 매스의 크기·층 높이·주차는 생성기 값이다.
import { box, openBox, lines, Z } from '../../../meetings/2027-01-01-facade-synthesis/facade.mjs';
import { generate, LOTS, RULE } from '../2027-01-01-mass-generator-v2/gen2.mjs';

const r2 = (x) => +x.toFixed(2);
export const GEN = generate(LOTS[0]);
export const LOT = LOTS[0];

// ---- 매스: 생성기 안에서 읽는다
function massOf(id) {
  const s = GEN.schemes.find((q) => q.id === id);
  const body = s.pieces.filter((p) => !p.tag), L = RULE.levels.slice(0, s.floors + 1);
  const front = L.slice(0, -1).map((z) => Math.min(...body.filter((p) => p.z0 <= z + 1e-6 && (p.z1 ?? 99) >= z + 0.1).flatMap((p) => p.foot.map((q) => q[1]))));
  const P = (s.vr.a - s.rect.L) / 3; // 가게 폭을 세 칸으로: 주차 두 칸 폭(5.6 m)이 칸 둘이 된다
  return {
    id, n: s.n, s, x0: s.rect.L, x1: s.rect.R, yB: Math.max(...body.flatMap((p) => p.foot.map((q) => q[1]))), L, front,
    vr: { a: s.vr.a, b: s.vr.b, y1: s.vr.v1 }, P, nb: Math.round((s.rect.R - s.rect.L) / P),
    cols: s.pieces.filter((p) => p.tag === 'col').map((p) => { const xs = p.foot.map((q) => q[0]), ys = p.foot.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), p.z1]; }),
    cars: s.cars.map((c) => { const xs = c.foot.map((q) => q[0]), ys = c.foot.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }),
    gfa: s.gfa, h: s.h, N: s.N,
  };
}
export const MASSES = [massOf('plain'), massOf('terrace')];

const rng = (n) => Array.from({ length: n }, (_, i) => i);
const ups = (M) => [1, 2, 3].map((k) => ({ k, f: M.front[k], a: M.L[k], b: M.L[k + 1] }));
const Wd = (M) => M.x1 - M.x0;

// ---- 1층: 가게, 위층 입구, 비운 칸(주차). 모든 안이 같은 생성기 1층을 받는다. o.shop = 가게 창의 물림 깊이, o.tone
export function ground(M, o = {}) {
  const { x0, P, vr, yB, L } = M, f0 = M.front[0], d = o.depth ?? 0.15, h1 = L[1] - (o.beam ?? 0.3);
  const S = [0, 1].map((i) => ({ u: i * P + 0.2, z: 0.05, w: P - 0.4, h: h1 - 0.35, depth: d, tone: o.tone })).concat([{ u: 2 * P + 0.5, z: 0, w: 1.4, h: 2.5, depth: Math.max(d, 0.4), back: 'mass', tone: o.tone }, { u: 2 * P + 2.0, z: 0.05, w: P - 2.2, h: h1 - 0.35, depth: d, tone: o.tone }]);
  const out = [openBox(x0, f0, vr.a - x0, yB - f0, 0, L[1], { S }), box(vr.a, vr.y1, M.x1 - vr.a, yB - vr.y1, 0, L[1])];
  if (!o.noCols) for (const [x, y, w, d2, z1] of M.cols) out.push({ ...box(x, y, w, d2, 0, z1), sep: true });
  for (const [x, y, w, d2] of M.cars) out.push({ ...box(x, y, w, d2, 0, 1.4), tone: 'clear' });
  return out;
}
// 그림 위 이름(3D 점). 그림 함수가 화면 좌표로 옮긴다
export const baseLabels = (M) => [[[M.vr.a + (M.x1 - M.vr.a) / 2, M.front[0] - 0.2, 0.2], `주차 ${M.N}대`], [[M.x0 + 2 * M.P + 1.2, M.front[0] - 0.2, 2.6], '입구']];

// ---- 여덟 태도. 돌려주는 것: { solids, labels, rows: 자리 표 줄 [받는 자리, 하는 일, 내놓는 자리, 말] }
// 말은 1/1 회의 종합의 칸 제목(그 태도의 세 손)을 옮긴 것이다. 안을 만든 것은 우리다.
const blockS = (M, k, S, o = {}) => { const { f, a, b } = ups(M)[k - 1]; return openBox(M.x0, f, Wd(M), M.yB - f, a, b, { S, ...o }); };
const bandsOf = (M, d, t, tone = 'zone') => ups(M).map(({ f, b }) => ({ ...box(M.x0, f - d, Wd(M), d, b - t, b), tone }));

export const ATT = {
  order: { n: '정갈한 질서', c: 187, hold: '격자 선', say: ['선을 받는다', '고른 칸을 새긴다', '한 층만 바꾼다'],
    build(M) {
      const { P, nb } = M, S = (k) => rng(nb).map((i) => ({ u: i * P + (P - 1.6) / 2, z: M.L[k] + 0.9, w: 1.6, h: 1.9, depth: 0.15 }));
      const piers = ups(M).flatMap(({ f, a, b }) => rng(nb + 1).map((i) => ({ ...box(Math.min(M.x1 - 0.3, Math.max(M.x0, M.x0 + i * P - 0.15)), f - 0.12, 0.3, 0.12, a, b - 0.3), tone: 'zone', sep: true })));
      return { solids: [...ground(M), ...[1, 2, 3].map((k) => blockS(M, k, S(k))), ...bandsOf(M, 0.12, 0.3), ...piers],
        rows: [['옆면(남, 길 쪽) · 몸 아래*(주차 폭 5.6 m)', `칸 가르기: ${r2(P)} m × ${nb}칸(주차 두 칸 = 칸 둘)`, '칸 가르기의 칸*', '선을 받는다'],
          ['층 높이 선 3줄 · 칸 가르기의 칸*', '띠·벽기둥 돋우기 0.12 m', '돋운 띠*', '고른 칸을 새긴다'],
          ['칸 가르기의 칸*', '창 뚫기 1.6 × 1.9 m, 0.15 m 물림', '창 · 창 둘레 면*', '고른 칸을 새긴다']] };
    } },
  screen: { n: '스크린', c: 188, hold: '바깥 선', say: ['벽을 걷는다', '1 m 앞에 겹을 건다', '살 간격만 바꾼다'],
    build(M) {
      const S = () => rng(M.nb).map((i) => ({ u: i * M.P + 0.08, z: 0, w: M.P - 0.16, h: 0, depth: 0.2 })), G = 1.0;
      const glass = ups(M).map(({ k, f, a, b }) => openBox(M.x0, f, Wd(M), M.yB - f, a, b, { S: rng(M.nb).map((i) => ({ u: i * M.P + 0.08, z: a + 0.25, w: M.P - 0.16, h: b - a - 0.5, depth: 0.2 })) }));
      const fins = ups(M).flatMap(({ f, a, b }) => { const n = Math.round(Wd(M) / 0.56); return rng(n + 1).map((j) => ({ ...box(M.x0 + j * (Wd(M) - 0.08) / n, f - G - 0.08, 0.08, 0.25, a + 0.1, b), sep: true, tone: 'zone' })); });
      const rails = ups(M).map(({ f, a }) => ({ ...box(M.x0, f - G - 0.1, Wd(M), G + 0.1, a, a + 0.1), tone: 'zone' }));
      void S;
      return { solids: [...ground(M), ...glass, ...rails, ...fins],
        rows: [['옆면(남) 바깥 선', '벽 걷기: 칸마다 바닥~천장 유리', '유리 선*', '벽을 걷는다'],
          ['유리 선* · 층 높이 선(발판)', `겹 두르기: ${G} m 앞, 살 0.08 m @0.56 m`, '겹 앞 틈*(1.0 m) · 바깥 선(겹)', '1 m 앞에 겹을 건다'],
          ['몸 아래*(주차 위)', '겹을 1층에서 끊는다(주차 입구 높이 3.8 m 위에서만)', '처마 선*(겹의 밑선)', '모름']] };
    } },
  weight: { n: '무거움', c: 189, hold: '바깥 선', say: ['셋만 크게 비운다', '유리를 깊이 물린다', '한 재료의 켜로 묶는다'],
    build(M) {
      const D = 0.6, top = ups(M), same = top.every((q) => q.f === top[0].f);
      const big = (k, i, w = 2 * M.P - 0.9, h = 2.2) => ({ u: i * M.P + 0.45, z: M.L[k] + 0.6, w, h, depth: D, tone: 'zone' });
      let solids;
      const i2 = Math.max(0, M.nb - 2), i3 = Math.min(1, M.nb - 1), i4 = Math.min(2, M.nb - 1);
      if (same) solids = [openBox(M.x0, top[0].f, Wd(M), M.yB - top[0].f, M.L[1], M.L[4], { S: [big(1, 0), big(2, i2), { ...big(3, i3, 0.9, 0.9), u: i3 * M.P + 0.95, z: M.L[3] + 1.2 }] })];
      else solids = top.map(({ k }) => blockS(M, k, [k === 1 ? big(1, i2) : k === 2 ? big(2, 0) : { ...big(3, i4, 0.9, 0.9), z: M.L[3] + 1.2 }]));
      const cs = []; for (const { f, a, b } of top) for (let q = a + 0.6; q < b - 0.05; q += 0.6) cs.push([[M.x0, f - 0.005, q], [M.x1, f - 0.005, q]], [[M.x0 - 0.005, f, q], [M.x0 - 0.005, M.yB, q]]);
      return { solids: [...ground(M, { depth: D }), ...solids, lines(cs, 'note')],
        rows: [['옆면(남) 바깥 선 · 벽 두께 0.6 m', '창 뚫기 셋만, 한 층에 하나', '창', '셋만 크게 비운다'],
          ['창', `창 물리기 ${D} m(벽 두께만큼)`, '창 둘레 면*(걸상 깊이)', '유리를 깊이 물린다'],
          ['몸 아래*(주차 5.6 × 10.5 m)', '비운 1층을 가장 큰 구멍으로 읽는다', '처마 선*(무거운 몸의 밑선)', '모름'],
          ['옆면 전체', '켜 줄눈 0.6 m', '층 높이 선과 어긋난 줄눈', '한 재료의 켜로 묶는다']] };
    } },
  clear: { n: '투명', c: 190, hold: '바깥 선', say: ['벽의 일을 안으로 옮긴다', '유리만 남긴다', '눈높이만 비운 가는 겹'],
    build(M) {
      const out = [...ground(M, { depth: 0.05, tone: 'zone' })];
      for (const { f, a, b } of ups(M)) {
        out.push({ ...box(M.x0, f, Wd(M), M.yB - f, b - 0.3, b), sep: true });
        for (const x of rng(M.nb + 1).map((i) => Math.min(M.x1 - 0.5, M.x0 + 0.6 + i * (Wd(M) - 1.6) / M.nb))) out.push({ ...box(x, f + 1.0, 0.3, 0.3, a, b - 0.3), sep: true, tone: 'zone' });
        out.push({ ...box(M.x0 + 0.02, f + 3.2, 3.0, M.yB - f - 3.2, a, b - 0.3), sep: true });
        out.push({ faces: rng(M.nb).map((i) => ({ pts: [[M.x0 + i * M.P, f - 0.02, a], [M.x0 + (i + 1) * M.P, f - 0.02, a], [M.x0 + (i + 1) * M.P, f - 0.02, b - 0.3], [M.x0 + i * M.P, f - 0.02, b - 0.3]], tone: 'clear' })) });
        out.push({ ...box(M.x0 - 0.2, f, 0.2, M.yB - f, a, b - 0.3) }); // 서쪽은 이웃 땅에서 0.5 m: 막은 벽
      }
      return { solids: out,
        rows: [['옆면(남) 바깥 선', '벽 걷기: 유리만(바닥판 끝까지)', '유리 선* = 바깥 선', '유리만 남긴다'],
          ['바닥판 · 격자 선', '기둥을 1.0 m 안으로, 계단·벽을 뒤로', '기둥 점(안쪽) · 코어', '벽의 일을 안으로 옮긴다'],
          ['옆면(서, 이웃 땅에서 0.5 m)', '받지 못함: 막은 벽으로 둔다', '모름', '모름']] };
    } },
  volume: { n: '볼륨', c: 191, hold: '몸 윤곽', say: ['덩어리를 판다', '같은 손으로 칸을 판다', '창 하나만 크게 내민다'],
    build(M) {
      const out = [...ground(M)], ax = M.vr.a, D = 2.4; // 주차 칸 위 모서리를 판다: 비운 1층의 선(x = vr.a)을 위로 잇는다
      for (const { k, f, a, b } of ups(M)) {
        const cut = k >= 2, fy = cut ? f + D : f;
        out.push(openBox(M.x0, f, ax - M.x0, M.yB - f, a, b, { S: rng(3).map((i) => ({ u: i * M.P + 0.5, z: a + 0.5, w: M.P - 1.0, h: 2.2, depth: 0.3 })) }));
        out.push({ ...openBox(ax, fy, M.x1 - ax, M.yB - fy, a, b, { S: [{ u: 0.5, z: a + 0.4, w: M.x1 - ax - 1.0, h: 2.4, depth: 0.3 }] }), tone: cut ? 'zone' : undefined });
      }
      const k1 = ups(M)[0];
      out.push({ ...openBox(M.x0 + 0.4, k1.f - 1.2, M.P * 2 - 0.8, 1.2, k1.a + 0.3, k1.b - 0.2, { S: [{ u: 0.2, z: k1.a + 0.5, w: M.P * 2 - 1.2, h: 2.3, depth: 0.2 }] }), tone: 'zone', sep: true });
      return { solids: out,
        rows: [['모서리*(남동, 주차 위) · 몸 아래*의 선 x = ' + r2(ax), `파내기 ${r2(M.x1 - ax)} × ${D} m, 3~4층`, '턱 면*(3층 바닥 위 바깥 바닥)', '덩어리를 판다'],
          ['옆면(남) 2층', '창 내밀기 1.2 m(한 곳)', '발코니 면*(내민 상자 윗면)', '창 하나만 크게 내민다'],
          ['칸 가르기의 칸*', '창 뚫기, 0.3 m 물림', '창', '같은 손으로 칸을 판다']] };
    } },
  surface: { n: '표면의 통제와 변형', c: 192, hold: '바깥 선', say: ['같은 조각을 깐다', '깊이만 조금씩 바꾼다', '입구에서만 끊는다'],
    build(M) {
      const out = [...ground(M)], pw = Wd(M) / 10, ph = 1.1;
      const win = (c, r) => (c % 5 === 1 || c % 5 === 3) && r % 3 === 1; // 창 자리: 조각을 빼고 창을 둔다
      for (const { k, f, a, b } of ups(M)) {
        out.push(openBox(M.x0, f, Wd(M), M.yB - f, a, b, { S: rng(10).flatMap((c) => rng(3).filter((r) => win(c, r)).map((r) => ({ u: c * pw + 0.05, z: a + r * ph + 0.05, w: pw - 0.1, h: ph - 0.1, depth: 0.1 }))) }));
        for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) { if (win(c, r)) continue; const rr = r + 3 * (k - 1), d = 0.06 + 0.34 * (0.5 + 0.5 * Math.sin(c * 0.7 - rr * 0.5)); out.push({ ...box(M.x0 + c * pw + 0.03, f - d, pw - 0.06, d, a + r * ph + 0.03, a + (r + 1) * ph - 0.03), sep: true, tone: 'zone' }); }
      }
      return { solids: out,
        rows: [['옆면(남) 전체', `조각 깔기 ${r2(pw)} × ${ph} m`, '조각 격자*(되풀이 R)', '같은 조각을 깐다'],
          ['조각 격자*', '조각 내밀기 0.06~0.40 m, 자리 따라 조금씩', '바깥 선이 물결 면이 됨', '깊이만 조금씩 바꾼다'],
          ['몸 아래* · 1층 바닥*', '1층에서 끊는다(주차와 입구)', '처마 선*(조각의 밑선)', '입구에서만 끊는다']] };
    } },
  plan: { n: '평면과 이어진 공간', c: 193, hold: '유리 선', say: ['유리 선을 안으로 옮긴다', '사이를 방으로 쓴다', '겹을 사람이 여닫는다'],
    build(M) {
      const out = [...ground(M)], G = 2.0;
      for (const { k, f, a, b } of ups(M)) {
        out.push({ ...box(M.x0, f, Wd(M), M.yB - f, b - 0.25, b), sep: true });
        rng(M.nb).forEach((i) => { const y = (i + k) % 3 === 0 ? f : f + G; out.push({ ...openBox(M.x0 + i * M.P, y, M.P, M.yB - y, a, b - 0.25, { S: [{ u: 0.15, z: a + 0.05, w: M.P - 0.3, h: b - a - 0.45, depth: 0.1 }] }), sep: true, tone: y > f ? 'zone' : undefined }); });
        rng(M.nb + 1).forEach((i) => out.push({ ...box(Math.min(M.x1 - 0.15, M.x0 + i * M.P), f, 0.15, G, a, b - 0.25), sep: true }));
        out.push({ ...box(M.x0, f, Wd(M), 0.05, a, a + 1.0), tone: 'clear' });
      }
      return { solids: out,
        rows: [['바닥판(층마다)', `유리 선 옮기기: ${G} m 안으로(칸 다섯 가운데 넷)`, '발코니 면*(바닥판 앞 2 m) · 유리 선*', '유리 선을 안으로 옮긴다'],
          ['발코니 면* · 칸 가르기의 칸*', '칸마다 벽으로 나눠 방으로 쓴다', '앉는 자리(사람, 붙을 자리 아님)', '사이를 방으로 쓴다'],
          ['몸 아래*', '받지 못함: 주차 위 칸은 앞으로 나온 칸과 섞인다', '모름', '모름']] };
    } },
  struct: { n: '구조의 표현', c: 194, hold: '격자 선', say: ['받치는 것을 둘레로 낸다', '유리를 뼈대 뒤로 물린다', '짐을 따라 굵기를 바꾼다'],
    build(M) {
      const out = [], Dp = 0.9;
      for (const { k, f, a, b } of ups(M)) {
        const w = 0.75 - (k - 1) * 0.15;
        rng(M.nb + 1).forEach((i) => { const x = Math.min(M.x1 - w, Math.max(M.x0, M.x0 + i * M.P - w / 2)); out.push({ ...box(x, f, w, Dp, a, b - 0.55), tone: 'zone', sep: true }); });
        out.push({ ...box(M.x0, f, Wd(M), M.yB - f, b - 0.55, b), tone: 'zone', sep: true });
        out.push({ ...openBox(M.x0, f + Dp, Wd(M), M.yB - f - Dp, a, b - 0.55, { S: rng(M.nb).map((i) => ({ u: i * M.P + 0.35, z: a + 0.05, w: M.P - 0.7, h: b - a - 0.65, depth: 0.05 })) }), sep: true });
      }
      // 1층: 칸선 기둥을 주차 칸 사이에 내릴 수 없다 → 2층 바닥에 전이보
      const tb = { ...box(M.vr.a, M.front[0], M.x1 - M.vr.a, Dp, M.L[1] - 0.9, M.L[1]), tone: 'zone', sep: true };
      return { solids: [...ground(M, { depth: 0.9, beam: 0.9 }), tb, ...rng(3).map((i) => ({ ...box(M.x0 + i * M.P - (i ? 0.375 : 0), M.front[0], 0.75, Dp, 0, M.L[1] - 0.9), tone: 'zone', sep: true }))],
        extra: out,
        rows: [['격자 선(칸 2.8 m) · 옆면(남)', '기둥·보 두르기: 바깥 선에 뼈대', '기둥 점 · 보 선 · 기둥 머리*', '받치는 것을 둘레로 낸다'],
          ['보 선 · 기둥 점', `유리 물리기 ${Dp} m(뼈대 뒤)`, '겹 앞 틈*(뼈대 깊이) · 유리 선*', '유리를 뼈대 뒤로 물린다'],
          ['기둥 점(층마다)', '기둥 폭 0.75 → 0.45 m, 위로 갈수록', '모름', '짐을 따라 굵기를 바꾼다'],
          ['몸 아래*(주차 구획 사이 여유 0.6 m)', '받지 못함: 칸선 기둥을 못 내려 전이보 0.9 m', '보 선(전이보)', '모름']] };
    } },
};
// struct 는 위층을 extra 로 따로 만들어 붙인다
export function scheme(att, M) { const r = ATT[att].build(M); return { ...r, solids: [...r.solids, ...(r.extra ?? [])], labels: baseLabels(M) }; }
export const KEYS = Object.keys(ATT);

// ---- 섞기. 길 쪽 면을 둘로 가른다: A 가 왼쪽, B 가 오른쪽. mode = 'take'(이어받음: 가르는 선이 A 의 칸선이고 B 가 A 의 칸·층선을 쓴다)
// | 'fight'(다툼: 가르는 선이 칸선 밖이고 B 가 제 간격을 쓴다) | 'blend'(자주 만난 짝: 두 태도가 서로 다른 것을 붙든다)
function upperOnly(att, M) { const r = scheme(att, M), g = ground(M).length; return r.solids.slice(att === 'struct' ? 0 : g).filter((s) => !(att === 'struct' && s.faces.some((f) => f.pts.some((p) => p[2] < M.L[1] - 1e-6)))); }
export function mix(A, B, M, mode) {
  const split = mode === 'fight' ? M.x0 + Wd(M) * 0.43 : M.x0 + 3 * M.P, Pb = mode === 'fight' ? M.P * 0.83 : M.P;
  const Ma = { ...M, x1: split, nb: Math.max(1, Math.floor((split - M.x0) / M.P + 1e-6)) };
  const Mb = { ...M, x0: split, P: Pb, nb: Math.max(1, Math.floor((M.x1 - split) / Pb + 1e-6)) };
  return [...ground(M), ...upperOnly(A, Ma), ...upperOnly(B, Mb)];
}
// 자주 만난 짝 셋: 한 태도의 것을 다른 태도가 붙든 것 위에 얹는다(가르지 않는다)
export const BLEND = {
  'screen+surface': (M) => { const s = scheme('screen', M).solids.filter((q) => !(q.tone === 'zone' && q.sep)); const fins = ups(M).flatMap(({ f, a, b }) => rng(26).map((j) => { const d = 0.15 + 0.5 * (0.5 + 0.5 * Math.sin(j * 0.45 + a * 0.3)); return { ...box(M.x0 + j * (Wd(M) - 0.08) / 25, f - 1.0 - d / 2, 0.08, d, a + 0.1, b), sep: true, tone: 'zone' }; })); return [...s, ...fins]; },
  'clear+struct': (M) => { const st = scheme('struct', M); const c = scheme('clear', M).solids.filter((q) => q.tone === 'clear' || (q.sep && q.tone !== 'zone')); return [...ground(M, { depth: 0.9, beam: 0.9 }), ...st.solids.slice(ground(M).length), ...(st.extra ?? []).filter((q) => q.tone === 'zone'), ...c.filter((q) => q.faces.every((f) => f.pts.every((p) => p[2] >= M.L[1] - 1e-6)))]; },
  'order+weight': (M) => { const D = 0.6; const S = (k) => rng(M.nb).map((i) => ({ u: i * M.P + 0.7, z: M.L[k] + 0.7, w: M.P - 1.4, h: 2.0, depth: D, tone: 'zone' })); const cs = []; for (const { f, a, b } of ups(M)) for (let q = a + 0.55; q < b - 0.05; q += 0.55) cs.push([[M.x0, f - 0.005, q], [M.x1, f - 0.005, q]]); return [...ground(M, { depth: D }), ...[1, 2, 3].map((k) => blockS(M, k, S(k))), lines(cs, 'note')]; },
};
export const RARE = [['order', 'screen'], ['weight', 'screen'], ['weight', 'clear']];
export const FREQ = [['screen', 'surface'], ['clear', 'struct'], ['order', 'weight']];

// ---- 벽 단면(한 층, 길 쪽 바깥이 왼쪽). 값은 예시(추정). 단위 m. 층 높이 3.3, 바닥판 0.25
// layers: [이름, 바깥 선에서 안쪽으로의 거리 x0, 두께, 종류(frame 뼈대 | skin 벽 바깥 | glass 유리 | layer 겹), z0, z1]
export const SECTIONS = {
  order: [['바닥판', 0.12, 4.0, 'frame', -0.25, 0], ['RC 벽', 0.12, 0.2, 'frame', 0, 3.05], ['단열', 0.32, 0.1, 'skin', 0, 3.05], ['PC 띠', 0, 0.12, 'skin', 2.75, 3.05], ['유리', 0.27, 0.03, 'glass', 0.9, 2.8]],
  screen: [['바닥판', 1.0, 3.2, 'frame', -0.25, 0], ['유리', 1.0, 0.03, 'glass', 0.05, 3.0], ['살', 0, 0.08, 'layer', 0.1, 3.05], ['발판', 0.0, 1.0, 'layer', -0.15, -0.05]],
  weight: [['바닥판', 0.3, 3.9, 'frame', -0.25, 0], ['벽돌', 0, 0.19, 'skin', -0.25, 3.05], ['공기층·단열', 0.19, 0.11, 'skin', -0.25, 3.05], ['RC 벽', 0.3, 0.3, 'frame', 0, 3.05], ['유리', 0.55, 0.03, 'glass', 0.6, 2.8]],
  clear: [['바닥판', 0, 4.2, 'frame', -0.3, 0], ['유리', 0.0, 0.03, 'glass', 0.0, 3.0], ['기둥', 1.0, 0.3, 'frame', 0, 3.0]],
  volume: [['바닥판', 0, 4.2, 'frame', -0.25, 0], ['판 벽', 0, 0.3, 'skin', 2.2, 3.05], ['유리', 2.4, 0.03, 'glass', 0.05, 3.0], ['난간', 0, 0.3, 'skin', 0, 1.1]],
  surface: [['바닥판', 0.4, 3.8, 'frame', -0.25, 0], ['RC 벽', 0.4, 0.2, 'frame', 0, 3.05], ['단열', 0.3, 0.1, 'skin', -0.25, 3.05], ['조각(깊은 곳)', 0, 0.03, 'layer', 0.03, 1.07], ['조각(얕은 곳)', 0.24, 0.03, 'layer', 1.13, 2.17], ['유리', 0.55, 0.03, 'glass', 2.2, 2.95]],
  plan: [['바닥판', 0, 4.2, 'frame', -0.25, 0], ['여닫는 겹', 0, 0.05, 'layer', 0.05, 3.0], ['유리', 2.0, 0.03, 'glass', 0.05, 3.0], ['칸막이 벽', 0.05, 1.95, 'skin', 2.9, 3.05]],
  struct: [['바닥판', 0.9, 3.3, 'frame', -0.25, 0], ['보', 0, 0.9, 'frame', -0.55, 0], ['기둥(너머)', 0, 0.9, 'beyond', 0, 3.05], ['유리', 0.9, 0.03, 'glass', 0.05, 2.5]],
};
// 단면의 치수: 바깥 선에서 유리까지, 겹까지
export const secDims = (att) => { const L = SECTIONS[att], g = L.find((l) => l[3] === 'glass'), lay = L.find((l) => l[3] === 'layer'); return { glass: g[1], layer: lay ? r2(g[1] - lay[1]) : null, outer: Math.min(...L.map((l) => l[1])) }; };
