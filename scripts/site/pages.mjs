// 사이트의 계획 페이지(/plan/)와 회의록 페이지(/meetings/)를 만든다. 전부 순수 함수다(같은 입력이면 같은 HTML).
// 입력:
//   roadmap   ops/roadmap.yaml 을 읽은 값 (단계, 마일스톤, 목표일)
//   snapshot  가장 최근 현황 보고의 data.json (이슈 목록과 라벨). 없으면 이슈 없이 그린다.
//   sprints   ops/sprints/<YYYY-Www>.md 를 읽은 값 [{ id, meta, body }] (스프린트 목표와 메모)
//   meetings  meetings/*.md 를 읽은 값 [{ file, meta, body }]
import { TOKENS, esc } from '../report/lib.mjs';
import { CSS as STATUS_CSS, TIP_JS, ganttSvg } from '../status/render.mjs';
import * as M from '../status/metrics.mjs';
import { markdown } from './markdown.mjs';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const wd = (d) => WD[new Date(`${d}T00:00:00Z`).getUTCDay()];
const prio = (i) => ['P0', 'P1', 'P2', 'P3'].find((p) => i.labels.includes(p)) || '';
const DEPT = { research: '리서치', dev: '개발', lang: '언어설계', review: '리뷰', secretary: '비서' };
const dept = (i) => (i.labels.find((l) => l.startsWith('dept:')) || '').slice(5);
const DAY = 86400000;

// 'YYYY-Www' → { id, start(월), end(일) }
export function sprintRange(id) {
  const m = String(id).match(/^(\d{4})-W(\d{2})$/);
  if (!m) return null;
  const jan4 = new Date(Date.UTC(Number(m[1]), 0, 4));
  const mon = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * DAY + (Number(m[2]) - 1) * 7 * DAY);
  const start = mon.toISOString().slice(0, 10);
  return { id, start, end: M.addDays(start, 6) };
}

// 회의록 파일 이름 → 종류. evening=일간(월~금), assembly(토 조립)·planning(일 계획)·weekly=주간, 나머지는 주제 회의.
export function meetingKind(file) {
  if (/-evening\.md$/.test(file)) return 'daily';
  if (/-(weekly|assembly|planning)\.md$/.test(file)) return 'weekly';
  return 'topic';
}
const KIND_LABEL = { daily: '일간 회의', weekly: '주간 회의', topic: '주제 회의' };
const SUB_LABEL = (file) => (/-assembly\.md$/.test(file) ? '토 조립' : /-planning\.md$/.test(file) ? '일 계획' : '');

