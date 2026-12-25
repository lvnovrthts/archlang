#!/usr/bin/env node
// #124 형식 넷의 겹침 표 합치기 v0: 합친 표(merged.json), 결과(results.json), 보고서(data.json) 생성.
// 사용법: node research/reports/2026-12-25-form-overlap-merge/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-25-form-overlap-merge
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRANCHES, NODES, rows, tally, homonyms, axisHomonyms, ALIASES, aliasCompare, aliasFill, blocked, scopes, ADR56 } from './merge.mjs';
import { LINES, TEST_LINE, check as fcheck, count, S1, S2, HALL, A, LW, LEVELS, SCOPE_NAME } from './fischer.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const checks = [];
const check = (name, want, got) => { const ok = JSON.stringify(want) === JSON.stringify(got); checks.push({ name, want, got, pass: ok }); if (!ok) { console.error(`실패: ${name}\n  기대 ${JSON.stringify(want)}\n  실제 ${JSON.stringify(got)}`); process.exitCode = 1; } };

// ---------- 계산 ----------
const T = tally();
const inner = T.filter((t) => !t.cross), cross = T.filter((t) => t.cross);
const sum = (arr, k) => arr.reduce((s, t) => s + t[k], 0);
const nIn = sum(inner, 'pairs'), nCross = sum(cross, 'pairs'), nAll = nIn + nCross;
const nTog = sum(inner, '함께'), nCond = sum(inner, '조건부'), nBlk = sum(inner, '막음'), nFreeIn = sum(inner, '빈'), nFreeX = sum(cross, '빈');
const nForms = NODES.length;
const fillJudged = aliasFill.filter((x) => x.tries.some((t) => t.verdict !== '같은 것'));
const fillSame = aliasFill.length - fillJudged.length;
const fillByVerdict = fillJudged.reduce((o, x) => { const v = x.tries.find((t) => t.verdict !== '같은 것').verdict; o[v] = (o[v] || 0) + 1; return o; }, {});
const fillConflict = aliasFill.filter((x) => new Set(x.tries.filter((t) => t.verdict !== '같은 것').map((t) => t.verdict)).size > 1);
const bySplit = blocked.reduce((o, b) => { const k = b.verdict === '조건부' ? '조건부(ADR-0056)' : b.splitKind; o[k] = (o[k] || 0) + 1; return o; }, {});
const moveCands = blocked.filter((b) => b.verdict === '막음' && b.splitKind !== '범위');
const kindMismatch = blocked.filter((b) => b.kind === '자리' && b.splitKind === '범위');
const noScope = scopes.filter((s) => s.to === '(비어 있음)').reduce((n, s) => n + s.n, 0);
const offVocab = scopes.filter((s) => !s.inAdr && s.to !== '(비어 있음)');
const offVocabN = offVocab.reduce((n, s) => n + s.n, 0);
const disagree = aliasCompare.filter((a) => a.state === '어긋남');
const oneSide = aliasCompare.filter((a) => a.state === '한쪽만');
const fine = fcheck(LINES), coarse = fcheck(LINES, true);
const fineT = fcheck([...LINES, TEST_LINE]), coarseT = fcheck([...LINES, TEST_LINE], true);
const blkOf = (res) => res.filter((r) => r.result === '막음').map((r) => `${r.a}+${r.b}@${r.at}`);

check('갈래 안 짝 수 = 78 + 105 + 190 + 78', [78, 105, 190, 78], inner.map((t) => t.pairs));
check('원래 보고서의 함께·막음 수와 같다(평면 막음 11 = 막음 9 + 조건부 2)', [[36, 11], [44, 9], [74, 25], [29, 12]], inner.map((t) => [t.함께, t.막음 + t.조건부]));
check('형식 수 61, 모든 짝 = 61C2', [61, 61 * 60 / 2], [nForms, nAll]);
check('갈래 사이 짝은 모두 빈 칸', nCross, nFreeX);
check('ADR-0056 의 두 짝이 조건부로 옮겨졌다', ADR56.length, nCond);
check('모든 판정 행에 근거 주장 ID 와 원래 등급이 있다', 0, rows.filter((r) => r.verdict !== '빈' && (!r.claims.length || !r.grade)).length);
check('동의어 묶음의 모든 이름이 합친 표에 있다', true, ALIASES.every((g) => g.members.every((m) => NODES.some((n) => n.id === m))));
check('동의어로 옮긴 판정끼리 부딪치는 칸', 0, fillConflict.length);
check('피셔: 가장 작은 범위에서 막는 짝 없음', [], blkOf(fine));
check('피셔: 가장 작은 범위에서 갈래 안 판정이 걸린 짝 0', 0, fine.filter((r) => ['함께', '조건부', '막음', '갈래 안 빈'].includes(r.result)).length);
check('시험 줄(온 유리)을 더하면 거실동 면에서 막음 하나를 잡는다', ['K7+T1@S2 면'], blkOf(fineT));
check('같은 시험 줄을 건물 하나로 뭉치면 막음 둘', ['K6+T1@건물', 'K7+T1@건물'], blkOf(coarseT));

// ---------- 합친 표 파일 ----------
writeFileSync(join(DIR, 'merged.json'), JSON.stringify({
  note: '#124 합친 겹침 표 v0. 생성: merge.mjs. verdict = 함께 / 조건부 / 막음 / 빈. 갈래 사이(cross) 짝은 어느 보고서도 판정하지 않아 모두 빈이다. grade 는 근거 주장 가운데 가장 약한 원래 등급이다.',
  forms: NODES.map((n) => n.id),
  rows: rows.map((r) => ({ pair: r.pair, branch: r.branch, verdict: r.verdict, why: r.why, scope: r.scope, split: r.split, kind: r.kind, report: r.report, claims: r.claims, grade: r.grade, ...(r.cond ? { cond: r.cond, by: r.by, was: r.was } : {}) })),
}, null, 0).replace(/\},\{"pair"/g, '},\n{"pair"') + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ tally: T, homonyms, axisHomonyms, aliases: ALIASES, aliasCompare, aliasFill: { cells: aliasFill.length, same: fillSame, judged: fillJudged.length, byVerdict: fillByVerdict, list: fillJudged }, blocked: blocked.map((b) => ({ pair: b.pair, verdict: b.verdict, kind: b.kind, split: b.split, splitKind: b.splitKind, claims: b.claims, grade: b.grade, report: b.report })), scopes, fischer: { lines: LINES, test: TEST_LINE, fine, coarse, fineCount: count(fine), coarseCount: count(coarse), fineTest: blkOf(fineT), coarseTest: blkOf(coarseT) }, checks }, null, 1) + '\n');

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const line = (points, role) => ({ kind: 'polyline', points, role });
const text = (at, t, size, o = {}) => ({ kind: 'text', at, text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role, t, textAt) => ({ kind: 'arrow', points, role, ...(t ? { text: t } : {}), ...(textAt ? { textAt } : {}) });
const BR = BRANCHES.map((b) => b.key);

// F1 갈래 넷의 블록 표: 칸마다 짝 수와 판정
function F1() {
  const sh = [], u = 22, h = 13, x0 = 10, top = 4 * h + 6;
  BR.forEach((b, i) => { sh.push(text([x0 + i * u + u / 2, top - 2.5], b, 'l')); sh.push(text([x0 - 1, top - 6 - i * h - h / 2], b, 'l', { anchor: 'end' })); });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const X = x0 + j * u, Y = top - 6 - (i + 1) * h;
    if (j < i) { sh.push(poly(rect(X + 0.4, Y + 0.4, X + u - 0.4, Y + h - 0.4), 'ghost')); continue; }
    const t = i === j ? inner.find((x) => x.branch === BR[i]) : cross.find((x) => x.branch === `${BR[i]}×${BR[j]}`);
    sh.push(poly(rect(X + 0.4, Y + 0.4, X + u - 0.4, Y + h - 0.4), i === j ? 'zone' : 'mass'));
    sh.push(text([X + u / 2, Y + h - 3], `짝 ${t.pairs}`, 'l'));
    if (i === j) { sh.push(text([X + u / 2, Y + h - 7], `함께 ${t.함께} · 막음 ${t.막음}`, 's')); sh.push(text([X + u / 2, Y + h - 10.2], `조건부 ${t.조건부} · 빈 ${t.빈}`, 's')); }
    else { const f = aliasFill.filter((x) => { const bs = x.pair.map((p) => p.split(':')[0]); return bs.includes(BR[i]) && bs.includes(BR[j]); }).length; sh.push(text([X + u / 2, Y + h - 7], `빈 ${t.빈}`, 's')); sh.push(text([X + u / 2, Y + h - 10.2], f ? `동의어로 옮길 후보 ${f}` : '옮길 후보 없음', 's')); }
  }
  return { id: 'F1', view: 'diagram', width: x0 + 4 * u + 1, height: top, wide: true, shapes: sh,
    caption: `합친 겹침 표를 갈래 넷의 블록으로 접었다. 파란 칸(대각선)은 한 보고서 안의 짝이고 숫자는 원래 보고서의 판정 그대로다(평면은 ADR-0056 으로 막음 둘이 조건부가 되었다). 회색 칸은 두 보고서 사이에 걸친 짝이고 모두 비어 있다. 아래 줄은 동의어 묶음(그림 3)으로 다른 갈래의 판정을 옮겨 올 수 있는 칸 수이며 우리 추정이다. 아래 왼쪽 흐린 칸은 위 칸과 같은 짝이다 [C1~C4, C12, C13, C16].` };
}

