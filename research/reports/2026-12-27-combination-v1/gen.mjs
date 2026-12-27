#!/usr/bin/env node
// #149 조합 판정 v1: 눈 가린 시험(blind.mjs) + 칸→구간 흐름(pipeline.mjs) + 반례 찾기 → results.json, data.json.
// 사용법: node research/reports/2026-12-27-combination-v1/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-27-combination-v1
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROWS, JUDGES, score, byStratum, weighted, interJudge, consensus, poolCount, POOL } from './blind.mjs';
import { PICK, QUOTA, SEED } from './split.mjs';
import { runAll } from './pipeline.mjs';
import { ALL } from '../2026-12-26-combination-test/combo.mjs';
import { REJUDGE } from '../2026-12-26-combination-test/judge.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const HASH = JSON.parse(readFileSync(join(DIR, 'blind', 'hashes.json'), 'utf8'));
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, want, got, pass: ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };
const nm = (id) => id.split(':')[1] ?? id;
const pn = (k) => k.split(' | ').map(nm).join(' × ');
const pct = (a, b) => `${Math.round((a / b) * 100)}%`;

// ---------- 1. 눈 가린 시험 ----------
const SA = score(ROWS, 0), SB = score(ROWS, 1), BA = byStratum(0), BB = byStratum(1), IJ = interJudge(), CS = consensus();
const WA = weighted(0), WB = weighted(1);
const t136 = { agree: 124, n: 128 }, c136 = { agree: 13, n: 18 };
const blockRows = ROWS.filter((r) => r.stratum === '막음');
const sprofile = blockRows.filter((r) => r.clash.includes('s_profile'));
const sprofStand = sprofile.filter((r) => r.hands.every((h) => h.value !== '불가')).length;
// 덮어쓰기 줄(D-229 꼴): 두 판정자가 같은 값을 주고 그 값이 계산과 다른 짝
const OVR = ROWS.filter((r) => r.hands[0].value === r.hands[1].value && r.hands[0].value !== r.comp).map((r) => ({
  pair: r.key, range: r.hands[0].range, value: r.hands[0].value, basisKind: r.hands[0].basis, basis: r.hands[0].why + (r.hands[0].fix ? ` 풀이: ${r.hands[0].fix}` : '') + (r.hands[0].example ? ` 예: ${r.hands[0].example}` : ''), compThen: r.comp, compSlots: r.clash, date: '2026-12-27', by: '판정자 A·B 합의(눈 가림)',
}));
const ovrKinds = OVR.reduce((o, x) => ((o[x.basisKind] = (o[x.basisKind] || 0) + 1), o), {});

check('짝 = 56, 겹침 없음', 56, new Set(PICK.map((p) => p.key)).size);
check('고른 짝이 모두 빈 짝(손 판정 없음)', 0, PICK.filter((p) => ALL.find((r) => r.key === p.key).hand !== '빈').length);
check('판정자마다 56 답', [56, 56], JUDGES.map((j) => j.answers.length));
check('답 값은 네 값 가운데 하나', 0, JUDGES.flatMap((j) => j.answers).filter((a) => !['가능', '조건부', '불가', '미정'].includes(a.value)).length);
check('덮어쓰기 줄 스물 이상', true, OVR.length >= 20);

// ---------- 2. 칸 → 구간 흐름 ----------
const PL = runAll();
const inner = PL.inner, ext = PL.ext;
const blockedIn = inner.filter((x) => x.slot === '막음');
const cnt = (arr) => arr.reduce((o, x) => ((o[x.verdict + (x.path === '이산' ? '(이산)' : '')] = (o[x.verdict + (x.path === '이산' ? '(이산)' : '')] || 0) + 1), o), {});
const blockedOut = cnt(blockedIn);
const totalBlocked = ALL.filter((r) => r.comp === '막음').length;
check('막힌 일곱 → 조건부 4 · 미정 2 · 이산 1', { 조건부: 4, 미정: 2, '조건부(이산)': 1 }, blockedOut);

// ---------- 3. 반례 찾기 ----------
const REJ_IMP = Object.entries(REJUDGE).filter(([, v]) => v[0] === '불가').map(([k]) => k);
export const COUNTER = [
  { pair: '구조:외피 튜브 | 입면:띠창', from: '#135 표 3', why: '외피 기둥이 1~3 m 마다 띠를 끊는다', searched: 'Tube (structure) 위키백과(열기 막힘), designingbuildings "Tube structural system", AISC Standard Oil of Indiana 구조 자료(제목만)', found: '못 찾음', result: '반례 없음. 다만 구간 풀기로는 기둥을 유리 뒤 0.4~1.0 m 에 두면 띠가 이어진다(조건부, 끝 값 모두 추정)', claims: ['C14', 'C24', 'C30'] },
  { pair: '단면:스킵 플로어 | 단면:이어진 경사', from: '#136 재판정 불가', why: '같은 두 레벨을 반 층 계단과 기운 판으로 두 번 이을 수 없다', searched: '"half story height" 경사로 특허(US 2003/0140580 제목), split-level 주택 목록', found: '후보', result: '반 층 차 레벨을 경사로로 잇는 특허가 있다(제목 확인). 계단과 함께 두는지는 못 읽었다. 판정을 미정으로 내릴 근거는 된다', claims: ['C27'] },
  { pair: '입면:드러난 뼈대 | 입면:장식된 헛간', from: '#136 재판정 불가', why: '구조가 얼굴인 것과 장식을 구조에서 뗀 것은 반대말이다', searched: 'Seagram Building 자료 목록(designingbuildings, wttw, smarthistory 제목)', found: '근접', result: '시그램 빌딩의 덧붙인 I형강 멀리언은 구조를 나타내는 장식이다(기억). 드러난 뼈대가 아니므로 반례가 아니라, 두 형식 사이의 셋째 값(구조를 흉내 낸 장식)을 보여 준다', claims: ['C28'] },
  { pair: '매스:중정 두르기 | 매스:흩어 놓기', from: '#136 재판정 불가', why: '흩은 탑은 빈 땅을 두르지 못한다', searched: '탑으로 둘러싼 중정 사례 목록(Walden 7, 중정형 사회주택 모음)', found: '근접', result: '월든 7(1975)은 탑 여럿이 붙어 안뜰을 두르지만 탑이 떨어져 있지 않다(기억). 흩어 놓기의 15 m 틈을 지키며 두른 예는 못 찾았다', claims: ['C29'] },
  { pair: '입면:온 유리 | 입면:줄어드는 창', from: '#136 재판정 불가', why: '층마다 유리가 가득 차 줄일 창이 없다', searched: '프릿(점 인쇄) 유리 건물 모음(archello), 프릿 유리 기사 목록', found: '후보', result: '위로 갈수록 프릿 밀도를 올린 온 유리 면은 "보이는 창" 이 줄어드는 차례로 읽힐 수 있다(기억, 사례 이름 미확인). 반례가 되려면 줄어드는 창을 "구멍" 이 아니라 "비치는 넓이" 로 읽어야 한다', claims: ['C29'] },
];
check('반례 찾기 다섯 이상, 외피 튜브 포함', true, COUNTER.length >= 5 && COUNTER.some((c) => c.pair.includes('외피 튜브')));
check('#136 재판정 불가 35', 35, REJ_IMP.length);

// ---------- results.json ----------
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  note: '#149 조합 판정 v1. 생성: gen.mjs. blind = 눈 가린 시험(판정자 A·B), pipeline = 칸→구간 흐름, overrides = D-229 꼴 덮어쓰기 줄, counter = 반례 찾기.',
  split: { seed: SEED, quota: QUOTA, pool: POOL.length, poolCount, picked: PICK.length },
  hashes: HASH,
  blind: { scoreA: SA, scoreB: SB, byStratumA: BA, byStratumB: BB, weightedA: WA, weightedB: WB, interJudge: IJ, consensus: CS, rows: ROWS },
  overrides: OVR,
  pipeline: PL,
  counter: COUNTER,
  checks,
}, (k, v) => (v === Infinity ? 'inf' : v === -Infinity ? '-inf' : v), 1));

