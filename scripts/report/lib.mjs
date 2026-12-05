// 리서치 보고서: data.json → index.html. 다이어그램은 데이터의 실제 좌표로 그린 SVG 폴리곤이다.
// 스타일은 cool-gray 토큰을 쓴다(라이트·다크 자동).

export const GRADES = ['원문확인', '2차자료', '추정'];
export const ROLES = ['cut', 'beyond', 'hidden', 'axis', 'grid', 'space', 'opening', 'note'];
export const VIEWS = ['plan', 'section', 'elevation', 'axon'];
const VIEW_LABEL = { plan: '평면', section: '단면', elevation: '입면', axon: '액소노메트릭' };
const ROLE_LABEL = { cut: '절단', beyond: '너머', hidden: '숨은선', axis: '축', grid: '격자', space: '공간', opening: '개구부', note: '주석' };
const DRAW_ORDER = ['grid', 'space', 'beyond', 'hidden', 'opening', 'cut', 'axis', 'note'];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const isUrl = (u) => /^https?:\/\/\S+$/.test(u || '');
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

// 형식 검사. 문제 목록을 돌려준다(비면 통과).
export function validate(d) {
  const P = [];
  const need = (cond, msg) => cond || P.push(msg);
  need(d && typeof d === 'object', 'data.json 이 객체가 아니다');
  if (!d || typeof d !== 'object') return P;
  for (const k of ['id', 'title', 'date', 'dept', 'method']) need(typeof d[k] === 'string' && d[k].trim(), `${k} 가 비었다`);
  need(/^\d{4}-\d{2}-\d{2}$/.test(d.date || ''), 'date 는 YYYY-MM-DD');
  for (const k of ['summary', 'questions', 'sources', 'claims', 'interpretation', 'figures', 'limitations', 'next']) {
    need(Array.isArray(d[k]), `${k} 는 배열이어야 한다`);
  }
  if (P.length) return P;
  need(d.summary.length >= 1 && d.summary.length <= 5, '요약은 1~5줄');
  need(d.questions.length >= 1, '질문이 최소 1개 필요하다');
  need(d.claims.length >= 1, '주장이 최소 1개 필요하다');
  need(d.figures.length >= 1, '도판(SVG)이 최소 1개 필요하다');

  const srcIds = new Set();
  d.sources.forEach((s, i) => {
    need(s.id && !srcIds.has(s.id), `sources[${i}] id 가 없거나 중복`);
    srcIds.add(s.id);
    need(s.title, `sources[${i}] title 이 없다`);
    need(!s.url || isUrl(s.url), `sources[${i}] url 형식이 틀렸다`);
  });
  const claimIds = new Set();
  d.claims.forEach((c, i) => {
    const at = `claims[${i}] (${c.id || '?'})`;
    need(c.id && !claimIds.has(c.id), `${at} id 가 없거나 중복`);
    claimIds.add(c.id);
    need(c.claim, `${at} 주장이 비었다`);
    need(srcIds.has(c.source), `${at} 출처 ${c.source} 가 sources 에 없다`);
    need(GRADES.includes(c.grade), `${at} 등급은 ${GRADES.join('/')} 중 하나`);
    need(words(c.quote) <= 25, `${at} 인용이 25단어를 넘는다`);
    if (c.grade === '원문확인') need(c.locator, `${at} 원문확인이면 위치(쪽·도판·절)가 필요하다`);
  });
  d.figures.forEach((f, i) => {
    const at = `figures[${i}] (${f.id || '?'})`;
    need(f.id && f.caption, `${at} id 와 caption 이 필요하다`);
    need(VIEWS.includes(f.view), `${at} view 는 ${VIEWS.join('/')}`);
    need(Number(f.width) > 0 && Number(f.height) > 0, `${at} width, height 는 양수`);
    need(Array.isArray(f.shapes) && f.shapes.length, `${at} shapes 가 비었다`);
    (f.shapes || []).forEach((s, j) => {
      const sat = `${at} shapes[${j}]`;
      need(['polygon', 'polyline'].includes(s.kind), `${sat} kind 는 polygon/polyline`);
      need(ROLES.includes(s.role), `${sat} role 은 ${ROLES.join('/')}`);
      need(Array.isArray(s.points) && s.points.every(isPoint), `${sat} points 는 [x,y] 배열`);
      if (s.kind === 'polygon') need((s.points || []).length >= 3, `${sat} polygon 은 점 3개 이상`);
      if (s.kind === 'polyline') need((s.points || []).length >= 2, `${sat} polyline 은 점 2개 이상`);
    });
  });
  return P;
}

