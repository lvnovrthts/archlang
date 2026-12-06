// 현황 보고의 숫자들. 전부 순수 함수다(같은 입력이면 같은 결과). 시각은 한국 시간 기준.

const DAY = 86400000;
const KST = 9 * 3600000;

// 'YYYY-MM-DD' (한국 날짜) ↔ 그날 0시(한국)의 UTC 밀리초
export const dayStart = (d) => Date.parse(`${d}T00:00:00+09:00`);
export const kstDay = (ms) => new Date(ms + KST).toISOString().slice(0, 10);
export const addDays = (d, n) => kstDay(dayStart(d) + n * DAY);

// ISO 주차. 반환: { id: '2026-W50', start: 월요일, end: 일요일 }
export function isoWeek(d) {
  const t = new Date(`${d}T00:00:00Z`);
  const dow = (t.getUTCDay() + 6) % 7; // 월=0
  const thursday = new Date(t.getTime() + (3 - dow) * DAY);
  const year = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((thursday - jan4) / DAY + ((jan4.getUTCDay() + 6) % 7) - 3) / 7);
  const start = new Date(t.getTime() - dow * DAY).toISOString().slice(0, 10);
  return { id: `${year}-W${String(week).padStart(2, '0')}`, start, end: addDays(start, 6) };
}

export const hasLabel = (issue, name) => issue.labels.includes(name);
export const labelsWith = (issue, prefix) => issue.labels.filter((l) => l.startsWith(prefix));

// 스프린트 번다운. planned = `sprint:<id>` 라벨이 붙은 이슈.
// 반환: [{ day, ideal, remaining(오늘 이후는 null) }]
export function burndown(issues, sprint, today) {
  const planned = issues.filter((i) => hasLabel(i, `sprint:${sprint.id}`));
  const n = planned.length;
  const days = Array.from({ length: 7 }, (_, k) => addDays(sprint.start, k));
  return {
    planned: n,
    done: planned.filter((i) => i.closed_at && kstDay(Date.parse(i.closed_at)) <= today).length,
    points: days.map((day, k) => ({
      day,
      ideal: +(n - (n * (k + 1)) / 7).toFixed(2),
      remaining:
        day > today ? null : n - planned.filter((i) => i.closed_at && kstDay(Date.parse(i.closed_at)) <= day).length,
    })),
  };
}

export function milestoneProgress(issues, milestones) {
  return milestones.map((m) => {
    const mine = issues.filter((i) => hasLabel(i, `ms:${m.id}`));
    const closed = mine.filter((i) => i.state === 'closed').length;
    return { ...m, total: mine.length, closed, ratio: mine.length ? closed / mine.length : 0 };
  });
}

export function currentPhase(phases, today) {
  return phases.find((p) => p.start <= today && today <= p.end) || null;
}

// 운영 로그 코멘트의 한 줄: RUN | 시각 | 작업 | 이슈 | PR | 결과 | 요약 | 세션
export function parseRunLine(body) {
  const line = String(body || '').split('\n').find((l) => l.startsWith('RUN |'));
  if (!line) return null;
  const [, time, task, issue, pr, result, summary, session] = line.split(' | ').map((s) => s?.trim() ?? '');
  return { time, task, issue: issue || '', pr: pr || '', result, summary: summary || '', session: session || '' };
}

// 지난 hours 시간의 실행. 시작 기록은 끝 기록이 있으면 숨긴다.
export function recentRuns(runs, nowMs, hours = 24) {
  const since = nowMs - hours * 3600000;
  const inWindow = runs.filter((r) => Date.parse(r.time) >= since);
  return inWindow.filter((r) => r.result !== '시작' || !inWindow.some((x) => x.task === r.task && x.result !== '시작' && Date.parse(x.time) >= Date.parse(r.time)));
}

// 기대 실행과 대조: 활성 작업(schedule 의 enabled) 중 지난 24시간에 끝 기록이 없는 것.
export function missingRuns(enabledTasks, runs) {
  return enabledTasks.filter((t) => !runs.some((r) => r.task === t && r.result !== '시작'));
}

// 페이스 신호
export function pace({ issues, prs, sprintBurn, sprint, today, runsPerDay = { research: 1 } }) {
  const elapsed = Math.min(7, Math.max(1, Math.round((dayStart(today) - dayStart(sprint.start)) / DAY) + 1));
  const expected = sprintBurn.planned * (elapsed / 7);
  const ahead = +(sprintBurn.done - expected).toFixed(1);
  const open = issues.filter((i) => i.state === 'open');
  const ready = (dept) => open.filter((i) => hasLabel(i, 'st:ready') && hasLabel(i, `dept:${dept}`)).length;
  const buffer = Object.fromEntries(Object.entries(runsPerDay).map(([d, perDay]) => [d, +(ready(d) / perDay).toFixed(1)]));
  const openPrs = prs.filter((p) => p.state === 'open' && !p.draft).length;
  const signals = [];
  if (sprintBurn.planned === 0) signals.push({ level: 'warn', text: `이번 스프린트(${sprint.id})에 계획된 이슈가 없다. 회의에서 sprint 라벨을 붙인다.` });
  else if (ahead <= -1) signals.push({ level: 'warn', text: `스프린트가 이상선보다 ${Math.abs(ahead)}개 늦다.` });
  else if (ahead >= 1) signals.push({ level: 'good', text: `스프린트가 이상선보다 ${ahead}개 앞서 있다. 다음 이슈를 당겨올 수 있다.` });
  else signals.push({ level: 'good', text: '스프린트가 이상선 근처다.' });
  for (const [d, days] of Object.entries(buffer)) {
    if (days < 2) signals.push({ level: 'warn', text: `${d} 버퍼가 ${days}일분이다. st:ready 이슈를 2~3일분으로 채운다.` });
  }
  const blocked = open.filter((i) => hasLabel(i, 'st:blocked')).length;
  if (blocked) signals.push({ level: 'warn', text: `막힌 이슈 ${blocked}개.` });
  if (openPrs > 3) signals.push({ level: 'warn', text: `열린 PR이 ${openPrs}개로 WIP 한도(3)를 넘었다. 머지나 정리가 먼저다.` });
  return { elapsed, expected: +expected.toFixed(1), ahead, buffer, openPrs, blocked, signals };
}
