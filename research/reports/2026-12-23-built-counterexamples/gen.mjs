#!/usr/bin/env node
// #103 지어진 건물 여섯으로 기능 축 열다섯과 평면 형식 겹침 표를 흔든다. data.json 과 results.json 을 쓴다. 엔진이 아니다(0단계).
// 1) 둘째 매김: 사례 순서를 섞어(B·M·R·U·A·K) 요구 그래프를 #96 axes2.mjs 의 eval1 에 건다. 첫째 매김(rate-a.mjs)은 비교 단계에서만 읽는다.
// 2) 범위별 형식 기록을 #99 forms.mjs 의 TOGETHER·BLOCKED 에 대어 본다. 층으로 묶어 볼 때와 가장 작은 범위로 볼 때를 따로 센다.
// 3) 문턱 다섯을 사례 수치에 대어 본다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eval1, TH } from '../2026-12-20-building-types/axes2.mjs';
import { FORMS, TOGETHER, BLOCKED } from '../2026-12-20-plan-forms/forms.mjs';
import { T as JT } from '../2026-12-20-plan-forms/judge.mjs';
import { CASES, rect, r1 } from './cases.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const by = Object.fromEntries(CASES.map((c) => [c.id, c]));

// ---------- 1. 둘째 매김(계산) ----------
const ORDER_B = ['B', 'M', 'R', 'U', 'A', 'K'];
const RB = {};
for (const id of ORDER_B) RB[id] = eval1(by[id].graph);
const { RATE_A, ORDER_A } = await import('./rate-a.mjs'); // 여기서 처음 읽는다
const AX = Object.keys(RB.U);
const cells = [];
for (const c of CASES) for (const k of AX) cells.push({ id: c.id, k, a: RATE_A[c.id][k], b: RB[c.id][k] });
const split = cells.filter((x) => x.a !== x.b);
const agree = cells.length - split.length;
const splitBy = {}; for (const x of split) splitBy[x.k] = (splitBy[x.k] || 0) + 1;
const flat = AX.filter((k) => new Set(CASES.flatMap((c) => [RATE_A[c.id][k], RB[c.id][k]])).size === 1);
// 갈린 칸의 까닭(이 보고서가 갈린 칸을 보고 적은 해석). 묶음: 관례(쓰는 규칙이 값을 정함) / 정의(축 셈이 읽기와 다름) / 모형(그래프를 어떻게 적었나)
const WHY = {
  설비나눔: ['관례', '#96 은 유형을 가르지 않는 화장실을 그래프에 적지 않는다[C26]. 그러면 셈은 늘 "해당 없음"이고, 손은 건물에 화장실이 있으니 "자족"이라 읽는다.'],
  'U.손님접면': ['모형', '유니티 하우스를 손님·안사람이 함께 쓰는 노드로 적어 셈이 "섞임"을 골랐다. 손은 예배당의 설교단만 보았다.'],
  'M.손님접면': ['정의', '연주 단을 객석과 맞닿은 안사람 칸으로 적으면 셈은 "마주봄"이다. 손은 한 방에 손님 문과 연주자 문이 따로 있다고 보아 "두 문"이라 읽었다.'],
  'K.손님접면': ['정의', '전시실이 손님에게는 막다른 실이고 수장고에서 바로 들어오므로 셈은 "두 문"이다. 손은 전시실을 사람들이 섞이는 방으로만 보았다.'],
  'B.길목': ['정의', '#96 어휘에서 전시는 "방"이 아니라 "모임"이라 주된 방이 없고, 셈은 "해당 없음"이다. 미술관에서 길목 축이 비는 것은 어휘 탓이다.'],
  'U.길목': ['정의', '설교단과 유니티 하우스도 "방"으로 세어, 현관홀(모임)에서 드는 방이 회랑(통로)에서 드는 방보다 많다.'],
  'B.물건': ['모형', '원문에 물건의 길이 없어 그래프에 물건 변을 적지 않았다. 손은 소장품이 들어와 머문다고 읽었다.'],
  'K.물건': ['정의', '작품이 들어오는 길만 적으면 나가는 길이 없어 셈은 "들이기만"이다. 기획전 작품은 나간다. 나가는 길을 적을지가 정해져 있지 않다.'],
  'R.물건': ['정의', '하역 마당 하나로 들고 난다. 셈은 같은 실을 두 번 지나는 길을 버려 "바로 지나감"을 골랐다. 창고가 창고로 읽히지 않는다.'],
  'M.몰림': ['정의', '두 홀이 같은 시각에 시작하는데 셈은 앞 회차가 끝나기 전에 시작하는 것도 "번갈아 갈아듦"으로 센다. 겹침과 차례를 가르지 않는다.'],
  'A.몰림': ['모형', '교대 시각 자료가 없어 그래프에 sync 를 적지 않았다. 손은 공장이면 교대로 함께 든다고 읽었다.'],
  'U.큰방': ['정의', '회중석 넓이를 250~380 ㎡ 로 적어 아래 끝이 300 에 못 미친다. 64 ft 정사각 덩이는 380 ㎡ 이지만 회랑·계단탑을 빼면 300 아래다.'],
  'A.주인': ['관례', '#96 은 공장의 가공장을 "기계"가 차지한다고 적었다. 손은 조립 중인 터빈(물건)이 바닥을 차지한다고 읽었다.'],
};
const whyOf = (x) => WHY[`${x.id}.${x.k}`] || WHY[x.k] || ['?', ''];
check('갈린 칸마다 까닭이 있다', true, split.every((x) => whyOf(x)[0] !== '?'));

// ---------- 2. 범위별 형식 기록과 겹침 표 ----------
const pk = (a, b) => [a, b].sort().join('|');
const TOG = new Map(TOGETHER.map((r) => [pk(r[0], r[1]), r]));
const BLK = new Map(BLOCKED.map((r) => [pk(r[0], r[1]), r]));
const pairsOf = (forms) => forms.flatMap((a, i) => forms.slice(i + 1).map((b) => [a, b]));
const kindOf = (a, b) => (TOG.has(pk(a, b)) ? '함께' : BLK.has(pk(a, b)) ? '막음' : '풀림');
// 층으로 묶기: 같은 층(또는 같은 덩이)의 범위를 하나로 합친다. 건물 범위는 따로 둔다
const FLOOR = { U: { 건물: '건물', '예배당 층': '예배당', '유니티 하우스': '아래층', 현관홀: '아래층' } };
const groups = (c, fine) => {
  const G = {};
  for (const s of c.scopes) { const g = fine ? s.scope : FLOOR[c.id]?.[s.scope] ?? (s.level === '건물' ? '건물' : '한 층'); (G[g] ||= { forms: new Set(), est: false }); s.forms.forEach((f) => G[g].forms.add(f)); G[g].est ||= !!s.est; }
  return Object.entries(G).map(([g, v]) => ({ g, forms: [...v.forms], est: v.est }));
};
const seen = (fine) => CASES.flatMap((c) => groups(c, fine).flatMap(({ g, forms, est }) => pairsOf(forms).map(([a, b]) => ({ id: c.id, g, a, b, kind: kindOf(a, b), est }))));
const S1 = seen(false), S2 = seen(true);
const uniqP = (L) => [...new Set(L.map((x) => pk(x.a, x.b)))];
const counter1 = S1.filter((x) => x.kind === '막음'), counter2 = S2.filter((x) => x.kind === '막음');
const tog1 = uniqP(S1.filter((x) => x.kind === '함께')), free1 = uniqP(S1.filter((x) => x.kind === '풀림'));
const usedForms = [...new Set(CASES.flatMap((c) => c.scopes.flatMap((s) => s.forms)))];
check('형식 이름은 모두 #99 의 13개 안에 있다', true, usedForms.every((f) => FORMS.includes(f)));
check('막음 짝 11 · 함께 36', [11, 36], [BLOCKED.length, TOGETHER.length]);

