#!/usr/bin/env node
// 스프린트 스케줄표: 이슈(카드)를 예약 실행 칸에 배치한다. 회의 마지막 단계가 만들고, 예약 작업이 이 표를 따른다.
//   node scripts/sprint/schedule.mjs 2026-W50            표를 출력
//   node scripts/sprint/schedule.mjs 2026-W50 --write    ops/sprints/2026-W50.md 의 표 구역을 바꾼다
//   --from 2026-12-08                                    이 날부터만 다시 짠다(평일 저녁 회의: 남은 날)
// 배치 규칙
//   - 카드 = `sprint:<주차>` 라벨이 붙은 열린 이슈. 부서별로 따로 배치한다.
//   - 칸 = 부서 예약 작업의 실행 시각(cron의 시 칸) × 한 번에 처리하는 수(parallel. 숫자 하나 또는 시각마다 "3,2,2").
//   - 순서 = 우선순위(P0 > P1 > P2 > P3) → 번호. 이슈 본문의 "## 선행" 줄에 적힌 이슈가 더 앞 칸에 있거나 이미 끝났을 때만 놓는다.
//   - 끝난 카드 = 닫혔거나 `st:review`(결과가 나와 평가 대기, ADR-0007). 다시 배치하지 않고 선행으로는 끝난 것으로 본다.
//   - --from 이면 그 날 앞의 칸은 기존 표의 줄을 그대로 둔다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../report/reports.mjs';
import { parseYaml } from '../status/yaml.mjs';
import { addDays } from '../status/metrics.mjs';
import { sprintRange } from '../site/pages.mjs';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const wd = (d) => WD[new Date(`${d}T00:00:00Z`).getUTCDay()];
const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const prio = (i) => ['P0', 'P1', 'P2', 'P3'].find((p) => i.labels.includes(p)) || 'P9';
export const START = '<!-- schedule:start -->';
export const END = '<!-- schedule:end -->';