// ---------- 도판 ----------
const box = (x, y, w, h, role = 'mass') => ({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role });
const tx = (x, y, text, size = 's', anchor) => ({ kind: 'text', at: [x, y], text, size, ...(anchor ? { anchor } : {}) });
const arr = (a, b, role = 'note') => ({ kind: 'arrow', points: [a, b], role });

const F1 = {
  id: 'F1', view: 'diagram', wide: true, flow: true,
  caption: `그림 1. 눈을 가린 방법. (a) 칸 쪽은 12-26 에 커밋된 #136 의 칸 표를 한 글자도 고치지 않고 쓴다. 이 짝들의 답은 그때 없었다. (b) 짝은 판정이 없는 빈 짝 ${POOL.length} 에서 고른다. 칸 계산이 할 말이 있는 짝(막음 ${poolCount.막음} · 조건부 ${poolCount.조건부} · 맞물림 ${poolCount.맞물림})은 모두 넣고, 상관없다 ${poolCount.상관없다} 에서 ${QUOTA.상관없다} 을 해시 차례로 뽑아 ${PICK.length} 짝이다. (c) 답 매기는 쪽은 도구도 파일도 없는 새 프로세스 둘(A·B)이다. 형식 이름과 원래 보고서의 액션 문장, 네 값의 뜻만 받았다. (d) 답 파일의 해시를 적은 뒤에 칸 계산을 돌려 견주었다 [C1, C3, C4, C10].`,
  panels: [
    { title: '칸 쪽(고정)', width: 12, height: 10, shapes: [box(1, 1, 10, 8, 'mass'), tx(6, 7.2, '#136 칸 27', 'l'), tx(6, 5.4, '형식 61 의 정함·필요'), tx(6, 3.8, '12-26 커밋'), tx(6, 2.2, '이번 답을 못 봄')] },
    { title: '짝 고르기', width: 12, height: 10, shapes: [box(1, 1, 10, 8, 'zone'), tx(6, 7.2, `빈 짝 ${POOL.length}`, 'l'), tx(6, 5.4, `막음·조건부·맞물림 ${poolCount.막음 + poolCount.조건부 + poolCount.맞물림}`), tx(6, 3.8, `+ 상관없다 ${QUOTA.상관없다}`), tx(6, 2.2, `= ${PICK.length} 짝, 시드 "149|"`)] },
    { title: '답 쪽(A·B)', width: 12, height: 10, shapes: [box(1, 1, 10, 8, 'mass'), tx(6, 7.2, '새 프로세스 둘', 'l'), tx(6, 5.4, '도구·파일 없음'), tx(6, 3.8, '이름 + 액션 문장'), tx(6, 2.2, '네 값과 근거 종류')] },
    { title: '해시 뒤 채점', width: 12, height: 10, shapes: [box(1, 1, 10, 8, 'zone'), tx(6, 7.2, 'sha256 기록', 'l'), tx(6, 5.4, '08:19 답 저장'), tx(6, 3.8, '08:19 칸 계산'), tx(6, 2.2, '맞힘 표')] },
  ],
};

const bars = [
  ['#136 시험 짝(답을 읽음)', t136.agree, t136.n, 'ghost'],
  ['#136 빈 짝 스물(손 확인)', c136.agree, c136.n, 'ghost'],
  ['눈 가림 A · 네 값', SA.agree, SA.n, 'zone'],
  ['눈 가림 B · 네 값', SB.agree, SB.n, 'zone'],
  ['눈 가림 A · 선다/안 선다', SA.agree2, SA.n, 'mass'],
  ['눈 가림 B · 선다/안 선다', SB.agree2, SB.n, 'mass'],
];
const F2 = {
  id: 'F2', view: 'diagram', wide: true, width: 34, height: 15,
  caption: `그림 2. 맞힘을 견준다. 막대 길이가 맞힌 비율이고 오른쪽 글이 맞힘/짝 수다. 옅은 막대 둘은 #136 의 점수(칸을 적은 쪽이 답을 미리 읽은 시험 짝 ${t136.agree}/${t136.n}, 빈 짝 스물의 손 확인 ${c136.agree}/${c136.n}), 파란 막대는 눈을 가린 점수(네 값 그대로 A ${SA.agree}/${SA.n}, B ${SB.agree}/${SB.n}), 회색 막대는 "선다(가능·조건부) / 안 선다(불가)" 두 값으로 줄인 점수다. 눈을 가리자 맞힘이 ${pct(t136.agree, t136.n)} 에서 ${pct(SA.agree, SA.n)}~${pct(SB.agree, SB.n)} 로 내려갔다 [C2, C5, C6].`,
  shapes: [
    ...bars.flatMap(([label, a, n, role], i) => {
      const y = 13 - i * 2.2, w = (a / n) * 18;
      return [tx(10.5, y + 0.3, label, 's', 'end'), box(11, y, w, 1.2, role), tx(11 + w + 0.4, y + 0.3, `${a}/${n} (${pct(a, n)})`, 's', 'start')];
    }),
    { kind: 'polyline', points: [[11, 0.2], [11, 14.6]], role: 'axis' },
    { kind: 'polyline', points: [[29, 0.2], [29, 14.6]], role: 'grid' },
    tx(29, 0.4, '100%', 's', 'middle'),
  ],
};

const strata = ['막음', '조건부', '맞물림', '상관없다'];
const F3 = {
  id: 'F3', view: 'diagram', wide: true, width: 34, height: 14,
  caption: `그림 3. 칸 계산이 낸 값(층)마다 눈 가린 맞힘. 줄마다 위 막대가 판정자 A, 아래가 B 다. 칸 계산이 "막음" 을 낸 짝 ${blockRows.length} 에서 손이 불가라고 한 것은 A ${BA.막음.agree}, B ${BB.막음.agree} 뿐이다. 나머지는 손이 가능이나 조건부라 했다. 그 가운데 ${sprofile.length} 짝이 "층 윤곽이 위로 가며" 칸 하나에서 막혔다. 반대로 칸 계산이 "함께(맞물림)" 를 낸 짝은 거의 다 맞혔다. "상관없다" 열둘 가운데 넷은 손이 조건부를 주었다(계산이 느슨한 쪽) [C7, C8, C9].`,
  shapes: strata.flatMap((s, i) => {
    const y = 11.5 - i * 3.2, a = BA[s], b = BB[s];
    const wa = (a.agree / a.n) * 18, wb = (b.agree / b.n) * 18;
    return [tx(10.5, y - 0.2, `${s} (${a.n})`, 's', 'end'), box(11, y, Math.max(wa, 0.05), 1, 'zone'), tx(11 + wa + 0.4, y + 0.15, `A ${a.agree}/${a.n}`, 's', 'start'), box(11, y - 1.3, Math.max(wb, 0.05), 1, 'mass'), tx(11 + wb + 0.4, y - 1.15, `B ${b.agree}/${b.n}`, 's', 'start')];
  }).concat([{ kind: 'polyline', points: [[11, 0.2], [11, 13.6]], role: 'axis' }, { kind: 'polyline', points: [[29, 0.2], [29, 13.6]], role: 'grid' }, tx(29, 0.4, '100%', 's', 'middle')]),
};