// F2 61 × 61 전체 행렬
function F2() {
  const sh = [], n = nForms, x0 = 6, top = n + 4;
  const idx = new Map(NODES.map((d, i) => [d.id, i]));
  const cell = (i, j) => rect(x0 + j, top - 3 - (i + 1), x0 + j + 1, top - 3 - i);
  for (const r of rows) {
    let [i, j] = r.pair.map((p) => idx.get(p)); if (i > j) [i, j] = [j, i];
    const role = { 함께: 'zone', 막음: 'cut', 조건부: 'accent', 빈: r.cross ? null : 'ghost' }[r.verdict];
    if (role === 'accent') sh.push(line([...cell(i, j), cell(i, j)[0]], 'accent'));
    else if (role) sh.push(poly(cell(i, j), role));
  }
  let k = 0;
  for (const B of BRANCHES) {
    const m = B.M.FORMS.length, a = k, b = k + m;
    sh.push(line([[x0 + a, top - 3 - a], [x0 + b, top - 3 - a], [x0 + b, top - 3 - b]], 'note'));
    sh.push(line([[x0 + b, top - 3], [x0 + b, top - 3 - n]], 'grid'), line([[x0, top - 3 - b], [x0 + n, top - 3 - b]], 'grid'));
    sh.push(text([x0 - 0.8, top - 3 - (a + b) / 2], B.key, 's', { anchor: 'end' }), text([x0 + (a + b) / 2, top - 1.5], B.key, 's'));
    k = b;
  }
  return { id: 'F2', view: 'diagram', width: x0 + n + 1, height: top, wide: true, shapes: sh,
    caption: `형식 ${n}개의 짝 ${nAll}개 전체(위 세모만). 파란 칸 ${nTog}개는 함께, 굵은 테두리 회색 칸 ${nBlk}개는 같은 범위에서 막음, 파란 테두리 ${nCond}개는 조건부 함께, 흐린 칸 ${nFreeIn}개는 보고서 안에서 정하지 않은 짝, 흰 칸 ${nFreeX}개는 보고서 사이에 걸쳐 아무도 보지 않은 짝이다. 행과 열의 순서는 평면·단면·입면·매스 보고서의 형식 목록 순서이고 이름은 merged.json 과 부록에 있다 [C1~C4, C12].` };
}

// F3 이름: 다른 이름 같은 것, 같은 이름 다른 뜻
function F3() {
  const sh = [], col = { 평면: 6, 단면: 30, 입면: 54, 매스: 78 }, bw = 18, bh = 3.4;
  const pos = {};
  const put = (id, y) => { const [b, f] = id.split(':'); const x = col[b]; pos[id] = [x, y]; sh.push(poly(rect(x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2), 'mass')); sh.push(text([x, y], f, 's')); };
  BR.forEach((b) => sh.push(text([col[b], 44], b, 'l')));
  put('단면:필로티', 38); put('매스:들어올리기', 38); put('입면:들어 올림', 31);
  put('단면:물러남', 24); put('매스:물러나기', 24);
  put('단면:내밈', 17); put('매스:내밀기', 17);
  put('평면:아트리움', 10); put('단면:보이드', 10);
  put('평면:거울 대칭', 3); put('입면:거울 대칭', 3);
  const link = (a, b, role, t) => { const [p, q] = [pos[a], pos[b]]; const s = p[0] < q[0] ? 1 : -1; sh.push(arrow([[p[0] + s * bw / 2, p[1]], [q[0] - s * bw / 2, q[1]]], role, t, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 2.2])); };
  link('단면:필로티', '매스:들어올리기', 'accent', 'A1 같은 것'); link('단면:필로티', '입면:들어 올림', 'accent', 'A1');
  link('단면:물러남', '매스:물러나기', 'accent', 'A2 같은 것'); link('단면:내밈', '매스:내밀기', 'accent', 'A3 같은 것');
  link('평면:아트리움', '단면:보이드', 'accent', 'A4 일부 겹침');
  sh.push(line([[col.평면 + bw / 2, 3], [col.입면 - bw / 2, 3]], 'ghost'), text([(col.평면 + col.입면) / 2, 5.2], '같은 이름, 걸리는 범위가 층 / 면', 's', { role: 'ghost' }));
  return { id: 'F3', view: 'diagram', width: 88, height: 46, wide: true, shapes: sh,
    caption: `보고서 사이의 이름. 위 네 줄은 다른 이름으로 같은 것(또는 일부)을 가리키는 묶음 A1~A4 이고, 맨 아래 줄은 같은 이름이 두 보고서에서 다른 범위에 걸리는 경우다. 묶음은 원래 보고서의 뜻풀이에서 우리가 읽은 것이다(추정). 이 밖에 단면 형식 '물러남'과 평면 형식 '격자'·'묶음'은 입면 보고서의 축 값 이름과도 글자가 같다 [C8~C11, C14, C15].` };
}