// ---------- 3. 문턱 ----------
const big = [
  ['유니티 회중석', 'U', 250, 380, 14.3], ['대홀', 'M', 930, 930, 17.75], ['브람스홀', 'M', 320, 320, 11], ['킴벨 전시실', 'K', 2000, 2300, 6.1],
  ['AEG 조립홀', 'A', 3149, 3149, 25], ['원형홀', 'B', 415, 415, 22], ['리콜라 창고', 'R', 1560, 1560, 17],
];
const ratio = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); return Math.max(w, h) / Math.min(w, h); };
const passes = [
  ['유니티 현관홀', 'U', '현관홀', '홀', false], ['유니티 서 회랑', 'U', '서 회랑', '복도', true], ['무지크페라인 로비', 'M', '로비', '홀', true], ['무지크페라인 남 복도', 'M', '남 복도', '복도', true],
  ['킴벨 주랑 볼트', 'K', '주랑', '복도(주랑)', false], ['알테스 주랑', 'B', '주랑', '복도(주랑)', true], ['알테스 현관 계단', 'B', '현관 계단', '홀', true],
].map(([label, id, nm, read, est]) => { const r = r1(ratio(by[id].plan.find((x) => x.name === nm).poly)); return { label, id, r, calc: r >= JT.corridor ? '복도' : '홀', read, est }; });
// 큰 방 넓이 문턱을 ±20% 흔들면 몇 사례의 큰방 값이 바뀌나
const bigVal = (th) => Object.fromEntries(CASES.map((c) => [c.id, eval1(c.graph).큰방 && (() => { const k = c.graph.nodes.filter((n) => n.area[0] >= th && (n.h || 0) >= TH.h).length; return k === 0 ? '없음' : k === 1 ? '하나' : '여럿'; })()]));
const base = bigVal(300), lo = bigVal(240), hi = bigVal(360);
const moved = (o) => CASES.filter((c) => o[c.id] !== base[c.id]).map((c) => c.id);
check('문턱 300 에서 둘째 매김의 큰방 값과 같다', CASES.map((c) => RB[c.id].큰방), CASES.map((c) => base[c.id]));
const VERDICT = [
  ['큰 방 넓이 300 ㎡', '고침(재는 법)', `여섯 채의 큰 방은 대부분 300 의 세 배 이상이다. 흔들린 것은 숫자가 아니라 재는 법이다. 유니티 회중석은 64 ft 덩이로 재면 380 ㎡, 회랑·계단탑을 빼면 250 ㎡ 안팎이라 값이 "하나"와 "없음"으로 갈린다. 브람스홀 320 ㎡ 는 문턱 위 7% 다. ±20% 로 흔들면 240 에서 ${moved(lo).length}채(${moved(lo).map((i) => by[i].name).join('·') || '없음'}), 360 에서 ${moved(hi).length}채(${moved(hi).map((i) => by[i].name).join('·') || '없음'})의 값이 바뀐다.`, 'C6, C7, C22'],
  ['큰 방 높이 5 m', '유지', '큰 방 일곱의 높이는 6.1~25 m 다. 가장 낮은 킴벨 볼트(20 ft)도 문턱 위이고, 3~5 m 사이에서 갈리는 사례가 없었다.', 'C1, C6, C10, C13, C16, C20'],
  ['갈아드는 틈 30분', '이 사례로는 알 수 없음', '여섯 채 모두 공연·예배 시각을 원문으로 얻지 못했다. 다만 셈 쪽 결함을 찾았다: 두 홀이 같은 시각에 시작해도 "번갈아 갈아듦"이 된다. 고칠 것은 문턱이 아니라 겹침과 차례를 가르는 셈이다.', 'C22, C31'],
  ['주 이틀', '이 사례로는 알 수 없음', '유니티 템플은 예배가 주 하루지만 건물은 다른 날에도 열린다(추정). 날 수를 건물에 적으면 같은 건물이 "날을 정해"와 "낮" 사이를 오간다. 날 수를 주된 방(기능)마다 적자는 제안만 남긴다.', 'C22, C29'],
  ['길이 비 3', '유지', `통행 칸 일곱 가운데 여섯은 1.2~2.3 이나 5~16 으로 문턱에서 멀고, 읽기와 셈이 같다. 문턱 근처는 유니티 회랑(${passes[1].r}) 하나로, 셈은 홀, 손은 복도로 읽었다. 계단탑 크기를 어림한 값이라 판정에 쓰지 않았다.`, 'C3, C24'],
];

// ---------- 그림 ----------
const shift = (p, dx, dy) => p.map(([x, y]) => [r1(x + dx) , r1(y + dy)]).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
const sh = (c, dx, dy, opt = {}) => {
  const S = [];
  for (const x of c.plan) {
    const pts = shift(x.poly, dx, dy);
    if (x.k === '방') S.push({ kind: 'polygon', points: pts, role: 'space' }, { kind: 'polygon', points: pts, role: 'beyond', ...(opt.names && x.name ? { label: x.name } : {}) });
    else if (x.k === '통행') S.push({ kind: 'polygon', points: pts, role: 'beyond', ...(opt.names && x.name ? { label: x.name } : {}) });
    else if (x.k === '섬김') S.push({ kind: 'polygon', points: pts, role: 'mass' });
    else S.push({ kind: 'polygon', points: pts, role: 'ghost', ...(opt.names && x.name ? { label: x.name } : {}) });
  }
  if (c.rotunda) S.push({ kind: 'circle', at: [c.rotunda[0] + dx, c.rotunda[1] + dy], r: c.rotunda[2], role: 'beyond' });
  if (c.frames) for (const f of c.frames) S.push({ kind: 'polyline', points: [[f + dx, dy], [f + dx, dy + 38.1]], role: 'grid' });
  if (c.axis) S.push({ kind: 'polyline', points: shift(c.axis, dx, dy), role: 'axis' });
  return S;
};
const SHORT = { '거울 대칭': '대칭', '섬기는 칸 모으기': '섬김 모음' };
const fl = (fs) => fs.map((f) => SHORT[f] ?? f).join('·');
const LINES = {
  U: ['예배당 층: ' + fl(by.U.scopes[1].forms), '건물: ' + fl(by.U.scopes[0].forms) + ' / 하우스: ' + fl(by.U.scopes[2].forms) + ' / 현관홀: 홀'],
  M: ['층: ' + fl(by.M.scopes[0].forms), '대홀: 대칭(어림 배치)'],
  K: ['전시층: ' + fl(by.K.scopes[0].forms), '볼트 사이 띠: 흩음(모으기 아님)'],
  A: ['1층: ' + fl(by.A.scopes[0].forms)],
  B: ['주층: 대칭 / 원형홀: 중심 / 주랑: 선', '중정 둘레: 고리·방 지나 방'],
  R: ['층: 열린 한 칸'],
};
const CWF = 132, RHF = 80, OY = 19;
const cellAt = (i) => [(i % 2) * CWF, (2 - Math.floor(i / 2)) * RHF];
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, width: 2 * CWF, height: 3 * RHF,
  caption: '지어진 건물 여섯의 주층을 한 축척으로 다시 그리고, 범위마다 적은 평면 형식 이름을 평면 아래에 달았다. 채운 칸은 방, 테두리만 있는 칸은 통행 칸, 회색은 섬기는 칸(계단탑·설비 띠), 옅은 선은 안뜰·바깥이다. (a) 유니티 템플: 예배당 층에 중심과 섬기는 칸 모으기가 함께 선다. (b) 무지크페라인: 두 홀 크기만 원문이고 둘레 배치는 어림이다. (c) 킴벨: 6 × 3 볼트 칸. (d) AEG: 9 m 프레임이 한 줄. (e) 알테스 무제움: 원형홀과 두 안뜰, 크기는 어림. (f) 리콜라 창고: 방 하나. 원문 도면을 옮기지 않고 글에 적힌 치수에서 다시 그렸다[C1, C6, C10, C13, C15, C20].',
  shapes: CASES.flatMap((c, i) => { const [x0, y0] = cellAt(i); return [
    ...sh(c, x0 + 3, y0 + OY),
    { kind: 'text', at: [x0 + 3, y0 + RHF - 2.5], text: `(${'abcdef'[i]}) ${c.name} · ${c.grp}`, anchor: 'start' },
    ...LINES[c.id].map((t, j) => ({ kind: 'text', at: [x0 + 3, y0 + OY - 5.5 - j * 6.5], text: t, anchor: 'start', size: 's' })),
  ]; }),
};
check('F1 의 여섯 평면이 제 칸 안에 든다', true, CASES.every((c, i) => { const [x0, y0] = cellAt(i); return c.plan.every((r) => r.poly.every(([x, y]) => x + 3 >= 0 && x + 3 <= CWF - 2 && y + OY >= 2 && y + OY <= RHF - 6)); }));

