#!/usr/bin/env node
// 기록 → 부재 → 뷰어·평면·단면·검사표가 든 한 장짜리 페이지. 실행: node gen.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { figureSvg, esc } from '../../../scripts/report/lib.mjs';
import { modelHtml, modelProblems, viewerScript, VIEWER_CSS } from '../../../scripts/report/viewer3d.mjs';
import { LOG } from './house.mjs';
import { checks } from './check.mjs';
import { plan, section } from './draw.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const { out, m, bad, areas } = checks();
if (out.some((o) => !o.ok)) throw new Error(`검사 실패: ${out.filter((o) => !o.ok).map((o) => o.name)} ${bad}`);
// 뷰어의 정적 스타일은 이미 만든 보고서와 같게 쓴다
const css = readFileSync(join(DIR, '../../reports/2026-12-24-mixed-program-mass/index.html'), 'utf8').match(/<link rel="preconnect"[\s\S]*?<\/head>/)[0].replace('</head>', '').replace(/<style>\s*\.v3 \{[\s\S]*?<\/style>/, '');
const model = {
  view: [-0.5, 0.42],
  legend: [{ tone: 'a', label: '함께 쓰는 방' }, { tone: 'b', label: '작업·주차' }, { tone: 'c', label: '혼자 쓰는 방' }, { tone: 'd', label: '옥상 마당' }],
  groups: [{ id: 'south', label: '남쪽 벽', on: true }, { id: 'fur', label: '가구', on: true }],
  steps: LOG.map((l) => ({ n: l.n, text: l.말 })),
  cuts: m.levels.map((z) => `${z.toFixed(2)}m`),
  parts: m.parts.map(({ solid, ...p }) => (p.tone === 'ghost' && solid ? { ...p, tone: 'wall' } : p)),
};
const f = { id: '집', model };
const P = modelProblems(f, '집'); if (P.length) throw new Error(P.join('\n'));
// 반 층마다 자르므로 자르기 막대의 이름만 바닥 높이로 바꾼다(뷰어 원본은 고치지 않는다)
const a = "cut + '층까지'", js = viewerScript(); if (!js.includes(a)) throw new Error('뷰어가 바뀌었다');
const script = js.replace(a, "M.cuts[cut - 1] + '까지'").replace("'전체 층'", "'모두'");
const plans = [plan(m, { west: 0, east: -1.35, title: '(a) 들어오는 바닥: 현관 0, 작업실 -1.35' }), plan(m, { west: 2.7, east: 1.35, title: '(b) 주방 1.35, 거실 2.7' }), plan(m, { west: 5.4, east: 4.05, title: '(c) 옷방 4.05, 침실 5.4' }), plan(m, { west: 8.1, east: 6.75, core: [5.4, 7.95], title: '(d) 옥상 마당 6.75' })];
const fmt = (v) => (Array.isArray(v) ? `[${v.map(fmt).join(', ')}]` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${k}: ${fmt(x)}`).join(', ')}}` : String(v));
const dsl = (l) => `${l.동사} ${fmt(l.인자)}`;
const found = [
  ['계단참이 방의 바닥이 된다', '정의서는 계단참을 "레벨이 없는 판"으로 둔다(ADR-0055). 이 집에서는 참이 동쪽 방들의 바닥 높이다. 계단에 <code>잇는: [H1, H2]</code> 칸을 새로 넣어 풀었다.'],
  ['창의 높이를 적을 칸이 없다', '뚫기에는 벽을 따라 잰 자리와 폭만 있다. <code>레벨, 턱, 높이</code> 셋을 더했다. 벽 하나가 서로 다른 바닥을 끼고 있어서, 어느 바닥에서 잰 턱인지도 적어야 했다.'],
  ['벽이 어디까지 올라가는지 정하는 규칙이 없다', '벽에 오늘 정한 <code>쓰는</code> 칸을 붙이고 그 범위의 높이를 따라가게 했다. 코어에만 쓰려던 칸이 벽에도 맞았다.'],
  ['레벨 범위는 잘 섰다', '오늘 회의에서 정한 뒤 처음 써 봤다. 한 덩어리에 두 줄이면 반 층 어긋난 집이 적힌다.'],
];
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>반 층씩 오르는 집</title>
${css}
${VIEWER_CSS}
<style>
  .house { max-width: 760px; margin: 0 auto; padding: 24px 16px 64px; }
  .house h1 { font-size: 26px; line-height: 1.3; margin: 0 0 8px; text-wrap: balance; } .house h2 { font-size: 19px; margin: 40px 0 8px; }
  .house p { margin: 0 0 12px; line-height: 1.7; } .house .v3 { margin: 16px 0 8px; } .house .hint { font-size: 14px; color: var(--text-secondary); }
  .house .v3-view { height: min(520px, 68vh); }
  .plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; } .plans figure, .sec { margin: 0; } .plans svg, .sec svg { width: 100%; height: auto; display: block; }
  .house figcaption { font-size: 14px; color: var(--text-secondary); margin-top: 4px; }
  .house table { width: 100%; border-collapse: collapse; font-size: 14px; } .house td, .house th { text-align: left; vertical-align: top; padding: 8px 8px 8px 0; border-bottom: 1px solid var(--border); font-variant-numeric: tabular-nums; }
  .house ol.log { list-style: none; margin: 0; padding: 0; } .house .log li { display: grid; grid-template-columns: 28px minmax(0, 1fr); padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 15px; } .house .log b { color: var(--text-muted); font-weight: 500; }
  .house .log code { display: block; font-size: 12px; color: var(--text-secondary); overflow-wrap: anywhere; margin-top: 2px; background: none; padding: 0; }
  .house dt { font-weight: 500; margin-top: 12px; } .house dd { margin: 2px 0 0; line-height: 1.7; }
  .house details summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; color: var(--text-secondary); }
