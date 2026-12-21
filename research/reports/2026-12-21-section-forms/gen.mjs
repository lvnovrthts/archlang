#!/usr/bin/env node
// #101 단면 형식 v0: 개념 단면·사례 단면·겹친 시험 단면을 판정하고 도판과 표를 만들어 article.json 의 {{자리}} 에 넣는다. data.json, results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GL, H, missing, shapeOf, stepCount, slopePct, leanDeg, detect, inScope, lift, DETECT, wave, r3, rect, ground, flat, box, C, S } from './sec.mjs';
import { FLAT, GROUPS } from './concepts.mjs';
import { FORMS, TOGETHER, BLOCKED, SENTENCES, CASES, TESTS, SPLIT } from './forms.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });

// ---- 1. 개념 단면 판정 ----
const R1 = FLAT.map((c) => { const e = c.draw(); return { ...c, e, miss: missing(e), found: detect(e) }; });
for (const c of R1) check(`${c.n}: 그린 단면에서 뜻한 형식을 찾는다`, c.tags, c.tags.filter((t) => c.found.includes(t)));
const verdict = (m) => (m.length ? m.join(' + ') : '적힘');
const byMiss = (k) => R1.filter((c) => c.miss.includes(k));
const nOk = R1.filter((c) => !c.miss.length).length;
check('개념 25개 이상', true, R1.length >= 25);
check('스킵 플로어·보이드(구멍·아트리움)·메자닌이 도판에 있다', true, ['스킵 플로어', '구멍', '아트리움', '메자닌'].every((n) => R1.some((c) => c.n === n)));
const nonOrtho = R1.filter((c) => c.e.some((x) => (x.k === 'S' || x.k === 'W') && !['수평', '수직'].includes(shapeOf(x))) || c.e.some((x) => x.k === 'K'));

// ---- 2. 사례 ----
const RC = CASES.map(([n, who, d]) => { const e = d(); return { n, who, e, miss: missing(e), found: detect(e) }; });
check('사례 여섯 모두 지금 원자로 적히지 않는다', 6, RC.filter((c) => c.miss.length).length);

// ---- 3. 필로티와 들어 올림 ----
const P3 = [
  ['필로티', () => [ground(), ...[2, 7, 12, 17, 22].map((x) => C(x, GL, GL + H)), flat(10, 13, GL), ...box(2, 22, 3, { y0: GL + H })]],
  ['반만 비운 필로티', () => [ground(), ...[2, 7, 12, 17, 22].map((x) => C(x, GL, GL + H)), flat(2, 12, GL), ...box(2, 22, 3, { y0: GL + H })]],
  ['다리처럼 들어 올림', () => [ground(), C(4, GL, GL + 3), C(20, GL, GL + 3), ...box(2, 22, 3, { y0: GL + 3 })]],
].map(([n, d]) => { const e = d(); return { n, e, ...lift(e) }; });
check('필로티: 들어 올림 참, 필로티 참', [true, true], [P3[0].raised, P3[0].pilotis]);
check('반만 비움: 들어 올림 거짓, 격자 기둥은 있다', [false, true], [P3[1].raised, P3[1].grid]);
check('다리: 들어 올림 참, 필로티 거짓', [true, false], [P3[2].raised, P3[2].pilotis]);

// ---- 4. 계단 근사 ----
const ramp = S([[2, GL], [22, GL + 20 / 12]]), wv = S(wave(0.5, 23.5, GL + 1.4, 1.4, 1, 48, -Math.PI / 2)), roll = null;
const steps = { ramp: stepCount(ramp.p), wave: stepCount(wv.p), rolex: stepCount(RC[2].e.find((x) => x.key).p), rampPct: slopePct(ramp), kunst: stepCount([[12, GL], [72, GL + 6]]) };
const leanWall = { deg: leanDeg({ p: [[4, GL], [4 - 14 * 0.2, GL + 14]] }), parts: Math.ceil((14 * 0.2) / (2 * 0.05)) };

