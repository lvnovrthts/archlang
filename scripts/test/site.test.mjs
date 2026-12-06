import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frontMatter, markdown, inline } from '../site/markdown.mjs';
import { planPage, meetingsIndex, meetingPage, meetingKind, sprintRange, elementsIndex, elementPage } from '../site/pages.mjs';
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
