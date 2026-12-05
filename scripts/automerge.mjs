#!/usr/bin/env node
// C등급 PR을 자동 머지해도 되는지 판단한다. GitHub Actions(auto-merge)가 기준 브랜치의 이 파일로 돈다.
// 조건: grade:C + auto-merge-ok 라벨, 초안 아님, 마지막 커밋 이후의 마지막 리뷰 코멘트가 "REVIEW: PASS",
//       grade 검사 통과. 필수 상태 검사(ci, grade-guard)는 GitHub 자동 머지가 다시 기다린다.
import { check } from './grade.mjs';

export function decide({ pr, files, comments, commits }) {
  const reasons = [];
  const labels = pr.labels.map((l) => l.name);
  if (pr.draft) reasons.push('초안 PR');
  if (pr.state !== 'open') reasons.push('열린 PR이 아님');
  if (!labels.includes('grade:C')) reasons.push('grade:C 아님');
  if (!labels.includes('auto-merge-ok')) reasons.push('auto-merge-ok 라벨 없음');
  const g = check(files, labels);
  reasons.push(...g.problems);
  const lastCommitAt = Math.max(...commits.map((c) => Date.parse(c.commit?.committer?.date || c.commit?.author?.date || 0)));
  // 공개 저장소에서는 누구나 코멘트를 달 수 있으므로, 쓰기 권한이 있는 사람의 코멘트만 리뷰로 인정한다.
  const TRUSTED = ['OWNER', 'MEMBER', 'COLLABORATOR'];
  const reviews = comments
    .filter((c) => TRUSTED.includes(c.author_association))
    .filter((c) => /^REVIEW:\s*(PASS|CHANGES)\b/.test((c.body || '').trim()))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const last = reviews.at(-1);
  if (!last) reasons.push('리뷰 코멘트 없음');
  else {
    if (!/^REVIEW:\s*PASS\b/.test(last.body.trim())) reasons.push('마지막 리뷰가 PASS가 아님');
    if (Date.parse(last.created_at) < lastCommitAt) reasons.push('마지막 커밋 이후의 리뷰가 없음');
  }
  return { merge: reasons.length === 0, reasons };
}

async function gh(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`https://api.github.com${path}${sep}per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
    const data = await res.json();
    if (!Array.isArray(data)) return data;
    out.push(...data);
    if (data.length < 100) return out;
  }
}

async function main(n) {
  const repo = process.env.GITHUB_REPOSITORY;
  const [pr, files, comments, commits] = await Promise.all([
    gh(`/repos/${repo}/pulls/${n}`),
    gh(`/repos/${repo}/pulls/${n}/files`).then((x) => x.map((f) => f.filename)),
    gh(`/repos/${repo}/issues/${n}/comments`),
    gh(`/repos/${repo}/pulls/${n}/commits`),
  ]);
  const r = decide({ pr, files, comments, commits });
  console.log(JSON.stringify(r));
  if (process.env.GITHUB_OUTPUT) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_OUTPUT, `merge=${r.merge}\n`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv[2]).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