// ---- 5. 겹침 ----
const key = (a, b) => [a, b].sort((x, y) => FORMS.indexOf(x) - FORMS.indexOf(y)).join('|');
const tog = new Map(TOGETHER.map((x) => [key(x[0], x[1]), x])), blk = new Map(BLOCKED.map((x) => [key(x[0], x[1]), x]));
check('겹침 표: 짝 중복 없음, 함께·막음 겹침 없음', [TOGETHER.length, BLOCKED.length, 0], [tog.size, blk.size, [...tog.keys()].filter((k) => blk.has(k)).length]);
check('겹침 표: 모르는 형식 이름 없음', 0, [...TOGETHER, ...BLOCKED].filter((x) => !FORMS.includes(x[0]) || !FORMS.includes(x[1])).length);
check('막는 짝마다 까닭 한 줄과 푸는 범위', 0, BLOCKED.filter((x) => !x[2] || !x[3] || /\n/.test(x[2])).length);
check('찾기 규칙이 형식 목록 안에 있다', [], Object.keys(DETECT).filter((k) => !FORMS.includes(k)));
const pairsOf = (f) => f.flatMap((a, i) => f.slice(i + 1).map((b) => key(a, b)));
const RT = TESTS.map(([id, n, d]) => { const e = d(); const f = detect(e).filter((x) => FORMS.includes(x)); return { id, n, e, f, miss: missing(e), pairs: pairsOf(f) }; });
for (const t of RT) { check(`시험 단면 ${t.id}: 막는 짝 없음`, [], t.pairs.filter((k) => blk.has(k))); check(`시험 단면 ${t.id}: 함께 선 짝은 모두 함께로 적었다`, [], t.pairs.filter((k) => !tog.has(k))); }
const nonOrthoTests = RT.filter((t) => t.miss.length).length;
check('시험 단면 셋 가운데 둘 이상이 직교가 아니다', true, nonOrthoTests >= 2);
const sp = SPLIT(), spAll = detect(sp), spL = detect(inScope(sp, 0, 15)), spR = detect(inScope(sp, 15, 34));
check('한 범위로 보면 막는 짝(쌓기 × 이어진 경사)이 잡힌다', true, pairsOf(spAll).some((k) => k === key('쌓기', '이어진 경사')));
check('범위를 나누면 막는 짝이 사라진다', [], [...pairsOf(spL), ...pairsOf(spR)].filter((k) => blk.has(k)));
const nPairs = (FORMS.length * (FORMS.length - 1)) / 2, nTog = tog.size, nBlk = blk.size, nFree = nPairs - nTog - nBlk;
const seenTest = new Set(RT.flatMap((t) => t.pairs));

// ---- 6. 문장 ----
check('문장: 개념마다 한 줄', FLAT.map((c) => c.n), SENTENCES.map((s) => s[0]));
check('문장: "~일 때, ~한다" 꼴', 0, SENTENCES.filter((s) => !/때, /.test(s[1]) || !/다(\(.*\))?\.$/.test(s[1])).length);
const sk = (k) => SENTENCES.filter((s) => s[2] === k).length;
// 문장 판정과 기하 판정이 맞나: 기하가 모자라면 문장도 '명사' 또는 '동사'
const geoVsSent = R1.filter((c, i) => c.miss.length && !['명사', '동사'].includes(SENTENCES[i][2])).map((c) => c.n);
check('기하가 원자로 안 적히는 개념은 문장도 명사·동사가 모자라다', [], geoVsSent);

