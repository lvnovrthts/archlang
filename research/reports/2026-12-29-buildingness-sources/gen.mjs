// [#162 복사] 출처: 브랜치 claude/research-159-outline-mass-v1 커밋 4077e5b 의 research/reports/2026-12-29-outline-mass-v1/gen.mjs. 아래는 그대로 옮긴 것이다(#162 에서 고친 줄은 '#162:' 주석을 단다).
// #159 매스 생성기 v1. 엔진이 아니라 시험용 최소 계산이다. 복셀 없음(D-250): 층마다 닫힌 윤곽선(아래 윤곽 bot, 위 윤곽 top)과 층 높이.
// bot 과 top 이 다르면 그 층의 옆면이 기운다(사선). 치수는 구조 선(기둥 줄 X0.., Y0..)에 건다(D-234). 꺾인 몸통은 기운 기둥 줄을 쓴다.
// 뽑는 차례(#158 sampling_suggestion): 대지 → 용적률 → 목표 연면적 → 건폐율 → 1층 넓이 → 주된 생각 → 돕는 액션 → 치수 → 층수(목표 연면적에 가장 가깝게).
// 판(version): 'a' = 첫 판(구간 안에서 고르게, 짝을 고르게, 크기를 이어진 값으로). 'b' = 눈으로 센 뒤 고친 판(가중치, 어울리는 짝, 선 맞추기, 주와 종).
import { sampleBand, band as bandOf, sunD, OPS158 } from './ranges.mjs';
import { area, ccw, clipBelowY, clipAboveY, cutCorner, notch, band, extreme, rect, simple, r2 } from './geom.mjs';

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (str) => [...str].reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0, 2166136261);
export const seedOf = (name, i) => (hash(name) ^ Math.imul(i + 1, 2654435761)) >>> 0;
const U = (r, a, b) => a + r() * (b - a);
const pickW = (r, list) => { const tot = list.reduce((s, [, w]) => s + w, 0); let u = r() * tot; for (const [it, w] of list) { if ((u -= w) <= 0) return it; } return list.at(-1)[0]; };

export const SPAN = [4.5, 8.4]; // 기둥 간격(추정: 작성자 어림, 근생 철근콘크리트 라멘)
export const MARGIN = { side: 0.5, north: 1.5, front: 0 }; // 옆 0.5 m(추정), 북 1.5 m(일조 사선 10 m 이하, #158 2차자료)
export const THIN = 5.5; // 얇은 층의 문턱: #158 몸통 짧은 변의 관측 최솟값
export const MAX_FLOORS = 7; // #158 드문 쪽 끝(관측 5층 + 2)

