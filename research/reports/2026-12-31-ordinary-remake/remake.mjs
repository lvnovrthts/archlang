// #172 보통 근생 13채를 지금 언어로 다시 적고 펼친다. 값은 #158 의 buildings.mjs 를 그대로 읽는다(등급도 #158 것).
// 기록 한 줄 = { act, 자리, 맞춘선, 받침, 크기, why(까닭), src, g(등급), drawn(그림에 나오나), gap(적지 못한 것) }.
// 액션 이름은 #158·#153 의 어휘(사선 자르기, 물러나기, 들어올리기, 1층 열기, 덧붙이기, 내밀기, 나누기, 열기(면))와
// ADR-0077(D-260 자리·받침, D-261 맞춘 선)을 그대로 쓴다. 새 이름을 만들지 않는다.
// 좌표: x 동쪽(땅의 앞 너비 W), y 북쪽(깊이 D), z 위. 도로는 남쪽(y = 0)으로 가정한다(추정). 단위 m.
import { BUILDINGS, MOVES } from '../2026-12-29-neighborhood-dims-reasons/buildings.mjs';

export const r1 = (v) => Math.round(v * 10) / 10;
export const r2 = (v) => Math.round(v * 100) / 100;

// 기본값. 모두 추정이거나 #158 ranges.json 의 구간 가운데 값이다.
export const DEF = {
  ratio: 1.25, // 땅 깊이 ÷ 앞 너비. #158 이 땅 꼴을 적지 못해 둔 가정(추정)
  side: 0.5, // 옆 경계 이격(작성자 기억, 추정)
  north: 1.5, // 정북 일조 10 m 이하 부분(#158 rules.sunlight, 2차자료)
  storey: 3.6, // 층 높이(#153 값, #158 에서 "흔함", 추정)
  car: [2.5, 5.0], // 주차 1대(#158 lift_parking, 추정)
  perCar: 134, // 연면적 ÷ 134 반올림(#158, 추정)
  terrace: 2.25, // 덧붙이기(테라스) 깊이 1.5~3 m 의 가운데(#158 add_terrace, 추정)
  eave: 1.0, // 내밀기(처마) 0.6~1.5 m 의 가운데(#158 eave, 추정)
  slab: 0.3, // 처마 판 두께(추정)
  col: 0.4, // 기둥 한 변(추정)
  core: [3.0, 4.0], // 들어올린 1층에 남는 계단실(추정)
};

// 정북 일조 사선(옛 기준: 이 건물들은 2026-11-12 개정 전에 지어졌다). d(h) = h ≤ 10 ? 1.5 : h / 2
export const sunLimit = (D, z) => D - (z <= 10 + 1e-9 ? DEF.north : z / 2);

/** 건물마다 땅 꼴(추정이 아닌 것만 원문)과 그 채에만 있는 기록 줄. #158 MOVES 에서 옮겼다. */
export const EXTRA = {
  B1: { lines: [
    { act: '1층 열기', 자리: '1층 도로 쪽', why: '가로·진입', m: 7, drawn: false, gap: '면의 일(유리). 매스 그림에는 안 나온다' },
    { act: '물러나기', 자리: '3·4층, 남쪽 변', 크기: `${DEF.terrace} m`, why: '조망·외부 공간(테라스)', m: 12, op: { kind: 'step', side: 'S', d: DEF.terrace, ks: [2, 3] }, 방향추정: true },
  ] },
  B2: { lines: [
    { act: '1층 열기', 자리: '1층', why: '가로·진입', m: 9, drawn: false, gap: '면의 일. 매스 그림에는 안 나온다' },
    { act: '물러나기', 자리: '2~5층, 남쪽 변', 크기: `${DEF.terrace} m`, why: '조망·외부 공간(층마다 바깥 공간)', m: 13, op: { kind: 'step', side: 'S', d: DEF.terrace, ks: [1, 2, 3, 4] }, 방향추정: true },
    { act: '열기(면)', 자리: '공원 쪽 면', why: '조망·외부 공간', m: 17, drawn: false, gap: '면의 일. 매스 그림에는 안 나온다' },
  ] },
  B4: { lines: [
    { act: '나누기', 자리: '몸통 전체, 이웃 땅에 맞춰 네 덩어리', why: '이웃·시선', m: 16, drawn: false, gap: '나눌 자리를 이웃 땅·창에 걸어야 하는데 자리 칸은 "무엇 위에 / 무엇에 붙여"(몸통 기준)뿐이고, 땅 꼴도 없다' },
  ], cut: '비탈' },
  B5: { W: 5.6, D: 17, wg: '원문확인', lines: [
    { act: '내밀기(처마)', 자리: '맨 위층, 남쪽 변', 맞춘선: '몸통 남쪽 변 전체', 받침: '옆(붙는 몸통)', 크기: `${DEF.eave} m`, why: '채광·일사', m: 15, op: { kind: 'eave', side: 'S', d: DEF.eave, k: -1 } },
  ], cut: '비탈', frontNote: '앞 도로에서 물러나기(m 10)는 몸통을 북쪽 일조선에 맞춰 놓은 데서 저절로 생긴다' },
  B6: { bw: 5.5, bd: 12, W: 7.5, lines: [] },
  B11: { storey: 4.0, lines: [
    { act: '들어올리기', 자리: '몸통 전체를 한 층 위로', 받침: '기둥 + 계단실', why: '가로·진입', m: 6, op: { kind: 'liftAll' } },
  ] },
  B12: { lines: [
    { act: '1층 열기', 자리: '1층', 받침: '위(3층 트러스에 2층을 매닮)', why: '가로·진입', m: 8, drawn: false, gap: '매달기는 D-260 의 받침 "위"로 적힌다(#162 에서는 못 적었다). 매스는 그대로라 그림에는 안 나온다' },
    { act: '물러나기', 자리: '4층, 남쪽 변', 크기: `${DEF.terrace} m`, why: '조망·외부 공간(옥상정원·테라스)', m: 14, op: { kind: 'step', side: 'S', d: DEF.terrace, ks: [3] }, 방향추정: true },
  ] },
};