// ---- 7. 도판 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points, role, ...o });
const line = (points, role, o = {}) => ({ kind: 'polyline', points, role, ...o });
const text = (at, t, o = {}) => ({ kind: 'text', at, text: t, ...o });
const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [r3(a + x), r3(b + y)]) } : {}), ...(o.at ? { at: [r3(o.at[0] + x), r3(o.at[1] + y)] } : {}), ...(o.labelAt ? { labelAt: [o.labelAt[0] + x, o.labelAt[1] + y] } : {}) }));
const band = (p, t) => [...p, ...[...p].reverse().map(([x, y]) => [x, r3(y - t)])];
function wallBand([[a, b], [c, d]], t) { const L = Math.hypot(c - a, d - b), nx = (-(d - b) / L) * (t / 2), ny = ((c - a) / L) * (t / 2); return [[a + nx, b + ny], [c + nx, d + ny], [c - nx, d - ny], [a - nx, b - ny]].map(([x, y]) => [r3(x), r3(y)]); }
function draw(els, { earth = 0.6, w = 24 } = {}) {
  const out = [];
  for (const e of els) {
    if (e.k === 'G') { out.push(poly([...e.p, ...[...e.p].reverse().map(([x, y]) => [x, y - earth])], 'mass')); }
    else if (e.k === 'S') { if (e.beyond) out.push(line(e.p, 'beyond')); else { out.push(poly(band(e.p, e.t), 'cut')); if (e.key || shapeOf(e) !== '수평') out.push(line(e.p, 'accent')); } }
    else if (e.k === 'W') { if (e.rail) out.push(line(e.p, 'beyond')); else if (e.ghost) out.push(line(e.p, 'ghost')); else { out.push(poly(wallBand(e.p, e.t), 'cut')); if (shapeOf(e) !== '수직') out.push(line(e.p, 'accent')); } }
    else if (e.k === 'C') out.push(poly(rect(e.x - 0.2, e.y0, e.x + 0.2, e.y1), 'beyond'));
    else if (e.k === 'O') out.push(line(e.p, 'opening'));
    else if (e.k === 'V') out.push(poly(e.p, 'space'));
    else if (e.k === 'Z') out.push(poly(e.p, 'zone'));
    else if (e.k === 'A') out.push({ kind: 'arrow', points: e.p, role: e.role ?? 'accent' });
    else if (e.k === 'P') out.push(line(e.p, 'cut'));
    else if (e.k === 'K') { out.push(poly([...e.outer, ...[...e.inner].reverse()], 'cut'), line(e.outer, 'accent')); }
  }
  return out;
}
const figures = [];
const fig = (id, view, o, caption) => figures.push({ id, view, units: view === 'diagram' ? '' : 'm', caption, ...o });
// 격자로 칸을 붙인 한 장(같은 축척). cells = [{title, els}], 칸 = cw × ch
function grid(cells, { cols = 3, cw = 26, ch = 22, w = 24, h = 18, oy = 0 } = {}) {
  const rows = Math.ceil(cells.length / cols), shapes = [];
  cells.forEach((c, i) => { const x = (i % cols) * cw, y = (rows - 1 - Math.floor(i / cols)) * ch; shapes.push(...mv(draw(c.els, { w }), x + 1, y + oy), text([x + 1, y + h + 1.6], c.title, { anchor: 'start' })); });
  return { width: cols * cw, height: rows * ch, shapes };
}
const L = 'abcdefghijklmnopqrstuvwxyz';
const cellsOf = (list) => list.map((c, i) => ({ title: `(${L[i]}) ${c.n}${c.miss.length ? ' *' : ''}`, els: c.e }));
// F1 『Manual of Section』 일곱 갈래
{
  const pick = ['압출', '그대로 쌓기', '물결 바닥', '어긋남', '구멍', '경사 바닥', '방 안의 방'], name = ['압출', '쌓기', '휘기(Shape)', '어긋남(Shear)', '구멍(Hole)', '기울기(Incline)', '끼우기(Nest)'];
  fig('F1', 'section', { ...grid(pick.map((n, i) => ({ title: `(${L[i]}) ${name[i]}`, els: R1.find((c) => c.n === n).e })), { cols: 4 }), wide: true }, '『Manual of Section』의 일곱 갈래를 우리 폴리곤으로 다시 그렸다. 모든 칸이 폭 24 m 같은 축척이고 회색 띠가 땅이다. (a) 압출 (b) 쌓기 (c) 휘기 (d) 어긋남: 왼쪽 층고 3.5 m, 오른쪽 4.67 m (e) 구멍 (f) 기울기 (g) 끼우기. 파란 선은 수평·수직이 아닌 판과 벽이다. 책의 도판이 아니라 서평과 미리보기 쪽의 정의에서 재구성했다 [C1, C2, C10, C18, C20, C25, C31, C35].');
}
const capOf = (g) => R1.filter((c) => c.g === g);
const capList = (list) => list.map((c, i) => `(${L[i]}) ${c.n}`).join(', ');
const miss1 = (list) => list.filter((c) => c.miss.length).map((c) => `${c.n}(${verdict(c.miss)})`).join(', ');
for (const [g, id] of GROUPS) {
  const list = capOf(g);
  const cites = list.map((c) => c.c);
  const m = miss1(list);
  fig(id, 'section', { ...grid(cellsOf(list)), wide: true }, `${g}: ${capList(list)}. 칸마다 폭 24 m, 높이 18 m 의 같은 축척이고 회색 띠가 땅(GL)이다. 파란 칸은 그 형식이 만든 자리, 파란 선은 수평·수직이 아닌 판과 벽이다. 이름 뒤 * 는 지금 원자(수평 슬래브, 수직 벽, 레벨)로 적히지 않는 단면이다${m ? `: ${m}` : ''}. 원문 서술에서 다시 그렸고 치수는 예시다 [${cites[0]}~${cites.at(-1)}, C59].`);
}
// F6 필로티와 들어 올림
fig('F6', 'section', { panels: P3.map((p, i) => ({ title: p.n, width: 24, height: 18, shapes: draw(p.e) })) }, `필로티와 #89 '들어 올림'은 같은 것을 다르게 잰다. 들어 올림은 1층 바닥 길이 ÷ 2층 바닥 길이 < 0.5 로 재는 결과 값이고, 필로티는 같은 간격의 기둥이 비운 1층을 받치는 부분이다. (a) 필로티: 비율 ${P3[0].ratio}, 들어 올림 참, 필로티 참 (b) 1층 반을 실로 채움: 비율 ${P3[1].ratio}, 들어 올림 거짓이지만 기둥 격자는 그대로다 (c) 다리처럼 기둥 둘에 얹음: 비율 ${P3[2].ratio}, 들어 올림 참, 필로티 거짓 [C21, C49, C50, C61].`);
// F9 사례
{
  const cells = RC.map((c, i) => ({ title: `(${L[i]}) ${c.n}`, els: c.e }));
  const g9 = grid(cells, { cols: 2, cw: 96, ch: 34, w: 90, h: 28.5, oy: 5 });
  fig('F9', 'section', { ...g9, wide: true }, `랜드스케이프형 단면 사례 여섯을 같은 축척(칸 폭 90 m)으로 다시 그렸다. 설계자·운영자·기술자의 서술에서 재구성한 개념 단면이며 원본 도면을 옮기지 않았다. 잰 값으로 적힌 치수는 (a) 쿤스트할 경사로의 높이 차 6 m 와 (c) 롤렉스 러닝 센터의 천장 약 3.4 m(11피트)뿐이고 나머지는 추정이다. 요코하마는 430 m 가운데 90 m, 롤렉스는 한 변 일부만 그렸다. (a) 쿤스트할: 공원에서 둑까지 오르는 경사로와 기운 객석 (b) 프라다 뉴욕: 1층에서 지하로 내려가는 물결, 왼쪽은 단 (c) 롤렉스 러닝 센터: 바닥과 지붕이 함께 휘고 땅에 닿는 자리가 중정이다 (d) 요코하마: 접힌 지붕이 곧 광장이다 (e) 쥐시외: 층을 쌓지 않고 판을 접어 잇는다 (f) 케레즈의 인시덴털 스페이스: 바닥·벽·천장이 없는 껍질. 여섯 모두 지금 원자로 적히지 않는다 [C37~C48, C60].`);
}
// F10 계단 근사
{
  const stepify = (p, n) => { const ys = p.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), out = []; const x0 = p[0][0], x1 = p.at(-1)[0]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c] = p[i + 1]; const yq = y0 + Math.round(((b - y0) / (y1 - y0 || 1)) * n) * ((y1 - y0) / n); out.push([a, r3(yq)], [c, r3(yq)]); } return out; };
  const rp = [[2, GL], [22, GL + 20 / 12]];
  const a = [...draw([ground(), S(rp)]), line(stepify(Array.from({ length: 9 }, (_, i) => [2 + 2.5 * i, GL + (2.5 * i) / 12]), 8), 'note')];
  const wp = wave(0.5, 23.5, GL + 1.4, 1.4, 1, 48, -Math.PI / 2);
  const b = [...draw([ground(), S(wp)]), line(stepify(wave(0.5, 23.5, GL + 1.4, 1.4, 1, 23, -Math.PI / 2), 6), 'note')];
  const c = [...draw([ground(), { k: 'W', p: [[12, GL], [9.2, GL + 14]], t: 0.3 }]), ...Array.from({ length: 4 }, (_, i) => line([[12 - 0.7 * i - 0.35, GL + 3.5 * i], [12 - 0.7 * i - 0.35, GL + 3.5 * (i + 1)]], 'note'))];
  fig('F10', 'section', { panels: [['기운 판 1:12', a], ['물결 바닥', b], ['기운 벽', c]].map(([t, s], i) => ({ title: t, width: 24, height: 18, shapes: s })) }, `지금 원자만으로 기운 면을 적으려면 수평 판과 수직 벽을 계단처럼 쪼개야 한다. 옅은 선이 그 근사다(그림에서는 거칠게 그렸다). 오차를 5 cm 안에 두려면 (a) 20 m 를 1:12 로 오르는 판은 레벨 ${steps.ramp}개 (b) 진폭 1.4 m 물결 한 번은 ${steps.wave}개가 든다 (c) 14 m 높이에서 ${leanWall.deg}° 기운 벽은 수직 벽 ${leanWall.parts}토막이 든다. 같은 셈으로 그림 9 의 롤렉스 단면 58 m 는 레벨 ${steps.rolex}개, 쿤스트할 경사로 6 m 는 ${steps.kunst}개다. 그래서 계단 근사는 원본으로 쓸 수 없다 [C51~C53, C60].`);
}
// F11 겹친 시험 단면
fig('F11', 'section', { panels: RT.map((t) => ({ title: t.n, width: 34, height: 20, shapes: draw(t.e) })) }, `형식을 겹친 시험 단면 셋. 찾기 규칙이 단면에서 읽어낸 형식은 (a) ${RT[0].f.join(', ')} (b) ${RT[1].f.join(', ')} (c) ${RT[2].f.join(', ')}. 셋 모두 한 범위 안에서 막는 짝이 없고, 함께 선 짝은 모두 겹침 표의 '함께'에 있다. (b)(c)는 직교가 아니다: (b)는 반 층 사이를 기운 판으로 잇고 가운데 벽이 기울었으며, (c)는 휜 바닥과 기운 옹벽을 쓴다 [C61, C62].`);
// F12 범위로 풀기
{
  const s = [...draw(sp), line([[15, 0.5], [15, 19]], 'axis'), text([7.5, 19], '구역 A: 쌓기'), text([24.5, 19], '구역 B: 이어진 경사')];
  fig('F12', 'section', { width: 34, height: 20, shapes: s }, `막는 짝을 범위로 푼다. 건물 전체를 한 범위로 보면 '쌓기'와 '이어진 경사'가 함께 잡혀 막는 짝으로 알림이 난다. 구역 A(왼쪽 동)와 구역 B(경사 동)로 나누면 A 에서는 ${spL.join(', ')}, B 에서는 ${spR.join(', ')} 만 잡혀 알림이 사라진다. 쿤스트할이 쌓은 칸과 경사로를 한 상자 안에 나란히 둔 방식을 단순하게 다시 그렸다 [C37, C56, C62].`);
}
// F13 겹침 행렬
{
  const n = FORMS.length, x0 = 7, sh = [];
  FORMS.forEach((f, i) => { sh.push(text([x0 - 0.3, n - i - 0.5], `${i + 1} ${f}`, { anchor: 'end' }), text([x0 + i + 0.5, n + 0.6], String(i + 1))); });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) continue; const k = key(FORMS[i], FORMS[j]); const role = tog.has(k) ? 'zone' : blk.has(k) ? 'mass' : null; const cell = rect(x0 + j + 0.06, n - i - 1 + 0.06, x0 + j + 0.94, n - i - 0.06); sh.push(poly(cell, role ?? 'grid')); }
  fig('F13', 'diagram', { width: x0 + n + 0.5, height: n + 1.4, shapes: sh }, `단면 형식 ${n}개의 짝 ${nPairs}개. 파란 칸은 한 범위에 함께 서는 짝 ${nTog}개, 회색 칸은 같은 범위에서 막는 짝 ${nBlk}개, 빈 칸은 서로 정하지 않는 짝 ${nFree}개다. 위 번호는 왼쪽 이름의 번호와 같다. 막는 짝은 모두 층·면·구역·자리를 나누면 한 건물에 선다고 보았다(표 4) [C61~C63].`);
}

