#!/usr/bin/env node
// #136 조합 판정 시험 v0: 계산(combo.mjs) + 손 판정(judge.mjs) → results.json, data.json.
// 사용법: node research/reports/2026-12-26-combination-test/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-26-combination-test
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOTS, FORMS, FORM, ALL, judged, train, test, blanks, matrix, basisLeak, basisUnknown, slotUse, D206, compute, fnv, pairKey, VALS } from './combo.mjs';
import { REJUDGE, CAUSE, CHECK20 } from './judge.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, want, got, pass: ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };
const nm = (id) => id.split(':')[1];
const pn = (r) => `${r.pair.map(nm).join(' × ')}`;
const cnt = (arr, f) => arr.reduce((o, x) => { const k = f(x); o[k] = (o[k] || 0) + 1; return o; }, {});

// ---------- 계산 ----------
const MT = matrix(train), MS = matrix(test), MS206 = matrix(test, 'hand206'), MT206 = matrix(train, 'hand206'), MA = matrix(judged), MA206 = matrix(judged, 'hand206');
const baseline = test.filter((r) => r.hand === '함께').length; // 모두 "함께"라고 답하는 기준선
const handCount = cnt(judged, (r) => r.hand);
const sideCount = (s) => cnt(judged.filter((r) => r.side === s), (r) => r.hand);
const miss = judged.filter((r) => r.comp !== r.hand);
const miss206 = judged.filter((r) => r.comp !== r.hand206 && r.comp === r.hand);
const formsWithSlot = FORMS.filter((f) => Object.keys(f.d).length + Object.keys(f.n).length > 0);
const usedSlots = slotUse.filter((s) => s.d.length + s.n.length > 0);
const blocked55 = judged.filter((r) => r.hand === '막음');
const re = blocked55.map((r) => ({ ...r, re: REJUDGE[r.key] }));
const reCount = cnt(re, (r) => r.re?.[0]);
const reByBranch = Object.fromEntries(['평면', '단면', '입면', '매스'].map((b) => [b, cnt(re.filter((r) => r.branch === b), (r) => r.re[0])]));
const withSplit = blocked55.filter((r) => r.split).length;
const reVsComp = cnt(re, (r) => `${r.re[0]}/${r.comp}`);
const sig = blanks.filter((r) => r.ckind !== '상관없다');
const sigCount = cnt(sig, (r) => r.comp);
const quiet = blanks.length - sig.length;
const sigCross = sig.filter((r) => r.cross).length;
const pick = [...sig].sort((a, b) => fnv(a.key) - fnv(b.key)).slice(0, 20).map((r) => ({ ...r, hc: CHECK20[r.key] }));
const pickCount = cnt(pick, (r) => r.hc?.[0]);
const pickBy = (v) => cnt(pick.filter((r) => r.comp === v), (r) => r.hc[0]);
const missCause = cnt(miss, (r) => CAUSE[r.key]?.[0]);
const miss206Cause = cnt(miss206, (r) => CAUSE[r.key]?.[0]);

check('형식 61 모두에 칸 행이 있다', 61, FORMS.length);
check('판정된 짝 = 함께 183 · 조건부 2 · 막음 55', { 함께: 183, 조건부: 2, 막음: 55 }, { 함께: handCount.함께, 조건부: handCount.조건부, 막음: handCount.막음 });
check('칸 짝 + 시험 짝 = 240', 240, train.length + test.length);
check('칸을 적을 때 근거로 쓴 짝 가운데 시험 짝이 없다', [], basisLeak);
check('근거로 쓴 짝이 모두 판정된 짝이다', [], basisUnknown);
check('D-206 의 자리 막음 여덟', 8, D206.size);
check('막음 55 모두 재판정이 있다', 55, re.filter((r) => r.re).length);
check('재판정 표의 짝이 모두 막음 55 안에 있다', Object.keys(REJUDGE).length, re.filter((r) => r.re).length);
check('어긋난 짝마다 까닭이 있다', [], [...miss, ...miss206].filter((r) => !CAUSE[r.key]).map((r) => r.key));
check('까닭 표의 짝이 모두 실제로 어긋났다', Object.keys(CAUSE).length, new Set([...miss, ...miss206].map((r) => r.key)).size);
check('손으로 본 스무 짝이 해시 차례 첫 스물과 같다', Object.keys(CHECK20).sort(), pick.map((r) => r.key).sort());
check('빈 짝 = 1590', 1590, blanks.length);
check('막음 55 모두 #124 에 풀이(범위 떼기·자리)가 적혀 있다', 55, withSplit);

writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  note: '#136 조합 판정 시험 v0. 생성: gen.mjs(combo.mjs, judge.mjs). hand = #124 손 판정, hand206 = D-206 의 자리 막음 여덟을 조건부로 옮긴 것, comp = 칸 계산.',
  slots: slotUse.map((s) => ({ id: s.id, name: s.name, scope: s.scope, values: s.values, decides: s.d, needs: s.n })),
  forms: FORMS,
  matrix: { train: MT, test: MS, all: MA, train206: MT206, test206: MS206, all206: MA206, baselineAllTogether: baseline },
  mismatches: [...miss, ...miss206].map((r) => ({ pair: r.pair, side: r.side, hand: r.hand, hand206: r.hand206, comp: r.comp, clash: r.clash, cause: CAUSE[r.key] })),
  rejudge: re.map((r) => ({ pair: r.pair, branch: r.branch, hand: r.hand, comp: r.comp, value: r.re[0], why: r.re[1], how: r.re[2], d206: D206.has(r.key), claims124: r.claims })),
  blanks: { total: blanks.length, signal: sig.length, quiet, byVerdict: sigCount, cross: sigCross, list: sig.map((r) => ({ pair: r.pair, comp: r.comp, kind: r.ckind, slots: (r.clash.length ? r.clash : r.mesh).map((c) => `${c.slot}:${c.rel}`) })) },
  check20: pick.map((r) => ({ pair: r.pair, comp: r.comp, result: r.hc[0], why: r.hc[1], example: r.hc[2] || '' })),
  checks,
}, null, 1) + '\n');

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, size = 's', anchor, role) => ({ kind: 'text', at, text, size, ...(anchor ? { anchor } : {}), ...(role ? { role } : {}) });
const arrow = (points, text, role = 'note', textAt) => ({ kind: 'arrow', points, role, ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });

