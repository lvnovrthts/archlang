#!/usr/bin/env node
// 실행 기록을 GitHub "운영 로그" 이슈에 코멘트 한 줄로 남긴다. PR이 생기지 않은 실패도 기록이 남게 하려는 것이다.
// 사용법:
//   node scripts/runlog.mjs <작업명> 시작
//   node scripts/runlog.mjs <작업명> <성공|부분|실패> "<요약 한 줄>" [--issue 12] [--pr 15] [--session URL]
// 세션 링크는 환경변수에서 자동으로 만든다. 대화 세션처럼 환경변수가 없으면 --session 으로 준다.
// 형식: RUN | 2026-12-07T02:07+09:00 | research | #12 | PR #15 | 성공 | 요약 | 세션 URL
import { ghApi, ghList } from './gh.mjs';

export const LOG_LABEL = 'ops-log';
const RESULTS = ['시작', '성공', '부분', '실패'];

export function sessionUrl(env = process.env) {
  const id = env.CLAUDE_CODE_REMOTE_SESSION_ID;
  return id ? `https://claude.ai/code/${id.replace(/^cse_/, 'session_')}` : '';
}

export function kstNow(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 16) + '+09:00';
}

export function formatRun({ time, task, issue, pr, result, summary, session }) {
  const clean = (s) => String(s ?? '').replace(/\s*\|\s*/g, ' / ').replace(/\n/g, ' ').trim();
  return ['RUN', time, task, issue ? `#${issue}` : '', pr ? `PR #${pr}` : '', result, clean(summary), session].join(' | ');
}

export function ensureLogIssue() {
  const found = ghList(`repos/{owner}/{repo}/issues?labels=${LOG_LABEL}&state=all`)[0];
  if (found) return found.number;
  const created = ghApi('POST', 'repos/{owner}/{repo}/issues', {
    title: '운영 로그',
    labels: [LOG_LABEL],
    body: '예약 작업과 대화 세션의 실행 기록. 각 코멘트가 한 줄의 기록이다. 손으로 쓰지 않는다(`node scripts/runlog.mjs`).\n\n형식: `RUN | 시각 | 작업 | 이슈 | PR | 결과 | 요약 | 세션`',
  });
  return created.number;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = (k) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const issue = flag('issue');
  const pr = flag('pr');
  const session = flag('session') || sessionUrl();
  const [task, result, summary = ''] = args;
  if (!task || !RESULTS.includes(result)) {
    console.error(`사용법: node scripts/runlog.mjs <작업명> <${RESULTS.join('|')}> "<요약>" [--issue N] [--pr N] [--session URL]`);
    process.exit(1);
  }
  const line = formatRun({ time: kstNow(), task, issue, pr, result, summary, session });
  try {
    const n = ensureLogIssue();
    ghApi('POST', `repos/{owner}/{repo}/issues/${n}/comments`, { body: line });
    console.log(line);
  } catch (e) {
    // 기록 실패가 작업을 멈추게 하지 않는다. 화면에 남기고 끝낸다.
    console.error(`운영 로그 기록 실패: ${e.message}\n${line}`);
  }
}