// 이슈 본문의 "## 선행" 절 첫 줄에서 #번호들
export function deps(body) {
  const m = String(body || '').match(/^##\s*선행\s*\n+([^\n]*)/m);
  return m ? [...m[1].matchAll(/#(\d+)/g)].map((x) => Number(x[1])) : [];
}

// cron "7 2,10,18 * * 1-5" → { times: ['02:07','10:07','18:07'], days: Set(요일 0~6) }
export function cronSlots(cron) {
  const [min, hour, , , dow = '*'] = String(cron).trim().split(/\s+/);
  const times = hour.split(',').map((h) => `${h.padStart(2, '0')}:${min.padStart(2, '0')}`);
  const days = new Set();
  for (const part of dow === '*' ? ['0-6'] : dow.split(',')) {
    const [a, b = a] = part.split('-').map(Number);
    for (let d = a; d <= b; d++) days.add(d % 7);
  }
  return { times, days };
}

// parallel: 2 또는 "3,2,2" → 시각마다 카드 수. 모자란 자리는 마지막 값을 쓴다
export function perSlot(parallel, count) {
  const n = String(parallel ?? 1).split(',').map((x) => Math.max(1, Number(x) || 1));
  return Array.from({ length: count }, (_, i) => n[Math.min(i, n.length - 1)]);
}

// tasks: [{ dept, cron, parallel }], issues: [{ number, title, state, labels, body }]
export function plan({ sprintId, issues, tasks, from = null, kept = [] }) {
  const range = sprintRange(sprintId);
  const label = `sprint:${sprintId}`;
  const done = (i) => i.state === 'closed' || i.labels.includes('st:review');
  const closed = new Set(issues.filter(done).map((i) => i.number));
  const rows = from ? kept.filter((r) => r.day < from) : [];
  const leftovers = [];
  for (const t of tasks) {
    const { times, days } = cronSlots(t.cron);
    const per = perSlot(t.parallel, times.length);
    const queue = issues
      .filter((i) => !done(i) && i.labels.includes(label) && i.labels.includes(`dept:${t.dept}`))
      .sort((a, b) => prio(a).localeCompare(prio(b)) || a.number - b.number);
    const placed = new Map(); // 번호 → 칸 순번
    let slot = 0;
    for (let k = 0; k < 7 && queue.length; k++) {
      const day = addDays(range.start, k);
      if (from && day < from) continue;
      if (!days.has(new Date(`${day}T00:00:00Z`).getUTCDay())) continue;
      for (const [ti, time] of times.entries()) {
        const ready = (i) => deps(i.body).every((d) => closed.has(d) || (placed.has(d) && placed.get(d) < slot) || !issues.some((x) => x.number === d && x.labels.includes(label)) && !issues.some((x) => x.number === d && x.state === 'open'));
        const pick = [];
        for (const i of queue) {
          if (pick.length >= per[ti]) break;
          if (ready(i)) pick.push(i);
        }
        for (const i of pick) {
          queue.splice(queue.indexOf(i), 1);
          placed.set(i.number, slot);
          rows.push({ day, time, dept: t.dept, number: i.number, title: i.title, deps: deps(i.body) });
        }
        slot++;
        if (!queue.length) break;
      }
    }
    leftovers.push(...queue.map((i) => ({ dept: t.dept, number: i.number, title: i.title })));
  }
  rows.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time) || a.number - b.number);
  return { range, rows, leftovers };
}

const DEPT = { research: '리서치', dev: '개발', lang: '언어설계', review: '리뷰' };
export function toMarkdown({ range, rows, leftovers }, { generatedAt = '' } = {}) {
  const short = (t) => t.replace(/^\[[\w-]+\]\s*/, '');
  const lines = [
    START,
    `자동 생성${generatedAt ? ` ${generatedAt}` : ''} (\`node scripts/sprint/schedule.mjs ${range.id} --write\`). 손으로 고치지 않는다. 순서를 바꾸려면 이슈의 우선순위나 "선행"을 고친다.`,
    '',
    '| 날 | 시각 | 부서 | 카드 | 선행 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${wd(r.day)} ${md(r.day)} | ${r.time} | ${DEPT[r.dept] || r.dept} | #${r.number} ${short(r.title)} | ${r.deps.length ? r.deps.map((d) => `#${d}`).join(', ') : '-'} |`),
    '',
  ];
  if (leftovers.length) lines.push(`이번 주에 못 넣은 카드: ${leftovers.map((l) => `#${l.number}`).join(', ')}`, '');
  const used = new Set(rows.map((r) => r.day));
  const free = Array.from({ length: 7 }, (_, k) => addDays(range.start, k)).filter((d) => !used.has(d) && wd(d) !== '토' && wd(d) !== '일');
  if (free.length) lines.push(`비어 있는 평일: ${free.map((d) => `${wd(d)} ${md(d)}`).join(', ')}. 저녁 회의의 "다시" 평가와 다음 카드 당겨오기에 쓴다.`, '');
  lines.push('책임자 일정: 월~금 저녁 회의(카드별 평가: 커밋 / 다시) · 토 조립 회의(합쳐 보고 뜯어 보기) · 일 계획 회의(다음 주 스케줄표)', END);
  return lines.join('\n');
}

// 기존 표 구역의 줄을 plan 의 rows 모양으로 읽는다(--from 앞 날을 남기려고)
export function parseRows(text, sprintId) {
  if (!text.includes(START) || !text.includes(END)) return [];
  const range = sprintRange(sprintId);
  const days = Array.from({ length: 7 }, (_, k) => addDays(range.start, k));
  const dept = Object.fromEntries(Object.entries(DEPT).map(([k, v]) => [v, k]));
  const out = [];
  for (const line of text.slice(text.indexOf(START), text.indexOf(END)).split('\n')) {
    const m = line.match(/^\|\s*\S+\s+(\d+)\/(\d+)\s*\|\s*(\d\d:\d\d)\s*\|\s*([^|]+?)\s*\|\s*#(\d+)\s+([^|]*?)\s*\|\s*([^|]*?)\s*\|/);
    if (!m) continue;
    const day = days.find((d) => Number(d.slice(5, 7)) === Number(m[1]) && Number(d.slice(8, 10)) === Number(m[2]));
    if (!day) continue;
    out.push({ day, time: m[3], dept: dept[m[4]] || m[4], number: Number(m[5]), title: m[6], deps: [...m[7].matchAll(/#(\d+)/g)].map((x) => Number(x[1])) });
  }
  return out;
}

export function replaceSection(text, section) {
  if (text.includes(START) && text.includes(END)) return text.slice(0, text.indexOf(START)) + section + text.slice(text.indexOf(END) + END.length);
  return `${text.trimEnd()}\n\n## 스케줄표\n${section}\n`;
}

export function scheduleTasks(schedule) {
  return (schedule.tasks || []).filter((t) => t.enabled === true && t.trigger === 'schedule' && t.cron).map((t) => ({ dept: t.dept, cron: t.cron, parallel: t.parallel || 1 }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const sprintId = args.find((a) => /^\d{4}-W\d{2}$/.test(a));
  const fromI = args.indexOf('--from');
  const from = fromI >= 0 ? args[fromI + 1] : null;
  if (!sprintId) {
    console.error('사용법: node scripts/sprint/schedule.mjs <YYYY-Www> [--write] [--from YYYY-MM-DD]');
    process.exit(1);
  }
  const { ghList } = await import('../gh.mjs');
  const issues = ghList(`repos/{owner}/{repo}/issues?state=all&labels=sprint:${sprintId}`)
    .filter((i) => !i.pull_request)
    .map((i) => ({ number: i.number, title: i.title, state: i.state, labels: i.labels.map((l) => l.name), body: i.body || '' }));
  const schedule = parseYaml(readFileSync(join(REPO_ROOT, 'ops', 'schedule.yaml'), 'utf8'));
  const now = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  const file = join(REPO_ROOT, 'ops', 'sprints', `${sprintId}.md`);
  const kept = from && existsSync(file) ? parseRows(readFileSync(file, 'utf8'), sprintId) : [];
  const section = toMarkdown(plan({ sprintId, issues, tasks: scheduleTasks(schedule), from, kept }), { generatedAt: `${now} KST` });
  if (args.includes('--write')) {
    if (!existsSync(file)) {
      console.error(`${file} 이 없다. docs/templates/sprint-plan.md 로 먼저 만든다.`);
      process.exit(1);
    }
    writeFileSync(file, replaceSection(readFileSync(file, 'utf8'), section));
    console.log(`표를 썼다: ${file}`);
  } else console.log(section);
}