// F4 막는 짝의 풀이 종류
function F4() {
  const sh = [], kinds = ['범위', '자리', '다른 형식으로', '조건부(ADR-0056)'], role = { 범위: 'mass', 자리: 'cut', '다른 형식으로': 'accent', '조건부(ADR-0056)': 'zone' };
  const x0 = 12, sc = 2.2, rowH = 8;
  BR.forEach((b, i) => {
    const y = 38 - i * rowH; let x = x0;
    sh.push(text([x0 - 1, y], b, null, { anchor: 'end' }));
    for (const k of kinds) {
      const n = blocked.filter((r) => r.branch === b && (r.verdict === '조건부' ? k === '조건부(ADR-0056)' : r.splitKind === k)).length;
      if (!n) continue;
      if (role[k] === 'accent') sh.push(line([[x, y - 2], [x + n * sc, y - 2], [x + n * sc, y + 2], [x, y + 2], [x, y - 2]], 'accent'));
      else sh.push(poly(rect(x, y - 2, x + n * sc, y + 2), role[k]));
      sh.push(text([x + n * sc / 2, y + 3.4], String(n), 's'));
      x += n * sc;
    }
  });
  let lx = x0;
  kinds.forEach((k) => { if (role[k] === 'accent') sh.push(line([[lx, 3], [lx + 3, 3], [lx + 3, 6], [lx, 6], [lx, 3]], 'accent')); else sh.push(poly(rect(lx, 3, lx + 3, 6), role[k])); sh.push(text([lx + 4, 4.5], k, 's', { anchor: 'start' })); lx += k.length * 1.9 + 8; });
  return { id: 'F4', view: 'diagram', width: 86, height: 43, shapes: sh,
    caption: `막는 짝 ${blocked.length}개(원래 판정)를 '이렇게 나누면 풀린다' 칸의 말로 갈랐다. 회색은 범위(층·면·동·구역)를 떼면 풀리는 짝, 굵은 테두리 칸은 범위가 아니라 요소의 자리를 옮겨야 풀리는 짝, 파란 테두리는 다른 형식(차양 켜)으로 바꿔야 풀리는 짝, 파란 칸은 이미 ADR-0056 으로 조건부가 된 평면의 둘이다. 가르기는 풀이 글의 낱말로 한 우리 분류다(추정) [C5, ${R.move}].` };
}

// F5 피셔 하우스: 범위마다 형식 이름
function F5() {
  const off = [2.5, 4.5], mv = (p) => [p[0] + off[0], p[1] + off[1]], mvA = (a) => a.map(mv);
  const pl = [poly(mvA(S1), 'cut'), poly(mvA(S2), 'cut'), poly(mvA(HALL), 'zone')];
  const c2 = mv([5.14, 12.48]);
  pl.push(text(mv([A / 2, A / 2 + 0.9]), '침실동 S1', null), text(mv([A / 2, A / 2 - 0.9]), '단면 쌓기', 's'), text(mv([A / 2, 1.0]), '면: 입면 낱창 벽*', 's'));
  pl.push(text([c2[0], c2[1] + 1.4], '거실동 S2', null), text([c2[0], c2[1] - 0.3], '단면 이중 층고', 's'), text([c2[0], c2[1] - 1.9], '평면 열린 한 칸*', 's'), text(mv([S2[1][0] + 0.5, S2[1][1]]), '면: 깊은 창*', 's', { anchor: 'start' }));
  pl.push(arrow([mv([8.6, 3.2]), mv([4.9, 7.2])], 'note', '현관(겹친 칸)', mv([10.4, 2.4])));
  pl.push(text([10, 2.2], '건물: 매스 맞물리기* · 평면 돌려 맞댐', 's'), text([10, 0.7], '* 기억·추정', 's', { role: 'ghost' }));
  const L = LEVELS, sx0 = 3, s2x = sx0 + A + 2.2, base = 7;
  const y = (z) => z + base;
  const se = [
    line([[0, y(0)], [s2x + LW + 2, y(0)]], 'beyond'),
    poly(rect(sx0, y(L.B), s2x + LW, y(L.L0)), 'ghost', '돌 기단(한 층)', [s2x - 1.1, y(-2.1)]),
    poly(rect(sx0, y(L.L0), sx0 + A, y(L.L1)), 'space'), poly(rect(sx0, y(L.L1), sx0 + A, y(L.R)), 'space'),
    poly(rect(s2x, y(L.L0), s2x + LW, y(L.R)), 'zone'),
    ...[L.L0, L.L1, L.R].map((z) => poly(rect(sx0, y(z) - 0.15, sx0 + A, y(z) + 0.15), 'cut')),
    ...[L.L0, L.R].map((z) => poly(rect(s2x, y(z) - 0.15, s2x + LW, y(z) + 0.15), 'cut')),
    text([sx0 + A / 2, y(1.45)], 'S1 쌓기', 's'), text([sx0 + A / 2, y(4.65)], '(두 층)', 's'),
    text([s2x + LW / 2, y(3.2)], 'S2 이중 층고', 's'),
    ...Object.entries(L).map(([k, z]) => text([sx0 - 0.4, y(z)], k, 's', { anchor: 'end' })),
  ];
  return { id: 'F5', view: 'plan', wide: true, panels: [{ title: '평면: 범위와 형식 이름', width: 21, height: 23.5, shapes: pl }, { title: '개념 단면(두 동을 펼침)', width: s2x + LW + 2, height: 15, shapes: se }],
    caption: `피셔 하우스(루이스 칸, 1967)에 네 갈래 형식 기록 일곱 줄을 범위와 함께 적었다. (a) 침실동 S1 은 7.77 m 정사각이고 거실동 S2 는 8.69 × 7.16 m 로 45° 돌아 그 남쪽 모서리가 침실동 북쪽 면에 닿는다. 파란 세모가 겹친 칸(현관)이다. 범위마다 형식 이름을 적었고 * 는 기억에 기댄 추정이다. (b) 두 동을 나란히 펼친 개념 단면. 침실동은 두 층, 거실동은 18 ft 높이 한 칸, 집 전체가 한 층 높이 돌 기단 위에 있다. 치수는 #106 이 국가등록문서에서 읽은 값과 근사값이고, 원본 도면을 옮기지 않고 서술에서 재구성했다 [${R.fis}].` };
}

// F6 피셔 하우스 검사: 만나는 짝이 표의 어느 칸에 떨어지나
function F6() {
  const sh = [], cats = ['함께', '막음', '갈래 사이 빈', '표 밖'], role = { 함께: 'zone', 막음: 'cut', '갈래 사이 빈': 'ghost', '표 밖': 'mass' };
  const bars = [['건물 하나로 뭉침', count(coarse)], ['가장 작은 범위', count(fine)], ['시험 줄 더함, 뭉침', count(coarseT)], ['시험 줄 더함, 작은 범위', count(fineT)]];
  const x0 = 30, sc = 2.2;
  bars.forEach(([name, c], i) => {
    const y = 40 - i * 8.5; let x = x0;
    sh.push(text([x0 - 1, y], name, 's', { anchor: 'end' }));
    for (const k of cats) { const n = c[k] || 0; if (!n) continue; sh.push(poly(rect(x, y - 2, x + n * sc, y + 2), role[k])); sh.push(text([x + n * sc / 2, y + 3.3], String(n), 's')); x += n * sc; }
  });
  let lx = x0;
  cats.forEach((k) => { sh.push(poly(rect(lx, 4, lx + 3, 7), role[k])); sh.push(text([lx + 4, 5.5], k, 's', { anchor: 'start' })); lx += k.length * 1.9 + 8; });
  return { id: 'F6', view: 'diagram', width: 96, height: 45, shapes: sh,
    caption: `피셔 하우스 기록 일곱 줄에서 두 줄이 만나는 짝을 합친 표에 대어 보았다. 위 둘은 실제 기록, 아래 둘은 검사기를 시험하려고 거실동 면에 '온 유리' 한 줄을 더한 것이다(사실이 아니다). 건물 하나로 뭉치면 ${coarse.length}짝이 만나 함께 2짝만 표가 판정하고, 가장 작은 범위(ADR-0056)에서는 ${fine.length}짝이 만나 표가 판정하는 짝이 없다. 시험 줄의 막음(깊은 창 × 온 유리)은 두 셈 모두 잡고, 낱창 벽 × 온 유리는 뭉칠 때만 잡힌다 [${R.chk}].` };
}

