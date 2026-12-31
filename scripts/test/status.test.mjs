import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseYaml } from '../status/yaml.mjs';
import * as M from '../status/metrics.mjs';
import { render, compute } from '../status/render.mjs';
import { writeStatus, statusDirs } from '../status/build.mjs';
import { runsPerDay, checkSteps } from '../status/collect.mjs';
import { formatRun, sessionUrl } from '../runlog.mjs';

const roadmapText = readFileSync(new URL('../../ops/roadmap.yaml', import.meta.url), 'utf8');

export function fixture() {
  const L = (...l) => l;
  const iss = (number, title, state, labels, closed_at = null) => ({ number, title, state, labels, created_at: '2026-12-06T12:00:00Z', closed_at, url: `https://github.com/o/r/issues/${number}` });
  return {
    kind: 'daily',
    repo: 'o/r',
    generated_at: '2026-12-09T19:30:00+09:00',
    today: '2026-12-09',
    roadmap: parseYaml(roadmapText),
    enabled_tasks: ['research'],
    runs_per_day: { research: 1 },
    issues: [
      iss(1, '원자 요소 후보', 'closed', L('dept:research', 'grade:C', 'ms:M1', 'sprint:2026-W50'), '2026-12-07T09:00:00Z'),
      iss(2, 'IFC 요소 확인', 'closed', L('dept:research', 'grade:C', 'ms:M1', 'sprint:2026-W50'), '2026-12-08T09:00:00Z'),
      iss(3, '도면 표현 규칙', 'open', L('dept:research', 'grade:C', 'ms:M2', 'sprint:2026-W50', 'st:ready', 'P1')),
      iss(4, '뒤랑 체계', 'open', L('dept:research', 'grade:C', 'ms:M1', 'sprint:2026-W50', 'st:ready', 'P2')),
      iss(5, '공간은 요소인가', 'open', L('dept:research', 'grade:A', 'ms:M1', 'sprint:2026-W50', 'st:decision')),
      iss(6, '용도 분류', 'open', L('dept:research', 'grade:C', 'ms:M4', 'st:blocked', 'P3')),
      iss(7, '운영 로그', 'open', L('ops-log')),
    ],
    prs: [
      { number: 10, title: '[research] 원자 요소 후보 (#1)', state: 'closed', draft: false, labels: ['grade:C'], merged_at: '2026-12-07T18:00:00Z', url: 'https://github.com/o/r/pull/10', check: '', preview_url: null },
      { number: 11, title: '[research] 도면 표현 (#3)', state: 'open', draft: false, labels: ['grade:B', 'needs-human-qa'], merged_at: null, url: 'https://github.com/o/r/pull/11', check: '/reports/x/ 를 연다 / 도판 F1 확인', preview_url: 'https://r-git-x.vercel.app' },
    ],
    runs: [
      { time: '2026-12-09T02:07+09:00', task: 'research', issue: '#3', pr: 'PR #11', result: '성공', summary: '도면 표현 규칙 보고서', session: 'https://claude.ai/code/session_abc' },
    ],
  };
}

test('parseYaml: 로드맵 파일을 읽는다', () => {
  const r = parseYaml(roadmapText);
  assert.equal(r.start, '2026-12-06');
  assert.equal(r.sprint.length_days, 7);
  assert.equal(r.phases.length, 7);
  assert.equal(r.milestones[0].id, 'M1');
  assert.equal(r.milestones[0].due, '2026-12-13');
  assert.equal(r.end, '2027-02-28');
});

test('parseYaml: 스케줄 파일과 주석, 따옴표, 불리언', () => {
  const s = parseYaml(readFileSync(new URL('../../ops/schedule.yaml', import.meta.url), 'utf8'));
  const research = s.tasks.find((t) => t.name === 'research');
  assert.equal(research.cron, '7 2,8,14 * * *');
  assert.equal(research.enabled, true);
  assert.equal(research.parallel, '3,3,4'); // 12-31 회의: 1/1 은 하루 열 장. 되돌리면 '3,2,2'(ADR-0065)와 7 로 함께 고친다
  assert.deepEqual(runsPerDay(s), { research: 10 });
});

test('parseYaml: 형식이 틀리면 행 번호와 함께 실패', () => {
  assert.throws(() => parseYaml('a: 1\n  - 이상한\n'), /2행/);
});

test('burndown: 계획, 완료, 오늘 이후는 null', () => {
  const s = fixture();
  const b = M.burndown(s.issues, M.isoWeek(s.today), s.today);
  assert.equal(b.planned, 5);
  assert.equal(b.done, 2);
  assert.deepEqual(b.points.map((p) => p.remaining), [4, 3, 3, null, null, null, null]);
  assert.equal(b.points[6].ideal, 0);
});

test('burndown: 한국 날짜 기준으로 닫힌 날을 센다', () => {
  // 12-07 18:00Z = 12-08 03:00 KST → 12-08에 닫힌 것
  const b = M.burndown([{ labels: ['sprint:2026-W50'], closed_at: '2026-12-07T18:00:00Z', state: 'closed' }], M.isoWeek('2026-12-08'), '2026-12-08');
  assert.deepEqual(b.points.slice(0, 2).map((p) => p.remaining), [1, 0]);
});

