import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeOf, requiredGrade, check } from '../grade.mjs';
import { decide } from '../automerge.mjs';

test('gradeOf: 경로별 등급', () => {
  assert.equal(gradeOf('schema/element.json'), 'A');
  assert.equal(gradeOf('spec/golden/wall-01.json'), 'A');
  assert.equal(gradeOf('.github/workflows/ci.yml'), 'A');
  assert.equal(gradeOf('CLAUDE.md'), 'A');
  assert.equal(gradeOf('ops/prompts/intake.md'), 'A');
  assert.equal(gradeOf('docs/adr/ADR-0004-x.md'), 'A');
  assert.equal(gradeOf('package.json'), 'A');
  assert.equal(gradeOf('ops/roadmap.yaml'), 'A');
  assert.equal(gradeOf('status/daily/2026-12-07/data.json'), 'C');
  assert.equal(gradeOf('meetings/2026-12-07-evening.md'), 'C');
  assert.equal(gradeOf('src/viewer/main.ts'), 'B');
  assert.equal(gradeOf('research/reports/2026-12-08-wall/data.json'), 'C');
  assert.equal(gradeOf('ops/notion/ids.json'), 'C');
  assert.equal(gradeOf('docs/prd/PRD-x.md'), 'C');
});

test('requiredGrade: 가장 높은 등급', () => {
  assert.equal(requiredGrade(['research/a.md', 'src/b.ts']), 'B');
  assert.equal(requiredGrade(['research/a.md', 'schema/x.json']), 'A');
  assert.equal(requiredGrade([]), 'C');
});

test('check: 라벨이 낮으면 실패, 맞으면 통과', () => {
  assert.equal(check(['research/a.md'], ['grade:C']).problems.length, 0);
  assert.equal(check(['schema/x.json'], ['grade:C']).problems.length, 1);
  assert.equal(check(['research/a.md'], ['grade:A']).problems.length, 0); // 높게 붙이는 건 허용
  assert.equal(check(['research/a.md'], []).problems.length, 1);
  assert.equal(check(['research/a.md'], ['grade:C', 'grade:B']).problems.length, 1);
});

test('check: auto-merge-ok 는 C에만', () => {
  assert.ok(check(['src/x.ts'], ['grade:B', 'auto-merge-ok']).problems.some((p) => p.includes('auto-merge-ok')));
  assert.equal(check(['research/x.md'], ['grade:C', 'auto-merge-ok']).problems.length, 0);
});

const base = (over = {}) => ({
  pr: { state: 'open', draft: false, labels: [{ name: 'grade:C' }, { name: 'auto-merge-ok' }] },
  files: ['research/x.md'],
  commits: [{ commit: { committer: { date: '2026-12-08T01:00:00Z' } } }],
  comments: [{ body: 'REVIEW: PASS\n좋음', created_at: '2026-12-08T02:00:00Z', author_association: 'OWNER' }],
  ...over,
});

test('decide: 조건을 모두 만족하면 머지', () => {
  assert.deepEqual(decide(base()), { merge: true, reasons: [] });
});

test('decide: 리뷰가 마지막 커밋보다 오래되면 거부', () => {
  const r = decide(base({ commits: [{ commit: { committer: { date: '2026-12-08T03:00:00Z' } } }] }));
  assert.equal(r.merge, false);
});

test('decide: 마지막 리뷰가 CHANGES면 거부', () => {
  const r = decide(base({ comments: [
    { body: 'REVIEW: PASS', created_at: '2026-12-08T02:00:00Z', author_association: 'OWNER' },
    { body: 'REVIEW: CHANGES', created_at: '2026-12-08T02:30:00Z', author_association: 'OWNER' },
  ] }));
  assert.equal(r.merge, false);
});

test('decide: 외부인의 PASS 코멘트는 무시', () => {
  const r = decide(base({ comments: [{ body: 'REVIEW: PASS', created_at: '2026-12-08T02:00:00Z', author_association: 'NONE' }] }));
  assert.equal(r.merge, false);
  assert.ok(r.reasons.includes('리뷰 코멘트 없음'));
});

test('decide: A등급 경로가 섞이면 거부', () => {
  const r = decide(base({ files: ['research/x.md', 'spec/golden/a.json'] }));
  assert.equal(r.merge, false);
});

test('decide: 초안 PR 거부', () => {
  const b = base();
  b.pr.draft = true;
  assert.equal(decide(b).merge, false);
});
