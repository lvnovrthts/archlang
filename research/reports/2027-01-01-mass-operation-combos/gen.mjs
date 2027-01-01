#!/usr/bin/env node
// #182 생성: 셈(stats.mjs) + 그림(models.mjs, #171 의 draw.mjs) + 글(article.mjs) → data.json, 그리고 고르는 화면 pick.html.
// 사용: node research/reports/2027-01-01-mass-operation-combos/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-01-mass-operation-combos
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawStep, panelsFigure, axisLine } from '../2026-12-31-mass-operation-dictionary/draw.mjs';
import { stats, FAM } from './stats.mjs';
import { comboSteps, PICKS, PICK_ORDER, S15 } from './models.mjs';
import { article } from './article.mjs';
import { pickHtml } from './pick.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const S = stats();
const r2 = (v) => +v.toFixed(2);
const rectP = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [r2(x), r2(y)]), role });
const T = (x, y, text, anchor = 'middle', size = 's') => ({ kind: 'text', at: [r2(x), r2(y)], text, anchor, size });

// 막대 묶음 그림: groups = [{ title, rows: [[이름, 값, role]] }]
function barsFigure(id, groups, caption, k = 0.9) {
  const L = 34, sh = []; let y = 0; const rowsN = groups.reduce((s, g) => s + g.rows.length + 1.4, 0), H = rowsN * 5.2 + 2;
  y = H - 3;
  for (const g of groups) {
    sh.push(T(0, y, g.title, 'start')); y -= 5.2;
    for (const [name, v, role = 'mass'] of g.rows) { sh.push(T(L - 1.5, y, name, 'end')); if (v > 0) sh.push(rectP(L, y - 1.8, L + v * k, y + 1.8, role)); sh.push(T(L + v * k + 1.5, y, String(v), 'start')); y -= 5.2; }
    y -= 2;
  }
  const W = L + Math.max(...groups.flatMap((g) => g.rows.map((r) => r[1]))) * k + 10;
  return { id, view: 'diagram', width: r2(W), height: r2(H), shapes: sh, caption };
}
const figs = {};
const nl = S.allLinks.length;
figs.F1 = barsFigure('F1', [
  { title: '건물마다 조작 수(108채)', rows: Object.entries(S.nopsDist).map(([n, v]) => [`${n}개`, v, n === '1' ? 'ghost' : 'mass']) },
  { title: `조작 사이의 관계(고리 ${nl}개)`, rows: [['이어받음', S.rel.이, 'zone'], ['대비', S.rel.대, 'mass'], ['따로', S.rel.따, 'ghost']] },
  { title: '뒤 조작이 받은 것(겹쳐 셈)', rows: [['자리', S.hand.자, 'zone'], ['같은 까닭', S.hand.까, 'zone'], ['선', S.hand.선, 'zone'], ['아무것도', S.hand.없음, 'ghost']] },
], `108채의 조작 수와, 둘 이상을 엮은 ${S.rec.length}채의 고리 ${nl}개. 고리는 둘째 조작부터 "앞 조작에게서 무엇을 받았나"를 우리가 적은 것이고(추정), 같은 까닭은 두 조작의 까닭 값이 같으면 셈했다. 한 고리가 자리와 까닭을 함께 받으면 두 번 센다 [C4, C12, C13].`);
// 무리 차례 격자
const keys = Object.keys(FAM), short = { 축: '축', 여럿: '여럿', 단: '기단탑', 붙임: '붙임', 비움: '비움', 들기: '들기', 윤곽: '윤곽', 지붕: '지붕', 겉: '겉', 구조: '구조' };
{
  const cs = 8, L = 16, top = keys.length * cs, sh = [], mx = Math.max(...keys.flatMap((a) => keys.map((b) => S.trans[a][b])));
  keys.forEach((a, i) => { sh.push(T(L - 1.2, top - i * cs - cs / 2, short[a], 'end')); keys.forEach((b, j) => {
    const v = S.trans[a][b], x = L + j * cs, y = top - (i + 1) * cs;
    sh.push(rectP(x, y, x + cs, y + cs, 'grid'));
    if (v) { const s = (cs - 1.2) * Math.sqrt(v / mx), cx = x + cs / 2, cy = y + cs / 2; sh.push(rectP(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, 'zone')); sh.push(T(cx, cy, String(v))); }
  }); });
  keys.forEach((b, j) => sh.push(T(L + j * cs + cs / 2, top + 3, short[b])));
  sh.push(T(L + keys.length * cs / 2, top + 8, '뒤 조작의 무리 →'));
  sh.push(T(0, top + 8, '앞 ↓', 'start'));
  figs.F2 = { id: 'F2', view: 'diagram', width: r2(L + keys.length * cs + 2), height: r2(top + 11), shapes: sh, caption: `이웃한 두 조작의 무리(줄: 앞, 칸: 뒤). 네모의 넓이가 고리 수에 비례한다. 축·여럿·기단탑 줄에 수가 몰리고 그 칸 열은 비어 있다: 몸을 정하는 조작이 먼저 오고, 붙임·지붕·겉은 뒤에 온다. 무리는 우리가 조작 사전을 열로 묶은 것이다(표 1) [C14, C15].` };
}
// 관찰 / 기댓값
{
  const L = 46, k = 4, sh = [], rows = S.combos, H = rows.length * 7 + 8;
  rows.forEach((c, i) => { const y = H - 6 - i * 7; sh.push(T(L - 1.5, y, `${c.id} ${c.name}`.slice(0, 22), 'end'));
    sh.push(rectP(L, y - 0.4, L + c.exp * k, y + 2.2, 'ghost')); sh.push(rectP(L, y - 2.4, L + c.obs * k, y - 0.4, c.p < 0.05 ? 'zone' : 'mass'));
    sh.push(T(L + Math.max(c.obs, c.exp) * k + 1.5, y, `${c.obs} / ${c.exp}${c.p < 0.05 ? ' *' : ''}`, 'start')); });
  sh.push(T(L, H - 1.5, '아래 막대: 관찰한 채 수, 위 옅은 막대: 우연히 함께 나올 기댓값', 'start'));
  figs.F3 = { id: 'F3', view: 'diagram', width: r2(L + 17 * k + 16), height: r2(H + 1), shapes: sh, caption: `되풀이되는 엮음 열하나의 관찰 / 기댓값. 기댓값은 건물마다 조작 수와 조작마다 나온 건물 수를 그대로 둔 채 108채의 조작을 ${S.perms}번 섞어(커브볼) 얻은 평균이다. *는 섞은 표에서 관찰만큼 나올 확률이 0.05 아래인 것. 엮음을 열하나 시험했으므로 0.05 하나쯤은 우연일 수 있다 [C16, C17].` };
}
// 엮음 그림
const KF = {};
S.combos.forEach((c, i) => {
  const id = `F${4 + i}`; KF[c.id] = id;
  const steps = comboSteps(c.id, axisLine).map(([title, d]) => ({ title, shapes: drawStep(d) }));
  figs[id] = panelsFigure(id, steps, `${c.id} ${c.name}: (a)→(d) 차례. 파랑은 그 칸에서 바뀐 것, 옅은 선은 이전 상태. 108채에서 ${c.obs}채(기댓값 ${c.exp}), 예: ${c.names.slice(0, 4).join(', ')}. 덩어리 치수는 예시이고 실제 건물을 옮긴 것이 아니다 [C${30 + i}].`, { flow: true });
});
// 고르기 그림
const pk = (id) => { const p = PICKS.find((q) => q.id === id); return { title: `안 ${id}: 조작 ${p.n}`, shapes: drawStep({ solids: p.solids(), ground: p.ground || S15 }) }; };
const nf = 4 + S.combos.length;
figs[`F${nf}`] = panelsFigure(`F${nf}`, [1, 2, 3, 4].map(pk), '지저분함 시험 ① 조작 수만 늘린 안(수 A). 같은 300 m² 땅(15 × 20 m, 점선, 남쪽이 길)에서 (a) 기단과 탑 (b) 탑에 박공 (c) 기단에 1층 통로 (d) 탑 위층을 길 쪽으로 내밀기. 넷 모두 선을 맞추고, 조작마다 자리가 다르고, 뒤 조작이 앞 조작의 자리를 받는다 [C27].', { flow: true });
figs[`F${nf + 1}`] = panelsFigure(`F${nf + 1}`, [5, 6, 7, 8].map(pk), '지저분함 시험 ② 다른 갈래로 조작 수만 늘린 안(수 B). (a) 나란한 세 동 (b) 동마다 박공 (c) 2층 다리 (d) 앞 동 1층을 들어 올림. 책임자가 든 "여러 덩어리 + 지붕"의 엮음이다 [C27].', { flow: true });
figs[`F${nf + 2}`] = panelsFigure(`F${nf + 2}`, [2, 9, 11, 13, 14, 16].map(pk), '지저분함 시험 ③ 조작 둘에서 하나씩 바꾼 안. (a) 기준(안 2) (b) 맞춘 선 어김: 탑이 기단 변에서 0.6~0.7 m 어긋나고 층 높이가 안 맞음 (c) 까닭 없음: 네모난 땅에서 탑만 12° 돌림 (d) 까닭 있음: 비스듬한 길에 맞춰 같은 각만큼 돌림 (e) 자리 다툼: 한 지붕에 박공과 들린 외쪽 (f) 크기 비슷: 기단과 탑이 거의 같은 크기 [C27].');
figs[`F${nf + 3}`] = panelsFigure(`F${nf + 3}`, [4, 10, 12, 15, 17, 8].map(pk), '지저분함 시험 ④ 조작 넷에서 하나씩 바꾼 안. (a) 기준(안 4) (b) 맞춘 선 어김 (c) 까닭 없음 (d) 자리 다툼(탑 지붕에 박공과 들린 외쪽) (e) 크기 비슷 (f) 다른 갈래의 넷(안 8). 조작 수가 지저분함을 정한다면 (a)~(f)가 고르게 지저분하게 보여야 하고, 다른 것이 정한다면 (a)와 (f)는 깔끔하게 남아야 한다 [C27].');
const order = Object.keys(figs).sort((a, b) => +a.slice(1) - +b.slice(1));
const art = article(S, { KF, nf });
art.figures = order.map((id) => figs[id]);
const n = (g) => art.claims.filter((c) => c.grade === g).length;
art.summary = art.summary.map((l) => l.replace('{{counts}}', `주장 ${art.claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(art, null, 1) + '\n');
writeFileSync(join(DIR, 'pick.html'), pickHtml(PICKS, PICK_ORDER, S15));
console.log(`data.json: 도판 ${art.figures.length}, 주장 ${art.claims.length} (원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}); pick.html ${PICKS.length}안`);
