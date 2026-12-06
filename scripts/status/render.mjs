// 현황 보고 HTML. 입력은 collect.mjs 가 저장한 스냅샷(data.json)이고, 같은 스냅샷이면 같은 HTML이 나온다.
// 차트는 데이터 좌표로 그린 SVG다. 색은 cool-gray 토큰 + 시리즈 색 하나(검증됨: #257de0 / 다크 #338ced).
import { TOKENS, esc } from '../report/lib.mjs';
import * as M from './metrics.mjs';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const wd = (d) => WD[new Date(`${d}T00:00:00Z`).getUTCDay()];
const prio = (i) => (['P0', 'P1', 'P2', 'P3'].find((p) => i.labels.includes(p)) || 'P9');

export function compute(s) {
  const sprint = M.isoWeek(s.today);
  const burn = M.burndown(s.issues, sprint, s.today);
  const runs24 = M.recentRuns(s.runs, Date.parse(s.generated_at), s.kind === 'weekly' ? 24 * 7 : 24);
  const missing = s.kind === 'weekly' ? [] : M.missingRuns(s.enabled_tasks || [], runs24);
  const pace = M.pace({ issues: s.issues, prs: s.prs, sprintBurn: burn, sprint, today: s.today, runsPerDay: s.runs_per_day || { research: 1 } });
  const open = s.issues.filter((i) => i.state === 'open');
  const decisions = open.filter((i) => i.labels.includes('st:decision'));
  const qa = s.prs.filter((p) => p.state === 'open' && p.labels.includes('needs-human-qa'));
  const ready = open
    .filter((i) => i.labels.includes('st:ready'))
    .sort((a, b) => prio(a).localeCompare(prio(b)) || a.number - b.number);
  const phase = M.currentPhase(s.roadmap.phases, s.today);
  const milestones = M.milestoneProgress(s.issues, s.roadmap.milestones);
  const weekStart = M.addDays(s.today, -6);
  const merged = s.prs.filter((p) => p.merged_at && M.kstDay(Date.parse(p.merged_at)) >= weekStart);
  const closed = s.issues.filter((i) => i.closed_at && M.kstDay(Date.parse(i.closed_at)) >= weekStart);
  return { sprint, burn, runs24, missing, pace, decisions, qa, ready, phase, milestones, merged, closed };
}