</style>
</head>
<body>
<main class="house">
<h1>반 층씩 오르는 집</h1>
<p>10 × 6 m 필지에 액션 기록 ${LOG.length}줄로 지은 단독주택이다. 계단을 가운데 세우고 양쪽 방을 반 층 어긋나게 놓았다. 여덟 단을 오를 때마다 방이 하나씩 나온다: 작업실, 현관, 주방, 거실, 옷방과 욕실, 침실, 옥상 마당.</p>
${modelHtml(f, esc)}
<p class="hint">위 막대를 밀면 기록이 한 줄씩 쌓인다. 아래 막대는 고른 바닥보다 높은 것을 걷어 낸다. "남쪽 벽"을 끄고 "정면"을 누르면 단면 투시처럼 안이 보인다.</p>

<h2>왜 이렇게 놓았나</h2>
<p>북쪽 1.5 m 와 나머지 0.5 m 를 비우면 집의 깊이는 4 m 만 남는다. 복도를 둘 폭이 없다. 그래서 U자 계단의 홀을 서쪽 방의 문 앞으로, 계단참을 동쪽 방의 문 앞으로 썼다. 안쪽 깊이 3.6 m 가 홀 0.89, 계단 1.82, 참 0.89 로 나뉜다.</p>
<p>자동차는 서쪽 아래에 넣었다. 거실은 그 위로 올라가 도로에서 떨어지고, 동쪽은 한 층 낮게 끝나 그 지붕이 침실에서 여덟 단 위의 마당이 된다.</p>

<h2>평면</h2>
<div class="plans">${plans.map((p) => `<figure>${figureSvg({ id: 'P', view: 'plan', width: 10, height: 6, shapes: p.shapes }, { px: 360, pad: 26 })}<figcaption>${esc(p.title)}</figcaption></figure>`).join('\n')}</div>
<p class="hint">위가 북쪽이다. 서쪽과 동쪽을 저마다의 바닥에서 1.2 m 위로 잘랐다.</p>

<h2>단면</h2>
<figure class="sec">${figureSvg({ id: 'S', view: 'section', ...section(m) }, { px: 640, pad: 20 })}<figcaption>집 가운데를 동서로 자르고 북쪽을 본 모습. 왼쪽이 서쪽이다.</figcaption></figure>

<h2>다시 재 본 것</h2>
<table><thead><tr><th>항목</th><th>이 집</th><th>기준</th></tr></thead><tbody>${out.map((o) => `<tr><td>${esc(o.name)}</td><td>${esc(o.value)}</td><td>${esc(o.need)}</td></tr>`).join('')}</tbody></table>
<p class="hint">대지는 제2종 일반주거지역이고 남쪽이 도로라고 가정했다. <a href="https://www.easylaw.go.kr/CSA/template/hwp/csm/1409/1-2-2-6/parsed/content.view.html">북쪽 이격</a>과 <a href="https://www.easylaw.go.kr/CSA/template/hwp/csm/895/2-2-1-12/parsed/content.view.html">주차 대수</a>는 법제처 생활법령 자료에서, <a href="https://korea.legal/wiki/%ea%b2%bd%ea%b3%84%ec%84%a0-%eb%b6%80%ea%b7%bc%ec%9d%98-%ea%b1%b4%ec%b6%95/">경계 0.5 m</a>는 해설 글에서 확인했다. 건폐율·용적률·주차 칸 크기·계단 기준은 확인하지 않은 가정이다.</p>

<h2>형식 언어에서 드러난 것</h2>
<dl>${found.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>

<h2>이 집의 약점</h2>
<p>작업실이 반지하라 침수와 방수를 풀어야 하고, 지자체에 따라 허가가 어려울 수 있다. 방마다 11 ㎡ 남짓이라 두 사람이 살기에 맞다. 계단 폭 0.9 m 로는 큰 가구를 올리기 어렵다. 구조, 단열 두께, 설비 샤프트는 아직 없다.</p>
<p>뷰어는 구멍을 못 그려서 창 둘레의 벽이 여러 조각으로 나뉘어 보인다. 계단도 한 단씩 쌓은 상자라 밑면이 매끈하지 않다.</p>

<h2>기록</h2>
<details><summary>${LOG.length}줄 모두 보기</summary><ol class="log">${LOG.map((l) => `<li><b>${l.n}</b><span>${esc(l.말)}<code>${esc(dsl(l))}</code></span></li>`).join('')}</ol></details>
</main>
${script}
</body>
</html>
`;
writeFileSync(join(DIR, 'index.html'), html);
console.log('생성', html.length, 'bytes, 부재', m.parts.length, areas);