/** #158 에서 지상 연면적(용적률 셈 넓이)을 읽는다. far 가 있으면 원문 셈, 없으면 연면적 − 지하층 × 건축면적(추정). */
export function aboveArea(b) {
  if (b.far != null) return { v: (b.site * b.far) / 100, how: '대지 × 용적률', g: '원문확인' };
  if (!b.below) return { v: b.gfa, how: '연면적(지하 없음)', g: '원문확인' };
  return { v: b.gfa - b.below * b.bldg, how: '연면적 − 지하층 × 건축면적', g: '추정' };
}

/** 13채의 기록. 공통 줄(보통 매스 규칙) + 그 채에만 있는 줄. */
export function recordOf(b) {
  const x = EXTRA[b.id] || { lines: [] };
  const W = x.W || Math.sqrt(b.site / DEF.ratio), D = x.D || b.site / W;
  const bw = x.bw || W - 2 * DEF.side, bd = x.bd || b.bldg / bw, storey = x.storey || DEF.storey;
  const A = aboveArea(b);
  const cars = b.parking ?? Math.max(1, Math.round(A.v / DEF.perCar));
  const S = (id) => (id ? `${id}` : '');
  const L = [
    { act: '땅', 크기: `${r1(W)} × ${r1(D)} m (${b.site} m²)`, 자리: '도로는 남쪽', why: '주어진 것', g: x.W ? '원문확인' : '추정', src: x.W ? b.src : 'S22', note: x.W ? '앞 너비·깊이가 본문에 있다' : `땅 꼴은 출처에 없어 깊이 ÷ 너비 = ${DEF.ratio} 로 두었다` },
    { act: '놓기(몸통)', 크기: `${r1(bw)} × ${r1(bd)} m (건축면적 ${b.bldg} m²)`, 맞춘선: '동·서 이격선(0.5 m), 북쪽 일조선(1.5 m)', 자리: '땅에 맞춘 네모', why: '대지 → 건폐율(D-262)', g: x.bw ? '원문확인' : '원문확인', src: b.src },
    { act: '층 쌓기', 크기: `${storey} m × ${b.above}층`, why: '대지 → 용적률 → 층수(D-262)', g: x.storey ? '원문확인' : '추정', src: x.storey ? b.src : 'S22', note: x.storey ? '층고 4 m 는 본문' : '층 높이는 #158 에 원문 값이 1채뿐이라 3.6 m 로 두었다' },
    { act: '사선 자르기', 자리: '정북 경계 쪽 윗부분', 크기: 'd(h) = h ≤ 10 ? 1.5 : h/2', 꼴: x.cut || '계단', why: '일조 사선', g: b.id === 'B4' || b.id === 'B5' ? '원문확인' : '추정', src: b.id === 'B4' || b.id === 'B5' ? b.src : 'S20', note: b.id === 'B4' || b.id === 'B5' ? '본문에 정북 일조로 잘랐다고 적혔다' : '용도지역을 몰라 주거지역으로 가정했다' },
    { act: '들어올리기', 자리: '1층 도로 쪽', 받침: '기둥', 크기: `${cars}대`, why: '주차', g: b.parking != null ? '원문확인' : '추정', src: b.parking != null ? b.src : 'S22', note: b.parking != null ? '대수는 원문 표' : `대수는 지상 연면적 ÷ ${DEF.perCar} 반올림`, op: { kind: 'park', cars }, skip: x.lines.some((l) => l.op?.kind === 'liftAll') },
  ].filter((l) => !l.skip);
  for (const l of x.lines) {
    const mv = MOVES[l.m];
    L.push({ ...l, src: mv?.src || b.src, g: l.방향추정 ? '추정' : mv?.g || '추정', note: [mv?.text, l.방향추정 ? '어느 변인지는 출처에 없어 남쪽으로 두었다(추정)' : ''].filter(Boolean).join('. ') });
  }
  return { b, W, D, bw, bd, storey, cars, A, cut: x.cut || '계단', lines: L, frontNote: x.frontNote };
}