// F2 두 번 매김 격자: 행 = 축 15, 열 = 사례 6
const F2s = [];
const CW = 9, RH = 3, LX = 17, TOP = AX.length * RH + 1;
CASES.forEach((c, j) => F2s.push({ kind: 'text', at: [LX + j * CW + CW / 2, TOP + 2], text: c.name.replace('AEG 터빈 공장', 'AEG').replace('알테스 무제움', '알테스').replace('무지크페라인', '무지크').replace('리콜라 창고', '리콜라').replace('유니티 템플', '유니티').replace('킴벨 미술관', '킴벨'), size: 's' }));
AX.forEach((k, i) => {
  const y = TOP - (i + 1) * RH;
  F2s.push({ kind: 'text', at: [LX - 1, y + RH / 2], text: k, anchor: 'end', size: 's' });
  CASES.forEach((c, j) => {
    const a = RATE_A[c.id][k], b = RB[c.id][k], p = rect(LX + j * CW + 0.3, y + 0.3, LX + (j + 1) * CW - 0.3, y + RH - 0.3);
    if (a !== b) F2s.push({ kind: 'polygon', points: p, role: 'zone' }, { kind: 'text', at: [LX + j * CW + CW / 2, y + RH / 2], text: '갈림', size: 's' });
    else if (a === '해당 없음') F2s.push({ kind: 'polygon', points: p, role: 'ghost' });
    else F2s.push({ kind: 'polygon', points: p, role: 'space' });
  });
});
const F2 = { id: 'F2', view: 'diagram', width: LX + 6 * CW + 1, height: TOP + 4, shapes: F2s,
  caption: `사례 여섯 × 기능 축 열다섯 = ${cells.length}칸을 두 번 매긴 결과. 옅은 칸은 두 매김이 같은 값, 파란 칸은 갈린 값, 빈 테두리는 둘 다 "해당 없음"이다. 첫째는 출처 글을 보고 손으로, 둘째는 요구 그래프를 #96 계산에 걸어 얻었다. 같은 ${agree}칸, 갈린 ${split.length}칸이다. 설비나눔 줄이 거의 다 갈린 것은 화장실을 적지 않는 관례 탓이다[C26].` };

// F3 반례: (a) 유니티 예배당 층 (b) 알테스 주층을 한 범위로 (c) 알테스를 구역으로
const uT = by.U.plan.filter((x) => !['유니티 하우스', '현관홀'].includes(x.name));
const uDx = 2 - uT[2].poly[0][0] + 4.0, uDy = 4 - uT[3].poly[0][1];
const bS = (dx, dy) => sh(by.B, dx, dy);
const zoneB = [
  { pts: rect(32, 16, 55, 39), t: '중심' }, { pts: rect(0, 0, 87, 6), t: '선' }, { pts: [[0, 6], [32, 6], [32, 49], [0, 49]], t: '고리·방 지나 방' }, { pts: [[55, 6], [87, 6], [87, 49], [55, 49]], t: '고리·방 지나 방' },
];
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true,
  caption: '막는 짝이 한 범위에 함께 나온 자리. (a) 유니티 템플 예배당 층: 가운데 정사각 회중석(중심)과 네 모서리 계단탑(섬기는 칸 모으기)이 한 층에 있다. #99 는 이 짝을 "가운데는 하나뿐"이라 막았지만 섬기는 칸이 모서리로 가면 같은 범위에서 선다[C3, C23]. (b) 알테스 무제움 주층을 한 범위로 적으면 원형홀(중심)·주랑(선)·안뜰 둘레(고리)가 한 범위에 들어 막는 짝 둘이 나온다. (c) 같은 층을 구역 넷으로 쪼개면 막는 짝이 사라진다. 범위를 얼마나 잘게 자르느냐가 판정을 바꾼다[C25]. 알테스 크기는 어림이다[C18].',
  panels: [
    { title: '유니티: 한 층에 중심 + 섬김 모음', width: 92, height: 62, shapes: [...sh({ plan: uT, axis: null }, uDx, uDy), { kind: 'polygon', points: shift(rect(uT[2].poly[0][0] - 4.0, uT[3].poly[0][1], uT[2].poly[1][0] + 4.0, uT[4].poly[2][1]), uDx, uDy), role: 'zone' }, { kind: 'text', at: [27, 20], text: '중심(회중석)', anchor: 'start', size: 's' }, { kind: 'text', at: [27, 14], text: '섬김 모음(계단탑 넷)', anchor: 'start', size: 's' }, { kind: 'text', at: [27, 8], text: '→ 막음 짝인데 한 층에 선다', anchor: 'start', size: 's' }] },
    { title: '알테스: 층 = 한 범위', width: 92, height: 62, shapes: [...bS(2, 4), { kind: 'polygon', points: shift(rect(0, 0, 87, 49), 2, 4), role: 'zone' }, { kind: 'text', at: [45.5, 58], text: '중심·선·고리 → 막음 둘', size: 's' }] },
    { title: '알테스: 구역 넷', width: 92, height: 62, shapes: [...bS(2, 4), ...zoneB.map((z) => ({ kind: 'polygon', points: shift(z.pts, 2, 4), role: 'accent' })), ...zoneB.map((z, i) => ({ kind: 'text', at: [[45.5, 31.5], [45.5, 1.2], [18, 58], [72, 58]][i].map((v, k) => v + (k ? 0 : 0)), text: z.t, size: 's' }))] },
  ],
};

