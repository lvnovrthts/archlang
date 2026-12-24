import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deps, cronSlots, plan, toMarkdown, replaceSection, parseRows, START, END } from '../sprint/schedule.mjs';
import { runsPerDay } from '../status/collect.mjs';

const iss = (number, labels, body = '', state = 'open') => ({ number, title: `[research] 카드 ${number}`, state, labels: ['dept:research', 'sprint:2026-W50', ...labels], body });

test('deps: "## 선행" 줄의 이슈 번호', () => {
  assert.deepEqual(deps('## 질문\n...\n\n## 선행\n#4, #5\n\n## 범위 밖'), [4, 5]);
  assert.deepEqual(deps('## 선행\n없음'), []);
  assert.deepEqual(deps('선행 절 없음'), []);
});

test('cronSlots: 시 칸과 요일 칸', () => {
  const s = cronSlots('7 2,10,18 * * *');
  assert.deepEqual(s.times, ['02:07', '10:07', '18:07']);
  assert.equal(s.days.size, 7);
  assert.deepEqual([...cronSlots('7 6 * * 1-5').days].sort(), [1, 2, 3, 4, 5]);
});

test('runsPerDay: 시 칸 × parallel', () => {
  assert.deepEqual(runsPerDay({ tasks: [{ dept: 'research', enabled: true, trigger: 'schedule', cron: '7 2,10,18 * * *', parallel: 2 }] }), { research: 6 });
  assert.deepEqual(runsPerDay({ tasks: [{ dept: 'lang', enabled: true, trigger: 'schedule', cron: '7 6 * * 2,4,6' }] }), { lang: 0.43 });
});

test('parallel 을 시각마다 다르게: "3,2,2" 는 하루 일곱 장', () => {
  const tasks = [{ dept: 'research', enabled: true, trigger: 'schedule', cron: '7 2,8,14 * * *', parallel: '3,2,2' }];
  assert.deepEqual(runsPerDay({ tasks }), { research: 7 });
  const { rows } = plan({ sprintId: '2026-W50', issues: Array.from({ length: 8 }, (_, i) => iss(i + 1, ['P1'])), tasks });
  const count = (day, time) => rows.filter((r) => r.day === day && r.time === time).length;
  assert.deepEqual(['02:07', '08:07', '14:07'].map((t) => count('2026-12-07', t)), [3, 2, 2]);
  assert.equal(count('2026-12-08', '02:07'), 1);
});

test('plan: 선행이 앞 칸에 있을 때만 놓고, 칸마다 parallel 개', () => {
  const issues = [
    iss(4, ['P1']),
    iss(6, ['P1']),
    iss(10, ['P1']),
    iss(13, ['P1'], '## 선행\n#4'),
    iss(16, ['P1'], '## 선행\n#13'),
    iss(7, ['P3'], '', 'open'),
  ];
  const { rows } = plan({ sprintId: '2026-W50', issues, tasks: [{ dept: 'research', cron: '7 2,10,18 * * *', parallel: 2 }] });
  const at = (n) => rows.find((r) => r.number === n);
  assert.equal(at(4).day, '2026-12-07');
  assert.equal(at(4).time, '02:07');
  assert.equal(at(6).time, '02:07'); // 같은 칸에 2개
  assert.equal(at(10).time, '10:07');
  assert.equal(at(13).time, '10:07'); // #4 가 앞 칸
  assert.equal(at(16).time, '18:07'); // #13 이 앞 칸
  assert.equal(rows.length, 6);
});

test('plan: 하루 1번이면 날이 늘어나고, 닫힌 선행은 이미 끝난 것으로 본다', () => {
  const issues = [iss(4, ['P1'], '', 'closed'), iss(13, ['P1'], '## 선행\n#4'), iss(14, ['P1'])];
  const { rows } = plan({ sprintId: '2026-W50', issues, tasks: [{ dept: 'research', cron: '7 2 * * *', parallel: 1 }] });
  assert.deepEqual(rows.map((r) => [r.day, r.number]), [['2026-12-07', 13], ['2026-12-08', 14]]);
});

test('plan: --from 이후 날만 쓴다, 못 넣은 카드는 남긴다', () => {
  const issues = [1, 2, 3].map((n) => iss(n, ['P1']));
  const r = plan({ sprintId: '2026-W50', issues, tasks: [{ dept: 'research', cron: '7 2 * * *', parallel: 1 }], from: '2026-12-12' });
  assert.deepEqual(r.rows.map((x) => x.day), ['2026-12-12', '2026-12-13']);
  assert.deepEqual(r.leftovers.map((x) => x.number), [3]);
});

test('toMarkdown와 replaceSection', () => {
  const p = plan({ sprintId: '2026-W50', issues: [iss(4, ['P1'])], tasks: [{ dept: 'research', cron: '7 2 * * *', parallel: 1 }] });
  const md = toMarkdown(p);
  assert.match(md, /\| 월 12\/7 \| 02:07 \| 리서치 \| #4 카드 4 \| - \|/);
  assert.match(md, /비어 있는 평일: 화 12\/8/);
  const doc = `# 스프린트\n\n## 스케줄표\n${START}\n옛 표\n${END}\n\n## 위험`;
  const out = replaceSection(doc, md);
  assert.doesNotMatch(out, /옛 표/);
  assert.match(out, /## 위험/);
  assert.match(replaceSection('# 새 파일', md), /## 스케줄표\n<!-- schedule:start -->/);
});

test('plan: st:review 카드는 끝난 것으로 보고 다시 놓지 않는다', () => {
  const issues = [iss(4, ['P1', 'st:review']), iss(13, ['P1', 'st:ready'], '## 선행\n#4'), iss(14, ['P1', 'st:ready'])];
  const { rows } = plan({ sprintId: '2026-W50', issues, tasks: [{ dept: 'research', cron: '7 2 * * *', parallel: 1 }] });
  assert.deepEqual(rows.map((r) => [r.day, r.number]), [['2026-12-07', 13], ['2026-12-08', 14]]);
});

test('plan: --from 앞 날은 기존 표 줄을 남긴다 (parseRows)', () => {
  const old = toMarkdown(plan({ sprintId: '2026-W50', issues: [iss(4, ['P1']), iss(5, ['P1'])], tasks: [{ dept: 'research', cron: '7 2 * * *', parallel: 1 }] }));
  const kept = parseRows(old, '2026-W50');
  assert.deepEqual(kept.map((r) => [r.day, r.time, r.dept, r.number]), [['2026-12-07', '02:07', 'research', 4], ['2026-12-08', '02:07', 'research', 5]]);
  const issues = [iss(4, ['P1', 'st:review']), iss(5, ['P1', 'st:review']), iss(9, ['P1', 'st:ready'])];
  const r = plan({ sprintId: '2026-W50', issues, tasks: [{ dept: 'research', cron: '7 2 * * *', parallel: 1 }], from: '2026-12-08', kept });
  assert.deepEqual(r.rows.map((x) => [x.day, x.number]), [['2026-12-07', 4], ['2026-12-08', 9]]);
});
