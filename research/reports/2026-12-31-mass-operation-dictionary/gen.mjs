#!/usr/bin/env node
// #171 생성: 셈(stats.mjs) + 그림(ops.mjs, models.mjs) + 글(article.mjs) → data.json, 그리고 고르는 화면 pick.html.
// 사용: node research/reports/2026-12-31-mass-operation-dictionary/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-31-mass-operation-dictionary
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { raster, count, gfa, sarea } from './mass.mjs';
import { OPS, BASE } from './ops.mjs';
import { drawStep, panelsFigure, render } from './draw.mjs';
import { STARTS, axisTests, PICKS, PICK_ORDER } from './models.mjs';
import { stats } from './stats.mjs';
import { article } from './article.mjs';
import { pickHtml } from './pick.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const S = stats();
const op = (name) => OPS.find((o) => o.name === name);
const opStep = (o, title = `${o.name} · ${S.per[o.name].n}채`) => { const [solids, ghost] = o.geo(); return { title, shapes: drawStep({ solids, ghost }) }; };

const figs = {};
// 그림 1: 같은 덩어리에 갈래마다 하나
figs.F1 = panelsFigure('F1', [
  { title: '같은 덩어리 18 × 12 × 12 m', shapes: drawStep({ solids: [OPS[0].geo()[1][0]].map((s) => ({ ...s, tone: 'mass' })) }) },
  opStep(op('휘기'), '축: 휘기'), opStep(op('맞물리기'), '만남: 맞물리기'), opStep(op('중정 파기'), '비움: 중정 파기'), opStep(op('끌어올리기'), '면: 끌어올리기'), opStep(op('열주 두르기'), '겉: 열주 두르기'),
], '같은 덩어리 하나에 다섯 갈래의 조작을 하나씩 준 것. (a) 시작 덩어리 (b) 축이 꼴을 정한다: 축을 호로 휜다 (c) 덩어리끼리 만난다: 돌린 덩어리가 파고든다 (d) 비워 낸다: 가운데를 하늘까지 비운다 (e) 면을 다룬다: 한 모서리를 들어 지붕을 기울인다 (f) 겉에 두른다: 둘레에 기둥 열. 파랑은 그 조작이 바꾼 것, 옅은 선은 이전 덩어리. 12-29 회의 스케치와 같은 등각이고 층선은 그리지 않았다 [C2].');
// 그림 2: 시작 도형 다섯
figs.F2 = panelsFigure('F2', STARTS.map(([title, d]) => ({ title, shapes: drawStep(d) })),
  '시작 도형 다섯 값. 같은 20 × 14 m 땅(옅은 선) 위에서 (a) 땅에 맞춘 덩어리 (b) 기둥 격자와 판 (c) 쓰임마다 나눈 덩어리(가게, 위 주거, 계단탑) (d) 축을 긋고 한 층 폭을 입힌 것(점쇄선이 축) (e) 틈을 두고 흩은 채. 108채를 이 다섯으로 매겼다(표 2-1) [C43].');