export function meetingInfo({ file, meta, body }) {
  const slug = file.replace(/\.md$/, '');
  const date = (slug.match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
  const h1 = String(body).match(/^#\s+(.+)$/m);
  return { slug, date, kind: meetingKind(file), sub: SUB_LABEL(file), title: h1 ? h1[1].trim() : slug, status: meta.status || '', href: `/meetings/${slug}/` };
}

const NAV = [
  ['/', '홈'],
  ['/plan/', '계획'],
  ['/meetings/', '회의록'],
  ['/elements/', '요소'],
];

const EXTRA_CSS = `<style>
  nav.top { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0 0 var(--space-6); }
  nav.top a { text-decoration: none; color: var(--text-secondary); padding: var(--space-1) var(--space-3); border: 1px solid var(--border); border-radius: 999px; font-size: var(--fs-small); background: var(--surface); }
  nav.top a[aria-current] { color: var(--on-accent); background: var(--accent); border-color: var(--accent); }
  .jump { display: flex; gap: var(--space-2); overflow-x: auto; margin: 0 0 var(--space-8); font-size: var(--fs-small); }
  .jump a { flex: none; color: var(--text-secondary); }
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-4); margin-bottom: var(--space-3); }
  .card h3 { font-size: var(--fs-body); font-weight: 500; margin: 0 0 var(--space-1); }
  .card .sub { color: var(--text-muted); font-size: var(--fs-small); margin: 0 0 var(--space-3); }
  .card.now { border-color: var(--text); }
  .pill { display: inline-block; border-radius: 999px; padding: 0 var(--space-2); font-size: var(--fs-caption); border: 1px solid var(--border-strong); color: var(--text-secondary); white-space: nowrap; }
  .pill.now { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
  .pill.done { background: var(--success-bg); color: var(--success); border-color: var(--success-border); }
  .pill.late { background: var(--danger-bg); color: var(--danger); border-color: var(--danger-border); }
  td.n, th.n { text-align: right; white-space: nowrap; }
  tr.closed td { color: var(--text-muted); text-decoration: line-through; }
  .goal { font-size: var(--fs-small); }
  .goal > :first-child { margin-top: 0; }
  .goal h2, .goal h3 { font-size: var(--fs-body); font-weight: 500; margin: var(--space-4) 0 var(--space-2); }
  .goal ul { padding-left: var(--space-6); }
  .doc { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-4) var(--space-6); }
  .doc h1 { font-size: var(--fs-h2); }
  .doc h2 { margin-top: var(--space-8); }
  .doc h3 { font-size: var(--fs-body); font-weight: 500; margin-top: var(--space-6); }
  .doc code, .goal code { background: var(--surface-2); border-radius: 4px; padding: 0 4px; font-size: 0.9em; overflow-wrap: anywhere; }
  .doc a { overflow-wrap: anywhere; }
  .doc pre { background: var(--surface-2); border-radius: var(--radius); padding: var(--space-3); overflow-x: auto; }
  .doc pre code { background: none; padding: 0; }
  .doc blockquote { margin: 0; padding-left: var(--space-4); border-left: 3px solid var(--border-strong); color: var(--text-secondary); }
  .doc table { margin: var(--space-3) 0; }
  @media (max-width: 600px) { .doc { padding: var(--space-4); } }
</style>`;

function shell({ title, here, body, tip = false }) {
  const nav = `<nav class="top">${NAV.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${TOKENS}
${STATUS_CSS}
${EXTRA_CSS}
</head>
<body class="viz-root">
<main>
${nav}
${body}
</main>
${tip ? `<div id="tip" role="tooltip"></div>\n${TIP_JS}` : ''}
</body>
</html>
`;
}

const issueRow = (i) => `<tr class="${i.state === 'closed' ? 'closed' : ''}"><td class="n">#${i.number}</td><td><a href="${esc(i.url)}">${esc(i.title.replace(/^\[[\w-]+\]\s*/, ''))}</a></td><td>${esc(DEPT[dept(i)] || dept(i) || '-')}</td><td>${esc(prio(i) || '-')}</td><td>${esc((i.labels.find((l) => l.startsWith('ms:')) || '-').replace('ms:', ''))}</td><td>${i.state === 'closed' ? '완료' : i.labels.includes('st:decision') ? '결정 대기' : i.labels.includes('st:blocked') ? '막힘' : i.labels.includes('st:ready') ? '준비' : '열림'}</td></tr>`;
const issueTable = (list) =>
  list.length
    ? `<div class="table-wrap"><table><thead><tr><th class="n">#</th><th>이슈</th><th>부서</th><th>우선</th><th>마일</th><th>상태</th></tr></thead><tbody>${list.map(issueRow).join('')}</tbody></table></div>`
    : '<p class="empty">이슈 없음</p>';
const byPrio = (a, b) => (prio(a) || 'P9').localeCompare(prio(b) || 'P9') || a.number - b.number;

export function planPage({ roadmap, snapshot, sprints = [], today }) {
  const issues = (snapshot?.issues || []).filter((i) => !i.labels.includes('ops-log'));
  const day = today || snapshot?.today || roadmap.start;
  const ms = M.milestoneProgress(issues, roadmap.milestones);
  const phase = M.currentPhase(roadmap.phases, day);
  const cur = M.isoWeek(day);

  // 스프린트: 라벨에 나온 것 + 계획 파일이 있는 것 + 이번 주
  const ids = new Set([cur.id, ...sprints.map((s) => s.id)]);
  for (const i of issues) for (const l of i.labels) if (/^sprint:\d{4}-W\d{2}$/.test(l)) ids.add(l.slice(7));
  const all = [...ids].map(sprintRange).filter(Boolean).sort((a, b) => (a.start < b.start ? -1 : 1));
  const upcoming = all.filter((s) => s.end >= day);
  const past = all.filter((s) => s.end < day).reverse();

  const sprintCard = (s) => {
    const mine = issues.filter((i) => i.labels.includes(`sprint:${s.id}`)).sort(byPrio);
    const done = mine.filter((i) => i.state === 'closed').length;
    const file = sprints.find((x) => x.id === s.id);
    const state = s.start <= day && day <= s.end ? '<span class="pill now">이번 주</span>' : s.start > day ? '<span class="pill">예정</span>' : '<span class="pill">지난 주</span>';
    const goal = file ? `<div class="goal">${markdown(file.body.replace(/^#\s+.*\n/m, '')).html}</div>` : '<p class="empty">계획 메모 없음. 회의에서 <code>ops/sprints/' + esc(s.id) + '.md</code> 를 만든다.</p>';
    return `<div class="card${s.start <= day && day <= s.end ? ' now' : ''}" id="s-${esc(s.id)}"><h3>${esc(s.id)} ${state}</h3>
<p class="sub">${wd(s.start)} ${md(s.start)} ~ ${wd(s.end)} ${md(s.end)} · 이슈 ${done}/${mine.length} 완료${file?.meta.status ? ` · 계획 ${esc(file.meta.status)}` : ''}</p>
${goal}${issueTable(mine)}</div>`;
  };

  const backlog = issues.filter((i) => i.state === 'open' && !i.labels.some((l) => l.startsWith('sprint:'))).sort(byPrio);

  const msCards = ms
    .map((m) => {
      const mine = issues.filter((i) => i.labels.includes(`ms:${m.id}`)).sort(byPrio);
      const left = Math.round((M.dayStart(m.due) - M.dayStart(day)) / DAY);
      const ph = roadmap.phases.find((p) => p.id === m.phase);
      const pill = m.total && m.closed === m.total ? '<span class="pill done">완료</span>' : left < 0 ? `<span class="pill late">${-left}일 지남</span>` : `<span class="pill">D-${left}</span>`;
      return `<div class="card" id="m-${esc(m.id)}"><h3>${esc(m.id)} ${esc(m.name)} ${pill}</h3>
<p class="sub">마감 ${esc(m.due)} · ${esc(ph ? `${ph.id} ${ph.name}` : m.phase)} · 이슈 ${m.closed}/${m.total}</p>
<div class="bar" role="img" aria-label="${Math.round(m.ratio * 100)}%"><i style="width:${(m.ratio * 100).toFixed(0)}%"></i></div>
${mine.length ? `<details><summary>이슈 ${mine.length}개</summary>${issueTable(mine)}</details>` : ''}</div>`;
    })
    .join('');

  const phaseRows = roadmap.phases
    .map((p) => `<tr${phase && p.id === phase.id ? ' style="font-weight:500"' : ''}><td>${esc(p.id)}</td><td>${esc(p.name)}${phase && p.id === phase.id ? ' <span class="pill now">지금</span>' : ''}</td><td>${esc(p.start)}</td><td>${esc(p.end)}</td><td>${esc(roadmap.milestones.filter((m) => m.phase === p.id).map((m) => m.id).join(', ') || '-')}</td></tr>`)
    .join('');

  const body = `<h1>계획</h1>
<p class="meta">기준 ${esc(day)} · 단계 ${esc(phase ? `${phase.id} ${phase.name}` : '-')} · 스프린트 ${esc(cur.id)}${snapshot ? ` · 이슈는 ${esc(snapshot.generated_at.slice(0, 16).replace('T', ' '))} 현황 보고 기준` : ''}</p>
<nav class="jump"><a href="#roadmap">로드맵</a><a href="#milestones">마일스톤</a><a href="#sprints">주간 스프린트</a><a href="#backlog">대기 이슈</a>${past.length ? '<a href="#past">지난 스프린트</a>' : ''}</nav>
<section id="roadmap"><h2>로드맵</h2><div class="chart">${ganttSvg(roadmap, ms, day)}</div>
<details><summary>표로 보기</summary><div class="table-wrap"><table><thead><tr><th>단계</th><th>이름</th><th>시작</th><th>끝</th><th>마일스톤</th></tr></thead><tbody>${phaseRows}</tbody></table></div></details></section>
<section id="milestones"><h2>마일스톤</h2>${msCards}</section>
<section id="sprints"><h2>주간 스프린트</h2>${upcoming.map(sprintCard).join('')}</section>
<section id="backlog"><h2>대기 이슈 <span class="pill">스프린트 미배정 ${backlog.length}</span></h2>${issueTable(backlog)}</section>
${past.length ? `<section id="past"><h2>지난 스프린트</h2>${past.map(sprintCard).join('')}</section>` : ''}
<footer>로드맵은 <code>ops/roadmap.yaml</code>, 스프린트 메모는 <code>ops/sprints/</code>, 이슈는 최신 현황 보고 스냅샷에서 생성된다. 손으로 고치지 않는다.</footer>`;
  return shell({ title: 'archlang 계획', here: '/plan/', body, tip: true });
}

export function meetingsIndex(meetings) {
  const infos = meetings.map(meetingInfo).sort((a, b) => (a.slug < b.slug ? 1 : -1));
  const group = (kind) => {
    const list = infos.filter((m) => m.kind === kind);
    return list.length
      ? `<ul class="plain">${list.map((m) => `<li><a href="${esc(m.href)}">${esc(m.title)}</a><small>${esc(m.date)} ${wd(m.date || '2026-01-01')}${m.sub ? ` · ${esc(m.sub)}` : ''}${m.status ? ` · ${esc(m.status)}` : ''}</small></li>`).join('')}</ul>`
      : '<p class="empty">아직 없다.</p>';
  };
  const body = `<h1>회의록</h1>
<p class="meta">일간 ${infos.filter((m) => m.kind === 'daily').length} · 주간 ${infos.filter((m) => m.kind === 'weekly').length} · 주제 ${infos.filter((m) => m.kind === 'topic').length}</p>
<section><h2>일간 회의</h2>${group('daily')}</section>
<section><h2>주간 회의 <span class="pill">토 조립 · 일 계획</span></h2>${group('weekly')}</section>
<section><h2>주제 회의</h2>${group('topic')}</section>
<footer>원본은 저장소의 <code>meetings/</code> 마크다운이다.</footer>`;
  return shell({ title: 'archlang 회의록', here: '/meetings/', body });
}

export function meetingPage(m, { statusHref = null, prev = null, next = null } = {}) {
  const info = meetingInfo(m);
  const { html } = markdown(m.body);
  const links = [
    `<span class="pill">${KIND_LABEL[info.kind]}</span>`,
    statusHref ? `<a href="${esc(statusHref)}">그날 현황 보고</a>` : '',
    `<a href="/meetings/">회의록 목록</a>`,
  ].filter(Boolean).join(' · ');
  const pager = [prev ? `<a href="${esc(prev.href)}">← ${esc(prev.title)}</a>` : '', next ? `<a href="${esc(next.href)}">${esc(next.title)} →</a>` : ''].filter(Boolean).join(' · ');
  const body = `<p class="meta">${links}${m.meta.version ? ` · v${esc(m.meta.version)}` : ''}${m.meta.updated ? ` · ${esc(m.meta.updated)}` : ''}</p>
<article class="doc">${html}</article>
${pager ? `<p class="meta" style="margin-top:var(--space-6)">${pager}</p>` : ''}`;
  return shell({ title: info.title, here: '/meetings/', body });
}

// 요소 정의서 (research/elements/*.md): 엔진의 계약. 부류별 목록과 각 정의서 페이지.
const CAT = { physical: '물리 요소', space: '공간 요소', order: '질서 요소' };
export function elementInfo({ file, meta, body }) {
  const slug = file.replace(/\.md$/, '');
  const h1 = String(body).match(/^#\s+(.+)$/m);
  const cat = String(meta.category || '').split(/\s/)[0];
  return { slug, title: h1 ? h1[1].replace(/^요소 정의:\s*/, '').trim() : slug, category: CAT[cat] ? cat : 'other', status: meta.status || '', version: meta.version || '', href: `/elements/${slug}/` };
}

export function elementsIndex(elements) {
  const infos = elements.map(elementInfo).sort((a, b) => a.title.localeCompare(b.title, 'ko'));
  const group = (c) => {
    const list = infos.filter((e) => e.category === c);
    return list.length
      ? `<ul class="plain">${list.map((e) => `<li><a href="${esc(e.href)}">${esc(e.title)}</a><small>${esc(e.slug)}${e.status ? ` · ${esc(e.status)}` : ''}${e.version ? ` · v${esc(e.version)}` : ''}</small></li>`).join('')}</ul>`
      : '<p class="empty">아직 없다.</p>';
  };
  const other = infos.some((e) => e.category === 'other') ? `<section><h2>분류 없음</h2>${group('other')}</section>` : '';
  const body = `<h1>요소</h1>
<p class="meta">정의서 ${infos.length}개 · 물리 ${infos.filter((e) => e.category === 'physical').length} · 공간 ${infos.filter((e) => e.category === 'space').length} · 질서 ${infos.filter((e) => e.category === 'order').length}</p>
<section><h2>물리 요소</h2>${group('physical')}</section>
<section><h2>공간 요소</h2>${group('space')}</section>
<section><h2>질서 요소</h2>${group('order')}</section>
${other}
<footer>원본은 저장소의 <code>research/elements/</code> 마크다운이다. 요소 정의서는 엔진의 계약이다.</footer>`;
  return shell({ title: 'archlang 요소', here: '/elements/', body });
}

export function elementPage(e) {
  const info = elementInfo(e);
  const body = `<p class="meta"><span class="pill">${esc(CAT[info.category] || '분류 없음')}</span> · <a href="/elements/">요소 목록</a>${info.status ? ` · ${esc(info.status)}` : ''}${info.version ? ` · v${esc(info.version)}` : ''}</p>
<article class="doc">${markdown(e.body).html}</article>`;
  return shell({ title: info.title, here: '/elements/', body });
}

export { shell };