// ---- 기록 → 매스 ----
const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
const rArea = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
export const poly = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
/** r 에서 h 를 뺀 나머지를 직사각형 여러 개로(겹치지 않게). */
export function minus(r, h) {
  const i = rect(Math.max(r.x0, h.x0), Math.max(r.y0, h.y0), Math.min(r.x1, h.x1), Math.min(r.y1, h.y1));
  if (i.x1 <= i.x0 || i.y1 <= i.y0) return [r];
  return [rect(r.x0, r.y0, r.x1, i.y0), rect(r.x0, i.y1, r.x1, r.y1), rect(r.x0, i.y0, i.x0, i.y1), rect(i.x1, i.y0, r.x1, i.y1)].filter((q) => rArea(q) > 1e-6);
}

/** 기록을 매스로. withMoves=false 면 그 채의 줄을 빼고 보통 매스 규칙만. 반환: storeys [{ z0, z1, parts:[{ bot, top, tag }] }] 와 잰 값. */
export function build(rec, withMoves = true, sun = rec.sun ?? true) {
  const { b, W, D, bw, bd, storey, cut } = rec;
  const lim = (z) => (sun ? sunLimit(D, z) : D - DEF.north);
  const x0 = (W - bw) / 2, y1 = D - DEF.north, y0 = Math.max(0, y1 - bd);
  const body = rect(x0, y0, x0 + bw, y1);
  const ops = rec.lines.filter((l) => l.op && (withMoves || l.op.kind === 'park')).map((l) => l.op);
  if (!withMoves && rec.lines.some((l) => l.op?.kind === 'liftAll')) ops.push({ kind: 'park', cars: rec.cars });
  const n = b.above, storeys = [];
  let area = 0;
  for (let k = 0; k < n; k++) {
    const z0 = k * storey, z1 = (k + 1) * storey;
    let bot = { ...body }, top = { ...body };
    if (cut === '비탈') { bot.y1 = Math.min(bot.y1, lim(z0)); top.y1 = Math.min(top.y1, lim(z1)); }
    else { bot.y1 = top.y1 = Math.min(body.y1, lim(z1)); }
    for (const o of ops) if (o.kind === 'step' && o.ks.includes(k)) { if (o.side === 'S') { bot.y0 += o.d; top.y0 += o.d; } }
    if (bot.y1 - bot.y0 < 0.5 || top.y1 - top.y0 < 0.5) continue;
    let parts = [{ bot, top, tag: '' }];
    if (k === 0) {
      for (const o of ops) {
        if (o.kind === 'park') {
          const front = body.y0, [cw, cl] = DEF.car;
          if (front >= cl && W - 2 * DEF.side >= cw * o.cars) { rec.parkNote = `앞마당(깊이 ${r1(front)} m)에 ${o.cars}대가 들어가 1층을 들어올리지 않았다`; continue; }
          const perRow = Math.max(1, Math.floor(bw / cw)), rows = Math.ceil(o.cars / perRow);
          const v = rect(body.x0, body.y0, Math.min(body.x1, body.x0 + cw * Math.min(o.cars, perRow)), Math.min(body.y1 - 2, body.y0 + cl * rows));
          parts = parts.flatMap((p) => minus(p.bot, v).map((q) => ({ bot: q, top: { ...q, y1: Math.min(q.y1, p.top.y1) }, tag: '' })));
          parts.push({ bot: rect(v.x1 - DEF.col, v.y0, v.x1, v.y0 + DEF.col), top: rect(v.x1 - DEF.col, v.y0, v.x1, v.y0 + DEF.col), tag: 'col' });
          rec.parkNote = `1층 남서쪽 ${r1(v.x1 - v.x0)} × ${r1(v.y1 - v.y0)} m 를 들어올려 ${o.cars}대를 넣었다`;
        }
        if (o.kind === 'liftAll') {
          const [cw, cd] = DEF.core, c = rect(body.x1 - cw, body.y1 - cd, body.x1, body.y1);
          parts = [{ bot: c, top: c, tag: '' }];
          for (const [cx, cy] of [[body.x0, body.y0], [body.x1 - DEF.col, body.y0], [body.x0, body.y1 - DEF.col]]) { const q = rect(cx, cy, cx + DEF.col, cy + DEF.col); parts.push({ bot: q, top: q, tag: 'col' }); }
        }
      }
    }
    for (const p of parts) if (p.tag !== 'col') area += rArea(p.bot);
    const tagged = parts.map((p) => ({ ...p, tag: p.tag || (withMoves && ops.some((o) => (o.kind === 'step' && o.ks.includes(k)) || (o.kind === 'liftAll' && k === 0)) ? 'x' : '') }));
    storeys.push({ z0, z1, parts: tagged });
  }
  for (const o of ops) if (o.kind === 'eave') {
    const s = storeys.at(o.k), t = s.parts[0].top, e = rect(t.x0, t.y0 - o.d, t.x1, t.y0);
    storeys.push({ z0: s.z1 - DEF.slab, z1: s.z1, parts: [{ bot: e, top: e, tag: 'x' }] });
  }
  const H = Math.max(...storeys.map((s) => s.z1));
  const fp = footprint(storeys);
  return { storeys, area, H, fp, bcr: (100 * fp) / b.site, far: (100 * area) / b.site, site: { W, D } };
}

