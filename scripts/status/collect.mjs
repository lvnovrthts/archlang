// GitHub와 저장소 파일에서 현황 보고의 스냅샷을 모은다. 네트워크는 `gh api`(REST)만 쓴다.
import { perSlot } from '../sprint/schedule.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ghApi, ghList } from '../gh.mjs';
import { REPO_ROOT } from '../report/reports.mjs';
import { parseYaml } from './yaml.mjs';
import { parseRunLine, kstDay } from './metrics.mjs';

export const LOG_LABEL = 'ops-log';

export function readRoadmap() {
  return parseYaml(readFileSync(join(REPO_ROOT, 'ops', 'roadmap.yaml'), 'utf8'));
}

export function readSchedule() {
  return parseYaml(readFileSync(join(REPO_ROOT, 'ops', 'schedule.yaml'), 'utf8'));
}

// 예약 작업의 부서별 하루 처리 카드 수 (크론의 시·요일 칸 × parallel)
export function runsPerDay(schedule) {
  const out = {};
  for (const t of schedule.tasks || []) {
    if (t.enabled !== true || t.trigger !== 'schedule' || !t.cron) continue;
    const [, hour = '0', , , dow = '*'] = String(t.cron).trim().split(/\s+/);
    const perWeek = dow === '*' ? 7 : dow.split(',').length;
    const perDay = perSlot(t.parallel, hour.split(',').length).reduce((a, b) => a + b, 0);
    out[t.dept] = +((out[t.dept] || 0) + (perWeek / 7) * perDay).toFixed(2);
  }
  return out;
}

// PR 설명의 "확인 방법" 절 첫 3줄
export function checkSteps(body) {
  const lines = String(body || '').split('\n');
  const i = lines.findIndex((l) => /^#+\s*확인 방법/.test(l));
  if (i < 0) return '';
  const out = [];
  for (const l of lines.slice(i + 1)) {
    if (/^#+\s/.test(l)) break;
    if (l.trim()) out.push(l.trim());
    if (out.length === 3) break;
  }
  return out.join(' / ');
}

export function collect({ kind = 'daily', now = new Date() } = {}) {
  const roadmap = readRoadmap();
  const schedule = readSchedule();
  const repo = ghApi('GET', 'repos/{owner}/{repo}').full_name;
  const issues = ghList(`repos/{owner}/{repo}/issues?state=all&since=${roadmap.start}T00:00:00Z`)
    .filter((i) => !i.pull_request)
    .map((i) => ({ number: i.number, title: i.title, state: i.state, labels: i.labels.map((l) => l.name), created_at: i.created_at, closed_at: i.closed_at, url: i.html_url }));
  const prs = ghApi('GET', 'repos/{owner}/{repo}/pulls?state=all&sort=updated&direction=desc&per_page=100').map((p) => ({
    number: p.number,
    title: p.title,
    state: p.state,
    draft: p.draft,
    labels: p.labels.map((l) => l.name),
    merged_at: p.merged_at,
    url: p.html_url,
    head_sha: p.head.sha,
    check: checkSteps(p.body),
    preview_url: null,
  }));
  for (const p of prs.filter((x) => x.state === 'open' && x.labels.includes('needs-human-qa'))) {
    try {
      const st = ghApi('GET', `repos/{owner}/{repo}/commits/${p.head_sha}/status`);
      p.preview_url = (st.statuses || []).find((s) => /vercel/i.test(s.context) && s.target_url)?.target_url || null;
    } catch {
      p.preview_url = null;
    }
  }
  const log = ghList(`repos/{owner}/{repo}/issues?labels=${LOG_LABEL}&state=all`)[0];
  const since = new Date(now.getTime() - 8 * 86400000).toISOString();
  const runs = log
    ? ghList(`repos/{owner}/{repo}/issues/${log.number}/comments?since=${since}`).map((c) => parseRunLine(c.body)).filter(Boolean)
    : [];
  return {
    kind,
    repo,
    generated_at: new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 19) + '+09:00',
    today: kstDay(now.getTime()),
    roadmap,
    enabled_tasks: (schedule.tasks || []).filter((t) => t.enabled === true).map((t) => t.name),
    runs_per_day: runsPerDay(schedule),
    issues,
    prs,
    runs,
  };
}