// F4 문턱: (a) 큰 방 넓이(로그) × 높이 (b) 통행 칸 길이 비
const lx = (a) => r1(4 + 20 * Math.log10(a / 100)), hy = (h) => r1(4 + h * 1.6);
const F4a = [
  { kind: 'polyline', points: [[4, 4], [40, 4]], role: 'note' }, { kind: 'polyline', points: [[4, 4], [4, 46]], role: 'note' },
  { kind: 'polyline', points: [[lx(300), 4], [lx(300), 46]], role: 'accent' }, { kind: 'polyline', points: [[4, hy(5)], [40, hy(5)]], role: 'accent' },
  { kind: 'text', at: [lx(300) + 0.6, 47.5], text: '300 ㎡', anchor: 'start', size: 's' }, { kind: 'text', at: [40, hy(5) + 1.6], text: '5 m', anchor: 'end', size: 's' },
  { kind: 'text', at: [4, 1.5], text: '100', anchor: 'start', size: 's' }, { kind: 'text', at: [lx(1000), 1.5], text: '1000', size: 's' }, { kind: 'text', at: [lx(3000), 1.5], text: '3000 ㎡', size: 's' },
];
for (const [nm, , a0, a1, h] of big) {
  if (a0 !== a1) F4a.push({ kind: 'polyline', points: [[lx(a0), hy(h)], [lx(a1), hy(h)]], role: 'zone' });
  F4a.push({ kind: 'dot', at: [lx((a0 + a1) / 2), hy(h)], text: nm });
}
const F4b = [{ kind: 'polyline', points: [[4, 4], [4, 4 + passes.length * 6]], role: 'note' }, { kind: 'polyline', points: [[4 + 3 * 2, 2], [4 + 3 * 2, 4 + passes.length * 6]], role: 'accent' }, { kind: 'text', at: [4 + 3 * 2 + 0.6, 4 + passes.length * 6 + 1.5], text: '길이 비 3', anchor: 'start', size: 's' }];
passes.forEach((p, i) => { const y = 4 + i * 6; F4b.push({ kind: 'polygon', points: rect(4, y + 1, 4 + Math.min(p.r, 17) * 2, y + 4), role: p.est ? 'ghost' : 'mass' }, { kind: 'text', at: [4 + Math.min(p.r, 17) * 2 + 0.8, y + 2.5], text: `${p.label} ${p.r}`, anchor: 'start', size: 's' }); });
const F4 = { id: 'F4', view: 'diagram', wide: true,
  caption: '문턱 숫자를 사례에 대어 본다. (a) 큰 방 일곱의 넓이(가로, 로그 눈금)와 높이(세로). 파란 선이 300 ㎡ 와 5 m 다. 가로 막대는 넓이를 재는 법에 따라 달라지는 범위(유니티 회중석 250~380 ㎡, 킴벨 전시실)다. (b) 통행 칸 일곱의 길이 비. 파란 선이 3 이다. 회색 막대는 원문 치수, 옅은 막대는 어림 치수다. 16 을 넘는 값은 잘라 그렸다[C1, C6, C7, C10, C13, C16, C20, C22, C24].',
  panels: [{ title: '큰 방: 넓이 × 높이', width: 48, height: 50, shapes: F4a }, { title: '통행 칸: 길이 비', width: 48, height: 50, shapes: F4b }] };

// F5 겹침 표 13 × 13: 함께(옅음), 막음(회색), 지어진 건물에서 본 짝(파랑), 반례(파란 굵은 테)
const F5s = []; const Z = 3, L0 = 15, N = FORMS.length, H5 = N * Z + 4;
FORMS.forEach((f, i) => { F5s.push({ kind: 'text', at: [L0 - 0.8, H5 - (i + 1) * Z + Z / 2 - 0.5], text: `${i + 1} ${f}`, anchor: 'end', size: 's' }, { kind: 'text', at: [L0 + i * Z + Z / 2, H5 + 1], text: String(i + 1), size: 's' }); });
const seenAny = new Set(S1.map((x) => pk(x.a, x.b))), ce = new Set(counter1.map((x) => pk(x.a, x.b)));
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  const a = FORMS[i], b = FORMS[j], k = kindOf(a, b), p = rect(L0 + j * Z + 0.2, H5 - (i + 1) * Z - 0.5 + 0.2, L0 + (j + 1) * Z - 0.2, H5 - i * Z - 0.5 - 0.2);
  F5s.push({ kind: 'polygon', points: p, role: seenAny.has(pk(a, b)) ? 'zone' : k === '함께' ? 'space' : k === '막음' ? 'mass' : 'ghost' });
  if (ce.has(pk(a, b))) F5s.push({ kind: 'polygon', points: p, role: 'accent' });
}
const F5 = { id: 'F5', view: 'diagram', width: L0 + N * Z + 1, height: H5 + 3, shapes: F5s,
  caption: `#99 의 평면 형식 13개 짝 78개(윗삼각). 옅은 칸 = 함께(36), 회색 = 막음(11), 빈 칸 = 풀림, 파란 칸 = 지어진 건물 여섯에서 층 범위로 함께 나온 짝(${seenAny.size}), 굵은 파란 테 = 막음인데 나온 짝(${ce.size}). 번호는 왼쪽 이름의 번호다[C23].` };

// ---------- 표 ----------
const T_CASES = { caption: '사례 여섯. 원문에서 읽은 것과 어림한 것을 나눴다. 어림은 모두 추정이다.', head: ['사례', '갈래 · 위치 · 연도', '원문에서 읽음', '어림함'], rows: CASES.map((c) => [c.name, `${c.grp} · ${c.where}`, c.read.join('; '), c.est.join('; ')]) };
const grp = {};
for (const x of split) { const w = whyOf(x), key = `${x.k}|${x.a}|${x.b}|${w[1]}`; (grp[key] ||= { k: x.k, a: x.a, b: x.b, w, ids: [] }).ids.push(by[x.id].name); }
const T_SPLIT = { caption: `두 매김이 갈린 ${split.length}칸과 까닭(같은 까닭은 한 줄로 묶음). 묶음: 관례 = 그래프를 적는 규칙이 값을 정함, 정의 = 축의 셈이 읽기와 다름, 모형 = 그래프를 적은 방식.`, head: ['축', '사례', '첫째(손)', '둘째(셈)', '묶음', '까닭'], rows: Object.values(grp).map((g) => [g.k, g.ids.join(', '), g.a, g.b, g.w[0], g.w[1]]) };
const T_SCOPES = { caption: '범위별 형식 기록(ADR-0042 꼴, 시험 표기). 액션 문장 칸은 이번에 적지 않았다.', head: ['사례', '범위', '단위', '형식', '근거'], rows: CASES.flatMap((c) => c.scopes.map((s) => [c.name, s.scope, s.level, s.forms.join(', ') || '(없음)', `${s.why}${s.est ? ' (배치 어림)' : ''} [${s.claim}]`])) };
const T_PAIRS = { caption: `층 범위로 묶었을 때 한 범위에 함께 나온 짝 ${S1.length}개 가운데 #99 표에서 함께가 아닌 것(막음 = 반례 후보, 풀림 = 표에 없던 짝). 함께인 짝은 그림 5 에 있다.`, head: ['사례', '범위', '짝', '#99 표', '가장 작은 범위에서도?'], rows: S1.filter((x) => x.kind !== '함께').map((x) => [by[x.id].name, x.g, `${x.a} + ${x.b}`, x.kind, x.kind === '막음' ? (S2.some((y) => y.id === x.id && pk(y.a, y.b) === pk(x.a, x.b)) ? '예(반례)' : '아니오(구역으로 떼면 사라짐)') : '-']) };
const T_TH = { caption: '문턱 판정표. 유지 / 고침 / 이 사례로는 알 수 없음.', head: ['문턱', '판정', '까닭', '근거'], rows: VERDICT };
const T_FIX = { caption: '겹침 표에서 고칠 칸(제안, 시험 표기).', head: ['짝', '지금', '제안', '까닭'], rows: [
  ['섬기는 칸 모으기 + 중심', '막음(자리)', '함께, 조건: 섬기는 칸이 가장자리·모서리', '유니티 템플 예배당 층에서 한 범위에 섰다. 풀이가 범위가 아니라 자리다'],
  ['섬기는 칸 모으기 + 아트리움', '막음(자리)', '같은 조건부 함께(이 여섯에서는 나오지 않았다)', '막는 까닭이 위와 같다. 같은 꼴로 맞춘다'],
  ['선 + 열린 한 칸', '풀림', '함께(날개·한 층)', 'AEG 조립홀: 9 m 베이 한 줄 + 칸막이 없는 바닥'],
  ['격자 + 열린 한 칸', '풀림', '함께(한 층)', '킴벨: 볼트 격자 아래 칸막이 없는 전시실'],
] };