// 그림 3~12: 갈래마다 조작 하나씩
const BR = [['A', 'F3', 'F4'], ['B', 'F5', 'F6', 'F7'], ['C', 'F8', 'F9'], ['D', 'F10', 'F11'], ['E', 'F12']];
const branchFigIds = {};
for (const [b, ...ids] of BR) {
  const list = OPS.filter((o) => o.b === b), per = Math.ceil(list.length / ids.length);
  branchFigIds[b] = ids;
  ids.forEach((id, k) => {
    const part = list.slice(k * per, (k + 1) * per);
    // 휴대폰에서 두 칸씩 놓이므로 칸 수가 홀수면 맨 앞에 시작 덩어리를 둔다(마지막 칸만 커지지 않게)
    const lead = part.length % 2 ? [{ title: '시작: 같은 덩어리', shapes: drawStep({ solids: BASE() }) }] : [];
    const L = 'abcdefg';
    figs[id] = panelsFigure(id, [...lead, ...part.map((o) => opStep(o))],
      `${{ A: '축이 꼴을 정한다', B: '덩어리끼리 만난다', C: '비워 낸다', D: '면을 다룬다', E: '겉에 두른다' }[b]}(${k + 1}/${ids.length}): 같은 덩어리(18 × 12 × 12 m)에 조작 하나씩만 준 것. ${lead.length ? '(a) 시작 덩어리 ' : ''}${part.map((o, i) => `(${L[i + lead.length]}) ${o.name}`).join(' ')}. 칸 제목의 수는 108채 가운데 그 조작이 나온 건물 수다. 파랑은 바뀐 것, 옅은 선은 이전 덩어리. 치수는 예시다 [C40].`);
  });
}
// 그림 13~15: 축을 먼저 긋는 시험
const tests = axisTests().map((t) => {
  const R = raster(t.final()), foot = count(R.L[0]) * 0.25, area = Math.abs(sarea(t.site)), g = gfa(R);
  return { ...t, foot, area, bcr: (foot / area) * 100, far: (g / area) * 100, gfa: g };
});
const tf = { ㄷ: 'F13', 가지: 'F14', 곡선: 'F15' };
const tcap = {
  ㄷ: (t) => `ㄷ자를 축에서 시작하기(땅 24 × 30 m, ${t.area.toFixed(0)} m²). (a) 남쪽 길로 열린 ㄷ자 축을 긋는다 (b) 축에 폭 6.5 m 를 한 층 입힌다 (c) 3층으로 올린다 (d) 큰 조작 하나: 북쪽 몸통만 한 층 더 올려 주와 종을 가른다. 날개 사이 마당 ${t.gap} m 가 날개 높이 10.8 m 보다 넓다. 건폐율 ${t.bcr.toFixed(1)}%, 연면적 약 ${Math.round(t.gfa)} m² [C49].`,
  가지: (t) => `가지를 축에서 시작하기(땅 36 × 24 m, ${t.area.toFixed(0)} m²). (a) 북쪽 등뼈와 남쪽으로 내린 가지 둘 (b) 폭 7 m 를 한 층 입힌다 (c) 3층으로 올린다 (d) 큰 조작 하나: 가지만 한 층 낮춰 등뼈가 주가 되게 한다. 가지 사이 ${t.gap} m 가 높이보다 넓다. 건폐율 ${t.bcr.toFixed(1)}%, 연면적 약 ${Math.round(t.gfa)} m² [C49].`,
  곡선: (t) => `곡선 축에서 시작하기(남쪽 길이 R 46 m 로 굽는 땅, ${t.area.toFixed(0)} m²). (a) 길과 나란한 원호 축(#27 의 경로, #34 의 원호 띠) (b) 폭 8 m 를 한 층 입힌다 (c) 4층으로 올린다 (d) 큰 조작 하나: 지붕을 한 면으로 두고 서쪽 끝을 낮춘다. 건폐율 ${t.bcr.toFixed(1)}%, 연면적 약 ${Math.round(t.gfa)} m² [C38, C39, C49].`,
};
for (const t of tests) figs[tf[t.key]] = panelsFigure(tf[t.key], t.steps.map(([title, d]) => ({ title, shapes: drawStep(d) })), tcap[t.key](t), { flow: true });
// 그림 16~17: 정돈 규칙의 짝
const pk = (id, title) => { const p = PICKS.find((q) => q.id === id); return { title, shapes: drawStep({ solids: p.solids(), ground: p.ground }) }; };
figs.F16 = panelsFigure('F16', [pk(1, '선 맞춤: 지킴'), pk(2, '선 맞춤: 어김'), pk(3, '어긋냄의 까닭: 있음'), pk(4, '어긋냄의 까닭: 없음')],
  '정돈 규칙의 짝 ①. 같은 300 m² 근생 땅(15 × 20 m, 옅은 선)에서 (a) 덧붙인 덩어리가 본체의 서쪽 변과 2층 높이에 맞는다 (b) 같은 덩어리가 0.7 m 어긋나고 높이가 층에 안 맞는다 (c) 비스듬한 길에 맞춰 몸통 전체를 돌렸다(돌린 까닭이 땅에 보인다) (d) 네모난 땅에서 상자 하나만 17° 돌려 꽂았다(12-29 의 "피자박스"). 파랑은 규칙이 걸리는 덩어리 [C3, C4, C46].');
figs.F17 = panelsFigure('F17', [pk(5, '주와 종: 있음'), pk(6, '주와 종: 없음'), pk(7, '큰 생각: 하나'), pk(8, '큰 생각: 넷')],
  '정돈 규칙의 짝 ②. (a) 큰 몸통 옆에 작은 코어 탑(코어 내놓기) (b) 크기가 비슷한 두 덩어리가 맞물려 어느 쪽이 주인지 모른다 (c) 작은 중정 하나 (d) 중정 대신 비틀기·기울이기·내밀기를 한 덩어리에 한꺼번에. 파랑은 규칙이 걸리는 덩어리 [C46, C47].');

const order = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17'];
const art = article(S, { tests, branchFigIds });
art.figures = order.map((id) => figs[id]);
const n = (g) => art.claims.filter((c) => c.grade === g).length;
art.summary = art.summary.map((l) => l.replace('{{counts}}', `주장 ${art.claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(art, null, 1) + '\n');
writeFileSync(join(DIR, 'pick.html'), pickHtml(PICKS, PICK_ORDER, render));
console.log(`data.json: 도판 ${art.figures.length}, 칸 ${art.figures.reduce((s, f) => s + f.panels.length, 0)}, 주장 ${art.claims.length} (원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}); pick.html ${PICKS.length}안`);