// F1: 칸 그림. 세 짝을 형식 상자 → 칸 상자 ← 형식 상자로 그린다. 값 글은 짧게 손으로 줄였다(칸 값은 표 1).
function slotPanel(title, x, y, slots, labels) {
  const sh = [], c = compute(x, y);
  sh.push(poly(rect(7, 14, 23, 17.6), 'mass'), txt([15, 15.5], nm(x), 'l'));
  sh.push(poly(rect(7, 0.4, 23, 4), 'mass'), txt([15, 1.9], nm(y), 'l'));
  const w = 28 / slots.length;
  slots.forEach((s, i) => {
    const x0 = 1 + i * w, x1 = x0 + w - 1, cx = (x0 + x1) / 2;
    const bad = c.clash.find((k) => k.slot === s), good = c.mesh.find((k) => k.slot === s);
    sh.push(poly(rect(x0, 6.8, x1, 11), bad ? (bad.fix ? 'zone' : 'accent') : good ? 'zone' : 'ghost'));
    sh.push(txt([cx, 9.7], SLOTS.find((q) => q.id === s).name, 's'));
    sh.push(txt([cx, 7.9], bad ? (bad.fix ? '어긋남(옮기면 풂)' : '어긋남') : good ? '맞물림' : '-', 's'));
    sh.push(arrow([[cx, 14], [cx, 11.1]], '', 'note'));
    sh.push(arrow([[cx, 4], [cx, 6.7]], '', 'note'));
    sh.push(txt([cx + 0.6, 12.8], labels[i][0], 's', 'start'));
    sh.push(txt([cx + 0.6, 5.6], labels[i][1], 's', 'start'));
  });
  return { title: `${title} → ${c.verdict}`, width: 30, height: 18, shapes: sh };
}
const F1 = {
  id: 'F1', view: 'diagram', wide: true,
  caption: `그림 1. 필요한 것과 정하는 것에서 짝의 판정을 계산하는 법. 위아래 상자가 형식, 가운데가 두 형식이 같이 건드리는 칸, 화살표 옆 글이 그 형식이 칸에 거는 값이다. (a) 입면 거대 기둥 × 띠창: 기둥 자리 칸은 "기둥을 면 앞으로" 옮겨 풀리지만 가로 차례 칸(띠에는 베이가 없다)이 옮길 수 없게 부딪쳐 막음이 된다. (b) 드러난 뼈대 × 띠창: 뼈대가 면 앞에 설 수 있어 기둥 자리 칸이 맞물리고 함께다. (c) 매스 기단과 탑 × 들어올리기: 1층과 땅 칸이 부딪치지만 "탑을 한 층 띄운다"는 풀이가 있는 칸이라 조건부다. 칸의 값은 combo.mjs 의 표다 [C5, C7, C8].`,
  panels: [
    slotPanel('거대 기둥 × 띠창', '입면:거대 기둥', '입면:띠창', ['e_col', 'e_h'], [['정함 면 위', '필요 면 위 아님'], ['필요 베이 차례', '정함 없음']]),
    slotPanel('드러난 뼈대 × 띠창', '입면:드러난 뼈대', '입면:띠창', ['e_col'], [['정함 면 위·면 앞', '필요 면 위 아님']]),
    slotPanel('기단과 탑 × 들어올리기', '매스:기단과 탑', '매스:들어올리기', ['s_ground'], [['필요 앉음·파 내림', '정함 빔']]),
  ],
};

// F2: 교차표 세 칸
function matPanel(title, M, key) {
  const sh = [], s = 5, x0 = 6, y0 = 1;
  VALS.forEach((h, i) => VALS.forEach((c, j) => {
    const v = M.m[h][c], x = x0 + j * s, y = y0 + (2 - i) * s;
    const role = v === 0 ? 'ghost' : i === j ? 'zone' : 'accent';
    sh.push(poly(rect(x + 0.15, y + 0.15, x + s - 0.15, y + s - 0.15), role));
    sh.push(txt([x + s / 2, y + s / 2 - 0.5], String(v), 'l'));
  }));
  VALS.forEach((h, i) => sh.push(txt([x0 - 0.4, y0 + (2 - i) * s + s / 2 - 0.4], h, 's', 'end')));
  VALS.forEach((c, j) => sh.push(txt([x0 + j * s + s / 2, y0 + 3 * s + 0.6], c, 's')));
  sh.push(txt([x0 + 1.5 * s, y0 + 3 * s + 2.4], `계산 →  (손 ${key} ↓)`, 's'));
  sh.push(txt([x0 + 1.5 * s, 0], `맞힘 ${M.agree}/${M.n}`, 's'));
  return { title, width: 22, height: 21, shapes: sh };
}
const F2 = {
  id: 'F2', view: 'diagram', wide: true,
  caption: `그림 2. 손 판정(행)과 계산 판정(열)의 교차표. 대각선(파란 칸)이 맞힌 것, 진한 칸이 어긋난 것이다. 대각선 오른쪽 위는 계산이 더 엄한 것(되는 것을 막음), 왼쪽 아래는 더 느슨한 것(안 되는 것을 됨)이다. (a) 칸을 적을 때 읽은 짝 ${MT.n}. (b) 칸을 다 적은 뒤 견준 시험 짝 ${MS.n}, 손 판정 v0(#124). (c) 같은 시험 짝, 자리 막음 여덟을 조건부로 옮긴 D-206 손 판정. 모두 "함께"라고 답하는 기준선은 시험 짝에서 ${baseline}/${MS.n} 이다 [C9~C12].`,
  panels: [matPanel(`칸 짝 ${MT.n}`, MT, 'v0'), matPanel(`시험 짝 ${MS.n}`, MS, 'v0'), matPanel(`시험 짝, D-206`, MS206, 'D-206')],
};

// F3: 짝 셋을 그린다(입면, 입면, 단면)
const face = (w, h) => poly(rect(0, 0, w, h), 'beyond');
const F3a = { title: '기둥이 띠를 끊는다', width: 16, height: 12, shapes: [
  face(16, 11),
  ...[0, 1, 2].map((k) => poly(rect(0.4, 2.6 + k * 2.8, 15.6, 3.8 + k * 2.8), 'opening')),
  ...[1, 5, 9, 13].map((x) => poly(rect(x, 0, x + 1.2, 11), 'accent')),
  txt([8, 11.5], '면 위 기둥 + 띠창', 's'),
] };
const F3b = { title: '기둥을 면 앞으로 뗀다', width: 16, height: 12, shapes: [
  face(16, 11),
  ...[0, 1, 2].map((k) => poly(rect(0.4, 2.6 + k * 2.8, 15.6, 3.8 + k * 2.8), 'opening')),
  ...[1, 5, 9, 13].map((x) => poly(rect(x, 0, x + 1.2, 11), 'zone')),
  txt([8, 11.5], '기둥 뒤로 띠가 이어진다', 's'),
] };
const ramp = [];
for (let k = 0; k < 4; k++) ramp.push(poly([[1, 1 + k * 2.6], [13, 2.3 + k * 2.6], [13, 2.6 + k * 2.6], [1, 1.3 + k * 2.6]], 'cut'));
const F3c = { title: '연속 경사 주차: 쌓기 × 이어진 경사', width: 16, height: 12, shapes: [
  poly([[0, 0], [16, 0], [16, 0.4], [0, 0.4]], 'cut'),
  ...ramp,
  poly(rect(0.6, 0.4, 1, 10.5), 'cut'), poly(rect(13, 0.4, 13.4, 10.5), 'cut'),
  arrow([[2.5, 1.9], [11.5, 3.1]], '', 'accent'),
  txt([8, 11.5], '같은 윤곽, 끊기지 않는 바닥', 's'),
] };
const F3 = {
  id: 'F3', view: 'elevation', wide: true,
  caption: `그림 3. 손 판정과 계산, 재판이 갈린 짝을 그린 것. (a) 입면 거대 기둥 × 띠창: 면 위에 선 기둥이 층마다 띠를 끊는다. 손 판정 v0 과 계산은 막음이다. (b) 같은 짝에서 기둥을 면 앞으로 떼면 띠가 기둥 뒤로 이어진다. D-206 과 재판은 조건부, 계산은 기둥의 깊이를 칸에 적지 못해 막음으로 남는다. (c) 단면 쌓기 × 이어진 경사: 기운 바닥판을 같은 윤곽으로 감아 올린 연속 경사 주차 건물의 단면(개념도). 손 판정은 막음이었지만 재판에서 가능으로 옮겼다(지어진 예는 기억에 기댄 추정). 치수는 개념도의 것이다 [C13, C16, C18].`,
  panels: [F3a, F3b, F3c],
};

