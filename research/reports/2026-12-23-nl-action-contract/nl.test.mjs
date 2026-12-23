// #110 번역 계약 v0 시험의 보고서 수치를 지킨다(표 4·6, 그림 5~7). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll, TESTS, read, parse, same, checkGrammar } from './nl.mjs';

const R = runAll();
const row = Object.fromEntries(R.rows.map((r) => [r.id, r]));

test('표 4: 시험 문장 29개, 무리와 출력의 수', () => {
  assert.equal(TESTS.length, 29);
  assert.deepEqual(R.groups, { 쉬움: 11, 모호: 10, '범위 밖': 8 });
  assert.deepEqual(R.kinds, { 줄: 11, '기본값+알림': 3, '후보 줄': 2, 되물음: 6, 거절: 7 });
});

test('확인 방법 2: 범위 밖 문장은 모두 거절 또는 되물음으로 끝난다', () => {
  for (const r of R.rows.filter((x) => x.group === '범위 밖')) assert.ok(['거절', '되물음'].includes(r.kind), r.id);
  for (const r of R.rows.filter((x) => x.kind === '거절')) assert.equal(r.lineCount, 0, r.id);
});

test('표 4: 내놓는 줄·후보 줄은 모두 세 단 검사를 지나고 왕복이 같다', () => {
  for (const r of R.rows) {
    assert.ok(r.pass, r.id);
    assert.equal(r.roundTrip, r.lineCount ? '같음' : '해당 없음', r.id);
  }
});

test('그림 5: 읽어 주기는 단사다(서로 다른 줄 24 → 글 24)', () => {
  assert.equal(R.injective.distinctLines, 24);
  assert.equal(R.injective.texts, 24);
  assert.deepEqual(R.injective.clashes, []);
});

test('그림 5: 기본값을 값으로 읽어 주면 네 문장의 왕복이 깨진다', () => {
  const broken = R.rows.filter((r) => r.roundTripSay === '다름').map((r) => r.id);
  assert.deepEqual(broken, ['T12', 'T13', 'T14', 'T16']);
});

test('그림 6: 기본값을 인자에 적으면 설정을 고쳐도 따라가지 않는다', () => {
  assert.deepEqual(R.defaults.before, { A: 0.2, B: 0.2 });
  assert.deepEqual(R.defaults.after, { A: 0.2, B: 0.25 });
});

test('표 6·그림 7: 망가진 줄 8 은 문법 6, 이름 2 에서 잡힌다', () => {
  assert.deepEqual(R.broken.map((b) => b.caughtAt), ['문법', '문법', '문법', '문법', '문법', '문법', '이름', '이름']);
  assert.equal(R.broken.find((b) => b.id === 'B8').flatPass, true);
  assert.equal(row.T18.naive.at, '이름');
  assert.equal(row.T26.probe.at, '이름');
});

test('정해진 꼴 밖의 원문은 파서가 받지 않는다', () => {
  assert.equal(R.parserScope.filter((x) => x.parsed).length, 0);
  const l = TESTS.find((t) => t.id === 'T06').lines[0];
  assert.ok(same(parse(read(l)), l));
  assert.deepEqual(checkGrammar(parse(read(l))), []);
});