// ---- 차트 ----
function burndownSvg(burn, today) {
  const W = 640, H = 280, L = 44, R = 96, T = 16, B = 40;
  const n = Math.max(1, burn.planned);
  const x = (k) => L + (k * (W - L - R)) / 6;
  const y = (v) => T + (H - T - B) * (1 - v / n);
  const pts = burn.points;
  const ideal = pts.map((p, k) => `${x(k).toFixed(1)},${y(p.ideal).toFixed(1)}`).join(' ');
  const known = pts.map((p, k) => [p, k]).filter(([p]) => p.remaining !== null);
  const actual = known.map(([p, k]) => `${x(k).toFixed(1)},${y(p.remaining).toFixed(1)}`).join(' ');
  const yTicks = [...new Set([0, Math.round(n / 2), n])];
  const grid = yTicks
    .map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v)}" class="tick" text-anchor="end" dominant-baseline="central">${v}</text>`)
    .join('');
  const xTicks = pts.map((p, k) => `<text x="${x(k)}" y="${H - B + 18}" class="tick" text-anchor="middle">${wd(p.day)} ${md(p.day)}</text>`).join('');
  const markers = known.map(([p, k]) => `<circle cx="${x(k)}" cy="${y(p.remaining)}" r="4" class="mark"/>`).join('');
  const last = known.at(-1);
  const labels = [
    last ? `<text x="${x(last[1]) + 10}" y="${y(last[0].remaining)}" class="dl" dominant-baseline="central">남은 ${last[0].remaining}</text>` : '',
    `<text x="${x(6) + 10}" y="${y(pts[6].ideal) - 14}" class="dl muted" dominant-baseline="central">이상선</text>`,
  ].join('');
  const todayK = pts.findIndex((p) => p.day === today);
  const todayLine = todayK >= 0 ? `<line x1="${x(todayK)}" x2="${x(todayK)}" y1="${T}" y2="${H - B}" class="today"/>` : '';
  const colW = (W - L - R) / 6;
  const hits = pts
    .map((p, k) => {
      const tip = `${wd(p.day)} ${md(p.day)} · 남은 ${p.remaining ?? '-'} · 이상 ${p.ideal}`;
      return `<rect x="${(x(k) - colW / 2).toFixed(1)}" y="${T}" width="${colW.toFixed(1)}" height="${H - T - B}" class="hit" data-tip="${esc(tip)}" tabindex="0"/>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="스프린트 번다운: 계획 ${burn.planned}개 중 ${burn.done}개 완료">
${grid}${xTicks}${todayLine}
<polyline points="${ideal}" class="ideal"/>
${actual ? `<polyline points="${actual}" class="actual"/>` : ''}${markers}${labels}${hits}
</svg>`;
}

export function ganttSvg(roadmap, milestones, today) {
  const W = 640, L = 150, R = 16, T = 30, row = 34;
  const H = T + roadmap.phases.length * row + 12;
  const t0 = M.dayStart(roadmap.start);
  const t1 = M.dayStart(roadmap.end);
  const x = (d) => L + ((M.dayStart(d) - t0) / (t1 - t0)) * (W - L - R);
  const ticks = [];
  for (let d = roadmap.start.slice(0, 7); ; ) {
    const day = `${d}-01`;
    if (day > roadmap.end) break;
    const m = Number(d.slice(5, 7));
    if (day >= roadmap.start && m % 3 === 1) ticks.push(day);
    const next = new Date(Date.UTC(Number(d.slice(0, 4)), m, 1));
    d = next.toISOString().slice(0, 7);
  }
  const grid = ticks
    .map((d) => `<line x1="${x(d)}" x2="${x(d)}" y1="${T - 6}" y2="${H - 8}" class="grid"/><text x="${x(d)}" y="${T - 12}" class="tick" text-anchor="middle">${d.slice(2, 7).replace('-', '.')}</text>`)
    .join('');
  const rows = roadmap.phases
    .map((p, i) => {
      const yc = T + i * row + row / 2;
      const cls = p.end < today ? 'ph past' : p.start <= today ? 'ph now' : 'ph future';
      const ms = milestones
        .filter((m) => m.phase === p.id)
        .map((m) => {
          const mx = x(m.due);
          const tip = `${m.id} ${m.name} · 마감 ${m.due} · ${m.closed}/${m.total}`;
          return `<path d="M${mx} ${yc - 7}l7 7l-7 7l-7 -7z" class="ms" data-tip="${esc(tip)}" tabindex="0"/>`;
        })
        .join('');
      const tip = `${p.id} ${p.name} · ${p.start} ~ ${p.end}`;
      return `<text x="${L - 10}" y="${yc}" class="rl" text-anchor="end" dominant-baseline="central">${esc(p.name)}</text>
<rect x="${x(p.start).toFixed(1)}" y="${yc - 7}" width="${Math.max(2, x(p.end) - x(p.start) - 2).toFixed(1)}" height="14" rx="4" class="${cls}" data-tip="${esc(tip)}" tabindex="0"/>${ms}`;
    })
    .join('\n');
  const tx = x(today);
  const todayLine = today >= roadmap.start && today <= roadmap.end ? `<line x1="${tx}" x2="${tx}" y1="${T - 4}" y2="${H - 8}" class="today"/><text x="${tx + 4}" y="${H - 2}" class="tick">오늘</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H + 8}" role="img" aria-label="로드맵: 단계 ${roadmap.phases.length}개, 오늘 ${today}">
${grid}
${rows}
${todayLine}
</svg>`;
}

// ---- 페이지 ----
export const CSS = `<style>
  main { max-width: 760px; margin: 0 auto; padding: var(--space-8) var(--space-4) var(--space-12); }
  .meta { color: var(--text-muted); font-size: var(--fs-small); margin: 0 0 var(--space-8); }
  section { margin: 0 0 var(--space-12); }
  h2 { font-size: var(--fs-h3); }
  a { color: var(--text); }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--space-3); }
  .tile { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-4); }
  .tile b { display: block; font-size: var(--fs-h2); font-weight: 500; line-height: 1.2; }
  .tile span { color: var(--text-secondary); font-size: var(--fs-small); }
  ul.plain { list-style: none; padding: 0; margin: 0; }
  ul.plain li { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: var(--space-3) var(--space-4); margin-bottom: var(--space-2); }
  ul.compact { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-2) var(--space-4); }
  ul.compact li { background: none; border: none; border-bottom: 1px solid var(--border); border-radius: 0; margin: 0; padding: var(--space-3) 0; }
  ul.compact li:last-child { border-bottom: none; }
  ul.plain li small { display: block; color: var(--text-muted); font-size: var(--fs-caption); }
  .sig { border-radius: var(--radius); padding: var(--space-2) var(--space-3); margin-bottom: var(--space-2); font-size: var(--fs-small); border: 1px solid; }
  .sig.good { background: var(--success-bg); color: var(--success); border-color: var(--success-border); }
  .sig.warn { background: var(--warning-bg); color: var(--warning); border-color: var(--warning-border); }
  .empty { color: var(--text-muted); font-size: var(--fs-small); }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: var(--fs-small); }
  th, td { text-align: left; padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border); vertical-align: top; }
  th { font-weight: 500; color: var(--text-secondary); white-space: nowrap; }
  .badge { display: inline-block; border-radius: var(--radius); padding: 0 var(--space-2); font-size: var(--fs-caption); border: 1px solid transparent; white-space: nowrap; }
  .r-성공 { background: var(--success-bg); color: var(--success); border-color: var(--success-border); }
  .r-부분, .r-시작 { background: var(--warning-bg); color: var(--warning); border-color: var(--warning-border); }
  .r-실패, .r-미실행 { background: var(--danger-bg); color: var(--danger); border-color: var(--danger-border); }
  .chart { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-3); position: relative; }
  .chart svg { display: block; width: 100%; height: auto; }
  .legend { display: flex; gap: var(--space-4); font-size: var(--fs-caption); color: var(--text-secondary); margin: 0 0 var(--space-2); }
  .legend i { display: inline-block; width: 16px; height: 0; border-top: 2px solid; vertical-align: middle; margin-right: var(--space-1); }
  .legend .k-actual { border-color: var(--series-1); }
  .legend .k-ideal { border-color: var(--text-muted); border-top-style: dashed; }
  details { margin-top: var(--space-2); font-size: var(--fs-small); color: var(--text-secondary); }
  .viz-root { --series-1: #257de0; }
  @media (prefers-color-scheme: dark) { :root:where(:not([data-theme="light"])) .viz-root { --series-1: #338ced; } }
  :root[data-theme="dark"] .viz-root { --series-1: #338ced; }
  svg .grid { stroke: var(--border); stroke-width: 1; }
  svg .tick { font: 400 12px var(--font-sans); fill: var(--text-muted); }
  svg .rl { font: 400 13px var(--font-sans); fill: var(--text-secondary); }
  svg .dl { font: 500 13px var(--font-sans); fill: var(--text); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; }
  svg .dl.muted { font-weight: 400; fill: var(--text-muted); }
  svg .ideal { fill: none; stroke: var(--text-muted); stroke-width: 1.5; stroke-dasharray: 5 4; }
  svg .actual { fill: none; stroke: var(--series-1); stroke-width: 2; stroke-linejoin: round; }
  svg .mark { fill: var(--series-1); stroke: var(--surface); stroke-width: 2; }
  svg .today { stroke: var(--text-secondary); stroke-width: 1; stroke-dasharray: 2 3; }
  svg .hit { fill: transparent; }
  svg .hit:hover, svg .hit:focus { fill: var(--surface-2); fill-opacity: 0.6; outline: none; }
  svg .ph.past { fill: var(--border-strong); }
  svg .ph.now { fill: var(--series-1); }
  svg .ph.future { fill: var(--surface-2); stroke: var(--border-strong); stroke-width: 1; }
  @media (max-width: 520px) {
    svg .tick { font-size: 18px; }
    svg .rl { font-size: 19px; }
    svg .dl { font-size: 20px; }
  }
  svg .ms { fill: var(--text); stroke: var(--surface); stroke-width: 2; }
  .bar { height: 8px; background: var(--surface-2); border-radius: 4px; overflow: hidden; margin-top: var(--space-1); }
  .bar > i { display: block; height: 100%; background: var(--series-1); border-radius: 4px; }
  #tip { position: fixed; pointer-events: none; background: var(--surface); color: var(--text); border: 1px solid var(--border-strong); border-radius: var(--radius); padding: var(--space-1) var(--space-2); font-size: var(--fs-caption); display: none; z-index: 10; max-width: 260px; }
  footer { color: var(--text-muted); font-size: var(--fs-caption); border-top: 1px solid var(--border); padding-top: var(--space-4); }
</style>`;

export const TIP_JS = `<script>
(() => {
  const tip = document.getElementById('tip');
  const show = (el, x, y) => { tip.textContent = el.getAttribute('data-tip'); tip.style.display = 'block';
    tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (y + 12) + 'px'; };
  const hide = () => { tip.style.display = 'none'; };
  document.querySelectorAll('[data-tip]').forEach((el) => {
    el.addEventListener('pointermove', (e) => show(el, e.clientX, e.clientY));
    el.addEventListener('pointerdown', (e) => show(el, e.clientX, e.clientY));
    el.addEventListener('pointerleave', hide);
    el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); show(el, r.left, r.top); });
    el.addEventListener('blur', hide);
  });
})();
</script>`;

const link = (url, text) => (url ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));
const issueLink = (repo, ref) => {
  const m = String(ref || '').match(/#(\d+)/);
  return m ? `<a href="https://github.com/${esc(repo)}/issues/${m[1]}">${esc(ref)}</a>` : esc(ref || '-');
};

export function render(s) {
  const c = compute(s);
  const kindLabel = s.kind === 'weekly' ? '주간' : '일일';
  const runsOk = c.runs24.filter((r) => r.result === '성공').length;
  const runsDone = c.runs24.filter((r) => r.result !== '시작').length;
  const DEPT = { research: '리서치', dev: '개발', lang: '언어설계', review: '리뷰' };
  const bufEntries = Object.entries(c.pace.buffer);
  const bufferText = bufEntries.length === 1 ? `${bufEntries[0][1]}일` : bufEntries.map(([d, v]) => `${DEPT[d] || d} ${v}`).join(' · ') || '-';
  const bufferLabel = bufEntries.length === 1 ? `${DEPT[bufEntries[0][0]] || bufEntries[0][0]} 버퍼 (st:ready)` : '버퍼 일수 (st:ready)';
  const aheadText = Math.round(c.pace.ahead) > 0 ? `+${Math.round(c.pace.ahead)}` : String(Math.round(c.pace.ahead) || 0);

  const tiles = `<div class="tiles">
<div class="tile"><b>${c.burn.done}/${c.burn.planned}</b><span>스프린트 ${esc(c.sprint.id)} 완료</span></div>
<div class="tile"><b>${aheadText}</b><span>이상선 대비 (이슈 수)</span></div>
<div class="tile"><b>${esc(bufferText)}</b><span>${esc(bufferLabel)}</span></div>
<div class="tile"><b>${c.pace.openPrs}</b><span>열린 PR (한도 3)</span></div>
<div class="tile"><b>${runsOk}/${runsDone}</b><span>${s.kind === 'weekly' ? '이번 주' : '지난 24시간'} 실행 성공</span></div>
</div>`;

  const decisions = c.decisions.length
    ? `<ul class="plain">${c.decisions.map((i) => `<li>${link(i.url, `#${i.number} ${i.title}`)}<small>${esc(i.labels.filter((l) => /^grade:|^dept:/.test(l)).join(' · '))}</small></li>`).join('')}</ul>`
    : '<p class="empty">없음</p>';
  const qa = c.qa.length
    ? `<ul class="plain">${c.qa.map((p) => `<li>${link(p.url, `PR #${p.number} ${p.title}`)}${p.preview_url ? ` · ${link(p.preview_url, '미리보기')}` : ''}${p.check ? `<small>${esc(p.check)}</small>` : ''}</li>`).join('')}</ul>`
    : '<p class="empty">없음</p>';
  const signals = c.pace.signals.map((x) => `<div class="sig ${x.level}">${esc(x.text)}</div>`).join('');

  const runItem = (r) =>
    `<li><span class="badge r-${esc(r.result)}">${esc(r.result)}</span> ${esc(r.time.slice(5, 16).replace('T', ' '))} · ${esc(r.task)}${r.summary ? ` · ${esc(r.summary)}` : ''}<small>${[r.issue ? `이슈 ${issueLink(s.repo, r.issue)}` : '', r.pr ? issueLink(s.repo, r.pr) : '', r.session ? link(r.session, '세션') : ''].filter(Boolean).join(' · ')}</small></li>`;
  const missItem = (t) => `<li><span class="badge r-미실행">미실행</span> ${esc(t)}<small>지난 24시간 기록 없음</small></li>`;
  const runs = c.runs24.length || c.missing.length
    ? `<ul class="plain compact">${c.runs24.map(runItem).join('')}${c.missing.map(missItem).join('')}</ul>`
    : '<p class="empty">기록 없음</p>';

  const burnTable = `<details><summary>표로 보기</summary><div class="table-wrap"><table><thead><tr><th>날짜</th><th>남은 이슈</th><th>이상선</th></tr></thead><tbody>${c.burn.points
    .map((p) => `<tr><td>${wd(p.day)} ${md(p.day)}</td><td>${p.remaining ?? '-'}</td><td>${p.ideal}</td></tr>`)
    .join('')}</tbody></table></div></details>`;

  const msList = `<ul class="plain compact">${c.milestones
    .map((m) => `<li>${esc(m.id)} ${esc(m.name)}<small>마감 ${esc(m.due)} · 이슈 ${m.closed}/${m.total}</small><div class="bar" role="img" aria-label="${Math.round(m.ratio * 100)}%"><i style="width:${(m.ratio * 100).toFixed(0)}%"></i></div></li>`)
    .join('')}</ul>`;

  const next = c.ready.length
    ? `<ul class="plain">${c.ready.slice(0, 6).map((i) => `<li>${link(i.url, `#${i.number} ${i.title}`)}<small>${esc(i.labels.filter((l) => /^P\d|^dept:|^grade:|^ms:/.test(l)).join(' · '))}</small></li>`).join('')}</ul>`
    : '<p class="empty">없음. 버퍼를 채워야 한다.</p>';

  const weekly =
    s.kind === 'weekly'
      ? `<section><h2>이번 주 머지된 PR</h2>${
          c.merged.length ? `<ul class="plain">${c.merged.map((p) => `<li>${link(p.url, `PR #${p.number} ${p.title}`)}<small>${esc(p.labels.filter((l) => /^grade:/.test(l)).join(' '))}</small></li>`).join('')}</ul>` : '<p class="empty">없음</p>'
        }</section>
<section><h2>이번 주 닫힌 이슈</h2>${c.closed.length ? `<ul class="plain">${c.closed.map((i) => `<li>${link(i.url, `#${i.number} ${i.title}`)}</li>`).join('')}</ul>` : '<p class="empty">없음</p>'}</section>`
      : '';

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>현황 보고 ${esc(s.today)} (${kindLabel})</title>
${TOKENS}
${CSS}
</head>
<body class="viz-root">
<main>
<h1>현황 보고 ${esc(s.today)} <span style="color:var(--text-muted);font-size:var(--fs-h3)">${kindLabel}</span></h1>
<p class="meta">생성 ${esc(s.generated_at.slice(0, 16).replace('T', ' '))} KST · 스프린트 ${esc(c.sprint.id)} (${md(c.sprint.start)}~${md(c.sprint.end)}) · 단계 ${esc(c.phase ? `${c.phase.id} ${c.phase.name}` : '-')}</p>

<section><h2>한눈에</h2>${tiles}</section>
<section><h2>결정할 것</h2>${decisions}</section>
<section><h2>QA할 것</h2>${qa}</section>
<section><h2>페이스</h2>${signals}</section>
<section><h2>${s.kind === 'weekly' ? '이번 주 실행' : '밤사이 실행'}</h2>${runs}</section>
${weekly}
<section><h2>스프린트 번다운</h2>
<div class="chart"><div class="legend"><span><i class="k-actual"></i>남은 이슈</span><span><i class="k-ideal"></i>이상선</span></div>${burndownSvg(c.burn, s.today)}</div>${burnTable}</section>
<section><h2>로드맵</h2><div class="chart">${ganttSvg(s.roadmap, c.milestones, s.today)}</div></section>
<section><h2>마일스톤</h2>${msList}</section>
<section><h2>다음 할 일</h2>${next}</section>
<footer>이 페이지는 data.json 스냅샷에서 생성됐다(scripts/status). 손으로 고치지 않는다.</footer>
</main>
<div id="tip" role="tooltip"></div>
${TIP_JS}
</body>
</html>
`;
}