// F4: 막음 55 재판 막대
const RV = ['불가', '조건부', '가능', '미정'];
const RROLE = { 불가: 'cut', 조건부: 'zone', 가능: 'accent', 미정: 'ghost' };
const f4 = [];
const BR = ['평면', '단면', '입면', '매스'];
BR.forEach((b, i) => {
  const y = 16 - i * 4; let x = 8;
  f4.push(txt([7.4, y + 0.9], `${b} ${blocked55.filter((r) => r.branch === b).length}`, 's', 'end'));
  for (const v of RV) {
    const n = reByBranch[b][v] || 0; if (!n) continue;
    f4.push(poly(rect(x, y, x + n * 1.4, y + 2.6), RROLE[v]));
    f4.push(txt([x + n * 0.7, y + 0.9], String(n), 's'));
    x += n * 1.4;
  }
});
let lx = 8;
for (const v of RV) { f4.push(poly(rect(lx, 0.4, lx + 1.6, 1.8), RROLE[v])); f4.push(txt([lx + 2, 0.7], `${v} ${reCount[v] || 0}`, 's', 'start')); lx += 9; }
const F4 = {
  id: 'F4', view: 'diagram', wide: true, width: 46, height: 20.5, shapes: f4,
  caption: `그림 4. 손 판정이 막음을 준 55짝을 새 네 값으로 다시 판정한 결과. 막대 길이가 짝 수다. 읽는 범위는 막음을 준 범위 그대로(같은 면, 같은 층 범위, 같은 동 묶음)다. 불가 ${reCount.불가}짝은 같은 대상에서 한 칸에 서로 다른 값을 요구하는 것, 조건부 ${reCount.조건부}짝은 같은 대상 안에서 자리·크기·켜를 바꾸면 서는 것, 가능 ${reCount.가능}짝은 지어진 예가 있는 것, 미정 ${reCount.미정}짝은 증명도 예도 없는 것이다. 범위를 떼면 55짝 모두 선다(#124 의 풀이 칸) [C14~C18].`,
};

// F5: 빈 짝과 스무 짝 확인
const f5 = [];
const bw = 40 / blanks.length;
f5.push(txt([0.5, 15.4], `빈 짝 ${blanks.length}`, 's', 'start'));
f5.push(poly(rect(0.5, 12, 0.5 + quiet * bw, 14.4), 'ghost'));
f5.push(txt([0.5 + quiet * bw / 2, 12.8], `상관없다 ${quiet}`, 's'));
let sx = 0.5 + quiet * bw;
f5.push(poly(rect(sx, 12, 40.5, 14.4), 'accent'));
f5.push(arrow([[sx + 1, 11.8], [30, 9.6]], '', 'note'));
f5.push(txt([0.5, 8.8], `계산이 값을 준 짝 ${sig.length}`, 's', 'start'));
const sw = 40 / sig.length; sx = 0.5;
for (const v of ['막음', '조건부', '함께']) { const n = sigCount[v] || 0; f5.push(poly(rect(sx, 5.6, sx + n * sw, 8)), ); f5.at(-1).role = v === '막음' ? 'cut' : 'zone'; f5.push(txt([sx + n * sw / 2, n >= 6 ? 6.4 : 4.9], `${v} ${n}`, 's')); sx += n * sw; }
f5.push(txt([0.5, 3.4], '해시 차례로 뽑은 20짝을 손으로 읽음', 's', 'start'));
sx = 0.5; const cw = 2;
for (const v of ['맞음', '틀림', '미정']) { const n = pickCount[v] || 0; f5.push(poly(rect(sx, 0.4, sx + n * cw, 2.6), v === '맞음' ? 'zone' : v === '틀림' ? 'accent' : 'ghost')); f5.push(txt([sx + n * cw / 2, 1.1], `${v} ${n}`, 's')); sx += n * cw; }
const F5 = {
  id: 'F5', view: 'diagram', wide: true, width: 41, height: 16.5, shapes: f5,
  caption: `그림 5. 손 판정이 없는 빈 짝 ${blanks.length}개에 계산을 돌린 결과. 위: 두 형식이 같이 건드리는 칸이 없어 "상관없다"(알리지 않음)로 끝난 짝이 ${quiet}개, 칸에서 값이 나온 짝이 ${sig.length}개(갈래 사이 ${sigCross})다. 가운데: 값의 갈래(막음 ${sigCount.막음 || 0}, 조건부 ${sigCount.조건부 || 0}, 맞물린 함께 ${sigCount.함께 || 0}). 아래: 그 가운데 해시 차례 첫 스무 짝을 손으로 읽은 결과. 틀린 ${pickCount.틀림 || 0}짝은 모두 계산이 막음을 냈는데 지어진 예나 정의로 보아 서는 것이었다 [C19~C22].`,
};

// F6: 틀린 방향 막대
const dirRows = [
  ['칸 짝 v0', MT], ['시험 짝 v0', MS], ['시험 짝 D-206', MS206],
];
const f6 = [];
const bar6 = (label, strict, loose, y) => {
  f6.push(txt([9.4, y + 0.15], label, 's', 'end'));
  f6.push(poly(rect(10, y, 10 + Math.max(strict, 0.06) * 2.4, y + 1.4), 'accent'));
  f6.push(txt([10.6 + strict * 2.4, y + 1.05], `되는 것을 막음 ${strict}`, 's', 'start'));
  f6.push(poly(rect(10, y - 1.8, 10 + Math.max(loose, 0.06) * 2.4, y - 0.4), 'ghost'));
  f6.push(txt([10.6 + loose * 2.4, y - 0.75], `안 되는 것을 됨 ${loose}`, 's', 'start'));
};
const b20 = pick.filter((r) => r.hc[0] === '틀림');
const st20 = b20.filter((r) => r.comp === '막음').length;
[['칸 짝 v0', MT.strict, MT.loose], ['시험 짝 v0', MS.strict, MS.loose], ['시험 짝 D-206', MS206.strict, MS206.loose], ['빈 짝 20', st20, b20.length - st20]].forEach(([l, a, b], i) => bar6(l, a, b, 17 - i * 5));
const F6 = {
  id: 'F6', view: 'diagram', wide: true, width: 46, height: 19.5, shapes: f6,
  caption: `그림 6. 틀린 방향. 손 판정보다 계산이 엄한 짝(되는 것을 막음)과 느슨한 짝(안 되는 것을 됨)을 나눠 센 것이다. 조건부는 함께와 막음 사이 한 칸으로 본다. 칸 짝의 느슨한 ${MT.loose}짝은 손 판정 v0 의 막음을 계산이 조건부로 낸 것으로 D-206 이 같은 쪽으로 고쳤다. 시험 짝과 빈 짝의 틀림은 모두 엄한 쪽이다. 안 되는 것을 됨으로 낸 짝은 없다 [C10~C12, C20].`,
};

