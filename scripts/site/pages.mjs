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
  .board { display: grid; gap: var(--space-4); }
  .bday { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-3) var(--space-4); }
  .bday.is-today { border-color: var(--text); }
  .bday h3 { font-size: var(--fs-body); font-weight: 500; margin: 0 0 var(--space-2); }
  .bslot { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: var(--space-3); padding: var(--space-2) 0; border-top: 1px solid var(--border); }
  .bslot:first-of-type { border-top: none; }
  .btime { font-size: var(--fs-small); color: var(--text-secondary); font-variant-numeric: tabular-nums; padding-top: var(--space-2); }
  .bcards { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--space-2); }
  .bcard { display: flex; flex-direction: column; gap: var(--space-1); text-decoration: none; color: var(--text); border: 1px solid var(--border); border-left: 4px solid var(--border-strong); border-radius: var(--radius); padding: var(--space-2) var(--space-3); background: var(--bg); min-height: 44px; }
  .bhead { display: flex; justify-content: space-between; gap: var(--space-2); font-size: var(--fs-small); }
  .bhead b { font-weight: 500; }
  .bst { font-size: var(--fs-caption); color: var(--text-secondary); white-space: nowrap; }
  .btitle { font-size: var(--fs-small); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .bdeps { font-size: var(--fs-caption); color: var(--text-muted); display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
  .dep { border: 1px solid var(--border-strong); border-radius: 999px; padding: 0 6px; }
  .dep.ok { color: var(--success); border-color: var(--success-border); background: var(--success-bg); }
  .s-ready { border-left-color: var(--border-strong); }
  .s-doing { border-left-color: var(--series-1); }
  .s-review { border-left-color: var(--warning); }
  .s-decision, .s-blocked { border-left-color: var(--danger); }
  .s-done { border-left-color: var(--success); }
  .s-done .btitle { color: var(--text-muted); }
  .s-redo { border-left-color: var(--danger); }
  .bcard.s-review .bst { color: var(--warning); } .bcard.s-redo .bst, .bcard.s-blocked .bst { color: var(--danger); } .bcard.s-done .bst { color: var(--success); } .bcard.s-doing .bst { color: var(--series-1); }
  .blegend { display: flex; flex-wrap: wrap; gap: var(--space-3); font-size: var(--fs-caption); color: var(--text-secondary); margin: var(--space-2) 0 0; }
  .blegend span { border-left-width: 4px; border-left-style: solid; padding-left: 6px; }
  .next { margin: 0 0 var(--space-8); }
  .dgoal { margin: 0 0 var(--space-3); font-size: var(--fs-body); }
  #daily .board .bday { border: none; padding: 0; background: none; }
  #daily .board .bday h3 { display: none; }
  .next h2 { margin-bottom: var(--space-2); }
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


// ---- 스케줄 보드: 스프린트 파일의 스케줄표를 날 × 실행 칸 × 카드로 그린다 ----
// 스케줄표(ops/sprints/<주차>.md 의 <!-- schedule:start --> 구역) 한 줄: | 월 12/7 | 02:07 | 리서치 | #4 제목 | #1, #2 |
export function parseSchedule(text, sprintId) {
  const range = sprintRange(sprintId);
  const src = String(text || '');
  const a = src.indexOf('<!-- schedule:start -->');
  const b = src.indexOf('<!-- schedule:end -->');
  if (!range || a < 0 || b < a) return [];
  const rows = [];
  for (const line of src.slice(a, b).split('\n')) {
    const m = line.match(/^\|\s*\S+\s+(\d{1,2})\/(\d{1,2})\s*\|\s*(\d{2}:\d{2})\s*\|\s*([^|]+?)\s*\|\s*#(\d+)\s+([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*$/);
    if (!m) continue;
    const mm = String(m[1]).padStart(2, '0');
    const dd = String(m[2]).padStart(2, '0');
    // 주가 해를 넘을 수 있으므로 스프린트 범위 안의 날짜를 고른다
    const day = [range.start.slice(0, 4), range.end.slice(0, 4)].map((y) => `${y}-${mm}-${dd}`).find((d) => d >= range.start && d <= range.end);
    if (!day) continue;
    rows.push({ day, time: m[3], dept: m[4], number: Number(m[5]), title: m[6], deps: [...m[7].matchAll(/#(\d+)/g)].map((x) => Number(x[1])) });
  }
  return rows;
}

// 일간 목표: 스프린트 파일의 "## 일간 목표" 절. 한 줄 = "- 월 12/7: 목표". 저녁 회의가 다음 날 것을 쓴다.
export function parseDailyGoals(text, sprintId) {
  const range = sprintRange(sprintId);
  const m = String(text || '').match(/^##\s*일간 목표\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  if (!range || !m) return {};
  const out = {};
  for (const line of m[1].split('\n')) {
    const g = line.match(/^\s*[-*]\s*(?:\S+\s+)?(\d{1,2})\/(\d{1,2})\s*[:：]\s*(.+)$/);
    if (!g) continue;
    const mm = g[1].padStart(2, '0');
    const dd = g[2].padStart(2, '0');
    const day = [range.start.slice(0, 4), range.end.slice(0, 4)].map((y) => `${y}-${mm}-${dd}`).find((d) => d >= range.start && d <= range.end);
    if (day) out[day] = g[3].trim();
  }
  return out;
}

// 카드 상태: 이슈 라벨과 상태에서. eval:redo 라벨은 저녁 회의의 "다시" 평가.
export function cardState(issue) {
  if (!issue) return { key: 'unknown', label: '알 수 없음' };
  const has = (l) => issue.labels.includes(l);
  if (issue.state === 'closed') return { key: 'done', label: '완료' };
  if (has('eval:redo')) return { key: 'redo', label: '다시' };
  if (has('st:review')) return { key: 'review', label: '평가 대기' };
  if (has('st:doing')) return { key: 'doing', label: '진행 중' };
  if (has('st:decision')) return { key: 'decision', label: '결정 대기' };
  if (has('st:blocked')) return { key: 'blocked', label: '막힘' };
  return { key: 'ready', label: '대기' };
}

export function scheduleBoard(rows, issues = [], { days = null, today = null } = {}) {
  const byNum = new Map(issues.map((i) => [i.number, i]));
  const list = days ? rows.filter((r) => days.includes(r.day)) : rows;
  if (!list.length) return '<p class="empty">배정된 카드가 없다.</p>';
  const dayKeys = [...new Set(list.map((r) => r.day))].sort();
  const card = (r) => {
    const i = byNum.get(r.number);
    const st = cardState(i);
    const title = (i ? i.title : r.title).replace(/^\[[\w-]+\]\s*/, '');
    const deps = r.deps
      .map((d) => {
        const done = byNum.get(d)?.state === 'closed';
        return `<span class="dep${done ? ' ok' : ''}">${done ? '✓ ' : ''}#${d}</span>`;
      })
      .join('');
    const href = i?.url || '';
    return `<a class="bcard s-${st.key}"${href ? ` href="${esc(href)}"` : ''}>
<span class="bhead"><b>#${r.number}</b><span class="bst">${esc(st.label)}</span></span>
<span class="btitle">${esc(title)}</span>
${deps ? `<span class="bdeps">선행 ${deps}</span>` : ''}</a>`;
  };
  return `<div class="board">${dayKeys
    .map((d) => {
      const times = [...new Set(list.filter((r) => r.day === d).map((r) => r.time))].sort();
      return `<div class="bday${today && d === today ? ' is-today' : ''}"><h3>${wd(d)} ${md(d)}${today && d === today ? ' <span class="pill now">오늘</span>' : ''}</h3>
${times.map((t) => `<div class="bslot"><span class="btime">${esc(t)}</span><div class="bcards">${list.filter((r) => r.day === d && r.time === t).map(card).join('')}</div></div>`).join('')}</div>`;
    })
    .join('')}</div>
<p class="blegend"><span class="s-ready">대기</span><span class="s-doing">진행 중</span><span class="s-review">평가 대기</span><span class="s-done">완료</span><span class="s-redo">다시</span></p>`;
}

export function planPage({ roadmap, snapshot, sprints = [], today, now = null }) {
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
    const rows = file ? parseSchedule(file.body, s.id) : [];
    const goalMd = file
      ? file.body
          .replace(/^#\s+.*\n/m, '')
          .replace(/##\s*스케줄표\s*\n<!-- schedule:start -->[\s\S]*?<!-- schedule:end -->\n?/, '')
          .replace(/^##\s*일간 목표\s*\n[\s\S]*?(?=^##\s|(?![\s\S]))/m, '')
      : '';
    const board = rows.length ? `<h4 style="margin:var(--space-4) 0 var(--space-2);font-weight:500">스케줄</h4>${scheduleBoard(rows, issues, { today: day })}` : '';
    const goal = file ? `<div class="goal">${markdown(goalMd).html}</div>${board}` : '<p class="empty">계획 메모 없음. 회의에서 <code>ops/sprints/' + esc(s.id) + '.md</code> 를 만든다.</p>';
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

  // ---- 일간 목표: 오늘과 다음 실행 날 ----
  const base = now || day;
  const dayInfo = (d) => {
    const sid = M.isoWeek(d).id;
    const f = sprints.find((x) => x.id === sid);
    return { day: d, rows: f ? parseSchedule(f.body, sid).filter((r) => r.day === d) : [], goal: f ? parseDailyGoals(f.body, sid)[d] || '' : '' };
  };
  const todayInfo = dayInfo(base);
  let nextInfo = null;
  for (let k = 1; k <= 7 && !nextInfo; k++) {
    const x = dayInfo(M.addDays(base, k));
    if (x.rows.length || x.goal) nextInfo = x;
  }
  const dailyCard = (x, tag) =>
    `<div class="card${tag === '오늘' ? ' now' : ''}"><h3>${tag} <span class="pill${tag === '오늘' ? ' now' : ''}">${wd(x.day)} ${md(x.day)}</span></h3>
<p class="dgoal">${x.goal ? esc(x.goal) : '<span class="empty">목표 없음. 저녁 회의에서 정한다.</span>'}</p>
${x.rows.length ? scheduleBoard(x.rows, issues) : '<p class="empty">배정된 카드가 없다.</p>'}</div>`;
  // 오늘 카드도 목표도 없으면(주말 등) 오늘 칸은 숨긴다
  const showToday = todayInfo.rows.length || todayInfo.goal || !nextInfo;
  const daily = `<section id="daily"><h2>일간 목표</h2>${showToday ? dailyCard(todayInfo, '오늘') : ''}${nextInfo ? dailyCard(nextInfo, nextInfo.day === M.addDays(base, 1) ? '내일' : '다음') : ''}</section>`;

  const body = `<h1>계획</h1>
<p class="meta">기준 ${esc(day)} · 단계 ${esc(phase ? `${phase.id} ${phase.name}` : '-')} · 스프린트 ${esc(cur.id)}${snapshot ? ` · 이슈는 ${esc(snapshot.generated_at.slice(0, 16).replace('T', ' '))} 현황 보고 기준` : ''}</p>
<nav class="jump"><a href="#daily">일간 목표</a><a href="#roadmap">로드맵</a><a href="#milestones">마일스톤</a><a href="#sprints">주간 스프린트</a><a href="#backlog">대기 이슈</a>${past.length ? '<a href="#past">지난 스프린트</a>' : ''}</nav>
${daily}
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
