// #172 #162 에서 책임자가 안 고른 여섯 안(4, 6, 12, 16, 22, 23)을 선 맞춤·주종 규칙으로 고친다.
// 안은 #162 의 이름 가린 화면을 만든 코드(blind/make.mjs)를 그대로 불러 같은 차례로 얻는다. 몸통(M)과 덧붙인 덩어리(E1, E2)를 나눠 본다.
// 규칙은 위에서부터 차례로 건다. 어느 규칙이 걸렸는지 줄마다 남긴다. 규칙의 문턱 값은 모두 시험값(추정)이다.
import { blindItems } from '../2026-12-29-buildingness-sources/blind/make.mjs';
import { area, bbox } from '../2026-12-29-buildingness-sources/geom.mjs';

export const PICKS = [4, 6, 12, 16, 22, 23];
export const TH = {
  share: 0.5, // 주종: 종의 넓이 ≤ 같은 층 몸통 넓이 × 0.5 (시험값, ADR-0077 "주와 종의 크기 비"는 정하지 않음)
  cant: 3.0, // 내민 깊이 상한(#162 다듬은 말의 1.2~3 m)
  minW: 2.4, // 종이 이보다 얇으면 쓸 수 없는 조각(시험값)
  eave: 1.0, // 처마로 바꿀 때 깊이(#158 eave 0.6~1.5 m 가운데)
  slab: 0.3,
  inside: 0.1, // 몸통 밖으로 나온 넓이가 이 비율 아래면 "몸통 안"
  tol: 0.05, // 선 위에 있다고 보는 거리
};
// 까닭이 맞는 층(0 = 1층). 주차는 1층, 가로·진입은 1~2층. 나머지는 어느 층이든.
export const REASON_FLOORS = { 주차: [0], '가로·진입': [0, 1] };
// 자리를 잃은 까닭을 보통 조작으로 다시 적는다(#158 operations). 면적 더하기는 몸통 층수로 채우므로(D-262) 다시 적지 않는다.
export const RE = {
  주차: { act: '들어올리기', where: '1층 도로 쪽', support: '기둥' },
  '가로·진입': { act: '1층 열기', where: '1층 도로 쪽', support: '' },
  '채광·일사': { act: '내밀기(처마)', where: '남쪽 변 전체', support: '옆(붙는 몸통)' },
  '조망·외부 공간': { act: '물러나기(테라스)', where: '맨 위층 남쪽 변', support: '아래' },
};

const R = (P) => { const b = bbox(P); return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }; };
const rA = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
const inter = (a, b) => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const r2 = (v) => Math.round(v * 100) / 100;

/** 안 하나를 몸통과 덧붙인 덩어리로 나눈다. */
export function split(it) {
  const main = it.floors.map((f) => f.parts.filter((p) => !p.x));
  const recs = it.rec.filter((r) => r.x && !r.dropped);
  const ids = [...new Set(it.floors.flatMap((f) => f.parts.filter((p) => p.x).map((p) => p.id)))].sort();
  const extras = ids.map((id) => {
    const ks = it.floors.filter((f) => f.parts.some((p) => p.id === id)).map((f) => f.k);
    const P = it.floors[ks[0]].parts.find((p) => p.id === id);
    return { id, ks, r: R(P.top), rec: recs[Number(id.slice(1)) - 1] || {} };
  });
  return { main, extras };
}

/** 선 맞춤 셈: 종의 네 변 가운데 몸통(어느 층이든)의 변 선 위에 있지 않은 변의 수. 내민 바깥 변은 내민 깊이만큼 떨어진 것이라 센다. */
export function offLines(mainRects, r) {
  const xs = mainRects.flatMap((m) => [m.x0, m.x1]), ys = mainRects.flatMap((m) => [m.y0, m.y1]);
  const on = (v, L) => L.some((l) => Math.abs(l - v) <= TH.tol);
  return [on(r.x0, xs), on(r.x1, xs), on(r.y0, ys), on(r.y1, ys)].filter((b) => !b).length;
}