const R = {};

// ---------- 출처와 주장 ----------
const GH = 'https://github.com/lvnovrthts/archlang/blob/main/';
const sources = [
  { id: 'S1', title: '#99 평면 형식 보고서(forms.mjs, data.json)', url: GH + 'research/reports/2026-12-20-plan-forms/forms.mjs', kind: '해설' },
  { id: 'S2', title: '#101 단면 형식 보고서(forms.mjs, concepts.mjs, data.json)', url: GH + 'research/reports/2026-12-21-section-forms/forms.mjs', kind: '해설' },
  { id: 'S3', title: '#97 입면 형식 보고서(forms.mjs, data.json)', url: GH + 'research/reports/2026-12-21-elevation-forms/forms.mjs', kind: '해설' },
  { id: 'S4', title: '#98 매스 형식 보고서(forms.mjs, data.json)', url: GH + 'research/reports/2026-12-21-mass-forms/forms.mjs', kind: '해설' },
  { id: 'S5', title: 'ADR-0056 함께 못 서는 형식 짝은 가장 작은 범위에서 판정한다', url: GH + 'docs/adr/ADR-0056-overlap-smallest-range.md', kind: '해설' },
  { id: 'S6', title: 'ADR-0042 형식은 범위가 붙은 기록으로 적는다', url: GH + 'docs/adr/ADR-0042-form-record-with-scope.md', kind: '해설' },
  { id: 'S7', title: 'ADR-0043 입면 형식은 면과 층 띠 범위에 건다', url: GH + 'docs/adr/ADR-0043-elevation-forms-face-scope.md', kind: '해설' },
  { id: 'S8', title: 'ADR-0046 기운 판·기운 벽·이어지는 바닥, 필로티는 부분', url: GH + 'docs/adr/ADR-0046-sloped-slab-wall-continuous-floor.md', kind: '해설' },
  { id: 'S9', title: '#103 지어진 건물 여섯 보고서(results.json)', url: GH + 'research/reports/2026-12-23-built-counterexamples/results.json', kind: '해설' },
  { id: 'S10', title: '#106 축·질서와 형식 보고서(log.mjs FISHER·FORMS, data.json C1~C7 은 피셔 하우스 국가등록문서를 읽은 것)', url: GH + 'research/reports/2026-12-21-axis-order-forms/data.json', kind: '해설' },
  { id: 'S11', title: '이 보고서의 합친 표와 계산(merge.mjs, fischer.mjs, merged.json, results.json)', url: GH + 'research/reports/2026-12-25-form-overlap-merge/merge.mjs', kind: '해설' },
  { id: 'S12', title: '기억(출처 없음, 원문 접속 불가)', kind: '해설' },
];
const P = (b) => BRANCHES.find((x) => x.key === b);
const cl = [];
const C = (claim, source, locator, grade, quote = '') => { cl.push({ id: `C${cl.length + 1}`, claim, source, locator, quote, grade, verifier: grade === '원문확인' ? 'merge.mjs 가 파일에서 읽음' : '' }); return cl.at(-1).id; };
// C1~C4 보고서마다 셈
for (const [b, s] of [['평면', 'S1'], ['단면', 'S2'], ['입면', 'S3'], ['매스', 'S4']]) {
  const t = BRANCHES.find((x) => x.key === b), M = t.M;
  C(`#${t.issue} 겹침 표는 형식 ${M.FORMS.length}개의 짝 ${M.FORMS.length * (M.FORMS.length - 1) / 2}개 가운데 함께 ${M.TOGETHER.length}개, 막음 ${M.BLOCKED.length}개를 판정했다.`, s, 'forms.mjs FORMS·TOGETHER·BLOCKED', '원문확인');
}
C('ADR-0056 은 막는 짝을 기록된 가장 작은 범위(구역까지)에서만 알리고, 섬기는 칸 모으기 + 중심·아트리움을 "함께, 조건: 섬기는 칸이 가장자리"로 옮겼다.', 'S5', '결정 1·2', '원문확인'); // C5
C('ADR-0042 는 형식 기록 한 줄을 형식 이름 + 걸리는 범위(건물·동·날개·층·구역) + 액션 문장으로 정하고, 막는 짝은 같은 범위에 있을 때만 알린다.', 'S6', '결정 1·2', '원문확인'); // C6
C('ADR-0043 은 형식 기록의 범위에 면과 면 안의 층 띠를 더했다.', 'S7', '결정 1(D-118)', '원문확인'); // C7
C('ADR-0046 은 필로티를 부분으로 두고, #89 들어 올림은 그 결과를 잰 값, 입면의 땅과 만남은 같은 값을 정면에서 읽은 것이라 했다.', 'S8', '결정 2(D-126)', '원문확인'); // C8
C('#98 은 들어올리기를 "덩어리를 기둥 위로 올려 1층을 비운다(필로티)"로 풀었다.', 'S4', 'forms.mjs TYPES 들어올리기', '원문확인'); // C9
C('#101 은 물러남을 "위로 갈수록 여러 번 줄어드는 단면", 내밈을 "위로 갈수록 바닥이 밖으로 커지는 단면"으로, #98 은 물러나기를 "위로 갈수록 몇 층씩 벽을 뒤로 물린다", 내밀기를 "위층을 아래층보다 밖으로 내민다"로 풀었다.', 'S2', 'concepts.mjs 물러남·내밈 / #98 forms.mjs TYPES', '원문확인'); // C10
C('#101 은 쌓기 + 보이드를 "쌓은 층을 같은 자리에서 뚫는다(아트리움)"로 적었다.', 'S2', 'forms.mjs TOGETHER 쌓기·보이드', '원문확인'); // C11
C(`네 표를 한 칸 꼴로 옮기면 형식 ${nForms}개의 짝 ${nAll}개가 되고, 보고서 안 짝 ${nIn}개 중 함께 ${nTog}·조건부 ${nCond}·막음 ${nBlk}·빈 ${nFreeIn}, 보고서 사이 짝 ${nCross}개는 모두 빈 칸이다.`, 'S11', 'merged.json, results.json tally', '원문확인'); // C12
C(`동의어 묶음 넷으로 다른 갈래의 판정을 옮겨 올 수 있는 보고서 사이 칸은 ${fillJudged.length}개(함께 ${fillByVerdict['함께'] || 0}·막음 ${fillByVerdict['막음'] || 0})이고, 이름만 다른 같은 것끼리의 칸이 ${fillSame}개다. 옮긴 판정끼리 부딪친 칸은 ${fillConflict.length}개다.`, 'S11', 'results.json aliasFill', '추정'); // C13
C(`같은 글자의 형식 이름이 두 보고서에 있는 것은 '거울 대칭'(평면·입면) 하나이고, 평면은 한 층, 입면은 한 면에 건다.`, 'S11', 'results.json homonyms', '원문확인'); // C14
C(`형식 이름이 입면 보고서의 축 값 이름과 글자가 같은 것은 ${axisHomonyms.map((x) => `${x.br} '${x.f}'`).join(', ')} 이다.`, 'S11', 'results.json axisHomonyms', '원문확인'); // C15
const cmp = (a) => a.per.map((p) => `${p.br} ${p.verdict}`).join(' / ');
C(`동의어 묶음 사이 짝을 두 보고서에서 비교하면 ${aliasCompare.length}건 중 같음 ${aliasCompare.filter((a) => a.state === '같음').length}, 한쪽만 판정 ${oneSide.length}(${oneSide.map((a) => a.names.join(' × ') + ': ' + cmp(a)).join('; ')}), 어긋남 ${disagree.length} 이다.`, 'S11', 'results.json aliasCompare', '추정'); // C16
// C17~ : 앞 보고서에서 가져온 판정(원래 등급)
const imported = [];
for (const a of aliasCompare) for (const p of a.per.filter((p) => p.verdict !== '빈')) {
  const b = P(p.br); imported.push(C(`#${b.issue} 는 ${p.pair.map((x) => x.split(':')[1]).join(' × ')} 을 ${p.verdict}으로 판정했다: ${p.why}.`, { 평면: 'S1', 단면: 'S2', 입면: 'S3', 매스: 'S4' }[p.br], `forms.mjs ${p.verdict === '막음' ? 'BLOCKED' : 'TOGETHER'}, 근거 ${b.report} ${p.claims.join('·')}`, p.grade));
}
for (const r of moveCands) {
  const b = P(r.branch);
  imported.push(C(`#${b.issue} 는 ${r.pair.map((x) => x.split(':')[1]).join(' × ')} 을 막음(${r.kind || '까닭 종류 없음'})으로 판정했고 풀이를 "${r.split}"로 적었다.`, { 평면: 'S1', 단면: 'S2', 입면: 'S3', 매스: 'S4' }[r.branch], `forms.mjs BLOCKED, 근거 ${b.report} ${r.claims.join('·')}`, r.grade));
}
const cFirstImp = imported[0], cLastImp = imported.at(-1);
const cSplit = C(`막는 짝 ${blocked.length}개 가운데 풀이가 범위인 것 ${bySplit['범위']}, 자리 옮기기 ${bySplit['자리'] || 0}, 다른 형식으로 바꾸기 ${bySplit['다른 형식으로'] || 0}, 이미 조건부 ${bySplit['조건부(ADR-0056)']} 이다. 까닭 종류가 '자리'인데 풀이는 범위인 짝이 ${kindMismatch.length}개다.`, 'S11', 'results.json blocked(splitKind)', '추정');
const cScope = C(`함께 짝의 '걸리는 범위' 칸은 단면 ${noScope}개가 비어 있고(단면 표에 칸이 없다), 매스·평면의 ${offVocabN}개(${offVocab.map((s) => `${s.scope} ${s.n}`).join(', ')})는 ADR-0042·0043 의 범위 말에 없다.`, 'S11', 'results.json scopes', '추정');
// 피셔
const cF = [
  C('피셔 하우스의 침실동은 25 ft 6 in 정사각이고 길에 대해 45° 로 앉았다.', 'S10', '#106 C1 (국가등록문서 Section 7, p. 5)', '2차자료'),
  C('거실동은 28 ft 6 in × 23 ft 6 in 이고, 두 입방체는 45° 로 이어지며 거실동 남쪽 모서리가 침실동 북쪽 면에 닿는다.', 'S10', '#106 C2·C3', '2차자료'),
  C('거실동 천장은 18 ft 이고, 집은 한 층 높이의 돌 기단 위에 있다.', 'S10', '#106 C4·C5', '2차자료'),
  C('#106 은 피셔 하우스를 형식 기록 둘로 적었다: 돌려 맞댐(건물)과 두 층 높이 한 칸(거실동 S2).', 'S10', 'log.mjs FORMS K1·K2', '원문확인'),
  C('#106 기록에서 침실동은 L0~L1, L1~R 두 층으로 쪼개지고 레벨은 B −4.27, L0 0, L1 2.9, R 6.4 m 다(높이는 근사).', 'S10', 'log.mjs FISHER F6·F7, #106 C46', '2차자료'),
  C('맞물리기는 #98 매스 유형 33개 중 하나지만 겹침 표의 13개에는 없다.', 'S4', 'forms.mjs TYPES·FORMS', '원문확인'),
  C('피셔 하우스 거실동은 칸막이 없는 한 칸이고, 침실동 면은 판 벽에 창을 내며, 거실동에는 앉는 자리가 든 깊은 창이 있다.', 'S12', '', '추정'),
  C('피셔 하우스 기록 일곱 줄(K1~K7)에 붙인 형식 이름 가운데 넷(K1, K3, K5~K7)은 우리가 붙인 추정이다.', 'S11', 'fischer.mjs LINES', '추정'),
];
const cChk = [
  C(`피셔 기록을 건물 하나로 뭉치면 만나는 짝 ${coarse.length}개 중 표 밖 ${count(coarse)['표 밖']}, 갈래 사이 빈 ${count(coarse)['갈래 사이 빈']}, 함께 ${count(coarse)['함께'] || 0}(단면 쌓기 + 이중 층고, 입면 낱창 벽 + 깊은 창)이다.`, 'S11', 'results.json fischer.coarse', '추정'),
  C(`가장 작은 범위에서는 만나는 짝 ${fine.length}개 중 표 밖 ${count(fine)['표 밖']}, 갈래 사이 빈 ${count(fine)['갈래 사이 빈']} 이고 막는 짝은 0 이다.`, 'S11', 'results.json fischer.fine', '추정'),
  C('시험 줄(거실동 면 온 유리)을 더하면 검사기는 가장 작은 범위에서 깊은 창 × 온 유리 하나를, 건물 하나로 뭉치면 낱창 벽 × 온 유리까지 둘을 잡는다.', 'S11', 'results.json fischer.fineTest·coarseTest', '원문확인'),
  C('#103 의 지어진 건물 여섯에서 층 범위의 막음 반례는 셋이었고 구역까지 쪼개면 하나(유니티 템플 중심 + 섬기는 칸 모으기)만 남았다.', 'S9', 'results.json forms.counterByFloor·counterFinest', '원문확인'),
];
R.move = `${imported[imported.length - moveCands.length]}~${cLastImp}, ${cSplit}`; R.fis = `${cF[0]}~${cF.at(-1)}`; R.chk = `${cChk[0]}~${cChk.at(-1)}`;
const figures = [F1(), F2(), F3(), F4(), F5(), F6()];
const grades = cl.reduce((o, c) => ({ ...o, [c.grade]: (o[c.grade] || 0) + 1 }), {});