const F4 = {
  id: 'F4', view: 'diagram', wide: true, width: 42, height: 16,
  caption: `그림 4. 두 계산을 이은 흐름. 칸 계산(왼쪽)이 막음이나 조건부를 내면 어긋난 칸을 본다. 그 칸을 치수 하나로 옮기는 법이 적혀 있으면 구간 풀기(가운데)로 넘기고, 다른 형식을 더해야 풀리면 이산 풀이로 칸 계산에 남긴다(D-232). 구간 풀기의 값은 판정 네 값으로 옮기고, 비면 지렛대에서 고칠 방법을 뽑는다(D-231). 이번에 옮기는 법을 적은 61 형식 안의 짝 ${inner.length}: 칸이 막은 ${blockedIn.length} 짝은 조건부 ${blockedOut.조건부} · 미정 ${blockedOut.미정} · 이산 ${blockedOut['조건부(이산)']} 이 되었고, 칸이 조건부라 한 둘은 구간에서도 조건부였다 [C11, C12].`,
  shapes: [
    box(0.5, 6, 8, 4.5, 'mass'), tx(4.5, 9.2, '칸 계산', 'l'), tx(4.5, 7.6, `막음 ${blockedIn.length} · 조건부 2`),
    { kind: 'polyline', points: [[8.5, 8.25], [10, 8.25]], role: 'note' }, tx(4.5, 5.2, '어긋난 칸을 본다'),
    box(11.5, 11, 9, 4, 'zone'), tx(16, 13.6, '치수로 옮김', 'l'), tx(16, 12, `${inner.length - 1} 짝`),
    box(11.5, 1.5, 9, 4, 'mass'), tx(16, 4.1, '다른 형식 더함', 'l'), tx(16, 2.5, '이산 1 (깊은 창)'),
    arr([10, 8.25], [11.5, 13]), arr([10, 8.25], [11.5, 3.5]),
    arr([20.5, 13], [23.5, 13]), box(23.5, 11, 6, 4, 'zone'), tx(26.5, 13.6, '구간 풀기', 'l'), tx(26.5, 12, 'D-230'),
    arr([29.5, 13.6], [31, 14.2]), tx(31.2, 14.2, `조건부 ${inner.filter((x) => x.path === '구간' && x.verdict === '조건부').length}`, 's', 'start'),
    arr([29.5, 12.4], [31, 11.4]), tx(31.2, 11.2, `미정 ${inner.filter((x) => x.verdict === '미정').length} → 고칠 방법`, 's', 'start'),
    arr([20.5, 3.5], [31, 3.5]), tx(31.2, 3.3, '조건부(이산)', 's', 'start'),
  ],
};

// 그림 5: 구간 막대. 줄마다 자기 축척
const IV = [...inner.filter((x) => x.path === '구간'), ...ext];
const ivRows = IV.map((x) => {
  const src = x.key.startsWith('구조:') || x.key.startsWith('계단:') || x.key.startsWith('매스:판상형') ? 'ext' : 'in';
  return { ...x, src };
});
const pairsBars = Object.fromEntries([...Object.entries((await import('./pipeline.mjs')).TRANS).filter(([, t]) => t.bars).map(([k, t]) => [k, t.bars]), ...(await import('./pipeline.mjs')).EXT.map((e) => [e.key, e.bars])]);
const F5 = {
  id: 'F5', view: 'diagram', wide: true, width: 40, height: ivRows.length * 2.4 + 1,
  caption: `그림 5. 구간 풀기로 넘긴 짝 ${ivRows.length}. 줄마다 자기 축척이다(왼쪽 끝 0, 오른쪽 끝은 줄에서 가장 큰 끝 값의 1.25 배). 오른쪽 끝까지 닿은 막대는 그쪽 끝이 없다는 뜻이다. 회색 막대가 형식 하나가 허용하는 구간, 파란 칸이 둘이 겹쳐 남은 구간이고, 비면 겹친 칸이 없다. 오른쪽 글이 판정이다. 위 ${inner.filter((x) => x.path === '구간').length} 줄은 61 형식 안의 짝, 아래 셋은 61 형식 밖(#135 외피 튜브 × 띠창, #137 P3·P7)이다. 끝 값은 대부분 어림이라, 빈 셋도 불가가 아니라 미정이다(D-230) [C11, C12, C13, C20~C26].`,
  shapes: ivRows.flatMap((x, i) => {
    const y = (ivRows.length - i) * 2.4 - 1.2;
    const bs = pairsBars[x.key];
    const fin = (v) => Number.isFinite(v);
    const vals = bs.flatMap((b) => [b.lo.v, b.hi.v]).filter(fin);
    const R = Math.max(...vals) * 1.25;
    const X = (v) => 15 + (Math.min(Math.max(v, 0), R) / R) * 16;
    const out = [tx(14.5, y - 0.15, pn(x.key), 's', 'end')];
    bs.forEach((b, j) => {
      const lo = fin(b.lo.v) ? b.lo.v : 0, hi = fin(b.hi.v) ? b.hi.v : R;
      out.push(box(X(lo), y + (j === 0 ? 0.15 : -0.65), Math.max(X(hi) - X(lo), 0.25), 0.45, 'mass'));
    });
    if (x.width >= 0) out.push(box(X(x.lo), y - 0.75, Math.max(X(x.hi) - X(x.lo), 0.08), 1.45, 'zone'));
    out.push(tx(31.6, y - 0.15, `${x.verdict} ${x.width >= 0 ? `${x.lo}~${x.hi}` : `틈 ${-x.width}`}`, 's', 'start'));
    return out;
  }).concat([{ kind: 'polyline', points: [[15, 0.2], [15, ivRows.length * 2.4 + 0.6]], role: 'axis' }, { kind: 'polyline', points: [[0.5, 3 * 2.4 + 0.1], [39.5, 3 * 2.4 + 0.1]], role: 'grid' }]),
};

// 그림 6: P3 고친 전후 단면(지하 1층)
const sec = (title, beamD, label) => {
  const H = 2.7 + beamD;
  return {
    title, width: 6, height: 5.2, shapes: [
      box(0.5, 0.8, 5, 0.2, 'cut'), box(0.5, H + 0.8, 5, 0.2, 'cut'),
      ...(beamD > 0.3 ? [box(2.6, H + 0.8 - beamD, 0.8, beamD, 'cut')] : []),
      { kind: 'polyline', points: [[0.3, 4.0], [5.7, 4.0]], role: 'accent', label: '계단 한 단 3.0', labelAt: [3, 4.6] },
      { kind: 'dim', points: [[1.2, 1.0], [1.2, 3.7]], offset: 0.4, text: '2.7' },
      { kind: 'dim', points: [[4.8, 1.0], [4.8, H + 1.0]], offset: -0.4, text: label },
    ],
  };
};
const F6 = {
  id: 'F6', view: 'section', flow: true,
  caption: `그림 6. 막혔다가 풀린 짝 하나: 참 없는 곧은 계단 × 지하 주차 층(#137 P3). 층높이를 바닥판 윗면에서 잰 단면이다. (a) 보(8.1 m 칸, l/18.5 = 0.44 m)를 두면 맑은 높이 2.7 에 보를 더한 3.14 m 가 계단 한 단의 3.0 m 를 넘는다. 틈 0.138 m, 끝 값에 2차자료가 있어 미정이다. (b) 고칠 방법 가운데 "보 대신 무량판(l/30 = 0.27 m)" 을 넣으면 2.97 m 로 3.0 아래에 든다. 남은 폭 0.03 m 는 시공 오차 0.05 보다 작아 빠듯함, 곧 조건부이되 한 번의 오차로 깨질 수 있다. 판 두께는 그림에서 줄였다 [C13, C16, C17].`,
  panels: [sec('보 l/18.5 → 미정', 0.438, '3.14'), sec('무량판 l/30 → 빠듯함', 0.27, '2.97')],
};

const figures = [F1, F2, F3, F4, F5, F6];