// ---- 8. 표 ----
const G2 = (c) => art.claims.find((x) => x.id === c)?.grade ?? '';
const TABLES = {
  concepts: { caption: `표 1. 단면 형식·개념 ${R1.length}개. 자리는 우리 판단이다. "원자로"는 그린 단면을 스크립트로 판정한 값이다(판은 수평, 벽은 수직, 한 판의 높이 폭 1.2 m 미만이면 적힘).`, head: ['개념', '정의', '자리', '원자로', '근거'], rows: R1.map((c) => [`**${c.n}** (${c.en})`, c.d, c.seat, verdict(c.miss), `${c.c} ${G2(c.c)}`]) },
  missing: { caption: '표 2. 지금 원자에 모자란 것. 개수는 표 1 의 개념과 표 3 의 사례에서 센 것이다.', head: ['모자란 것', '뜻', '걸리는 개념', '사례'], rows: [
    ['기울기', '판이 수평이 아니거나 벽이 수직이 아니다', byMiss('기울기').map((c) => c.n).join(', '), RC.filter((c) => c.miss.includes('기울기')).map((c) => c.n).join(', ')],
    ['곡면', '판이나 벽이 단면에서 휘거나, 높이에 따라 경로가 바뀐다', byMiss('곡면').map((c) => c.n).join(', '), RC.filter((c) => c.miss.includes('곡면')).map((c) => c.n).join(', ')],
    ['이어지는 바닥', '판 하나(또는 이어진 판 묶음)가 1.2 m 넘게 오르내려 레벨을 건넌다', byMiss('이어지는 바닥').map((c) => c.n).join(', '), RC.filter((c) => c.miss.includes('이어지는 바닥')).map((c) => c.n).join(', ')],
    ['면 구분 없음', '바닥·벽·천장이 한 면이라 슬래브와 벽으로 나눌 수 없다', byMiss('면 구분 없음').map((c) => c.n).join(', '), RC.filter((c) => c.miss.includes('면 구분 없음')).map((c) => c.n).join(', ')],
  ] },
  cases: { caption: '표 3. 사례 여섯의 판정. 찾은 형식은 찾기 규칙이 다시 그린 단면에서 읽은 값이다.', head: ['사례', '설계', '찾은 형식', '원자로'], rows: RC.map((c) => [c.n, c.who, c.found.join(', ') || '(규칙 없음: 껍질)', verdict(c.miss)]) },
  blocked: { caption: `표 4. 막는 짝 ${nBlk}개와 까닭(한 줄). 모두 범위를 나누면 한 건물에 함께 선다고 보았다.`, head: ['짝', '왜 막나', '이렇게 나누면 풀린다'], rows: BLOCKED.map(([a, b, w, s, c]) => [`${a} × ${b}`, `${w} [${c}]`, s]) },
  together: { caption: `표 5. 함께 서는 짝 ${nTog}개. 근거가 C61 이면 우리 시험 단면, C63 이면 우리 판단이다.`, head: ['짝', '어떻게', '시험 단면'], rows: TOGETHER.map(([a, b, w, c]) => [`${a} + ${b}`, `${w} [${c}]`, seenTest.has(key(a, b)) ? '나옴' : '']) },
  sentences: { caption: '표 6. 개념마다 액션 문장 한 줄. 꼴은 #81 의 "(조건구)일 때, (작용구)한다"이고, 동사는 이미 있는 것(놓기, 덧붙이기, 뚫기, 옮기기, 지우기)을 먼저 썼다.', head: ['개념', '문장', '모자란 것'], rows: SENTENCES.map(([n, s, k, l]) => [n, s, k === '적힘' ? (l || '없음') : `**${k}**: ${l}`]) },
};