// ---- SVG ----
const STYLE = {
  cut: 'fill:var(--fig-cut-fill);stroke:var(--text);stroke-width:2.2',
  beyond: 'fill:none;stroke:var(--text-secondary);stroke-width:1',
  hidden: 'fill:none;stroke:var(--text-muted);stroke-width:1;stroke-dasharray:5 3',
  axis: 'fill:none;stroke:var(--text-muted);stroke-width:0.8;stroke-dasharray:10 3 2 3',
  grid: 'fill:none;stroke:var(--border);stroke-width:0.6',
  space: 'fill:var(--surface-2);stroke:none',
  opening: 'fill:none;stroke:var(--text-secondary);stroke-width:1',
  note: 'fill:none;stroke:var(--text-muted);stroke-width:0.8',
};

function centroid(pts) {
  const n = pts.length;
  return [pts.reduce((a, p) => a + p[0], 0) / n, pts.reduce((a, p) => a + p[1], 0) / n];
}

export function figureSvg(f, { px = 640, pad = 24 } = {}) {
  const w = Number(f.width);
  const h = Number(f.height);
  const s = (px - 2 * pad) / w;
  const H = Math.round(h * s + 2 * pad);
  const X = (x) => +(pad + x * s).toFixed(2);
  const Y = (y) => +(pad + (h - y) * s).toFixed(2); // 데이터는 y 위쪽이 +, 화면은 아래쪽이 +
  const pts = (arr) => arr.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
  const shapes = [...f.shapes].sort((a, b) => DRAW_ORDER.indexOf(a.role) - DRAW_ORDER.indexOf(b.role));
  const body = shapes
    .map((sh) => {
      const tag = sh.kind === 'polygon' ? 'polygon' : 'polyline';
      return `<${tag} points="${pts(sh.points)}" style="${STYLE[sh.role]}" vector-effect="non-scaling-stroke" stroke-linejoin="miter"><title>${esc(ROLE_LABEL[sh.role])}${sh.label ? ': ' + esc(sh.label) : ''}</title></${tag}>`;
    })
    .join('\n    ');
  const labels = f.shapes
    .filter((sh) => sh.label)
    .map((sh) => {
      const [cx, cy] = sh.labelAt || centroid(sh.points);
      return `<text x="${X(cx)}" y="${Y(cy)}" text-anchor="middle" dominant-baseline="central" class="fig-label">${esc(sh.label)}</text>`;
    })
    .join('\n    ');
  // 축척 막대: 1m 또는 그림 폭의 1/5 에 가까운 정수 m
  const bar = Math.max(1, Math.round(w / 5));
  const scaleBar = `<g class="fig-scale"><line x1="${pad}" y1="${H - 8}" x2="${(pad + bar * s).toFixed(2)}" y2="${H - 8}" /><text x="${(pad + bar * s + 6).toFixed(2)}" y="${H - 8}" dominant-baseline="central">${bar}${esc(f.units || 'm')}</text></g>`;
  return `<svg viewBox="0 0 ${px} ${H}" role="img" aria-label="${esc(f.caption)}" xmlns="http://www.w3.org/2000/svg">
    ${body}
    ${labels}
    ${scaleBar}
  </svg>`;
}