// ---------- 주장 ----------
const S = [
  { id: 'S1', title: '저장소: #136 조합 판정 시험 v0 (combo.mjs, judge.mjs, split.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-26-combination-test', kind: '해설' },
  { id: 'S2', title: '저장소: #137 조건 풀기 시험 v0 (interval.mjs, pairs.mjs, results.json, data.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-26-interval-solving', kind: '해설' },
  { id: 'S3', title: '저장소: #135 구조 형식 v0 (표 3 방식 × 형식 짝)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-26-structural-systems', kind: '해설' },
  { id: 'S4', title: '저장소: #97~#101 형식 보고서의 액션 문장(forms.mjs SENTENCES), #124 merge.mjs 로 읽음', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-25-form-overlap-merge', kind: '해설' },
  { id: 'S5', title: '이 보고서의 계산과 답 파일: split.mjs, prompt.mjs, blind/judgeA.json, blind/judgeB.json, blind/hashes.json, blind.mjs, pipeline.mjs, results.json', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-149-combination-v1/research/reports/2026-12-27-combination-v1', kind: '해설' },
  { id: 'S6', title: 'ADR-0071 손 판정은 근거와 함께 덮어쓰고, 어림값으로는 불가를 내지 않는다(제안)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0071-judgement-and-interval-records.md', kind: '표준' },
  { id: 'S7', title: '검색 결과 목록(제목만): 네플라 "법제처 유권해석 — 높이가 3미터를 넘는 계단 … 계단참의 유효너비 산정기준(제15조)"', url: 'https://www.nepla.ai/wiki/국토와-건설-부동산/건설-건축-주거환경/-유권해석-건축물의-피난-방화구조-등의-기준에-관한-규칙-제15조-계단의-설치기준-3wo9q4w0o8lp', kind: '해설' },
  { id: 'S8', title: '검색 결과 목록(제목만): 네플라 "유권해석 주택건설기준 등에 관한 규칙 제6조의2 주차장의 구조 및 설비"', url: 'https://www.nepla.ai/wiki/주택과-임대차/주택-집합건물/-유권해석-주택건설기준-등에-관한-규칙-제6조의2-주차장의-구조-및-설비-j3wnkow2p8y6', kind: '해설' },
  { id: 'S9', title: '검색 결과 목록(제목만): "Handicap accessible construction utilizing ramps connecting building levels seperated by half story height" (Justia 특허)', url: 'https://patents.justia.com/patent/20030140580', kind: '원전' },
  { id: 'S10', title: '검색 결과 목록(제목만): Tube (structure), Tube structural system, AISC Standard Oil of Indiana 구조 자료', url: 'https://www.designingbuildings.co.uk/wiki/Tube_structural_system', kind: '해설' },
  { id: 'S11', title: '검색 결과 목록(제목만): Seagram Building (designingbuildings, wttw, smarthistory)', url: 'https://www.designingbuildings.co.uk/wiki/Seagram_Building', kind: '해설' },
  { id: 'S12', title: '검색 결과 목록(제목만): Walden 7, 중정을 두른 사회주택 모음, 프릿 유리 건물 모음(archello)', url: 'https://archello.com/news/10-public-and-institutional-buildings-with-ceramic-frit-glazing', kind: '해설' },
  { id: 'S13', title: '어림과 기억(출처 없음)', url: '', kind: '해설' },
];
const C = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? '이 카드(파일을 열어 확인)' : '' });
const claims = [
  C('C1', '칸 쪽은 #136 combo.mjs 의 칸 27 과 형식 61 의 정함·필요를 고치지 않고 불러 썼다. 그 표는 12-26 에 커밋되었고 이번 56 짝의 답은 그 뒤에 만들어졌다.', 'S1', 'combo.mjs SLOTS·FORMS, blind.mjs import', '원문확인'),
  C('C2', `#136 의 점수는 시험 짝 ${t136.agree}/${t136.n}, 빈 짝 스물의 손 확인은 맞음 13 · 틀림 5 · 미정 2 였다.`, 'S1', 'results.json matrix.test, judge.mjs CHECK20', '원문확인'),
  C('C3', `#124 표 1830 짝 가운데 판정이 없는 빈 짝은 #136 이 손으로 본 스물을 빼면 ${POOL.length} 이고, 칸 계산 값으로 막음 ${poolCount.막음} · 조건부 ${poolCount.조건부} · 맞물림 ${poolCount.맞물림} · 상관없다 ${poolCount.상관없다} 이다.`, 'S5', 'split.mjs poolCount, results.json split', '원문확인'),
  C('C4', `판정자 A·B 는 도구 없이(--tools "") 따로 돌린 새 프로세스이고, 받은 글은 prompt.txt 하나(형식 ${new Set(PICK.flatMap((p) => p.pair)).size} 의 이름과 액션 문장, 네 값의 뜻, 짝 ${PICK.length})다. 출력에 적힌 모델은 ${JUDGES[0].model.join(', ')} 이다.`, 'S5', 'prompt.mjs, blind/judgeA.json model', '원문확인'),
  C('C5', `판정자 A 의 맞힘은 네 값 ${SA.agree}/${SA.n}, 두 값 ${SA.agree2}/${SA.n} 이고, 틀린 ${SA.n - SA.agree} 가운데 계산이 더 엄한 쪽이 ${SA.strict}, 더 느슨한 쪽이 ${SA.loose} 다.`, 'S5', 'results.json blind.scoreA', '원문확인'),
  C('C6', `판정자 B 의 맞힘은 네 값 ${SB.agree}/${SB.n}, 두 값 ${SB.agree2}/${SB.n} 이고, 엄한 쪽 ${SB.strict}, 느슨한 쪽 ${SB.loose} 다. 두 판정자는 ${IJ.same}/${IJ.n} 에서 같은 값을 주었다(카파 ${IJ.kappa}).`, 'S5', 'results.json blind.scoreB, interJudge', '원문확인'),
  C('C7', `칸 계산이 막음을 낸 ${blockRows.length} 짝에서 손이 불가라 한 것은 A ${BA.막음.agree}, B ${BB.막음.agree} 이고, ${sprofile.length} 짝이 "층 윤곽이 위로 가며"(s_profile) 칸에서 막혔으며 그 가운데 ${sprofStand} 짝은 두 판정자 모두 불가를 주지 않았다.`, 'S5', 'results.json blind.byStratumA·B, rows[].clash', '원문확인'),
  C('C8', `맞물림 층은 A ${BA.맞물림.agree}/${BA.맞물림.n}, B ${BB.맞물림.agree}/${BB.맞물림.n}, 상관없다 층은 둘 다 ${BA.상관없다.agree}/${BA.상관없다.n} 맞혔다. 층 크기로 무게를 주어 빈 짝 전체로 넓히면 A ${WA}, B ${WB} 다.`, 'S5', 'results.json blind.weightedA·B', '원문확인'),
  C('C9', '판정자 A 는 "쌓기는 단위의 수직 반복을, 비틀기는 단위의 회전각을 정하므로" 둘 다 읽힌다고 적었다(단면:쌓기 × 매스:비틀기, 가능).', 'S5', 'blind/judgeA.json n=4', '원문확인', '쌓기는 단위의 수직 반복을, 비틀기는 단위의 회전각을 정하므로'),
  C('C10', `답 파일의 sha256 은 A ${HASH['judgeA.json'].slice(0, 12)}…, B ${HASH['judgeB.json'].slice(0, 12)}… 이고, 저장(08:19:25) 뒤에 채점 파일(08:19:41)이 처음 만들어졌다.`, 'S5', 'blind/hashes.json', '원문확인'),
  C('C11', `흐름에 넣은 61 형식 안의 짝 ${inner.length}: 칸이 막은 ${blockedIn.length} 은 조건부 ${blockedOut.조건부} · 미정 ${blockedOut.미정} · 이산 조건부 ${blockedOut['조건부(이산)']} 이 되었고, 칸이 조건부라 한 둘은 구간에서도 조건부(남은 폭 0.95, 0.6)였다. 표 1830 전체에서 칸이 막은 짝은 ${totalBlocked} 이다.`, 'S5', 'pipeline.mjs runAll, results.json pipeline.inner', '원문확인'),
  C('C12', '61 형식 밖의 셋: 외피 튜브 × 띠창은 0.4~1.0 m 가 남아 조건부(끝 값 모두 추정), P3·P7 은 #137 과 같이 미정(틈 0.138, 2.6)이다.', 'S5', 'results.json pipeline.ext', '원문확인'),
  C('C13', 'P3 에서 보를 무량판(l/30)으로 바꾸면 아래끝이 2.97 m 가 되어 위끝 3.0 과 0.03 m 를 남기고, 허용 오차 0.05 보다 좁아 빠듯함이다.', 'S5', 'results.json pipeline.p3Flat', '원문확인'),
  C('C14', '#135 표 3 은 외피 튜브 × 띠창을 "외피 기둥 1~3 m 마다 띠가 끊긴다. 띠를 이으면 외피가 관이 아니다" 라는 까닭으로 불가라 했다.', 'S3', 'structural-systems 계산 파일 표 3 "입면:띠창" 행 T', '원문확인', '외피 기둥 1~3 m 마다 띠가 끊긴다'),
  C('C15', `#136 은 #124 의 막음 55 를 다시 판정해 불가 ${REJ_IMP.length} 을 냈다.`, 'S1', 'judge.mjs REJUDGE', '원문확인'),
  C('C16', '높이 3 m 를 넘는 계단에 계단참을 두라는 규정이 「건축물의 피난·방화구조 등의 기준에 관한 규칙」 제15조 소관이라는 것은 법제처 유권해석 제목에서 확인했다. 조문 본문은 열지 못했다.', 'S7', '검색 결과 제목', '2차자료'),
  C('C17', '지하주차장 높이 규정은 「주택건설기준 등에 관한 규칙」 제6조의2(주차장의 구조 및 설비)에 있다는 단서를 유권해석 제목에서 얻었다. 2.7 m 라는 값과 적용 범위는 열지 못해 #137 의 2차자료 등급 그대로다.', 'S8', '검색 결과 제목', '2차자료'),
  C('C18', '#137 은 P3 의 묶는 끝(2.7 m, 3.0 m)과 P7 의 묶는 끝(판상형 동 깊이 14 m)을 각각 2차자료·추정으로 적었다.', 'S2', 'data.json C5·C15·C22', '원문확인'),
  C('C19', '#97~#101 의 액션 문장에는 수가 들어 있다: 차양 켜 "열린 비율 0.6", 이중 외피 "0.8 m", 발코니 켜 "1.5 m", 벌리기 "4 m", 흩어 놓기 "15 m".', 'S4', 'forms.mjs SENTENCES', '원문확인'),
  C('C20', '기둥 반 폭 0.3 m 와 창틀 여유 0.1 m 를 더한 0.4 m 를 "기둥에 끊기지 않는 최소 떨어짐" 으로 어림했다.', 'S13', '', '추정'),
  C('C21', '면 앞 기둥이 면의 차례로 읽히는 거리 1.5 m, 열린 모서리로 읽히는 최소 내민 길이 1.5 m 는 어림이다.', 'S13', '', '추정'),
  C('C22', '판 내민 길이를 판 두께(#135 의 가장 얇은 0.21 m)의 10 배인 2.1 m 까지로 어림했다(#137 N6 의 꼴).', 'S13', '', '추정'),
  C('C23', '외피 튜브의 기둥이 유리면 안쪽 1.0 m 까지 물려도 외피 관으로 일한다고 어림했다.', 'S13', '', '추정'),
  C('C24', '선큰이 빛을 받는 최소 폭 2.0 m, 예시 대지의 몸통-경계 여유 5.0 m 는 어림이다.', 'S13', '', '추정'),
  C('C25', '액션 문장의 수(0.8 m, 1.5 m)는 정의의 예시 값이지 한계가 아니라고 보아 끝 값의 종류를 어림으로 두었다.', 'S13', '', '추정'),
  C('C26', '벌리기 4 m 와 흩어 놓기 15 m 도 같은 까닭으로 어림 끝 값이다. 그래서 둘이 떨어져도 불가가 아니라 미정이다.', 'S13', '', '추정'),
  C('C27', '반 층 차로 갈린 레벨을 경사로로 잇는 건축 구성이 특허로 나와 있다(제목 확인). 계단과 함께 두었는지는 읽지 못했다.', 'S9', '검색 결과 제목', '2차자료'),
  C('C28', '시그램 빌딩(1958)의 바깥 I형강 멀리언은 구조가 아니라 구조를 나타내는 덧붙임이다.', 'S11', '기억(검색 목록은 제목만)', '추정'),
  C('C29', '월든 7(1975)은 붙은 탑들이 안뜰을 두르고, 위로 갈수록 프릿 밀도를 바꾼 유리면 건물이 있다는 것은 기억이다. 이름과 쪽을 확인하지 못했다.', 'S12', '기억(검색 목록은 제목만)', '추정'),
  C('C30', '외피 튜브의 기둥을 유리 뒤로 물려 띠창을 이은 지어진 예는 찾지 못했다. 찾은 곳은 S10 의 목록이고 본문은 열지 못했다.', 'S10', '검색 결과 제목', '추정'),
  C('C31', `두 판정자가 같은 값을 주고 그 값이 계산과 다른 짝은 ${OVR.length} 이고, 근거 종류는 ${Object.entries(ovrKinds).map(([k, v]) => `${k} ${v}`).join(' · ')} 이다.`, 'S5', 'results.json overrides', '원문확인'),
];
const gradeCount = claims.reduce((o, c) => ((o[c.grade] = (o[c.grade] || 0) + 1), o), {});
check('주장 등급 셋만', true, claims.every((c) => ['원문확인', '2차자료', '추정'].includes(c.grade)));

