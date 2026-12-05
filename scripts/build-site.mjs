#!/usr/bin/env node
// Vercel에 올라갈 정적 사이트를 dist/ 에 만든다.
//   /                       보고서 목록
//   /reports/<폴더>/        각 보고서
// 나중에 three.js 뷰어가 생기면 이 스크립트에 단계를 추가한다(B등급).
import { mkdirSync, rmSync, writeFileSync, readFileSync, cpSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { reportDirs, REPO_ROOT } from './report/reports.mjs';
import { esc, TOKENS as tokens } from './report/lib.mjs';

const DIST = join(REPO_ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'reports'), { recursive: true });

const items = [];
for (const dir of reportDirs()) {
  const name = basename(dir);
  const html = join(dir, 'index.html');
  if (!existsSync(html)) throw new Error(`${dir}: index.html 이 없다`);
  cpSync(html, join(DIST, 'reports', name, 'index.html'), { recursive: true });
  const d = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'));
  items.push({ name, title: d.title, date: d.date, dept: d.dept, claims: d.claims.length });
}
items.sort((a, b) => (a.date < b.date ? 1 : -1));

const rows = items
  .map((r) => `<li><a href="/reports/${esc(r.name)}/">${esc(r.title)}</a><span>${esc(r.date)} · ${esc(r.dept)} · 주장 ${r.claims}개</span></li>`)
  .join('\n');
writeFileSync(
  join(DIST, 'index.html'),
  `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>arch-lang 보고서</title>
${tokens}
<style>
  main { max-width: 760px; margin: 0 auto; padding: var(--space-8) var(--space-4); }
  ul { list-style: none; padding: 0; margin: 0; }
  li { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--space-4); margin-bottom: var(--space-3); }
  li a { color: var(--text); text-decoration: none; font-weight: 500; display: block; }
  li span { color: var(--text-muted); font-size: var(--fs-small); }
  .empty { color: var(--text-secondary); }
</style></head>
<body><main>
<h1>리서치 보고서</h1>
${items.length ? `<ul>\n${rows}\n</ul>` : '<p class="empty">아직 보고서가 없다.</p>'}
</main></body></html>
`,
);
console.log(`dist/ 생성: 보고서 ${items.length}개`);
