import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validate, render, figureSvg } from '../report/lib.mjs';
import { buildDir } from '../report/build.mjs';
import { checkDir } from '../report/check-report.mjs';

const ok = () => ({
  id: 'R-x',
  title: '시험',
  date: '2026-12-08',
  dept: 'research',
  method: '방법',
  summary: ['요약'],
  questions: ['질문'],
  sources: [{ id: 'S1', title: '자료', url: 'https://example.com', kind: '원전' }],
  claims: [{ id: 'C1', claim: '주장', source: 'S1', locator: 'p. 3', quote: '짧은 인용', grade: '원문확인', verifier: 'research' }],
  interpretation: [],
  figures: [{ id: 'F1', caption: '벽', view: 'plan', width: 4, height: 2, shapes: [{ kind: 'polygon', role: 'cut', points: [[0, 0], [4, 0], [4, 0.2], [0, 0.2]], label: '벽' }] }],
  limitations: [],
  next: [],
});

test('validate: 올바른 데이터는 통과', () => {
  assert.deepEqual(validate(ok()), []);
});

test('validate: 없는 출처, 틀린 등급, 긴 인용, 위치 없는 원문확인', () => {
  const d = ok();
  d.claims.push({ id: 'C2', claim: 'x', source: 'S9', grade: '확실', quote: '' });
  d.claims.push({ id: 'C3', claim: 'y', source: 'S1', grade: '추정', quote: 'a '.repeat(30) });
  d.claims.push({ id: 'C4', claim: 'z', source: 'S1', grade: '원문확인', quote: '' });
  const p = validate(d).join('\n');
  assert.match(p, /C2.*S9/);
  assert.match(p, /C2.*등급/);
  assert.match(p, /C3.*25단어/);
  assert.match(p, /C4.*위치/);
});

test('validate: 도판 없음, 점이 부족한 폴리곤, 모르는 role', () => {
  const a = ok();
  a.figures = [];
  assert.match(validate(a).join(), /도판/);
  const b = ok();
  b.figures[0].shapes.push({ kind: 'polygon', role: 'cut', points: [[0, 0], [1, 1]] });
  b.figures[0].shapes.push({ kind: 'polyline', role: 'magic', points: [[0, 0], [1, 1]] });
  const p = validate(b).join('\n');
  assert.match(p, /점 3개/);
  assert.match(p, /role/);
});

test('figureSvg: y축을 뒤집어 화면 좌표로 바꾼다', () => {
  const svg = figureSvg({ caption: 'c', width: 10, height: 5, shapes: [{ kind: 'polyline', role: 'axis', points: [[0, 0], [0, 5]] }] }, { px: 120, pad: 10 });
  // s = 10 px/m, H = 5*10 + 20 = 70. (0,0) → (10,60), (0,5) → (10,10)
  assert.match(svg, /points="10,60 10,10"/);
  assert.match(svg, /viewBox="0 0 120 70"/);
});

test('render: 이스케이프와 등급 집계', () => {
  const d = ok();
  d.title = '<script>';
  const html = render(d);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /원문확인 1/);
});

test('build + check: 생성 후 통과, 손으로 고치면 실패', () => {
  const root = mkdtempSync(join(tmpdir(), 'rep-'));
  const dir = join(root, '2026-12-08-wall');
  mkdirSync(dir);
  writeFileSync(join(dir, 'data.json'), JSON.stringify(ok()));
  buildDir(dir);
  assert.deepEqual(checkDir(dir), []);
  writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8') + '<!-- 수정 -->');
  assert.match(checkDir(dir).join(), /다르다/);
});

test('check: 폴더 이름 규칙', () => {
  const root = mkdtempSync(join(tmpdir(), 'rep-'));
  const dir = join(root, 'Wall Report');
  mkdirSync(dir);
  writeFileSync(join(dir, 'data.json'), JSON.stringify(ok()));
  buildDir(dir);
  assert.match(checkDir(dir).join(), /폴더 이름/);
});
