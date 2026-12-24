// 리서치 보고서: data.json → index.html. 다이어그램은 데이터의 실제 좌표로 그린 SVG 폴리곤이다.
// 스타일은 cool-gray 토큰을 쓴다(라이트·다크 자동).
import { modelProblems, modelHtml, hasModel, viewerScript, VIEWER_CSS } from './viewer3d.mjs';

export const GRADES = ['원문확인', '2차자료', '추정'];
export const ROLES = ['cut', 'beyond', 'hidden', 'axis', 'grid', 'space', 'opening', 'note', 'mass', 'zone', 'ghost', 'accent'];
export const KINDS = ['polygon', 'polyline', 'text', 'dot', 'circle', 'arrow', 'dim'];
export const VIEWS = ['plan', 'section', 'elevation', 'axon', 'diagram', 'model'];
const VIEW_LABEL = { plan: '평면', section: '단면', elevation: '입면', axon: '액소노메트릭', diagram: '다이어그램', model: '3D' };
const ROLE_LABEL = {
  cut: '절단', beyond: '너머', hidden: '숨은선', axis: '축', grid: '격자', space: '공간', opening: '개구부', note: '주석',
  mass: '매스', zone: '강조 영역', ghost: '이전 상태·흔적', accent: '강조',
};
const DRAW_ORDER = ['grid', 'mass', 'space', 'zone', 'ghost', 'beyond', 'hidden', 'opening', 'cut', 'axis', 'accent', 'note'];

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
  for (const k of ['summary', 'questions', 'sources', 'claims', ...(isArticle(d) ? [] : ['interpretation']), 'figures', 'limitations', 'next']) {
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
    if (f.view === 'model') {
      need(isArticle(d), `${at} 3D 뷰어는 아티클 형식에서만 쓴다`);
      P.push(...modelProblems(f, at));
      return;
    }
    const panels = Array.isArray(f.panels) ? f.panels : [f];
    if (Array.isArray(f.panels)) need(f.panels.length >= 2, `${at} panels 는 2칸 이상`);
    panels.forEach((pn, k) => {
      const pat = Array.isArray(f.panels) ? `${at} panels[${k}]` : at;
      need(Number(pn.width) > 0 && Number(pn.height) > 0, `${pat} width, height 는 양수`);
      need(Array.isArray(pn.shapes) && pn.shapes.length, `${pat} shapes 가 비었다`);
      (pn.shapes || []).forEach((s, j) => P.push(...shapeProblems(s, `${pat} shapes[${j}]`)));
    });
  });
  if (isArticle(d)) P.push(...articleProblems(d));
  return P;
}

function shapeProblems(s, sat) {
  const P = [];
  const need = (cond, msg) => cond || P.push(msg);
  need(KINDS.includes(s.kind), `${sat} kind 는 ${KINDS.join('/')}`);
  need(s.role === undefined && ['text', 'dim', 'dot'].includes(s.kind) || ROLES.includes(s.role), `${sat} role 은 ${ROLES.join('/')}`);
  if (['polygon', 'polyline', 'arrow', 'dim'].includes(s.kind)) need(Array.isArray(s.points) && s.points.every(isPoint), `${sat} points 는 [x,y] 배열`);
  if (s.kind === 'polygon') need((s.points || []).length >= 3, `${sat} polygon 은 점 3개 이상`);
  if (['polyline', 'arrow'].includes(s.kind)) need((s.points || []).length >= 2, `${sat} ${s.kind} 은 점 2개 이상`);
  if (s.kind === 'dim') need((s.points || []).length === 2, `${sat} dim 은 점 2개`);
  if (['text', 'dot', 'circle'].includes(s.kind)) need(isPoint(s.at), `${sat} ${s.kind} 는 at: [x,y] 가 필요하다`);
  if (s.kind === 'text') need(String(s.text || '').trim(), `${sat} text 가 비었다`);
  if (s.kind === 'circle') need(Number(s.r) > 0, `${sat} circle 은 r(양수)이 필요하다`);
  return P;
}