/** 건축면적: 모든 층(처마 포함)을 땅에 비춘 넓이. 0.05 m 격자로 센다. */
export function footprint(storeys, g = 0.05) {
  const rs = storeys.flatMap((s) => s.parts.flatMap((p) => [p.bot, p.top]));
  const X0 = Math.min(...rs.map((r) => r.x0)), X1 = Math.max(...rs.map((r) => r.x1)), Y0 = Math.min(...rs.map((r) => r.y0)), Y1 = Math.max(...rs.map((r) => r.y1));
  let n = 0;
  for (let x = X0 + g / 2; x < X1; x += g) for (let y = Y0 + g / 2; y < Y1; y += g) if (rs.some((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1)) n++;
  return n * g * g;
}

/** 한 채의 견주기 줄: 기록 값과 그림 값을 따로 둔다(한 점수로 묶지 않는다). */
// 사선 자르기를 넣을지는 용도지역을 몰라 정할 수 없다. 원문에 적힌 B4·B5 는 넣고, 나머지는 넣은 것과 뺀 것 가운데
// 기록 지상 연면적에 가까운 쪽을 고른다(두 값 가운데 하나를 맞춘 것. 맞춘 값이라고 표에 밝힌다).
export const SUN_SOURCE = ['B4', 'B5'];
export function compare(b) {
  const rec = recordOf(b);
  const on = build(rec, true, true), off = build(rec, true, false);
  rec.sunFit = { on: on.area, off: off.area };
  rec.sun = SUN_SOURCE.includes(b.id) || b.above * rec.storey <= 10 ? true : Math.abs(on.area - rec.A.v) <= Math.abs(off.area - rec.A.v);
  const ln = rec.lines.find((l) => l.act === '사선 자르기');
  if (!rec.sun) { ln.drawn = false; ln.gap = '넣으면 지상 연면적이 기록보다 너무 작아져 뺐다. 정북이 도로이거나 주거지역이 아닐 수 있다(용도지역·북쪽 경계 칸이 없다)'; }
  else if (!SUN_SOURCE.includes(b.id) && b.above * rec.storey > 10) ln.note += '. 넣은 쪽이 기록 연면적에 더 가까웠다(맞춘 값)';
  const base = build(rec, false), mv = build(rec, true);
  const pk = rec.lines.find((l) => l.op?.kind === 'park');
  if (pk && /^앞마당/.test(rec.parkNote || '')) { pk.drawn = false; pk.gap = rec.parkNote; }
  const fill = rec.A.v / (b.bldg * b.above);
  return { id: b.id, rec, base, mv, fill,
    rows: {
      fp: [b.bldg, mv.fp], area: [rec.A.v, base.area, mv.area], H: [b.height, mv.H], bcr: [b.bcr ?? (100 * b.bldg) / b.site, mv.bcr], far: [b.far ?? (100 * rec.A.v) / b.site, base.far, mv.far],
    } };
}

export const ALL = () => BUILDINGS.map(compare);
export { BUILDINGS, MOVES };
