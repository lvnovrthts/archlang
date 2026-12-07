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

// ---- 아티클 형식 (12-07 회의) ----
const fig = (id) => ({ id, caption: `그림 ${id}`, view: 'diagram', width: 4, height: 2, shapes: [{ kind: 'polygon', role: 'zone', points: [[0, 0], [4, 0], [4, 2]] }, { kind: 'text', at: [1, 1], text: '이름' }] });
const article = () => ({
  ...ok(),
  interpretation: undefined,
  abstract: '초록 한 문단.',
  sections: [
    { title: '하나', body: ['문단 [C1].', { figure: 'F1' }, { figure: 'F2' }] },
    { title: '둘', body: ['문단 [C1] 그리고 [F3].', { figure: 'F3' }, { figure: 'F4' }, { table: { head: ['a', 'b'], rows: [['1', '2 [C1]']] } }] },
  ],
  conclusion: ['결론 [C1].'],
  figures: ['F1', 'F2', 'F3', 'F4'].map(fig),
});

test('아티클: 올바른 데이터는 통과하고 초록·본문·부록 순으로 그린다', () => {
  const d = article();
  assert.deepEqual(validate(d), []);
  const html = render(d);
  assert.ok(html.indexOf('초록') < html.indexOf('1. 하나') && html.indexOf('1. 하나') < html.indexOf('결론') && html.indexOf('결론') < html.indexOf('부록 A'));
  assert.match(html, /<sup class="refs"><a class="ref" href="#C1">C1<\/a><\/sup>/);
  assert.match(html, /<tr id="C1">/);
  assert.match(html, /\(<a class="fref" href="#F3">F3<\/a>\)/);
});

test('아티클: 도판 4개 미만, 놓이지 않은 도판, 없는 근거, 숨은선, 근거 없는 절', () => {
  const a = article();
  a.figures = a.figures.slice(0, 3);
  assert.match(validate(a).join('\n'), /도판은 최소 4개/);
  const b = article();
  b.sections[0].body = ['문단 [C9].', { figure: 'F1' }];
  const p = validate(b).join('\n');
  assert.match(p, /F2 가 본문 어디에도/);
  assert.match(p, /\[C9\]/);
  const c = article();
  c.figures[0].shapes.push({ kind: 'polyline', role: 'hidden', points: [[0, 0], [1, 1]] });
  assert.match(validate(c).join('\n'), /숨은선/);
  const e = article();
  e.sections[1].body = ['근거 없음', { figure: 'F3' }, { figure: 'F4' }];
  assert.match(validate(e).join('\n'), /sections\[1\].*근거/);
});

test('아티클: 범위 표기 [C1~C3] 는 각각을 확인한다', () => {
  const d = article();
  d.conclusion = ['결론 [C1~C3].'];
  assert.match(validate(d).join('\n'), /\[C2\]/);
});

test('figureSvg: 여러 칸, 화살표, 치수선, 글자', () => {
  const html = render({ ...article(), figures: [{ id: 'F1', caption: 'c', view: 'plan', flow: true, panels: [
    { title: '전', width: 4, height: 2, shapes: [{ kind: 'polygon', role: 'cut', points: [[0, 0], [4, 0], [4, 0.2]] }, { kind: 'dim', points: [[0, 0], [4, 0]] }] },
    { title: '후', width: 4, height: 2, shapes: [{ kind: 'arrow', role: 'accent', points: [[0, 1], [3, 1]], text: '이동' }, { kind: 'dot', at: [2, 1], text: 'A' }] },
  ] }, ...['F2', 'F3', 'F4'].map(fig)] });
  assert.match(html, /\(a\) 전/);
  assert.match(html, /panel-arrow/);
  assert.match(html, /class="fig-dim".*>4<\/text>/s);
  assert.match(html, />이동<\/text>/);
});

test('옛 형식 보고서는 그대로 그린다 (abstract 없음)', () => {
  const html = render(ok());
  assert.match(html, /<h2>요약<\/h2>/);
  assert.doesNotMatch(html, /부록 A/);
});