// ---------- 표 ----------
const tScore = {
  caption: '표 1. 맞힘 표. 네 값 = 손 값과 계산 값이 같음(함께↔가능, 조건부↔조건부, 막음↔불가). 두 값 = 선다(가능·조건부)/안 선다(불가)만 견줌. 엄함 = 계산이 손보다 더 막음, 느슨함 = 계산이 손보다 더 엶',
  head: ['시험', '짝', '네 값', '두 값', '엄함', '느슨함'],
  rows: [
    ['#136 시험 짝(칸 쪽이 답을 읽음)', '128', `${t136.agree} (${pct(t136.agree, t136.n)})`, '-', '4', '0'],
    ['#136 빈 짝 스물(같은 사람이 손 확인)', '18(미정 2 뺌)', `13 (${pct(13, 18)})`, '-', '5', '0'],
    ['눈 가림 · 판정자 A', `${SA.n}`, `${SA.agree} (${pct(SA.agree, SA.n)})`, `${SA.agree2} (${pct(SA.agree2, SA.n)})`, `${SA.strict}`, `${SA.loose}`],
    ['눈 가림 · 판정자 B', `${SB.n}`, `${SB.agree} (${pct(SB.agree, SB.n)})`, `${SB.agree2} (${pct(SB.agree2, SB.n)})`, `${SB.strict}`, `${SB.loose}`],
    ['눈 가림 · A·B 합의 짝만', `${CS.n}`, `${CS.agree} (${pct(CS.agree, CS.n)})`, `${CS.agree2} (${pct(CS.agree2, CS.n)})`, `${CS.strict}`, `${CS.loose}`],
  ],
};
const tPipe = {
  caption: '표 2. 칸 → 구간 흐름의 결과. 칸 = #136 칸 계산의 값과 어긋난 칸, 길 = 구간 / 이산, 남은 구간(m) 또는 틈, 고칠 방법은 비었을 때 지렛대에서 뽑은 것',
  head: ['짝', '칸', '길', '치수', '판정', '남은 구간 / 고칠 방법'],
  rows: [...inner, ...ext].map((x) => [pn(x.key), `${x.slot}${x.clash.length ? ` (${x.clash.join(', ')})` : ''}`, x.path, x.dim || '-', x.verdict, x.path === '이산' ? x.fixText : x.width >= 0 ? `${x.lo}~${x.hi} (폭 ${x.width})` : `틈 ${-x.width}: ${(x.fixes || []).map((f) => f.labels.join(' + ')).join(' / ')}`]),
};
const tOvr = {
  caption: `표 3. 덮어쓰기 줄 ${OVR.length}(D-229 꼴). 두 판정자가 같은 값을 주었고 그 값이 칸 계산과 다른 짝이다. 줄마다 짝 · 범위 · 값 · 근거 종류 · 근거 · 그때의 계산 값 · 날짜(2026-12-27) · 판정자(A·B 합의). 근거 글은 판정자 A 의 것을 줄였다`,
  head: ['짝', '범위', '값', '근거 종류', '근거', '그때 계산'],
  rows: OVR.map((o) => [pn(o.pair), o.range, o.value, o.basisKind, o.basis.length > 90 ? o.basis.slice(0, 88) + '…' : o.basis, `${o.compThen}${o.compSlots.length ? ` (${o.compSlots.join(', ')})` : ''}`]),
};
const tCounter = {
  caption: '표 4. 불가 다섯의 반례 찾기. 찾은 곳은 웹 검색 목록이고 본문은 열지 못했다(부록 B). 결과: 못 찾음 / 근접(반례는 아니나 정의를 다시 볼 거리) / 후보(확인하면 불가를 미정으로 내릴 수 있음)',
  head: ['짝', '어디서 불가', '불가의 까닭', '찾은 곳', '결과', '읽은 것'],
  rows: COUNTER.map((c) => [pn(c.pair), c.from, c.why, c.searched, c.found, c.result]),
};
const tEnds = {
  caption: '표 5. #137 에서 미정으로 남은 끝 값의 확인. 원문(법제처)은 열지 못했다',
  head: ['짝', '끝 값', '#137 등급', '이번에 얻은 것', '이번 등급', '판정'],
  rows: [
    ['곧은 계단 × 지하 층높이(P3)', '계단 한 단 3.0 m', '2차자료', '제15조 소관임을 유권해석 제목으로 확인', '2차자료', '미정 그대로'],
    ['', '맑은 높이 2.7 m', '2차자료', '주택건설기준 등에 관한 규칙 제6조의2 라는 위치 단서', '2차자료', ''],
    ['양쪽 주차 × 동 깊이(P7)', '동 깊이 위끝 14 m', '추정', '찾지 못함(법이 아니라 사례 값이라 조문이 없다)', '추정', '미정 그대로'],
  ],
};