// ---- 9. 글에 넣기 ----
const g = (k) => art.claims.filter((c) => c.grade === k).length;
const own = art.claims.filter((c) => c.source === 'S90').length, repo = art.claims.filter((c) => c.grade === '원문확인' && /^S8\d$/.test(c.source)).length;
const seat = (k) => R1.filter((c) => c.seat === k).length;
const vars = {
  nC: R1.length, nAtom: seat('원자'), nRel: seat('관계'), nPart: seat('부분'), nOk, nNot: R1.length - nOk, nSlope: byMiss('기울기').length, nCurve: byMiss('곡면').length, nCont: byMiss('이어지는 바닥').length, nShell: byMiss('면 구분 없음').length, nNonOrtho: nonOrtho.length,
  nCases: RC.length, stRamp: steps.ramp, stWave: steps.wave, stRolex: steps.rolex, stKunst: steps.kunst, rampPct: steps.rampPct, leanDeg: leanWall.deg, leanParts: leanWall.parts,
  pr0: P3[0].ratio, pr1: P3[1].ratio, pr2: P3[2].ratio,
  nForms: FORMS.length, nPairs, nTog, nBlk, nFree, nTests: RT.length, nSeen: seenTest.size,
  nSen: SENTENCES.length, sOk: sk('적힘'), sD: sk('기술자'), sR: sk('관계'), sV: sk('동사'), sN: sk('명사'),
  nChecks: checks.length, nClaims: art.claims.length, g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'), own, repo, ext1: g('원문확인') - own - repo,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: TABLES[x.tableFrom] } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
// 개념 주장 C1~Cn 은 concepts.mjs 에서 만든다
const conceptClaims = FLAT.map((c) => ({ id: c.c, claim: `${c.n}: ${c.d}.`, source: c.src, locator: c.loc, quote: c.quote, grade: c.grade, verifier: c.grade === '추정' ? '' : 'research (이번 실행)' }));
check('개념 주장 번호가 글의 주장과 겹치지 않는다', [], art.claims.filter((x) => conceptClaims.some((y) => y.id === x.id)).map((x) => x.id));
art.claims = [...conceptClaims, ...art.claims];
vars.nClaims = art.claims.length; vars.g1 = g('원문확인'); vars.g2 = g('2차자료'); vars.g3 = g('추정'); vars.own = art.claims.filter((c) => c.source === 'S90').length; vars.repo = art.claims.filter((c) => c.grade === '원문확인' && /^S8\d$/.test(c.source)).length; vars.ext1 = vars.g1 - vars.own - vars.repo;
check('출처마다 인용은 하나까지', [], [...new Set(art.claims.filter((c) => c.quote).map((c) => c.source))].filter((s) => art.claims.filter((c) => c.quote && c.source === s).length > 1));
vars.nChecks = checks.length + 1; // 아래 인용 검사까지
figures.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...fill(art), figures }, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, vars, concepts: R1.map((c) => ({ n: c.n, seat: c.seat, missing: c.miss, found: c.found })), cases: RC.map((c) => ({ n: c.n, missing: c.miss, found: c.found })), pilotis: P3.map(({ n, ratio, raised, grid, pilotis }) => ({ n, ratio, raised, grid, pilotis })), steps, leanWall, tests: RT.map((t) => ({ id: t.id, forms: t.f, missing: t.miss })), split: { all: spAll, A: spL, B: spR } }, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
for (const c of bad) console.log('실패', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
if (process.argv.includes('--vars')) console.log(JSON.stringify(vars));
if (bad.length) process.exitCode = 1;