test('milestoneProgress와 currentPhase', () => {
  const s = fixture();
  const m = M.milestoneProgress(s.issues, s.roadmap.milestones);
  assert.equal(m[0].total, 4);
  assert.equal(m[0].closed, 2);
  assert.equal(M.currentPhase(s.roadmap.phases, '2026-12-09').id, 'P1');
});

test('pace: 버퍼, 막힘, 신호', () => {
  const s = fixture();
  const c = compute(s);
  assert.equal(c.pace.buffer.research, 2);
  assert.equal(c.pace.blocked, 1);
  assert.ok(c.pace.signals.some((x) => x.text.includes('막힌 이슈 1개')));
});

test('pace: 계획이 없으면 경고', () => {
  const s = fixture();
  s.issues = s.issues.map((i) => ({ ...i, labels: i.labels.filter((l) => !l.startsWith('sprint:')) }));
  assert.ok(compute(s).pace.signals.some((x) => x.text.includes('계획된 이슈가 없다')));
});

test('runs: 끝 기록이 있으면 시작 기록은 숨기고, 기록이 없으면 미실행', () => {
  const now = Date.parse('2026-12-09T19:30:00+09:00');
  const runs = [
    { time: '2026-12-09T02:07+09:00', task: 'research', result: '시작' },
    { time: '2026-12-09T03:10+09:00', task: 'research', result: '성공' },
  ];
  assert.equal(M.recentRuns(runs, now).length, 1);
  assert.deepEqual(M.missingRuns(['research', 'dev'], M.recentRuns(runs, now)), ['dev']);
});

test('parseRunLine과 formatRun 왕복, 구분자 정리', () => {
  const line = formatRun({ time: '2026-12-09T02:07+09:00', task: 'research', issue: 3, pr: 11, result: '성공', summary: 'a | b', session: 'https://x' });
  assert.equal(line, 'RUN | 2026-12-09T02:07+09:00 | research | #3 | PR #11 | 성공 | a / b | https://x');
  const r = M.parseRunLine(`메모\n${line}`);
  assert.equal(r.pr, 'PR #11');
  assert.equal(r.summary, 'a / b');
  assert.equal(M.parseRunLine('그냥 코멘트'), null);
});

test('sessionUrl: cse_ 를 session_ 으로', () => {
  assert.equal(sessionUrl({ CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_123' }), 'https://claude.ai/code/session_123');
  assert.equal(sessionUrl({}), '');
});

test('checkSteps: PR 설명의 확인 방법 3줄', () => {
  assert.equal(checkSteps('## 무엇\nx\n## 확인 방법 (2~3줄)\n1. a\n2. b\n\n3. c\n4. d\n## 테스트\ny'), '1. a / 2. b / 3. c');
  assert.equal(checkSteps('없음'), '');
});

test('render: 절 순서, 이스케이프, 세션 링크, 미리보기 링크', () => {
  const s = fixture();
  s.issues[4].title = '<b>공간</b>';
  const html = render(s);
  const order = ['한눈에', '결정할 것', 'QA할 것', '페이스', '밤사이 실행', '스프린트 번다운', '로드맵', '마일스톤', '다음 할 일'].map((h) => html.indexOf(`<h2>${h}`));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(order.every((i) => i > 0));
  assert.ok(!html.includes('<b>공간</b>'));
  assert.ok(html.includes('https://claude.ai/code/session_abc'));
  assert.ok(html.includes('https://r-git-x.vercel.app'));
  assert.ok(html.includes('2/5'));
});

test('render: 주간 보고에는 머지된 PR 절', () => {
  const s = { ...fixture(), kind: 'weekly' };
  assert.ok(render(s).includes('이번 주 머지된 PR'));
});

test('writeStatus: 일일은 날짜, 주간은 ISO 주차 폴더', () => {
  const root = mkdtempSync(join(tmpdir(), 'status-'));
  const d = writeStatus(fixture(), root);
  assert.ok(d.endsWith(join('daily', '2026-12-09')));
  const w = writeStatus({ ...fixture(), kind: 'weekly' }, root);
  assert.ok(w.endsWith(join('weekly', '2026-W50')));
  assert.equal(statusDirs(root).length, 2);
});

test('checkStatus: 생성본은 통과, 손으로 고치면 실패', async () => {
  const { checkStatus } = await import('../status/check.mjs');
  const { writeFileSync, readFileSync: rf } = await import('node:fs');
  const root = mkdtempSync(join(tmpdir(), 'status-'));
  const d = writeStatus(fixture(), root);
  assert.deepEqual(checkStatus(root), []);
  writeFileSync(join(d, 'index.html'), rf(join(d, 'index.html'), 'utf8') + ' ');
  assert.equal(checkStatus(root).length, 1);
});
