#!/usr/bin/env node
// 바뀐 파일 경로로 PR의 최소 등급을 계산하고, PR 라벨과 대조한다.
// GitHub Actions(grade-guard, auto-merge)에서는 기준 커밋의 이 파일로 돌기 때문에, PR이 이 파일을 고쳐도 검사는 바뀌지 않는다.
//
// 사용법
//   node scripts/grade.mjs --files a b c            # 등급만 출력
//   node scripts/grade.mjs --pr 12                  # Actions: GITHUB_TOKEN, GITHUB_REPOSITORY 필요
//   node scripts/grade.mjs                          # 로컬: git diff origin/main...HEAD 의 파일로 계산

const RANK = { C: 0, B: 1, A: 2 };

// 위에서부터 처음 맞는 규칙을 쓴다.
export const RULES = [
  { grade: 'A', re: /^schema\// },
  { grade: 'A', re: /^spec\/golden\// },
  { grade: 'A', re: /^\.claude\// },
  { grade: 'A', re: /^\.github\// },
  { grade: 'A', re: /^CLAUDE\.md$/ },
  { grade: 'A', re: /^ops\/prompts\// },
  { grade: 'A', re: /^ops\/handbook\.md$/ },
  { grade: 'A', re: /^ops\/schedule\.yaml$/ },
  { grade: 'A', re: /^ops\/roadmap\.yaml$/ },
  { grade: 'A', re: /^ops\/notion\/schema\.mjs$/ },
  { grade: 'A', re: /^scripts\/grade\.mjs$/ },
  { grade: 'A', re: /^scripts\/automerge\.mjs$/ },
  { grade: 'A', re: /^docs\/adr\// },
  { grade: 'A', re: /^package\.json$/ },
  { grade: 'A', re: /^vercel\.json$/ },
  { grade: 'B', re: /^(src|app|web|site)\// },
  { grade: 'B', re: /^scripts\/build-site\.mjs$/ },
  { grade: 'C', re: /./ },
];

export function gradeOf(path) {
  return RULES.find((r) => r.re.test(path)).grade;
}

export function requiredGrade(files) {
  return files.reduce((g, f) => (RANK[gradeOf(f)] > RANK[g] ? gradeOf(f) : g), 'C');
}

// labels: PR의 라벨 이름 배열. 문제 목록을 돌려준다(비면 통과).
export function check(files, labels) {
  const problems = [];
  const need = requiredGrade(files);
  const gradeLabels = labels.filter((l) => /^grade:[ABC]$/.test(l));
  if (gradeLabels.length !== 1) {
    problems.push(`grade 라벨이 정확히 하나여야 한다 (지금: ${gradeLabels.join(', ') || '없음'}). 필요한 최소 등급: ${need}`);
  } else {
    const has = gradeLabels[0].slice(-1);
    if (RANK[has] < RANK[need]) {
      const culprits = files.filter((f) => RANK[gradeOf(f)] > RANK[has]);
      problems.push(`라벨은 grade:${has} 인데 바뀐 파일이 grade:${need} 를 요구한다: ${culprits.join(', ')}`);
    }
  }
  if (labels.includes('auto-merge-ok') && need !== 'C') {
    problems.push(`auto-merge-ok 는 C등급에만 붙일 수 있다 (필요 등급 ${need})`);
  }
  if (labels.includes('auto-merge-ok') && !labels.includes('grade:C')) {
    problems.push('auto-merge-ok 는 grade:C 라벨과 함께만 쓸 수 있다');
  }
  return { need, problems };
}

async function gh(path) {
  const token = process.env.GITHUB_TOKEN;
  const out = [];
  for (let page = 1; ; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`https://api.github.com${path}${sep}per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
    const data = await res.json();
    if (!Array.isArray(data)) return data;
    out.push(...data);
    if (data.length < 100) return out;
  }
}

async function main(argv) {
  const i = argv.indexOf('--files');
  if (i >= 0) {
    console.log(requiredGrade(argv.slice(i + 1)));
    return;
  }
  const p = argv.indexOf('--pr');
  if (p >= 0) {
    const n = argv[p + 1];
    const repo = process.env.GITHUB_REPOSITORY;
    const files = (await gh(`/repos/${repo}/pulls/${n}/files`)).map((f) => f.filename);
    const pr = await gh(`/repos/${repo}/pulls/${n}`);
    const labels = pr.labels.map((l) => l.name);
    const r = check(files, labels);
    console.log(`필요한 최소 등급: ${r.need}`);
    console.log(`라벨: ${labels.join(', ')}`);
    if (r.problems.length) {
      for (const x of r.problems) console.error(`::error::${x}`);
      process.exitCode = 1;
    } else console.log('통과');
    return;
  }
  const { execFileSync } = await import('node:child_process');
  const files = execFileSync('git', ['diff', '--name-only', 'origin/main...HEAD'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  console.log(requiredGrade(files));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