// ---------- data.json ----------
const data = {
  id: 'R-2026-12-27-combination-v1',
  title: '조합 판정 v1: 눈을 가린 시험, 칸 계산과 구간 풀기 잇기, 불가의 반례 찾기',
  date: '2026-12-27', dept: 'research', issue: 149,
  summary: [
    `눈을 가리니 칸 계산의 맞힘이 #136 의 ${pct(t136.agree, t136.n)} 에서 ${pct(SA.agree, SA.n)}~${pct(SB.agree, SB.n)}(네 값, 새 빈 짝 ${PICK.length}, 판정자 둘) 로 내려갔다. 틀림은 거의 다 계산이 더 막은 쪽이다.`,
    `칸이 막은 짝 ${blockRows.length} 가운데 손이 불가라 한 것은 ${BA.막음.agree}~${BB.막음.agree} 뿐이고, 절반 넘게(${sprofile.length}) "층 윤곽" 칸 하나에서 막혔다. 맞물림·상관없다 쪽은 잘 맞았다.`,
    `칸 → 구간 흐름: 칸이 막은 일곱을 치수로 옮기니 조건부 4 · 미정 2 · 이산 1, 불가 0. #135 의 외피 튜브 × 띠창도 구간에서는 조건부(끝 값 추정)다.`,
    `불가 다섯의 반례 찾기: 지어진 반례 확정 0, 후보 2, 근접 2, 못 찾음 1(외피 튜브). 법제처·위키백과는 접속 불가라 #137 의 끝 값 둘은 원문으로 굳히지 못했다.`,
    `주장 ${claims.length}: 원문확인 ${gradeCount.원문확인} / 2차자료 ${gradeCount['2차자료']} / 추정 ${gradeCount.추정}. 결정 요청 셋(가장 중요: 칸 계산의 막음을 불가가 아니라 "손 확인이 필요한 미정" 으로 낸다).`,
  ],
  abstract: `#136 의 칸 계산은 시험 짝 128 가운데 124 를 맞혔지만, 칸을 적은 쪽이 답을 미리 읽어 점수가 위로 치우쳤다. 이 보고서는 칸 쪽과 답 쪽을 갈라 다시 쟀다. 칸 쪽은 12-26 에 커밋된 칸 표를 그대로 쓰고, 답 쪽은 도구도 파일도 없는 새 프로세스 둘이 형식 이름과 액션 문장만 보고 판정 네 값을 매겼다. 짝은 판정이 없던 빈 짝에서 고른 ${PICK.length} 이고, 답의 해시를 적은 뒤에 계산과 견주었다. 맞힘은 네 값으로 ${SA.agree}/${SA.n}, ${SB.agree}/${SB.n}, 선다/안 선다 두 값으로 ${SA.agree2}/${SA.n}, ${SB.agree2}/${SB.n} 이었다. 틀림은 대부분 칸이 막았는데 손은 선다고 본 짝이고, 그 절반 넘게가 "층 윤곽" 칸 하나에서 나왔다. 칸 계산의 막음은 판정이라기보다 "여기를 보라" 는 신호에 가깝다. 다음으로 칸 계산이 막은 짝을 구간 풀기에 넘기는 흐름을 하나 만들었다. 치수로 옮길 수 있는 일곱 가운데 넷이 조건부로 풀렸고 둘은 미정, 하나는 다른 형식을 더하는 이산 풀이였으며 불가는 없었다. #135 가 불가라 한 외피 튜브 × 띠창도 기둥을 유리 뒤로 물리면 구간이 남는다. 불가 다섯의 반례는 웹 검색 목록에서 후보 둘과 근접 둘을 얻었으나 본문을 열지 못해 확정한 것은 없다. 법령 원문도 열리지 않아 #137 의 끝 값 둘은 등급을 올리지 못했다.`,
  questions: [
    '칸을 적는 쪽과 답을 매기는 쪽을 나누면 칸 계산의 맞힘은 얼마인가.',
    '칸 계산이 막은 짝을 구간 풀기에 넘기면 몇이 조건부로 풀리나.',
    '불가로 남은 짝에 지어진 반례가 있나.',
  ],
  sections: [
    {
      title: '1. 눈을 가린 시험: 칸 쪽과 답 쪽을 나누는 법',
      body: [
        `**눈 가림**, 곧 칸을 적는 쪽이 답을 모르고 답을 매기는 쪽이 칸을 모르는 상태를 프로세스를 갈라 만들었다. 칸 쪽은 #136 의 칸 27 과 형식 61 의 정함·필요다. 12-26 에 커밋된 그대로 불러 썼고 한 글자도 고치지 않았다 [C1]. 그 표를 적을 때 이번 짝들의 답은 세상에 없었다.`,
        `짝은 손 판정이 없던 빈 짝에서 골랐다. #136 이 손으로 본 스물을 빼면 ${POOL.length} 이다. 칸 계산 값으로 나누면 막음 ${poolCount.막음}, 조건부 ${poolCount.조건부}, 맞물림 ${poolCount.맞물림}, 상관없다 ${poolCount.상관없다} 이다 [C3]. 계산이 무언가를 말하는 앞의 셋은 모두 넣고, 상관없다는 시드 "149|" 의 FNV-1a 해시 차례로 열둘만 뽑아 ${PICK.length} 짝을 만들었다. 층 이름은 답 쪽에 주지 않았고, 짝의 차례도 다른 시드로 섞었다.`,
        `답 쪽은 이 세션과 따로 돌린 새 프로세스 둘(판정자 A·B)이다. 도구가 없어 파일을 읽을 수 없고, 받은 것은 형식 이름, 원래 보고서(#97~#101)의 액션 문장, 네 값의 뜻, 짝 목록뿐이다 [C4]. 답 파일을 저장하자마자 sha256 을 적었고, 그 뒤에 칸 계산으로 채점했다 [C10, F1].`,
        { figure: 'F1' },
        { note: '판정 네 값(D-201)을 답 쪽에 준 글. 가능 = 같은 대상에서 둘 다 읽힌다. 조건부 = 자리·크기·켜·치수를 바꾸면 둘 다 선다. 불가 = 같은 대상에서 한 성질에 다른 값을 요구함을 보일 수 있다(드문 것은 불가가 아니다). 미정 = 증명도 예도 풀이도 없다.' },
      ],
    },
    {
      title: '2. 맞힘: 답을 안 보면 반쯤 맞는다',
      body: [
        `눈을 가린 맞힘은 네 값으로 A ${SA.agree}/${SA.n}, B ${SB.agree}/${SB.n} 이다. #136 의 ${t136.agree}/${t136.n} 과 견주면 절반 가까이 내려갔다 [C2, C5, C6, F2]. 선다/안 선다 두 값으로 줄여도 ${SA.agree2}/${SA.n}, ${SB.agree2}/${SB.n} 이다. #136 의 점수는 답을 읽고 칸을 맞춘 값이었다는 ADR-0071 의 걱정이 숫자로 확인된 셈이다.`,
        { figure: 'F2' },
        { table: tScore },
        `틀림의 방향은 #136 과 같다. 계산이 손보다 더 막은 것이 A ${SA.strict}, B ${SB.strict} 이고, 더 연 것은 ${SA.loose}, ${SB.loose} 이다 [C5, C6]. 우리 말로 바꾸면 칸 계산은 "안 된다" 를 너무 쉽게 말한다.`,
        `틀림은 한 층에 몰렸다. 칸이 막음을 낸 ${blockRows.length} 짝에서 손이 불가라 한 것은 A ${BA.막음.agree}, B ${BB.막음.agree} 뿐이다. 그 가운데 ${sprofile.length} 짝이 "층 윤곽이 위로 가며" 칸 하나에서 막혔다 [C7, F3]. 이 칸은 크기(그대로·줄어듦·커짐), 자리(옮김), 각(돌아감)을 한 줄의 값으로 두었다. 판정자는 이것을 서로 다른 성질로 읽었다: "쌓기는 단위의 수직 반복을, 비틀기는 회전각을 정한다" [C9]. 우리 해석으로는 칸이 거칠다. 한 성질이 아닌 셋을 한 칸에 넣어 막음이 늘었다.`,
        { figure: 'F3' },
        `칸이 "함께" 를 낸 쪽은 잘 맞았다. 맞물림은 ${BA.맞물림.agree}/${BA.맞물림.n}, ${BB.맞물림.agree}/${BB.맞물림.n} 이다. 상관없다 열둘 가운데 넷은 손이 조건부를 주었다. 예를 들어 엇갈려 쌓기 × 거울 대칭은 칸이 서로 건드리지 않는다고 보지만, 판정자는 묶음이 밀리면 한 대칭축이 어긋난다고 읽었다 [C8]. 빈 짝 전체로 넓혀 층 크기로 무게를 주면 ${WA}~${WB} 이고, 대부분 상관없다 층의 값이다.`,
        `두 판정자의 일치는 판정 자체가 믿을 만한지를 본다. ${IJ.same}/${IJ.n} 이 같았다(카파 ${IJ.kappa}) [C6]. 다만 두 판정자는 같은 모델이라 서로 독립된 두 사람이라고 할 수 없다. 높은 일치는 같은 버릇일 수 있다(부록 B).`,
      ],
    },
    {
      title: '3. 덮어쓰기 줄: 손 판정을 D-229 꼴로 옮긴다',
      body: [
        `손 판정이 계산과 다를 때 남기는 **덮어쓰기 줄**은 짝, 범위, 값, 근거 종류, 근거, 그때의 계산 값, 날짜의 일곱 칸이다(ADR-0071 D-229). 두 판정자가 같은 값을 주었고 그 값이 계산과 다른 ${OVR.length} 짝을 이 꼴로 옮겼다 [C31]. 근거 종류는 ${Object.entries(ovrKinds).map(([k, v]) => `${k} ${v}`).join(', ')} 이다.`,
        `꼴을 채워 보니 "범위" 칸이 가장 쓸모 있었다. 같은 짝이라도 "같은 동의 같은 층 묶음" 처럼 범위를 적어야 불가와 조건부가 갈린다. 반대로 "그때의 계산 값" 칸에 어긋난 칸 이름(s_profile 등)을 함께 적으면, 칸을 고친 뒤 어느 줄이 다시 맞는지 곧바로 찾을 수 있다. 우리 해석으로는 D-229 의 일곱 칸에 "어긋난 칸" 하나를 붙이는 것이 좋다.`,
        { table: tOvr },
      ],
    },
    {
      title: '4. 칸 계산 → 막힘 → 구간 풀기 → 판정',
      body: [
        `두 계산을 하나의 흐름으로 이었다(pipeline.mjs). 칸 계산이 함께면 가능이다. 막음이나 조건부면 어긋난 칸을 보고, 그 칸을 치수 하나로 옮기는 법이 적혀 있으면 구간 풀기로 넘긴다. 다른 형식을 더해야 풀리는 것은 이산 풀이로 칸 계산에 남긴다(D-232). 구간이 비면 끝 값의 등급으로 미정과 불가 후보를 가르고(D-230), 지렛대에서 고칠 방법을 뽑는다(D-231) [F4].`,
        { figure: 'F4' },
        `칸이 막은 일곱 가운데 넷이 조건부로 풀렸다. 거대 기둥 × 띠창, 거대 기둥 × 온 유리, 격자 틀 × 띠창, 선큰 × 필로티다 [C11]. 앞의 셋은 기둥을 유리면에서 0.4 m 넘게 떼는 한 치수로 풀린다. 0.4 m 는 기둥 반 폭과 창틀 여유의 어림이다 [C20]. 위끝은 면 앞 기둥이 읽히는 거리 1.5 m, 또는 판이 내밀 수 있는 2.1 m 다 [C21, C22]. 끝 값이 모두 어림이므로 이 조건부는 "이 범위면 선다" 는 시험값이다.`,
        `둘은 비어 미정이 되었다. 발코니 켜 × 이중 외피는 외피 간격 0.8 m 에 발코니 판 1.5 m 가 들지 않는다. 벌리기 × 흩어 놓기는 틈 4 m 와 15 m 초과가 떨어진다 [C19, C25, C26]. 둘 다 끝 값이 액션 문장의 예시 수라 불가가 아니다. 고칠 방법도 함께 나온다: 외피 간격을 1.5 m 넘게 넓히면(겨울 정원) 앞의 짝이, 벌린 쌍을 한 동으로 보고 쌍끼리 흩으면 뒤의 짝이 선다. 깊은 창 × 온 유리는 차양 켜를 더하는 이산 풀이다.`,
        { figure: 'F5' },
        { table: tPipe },
        `61 형식 밖의 셋도 같은 흐름에 넣었다. #135 가 불가라 한 외피 튜브 × 띠창은 "기둥이 1~3 m 마다 띠를 끊는다" 가 까닭이었다 [C14]. 기둥을 유리 뒤 0.4 m 넘게 물리고 1.0 m 안에 두면 관으로 일하면서 띠가 이어진다고 보면 0.6 m 가 남는다 [C12, C23]. 끝 값이 모두 추정이므로 판정은 "불가" 에서 "조건부(끝 값 확인)" 로 내려갈 후보다. 띠 뒤로 1~3 m 마다 기둥이 비치는 것을 띠창으로 읽을지는 정의의 문제라 결정 요청에 올린다.`,
        `막혔다가 풀린 짝 하나를 읽어 본다. 참 없는 곧은 계단 × 지하 주차 층(P3)은 보를 두면 3.14 m 가 계단 한 단 3.0 m 를 넘어 미정이다. 고칠 방법 가운데 "보 대신 무량판" 을 넣으면 2.97 m 로 3.0 아래에 든다 [C13, F6]. 말은 된다. 무량판은 지하 주차장에 흔히 쓰는 판이고 층높이를 줄이는 것이 그 까닭이다. 다만 남은 폭 0.03 m 는 시공 오차보다 좁다. 우리 해석으로는 "계단참 하나를 둔다" 가 더 튼튼한 풀이이고, 흐름은 두 풀이를 남은 폭과 함께 내어 사람이 고르게 해야 한다.`,
        { figure: 'F6' },
      ],
    },
    {
      title: '5. 불가의 반례 찾기와 끝 값 확인',
      body: [
        `불가 다섯을 골라 지어진 반례를 찾았다. #136 이 다시 판정한 불가 ${REJ_IMP.length} 에서 넷, #135 의 외피 튜브 × 띠창 하나다 [C15]. 확정한 반례는 없다. 이 세션에서 웹 본문(위키백과, 법제처)이 열리지 않아 검색 목록의 제목만 볼 수 있었기 때문이다.`,
        { table: tCounter },
        `후보는 둘이다. 반 층 차 레벨을 경사로로 잇는 구성은 특허 제목으로 확인했다 [C27]. 계단과 경사로를 함께 두었다면 스킵 플로어 × 이어진 경사의 불가가 깨진다. 위로 갈수록 프릿 밀도를 올린 온 유리 면은 "줄어드는 창" 으로 읽힐 수 있다 [C29]. 근접은 둘이다. 시그램 빌딩의 덧붙인 I형강은 드러난 뼈대도 장식된 헛간도 아닌 셋째 값, 곧 구조를 흉내 낸 장식이다 [C28]. 월든 7 은 탑이 안뜰을 두르지만 붙어 있다 [C29]. 외피 튜브 × 띠창은 찾은 곳만 적는다 [C30].`,
        `#137 에서 미정으로 남은 끝 값 둘도 원문으로 굳히지 못했다. 계단 3.0 m 는 「건축물의 피난·방화구조 등의 기준에 관한 규칙」 제15조 소관임을 유권해석 제목에서 보았고, 지하주차장 2.7 m 는 「주택건설기준 등에 관한 규칙」 제6조의2 에 있다는 위치 단서만 얻었다 [C16, C17]. 판상형 동 깊이 14 m 는 법이 아닌 사례 값이라 조문이 없다 [C18]. 등급은 그대로이고 두 짝의 판정도 미정 그대로다.`,
        { table: tEnds },
      ],
    },
  ],
  conclusion: [
    `1. 눈을 가리면 칸 계산은 반쯤 맞는다(네 값 ${pct(SA.agree, SA.n)}~${pct(SB.agree, SB.n)}). 틀림은 거의 다 "막음" 쪽이다. 그래서 우리에게는: 칸 계산의 막음은 불가가 아니라 "손으로 볼 자리" 로 내야 한다. 함께(특히 맞물림)는 믿을 만하다.`,
    `2. 칸이 막은 짝을 구간 풀기에 넘기면 치수로 옮길 수 있는 일곱 가운데 넷이 조건부, 둘이 미정, 하나가 이산 풀이였고 불가는 없었다. 그래서 우리에게는: 두 계산을 잇는 것만으로 막음의 상당수가 "어떤 치수면 선다" 로 바뀐다. 남은 일은 치수로 옮기는 법(어긋난 칸 → 치수)을 칸마다 적는 것이다.`,
    `3. 불가 다섯에서 확정한 반례는 없지만 후보 둘과 근접 둘이 나왔고, #135 의 유일한 불가도 구간에서는 조건부다. 그래서 우리에게는: 불가는 아직 하나도 굳지 않았다. D-201 대로 반례를 찾기 전까지 불가는 후보로 둔다.`,
    `남은 일: 층 윤곽 칸을 크기·자리·각 셋으로 쪼개 같은 56 짝으로 다시 재기(이번 답 파일을 그대로 쓰면 칸 쪽만 바뀌는 깨끗한 시험이 된다), 그리고 법령·사례 본문이 열리는 세션에서 반례 후보 둘과 끝 값 둘을 원문으로 확인하는 것이다.`,
  ],
  claims,
  method: `칸 쪽은 #136 combo.mjs 를 그대로 불렀다. split.mjs 가 #124 표의 빈 짝에서 #136 CHECK20 을 빼고, 칸 계산 값으로 층을 나눠 짝 ${PICK.length} 을 고정했다(시드 "149|", FNV-1a). prompt.mjs 가 답 쪽에 줄 글(blind/prompt.txt)을 만들었고, 판정자 둘을 claude -p --tools "" 로 이 세션 밖의 새 프로세스로 따로 돌렸다. 답 파일(blind/judgeA.json, judgeB.json)의 sha256 을 blind/hashes.json 에 적은 뒤 blind.mjs 로 채점했다. pipeline.mjs 는 #136 compute 와 #137 interval.mjs 의 verdict·findFixes 를 잇고, 어긋난 칸을 치수로 옮기는 표(TRANS)를 짝마다 손으로 적었다. 반례와 끝 값은 웹 검색(목록)으로 찾았다. gen.mjs 가 results.json 과 이 data.json 을 만들고 검사 ${checks.length} 개를 돌린다(실패 ${checks.filter((c) => !c.pass).length}). node --test pipeline.test.mjs 로 흐름의 결과를 고정했다.`,
  limitations: [
    `두 판정자는 같은 모델(${JUDGES[0].model.join(', ')})이다. 서로 독립된 두 사람이 아니므로 일치(카파 ${IJ.kappa})는 판정이 옳다는 증거가 아니다. 사람 판정자나 다른 모델을 넣어야 한다.`,
    '답 쪽이 받은 액션 문장은 형식의 일부만 적는다(단면:쌓기·보이드 등은 이름뿐). 칸 쪽은 원래 보고서의 정의 전체를 읽고 적었으므로, 두 쪽이 본 형식의 뜻이 같지 않다. 틀림의 일부는 칸이 아니라 뜻풀이의 차이일 수 있다.',
    '이 세션(조정자)은 칸 표를 읽은 뒤 짝을 골랐다. 층을 칸 계산 값으로 나눈 것은 답 쪽에 보이지 않았지만, 고르는 쪽이 칸을 안다는 점은 남는다. 층별 점수와 무게를 준 점수를 함께 적은 까닭이다.',
    '치수로 옮기는 표(TRANS)와 끝 값은 이 카드가 짝마다 손으로 적었고 대부분 어림(추정)이다. 흐름의 조건부는 "이 어림이면 선다" 이다.',
    '웹 본문이 열리지 않았다: 법제처(law.go.kr)와 위키백과는 WebFetch 권한 응답 시간 초과, 셸에서는 403(접속 불가). 반례와 끝 값은 검색 목록의 제목까지만 보았다. 우회하지 않았다.',
    '반례 다섯은 불가 36(#136 35 + #135 1) 가운데 이 카드가 고른 것이다. 무작위가 아니다.',
  ],
  next: [
    '층 윤곽 칸을 크기·자리·각으로 쪼갠 칸 v1 을 같은 56 짝, 같은 답 파일로 다시 재면 막음 층의 맞힘이 얼마나 오르나.',
    '사람 판정자 한 명(책임자)이 56 짝 가운데 두 판정자가 갈린 셋과 덮어쓰기 줄 몇을 보면 모델 판정자와 얼마나 맞나.',
    '어긋난 칸마다 "치수로 옮기는 법" 을 적으면 표 1830 의 막음 가운데 몇이 구간 풀기로 넘어가나.',
    '본문이 열리는 세션에서 반례 후보 둘(반 층 경사로, 프릿 유리)과 끝 값 둘(제15조, 제6조의2)을 원문으로 확인하기.',
  ],
  sources: S,
  figures,
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1));
console.log(JSON.stringify({ SA, SB, IJ, WA, WB, OVR: OVR.length, ovrKinds, blockedOut, gradeCount, claims: claims.length, checks: checks.filter((c) => !c.pass).length }, null, 0));