// ---- HTML ----
export const TOKENS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap" rel="stylesheet">
<style>
  :root {
    --gray-0:#FFFFFF; --gray-25:#FAFBFC; --gray-50:#F4F6F8; --gray-100:#ECEFF2;
    --gray-200:#DEE3E8; --gray-300:#CBD2D9; --gray-400:#A6AEB8; --gray-500:#7B828C;
    --gray-600:#575D66; --gray-700:#3A3F47; --gray-800:#23272D; --gray-900:#14161A;
    --bg:#F4F6F8; --surface:#FFFFFF; --surface-2:#ECEFF2;
    --border:#DEE3E8; --border-strong:#CBD2D9;
    --text:#14161A; --text-secondary:#575D66; --text-muted:#7B828C;
    --accent:#000000; --on-accent:#FFFFFF;
    --success:#1E7A50; --success-bg:#E6F3EC; --success-border:#BFE0CE;
    --warning:#9A6A12; --warning-bg:#FBF1DC; --warning-border:#EAD3A0;
    --danger:#B23A34;  --danger-bg:#FBEAE8;  --danger-border:#EFC4C0;
    --font-sans:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif;
    --fs-caption:12px; --fs-small:14px; --fs-body:16px;
    --fs-h3:20px; --fs-h2:24px; --fs-h1:32px;
    --lh-body:1.6; --lh-heading:1.25;
    --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px;
    --space-6:24px; --space-8:32px; --space-12:48px;
    --radius:6px; --radius-card:12px;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --bg:#16181C; --surface:#1D2024; --surface-2:#24272C;
      --border:#2E3239; --border-strong:#3A3F47;
      --text:#F4F6F8; --text-secondary:#A6AEB8; --text-muted:#7B828C;
      --accent:#FFFFFF; --on-accent:#14161A;
      --success:#5CC090; --success-bg:#16281F; --success-border:#2A5540;
      --warning:#E0A94A; --warning-bg:#2A2113; --warning-border:#574212;
      --danger:#E37A72;  --danger-bg:#2A1817;  --danger-border:#5A2A26;
    }
  }
  :root[data-theme="dark"] {
    --bg:#16181C; --surface:#1D2024; --surface-2:#24272C;
    --border:#2E3239; --border-strong:#3A3F47;
    --text:#F4F6F8; --text-secondary:#A6AEB8; --text-muted:#7B828C;
    --accent:#FFFFFF; --on-accent:#14161A;
    --success:#5CC090; --success-bg:#16281F; --success-border:#2A5540;
    --warning:#E0A94A; --warning-bg:#2A2113; --warning-border:#574212;
    --danger:#E37A72;  --danger-bg:#2A1817;  --danger-border:#5A2A26;
  }
  * { box-sizing: border-box; }
  body {
    margin:0; background:var(--bg); color:var(--text);
    font-family:var(--font-sans); font-size:var(--fs-body);
    line-height:var(--lh-body); -webkit-font-smoothing:antialiased;
  }
  h1,h2,h3 { line-height:var(--lh-heading); font-weight:500; margin:0 0 var(--space-4); }
  h1{font-size:var(--fs-h1);} h2{font-size:var(--fs-h2);} h3{font-size:var(--fs-h3);}
</style>`;

const PAGE_CSS = `<style>
  :root { --fig-cut-fill: var(--border-strong); }
  main { max-width: 760px; margin: 0 auto; padding: var(--space-8) var(--space-4) var(--space-12); }
  .meta { color: var(--text-muted); font-size: var(--fs-small); margin: 0 0 var(--space-8); }
  .meta a { color: var(--text-secondary); }
  section { margin: 0 0 var(--space-12); }
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-6); }
  ul, ol { margin: 0; padding-left: var(--space-6); }
  li + li { margin-top: var(--space-2); }
  p { margin: 0 0 var(--space-4); }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: var(--fs-small); }
  th, td { text-align: left; vertical-align: top; padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border); }
  th { font-weight: 500; color: var(--text-secondary); white-space: nowrap; }
  td.id { color: var(--text-muted); white-space: nowrap; }
  q { color: var(--text-secondary); }
  .badge { display: inline-block; border-radius: var(--radius); padding: 0 var(--space-2); font-size: var(--fs-caption); white-space: nowrap; border: 1px solid transparent; }
  .g-원문확인 { background: var(--success-bg); color: var(--success); border-color: var(--success-border); }
  .g-2차자료 { background: var(--surface-2); color: var(--text-secondary); }
  .g-추정 { background: var(--warning-bg); color: var(--warning); border-color: var(--warning-border); }
  .tally { display: flex; gap: var(--space-2); flex-wrap: wrap; margin: 0 0 var(--space-4); font-size: var(--fs-small); color: var(--text-secondary); }
  figure { margin: 0 0 var(--space-8); }
  figure svg { display: block; width: 100%; height: auto; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); }
  figcaption { color: var(--text-secondary); font-size: var(--fs-small); margin-top: var(--space-2); }
  .fig-label { font: 400 16px var(--font-sans); fill: var(--text-secondary); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; }
  .legend span { display: inline-flex; align-items: center; gap: var(--space-1); }
  .legend svg { width: 28px; height: 12px; }
  .fig-scale line { stroke: var(--text-muted); stroke-width: 1; }
  .fig-scale text { font: 400 14px var(--font-sans); fill: var(--text-muted); }
  .legend { display: flex; flex-wrap: wrap; gap: var(--space-3); font-size: var(--fs-caption); color: var(--text-muted); margin: 0 0 var(--space-4); }
  .sources li { font-size: var(--fs-small); color: var(--text-secondary); }
  .sources a { color: var(--text); }
  footer { color: var(--text-muted); font-size: var(--fs-caption); border-top: 1px solid var(--border); padding-top: var(--space-4); }