// ---- 주된 생각 일곱. w = #158 에서 그 조작을 보인 채 수 + 1 (판 b 에서만 씀) ----
export const IDEAS = {
  sunbar: { name: '사선 몸통', reason: '일조 사선: 북쪽 이웃에 볕을 남기며 위층까지 면적을 채운다', w: 5, must: 'slope' },
  pilotis: { name: '필로티 위 몸통', reason: '주차: 1층 도로 쪽을 비워 차를 들인다', w: 4, must: 'lift' },
  podium: { name: '기단 위 물러난 위층', reason: '가로와 조망: 아래는 가로를 채우고 위층은 물러나 테라스를 둔다', w: 4 },
  recess: { name: '물린 1층', reason: '가로·진입: 1층을 물려 위층이 처마가 되고 앞에 머무는 자리를 낸다', w: 6, must: 'setback' },
  twin: { name: '두 동과 코어', reason: '이웃·시선: 몸통을 둘로 나눠 사이로 빛과 바람을 들이고 코어로 잇는다', w: 2 },
  bent: { name: '꺾인 몸통', reason: '조망·대지: 몸통을 기운 기둥 줄에서 꺾어 한쪽 끝을 돌린다', w: 1 },
  yard: { name: '마당 둘레', reason: '마당: 남쪽으로 열린 마당을 몸통이 둘러싼다', w: 1 },
};
export const IDEA_IDS = Object.keys(IDEAS);
// ---- 돕는 액션 ----
export const SUPPORTS = {
  slope: { act: '사선 자르기', reason: '일조 사선' },
  step: { act: '물러나기(층마다)', reason: '일조 사선' },
  lift: { act: '들어올리기(필로티)', reason: '주차' },
  setback: { act: '물러나기(1층 앞)', reason: '가로·진입' },
  corner: { act: '모서리 자르기(사선)', reason: '모퉁이 진입·가로 모퉁이' },
  terrace: { act: '덧붙이기(테라스)', reason: '조망·외부 공간' },
};
export const SUP_IDS = Object.keys(SUPPORTS);
// 함께 쓰면 좋다(D-253): 주된 생각 × 돕는 액션의 뽑는 무게(작성자 어림, 추정). H 는 높이가 10 m 를 넘을 것 같을 때의 일조 무게.
// 0 은 없다: 드문 짝도 막지 않고 0.05 로 둔다.
const AFF = {
  sunbar: { lift: 0.5, setback: 0.5, corner: 0.3, terrace: 0.6, step: 0.05 },
  pilotis: { slope: 'H', step: 'H', setback: 0.05, corner: 0.4, terrace: 0.4 },
  podium: { slope: 'H', step: 'h', setback: 0.5, corner: 0.3, terrace: 0.05, lift: 0.3 },
  recess: { slope: 'H', step: 'H', corner: 0.5, terrace: 0.4, lift: 0.2 },
  twin: { slope: 'H', step: 'H', setback: 0.3, corner: 0.1, terrace: 0.3, lift: 0.3 },
  bent: { slope: 'H', step: 'H', setback: 0.4, corner: 0.05, terrace: 0.3, lift: 0.3 },
  yard: { slope: 'H', step: 'H', setback: 0.1, corner: 0.2, terrace: 0.3, lift: 0.2 },
};
export const VERSIONS = {
  a: { weighted: false, ideaW: false, aff: false, snap: false, hier: false },
  b1: { key: 'b', weighted: true, ideaW: true, aff: true, snap: true, hier: true, fix2: false }, // 고친 판의 첫 모습(그림을 보기 전에 카드 기준으로 정한 고침만)
  b: { weighted: true, ideaW: true, aff: true, snap: true, hier: true, fix2: true }, // b1 을 눈으로 보고 셋을 더 고친 판
  // #162: 네 무리가 같은 골격·치수를 쓰도록 key 를 하나로 둔다. 습관(가중치·어울리는 짝)은 둘 다 켠다.
  // free = 좌표로 자리를 적는 말(다듬기 전), lang = 다듬은 말(선에 걸기, 무엇 위에·붙여 맞추기, 남기는 최소 폭).
  free: { key: 's162', weighted: true, ideaW: true, aff: true, snap: false, hier: false, fix2: false },
  lang: { key: 's162', weighted: true, ideaW: true, aff: true, snap: true, hier: true, fix2: true },
};

