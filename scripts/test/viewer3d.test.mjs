import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelProblems, modelHtml, hasModel, viewerScript } from '../report/viewer3d.mjs';

const part = (more = {}) => ({ id: 'A', label: '방', outline: [[0, 0], [4, 0], [4, 3]], z: [0, 3], tone: 'a', ...more });
const fig = (model) => ({ id: 'F1', view: 'model', caption: '모델', model });

test('맞는 모델은 문제가 없다', () => {
  assert.deepEqual(modelProblems(fig({ steps: [{ n: 1, text: '놓기' }], groups: [{ id: 'skin', label: '외피' }], parts: [part({ from: 1, floor: 1, group: 'skin' })] }), '도판 F1'), []);
});

test('빈 모델, 뒤집힌 높이, 없는 색·묶음·줄을 잡는다', () => {
  const bad = (p) => modelProblems(fig({ parts: [part(p)] }), '도판 F1');
  assert.equal(modelProblems(fig({ parts: [] }), 'F').length, 1);
  assert.equal(modelProblems({ id: 'F1' }, 'F').length, 1);
  for (const p of [{ z: [3, 0] }, { tone: 'pink' }, { group: 'skin' }, { from: 2 }, { floor: 0 }, { outline: [[0, 0], [1, 1]] }]) assert.equal(bad(p).length, 1, JSON.stringify(p));
  assert.equal(modelProblems(fig({ steps: [{ n: 2, text: 'ㄱ' }, { n: 1, text: 'ㄴ' }], parts: [part()] }), 'F').length, 1);
});

test('데이터 안의 닫는 태그가 script 를 끊지 못한다', () => {
  const html = modelHtml(fig({ parts: [part({ label: '</script><b>' })] }), (x) => x);
  assert.equal(html.match(/<\/script>/g).length, 1);
});

test('뷰어 코드는 문법이 맞고, three.js 는 판과 해시를 고정한다', () => {
  const s = viewerScript();
  assert.doesNotThrow(() => new Function(s.slice('<script>'.length, -'</script>'.length)));
  assert.match(s, /three@\d+\.\d+\.\d+/);
  assert.match(s, /sha384-/);
  assert.equal(hasModel({ figures: [{ view: 'plan' }] }), false);
});
