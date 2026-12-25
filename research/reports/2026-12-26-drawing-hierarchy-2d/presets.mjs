// #131 배색 프리셋 초안(2D). 역할마다 색 값(hex)을 정하고, geom.mjs 의 층에 칠해 presets.html 을 만든다.
// 보고서 빌더(scripts/report/lib.mjs)는 도형의 색을 role 로만 정해서 hex 를 그대로 보일 수 없다. 그래서 색을 입힌 그림은 이 파일이 따로 만든다.
// 색 값은 우리가 고른 값이다(원본 도면에서 잰 값이 아니다). 근거가 된 도면은 PRESETS[].basis 와 보고서 표 4 에 적었다.
import { FRAME, hatchRect } from './geom.mjs';

// 역할: paper 바탕, cut 자른 면 채움, cutLine 자른 면 둘레(윤곽선), edge 모서리(너머의 선), earth 땅 해치, glass 유리, shadow 그림자(색, 불투명도), accent 강조, use 용도 색(a 거실·주방, b 작업·주차, c 침실·욕실, d 옥상)
// 선 굵기는 프리셋이 아니라 위계 규칙이 정한다: 1:100 출력에서 0.5 : 0.25 : 0.13 mm (ISO 128-20 의 4:2:1)
export const PRESETS = [
  {
    id: 'P1', name: '먹', basis: 'C27 C31 C34 (케레즈 House with One Wall 평면, 도그마의 선 그림·흑백 포셰 계열. 그림 값은 기억이라 추정)',
    paper: '#FFFFFF', cut: '#1F1F1F', cutLine: '#000000', edge: '#2B2B2B', earth: '#2B2B2B', glass: '#FFFFFF', shadow: ['#000000', 0.16], accent: '#D23B2A',
    use: { a: '#FFFFFF', b: '#FFFFFF', c: '#FFFFFF', d: '#FFFFFF' },
  },
  {
    id: 'P2', name: '파스텔 면', basis: 'C13 C19 C20 C33 (OFFICE KGDVS 누리집 평면과 "파스텔이 주도하는" 그림, OMA 믈룅-세나르의 색 평면)',
    paper: '#F7F5F0', cut: '#3A3A3A', cutLine: '#1E1E1E', edge: '#55524D', earth: '#8F8A80', glass: '#CFE1EA', shadow: ['#4E4A66', 0.18], accent: '#2F5FD0',
    use: { a: '#F1D3CB', b: '#D3E1EA', c: '#E1E9D0', d: '#F1E6C2' },
  },
  {
    id: 'P3', name: '분홍 단면', basis: 'C8 C9 (보자르 관례: 자른 벽 분홍·그림자 회색, 포르미제 1885 의 회청색 그림자 칠)',
    paper: '#FBF8F2', cut: '#E6A39C', cutLine: '#5A2A27', edge: '#6B5B57', earth: '#B9A27E', glass: '#C3D5E1', shadow: ['#5E6E88', 0.26], accent: '#1D3A8F',
    use: { a: '#FBF8F2', b: '#FBF8F2', c: '#FBF8F2', d: '#FBF8F2' },
  },
];
export const WEIGHT = { 1: 2.0, 2: 1.0, 3: 0.5 }; // px, 화면 축척 약 34 px/m 에서. 4:2:1