/** 규칙을 걸어 고친다. 반환: { before, after, log, measure } — before/after 는 #162 draw.mjs 가 읽는 floors 꼴. */
export function tidy(no) {
  const it = blindItems()[no - 1];
  const { main, extras } = split(it);
  const log = [];
  // R0 어긋남의 까닭: 꺾인 몸통은 까닭(조망·대지)이 땅 자료에 없으면 곧게 편다(D-261). #162 의 땅은 네모이고 조망 칸이 없다.
  let mainF = main.map((ps) => ps.map((p) => ({ ...p })));
  if (it.idea === 'bent') {
    mainF = mainF.map((ps) => ps.map((p) => { const b = R(p.top), w = Math.abs(area(p.top)) / (b.y1 - b.y0), q = rect(b.x0, b.y0, r2(b.x0 + w), b.y1); return { ...p, top: q, bot: q }; }));
    log.push({ rule: 'R0 어긋남의 까닭', on: '몸통', what: '꺾인 몸통(26.8°)의 까닭 "조망·대지"가 땅 자료(네모, 조망 칸 없음)에 없어 같은 넓이의 곧은 네모로 폈다' });
  }
  const mainRect = (k) => { const ps = mainF[Math.min(k, mainF.length - 1)].filter((p) => p.id === 'M'); return ps.length ? R(ps[0].top) : null; };
  const allMain = mainF.flatMap((ps) => ps.filter((p) => p.id === 'M').map((p) => R(p.top)));
  const add = []; // 고친 뒤 더할 덩어리 [{ k, r, z0, z1, what }]
  const reexpress = new Set();
  for (const e of extras) {
    const why = e.rec.reason || '', k0 = e.ks[0], host = mainRect(k0);
    const before = { off: offLines(allMain, e.r), share: host ? rA(e.r) / rA(host) : Infinity };
    e.before = before;
    if (!why || why === '(빈칸)') { log.push({ rule: 'R1 까닭', on: e.id, what: `${e.rec.act}: 까닭 칸이 비어 뺐다(D-261)` }); continue; }
    const out = rA(e.r) - (host ? rA(inter(e.r, host)) : 0);
    if (host && out / rA(e.r) < TH.inside) { log.push({ rule: 'R2 겹침', on: e.id, what: `${e.rec.act}(${why}): 몸통 안에 들어가 아무것도 더하지 않아 뺐다` }); continue; }
    if (REASON_FLOORS[why] && !REASON_FLOORS[why].includes(k0)) { log.push({ rule: 'R3 자리와 까닭', on: e.id, what: `${e.rec.act}가 ${k0 + 1}층에 있는데 까닭 "${why}"는 ${REASON_FLOORS[why].map((k) => k + 1).join('·')}층의 일이라 덩어리를 빼고 까닭을 ${RE[why].act}로 다시 적는다` }); reexpress.add(why); continue; }
    // R4 자리(D-260): 몸통의 한 변(북쪽 빼고)에 붙인다. R5 선 맞춤(D-261): 붙는 변 전체를 쓴다.
    const pro = { S: host.y0 - e.r.y0, E: e.r.x1 - host.x1, W: host.x0 - e.r.x0 };
    const side = Object.keys(pro).reduce((a, b) => (pro[b] > pro[a] ? b : a), 'S');
    const span = side === 'S' ? host.x1 - host.x0 : host.y1 - host.y0;
    // R6 주종: 종 ≤ 몸통 × share, 내민 깊이 ≤ cant
    const d = Math.min(pro[side], TH.cant, (TH.share * rA(host)) / span);
    if (d < TH.minW) {
      log.push({ rule: 'R6 주종', on: e.id, what: `${e.rec.act}(${why}): 몸통(${r2(rA(host))} m²)보다 ${r2(rA(e.r) / rA(host))}배 커서 몸통의 반 아래로 줄이니 깊이 ${r2(d)} m 로 얇아져 덩어리로는 뺐다. 까닭은 ${RE[why]?.act || '다시 적지 않음'}${RE[why] ? '로 다시 적는다' : ''}` });
      if (RE[why]) reexpress.add(why);
      continue;
    }
    const r = side === 'S' ? { x0: host.x0, x1: host.x1, y0: host.y0 - d, y1: host.y0 } : side === 'E' ? { x0: host.x1, x1: host.x1 + d, y0: host.y0, y1: host.y1 } : { x0: host.x0 - d, x1: host.x0, y0: host.y0, y1: host.y1 };
    add.push({ ks: e.ks, r, what: e.id });
    log.push({ rule: 'R4 자리 · R5 선 맞춤 · R6 주종', on: e.id, what: `${e.rec.act}(${why}): 몸통 ${side === 'S' ? '남' : side === 'E' ? '동' : '서'}쪽 변 전체에 붙이고 깊이 ${r2(d)} m 로 줄였다` });
  }
  // R8 면적 되찾기(D-262): 덩어리를 빼서 지상 연면적이 목표의 0.8 아래면, 몸통을 동쪽으로 넓혀 1층 넓이 목표(건폐율)에 맞춘다.
  // 넓힌 변은 대지 이격선(0.5 m)을 넘지 않는다. 몸통의 동쪽 변 위의 점만 옮겨 다른 선(사선 자르기, 모서리 자르기)은 그대로 둔다.
  const gfaNow = mainF.reduce((s, ps) => s + ps.filter((p) => p.id === 'M').reduce((t, p) => t + Math.abs(area(p.top)), 0), 0) + add.reduce((s, a) => s + rA(a.r) * a.ks.length, 0);
  const goal = Number((/→ ([\d.]+) m²/.exec(it.rec.find((r) => r.act === '목표 연면적')?.size || '') || [])[1]);
  if (gfaNow < 0.8 * it.target && goal) {
    const g0 = mainF[Math.min(1, mainF.length - 1)].find((p) => p.id === 'M'), b0 = R(g0.top), depth = b0.y1 - b0.y0;
    const nx1 = Math.min(it.site.W - 0.5, b0.x0 + goal / depth), ox1 = b0.x1;
    if (nx1 > ox1 + 0.3) {
      // 각 층 몸통의 동쪽 반(가운데 선보다 동쪽 점)을 같은 거리만큼 옮긴다. 모서리 자르기의 크기는 그대로 남는다.
      const mv = (P) => { const b = R(P), dx = nx1 - b.x1, mid = (b.x0 + b.x1) / 2; return b.x1 < ox1 - 1.5 ? P : P.map(([x, y]) => [x > mid ? r2(x + dx) : x, y]); };
      mainF = mainF.map((ps) => ps.map((p) => (p.id === 'M' ? { ...p, top: mv(p.top), bot: mv(p.bot) } : p)));
      log.push({ rule: 'R8 면적 되찾기', on: '몸통', what: `덩어리를 빼니 지상 연면적이 목표 ${it.target} m² 의 ${Math.round((100 * gfaNow) / it.target)}% 라, 몸통 동쪽 변을 ${r2(ox1)} → ${r2(nx1)} m 로 옮겨 1층 넓이 목표 ${goal} m² 에 맞췄다(D-262)` });
    }
  }
  // 다시 적기: 까닭을 보통 조작으로
  const extraFloors = [];
  for (const why of reexpress) {
    const g = RE[why], h0 = mainRect(0);
    if (why === '주차') {
      const ground = mainF[0].find((p) => p.id === 'M'), gb = R(ground.top), carW = 2.5, n = Math.max(1, Math.floor((gb.x1 - gb.x0) / carW));
      const v = { x0: gb.x0, x1: gb.x0 + carW * n, y0: gb.y0, y1: gb.y0 + 5 };
      const rest = [{ x0: gb.x0, x1: gb.x1, y0: v.y1, y1: gb.y1 }, ...(v.x1 < gb.x1 - 0.01 ? [{ x0: v.x1, x1: gb.x1, y0: gb.y0, y1: v.y1 }] : [])];
      mainF[0] = [...rest.map((q) => ({ id: 'M', role: '주', top: rect(q.x0, q.y0, q.x1, q.y1), bot: rect(q.x0, q.y0, q.x1, q.y1), tag: '' })), { id: 'col', top: rect(v.x1 - 0.4, v.y0, v.x1, v.y0 + 0.4), bot: rect(v.x1 - 0.4, v.y0, v.x1, v.y0 + 0.4), tag: 'x' }];
      log.push({ rule: 'R7 까닭 살리기', on: '1층', what: `${g.act}: ${g.where} ${r2(v.x1 - v.x0)} × 5 m 를 비워 ${n}대, 받침 ${g.support}` });
    } else if (why === '가로·진입') {
      log.push({ rule: 'R7 까닭 살리기', on: '1층', what: reexpress.has('주차') ? '1층 열기: 1층 도로 쪽은 이미 들어올리기로 열려 따로 더하지 않았다' : '1층 열기: 면의 일이라 매스는 그대로' });
    } else if (why === '채광·일사') {
      const k = Math.min(...extras.filter((e) => e.rec.reason === why).map((e) => e.ks[0])), h = mainRect(k);
      extraFloors.push({ k, r: { x0: h.x0, x1: h.x1, y0: h.y0 - TH.eave, y1: h.y0 } });
      log.push({ rule: 'R7 까닭 살리기', on: `${k + 1}층`, what: `${g.act}: ${k + 1}층 위 ${g.where}에 ${TH.eave} m, 받침 ${g.support}` });
    }
  }
  const fl = (src) => src;
  const before = it.floors.map((f) => ({ z0: f.z0, z1: f.z1, parts: f.parts.map((p) => ({ bot: p.bot, top: p.top, tag: p.x ? 'x' : '' })) }));
  const after = mainF.map((ps, k) => ({ z0: it.floors[k].z0, z1: it.floors[k].z1, parts: [
    ...ps.map((p) => ({ bot: p.bot, top: p.top, tag: p.tag || (it.idea === 'bent' ? '' : '') })),
    ...add.filter((a) => a.ks.includes(k)).map((a) => ({ bot: rect(a.r.x0, a.r.y0, a.r.x1, a.r.y1), top: rect(a.r.x0, a.r.y0, a.r.x1, a.r.y1), tag: 'x' })),
  ] }));
  for (const e of extraFloors) { const f = after[e.k], q = rect(e.r.x0, e.r.y0, e.r.x1, e.r.y1); after.push({ z0: f.z1 - TH.slab, z1: f.z1, parts: [{ bot: q, top: q, tag: 'x' }] }); }
  // 잰 값
  const gfa = (F) => F.reduce((s, f) => s + (f.z1 - f.z0 > 1 ? f.parts.filter((p) => Math.abs(area(p.top)) > 0.5).reduce((t, p) => t + Math.abs(area(p.top)), 0) : 0), 0);
  const ex0 = extras.map((e) => ({ id: e.id, act: e.rec.act, why: e.rec.reason, at: e.rec.at, size: e.rec.size, off: e.before.off, share: e.before.share }));
  const ex1 = add.map((a) => ({ id: a.what, off: offLines(allMain, a.r) - 1, share: rA(a.r) / rA(mainRect(a.ks[0])) })); // 바깥 변 하나는 내민 깊이라 빼고 센다
  return { no, it, before, after: fl(after), log, measure: { gfaBefore: gfa(before), gfaAfter: gfa(after), target: it.target, ex0, ex1 }, site: it.site };
}