// ---- 골격: 대지, 목표, 주된 생각, 돕는 액션, 거는 자리 ----
export function skeleton(ver, s) {
  const V = VERSIONS[ver], r = rng(seedOf('골격' + (V.key || ver), s));
  const A = sampleBand(r, 'site_m2', { weighted: V.weighted }), ratio = U(r, 1.0, 2.2); // 대지 깊이 ÷ 폭(추정)
  const W = Math.sqrt(A / ratio), D = A / W;
  const far = sampleBand(r, 'far_pct', { weighted: V.weighted }), bcr = sampleBand(r, 'bcr_pct', { weighted: V.weighted });
  const availW = W - 2 * MARGIN.side, availD = D - MARGIN.north - MARGIN.front;
  const expFloors = far / bcr, expH = expFloors * 3.8;
  // 대지에 맞는가(판 b): 맞지 않는 생각은 막지 않고 0.1 배로만 드물게
  const fit = { yard: availW >= 18 && availD >= 14 ? 1 : 0.1, twin: availW >= 17 || availD >= 20 ? 1 : 0.1, bent: availW >= 13 && availD >= 12 ? 1 : 0.1 };
  const idea = V.ideaW ? pickW(r, IDEA_IDS.map((k) => [k, IDEAS[k].w * (fit[k] ?? 1)])) : IDEA_IDS[Math.floor(r() * IDEA_IDS.length)];
  const must = IDEAS[idea].must;
  let sups = [];
  if (V.aff) {
    const nSup = pickW(r, [[1, 0.3], [2, 0.5], [3, 0.2]]);
    const Hw = expH > 10 ? 0.6 : 0.05;
    let pool = SUP_IDS.filter((k) => k !== must).map((k) => { const w = AFF[idea][k] ?? 0.05; return [k, w === 'H' ? Hw : w === 'h' ? Hw / 2 : w]; });
    for (let i = 0; i < nSup && pool.length; i++) {
      const k = pickW(r, pool); sups.push(k);
      pool = pool.filter(([q]) => q !== k).map(([q, w]) => [q, (k === 'slope' && q === 'step') || (k === 'step' && q === 'slope') ? 0.02 : w]);
    }
  } else {
    const nSup = 2 + Math.floor(r() * 2), pool = SUP_IDS.filter((k) => k !== must);
    for (let i = 0; i < nSup; i++) { const k = pool.splice(Math.floor(r() * pool.length), 1)[0]; sups.push(k); }
  }
  if (must) sups.unshift(must);
  const side = r() < 0.5 ? 'W' : 'E';
  return { ver, s, site: { W: r2(W), D: r2(D), A: r2(A) }, far: r2(far), bcr: r2(bcr), idea, sups, side, seed: seedOf('치수' + (V.key || ver), s) };
}

// ---- 치수: 골격 하나에서 j 번째 ----
export function dims(sk, j) {
  const V = VERSIONS[sk.ver], r = rng(sk.seed ^ Math.imul(j + 1, 2246822519));
  const d = sampleBand(r, 'body_short_m', { weighted: V.weighted }), h = sampleBand(r, 'storey_m', { weighted: V.weighted });
  const o = { d, h, u1: r(), u2: r(), u3: r(), u4: r(), u5: r(), u6: r(), sb: U(r, ...OPS158.setback_front.range), tr: U(r, ...OPS158.add_terrace.range) };
  return o;
}

// 길이 L 을 기둥 간격 구간에 맞는 칸 수로 나눈 줄
function lines(x0, L) { let n = Math.max(1, Math.round(L / 6.3)); if (L / n > SPAN[1]) n++; if (L / n < SPAN[0] && n > 1) n--; return Array.from({ length: n + 1 }, (_, i) => x0 + (L * i) / n); }
const span = (ls) => (ls.length > 1 ? ls[1] - ls[0] : 0);