// ---------- 표 ----------
const tBlock = { caption: `표 1. 갈래마다 짝과 빈 칸(merged.json 에서 셈). 보고서 사이 칸의 '옮길 후보'는 동의어 묶음으로 다른 갈래의 판정을 옮겨 올 수 있는 칸이고 추정이다.`, head: ['갈래', '짝', '함께', '조건부', '막음', '빈', '옮길 후보'], rows: T.map((t) => [t.branch, t.pairs, t.함께, t.조건부, t.막음, t.빈, t.cross ? aliasFill.filter((x) => { const bs = x.pair.map((p) => p.split(':')[0]); return t.branch.split('×').every((b) => bs.includes(b)); }).length : '-']) };
const tNames = { caption: '표 2. 보고서끼리 이름이 다르거나 같은 이름이 다른 것, 그리고 고치는 제안(제안은 모두 우리 해석이다).', head: ['무엇', '보고서와 이름', '근거', '제안'], rows: [
  ...ALIASES.map((g) => [`${g.id} ${g.level}`, g.members.join(', '), g.basis, g.level === '같은 것' ? `한 이름으로 합치고 갈래 꼬리표로 구분한다. 판정은 한 칸만 둔다` : '합치지 않고 "보이드 ⊃ 아트리움" 관계로 적는다']),
  ...homonyms.map((h) => ['같은 이름', `${h.branches.map((b) => `${b}:${h.f}`).join(', ')}`, '평면은 한 층에, 입면은 한 면에 건다', '이름은 두고 범위로 가른다(평면 거울 대칭 = 층 범위, 입면 = 면 범위)']),
  ...axisHomonyms.map((h) => ['형식과 축 값', `${h.br}:${h.f} / 입면 축 값 '${h.f}'`, '입면 축 값 목록(forms.mjs AXES)에 같은 글자가 있다', '축 값에는 축 이름을 붙여 부른다(예: 땅과 만남=물러남)']),
] };
const tCmp = { caption: '표 3. 동의어 묶음 사이 짝의 판정 비교. 같은 짝을 두 보고서가 따로 보았다.', head: ['짝(묶음)', '단면', '매스', '상태'], rows: aliasCompare.map((a) => [a.names.join(' × '), ...['단면', '매스'].map((b) => { const p = a.per.find((x) => x.br === b); return p ? `${p.pair.map((x) => x.split(':')[1]).join(' × ')}: ${p.verdict}${p.why ? ' — ' + p.why : ''}${p.claims.length ? ` [${P(b).report.replace('R-', '')} ${p.claims.join('·')}, ${p.grade}]` : ''}` : '-'; }), a.state]) };
const tMove = { caption: `표 4. 범위로 떼서가 아니라 자리를 옮기거나 다른 형식으로 바꿔야 풀리는 막음 ${moveCands.length}개. ADR-0056 이 평면 둘을 옮긴 까닭과 같은 꼴이다. 판정과 등급은 원래 보고서의 것이다.`, head: ['짝', '까닭', '풀이', '근거(원래 등급)'], rows: moveCands.map((r) => [`${r.branch} ${r.pair.map((x) => x.split(':')[1]).join(' × ')}`, `${r.kind ? r.kind + ': ' : ''}${r.why}`, r.split, `${r.report.replace('R-', '')} ${r.claims.join('·')} (${r.grade})`]) };
const tScope = { caption: '표 5. 함께 짝의 범위 말을 ADR-0042·0043 의 범위(건물·동·날개·층·구역·면·층 띠)에 대어 본 것. 대응은 우리 해석이다.', head: ['갈래', '보고서의 범위 말', '대응', '짝 수', 'ADR 범위에 있나'], rows: scopes.map((s) => [s.branch, s.scope, s.to, s.n, s.inAdr ? '있음' : '없음']) };
const tLines = { caption: '표 6. 피셔 하우스 형식 기록 일곱 줄(ADR-0042 꼴). 범위는 그림 5 의 이름이다.', head: ['줄', '갈래', '형식', '범위', '근거', '등급'], rows: LINES.map((l) => [l.id, l.br, l.f, SCOPE_NAME[l.scope], l.basis, l.grade]) };
const tMeet = { caption: '표 7. 가장 작은 범위에서 만나는 짝(ADR-0056)과 합친 표의 칸.', head: ['짝', '만나는 범위', '형식', '표의 칸'], rows: fine.map((r) => [`${r.a} + ${r.b}`, SCOPE_NAME[r.at], r.forms.join(' + '), r.result]) };
const tAll = { caption: `표 8. 막음과 조건부 ${blocked.length}개 전체(합친 표에서). 함께 ${nTog}개는 merged.json 에 있다.`, head: ['짝', '판정', '까닭', '풀이', '근거(원래 등급)'], rows: blocked.map((r) => [`${r.branch} ${r.pair.map((x) => x.split(':')[1]).join(' × ')}`, r.verdict + (r.verdict === '조건부' ? '(섬기는 칸이 가장자리, ADR-0056)' : ''), `${r.kind ? r.kind + ': ' : ''}${r.why}`, r.split, `${r.report.replace('R-', '')} ${r.claims.join('·')} (${r.grade})`]) };

