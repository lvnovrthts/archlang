#!/usr/bin/env node
// Vercel에 올라갈 정적 사이트를 dist/ 에 만든다.
//   /                         대시보드 첫 화면: 최신 현황, 주간 보고, 리서치 보고서 목록
//   /status/daily/<날짜>/      일일 현황 보고
//   /status/weekly/<주차>/     주간 보고
//   /reports/<폴더>/           리서치 보고서
//   /app/                      (나중) three.js 프로덕트
import { mkdirSync, rmSync, writeFileSync, readFileSync, cpSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { reportDirs, REPO_ROOT } from './report/reports.mjs';
import { esc, TOKENS as tokens } from './report/lib.mjs';
import { statusDirs } from './status/build.mjs';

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

const list = (items, empty, limit = 10) =>
  items.length
    ? `<ul>${items
        .slice(0, limit)
        .map((r) => `<li><a href="${esc(r.href)}">${esc(r.title)}</a><span>${esc(r.meta)}</span></li>`)
        .join('\n')}</ul>`
    : `<p class="empty">${esc(empty)}</p>`;

writeFileSync(
  join(DIST, 'index.html'),
  `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>archlang</title>
${tokens}
<style>
  main { max-width: 760px; margin: 0 auto; padding: var(--space-8) var(--space-4) var(--space-12); }
  section { margin: 0 0 var(--space-12); }
  h2 { font-size: var(--fs-h3); }
  ul { list-style: none; padding: 0; margin: 0; }
  li { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-4); margin-bottom: var(--space-3); }
  li a { color: var(--text); text-decoration: none; font-weight: 500; display: block; }
  li span { color: var(--text-muted); font-size: var(--fs-small); }
  .empty { color: var(--text-secondary); }
</style></head>
<body><main>
<h1>archlang</h1>
<section><h2>현황</h2>${list(statuses.daily, '아직 현황 보고가 없다.', 7)}</section>
<section><h2>주간 보고</h2>${list(statuses.weekly, '아직 주간 보고가 없다.', 5)}</section>
<section><h2>리서치 보고서</h2>${list(reports, '아직 보고서가 없다.', 50)}</section>
</main></body></html>
`,
);
console.log(`dist/ 생성: 현황 ${statuses.daily.length}, 주간 ${statuses.weekly.length}, 보고서 ${reports.length}`);