const f2 = (v) => +v.toFixed(2);
// 한 뷰의 SVG. opt.shadow: 그림자 켬, opt.fur: 가구·식재 선, opt.use: 용도 색
export function svg(L, p, { shadow = false, fur = true, use = true, px = 34, title = '' } = {}) {
  const F = FRAME[L.view], W = f2((F.u[1] - F.u[0]) * px), H = f2((F.v[1] - F.v[0]) * px);
  const X = (u) => f2((u - F.u[0]) * px), Y = (v) => f2((F.v[1] - v) * px);
  const rect = ([a, b, c, e], st) => `<rect x="${X(a)}" y="${Y(e)}" width="${f2((c - a) * px)}" height="${f2((e - b) * px)}" ${st}/>`;
  const line = ([a, b], col, w) => `<line x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${Y(b[1])}" stroke="${col}" stroke-width="${w}" stroke-linecap="square"/>`;
  const out = [`<rect x="0" y="0" width="${W}" height="${H}" fill="${p.paper}"/>`];
  if (use) for (const r of L.rooms) out.push(rect(r.rect, `fill="${p.use[r.tone] || p.paper}"`));
  for (const g of L.faces) out.push(rect(g.rect, `fill="${p.paper}"`));
  for (const g of L.glass) out.push(rect(g.rect, `fill="${p.glass}"`));
  if (shadow) out.push(`<g fill="${p.shadow[0]}" fill-opacity="${p.shadow[1]}" shape-rendering="crispEdges">${L.shadowRuns.map((r) => rect([r.u0, r.v0, r.u1, r.v1], '')).join('')}</g>`);
  for (const c of L.cut) {
    if (c.earth) { out.push(rect(c.rect, `fill="${p.paper}"`)); out.push(...hatchRect(c.rect, 0.25, 1).map((l) => line(l, p.earth, 0.6))); }
    else out.push(rect(c.rect, `fill="${p.cut}"`));
  }
  for (const e of L.edges) {
    if (!fur && e.tier === 3 && (e.near === 'fur' || e.near === 'plant')) continue;
    out.push(line([e.a, e.b], e.tier === 1 ? p.cutLine : p.edge, WEIGHT[e.tier]));
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}">${out.join('')}</svg>`;
}

export function presetsHtml(views) {
  const cells = PRESETS.map((p) => {
    const row = (sh) => ['plan', 'section', 'elevation'].map((v) => `<figure>${svg(views[v], p, { shadow: sh, title: `${p.name} ${v}` })}<figcaption>${{ plan: '평면', section: '단면', elevation: '입면' }[v]} · 그림자 ${sh ? '있음' : '없음'}</figcaption></figure>`).join('');
    const sw = Object.entries({ 바탕: p.paper, '자른 면': p.cut, 윤곽선: p.cutLine, 모서리: p.edge, '땅 해치': p.earth, 유리: p.glass, 그림자: `${p.shadow[0]} ${Math.round(p.shadow[1] * 100)}%`, 강조: p.accent, 'a 거실·주방': p.use.a, 'b 작업·주차': p.use.b, 'c 침실·욕실': p.use.c, 'd 옥상': p.use.d })
      .map(([k, v]) => `<li><i style="background:${v.split(' ')[0]};opacity:${v.includes('%') ? p.shadow[1] * 2.5 : 1}"></i>${k} <code>${v}</code></li>`).join('');
    return `<section><h2>${p.id} ${p.name}</h2><p class="basis">근거: ${p.basis}</p><ul class="sw">${sw}</ul><div class="row">${row(false)}</div><div class="row">${row(true)}</div></section>`;
  }).join('\n');
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>#131 배색 프리셋 초안 (2D) · house-10x6</title>
<style>
body{margin:0;padding:24px;font:14px/1.5 -apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;background:#ECEFF2;color:#14161A}
h1{font-size:20px;margin:0 0 4px} h2{font-size:16px;margin:24px 0 4px} .basis{color:#575D66;margin:0 0 8px}
.row{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px} figure{margin:0;flex:1 1 260px;max-width:360px} svg{width:100%;height:auto;display:block;border:1px solid #DEE3E8}
figcaption{font-size:12px;color:#7B828C} ul.sw{display:flex;flex-wrap:wrap;gap:4px 14px;list-style:none;padding:0;margin:0 0 10px;font-size:12px}
ul.sw i{display:inline-block;width:14px;height:14px;border:1px solid #A6AEB8;vertical-align:-3px;margin-right:4px} code{color:#575D66}
</style></head><body>
<h1>#131 배색 프리셋 초안 (2D)</h1>
<p>같은 집(house-10x6, 기록 49줄)의 평면(높이 3.75 에서 자름), 단면(y 2.6), 남쪽 입면을 위계 규칙 1(선 굵기 4:2:1, 자른 면 채움)로 그리고 프리셋 셋의 색만 바꿨다. 위 줄은 그림자 없음, 아래 줄은 그림자 있음(왼쪽 위 45° 빛, 평면·단면은 깊이 1 m 에 0.5 m, 입면은 1 m). 생성: gen.mjs → presets.mjs. 색 값은 우리가 고른 값이고 원본 도면에서 잰 값이 아니다. 원본 도면은 옮기지 않았다.</p>
${cells}
</body></html>
`;
}
