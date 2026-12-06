import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frontMatter, markdown, inline } from '../site/markdown.mjs';
import { planPage, meetingsIndex, meetingPage, meetingKind, sprintRange, elementsIndex, elementPage, parseSchedule, parseDailyGoals, cardState, scheduleBoard } from '../site/pages.mjs';
import { parseYaml } from '../status/yaml.mjs';
import { fixture } from './status.test.mjs';

const roadmap = parseYaml(readFileSync(new URL('../../ops/roadmap.yaml', import.meta.url), 'utf8'));

test('frontMatter: 메타데이터와 본문을 나눈다', () => {
  const { meta, body } = frontMatter('---\nid: X\nstatus: accepted\n---\n\n# 제목\n');
  assert.equal(meta.id, 'X');
  assert.equal(meta.status, 'accepted');
  assert.match(body, /^\n# 제목/);
});

test('markdown: 제목, 목록, 표, 코드, 링크', () => {
  const { html, headings } = markdown('# 회의\n\n- 하나 `code`\n- **둘**\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\n<x>\n```\n\n[링크](https://e.com) 와 https://f.com');
  assert.equal(headings[0].text, '회의');
  assert.match(html, /<ul><li>하나 <code>code<\/code><\/li><li><strong>둘<\/strong><\/li><\/ul>/);
  assert.match(html, /<th>a<\/th><th>b<\/th>.*<td>1<\/td><td>2<\/td>/);
  assert.match(html, /<pre><code>&lt;x&gt;<\/code><\/pre>/);
  assert.match(html, /<a href="https:\/\/e.com">링크<\/a>/);
  assert.match(html, /<a href="https:\/\/f.com">https:\/\/f.com<\/a>/);
});

test('markdown: HTML 주석은 보이지 않는다', () => {
  const { html } = markdown('<!-- schedule:start -->\n표\n<!-- 여러\n줄 -->\n끝');
  assert.doesNotMatch(html, /schedule:start|여러|&lt;!--/);
  assert.match(html, /<p>표<\/p>/);
});

test('inline: HTML은 이스케이프하고 위험한 링크는 막는다', () => {
  assert.equal(inline('<script>'), '&lt;script&gt;');
  assert.match(inline('[x](javascript:alert(1))'), /href="#"/);
});

test('meetingKind와 sprintRange', () => {
  assert.equal(meetingKind('2026-12-07-evening.md'), 'daily');
  assert.equal(meetingKind('2026-12-12-weekly.md'), 'weekly');
  assert.equal(meetingKind('2026-12-06-operations-v2.md'), 'topic');
  assert.equal(meetingKind('2026-12-12-assembly.md'), 'weekly');
  assert.equal(meetingKind('2026-12-13-planning.md'), 'weekly');
  assert.deepEqual(sprintRange('2026-W50'), { id: '2026-W50', start: '2026-12-07', end: '2026-12-13' });
  assert.deepEqual(sprintRange('2027-W01'), { id: '2027-W01', start: '2027-01-04', end: '2027-01-10' });
});

test('planPage: 로드맵, 마일스톤, 이번 주 스프린트와 메모, 대기 이슈', () => {
  const s = fixture();
  const html = planPage({ roadmap, snapshot: s, today: s.today, sprints: [{ id: '2026-W50', meta: { status: 'accepted' }, body: '# 스프린트\n\n## 목표\n- 후보 목록 완료' }] });
  assert.match(html, /<svg[^>]+로드맵/);
  assert.match(html, /M1 원자 요소 목록 확정/);
  assert.match(html, /2026-W50 <span class="pill now">이번 주/);
  assert.match(html, /후보 목록 완료/);
  assert.match(html, /이슈 2\/5 완료/);
  assert.match(html, /스프린트 미배정 1/); // #6 (운영 로그는 빠진다)
  assert.doesNotMatch(html, /운영 로그<\/a>/);
});

test('planPage: 스냅샷이 없어도 그린다', () => {
  const html = planPage({ roadmap, snapshot: null, today: '2026-12-06' });
  assert.match(html, /계획 메모 없음/);
});

test('meetingsIndex와 meetingPage', () => {
  const ms = [
    { file: '2026-12-07-evening.md', meta: { status: 'accepted' }, body: '# 회의록 2026-12-07 저녁 회의\n\n## 결정\n- 하나' },
    { file: '2026-12-12-weekly.md', meta: {}, body: '# 회의록 2026-12-12 주간 회의\n' },
  ];
  const idx = meetingsIndex(ms);
  assert.match(idx, /<h2>일간 회의<\/h2><ul class="plain"><li><a href="\/meetings\/2026-12-07-evening\/">회의록 2026-12-07 저녁 회의/);
  assert.match(idx, /<h2>주간 회의 <span class="pill">토 조립 · 일 계획<\/span><\/h2><ul class="plain"><li><a href="\/meetings\/2026-12-12-weekly\/">/);
  const page = meetingPage(ms[0], { statusHref: '/status/daily/2026-12-07/' });
  assert.match(page, /그날 현황 보고/);
  assert.match(page, /<li>하나<\/li>/);
});

test('elementsIndex와 elementPage: 부류별로 나눈다', () => {
  const els = [
    { file: 'EL-IfcWall-wall.md', meta: { category: 'physical', status: 'draft', version: '0.1.0' }, body: '# 요소 정의: 벽\n\n## 1. IFC 대응\n- `IfcWall`' },
    { file: 'EL-X-grid.md', meta: { category: 'order   # 주석' }, body: '# 요소 정의: 격자\n' },
  ];
  const idx = elementsIndex(els);
  assert.match(idx, /<h2>물리 요소<\/h2><ul class="plain"><li><a href="\/elements\/EL-IfcWall-wall\/">벽<\/a>/);
  assert.match(idx, /<h2>질서 요소<\/h2><ul class="plain"><li><a href="\/elements\/EL-X-grid\/">격자/);
  assert.match(idx, /<h2>공간 요소<\/h2><p class="empty">/);
  assert.match(elementPage(els[0]), /<code>IfcWall<\/code>/);
});

const SCHED = `# 스프린트\n\n## 스케줄표\n<!-- schedule:start -->\n| 날 | 시각 | 부서 | 카드 | 선행 |\n|---|---|---|---|---|\n| 월 12/7 | 02:07 | 리서치 | #4 IFC 확인 | - |\n| 월 12/7 | 02:07 | 리서치 | #5 선 위계 | - |\n| 화 12/8 | 08:07 | 리서치 | #13 명세 1 | #4, #5 |\n<!-- schedule:end -->\n`;

test('parseSchedule: 스케줄표 구역의 줄만 읽는다', () => {
  const rows = parseSchedule(SCHED, '2026-W50');
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[2], { day: '2026-12-08', time: '08:07', dept: '리서치', number: 13, title: '명세 1', deps: [4, 5] });
  // 해를 넘는 주: 2026-W53 은 12/28~1/3
  const y = parseSchedule('<!-- schedule:start -->\n| 토 1/2 | 02:07 | 리서치 | #9 x | - |\n<!-- schedule:end -->', '2026-W53');
  assert.equal(y[0]?.day, '2027-01-02');
});