// ---- 골격 + 치수 + 층수 → 매스 ----
export function build(sk, dm, n) {
  const V = VERSIONS[sk.ver], { W, D, A } = sk.site, rec = [], blocks = [];
  const box = { x0: MARGIN.side, x1: W - MARGIN.side, y0: MARGIN.front, y1: D - MARGIN.north };
  const aw = box.x1 - box.x0, ad = box.y1 - box.y0, target = (A * sk.far) / 100, F = (A * sk.bcr) / 100;
  let d = dm.d;
  rec.push({ act: '대지', size: `${r2(W)} × ${r2(D)} m (${Math.round(A)} m², ${bandOf('site_m2', A)}), 도로는 남쪽`, reason: '주어진 것' });
  rec.push({ act: '목표 연면적', size: `대지 × 용적률 ${Math.round(sk.far)}% (${bandOf('far_pct', sk.far)}) = ${Math.round(target)} m², 1층 넓이 목표 = 건폐율 ${Math.round(sk.bcr)}% → ${Math.round(F)} m²`, reason: '면적을 먼저 정한다(D-251)' });
  // 기본 몸통 사각형: 짧은 변 d, 넓이 F 에 가깝게
  const body = (FA, dd, anchor) => {
    let wx, dy;
    if (FA / dd <= aw) { wx = FA / dd; dy = dd; } else { wx = aw; dy = Math.min(ad, FA / aw); }
    dy = Math.min(dy, ad); wx = Math.max(Math.min(wx, aw), 3);
    const x0 = anchor === 'W' ? box.x0 : anchor === 'E' ? box.x1 - wx : box.x0 + (aw - wx) / 2;
    return { x0, x1: x0 + wx, y0: box.y0, y1: box.y0 + dy, xs: lines(x0, wx), ys: lines(box.y0, dy) };
  };
  const idea = sk.idea, I = IDEAS[idea];
  let main, grid;
  const fl = (k0, k1) => ({ k0, k1 });
  if (idea === 'podium') {
    const b = body(F, d, sk.side); grid = b;
    const kp = V.hier ? (n >= 4 ? 2 : 1) : 1 + Math.floor(dm.u1 * 3);
    blocks.push({ id: 'P', name: '기단', role: '종', poly: rect(b.x0, b.y0, b.x1, b.y1), ...fl(0, Math.min(kp, n)) });
    let t;
    if (V.hier) {
      const nb = b.xs.length - 1, k = V.fix2 ? (nb <= 2 ? nb : Math.max(2, Math.min(nb - 1, Math.round(nb * (0.5 + 0.3 * dm.u2))))) : nb === 1 ? 1 : Math.max(1, Math.min(nb - 1, Math.round(nb * (0.5 + 0.3 * dm.u2)))); // 두 칸 이하면 폭 전체(바늘 탑 방지, 눈으로 본 뒤)
      const tx0 = sk.side === 'W' ? b.xs[0] : b.xs[nb - k], tx1 = sk.side === 'W' ? b.xs[k] : b.xs[nb];
      const ty0 = b.ys.length > 2 ? b.ys[1] : b.y0 + Math.min(Math.max(dm.tr, 2), (b.y1 - b.y0) / 2);
      t = rect(tx0, ty0, tx1, b.y1);
      rec.push({ act: '놓기(기단)', size: `기둥 줄 X0~X${nb} (${r2(span(b.xs))} m 간격) × Y0~Y${b.ys.length - 1}, ${Math.min(kp, n)}층`, reason: I.reason });
      rec.push({ act: '쌓기(위층)', at: sk.side === 'W' ? '서·북 선 맞춤' : '동·북 선 맞춤', size: `X${sk.side === 'W' ? 0 : nb - k}~X${sk.side === 'W' ? k : nb} (${k}/${nb} 칸), 앞을 ${r2(ty0 - b.y0)} m 물림`, reason: '위층을 물려 남쪽에 테라스(조망·볕)' });
    } else {
      const tw = (b.x1 - b.x0) * U(() => dm.u2, 0.3, 1), td = (b.y1 - b.y0) * U(() => dm.u3, 0.3, 1);
      const tx0 = b.x0 + (b.x1 - b.x0 - tw) * dm.u4, ty0 = b.y0 + (b.y1 - b.y0 - td) * dm.u5;
      t = rect(tx0, ty0, tx0 + tw, ty0 + td);
      rec.push({ act: '놓기(기단)', size: `${r2(b.x1 - b.x0)} × ${r2(b.y1 - b.y0)} m, ${Math.min(kp, n)}층`, reason: I.reason });
      rec.push({ act: '쌓기(위층)', size: `${r2(tw)} × ${r2(td)} m`, reason: '위층' });
    }
    main = { id: 'T', name: '위층', role: '주', poly: t, ...fl(Math.min(kp, n), n) };
    if (main.k1 > main.k0) blocks.push(main); else main = blocks[0];
  } else if (idea === 'twin') {
    const alongX = V.hier ? aw >= ad || aw >= 17 : dm.u1 < 0.5;
    const g = V.hier ? 3 + 2 * dm.u2 : U(() => dm.u2, 1, 8); // 사이(추정)
    const share = V.hier ? 0.55 + 0.15 * dm.u3 : U(() => dm.u3, 0.3, 0.7);
    const coreW = 4, coreD = 3.5; // 계단 코어 14 m²(#158 CORE 어림 12~16, 추정)
    if (alongX) {
      const L = Math.min(F / d, aw - g), dy = Math.min(d, ad), la = L * share, lb = L - la;
      const x0 = box.x0 + (aw - g - L) * (sk.side === 'W' ? 0 : 1);
      const a = rect(x0, box.y0, x0 + la, box.y0 + dy), b = rect(x0 + la + g, box.y0, x0 + la + g + lb, box.y0 + dy);
      const cy0 = V.hier ? box.y0 + dy - coreD : box.y0 + (dy - coreD) * dm.u4;
      blocks.push({ id: 'A', name: '큰 동', role: '주', poly: a, ...fl(0, n) }, { id: 'B', name: '작은 동', role: '종', poly: b, ...fl(0, n) }, { id: 'C', name: '코어', role: '종', poly: rect(x0 + la, cy0, x0 + la + g, cy0 + Math.min(coreD, dy)), ...fl(0, n) });
      grid = { xs: [...lines(x0, la), ...lines(x0 + la + g, lb)], ys: lines(box.y0, dy), x0, y0: box.y0, x1: x0 + L + g, y1: box.y0 + dy };
      rec.push({ act: '놓기(두 동)', size: `동서로 ${r2(la)} m + 사이 ${r2(g)} m + ${r2(lb)} m, 깊이 ${r2(dy)} m`, reason: I.reason });
    } else {
      const dx = Math.min(d, aw), L = Math.min(F / dx, ad - g), la = L * share, lb = L - la;
      const x0 = sk.side === 'W' ? box.x0 : box.x1 - dx;
      const a = rect(x0, box.y0, x0 + dx, box.y0 + la), b = rect(x0, box.y0 + la + g, x0 + dx, box.y0 + la + g + lb);
      const cx0 = V.hier ? (sk.side === 'W' ? x0 + dx - coreW : x0) : x0 + (dx - coreW) * dm.u4;
      blocks.push({ id: 'A', name: '앞 동', role: '주', poly: a, ...fl(0, n) }, { id: 'B', name: '뒤 동', role: '종', poly: b, ...fl(0, n) }, { id: 'C', name: '코어', role: '종', poly: rect(cx0, box.y0 + la, cx0 + Math.min(coreW, dx), box.y0 + la + g), ...fl(0, n) });
      grid = { xs: lines(x0, dx), ys: [...lines(box.y0, la), ...lines(box.y0 + la + g, lb)], x0, y0: box.y0, x1: x0 + dx, y1: box.y0 + L + g };
      rec.push({ act: '놓기(두 동)', size: `남북으로 ${r2(la)} m + 사이 ${r2(g)} m + ${r2(lb)} m, 폭 ${r2(dx)} m`, reason: I.reason });
    }
    rec.push({ act: '잇기(코어)', size: `사이에 계단 코어 약 14 m²`, reason: '두 동을 한 계단으로 쓴다' });
    main = blocks[0];
  } else if (idea === 'bent') {
    const L = F / d, s1 = V.hier ? 0.5 + 0.15 * dm.u1 : U(() => dm.u1, 0.2, 0.8);
    let th = V.hier ? (12 + 18 * dm.u2) : U(() => dm.u2, 5, 45);
    const l1 = Math.min(L * s1, aw * 0.75); let l2 = L - l1;
    const x0 = box.x0, y0 = box.y0;
    if (V.hier) { // 대지 안에 들도록 각도와 길이를 줄인다(막지 않고 맞춘다)
      for (let it = 0; it < 40; it++) { const t = (th * Math.PI) / 180, ex = x0 + l1 + l2 * Math.cos(t), ey = y0 + l2 * Math.sin(t) + d * Math.cos(t); if (ex <= box.x1 && ey <= box.y1) break; if (th > 8) th -= 1.5; else l2 *= 0.93; }
    }
    const t = (th * Math.PI) / 180, S = [[x0, y0], [x0 + l1, y0], [x0 + l1 + l2 * Math.cos(t), y0 + l2 * Math.sin(t)]];
    main = { id: 'M', name: '꺾인 몸통', role: '주', poly: band(S, d), ...fl(0, n) }; blocks.push(main);
    grid = { xs: lines(x0, l1), ys: lines(y0, d), x0, y0, x1: x0 + l1, y1: y0 + d, bent: { at: [x0 + l1, y0], th } };
    rec.push({ act: '놓기(꺾인 몸통)', size: `X0~X${lines(x0, l1).length - 1} 의 ${r2(l1)} m 뒤 기둥 줄을 ${r2(th)}° 기울여 ${r2(l2)} m, 깊이 ${r2(d)} m`, reason: I.reason });
  } else if (idea === 'yard') {
    const dw = V.hier ? Math.max(5.5, d * (0.6 + 0.2 * dm.u1)) : U(() => dm.u1, 3, 10);
    const Wx = aw, Dy = Math.min(ad, d + Math.max(0, F - d * Wx) / (2 * dw));
    const x0 = box.x0, x1 = box.x1, y0 = box.y0, y1 = y0 + Dy, yb = y1 - Math.min(d, Dy);
    let P;
    if (Wx - 2 * dw >= 3 && yb > y0 + 0.5) P = [[x0, y0], [x0 + dw, y0], [x0 + dw, yb], [x1 - dw, yb], [x1 - dw, y0], [x1, y0], [x1, y1], [x0, y1]];
    else if (yb > y0 + 0.5) P = sk.side === 'W' ? [[x0, y0], [x0 + Math.min(dw, Wx - 1), y0], [x0 + Math.min(dw, Wx - 1), yb], [x1, yb], [x1, y1], [x0, y1]] : [[x1 - Math.min(dw, Wx - 1), y0], [x1, y0], [x1, y1], [x0, y1], [x0, yb], [x1 - Math.min(dw, Wx - 1), yb]];
    else P = rect(x0, y0, x1, y1);
    main = { id: 'M', name: '마당 둘레', role: '주', poly: ccw(P), ...fl(0, n) }; blocks.push(main);
    grid = { xs: [x0, x0 + dw, x1 - dw, x1], ys: [y0, yb, y1], x0, y0, x1, y1 };
    rec.push({ act: '놓기(마당 둘레)', size: `${P.length === 8 ? 'ㄷ' : P.length === 6 ? 'ㄱ' : '한 줄'}, 날개 ${r2(dw)} m, 뒤 몸통 ${r2(Math.min(d, Dy))} m, 마당 ${r2(Math.max(0, Wx - 2 * dw))} × ${r2(Math.max(0, yb - y0))} m`, reason: I.reason });
  } else {
    const b = body(F, d, sk.side); grid = b;
    main = { id: 'M', name: '몸통', role: '주', poly: rect(b.x0, b.y0, b.x1, b.y1), ...fl(0, n) }; blocks.push(main);
    rec.push({ act: '놓기(몸통)', size: `기둥 줄 X0~X${b.xs.length - 1} (${r2(span(b.xs))} m 간격) × Y0~Y${b.ys.length - 1} (${r2(b.y1 - b.y0)} m)`, reason: I.reason });
  }
  rec[rec.length - 1].main = true;
  rec.push({ act: '층 높이·층수', size: `${r2(dm.h)} m (${bandOf('storey_m', dm.h)}) × ${n}층 (${bandOf('floors_above', n)})`, reason: '목표 연면적에 가장 가까운 층수' });

  // 층마다 윤곽: parts = [{ id, role, bot, top }]
  const H = n * dm.h;
  const floors = Array.from({ length: n }, (_, k) => ({ k, z0: r2(k * dm.h), z1: r2((k + 1) * dm.h), parts: blocks.filter((b) => k >= b.k0 && k < b.k1).map((b) => ({ id: b.id, role: b.role, bot: b.poly, top: b.poly })) }));
  const onMain = (k, fn) => { for (const p of floors[k]?.parts || []) if (p.id === main.id) { p.bot = fn(p.bot); p.top = fn(p.top); } };
  const order = [...sk.sups.filter((k) => k !== 'slope' && k !== 'step'), ...sk.sups.filter((k) => k === 'slope' || k === 'step')];
  const gx = span(grid.xs) || 6, gy = grid.ys.length > 2 ? grid.ys[1] - grid.ys[0] : 0;
  for (const k of order) {
    const S = SUPPORTS[k];
    if (k === 'lift') {
      const N = Math.max(1, Math.round(target / OPS158.lift_parking.perM2));
      let w = N * 2.5, dp = 5.0;
      if (V.snap) { w = Math.ceil(w / gx - 0.15) * gx; if (gy && Math.abs(gy - 5) < 1.6) dp = gy; }
      const P0 = floors[0].parts.find((p) => p.id === main.id)?.bot;
      if (P0) {
        const i = extreme(P0, sk.side === 'W' ? -1 : 1, -1);
        const next = P0[(i + 1) % P0.length], towardNext = Math.abs(next[1] - P0[i][1]) < Math.abs(next[0] - P0[i][0]);
        const ew = Math.hypot(...[0, 1].map((q) => (towardNext ? next : P0[(i - 1 + P0.length) % P0.length])[q] - P0[i][q]));
        if (V.fix2 && w >= ew - 2) { const yc = Math.min(...P0.map((q) => q[1])) + dp; onMain(0, (P) => clipAboveY(P, yc)); w = ew; } // 띠가 남지 않게 한 변 전체를 연다(고친 판, 눈으로 본 뒤)
        else onMain(0, (P) => notch(P, i, w, dp, towardNext));
      }
      rec.push({ act: S.act, at: `1층 ${sk.side === 'W' ? '남서' : '남동'}`, size: `${N}대 → 폭 ${r2(w)} m × 깊이 ${r2(dp)} m${V.snap ? ' (기둥 줄까지)' : ''}`, reason: S.reason });
    } else if (k === 'setback') {
      const s = V.snap ? Math.max(1.5, dm.sb) : dm.sb;
      const ks = V.snap ? [0] : Array.from({ length: 1 + Math.floor(dm.u6 * Math.min(2, n)) }, (_, q) => q);
      for (const kk of ks) for (const p of floors[kk]?.parts || []) { const yb0 = Math.min(...p.bot.map((q) => q[1])); if (yb0 <= box.y0 + 1e-6) { p.bot = clipAboveY(p.bot, box.y0 + s); p.top = clipAboveY(p.top, box.y0 + s); } }
      rec.push({ act: S.act, at: '도로 쪽', size: `${r2(s)} m, ${ks.length}개 층`, reason: S.reason });
    } else if (k === 'corner') {
      // 들어올리기와 반대 모서리
      const a = V.snap ? Math.min(gx, 6) : U(() => dm.u4, 0.5, 4), b = V.snap ? (gy || Math.min(a, 5)) : U(() => dm.u5, 0.5, 4);
      const k1 = V.snap ? n : 1 + Math.floor(dm.u6 * n);
      const dir = sk.side === 'W' ? 1 : -1;
      for (let kk = V.fix2 && sk.sups.includes('lift') ? 1 : 0; kk < k1; kk++) for (const p of floors[kk]?.parts || []) if (p.id === main.id) { p.bot = cutCorner(p.bot, extreme(p.bot, dir, -1), a, b); p.top = cutCorner(p.top, extreme(p.top, dir, -1), a, b); }
      rec.push({ act: S.act, at: sk.side === 'W' ? '남동 모서리' : '남서 모서리', size: `${r2(a)} m × ${r2(b)} m${V.snap ? ' (기둥 점에서 기둥 점으로)' : ''}, ${k1}개 층`, reason: S.reason });
    } else if (k === 'terrace') {
      const top = blocks.reduce((m, b) => (b.k1 > m.k1 ? b : m), blocks[0]), kt = top.k1 - 1;
      let t = V.snap ? Math.max(2, gy && gy <= 4 ? gy : dm.tr) : dm.tr;
      if (kt >= 1) for (const p of floors[kt].parts) if (p.id === top.id) {
        const y0 = Math.min(...p.bot.map((q) => q[1])), y1 = Math.max(...p.top.map((q) => q[1]));
        if (V.fix2) t = Math.min(t, y1 - y0 - THIN); // 남는 깊이가 얇아지지 않게(고친 판, 눈으로 본 뒤)
        if (t > 0.5) { p.bot = clipAboveY(p.bot, y0 + t); p.top = clipAboveY(p.top, y0 + t); }
      }
      rec.push({ act: S.act, at: `${kt + 1}층 남쪽`, size: `깊이 ${r2(t)} m`, reason: S.reason });
    } else if (k === 'slope' || k === 'step') {
      let touched = 0;
      for (const f of floors) {
        if (f.z1 <= 10) continue;
        const c1 = D - sunD(f.z1), c0 = k === 'step' ? c1 : D - sunD(Math.max(f.z0, 10.001));
        for (const p of f.parts) {
          const top = clipBelowY(p.top, c1), bot = clipBelowY(p.bot, c0);
          if (top.length >= 3 && bot.length === top.length) { p.bot = bot; p.top = top; } else { p.bot = top; p.top = top; }
          touched++;
        }
      }
      rec.push({ act: S.act, at: '정북 경계', size: H > 10 ? `높이 10 m 위에서 d(h) = h/2 (${touched}개 층 조각)` : '높이가 10 m 이하라 걸리지 않음', reason: S.reason });
    }
  }
  if (V.fix2) { // 일조 사선으로 얇아진 위층 조각은 두지 않는다(층을 덜 올림). 1층과 코어는 둔다(고친 판, 눈으로 본 뒤)
    let dropped = 0;
    for (const f of floors) if (f.k > 0) f.parts = f.parts.filter((p) => { const xs = p.top.map((q) => q[0]), ys = p.top.map((q) => q[1]); const ok = p.id === 'C' || p.top.length < 3 || Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) >= THIN; if (!ok) dropped++; return ok; });
    for (let k = 1; k < floors.length; k++) if (!floors[k - 1].parts.some((p) => p.id !== 'C')) floors[k].parts = [];
    if (dropped) rec.push({ act: '덜 올리기', size: `얇아진 위층 조각 ${dropped}개를 두지 않음`, reason: '폭 5.5 m 아래로 얇아지는 층은 쓰기 어렵다' });
  }
  for (const f of floors) f.parts = f.parts.filter((p) => p.bot.length >= 3 && p.top.length >= 3 && Math.abs(area(p.bot)) > 0.5).map((p) => ({ ...p, bot: p.bot.map(([x, y]) => [r2(x), r2(y)]), top: p.top.map(([x, y]) => [r2(x), r2(y)]) }));
  const gfa = floors.reduce((s, f) => s + f.parts.reduce((t, p) => t + Math.abs(area(p.bot)), 0), 0);
  return { ver: sk.ver, s: sk.s, idea, ideaName: I.name, sups: sk.sups, site: sk.site, n, h: r2(dm.h), H: r2(H), target: Math.round(target), gfa: Math.round(gfa), floors, rec, grid: { xs: grid.xs.map(r2), ys: grid.ys.map(r2), x0: r2(grid.x0), x1: r2(grid.x1), y0: r2(grid.y0), y1: r2(grid.y1), bent: grid.bent } };
}

// 층수: 1~MAX_FLOORS 가운데 목표 연면적에 가장 가까운 것
export function variant(sk, j) {
  const dm = dims(sk, j); let best = null;
  for (let n = 1; n <= MAX_FLOORS; n++) { const m = build(sk, dm, n); if (!best || Math.abs(m.gfa - m.target) < Math.abs(best.gfa - best.target)) best = m; }
  best.j = j; return best;
}

// 거르기: 부피 0, 대지 밖, 떠 있는 덩어리(층 조각이 아래층과 겹치지 않고 땅까지 이어지지 않음). 윤곽이 꼬인 것은 생성기 잘못으로 따로 센다.
export function why(m) {
  const all = m.floors.flatMap((f) => f.parts);
  if (!all.length || m.gfa < 1) return '부피 0';
  for (const p of all) if (!simple(p.bot) || !simple(p.top)) return '꼬인 윤곽';
  for (const p of all) for (const [x, y] of [...p.bot, ...p.top]) if (x < -1e-6 || y < -1e-6 || x > m.site.W + 1e-6 || y > m.site.D + 1e-6) return '대지 밖';
  return null; // 떠 있음은 measure.mjs 의 래스터로 본다(floating)
}