</style>`;

const list = (arr, tag = 'ul') => `<${tag}>${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;

export function render(d) {
  const src = Object.fromEntries(d.sources.map((s) => [s.id, s]));
  const tally = GRADES.map((g) => `<span class="badge g-${g}">${g} ${d.claims.filter((c) => c.grade === g).length}</span>`).join('');
  const claimRows = d.claims
    .map((c) => {
      const s = src[c.source];
      const sref = s ? `<a href="#src-${esc(s.id)}">${esc(s.id)}</a>` : esc(c.source);
      return `<tr><td class="id">${esc(c.id)}</td><td>${esc(c.claim)}${c.quote ? `<br><q>${esc(c.quote)}</q>` : ''}</td><td>${sref}</td><td>${esc(c.locator || '')}</td><td><span class="badge g-${esc(c.grade)}">${esc(c.grade)}</span></td><td>${esc(c.verifier || '')}</td></tr>`;
    })
    .join('\n');
  const usedRoles = [...new Set(d.figures.flatMap((f) => f.shapes.map((s) => s.role)))];
  const legend = usedRoles
    .sort((a, b) => DRAW_ORDER.indexOf(a) - DRAW_ORDER.indexOf(b))
    .map((r) => {
      const mark = ['cut', 'space'].includes(r)
        ? `<rect x="1" y="2" width="26" height="8" style="${STYLE[r]}" />`
        : `<line x1="1" y1="6" x2="27" y2="6" style="${STYLE[r]}" />`;
      return `<span><svg viewBox="0 0 28 12" aria-hidden="true">${mark}</svg>${esc(ROLE_LABEL[r])}</span>`;
    })
    .join('');
  const figs = d.figures
    .map(
      (f) => `<figure id="${esc(f.id)}">
  ${figureSvg(f)}
  <figcaption>${esc(f.id)}. ${esc(f.caption)} (${esc(VIEW_LABEL[f.view])}, ${esc(f.width)}×${esc(f.height)}${esc(f.units || 'm')})</figcaption>
</figure>`,
    )
    .join('\n');
  const sources = d.sources
    .map((s) => `<li id="src-${esc(s.id)}">${esc(s.id)}. ${s.url ? `<a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}${s.kind ? ` · ${esc(s.kind)}` : ''}</li>`)
    .join('');
  const issue = d.issue ? ` · 이슈 #${esc(d.issue)}` : '';
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.title)}</title>
${TOKENS}
${PAGE_CSS}
</head>
<body>
<main>
<h1>${esc(d.title)}</h1>
<p class="meta">${esc(d.date)} · ${esc(d.dept)}${issue} · ${esc(d.id)}</p>

<section><h2>요약</h2><div class="card">${list(d.summary)}</div></section>
<section><h2>질문</h2>${list(d.questions, 'ol')}</section>
<section><h2>방법과 자료</h2><p>${esc(d.method)}</p></section>
<section><h2>사실</h2>
<div class="tally">${tally}</div>
<div class="table-wrap"><table>
<thead><tr><th>ID</th><th>주장</th><th>출처</th><th>위치</th><th>등급</th><th>검증</th></tr></thead>
<tbody>
${claimRows}
</tbody></table></div>
</section>
<section><h2>해석</h2>${d.interpretation.length ? list(d.interpretation) : '<p>없음</p>'}</section>
<section><h2>도판</h2>
<div class="legend">${legend}</div>
${figs}
</section>
<section><h2>한계</h2>${d.limitations.length ? list(d.limitations) : '<p>없음</p>'}</section>
<section><h2>다음 질문</h2>${d.next.length ? list(d.next) : '<p>없음</p>'}</section>
<section><h2>출처</h2><ol class="sources">${sources}</ol></section>
<footer>이 페이지는 data.json 에서 생성됐다. 손으로 고치지 않는다.</footer>
</main>
</body>
</html>
`;
}
