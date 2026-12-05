#!/usr/bin/env node
// ops/seed-issues.json 의 첫 이슈들을 만든다. 같은 제목의 이슈가 있으면 건너뛴다.
// 클라우드 세션에서: node scripts/seed-issues.mjs
import { readFileSync } from 'node:fs';
import { ghApi, ghList } from './gh.mjs';

const seeds = JSON.parse(readFileSync(new URL('../ops/seed-issues.json', import.meta.url), 'utf8'));
const existing = new Set(ghList('repos/{owner}/{repo}/issues?state=all').map((i) => i.title));
for (const s of seeds) {
  if (existing.has(s.title)) {
    console.log(`있음: ${s.title}`);
    continue;
  }
  const issue = ghApi('POST', 'repos/{owner}/{repo}/issues', { title: s.title, body: s.body, labels: s.labels });
  console.log(`생성: #${issue.number} ${s.title}`);
}
