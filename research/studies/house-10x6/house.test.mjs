import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOG } from './house.mjs';
import { checks } from './check.mjs';

test('10 × 6 주택: 검사 13개가 모두 통과한다', () => {
  const r = checks();
  assert.equal(r.out.length, 13);
  assert.deepEqual(r.out.filter((o) => !o.ok).map((o) => o.name), []);
});

test('기록의 바닥 높이를 바꾸면 검사가 잡는다', () => {
  const log = structuredClone(LOG);
  log.find((l) => l.인자.범위 === 'H2' && l.동사 === '레벨 범위 놓기').인자.바닥[1] = 1.0;
  assert.ok(checks(log).out.some((o) => !o.ok));
});