// ---- 아티클 형식 (12-07 회의) ----
// abstract 가 있으면 아티클 형식이다: 초록 → 본문 절(문단과 그림) → 결론 → 부록(근거, 방법·한계, 출처).
export const isArticle = (d) => typeof d?.abstract === 'string' && d.abstract.trim() !== '';
const REF = /\[((?:[CF]\d+(?:~[CF]?\d+)?)(?:\s*[,·]\s*[CF]\d+(?:~[CF]?\d+)?)*)\]/g;
// [C3, C5~C7] → C3, C5, C6, C7
const expand = (tok) => {
  const m = tok.match(/^([CF])(\d+)~[CF]?(\d+)$/);
  if (!m) return [tok];
  const out = [];
  for (let n = Number(m[2]); n <= Number(m[3]) && out.length < 200; n++) out.push(`${m[1]}${n}`);
  return out;
};
const refsIn = (text) => [...String(text || '').matchAll(REF)].flatMap((m) => m[1].split(/\s*[,·]\s*/).flatMap(expand));
const blockTexts = (b) =>
  typeof b === 'string' ? [b]
  : b?.list ? b.list
  : b?.note ? [b.note]
  : b?.table ? [...(b.table.head || []), ...(b.table.rows || []).flat(), b.table.caption || '']
  : [];

function articleProblems(d) {
  const P = [];
  const need = (cond, msg) => cond || P.push(msg);
  need(Array.isArray(d.sections) && d.sections.length >= 2, '아티클 형식: sections 는 2개 이상');
  need(Array.isArray(d.conclusion) && d.conclusion.length >= 1, '아티클 형식: conclusion(결론 문단)이 필요하다');
  need(d.figures.filter((f) => f.view !== 'model').length >= 4, '아티클 형식: 도판은 최소 4개(3D 뷰어는 세지 않는다)');
  if (P.length) return P;
  const figIds = new Set(d.figures.map((f) => f.id));
  const claimIds = new Set(d.claims.map((c) => c.id));
  const placed = new Set();
  const texts = [d.abstract, ...d.conclusion];
  d.sections.forEach((sec, i) => {
    const at = `sections[${i}]`;
    need(sec.title, `${at} title 이 없다`);
    need(Array.isArray(sec.body) && sec.body.length, `${at} body 가 비었다`);
    (sec.body || []).forEach((b, j) => {
      const bat = `${at} body[${j}]`;
      if (b && typeof b === 'object' && 'figure' in b) {
        need(figIds.has(b.figure), `${bat} 도판 ${b.figure} 가 figures 에 없다`);
        placed.add(b.figure);
      } else if (b && typeof b === 'object' && 'table' in b) {
        need(Array.isArray(b.table.head) && Array.isArray(b.table.rows) && b.table.rows.every((r) => Array.isArray(r) && r.length === b.table.head.length), `${bat} table 은 head 와 같은 칸 수의 rows`);
      } else need(typeof b === 'string' || Array.isArray(b?.list) || typeof b?.note === 'string' || typeof b?.h3 === 'string', `${bat} 는 문단(문자열), {figure}, {table}, {list}, {note}, {h3} 중 하나`);
      texts.push(...blockTexts(b));
    });
    need((sec.body || []).some((b) => refsIn(blockTexts(b).join(' ')).some((r) => r.startsWith('C'))), `${at} 에 근거 표시([C번호])가 하나도 없다`);
  });
  for (const f of d.figures) need(placed.has(f.id), `도판 ${f.id} 가 본문 어디에도 놓이지 않았다({figure: "${f.id}"})`);
  for (const r of new Set(texts.flatMap(refsIn))) need(r.startsWith('C') ? claimIds.has(r) : figIds.has(r), `본문의 [${r}] 가 없는 주장·도판이다`);
  const hidden = d.figures.some((f) => (f.panels || [f]).some((p) => (p.shapes || []).some((s) => s.role === 'hidden')));
  need(!hidden, '아티클 형식: 숨은선(hidden)은 쓰지 않는다. 보이는 부분만 그린다(12-07 회의, D-002)');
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
  mass: 'fill:var(--fig-mass);stroke:var(--text-secondary);stroke-width:1.2',
  zone: 'fill:var(--fig-accent-bg);stroke:var(--fig-accent);stroke-width:1.2',
  ghost: 'fill:none;stroke:var(--border-strong);stroke-width:1',
  accent: 'fill:none;stroke:var(--fig-accent);stroke-width:2.2',
};
const INK = { accent: 'var(--fig-accent)', zone: 'var(--fig-accent)', ghost: 'var(--text-muted)', note: 'var(--text-secondary)' };

