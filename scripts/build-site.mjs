#!/usr/bin/env node
// Vercel에 올라갈 정적 사이트를 dist/ 에 만든다.
//   /                         대시보드 첫 화면: 최신 현황, 계획 요약, 회의록, 주간 보고, 리서치 보고서 목록
//   /plan/                    로드맵, 마일스톤, 주간 스프린트 계획, 대기 이슈
//   /meetings/                회의록 목록(일간·주간·주제)과 /meetings/<파일 이름>/ 각 회의록
//   /elements/                요소 정의서 목록(물리·공간·질서)과 /elements/<파일 이름>/ 각 정의서
//   /status/daily/<날짜>/      일일 현황 보고
//   /status/weekly/<주차>/     주간 보고
//   /reports/<폴더>/           리서치 보고서
//   /app/                      (나중) three.js 프로덕트
import { mkdirSync, rmSync, writeFileSync, readFileSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { reportDirs, REPO_ROOT } from './report/reports.mjs';
import { esc, TOKENS as tokens } from './report/lib.mjs';
import { statusDirs } from './status/build.mjs';
import { parseYaml } from './status/yaml.mjs';
import { isoWeek, addDays } from './status/metrics.mjs';
import { frontMatter } from './site/markdown.mjs';
import { planPage, meetingsIndex, meetingPage, meetingInfo, elementsIndex, elementPage, shell, parseSchedule } from './site/pages.mjs';

const DIST = join(REPO_ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const reports = [];
for (const dir of reportDirs()) {
  const name = basename(dir);
  const html = join(dir, 'index.html');
  if (!existsSync(html)) throw new Error(`${dir}: index.html 이 없다`);
  mkdirSync(join(DIST, 'reports', name), { recursive: true });
  cpSync(html, join(DIST, 'reports', name, 'index.html'));
  const d = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'));
  reports.push({ href: `/reports/${name}/`, title: d.title, meta: `${d.date} · ${d.dept} · 주장 ${d.claims.length}개`, date: d.date });
}
reports.sort((a, b) => (a.date < b.date ? 1 : -1));

const statuses = { daily: [], weekly: [] };
for (const s of statusDirs()) {
  const html = join(s.dir, 'index.html');
  if (!existsSync(html)) throw new Error(`${s.dir}: index.html 이 없다`);
  mkdirSync(join(DIST, 'status', s.kind, s.id), { recursive: true });
  cpSync(html, join(DIST, 'status', s.kind, s.id, 'index.html'));
  statuses[s.kind].push({ href: `/status/${s.kind}/${s.id}/`, title: s.kind === 'daily' ? `현황 보고 ${s.id}` : `주간 보고 ${s.id}`, meta: s.kind === 'daily' ? '일일' : '주간', date: s.id });
}
for (const k of ['daily', 'weekly']) statuses[k].sort((a, b) => (a.date < b.date ? 1 : -1));

// ---- 계획 ----
const roadmap = parseYaml(readFileSync(join(REPO_ROOT, 'ops', 'roadmap.yaml'), 'utf8'));
let snapshot = null;
const snapshots = [];
for (const s of statusDirs()) {
  const d = JSON.parse(readFileSync(join(s.dir, 'data.json'), 'utf8'));
  snapshots.push(d);
  if (!snapshot || d.generated_at > snapshot.generated_at) snapshot = d;
}
const readMd = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((n) => n.endsWith('.md') && n !== 'README.md')
        .sort()
        .map((file) => ({ file, ...frontMatter(readFileSync(join(dir, file), 'utf8')) }))
    : [];
const sprints = readMd(join(REPO_ROOT, 'ops', 'sprints'))
  .filter((x) => /^\d{4}-W\d{2}\.md$/.test(x.file))
  .map((x) => ({ id: x.file.replace(/\.md$/, ''), meta: x.meta, body: x.body }));
const today = snapshot?.today || roadmap.start;
mkdirSync(join(DIST, 'plan'), { recursive: true });
writeFileSync(join(DIST, 'plan', 'index.html'), planPage({ roadmap, snapshot, sprints, today }));

// ---- 회의록 ----
const meetings = readMd(join(REPO_ROOT, 'meetings'));
const infos = meetings.map(meetingInfo);
const order = [...infos].sort((a, b) => (a.slug < b.slug ? -1 : 1));
mkdirSync(join(DIST, 'meetings'), { recursive: true });
writeFileSync(join(DIST, 'meetings', 'index.html'), meetingsIndex(meetings));
for (const [k, m] of meetings.entries()) {
  const info = infos[k];
  const pos = order.findIndex((x) => x.slug === info.slug);
  const statusHref =
    (info.kind === 'weekly' && statuses.weekly.find((x) => x.date === isoWeek(info.date).id)?.href) ||
    statuses.daily.find((x) => x.date === info.date)?.href;
  // 다음 실행: 회의 다음 날부터 처음으로 카드가 있는 날 (같은 주 또는 다음 주 스프린트)
  let upcoming = null;
  if (info.date) {
    const snap = snapshots.find((x) => x.today === info.date) || snapshot;
    for (let k = 1; k <= 7 && !upcoming; k++) {
      const d = addDays(info.date, k);
      const sid = isoWeek(d).id;
      const sp = sprints.find((x) => x.id === sid);
      const rows = sp ? parseSchedule(sp.body, sid) : [];
      const dayRows = rows.filter((r) => r.day === d);
      if (dayRows.length) upcoming = { day: d, rows: dayRows, weekRows: rows.filter((r) => r.day >= d), issues: snap?.issues || [], sprintId: sid, asOf: snap ? `${snap.generated_at.slice(0, 16).replace('T', ' ')} 현황 보고` : '' };
    }
  }
  mkdirSync(join(DIST, 'meetings', info.slug), { recursive: true });
  writeFileSync(join(DIST, 'meetings', info.slug, 'index.html'), meetingPage(m, { statusHref, prev: order[pos - 1], next: order[pos + 1], upcoming }));
}
// ---- 요소 정의서 ----
const elements = readMd(join(REPO_ROOT, 'research', 'elements'));
mkdirSync(join(DIST, 'elements'), { recursive: true });
writeFileSync(join(DIST, 'elements', 'index.html'), elementsIndex(elements));
for (const e of elements) {
  const slug = e.file.replace(/\.md$/, '');
  mkdirSync(join(DIST, 'elements', slug), { recursive: true });
  writeFileSync(join(DIST, 'elements', slug, 'index.html'), elementPage(e));
}

const meetingList = [...infos]
  .sort((a, b) => (a.slug < b.slug ? 1 : -1))
  .map((m) => ({ href: m.href, title: m.title, meta: `${m.date} · ${{ daily: '일간', weekly: '주간', topic: '주제' }[m.kind]}` }));
const sprintNow = isoWeek(today).id;
const planItems = [
  { href: '/plan/#roadmap', title: '로드맵과 마일스톤', meta: `${roadmap.phases.length}단계 · 마일스톤 ${roadmap.milestones.length}개` },
  { href: `/plan/#s-${sprintNow}`, title: `이번 주 스프린트 ${sprintNow}`, meta: `이슈 ${(snapshot?.issues || []).filter((i) => i.labels.includes(`sprint:${sprintNow}`)).length}개` },
  { href: '/plan/#sprints', title: '주간 스프린트 계획 전체', meta: `계획 메모 ${sprints.length}개` },
];

const list = (items, empty, limit = 10) =>
  items.length
    ? `<ul class="plain">${items
        .slice(0, limit)
        .map((r) => `<li><a href="${esc(r.href)}">${esc(r.title)}</a><small>${esc(r.meta)}</small></li>`)
        .join('\n')}</ul>`
    : `<p class="empty">${esc(empty)}</p>`;

writeFileSync(
  join(DIST, 'index.html'),
  shell({
    title: 'archlang',
    here: '/',
    body: `<h1>archlang</h1>
<section><h2>현황</h2>${list(statuses.daily, '아직 현황 보고가 없다.', 7)}</section>
<section><h2>계획</h2>${list(planItems, '', 3)}</section>
<section><h2>회의록</h2>${list(meetingList, '아직 회의록이 없다.', 5)}${meetingList.length > 5 ? '<p><a href="/meetings/">전체 보기</a></p>' : ''}</section>
<section><h2>요소</h2>${list([{ href: '/elements/', title: '요소 정의서', meta: `${elements.length}개 · 엔진의 계약` }], '', 1)}</section>
<section><h2>주간 보고</h2>${list(statuses.weekly, '아직 주간 보고가 없다.', 5)}</section>
<section><h2>리서치 보고서</h2>${list(reports, '아직 보고서가 없다.', 50)}</section>`,
  }),
);
console.log(`dist/ 생성: 현황 ${statuses.daily.length}, 주간 ${statuses.weekly.length}, 보고서 ${reports.length}, 회의록 ${meetings.length}, 스프린트 메모 ${sprints.length}, 요소 ${elements.length}`);