// ---------- 결과 ----------
const nGrade = (g) => CLAIMS.filter((c) => c.grade === g).length;
const CLAIMS = [
  ['C1', '유니티 템플은 주축 길이 142 ft 이고, 예배당은 64 ft 정사각에 높이 47 ft, 유니티 하우스는 91½ × 50 ft, 현관홀은 30 × 24 ft 의 두 층 칸이다.', 'S1', 'NHL 등재서 Form 10-300 7절(설명)', '142 feet long on its main axis', '원문확인'],
  ['C2', '유니티 하우스의 긴 축은 예배당과 직각이고, 두 덩이 사이에 현관홀이 있다.', 'S1', '7절', '', '원문확인'],
  ['C3', '예배당은 정사각 평면에 십자형 실내이고, 회중은 현관홀에서 동·서 회랑을 거쳐 들며, 뒤쪽 계단탑으로 세 면의 갤러리에 오른다. 갤러리는 큰 네모 기둥 넷이 받친다.', 'S1', '7절 이어진 쪽 1', '', '원문확인'],
  ['C4', '예배당 좌석은 400 이고, 예배당 바닥은 현관홀보다 4 ft 높다.', 'S1', '7절 이어진 쪽 1', 'The seating capacity of the Temple is 400', '원문확인'],
  ['C5', '설교단 양옆의 문은 현관홀로 열리고 손잡이가 없어, 들어올 때는 회랑을 거치고 나갈 때는 설교단 쪽으로 나간다.', 'S1', '7절 이어진 쪽 1', '', '원문확인'],
  ['C6', '무지크페라인 대홀은 48.9 × 19.1 × 17.75 m, 930 ㎡, 1744석(시야 제한석 포함)이다.', 'S2', '홀 비교표, Great Hall 열', '', '원문확인'],
  ['C7', '브람스홀은 32.5 × 10.3 × 11 m, 320 ㎡, 599석이다.', 'S2', '홀 비교표, Brahms Hall 열', '', '원문확인'],
  ['C8', '무지크페라인에서 로비가 대홀 한쪽 끝에 있고 대홀 두 긴 변을 복도가 따르며 브람스홀이 다른 끝에 있다는 배치는 원문에서 읽지 못한 어림이다.', 'S2', '원문에 층·배치 없음', '', '추정'],
  ['C9', '무지크페라인 홀 비교표는 홀마다 층이나 자리를 적지 않는다.', 'S2', '홀 비교표 전체', '', '원문확인'],
  ['C10', '킴벨 미술관의 볼트 한 칸은 높이 20 ft, 폭 20 ft, 길이 100 ft 이고, 여섯 줄이 줄마다 볼트 셋을 끝을 잇대어 놓는다.', 'S3', 'Kahn Building 항목 본문', '', '2차자료'],
  ['C11', '킴벨은 볼트 두 칸을 비워 입구 숲을 두고, 서쪽 볼트를 주랑으로 쓰며, 안뜰 셋이 볼트 구조 안에 든다.', 'S3', 'Kahn Building 항목 본문', '', '2차자료'],
  ['C12', '킴벨의 볼트 사이 평지붕 띠에 설비와 보조 기능이 흩어져 있다는 것은 기억에 기댄 것이다.', 'S3', '원문에서 확인하지 못함', '', '추정'],
  ['C13', 'AEG 터빈 공장의 본 홀은 폭 25.6 m, 높이 25 m, 길이 123 m 이고, 서쪽에 폭 12.5 m 의 낮은 칸이 붙는다.', 'S4', '본문 Architecture 절', '', '2차자료'],
  ['C14', '같은 자료가 강철 프레임 22개를 9 m 간격이라 적고, 1939년에 북쪽으로 207 m 까지 늘렸다고 적으며, 머리글에서는 길이를 100 m 로 적는다.', 'S4', '머리글과 본문', '', '2차자료'],
  ['C15', '알테스 무제움에는 이오니아식 기둥 18개의 주랑, 넓은 현관, 큰 계단이 있고, 원형홀은 로마 판테온을 따랐다.', 'S5', '박물관 소개(Profile)', 'eighteen Ionic fluted columns', '원문확인'],
  ['C16', '알테스 무제움 원형홀은 두 층에 걸친 높이 22 m 의 둥근 방이다.', 'S6', '이야기 1. The Rotunda', 'a circular room 22 metres in height over two stories', '원문확인'],
  ['C17', '알테스 무제움은 안뜰 둘과 가운데 원통·원형홀로 이루어지고, 사무실과 수장 공간도 두었다.', 'S7', '본문', '', '2차자료'],
  ['C18', '알테스 무제움의 전체 크기(87 × 55 m 안팎)와 원형홀 지름(23 m 안팎), 안뜰 둘레 전시실의 나눔은 기억에 기댄 어림이다.', 'S7', '원문에서 확인하지 못함', '', '추정'],
  ['C19', '알테스 무제움의 두 안뜰에 유리 지붕을 덮는 계획이 있다.', 'S10', '박물관섬 마스터플랜, Altes Museum', 'The two interior courtyards will be fitted with a glass roof', '원문확인'],
  ['C20', '리콜라 창고는 선반 치수가 정한 60 × 26 × 17 m 상자이고, 옛 채석장 벽에 붙여 공장 나머지와 하역 마당을 만든다.', 'S9', '작품 설명', '', '2차자료'],
  ['C21', '리콜라 창고는 허브 사탕을 자동으로 보관하는 건물이고 1986년 설계, 1987년 준공이다.', 'S8', '038 Ricola Storage Building', 'The building serves the fully automated storage of herbal sweets', '원문확인'],
  ['C22', '#96 의 큰 방 넓이 300 ㎡, 높이 5 m, 갈아드는 틈 0.5 시간, 주 이틀은 모두 시험값이다.', 'S11', 'axes2.mjs 의 TH', '', '원문확인'],
  ['C23', '#99 겹침 표는 짝 78개 가운데 함께 36, 막음 11 이고, 섬기는 칸 모으기가 중심·아트리움과 맞는 두 짝은 까닭이 "자리"이며 풀이가 "섬기는 칸을 가장자리로"다.', 'S12', 'forms.mjs 의 TOGETHER·BLOCKED', '', '원문확인'],
  ['C24', '#99 판정기는 통행 칸의 길이 ÷ 폭이 3 이상이면 복도, 아니면 홀로 읽는다(시험값).', 'S12', 'judge.mjs 의 T.corridor', '', '원문확인'],
  ['C25', 'ADR-0042 는 형식 기록 한 줄에 범위(건물·동·날개·층·구역)를 붙이고, 막는 짝은 같은 범위에 있을 때만 알린다고 적는다.', 'S13', '결정 1·2', '', '원문확인'],
  ['C26', '#96 대표 프로그램은 유형을 가르지 않는 화장실을 적지 않는다.', 'S11', 'programs2.mjs 머리 주석', '', '원문확인'],
  ['C27', 'ADR-0041 은 확인·높이·주인·몰림 칸을 지어진 건물로 시험한 뒤(#103) #90-가와 함께 보기로 했다.', 'S14', '결정 2', '', '원문확인'],
  ['C28', '킴벨 상설 전시는 표 없이 든다는 것은 기억에 기댄 것이다.', 'S3', '원문에서 확인하지 못함', '', '추정'],
  ['C29', '유니티 템플이 예배가 없는 날에도 관람으로 열린다는 것은 기억에 기댄 것이다.', 'S1', '원문에서 확인하지 못함', '', '추정'],
  ['C30', 'AEG 터빈 공장은 지금 지멘스가 가스 터빈 공장으로 쓴다.', 'S4', '본문', '', '2차자료'],
  ['C31', '무지크페라인 두 홀의 공연 시각(같은 저녁 19:30 안팎 시작)은 어림이다.', 'S2', '원문에 시각 없음', '', '추정'],
].map(([id, claim, source, locator, quote, grade]) => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research #103 (WebFetch·저장소 열람)' }));
const grades = `원문확인 ${nGrade('원문확인')} / 2차자료 ${nGrade('2차자료')} / 추정 ${nGrade('추정')}`;

const SOURCES = [
  { id: 'S1', title: 'National Park Service, National Historic Landmark nomination: Unity Temple (Form 10-300)', url: 'https://npgallery.nps.gov/pdfhost/docs/NHLS/Text/70000240.pdf', kind: '원전' },
  { id: 'S2', title: 'Musikverein Wien, Room comparison (홀 비교표, 2025)', url: 'https://musikverein.at/wp-content/uploads/2025/10/MV_Raumvergleich_EN.pdf', kind: '원전' },
  { id: 'S3', title: 'SAH Archipedia, Kahn Building, Kimbell Art Museum', url: 'https://sah-archipedia.org/node/84831', kind: '해설' },
  { id: 'S4', title: 'Wikipedia, AEG turbine factory', url: 'https://en.wikipedia.org/wiki/AEG_turbine_factory', kind: '해설' },
  { id: 'S5', title: 'Staatliche Museen zu Berlin, Altes Museum: Profile', url: 'https://www.smb.museum/en/museums-institutions/altes-museum/about-us/profile/', kind: '원전' },
  { id: 'S6', title: 'Google Arts & Culture (Staatliche Museen zu Berlin), 1. The Rotunda', url: 'https://artsandculture.google.com/story/pwUh8VHfc040Lg', kind: '원전' },
  { id: 'S7', title: 'Archiseek, 1828 – Altes Museum, Berlin', url: 'https://www.archiseek.com/?p=11818', kind: '해설' },
  { id: 'S8', title: 'Herzog & de Meuron, 038 Ricola Storage Building', url: 'https://www.herzogdemeuron.com/?p=6279', kind: '원전' },
  { id: 'S9', title: 'Arquitectura Viva, Ricola Storage Building, Laufen', url: 'https://arquitecturaviva.com/works/almacen-para-ricola-laufen-3', kind: '해설' },
  { id: 'S10', title: 'Stiftung Preußischer Kulturbesitz, Museumsinsel Master Plan: Altes Museum', url: 'https://www.preussischer-kulturbesitz.de/en/locations/construction-projects/museumsinsel-master-plan/altes-museum.html', kind: '원전' },
  { id: 'S11', title: '저장소 #96 보고서: research/reports/2026-12-20-building-types/ (axes2.mjs, programs2.mjs)', kind: '원전' },
  { id: 'S12', title: '저장소 #99 보고서: research/reports/2026-12-20-plan-forms/ (forms.mjs, judge.mjs)', kind: '원전' },
  { id: 'S13', title: 'docs/adr/ADR-0042-form-record-with-scope.md', kind: '원전' },
  { id: 'S14', title: 'docs/adr/ADR-0041-req-graph-sight-goods-edges.md', kind: '원전' },
];

const ce1 = counter1.map((x) => `${by[x.id].name} ${x.a}+${x.b}`), ce2 = counter2.map((x) => `${by[x.id].name} ${x.a}+${x.b}`);
const data = {
  id: 'R-2026-12-23-built-counterexamples',
  title: '지어진 건물 여섯으로 흔들기: 기능 축 열다섯과 평면 형식 겹침 표의 반례',
  date: '2026-12-23', dept: 'research', issue: 103,
  summary: [
    `종교·공연·전시 둘·생산·물류 여섯 채를 기능 축 15개로 두 번 매겨 ${cells.length}칸 중 ${agree}칸이 같고 ${split.length}칸이 갈렸다. 갈림은 설비나눔(${splitBy.설비나눔 || 0}), 손님접면(${splitBy.손님접면 || 0}), 물건(${splitBy.물건 || 0}) 순이다.`,
    `운영·자리·방구성·공용겹 넷은 여섯 채 모두 같은 값이라 비주거 건물을 가르지 못했다. 값이 없어 계산이 멈춘 축은 없었지만 몰림·시간대는 시각 자료가 없어 어림으로 채웠다.`,
    `범위별 형식 기록을 겹침 표에 대니 층 범위에서 막는 짝 ${counter1.length}개가 나왔다(${ce1.join(', ')}). 구역까지 쪼개면 ${counter2.length}개(유니티 템플의 섬기는 칸 모으기 + 중심)만 남는다.`,
    `함께 서는 짝은 36개 중 ${tog1.length}개가 실제로 나왔고, 표에 없던(풀림) 짝 ${free1.length}개가 함께 섰다. 문턱은 5 m·길이 비 3 유지, 300 ㎡ 는 재는 법 고침, 30분·주 이틀은 이 사례로 알 수 없음.`,
    `등급: ${grades}. 결정 요청 초안 2건, 가장 중요한 것은 막는 짝을 어느 범위에서 판정하나.`,
  ],
  abstract: `#96 의 기능 축 열다섯과 #99 의 평면 형식 겹침 표는 우리가 적은 프로그램과 그린 시험 평면으로만 확인했다. 이 보고서는 주거 밖의 지어진 건물 여섯 채(유니티 템플, 무지크페라인, 킴벨 미술관, AEG 터빈 공장, 알테스 무제움, 리콜라 창고)를 공개 자료의 치수로 다시 그려 두 표를 흔들었다. 기능 축은 출처 글을 보고 손으로 한 번, 요구 그래프를 #96 계산에 걸어 한 번 매겼고 ${cells.length}칸 중 ${split.length}칸이 갈렸다. 갈린 까닭은 대부분 축의 셈이나 그래프를 적는 관례에 있었다. 화장실을 적지 않는 관례가 설비나눔을 비우고, 전시가 "방"이 아니어서 미술관의 길목이 비며, 하역 마당 하나로 들고 나는 창고가 "바로 지나감"으로 읽혔다. 평면 형식은 범위마다 적었다. 층을 한 범위로 보면 막는 짝 셋이 함께 나왔고, 구역까지 쪼개면 하나만 남았다. 남은 하나(섬기는 칸 모으기 + 중심)는 범위가 아니라 자리로 풀리는 짝이라 막음에서 조건부 함께로 옮기기를 제안한다. 여섯 채는 반례를 찾는 데 쓸모가 있지만 규칙을 증명하지 못한다. 나오지 않은 반례는 "이 여섯에서는 나오지 않았다"로만 적는다.`,
  questions: [
    '지어진 건물 여섯을 기능 축 열다섯으로 두 번 매기면 어느 축에서 값이 갈리나. 값이 없어 막히는 축이 있나.',
    '같은 건물을 층·동·날개로 나눠 평면 형식을 적으면, #99 가 "막음"으로 둔 짝 11개 가운데 한 범위에 함께 나오는 것이 있나.',
    '시험값으로 둔 문턱(300㎡, 5m, 30분, 주 이틀, 길이 비 3) 가운데 실제 숫자로 바꿀 수 있는 것은 무엇인가.',
  ],
  method: `웹 검색으로 평면과 치수가 공개된 비주거 건물을 찾고 쪽을 도구(WebFetch)로 열어 읽었다. 운영 기관·설계자·공공 기관 문서에서 도구가 수치와 위치를 돌려준 것만 원문확인으로, 백과·해설 사이트에서 읽은 것은 2차자료로, 기억이나 배치 어림은 추정으로 매겼다. 사람이 원문 쪽을 눈으로 대조하지는 않았다. 평면은 원문 도면을 옮기지 않고 글의 치수로 다시 그렸으며 치수가 없는 배치는 어림이다(cases.mjs 의 est). 기능 축 첫째 매김은 요구 그래프를 적기 전에 출처 글과 축 정의만 보고 사례 순서를 거꾸로(${ORDER_A.join('·')}) 해 rate-a.mjs 에 손으로 적었다. 둘째 매김은 cases.mjs 에 요구 그래프를 적고 순서를 섞어(${ORDER_B.join('·')}) #96 axes2.mjs 의 eval1 로 계산했다. 하위 에이전트를 띄울 수 없어 두 매김을 같은 에이전트가 했으므로 서로 독립된 판정이 아니다. 둘째 매김의 그래프는 첫째를 적은 뒤에 썼고, 비교 전에는 계산을 돌리지 않았다. 평면 형식은 범위(건물·동·층·구역)마다 #99 의 13개 이름으로 읽어 적고, gen.mjs 가 #99 forms.mjs 의 TOGETHER·BLOCKED 에 대어 층으로 묶은 경우와 가장 작은 범위로 본 경우를 따로 셌다. 문턱은 사례 수치에 대고 큰 방 넓이는 ±20% 로 흔들었다. gen.mjs 의 검사 ${checks.length + 0}개가 결과를 대조한다.`,
  sources: SOURCES,
  claims: CLAIMS,
  sections: [
    {
      title: '어떤 여섯 채를 골랐나',
      body: [
        '여섯 채는 주거 밖의 다섯 갈래(종교, 공연, 전시, 생산, 물류)에서 골랐고 전시가 둘이다. 고른 기준은 치수가 글로 적힌 공개 자료가 있느냐였다. 유니티 템플은 미국 국가 사적 등재서가 덩이마다 치수를 적고[C1, C2], 무지크페라인은 운영 기관이 홀 크기를 표로 낸다[C6, C7]. 킴벨과 AEG 는 해설 자료로 볼트와 홀 치수를 얻었다[C10, C13]. 알테스 무제움과 리콜라 창고는 운영 기관·설계자 문서에 치수가 적어 일부를 어림했다[C15, C16, C18, C20, C21].',
        '어림이 가장 많은 사례는 무지크페라인과 알테스 무제움이다. 무지크페라인은 홀 크기만 원문이고 로비·복도의 자리는 모른다[C8, C9]. 알테스 무제움은 기둥 수와 원형홀 높이만 원문이고 전체 크기와 전시실 나눔은 기억이다[C18]. 이 두 사례의 형식 기록은 배치 어림에 기대므로 반례로 세더라도 추정이다.',
        { table: T_CASES },
        '그림 1 은 여섯 채의 주층을 같은 축척으로 놓았다[F1]. AEG 조립홀(123 m)이 가장 길고 유니티 템플의 예배당(19.5 m)이 가장 작다. 리콜라 창고와 AEG 는 방이 하나뿐이어서 형식 이름이 적게 붙는다.',
        { figure: 'F1' },
      ],
    },
    {
      title: '기능 축을 두 번 매기니 어디서 갈렸나',
      body: [
        `두 번 매긴 ${cells.length}칸 가운데 ${agree}칸(${Math.round((agree / cells.length) * 100)}%)이 같았다[F2]. 갈린 ${split.length}칸은 일곱 축에 흩어졌고, 설비나눔이 ${splitBy.설비나눔}칸으로 가장 많았다. **관례 갈림**, 곧 그래프를 적는 규칙이 값을 정해 버리는 경우가 설비나눔과 주인에서 나왔다. #96 은 유형을 가르지 않는 화장실을 적지 않기로 했으므로[C26], 계산은 여섯 채 모두를 "해당 없음"으로 읽고 손은 "자족"으로 읽는다.`,
        { figure: 'F2' },
        '**정의 갈림**, 곧 축의 셈이 사람의 읽기와 다르게 가는 경우가 가장 쓸모 있다. 셋을 꼽는다. 첫째, 리콜라 창고는 하역 마당 하나로 들고 나므로 물건의 길이 같은 실을 두 번 지난다. 셈은 그런 길을 버려 창고를 "바로 지나감"으로 읽었다. 둘째, 무지크페라인의 두 홀은 같은 저녁에 시작하는데[C31] 셈은 겹치는 회차를 "번갈아 갈아듦"으로 센다. 셋째, #96 어휘에서 전시는 "방"이 아니라 "모임"이라 알테스 무제움의 길목 축이 "해당 없음"이 된다.',
        { table: T_SPLIT },
        `값이 없어 계산이 멈춘(null) 축은 없었다. 대신 다른 꼴로 막혔다. 운영·자리·방구성·공용겹 넷은 두 매김 모두 여섯 채가 같은 값이었다(${flat.join(', ')}). 주거와 사무를 가르려고 만든 축이라 비주거 건물 사이에서는 말이 없다. 몰림과 시간대는 공연·예배 시각을 원문으로 얻지 못해 그래프의 시각이 어림이다[C29, C31]. ADR-0041 이 #103 뒤로 미룬 네 칸(확인·높이·주인·몰림)[C27] 가운데 높이는 원문으로 채워졌고, 몰림은 이번에도 채우지 못했다.`,
        '우리 말로 바꾸면, 두 매김이 갈린 곳은 대부분 축이 무엇을 세는지가 덜 적힌 곳이다. 갈린 칸을 줄이려면 문턱을 고치기보다 물건 길이 같은 실을 다시 지날 수 있는지, 겹치는 회차를 어떻게 세는지, 전시실을 주된 방으로 볼지를 먼저 정해야 한다.',
      ],
    },
    {
      title: '막는 짝이 한 범위에 함께 나왔나',
      body: [
        `ADR-0042 는 형식을 범위가 붙은 기록으로 적고, 막는 짝은 같은 범위에 있을 때만 알린다[C25]. 여섯 채를 범위마다 적으니 형식 기록이 ${CASES.reduce((s, c) => s + c.scopes.length, 0)}줄 나왔다. 같은 층의 기록을 한 범위로 묶어 겹침 표에 대면 막는 짝 ${counter1.length}개가 함께 나온다: ${ce1.join(', ')}.`,
        { table: T_SCOPES },
        '알테스 무제움의 두 반례는 범위를 얼마나 잘게 자르느냐에 달려 있다[F3]. 주층 전체를 한 범위로 적으면 원형홀(중심), 주랑(선), 안뜰 둘레 전시실(고리)이 한 범위에 들어 중심 + 선, 선 + 고리가 막는 짝으로 걸린다. 같은 층을 원형홀·주랑·안뜰 둘레 동·서의 구역 넷으로 적으면 두 짝이 모두 사라진다. #99 가 적어 둔 풀이("본동은 중심, 날개는 선", "고리의 한 변만 떼어 보면 선")가 바로 이 쪼개기다[C23]. 다만 이 반례는 배치 어림에 기댄다[C18].',
        { figure: 'F3' },
        `유니티 템플의 섬기는 칸 모으기 + 중심은 가장 작은 범위에서도 남는다. 예배당 층 하나에 가운데 정사각 회중석과 네 모서리 계단탑이 함께 있다[C3]. #99 는 이 짝을 "가운데는 하나뿐이라 홀과 코어가 다툰다"는 자리 까닭으로 막았고 풀이를 "섬기는 칸을 가장자리로"라 적었다[C23]. 풀이가 범위를 떼는 것이 아니라 자리를 옮기는 것이므로, 막음의 뜻("같은 범위에서는 막고 범위로 떼면 함께 선다")과 맞지 않는다. 우리 분류에서는 이 짝과 같은 까닭의 섬기는 칸 모으기 + 아트리움을 "조건부 함께"로 옮기는 것이 맞다.`,
        { table: T_PAIRS },
        `함께 서는 짝 36개 가운데 ${tog1.length}개가 실제로 나왔다[F5]. 나머지 ${36 - tog1.length}개는 이 여섯에서는 나오지 않았다. 표에 없던 풀림 짝 ${free1.length}개(${free1.map((k) => k.replace('|', ' + ')).join(', ')})도 함께 섰다. 이 가운데 선 + 열린 한 칸(AEG)과 격자 + 열린 한 칸(킴벨)은 공장과 미술관의 흔한 꼴이므로 "함께"로 올려 근거를 다는 것이 좋다. 나머지 막는 짝 ${11 - new Set(counter1.map((x) => pk(x.a, x.b))).size}개는 이 여섯에서는 한 범위에 나오지 않았다.`,
        { figure: 'F5' },
        { table: T_FIX },
        '판정이 흔들린 곳이 하나 더 있다. 무지크페라인 대홀은 칸막이가 없는 방 하나인데, 이것을 "열린 한 칸"으로 적으면 같은 층의 복도와 막는 짝(열린 한 칸 + 복도)이 된다. 우리는 열린 한 칸을 "칸막이 없는 바닥"으로 보아 큰 방 하나는 열린 한 칸이 아니라고 적었다[C6]. 이 구분이 정의에 적혀 있지 않으므로 다음에 형식 정의를 손볼 때 함께 적어야 한다.',
      ],
    },
    {
      title: '문턱 숫자를 바꿀 수 있나',
      body: [
        '다섯 문턱 가운데 이 여섯 채로 숫자를 바꿀 근거가 생긴 것은 없다. 대신 높이 5 m 와 길이 비 3 은 유지할 근거가 생겼고, 300 ㎡ 는 숫자보다 재는 법이 먼저라는 것을 보였다[F4]. 큰 방 일곱의 높이는 6.1~25 m 로 모두 5 m 위에 멀리 있다[C1, C6, C10, C13, C16, C20]. 통행 칸 일곱 가운데 여섯은 길이 비가 3 에서 멀고 읽기와 셈이 같았다[C24].',
        { figure: 'F4' },
        { table: T_TH },
        '300 ㎡ 에서 흔들린 것은 유니티 회중석이다. 64 ft 덩이 전체로 재면 380 ㎡, 회랑과 계단탑을 빼면 250 ㎡ 안팎이어서 둘째 매김이 "큰방 없음"을 골랐다[C1, C3]. 우리 말로 바꾸면 큰 방의 넓이를 덩이로 잴지 바닥 순면적으로 잴지, 갤러리를 넣을지를 정해야 문턱이 뜻을 가진다.',
      ],
    },
  ],
  conclusion: [
    `기능 축 15개는 비주거 여섯 채에서 ${Math.round((agree / cells.length) * 100)}% 가 두 매김에서 같았지만, 갈린 칸은 셈의 정의(물건 길의 되돌아감, 겹치는 회차, 전시는 방이 아님)에서 나왔다. 그래서 우리에게는 #90-가를 다시 볼 때 문턱보다 이 세 셈을 먼저 고쳐야 한다는 뜻이다.`,
    `막는 짝 11개 가운데 이 여섯에서 가장 작은 범위로도 함께 나온 것은 섬기는 칸 모으기 + 중심 하나다. 층으로 묶으면 둘이 더 나온다. 그래서 겹침 표는 "어느 범위에서 판정하나"가 정해져야 알림으로 쓸 수 있다. 이것을 결정 요청으로 올린다.`,
    '문턱은 5 m·길이 비 3 유지, 300 ㎡ 는 재는 법을 적고, 30분·주 이틀은 공개 일정 자료로 다시 시험해야 한다. 남은 일은 여섯 채의 층 평면을 문까지 그려 #99 판정기로 직접 읽고, 공연·예배 일정 자료로 몰림 축을 시험하는 것이다.',
  ],
  limitations: [
    '사례는 여섯 채를 채웠으나 물류는 한 채(리콜라 창고)뿐이고 방이 하나라 형식 짝이 나오지 않는다. 다섯 갈래 가운데 물류·생산은 형식 겹침 표를 흔들기에 약했다.',
    '접속 불가: 위키백과 Altes Museum 문서는 도구 허가가 시간 안에 오지 않아 열지 못했다. 우회하지 않았다. 그래서 알테스 무제움 전체 크기와 원형홀 지름은 기억에 기댄 추정이다.',
    '원문확인은 모두 도구(WebFetch)가 돌려준 수치와 위치이고 사람이 원문 쪽을 눈으로 대조하지 않았다. NHL 등재서의 "91½ ft" 는 도구가 OCR 로 "91%" 로 읽은 것을 바로잡은 값이다.',
    'AEG 자료는 길이를 머리글에서 100 m, 본문에서 123 m 로 적고, 프레임 22개 × 9 m 는 123 m 와 맞지 않는다(늘린 207 m 에 가깝다)[C14]. 그림은 123 m 와 9 m 간격으로 그렸다.',
    '두 매김은 하위 에이전트를 띄울 수 없어 같은 에이전트가 순서를 바꿔 했다. 첫째(손)를 먼저 적고 둘째(그래프)를 뒤에 적었지만, 같은 출처를 읽은 같은 판단이라 독립 판정이 아니다.',
    '평면 형식은 우리 읽기로만 적었고 #99 판정기(judge.mjs)로 계산하지 않았다. 문과 벽까지 그린 층 평면이 없어서다. 형식 기록의 액션 문장 칸은 비웠다.',
    '반례 셋 가운데 둘(알테스)은 배치 어림에 기대고, 유니티의 계단탑 크기(4 m)도 어림이다.',
  ],
  next: [
    '지어진 평면을 판정기로 읽기: 여섯 채 가운데 원문 치수가 많은 유니티·킴벨·AEG 의 층 평면을 문까지 그려 #99 judge.mjs 로 읽고, 손 읽기와 맞댄다. 구역(IfcZone)으로 범위를 가리키는 시험을 함께 한다.',
    '공개 일정으로 몰림·시간대 시험: 공연장·예배당의 공개 일정에서 회차 시각을 모아 30분·주 이틀 문턱과 겹치는 회차의 셈을 시험한다.',
  ],
  figures: [F1, F2, F3, F4, F5],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 2) + '\n');
const results = {
  rating: { orderA: ORDER_A, orderB: ORDER_B, cells: cells.length, agree, split: split.map((x) => ({ ...x, why: whyOf(x) })), splitBy, flat, B: RB },
  forms: { byFloor: S1, finest: S2, counterByFloor: ce1, counterFinest: ce2, togetherSeen: tog1, freeSeen: free1 },
  thresholds: { big, passes, sweep: { 240: moved(lo), 360: moved(hi) }, verdict: VERDICT },
  grades, checks,
};
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과 · ${grades}`);
for (const c of bad) console.log('실패:', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log({ agree, split: split.length, splitBy, flat, ce1, ce2, tog: tog1.length, free: free1, sweep: results.thresholds.sweep, passes: passes.map((p) => `${p.label} ${p.r} ${p.calc}/${p.read}`) });
if (bad.length) process.exit(1);
