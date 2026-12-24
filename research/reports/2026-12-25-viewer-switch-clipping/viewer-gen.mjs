// viewer.html 생성: 한 파일짜리 시험 뷰어. three.js(0.158.0, 보고서 뷰어와 같은 CDN 판과 SRI)만 밖에서 받는다.
// 부재는 scene() 의 마지막 상태, 자르기 함수는 cut.mjs 의 것을 소스째 넣는다(도판과 같은 함수).
import { cutPart, kindOf } from './cut.mjs';
import { client } from './viewer-client.mjs';
import { scene, LAST } from './scene.mjs';

const SRC = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js';
const SRI = 'sha384-5UGTcMIxVUKFeJH0zOS3lqMAZNBG+fCXJbi3UglUq6ABO4MQJu6rxNa+MPP+qtwq';

export function viewerHtml() {
  const s = scene();
  const M = { parts: s.parts, rooms: s.rooms.map((r) => ({ 실: r.실, 이름: r.이름, 범위: r.범위, z: r.z })) };
  const json = JSON.stringify(M).replace(/</g, '\\u003c');
  const btn = (v, p, t) => `<button type="button" data-v="${v}" data-p="${p}">${t}</button>`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>#128 시험 뷰어 v0: 평·단·입 전환과 자르는 면</title>
<style>
  :root { --text: #1d2024; --muted: #5b636e; --border: #d5dae0; --accent: #257de0; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; color: var(--text); }
  body { margin: 0; background: #fff; word-break: keep-all; }
  header { padding: 10px 14px 4px; } h1 { font-size: 17px; font-weight: 500; margin: 0 0 2px; } header p { margin: 0; font-size: 13px; color: var(--muted); line-height: 1.5; }
  #view { position: relative; height: min(62vh, 640px); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
  #cv { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  #key { position: absolute; left: 8px; top: 8px; width: min(30%, 150px); border: 1px solid var(--border); border-radius: 6px; pointer-events: none; font-size: 11px; }
  #wait { position: absolute; inset: 45% 16px auto; text-align: center; margin: 0; color: var(--muted); font-size: 14px; } #wait[hidden] { display: none; }
  .bar { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 12px 0; align-items: center; }
  button { font: inherit; font-size: 14px; min-height: 44px; min-width: 44px; padding: 0 12px; border: 1px solid #b9c0c8; border-radius: 8px; background: #fff; color: var(--text); cursor: pointer; }
  button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: #fff; }
  #chips button { min-height: 36px; font-size: 13px; padding: 0 8px; } #chips[hidden] { display: none; }
  .row { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 10px; align-items: center; padding: 8px 12px 0; font-size: 14px; }
  .row input { width: 100%; height: 44px; margin: 0; accent-color: var(--accent); } #cutv { grid-column: 1 / -1; color: var(--muted); font-size: 13px; }
  #cam { margin: 6px 12px 14px; font-size: 12px; color: var(--muted); line-height: 1.5; }
  @media (min-width: 900px) { body { display: grid; grid-template-columns: minmax(0, 1fr) 320px; grid-template-rows: auto 1fr; } header { grid-column: 1 / -1; } #view { height: calc(100vh - 70px); border-right: 1px solid var(--border); } aside { overflow: auto; } }
</style>
</head>
<body>
<header><h1>시험 뷰어 v0 · 평면 → 단면 → 입면 → 단면 투시</h1><p>10 × 6 m 반 층 어긋난 집(액션 기록 ${LAST}줄의 마지막 상태). 버튼으로 뷰를 바꾸고, 그림을 위아래로 끌거나 막대로 자르는 자리를 옮긴다. 검은 채움이 잘린 면이다. #128 보고서의 시험판이며 휴대폰 실기기에서는 시험하지 않았다.</p></header>
<div id="view"><canvas id="cv" role="img" aria-label="집 모델. 위아래로 끌면 자르는 면이 움직인다"></canvas><svg id="key" role="img" aria-label="위치도: 지금 자르는 자리"></svg><p id="wait">3D를 불러오는 중 (three.js 0.158.0)</p></div>
<aside>
<nav class="bar" id="views" aria-label="뷰">${btn('plan', 0, '평면')}${btn('section', 0, '단면')}${btn('elevation', 0, '입면')}${btn('section', 1, '단면 투시')}${btn('axon', 0, '축측')}</nav>
<div class="row"><label for="cut">자르는 자리</label><input id="cut" type="range"><output id="cutv" for="cut"></output></div>
<div class="bar" id="chips" aria-label="바닥 + 1.20 m 로 자르기"></div>
<div class="bar"><button type="button" id="fill">자른 면 채움</button><button type="button" id="fur">가구</button><button type="button" id="proj">투시 ⇄ 평행</button></div>
<p id="cam"></p>
</aside>
<script src="${SRC}" integrity="${SRI}" crossorigin="anonymous" onerror="document.getElementById('wait').textContent='three.js 를 불러오지 못했습니다(인터넷 연결 또는 CDN 차단).'"></script>
<script>
const M = ${json};
${cutPart.toString()}
${kindOf.toString()}
if (window.THREE) (${client.toString()})(M, cutPart, kindOf);
</script>
</body>
</html>
`;
}