function centroid(pts) {
  const n = pts.length;
  return [pts.reduce((a, p) => a + p[0], 0) / n, pts.reduce((a, p) => a + p[1], 0) / n];
}

const fmtLen = (m) => (Math.round(m * 100) / 100).toString();

// 한 장(또는 한 칸)의 SVG. opts.scale 을 주면 px/m 를 그 값으로 고정한다(여러 칸을 같은 축척으로).
export function figureSvg(f, { px = 640, pad = 24, scale = null, scaleBar: showBar = true } = {}) {
  const w = Number(f.width);
  const h = Number(f.height);
  const s = scale || (px - 2 * pad) / w;
  const W = scale ? Math.round(w * s + 2 * pad) : px;
  const H = Math.round(h * s + 2 * pad);
  const X = (x) => +(pad + x * s).toFixed(2);
  const Y = (y) => +(pad + (h - y) * s).toFixed(2); // 데이터는 y 위쪽이 +, 화면은 아래쪽이 +
  const pts = (arr) => arr.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
  const geo = f.shapes.filter((sh) => ['polygon', 'polyline', 'circle'].includes(sh.kind));
  const shapes = [...geo].sort((a, b) => DRAW_ORDER.indexOf(a.role) - DRAW_ORDER.indexOf(b.role));
  const body = shapes
    .map((sh) => {
      const title = `<title>${esc(ROLE_LABEL[sh.role])}${sh.label ? ': ' + esc(sh.label) : ''}</title>`;
      if (sh.kind === 'circle') return `<circle cx="${X(sh.at[0])}" cy="${Y(sh.at[1])}" r="${+(sh.r * s).toFixed(2)}" style="${STYLE[sh.role]}" vector-effect="non-scaling-stroke">${title}</circle>`;
      const tag = sh.kind === 'polygon' ? 'polygon' : 'polyline';
      return `<${tag} points="${pts(sh.points)}" style="${STYLE[sh.role]}" vector-effect="non-scaling-stroke" stroke-linejoin="miter">${title}</${tag}>`;
    })
    .join('\n    ');
  const labels = geo
    .filter((sh) => sh.label)
    .map((sh) => {
      const [cx, cy] = sh.labelAt || (sh.kind === 'circle' ? sh.at : centroid(sh.points));
      return `<text x="${X(cx)}" y="${Y(cy)}" text-anchor="middle" dominant-baseline="central" class="fig-label">${esc(sh.label)}</text>`;
    })
    .join('\n    ');
  // 화살표, 치수선, 점, 글자: 맨 위에 그린다
  const extras = f.shapes
    .filter((sh) => ['arrow', 'dim', 'dot', 'text'].includes(sh.kind))
    .map((sh) => {
      const ink = INK[sh.role] || 'var(--text)';
      if (sh.kind === 'text') {
        const size = { s: 'fig-text-s', l: 'fig-text-l' }[sh.size] || 'fig-text';
        return `<text x="${X(sh.at[0])}" y="${Y(sh.at[1])}" text-anchor="${esc(sh.anchor || 'middle')}" dominant-baseline="central" class="${size}" style="fill:${ink}">${esc(sh.text)}</text>`;
      }
      if (sh.kind === 'dot') {
        const [x, y] = [X(sh.at[0]), Y(sh.at[1])];
        const t = sh.text ? `<text x="${+(x + 8).toFixed(2)}" y="${+(y - 8).toFixed(2)}" class="fig-text-s" style="fill:${ink}">${esc(sh.text)}</text>` : '';
        return `<g><circle cx="${x}" cy="${y}" r="4" style="fill:${ink}" />${t}</g>`;
      }
      if (sh.kind === 'arrow') {
        const ps = sh.points.map(([x, y]) => [X(x), Y(y)]);
        const [a, b] = ps.slice(-2);
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const head = [[-11, -5], [0, 0], [-11, 5]].map(([u, v]) => [b[0] + u * Math.cos(ang) - v * Math.sin(ang), b[1] + u * Math.sin(ang) + v * Math.cos(ang)]);
        const width = sh.role === 'accent' ? 2 : 1.4;
        const t = sh.text ? (() => {
          const [mx, my] = sh.textAt ? [X(sh.textAt[0]), Y(sh.textAt[1])] : [(ps[0][0] + b[0]) / 2, (ps[0][1] + b[1]) / 2 - 10];
          return `<text x="${+mx.toFixed(2)}" y="${+my.toFixed(2)}" text-anchor="middle" dominant-baseline="central" class="fig-text-s" style="fill:${ink}">${esc(sh.text)}</text>`;
        })() : '';
        return `<g><polyline points="${ps.map((p) => p.map((v) => +v.toFixed(2)).join(',')).join(' ')}" style="fill:none;stroke:${ink};stroke-width:${width}" /><polygon points="${head.map((p) => p.map((v) => +v.toFixed(2)).join(',')).join(' ')}" style="fill:${ink}" />${t}</g>`;
      }
      // dim: 두 점 사이 치수선. offset(m) 만큼 수직으로 띄운다
      const [[x1, y1], [x2, y2]] = sh.points;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len];
      const o = Number(sh.offset ?? 0.6);
      const A = [x1 + nx * o, y1 + ny * o];
      const B = [x2 + nx * o, y2 + ny * o];
      const tick = (p) => {
        const [cx, cy] = [X(p[0]), Y(p[1])];
        return `<line x1="${+(cx - 5).toFixed(2)}" y1="${+(cy + 5).toFixed(2)}" x2="${+(cx + 5).toFixed(2)}" y2="${+(cy - 5).toFixed(2)}" />`;
      };
      const ext = (p, q) => `<line x1="${X(p[0])}" y1="${Y(p[1])}" x2="${X(q[0] + nx * 0.15 * Math.sign(o || 1))}" y2="${Y(q[1] + ny * 0.15 * Math.sign(o || 1))}" />`;
      const [mx, my] = [(A[0] + B[0]) / 2 + nx * 0.35 * Math.sign(o || 1), (A[1] + B[1]) / 2 + ny * 0.35 * Math.sign(o || 1)];
      return `<g class="fig-dim">${ext([x1, y1], A)}${ext([x2, y2], B)}<line x1="${X(A[0])}" y1="${Y(A[1])}" x2="${X(B[0])}" y2="${Y(B[1])}" />${tick(A)}${tick(B)}<text x="${X(mx)}" y="${Y(my)}" text-anchor="middle" dominant-baseline="central">${esc(sh.text ?? fmtLen(len))}</text></g>`;
    })
    .join('\n    ');
  // 축척 막대: 1m 또는 그림 폭의 1/5 에 가까운 정수 m. 다이어그램에는 없다
  const bar = Math.max(1, Math.round(w / 5));
  const scaleBar = showBar && f.view !== 'diagram' && f.scale !== false
    ? `<g class="fig-scale"><line x1="${pad}" y1="${H - 8}" x2="${(pad + bar * s).toFixed(2)}" y2="${H - 8}" /><text x="${(pad + bar * s + 6).toFixed(2)}" y="${H - 8}" dominant-baseline="central">${bar}${esc(f.units || 'm')}</text></g>`
    : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.caption || f.title || '')}" xmlns="http://www.w3.org/2000/svg">
    ${body}
    ${labels}
    ${extras ? `${extras}\n    ` : ''}${scaleBar}
  </svg>`;
}

// 여러 칸 도판: 칸마다 같은 축척. 가장 넓은 칸이 px 에 맞는다
// 칸이 화면에 놓이는 폭에 가깝게 축척을 잡아야 글자 크기가 본문과 맞는다
function panelsHtml(f, { pad = 12 } = {}) {
  const px = Math.round((f.wide ? 860 : 700) / f.panels.length) - (f.flow ? 24 : 8);
  const maxW = Math.max(...f.panels.map((p) => Number(p.width)));
  const scale = (px - 2 * pad) / maxW;
  const letters = 'abcdefghij';
  const cells = f.panels.map((p, i) => {
    const svg = figureSvg({ ...p, view: p.view || f.view, units: f.units }, { pad, scale, scaleBar: i === f.panels.length - 1 });
    const grow = Math.round(Number(p.width) * scale + 2 * pad);
    return `<div class="panel" style="flex:0 1 ${grow}px">${svg}<div class="panel-title">(${letters[i]}) ${esc(p.title || '')}</div></div>`;
  });
  const sep = f.flow ? '<div class="panel-arrow" aria-hidden="true">→</div>' : '';
  return `<div class="panels">${cells.join(sep)}</div>`;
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
  if (isArticle(d)) return renderArticle(d);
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

// ---- 아티클 HTML ----
const ARTICLE_CSS = `<style>
  :root { --fig-cut-fill: var(--border-strong); --fig-mass: #E3E8EE; --fig-accent: #2F5FD0; --fig-accent-bg: rgba(47,95,208,.10); }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --fig-mass: #2A2F36; --fig-accent: #7FA2F0; --fig-accent-bg: rgba(127,162,240,.14); } }
  :root[data-theme="dark"] { --fig-mass: #2A2F36; --fig-accent: #7FA2F0; --fig-accent-bg: rgba(127,162,240,.14); }
  body { background: var(--surface); word-break: keep-all; overflow-wrap: anywhere; }
  main { max-width: 720px; margin: 0 auto; padding: var(--space-12) var(--space-4) var(--space-12); }
  .kicker { color: var(--text-muted); font-size: var(--fs-small); margin: 0 0 var(--space-3); }
  h1 { font-size: clamp(26px, 5vw, 34px); letter-spacing: -0.01em; text-wrap: balance; }
  .meta { color: var(--text-muted); font-size: var(--fs-small); margin: 0 0 var(--space-6); }
  .abstract { border-top: 1px solid var(--text); border-bottom: 1px solid var(--border); padding: var(--space-4) 0; margin: 0 0 var(--space-6); font-size: 17px; line-height: 1.7; }
  .abstract b { display: block; font-size: var(--fs-caption); font-weight: 500; color: var(--text-muted); margin-bottom: var(--space-2); }
  .tally { display: flex; gap: var(--space-2); flex-wrap: wrap; font-size: var(--fs-small); color: var(--text-secondary); margin: 0 0 var(--space-4); }
  .questions { font-size: var(--fs-small); color: var(--text-secondary); margin: 0 0 var(--space-8); }
  .questions ol { margin: var(--space-2) 0 0; padding-left: var(--space-6); }
  nav.toc { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); font-size: var(--fs-small); border-bottom: 1px solid var(--border); padding-bottom: var(--space-4); margin-bottom: var(--space-12); }
  nav.toc a { color: var(--text-secondary); text-decoration: none; }
  nav.toc a:hover { color: var(--text); text-decoration: underline; }
  article section { margin: 0 0 var(--space-12); }
  article h2 { font-size: 22px; margin: 0 0 var(--space-4); }
  article h3 { font-size: 17px; margin: var(--space-6) 0 var(--space-3); }
  article p { margin: 0 0 var(--space-4); font-size: 17px; line-height: 1.75; }
  article ul { margin: 0 0 var(--space-4); padding-left: var(--space-6); font-size: 17px; line-height: 1.7; }
  article li + li { margin-top: var(--space-1); }
  sup.refs { font-size: 0.68em; line-height: 0; color: var(--text-muted); padding-left: 1px; }
  a.ref { color: var(--text-muted); text-decoration: none; }
  a.ref:hover { color: var(--fig-accent); }
  a.fref { color: var(--fig-accent); text-decoration: none; }
  .note { background: var(--surface-2); border-radius: var(--radius-card); padding: var(--space-4) var(--space-6); margin: 0 0 var(--space-6); font-size: var(--fs-small); line-height: 1.65; }
  figure { margin: var(--space-8) 0; }
  @media (min-width: 900px) { figure.wide { margin-left: -90px; margin-right: -90px; } }
  figure svg { display: block; width: 100%; height: auto; }
  .panels { display: flex; flex-wrap: nowrap; gap: var(--space-2); align-items: center; justify-content: center; }
  @media (max-width: 600px) { .panels { flex-wrap: wrap; } .panel-arrow { display: none; } .panel { flex: 1 1 140px !important; } }
  .panel { min-width: 140px; }
  .panel-title { font-size: var(--fs-caption); color: var(--text-secondary); margin-top: var(--space-1); text-align: center; }
  .panel-arrow { color: var(--text-muted); font-size: 20px; flex: none; }
  figcaption { color: var(--text-secondary); font-size: var(--fs-small); line-height: 1.55; margin-top: var(--space-3); border-top: 1px solid var(--border); padding-top: var(--space-2); }
  figcaption b { color: var(--text); font-weight: 500; }
  .legend { display: flex; flex-wrap: wrap; gap: var(--space-3); font-size: var(--fs-caption); color: var(--text-muted); margin-top: var(--space-2); }
  .legend span { display: inline-flex; align-items: center; gap: var(--space-1); }
  .legend svg { width: 28px; height: 12px; }
  .fig-label { font: 500 15px var(--font-sans); fill: var(--text-secondary); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; }
  .fig-text, .fig-text-s, .fig-text-l { font-family: var(--font-sans); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; }
  .fig-text { font-size: 15px; } .fig-text-s { font-size: 13px; } .fig-text-l { font-size: 19px; font-weight: 500; }
  .fig-dim line { stroke: var(--text-secondary); stroke-width: 0.9; }
  .fig-dim text { font: 400 13px var(--font-sans); fill: var(--text-secondary); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
  .fig-scale line { stroke: var(--text-muted); stroke-width: 1; }
  .fig-scale text { font: 400 13px var(--font-sans); fill: var(--text-muted); }
  .table-wrap { overflow-x: auto; margin: 0 0 var(--space-6); }
  table { width: 100%; border-collapse: collapse; font-size: var(--fs-small); }
  table caption { text-align: left; color: var(--text-secondary); font-size: var(--fs-small); margin-bottom: var(--space-2); }
  th, td { text-align: left; vertical-align: top; padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border); }
  thead th { font-weight: 500; color: var(--text-secondary); border-bottom: 1px solid var(--text); }
  .appendix { border-top: 2px solid var(--text); padding-top: var(--space-8); }
  .appendix h2 { font-size: 18px; }
  .appendix p, .appendix li { font-size: var(--fs-small); line-height: 1.6; }
  .claims td.id { color: var(--text-muted); white-space: nowrap; }
  .claims tr:target { background: var(--fig-accent-bg); }
  q { color: var(--text-secondary); }
  .badge { display: inline-block; border-radius: var(--radius); padding: 0 var(--space-2); font-size: var(--fs-caption); white-space: nowrap; border: 1px solid transparent; }
  .g-원문확인 { background: var(--success-bg); color: var(--success); border-color: var(--success-border); }
  .g-2차자료 { background: var(--surface-2); color: var(--text-secondary); }
  .g-추정 { background: var(--warning-bg); color: var(--warning); border-color: var(--warning-border); }
  .sources li { color: var(--text-secondary); }
  .sources a { color: var(--text); }
  footer { color: var(--text-muted); font-size: var(--fs-caption); border-top: 1px solid var(--border); padding-top: var(--space-4); margin-top: var(--space-12); }
</style>`;

// 문단 안의 표기: **굵게**, [C3] / [C3, C5] 근거 링크, [F2] 도판 링크
function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(REF, (_, ids) => {
      const list = ids.split(/\s*[,·]\s*/);
      const link = (tok, cls) => `<a class="${cls}" href="#${tok.split('~')[0]}">${tok}</a>`;
      if (list.every((id) => id.startsWith('C'))) return `<sup class="refs">${list.map((id) => link(id, 'ref')).join(', ')}</sup>`;
      return `(${list.map((id) => link(id, 'fref')).join(', ')})`;
    }    );
}

function legendFor(f) {
  const roles = [...new Set((f.panels || [f]).flatMap((p) => p.shapes.filter((s) => s.role && s.role !== 'note' && ['polygon', 'polyline', 'circle'].includes(s.kind)).map((s) => s.role)))];
  if (roles.length < 2) return '';
  return `<div class="legend">${roles
    .sort((a, b) => DRAW_ORDER.indexOf(a) - DRAW_ORDER.indexOf(b))
    .map((r) => {
      const mark = ['cut', 'space', 'mass', 'zone'].includes(r) ? `<rect x="1" y="2" width="26" height="8" style="${STYLE[r]}" />` : `<line x1="1" y1="6" x2="27" y2="6" style="${STYLE[r]}" />`;
      return `<span><svg viewBox="0 0 28 12" aria-hidden="true">${mark}</svg>${esc(ROLE_LABEL[r])}</span>`;
    })
    .join('')}</div>`;
}

function figureHtml(f) {
  if (f.view === 'model') {
    return `<figure id="${esc(f.id)}"${f.wide ? ' class="wide"' : ''}>
${modelHtml(f, esc)}
<figcaption><b>${esc(f.id)}</b> ${inline(f.caption)} (3D, 치수는 예시. 옆으로 밀면 돌아가고, 누르면 이름이 나온다)</figcaption>
</figure>`;
  }
  const art = f.panels ? panelsHtml(f) : figureSvg(f);
  const dims = f.panels ? '' : `, ${esc(f.width)}×${esc(f.height)}${esc(f.units || 'm')}`;
  const view = VIEW_LABEL[f.view] && f.view !== 'diagram' ? ` (${esc(VIEW_LABEL[f.view])}${dims}, 치수는 예시)` : '';
  return `<figure id="${esc(f.id)}"${f.wide ? ' class="wide"' : ''}>
${art}
<figcaption><b>${esc(f.id)}</b> ${inline(f.caption)}${view}</figcaption>
${legendFor(f)}
</figure>`;
}

function blockHtml(b, figs) {
  if (typeof b === 'string') return `<p>${inline(b)}</p>`;
  if (b.figure) return figureHtml(figs[b.figure]);
  if (b.h3) return `<h3>${inline(b.h3)}</h3>`;
  if (b.note) return `<aside class="note">${inline(b.note)}</aside>`;
  if (b.list) return `<ul>${b.list.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`;
  const t = b.table;
  return `<div class="table-wrap"><table>${t.caption ? `<caption>${inline(t.caption)}</caption>` : ''}<thead><tr>${t.head.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function renderArticle(d) {
  const src = Object.fromEntries(d.sources.map((s) => [s.id, s]));
  const figs = Object.fromEntries(d.figures.map((f) => [f.id, f]));
  const tally = GRADES.map((g) => `<span class="badge g-${g}">${g} ${d.claims.filter((c) => c.grade === g).length}</span>`).join('');
  const sections = d.sections
    .map((sec, i) => `<section id="s${i + 1}"><h2>${i + 1}. ${esc(sec.title)}</h2>
${sec.body.map((b) => blockHtml(b, figs)).join('\n')}
</section>`)
    .join('\n');
  const toc = [...d.sections.map((sec, i) => `<a href="#s${i + 1}">${i + 1}. ${esc(sec.title)}</a>`), '<a href="#conclusion">결론</a>', '<a href="#appendix">부록: 근거</a>'].join('');
  const claimRows = d.claims
    .map((c) => {
      const s = src[c.source];
      const sref = s ? `<a href="#src-${esc(s.id)}">${esc(s.id)}</a>` : esc(c.source);
      return `<tr id="${esc(c.id)}"><td class="id">${esc(c.id)}</td><td>${esc(c.claim)}${c.quote ? `<br><q>${esc(c.quote)}</q>` : ''}</td><td>${sref}</td><td>${esc(c.locator || '')}</td><td><span class="badge g-${esc(c.grade)}">${esc(c.grade)}</span></td></tr>`;
    })
    .join('\n');
  const sources = d.sources
    .map((s) => `<li id="src-${esc(s.id)}">${esc(s.id)}. ${s.url ? `<a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}${s.kind ? ` · ${esc(s.kind)}` : ''}</li>`)
    .join('');
  const issue = d.issue ? ` · 이슈 #${esc(d.issue)}` : '';
  const items = (arr) => (arr.length ? `<ul>${arr.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>` : '<p>없음</p>');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.title)}</title>
${TOKENS}
${ARTICLE_CSS}${hasModel(d) ? `\n${VIEWER_CSS}` : ''}
</head>
<body>
<main>
<p class="kicker">archlang 리서치 보고서</p>
<h1>${esc(d.title)}</h1>
<p class="meta">${esc(d.date)} · ${esc(d.dept)}${issue} · ${esc(d.id)}</p>
<div class="abstract"><b>초록</b>${inline(d.abstract)}</div>
<div class="tally">${tally}</div>
<div class="questions">이 보고서가 답하는 질문${`<ol>${d.questions.map((q) => `<li>${inline(q)}</li>`).join('')}</ol>`}</div>
<nav class="toc">${toc}</nav>
<article>
${sections}
<section id="conclusion"><h2>결론</h2>
${d.conclusion.map((b) => blockHtml(b, figs)).join('\n')}
</section>
</article>
<div class="appendix" id="appendix">
<section><h2>부록 A. 근거 (주장표)</h2>
<p>본문의 작은 번호(C1, C2 …)가 이 표의 행이다. 등급은 원문확인(원전·표준을 직접 열어 위치까지 확인) / 2차자료(해설·논문을 거쳐 확인) / 추정(기억이나 추론).</p>
<div class="table-wrap"><table class="claims">
<thead><tr><th>ID</th><th>주장</th><th>출처</th><th>위치</th><th>등급</th></tr></thead>
<tbody>
${claimRows}
</tbody></table></div>
</section>
<section><h2>부록 B. 방법과 한계</h2>
<p>${inline(d.method)}</p>
<h3>한계</h3>${items(d.limitations)}
<h3>다음 질문</h3>${items(d.next)}
</section>
<section><h2>부록 C. 출처</h2><ol class="sources">${sources}</ol></section>
</div>
<footer>이 페이지는 data.json 에서 생성됐다(scripts/report). 손으로 고치지 않는다.</footer>
</main>${hasModel(d) ? `\n${viewerScript()}` : ''}
</body>
</html>
`;
}