// ---------- 표 ----------
const slotText = (f) => {
  const part = (o, tag) => Object.entries(o).map(([s, v]) => `${SLOTS.find((q) => q.id === s).name}=${v.join('·')}${f.fix[s] ? ' (옮김)' : ''}`).join(', ');
  return [part(f.d), part(f.n)];
};
const tForms = { caption: `표 1. 형식 ${FORMS.length}개의 정하는 것 / 필요한 것(우리 판정, 추정). 칸 ${usedSlots.length}개를 쓴다. "(옮김)"은 그 칸에서 어긋나면 같은 대상 안에서 푸는 법이 있는 칸이다. 칸이 비면 다른 형식과 같이 건드리는 칸이 없어 계산이 늘 "상관없다"를 낸다. 근거로 읽은 짝은 results.json 의 forms[].by 에 있고 모두 칸 짝이다.`, head: ['형식', '정하는 것', '필요한 것'], rows: FORMS.map((f) => { const [d, n] = slotText(f); return [f.id.replace(':', ' '), d || '-', n || '-']; }) };
const tSlots = { caption: `표 2. 칸 ${usedSlots.length}개. 범위는 그 칸이 값 하나를 갖는 대상이다. 정하는 형식과 필요한 형식의 수를 함께 적었다.`, head: ['칸', '범위', '값', '정함 / 필요'], rows: usedSlots.map((s) => [s.name, s.scope, s.values.join(' · '), `${s.d.length} / ${s.n.length}`]) };
const tMiss = { caption: `표 3. 어긋난 짝 전부와 까닭. 위 ${miss.length}짝은 손 판정 v0 과, 아래 ${miss206.length}짝은 D-206 손 판정과만 어긋난 것이다. "어느 쪽이 맞나"는 이 카드의 읽기(추정)다.`, head: ['짝', '나눔', '손 / 계산', '까닭', '어느 쪽이 맞나'], rows: [...miss.map((r) => [pn(r), r.side, `${r.hand} / ${r.comp}`, `${CAUSE[r.key][0]}(${CAUSE[r.key][1]}): ${CAUSE[r.key][2]}`, CAUSE[r.key][0] === '손' ? '계산(D-206 과 같다)' : '손']), ...miss206.map((r) => [pn(r), r.side, `${r.hand206}(D-206) / ${r.comp}`, `${CAUSE[r.key][0]}(${CAUSE[r.key][1]}): ${CAUSE[r.key][2]}`, '손(D-206)'])] };
const tRe = { caption: `표 4. 막음 55짝 재판표. 값은 ADR-0066 D-201 의 넷이다. 불가에는 까닭(칸 모순)과 범위 떼기, 조건부에는 푸는 법, 가능에는 지어진 예(기억에 기댄 추정), 미정에는 찾을 것을 적었다. "계산"은 칸 계산의 값이다.`, head: ['짝', '재판', '까닭', '푸는 법 · 예 · 찾을 것', '계산'], rows: re.map((r) => [`${r.branch} ${pn(r)}${D206.has(r.key) ? ' *' : ''}`, r.re[0], r.re[1], r.re[2], r.comp]) };
const tCheck = { caption: `표 5. 빈 짝 가운데 계산이 값을 준 ${sig.length}짝에서 해시 차례로 뽑은 스무 짝을 손으로 읽은 결과(추정). 뽑는 차례는 계산을 보기 전에 정한 FNV-1a 해시다.`, head: ['짝', '계산', '손으로 읽음', '까닭 · 예'], rows: pick.map((r) => [r.pair.map((x) => x.replace(':', ' ')).join(' × '), r.comp, r.hc[0], r.hc[1] + (r.hc[2] ? ` (${r.hc[2]})` : '')]) };
const tMat = { caption: '표 6. 교차표의 셈. 엄함 = 계산이 손보다 한 칸 이상 막는 쪽, 느슨함 = 한 칸 이상 여는 쪽(함께 < 조건부 < 막음).', head: ['짝 묶음', '맞힘', '엄함(되는 것을 막음)', '느슨함(안 되는 것을 됨)', '함께→막음', '막음→함께'], rows: [['칸 짝 v0', MT], ['시험 짝 v0', MS], ['시험 짝 D-206', MS206], ['전체 v0', MA], ['전체 D-206', MA206]].map(([k, M]) => [k, `${M.agree}/${M.n}`, M.strict, M.loose, M.hardStrict, M.hardLoose]) };