test('cardState와 scheduleBoard: 상태 색과 선행 배지', () => {
  const L = (number, state, labels) => ({ number, title: `[research] 카드 ${number}`, state, labels, url: `https://github.com/o/r/issues/${number}` });
  assert.equal(cardState(L(1, 'closed', [])).key, 'done');
  assert.equal(cardState(L(1, 'open', ['st:review'])).key, 'review');
  assert.equal(cardState(L(1, 'open', ['st:review', 'eval:redo'])).key, 'redo');
  assert.equal(cardState(L(1, 'open', ['st:ready'])).key, 'ready');
  const issues = [L(4, 'closed', []), L(5, 'open', ['st:doing']), L(13, 'open', ['st:ready'])];
  const html = scheduleBoard(parseSchedule(SCHED, '2026-W50'), issues, { days: ['2026-12-08'] });
  assert.match(html, /<h3>화 12\/8<\/h3>/);
  assert.doesNotMatch(html, /#4<\/b>/);
  assert.match(html, /class="bcard s-ready" href="https:\/\/github.com\/o\/r\/issues\/13"/);
  assert.match(html, /<span class="dep ok">✓ #4<\/span><span class="dep">#5<\/span>/);
});

test('parseDailyGoals와 planPage 일간 목표: 오늘과 다음 실행 날', () => {
  const body = SCHED + `\n## 일간 목표\n- 월 12/7: IFC와 선 위계 확보\n- 화 12/8: 명세 1\n\n## 위험\n- 없음\n`;
  assert.deepEqual(parseDailyGoals(body, '2026-W50'), { '2026-12-07': 'IFC와 선 위계 확보', '2026-12-08': '명세 1' });
  const html = planPage({ roadmap, snapshot: null, today: '2026-12-06', now: '2026-12-06', sprints: [{ id: '2026-W50', meta: {}, body }] });
  assert.match(html, /<section id="daily"><h2>일간 목표<\/h2>/);
  assert.doesNotMatch(html, /오늘 <span class="pill now">일 12\/6/); // 카드도 목표도 없는 오늘은 숨긴다
  const mon = planPage({ roadmap, snapshot: null, today: '2026-12-07', now: '2026-12-07', sprints: [{ id: '2026-W50', meta: {}, body }] });
  assert.match(mon, /오늘 <span class="pill now">월 12\/7<\/span><\/h3>\n<p class="dgoal">IFC와 선 위계 확보/);
  assert.match(mon, /내일 <span class="pill">화 12\/8<\/span>/);
  assert.match(html, /내일 <span class="pill">월 12\/7<\/span><\/h3>\n<p class="dgoal">IFC와 선 위계 확보<\/p>/);
  // 스프린트 카드 쪽에는 일간 목표 절을 다시 보여주지 않는다
  assert.equal(html.split('IFC와 선 위계 확보').length - 1, 1);
});

test('meetingPage: 카드 보드를 싣지 않는다', () => {
  const page = meetingPage({ file: '2026-12-06-planning.md', meta: {}, body: '# 회의록\n' });
  assert.doesNotMatch(page, /class="board"/);
});

test('planPage: 스프린트 카드에 보드를 그리고 마크다운 표는 숨긴다', () => {
  const html = planPage({ roadmap, snapshot: null, today: '2026-12-07', sprints: [{ id: '2026-W50', meta: {}, body: SCHED }] });
  assert.match(html, /class="board"/);
  assert.doesNotMatch(html, /<th>시각<\/th>/);
});