// ---------- data.json ----------
const range = (a, b) => (a === b ? a : `${a}~${b}`);
const data = {
  id: 'R-2026-12-25-form-overlap-merge', title: '형식 넷의 겹침 표 합치기 v0: 평면·단면·입면·매스를 한 표로', date: '2026-12-25', dept: 'research', issue: 124,
  summary: [
    `네 보고서의 겹침 표를 스크립트로 한 표에 모았다: 형식 ${nForms}개, 짝 ${nAll}개. 보고서 안 ${nIn}짝은 함께 ${nTog}·조건부 ${nCond}·막음 ${nBlk}·빈 ${nFreeIn}, 보고서 사이 ${nCross}짝은 모두 빈 칸이다.`,
    `판정이 어긋난 짝은 0 이다. 대신 다른 이름 같은 것 넷(필로티=들어올리기=들어 올림 등), 같은 이름 하나(거울 대칭), 형식과 축 값이 같은 글자 셋이 있고, 한쪽만 판정한 짝이 ${oneSide.length}개다.`,
    `막음 ${blocked.length}개 중 ${moveCands.length}개는 범위가 아니라 자리를 옮기거나 다른 형식으로 바꿔야 풀린다. ADR-0056 이 평면 둘을 조건부로 옮긴 까닭과 같은 꼴이다(추정 분류).`,
    `피셔 하우스에 기록 일곱 줄을 적으면 가장 작은 범위에서 만나는 ${fine.length}짝이 모두 표 밖(${count(fine)['표 밖']})이거나 갈래 사이 빈 칸(${count(fine)['갈래 사이 빈']})이라, 표는 맞지도 틀리지도 않고 말하지 않는다. 막는 짝은 걸리지 않았다.`,
    `조립 회의에서 정할 것 셋: 같은 것 네 이름 합치기와 갈래 사이 빈 칸 읽기, 자리로 풀리는 막음 ${moveCands.length}개, 범위 말 맞추기. 등급 원문확인 ${grades['원문확인']} / 2차자료 ${grades['2차자료']} / 추정 ${grades['추정']}.`,
  ],
  abstract: `평면(#99)·단면(#101)·입면(#97)·매스(#98) 보고서는 저마다 형식 목록과 겹침 표(함께·막음)를 따로 만들었다. 이 보고서는 네 보고서의 forms.mjs 와 data.json 을 스크립트로 읽어, 짝마다 판정·까닭·범위·풀이·출처 주장·원래 등급을 같은 칸에 둔 표 하나로 합쳤다. 형식 ${nForms}개의 짝 ${nAll}개 가운데 판정이 있는 것은 ${nTog + nCond + nBlk}개이고, 모두 한 보고서 안의 짝이다. 보고서 사이에 걸친 ${nCross}짝은 하나도 판정되지 않았다. 같은 짝을 두 보고서가 다르게 판정한 곳은 없었다. 어긋남은 판정이 아니라 이름과 범위에 있었다. 단면의 필로티, 매스의 들어올리기, 입면의 들어 올림처럼 같은 것을 다른 이름으로 부른 묶음이 넷이고, 단면 표에는 범위 칸이 없으며, 매스는 ADR 범위 말에 없는 대지·단지를 쓴다. 막는 짝 ${blocked.length}개 가운데 ${moveCands.length}개는 범위를 떼는 것이 아니라 자리를 옮겨야 풀려서, ADR-0056 이 평면 둘을 조건부로 옮긴 것과 같은 처리를 기다린다. 피셔 하우스에 네 갈래 기록 일곱 줄을 범위와 함께 적어 검사하니 막는 짝은 걸리지 않았지만, 만나는 짝이 모두 갈래 사이 빈 칸이거나 표 밖 이름이어서 표는 이 집에 대해 아무것도 판정하지 못했다. 그래서 다음 일은 표를 더 채우기보다 이름을 합치고 갈래 사이에서 실제로 만나는 짝부터 보는 것이다.`,
  questions: [
    '네 보고서의 겹침 표를 같은 칸(짝, 함께·조건부·막음, 까닭, 범위, 출처)으로 옮기면 서로 어긋나는 짝이 있나.',
    '평면×단면, 매스×입면처럼 보고서 사이에 걸친 짝 가운데 아직 비어 있는 칸은 얼마나 되나.',
    '지어진 건물 하나에 네 갈래 형식 기록을 범위와 함께 적으면 표가 맞나.',
  ],
  sections: [
    { title: '1. 한 표로 옮기기', body: [
      `네 보고서의 겹침 표는 같은 생각에서 나왔다. **겹침 표**, 곧 두 형식이 한 범위에 함께 서는지(함께) 같은 범위에서는 막고 범위를 떼면 서는지(막음)를 짝마다 적은 표다 [C6]. 평면은 13개, 단면은 15개, 입면은 20개, 매스는 13개 형식을 보았다 [C1~C4]. 이 보고서는 네 표를 손으로 옮기지 않고 merge.mjs 가 각 보고서의 forms.mjs 를 그대로 읽어 합친다. 원래 행의 칸 순서가 보고서마다 달라서(단면은 함께 행에 범위가 없고 막음 행에 까닭 종류가 없다) 읽는 함수만 보고서마다 따로 두었다.`,
      `합친 표의 한 행은 짝, 판정, 까닭, 걸리는 범위, 풀이, 출처 보고서와 주장 ID, 원래 등급이다. 판정은 넷이다. 함께, **조건부**(조건이 맞으면 함께, ADR-0056 이 만든 칸), 막음, 빈이다 [C5]. 원래 등급은 근거로 단 주장 가운데 가장 약한 등급을 따랐다. 평면의 섬기는 칸 모으기 + 중심·아트리움 두 짝은 ADR-0056 결정 2 대로 막음에서 조건부로 옮겼고, 원래 판정은 행에 남겼다 [C5].`,
      { figure: 'F1' },
      `결과는 형식 ${nForms}개의 짝 ${nAll}개다. 한 보고서 안의 ${nIn}짝은 원래 판정 그대로 함께 ${nTog}, 조건부 ${nCond}, 막음 ${nBlk}, 빈 ${nFreeIn} 이다. 보고서 사이에 걸친 ${nCross}짝은 하나도 판정되지 않았다 [C12, F1]. 전체로 보면 판정이 있는 칸은 ${Math.round((nTog + nCond + nBlk) / nAll * 100)}% 이고, 나머지는 비어 있다 [F2].`,
      { table: tBlock },
      { figure: 'F2' },
    ] },
    { title: '2. 어긋나는 짝은 없고, 이름이 어긋난다', body: [
      `같은 짝을 두 보고서가 다르게 판정한 곳은 없었다. 같은 이름의 형식이 두 보고서에 있는 것은 평면과 입면의 '거울 대칭' 하나뿐인데, 평면은 한 층에, 입면은 한 면에 걸어서 짝이 겹치지 않는다 [C14]. 그래서 판정을 비교하려면 먼저 다른 이름으로 같은 것을 가리키는 형식을 묶어야 했다.`,
      `**동의어 묶음**, 곧 다른 보고서에서 다른 이름으로 같은 것을 가리키는 형식의 묶음은 넷이다. 우리 말로 바꾸면 A1 필로티 묶음(단면 필로티, 매스 들어올리기, 입면 들어 올림), A2 물러남 묶음, A3 내밈 묶음, A4 보이드 묶음(단면 보이드와 평면 아트리움, 일부만 겹침)이다. 근거는 원래 보고서의 뜻풀이다. #98 은 들어올리기를 "(필로티)"라 풀었고, ADR-0046 은 들어 올림을 필로티를 잰 값이라 했다 [C8, C9]. 물러남과 내밈은 두 보고서의 뜻풀이가 같은 말이다 [C10]. #101 은 쌓기 + 보이드를 아트리움이라 불렀다 [C11]. 이 밖에 단면 형식 '물러남'과 평면 형식 '격자'·'묶음'은 입면 보고서의 축 값과 글자가 같다 [C15, F3].`,
      { figure: 'F3' },
      `묶음 사이의 짝을 두 보고서에서 견주면 어긋남은 없다. 물러남 × 내밈은 단면과 매스 모두 막음이고 까닭도 같다("한 면이 줄면서 커질 수 없다"와 "같은 변이 안으로 가면서 밖으로 갈 수 없다") [${range(cFirstImp, imported[aliasCompare.reduce((n, a) => n + a.per.filter((p) => p.verdict !== '빈').length, 0) - 1])}]. 필로티 × 내밈도 둘 다 함께다. 다만 필로티 × 물러남은 매스만 함께로 적었고 단면은 비워 두었다 [C16]. 같은 짝을 한쪽만 본 것이다.`,
      { table: tCmp },
      `동의어 묶음을 쓰면 보고서 사이 빈 칸 가운데 ${fillJudged.length}개는 다른 보고서의 판정을 옮겨 올 수 있다(함께 ${fillByVerdict['함께'] || 0}, 막음 ${fillByVerdict['막음'] || 0}) [C13]. 예를 들어 평면 아트리움 × 단면 쌓기는 단면의 보이드 + 쌓기(함께)를 옮긴다. 옮긴 판정끼리 부딪친 칸은 없었다. 그러나 묶음 자체가 우리 해석이므로 이 ${fillJudged.length}칸은 판정으로 채우지 않고 '옮길 후보'로만 표에 세었다.`,
      { table: tNames },
    ] },
    { title: '3. 막음의 풀이와 범위 말', body: [
      `막는 짝은 "같은 범위에서는 막고 범위를 떼면 선다"는 뜻이다 [C6]. 그런데 막는 짝 ${blocked.length}개의 풀이 칸을 읽으면 ${moveCands.length}개는 범위를 떼는 것이 아니라 요소의 자리를 옮기거나(기둥을 안으로 물린다, 탑을 한 층 띄운다, 선큰을 몸통 밖에 판다) 다른 형식으로 바꿔야(차양 켜로 깊이를 만든다) 풀린다 [${range(imported[imported.length - moveCands.length], cLastImp)}, ${cSplit}]. ADR-0056 은 평면의 같은 꼴 둘을 "조건부 함께"로 옮겼다 [C5]. 우리 분류에서는 입면 다섯, 단면 하나, 매스 하나, 입면의 '다른 형식으로' 하나가 같은 처리를 기다린다 [F4].`,
      { figure: 'F4' },
      { table: tMove },
      `까닭 종류 칸도 풀이와 늘 맞지는 않는다. 까닭이 '자리'인데 풀이는 범위인 짝이 ${kindMismatch.length}개다(${kindMismatch.map((r) => r.pair.map((x) => x.split(':')[1]).join(' × ')).join(', ')}) [${cSplit}]. 단면 표에는 까닭 종류 칸이 아예 없다.`,
      `범위 말은 보고서마다 다르다. 평면은 한 층·날개·여러 층, 입면은 한 면·몸통 띠·1층 + 위층, 매스는 한 동·대지·단지·기단 위를 쓴다. 이를 ADR-0042 의 범위(건물·동·날개·층·구역)와 ADR-0043 의 면·층 띠에 대면 단면 함께 짝 ${noScope}개는 범위 칸이 비어 있고, ${offVocabN}개는 ADR 범위 말에 없다 [C7, ${cScope}]. 가장 작은 범위에서 판정하려면(ADR-0056) 범위 말이 먼저 하나여야 한다.`,
      { table: tScope },
    ] },
    { title: '4. 피셔 하우스 한 채에 적어 보기', body: [
      `**형식 기록**, 곧 형식 이름 + 걸리는 범위 한 줄을 한 건물에 여러 줄 두는 꼴로 피셔 하우스를 적었다 [C6]. 피셔 하우스는 7.77 m 정사각 침실동과 8.69 × 7.16 m 거실동이 45° 로 이어지고, 거실동 천장은 18 ft, 집 전체가 한 층 높이 돌 기단 위에 있다 [${cF[0]}~${cF[2]}]. #106 은 이 집을 돌려 맞댐(건물)과 두 층 높이 한 칸(거실동) 두 줄로 적었다 [${cF[3]}]. 여기에 네 갈래 형식 이름을 범위마다 붙여 일곱 줄을 만들었다 [F5].`,
      { figure: 'F5' },
      { table: tLines },
      `일곱 줄 가운데 셋만 원문 서술이나 #106 기록에 기댄다. 매스의 맞물리기는 #98 유형에는 있지만 겹침 표의 13개 밖이고 [${cF[5]}], 평면 열린 한 칸과 입면 두 줄은 기억에 기댄 추정이다 [${cF[6]}, ${cF[7]}]. 국가등록문서 원문은 이 세션에서 접속이 막혀 다시 확인하지 못했다.`,
      `검사는 두 줄이 만나는 범위에서 짝을 합친 표에 댄다. 건물 하나로 뭉치면 ${coarse.length}짝이 만나고 표가 판정하는 것은 함께 둘(단면 쌓기 + 이중 층고, 입면 낱창 벽 + 깊은 창)뿐이다 [${cChk[0]}]. ADR-0056 대로 가장 작은 범위에서 보면 침실동과 거실동이 갈라져 그 둘도 만나지 않고, 남는 ${fine.length}짝은 표 밖 ${count(fine)['표 밖']}과 갈래 사이 빈 ${count(fine)['갈래 사이 빈']} 이다 [${cChk[1]}, F6]. 막는 짝은 걸리지 않았다. 우리 말로 바꾸면 표는 이 집과 맞는 것이 아니라 이 집에 대해 말하지 않는다.`,
      { figure: 'F6' },
      { table: tMeet },
      `검사기가 막는 짝을 잡는지는 시험 줄로 보았다. 거실동 면에 '온 유리'를 더하면 가장 작은 범위에서 깊은 창 × 온 유리를 잡고, 건물 하나로 뭉치면 침실동 면의 낱창 벽 × 온 유리까지 잡는다 [${cChk[2]}]. #103 이 지어진 건물 여섯에서 본 것과 같다. 층으로 뭉치면 반례가 셋, 구역까지 쪼개면 하나였다 [${cChk[3]}].`,
    ] },
  ],
  conclusion: [
    `보고서 안의 판정은 서로 어긋나지 않는다. 같은 짝을 두 보고서가 본 곳에서 판정과 까닭이 같았다 [C16]. 그래서 우리에게는 네 표를 다시 판정할 일이 아니라, 같은 것을 가리키는 네 이름(A1~A4)을 합치고 한쪽만 본 짝을 맞추는 일이 남는다.`,
    `보고서 사이 ${nCross}짝은 모두 비어 있고, 피셔 하우스에서 실제로 만난 짝은 바로 이 빈 칸과 표 밖 이름이었다 [C12, ${cChk[1]}]. 그래서 표를 ${nCross.toLocaleString('en-US')}칸 모두 채우기보다 지어진 건물 기록에서 만나는 갈래 사이 짝부터 판정하는 편이 검사로 쓸 표를 빨리 만든다. 빈 칸은 지금처럼 "알리지 않음"으로 읽는다.`,
    `막음 ${moveCands.length}개는 자리로 풀리는 짝이라 ADR-0056 의 조건부와 같은 처리를 기다리고, 범위 말은 단면의 빈 칸과 대지·단지 때문에 아직 하나가 아니다 [${cSplit}, ${cScope}]. 가장 작은 범위 판정(ADR-0056)이 제대로 돌려면 이 둘을 먼저 정해야 한다. 남은 일은 피셔 하우스의 추정 줄을 원문으로 확인하고, 쿤스트할처럼 단면 형식이 많은 두 번째 건물로 같은 검사를 하는 것이다.`,
  ],
  claims: cl,
  method: `네 보고서의 forms.mjs(FORMS·TOGETHER·BLOCKED)를 import 하고 data.json 의 주장 등급을 읽어 merge.mjs 로 합쳤다(merged.json). 손으로 적은 것은 ADR-0056 의 두 짝, 동의어 묶음 넷, 범위 말 대응, 막음 풀이를 가르는 낱말 규칙뿐이고 모두 merge.mjs 위쪽에 있다. 피셔 하우스 기록은 #106 log.mjs 의 치수와 기록에서 가져왔고 fischer.mjs 에서 범위 나무(건물 ⊃ 동 ⊃ 면)를 두고 두 줄이 만나는 범위에서 표를 찾았다. 검사 ${checks.length}개(${checks.filter((c) => c.pass).length} 통과)는 results.json 에 있다.`,
  limitations: [
    '동의어 묶음, 범위 말 대응, 막음 풀이 가르기는 원래 보고서의 글을 읽은 우리 해석이다(추정). 묶음이 틀리면 옮길 후보 수와 한쪽만 판정 수가 바뀐다.',
    '피셔 하우스 국가등록문서(npgallery.nps.gov)는 이 세션에서 접속이 막혀 다시 열지 못했다. 치수는 #106 이 읽은 값을 2차자료로 썼고, 평면 열린 한 칸과 입면 두 줄은 기억에 기댄 추정이다.',
    '피셔 하우스 한 채는 단면 형식이 적고 막는 짝이 나올 자리가 거의 없다. 표가 맞는다는 증거가 아니라 표가 판정하지 못한다는 사례다.',
    '#103 의 지어진 건물 판정(평면만)과 #117 의 섞인 매스 결과는 합친 표의 칸에 넣지 않았다. 행의 판정은 네 보고서의 원래 판정과 ADR-0056 만 따른다.',
    '3D 뷰어 도판은 넣지 않았다(선택).',
  ],
  next: [
    '갈래 사이 짝 판정 v0: 지어진 건물 기록(피셔, 쿤스트할, #103 여섯)에서 실제로 만나는 갈래 사이 짝만 골라 판정하고, 동의어로 옮긴 후보 ${fillJudged.length}칸과 견준다.',
    '피셔 하우스 기록을 국가등록문서 원문으로 확인하고, 쿤스트할을 두 번째 건물로 같은 검사를 한다(단면 형식이 많아 막는 짝이 걸릴 자리가 있다).',
  ],
  sources,
  figures,
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`짝 ${nAll}(안 ${nIn}: 함께 ${nTog} 조건부 ${nCond} 막음 ${nBlk} 빈 ${nFreeIn} / 사이 ${nCross} 빈), 옮길 후보 ${fillJudged.length}, 같은 것 ${fillSame}, 한쪽만 ${oneSide.length}, 어긋남 ${disagree.length}, 자리 풀이 막음 ${moveCands.length}, 피셔 fine ${JSON.stringify(count(fine))} coarse ${JSON.stringify(count(coarse))}, 등급 ${JSON.stringify(grades)}, 검사 ${checks.filter((c) => c.pass).length}/${checks.length}`);