// ---------- 주장 ----------
const S = [
  { id: 'S1', title: '#124 형식 넷의 겹침 표 합치기 v0 (merge.mjs, merged.json, data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-form-overlap-merge', kind: '해설' },
  { id: 'S2', title: '#120 순서 없는 액션 관계 v0 (rel.mjs, data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-action-relations', kind: '해설' },
  { id: 'S3', title: 'ADR-0066 엔진의 핵심은 액션 조합 모델이다', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0066-action-combination-model.md', kind: '표준' },
  { id: 'S4', title: '#99 평면 형식 보고서 forms.mjs (AXES)', url: 'https://github.com/lvnovrthts/archlang/blob/main/research/reports/2026-12-20-plan-forms/forms.mjs', kind: '해설' },
  { id: 'S5', title: '이 보고서의 계산 combo.mjs · split.mjs · judge.mjs · gen.mjs (results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-136-combination-test/research/reports/2026-12-26-combination-test', kind: '해설' },
  { id: 'S6', title: '회의록 2026-12-25 저녁 회의(엔진 핵심: 액션 조합 모델)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-25-evening.md', kind: '해설' },
  { id: 'S7', title: '기억에 기댄 지어진 예(엠파이어 스테이트 빌딩, 디 인터레이스, 비트라하우스, 연속 경사 주차 건물, 펜타곤, 구겐하임 미술관). 이 실행에서 원문을 열지 않았다', url: '', kind: '해설' },
];
const C = [
  ['C1', `#124 합친 표는 형식 ${61}개, 짝 1830개이고 판정이 있는 짝은 함께 ${handCount.함께} · 조건부 ${handCount.조건부} · 막음 ${handCount.막음}, 나머지 ${blanks.length}개는 비었다.`, 'S1', 'merged.json rows, merge.mjs rows', '원문확인', 'combo.mjs 가 merge.mjs 를 불러 셈'],
  ['C2', 'ADR-0066 D-201 은 조합 판정을 불가(증명, 지어진 반례 하나면 깨짐) · 조건부(푸는 방법) · 가능(몇 채 중 몇 채) · 미정의 넷으로 두고, 지을 수 있지만 드문 것은 불가가 아니라고 정했다.', 'S3', '결정 2 (D-201)', '원문확인', ''],
  ['C3', 'ADR-0066 D-202 는 관계를 짝마다 적지 않고 형식·액션의 "필요한 것 / 정하는 것"에서 계산하며, 손 판정이 계산을 덮어쓴다고 정했다.', 'S3', '결정 3 (D-202)', '원문확인', ''],
  ['C4', `ADR-0066 D-206 은 자리를 옮기면 풀리는 막음 여덟을 조건부로 옮겼다. 이 여덟은 #124 의 풀이 칸이 "범위"가 아닌 막음 ${D206.size}짝과 같다.`, 'S3', '결정 7 (D-206); #124 merge.mjs splitKind', '원문확인', 'combo.mjs 의 D206 이 8 을 셈'],
  ['C5', '#120 은 액션 짝의 관계를 칸에서 계산했다: 한쪽이 정하는 칸이 다른 쪽의 필요한 칸이면 열어 준다, 같은 칸을 둘이 정하면 겨룬다.', 'S2', 'rel.mjs staticRel, pairRel', '원문확인', ''],
  ['C6', '#99 평면 축 "배열"의 값(중심, 선, 방사, 격자, 고리, 묶음)은 겹칠 수 있다고 적혀 있다.', 'S4', 'AXES 첫 행 "배열"', '원문확인', ''],
  ['C7', `이 카드는 형식 ${FORMS.length}개 모두에 정하는 것 / 필요한 것을 칸 ${usedSlots.length}개로 적었고, 칸이 하나 이상인 형식은 ${formsWithSlot.length}개다.`, 'S5', 'combo.mjs FORMS, SLOTS', '추정', '칸 값은 이 카드의 판정'],
  ['C8', `판정된 240짝을 칸을 적기 전에 짝 이름의 해시로 칸 짝 ${train.length}(함께 ${sideCount('칸').함께} · 조건부 ${sideCount('칸').조건부 || 0} · 막음 ${sideCount('칸').막음})과 시험 짝 ${test.length}(함께 ${sideCount('시험').함께} · 조건부 ${sideCount('시험').조건부 || 0} · 막음 ${sideCount('시험').막음})로 갈랐고, 칸의 근거로 적은 짝 가운데 시험 짝은 ${basisLeak.length}개다.`, 'S5', 'split.mjs, combo.mjs basisLeak', '원문확인', 'gen.mjs 검사'],
  ['C9', `칸 짝에서 계산은 ${MT.agree}/${MT.n}을 맞혔고, 어긋난 ${MT.n - MT.agree}짝은 손 판정 v0 의 막음을 조건부로 낸 것이다.`, 'S5', 'results.json matrix.train', '추정', 'gen.mjs 재현'],
  ['C10', `시험 짝에서 계산은 ${MS.agree}/${MS.n}을 맞혔다. 모두 "함께"라고 답하는 기준선은 ${baseline}/${MS.n} 이다.`, 'S5', 'results.json matrix.test', '추정', 'gen.mjs 재현'],
  ['C11', `시험 짝의 어긋남 ${MS.n - MS.agree}짝은 모두 손이 함께, 계산이 막음인 엄한 쪽이고, 손이 막음인데 계산이 함께인 짝은 ${MS.hardLoose}개다.`, 'S5', 'results.json matrix.test', '추정', 'gen.mjs 재현'],
  ['C12', `D-206 손 판정으로 견주면 시험 짝 맞힘은 ${MS206.agree}/${MS206.n} 이 되고, 늘어난 어긋남은 D-206 이 조건부로 옮긴 짝을 계산이 막음으로 낸 것이다.`, 'S5', 'results.json matrix.test206', '추정', 'gen.mjs 재현'],
  ['C13', `어긋난 짝 ${miss.length + miss206.length}개의 까닭은 칸이 거칠다 ${(missCause.칸 || 0) + (miss206Cause.칸 || 0)}(범위 2 · 값 2), 손 판정 ${(missCause.손 || 0) + (miss206Cause.손 || 0)}, 기하(자리·깊이·다른 형식) ${(missCause.기하 || 0) + (miss206Cause.기하 || 0)} 이다.`, 'S5', 'judge.mjs CAUSE, 표 3', '추정', ''],
  ['C14', `막음 55짝을 같은 범위에서 다시 판정하면 불가 ${reCount.불가} · 조건부 ${reCount.조건부} · 가능 ${reCount.가능} · 미정 ${reCount.미정} 이다.`, 'S5', 'judge.mjs REJUDGE, 표 4', '추정', ''],
  ['C15', '#124 의 막음 55짝은 모두 풀이 칸(범위를 떼거나 자리를 옮기는 법)이 적혀 있다.', 'S1', 'merged.json rows[].split', '원문확인', 'gen.mjs 검사'],
  ['C16', '엠파이어 스테이트 빌딩(1931)은 낮은 기단 위의 탑이 여러 번 물러난다.', 'S7', '기억', '추정', ''],
  ['C17', '디 인터레이스(싱가포르, 2013)와 비트라하우스(2010)는 상자를 돌리면서 옆으로 밀어 쌓았다.', 'S7', '기억', '추정', ''],
  ['C18', '연속 경사 주차 건물은 기운 바닥판을 같은 윤곽으로 감아 올려 층 윤곽이 같은 채 바닥이 끊기지 않는다.', 'S7', '기억', '추정', ''],
  ['C19', `빈 짝 ${blanks.length}개 가운데 계산이 칸에서 값을 준 것은 ${sig.length}개(막음 ${sigCount.막음 || 0} · 조건부 ${sigCount.조건부 || 0} · 맞물린 함께 ${sigCount.함께 || 0}, 갈래 사이 ${sigCross})이고 ${quiet}개는 같이 건드리는 칸이 없다.`, 'S5', 'results.json blanks', '추정', 'gen.mjs 재현'],
  ['C20', `그 가운데 해시 차례 첫 스무 짝을 손으로 읽으니 맞음 ${pickCount.맞음 || 0} · 틀림 ${pickCount.틀림 || 0} · 미정 ${pickCount.미정 || 0} 이고, 틀림은 모두 계산이 막음을 낸 짝이다(계산이 함께·조건부를 낸 짝 ${pick.filter((r) => r.comp !== '막음').length}개는 모두 맞음).`, 'S5', 'judge.mjs CHECK20, 표 5', '추정', ''],
  ['C21', '펜타곤(1943)은 고리 복도 다섯 겹과 방사 복도 열 줄로 된 평면이다.', 'S7', '기억', '추정', ''],
  ['C22', '솔로몬 R. 구겐하임 미술관(1959)은 나선 경사로를 따라 이어지는 띠 모양의 창을 둔다.', 'S7', '기억', '추정', ''],
  ['C23', '#124 는 단면 겹침 표에 범위 칸이 없다고 적었다. 같은 꼴의 짝을 매스 표는 부분 범위(탑만)로 함께라 하고, 단면 표는 층 범위를 떼야 선다며 막음이라 했다.', 'S1', 'data.json 초록; merged.json 단면 rows scope ""; 매스 비틀기×기단과 탑 why', '원문확인', ''],
  ['C24', '12-25 회의는 고리 여섯과 판정 네 값이 맞는지를 #136 과 #137 이 시험한다고 적었다.', 'S6', '"엔진 핵심: 액션 조합 모델" 절 마지막 줄', '원문확인', ''],
].map(([id, claim, source, locator, grade, verifier]) => ({ id, claim, source, locator, quote: '', grade, verifier }));
const grades = cnt(C, (c) => c.grade);

const pct = (a, n) => `${Math.round((a / n) * 1000) / 10}%`;
const data = {
  id: 'R-2026-12-26-combination-test',
  title: '조합 판정 시험 v0: 필요한 것과 정하는 것으로 형식 짝의 가능·조건부·불가를 계산해 맞히기',
  date: '2026-12-26', dept: 'research', issue: 136,
  summary: [
    `형식 61개 모두에 정하는 것 / 필요한 것을 칸 ${usedSlots.length}개로 적고, 손 판정 240짝을 칸 짝 ${train.length} · 시험 짝 ${test.length}으로 미리 갈라 계산을 견줬다.`,
    `시험 짝 맞힘 ${MS.agree}/${MS.n}(기준선 ${baseline}). 틀림 ${MS.n - MS.agree}은 모두 되는 것을 막은 쪽, 안 되는 것을 된다고 한 짝은 0. D-206 으로 견주면 ${MS206.agree}/${MS206.n}.`,
    `어긋남 ${miss.length + miss206.length}의 까닭: 칸이 거칠다 4(범위·값), 손 판정 2(D-206 이 이미 고침), 기하 6(기둥의 깊이, 선큰의 평면 자리 등).`,
    `막음 55 재판: 불가 ${reCount.불가} · 조건부 ${reCount.조건부} · 가능 ${reCount.가능} · 미정 ${reCount.미정}. 범위를 떼면 모두 선다. 빈 짝 ${blanks.length} 중 값이 나온 것 ${sig.length}, 스무 짝 확인 맞음 ${pickCount.맞음}/틀림 ${pickCount.틀림}/미정 ${pickCount.미정}.`,
    `결정 요청: 손 판정이 계산을 덮어쓰는 기록의 꼴. 등급 원문확인 ${grades.원문확인 || 0} / 2차자료 ${grades['2차자료'] || 0} / 추정 ${grades.추정 || 0}.`,
  ],
  abstract: `#124 가 합친 형식 61개의 겹침 표에는 손으로 판정한 짝이 240개뿐이고 1590짝이 비어 있다. ADR-0066 은 관계를 짝마다 적지 말고 형식의 "필요한 것 / 정하는 것"에서 계산하자고 정했다. 이 보고서는 그것이 되는지 시험했다. 형식마다 칸 ${usedSlots.length}개 가운데 무엇을 어떤 값으로 정하고 무엇을 요구하는지 적고, 두 형식이 같이 건드리는 칸에서 값이 겹치지 않으면 막음, 그 칸이 같은 대상 안에서 옮겨 풀리는 칸이면 조건부, 아니면 함께로 계산했다. 칸을 적기 전에 판정된 짝을 해시로 칸 짝 ${train.length}과 시험 짝 ${test.length}으로 갈랐다. 시험 짝에서 계산은 ${MS.agree}/${MS.n}(${pct(MS.agree, MS.n)})을 맞혔고, 모두 "함께"라고 답하는 기준선은 ${baseline}/${MS.n} 이다. 틀린 넷은 모두 되는 것을 막은 쪽이고, 안 되는 것을 된다고 한 짝은 없었다. 다만 칸을 적은 사람이 시험 짝의 판정도 이미 읽었으므로 이 수는 위로 치우친 값이다. 눈을 가린 시험에 가까운 빈 짝 스무 개 확인에서는 계산이 막음을 낸 열둘 가운데 다섯이 틀렸다. 칸이 한 값만 받는데 형식은 겹칠 수 있었기 때문이다. 손 판정이 막음을 준 55짝을 새 네 값으로 다시 판정하면 같은 대상 안에서 진짜 불가로 남는 것은 ${reCount.불가}짝이고, 범위를 떼면 모두 선다. 그래서 계산은 "막지 않는다"는 쪽에서는 믿을 만하고 "막는다"는 쪽에서는 손이나 지어진 예로 다시 봐야 한다. 그 덮어쓰기를 어떤 꼴로 기록할지는 결정 요청으로 남긴다.`,
  questions: [
    '형식마다 "필요한 것 / 정하는 것"을 적으면, 손으로 이미 판정한 짝(함께 183 · 조건부 2 · 막음 55)을 얼마나 맞히나. 틀린 방향은 어느 쪽인가.',
    '어긋난 짝은 무엇 때문인가: 칸이 거칠어서, 손 판정이 틀려서, 기하 때문이라서.',
    '막음 55짝을 새 네 값(불가 · 조건부 · 가능 · 미정)으로 다시 재판하면 몇이 진짜 불가로 남나.',
  ],
  sections: [
    { title: '1. 칸에서 짝의 판정을 계산하는 법', body: [
      `시험의 바탕은 두 가지다. #124 는 네 갈래 보고서의 겹침 표를 형식 61개, 짝 1830개의 한 표로 합쳤고, 판정이 있는 짝은 함께 ${handCount.함께} · 조건부 ${handCount.조건부} · 막음 ${handCount.막음}, 나머지 ${blanks.length}짝은 비어 있다 [C1]. ADR-0066 은 이 빈칸을 손으로 채우지 말고 형식의 "필요한 것 / 정하는 것"에서 관계를 계산하고, 손 판정이 계산을 덮어쓰게 했다 [C3]. 판정은 불가 · 조건부 · 가능 · 미정의 넷이다 [C2].`,
      `계산 규칙은 #120 의 액션 관계를 형식에 옮긴 것이다. #120 은 한 액션이 정하는 칸이 다른 액션의 필요한 칸이면 "열어 준다", 같은 칸을 둘이 정하면 "겨룬다"로 셌다 [C5]. 여기서는 **칸**, 곧 한 대상(층, 면, 동, 대지)에 값 하나를 갖는 물음을 ${usedSlots.length}개 두었다(표 2). 예를 들어 "기둥의 자리"는 면마다 면 위 · 면 앞 · 안으로 물림 · 없음 가운데 하나다. 형식은 칸마다 허용하는 값의 모음을 **정하거나**(그 형식이 값을 놓는다) **필요로 한다**(그 값이어야 선다). 두 형식이 같이 건드리는 칸에서 값의 모음이 겹치지 않으면 막음이다. 어긋난 칸이 모두 같은 대상 안에서 옮겨 푸는 법이 적힌 칸이면 조건부다. 어긋남이 없으면 함께이고, 같이 건드리는 칸이 아예 없으면 "상관없다"로 둔다 [C7].`,
      { figure: 'F1' },
      `그림 1 의 (a)는 입면 거대 기둥과 띠창이다. 띠창은 기둥이 면 위에 서지 않기를 필요로 하고 거대 기둥은 기둥을 면 위에 놓는다. 이 칸에는 "기둥을 면 앞으로 뗀다"는 풀이가 있어 혼자라면 조건부다. 그런데 띠에는 셀 베이가 없어 가로 차례 칸도 부딪치고, 그 칸에는 풀이가 없어 막음이 된다 [F1]. (c)의 기단과 탑 × 들어올리기는 1층과 땅 칸 하나만 부딪치고 그 칸에 "탑을 한 층 띄운다"는 풀이가 있어 조건부다.`,
      { table: tSlots },
      `형식 ${FORMS.length}개 모두의 칸을 표 1 에 적었다. 칸이 하나도 없는 형식은 ${FORMS.length - formsWithSlot.length}개(평면 홀, 입면 규준선, 매스 꺾기 · 다리로 잇기)다. 이 넷은 어떤 형식과도 "상관없다"가 나온다. 칸을 더 적을 근거를 칸 짝에서 찾지 못했기 때문이다 [C7].`,
      { table: tForms },
    ] },
    { title: '2. 손 판정을 얼마나 맞히나: 칸 짝과 시험 짝을 갈라서', body: [
      `칸을 적기 전에 판정된 240짝을 둘로 갈랐다. 짝 이름(두 형식을 가나다순으로 이은 글자)의 FNV-1a 해시가 짝수면 **칸 짝**, 홀수면 **시험 짝**이다. 칸 짝 ${train.length}개는 칸을 적을 때 읽었고, 시험 짝 ${test.length}개는 칸을 다 적은 뒤에만 계산과 견줬다. 형식마다 칸의 근거로 적은 짝을 기록했고, 그 가운데 시험 짝은 ${basisLeak.length}개다(gen.mjs 가 검사한다) [C8].`,
      `칸 짝에서 계산은 ${MT.agree}/${MT.n}을 맞혔다 [C9]. 시험 짝에서는 ${MS.agree}/${MS.n}(${pct(MS.agree, MS.n)})을 맞혔다. 이 수가 무엇을 뜻하는지는 기준선과 견줘야 한다. 손 판정의 대부분이 함께라서 모두 "함께"라고만 답해도 시험 짝 ${baseline}/${MS.n}(${pct(baseline, MS.n)})을 맞힌다. 계산은 이 기준선이 놓치는 막음 ${MS.m.막음.막음}짝을 모두 막음으로 잡았다 [C10].`,
      { figure: 'F2' },
      `맞힌 비율보다 틀린 방향이 중요하다. 시험 짝에서 어긋난 ${MS.n - MS.agree}짝은 모두 손이 함께라 했는데 계산이 막음을 낸 **엄한 쪽**이다. 손이 막음이라 했는데 계산이 함께를 낸 **느슨한 쪽**은 ${MS.hardLoose}짝이다 [C11]. 칸 짝의 어긋남 ${MT.n - MT.agree}짝은 손 판정 v0 의 막음을 계산이 조건부로 낸 것인데, 이 둘은 D-206 이 이미 조건부로 옮긴 짝이다 [C4, C9].`,
      `D-206 을 반영한 손 판정으로 견주면 시험 짝 맞힘은 ${MS206.agree}/${MS206.n} 으로 준다 [C12]. D-206 이 조건부로 옮긴 여덟 가운데 시험 짝에 든 다섯을 계산은 막음으로 냈다. 칸 짝에서 읽은 풀이(기둥 자리, 1층 자리, 모서리)만 칸에 적었기 때문이다. 이것도 엄한 쪽이다 [F2, F6].`,
      { table: tMat },
      { figure: 'F6' },
      `이 수에는 분명한 한계가 있다. 칸을 적은 이 카드는 시험 짝의 판정도 #124 의 표에서 이미 읽었다. 근거 기록과 검사는 칸 짝만 쓰게 묶지만, 읽은 기억까지 가리지는 못한다. 그래서 시험 짝의 맞힘은 위로 치우친 값으로 읽어야 한다. 눈을 가린 시험에 더 가까운 것은 4절의 빈 짝 확인이다 [C8, C20].`,
    ] },
    { title: '3. 어긋난 짝은 왜 어긋났나', body: [
      `어긋난 짝은 손 판정 v0 과 ${miss.length}짝, D-206 손 판정과만 ${miss206.length}짝, 모두 ${miss.length + miss206.length}짝이다. 까닭을 셋으로 나누면 칸이 거칠어서 4, 손 판정이 고쳐진 것 2, 기하 때문 6 이다 [C13]. 표 3 에 짝마다 적었다.`,
      `**칸이 거칠다**는 넷은 다시 둘로 갈린다. 범위가 거친 둘은 손이 형식의 한 부분에서 판정한 것이다. 평면 선 × 방사에서 손은 방사의 팔 하나(날개)가 선이라고 읽었고, 매스 비틀기 × 기단과 탑에서 손은 탑만 비튼다고 읽었다. 계산은 두 형식을 한 대상에서만 견주어 방향 칸과 층 윤곽 칸이 부딪친다. 값이 거친 둘은 칸의 값이 서로 배타가 아닌 것이다. 단면 이어진 경사 × 물결 바닥은 접히고 휘는 면이 두 값을 다 갖고, 매스 내밀기 × 엇갈려 쌓기는 옆으로 민 상자가 한쪽에서 반드시 내민다 [C13].`,
      `범위가 거친 것은 손 판정의 범위 읽기가 갈래마다 달랐다는 사실과 이어진다. #124 는 단면 표에 범위 칸이 없다고 적었다. 매스 표는 탑만 비트는 것을 함께로 두었고, 단면 표는 아래는 쌓고 위만 물러나는 것을 막음으로 두었다 [C23]. 같은 꼴을 한쪽은 부분 범위로 열고 한쪽은 막은 것이다. 계산이 한 범위 규칙으로 돌면 이 둘 가운데 하나와는 반드시 어긋난다.`,
      `**손 판정**의 둘(거대 기둥 × 열린 모서리, 기단과 탑 × 들어올리기)은 계산이 조건부, 손 판정 v0 이 막음이다. 두 짝 모두 #124 의 풀이가 자리를 옮기는 것이고 D-206 이 조건부로 옮겼다 [C4]. 여기서는 계산이 맞고 v0 손 판정이 낡았다.`,
      `**기하 때문**인 여섯은 모두 D-206 의 조건부를 계산이 막음으로 낸 짝이다. 입면 넷(거대 기둥 × 띠창, 격자 틀 × 띠창 · 흩은 창 · 엇갈린 창)은 기둥이나 뼈대를 면 앞으로 떼거나 안으로 물리면 풀린다. 칸에는 "구멍의 꼴"과 "가로 차례"만 있고 기둥이 면에서 얼마나 떨어졌는지는 없다. 단면 필로티 × 선큰은 선큰을 몸통 밖에 파면 풀리는데 1층과 땅 칸은 동 하나에 값 하나뿐이다. 입면 온 유리 × 깊은 창은 차양 켜라는 다른 형식을 더해야 풀린다 [F3, C13].`,
      { figure: 'F3' },
      { table: tMiss },
      `카드의 확인 방법대로 어긋난 다섯 짝을 골라 읽었다. 선 × 방사, 이어진 경사 × 물결 바닥, 비틀기 × 기단과 탑, 내밀기 × 엇갈려 쌓기에서는 손이 맞다. 계산의 범위와 값이 거칠다. 기단과 탑 × 들어올리기에서는 계산(조건부)이 맞고 D-206 이 같은 쪽으로 고쳤다. 다섯 가운데 넷에서 계산을 고칠 곳이 칸에 있다는 뜻이다 [C13].`,
    ] },
    { title: '4. 막음 55짝 재판과 빈 짝', body: [
      `막음 55짝을 ADR-0066 의 네 값으로 다시 판정했다. 읽는 범위는 손이 막음을 준 범위 그대로, 곧 같은 면, 같은 층 범위, 같은 동 묶음이다. **불가**는 그 대상에서 두 형식이 한 칸에 서로 다른 값을 요구하는 것이다. 칸 모순이 증명이고, 푸는 길은 범위를 떼어 두 형식을 다른 대상으로 만드는 것뿐이다. **조건부**는 같은 대상 안에서 자리 · 크기 · 켜를 바꾸면 둘 다 서는 것, **가능**은 둘 다 읽히는 지어진 예가 있는 것, **미정**은 증명도 예도 없는 것이다 [C2].`,
      `결과는 불가 ${reCount.불가} · 조건부 ${reCount.조건부} · 가능 ${reCount.가능} · 미정 ${reCount.미정} 이다 [C14, F4]. 불가는 대개 한 축의 두 값이다. 입면의 낱창 · 띠창 · 온 유리는 같은 면 같은 층에서 구멍의 꼴 칸의 다른 값이고, 매스의 나란히 놓기 · 흩어 놓기 · 매트는 배치 칸의 다른 값이다. 조건부 ${reCount.조건부}짝 가운데 ${re.filter((r) => r.re[0] === '조건부' && D206.has(r.key)).length}짝은 D-206 의 여덟이고, 나머지는 기둥을 면 앞으로 떼거나(거대 기둥 × 흩은 창), 차양을 기둥 사이로 넣거나(거대 기둥 × 차양 켜), 발코니를 두 겹 외피 사이에 두는 것(발코니 켜 × 이중 외피)처럼 같은 면 안에서 푸는 것이다.`,
      { figure: 'F4' },
      `가능으로 옮긴 셋은 손 판정이 정의를 너무 좁게 읽은 짝이다. 매스 물러나기 × 기단과 탑을 손은 "한 번 줄면 기단과 탑, 여러 번 줄면 물러나기"라 막았지만, 기단 위의 탑이 여러 번 물러난 고층 건물이 있다 [C16]. 비틀기 × 엇갈려 쌓기는 상자를 돌리며 밀어 쌓은 예가 있고 [C17], 단면 쌓기 × 이어진 경사는 연속 경사 주차 건물이 같은 윤곽의 기운 판을 감아 올린다 [C18, F3]. 세 예는 이 실행에서 원문을 열지 않은 기억이라 모두 추정이다. 미정 셋(쌓기 × 물결 바닥, 메자닌 × 물결 바닥, 매트 × 비틀기)은 드물지만 막힌다는 증명도 없다. 지을 수 있지만 드문 것은 불가가 아니라는 D-201 을 따랐다 [C2].`,
      `범위를 넓혀 "한 건물 안에 둘 다 있을 수 있나"로 물으면 진짜 불가는 0 이다. #124 의 막음 55짝에는 모두 범위를 떼거나 자리를 옮기는 풀이가 적혀 있기 때문이다 [C15]. 우리 말로 바꾸면, 형식 사이의 불가는 늘 "어느 범위에서"를 달고 다녀야 하는 판정이다.`,
      { table: tRe },
      `빈 짝 ${blanks.length}개에도 계산을 돌렸다. 같이 건드리는 칸이 없어 "상관없다"로 끝난 짝이 ${quiet}개, 칸에서 값이 나온 짝이 ${sig.length}개(막음 ${sigCount.막음} · 조건부 ${sigCount.조건부} · 맞물린 함께 ${sigCount.함께})이고, 그 가운데 ${sigCross}개가 갈래 사이 짝이다 [C19]. 갈래 사이 값은 대부분 1층과 땅, 층 윤곽, 층이 갈리나 같은 몇 칸이 여러 갈래에 걸쳐서 나왔다. #124 의 동의어 묶음(필로티 = 들어올리기 = 들어 올림, 물러남 = 물러나기)은 이 칸에서 저절로 "다듬는다"(같은 칸을 같은 값으로 정함)로 나온다.`,
      { figure: 'F5' },
      `값이 나온 짝에서 해시 차례로 첫 스무 짝을 뽑아 손으로 읽었다. 뽑는 차례는 계산 전에 정한 해시라 고른 것이 아니다. 맞음 ${pickCount.맞음} · 틀림 ${pickCount.틀림} · 미정 ${pickCount.미정} 이다 [C20]. 계산이 함께나 조건부를 낸 ${pick.filter((r) => r.comp !== '막음').length}짝은 모두 맞았다. 계산이 막음을 낸 ${pick.filter((r) => r.comp === '막음').length}짝에서는 ${pickBy('막음').틀림 || 0}짝이 틀렸다. 평면 방사 × 고리는 고리 복도 여러 겹이 방사 복도를 잇는 평면이 있고 [C21], 격자 × 고리는 둘레 복도를 도는 격자 사무소가 흔하다. #99 는 배열 값이 겹칠 수 있다고 적었는데 [C6] 칸은 한 값만 받았다. 단면 이어진 경사 × 입면 띠창은 나선 경사로를 따라 띠창을 둔 미술관이 있다 [C22]. 시험 짝에서 본 것과 같은 방향, 같은 까닭이다.`,
      { table: tCheck },
    ] },
  ],
  conclusion: [
    `첫째, 칸 계산은 "막지 않는다"는 판정에서 믿을 만하다. 시험 짝에서 안 되는 것을 된다고 한 짝이 없었고, 빈 짝 확인에서도 계산이 함께 · 조건부를 낸 짝은 모두 맞았다 [C11, C20]. 그래서 우리에게는 빈 1590칸 가운데 "상관없다"와 "함께"를 계산에 맡기고, 손은 계산이 막음을 낸 짝에만 쓰면 된다는 뜻이다. 이번 계산에서 그런 짝은 빈 짝의 ${sigCount.막음}개다.`,
    `둘째, 계산의 틀림은 한쪽, 막는 쪽으로 몰린다. 까닭은 셋이다. 칸이 값 하나만 받는데 형식은 겹친다(배열, 바닥판), 칸에 범위가 하나뿐이다(팔 하나, 탑만), 깊이와 평면 자리 같은 기하가 칸에 없다 [C13]. 그래서 다음 칸 v1 은 값을 모음으로 받게 하고, 칸에 부분 범위를 달고, 옮길 칸에 깊이(면에서 떨어진 거리)를 더하는 것이다. 마지막 것은 #137 의 치수 구간과 같은 일이다.`,
    `셋째, 막음 55짝 가운데 같은 대상에서 진짜 불가는 ${reCount.불가}짝이고 건물 범위에서는 0 이다 [C14, C15]. 그래서 판정은 늘 범위와 함께 적어야 하고, 손 판정이 계산을 덮어쓸 때도 어느 범위에서, 무엇을 근거로(칸 모순, 풀이, 지어진 예) 덮었는지 남아야 한다. 그 기록의 꼴은 결정 요청(decisions.md)으로 올린다. 남은 일은 지어진 예 여섯을 원문으로 확인하고, 칸 v1 로 같은 시험을 다시 돌리되 이번에는 칸을 적는 쪽이 시험 짝을 보지 않게 나눠 맡기는 것이다.`,
  ],
  claims: C,
  method: `#124 의 merge.mjs 를 그대로 불러 형식 61개와 짝 1830개의 손 판정을 읽었다(손으로 옮겨 적지 않았다). split.mjs 가 판정된 240짝을 짝 이름의 FNV-1a 해시로 칸 짝과 시험 짝으로 가른다. combo.mjs 에 칸 ${SLOTS.length}개(쓰인 것 ${usedSlots.length})와 형식 61개의 정하는 것 / 필요한 것을 적고, 형식마다 근거로 읽은 짝을 by 칸에 남겼다. 짝의 계산은 같이 건드리는 칸에서 값의 모음이 겹치는지만 본다. judge.mjs 에는 손으로 적은 셋(막음 55 재판, 어긋난 짝의 까닭, 빈 짝 스무 개 확인)이 있다. gen.mjs 가 셈과 검사 ${checks.length}개(근거 짝이 시험 짝에 새지 않는지, 재판이 55를 다 덮는지, 스무 짝이 해시 차례 첫 스물인지 등)를 돌리고 results.json 과 이 보고서를 만든다. 웹은 쓰지 않았다. 지어진 예는 모두 기억에 기댄 추정이다.`,
  limitations: [
    '칸을 적은 이 카드가 시험 짝의 손 판정도 #124 표에서 미리 읽었다. 근거 기록과 검사는 칸 짝만 쓰게 묶지만 읽은 기억은 가리지 못한다. 시험 짝 맞힘은 위로 치우친 값이다. 빈 짝 스무 개 확인이 눈을 가린 시험에 더 가깝다.',
    '칸과 형식의 값, 재판, 까닭, 스무 짝 확인은 모두 이 카드의 판정(추정)이다. 둘째 사람이 같은 짝을 따로 판정해 견주지 않았다.',
    '지어진 예 여섯(엠파이어 스테이트 빌딩, 디 인터레이스, 비트라하우스, 연속 경사 주차, 펜타곤, 구겐하임)은 이 실행에서 원문이나 도면을 열지 않았다. 모두 추정이다.',
    '계산은 같은 범위만 본다. 범위를 떼면 서는 짝(55짝 모두)을 계산이 스스로 찾지는 못한다. 범위 떼기는 #124 의 풀이 칸을 읽어 왔다.',
    '칸이 없는 형식 넷(평면 홀, 입면 규준선, 매스 꺾기 · 다리로 잇기)은 늘 "상관없다"가 나온다. 이 넷이 든 짝의 함께는 근거가 없는 함께다.',
    '빈 짝 확인은 값이 나온 64짝에서만 뽑았다. "상관없다" 1526짝에 숨은 막음이 있는지는 보지 않았다.',
  ],
  next: [
    '칸 v1: 값을 모음으로 받기(배열, 바닥판), 부분 범위 달기(팔 하나, 탑만), 옮길 칸에 깊이 더하기. 칸을 적는 쪽과 시험 짝을 보는 쪽을 나눠 같은 시험을 다시 돌린다.',
    '"상관없다" 1526짝에서 스무 짝을 뽑아 숨은 막음이 있는지 본다.',
    '#137 조건 풀기 시험: 기하 때문에 어긋난 여섯(기둥 깊이, 선큰 자리)을 치수 구간 겹치기로 풀 수 있는지.',
    '지어진 예 여섯을 원문(도면, 공식 자료)으로 확인해 등급을 올린다.',
  ],
  sources: S,
  figures: [F1, F2, F3, F4, F5, F6],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`시험 ${MS.agree}/${MS.n} (기준선 ${baseline}), 칸 ${MT.agree}/${MT.n}, D-206 시험 ${MS206.agree}/${MS206.n}; 어긋남 ${miss.length}+${miss206.length} ${JSON.stringify(missCause)} ${JSON.stringify(miss206Cause)}; 재판 ${JSON.stringify(reCount)} ${JSON.stringify(reVsComp)}; 빈 ${blanks.length} 값 ${sig.length} ${JSON.stringify(sigCount)}; 20 ${JSON.stringify(pickCount)}; 등급 ${JSON.stringify(grades)}; 검사 ${checks.filter((c) => c.pass).length}/${checks.length}`);
